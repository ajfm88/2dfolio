// EvolutionAfterBattle / EvolveMon. pret e89ead15 engine/pokemon/evos_moves.asm:1-323;
// engine/movie/evolution.asm:1-156; home/joypad2.asm:1-53.
import { getSpecies, getSpeciesById } from './data';
import { BattleUnsupportedState } from './battle_move_data';
import { BattleState, A, NAME_LENGTH, NAME_BUFFER_LENGTH, POKEDEX_ORDER, indexToPokedex } from './battle_state';
import { D } from './battle_end_state';
import { I } from './battle_item_state';
import { INIT } from './battle_init';
import { calcStats } from './battle_calc_stats';
import { getMonHeader, getMonName } from './battle_loaders';
import { learnMoveFromLevelUp, loadMonData } from './battle_experience';
import { refreshPartyMon } from './battle_party_codec';
import { flagAction } from './battle_end_helpers';
import { getMonsterPalette } from '../renderer/palettes';
import { decodeBattleText } from './battle_text_codec';
import { resetLowHealthAlarm as resetEvolutionAlarm } from '../audio/low_health_alarm';
import type { BattleScreen } from './battle_screen';
import type { Program } from './battle_menu_context';
import type { TextBindings } from '../text/text_runner';

const LINK_STATE_TRADING = 0x32;
const EVOLVE_ITEMS: Readonly<Record<string, number>> = {
  MOON_STONE: 0x0a, FIRE_STONE: 0x20, THUNDER_STONE: 0x21, WATER_STONE: 0x22, LEAF_STONE: 0x2f,
};
export function evolutionItemByte(itemId: string): number | undefined { return EVOLVE_ITEMS[itemId]; }
const W_EVO_NEW_SPECIES = D.wEvoOldSpecies + 1;
const W_EVO_MON_TILE_OFFSET = D.wEvoOldSpecies + 2;
const W_EVO_CANCELLED = D.wEvoOldSpecies + 3;
const LOADED_MON_SIZE = 44;
const LOADED_MON_LEVEL = D.wLoadedMon + 33;
const LOADED_MON_HP = D.wLoadedMon + 1;
const LOADED_MON_MAX_HP = D.wLoadedMon + 34;
const LOADED_MON_STAT_EXP = D.wLoadedMon + 16;
const LOADED_MON_STATS = D.wLoadedMon + 34;

export interface EvolutionAfterBattleHost {
  screen: BattleScreen;
  printText(program: string, bindings?: TextBindings): Program;
  printTextNoCreatingTextBox(program: string, bindings?: TextBindings): Program;
  playSfx(id: number): void;
  playMusic(name: string): void;
  stopAllMusic(): void;
  cry(species: number): Program;
  waitForSound(): Program;
  readJoypadLowSensitivity(state: BattleState): number;
  setAutoBGTransfer(enabled: boolean): void;
  clearSprites(): void;
  clearScreen(): Program;
  /** ReloadTilesetTilePatterns; field hosts account for DisableLCD's deferred VBlank. */
  reloadTilesetTilePatterns(): Program;
  /** Field worlds mirror the program's hTileAnimations writes outside BattleState. */
  setTileAnimations?(value: number): void;
  /** The field renderer mirrors wUpdateSpritesEnabled while the evolution screen owns OAM. */
  setOverworldSpritesEnabled?(enabled: boolean): void;
  /** The field host's display learns that ClearScreenArea blanked rows 0-11 (the battle host's cells already show it). */
  screenAreaCleared?(rows: number): void;
  /** Used only by out-of-battle 02b entries. EndOfBattle has wIsInBattle set. */
  playDefaultMusic?(): void;
  learnMove(state: BattleState): Program<{ b: number }>;
}

function internalSpecies(name: string): number {
  const species = getSpecies(name);
  if (!species) throw new BattleUnsupportedState(`evolution target ${name}`);
  const internal = POKEDEX_ORDER.indexOf(species.id) + 1;
  if (internal <= 0 || internal > 0xff) throw new BattleUnsupportedState(`evolution internal species ${name}`);
  return internal;
}

function evolutionEntries(internal: number) {
  const dex = POKEDEX_ORDER[internal - 1];
  const species = dex ? getSpeciesById(dex) : null;
  if (!species) throw new BattleUnsupportedState(`evolution source species ${internal}`);
  return species.evolutions;
}

function paletteForInternal(internal: number): string {
  const dex = POKEDEX_ORDER[internal - 1];
  if (!dex) throw new BattleUnsupportedState(`evolution palette species ${internal}`);
  return getMonsterPalette(dex);
}

function nameBinding(state: BattleState, address: number): string {
  // Text RAM names use the stored bytes, including any typed nickname.
  return decodeBattleText(state.mem, address, NAME_BUFFER_LENGTH);
}

function copyPartyNickToStringBuffer(state: BattleState, slot: number): void {
  const source = D.wPartyMonNicks + slot * NAME_LENGTH;
  state.mem.set(state.mem.slice(source, source + NAME_LENGTH), A.wStringBuffer);
}

function putEvolutionPicture(screen: BattleScreen, base: number): void {
  // CopyUncompressedPicToHL's flipped placement: tile IDs descend across the 7 columns.
  for (let column = 0; column < 7; column++) for (let row = 0; row < 7; row++)
    screen.put(7 + 6 - column, 2 + row, (base + column * 7 + row) & 0xff);
}

function* copyPicture(copy: Generator<void>): Program {
  for (const _ of copy) { void _; yield 'serviced'; }
}

function* evolveMovie(state: BattleState, oldSpecies: number, newSpecies: number,
  force: number, host: EvolutionAfterBattleHost): Program<boolean> {
  // EvolveMon pushes wCurPartySpecies and wCurSpecies on entry and pops them on both exits (evolution.asm:5-7, 73-76).
  const savedCurPartySpecies = state.wCurPartySpecies, savedCurSpecies = state.wCurSpecies;
  state.mem[W_EVO_NEW_SPECIES] = newSpecies;
  state.mem[W_EVO_CANCELLED] = 0;
  resetEvolutionAlarm();
  host.stopAllMusic();

  host.setAutoBGTransfer(true);
  host.playSfx(0x8c); // SFX_TINK; current bank selects the SFX_FILES body.
  yield* (function* (): Program { for (let i = 0; i < 3; i++) yield 'serviced'; })();
  host.setAutoBGTransfer(false);
  state.mem[INIT.hTileAnimations] = 0;
  host.setTileAnimations?.(0);
  yield* host.screen.setPalWholeScreen(paletteForInternal(oldSpecies));

  state.wCurPartySpecies = state.wCurSpecies = newSpecies;
  getMonHeader(state, newSpecies);
  host.screen.loadFrontPictureImmediate(`front/${POKEDEX_ORDER[newSpecies - 1]}`, true);
  yield* copyPicture(host.screen.copyBack(`front/${POKEDEX_ORDER[newSpecies - 1]}`, true));
  state.wCurPartySpecies = state.wCurSpecies = oldSpecies;
  getMonHeader(state, oldSpecies);
  host.screen.loadFrontPictureImmediate(`front/${POKEDEX_ORDER[oldSpecies - 1]}`, true);
  putEvolutionPicture(host.screen, 0);
  host.setAutoBGTransfer(true);

  yield* host.cry(oldSpecies);
  // PlayCry waits internally. The explicit ROM WaitForSoundToFinish is still called and returns immediately.
  yield* host.waitForSound();
  host.playMusic('safarizone');
  for (let i = 0; i < 80; i++) yield 'serviced';
  yield* host.screen.setPalWholeScreen('PAL_BLACK');

  let b = 1, c = 16;
  for (;;) {
    let cancelled = false;
    for (let frame = 0; frame < c; frame++) {
      yield 'serviced'; // Evolution_CheckForCancel calls DelayFrame before JoypadLowSensitivity.
      const buttons = host.readJoypadLowSensitivity(state);
      if ((buttons & 2) && !force) { cancelled = true; break; }
    }
    if (cancelled) {
      state.mem[W_EVO_CANCELLED] = 1;
      host.stopAllMusic();
      yield* host.cry(oldSpecies);
      yield* host.screen.setPalWholeScreen(paletteForInternal(oldSpecies));
      break;
    }
    for (let pair = 0; pair < b; pair++) {
      for (const offset of [0x31, -0x31]) {
        host.setAutoBGTransfer(false);
        state.mem[W_EVO_MON_TILE_OFFSET] = offset & 0xff;
        for (let row = 0; row < 7; row++) for (let column = 0; column < 7; column++) {
          const x = 7 + column, y = 2 + row;
          const current = Number(host.screen.at(x, y) ?? 0);
          host.screen.put(x, y, (current + offset) & 0xff);
        }
        host.setAutoBGTransfer(true);
        for (let frame = 0; frame < 3; frame++) yield 'serviced';
      }
    }
    b++; c -= 2;
    if (c === 0) break;
  }

  if (!state.mem[W_EVO_CANCELLED]) {
    state.mem[W_EVO_MON_TILE_OFFSET] = 0x31;
    host.setAutoBGTransfer(false);
    for (let row = 0; row < 7; row++) for (let column = 0; column < 7; column++) {
      const x = 7 + column, y = 2 + row;
      host.screen.put(x, y, (Number(host.screen.at(x, y) ?? 0) + 0x31) & 0xff);
    }
    host.setAutoBGTransfer(true);
    for (let frame = 0; frame < 3; frame++) yield 'serviced';
    host.stopAllMusic();
    yield* host.cry(newSpecies); // PlayCry already waits; the ASM has no second wait call here.
    yield* host.screen.setPalWholeScreen(paletteForInternal(newSpecies));
  }
  state.wCurSpecies = savedCurSpecies;
  state.wCurPartySpecies = savedCurPartySpecies;
  return state.mem[W_EVO_CANCELLED] !== 0;
}

function writeEvolvedPartyMon(state: BattleState, slot: number, newSpecies: number): void {
  const recordSpecies = state.mem[D.wPartySpecies + slot];
  const oldNameHeader = state.species(recordSpecies), newNameHeader = state.species(newSpecies);
  const nickAt = D.wPartyMonNicks + slot * NAME_LENGTH;
  const oldDefaultName = new Uint8Array(NAME_LENGTH);
  const savedCur = state.wCurSpecies;
  state.wCurSpecies = recordSpecies; getMonName(state, oldNameHeader);
  oldDefaultName.set(state.mem.slice(A.wNameBuffer, A.wNameBuffer + NAME_LENGTH));
  state.wCurSpecies = newSpecies;
  const nick = state.mem.slice(nickAt, nickAt + NAME_LENGTH);
  if (nick.every((byte, index) => byte === oldDefaultName[index])) {
    getMonName(state, newNameHeader);
    state.mem.set(state.mem.slice(A.wNameBuffer, A.wNameBuffer + NAME_LENGTH), nickAt);
  }
  state.wCurSpecies = savedCur;

  state.mem[D.wLoadedMon] = newSpecies;
  getMonHeader(state, newSpecies);
  const oldMaxHp = state.readBE(LOADED_MON_MAX_HP), oldHp = state.readBE(LOADED_MON_HP);
  calcStats(state, 1, LOADED_MON_STAT_EXP, LOADED_MON_STATS);
  state.writeBE(LOADED_MON_HP, oldHp + state.readBE(LOADED_MON_MAX_HP) - oldMaxHp);

  const partyAt = D.wPartyMons + slot * 44;
  state.mem.set(state.mem.slice(D.wLoadedMon, D.wLoadedMon + LOADED_MON_SIZE), partyAt);
  state.mem[D.wPartySpecies + slot] = newSpecies;
  refreshPartyMon(state, slot);
}

/** ROM-order party and old-species entry walk. The battle path enters with its live WRAM flags;
 * no candidate list is computed or passed through battle_live.ts. */
export function* evolutionAfterBattle(state: BattleState, host: EvolutionAfterBattleHost): Program {
  const savedTileAnimations = state.mem[INIT.hTileAnimations];
  let evolutionOccurred = false;
  for (let slot = 0; slot < state.mem[D.wPartyCount]; slot++) {
    const oldSpecies = state.mem[D.wPartySpecies + slot];
    if (!oldSpecies || oldSpecies === 0xff || !flagAction(state, D.wCanEvolveFlags, 2, slot)) continue;
    state.wWhichPokemon = slot;
    state.mem[D.wEvoOldSpecies] = oldSpecies;
    state.wMonDataLocation = 0;
    // wCurItem aliases wCurPartySpecies. The ROM saves and restores this byte
    // around LoadMonData so a field stone remains visible to the item check.
    const savedCurPartySpecies = state.wCurPartySpecies;
    loadMonData(state);
    state.wCurPartySpecies = savedCurPartySpecies;
    const entries = evolutionEntries(oldSpecies);
    let slotCancelled = false;
    for (const entry of entries) {
      if (state.wLinkState === LINK_STATE_TRADING && entry.method !== 'trade') { slotCancelled = true; break; }
      let eligible = false;
      const level = state.mem[LOADED_MON_LEVEL];
      if (entry.method === 'trade') {
        if (state.wLinkState !== LINK_STATE_TRADING) continue;
        if (level < Number(entry.param)) { slotCancelled = true; break; }
        eligible = true;
      } else if (entry.method === 'item') {
        if (state.wIsInBattle) continue;
        const item = EVOLVE_ITEMS[String(entry.param)];
        if (item === undefined || state.wCurItem !== item) continue;
        eligible = level >= 1;
      } else if (entry.method === 'level') {
        if (state.mem[D.wForceEvolution]) { slotCancelled = true; break; }
        if (level < Number(entry.param)) continue;
        eligible = true;
      }
      if (!eligible) continue;

      const newSpecies = internalSpecies(entry.to);
      state.wCurEnemyLevel = level;
      copyPartyNickToStringBuffer(state, slot);
      const oldString = nameBinding(state, A.wStringBuffer);
      yield* host.printText('IsEvolvingText', { stringBuffer: oldString });
      for (let frame = 0; frame < 50; frame++) yield 'serviced';
      host.setAutoBGTransfer(false);
      for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) host.screen.put(x, y, ' ');
      host.screenAreaCleared?.(12);
      host.setAutoBGTransfer(true);
      state.mem[I.wUpdateSpritesEnabled] = 0xff;
      host.setOverworldSpritesEnabled?.(false);
      host.clearSprites();
      // evos_moves.asm sets wEvolutionOccurred before calling EvolveMon. A cancel
      // still reaches .done with the flag set and restarts field music.
      evolutionOccurred = true;
      const cancelled = yield* evolveMovie(state, oldSpecies, newSpecies, state.mem[D.wForceEvolution], host);
      if (cancelled) {
        copyPartyNickToStringBuffer(state, slot);
        yield* host.printText('StoppedEvolvingText', { stringBuffer: nameBinding(state, A.wStringBuffer) });
        yield* host.clearScreen();
        if (state.wLinkState !== LINK_STATE_TRADING) yield* host.reloadTilesetTilePatterns();
        slotCancelled = true;
        break;
      }

      copyPartyNickToStringBuffer(state, slot);
      yield* host.printText('EvolvedText', { stringBuffer: nameBinding(state, A.wStringBuffer) });
      state.wCurSpecies = state.mem[D.wLoadedMon] = newSpecies;
      state.mem[W_EVO_NEW_SPECIES] = newSpecies;
      state.wNamedObjectIndex = newSpecies;
      getMonName(state, state.species(newSpecies));
      yield* host.printTextNoCreatingTextBox('IntoText', { nameBuffer: nameBinding(state, A.wNameBuffer) });
      yield* host.waitForSound();
      host.playSfx(0x89); // SFX_GET_ITEM_2 resolved with the current audio bank.
      yield* host.waitForSound();
      for (let frame = 0; frame < 40; frame++) yield 'serviced';
      yield* host.clearScreen();
      writeEvolvedPartyMon(state, slot, newSpecies);
      state.wPokedexNum = newSpecies;
      state.wMonDataLocation = 0;
      yield* learnMoveFromLevelUp(state, host);
      getMonHeader(state, newSpecies);
      const partyAt = D.wPartyMons + slot * 44;
      state.mem[partyAt + 5] = state.mem[A.wMonHTypes];
      state.mem[partyAt + 6] = state.mem[A.wMonHTypes + 1];
      if (state.wIsInBattle === 0 && state.wLinkState !== LINK_STATE_TRADING)
        yield* host.reloadTilesetTilePatterns();
      state.wPokedexNum = newSpecies;
      indexToPokedex(state);
      const dexBit = (state.wPokedexNum - 1) & 0xff;
      flagAction(state, I.wPokedexOwned, 1, dexBit);
      flagAction(state, A.wPokedexSeen, 1, dexBit);
      // Continue through this old species' remaining entries, as .nextEvoEntry2 does.
    }
    if (slotCancelled) continue;
  }
  state.mem[INIT.hTileAnimations] = savedTileAnimations;
  host.setTileAnimations?.(savedTileAnimations);
  if (state.wLinkState !== LINK_STATE_TRADING && state.wIsInBattle === 0 && evolutionOccurred) {
    if (!host.playDefaultMusic) throw new BattleUnsupportedState('EvolutionAfterBattle needs PlayDefaultMusic outside battle');
    host.playDefaultMusic();
  }
}

/** TryEvolvingMon: replace the pending flags with wWhichPokemon's single bit, then fall through. */
export function* tryEvolvingMon(state: BattleState, host: EvolutionAfterBattleHost): Program {
  state.mem[D.wCanEvolveFlags] = 0;
  flagAction(state, D.wCanEvolveFlags, 1, state.wWhichPokemon);
  yield* evolutionAfterBattle(state, host);
}

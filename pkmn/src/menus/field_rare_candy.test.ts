import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BagSession } from './bag';
import { applyFieldRareCandy, rareCandyEvolution } from './field_rare_candy';
import { createFieldLearnMove, type FieldLearnMove } from './field_learn_move';
import { getTextPrograms, loadTextPrograms } from '../text/program_data';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { Bag, ITEM_USE_ROUTINE, PARTY_MENU_ITEMS } from '../items';
import { createPokemon, getMove, loadBattleData } from '../battle/data';
import { loadBattleBridgeData } from '../battle/battle_bridge';
import { loadTrainerSpeciesData } from '../battle/battle_trainer_data';
import { applyEvolution, type EvolutionCandidate } from '../battle/evolution';
import { POKEDEX_ORDER } from '../battle/battle_state';
import type { BattlePokemon } from '../battle/types';
import type { FieldEvolutionPort } from './field_stone';
import { getPikachuHappiness, resetPikachuHappiness } from '../pikachu/pikachu_happiness';
import { getPikachuEmotionModifier, getPikachuMood } from '../pikachu/pikachu_happiness';
import { getPikachuSpawnState, setPikachuSpawnState } from '../pikachu/pikachu_spawn';
import { getPlayerId, restorePlayerId, setPlayerName } from '../core/player_state';
import { isHeld, isPassPressed, isPressed } from '../input';
import { playSFX } from '../audio';
import { drawScreenTile } from './menu_render';
import { isVBlankHeld } from '../core/vblank_hold';
import type { GameButton } from '../core';

vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false),
  isPressed: vi.fn(() => false), syncJoypadRead: vi.fn(), readJoypad: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: () => true }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), loadFont: vi.fn(async () => ({})),
  loadTileset: vi.fn(async () => ({})), getCtx: vi.fn(), getScale: () => 1 }));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('./party_icons', () => ({ drawPartyIcon: vi.fn(), loadPartyIcons: vi.fn() }));
vi.mock('../overworld/ui_entry', () => ({ setOpeningSpriteUpdates: vi.fn() }));
vi.mock('./menu_render', () => ({ drawText: vi.fn(), drawBox: vi.fn(), drawScreenTile: vi.fn() }));
vi.mock('./field_learn_move', () => ({ createFieldLearnMove: vi.fn() }));

beforeAll(async () => {
  await initTextSystem(); await loadTextPrograms(); await loadBattleData();
  await loadTrainerSpeciesData(); await loadBattleBridgeData();
});
beforeEach(() => {
  textBgTransfer.enabled = true; textBgTransfer.resetPortion(); setTextSpeed('fast');
  resetPikachuHappiness(); setPikachuSpawnState(0); restorePlayerId(0x1234); setPlayerName('YELLOW');
  vi.clearAllMocks(); vi.mocked(createFieldLearnMove).mockReset();
  vi.mocked(isPassPressed).mockReturnValue(false); vi.mocked(isPressed).mockReturnValue(false);
  vi.mocked(isHeld).mockReturnValue(false);
});

function mon(name: string, level: number): BattlePokemon { return createPokemon(name, level)!; }
function port(cancel = false) {
  return {
    present: vi.fn(function* (candidate: EvolutionCandidate, force = true) {
      yield;
      if (!cancel || force) applyEvolution(candidate.pokemon, candidate.targetSpecies);
    }),
    render: vi.fn(), playDefaultMusic: vi.fn(),
  } satisfies FieldEvolutionPort;
}
function rig(pokemon: BattlePokemon, evolution = port()) {
  const bag = new Bag(); bag.items = [{ id: 'RARE_CANDY', count: 2 }];
  const box = new TextBox(), session = new BagSession(box, textBgTransfer);
  session.setEvolutionPort(evolution);
  let pressed: GameButton[] = [], held: GameButton[] = [];
  const read = vi.fn(() => {
    const seen = pressed, down = held; pressed = [];
    vi.mocked(isPassPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isHeld).mockImplementation(key => down.includes(key));
  });
  return { bag, box, session, evolution, read,
    press: (...keys: GameButton[]) => { pressed = keys; held = keys; },
    release: () => { pressed = []; held = []; },
    frame: () => session.frame(read, () => {}),
    frames: (n: number) => { for (let i = 0; i < n; i++) session.frame(read, () => {}); },
    pokemon,
  };
}
function phase(r: ReturnType<typeof rig>): string {
  return (r.session as unknown as { medicine: { phase: string } }).medicine.phase;
}
function until(r: ReturnType<typeof rig>, predicate: () => boolean, max = 300): void {
  for (let i = 0; i < max && !predicate(); i++) r.frame();
  expect(predicate(), `phase=${phase(r)} waiting=${r.box.isWaitingForInput} complete=${r.box.isComplete}`).toBe(true);
}
function open(r: ReturnType<typeof rig>): void {
  r.session.open(r.bag, [r.pokemon]); r.frames(15); r.press('a'); r.frame();
  r.frames(2); r.press('a'); r.frame(); r.release(); r.frames(24); r.press('a'); r.frame(); r.release();
}
function throughStats(r: ReturnType<typeof rig>): void {
  until(r, () => r.box.isWaitingForInput);
  r.release(); r.read(); r.frame();
  r.press('a'); r.read(); until(r, () => phase(r) === 'rare-stats'); r.release();
  r.session.renderMedicine();
  r.press('a'); r.frame(); r.release();
}

describe('ItemUseMedicine .useRareCandy', () => {
  it('routes Rare Candy and reuses CalcExperience, CalcStats, and RareCandyText sound', () => {
    expect(PARTY_MENU_ITEMS.has('RARE_CANDY')).toBe(true);
    expect(ITEM_USE_ROUTINE.RARE_CANDY).toBe('ItemUseVitamin');
    expect(getTextPrograms().RareCandyText).toEqual([
      { op: 'far', program: '_RareCandyText' }, { op: 'sound', sound: 'get_item1' }, { op: 'promptButton' },
    ]);
    const pokemon = mon('Rattata', 5), oldMax = pokemon.maxHp;
    pokemon.currentHp -= 2;
    const state = applyFieldRareCandy(pokemon)!;
    expect(pokemon.level).toBe(6);
    expect(pokemon.exp).toBe(216);
    expect(pokemon.currentHp).toBe(pokemon.maxHp - 2);
    expect(state.wCurEnemyLevel).toBe(6);
    expect(pokemon.maxHp).toBeGreaterThanOrEqual(oldMax);
  });

  it('shows the level message and stats box at 9,2, then returns at vitamin ages', () => {
    const r = rig(mon('Rattata', 5)), print = vi.spyOn(r.box, 'printStandalone'); open(r);
    expect(print).toHaveBeenCalledWith({ program: 'RareCandyText' },
      { bindings: { nameBuffer: r.pokemon.nickname, curEnemyLevel: 6 } });
    throughStats(r);
    expect(playSFX).toHaveBeenCalledWith('get_item1');
    expect(vi.mocked(drawScreenTile).mock.calls).toContainEqual(['┌', 9 * 8, 2 * 8]);
    until(r, () => r.session.paletteWhite);
    expect(r.bag.items[0].count).toBe(1);
    expect(isVBlankHeld()).toBe(false);
    for (let age = 1; age <= 53; age++) {
      r.frame();
      expect(textBgTransfer.enabled, `P+${age}`).toBe(age < 3 || (age >= 29 && age < 38) || age >= 47);
      expect(r.session.medicineShowsParty, `P+${age}`).toBe(age < 38);
      expect(r.session.paletteWhite, `P+${age}`).toBe(age < 50);
    }
  });

  it('level 100 keeps the candy and uses the same vitamin no-effect tail', () => {
    const pokemon = mon('Rattata', 100), before = structuredClone(pokemon);
    expect(applyFieldRareCandy(pokemon)).toBeNull(); expect(pokemon).toEqual(before);
    const r = rig(pokemon), print = vi.spyOn(r.box, 'printStandalone'); open(r);
    expect(print).toHaveBeenCalledWith({ program: 'VitaminNoEffectText' });
    until(r, () => r.box.isWaitingForInput);
    r.press('a'); until(r, () => r.session.paletteWhite); r.release();
    expect(r.bag.items[0].count).toBe(2);
    expect(isVBlankHeld()).toBe(false);
    for (let age = 1; age <= 53; age++) {
      r.frame();
      expect(textBgTransfer.enabled, `level 100 P+${age}`).toBe(age < 3 || (age >= 29 && age < 38) || age >= 47);
      expect(r.session.medicineShowsParty, `level 100 P+${age}`).toBe(age < 38);
      expect(r.session.paletteWhite, `level 100 P+${age}`).toBe(age < 50);
    }
  });

  it('offers the first exact-level move over the party and stats; already known skips it', async () => {
    const pokemon = mon('Pikachu', 25); pokemon.moves = [];
    pokemon.species = { ...pokemon.species, learnset: [...pokemon.species.learnset, { level: 26, move: 'THUNDER' }] };
    const learner = { frame: vi.fn(() => ({ b: 0 })), dispose: vi.fn(), render: vi.fn() } as unknown as FieldLearnMove;
    vi.mocked(createFieldLearnMove).mockResolvedValue(learner);
    const r = rig(pokemon); open(r); throughStats(r);
    expect(createFieldLearnMove).toHaveBeenCalledWith(pokemon, getMove('THUNDERBOLT')!.id, expect.anything());
    await Promise.resolve(); r.frame();
    expect(phase(r)).toBe('rare-learn');
    // Grok §75 blocker 2: no ClearScreen on this call; the offer sits over the party menu and the stats box.
    const { drawText } = await import('./menu_render');
    vi.mocked(drawText).mockClear(); vi.mocked(drawScreenTile).mockClear();
    r.session.renderMedicine(); expect(learner.render).toHaveBeenCalled();
    expect(vi.mocked(drawText).mock.calls.some(call => String(call[0]).includes('PIKACHU'))).toBe(true);
    expect(vi.mocked(drawScreenTile).mock.calls.some(call => call[1] === 9 * 8 && call[2] === 2 * 8)).toBe(true);
    r.frame(); expect(r.bag.items[0].count).toBe(1);
    const known = mon('Pikachu', 25);
    known.species = pokemon.species;
    known.moves = [{ id: 'THUNDERBOLT', pp: 15, maxPp: 15 }];
    const skip = rig(known); open(skip); throughStats(skip);
    expect(createFieldLearnMove).toHaveBeenCalledTimes(1);
    expect(skip.bag.items[0].count).toBe(1);
  });

  it('sets the starter thunder-move mood only after the move is learned', async () => {
    const pokemon = mon('Pikachu', 25); pokemon.otId = getPlayerId(); pokemon.otName = 'YELLOW';
    pokemon.moves = [];
    const learner = { frame: vi.fn(() => ({ b: 1 })), dispose: vi.fn(), render: vi.fn() } as unknown as FieldLearnMove;
    vi.mocked(createFieldLearnMove).mockResolvedValue(learner);
    const r = rig(pokemon); open(r); throughStats(r);
    await Promise.resolve(); r.frame(); r.frame();
    expect(getPikachuEmotionModifier()).toBe(5);
    expect(getPikachuMood()).toBe(0x86); // LEVELUP follows the move's $85 write.
    expect(getPikachuSpawnState()).toBe(3);
  });

  it('uses the internal species byte as wCurItem; no stone species matches its own stone', () => {
    const growlithe = mon('Growlithe', 20);
    expect(POKEDEX_ORDER.indexOf(growlithe.species.id) + 1).toBe(0x21); // THUNDER_STONE's byte
    expect(growlithe.species.evolutions.find(row => row.method === 'item')?.param).toBe('FIRE_STONE');
    for (const name of ['Pikachu', 'Nidorina', 'Nidorino', 'Clefairy', 'Vulpix', 'Jigglypuff',
      'Gloom', 'Growlithe', 'Poliwhirl', 'Weepinbell', 'Shellder', 'Exeggcute', 'Staryu', 'Eevee']) {
      const pokemon = mon(name, 20);
      expect(rareCandyEvolution(pokemon, 0), name).toBeNull();
    }
    expect(rareCandyEvolution(mon('Weedle', 7), 0)?.targetSpecies.name).toBe('Kakuna');
  });

  it.each([true, false])('level evolution allows B cancel=%s and consumes the candy', cancel => {
    const evolution = port(cancel), r = rig(mon('Weedle', 6), evolution); open(r); throughStats(r);
    until(r, () => r.session.stoneEvolutionVisible);
    expect(evolution.present).toHaveBeenCalledWith(expect.anything(), false);
    r.press('b'); r.frame(); r.release(); r.frames(3);
    expect(r.pokemon.species.name).toBe(cancel ? 'Weedle' : 'Kakuna');
    expect(r.bag.items[0].count).toBe(1);
    expect(evolution.playDefaultMusic).toHaveBeenCalledTimes(1);
  });

  // Grok §75 blocker 1: cp CALCIUM + 1 / jr nc, .noHappinessBoost skips USEDITEM for RARE_CANDY ($28); only LEVELUP runs.
  it('skips USEDITEM, applies only LEVELUP, and delays only the starter follower spawn', () => {
    const pokemon = mon('Pikachu', 6); pokemon.otId = getPlayerId(); pokemon.otName = 'YELLOW';
    const r = rig(pokemon); open(r);
    expect(getPikachuHappiness()).toBe(90);
    expect(getPikachuMood()).toBe(0x80);
    throughStats(r);
    expect(getPikachuHappiness()).toBe(95);
    expect(getPikachuMood()).toBe(0x81);
    expect(getPikachuSpawnState()).toBe(3);
    setPikachuSpawnState(0);
    const caught = mon('Pikachu', 6); caught.otId ^= 1;
    const other = rig(caught); open(other); throughStats(other);
    expect(getPikachuSpawnState()).toBe(0);
  });
});

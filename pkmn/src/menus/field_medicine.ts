// ItemUseMedicine (engine/items/item_effects.asm) out of battle, including the three beverage heals.
// The opening, the effect, the heal animation and the white return to the bag.
// Vitamins, PP restores and evolution stones share the party opening through their own handlers.

import { playSFX, isSoundFinished, playPikachuSoundClip } from '../audio';
import type { BattlePokemon } from '../battle';
import type { StatusCondition } from '../battle/types';
import type { Bag } from '../items';
import { isStarterPikachu } from '../pikachu/pikachu_follower';
import { modifyPikachuHappiness } from '../pikachu/pikachu_happiness';
import { setPikachuSpawnState } from '../pikachu/pikachu_spawn';
import { isPassPressed } from '../input';
import type { BgTransfer } from '../text/bg_transfer';
import type { TextBox } from '../text/textbox';
import type { GameButton } from '../core';
import { HpBarAnimation, staticHpBarPixels } from './hp_bar';
import { PartyMenu } from './party_menu';
import { PartyMenuOpening } from './party_menu_opening';
import { holdVBlank } from '../core/vblank_hold';
import { applyFieldVitamin, VITAMINS } from './field_vitamin';
import { applyFieldRareCandy } from './field_rare_candy';
import { EVOLUTION_STONES, stoneEvolution, type FieldEvolutionPort } from './field_stone';
import { isFieldStatusStarter } from '../pokemon_storage';
import { getPikachuHappiness, restorePikachuHappiness, setPikachuEmotionModifier } from '../pikachu/pikachu_happiness';
import { getMove } from '../battle/data';
import { copyMoveNameToStringBuffer, getMoveName, moveNameBinding } from '../battle/battle_move_data';
import { createFieldLearnMove, type FieldLearnMove } from './field_learn_move';
import { printStatsBox } from '../battle/battle_experience';
import { applyFieldPP } from './field_pp';
import { selectedPartyMoveOffset } from '../battle/battle_item_pp';
import { BattleState, battleContext } from '../battle/battle_state';
import { D } from '../battle/battle_end_state';
import { evolutionItemByte } from '../battle/evolution_after_battle';
import { encodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import { moveMenuNameSource } from '../battle/battle_move_data';
import { moveSelectionMenu } from '../battle/move_selection_menu';
import type { MoveMenuFlags, Program } from '../battle/battle_menu_context';
import { ScreenTiles } from './screen_tiles';
import { drawScreenTile } from './menu_render';
import { GB_WIDTH, GB_HEIGHT, TILE_SIZE } from '../core';
import { fillRect } from '../renderer';

/** HandleMenuInput_ watches A and B here; any other new key goes back to .loop1 (Delay3). */
const UNWATCHED: readonly GameButton[] = ['up', 'down', 'left', 'right', 'start', 'select'];

/** The target row as the screen last drew it, before ItemUseMedicine writes the party data. */
interface FrozenRow { pixels: number; shownHp: number; status: StatusCondition }

/** Items at or below CALCIUM. Full Heal and the Revives are past it, so they skip happiness. */
const HAPPINESS_ITEMS = new Set([
  'POTION', 'SUPER_POTION', 'HYPER_POTION', 'MAX_POTION', 'FULL_RESTORE',
  'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL',
]);

const STATUS_CURE: Record<string, { status: StatusCondition | 'any'; program: string }> = {
  ANTIDOTE: { status: 'PSN', program: 'AntidoteText' },
  BURN_HEAL: { status: 'BRN', program: 'BurnHealText' },
  ICE_HEAL: { status: 'FRZ', program: 'IceHealText' },
  AWAKENING: { status: 'SLP', program: 'AwakeningText' },
  PARALYZE_HEAL: { status: 'PAR', program: 'ParlyzHealText' },
  FULL_HEAL: { status: 'any', program: 'FullHealText' },
};

const HP_RESTORE: Record<string, number> = {
  POTION: 20, SUPER_POTION: 50, HYPER_POTION: 200,
  FRESH_WATER: 50, SODA_POP: 60, LEMONADE: 80,
};

export interface MedicineOutcome {
  effect: 'none' | 'hp' | 'status';
  program: string;
  sound: 'heal_hp' | 'heal_ailment' | null;
  oldHp: number;
  newHp: number;
  respawn: boolean;
}

/**
 * The effect, including the starter happiness call that runs before the check.
 * Writes the new HP and status into the party mon. Does not remove the item.
 */
export function applyFieldMedicine(itemId: string, mon: BattlePokemon): MedicineOutcome {
  const oldHp = mon.currentHp;
  if (isStarterPikachu(mon) && HAPPINESS_ITEMS.has(itemId)) modifyPikachuHappiness('USEDITEM');
  const none = (): MedicineOutcome => ({
    effect: 'none', program: 'ItemUseNoEffectText', sound: null, oldHp, newHp: oldHp, respawn: false,
  });

  const cure = STATUS_CURE[itemId];
  if (cure) {
    const matches = cure.status === 'any' ? mon.status !== null : mon.status === cure.status;
    if (!matches) return none();
    mon.status = null;
    return { effect: 'status', program: cure.program, sound: 'heal_ailment', oldHp, newHp: oldHp, respawn: false };
  }

  const revive = itemId === 'REVIVE' || itemId === 'MAX_REVIVE';
  const hpItem = revive || Object.prototype.hasOwnProperty.call(HP_RESTORE, itemId)
    || itemId === 'MAX_POTION' || itemId === 'FULL_RESTORE';
  if (!hpItem) return none();

  const fainted = mon.currentHp <= 0;
  if (fainted !== revive) return none();
  if (!fainted && mon.currentHp >= mon.maxHp) {
    if (itemId === 'FULL_RESTORE' && mon.status) {
      mon.status = null;
      return { effect: 'status', program: 'FullHealText', sound: 'heal_ailment', oldHp, newHp: oldHp, respawn: false };
    }
    return none();
  }

  let newHp = mon.currentHp;
  if (itemId === 'REVIVE') newHp = mon.maxHp >> 1;
  else if (itemId === 'MAX_POTION' || itemId === 'FULL_RESTORE' || itemId === 'MAX_REVIVE') newHp = mon.maxHp;
  else newHp = Math.min(mon.maxHp, mon.currentHp + HP_RESTORE[itemId]!);
  mon.currentHp = newHp;
  if (itemId === 'FULL_RESTORE') mon.status = null;
  const respawn = revive && starterWasFainted(mon, fainted);
  if (respawn) setPikachuSpawnState(3);
  return {
    effect: 'hp', program: revive ? 'ReviveText' : 'PotionText', sound: 'heal_hp',
    oldHp, newHp, respawn,
  };
}

function starterWasFainted(mon: BattlePokemon, fainted: boolean): boolean {
  return fainted && isStarterPikachu(mon);
}

export type MedicineStep = 'busy' | 'start-list' | 'run-list' | 'done';

type Phase =
  | 'opening' | 'input-delay' | 'choose'
  | 'sound-wait' | 'animate' | 'after-anim'
  | 'msg-clear' | 'msg-palette' | 'msg-text' | 'msg-show' | 'msg-hold' | 'msg-wait'
  | 'no-effect' | 'vitamin-text'
  | 'pp-prompt' | 'pp-move' | 'pp-maxed' | 'pp-result'
  | 'stone-cry' | 'stone-refuse' | 'stone-sound-wait' | 'stone-sound-finish'
  | 'stone-evolution' | 'stone-learn-loading' | 'stone-learn'
  | 'rare-text' | 'rare-stats' | 'rare-learn-loading' | 'rare-learn'
  | 'return-delay' | 'return-list';

/**
 * One field use, from the USE press. `paletteWhite` is the full-white overlay.
 * `showsParty` is false on the way back, while the bag list is being rebuilt.
 */
export class FieldMedicine {
  readonly partyMenu = new PartyMenu();
  /** True while this use's PrintText owns the text box; the bag ticks it once a frame. */
  get ownsTextBox(): boolean { return this.textBox.active; }
  paletteWhite = true;
  showsParty = true;
  private phase: Phase = 'opening';
  private opening: PartyMenuOpening;
  private wait = 3;
  private outcome: MedicineOutcome | null = null;
  private anim: HpBarAnimation | null = null;
  private slot = 0;
  private listFrames = 0;
  private frozen: FrozenRow | null = null;
  private returnAge = 0;
  private vitaminReturn = false;
  private vitaminUsed = false;
  private readonly moveTiles = new ScreenTiles();
  private moveProgram: Program<MoveMenuFlags> | null = null;
  private moveState: BattleState | null = null;
  private moveRead: () => void = () => {};
  private ppUsed = false;
  private readonly rareStatsTiles = new ScreenTiles();
  private rareMove: string | null = null;
  private rareEvolution = false;
  private stoneProgram: Generator<void, void> | null = null;
  private learner: FieldLearnMove | null = null;
  private learnError: unknown = null;
  private stoneRead: () => void = () => {};
  private stonePressSound: () => void = () => {};
  get ownsFrame(): boolean { return this.phase === 'stone-learn-loading' || this.phase === 'stone-learn' || this.phase === 'rare-learn'; }
  get stoneEvolutionVisible(): boolean { return this.phase === 'stone-evolution'; }
  renderStoneEvolution(): void { this.evolutionPort?.render(); }

  constructor(
    private readonly textBox: TextBox,
    private readonly transfer: BgTransfer,
    private readonly bag: Bag,
    private readonly party: BattlePokemon[],
    private readonly bagIndex: number,
    private readonly evolutionPort: FieldEvolutionPort | null = null,
  ) {
    const itemId = bag.items[bagIndex]?.id;
    if (itemId && EVOLUTION_STONES.has(itemId))
      this.partyMenu.showForStone(party, textBox, mon => stoneEvolution(mon.species, itemId) !== null);
    else this.partyMenu.showForItem(party, textBox);
    this.partyMenu.promptVisible = false;
    this.opening = new PartyMenuOpening(textBox, transfer, 'PartyMenuItemUseText');
  }

  frame(readJoypad: () => void, pressSound: () => void = () => {}): MedicineStep {
    switch (this.phase) {
      case 'opening': {
        const ready = this.opening.frame(); // BagSession already owns this frame's text/BG tick.
        this.paletteWhite = this.opening.paletteWhite;
        this.partyMenu.promptVisible = !this.paletteWhite;
        if (!ready) return 'busy';
        this.phase = 'choose';
        return this.choose(readJoypad);
      }
      case 'input-delay':
        this.wait -= 1;
        if (this.wait <= 0) this.phase = 'choose';
        return 'busy';
      case 'choose':
        return this.choose(readJoypad);
      case 'sound-wait':
        if (!isSoundFinished()) return 'busy';
        playSFX(this.outcome?.sound ?? 'heal_hp');
        if (this.outcome?.effect === 'hp') {
          const mon = this.party[this.slot];
          this.anim = new HpBarAnimation(this.outcome.oldHp, this.outcome.newHp, mon.maxHp);
          this.phase = 'animate';
          return this.animate();
        }
        return this.beginMessage();
      case 'animate':
        return this.animate();
      case 'after-anim':
        return this.beginMessage();
      case 'msg-clear':
      case 'msg-palette':
      case 'msg-text':
      case 'msg-show':
        return this.message();
      case 'msg-hold':
        this.wait -= 1;
        if (this.wait <= 0) { this.phase = 'msg-wait'; return this.waitPress(readJoypad); }
        return 'busy';
      case 'msg-wait':
        return this.waitPress(readJoypad);
      case 'no-effect':
        return this.noEffect();
      case 'vitamin-text':
        readJoypad();
        if (!this.textBox.isComplete) return 'busy';
        if (this.vitaminUsed) this.bag.removeAt(this.bagIndex, 1);
        return this.beginReturn(true);
      case 'rare-text':
        if (!this.textBox.isComplete) return 'busy';
        this.phase = 'rare-stats';
        return 'busy';
      case 'rare-stats':
        readJoypad();
        if (!isPassPressed('a') && !isPassPressed('b')) return 'busy';
        this.textBox.dismiss();
        this.beginRareLearn(readJoypad, pressSound);
        return 'busy';
      case 'rare-learn-loading':
        if (this.learnError) throw this.learnError;
        if (this.learner) this.phase = 'rare-learn';
        return 'busy';
      case 'rare-learn': {
        this.stoneRead = readJoypad; this.stonePressSound = pressSound;
        const result = this.learner?.frame();
        if (!result) return 'busy';
        this.learner?.dispose(); this.learner = null;
        if (result.b === 1 && isFieldStatusStarter(this.party[this.slot]) &&
          (this.rareMove === 'THUNDERBOLT' || this.rareMove === 'THUNDER')) {
          setPikachuEmotionModifier(5);
          restorePikachuHappiness(getPikachuHappiness(), 0x85);
        }
        return this.afterRareLearn();
      }
      case 'pp-prompt':
        readJoypad();
        if (!this.textBox.isComplete) return 'busy';
        this.textBox.dismiss();
        this.startMoveMenu();
        return 'busy';
      case 'pp-move':
        this.moveRead = readJoypad;
        return this.advanceMoveMenu();
      case 'pp-maxed':
        readJoypad();
        if (!this.textBox.isComplete) return 'busy';
        this.textBox.dismiss();
        this.textBox.printStandalone({ program: 'RaisePPWhichTechniqueText' });
        this.phase = 'pp-prompt';
        return 'busy';
      case 'pp-result':
        readJoypad();
        if (!this.textBox.isComplete) return 'busy';
        return this.beginReturn();
      case 'stone-cry':
        if (!this.stoneProgram?.next().done) return 'busy';
        this.stoneProgram = null;
        this.textBox.printStandalone({ program: 'RefusingText' }, {
          bindings: { nameBuffer: this.party[this.slot].nickname },
        });
        this.phase = 'stone-refuse';
        return 'busy';
      case 'stone-refuse':
        readJoypad();
        if (!this.textBox.isComplete) return 'busy';
        setPikachuEmotionModifier(4);
        restorePikachuHappiness(getPikachuHappiness(), 0x82);
        return this.beginReturn();
      case 'stone-sound-wait':
        if (!isSoundFinished()) return 'busy';
        playSFX('heal_ailment');
        this.phase = 'stone-sound-finish';
        return 'busy';
      case 'stone-sound-finish':
        if (!isSoundFinished()) return 'busy';
        if (!this.evolutionPort) throw new Error('field evolution port missing');
        this.stoneRead = readJoypad; this.stonePressSound = pressSound;
        const stoneId = this.bag.items[this.bagIndex]?.id;
        const stoneByte = stoneId ? evolutionItemByte(stoneId) : undefined;
        if (stoneByte === undefined) throw new Error('evolution stone lost its item byte');
        this.stoneProgram = this.evolutionPort.present(this.party, this.slot, stoneByte, true,
          () => this.stoneRead(), () => this.stonePressSound(), state => this.learnEvolutionMove(state));
        this.stoneProgram.next();
        this.phase = 'stone-evolution';
        return 'busy';
      case 'stone-evolution':
        this.stoneRead = readJoypad; this.stonePressSound = pressSound;
        if (!this.stoneProgram?.next().done) return 'busy';
        this.stoneProgram = null;
        return this.finishEvolutionUse();
      case 'stone-learn-loading':
      case 'stone-learn':
        this.stoneRead = readJoypad; this.stonePressSound = pressSound;
        if (this.learnError) throw this.learnError;
        if (!this.stoneProgram?.next().done) return 'busy';
        this.stoneProgram = null;
        this.learner?.dispose(); this.learner = null;
        return this.finishEvolutionUse();
      case 'return-delay':
        this.returnAge++;
        // The default palette (2 held + Delay3) and the white Delay3 (8), then player/font/text-box copies (26),
        // then RestoreScreenTilesAndReloadTilePatterns' default palette (2 held + Delay3) and its Delay3 (#73).
        if (this.returnAge === (this.vitaminReturn ? 3 : 8)) this.transfer.enabled = false;
        if (this.returnAge === (this.vitaminReturn ? 29 : 34)) { this.transfer.enabled = true; holdVBlank(); }
        if (this.returnAge === (this.vitaminReturn ? 38 : 43)) {
          this.phase = 'return-list';
          this.showsParty = false;
          this.listFrames = 1;
          return 'start-list';
        }
        return 'busy';
      case 'return-list':
        this.listFrames += 1;
        if (this.listFrames === 13) this.paletteWhite = false;
        return this.listFrames === 13 ? 'done' : 'run-list';
      default:
        return 'busy';
    }
  }

  render(): void {
    if (this.phase === 'stone-learn-loading' || this.phase === 'stone-learn') {
      // Evolution_PartyMonLoop: ClearScreen after IntoText's 40 frames, then LearnMoveFromLevelUp on the blank screen.
      fillRect(0, 0, GB_WIDTH, GB_HEIGHT, 0);
      this.learner?.render();
      return;
    }
    if (this.showsParty) {
      this.partyMenu.render();
      if (this.phase === 'rare-stats' || this.phase === 'rare-learn-loading' || this.phase === 'rare-learn')
        for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) {
          const glyph = this.rareStatsTiles.at(x, y);
          if (glyph !== null) drawScreenTile(glyph, x * TILE_SIZE, y * TILE_SIZE);
        }
      // The evolution's cleared screen goes under LearnMoveFromLevelUp's menus, which the program draws on it.
      if (this.phase === 'stone-evolution') this.evolutionPort?.render();
      this.learner?.render();
      // The PP prompt's `done` leaves its box on screen; .relearnmenu draws the move box at (4,7) over it,
      // its bottom border taking row 12 (item_effects.asm .printWhichTechniqueMessage; note 355 §23-§24).
      if (this.phase === 'pp-move') this.textBox.renderRetained();
      if (this.phase === 'pp-move') for (let y = 7; y <= 12; y++) for (let x = 4; x <= 19; x++) {
        const glyph = this.moveTiles.at(x, y);
        if (glyph !== null) drawScreenTile(glyph, x * TILE_SIZE, y * TILE_SIZE);
      }
    }
  }

  /**
   * HandlePartyMenuInput: one Joypad read every frame (.loop2). A key it does not watch
   * goes back to .loop1, whose Delay3 reads nothing (review note 46 F-1).
   */
  private choose(readJoypad: () => void): MedicineStep {
    if (!this.partyMenu.ownsInput) readJoypad(); // sleeping prompt owns its TextBox reads
    const closed = this.partyMenu.update(isPassPressed);
    if (!closed) {
      if (UNWATCHED.some(key => isPassPressed(key))) {
        this.phase = 'input-delay';
        this.wait = 2;
      }
      return 'busy';
    }
    if (this.partyMenu.chosenIndex < 0) return this.beginReturn();
    this.slot = this.partyMenu.chosenIndex;
    const itemId = this.bag.items[this.bagIndex]?.id;
    const mon = this.party[this.slot];
    if (!itemId || !mon) return this.beginReturn();
    if (itemId === 'RARE_CANDY') {
      // ItemUseMedicine: cp CALCIUM + 1 / jr nc, .noHappinessBoost. RARE_CANDY ($28) skips USEDITEM (Grok §75).
      const state = applyFieldRareCandy(mon);
      this.partyMenu.promptVisible = false;
      this.partyMenu.cursorVisible = false;
      if (!state) {
        this.textBox.printStandalone({ program: 'VitaminNoEffectText' });
        this.vitaminUsed = false;
        this.phase = 'vitamin-text';
      } else {
        this.rareStatsTiles.reset();
        printStatsBox(state, this.rareStatsTiles, 1);
        this.textBox.printStandalone({ program: 'RareCandyText' }, {
          bindings: { nameBuffer: mon.nickname, curEnemyLevel: mon.level },
        });
        this.phase = 'rare-text';
      }
      return 'busy';
    }
    if (EVOLUTION_STONES.has(itemId)) {
      const eligible = stoneEvolution(mon.species, itemId) !== null;
      this.partyMenu.promptVisible = false;
      this.partyMenu.cursorVisible = false;
      if (!eligible) {
        this.textBox.printStandalone({ program: 'ItemUseNoEffectText' });
        this.phase = 'no-effect';
      } else if (isFieldStatusStarter(mon)) {
        // PikachuCry28 is row 28, index 27 of PikachuCriesPointerTable;
        // the audio loader names its file by pret's 1-based cry number.
        this.stoneProgram = playPikachuSoundClip(28);
        this.phase = 'stone-cry';
      } else {
        this.phase = 'stone-sound-wait';
      }
      return 'busy';
    }
    if (itemId === 'PP_UP' || itemId === 'ETHER' || itemId === 'MAX_ETHER' || itemId === 'ELIXER' || itemId === 'MAX_ELIXER') {
      if (itemId === 'ETHER' || itemId === 'MAX_ETHER') {
        this.partyMenu.promptVisible = false;
        this.textBox.printStandalone({ program: 'RestorePPWhichTechniqueText' });
        this.phase = 'pp-prompt';
      } else if (itemId === 'PP_UP') {
        this.partyMenu.promptVisible = false;
        this.textBox.printStandalone({ program: 'RaisePPWhichTechniqueText' });
        this.phase = 'pp-prompt';
      } else this.applyPP(itemId, 0);
      return 'busy';
    }
    // The screen keeps this row's picture (bar, color, number, status) until the result
    // redraw; UpdateHPBar2 changes only the bar tiles and the number (note 46 F-2).
    const frozen: FrozenRow = {
      pixels: staticHpBarPixels(mon.currentHp, mon.maxHp), shownHp: mon.currentHp, status: mon.status,
    };
    if (VITAMINS.includes(itemId as typeof VITAMINS[number])) {
      const oldMaxHp = mon.maxHp;
      const result = applyFieldVitamin(itemId, mon);
      this.vitaminUsed = result.used;
      this.partyMenu.setHpOverride(this.slot, { ...frozen, maxHp: oldMaxHp, colorPixels: frozen.pixels });
      this.partyMenu.promptVisible = false;
      if (result.used) playSFX('heal_ailment');
      this.textBox.printStandalone({ program: result.used ? 'VitaminStatRoseText' : 'VitaminNoEffectText' }, {
        bindings: result.used ? { nameBuffer: mon.nickname, stringBuffer: result.statName ?? '' } : undefined,
      });
      this.phase = 'vitamin-text';
      return 'busy';
    }
    const outcome = applyFieldMedicine(itemId, mon);
    this.outcome = outcome;
    if (outcome.effect !== 'none') {
      this.frozen = frozen;
      this.partyMenu.setHpOverride(this.slot, { ...frozen, colorPixels: frozen.pixels });
    }
    if (outcome.effect === 'none') {
      this.partyMenu.promptVisible = false;
      this.textBox.printStandalone({ program: 'ItemUseNoEffectText' });
      this.phase = 'no-effect';
      return 'busy';
    }
    this.bag.removeAt(this.bagIndex, 1);
    this.phase = 'sound-wait';
    return 'busy';
  }

  private startMoveMenu(): void {
    const state = new BattleState();
    encodePartyMon(state, this.slot, worldPartyRecord(this.party[this.slot]));
    state.wWhichPokemon = this.slot;
    state.wMoveMenuType = 2;
    state.wPlayerMoveListIndex = 0;
    this.moveState = state;
    this.moveTiles.reset();
    const names = moveMenuNameSource(state);
    this.moveProgram = moveSelectionMenu(battleContext(state), {
      tiles: this.moveTiles,
      ...names,
      getMove: () => { throw new Error('type-2 menu does not read move records'); },
      readJoypad: () => this.moveRead(),
      pressSound: () => playSFX('press_ab'),
      printText: function* (): Program { return; },
      loadScreenTilesFromBuffer1: () => {},
    });
    this.moveProgram.next(); // Draw .relearnmenu and wait for HandleMenuInput.
    this.phase = 'pp-move';
  }

  private advanceMoveMenu(): MedicineStep {
    const result = this.moveProgram?.next();
    if (!result?.done) return 'busy';
    this.moveProgram = null;
    this.moveTiles.reset();
    if (!result.value.zero) {
      // .chooseMon reopens the full chooser, with its normal item-use prompt.
      this.partyMenu.showForItem(this.party, this.textBox);
      this.partyMenu.promptVisible = false;
      this.opening = new PartyMenuOpening(this.textBox, this.transfer, 'PartyMenuItemUseText');
      this.paletteWhite = true;
      this.phase = 'opening';
      return 'busy';
    }
    const itemId = this.bag.items[this.bagIndex]?.id;
    if (itemId) this.applyPP(itemId, this.moveState?.wCurrentMenuItem ?? 0);
    return 'busy';
  }

  private applyPP(itemId: string, moveSlot: number): void {
    this.ppUsed = applyFieldPP(itemId, this.party[this.slot], moveSlot);
    this.partyMenu.promptVisible = false;
    this.partyMenu.cursorVisible = false;
    if (itemId === 'PP_UP') {
      const state = this.moveState;
      if (!state) throw new Error('PP Up selection lost its move state');
      state.wNamedObjectIndex = state.mem[selectedPartyMoveOffset(state)]!;
      getMoveName(state);
      copyMoveNameToStringBuffer(state);
      const stringBuffer = moveNameBinding(state);
      if (!this.ppUsed) {
        this.textBox.printStandalone({ program: 'PPMaxedOutText' }, { bindings: { stringBuffer } });
        this.phase = 'pp-maxed';
        return;
      }
      this.bag.removeAt(this.bagIndex, 1);
      playSFX('heal_ailment');
      this.textBox.printStandalone({ program: 'PPIncreasedText' }, { bindings: { stringBuffer } });
      this.phase = 'pp-result';
      return;
    }
    if (this.ppUsed) {
      this.bag.removeAt(this.bagIndex, 1);
      playSFX('heal_ailment');
    }
    this.textBox.printStandalone({ program: this.ppUsed ? 'PPRestoredText' : 'ItemUseNoEffectText' });
    this.phase = 'pp-result';
  }

  private finishStone(): MedicineStep {
    this.bag.removeAt(this.bagIndex, 1);
    return this.beginReturn();
  }

  private finishEvolutionUse(): MedicineStep {
    return this.rareEvolution ? this.finishRareCandy() : this.finishStone();
  }

  /** EvolutionAfterBattle's own LearnMoveFromLevelUp; this owns frames until the shared call returns. */
  private *learnEvolutionMove(state: BattleState): Program<{ b: number }> {
    const moveId = state.mem[D.wMoveNum];
    this.learner = null;
    this.learnError = null;
    this.phase = 'stone-learn-loading';
    const learnerRef: { current: FieldLearnMove | null } = { current: null };
    let failed: unknown = null;
    void createFieldLearnMove(this.party[this.slot], moveId, {
      textBox: this.textBox,
      readJoypad: () => this.stoneRead(),
      pressSound: () => this.stonePressSound(),
    }).then(value => { learnerRef.current = this.learner = value; }, error => { failed = error; });
    while (!learnerRef.current) {
      if (failed !== null) throw failed;
      yield 'serviced';
    }
    this.phase = 'stone-learn';
    for (;;) {
      const activeLearner = learnerRef.current;
      if (!activeLearner) { yield 'serviced'; continue; }
      const result = activeLearner.frame();
      if (result) {
        activeLearner.dispose(); this.learner = null;
        this.phase = 'stone-evolution';
        return result;
      }
      yield 'serviced';
    }
  }

  private beginRareLearn(readJoypad: () => void, pressSound: () => void): MedicineStep {
    const mon = this.party[this.slot];
    const entry = mon.species.learnset.find(row => row.level === mon.level);
    if (!entry || mon.moves.some(move => move.id === entry.move)) return this.afterRareLearn();
    const move = getMove(entry.move);
    if (!move) throw new Error(`level-up move ${entry.move} missing`);
    this.rareMove = entry.move;
    this.stoneRead = readJoypad; this.stonePressSound = pressSound;
    this.phase = 'rare-learn-loading';
    void createFieldLearnMove(mon, move.id, {
      textBox: this.textBox,
      readJoypad: () => this.stoneRead(),
      pressSound: () => this.stonePressSound(),
    }).then(learner => { this.learner = learner; }, error => { this.learnError = error; });
    return 'busy';
  }

  private afterRareLearn(): MedicineStep {
    const mon = this.party[this.slot];
    if (isFieldStatusStarter(mon)) {
      modifyPikachuHappiness('LEVELUP');
      setPikachuSpawnState(3);
    }
    if (!this.evolutionPort) throw new Error('field evolution port missing');
    this.rareEvolution = true;
    this.stoneProgram = this.evolutionPort.present(this.party, this.slot, 0x28, false,
      () => this.stoneRead(), () => this.stonePressSound(), state => this.learnEvolutionMove(state));
    this.stoneProgram.next();
    this.phase = 'stone-evolution';
    return 'busy';
  }

  private finishRareCandy(): MedicineStep {
    this.bag.removeAt(this.bagIndex, 1);
    return this.beginReturn(true);
  }

  private animate(): MedicineStep {
    const anim = this.anim;
    if (!anim) return this.beginMessage();
    const frame = anim.tick();
    const frozen = this.frozen;
    this.partyMenu.setHpOverride(this.slot, {
      pixels: frame.pixels, shownHp: frame.shownHp,
      colorPixels: frozen?.pixels ?? frame.pixels, status: frozen?.status ?? null,
    });
    if (frame.done) this.phase = 'after-anim';
    return 'busy';
  }

  /** .showHealingItemMessage: transfer off; the old screen stays until the redraw transfers. */
  private beginMessage(): MedicineStep {
    this.transfer.enabled = false;
    this.phase = 'msg-clear';
    this.wait = 3;
    return 'busy';
  }

  private message(): MedicineStep {
    this.wait -= 1;
    if (this.wait > 0) return 'busy';
    if (this.phase === 'msg-clear') {
      this.phase = 'msg-palette';
      // SET_PAL_PARTY_MENU: 2 held frames E+4..E+5, then CGB Delay3 E+6..E+8, before PrintText (#73).
      holdVBlank();
      this.wait = 5;
    } else if (this.phase === 'msg-palette') {
      this.phase = 'msg-text';
      this.wait = 3;
      // RedrawPartyMenu's PrintText: its box replaces the prompt.
      this.partyMenu.promptVisible = false;
      const outcome = this.outcome;
      const mon = this.party[this.slot];
      if (outcome) {
        this.textBox.printStandalone({ program: outcome.program }, {
          noDelay: true,
          bindings: { nameBuffer: mon ? mon.nickname : '', hpDifference: outcome.newHp - outcome.oldHp },
        });
      }
    } else if (this.phase === 'msg-text') {
      this.phase = 'msg-show';
      this.wait = 3;
      this.transfer.enabled = true;
      // The redraw becomes visible: the row's new HP, bar color and status, and no cursor
      // (ErasePartyMenuCursors).
      this.partyMenu.setHpOverride(this.slot, null);
      this.partyMenu.cursorVisible = false;
      this.frozen = null;
    } else {
      this.phase = 'msg-hold';
      this.wait = 50;
    }
    return 'busy';
  }

  /** ItemUseNoEffectText's prompt. The bag's frame ticks the text box (note 46 F-3). */
  private noEffect(): MedicineStep {
    if (!this.textBox.isComplete) return 'busy';
    return this.beginReturn();
  }

  private waitPress(readJoypad: () => void): MedicineStep {
    readJoypad();
    if (!isPassPressed('a') && !isPassPressed('b')) return 'busy';
    if (this.textBox.active) this.textBox.dismiss();
    return this.beginReturn();
  }

  private beginReturn(vitamin = false): MedicineStep {
    if (this.textBox.active) this.textBox.dismiss();
    this.paletteWhite = true;
    this.showsParty = true;
    this.partyMenu.promptVisible = false;
    this.phase = 'return-delay';
    this.vitaminReturn = vitamin;
    // ItemUseMedicine's .done default palette (2 held + Delay3), then START's 37-frame restore; list at P+43.
    if (!vitamin) holdVBlank();
    this.returnAge = 0;
    this.listFrames = 0;
    return 'busy';
  }
}

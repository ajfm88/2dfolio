// Party menu — view and manage the player's Pokemon party
// Full-screen display with Pokemon list, stats page, and switch functionality

import { GB_WIDTH, GB_HEIGHT, TILE_SIZE } from '../core';
import { fillRect, drawFadeOverlay } from '../renderer';
import { isPressed, isPassPressed, readJoypad } from '../input';
import { TextBox, type TextDisplayHost } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { PartyMenuOpening } from './party_menu_opening';
import { drawText, drawBox, drawScreenTile } from './menu_render';
import { ScreenTiles } from './screen_tiles';
import type { TextBindings } from '../text/text_runner';
import type { Program } from '../battle/battle_menu_context';
import { drawPartyIcon, loadPartyIcons } from './party_icons';
import { isSoundFinished, playSFX } from '../audio';
import { clearAlarmForHeal } from '../audio/low_health_alarm';
import type { BattlePokemon } from '../battle';
import type { StatusCondition } from '../battle/types';
import type { GameButton } from '../core';
import { getTextPrograms } from '../text/program_data';
import { formatHpFraction, HpBarAnimation, PARTY_HP_FRACTION_COL } from './hp_bar';
import { HealMessage, freezeRow, tickHealBar, type FrozenRow } from './heal_presentation';
import { applySoftboiled, softboiledHappiness, softboiledRefused } from './field_softboiled';
import { getPartyAndBillsSavedMenuItem, setPartyAndBillsSavedMenuItem } from '../list_state';
import { StatusScreenSession, isFieldStatusStarter, type StatusScreenOptions } from './status_screen';
import { loadPartyTiles, drawTileHpBar, drawLevel } from './party_tiles';
import { isStarterPikachu } from '../pikachu/pikachu_follower';
import { isPikachuFollowingDisabled } from '../pikachu/pikachu_following';
import { holdVBlank, takeHeldFrame } from '../core/vblank_hold';
import { suspendTileAnimations } from '../overworld/tile_animation';
import { MenuInput } from './menu_input';
import { getFieldMoveData } from './field_move_data';
import { canCutTile, fieldMoveMenuLayout, fieldMovesFor, type FieldMoveEntry } from './field_move_menu';
import { canUseEscapeRope, isOutsideMap } from '../overworld/escape_rope';
import { nextPartyMenuRedrawFrame } from './party_menu_redraw';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { setStrengthActive } from '../events';
export { loadPartyTiles, drawTileHpBar, drawLevel } from './party_tiles';

type PartyState = 'list' | 'submenu' | 'switch_target' | 'stats' | 'field_text' | 'returning' | 'surf_sound_wait' | 'surf_whiteout'
  | 'choose_user' | 'softboiled';

/** One row of a SOFTBOILED heal: its slot, the picture the screen keeps, and the HP the heal moves it between. */
interface SoftboiledBar { slot: number; frozen: FrozenRow; oldHp: number; newHp: number; maxHp: number }
/** SOFTBOILED from START's submenu to the list's return. `user` is the saved cursor the menu returns to. */
interface SoftboiledSession {
  readonly user: number;
  target: number;
  phase: 'user-sound' | 'user-bar' | 'target-sound' | 'target-bar' | 'after-bars' | 'message';
  bars: { user: SoftboiledBar; target: SoftboiledBar } | null;
  anim: HpBarAnimation | null;
}

export interface PartyMenuFieldContext {
  hasBadge: (flag: string) => boolean;
  mapName: string;
  tileset: string;
  tileInFront: number;
  surfAllowed?: () => 'CyclingIsFunText' | 'CurrentTooFastText' | null;
  useSurf?: (starter: boolean) => 'get-on' | 'get-off' | 'no-place' | 'failed';
  surfSoundFinished?: () => boolean;
  surfStartMusic?: () => void;
  surfReloadWalkingSheet?: () => void;
}

const ENTRY_HEIGHT = 16; // 2 tiles per Pokemon entry (matches assembly: 2 * SCREEN_WIDTH)
// Layout matches assembly: hlcoord 3, 0 for names, OAM X=$10 (screen X=8) for icons
const NAME_X = 3 * TILE_SIZE;   // column 3 = 24px (assembly: hlcoord 3, 0)
const ICON_X = TILE_SIZE;       // column 1 = 8px (assembly: OAM X=$10, screen X=8)
const LEVEL_X = 13 * TILE_SIZE; // column 13 = 104px (assembly: name + 10 columns)
const HP_X = 4 * TILE_SIZE;     // column 4 = 32px (assembly: SCREEN_WIDTH + 1 from col 3)
// Bottom text box occupies rows 12-17 (standard Game Boy text box area)
const TEXTBOX_Y = 12 * TILE_SIZE; // 96px

// ──── Tile-based HP bar (same approach as battle_ui.ts) ────
/** A no-delay party prompt: the root far-calls its text, and `<DONE>` is not drawn. */
function linesOfProgram(program: string): string[] {
  const programs = getTextPrograms();
  let ops = programs[program] ?? [];
  const first = ops[0];
  if (ops.length === 1 && first?.op === 'far') ops = programs[first.program] ?? [];
  const text = ops.find(op => op.op === 'text');
  const raw = text?.op === 'text' ? text.text : '';
  return raw.replace(/<(?:DONE|PROMPT)>$/, '').split('\n');
}

/** A party row drawn from an earlier picture than the party data (see PartyMenu.hpOverride). */
export interface PartyRowOverride {
  pixels: number;
  shownHp: number;
  maxHp?: number;
  /** The bar's color comes from this length (the last static draw). Defaults to `pixels`. */
  colorPixels?: number;
  /** The status text of the last static draw. Undefined keeps the party data's. */
  status?: StatusCondition;
}

export type BattlePartyChoice = { kind: 'chosen'; slot: number } | { kind: 'cancelled' };

/** wPartyMenuTypeOrMessageID values the battle's chooser uses (constants/menu_constants.asm). */
export const NORMAL_PARTY_MENU = 0;
export const BATTLE_PARTY_MENU = 2;
export type BattleChoiceMenuType = typeof NORMAL_PARTY_MENU | typeof BATTLE_PARTY_MENU;
/** RedrawPartyMenu_'s .printMessage (party_menu.asm:182–198) indexes PartyMenuMessagePointers (:237–243). */
function battleChoiceMessage(menuType: BattleChoiceMenuType): 'PartyMenuNormalText' | 'PartyMenuBattleText' {
  return menuType === BATTLE_PARTY_MENU ? 'PartyMenuBattleText' : 'PartyMenuNormalText';
}

export class PartyMenu {
  private party: BattlePokemon[] = [];
  private cursor = 0;
  private state: PartyState = 'list';
  private subCursor = 0;
  private switchFrom = -1; // index of Pokemon being switched
  private frameCounter = 0;
  private stats: StatusScreenSession | null = null;
  private opening: PartyMenuOpening | null = null;
  private readonly openingTextBox: TextBox;
  /** The heal message's frames, shared with the bag's POTION (heal_presentation.ts). */
  private readonly heal: HealMessage;
  constructor(textHost?: TextDisplayHost, private readonly statusVoice?: StatusScreenOptions['voice']) {
    this.openingTextBox = new TextBox(textHost);
    this.heal = new HealMessage({ textBox: this.openingTextBox, transfer: textBgTransfer, partyMenu: this },
      () => this.printSoftboiledMessage(), () => this.showSoftboiledRedraw());
  }
  /** The SOFTBOILED use in progress, from the submenu's choice until the list's return. */
  private softboiled: SoftboiledSession | null = null;
  /** GoBackToPartyMenu's target: the list, or SOFTBOILED's chooser (its first read is R+18 too). */
  private fieldReturnTo: 'list' | 'choose_user' = 'list';
  /** The START submenu's box stays drawn through the first frames of a return that came from the submenu (the default). */
  private fieldReturnSubmenuBox = false;
  /** The row the redraw puts the cursor on; until it erases the old screen, the old cursor stays where it was drawn. */
  private fieldReturnCursor: number | null = null;
  private sleepingText: TextBox | null = null;
  private fieldResultText: string | null = null;
  private fieldReturnAge: number | null = null;
  private fieldReturnRefusal = false;
  private fieldMoveEntries: FieldMoveEntry[] = [];
  private fieldMoveSelected: 'FLASH' | null = null;
  private cutMonName: string | null = null;
  private fieldMoveSuccess: 'DIG' | 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF' | 'FLY' | null = null;
  private fieldMovePreparation: 'TELEPORT' | null = null;
  private fieldResultMove: 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF' | null = null;
  private fieldResultWait = 0;
  private fieldResultWaitStarted = false;
  private surfPending: 'get-on' | 'get-off' | null = null;
  private surfWhiteFrames = 0;
  private strengthStage: 'primary' | 'cry' | 'delay' | 'secondary' | null = null;
  private strengthCry: Program | null = null;
  private strengthDelay = 0;
  private strengthName = '';
  private strengthSpecies = 0;
  takeCutMonName(): string | null { const name = this.cutMonName; this.cutMonName = null; return name; }
  takeFieldMoveSuccess(): 'DIG' | 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF' | 'FLY' | null {
    const move = this.fieldMoveSuccess;
    this.fieldMoveSuccess = null;
    if (move) {
      this.fieldResultText = null;
      this.fieldResultMove = null;
      this.openingTextBox.dismiss();
      this.strengthStage = null;
      this.strengthCry = null;
    }
    return move;
  }
  takeFieldMovePreparation(): 'TELEPORT' | null {
    const move = this.fieldMovePreparation;
    this.fieldMovePreparation = null;
    return move;
  }
  takeFieldMoveSelected(): 'FLASH' | null {
    const move = this.fieldMoveSelected;
    this.fieldMoveSelected = null;
    return move;
  }
  private fieldMenuInput: MenuInput | null = null;
  private itemTextBox: TextBox | null = null;
  private machineAble: ((mon: BattlePokemon) => boolean) | null = null;
  private stoneAble: ((mon: BattlePokemon) => boolean) | null = null;
  /**
   * DisplayPartyMenu and GoBackToPartyMenu (home/pokemon.asm:187-205) push hTileAnimations and zero it for
   * EVERY caller; HandlePartyMenuInput pops it when it returns a choice or B (:275) or at
   * .pikachuNotFollowing (:301), before the caller's next step. This is that pair, one seam for START,
   * the field item uses, the TM and the script's party choice. Battle callers run with the flag at 0.
   */
  private tileAnimationRestore: (() => void) | null = null;
  private suspendTileAnimationsForList(): void {
    // A push this menu never popped is dropped, not applied: it would overwrite the flag a map load set since.
    this.tileAnimationRestore = suspendTileAnimations();
  }
  private restoreTileAnimationsFromList(): void {
    this.tileAnimationRestore?.();
    this.tileAnimationRestore = null;
  }
  /** The stats session owns actual reads and its one BG-transfer tick. */
  get statusScreenActive(): boolean { return this.stats !== null; }
  get ownsInput(): boolean {
    return this.statusScreenActive || this.opening !== null || this.sleepingText !== null
      || (this.mode === 'overworld' && (this.state === 'submenu' || this.state === 'softboiled'
        || this.fieldResultText !== null || this.fieldReturnAge !== null));
  }
  get paletteWhite(): boolean { return this.opening?.paletteWhite ?? this.stats?.paletteWhite ?? false; }

  // useItem is the bag's medicine menu: A picks, B cancels, no submenu. battle_choice is the battle's own.
  private mode: 'overworld' | 'useItem' | 'battle_choice' | 'field_choice' = 'overworld';
  /** Opaque writes cover the pixel party list; null releases a cell back to it. */
  readonly choiceOverlay = new ScreenTiles();
  private choiceForced = false;
  private choiceDelay = 3;
  private choiceRedrawAge: number | null = null;
  private choiceTextActive = false;
  /** PartyMenuMessagePointers[wPartyMenuTypeOrMessageID] (party_menu.asm:237–243) for the list's own prompt. */
  private listMessage: 'PartyMenuNormalText' | 'PartyMenuBattleText' | 'PartyMenuItemUseText' = 'PartyMenuNormalText';
  /** wCurrentMenuItem's source for the battle's USE_ITEM menu. */
  get itemCursor(): number { return this.cursor; }
  /** useItem: the chosen slot, or -1 when B cancelled. */
  chosenIndex = -1;
  /** False while a result or no-effect PrintText owns the bottom box. */
  promptVisible = true;
  /**
   * One row's picture while the screen still shows the pre-use draw: UpdateHPBar2 writes
   * only the bar tiles and the HP number, and the palette (bar color) and the status text
   * change only at the next RedrawPartyMenu_. The party data already holds the new values.
   */
  private hpOverride: (PartyRowOverride | null)[] = [];
  /** PlaceUnfilledArrowMenuCursor after a choice; ErasePartyMenuCursors on the result redraw. */
  cursorGlyph: '▶' | '▷' = '▶';
  cursorVisible = true;

  show(party: BattlePokemon[]): void {
    this.choiceOverlay.reset(); this.choiceRedrawAge = null; this.choiceTextActive = false;
    this.listMessage = 'PartyMenuNormalText';
    this.party = party;
    this.state = 'list';
    this.stats = null;
    this.opening = null;
    this.sleepingText = null;
    this.fieldResultText = null;
    this.fieldReturnAge = null;
    this.softboiled = null;
    this.fieldReturnTo = 'list';
    this.fieldReturnSubmenuBox = false;
    this.fieldReturnCursor = null;
    this.fieldMoveEntries = [];
    this.fieldMoveSelected = null;
    this.cutMonName = null;
    this.fieldMoveSuccess = null;
    this.fieldMovePreparation = null;
    this.fieldResultMove = null;
    this.fieldResultWait = 0;
    this.fieldResultWaitStarted = false;
    this.surfPending = null;
    this.surfWhiteFrames = 0;
    this.strengthStage = null;
    this.strengthCry = null;
    this.strengthDelay = 0;
    this.strengthName = '';
    this.strengthSpecies = 0;
    this.fieldMenuInput = null;
    this.itemTextBox = null;
    this.machineAble = null;
    this.stoneAble = null;
    this.promptVisible = true;
    this.subCursor = 0;
    this.switchFrom = -1;
    this.frameCounter = 0;
    this.mode = 'overworld';
    this.chosenIndex = -1;
    this.hpOverride = [];
    this.cursorGlyph = '▶';
    this.cursorVisible = true;
    this.suspendTileAnimationsForList(); // DisplayPartyMenu
    this.cursor = party.length === 0 ? 0 : Math.min(getPartyAndBillsSavedMenuItem(), party.length - 1);
    loadPartyIcons();
    loadPartyTiles();
  }

  /** START → POKéMON uses DisplayPartyMenu; battle and item-use keep their own hosts. */
  open(party: BattlePokemon[]): void {
    this.show(party);
    this.beginOpening();
  }

  /** LoadTownMap_Fly's B path: jp StartMenu_Pokemon runs a full opening on the retained party/cursor. */
  reopenAfterFly(): void {
    this.cursorGlyph = '\u25b6'; // DisplayPartyMenu places the menu cursor afresh
    this.state = 'list';
    this.beginOpening();
    this.suspendTileAnimationsForList();
  }

  /** Battle hand-off: the shared C+24 opening, with the battle owning its palette frames.
   * menuType is wPartyMenuTypeOrMessageID: PKMN writes NORMAL_PARTY_MENU (core.asm:2419, 2438),
   * ChooseNextMon and SHIFT write BATTLE_PARTY_MENU (core.asm:1126, 1427). */
  openBattleChoice(party: BattlePokemon[], options: { forceChoose: boolean; menuType: BattleChoiceMenuType }): void {
    this.show(party);
    this.mode = 'battle_choice'; this.choiceForced = options.forceChoose; this.choiceDelay = 3;
    this.listMessage = battleChoiceMessage(options.menuType);
    this.beginOpening();
  }

  /** NORMAL DisplayPartyMenu for a field caller that consumes the selected slot. */
  openFieldChoice(party: BattlePokemon[]): void {
    this.show(party);
    this.mode = 'field_choice'; this.choiceForced = false; this.choiceDelay = 3;
    this.beginOpening();
  }

  /** PartyMenuInit + RedrawPartyMenu, not the full white/icon opening.
   * 4 HP copies, SET_PAL_PARTY_MENU (R+5..6 held, R+7..9 Delay3), PrintText's Delay3,
   * the enabled Delay3 and HandleMenuInput_'s: first read R+18. The battle host owns the command. */
  goBackToChoice(menuType: BattleChoiceMenuType): void {
    this.listMessage = battleChoiceMessage(menuType);
    this.cursor = this.party.length ? Math.min(getPartyAndBillsSavedMenuItem(), this.party.length - 1) : 0;
    this.cursorGlyph = '▶'; this.chosenIndex = -1; this.choiceForced = false;
    this.choiceRedrawAge = 0; this.choiceDelay = 3; this.promptVisible = false;
    textBgTransfer.enabled = false;
    this.suspendTileAnimationsForList(); // GoBackToPartyMenu
  }

  /** The battle host must run SET_PAL_PARTY_MENU before the next opening or redraw frame. */
  get partyPaletteDue(): boolean { return this.opening?.paletteCommandDue ?? this.choiceRedrawAge === 4; }

  /** Own exactly one BG tick, including while a submenu is on this retained layer. */
  presentBattleChoice(): void {
    if (this.choiceTextActive) this.captureBattleChoiceText();
    if (textBgTransfer.enabled) this.choiceOverlay.copyShownThird(textBgTransfer.nextPortion);
    if (this.opening) this.opening.present();
    else if (this.openingTextBox.active) this.openingTextBox.update();
    else textBgTransfer.tick();
    if (this.choiceTextActive) this.captureBattleChoiceText();
  }

  /** PrintText cells become ordinary retained tiles; shown cells still copy only on their VBlank. */
  private captureBattleChoiceText(): void {
    const snapshot = this.openingTextBox.saveScreen();
    if (!snapshot.border) return;
    this.choiceOverlay.textBoxBorder(0, 12, 4, 18);
    for (let row = 1; row <= 4; row++) for (let col = 1; col <= 18; col++)
      this.choiceOverlay.put(col, 12 + row, snapshot.buffer[row * 20 + col]);
  }

  frameBattleChoice(read: () => void = readJoypad, sound: () => void = () => playSFX('press_ab'), held = false): BattlePartyChoice | null {
    // The field palette command holds the CPU as well as VBlank for two frames.
    if (!held && this.mode === 'field_choice' && takeHeldFrame()) return null;
    if (!held) this.presentBattleChoice();
    if (this.sleepingText) {
      if (!this.sleepingText.isComplete) return null;
      this.sleepingText.dismiss(); this.sleepingText = null;
      return { kind: 'cancelled' };
    }
    if (this.opening) {
      const ready = this.opening.frame(); this.promptVisible = !this.opening.paletteWhite;
      if (!ready) return null;
      this.opening = null; this.choiceDelay = 0;
    } else if (this.choiceRedrawAge !== null) {
      const frame = nextPartyMenuRedrawFrame(this.choiceRedrawAge);
      this.choiceRedrawAge = frame.age;
      if (frame.restoreTransfer) { this.choiceOverlay.release(0, 0, 18, 20); textBgTransfer.enabled = true; }
      if (frame.printPrompt) this.openingTextBox.printStandalone({ program: this.listMessage }, { noDelay: true });
      if (frame.enableTransfer) textBgTransfer.enabled = true;
      if (frame.showPrompt) { this.openingTextBox.dismiss(); this.promptVisible = true; }
      if (!frame.done) return null;
      this.choiceRedrawAge = null; this.choiceDelay = 0;
    }
    if (this.choiceDelay > 0 && --this.choiceDelay > 0) return null;
    read();
    const pressed = isPassPressed;
    const a = pressed('a'), b = pressed('b');
    // A-only watches still return the raw B bit on A+B. A suppresses vertical movement.
    if (!a && this.choiceForced && b) {
      if (pressed('up')) this.cursor = (this.cursor - 1 + this.party.length) % this.party.length;
      else if (pressed('down')) this.cursor = (this.cursor + 1) % this.party.length;
      this.choiceDelay = 3; return null;
    }
    const closed = this.updateItemUse(pressed, sound);
    if (closed) return this.chosenIndex < 0 || !this.party.length ? { kind: 'cancelled' }
      : { kind: 'chosen', slot: this.chosenIndex };
    if (a || b || pressed('up') || pressed('down') || pressed('left') || pressed('right') || pressed('start') || pressed('select')) this.choiceDelay = 3;
    return null;
  }

  /** Party-screen PrintText owns session frames, rather than the battle TextBox. */
  *printBattleChoiceText(program: string, bindings?: TextBindings): Program {
    this.promptVisible = false; this.choiceOverlay.release(0, 12, 6, 20);
    this.openingTextBox.printStandalone({ program }, { bindings });
    this.choiceTextActive = true; this.captureBattleChoiceText();
    while (!this.openingTextBox.isComplete) { yield 'session'; this.presentBattleChoice(); }
    this.choiceTextActive = false;
    this.openingTextBox.dismiss();
  }

  private beginOpening(): void {
    this.promptVisible = false;
    this.opening = new PartyMenuOpening(this.openingTextBox, textBgTransfer, this.listMessage,
      this.mode === 'battle_choice' ? 'battle' : 'field');
  }

  /** DisplayPartyMenu for USE_ITEM. A returns the slot; B cancels. */
  showForItem(party: BattlePokemon[], textBox?: TextBox): void {
    this.show(party);
    this.mode = 'useItem';
    this.itemTextBox = textBox ?? null;
  }

  showForMachine(party: BattlePokemon[], textBox: TextBox, able: (mon: BattlePokemon) => boolean): void {
    this.showForItem(party, textBox);
    this.machineAble = able;
  }

  /** EVO_STONE_PARTY_MENU prints ABLE at entry + SCREEN_WIDTH + 9. */
  showForStone(party: BattlePokemon[], textBox: TextBox, able: (mon: BattlePokemon) => boolean): void {
    this.showForItem(party, textBox);
    this.stoneAble = able;
  }

  /** One row's frozen picture (see hpOverride); null returns it to the party data. */
  setHpOverride(slot: number, override: PartyRowOverride | null): void {
    this.hpOverride[slot] = override;
  }

  /**
   * Returns 'close' when the menu should be dismissed. `pressed` is the read the caller made:
   * the item-use menu passes its own Joypad read (isPassPressed); the others keep isPressed.
   */
  update(pressed: (button: GameButton) => boolean = isPressed, fieldContext?: PartyMenuFieldContext): 'close' | null {
    if (this.state === 'surf_sound_wait') {
      if (!fieldContext?.surfSoundFinished?.()) return null;
      fieldContext.surfStartMusic?.();
      if (this.surfPending === 'get-on') {
        this.surfPending = null;
        this.showFieldResult('SurfingGotOnText', { bindings: { nameBuffer: this.party[this.cursor].nickname }, success: 'SURF' });
      } else {
        this.surfPending = null;
        this.surfWhiteFrames = 7; // GBPalWhiteOutWithDelay3, then four sprite-copy frames.
        this.state = 'surf_whiteout';
      }
      return null;
    }
    if (this.state === 'surf_whiteout') {
      this.surfWhiteFrames--;
      if (this.surfWhiteFrames === 4) fieldContext?.surfReloadWalkingSheet?.();
      if (this.surfWhiteFrames === 0) { this.fieldMoveSuccess = 'SURF'; this.state = 'list'; }
      return null;
    }
    if (this.sleepingText) {
      // The bag owns its shared TextBox tick; START's party owns its standalone tick.
      if (!this.itemTextBox) this.sleepingText.update();
      if (!this.sleepingText.isComplete) return null;
      if (this.softboiled) { // SOFTBOILED's chooser: .loop after the text, which stays up until the redraw
        this.sleepingText = null;
        return this.endSoftboiled(true);
      }
      this.sleepingText.dismiss();
      this.sleepingText = null;
      this.switchFrom = -1;
      this.state = 'list';
      return 'close'; // HandlePartyMenuInput returns carry, including SWITCH targets.
    }
    if (this.fieldResultText !== null) {
      this.openingTextBox.update();
      if (!this.openingTextBox.isComplete) return null;
      if (this.fieldResultMove === 'STRENGTH') {
        if (this.strengthStage === 'primary') {
          this.strengthStage = 'cry';
          this.strengthCry = this.statusVoice?.cry(this.strengthSpecies) ?? null;
          return null;
        }
        if (this.strengthStage === 'cry') {
          if (this.strengthCry) {
            if (!this.strengthCry.next().done) return null;
            this.strengthCry = null;
          }
          this.strengthStage = 'delay';
          this.strengthDelay = 3;
          return null;
        }
        if (this.strengthStage === 'delay') {
          if (--this.strengthDelay > 0) return null;
          this.strengthStage = 'secondary';
          this.openingTextBox.dismiss();
          this.fieldResultText = '_CanMoveBouldersText';
          this.openingTextBox.printStandalone({ program: '_CanMoveBouldersText' },
            { bindings: { nameBuffer: this.strengthName } });
          return null;
        }
      }
      if (this.fieldResultMove) {
        if (this.fieldResultWait > 0 && !this.fieldResultWaitStarted) {
          this.fieldResultWaitStarted = true;
          if (this.fieldResultMove === 'TELEPORT') this.fieldMovePreparation = 'TELEPORT';
          return null;
        }
        if (this.fieldResultWait > 0 && --this.fieldResultWait > 0) return null;
        this.fieldMoveSuccess = this.fieldResultMove;
        this.fieldResultText = null;
        this.fieldResultMove = null;
        this.state = 'list';
        return null;
      }
      this.fieldResultText = null;
      if (this.softboiled) return this.endSoftboiled(true); // SOFTBOILED's refusal and no-effect texts end in .loop
      this.beginFieldReturn(true);
      return null;
    }
    if (this.fieldReturnAge !== null) return this.updateFieldReturn();
    if (this.opening) {
      this.opening.present();
      const ready = this.opening.frame();
      this.promptVisible = !this.opening.paletteWhite;
      if (!ready) return null;
      this.opening = null;
      readJoypad();
      return this.updateList(isPassPressed);
    }
    switch (this.state) {
      case 'list': return this.mode === 'useItem' ? this.updateItemUse(pressed) : this.updateList();
      case 'submenu': return this.updateSubmenu(fieldContext);
      case 'switch_target': return this.updateSwitchTarget();
      case 'stats': return this.updateStats();
      case 'field_text': return null;
      case 'returning': return this.updateFieldReturn();
      case 'choose_user': return this.updateSoftboiledChooser(pressed);
      case 'softboiled': return this.updateSoftboiled(readJoypad);
    }
  }

  /**
   * HandleMenuInput_ then HandlePartyMenuInput, for USE_ITEM: A suppresses Up/Down, which
   * wrap (wMenuWrappingEnabled); A or B plays press_ab; B is tested first, so A+B cancels.
   * The cursor is saved on either key. The chosen row gets ▷.
   */
  updateItemUse(pressed: (button: GameButton) => boolean, sound: () => void = () => playSFX('press_ab')): 'close' | null {
    const a = pressed('a');
    const b = pressed('b');
    const count = this.party.length;
    if (!a && count > 0) {
      if (pressed('up')) this.cursor = (this.cursor - 1 + count) % count;
      else if (pressed('down')) this.cursor = (this.cursor + 1) % count;
    }
    if (!a && !b) return null;
    sound();
    this.rememberCursor();
    if (this.mode !== 'battle_choice') this.cursorGlyph = '▷';
    if (!b && this.rejectSleepingStarter()) return null;
    this.restoreTileAnimationsFromList(); // HandlePartyMenuInput returns the choice or B
    this.cursorGlyph = '▷';
    this.chosenIndex = b ? -1 : this.cursor;
    return 'close';
  }

  private updateList(pressed: (button: GameButton) => boolean = isPressed): 'close' | null {
    if (pressed('up')) {
      this.cursor = (this.cursor - 1 + this.party.length) % this.party.length;
    } else if (pressed('down')) {
      this.cursor = (this.cursor + 1) % this.party.length;
    } else if (pressed('a')) {
      playSFX('press_ab');
      if (this.rejectSleepingStarter()) return null;
      this.restoreTileAnimationsFromList(); // HandlePartyMenuInput returns the choice
      if (this.mode === 'useItem') {
        this.rememberCursor();
        this.chosenIndex = this.cursor;
        return 'close';
      }
      this.rememberCursor();
      this.subCursor = 0;
      this.fieldMoveEntries = fieldMovesFor(this.party[this.cursor], getFieldMoveData());
      const layout = fieldMoveMenuLayout(this.fieldMoveEntries);
      this.fieldMenuInput = new MenuInput({ watched: ['a', 'b'], maxItem: layout.maxItem,
        topX: layout.cursorX, topY: layout.topCursorY });
      this.cursorGlyph = '\u25b7';
      this.state = 'submenu'; // StartMenu_Pokemon's field menu runs with the animation live
    } else if (pressed('b')) {
      playSFX('press_ab');
      this.restoreTileAnimationsFromList();
      this.rememberCursor();
      if (this.mode === 'useItem') this.chosenIndex = -1;
      return 'close';
    }
    return null;
  }

  private updateSubmenu(fieldContext?: PartyMenuFieldContext): 'close' | null {
    const input = this.fieldMenuInput;
    if (!input) throw new Error('field-move menu input is missing');
    const keys = input.update(readJoypad, () => playSFX('press_ab'));
    this.subCursor = input.item;
    if (!keys) return null;
    if (keys.includes('b')) {
      this.fieldMenuInput = null;
      this.beginFieldReturn(); // .loop: GoBackToPartyMenu
      return null;
    }

    const moveCount = this.fieldMoveEntries.length;
    const selected = input.item;
    this.fieldMenuInput = null;
    if (selected < moveCount) {
      this.useFieldMove(this.fieldMoveEntries[selected], fieldContext);
    } else if (selected === moveCount) {
      const mon = this.party[this.cursor];
      this.stats = new StatusScreenSession(mon, { voice: this.statusVoice, starter: isFieldStatusStarter(mon) });
      this.cursorGlyph = '\u25b6';
      this.state = 'stats';
    } else if (selected === moveCount + 1) {
      if (this.party.length > 1) {
        this.switchFrom = this.cursor;
        this.cursorGlyph = '\u25b6';
        this.state = 'switch_target';
        this.suspendTileAnimationsForList(); // .choseSwitch: GoBackToPartyMenu
      } else {
        this.cursorGlyph = '\u25b6';
        this.state = 'list';
        this.suspendTileAnimationsForList(); // jp StartMenu_Pokemon: DisplayPartyMenu again
        this.beginOpening();
      }
    } else {
      this.cursorGlyph = '\u25b6';
      this.state = 'list';
      return 'close'; // .exitMenu returns from the whole START party submenu
    }
    return null;
  }

  private useFieldMove(entry: FieldMoveEntry, context?: PartyMenuFieldContext): void {
    const badge: Record<string, string> = {
      CUT: 'BADGE_2', FLY: 'BADGE_3', SURF: 'BADGE_5', STRENGTH: 'BADGE_4', FLASH: 'BADGE_1',
    };
    const requiredBadge = badge[entry.moveName];
    if (requiredBadge && !context?.hasBadge(requiredBadge)) {
      this.showFieldResult('StartMenu_Pokemon.newBadgeRequiredText');
      return;
    }
    if (entry.moveName === 'CUT') {
      if (!context || !canCutTile(context.tileset, context.tileInFront)) {
        this.showFieldResult('UsedCut.NothingToCutText');
        return;
      }
      this.cutMonName = this.party[this.cursor].nickname;
      this.state = 'list'; // UsedCut returns success to StartMenu_Pokemon, which closes text after the effect.
      return;
    }
    if (entry.moveName === 'DIG') {
      if (!context || !canUseEscapeRope({ mapName: context.mapName, tileset: context.tileset })) {
        this.showFieldResult('ItemUseNotTimeText');
        return;
      }
      this.fieldMoveSuccess = 'DIG';
      this.state = 'list';
      return;
    }
    if (entry.moveName === 'TELEPORT') {
      if (!context || !isOutsideMap(context.tileset)) {
        this.showFieldResult('StartMenu_Pokemon.cannotUseTeleportNowText', {
          bindings: { nameBuffer: this.party[this.cursor].nickname },
        });
        return;
      }
      this.showFieldResult('StartMenu_Pokemon.warpToLastPokemonCenterText', {
        success: 'TELEPORT', waitAfterText: 60,
      });
      return;
    }
    if (entry.moveName === 'FLY') {
      if (!context || !isOutsideMap(context.tileset)) {
        this.showFieldResult('StartMenu_Pokemon.cannotFlyHereText', {
          bindings: { nameBuffer: this.party[this.cursor].nickname },
        });
        return;
      }
      this.fieldMoveSuccess = 'FLY';
      this.state = 'list'; // ChooseFlyDestination owns the map; success prints no field-move text.
      return;
    }
    if (entry.moveName === 'FLASH') {
      this.fieldMoveSelected = 'FLASH';
      this.showFieldResult('StartMenu_Pokemon.flashLightsAreaText', { success: 'FLASH' });
      return;
    }
    if (entry.moveName === 'STRENGTH') {
      const mon = this.party[this.cursor];
      setStrengthActive(true); // PrintStrengthText sets BIT_STRENGTH_ACTIVE before its first PrintText.
      this.strengthName = mon.nickname;
      this.strengthSpecies = POKEDEX_ORDER.indexOf(mon.species.id) + 1;
      this.strengthCry = null;
      this.strengthStage = 'primary';
      this.showFieldResult('_UsedStrengthText', {
        bindings: { nameBuffer: mon.nickname }, success: 'STRENGTH',
      });
      return;
    }
    if (entry.moveName === 'SURF') {
      const refusal = context?.surfAllowed?.();
      if (refusal) { this.showFieldResult(refusal); return; }
      const result = context?.useSurf?.(this.party[this.cursor].species.id === 25) ?? 'failed';
      if (result === 'failed') this.showFieldResult('NoSurfingHereText', {
        bindings: { nameBuffer: this.party[this.cursor].nickname },
      });
      else if (result === 'no-place') this.showFieldResult('SurfingNoPlaceToGetOffText', { success: 'SURF' });
      else { this.surfPending = result; this.state = 'surf_sound_wait'; }
      return;
    }
    if (entry.moveName === 'SOFTBOILED') { this.beginSoftboiled(); return; }
    this.beginFieldReturn();
  }

  private showFieldResult(program: string, options: {
    bindings?: TextBindings;
    success?: 'TELEPORT' | 'FLASH' | 'STRENGTH' | 'SURF';
    waitAfterText?: number;
  } = {}): void {
    this.fieldResultText = program;
    this.fieldResultMove = options.success ?? null;
    this.fieldResultWait = options.waitAfterText ?? 0;
    this.fieldResultWaitStarted = false;
    this.state = 'field_text';
    this.cursorGlyph = '\u25b7';
    this.promptVisible = false;
    if (options.bindings) this.openingTextBox.printStandalone({ program }, { bindings: options.bindings });
    else this.openingTextBox.printStandalone({ program });
  }

  private beginFieldReturn(refusal = false, options: { to?: 'list' | 'choose_user'; submenuBox?: boolean } = {}): void {
    this.fieldResultText = null;
    this.fieldReturnAge = 0;
    this.fieldReturnRefusal = refusal;
    this.fieldReturnTo = options.to ?? 'list';
    this.fieldReturnSubmenuBox = options.submenuBox ?? true;
    this.state = 'returning';
    this.cursorGlyph = '\u25b7';
    this.cursorVisible = true;
    this.promptVisible = !refusal;
    this.suspendTileAnimationsForList(); // GoBackToPartyMenu
  }

  private updateFieldReturn(): 'close' | null {
    const age = this.fieldReturnAge;
    if (age === null) return null;
    const held = takeHeldFrame();
    if (!held) textBgTransfer.tick();
    const frame = nextPartyMenuRedrawFrame(age);
    this.fieldReturnAge = frame.done ? null : frame.age;
    if (frame.age === 7) {
      this.cursorVisible = false;
      if (this.fieldReturnCursor !== null) { this.cursor = this.fieldReturnCursor; this.fieldReturnCursor = null; }
    }
    if (frame.age === 10) { if (this.fieldReturnRefusal) this.openingTextBox.dismiss(); this.promptVisible = false; }
    if (frame.age === 13) this.promptVisible = true;
    if (frame.age === 16) { this.cursorGlyph = '\u25b6'; this.cursorVisible = true; }
    if (frame.restoreTransfer) textBgTransfer.enabled = true;
    if (frame.paletteCommand) holdVBlank();
    if (frame.enableTransfer) textBgTransfer.enabled = true;
    if (!frame.done) return null;
    readJoypad(); // HandlePartyMenuInput's first read is R+18.
    if (this.fieldReturnTo === 'choose_user') {
      this.state = 'choose_user';
      return this.updateSoftboiledChooser(isPassPressed);
    }
    this.state = 'list';
    return this.updateList(isPassPressed);
  }

  /**
   * .softboiled (start_sub_menus.asm:272-311). Below 1/5 of max HP the refusal prints and returns to the list.
   * Otherwise UseItem runs with a POTION as both item and pseudo-item, so the chooser is GoBackToPartyMenu:
   * the list's redraw with PartyMenuItemUseText and no white opening, first read at R+18.
   */
  private beginSoftboiled(): void {
    this.softboiled = { user: this.cursor, target: -1, phase: 'user-sound', bars: null, anim: null };
    if (softboiledRefused(this.party[this.cursor])) {
      this.showFieldResult('StartMenu_Pokemon.notHealthyEnoughText');
      return;
    }
    this.listMessage = 'PartyMenuItemUseText';
    this.beginFieldReturn(false, { to: 'choose_user' });
  }

  /** The chooser's keys are HandlePartyMenuInput's (updateItemUse). B cancels to .loop with no text. */
  private updateSoftboiledChooser(pressed: (button: GameButton) => boolean): null {
    if (!this.updateItemUse(pressed)) return null; // a sleeping starter's text owns the box
    if (this.chosenIndex < 0) return this.endSoftboiled(false);
    this.chooseSoftboiledTarget(this.chosenIndex);
    return null;
  }

  /** ItemUseMedicine for the chosen row: the starter check, then the self check, then the effect checks. */
  private chooseSoftboiledTarget(slot: number): void {
    const session = this.softboiled;
    if (!session) throw new Error('SOFTBOILED choice without a session');
    const user = this.party[session.user];
    const target = this.party[slot];
    softboiledHappiness(target); // item_effects.asm:941, before the self check (:953) and every effect check
    if (slot === session.user) { // jr z, ItemUseMedicine: the chooser again, no text and no submenu box
      this.beginFieldReturn(false, { to: 'choose_user', submenuBox: false });
      return;
    }
    if (target.currentHp <= 0 || target.currentHp >= target.maxHp) {
      this.showFieldResult('ItemUseNoEffectText'); // .healingItemNoEffect and .compareCurrentHPToMaxHP
      return;
    }
    clearAlarmForHeal(); // .notFullHP, before the user pays: the first heal sound doesn't wait for the A press
    const frozenUser = freezeRow(user);
    const frozenTarget = freezeRow(target);
    const outcome = applySoftboiled(user, target);
    if (outcome.effect !== 'heal') throw new Error('SOFTBOILED lost its effect after the checks');
    session.target = slot;
    session.bars = {
      user: { slot: session.user, frozen: frozenUser, oldHp: outcome.user.oldHp, newHp: outcome.user.newHp, maxHp: outcome.user.maxHp },
      target: { slot, frozen: frozenTarget, oldHp: outcome.target.oldHp, newHp: outcome.target.newHp, maxHp: outcome.target.maxHp },
    };
    // Both rows keep their drawn picture (bar color and status) until the message's redraw.
    this.setHpOverride(session.user, { ...frozenUser, colorPixels: frozenUser.pixels });
    this.setHpOverride(slot, { ...frozenTarget, colorPixels: frozenTarget.pixels });
    session.phase = 'user-sound';
    this.state = 'softboiled';
  }

  /** The heal, one frame at a time: the user pays and its bar runs, then the target heals, then the message. */
  private updateSoftboiled(readJoypad: () => void): null {
    const session = this.softboiled;
    if (!session?.bars) throw new Error('SOFTBOILED heal without its bars');
    // ReadJoypad runs every VBlank, so the message's A or B is this frame's edge (hJoyPressed), not a stale one.
    readJoypad();
    // A held VBlank (a palette command) moves no text or BG transfer, as in PartyMenuOpening.present().
    if (!takeHeldFrame()) {
      if (this.openingTextBox.active) this.openingTextBox.update();
      else textBgTransfer.tick();
    }
    const { user, target } = session.bars;
    switch (session.phase) {
      case 'user-sound':
        if (!isSoundFinished()) return null;
        playSFX('heal_hp');
        session.anim = new HpBarAnimation(user.oldHp, user.newHp, user.maxHp);
        session.phase = 'user-bar';
        return this.stepSoftboiledBar(session, user, 'target-sound');
      case 'user-bar':
        return this.stepSoftboiledBar(session, user, 'target-sound');
      case 'target-sound':
        // The second heal waits for the first one's sound (ItemUseMedicine's PlaySoundWaitForCurrent).
        if (!isSoundFinished()) return null;
        playSFX('heal_hp');
        session.anim = new HpBarAnimation(target.oldHp, target.newHp, target.maxHp);
        session.phase = 'target-bar';
        return this.stepSoftboiledBar(session, target, 'after-bars');
      case 'target-bar':
        return this.stepSoftboiledBar(session, target, 'after-bars');
      case 'after-bars':
        this.heal.begin();
        session.phase = 'message';
        return null;
      case 'message':
        if (!this.heal.frame()) return null; // this frame's read above is the button wait's read
        return this.endSoftboiled(true);
    }
  }

  private stepSoftboiledBar(session: SoftboiledSession, bar: SoftboiledBar, next: SoftboiledSession['phase']): null {
    const anim = session.anim;
    if (anim && tickHealBar(anim, bar.frozen, override => this.setHpOverride(bar.slot, override))) session.phase = next;
    return null;
  }

  /** .showHealingItemMessage's PrintText: the target's name and the HP it really gained, after the cap. */
  private printSoftboiledMessage(): void {
    const target = this.softboiled?.bars?.target;
    if (!target) return;
    this.openingTextBox.printStandalone({ program: 'PotionText' }, {
      noDelay: true,
      bindings: { nameBuffer: this.party[target.slot].nickname, hpDifference: target.newHp - target.oldHp },
    });
  }

  /** The redraw becomes visible: both rows' new pictures, and no cursor (ErasePartyMenuCursors). */
  private showSoftboiledRedraw(): void {
    const bars = this.softboiled?.bars;
    if (bars) {
      this.setHpOverride(bars.user.slot, null);
      this.setHpOverride(bars.target.slot, null);
    }
    this.cursorVisible = false;
  }

  /**
   * `.softboiled` restores the saved cursor, then `jp .loop`: the list redraws with the cursor on the user.
   * `refusal` is passed to beginFieldReturn: true when text is on screen to dismiss first (the sleeping starter's
   * text, the refusal or no-effect text, or the heal's PotionText), false when the chooser itself is closing.
   */
  private endSoftboiled(refusal: boolean): null {
    const session = this.softboiled;
    if (!session) throw new Error('SOFTBOILED return without a session');
    this.softboiled = null;
    setPartyAndBillsSavedMenuItem(session.user); // pop af / ld [wPartyAndBillsPCSavedMenuItem], a
    this.listMessage = 'PartyMenuNormalText';
    const cursorShown = this.cursorVisible; // the message's redraw already erased it
    this.beginFieldReturn(refusal, { submenuBox: false }); // the chooser or its text is on screen, never the submenu
    this.cursorVisible = cursorShown;
    this.fieldReturnCursor = session.user;
    return null;
  }

  private updateSwitchTarget(): 'close' | null {
    if (isPressed('up')) {
      this.cursor = (this.cursor - 1 + this.party.length) % this.party.length;
    } else if (isPressed('down')) {
      this.cursor = (this.cursor + 1) % this.party.length;
    } else if (isPressed('a')) {
      playSFX('press_ab');
      if (this.rejectSleepingStarter()) return null;
      if (this.cursor !== this.switchFrom) {
        // Swap the two Pokemon
        const temp = this.party[this.switchFrom];
        this.party[this.switchFrom] = this.party[this.cursor];
        this.party[this.cursor] = temp;
        this.switchFrom = -1;
        this.state = 'list';
      }
      // If same Pokemon selected, do nothing
    } else if (isPressed('b')) {
      playSFX('press_ab');
      this.cursor = this.switchFrom;
      this.switchFrom = -1;
      this.state = 'list';
    }
    return null;
  }

  private updateStats(): 'close' | null {
    if (this.stats!.frame(readJoypad) === 'done') {
      this.stats = null; this.state = 'list';
      // .choseStats: ReloadMapData, then StartMenu_Pokemon's DisplayPartyMenu zeroes the flag again
      if (this.mode === 'overworld') { this.beginOpening(); this.suspendTileAnimationsForList(); }
    }
    return null;
  }

  /** .asm_128f runs before the swap branch; the prompt itself owns its A/B wait. */
  private rejectSleepingStarter(): boolean {
    const mon = this.party[this.cursor];
    if (!mon || !isStarterPikachu(mon) || !isPikachuFollowingDisabled()) return false;
    this.restoreTileAnimationsFromList(); // .pikachuNotFollowing pops the flag before SleepingPikachuText1
    this.rememberCursor();
    this.chosenIndex = -1;
    this.promptVisible = false;
    this.sleepingText = this.itemTextBox ?? this.openingTextBox;
    this.sleepingText.printStandalone({ program: 'SleepingPikachuText1' }, { noDelay: false });
    return true;
  }

  render(): void {
    if (this.state === 'surf_whiteout') { drawFadeOverlay(1); return; }
    if (this.opening?.paletteWhite) { drawFadeOverlay(1); return; }
    if (this.state === 'stats') {
      this.stats!.render();
      return;
    }
    this.frameCounter++;
    this.renderList();
    if (this.state === 'submenu' || (this.state === 'returning' && this.fieldReturnSubmenuBox && !this.fieldReturnRefusal && (this.fieldReturnAge ?? 0) <= 6)) {
      this.renderSubmenu();
    }
    if (this.sleepingText && !this.itemTextBox) this.sleepingText.render();
    if (this.fieldResultText !== null || this.state === 'softboiled'
      || (this.fieldReturnAge !== null && this.fieldReturnRefusal && this.fieldReturnAge <= 9)) this.openingTextBox.render();
    if (this.mode === 'battle_choice' || this.mode === 'field_choice') {
      if (this.openingTextBox.active && !this.sleepingText) this.openingTextBox.render();
      for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) {
        const glyph = this.choiceOverlay.visibleAt(x, y);
        if (glyph !== null) drawScreenTile(glyph, x * TILE_SIZE, y * TILE_SIZE);
      }
    }
  }

  private renderList(): void {
    // White background (no border on the list area, matching original)
    fillRect(0, 0, GB_WIDTH, GB_HEIGHT, 0);

    for (let i = 0; i < this.party.length; i++) {
      const mon = this.party[i];
      const y = i * ENTRY_HEIGHT;
      const override = this.hpOverride[i] ?? null;
      const shownMaxHp = override?.maxHp ?? mon.maxHp;
      const hpRatio = shownMaxHp > 0 ? mon.currentHp / shownMaxHp : 0;

      // Party icon — only the cursor-selected Pokemon animates
      const staticFieldSelection = this.mode === 'overworld'
        && (this.state === 'submenu' || this.state === 'field_text' || this.state === 'surf_sound_wait' || this.state === 'softboiled'
          || (this.state === 'returning' && (this.fieldReturnAge ?? 0) < 16));
      const frame = i === this.cursor && !staticFieldSelection ? this.frameCounter : 0;
      const sleeping = isStarterPikachu(mon) && isPikachuFollowingDisabled();
      if (!sleeping) drawPartyIcon(mon.species.id, ICON_X, y, frame, hpRatio);

      // Cursor (or switch marker)
      if (this.state === 'switch_target' && i === this.switchFrom) {
        drawText('\u25B7', 0, y + TILE_SIZE); // unfilled arrow for switch source
      }
      if (i === this.cursor && this.cursorVisible) {
        const glyph = this.mode === 'overworld' || this.mode === 'useItem' || this.mode === 'battle_choice'
          ? this.cursorGlyph : '\u25B6';
        drawText(glyph, 0, y + TILE_SIZE);
      }

      // Name at column 3
      drawText(mon.nickname, NAME_X, y);

      // Level at column 13 using special :L tile
      drawLevel(mon.level, LEVEL_X, y);

      // Status condition at column 17 (assembly: name start + 14)
      const status = override && override.status !== undefined ? override.status : mon.status;
      if (status && !this.machineAble && !this.stoneAble) {
        drawText(status, 17 * TILE_SIZE, y);
      }

      // Tile-based HP bar on second line (row N+1, column 4)
      const hpY = y + TILE_SIZE;
      if (this.machineAble || this.stoneAble) {
        const able = this.machineAble ?? this.stoneAble!;
        drawText(able(mon) ? 'ABLE' : 'NOT ABLE', 12 * TILE_SIZE, hpY);
        continue;
      }
      const shownHp = override?.shownHp ?? mon.currentHp;
      drawTileHpBar(HP_X, hpY, shownHp, shownMaxHp, override?.pixels, override?.colorPixels ?? override?.pixels);
      // Fraction at column 13: 3-digit current, '/', 3-digit max (DrawHP2).
      drawText(formatHpFraction(shownHp, shownMaxHp), PARTY_HP_FRACTION_COL * TILE_SIZE, hpY);
    }

    // Bottom text box (rows 12-17, standard Game Boy text box)
    drawBox(0, TEXTBOX_Y, GB_WIDTH, GB_HEIGHT - TEXTBOX_Y);
    // Text inside box at row 14, column 1 (matching PrintText placement)
    if (!this.promptVisible) return;
    const lines = this.promptLines();
    for (let i = 0; i < lines.length; i++) {
      drawText(lines[i], TILE_SIZE, (14 + i * 2) * TILE_SIZE);
    }
  }

  /** Overworld, item use and the battle chooser read the programs. */
  private promptLines(): string[] {
    const program = this.state === 'switch_target' ? 'PartyMenuSwapMonText'
      : this.machineAble ? 'PartyMenuUseTMText'
      : this.mode === 'useItem' ? 'PartyMenuItemUseText'
      : this.listMessage;
    return linesOfProgram(program);
  }

  /** HandlePartyMenuInput (home/pokemon.asm:257) saves the cursor in every mode. */
  private rememberCursor(): void {
    setPartyAndBillsSavedMenuItem(this.cursor);
  }

  private renderSubmenu(): void {
    const layout = fieldMoveMenuLayout(this.fieldMoveEntries);
    drawBox(layout.boxX * TILE_SIZE, layout.boxY * TILE_SIZE,
      layout.boxWidth * TILE_SIZE, layout.boxHeight * TILE_SIZE);
    for (let i = 0; i < this.fieldMoveEntries.length; i++)
      drawText(this.fieldMoveEntries[i].name, layout.textX * TILE_SIZE, layout.moveRows[i] * TILE_SIZE);
    const entries = ['STATS', 'SWITCH', 'CANCEL'] as const;
    for (let i = 0; i < entries.length; i++)
      drawText(entries[i], layout.textX * TILE_SIZE, layout.menuRows[i] * TILE_SIZE);
    drawText('\u25B6', layout.cursorX * TILE_SIZE, (layout.topCursorY + 2 * this.subCursor) * TILE_SIZE);
  }

}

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
import { playSFX } from '../audio';
import type { BattlePokemon } from '../battle';
import type { StatusCondition } from '../battle/types';
import type { GameButton } from '../core';
import { getTextPrograms } from '../text/program_data';
import { formatHpFraction, PARTY_HP_FRACTION_COL } from './hp_bar';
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
export { loadPartyTiles, drawTileHpBar, drawLevel } from './party_tiles';

type PartyState = 'list' | 'submenu' | 'switch_target' | 'stats' | 'field_text' | 'returning';

export interface PartyMenuFieldContext {
  hasBadge: (flag: string) => boolean;
  mapName: string;
  tileset: string;
  tileInFront: number;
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
  constructor(textHost?: TextDisplayHost, private readonly statusVoice?: StatusScreenOptions['voice']) {
    this.openingTextBox = new TextBox(textHost);
  }
  private sleepingText: TextBox | null = null;
  private fieldResultText: string | null = null;
  private fieldReturnAge: number | null = null;
  private fieldReturnRefusal = false;
  private fieldMoveEntries: FieldMoveEntry[] = [];
  private fieldMoveSelected: 'FLASH' | null = null;
  private cutMonName: string | null = null;
  private fieldMoveSuccess: 'DIG' | 'TELEPORT' | 'FLASH' | null = null;
  private fieldMovePreparation: 'TELEPORT' | null = null;
  private fieldResultMove: 'TELEPORT' | 'FLASH' | null = null;
  private fieldResultWait = 0;
  private fieldResultWaitStarted = false;
  takeCutMonName(): string | null { const name = this.cutMonName; this.cutMonName = null; return name; }
  takeFieldMoveSuccess(): 'DIG' | 'TELEPORT' | 'FLASH' | null {
    const move = this.fieldMoveSuccess;
    this.fieldMoveSuccess = null;
    if (move) {
      this.fieldResultText = null;
      this.fieldResultMove = null;
      this.openingTextBox.dismiss();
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
      || (this.mode === 'overworld' && (this.state === 'submenu' || this.fieldResultText !== null || this.fieldReturnAge !== null));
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
  private listMessage: 'PartyMenuNormalText' | 'PartyMenuBattleText' = 'PartyMenuNormalText';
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
    this.fieldMoveEntries = [];
    this.fieldMoveSelected = null;
    this.cutMonName = null;
    this.fieldMoveSuccess = null;
    this.fieldMovePreparation = null;
    this.fieldResultMove = null;
    this.fieldResultWait = 0;
    this.fieldResultWaitStarted = false;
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
    if (this.sleepingText) {
      // The bag owns its shared TextBox tick; START's party owns its standalone tick.
      if (!this.itemTextBox) this.sleepingText.update();
      if (!this.sleepingText.isComplete) return null;
      this.sleepingText.dismiss();
      this.sleepingText = null;
      this.switchFrom = -1;
      this.state = 'list';
      return 'close'; // HandlePartyMenuInput returns carry, including SWITCH targets.
    }
    if (this.fieldResultText !== null) {
      this.openingTextBox.update();
      if (!this.openingTextBox.isComplete) return null;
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
    if (entry.moveName === 'FLASH') {
      this.fieldMoveSelected = 'FLASH';
      this.showFieldResult('StartMenu_Pokemon.flashLightsAreaText', { success: 'FLASH' });
      return;
    }
    // FLY, SURF, STRENGTH and SOFTBOILED remain on the checkpoint seam.
    this.beginFieldReturn();
  }

  private showFieldResult(program: string, options: {
    bindings?: TextBindings;
    success?: 'TELEPORT' | 'FLASH';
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

  private beginFieldReturn(refusal = false): void {
    this.fieldResultText = null;
    this.fieldReturnAge = 0;
    this.fieldReturnRefusal = refusal;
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
    if (frame.age === 7) this.cursorVisible = false;
    if (frame.age === 10) { if (this.fieldReturnRefusal) this.openingTextBox.dismiss(); this.promptVisible = false; }
    if (frame.age === 13) this.promptVisible = true;
    if (frame.age === 16) { this.cursorGlyph = '\u25b6'; this.cursorVisible = true; }
    if (frame.restoreTransfer) textBgTransfer.enabled = true;
    if (frame.paletteCommand) holdVBlank();
    if (frame.enableTransfer) textBgTransfer.enabled = true;
    if (!frame.done) return null;
    this.state = 'list';
    readJoypad(); // HandlePartyMenuInput's first read is R+18.
    return this.updateList(isPassPressed);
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
    if (this.opening?.paletteWhite) { drawFadeOverlay(1); return; }
    if (this.state === 'stats') {
      this.stats!.render();
      return;
    }
    this.frameCounter++;
    this.renderList();
    if (this.state === 'submenu' || (this.state === 'returning' && !this.fieldReturnRefusal && (this.fieldReturnAge ?? 0) <= 6)) {
      this.renderSubmenu();
    }
    if (this.sleepingText && !this.itemTextBox) this.sleepingText.render();
    if (this.fieldResultText !== null || (this.fieldReturnAge !== null && this.fieldReturnRefusal && this.fieldReturnAge <= 9)) this.openingTextBox.render();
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
        && (this.state === 'submenu' || this.state === 'field_text'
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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { TILE_SIZE } from '../core';
import type { BattlePokemon } from '../battle';
import { drawTile } from '../renderer';
import { isPressed, isPassPressed, readJoypad } from '../input';
import { playSFX } from '../audio';
import { drawText, drawBox } from './menu_render';
import { PartyMenu, loadPartyTiles } from './party_menu';
import { PARTY_HP_FRACTION_COL, formatHpFraction } from './hp_bar';
import { getPartyAndBillsSavedMenuItem, setPartyAndBillsSavedMenuItem } from '../list_state';
import { loadTextPrograms } from '../text/program_data';
import { loadFieldMoveData } from './field_move_data';
import { canCutTile, fieldMovesFor } from './field_move_menu';
import { getFieldMoveData } from './field_move_data';
import { drawPartyIcon } from './party_icons';
import { TextBox } from '../text/textbox';
import { loadBattleData } from '../battle/data';
import { isVBlankHeld, resetVBlankHold } from '../core/vblank_hold';
import {
  getTileAnimationState, resetTileAnimationForCartridge, serviceTileAnimationVBlank, setTileAnimationFlag,
  TILE_ANIM_WATER, TILE_ANIM_WATER_FLOWER,
} from '../overworld/tile_animation';

vi.mock('../renderer', () => ({
  fillRect: vi.fn(), drawTile: vi.fn(),
  loadFont: vi.fn(async () => ({})), loadTileset: vi.fn(async () => ({})),
  getCtx: vi.fn(), getScale: () => 1,
}));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('./party_icons', () => ({ drawPartyIcon: vi.fn(), loadPartyIcons: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn() }));
vi.mock('../input', () => ({ isPressed: vi.fn(() => false), isPassPressed: vi.fn(() => false),
  readJoypad: vi.fn(), syncJoypadRead: vi.fn(), isHeld: vi.fn(() => false) }));
vi.mock('../battle', () => ({ loadPokemonSprites: vi.fn(), expToNextLevel: () => 0 }));
vi.mock('./menu_render', () => ({ drawText: vi.fn(), drawBox: vi.fn() }));

function mon(currentHp: number, maxHp: number): BattlePokemon {
  return {
    species: { id: 19, name: 'RATTATA' },
    nickname: 'RATTATA',
    level: 5,
    currentHp,
    maxHp,
    status: null,
    moves: [],
  } as unknown as BattlePokemon;
}

function press(key: 'a' | 'b' | 'up' | 'down'): void {
  vi.mocked(isPressed).mockImplementation(pressed => pressed === key);
  vi.mocked(isPassPressed).mockImplementation(pressed => pressed === key);
}

function submenuPress(menu: PartyMenu, key: 'a' | 'b' | 'up' | 'down'): void {
  vi.mocked(isPressed).mockImplementation(() => false);
  vi.mocked(isPassPressed).mockImplementation(() => false);
  menu.update(); menu.update();
  press(key);
  menu.update();
  vi.mocked(isPressed).mockImplementation(() => false);
  vi.mocked(isPassPressed).mockImplementation(() => false);
}

function programLines(name: string): string[] {
  const file = JSON.parse(readFileSync(resolve(__dirname, '../../data/text_programs.json'), 'utf8')) as {
    programs: Record<string, { op: string; program?: string; text?: string }[]>;
  };
  const far = file.programs[name][0].program ?? name;
  const text = file.programs[far][0].text ?? '';
  return text.replace(/<(?:DONE|PROMPT)>$/, '').split('\n');
}

beforeAll(async () => {
  await loadPartyTiles();
  await Promise.all([loadTextPrograms(), loadFieldMoveData(), loadBattleData()]);
});

describe('C3 field move menu geometry and listing', () => {
  function withMoves(...ids: string[]): BattlePokemon {
    return { ...mon(13, 39), moves: ids.map(id => ({ id, pp: 10, maxPp: 10 })) };
  }

  function renderFieldMenu(...moves: string[]) {
    const menu = new PartyMenu();
    menu.show([withMoves(...moves)]);
    press('a'); menu.update();
    vi.mocked(drawText).mockClear(); vi.mocked(drawBox).mockClear();
    menu.render();
    return { menu, boxes: vi.mocked(drawBox).mock.calls, texts: vi.mocked(drawText).mock.calls };
  }

  it('draws the no-field-move box and the three actions at the cartridge coordinates', () => {
    const { boxes, texts } = renderFieldMenu('TACKLE');
    expect(boxes).toContainEqual([88, 88, 72, 56]);
    expect(texts).toContainEqual(['STATS', 104, 96]);
    expect(texts).toContainEqual(['SWITCH', 104, 112]);
    expect(texts).toContainEqual(['CANCEL', 104, 128]);
    expect(texts).toContainEqual(['\u25b6', 96, 96]);
  });

  it('leaves the extra blank row above CUT', () => {
    const { boxes, texts } = renderFieldMenu('CUT');
    expect(boxes).toContainEqual([88, 64, 72, 80]);
    expect(texts).toContainEqual(['CUT', 104, 80]);
    expect(texts).toContainEqual(['STATS', 104, 96]);
    expect(texts).toContainEqual(['\u25b6', 96, 80]);
  });

  it('uses the smallest left column for CUT plus TELEPORT', () => {
    const { boxes, texts } = renderFieldMenu('CUT', 'TELEPORT');
    expect(boxes).toContainEqual([72, 48, 88, 96]);
    expect(texts).toContainEqual(['CUT', 88, 64]);
    expect(texts).toContainEqual(['TELEPORT', 88, 80]);
    expect(texts).toContainEqual(['STATS', 88, 96]);
    expect(texts).toContainEqual(['\u25b6', 80, 64]);
  });

  it('uses SOFTBOILED’s wider name column', () => {
    const { boxes, texts } = renderFieldMenu('SOFTBOILED');
    expect(boxes).toContainEqual([56, 64, 104, 80]);
    expect(texts).toContainEqual(['SOFTBOILED', 72, 80]);
    expect(texts).toContainEqual(['\u25b6', 64, 80]);
  });

  it('keeps four field moves in slot order and computes L from the whole list', () => {
    const { boxes, texts } = renderFieldMenu('SURF', 'CUT', 'STRENGTH', 'FLY');
    expect(boxes).toContainEqual([72, 16, 88, 128]);
    expect(texts.filter(call => ['SURF', 'CUT', 'STRENGTH', 'FLY'].includes(call[0] as string)))
      .toEqual([['SURF', 88, 32], ['CUT', 88, 48], ['STRENGTH', 88, 64], ['FLY', 88, 80]]);
  });

  it('skips non-field moves between field moves without reordering the slots', () => {
    const { texts } = renderFieldMenu('SURF', 'TACKLE', 'CUT', 'THUNDERBOLT');
    expect(texts.filter(call => ['SURF', 'CUT'].includes(call[0] as string)))
      .toEqual([['SURF', 104, 64], ['CUT', 104, 80]]);
    expect(texts.some(call => call[0] === 'TACKLE' || call[0] === 'THUNDERBOLT')).toBe(false);
  });
  it('ends the scan at an empty move slot', () => {
    expect(fieldMovesFor(withMoves('CUT', '', 'SURF'), getFieldMoveData()).map(entry => entry.moveName)).toEqual(['CUT']);
  });
  it('keeps the chosen row hollow with a still icon in the submenu and refusal', () => {
    const { menu } = renderFieldMenu('CUT');
    vi.mocked(drawText).mockClear(); vi.mocked(drawPartyIcon).mockClear(); menu.render();
    expect(drawText).toHaveBeenCalledWith('\u25b7', 0, 8);
    expect(drawPartyIcon).toHaveBeenCalledWith(19, 8, 0, 0, expect.any(Number));
    Reflect.get(menu, 'showFieldResult').call(menu, 'UsedCut.NothingToCutText');
    vi.mocked(drawText).mockClear(); vi.mocked(drawPartyIcon).mockClear(); menu.render();
    expect(drawText).toHaveBeenCalledWith('\u25b7', 0, 8);
    expect(drawPartyIcon).toHaveBeenCalledWith(19, 8, 0, 0, expect.any(Number));
  });
});

describe('UsedCut tile predicate for checkpoint-02 reuse', () => {
  it.each([
    ['OVERWORLD', 0x3d, true], ['OVERWORLD', 0x52, true], ['OVERWORLD', 0x00, false],
    ['OVERWORLD', 0x50, false], ['GYM', 0x50, true], ['GYM', 0x3d, false], ['DOJO', 0x50, false],
  ] as const)('%s tile %i is cuttable: %s', (tileset, tile, expected) => {
    expect(canCutTile(tileset, tile)).toBe(expected);
  });
});

describe('C3 field menu input and GoBackToPartyMenu ledger', () => {
  function openEmptySubmenu(): PartyMenu {
    const menu = new PartyMenu(); menu.show([mon(13, 39)]);
    press('a'); menu.update();
    return menu;
  }

  it.each([false, true])('draws the %s refusal return at each cartridge stage', refusal => {
    resetVBlankHold();
    const menu = openEmptySubmenu();
    if (refusal) Reflect.get(menu, 'showFieldResult').call(menu, 'UsedCut.NothingToCutText');
    Reflect.get(menu, 'beginFieldReturn').call(menu, refusal);
    const refusalRender = vi.spyOn(Reflect.get(menu, 'openingTextBox') as TextBox, 'render');
    const prompt = programLines('PartyMenuNormalText')[0];
    for (let age = 1; age <= 18; age++) {
      vi.mocked(isPressed).mockImplementation(() => false);
      vi.mocked(isPassPressed).mockImplementation(() => false);
      menu.update();
      if (![1, 6, 9, 12, 15, 16, 18].includes(age)) continue;
      vi.mocked(drawText).mockClear(); vi.mocked(drawBox).mockClear(); vi.mocked(drawPartyIcon).mockClear();
      refusalRender.mockClear();
      menu.render();
      const calls = vi.mocked(drawText).mock.calls;
      expect(calls.some(call => call[0] === 'STATS')).toBe(!refusal && age <= 6); // Buffer1 erased it before a refusal
      expect(calls.some(call => call[0] === prompt)).toBe(refusal ? age >= 13 : age <= 9 || age >= 13);
      if (age <= 6) expect(calls).toContainEqual(['\u25b7', 0, 8]);
      if (age >= 16) expect(calls).toContainEqual(['\u25b6', 0, 8]);
      expect(calls.some(call => (call[0] === '\u25b6' || call[0] === '\u25b7') && call[1] === 0)).toBe(age <= 6 || age >= 16);
      if (age <= 9) expect(Reflect.get(menu, 'openingTextBox').active).toBe(refusal);
      expect(refusalRender).toHaveBeenCalledTimes(refusal && age <= 9 ? 1 : 0);
      if (age === 15 || age === 16) {
        const iconFrame = vi.mocked(drawPartyIcon).mock.calls[0][3];
        expect(iconFrame === 0).toBe(age === 15);
      }
    }
    resetVBlankHold();
  });

  it('waits three frames for its first read, stays within both ends, and plays the A/B sound', () => {
    const menu = openEmptySubmenu(); vi.mocked(readJoypad).mockClear(); vi.mocked(playSFX).mockClear();
    vi.mocked(isPassPressed).mockImplementation(() => false);
    menu.update(); menu.update(); expect(readJoypad).not.toHaveBeenCalled();
    menu.update(); expect(readJoypad).toHaveBeenCalledTimes(1);
    submenuPress(menu, 'up'); expect(Reflect.get(menu, 'subCursor')).toBe(0);
    submenuPress(menu, 'down'); submenuPress(menu, 'down');
    expect(Reflect.get(menu, 'subCursor')).toBe(2);
    submenuPress(menu, 'down'); expect(Reflect.get(menu, 'subCursor')).toBe(2);
    submenuPress(menu, 'a');
    expect(playSFX).toHaveBeenCalledWith('press_ab');
    expect(Reflect.get(menu, 'state')).toBe('list'); // CANCEL exits to START.
  });

  it('treats A+B as B and holds the palette command for two field frames', () => {
    resetVBlankHold();
    const menu = openEmptySubmenu();
    vi.mocked(isPressed).mockImplementation(() => false);
    vi.mocked(isPassPressed).mockImplementation(() => false);
    menu.update(); menu.update(); menu.update(); // first Delay3 read; empty input restarts it
    menu.update(); menu.update();
    vi.mocked(isPassPressed).mockImplementation(key => key === 'a' || key === 'b');
    menu.update();
    vi.mocked(isPassPressed).mockImplementation(() => false);
    expect(Reflect.get(menu, 'state')).toBe('returning');
    expect(Reflect.get(menu, 'fieldReturnAge')).toBe(0);
    for (let i = 0; i < 4; i++) menu.update();
    expect(isVBlankHeld()).toBe(true);
    menu.update(); expect(isVBlankHeld()).toBe(true);
    menu.update(); expect(isVBlankHeld()).toBe(false);
    for (let i = 0; i < 12; i++) menu.update();
    expect(Reflect.get(menu, 'state')).toBe('list');
    resetVBlankHold();
  });
});

describe('PartyMenu names (V5e checkpoint-02, note 96)', () => {
  it.each(['start', 'item', 'battle'] as const)('puts %s list cursors beside the HP line for entries 0 and 5', mode => {
    const menu = new PartyMenu();
    const party = Array.from({ length: 6 }, () => mon(13, 39));
    setPartyAndBillsSavedMenuItem(0);
    if (mode === 'item') menu.showForItem(party);
    else if (mode === 'battle') { menu.show(party); Reflect.set(menu, 'mode', 'battle_choice'); }
    else menu.show(party);
    for (const index of [0, 5]) for (const glyph of ['\u25b6', '\u25b7'] as const) {
      Reflect.set(menu, 'cursor', index); Reflect.set(menu, 'cursorGlyph', glyph);
      vi.mocked(drawText).mockClear(); menu.render();
      expect(drawText).toHaveBeenCalledWith(glyph, 0, index * 16 + 8);
      expect(drawText).not.toHaveBeenCalledWith(glyph, 0, index * 16);
    }
  });
  it('puts the swap source hollow cursor beside its HP line', () => {
    const menu = new PartyMenu(); menu.show([mon(13, 39), mon(13, 39)]);
    Reflect.set(menu, 'state', 'switch_target'); Reflect.set(menu, 'switchFrom', 0);
    Reflect.set(menu, 'cursor', 1); vi.mocked(drawText).mockClear(); menu.render();
    expect(drawText).toHaveBeenCalledWith('\u25b7', 0, 8);
    expect(drawText).toHaveBeenCalledWith('\u25b6', 0, 24);
  });
  it.each(['Sparky', 'NIDORAN♀', 'MR.MIME', 'a-b c.d'])('draws the nickname %s at column 3 as the record holds it', nickname => {
    const menu = new PartyMenu();
    menu.show([{ ...mon(13, 39), nickname }]);
    vi.mocked(drawText).mockClear();
    menu.render();
    expect(vi.mocked(drawText).mock.calls).toContainEqual([nickname, 3 * TILE_SIZE, 0]);
    if (nickname !== nickname.toUpperCase())
      expect(vi.mocked(drawText).mock.calls.some(call => call[0] === nickname.toUpperCase())).toBe(false);
  });
});

describe('PartyMenu HP row', () => {
  it('draws the fraction at column 13 from the static HP', () => {
    const menu = new PartyMenu();
    menu.show([mon(13, 39)]);
    menu.render();
    const fraction = vi.mocked(drawText).mock.calls.find(call => call[0] === formatHpFraction(13, 39));
    expect(fraction).toEqual([formatHpFraction(13, 39), PARTY_HP_FRACTION_COL * TILE_SIZE, TILE_SIZE]);
  });

  it('draws an HP override instead of the party data', () => {
    const menu = new PartyMenu();
    menu.show([mon(13, 39)]);
    menu.setHpOverride(0, { pixels: 3, shownHp: 7 });
    vi.mocked(drawTile).mockClear();
    menu.render();
    expect(vi.mocked(drawText).mock.calls).toContainEqual([
      formatHpFraction(7, 39), PARTY_HP_FRACTION_COL * TILE_SIZE, TILE_SIZE,
    ]);
    const fills = vi.mocked(drawTile).mock.calls
      .filter(call => call[3] === TILE_SIZE && call[2] >= 6 * TILE_SIZE && call[2] < 12 * TILE_SIZE)
      .map(call => call[1]);
    expect(fills).toEqual([4, 1, 1, 1, 1, 1]);
  });
});

describe('PartyMenu useItem and the saved cursor', () => {
  it('A picks the saved row and B cancels, both with press_ab, and Down wraps', () => {
    const menu = new PartyMenu();
    const party = [mon(13, 39), mon(10, 20)];
    setPartyAndBillsSavedMenuItem(1);
    menu.showForItem(party);
    press('a');
    expect(menu.update()).toBe('close');
    expect(menu.chosenIndex).toBe(1);
    expect(playSFX).toHaveBeenCalledWith('press_ab');
    expect(getPartyAndBillsSavedMenuItem()).toBe(1);

    menu.showForItem(party);
    press('b');
    expect(menu.update()).toBe('close');
    expect(menu.chosenIndex).toBe(-1);
    expect(playSFX).toHaveBeenCalledWith('press_ab');

    setPartyAndBillsSavedMenuItem(1);
    menu.showForItem(party);
    press('down');
    expect(menu.update()).toBeNull();
    press('a');
    expect(menu.update()).toBe('close');
    expect(menu.chosenIndex).toBe(0);
    expect(getPartyAndBillsSavedMenuItem()).toBe(0);
  });

  it('reopens the overworld menu on the row it closed on', () => {
    const menu = new PartyMenu();
    const party = [mon(13, 39), mon(10, 20)];
    setPartyAndBillsSavedMenuItem(0);
    menu.show(party);
    press('down');
    menu.update();
    press('b');
    expect(menu.update()).toBe('close');
    expect(getPartyAndBillsSavedMenuItem()).toBe(1);
    menu.show(party);
    press('a');
    menu.update();
    expect(menu.chosenIndex).toBe(-1);
    menu.showForItem(party);
    press('a');
    expect(menu.update()).toBe('close');
    expect(menu.chosenIndex).toBe(1);
  });

});

describe('PartyMenu prompts', () => {
  it('draws the normal and SWITCH programs, not the invented line', () => {
    const menu = new PartyMenu();
    const party = [mon(13, 39), mon(10, 20)];
    setPartyAndBillsSavedMenuItem(0);
    menu.show(party);
    vi.mocked(drawText).mockClear();
    menu.render();
    const normal = programLines('PartyMenuNormalText');
    expect(normal).toEqual(['Choose a POKéMON.']);
    expect(vi.mocked(drawText).mock.calls).toContainEqual([normal[0], TILE_SIZE, 14 * TILE_SIZE]);

    press('a');
    menu.update();
    submenuPress(menu, 'down'); // SWITCH follows STATS in the cartridge menu
    submenuPress(menu, 'a');
    vi.mocked(drawText).mockClear();
    menu.render();
    const swap = programLines('PartyMenuSwapMonText');
    expect(swap).toEqual(['Move POKéMON', 'where?']);
    expect(vi.mocked(drawText).mock.calls).toContainEqual([swap[0], TILE_SIZE, 14 * TILE_SIZE]);
    expect(vi.mocked(drawText).mock.calls).toContainEqual([swap[1], TILE_SIZE, 16 * TILE_SIZE]);
    expect(vi.mocked(drawText).mock.calls.some(call => call[0] === 'Move to where?')).toBe(false);

    menu.showForItem(party);
    vi.mocked(drawText).mockClear();
    menu.render();
    const item = programLines('PartyMenuItemUseText');
    expect(item[0]).toBe('Use item on which');
    expect(item[1]).toBe('POKéMON?');
    expect(vi.mocked(drawText).mock.calls).toContainEqual([item[0], TILE_SIZE, 14 * TILE_SIZE]);
    expect(vi.mocked(drawText).mock.calls).toContainEqual([item[1], TILE_SIZE, 16 * TILE_SIZE]);
  });
});

// DisplayPartyMenu / GoBackToPartyMenu (home/pokemon.asm:187-205) push hTileAnimations and zero it for every caller;
// HandlePartyMenuInput pops it when it returns a choice or B (:275). One seam serves START, the field item uses and the TM.
describe('PartyMenu hTileAnimations (checkpoint-01 repair, note 245 section 4)', () => {
  const flag = (): number => getTileAnimationState().hTileAnimations;
  /** 30 serviced VBlanks of UpdateMovingBgTiles: do the counters move? */
  const stepsCounters = (): boolean => {
    const before = getTileAnimationState();
    for (let i = 0; i < 30; i++) serviceTileAnimationVBlank(true);
    const after = getTileAnimationState();
    return before.counter1 !== after.counter1 || before.counter2 !== after.counter2;
  };
  const two = (): BattlePokemon[] => [mon(10, 20), mon(10, 20)];
  const a = (menu: PartyMenu): void => {
    if (Reflect.get(menu, 'state') === 'submenu') submenuPress(menu, 'a');
    else { press('a'); menu.update(); }
  };
  const b = (menu: PartyMenu): void => {
    if (Reflect.get(menu, 'state') === 'submenu') submenuPress(menu, 'b');
    else { press('b'); menu.update(); }
  };
  const idle = (menu: PartyMenu): void => {
    vi.mocked(isPressed).mockImplementation(() => false);
    vi.mocked(isPassPressed).mockImplementation(() => false);
    menu.update();
  };

  beforeEach(() => { resetTileAnimationForCartridge(); setTileAnimationFlag(TILE_ANIM_WATER_FLOWER); setPartyAndBillsSavedMenuItem(0); });
  afterEach(() => { vi.mocked(isPressed).mockImplementation(() => false); resetTileAnimationForCartridge(); });

  it('START: the list is frozen, the submenu is live, SWITCH and every return to the list freeze it again, B restores', () => {
    const menu = new PartyMenu();
    menu.show(two());
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    a(menu); // HandlePartyMenuInput returns the choice: the field menu runs live
    expect(Reflect.get(menu, 'state')).toBe('submenu');
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    submenuPress(menu, 'down'); // STATS -> SWITCH
    a(menu); // SWITCH (.choseSwitch: GoBackToPartyMenu)
    expect(Reflect.get(menu, 'state')).toBe('switch_target');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    b(menu); // cancel the swap: HandlePartyMenuInput loops, still zero
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    a(menu); expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    b(menu); // B in the submenu: .loop, GoBackToPartyMenu
    for (let i = 0; i < 18; i++) idle(menu);
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    idle(menu); expect(flag()).toBe(0);
    expect(menu.update()).toBeNull();
    press('b'); expect(menu.update()).toBe('close'); // B closes the party menu
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
  });

  it('START: a completed swap leaves the list frozen until the next choice', () => {
    const menu = new PartyMenu();
    menu.show(two());
    a(menu); submenuPress(menu, 'down'); a(menu); // SWITCH
    press('down'); menu.update(); // cursor to row 1
    a(menu); // .handleSwap, then HandlePartyMenuInput again
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    b(menu); expect(flag()).toBe(TILE_ANIM_WATER_FLOWER);
  });

  it('START: CANCEL and a one-Pokemon SWITCH redisplay the list frozen', () => {
    const menu = new PartyMenu();
    menu.show(two());
    a(menu); submenuPress(menu, 'down'); submenuPress(menu, 'down'); submenuPress(menu, 'a'); // CANCEL exits START
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    setTileAnimationFlag(TILE_ANIM_WATER_FLOWER); // a fresh START party, opened from a live map
    const single = new PartyMenu();
    single.show([mon(10, 20)]);
    expect(flag()).toBe(0);
    a(single); // the submenu runs live
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    submenuPress(single, 'down'); a(single); // SWITCH with one mon: full DisplayPartyMenu opening
    for (let i = 0; i < 24; i++) idle(single);
    expect(Reflect.get(single, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
  });

  it.each([
    ['showForItem', (menu: PartyMenu) => menu.showForItem(two())],
    ['showForStone', (menu: PartyMenu) => menu.showForStone(two(), new TextBox(), () => true)],
    ['showForMachine', (menu: PartyMenu) => menu.showForMachine(two(), new TextBox(), () => true)],
  ])('%s (medicine, vitamin, stone, PP, TM): frozen on the list, restored by a choice and by B', (_name, open) => {
    for (const close of ['a', 'b'] as const) {
      setTileAnimationFlag(TILE_ANIM_WATER_FLOWER);
      const menu = new PartyMenu();
      open(menu);
      expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
      press(close);
      expect(menu.update(key => key === close)).toBe('close');
      expect(menu.chosenIndex).toBe(close === 'a' ? 0 : -1);
      expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
      resetTileAnimationForCartridge();
    }
  });

  it('a new DisplayPartyMenu drops a push that was never popped, so a later map load keeps its flag', () => {
    const menu = new PartyMenu();
    menu.showForItem(two()); // never closed: the push is abandoned
    setTileAnimationFlag(TILE_ANIM_WATER); // a map load since set another tileset's flag
    menu.showForItem(two());
    expect(flag()).toBe(0);
    expect(menu.update(key => key === 'b')).toBe('close');
    expect(flag()).toBe(TILE_ANIM_WATER);
  });
});

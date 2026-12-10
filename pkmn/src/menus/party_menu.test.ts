import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { TILE_SIZE } from '../core';
import type { BattlePokemon } from '../battle';
import { drawTile } from '../renderer';
import { isPressed } from '../input';
import { playSFX } from '../audio';
import { drawText } from './menu_render';
import { PartyMenu, loadPartyTiles } from './party_menu';
import { PARTY_HP_FRACTION_COL, formatHpFraction } from './hp_bar';
import { getPartyAndBillsSavedMenuItem, setPartyAndBillsSavedMenuItem } from '../list_state';
import { loadTextPrograms } from '../text/program_data';
import { TextBox } from '../text/textbox';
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
vi.mock('../input', () => ({ isPressed: vi.fn(() => false) }));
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
  } as BattlePokemon;
}

function press(key: 'a' | 'b' | 'up' | 'down'): void {
  vi.mocked(isPressed).mockImplementation(pressed => pressed === key);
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
  await loadTextPrograms();
});

describe('PartyMenu names (V5e checkpoint-02, note 96)', () => {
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
    press('a');
    menu.update();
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
  const a = (menu: PartyMenu): void => { press('a'); menu.update(); };
  const b = (menu: PartyMenu): void => { press('b'); menu.update(); };
  const idle = (menu: PartyMenu): void => { vi.mocked(isPressed).mockImplementation(() => false); menu.update(); };

  beforeEach(() => { resetTileAnimationForCartridge(); setTileAnimationFlag(TILE_ANIM_WATER_FLOWER); setPartyAndBillsSavedMenuItem(0); });
  afterEach(() => { vi.mocked(isPressed).mockImplementation(() => false); resetTileAnimationForCartridge(); });

  it('START: the list is frozen, the submenu is live, SWITCH and every return to the list freeze it again, B restores', () => {
    const menu = new PartyMenu();
    menu.show(two());
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    a(menu); // HandlePartyMenuInput returns the choice: the CUT/STATS/SWITCH menu runs live
    expect(Reflect.get(menu, 'state')).toBe('submenu');
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    a(menu); // SWITCH (.choseSwitch: GoBackToPartyMenu)
    expect(Reflect.get(menu, 'state')).toBe('switch_target');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    b(menu); // cancel the swap: HandlePartyMenuInput loops, still zero
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    a(menu); expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    b(menu); // B in the submenu: .loop, GoBackToPartyMenu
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
    a(menu); a(menu); // SWITCH
    press('down'); menu.update(); // cursor to row 1
    a(menu); // .handleSwap, then HandlePartyMenuInput again
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    b(menu); expect(flag()).toBe(TILE_ANIM_WATER_FLOWER);
  });

  it('START: CANCEL and a one-Pokemon SWITCH redisplay the list frozen', () => {
    const menu = new PartyMenu();
    menu.show(two());
    a(menu); press('down'); menu.update(); press('down'); menu.update(); a(menu); // CANCEL
    expect(Reflect.get(menu, 'state')).toBe('list');
    expect(flag()).toBe(0); expect(stepsCounters()).toBe(false);
    setTileAnimationFlag(TILE_ANIM_WATER_FLOWER); // a fresh START party, opened from a live map
    const single = new PartyMenu();
    single.show([mon(10, 20)]);
    expect(flag()).toBe(0);
    a(single); // the submenu runs live
    expect(flag()).toBe(TILE_ANIM_WATER_FLOWER); expect(stepsCounters()).toBe(true);
    a(single); // SWITCH with a party of one: jp StartMenu_Pokemon -> DisplayPartyMenu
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

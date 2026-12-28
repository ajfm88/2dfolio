import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BagSession, type FieldFishingPort, type FieldItemFinderPort } from './bag';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { loadTextPrograms } from '../text/program_data';
import { Bag, type ItemStack } from '../items';
import {
  getBagSavedMenuItem, getListScrollOffset, getSavedListScrollOffset, setBagSavedMenuItem,
  setCurrentMenuItem, setListScrollOffset, setSavedListScrollOffset,
} from '../list_state';
import { isHeld, isPassPressed, syncJoypadRead } from '../input';
import type { GameButton } from '../core';
import { isVBlankHeld } from '../core/vblank_hold';
import { getRepelSteps, setRepelSteps } from '../overworld/repel';
import { clearAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState } from '../overworld/bicycle';
import { isSoundFinished, playSFX } from '../audio';
import type { FieldPokeFlutePort, FieldPokeFluteState } from './field_poke_flute';

vi.mock('../input', () => ({
  isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), isPressed: vi.fn(() => false),
  syncJoypadRead: vi.fn(), readJoypad: vi.fn(),
}));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: vi.fn(() => true) }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), loadFont: vi.fn(), loadTileset: vi.fn() }));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('../overworld/ui_entry', () => ({ setOpeningSpriteUpdates: vi.fn() }));

function rig(items: ItemStack[], item = 0, offset = 0) {
  setListScrollOffset(offset);
  setBagSavedMenuItem(item);
  setCurrentMenuItem(0);
  setSavedListScrollOffset(0);
  const bag = new Bag();
  bag.items = items.map(entry => ({ ...entry }));
  const textBox = new TextBox();
  const transfer = textBgTransfer;
  const session = new BagSession(textBox, transfer);
  let pressed: GameButton[] = [];
  let held: GameButton[] = [];
  const read = vi.fn(() => {
    const seen = pressed;
    const down = held;
    pressed = [];
    vi.mocked(isPassPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isHeld).mockImplementation(key => down.includes(key));
  });
  const sound = vi.fn();
  const tick = vi.spyOn(transfer, 'tick');
  return {
    bag, textBox, transfer, session, read, sound, tick, tiles: session.tiles,
    press: (...keys: GameButton[]) => { pressed = keys; held = keys; },
    frame: () => session.frame(read, sound),
    frames: (n: number) => { for (let i = 0; i < n; i++) session.frame(read, sound); },
  };
}

function flutePort(state: FieldPokeFluteState) {
  let active = false;
  const events: string[] = [];
  const port: FieldPokeFlutePort = {
    getState: () => state,
    reloadMapData: () => { events.push('reload'); },
    setFlag: flag => { events.push(`flag:${flag}`); },
    stopAllMusic: () => { events.push('stop-music'); },
    playFlute: () => { events.push('play-flute'); active = true; },
    isChannelActive: channel => { events.push(`channel:${channel}`); return active; },
    playDefaultMusic: () => { events.push('default-music'); },
  };
  return { port, events, finishSound: () => { active = false; } };
}

function useFlute(menu: ReturnType<typeof rig>, port: FieldPokeFlutePort): void {
  menu.session.open(menu.bag, [], { mapName: 'PalletTown', tileset: 'OVERWORLD', onEscapeRopeStart: () => {}, pokeFlute: port });
  menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
}

function itemFinderPort(found: boolean, reload = vi.fn()): FieldItemFinderPort {
  return {
    getState: () => ({ playerX: 10, playerY: 10,
      hiddenItems: found ? [{ x: 15, y: 14, item: 'ESCAPE_ROPE', flag: 'ROPE' }] : [], isObtained: () => false }),
    reloadOverworldData: reload,
  };
}

function useItemFinder(menu: ReturnType<typeof rig>, itemFinder: FieldItemFinderPort, inBattle = false): void {
  menu.session.open(menu.bag, [], { mapName: 'Route11', tileset: 'OVERWORLD', inBattle,
    onEscapeRopeStart: () => {}, itemFinder });
  menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
}

function waitForTextPrompt(menu: ReturnType<typeof rig>): void {
  for (let frame = 0; frame < 900 && !menu.textBox.isWaitingForInput; frame++) menu.frame();
  expect(menu.textBox.isWaitingForInput).toBe(true);
  vi.mocked(isHeld).mockReturnValue(false);
  menu.frames(3); // TextCommand_PROMPT protects the first three frames before reading A/B.
}

function pressTextPrompt(menu: ReturnType<typeof rig>): void {
  waitForTextPrompt(menu);
  vi.mocked(isHeld).mockReturnValue(true); menu.frame(); vi.mocked(isHeld).mockReturnValue(false);
}

beforeAll(async () => { await initTextSystem(); await loadTextPrograms(); });

beforeEach(() => {
  clearAlwaysOnBike(); setWalkBikeSurfState(0);
  setTextSpeed('fast');
  textBgTransfer.enabled = true;
  textBgTransfer.resetPortion();
  vi.clearAllMocks();
  vi.mocked(playSFX).mockImplementation(async () => {});
  vi.mocked(isSoundFinished).mockImplementation(() => true);
  vi.mocked(isPassPressed).mockReturnValue(false);
  vi.mocked(isHeld).mockReturnValue(false);
});
afterEach(() => { clearAlwaysOnBike(); setWalkBikeSurfState(0); });

describe('StartMenu_Item', () => {
  it('starts found text while the final ITEMFINDER PURCHASE is playing, and keeps the item', () => {
    const menu = rig([{ id: 'ITEMFINDER', count: 1 }]);
    const reload = vi.fn();
    const finished = vi.mocked(isSoundFinished);
    finished.mockImplementation(() => vi.mocked(playSFX).mock.calls.length < 8);
    useItemFinder(menu, itemFinderPort(true, reload));
    expect(reload).toHaveBeenCalledOnce();
    menu.frames(12);
    expect(vi.mocked(playSFX).mock.calls.map(([name]) => name)).toEqual([
      'healing_machine', 'purchase', 'healing_machine', 'purchase',
      'healing_machine', 'purchase', 'healing_machine', 'purchase',
    ]);
    expect(finished()).toBe(false); // The final PURCHASE has started and is still playing.
    expect(menu.textBox.active).toBe(true);
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').toLowerCase()).toContain('indicates');
    expect(menu.bag.items).toEqual([{ id: 'ITEMFINDER', count: 1 }]);
    pressTextPrompt(menu);
  });

  it('starts each ITEMFINDER sound only after the previous one finishes (PlaySoundWaitForCurrent)', () => {
    // Each sound lasts 5 frames. A sound may not start while the one before it is still playing.
    const menu = rig([{ id: 'ITEMFINDER', count: 1 }]);
    let remaining = 0; const startedWhilePlaying: number[] = [];
    vi.mocked(isSoundFinished).mockImplementation(() => remaining === 0);
    vi.mocked(playSFX).mockImplementation(async () => {
      if (remaining > 0) startedWhilePlaying.push(vi.mocked(playSFX).mock.calls.length);
      remaining = 5;
    });
    useItemFinder(menu, itemFinderPort(true));
    for (let frame = 0; frame < 80 && !menu.textBox.active; frame++) { menu.frame(); if (remaining > 0) remaining--; }
    expect(vi.mocked(playSFX)).toHaveBeenCalledTimes(8);
    expect(startedWhilePlaying).toEqual([]);
    expect(remaining).toBeGreaterThan(0); // the text opened while the last PURCHASE still played
    waitForTextPrompt(menu); pressTextPrompt(menu);
  });

  it('prints no hidden items after LoadCurrentMapView, without sound or consuming ITEMFINDER', () => {
    const menu = rig([{ id: 'ITEMFINDER', count: 1 }]);
    const reload = vi.fn();
    useItemFinder(menu, itemFinderPort(false, reload));
    expect(reload).toHaveBeenCalledOnce();
    expect(playSFX).not.toHaveBeenCalled();
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').toLowerCase()).toContain("isn't responding");
    expect(menu.bag.items).toEqual([{ id: 'ITEMFINDER', count: 1 }]);
  });

  it('uses the battle refusal without reloading the field map', () => {
    const menu = rig([{ id: 'ITEMFINDER', count: 1 }]);
    const reload = vi.fn();
    useItemFinder(menu, itemFinderPort(true, reload), true);
    expect(reload).not.toHaveBeenCalled();
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').toLowerCase()).toContain("this isn't the");
    expect(menu.bag.items).toEqual([{ id: 'ITEMFINDER', count: 1 }]);
  });

  it('field flute no-effect text waits for its prompt, reloads first, and closes without consuming the key item', () => {
    const menu = rig([{ id: 'POKE_FLUTE', count: 1 }]);
    const field = flutePort({ mapName: 'MrFujisHouse', playerX: 3, playerY: 7, beatRoute12Snorlax: false,
      beatRoute16Snorlax: false, followingDisabled: false, pikachuX: 3, pikachuY: 7 });
    useFlute(menu, field.port);
    expect(field.events).toEqual(['reload']);
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('Played the');
    expect(menu.textBox.isWaitingForInput).toBe(true);
    pressTextPrompt(menu);
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('catchy tune');
    pressTextPrompt(menu);
    expect(menu.frame()).toBe('poke_flute');
    expect(field.events).toEqual(['reload']);
    expect(menu.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
  });

  it('had-effect text waits before the Audio 1 flute; its channel ends before default music and the Snorlax flag', () => {
    const menu = rig([{ id: 'POKE_FLUTE', count: 1 }]);
    const field = flutePort({ mapName: 'Route12', playerX: 9, playerY: 62, beatRoute12Snorlax: false,
      beatRoute16Snorlax: false, followingDisabled: false, pikachuX: 0, pikachuY: 0 });
    useFlute(menu, field.port);
    expect(field.events).toEqual(['reload']);
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('played the');
    pressTextPrompt(menu);
    expect(field.events).toEqual(['reload', 'stop-music', 'play-flute']);
    expect(menu.frame()).toBe('open');
    expect(field.events.slice(-1)).toEqual(['channel:3']);
    field.finishSound();
    expect(menu.frame()).toBe('poke_flute');
    expect(field.events).toEqual(['reload', 'stop-music', 'play-flute', 'channel:3', 'channel:3',
      'default-music', 'flag:EVENT_FIGHT_ROUTE12_SNORLAX']);
    expect(menu.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
  });

  it('Pewter flute reloads the map again after the sound and hands off to the wake emotion', () => {
    const menu = rig([{ id: 'POKE_FLUTE', count: 1 }]);
    const field = flutePort({ mapName: 'PewterPokecenter', playerX: 5, playerY: 5, beatRoute12Snorlax: false,
      beatRoute16Snorlax: false, followingDisabled: true, pikachuX: 5, pikachuY: 5 });
    useFlute(menu, field.port); pressTextPrompt(menu);
    expect(field.events).toEqual(['reload', 'stop-music', 'play-flute']);
    field.finishSound();
    expect(menu.frame()).toBe('poke_flute_wake');
    expect(field.events).toEqual(['reload', 'stop-music', 'play-flute', 'channel:3', 'default-music', 'reload']);
    expect(menu.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
  });

  it('rejects Escape Rope with the source text and retains its stack', () => {
    const menu = rig([{ id: 'ESCAPE_ROPE', count: 2 }]);
    const start = vi.fn();
    menu.session.open(menu.bag, [], { mapName: 'PalletTown', tileset: 'OVERWORLD', onEscapeRopeStart: start });
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
    menu.frames(200);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain("This isn't the");
    expect(menu.bag.items[0].count).toBe(2);
    expect(start).not.toHaveBeenCalled();
  });
  it('uses BICYCLE directly without USE/TOSS, then signals successful START close after Got On text', () => {
    const menu = rig([{ id: 'BICYCLE', count: 1 }]);
    const events: string[] = [];
    menu.session.open(menu.bag, [], {
      mapName: 'Route5', tileset: 'OVERWORLD', onEscapeRopeStart: () => {},
      onBicycleUse: action => events.push(`use:${action}`),
      onBicycleTextComplete: action => events.push(`text:${action}`),
    });
    menu.frames(15);
    menu.press('a');
    expect(menu.frame()).toBe('open');
    expect(menu.session.useTossChoice).toBeNull();
    expect(menu.tiles.at(15, 11)).not.toBe('U');
    expect(events).toEqual(['use:get-on']);
    expect(menu.textBox.active).toBe(true);
    vi.mocked(isHeld).mockReturnValue(false);
    menu.frames(100);
    expect(menu.textBox.isWaitingForInput).toBe(true);
    vi.mocked(isHeld).mockReturnValue(true);
    for (let frame = 0; events.length < 2 && frame < 100; frame++) menu.frame();
    expect(menu.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase()).toContain('got on');
    expect(events).toEqual(['use:get-on', 'text:get-on']);
    expect(menu.frame()).toBe('bicycle');
    expect(menu.bag.items).toEqual([{ id: 'BICYCLE', count: 1 }]);
  });

  it('prints No Cycling Allowed Here and keeps the item list open', () => {
    const menu = rig([{ id: 'BICYCLE', count: 1 }]);
    menu.session.open(menu.bag, [], { mapName: 'BikeShop', tileset: 'HOUSE', onEscapeRopeStart: () => {} });
    menu.frames(15);
    menu.press('a');
    expect(menu.frame()).toBe('open');
    expect(menu.session.useTossChoice).toBeNull();
    menu.frames(220);
    expect(menu.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase()).toContain('no cycling allowed here');
    expect(menu.frame()).toBe('open');
    expect(menu.bag.items).toEqual([{ id: 'BICYCLE', count: 1 }]);
  });
  it('prints Cannot Get Off Here while BIT_ALWAYS_ON_BIKE is set and returns to the item loop', () => {
    setAlwaysOnBike(true); setWalkBikeSurfState(1);
    const menu = rig([{ id: 'BICYCLE', count: 1 }]);
    const use = vi.fn();
    menu.session.open(menu.bag, [], { mapName: 'Route17', tileset: 'OVERWORLD', onEscapeRopeStart: () => {}, onBicycleUse: use });
    menu.frames(15); menu.press('a');
    expect(menu.frame()).toBe('open');
    expect(use).not.toHaveBeenCalled();
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase()).toContain("you can't get off here.");
    expect(menu.bag.items).toEqual([{ id: 'BICYCLE', count: 1 }]);
    pressTextPrompt(menu);
    expect(menu.frame()).toBe('open');
    expect(menu.session.useTossChoice).toBeNull();
  });
  // Standalone BagSession calls have no overworld port; main.ts installs the real field fishing port.
  it('does not start the Old Rod without a field fishing context', () => {
    const menu = rig([{ id: 'OLD_ROD', count: 1 }]);
    menu.session.open(menu.bag);
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
    menu.frames(200);
    expect(menu.bag.items).toEqual([{ id: 'OLD_ROD', count: 1 }]);
    expect(menu.textBox.active).toBe(false);
    expect(menu.frame()).toBe('open');
  });
  it('does not start the Super Rod without a field fishing context', () => {
    const menu = rig([{ id: 'SUPER_ROD', count: 1 }]);
    menu.session.open(menu.bag);
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
    menu.frames(200);
    expect(menu.bag.items).toEqual([{ id: 'SUPER_ROD', count: 1 }]);
    expect(menu.textBox.active).toBe(false);
    expect(menu.frame()).toBe('open');
  });
  it('rejects the Super Rod in battle with ItemUseNotTime and leaves it in the bag', () => {
    const menu = rig([{ id: 'SUPER_ROD', count: 1 }]);
    const getState = vi.fn(() => ({
      mapName: 'PalletTown', tileset: 'OVERWORLD', tileInFront: 0x14,
      facing: 'down' as const, surfing: false, inBattle: true,
    }));
    const reloadOverworldData = vi.fn();
    const random = vi.fn((_carryIn: 0 | 1) => 0);
    const fishing: FieldFishingPort = {
      getState, reloadOverworldData, random, beginAnimation: vi.fn(),
      beginCastSprites: vi.fn(), finishAnimation: vi.fn(),
    };
    menu.session.open(menu.bag, [], {
      mapName: 'PalletTown', tileset: 'OVERWORLD', onEscapeRopeStart: vi.fn(), fishing,
    });
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').toLowerCase()).toContain("this isn't the");
    expect(getState).toHaveBeenCalledTimes(1);
    expect(reloadOverworldData).not.toHaveBeenCalled();
    expect(random).not.toHaveBeenCalled();
    expect(playSFX).not.toHaveBeenCalled();
    expect(menu.bag.items).toEqual([{ id: 'SUPER_ROD', count: 1 }]);
    vi.mocked(isHeld).mockReturnValue(true); menu.frame(); vi.mocked(isHeld).mockReturnValue(false);
    expect(menu.frame()).toBe('open');
  });
  it('uses CARD KEY only as ItemUseNotTimeText and returns to the item list', () => {
    const menu = rig([{ id: 'CARD_KEY', count: 1 }]);
    menu.session.open(menu.bag, [], { mapName: 'SilphCo2F', tileset: 'FACILITY', onEscapeRopeStart: vi.fn() });
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
    waitForTextPrompt(menu);
    expect(menu.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase()).toContain("this isn't the");
    expect(menu.bag.items).toEqual([{ id: 'CARD_KEY', count: 1 }]);
    pressTextPrompt(menu);
    expect(menu.frame()).toBe('open');
    expect(menu.bag.items).toEqual([{ id: 'CARD_KEY', count: 1 }]);
  });
  it('waits 30 frames after Escape Rope starts, consumes one, and signals START close', () => {
    const menu = rig([{ id: 'ESCAPE_ROPE', count: 2 }]);
    const start = vi.fn();
    menu.session.open(menu.bag, [], { mapName: 'ViridianForest', tileset: 'FOREST', onEscapeRopeStart: start });
    menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a');
    expect(menu.frame()).toBe('open');
    expect(start).toHaveBeenCalledTimes(1);
    for (let frame = 0; frame < 29; frame++) expect(menu.frame()).toBe('open');
    expect(menu.bag.items[0].count).toBe(2);
    expect(menu.frame()).toBe('escape_rope');
    expect(menu.bag.items[0].count).toBe(1);
    expect(menu.textBox.active).toBe(false);
  });
  it.each([['REPEL', 100], ['SUPER_REPEL', 200], ['MAX_REPEL', 250]] as const)(
    'uses %s, replacing the counter and consuming one after the button', (id, duration) => {
      setRepelSteps(7);
      const menu = rig([{ id, count: 2 }]);
      menu.session.open(menu.bag);
      menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
      expect(getRepelSteps()).toBe(duration);
      expect(menu.bag.items[0].count).toBe(2);
      vi.mocked(isHeld).mockReturnValue(false);
      menu.frames(200);
      expect(playSFX).toHaveBeenCalledWith('heal_ailment');
      const message = menu.textBox.saveScreen().buffer.join('');
      expect(message).toContain('used');
      expect(message).toContain(id.replace(/_/g, ' '));
      expect(menu.bag.items[0].count).toBe(2);
      vi.mocked(isHeld).mockImplementation(key => key === 'a');
      menu.frames(3);
      expect(menu.bag.items[0].count).toBe(1);
      setRepelSteps(0);
    });
  const potions = (): ItemStack[] => [
    { id: 'POTION', count: 2 }, { id: 'ANTIDOTE', count: 1 }, { id: 'POKE_BALL', count: 4 },
    { id: 'BURN_HEAL', count: 1 }, { id: 'AWAKENING', count: 1 },
  ];

  it('writes the list at S, shows it at S+11, and reads at S+16 on the saved row', () => {
    const menu = rig(potions(), 1, 1);
    menu.session.open(menu.bag);
    expect(menu.tiles.at(4, 2)).toBe('┌');
    expect(menu.transfer.enabled).toBe(false);
    expect(menu.tiles.at(6, 4)).toBe(' ');
    menu.frames(10);
    expect(menu.transfer.enabled).toBe(true);
    expect(menu.tiles.at(6, 4)).toBe('A');
    expect(menu.tiles.visibleAt(6, 4)).toBeNull();
    menu.frame();
    expect(menu.tiles.visibleAt(6, 4)).toBe('A');
    menu.frames(2);
    expect(menu.tiles.at(5, 6)).toBe('▶');
    expect(menu.read).not.toHaveBeenCalled();
    menu.frames(2);
    expect(menu.read).not.toHaveBeenCalled();
    menu.frame();
    expect(menu.read).toHaveBeenCalledTimes(1);
    expect(getListScrollOffset()).toBe(1);
    expect(getBagSavedMenuItem()).toBe(1);
  });

  it('counts one transfer tick per frame and never a second joypad owner', () => {
    const menu = rig(potions());
    menu.session.open(menu.bag);
    for (let frame = 1; frame <= 16; frame++) {
      const ticks = menu.tick.mock.calls.length;
      const reads = menu.read.mock.calls.length;
      const syncs = vi.mocked(syncJoypadRead).mock.calls.length;
      if (frame === 16) menu.press('b');
      menu.frame();
      expect(menu.tick.mock.calls.length - ticks, `tick ${frame}`).toBe(1);
      const joy = (menu.read.mock.calls.length - reads) + (vi.mocked(syncJoypadRead).mock.calls.length - syncs);
      expect(joy, `owners ${frame}`).toBeLessThanOrEqual(1);
      expect(menu.read.mock.calls.length - reads > 0 && vi.mocked(syncJoypadRead).mock.calls.length > syncs).toBe(false);
    }
  });

  it('Down, B, then reopen puts ▶ on the row that was moved to', () => {
    const menu = rig(potions());
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('down');
    menu.frame();
    menu.frames(5);
    menu.press('b');
    expect(menu.frame()).toBe('closed');
    expect(getBagSavedMenuItem()).toBe(1);
    menu.session.open(menu.bag);
    menu.frames(13);
    expect(menu.tiles.at(5, 6)).toBe('▶');
    expect(menu.tiles.at(5, 4)).not.toBe('▶');
  });

  it('B saves the row, turns the transfer on, and drops the bag tiles', () => {
    const menu = rig(potions(), 1);
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('b');
    expect(menu.frame()).toBe('closed');
    expect(getBagSavedMenuItem()).toBe(1);
    expect(menu.transfer.enabled).toBe(true);
    expect(menu.textBox.active).toBe(false);
    expect(menu.tiles.at(4, 2)).toBeNull();
    expect(menu.tiles.visibleAt(4, 2)).toBeNull();
    menu.session.open(menu.bag);
    menu.frames(13);
    expect(menu.tiles.at(5, 6)).toBe('▶');
    expect(getListScrollOffset()).toBe(0);
  });

  it('keeps a scrolled offset across a close and the next open', () => {
    const menu = rig(potions(), 0, 1);
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('b');
    expect(menu.frame()).toBe('closed');
    expect(getListScrollOffset()).toBe(1);
    menu.session.open(menu.bag);
    menu.frames(10);
    expect(menu.tiles.at(6, 4)).toBe('A');
  });

  it('A draws ▷ and USE/TOSS at Q, and the menu reads at Q+3', () => {
    const menu = rig([{ id: 'POTION', count: 2 }, { id: 'ANTIDOTE', count: 1 }]);
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('a');
    expect(menu.frame()).toBe('open');
    expect(menu.tiles.at(5, 4)).toBe('▷');
    expect(menu.tiles.at(5, 6)).toBe(' ');
    expect(menu.tiles.at(5, 8)).toBe(' ');
    expect(menu.tiles.at(5, 10)).toBe(' ');
    expect(menu.tiles.at(13, 10)).toBe('┌');
    expect(menu.tiles.at(15, 11)).toBe('U');
    expect(menu.tiles.at(15, 13)).toBe('T');
    expect(menu.tiles.at(14, 11)).toBe('▶');
    const reads = menu.read.mock.calls.length;
    menu.frames(2);
    expect(menu.read).toHaveBeenCalledTimes(reads);
    menu.press('b');
    menu.frame();
    expect(menu.read).toHaveBeenCalledTimes(reads + 1);
    expect(menu.session.useTossChoice).toBe('b');
    expect(menu.sound).toHaveBeenCalledTimes(2);
    expect(menu.transfer.enabled).toBe(false);
  });

  it('A+B on USE/TOSS cancels, and B returns a visible list at R+16', () => {
    const menu = rig([{ id: 'POTION', count: 2 }]);
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('a', 'b');
    menu.frame();
    expect(menu.session.useTossChoice).toBe('b');
    expect(menu.transfer.enabled).toBe(false);
    // The palette adds 5 frames before the list; the first top third is R+16.
    expect(menu.tiles.visibleAt(5, 4)).toBe('▷');
    menu.frames(15);
    expect(menu.transfer.enabled).toBe(true);
    expect(menu.tiles.visibleAt(5, 4)).toBe('▷');
    menu.frame();
    expect(menu.tiles.visibleAt(5, 4)).toBe(' ');

    textBgTransfer.enabled = true;
    textBgTransfer.resetPortion();
    const again = rig([{ id: 'POTION', count: 2 }]);
    again.session.open(again.bag);
    again.frames(15);
    again.press('a');
    again.frame();
    again.frames(2);
    again.press('b');
    again.frame();
    expect(again.tiles.visibleAt(5, 4)).toBe('▷');
    again.frames(15);
    expect(again.tiles.visibleAt(5, 4)).toBe('▷');
    again.frame();
    expect(again.tiles.visibleAt(5, 4)).toBe(' ');
    expect(again.transfer.enabled).toBe(true);
  });

  /** List A, then Down to TOSS, then A. Ends on R, the frame the toss begins. */
  function chooseToss(menu: ReturnType<typeof rig>): void {
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('down');
    menu.frame();
    menu.frames(2);
    menu.press('a');
    menu.frame();
  }

  it('TOSS opens a silent quantity at R+1, then Is it OK at P with a glyph at P+3', () => {
    const menu = rig([{ id: 'POTION', count: 5 }]);
    chooseToss(menu);
    expect(menu.session.useTossChoice).toBe('toss');
    expect(menu.tiles.at(16, 10)).toBe('×');
    expect(menu.sound).toHaveBeenCalledTimes(2);
    const reads = menu.read.mock.calls.length;
    menu.frame();
    expect(menu.read).toHaveBeenCalledTimes(reads + 1);
    expect(menu.sound).toHaveBeenCalledTimes(2);
    menu.press('a');
    const sounds = menu.sound.mock.calls.length;
    menu.frame();
    expect(menu.sound).toHaveBeenCalledTimes(sounds);
    expect(menu.textBox.active).toBe(true);
    expect(menu.textBox.saveScreen().buffer.join('')).not.toContain('I');
    menu.frames(3);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('I');
  });

  it('YES tosses the selected stack, and a partial toss keeps the saved offset', () => {
    const menu = rig([{ id: 'POTION', count: 5 }]);
    setSavedListScrollOffset(4);
    chooseToss(menu);
    menu.press('a');
    menu.frame();
    menu.press('a');
    menu.frame();
    let prompted = false;
    let done = -1;
    for (let frame = 0; done < 0 && frame < 400; frame++) {
      if (menu.textBox.isWaitingForInput) prompted = true;
      vi.mocked(isHeld).mockImplementation(key => prompted && key === 'a');
      const reads = menu.read.mock.calls.length;
      menu.frame();
      expect(menu.read.mock.calls.length).toBe(reads);
      if (prompted && menu.textBox.isComplete && !menu.textBox.isWaitingForInput) done = frame;
    }
    expect(done).toBeGreaterThan(0);
    const decided = done;
    menu.frames(2);
    menu.press('a');
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 5 }]);
    menu.frames(14);
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 5 }]);
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 4 }]);
    expect(getSavedListScrollOffset()).toBe(4);
    expect(menu.textBox.active).toBe(true);
    expect(decided).toBeGreaterThan(0);
  });

  it('Up to 2, then YES, removes two from the stack', () => {
    const menu = rig([{ id: 'POTION', count: 5 }]);
    setSavedListScrollOffset(4);
    chooseToss(menu);
    menu.press('up');
    menu.frame();
    menu.press('a');
    menu.frame();
    menu.press('a');
    menu.frame();
    let prompted = false;
    for (let frame = 0; frame < 400; frame++) {
      if (menu.textBox.isWaitingForInput) prompted = true;
      vi.mocked(isHeld).mockImplementation(key => prompted && key === 'a');
      menu.frame();
      if (prompted && menu.textBox.isComplete && !menu.textBox.isWaitingForInput) break;
    }
    menu.frames(2);
    menu.press('a');
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 5 }]);
    menu.frames(14);
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 5 }]);
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 3 }]);
    expect(getSavedListScrollOffset()).toBe(4);
  });

  it('tosses only the selected duplicate, then keeps the message until the bottom third', () => {
    const menu = rig([{ id: 'POTION', count: 99 }, { id: 'POTION', count: 1 }], 1);
    setSavedListScrollOffset(4);
    chooseToss(menu);
    menu.press('a');
    menu.frame();
    menu.press('a');
    menu.frame();
    const finishPrompt = () => {
      let prompted = false;
      for (let frame = 0; frame < 400; frame++) {
        if (menu.textBox.isWaitingForInput) prompted = true;
        vi.mocked(isHeld).mockImplementation(key => prompted && key === 'a');
        menu.frame();
        if (prompted && menu.textBox.isComplete && !menu.textBox.isWaitingForInput) return frame;
      }
      return -1;
    };
    const asked = finishPrompt();
    expect(asked).toBeGreaterThan(0);
    menu.frames(2);
    menu.press('a');
    menu.frame();
    menu.frames(14);
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 99 }, { id: 'POTION', count: 1 }]);
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 99 }]);
    expect(getSavedListScrollOffset()).toBe(0);
    expect(getBagSavedMenuItem()).toBe(0);
    const threw = finishPrompt();
    expect(threw).toBeGreaterThan(0);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('Threw away');
    expect(menu.textBox.active).toBe(true);
    expect(menu.transfer.enabled).toBe(false);
    let dismissed = -1;
    for (let frame = 1; dismissed < 0 && frame < 40; frame++) {
      const third = menu.transfer.nextPortion;
      const enabled = menu.transfer.enabled;
      vi.mocked(isHeld).mockReturnValue(false);
      menu.frame();
      if (enabled && third === 2 && !menu.textBox.active) dismissed = frame;
    }
    expect(dismissed).toBeGreaterThan(10);
    expect(menu.textBox.active).toBe(false);
  });

  it('B on the quantity and NO leave the stack, and a key item has no quantity box', () => {
    const menu = rig([{ id: 'POTION', count: 2 }]);
    chooseToss(menu);
    menu.press('b');
    menu.frame();
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 2 }]);
    expect(menu.transfer.enabled).toBe(false);
    expect(menu.textBox.active).toBe(false);

    const no = rig([{ id: 'POTION', count: 2 }]);
    chooseToss(no);
    no.press('a');
    no.frame();
    no.press('a');
    no.frame();
    let prompted = false;
    for (let frame = 0; frame < 400 && !(prompted && no.textBox.isComplete); frame++) {
      if (no.textBox.isWaitingForInput) prompted = true;
      vi.mocked(isHeld).mockImplementation(key => prompted && key === 'a');
      no.frame();
    }
    expect(prompted).toBe(true);
    no.frames(2);
    no.press('b');
    no.frame();
    no.frames(15);
    expect(no.bag.items).toEqual([{ id: 'POTION', count: 2 }]);
    expect(no.textBox.active).toBe(true);

    const key = rig([{ id: 'TOWN_MAP', count: 1 }]);
    chooseToss(key);
    expect(key.tiles.at(16, 10)).not.toBe('×');
    expect(key.textBox.active).toBe(true);
    let impor = false;
    for (let frame = 0; frame < 80 && !impor; frame++) {
      key.frame();
      impor = key.textBox.saveScreen().buffer.join('').includes('impor');
    }
    expect(impor).toBe(true);
    expect(key.tiles.at(16, 10)).not.toBe('×');
  });

  function chooseUse(menu: ReturnType<typeof rig>, playerCoins?: number): void {
    menu.session.open(menu.bag, [], playerCoins === undefined ? null : {
      mapName: 'PalletTown', tileset: 'OVERWORLD', onEscapeRopeStart: () => {}, playerCoins,
    });
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('a');
    expect(menu.frame()).toBe('open');
  }

  it('USE on a ball prints Oak at R+3 and returns to the list', () => {
    const menu = rig([{ id: 'POKE_BALL', count: 1 }]);
    chooseUse(menu);
    expect(menu.textBox.active).toBe(true);
    expect(menu.textBox.saveScreen().buffer.join('')).not.toContain('O');
    menu.frames(3);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('O');
    for (let frame = 0; frame < 900 && !menu.textBox.isComplete; frame++) {
      if (menu.textBox.isWaitingForInput) vi.mocked(isHeld).mockImplementation(key => key === 'a');
      else vi.mocked(isHeld).mockReturnValue(false);
      menu.frame();
    }
    expect(menu.textBox.isComplete).toBe(true);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('time');
    expect(menu.transfer.enabled).toBe(false);
  });

  it('USE on OAK\'S PARCEL prints that it is not yours to use', () => {
    const menu = rig([{ id: 'OAKS_PARCEL', count: 1 }]);
    chooseUse(menu);
    expect(menu.textBox.active).toBe(true);
    const before = menu.textBox.saveScreen().buffer.join('');
    expect(before).not.toContain('T');
    menu.frames(3);
    expect(menu.textBox.saveScreen().buffer.join('')).toContain('T');
    for (let frame = 0; frame < 900 && !menu.textBox.isComplete; frame++) {
      if (menu.textBox.isWaitingForInput) vi.mocked(isHeld).mockImplementation(key => key === 'a');
      else vi.mocked(isHeld).mockReturnValue(false);
      menu.frame();
    }
    expect(menu.textBox.isComplete).toBe(true);
    const shown = menu.textBox.saveScreen().buffer.join('');
    expect(shown).toContain('yours');
    expect(shown).not.toContain('time');
    expect(menu.transfer.enabled).toBe(false);
  });

  it.each([0, 1234])('USE on the COIN CASE prints the saved count %i, waits, and returns to the list', playerCoins => {
    const menu = rig([{ id: 'COIN_CASE', count: 1 }]);
    chooseUse(menu, playerCoins);
    vi.mocked(isHeld).mockReturnValue(false); // release the A that chose USE
    expect(menu.textBox.active).toBe(true);
    for (let frame = 0; frame < 300 && !menu.textBox.isWaitingForInput; frame++) menu.frame();
    // _CoinCaseNumCoinsText: "Coins", then wPlayerCoins, then a prompt. LEADING_ZEROES is bit 7,
    // which in PrintBCDNumber SUPPRESSES them: no coins is one '0', left-aligned.
    expect(menu.textBox.isWaitingForInput).toBe(true);
    const shown = menu.textBox.saveScreen().buffer.join('');
    expect(shown).toContain('Coins');
    expect(shown.match(/\d+/g)).toEqual([String(playerCoins)]);
    menu.frames(60);
    expect(menu.textBox.isWaitingForInput).toBe(true); // it stays until a button is pressed
    for (let frame = 0; frame < 300 && (menu.textBox.isWaitingForInput || !menu.textBox.isComplete); frame++) {
      vi.mocked(isHeld).mockImplementation(key => menu.textBox.isWaitingForInput && key === 'a');
      menu.frame();
    }
    vi.mocked(isHeld).mockReturnValue(false);
    menu.frames(25);
    expect(menu.textBox.active).toBe(false);
    expect(menu.tiles.visibleAt(6, 4)).toBe('C');
    expect(menu.bag.items).toEqual([{ id: 'COIN_CASE', count: 1 }]);
  });

  it('USE on the Town Map leaves for the map and ItemMenuLoop brings the bag back', () => {
    const menu = rig([{ id: 'TOWN_MAP', count: 1 }]);
    menu.session.open(menu.bag);
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('a');
    expect(menu.frame()).toBe('town_map');
    expect(menu.textBox.active).toBe(false);
    menu.session.returnFromTownMap();
    textBgTransfer.resetPortion();
    expect(menu.transfer.enabled).toBe(false);
    expect(menu.tiles.at(4, 2)).toBeNull();
    menu.frames(5);
    expect(menu.tiles.at(4, 2)).toBe('┌');
    menu.frames(11);
    expect(menu.tiles.visibleAt(6, 4)).toBe('T');
  });

  describe.each([0, 1, 2])('ItemMenuLoop palette, starting portion %i', portion => {
    it.each(['use-b', 'quantity-b', 'toss-no', 'toss-yes', 'key-item', 'ball-use', 'parcel-use', 'town-map'] as const)(
      '%s holds R+1..2, starts the list R+5 and first reads R+21', route => {
        const id = route === 'key-item' || route === 'town-map' ? 'TOWN_MAP'
          : route === 'ball-use' ? 'POKE_BALL' : route === 'parcel-use' ? 'OAKS_PARCEL' : 'POTION';
        const menu = rig([{ id, count: 2 }, { id: 'ANTIDOTE', count: 1 }]);
        for (let i = 0; i < portion; i++) menu.transfer.tick();
        const finishPrint = () => {
          for (let frame = 0; frame < 1000; frame++) {
            vi.mocked(isHeld).mockImplementation(key => menu.textBox.isWaitingForInput && key === 'a');
            menu.frame();
            if (menu.textBox.isComplete && !menu.textBox.isWaitingForInput) {
              vi.mocked(isHeld).mockReturnValue(false);
              return;
            }
          }
          throw new Error('PrintText did not finish');
        };
        if (route === 'use-b') {
          menu.session.open(menu.bag); menu.frames(15); menu.press('a'); menu.frame();
          menu.frames(2); menu.press('b'); menu.frame();
        } else if (route === 'town-map') {
          menu.session.open(menu.bag); menu.frames(15); menu.press('a'); menu.frame();
          menu.frames(2); menu.press('a'); expect(menu.frame()).toBe('town_map');
          menu.session.returnFromTownMap();
        } else if (route === 'ball-use' || route === 'parcel-use') {
          chooseUse(menu); finishPrint();
        } else {
          chooseToss(menu);
          if (route === 'quantity-b') { menu.press('b'); menu.frame(); }
          else if (route === 'key-item') finishPrint();
          else {
            menu.press('a'); menu.frame(); finishPrint();
            menu.frames(2); menu.press(route === 'toss-no' ? 'b' : 'a'); menu.frame();
            menu.frames(15);
            if (route === 'toss-yes') finishPrint();
          }
        }
        // R: every path above has just entered ItemMenuLoop, before its first held frame.
        expect(isVBlankHeld()).toBe(true);
        expect(menu.tiles.at(4, 2)).toBeNull();
        expect(menu.transfer.enabled).toBe(false);
        const shown = menu.tiles.saveVisibleTiles();
        const third = menu.transfer.nextPortion;
        const reads = menu.read.mock.calls.length, sounds = menu.sound.mock.calls.length;
        const hadText = menu.textBox.active;
        expect(hadText).toBe(['toss-no', 'toss-yes', 'key-item', 'ball-use', 'parcel-use'].includes(route));
        const update = vi.spyOn(menu.textBox, 'update'), display = vi.spyOn(menu.textBox, 'updateDisplay');
        for (let frame = 1; frame <= 20; frame++) {
          const ticks = menu.tick.mock.calls.length;
          const updates = update.mock.calls.length, displays = display.mock.calls.length;
          const held = frame <= 2;
          expect(isVBlankHeld(), `R+${frame} before VBlank`).toBe(held);
          expect(menu.frame()).toBe('open');
          expect(menu.tick.mock.calls.length - ticks, `R+${frame} transfer`).toBe(held ? 0 : 1);
          expect(menu.read, `R+${frame} input`).toHaveBeenCalledTimes(reads);
          expect(menu.sound).toHaveBeenCalledTimes(sounds);
          expect(menu.tiles.at(4, 2), `R+${frame} list border`).toBe(frame < 5 ? null : '┌');
          expect(menu.transfer.enabled, `R+${frame} enabled`).toBe(frame >= 15);
          if (held) {
            expect(update).toHaveBeenCalledTimes(updates);
            expect(display).toHaveBeenCalledTimes(displays);
          }
          if (frame <= 15) {
            expect(menu.transfer.nextPortion).toBe(third);
            expect(menu.tiles.saveVisibleTiles(), `R+${frame} scanout`).toEqual(shown);
            expect(menu.textBox.active).toBe(hadText);
          } else {
            expect(menu.transfer.nextPortion).toBe((third + frame - 15) % 3);
            // Only the actual bottom-third copy dismisses the retained PrintText.
            if (hadText) expect(menu.textBox.active, `R+${frame} text`).toBe(frame < 18 - third);
          }
        }
        expect(menu.tiles.visibleAt(6, 4)).toBe(id[0] === 'O' ? 'O' : id[0]);
        expect(menu.bag.items[0].count).toBe(route === 'toss-yes' ? 1 : 2);
        menu.press('b'); expect(menu.frame()).toBe('closed');
        expect(menu.read).toHaveBeenCalledTimes(reads + 1);
        expect(menu.textBox.active).toBe(false);
      },
    );
  });

});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllItemIds } from '../items';
import { pokemonToBoxed } from '../pokemon_storage';
import * as menuRender from '../menus/menu_render';
import { renderScriptMenu, getActiveScript } from '../script/script_controller';
import { POKEDEX_ORDER } from '../battle/battle_state';
import { isOwned } from '../pokedex_state';
import type { TextHandlerContext } from './text_handlers';
import { gameCornerPrizeVendorText } from './game_corner_prize_room';
import { loadPrizeRoomData } from './prize_room_data';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

type LiveHost = typeof host & { textBox: { saveScreen(): { buffer: string[] }; isWaitingForInput: boolean } };
const live = host as LiveHost;
const pulse = (button: 'a' | 'b' | 'down') => {
  tick([button]); tick(); tick(); tick();
};
const currentText = () => {
  try { return live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' '); }
  catch { return ''; }
};
const expectedGlyphs = (text: string, x: number, y: number) =>
  [...text].map((glyph, i) => ({ glyph, x: x + i, y }));
const activeCommand = () => {
  const active = getActiveScript();
  return active?.commands[active.index] ?? null;
};
const saved = () => JSON.parse(saveStore.getItem('p151-s') ?? '{}') as { playerCoins?: number; bag?: { id: string; count: number }[] };

function context(textId: number): TextHandlerContext {
  return { hasFlag: () => false, bag: host.bag, ownedCount: 0, facing: 'up',
    step: { x: host.player.mapStepX, y: host.player.mapStepY }, party: host.playerParty,
    playerCoins: saved().playerCoins ?? 0, textId };
}

async function loadCoins(coins: number, withCase = true): Promise<void> {
  if (withCase && !host.bag.getCount('COIN_CASE')) host.bag.add('COIN_CASE');
  if (!withCase) host.bag.remove('COIN_CASE');
  host.writeSave();
  const data = saved();
  saveStore.setItem('p151-s', JSON.stringify({ ...data, playerCoins: coins }));
  await host.loadSavedGame();
  await world('GameCornerPrizeRoom', 2, 3, []);
}

function startVendor(textId = 3): void { host.startScript(gameCornerPrizeVendorText(context(textId))); }

function driveUntil(predicate: () => boolean, press: () => ('a' | 'b' | 'down')[] = () => [], limit = 12000): void {
  for (let i = 0; i < limit && !predicate(); i++) tick(press());
  if (!predicate()) throw new Error(`Prize Room drive timed out: ${currentText()}; command=${JSON.stringify(activeCommand())}; state=${host.state}`);
}

function driveVisible(fragment: string, limit = 12000): void {
  const found = () => currentText().toLowerCase().includes(fragment.toLowerCase());
  for (let i = 0; i < limit && !found(); i++) tick();
  if (!found()) throw new Error(`Prize Room text missing "${fragment}": ${currentText()}; command=${JSON.stringify(activeCommand())}`);
}

function openMenu(textId = 3): void {
  startVendor(textId);
  driveUntil(() => activeCommand()?.type === 'menuInput',
    () => live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
  for (let i = 0; i < 5; i++) tick(); // let HandleMenuInput_'s Delay3 finish before the first key.
}

function selectPrize(index: number): void {
  for (let i = 0; i < 5; i++) tick(); // HandleMenuInput_ starts with Delay3.
  for (let i = 0; i < index; i++) pulse('down');
  pulse('a');
}

function waitForYesNo(): void {
  driveUntil(() => activeCommand()?.type === 'yesNoChoice');
}

function answerYes(): void { for (let i = 0; i < 5; i++) tick(); pulse('a'); }
function answerNo(): void { for (let i = 0; i < 5; i++) tick(); pulse('down'); pulse('a'); }

function finishWithoutInput(): void {
  until(() => !getActiveScript() && host.state === 'overworld', () => [], 12000);
}

function acknowledgeAndFinish(): void {
  driveUntil(() => !getActiveScript() && host.state === 'overworld',
    () => live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : [], 12000);
}

function acknowledgeUntil(predicate: () => boolean): void {
  driveUntil(predicate, () => live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : [], 12000);
}

async function purchase(textId: number, index: number): Promise<void> {
  openMenu(textId); selectPrize(index); waitForYesNo(); answerYes();
}

beforeAll(async () => { await loadMainBattleRig(); await loadPrizeRoomData(); });
beforeEach(async () => {
  vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig();
  await host.startNewGame();
});
afterEach(() => vi.restoreAllMocks());

describe('D4 checkpoint-02 Prize Room screen and choices', () => {
  it('draws the first prize window over the coin box, prints prices without leading zeroes, and lets B or NO THANKS leave', async () => {
    await loadCoins(50);
    openMenu(3);

    const tiles: { glyph: string; x: number; y: number }[] = [];
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    const owners = Array.from({ length: 12 }, () => Array<string>(20).fill(''));
    vi.spyOn(menuRender, 'drawBox').mockImplementation((x, y, width, height) => {
      const owner = boxes.length === 0 ? 'coin' : 'prize';
      boxes.push({ x, y, width, height });
      for (let ty = y / 8; ty < (y + height) / 8; ty++)
        for (let tx = x / 8; tx < (x + width) / 8; tx++) owners[ty]![tx] = owner;
    });
    vi.spyOn(menuRender, 'drawScreenTile').mockImplementation((glyph, x, y) => {
      tiles.push({ glyph, x: x / 8, y: y / 8 });
    });
    renderScriptMenu();

    expect(boxes).toEqual([
      { x: 88, y: 0, width: 72, height: 24 }, { x: 0, y: 16, width: 144, height: 80 },
    ]);
    expect(owners[2]?.slice(0, 20)).toEqual([...Array(18).fill('prize'), 'coin', 'coin']);
    expect(tiles).toEqual(expect.arrayContaining([
      { glyph: 'C', x: 12, y: 0 }, { glyph: '5', x: 15, y: 1 }, { glyph: '0', x: 16, y: 1 },
      ...expectedGlyphs('ABRA', 2, 4), ...expectedGlyphs('VULPIX', 2, 6),
      ...expectedGlyphs('WIGGLYTUFF', 2, 8), ...expectedGlyphs('NO THANKS', 2, 10),
      { glyph: '2', x: 14, y: 5 }, { glyph: '3', x: 15, y: 5 }, { glyph: '0', x: 16, y: 5 },
      { glyph: '1', x: 13, y: 7 }, { glyph: '0', x: 16, y: 7 },
      { glyph: '2', x: 13, y: 9 }, { glyph: '6', x: 14, y: 9 }, { glyph: '8', x: 15, y: 9 }, { glyph: '0', x: 16, y: 9 },
    ]));
    expect(tiles).not.toContainEqual({ glyph: '0', x: 13, y: 5 }); // the 230 price has no printed leading zero.

    pulse('b');
    finishWithoutInput(); // the choice closes after B is released; it asks for no further A press.
    expect(host.bag.getCount('COIN_CASE')).toBe(1);
    host.writeSave();
    expect(saved().playerCoins).toBe(50);

    openMenu(3); selectPrize(3);
    finishWithoutInput();
    expect(currentText().toLowerCase()).not.toContain('so you want');
    host.writeSave();
    expect(saved().playerCoins).toBe(50);
  });

  it('draws the second Pokémon window by its text ID and prints one zero for an empty case', async () => {
    await loadCoins(50);
    openMenu(4);
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    const tiles: { glyph: string; x: number; y: number }[] = [];
    const texts: { text: string; x: number; y: number }[] = [];
    vi.spyOn(menuRender, 'drawBox').mockImplementation((x, y, width, height) => { boxes.push({ x, y, width, height }); });
    vi.spyOn(menuRender, 'drawScreenTile').mockImplementation((glyph, x, y) => { tiles.push({ glyph, x: x / 8, y: y / 8 }); });
    vi.spyOn(menuRender, 'drawText').mockImplementation((text, x, y) => { texts.push({ text, x: x / 8, y: y / 8 }); });
    renderScriptMenu();
    expect(boxes).toEqual([
      { x: 88, y: 0, width: 72, height: 24 }, { x: 0, y: 16, width: 144, height: 80 },
    ]);
    expect(tiles).toEqual(expect.arrayContaining([
      ...expectedGlyphs('SCYTHER', 2, 4), ...expectedGlyphs('PINSIR', 2, 6),
      ...expectedGlyphs('PORYGON', 2, 8), ...expectedGlyphs('NO THANKS', 2, 10),
      { glyph: '5', x: 15, y: 1 }, { glyph: '0', x: 16, y: 1 },
      ...'6500'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 5 })),
      ...'6500'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 7 })),
      ...'9999'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 9 })),
      { glyph: 'N', x: 2, y: 10 },
    ]));
    expect(texts).toContainEqual({ text: '▶', x: 1, y: 4 });
    // PlaceMenuCursor with BIT_DOUBLE_SPACED_MENU clear: two rows per item, so 6, 8 and 10.
    for (const row of [6, 8, 10]) {
      pulse('down');
      texts.length = 0;
      renderScriptMenu();
      expect(texts.filter(t => t.text === '▶')).toEqual([{ text: '▶', x: 1, y: row }]);
    }
    pulse('b'); finishWithoutInput();

    await loadCoins(0);
    openMenu(3);
    const zeroes: { glyph: string; x: number; y: number }[] = [];
    vi.spyOn(menuRender, 'drawScreenTile').mockImplementation((glyph, x, y) => { zeroes.push({ glyph, x: x / 8, y: y / 8 }); });
    renderScriptMenu();
    expect(zeroes.filter(tile => tile.y === 1 && tile.x >= 13 && tile.x <= 16)).toEqual([
      { glyph: '0', x: 16, y: 1 },
    ]);
    pulse('b'); finishWithoutInput();
  });

  it('requires the COIN CASE and closes the refusal after its text is acknowledged', async () => {
    await loadCoins(3300, false);
    startVendor(3);
    driveVisible('COIN CASE');
    driveUntil(() => live.textBox.isWaitingForInput);
    tick(['a']);
    driveUntil(() => getActiveScript() === null, () => [], 300); // closes after A-up, with no second press.
    expect(saved().playerCoins).toBe(3300);
  });

  it('prints the TM window and leaves the coin box visible with the mixed row redrawn after an exact-price purchase', async () => {
    await loadCoins(3300);
    openMenu(5);

    const drawOrder: { x: number; y: number; width: number; height: number }[] = [];
    const tiles: { glyph: string; x: number; y: number }[] = [];
    vi.spyOn(menuRender, 'drawBox').mockImplementation((x, y, width, height) => { drawOrder.push({ x, y, width, height }); });
    vi.spyOn(menuRender, 'drawScreenTile').mockImplementation((glyph, x, y) => { tiles.push({ glyph, x: x / 8, y: y / 8 }); });
    renderScriptMenu();
    expect(drawOrder).toEqual([
      { x: 88, y: 0, width: 72, height: 24 }, { x: 0, y: 16, width: 144, height: 80 },
    ]);
    expect(tiles).toEqual(expect.arrayContaining([
      ...expectedGlyphs('TM23', 2, 4), ...expectedGlyphs('TM15', 2, 6), ...expectedGlyphs('TM50', 2, 8),
      ...expectedGlyphs('NO THANKS', 2, 10),
      ...'3300'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 5 })),
      ...'5500'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 7 })),
      ...'7700'.split('').map((glyph, i) => ({ glyph, x: 13 + i, y: 9 })),
    ]));

    selectPrize(0); waitForYesNo(); answerYes();
    driveUntil(() => host.bag.getCount('TM23') === 1,
      () => live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
    // The live boxes remain drawable at the no-extra-wait close, with the redrawn coin box last.
    drawOrder.length = 0; tiles.length = 0;
    renderScriptMenu();
    expect(drawOrder).toEqual([
      { x: 0, y: 16, width: 144, height: 80 }, { x: 88, y: 0, width: 72, height: 24 },
    ]);
    expect(tiles).toContainEqual({ glyph: '0', x: 16, y: 1 });
    expect(tiles).toContainEqual({ glyph: 'C', x: 12, y: 0 });
    finishWithoutInput();
    expect(host.bag.getCount('TM23')).toBe(1);
    host.writeSave();
    expect(saved().playerCoins).toBe(0);
    await host.loadSavedGame();
    expect(host.bag.getCount('TM23')).toBe(1);
    host.writeSave(); expect(saved().playerCoins).toBe(0);
  });

  it('declines a prize, refuses one coin short, and does not take coins when the bag is full', async () => {
    await loadCoins(3300);
    openMenu(5); selectPrize(0); waitForYesNo();
    expect(currentText().trim()).toBe('So, you want TM23?'); // SoYouWantPrizeText with GetItemName's name.
    answerNo();
    driveVisible('fine then'); acknowledgeAndFinish();
    host.writeSave();
    expect(saved().playerCoins).toBe(3300);
    expect(host.bag.getCount('TM23')).toBe(0);

    await loadCoins(3299);
    openMenu(5); selectPrize(0); waitForYesNo(); answerYes();
    driveVisible('more coins'); acknowledgeAndFinish();
    host.writeSave();
    expect(saved().playerCoins).toBe(3299);
    expect(host.bag.getCount('TM23')).toBe(0);

    await loadCoins(3300);
    for (const id of getAllItemIds()) {
      if (host.bag.items.length >= 20) break;
      if (id !== 'COIN_CASE' && host.bag.getCount(id) === 0) host.bag.add(id);
    }
    expect(host.bag.items).toHaveLength(20);
    openMenu(5); selectPrize(0); waitForYesNo(); answerYes();
    driveVisible('enough room'); acknowledgeAndFinish();
    expect(host.bag.getCount('TM23')).toBe(0);
    host.writeSave();
    expect(saved().playerCoins).toBe(3300);
  });
});

describe('D4 checkpoint-02 Prize Room close', () => {
  it('returns control as fast after NO as after a refusal: one HoldTextDisplayOpen close, not two', async () => {
    const framesFromLastPress = (fragment: string): number => {
      driveVisible(fragment);
      driveUntil(() => live.textBox.isWaitingForInput);
      pulse('a');
      let frames = 0;
      while (getActiveScript() || host.state !== 'overworld') { tick(); if (++frames > 600) throw new Error('no close'); }
      return frames;
    };
    await loadCoins(3300);
    openMenu(5); selectPrize(0); waitForYesNo(); answerNo();
    const afterNo = framesFromLastPress('fine then');
    await loadCoins(3299);
    openMenu(5); selectPrize(0); waitForYesNo(); answerYes();
    const afterShort = framesFromLastPress('more coins');
    expect(afterNo).toBe(afterShort);
  });
});

describe('D4 checkpoint-02 Pokémon prize grants', () => {
  it('awards PORYGON at exactly 9999 coins with its extracted level', async () => {
    await loadCoins(9999);
    await purchase(4, 2);
    acknowledgeUntil(() => activeCommand()?.type === 'yesNoChoice' && currentText().toLowerCase().includes('nickname'));
    answerNo();
    acknowledgeAndFinish();
    expect(host.playerParty).toHaveLength(1);
    expect(host.playerParty[0]).toMatchObject({ species: { id: 137 }, level: 26 });
    expect(isOwned(POKEDEX_ORDER[170 - 1]!)).toBe(true);
    host.writeSave(); expect(saved().playerCoins).toBe(0);
  });

  it('awards an exact-price party prize at its extracted level and saves the remaining coins', async () => {
    await loadCoins(230);
    await purchase(3, 0);
    // GotMonText, AddedPartyMonDummyText, and the optional nickname question are all real text inputs.
    acknowledgeUntil(() => activeCommand()?.type === 'yesNoChoice' && currentText().toLowerCase().includes('nickname'));
    answerNo();
    acknowledgeAndFinish();
    expect(host.playerParty).toHaveLength(1);
    expect(host.playerParty[0]).toMatchObject({ level: 15 });
    expect(isOwned(POKEDEX_ORDER[148 - 1]!)).toBe(true);
    host.writeSave(); expect(saved().playerCoins).toBe(0);
  });

  it('sends a prize to the open PC box, waits on its sent text, then redraws the exact coins', async () => {
    await loadCoins(1000);
    host.playerParty.push(...Array.from({ length: 6 }, () => mon()));
    openMenu(3); selectPrize(1); waitForYesNo();
    expect(currentText().trim()).toBe('So, you want VULPIX?'); // GetMonName: MonsterNames' spelling.
    answerYes();
    acknowledgeUntil(() => activeCommand()?.type === 'yesNoChoice' && currentText().toLowerCase().includes('nickname'));
    answerNo();
    acknowledgeUntil(() => activeCommand()?.type === 'textButtonWait');
    expect(currentText().toLowerCase()).toContain('sent to pokémon box');
    expect(host.boxes[host.currentPcBox]).toHaveLength(1);
    expect(host.boxes[host.currentPcBox]![0]).toMatchObject({ speciesName: 'Vulpix', level: 18 });
    expect(saved().playerCoins).toBe(1000);
    pulse('a'); finishWithoutInput();
    host.writeSave(); expect(saved().playerCoins).toBe(0);
  });

  it('does not charge when both party and current box are full', async () => {
    await loadCoins(9999);
    host.playerParty.push(...Array.from({ length: 6 }, () => mon()));
    host.boxes[host.currentPcBox]!.push(...Array.from({ length: 20 }, () => pokemonToBoxed(mon())));
    openMenu(4); selectPrize(2); waitForYesNo(); answerYes();
    driveVisible('no more room for pokémon');
    expect(host.boxes[host.currentPcBox]).toHaveLength(20);
    expect(saved().playerCoins).toBe(9999);
    // wAddedToParty is 0, so WaitForTextScrollButtonPress runs before `ret nc`: the box stays until a press.
    acknowledgeUntil(() => activeCommand()?.type === 'textButtonWait');
    for (let i = 0; i < 120; i++) tick();
    expect(getActiveScript()).not.toBeNull();
    expect(currentText().toLowerCase()).toContain('change the box at a pokémon center!');
    pulse('a'); finishWithoutInput();
    host.writeSave(); expect(saved().playerCoins).toBe(9999);
    expect(host.playerParty).toHaveLength(6);
  });
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { SFX_IDS, sfxNameForSound, textSoundId } from '../audio/sound_ids';
import { Bag } from '../items';
import * as menuRender from '../menus/menu_render';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { gameCornerCoinBoxLayout } from '../menus/pokemart';
import { renderScriptMenu, getActiveScript } from '../script/script_controller';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { getTextProgramData } from '../text/program_data';
import { TextBox } from '../text';
import { hideObject, isObjectHidden, TOGGLE } from '../overworld/toggleable_objects';
import { joyIgnore } from '../input/joy_ignore';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { gameCornerHiddenEventScript, slotMachineAccess } from './game_corner';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { runMapScript } from '../overworld/overworld_controller';
import { landTilePairCollision } from '../overworld/tile_pair_collision';
import { step } from '../test/route7_route8_test_helpers';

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
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
let lastText = '';
let seenText = '';
const text = () => {
  try {
    lastText = live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ');
    if (!seenText.includes(lastText)) seenText += ` ${lastText}`;
  } catch { /* closed displays retain their last observed text */ }
  return seenText || lastText;
};
const activeCommand = () => {
  const active = getActiveScript();
  return active?.commands[active.index] ?? null;
};
const saved = () => JSON.parse(saveStore.getItem('p151-s') ?? '{}') as { money?: number; playerCoins?: number; eventFlags?: string[] };

function context(overrides: Partial<TextHandlerContext> = {}): TextHandlerContext {
  return { hasFlag, bag: host.bag, ownedCount: 0, facing: 'up', step: { x: host.player.mapStepX, y: host.player.mapStepY },
    party: host.playerParty, playerCoins: saved().playerCoins ?? 0, ...overrides };
}

async function loadCoins(coins: number): Promise<void> {
  if (!host.bag.getCount('COIN_CASE')) host.bag.add('COIN_CASE');
  host.writeSave();
  const data = saved();
  saveStore.setItem('p151-s', JSON.stringify({ ...data, playerCoins: coins }));
  await host.loadSavedGame();
  await world('GameCorner', 5, 8, []);
}

function startTextId(textId: number): void {
  const handler = getTextHandler('GameCorner', textId);
  if (!handler) throw new Error(`missing Game Corner text handler ${textId}`);
  host.startScript(handler(context()));
}

function waitForYesNo(): void {
  for (let i = 0; i < 5000 && activeCommand()?.type !== 'yesNoChoice'; i++) {
    text();
    tick(live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
  }
  if (activeCommand()?.type !== 'yesNoChoice')
    throw new Error(`clerk did not reach YES/NO: ${JSON.stringify(activeCommand())}; text=${text()}; state=${host.state}; active=${!!getActiveScript()}`);
}

function driveUntil(predicate: () => boolean, press: () => ('a' | 'b' | 'start' | 'select' | 'up' | 'down' | 'left' | 'right')[] = () => [], limit = 10000): void {
  for (let i = 0; i < limit && !predicate(); i++) { text(); tick(press()); }
  if (!predicate()) throw new Error(`Game Corner text drive timed out: ${text()}; command=${JSON.stringify(activeCommand())}`);
}

function currentScreenText(): string {
  try { return live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' '); }
  catch { return ''; }
}

function driveUntilVisible(fragment: string, press: () => ('a' | 'b' | 'start' | 'select' | 'up' | 'down' | 'left' | 'right')[] = () => [], limit = 10000): void {
  const found = () => currentScreenText().toLowerCase().includes(fragment.toLowerCase());
  for (let i = 0; i < limit && !found(); i++) tick(press());
  if (!found()) throw new Error(`Visible Game Corner text timed out: ${currentScreenText()}; command=${JSON.stringify(activeCommand())}`);
}

function chooseYes(): void {
  for (let i = 0; i < 5; i++) tick(); // let YesNoChoice's three-frame read delay expire
  tick(['a']);
  for (let i = 0; i < 20; i++) tick();
}

function chooseNo(): void {
  for (let i = 0; i < 5; i++) tick();
  tick(['down']);
  for (let i = 0; i < 3; i++) tick();
  tick(['a']);
  for (let i = 0; i < 20; i++) tick();
}

function finishScript(): void {
  until(() => !getActiveScript() && host.state === 'overworld', pulseA, 12000);
}

/** Hold A across an overworld standing pass, then release before the opened text reads input. */
function startMapInteraction(): void {
  for (let i = 0; i < 80; i++) {
    if (host.state === 'script') break;
    if (host.state === 'map_block_redraw') { tick(); continue; }
    if (host.state !== 'overworld') break;
    tick(['a']);
  }
  if (host.state !== 'script') throw new Error(`map interaction did not start: ${host.state} at ${host.player.mapStepX},${host.player.mapStepY}`);
  tick();
}

function canWalkToGameCorner(target: readonly [number, number], guardBlocks: boolean): boolean {
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: [number, number][] = [[15, 16]];
  const seen = new Set([key(15, 16)]);
  const moves = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index];
    if (x === target[0] && y === target[1]) return true;
    for (const [dx, dy] of moves) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next)) continue;
      if (guardBlocks && nx === 9 && ny === 5) continue;
      if (!host.gameMap.isWalkable(nx * 2, ny * 2)) continue;
      const standing = host.gameMap.getTileAt(x * 2, y * 2 + 1);
      const front = host.gameMap.getTileAt(nx * 2, ny * 2 + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (host.gameMap.getWarpAt(nx * 2, ny * 2)) continue;
      seen.add(next); queue.push([nx, ny]);
    }
  }
  return false;
}

beforeAll(() => loadMainBattleRig());
beforeEach(async () => {
  lastText = ''; seenText = ''; vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig();
  await host.startNewGame(); // resetMainBattleRig retains live bag/coin WRAM between tests.
});
afterEach(() => vi.restoreAllMocks());

describe('D4 checkpoint-01 coins, clerk and givers', () => {
  it('writes the Game Corner coin box border, labels, BCD positions and live purchased count', async () => {
    expect(gameCornerCoinBoxLayout(3000, 50)).toEqual({ x: 11, y: 0, width: 9, height: 7, labels: [
      { x: 12, y: 2, text: 'MONEY' }, { x: 12, y: 4, text: 'COIN' },
      { x: 14, y: 3, text: '¥' }, { x: 15, y: 3, text: '3' },
      { x: 16, y: 3, text: '0' }, { x: 17, y: 3, text: '0' }, { x: 18, y: 3, text: '0' },
      { x: 17, y: 5, text: '5' }, { x: 18, y: 5, text: '0' },
    ] });
    expect(gameCornerCoinBoxLayout(3000, 0).labels).toContainEqual({ x: 18, y: 5, text: '0' });

    await world('GameCorner', 5, 8, []);
    host.bag.add('COIN_CASE');
    startTextId(2);
    waitForYesNo();

    const border = vi.spyOn(menuRender, 'drawBox');
    const tiles = vi.spyOn(menuRender, 'drawScreenTile');
    renderScriptMenu();
    expect(border).toHaveBeenCalledWith(88, 0, 72, 56);
    const shown = () => tiles.mock.calls.map(([glyph, x, y]) => [glyph, x / 8, y / 8]);
    expect(shown()).toContainEqual(['M', 12, 2]);
    expect(shown()).toContainEqual(['¥', 14, 3]);
    expect(shown()).toContainEqual(['3', 15, 3]);
    expect(shown()).toContainEqual(['C', 12, 4]);
    expect(shown()).toContainEqual(['0', 18, 5]);

    chooseYes();
    driveUntil(() => text().includes('Thanks!') && text().includes('50 coins!'), () => [], 3000);
    tiles.mockClear(); border.mockClear(); renderScriptMenu();
    expect(border).toHaveBeenCalledWith(88, 0, 72, 56);
    expect(shown()).toContainEqual(['2', 15, 3]);
    expect(shown()).toContainEqual(['0', 18, 3]);
    expect(shown()).toContainEqual(['5', 17, 5]);
    expect(shown()).toContainEqual(['0', 18, 5]);
    finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 2000, playerCoins: 50 });
  });

  it('checks for the COIN CASE before money and caps the clerk purchase at 9999', async () => {
    await loadCoins(0);
    startTextId(2);
    waitForYesNo(); chooseNo();
    driveUntilVisible('sometime!');
    // `call PrintText` redraws MESSAGE_BOX: no stray `e` of "Do you need some" after "No? Please come".
    expect(currentScreenText().trim()).toBe('No? Please come play sometime!');
    finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 3000, playerCoins: 0 });

    await world('GameCorner', 5, 8, []);
    host.bag.remove('COIN_CASE');
    host.money = 0;
    startTextId(2);
    waitForYesNo(); chooseYes();
    driveUntilVisible('COIN CASE');
    finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 0, playerCoins: 0 });

    await loadCoins(0);
    host.money = 999;
    startTextId(2);
    waitForYesNo(); chooseYes();
    driveUntilVisible('afford');
    finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 999, playerCoins: 0 });

    await loadCoins(9990);
    host.money = 3000;
    startTextId(2);
    waitForYesNo(); chooseYes();
    driveUntilVisible('full');
    finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 3000, playerCoins: 9990 });

    await loadCoins(9990);
    seenText = ''; lastText = '';
    host.money = 999; // both would fail: Has9990Coins comes before HasEnoughMoney (GameCorner.asm:160-168).
    startTextId(2);
    waitForYesNo(); chooseYes();
    driveUntilVisible('full');
    finishScript();
    expect(text()).not.toContain('afford');

    await loadCoins(9950);
    host.money = 3000;
    startTextId(2);
    waitForYesNo(); chooseYes(); finishScript();
    host.writeSave();
    expect(saved()).toMatchObject({ money: 2000, playerCoins: 9999 });
  });

  it('awards the three one-time gifts and preserves the second guru’s equality-only cap bug', async () => {
    const requestedIds: number[] = [];
    const play = audio.playSFX.bind(audio);
    vi.spyOn(audio, 'playSFX').mockImplementation(name => {
      const id = textSoundId(name);
      if (id !== undefined) requestedIds.push(id);
      return play(name);
    });
    await loadCoins(0);
    startTextId(5); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(10); expect(hasFlag('GOT_10_COINS')).toBe(true);
    expect(requestedIds).toContain(0x86);

    await loadCoins(10);
    startTextId(9); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(30); expect(hasFlag('GOT_20_COINS_2')).toBe(true);
    expect(requestedIds.filter(id => id === 0x86)).toHaveLength(2);

    await loadCoins(9989);
    startTextId(10); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(9999); expect(hasFlag('GOT_20_COINS')).toBe(true);
    expect(requestedIds.filter(id => id === 0x86)).toHaveLength(3);

    clearFlag('GOT_20_COINS');
    await loadCoins(9990);
    startTextId(10); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(9990); expect(hasFlag('GOT_20_COINS')).toBe(false);

    clearFlag('GOT_20_COINS');
    await loadCoins(9991);
    startTextId(10); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(9999); expect(hasFlag('GOT_20_COINS')).toBe(true);
    expect(requestedIds.filter(id => id === 0x86)).toHaveLength(4);

    // Has9990Coins + jr nc: guru 1 and the middle-aged man also refuse above 9990, unlike guru 2's jr z.
    clearFlag('GOT_10_COINS'); clearFlag('GOT_20_COINS_2');
    await loadCoins(9991);
    startTextId(5); finishScript();
    startTextId(9); finishScript();
    host.writeSave(); expect(saved().playerCoins).toBe(9991);
    expect([hasFlag('GOT_10_COINS'), hasFlag('GOT_20_COINS_2')]).toEqual([false, false]);
  });

  it('shows the givers’ no-case, cap and already-paid lines', async () => {
    await loadCoins(0);
    host.bag.remove('COIN_CASE');
    startTextId(5);
    driveUntilVisible('OOPS!',
      () => live.textBox.isWaitingForInput ? ['a'] : []);
    finishScript();
    expect(hasFlag('GOT_10_COINS')).toBe(false);

    await loadCoins(9990);
    startTextId(5);
    driveUntilVisible('need my coins',
      () => live.textBox.isWaitingForInput ? ['a'] : []);
    finishScript();

    await loadCoins(9990);
    startTextId(9);
    driveUntilVisible('lots of coins',
      () => live.textBox.isWaitingForInput ? ['a'] : []);
    finishScript();

    await loadCoins(0);
    startTextId(5); finishScript();
    startTextId(5);
    driveUntilVisible('wins seem to come and go');
    finishScript();

    setFlag('GOT_20_COINS_2');
    startTextId(9);
    driveUntilVisible('need more coins');
    finishScript();

    setFlag('GOT_20_COINS');
    startTextId(10);
    driveUntilVisible('watch the reels');
    finishScript();
  });

  it('closes the fishing guru reward without another button press and emits the real get-item sound', async () => {
    await loadCoins(0);
    const requestedIds: number[] = [];
    const play = audio.playSFX.bind(audio);
    vi.spyOn(audio, 'playSFX').mockImplementation(name => {
      const id = textSoundId(name);
      if (id !== undefined) requestedIds.push(id);
      return play(name); // call through to real audio dispatch; record the ROM text sound ID.
    });

    startTextId(5);
    driveUntil(() => text().includes('received') && text().includes('10 coins!'), pulseA, 5000);
    for (let i = 0; i < 120 && getActiveScript(); i++) tick();
    expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
    host.writeSave();
    expect(saved().playerCoins).toBe(10);
    expect(requestedIds).toContain(0x86); // SFX_GET_ITEM_1.
    expect(getTextProgramData().programs['GameCornerFishingGuru1Text.Received10CoinsText'])
      .toContainEqual({ op: 'sound', sound: 'get_item1' });
  });

  it('prints the held count in the bag field and restores an old save without coins as zero', async () => {
    await loadCoins(1234);
    const savedNow = saved();
    host.writeSave();
    expect(saved()).toMatchObject({ playerCoins: 1234 });
    saveStore.setItem('p151-s', JSON.stringify({ ...savedNow, playerCoins: undefined }));
    await host.loadSavedGame();
    host.writeSave();
    expect(saved().playerCoins).toBe(0);
  });

  it('chooses the gym-guide line from Erika’s flag', async () => {
    await world('GameCorner', 8, 14, []);
    startTextId(7); driveUntil(() => text().toLowerCase().includes('champ in making'), pulseA); finishScript();
    setFlag('BEAT_ERIKA');
    startTextId(7); driveUntil(() => text().toLowerCase().includes('they offer rare'), pulseA); finishScript();
  });
});

describe('D4 checkpoint-01 hidden coins and slot entry checks', () => {
  it.each([
    { eventIndex: 36, argument: 0x45, amount: 10 }, { eventIndex: 37, argument: 0x45, amount: 10 },
    { eventIndex: 38, argument: 0x4f, amount: 20 }, { eventIndex: 39, argument: 0x45, amount: 10 },
    { eventIndex: 40, argument: 0x45, amount: 10 }, { eventIndex: 41, argument: 0x4f, amount: 20 },
    { eventIndex: 42, argument: 0x45, amount: 10 }, { eventIndex: 43, argument: 0x45, amount: 10 },
    { eventIndex: 44, argument: 0x45, amount: 10 }, { eventIndex: 45, argument: 0x63, amount: 20 },
    { eventIndex: 46, argument: 0x9f, amount: 100 }, { eventIndex: 47, argument: 0x45, amount: 10 },
  ])('shows and saves $amount coins from ROM hidden row $eventIndex', async ({ eventIndex, argument, amount }) => {
      await loadCoins(0);
      const script = gameCornerHiddenEventScript('HIDDEN_COINS', context({ eventIndex }), argument);
      if (!script) throw new Error('the Game Corner coin event was not dispatched');
      host.startScript(script);
      driveUntilVisible(`${amount} coins!`);
      finishScript();
      host.writeSave();
      expect(saved().playerCoins).toBe(amount);
    });

  it('collects the (11,7) typo as 20 coins, requires the case, and saves its hidden-event flag', async () => {
    await world('GameCorner', 10, 7, []);
    host.player.direction = 'right';
    const input = await import('../input');
    const a = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag, false)).toBeNull();
    host.bag.add('COIN_CASE');
    const interaction = host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag, true);
    expect(interaction).toEqual({ scriptId: 'HIDDEN_COINS', eventIndex: 45, argument: 0x63 });

    const requestedIds: number[] = [];
    const play = audio.playSFX.bind(audio);
    vi.spyOn(audio, 'playSFX').mockImplementation(name => {
      const id = textSoundId(name);
      if (id !== undefined) requestedIds.push(id);
      return play(name);
    });
    const script = gameCornerHiddenEventScript('HIDDEN_COINS', context({ eventIndex: 45, facing: 'right' }), 0x63);
    if (!script) throw new Error('the Game Corner coin event was not dispatched');
    host.startScript(script);
    driveUntil(() => text().includes('found 20 coins!'), pulseA, 5000);
    finishScript();
    expect(requestedIds).toContain(0x89); // SFX_GET_ITEM_2.
    host.writeSave();
    expect(saved().playerCoins).toBe(20);
    expect(saved().eventFlags).toContain('HIDDEN_COINS_9');

    await host.loadSavedGame();
    await world('GameCorner', 10, 7, []);
    host.player.direction = 'right';
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag, true)).toBeNull();

    // hItemAlreadyFound: a found coin or a missing case continues to IsSpriteOrSignInFrontOfPlayer.
    vi.spyOn(host.gameMap, 'getSignAt').mockImplementation((x, y) => x === 11 && y === 7 ? 'SIGN' : null);
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag, true)).toMatchObject({ text: 'SIGN' });
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, () => false, false)).toMatchObject({ text: 'SIGN' });
    a.mockRestore();
  });

  it('routes capped coin pickups through the dropped-coins text after adding and flagging them', async () => {
    await loadCoins(9990);
    const script = gameCornerHiddenEventScript('HIDDEN_COINS', context({ eventIndex: 36 }), 0x45);
    expect(script?.findIndex(command => command.type === 'addCoins')).toBeLessThan(
      script?.findIndex(command => command.type === 'setFlag') ?? -1,
    );
    expect(script?.some(command => command.type === 'ifCoins' && command.relation === 'equal' && command.amount === 9999)).toBe(true);
    const open = script?.findIndex(command => command.type === 'displayOpen') ?? -1;
    expect(open).toBeGreaterThan(script?.findIndex(command => command.type === 'setFlag') ?? Infinity); // add and flag, then the box.
    expect(getTextProgramData().programs.DroppedHiddenCoinsText).toContainEqual({ op: 'sound', sound: 'get_item2' });
    if (!script) throw new Error('the Game Corner coin event was not dispatched');
    host.startScript(script);
    driveUntil(() => text().toLowerCase().includes('dropped'), pulseA);
    finishScript();
    host.writeSave();
    expect(saved().playerCoins).toBe(9999);
    expect(saved().eventFlags).toContain('HIDDEN_COINS_0');
  });

  it('keeps a working machine from starting while facing up and preserves each broken-machine message', () => {
    const bag = new Bag(); bag.add('COIN_CASE');
    const ctx = context({ bag, facing: 'up', playerCoins: 10 });
    expect(slotMachineAccess(ctx, 0xd0)).toBe('wrong-facing');
    expect(slotMachineAccess({ ...ctx, facing: 'down' }, 0xd0)).toBe('wrong-facing');
    expect(slotMachineAccess({ ...ctx, facing: 'left' }, 0xd0)).toBe('play');
    expect(slotMachineAccess({ ...ctx, bag: new Bag(), facing: 'left' }, 0xd0)).toBe('coin-case');
    expect(slotMachineAccess({ ...ctx, playerCoins: 0, facing: 'right' }, 0xd0)).toBe('no-coins');
    expect(gameCornerHiddenEventScript('START_SLOT_MACHINE', ctx, 0xfd)?.some(c => c.type === 'printText' && c.program === '_GameCornerOutOfOrderText')).toBe(true);
    expect(gameCornerHiddenEventScript('START_SLOT_MACHINE', ctx, 0xfe)?.some(c => c.type === 'printText' && c.program === '_GameCornerOutToLunchText')).toBe(true);
    expect(gameCornerHiddenEventScript('START_SLOT_MACHINE', ctx, 0xff)?.some(c => c.type === 'printText' && c.program === '_GameCornerSomeonesKeysText')).toBe(true);
  });

  it('shows the broken, case-required and no-coins slot refusals', async () => {
    await world('GameCorner', 5, 8, []);
    for (const [argument, message] of [[0xfd, 'OUT OF ORDER'], [0xfe, 'OUT TO LUNCH'], [0xff, "Someone's keys!"]] as const) {
      const script = gameCornerHiddenEventScript('START_SLOT_MACHINE', context({ facing: 'up' }), argument);
      if (!script) throw new Error('the broken slot machine text was not dispatched');
      host.startScript(script);
      driveUntilVisible(message);
      finishScript();
    }

    const noCase = gameCornerHiddenEventScript('START_SLOT_MACHINE', context({ bag: new Bag(), facing: 'left', playerCoins: 10 }), 0xd0);
    if (!noCase) throw new Error('the COIN CASE refusal was not dispatched');
    host.startScript(noCase);
    driveUntilVisible('required!');
    finishScript();

    host.bag.add('COIN_CASE');
    const noCoins = gameCornerHiddenEventScript('START_SLOT_MACHINE', context({ facing: 'right', playerCoins: 0 }), 0xd0);
    if (!noCoins) throw new Error('the empty COIN CASE refusal was not dispatched');
    host.startScript(noCoins);
    driveUntilVisible('any coins!');
    finishScript();

    const playable = gameCornerHiddenEventScript('START_SLOT_MACHINE', context({ facing: 'left', playerCoins: 1 }), 0xd0);
    const slotAction = (commands: ReturnType<typeof gameCornerHiddenEventScript>) => commands
      ?.flatMap(command => command.type === 'yesNoChoice' ? command.yes : [])
      .find(command => command.type === 'slotMachine');
    expect(slotAction(playable)).toEqual({ type: 'slotMachine', chance: 253 });
    expect(slotAction(gameCornerHiddenEventScript('START_SLOT_MACHINE', context({
      facing: 'right', playerCoins: 1, eventIndex: 12, luckySlotHiddenEventIndex: 13,
    }), 0xd0))).toEqual({ type: 'slotMachine', chance: 250 }); // wHiddenEventIndex is compared after INC A.
  });
});

describe('D4 checkpoint-04 Game Corner guard and poster', () => {
  it('blocks each poster approach with the guard, then leaves only its former square open', async () => {
    await world('GameCorner', 15, 16, []);
    const approaches = [[8, 4], [10, 4], [9, 3], [9, 5]] as const;
    expect(approaches.map(point => canWalkToGameCorner(point, true))).toEqual([false, false, false, false]);
    expect(approaches.map(point => host.gameMap.isWalkable(point[0] * 2, point[1] * 2)))
      .toEqual([false, false, false, true]); // The three sides are tile-blocked; only (9,5) is walkable.
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    expect([rocket.mapStepX, rocket.mapStepY]).toEqual([9, 5]);
    expect(host.gameMap.mapData?.signs).toContainEqual({ textId: 12, x: 9, y: 4, text: '' });

    await world('GameCorner', 9, 6, []);
    host.player.direction = 'up';
    await step('up');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([9, 6]); // Rocket blocks the only open approach.
    startMapInteraction();
    driveUntilVisible('poster!');
    expect(currentScreenText()).toContain("I'm guarding this poster!");
    expect(hasFlag('EVENT_FOUND_ROCKET_HIDEOUT')).toBe(false);
  });

  it('talks through the guard text, plays meet evil music, battles Rocket party 7, prints Dang, and walks around Pikachu', async () => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const music = vi.spyOn(audio, 'playMusic');
    const { banks } = audio.getBattleAudioEngines();
    const musicIds: { id: number; bank: number; frame: number }[] = [];
    const playRequestedMusic = banks.playMusic.bind(banks);
    vi.spyOn(banks, 'playMusic').mockImplementation(sound => {
      musicIds.push({ ...sound, frame: frameNow() });
      return playRequestedMusic(sound);
    });
    const random = vi.spyOn(host.random, 'random').mockReturnValue(56);
    await world('GameCorner', 10, 5, [mon(150, 100), mon(25, 100)]);
    until(() => host.state === 'overworld' && !host.ow.curMapLoaded1 && !host.ow.curMapLoaded2, pulseA, 1000);
    setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    host.pikachuFollower.spawn(host.player.x, host.player.y, 'up'); // below the player, by map position
    host.pikachuFollower.visible = true;
    host.player.direction = 'left'; // the guard is west; GetPikachuFacingDirection ignores its sprite facing
    startMapInteraction();
    driveUntilVisible('poster!');
    expect(currentScreenText()).toContain("I'm guarding this poster!");
    driveUntilVisible('or else!', () => live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
    expect(currentScreenText()).toContain('Go away, or else!');
    until(() => host.state === 'battle', pulseA, 10000);

    const session = host.session!;
    expect(prints.mock.calls.map(call => (call[0] as { program: string }).program))
      .toContain('_GameCornerRocketImGuardingThisPosterText');
    expect(music.mock.calls.map(call => call[0])).toContain('meeteviltrainer');
    expect(music.mock.invocationCallOrder[0]).toBeGreaterThan(prints.mock.invocationCallOrder[0]);
    expect(musicIds).toContainEqual({ id: 0xf5, bank: 0x1f, frame: expect.any(Number) });
    expect(session.state.wCurOpponent).toBe(getTrainerClass('ROCKET')!.id + 200);
    expect(session.state.mem[W_TRAINER_NO]).toBe(7); // OPP_ROCKET, party 7.

    let dangPage = '';
    for (let i = 0; i < 20000 && host.state === 'battle'; i++) {
      tick(pulseA());
      const page = [14, 16].map(y => session.screen.cells.slice(y * 20 + 1, y * 20 + 19)
        .map(cell => typeof cell === 'string' ? cell : ' ').join('')).join(' ');
      if (page.includes('Dang!')) dangPage = page;
    }
    expect(host.state).not.toBe('battle');
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(musicIds.some(request => request.id === 0xed && request.bank === 0x08
      && request.frame >= musicIds.find(entry => entry.id === 0xf5 && entry.bank === 0x1f)!.frame!)).toBe(true);
    expect(dangPage).toContain('Dang!');
    expect([host.player.mapStepX, host.player.mapStepY, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY,
      host.pikachuFollower.visible]).toEqual([10, 5, 10, 6, true]);

    driveUntilVisible('Our hideout might be discovered');
    expect(currentScreenText()).toContain('Our hideout might be discovered');
    const wallRedrawRows: [number, number][] = [];
    const copyWallRows = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    vi.spyOn(host.gameMap, 'copyViewRedrawRows').mockImplementation((first = 0, count = 2) => {
      wallRedrawRows.push([first, count]); copyWallRows(first, count);
    });
    tick(['a']);
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    const path = [[rocket.mapStepX, rocket.mapStepY]];
    const pikachuMovementFrames: number[] = [];
    let previous = `${rocket.mapStepX},${rocket.mapStepY}`;
    for (let i = 0; i < 10000 && !isObjectHidden('GameCorner', rocket.data.objectId!); i++) {
      tick(pulseA());
      if (!isObjectHidden('GameCorner', rocket.data.objectId!)) expect(joyIgnore()).toBe('dpad');
      if (host.pikachuFollower.movementActive) pikachuMovementFrames.push(frameNow());
      const key = `${rocket.mapStepX},${rocket.mapStepY}`;
      if (key !== previous) { path.push([rocket.mapStepX, rocket.mapStepY]); previous = key; }
    }
    expect(isObjectHidden('GameCorner', rocket.data.objectId!)).toBe(true);
    expect(path).toEqual([[9, 5], [9, 6], [10, 6], [11, 6], [12, 6], [12, 5], [13, 5], [14, 5], [15, 5]]);
    expect(pikachuMovementFrames.length).toBeGreaterThan(0);
    expect([host.pikachuFollower.tileX, host.pikachuFollower.tileY]).toEqual([22, 10]);
    expect(host.pikachuFollower.direction).toBe('down');
    expect(prints.mock.calls.map(call => (call[0] as { program: string }).program))
      .toContain('GameCornerRocketAfterBattleText');
    expect([getMapScript('GameCorner'), host.ow.curMapLoaded1, host.ow.curMapLoaded2]).toEqual([0, true, true]);
    const beforeReentryDraw = random.mock.calls.length;
    until(() => host.state === 'map_block_redraw', pulseA, 1000);
    expect([host.ow.curMapLoaded1, host.ow.curMapLoaded2, host.gameMap.getBlock(8, 2)]).toEqual([false, false, 0x2a]);
    expect(random).toHaveBeenCalledTimes(beforeReentryDraw + 1); // Lucky Slot runs before the wall redraw.
    const playerAtWall = [host.player.mapStepX, host.player.mapStepY];
    const wallRedrawStartedAt = frameNow();
    for (let frame = 1; frame <= 14; frame++) {
      tick();
      expect(host.state).toBe(frame < 14 ? 'map_block_redraw' : 'overworld');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual(playerAtWall);
    }
    expect(wallRedrawRows).toEqual(Array.from({ length: 9 }, (_, band) => [band * 2, 2]));
    expect(frameNow() - wallRedrawStartedAt).toBe(14);
    expect(joyIgnore()).toBe('none');
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(random).toHaveBeenCalledTimes(beforeReentryDraw + 1); // consumed loaded bits do not rerun the callbacks.
    await step('left'); // ordinary player input resumes after the callback returns.
    expect([host.player.mapStepX, host.player.mapStepY]).not.toEqual(playerAtWall);
  });

  it('lets the guard walk through Pikachu when the cartridge facing guard fails', async () => {
    await world('GameCorner', 10, 5, [mon(25, 100), mon(25, 100)]);
    setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    host.pikachuFollower.spawn(host.player.x + 16, host.player.y, 'left'); // (12,5): same row as the player.
    host.pikachuFollower.visible = true;
    const pikaStart = [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY];
    expect(pikaStart).toEqual([12, 5]);
    host.player.direction = 'left';
    startMapInteraction();
    until(() => host.state === 'battle', pulseA, 10000);
    until(() => host.state !== 'battle', pulseA, 20000);
    driveUntilVisible('Our hideout might be discovered');

    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    const path = [[rocket.mapStepX, rocket.mapStepY]];
    let previous = `${rocket.mapStepX},${rocket.mapStepY}`;
    for (let i = 0; i < 10000 && !isObjectHidden('GameCorner', rocket.data.objectId!); i++) {
      const press = live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a' as const] : pulseA();
      tick(press);
      const key = `${rocket.mapStepX},${rocket.mapStepY}`;
      if (key !== previous) { path.push([rocket.mapStepX, rocket.mapStepY]); previous = key; }
    }
    expect(isObjectHidden('GameCorner', rocket.data.objectId!)).toBe(true);
    expect(path).toContainEqual([12, 5]); // The scripted NPC passes the follower's square.
    expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual(pikaStart);
    expect(host.pikachuFollower.movementActive).toBe(false);
  });

  it('continues saved guard script states 1 and 2 without restoring a guard step', async () => {
    await world('GameCorner', 10, 5, [mon(25, 100)]);
    setMapScript('GameCorner', 1);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([getMapScript('GameCorner'), isObjectHidden('GameCorner', 11)]).toEqual([1, false]);
    for (let i = 0; i < 20000 && !isObjectHidden('GameCorner', 11); i++) {
      const press = live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a' as const] : pulseA();
      tick(press);
    }
    for (let i = 0; i < 1000 && (host.state !== 'overworld' || getActiveScript()); i++) tick(pulseA());
    expect([host.state, getMapScript('GameCorner'), isObjectHidden('GameCorner', 11)])
      .toEqual(['overworld', 0, true]);

    await host.startNewGame();
    await world('GameCorner', 10, 5, [mon(25, 100)]);
    setMapScript('GameCorner', 2);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([getMapScript('GameCorner'), isObjectHidden('GameCorner', 11)]).toEqual([2, false]);
    for (let i = 0; i < 1000 && getMapScript('GameCorner') !== 0; i++) tick();
    for (let i = 0; i < 1000 && (host.state !== 'overworld' || getActiveScript()); i++) tick();
    expect([host.state, getMapScript('GameCorner'), isObjectHidden('GameCorner', 11)])
      .toEqual(['overworld', 0, true]);
  });

  it.each([
    { x: 9, y: 6, direction: 'up' as const },
    { x: 8, y: 5, direction: 'right' as const },
  ])('takes the direct five-step route from player ($x,$y)', async ({ x, y, direction }) => {
    await world('GameCorner', x, y, [mon(25, 100)]);
    until(() => host.state === 'overworld' && !host.ow.curMapLoaded1 && !host.ow.curMapLoaded2, pulseA, 1000);
    setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
    host.pikachuFollower.spawn(host.player.x, host.player.y, 'up');
    host.pikachuFollower.visible = true;
    host.player.direction = direction;
    startMapInteraction();
    until(() => host.state === 'battle', pulseA, 10000);
    const start = [host.pikachuFollower.tileX, host.pikachuFollower.tileY];
    until(() => host.state !== 'battle', pulseA, 20000);
    driveUntilVisible('Our hideout might be discovered');
    const wallRedrawRows: [number, number][] = [];
    const copyWallRows = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    vi.spyOn(host.gameMap, 'copyViewRedrawRows').mockImplementation((first = 0, count = 2) => {
      wallRedrawRows.push([first, count]); copyWallRows(first, count);
    });
    tick(['a']);
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    const path = [[rocket.mapStepX, rocket.mapStepY]];
    let previous = `${rocket.mapStepX},${rocket.mapStepY}`;
    for (let i = 0; i < 10000 && !isObjectHidden('GameCorner', rocket.data.objectId!); i++) {
      tick(pulseA());
      if (!isObjectHidden('GameCorner', rocket.data.objectId!)) expect(joyIgnore()).toBe('dpad');
      const key = `${rocket.mapStepX},${rocket.mapStepY}`;
      if (key !== previous) { path.push([rocket.mapStepX, rocket.mapStepY]); previous = key; }
    }
    expect(path).toEqual([[9, 5], [10, 5], [11, 5], [12, 5], [13, 5], [14, 5]]);
    expect([host.pikachuFollower.tileX, host.pikachuFollower.tileY]).toEqual(start);
    expect(isObjectHidden('GameCorner', rocket.data.objectId!)).toBe(true);
    until(() => host.state === 'map_block_redraw', pulseA, 1000);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x2a);
    const playerAtWall = [host.player.mapStepX, host.player.mapStepY];
    const wallRedrawStartedAt = frameNow();
    for (let frame = 1; frame <= 14; frame++) {
      tick();
      expect(host.state).toBe(frame < 14 ? 'map_block_redraw' : 'overworld');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual(playerAtWall);
    }
    expect(wallRedrawRows).toEqual(Array.from({ length: 9 }, (_, band) => [band * 2, 2]));
    expect(frameNow() - wallRedrawStartedAt).toBe(14);
    expect(joyIgnore()).toBe('none');
    await step(direction);
    expect([host.player.mapStepX, host.player.mapStepY]).not.toEqual(playerAtWall);
  });

  it('resets the guard script after a loss and leaves the Rocket present', async () => {
    await world('GameCorner', 9, 6, [mon(25, 1)]);
    host.player.direction = 'up';
    startMapInteraction();
    until(() => host.state === 'battle', pulseA, 10000);
    until(() => host.state !== 'battle', pulseA, 16000);
    until(() => getMapScript('GameCorner') === 0, pulseA, 5000);
    expect(isObjectHidden('GameCorner', 11)).toBe(false);
  });

  it.each([
    { x: 8, y: 4, direction: 'right' as const },
    { x: 10, y: 4, direction: 'left' as const },
    { x: 9, y: 3, direction: 'down' as const },
    { x: 9, y: 5, direction: 'up' as const },
  ])('reads the poster from ($x,$y), waits for SWITCH before GO_INSIDE, and updates the stairs block', async ({ x, y, direction }) => {
    const prints = vi.spyOn(TextBox.prototype, 'print');
    const soundIds: number[] = [];
    const soundFrames: number[] = [];
    const soundBanks: number[] = [];
    let finishedBeforeGoInside: boolean | undefined;
    const isFinished = audio.isSoundFinished.bind(audio);
    vi.spyOn(audio, 'isSoundFinished').mockImplementation(() => isFinished());
    const { banks } = audio.getBattleAudioEngines();
    const play = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.switch || id === SFX_IDS.go_inside) {
        soundIds.push(id); soundFrames.push(frameNow()); soundBanks.push(banks.audioBank);
        if (id === SFX_IDS.go_inside) finishedBeforeGoInside = isFinished();
      }
      return play(id);
    });
    await world('GameCorner', x, y, []);
    until(() => host.state === 'overworld' && !host.ow.curMapLoaded1 && !host.ow.curMapLoaded2, pulseA, 1000);
    const copiedFrames: number[] = [];
    const boxActiveAtCopy: boolean[] = [];
    const copyRows = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    const redraw = vi.spyOn(host.gameMap, 'copyViewRedrawRows');
    redraw.mockImplementation((firstRow, rowCount) => {
      copiedFrames.push(frameNow());
      boxActiveAtCopy.push(live.textBox.active);
      return copyRows(firstRow, rowCount);
    });
    let stairsReplacedAt = -1;
    const replaceBlock = host.gameMap.replaceBlock.bind(host.gameMap);
    const replace = vi.spyOn(host.gameMap, 'replaceBlock');
    replace.mockImplementation((bx, by, block) => {
      if (bx === 8 && by === 2 && block === 0x43) stairsReplacedAt = frameNow();
      return replaceBlock(bx, by, block);
    });
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    hideObject(TOGGLE.GAME_CORNER_ROCKET); rocket.hidden = true;
    host.player.direction = direction;
    startMapInteraction();
    until(() => host.state === 'map_block_redraw', pulseA, 10000);
    const posterRedrawStartedAt = frameNow();
    expect(stairsReplacedAt).toBe(posterRedrawStartedAt);
    expect(live.textBox.active).toBe(true);
    for (let frame = 1; frame <= 14; frame++) {
      tick();
      expect(live.textBox.active, `poster box during redraw frame ${frame}`).toBe(true);
      expect(host.state).toBe(frame < 14 ? 'map_block_redraw' : 'script');
    }
    expect(hasFlag('EVENT_FOUND_ROCKET_HIDEOUT')).toBe(true);
    until(() => !getActiveScript() && host.state === 'overworld', () => [], 10000);
    expect(prints.mock.calls.map(call => (call[0] as { program: string }).program))
      .toContain('_GameCornerPosterSwitchBehindPosterText');
    expect(soundIds).toEqual([0x9d, 0xad]);
    expect(soundFrames[1]).toBeGreaterThan(soundFrames[0]);
    expect(finishedBeforeGoInside).toBe(true);
    expect(soundBanks).toEqual([0x1f, 0x1f]);
    expect(soundIds.map(id => sfxNameForSound(id, 0x1f))).toEqual(['switch_3', 'go_inside_3']);
    expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
    expect(stairsReplacedAt).toBeGreaterThanOrEqual(0);
    expect(Math.floor(host.player.getCameraX() / 8) + 20).toBeLessThanOrEqual(32);
    expect(redraw.mock.calls).toHaveLength(9);
    expect(redraw.mock.calls.map(([, count]) => count)).toEqual(Array(9).fill(2));
    expect(copiedFrames).toEqual(Array.from({ length: 9 }, (_, band) => posterRedrawStartedAt + band + 6));
    expect(boxActiveAtCopy).toEqual(Array(9).fill(true));
    expect(host.textBox.isWaitingForInput).toBe(false); // DoNotWaitForButtonPressAfterDisplayingText.
  });

  it('repeats both poster sounds on a later read', async () => {
    const soundIds: number[] = [];
    const { banks } = audio.getBattleAudioEngines();
    const play = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.switch || id === SFX_IDS.go_inside) soundIds.push(id);
      return play(id);
    });
    await world('GameCorner', 8, 4, []);
    host.player.direction = 'right';
    startMapInteraction();
    until(() => hasFlag('EVENT_FOUND_ROCKET_HIDEOUT') && !getActiveScript() && host.state === 'overworld', pulseA, 10000);
    for (let i = 0; i < 8; i++) tick();
    startMapInteraction();
    until(() => soundIds.length === 4, pulseA, 10000);
    expect(soundIds).toEqual([0x9d, 0xad, 0x9d, 0xad]);
  });
});

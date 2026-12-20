import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { textSoundId } from '../audio/sound_ids';
import { Bag } from '../items';
import * as menuRender from '../menus/menu_render';
import { gameCornerCoinBoxLayout } from '../menus/pokemart';
import { renderScriptMenu, getActiveScript } from '../script/script_controller';
import { clearFlag, hasFlag, setFlag } from '../events';
import { getTextProgramData } from '../text/program_data';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { gameCornerHiddenEventScript, slotMachineAccess } from './game_corner';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';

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

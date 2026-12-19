import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bag, BAG_ITEM_CAPACITY, getAllItemIds, getItemPrice } from '../items';
import { GameMap } from '../overworld/map';
import { Npc } from '../overworld/npc';
import { Player } from '../overworld/player';
import { PikachuFollower } from '../pikachu/pikachu_follower';
import { getActiveScript, getMartTiles, initScript, renderScriptMenu, renderScriptMenuOverText, updateScript } from '../script/script_controller';
import type { ScriptCommand, ScriptDeps } from '../script';
import { hasFlag, restoreFlags } from '../events';
import { isHeld, isPassPressed } from '../input';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { loadTextPrograms } from '../text/program_data';
import { drawBox } from '../menus/menu_render';
import { playSFX } from '../audio';
import { buildMartScript } from './mart';
import { getTextHandler, getTextScript } from './text_handlers';
import { celadonRoofGirlText, celadonTm18Text, vendingMachineText } from './celadon_mart';

vi.hoisted(() => { Object.assign(globalThis, { window: { addEventListener() {} } }); });
vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), isPressed: vi.fn(() => false),
  readJoypad: vi.fn(), syncJoypadRead: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(() => Promise.resolve()), isSoundFinished: vi.fn(() => true), playMusic: vi.fn(), isMusicChannelActive: () => false }));
vi.mock('../debug', () => ({ isNoClip: () => false, isNoEncounters: () => true }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), drawSprite: vi.fn(),
  loadFont: async () => ({ width: 128 }), loadTileset: async () => ({ width: 128 }), loadSprite: async () => ({ width: 16, height: 96 }) }));
vi.mock('../menus/menu_render', () => ({ drawBox: vi.fn(), drawScreenTile: vi.fn(), drawText: vi.fn() }));

type Ctx = Parameters<typeof celadonTm18Text>[0];
const printPrograms = (commands: ScriptCommand[]) => commands.flatMap(command => command.type === 'printText' ? [command.program] : []);
const roof = JSON.parse(readFileSync('data/maps/CeladonMartRoof.json', 'utf8'));

function context(bag = new Bag(), flags: string[] = []): Ctx {
  return { hasFlag: flag => flags.includes(flag), bag, ownedCount: 0, facing: 'up', step: { x: 0, y: 0 }, party: [] };
}

function fullBag(bag: Bag, except: readonly string[], drinks?: { id: string; count: number }): void {
  const excluded = new Set([...except, ...(drinks ? [drinks.id] : [])]);
  const filler = getAllItemIds().filter(id => !excluded.has(id));
  const need = BAG_ITEM_CAPACITY - (drinks ? 1 : 0);
  for (const id of filler.slice(0, need)) expect(bag.add(id, 1), id).toBe(true);
  if (drinks) expect(bag.add(drinks.id, drinks.count)).toBe(true);
  expect(bag.items).toHaveLength(BAG_ITEM_CAPACITY);
}

function world(bag = new Bag(), initialMoney = 500): { deps: ScriptDeps; bag: Bag; money: () => number } {
  let cash = initialMoney;
  const gameMap = new GameMap();
  gameMap.mapData = structuredClone(roof);
  const player = new Player();
  player.setTilePosition(8, 8);
  const npcs = (gameMap.mapData?.npcs ?? []).map(data => new Npc({ ...data }));
  const textBox = new TextBox({ closeFrames: () => 2, updateSprites: () => {} });
  const deps: ScriptDeps = {
    gameMap, player, npcs, playerParty: [], playerBag: bag, pikachuFollower: new PikachuFollower(), textBox,
    getMoney: () => cash, setMoney: amount => { cash = amount; },
  };
  return { deps, bag, money: () => cash };
}

function setButton(button?: 'a' | 'b' | 'down'): void {
  vi.mocked(isPassPressed).mockImplementation(key => key === button);
  vi.mocked(isHeld).mockImplementation(key => key === button);
}

function runScript(deps: ScriptDeps, commands: ScriptCommand[], menu = true, choice: 'a' | 'b' = 'a'): void {
  initScript(commands);
  for (let frame = 0; frame < 8000; frame++) {
    const active = getActiveScript();
    if (!active) return;
    const command = active.commands[active.index];
    const button = command?.type === 'yesNoChoice' || (menu && command?.type === 'menuInput')
      ? choice : deps.textBox.isWaitingForInput ? 'a' : undefined;
    setButton(button);
    updateScript(deps, frame % 2 === 0);
  }
  throw new Error('script did not finish within 8000 frames');
}

function selectedVendingBranch(item: number): Extract<ScriptCommand, { type: 'ifEnoughMoney' }> {
  const input = vendingMachineText().find((command): command is Extract<ScriptCommand, { type: 'menuInput' }> => command.type === 'menuInput');
  if (!input) throw new Error('vending menu input missing');
  const branch = input.then(['a'], item)[0];
  if (!branch || branch.type !== 'ifEnoughMoney') throw new Error('vending price branch missing');
  return branch;
}

function buyFirstItem(stock: string[], item: string): { bag: Bag; cash: number; price: number } {
  const run = world(new Bag(), 100_000);
  const price = getItemPrice(item), printed: string[] = [];
  const originalPrint = run.deps.textBox.print.bind(run.deps.textBox);
  vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) printed.push(source.program);
    originalPrint(source, options);
  });
  let menu = -1, list = -1, priceFrame = -1, decided = -1, frame = 0;
  const step = (button?: 'a' | 'down') => {
    setButton(button);
    updateScript(run.deps, frame % 2 === 0);
    if (menu < 0 && getMartTiles()?.at(13, 0) === 'M') menu = frame;
    if (list < 0 && getMartTiles()?.at(4, 2) === '┌') list = frame;
    if (priceFrame < 0 && printed.includes('PokemartTellBuyPriceText')) priceFrame = frame;
    if (priceFrame >= 0 && decided < 0 && run.deps.textBox.isComplete) decided = frame;
  };

  initScript(buildMartScript(stock));
  step();
  for (frame = 1; frame < 3000; frame++) {
    let button: 'a' | undefined;
    if (menu >= 0 && list < 0 && frame === menu + 3) button = 'a';
    else if (list >= 0 && (frame === list + 16 || frame === list + 17)) button = 'a';
    else if (priceFrame >= 0 && decided < 0 && run.deps.textBox.isWaitingForInput) button = 'a';
    else if (decided >= 0 && frame === decided + 3 && run.money() === 100_000) button = 'a';
    else if (printed.includes('PokemartBoughtItemText') && run.deps.textBox.isWaitingForInput) button = 'a';
    step(button);
    if (printed.includes('PokemartBoughtItemText') && run.bag.getCount(item) > 0 && run.money() === 100_000 - price) break;
  }
  expect(menu).toBeGreaterThanOrEqual(0);
  expect(list).toBeGreaterThan(menu);
  expect(price).toBeGreaterThan(0);
  expect(printed).toContain('PokemartBoughtItemText');
  expect(run.bag.getCount(item)).toBe(1);
  expect(run.money()).toBe(100_000 - price);
  initScript([]);
  return { bag: run.bag, cash: run.money(), price };
}

beforeAll(async () => { await initTextSystem(); await loadTextPrograms(); });
beforeEach(() => {
  vi.clearAllMocks();
  restoreFlags([]);
  setTextSpeed('fast');
  setButton();
  initScript([]);
});
afterEach(() => { initScript([]); });

describe('D3 checkpoint-04 TM18 and roof girl scripts', () => {
  it('gives TM18 once, with the flag before the received text; no room leaves it clear', () => {
    const bag = new Bag();
    const commands = getTextHandler('CeladonMart3F', 1)?.(context(bag));
    expect(commands).toBeDefined();
    expect(printPrograms(commands!)).toEqual([
      'CeladonMart3FPrintClerkText.TM18PreReceiveText',
    ]);
    const gift = commands!.find((command): command is Extract<ScriptCommand, { type: 'giveItem' }> => command.type === 'giveItem');
    expect(gift).toMatchObject({ itemId: 'TM18', successCommands: [
      { type: 'setFlag', flag: 'GOT_TM18' },
      { type: 'printText', program: 'CeladonMart3FPrintClerkText.ReceivedTM18Text', bindings: { stringBuffer: 'TM18' } },
    ], failCommands: [{ type: 'printText', program: 'CeladonMart3FPrintClerkText.TM18NoRoomText' }] });
    expect(getTextHandler('CeladonMart3F', 1)?.(context(bag, ['GOT_TM18']))).toContainEqual(
      { type: 'printText', program: 'CeladonMart3FPrintClerkText.TM18ExplanationText' });

    const full = new Bag();
    fullBag(full, ['TM18']);
    const run = world(full);
    const printed: { program: string; flag: boolean }[] = [];
    const originalPrint = run.deps.textBox.print.bind(run.deps.textBox);
    vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push({ program: source.program, flag: hasFlag('GOT_TM18') });
      originalPrint(source, options);
    });
    runScript(run.deps, celadonTm18Text({ ...context(full), hasFlag }));
    expect(run.bag.getCount('TM18')).toBe(0);
    expect(hasFlag('GOT_TM18')).toBe(false);
    expect(printed.map(row => row.program)).toContain('CeladonMart3FPrintClerkText.TM18NoRoomText');
  });

  it('retries TM18 after space is made and explains it only on the next talk', () => {
    const bag = new Bag(); fullBag(bag, ['TM18']);
    const run = world(bag);
    const printed: { program: string; flag: boolean }[] = [];
    const original = run.deps.textBox.print.bind(run.deps.textBox);
    vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push({ program: source.program, flag: hasFlag('GOT_TM18') });
      original(source, options);
    });
    runScript(run.deps, celadonTm18Text({ ...context(bag), hasFlag }));
    expect([bag.getCount('TM18'), hasFlag('GOT_TM18')]).toEqual([0, false]);
    bag.remove(bag.items[0]!.id);
    printed.length = 0;
    runScript(run.deps, celadonTm18Text({ ...context(bag), hasFlag }));
    expect([bag.getCount('TM18'), hasFlag('GOT_TM18')]).toEqual([1, true]);
    expect(printed.find(row => row.program === 'CeladonMart3FPrintClerkText.ReceivedTM18Text')?.flag).toBe(true);
    // .ReceivedTM18Text jumps to .done: one PrintText, no explanation until the clerk is talked to again.
    expect(printed.map(row => row.program)).toEqual([
      'CeladonMart3FPrintClerkText.TM18PreReceiveText', 'CeladonMart3FPrintClerkText.ReceivedTM18Text']);
    printed.length = 0;
    runScript(run.deps, celadonTm18Text({ ...context(bag), hasFlag }));
    expect(printed.map(row => row.program)).toEqual(['CeladonMart3FPrintClerkText.TM18ExplanationText']);
    expect(bag.getCount('TM18')).toBe(1);
  });

  it('lists only drinks in bag order and uses the matching TM flag and item', () => {
    const bag = new Bag();
    bag.add('SODA_POP', 1); bag.add('LEMONADE', 2);
    const commands = getTextHandler('CeladonMartRoof', 2)?.(context(bag));
    expect(commands).toBeDefined();
    expect(commands).toContainEqual({ type: 'displayClose', outerWait: false });
    const yes = commands!.find((command): command is Extract<ScriptCommand, { type: 'yesNoChoice' }> => command.type === 'yesNoChoice');
    const box = yes?.yes.find((command): command is Extract<ScriptCommand, { type: 'menuBox' }> => command.type === 'menuBox');
    const input = yes?.yes.find((command): command is Extract<ScriptCommand, { type: 'menuInput' }> => command.type === 'menuInput');
    expect(box?.layout).toEqual({ x: 0, y: 0, width: 14, height: 6, labels: [
      { x: 2, y: 2, text: 'SODA POP' }, { x: 2, y: 4, text: 'LEMONADE' },
    ] });
    expect(input?.menu).toMatchObject({ watched: ['a', 'b'], maxItem: 1, topX: 1, topY: 2, rowStep: 2 });
    expect(input?.then(['a'], 0)).toEqual([
      { type: 'printText', program: 'CeladonMartRoofLittleGirlYaySodaPopText' },
      { type: 'removeItem', itemId: 'SODA_POP' },
      { type: 'giveItem', itemId: 'TM48',
        successCommands: [
          { type: 'printText', program: 'CeladonMartRoofLittleGirlReceivedTM48Text', bindings: { stringBuffer: 'TM48' } },
          { type: 'setFlag', flag: 'GOT_TM48' },
        ],
        failCommands: [{ type: 'printText', program: 'CeladonMartRoofLittleGirlNoRoomText' }],
      },
    ]);
    expect(input?.then(['b'], 0)).toEqual([]);
    expect(getTextHandler('CeladonMartRoof', 2)?.(context(new Bag()))).toMatchObject([
      { type: 'displayOpen' }, { type: 'printText', program: 'CeladonMartRoofLittleGirlText.ImThirstyText' },
      { type: 'displayClose', outerWait: true },
    ]);
  });

  it('sizes the drink list for one, two and three kinds in the specified order', () => {
    const cases = [
      [['FRESH_WATER'], ['FRESH WATER'], 4],
      [['SODA_POP', 'LEMONADE'], ['SODA POP', 'LEMONADE'], 6],
      [['FRESH_WATER', 'SODA_POP', 'LEMONADE'], ['FRESH WATER', 'SODA POP', 'LEMONADE'], 8],
    ] as const;
    for (const [ids, names, height] of cases) {
      const bag = new Bag();
      for (const id of ids) bag.add(id);
      const yes = getTextHandler('CeladonMartRoof', 2)?.(context(bag))
        .find((command): command is Extract<ScriptCommand, { type: 'yesNoChoice' }> => command.type === 'yesNoChoice');
      const box = yes?.yes.find((command): command is Extract<ScriptCommand, { type: 'menuBox' }> => command.type === 'menuBox');
      expect(box?.layout?.height).toBe(height);
      expect(box?.layout?.labels.map(label => label.text)).toEqual(names);
    }
  });

  it('consumes the selected drink before GiveItem, retries a full TM bag, then sets the flag after the receipt', () => {
    const full = new Bag();
    fullBag(full, ['FRESH_WATER', 'SODA_POP', 'LEMONADE', 'TM13', 'TM48', 'TM49'], { id: 'FRESH_WATER', count: 2 });
    const noRoom = world(full);
    const noRoomTexts: string[] = [];
    const printNoRoom = noRoom.deps.textBox.print.bind(noRoom.deps.textBox);
    vi.spyOn(noRoom.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) noRoomTexts.push(source.program);
      printNoRoom(source, options);
    });
    runScript(noRoom.deps, celadonRoofGirlText({ ...context(full), hasFlag }));
    expect(noRoom.bag.getCount('FRESH_WATER')).toBe(1);
    expect(noRoom.bag.getCount('TM13')).toBe(0);
    expect(hasFlag('GOT_TM13')).toBe(false);
    expect(noRoomTexts).toContain('CeladonMartRoofLittleGirlNoRoomText');

    const available = new Bag(); available.add('FRESH_WATER', 1);
    const success = world(available);
    const receiptFlags: boolean[] = [];
    const printSuccess = success.deps.textBox.print.bind(success.deps.textBox);
    vi.spyOn(success.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source && source.program === 'CeladonMartRoofLittleGirlReceivedTM13Text')
        receiptFlags.push(hasFlag('GOT_TM13'));
      printSuccess(source, options);
    });
    runScript(success.deps, celadonRoofGirlText({ ...context(available), hasFlag }));
    expect(receiptFlags).toEqual([false]);
    expect([success.bag.getCount('FRESH_WATER'), success.bag.getCount('TM13'), hasFlag('GOT_TM13')]).toEqual([0, 1, true]);
  });

  it.each([
    ['FRESH_WATER', 'TM13', 'GOT_TM13'],
    ['SODA_POP', 'TM48', 'GOT_TM48'],
    ['LEMONADE', 'TM49', 'GOT_TM49'],
  ] as const)('keeps %s when %s was already received', (drink, tm, receivedFlag) => {
    const bag = new Bag(); bag.add(drink, 1);
    const run = world(bag);
    const printed: string[] = [];
    const original = run.deps.textBox.print.bind(run.deps.textBox);
    vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      original(source, options);
    });
    runScript(run.deps, celadonRoofGirlText({ ...context(bag, [receivedFlag]), hasFlag: flag => flag === receivedFlag }));
    expect(bag.getCount(drink)).toBe(1);
    expect(bag.getCount(tm)).toBe(0);
    expect(printed).toContain('CeladonMartRoofLittleGirlImNotThirstyText');
  });

  it('closes NO without consuming the selected drink', () => {
    const bag = new Bag(); bag.add('SODA_POP');
    const run = world(bag);
    runScript(run.deps, celadonRoofGirlText({ ...context(bag), hasFlag }), true, 'b');
    expect([bag.getCount('SODA_POP'), bag.getCount('TM48'), getActiveScript()]).toEqual([1, 0, null]);
  });

  it('uses the freed slot when the bag held a single drink', () => {
    const bag = new Bag();
    fullBag(bag, ['FRESH_WATER', 'SODA_POP', 'LEMONADE', 'TM13', 'TM48', 'TM49'], { id: 'SODA_POP', count: 1 });
    const run = world(bag);
    runScript(run.deps, celadonRoofGirlText({ ...context(bag), hasFlag }));
    expect([bag.items.length, bag.getCount('SODA_POP'), bag.getCount('TM48'), hasFlag('GOT_TM48')]).toEqual([20, 0, 1, true]);
  });

  it.each([
    ['FRESH_WATER', 'TM13', 'GOT_TM13', 'CeladonMartRoofLittleGirlReceivedTM13Text'],
    ['SODA_POP', 'TM48', 'GOT_TM48', 'CeladonMartRoofLittleGirlReceivedTM48Text'],
    ['LEMONADE', 'TM49', 'GOT_TM49', 'CeladonMartRoofLittleGirlReceivedTM49Text'],
  ] as const)('%s maps to %s and its own flag', (drink, tm, flag, receipt) => {
    const bag = new Bag(); bag.add(drink);
    const yes = getTextHandler('CeladonMartRoof', 2)?.(context(bag))
      .find((command): command is Extract<ScriptCommand, { type: 'yesNoChoice' }> => command.type === 'yesNoChoice');
    const menu = yes?.yes.find((command): command is Extract<ScriptCommand, { type: 'menuInput' }> => command.type === 'menuInput');
    expect(menu?.then(['a'], 0)).toContainEqual({
      type: 'giveItem', itemId: tm,
      successCommands: [
        { type: 'printText', program: receipt, bindings: { stringBuffer: tm } },
        { type: 'setFlag', flag },
      ],
      failCommands: [{ type: 'printText', program: 'CeladonMartRoofLittleGirlNoRoomText' }],
    });
  });
});

describe('D3 checkpoint-04 Dept Store purchases', () => {
  it('buys the first item from each clerk, including a TM, at its extracted price', () => {
    const stocks = [
      ['GREAT_BALL', 'SUPER_POTION', 'REVIVE', 'SUPER_REPEL', 'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL'],
      ['TM32', 'TM33', 'TM02', 'TM07', 'TM37', 'TM01', 'TM05', 'TM09', 'TM17'],
      ['POKE_DOLL', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE'],
      ['X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT', 'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL'],
      ['HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM'],
    ];
    for (const stock of stocks) buyFirstItem(stock, stock[0]!);
  });
});

describe('D3 checkpoint-04 vending machine', () => {
  it('draws the machine box over the money box, uses the ¥200 check, and runs 60 delivery sounds before Text 5 and payment', () => {
    const commands = getTextScript('vendingMachine')?.(context());
    expect(commands).toBeDefined();
    const moneyIndex = commands!.findIndex(command => command.type === 'moneyBox');
    const menuBox = commands!.find((command): command is Extract<ScriptCommand, { type: 'menuBox' }> => command.type === 'menuBox');
    const menu = commands!.find((command): command is Extract<ScriptCommand, { type: 'menuInput' }> => command.type === 'menuInput');
    expect(moneyIndex).toBeGreaterThan(0);
    expect(menuBox).toMatchObject({ overlay: true, layout: {
      x: 0, y: 3, width: 14, height: 10,
      labels: [
        { x: 2, y: 5, text: 'FRESH WATER' }, { x: 2, y: 7, text: 'SODA POP' }, { x: 2, y: 9, text: 'LEMONADE' },
        { x: 2, y: 11, text: 'CANCEL' }, { x: 9, y: 6, text: '¥200' }, { x: 9, y: 8, text: '¥300' }, { x: 9, y: 10, text: '¥350' },
      ],
    } });
    expect(menu?.menu).toMatchObject({ watched: ['a', 'b'], maxItem: 3, topX: 1, topY: 5, rowStep: 2 });
    const cancel = menu!.then(['a'], 3);
    expect(cancel).toEqual([{ type: 'printText', program: 'VendingMachineText7' }]);
    const branch = selectedVendingBranch(2);
    expect(branch.amount).toBe(200);
    expect(branch.no).toEqual([{ type: 'printText', program: 'VendingMachineText4' }]);
    const give = branch.yes[0];
    expect(give).toMatchObject({ type: 'giveItem', itemId: 'LEMONADE', failCommands: [{ type: 'printText', program: 'VendingMachineText6' }] });
    if (!give || give.type !== 'giveItem') throw new Error('vending GiveItem missing');
    const success = give.successCommands!;
    expect(success.slice(0, 120)).toEqual(Array.from({ length: 60 }, () => [
      { type: 'wait', frames: 2 }, { type: 'sound', name: 'push_boulder', waitForCurrent: false, waitForFinish: false },
    ]).flat());
    expect(success[120]).toEqual({ type: 'printText', program: 'VendingMachineText5', bindings: { stringBuffer: 'LEMONADE' } });
    expect(success[121]).toEqual({ type: 'subtractMoney', amount: 350, stopAtZero: true });
    expect(success[122]).toEqual({ type: 'moneyBox' });
    expect(menuBox!.layout!.y + menuBox!.layout!.height - 1).toBe(12);
  });

  it('keeps both boxes rendered while the menu is open', () => {
    const run = world(new Bag(), 500);
    const commands = vendingMachineText();
    initScript(commands);
    for (let frame = 0; frame < 1000; frame++) {
      const active = getActiveScript();
      if (!active) throw new Error('vending script ended before its menu opened');
      const command = active.commands[active.index];
      if (command?.type === 'menuInput') break;
      setButton(run.deps.textBox.isWaitingForInput ? 'a' : undefined);
      updateScript(run.deps, frame % 2 === 0);
    }
    expect(getActiveScript()?.commands[getActiveScript()!.index]?.type).toBe('menuInput');
    vi.mocked(drawBox).mockClear();
    renderScriptMenu(); renderScriptMenuOverText();
    expect(vi.mocked(drawBox).mock.calls).toEqual([
      [11 * 8, 0, 9 * 8, 3 * 8], [0, 3 * 8, 14 * 8, 10 * 8],
    ]);
  });

  it('draws the drink box over the message box on row 12 until the next PrintText redraws it', () => {
    const run = world(new Bag(), 500);
    const order: string[] = [];
    vi.mocked(drawBox).mockImplementation((_x, y) => { order.push(y === 0 ? 'money' : 'drinks'); });
    vi.spyOn(run.deps.textBox, 'render').mockImplementation(() => { order.push('message'); });
    // main.ts renderWindowUi's 'textbox' order.
    const draw = () => {
      order.length = 0;
      renderScriptMenu(); run.deps.textBox.render(); renderScriptMenuOverText();
      return [...order];
    };
    initScript(vendingMachineText());
    const seen = new Map<string, string[]>();
    let text5 = false;
    const original = run.deps.textBox.print.bind(run.deps.textBox);
    vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) text5 = source.program === 'VendingMachineText5';
      original(source, options);
    });
    for (let frame = 0; frame < 8000 && getActiveScript(); frame++) {
      const command = getActiveScript()!.commands[getActiveScript()!.index];
      const type = command?.type === 'printText' && text5 ? 'text5' : command?.type;
      setButton(type === 'menuInput' || run.deps.textBox.isWaitingForInput ? 'a' : undefined);
      if (type && !seen.has(type)) seen.set(type, draw());
      updateScript(run.deps, frame % 2 === 0);
    }
    vi.mocked(drawBox).mockReset();
    expect(seen.get('menuInput')).toEqual(['message', 'money', 'drinks']);
    expect(seen.get('wait')).toEqual(['message', 'money', 'drinks']);
    expect(seen.get('text5')).toEqual(['money', 'drinks', 'message']);
    expect(seen.get('displayClose')).toEqual(['money', 'drinks', 'message']); // the redrawn money box doesn't lift it
  });

  it('starts the 60 delivery sounds 2 frames apart', () => {
    const run = world(new Bag(), 500);
    const starts: number[] = [];
    let now = 0;
    vi.mocked(playSFX).mockImplementation(name => { if (name === 'push_boulder') starts.push(now); return Promise.resolve(); });
    initScript([{ type: 'displayOpen' }, selectedVendingBranch(0), { type: 'displayClose', outerWait: false }]);
    for (; now < 8000 && getActiveScript(); now++) {
      setButton(run.deps.textBox.isWaitingForInput ? 'a' : undefined);
      updateScript(run.deps, now % 2 === 0);
    }
    vi.mocked(playSFX).mockImplementation(() => Promise.resolve());
    expect(starts).toHaveLength(60);
    expect(new Set(starts.slice(1).map((at, i) => at - starts[i]!))).toEqual(new Set([2]));
  });

  it.each([
    ['FRESH_WATER', 0, 200], ['SODA_POP', 1, 300], ['LEMONADE', 2, 350],
  ] as const)('%s uses the ¥200 threshold at ¥199, ¥200, one below its price, its price and above', (item, selection, price) => {
    const oneBelow = price - 1;
    const cases: readonly [number, number, number][] = [
      [199, 0, 199], [200, 1, 0], [oneBelow, oneBelow >= 200 ? 1 : 0, oneBelow >= 200 ? 0 : oneBelow],
      [price, 1, 0], [price + 1, 1, 1],
    ];
    for (const [money, expectedCount, expectedMoney] of cases) {
      const run = world(new Bag(), money);
      runScript(run.deps, [
        { type: 'displayOpen' }, selectedVendingBranch(selection), { type: 'displayClose', outerWait: false },
      ]);
      expect([run.bag.getCount(item), run.money()], `${item} at ¥${money}`).toEqual([expectedCount, expectedMoney]);
    }
  });

  it('allows Lemonade at ¥200, clamps the charge to zero after Text 5, and leaves money unchanged on a full bag', () => {
    vi.mocked(playSFX).mockClear();
    const success = world(new Bag(), 200);
    const text5Money: number[] = [];
    const paymentAtTextComplete: boolean[] = [];
    const originalSetMoney = success.deps.setMoney!;
    success.deps.setMoney = amount => {
      paymentAtTextComplete.push(success.deps.textBox.isComplete);
      originalSetMoney(amount);
    };
    const original = success.deps.textBox.print.bind(success.deps.textBox);
    vi.spyOn(success.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source && source.program === 'VendingMachineText5') text5Money.push(success.money());
      original(source, options);
    });
    runScript(success.deps, [
      { type: 'displayOpen' }, selectedVendingBranch(2), { type: 'displayClose', outerWait: false },
    ]);
    expect(text5Money).toEqual([200]);
    expect(paymentAtTextComplete).toEqual([true]);
    expect([success.bag.getCount('LEMONADE'), success.money()]).toEqual([1, 0]);
    expect(vi.mocked(playSFX).mock.calls.filter(([name]) => name === 'push_boulder')).toHaveLength(60);

    const bag = new Bag();
    fullBag(bag, ['FRESH_WATER', 'SODA_POP', 'LEMONADE']);
    const noRoom = world(bag, 200);
    const printed: string[] = [];
    const printNoRoom = noRoom.deps.textBox.print.bind(noRoom.deps.textBox);
    vi.spyOn(noRoom.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      printNoRoom(source, options);
    });
    runScript(noRoom.deps, [
      { type: 'displayOpen' }, selectedVendingBranch(0), { type: 'displayClose', outerWait: false },
    ]);
    expect([noRoom.money(), noRoom.bag.getCount('FRESH_WATER')]).toEqual([200, 0]);
    expect(printed).toContain('VendingMachineText6');
  });

  it.each([
    [0, 'FRESH_WATER', 199, false, 199], [0, 'FRESH_WATER', 200, true, 0], [0, 'FRESH_WATER', 201, true, 1],
    [1, 'SODA_POP', 199, false, 199], [1, 'SODA_POP', 200, true, 0], [1, 'SODA_POP', 300, true, 0], [1, 'SODA_POP', 301, true, 1],
    [2, 'LEMONADE', 199, false, 199], [2, 'LEMONADE', 200, true, 0], [2, 'LEMONADE', 349, true, 0],
    [2, 'LEMONADE', 350, true, 0], [2, 'LEMONADE', 351, true, 1],
  ] as const)('%s %s with ¥%i purchases=%s leaves ¥%i', (choice, item, cash, purchased, remaining) => {
    const run = world(new Bag(), cash);
    runScript(run.deps, [
      { type: 'displayOpen' }, selectedVendingBranch(choice), { type: 'displayClose', outerWait: false },
    ]);
    expect([run.bag.getCount(item), run.money()]).toEqual([purchased ? 1 : 0, remaining]);
  });

  it('lets B cancel with Text 7 and no item or charge', () => {
    const run = world(new Bag(), 500);
    const printed: string[] = [];
    const original = run.deps.textBox.print.bind(run.deps.textBox);
    vi.spyOn(run.deps.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      original(source, options);
    });
    runScript(run.deps, vendingMachineText(), true, 'b');
    expect(printed).toContain('VendingMachineText7');
    expect([run.bag.getCount('FRESH_WATER'), run.money()]).toEqual([0, 500]);
  });
});

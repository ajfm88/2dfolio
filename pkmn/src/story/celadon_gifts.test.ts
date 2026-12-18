import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bag, getAllItemIds } from '../items';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { getTextProgramData } from '../text/program_data';
import { clearFlag, hasFlag } from '../events';
import { getActiveScript } from '../script/script_controller';
import { frameNow, host, loadMainBattleRig, resetMainBattleRig, until, world } from '../test/main_battle_rig';
import { celadonCoinCaseText, celadonPoliwrathText, celadonTm41Text } from './celadon_gifts';

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => { values.clear(); },
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

type LiveHost = typeof host & { textBox: { print: (...args: any[]) => unknown } };
const live = host as LiveHost;
const printPrograms = (commands: ScriptCommand[]) => commands.flatMap(command =>
  command.type === 'printText' ? [command.program] : []);
const ctx = (flags: string[] = []): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(), ownedCount: 0,
  facing: 'up', step: { x: 22, y: 17 }, party: [] });
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];

async function talk(map: 'CeladonCity' | 'CeladonDiner', x: number, y: number): Promise<void> {
  await world(map, x, y, []);
  expect(host.gameMap.isWalkable(2 * x, 2 * y)).toBe(true);
  const handler = getTextHandler(map, 5);
  if (!handler) throw new Error(`missing gift handler ${map}:5`);
  host.startScript(handler({ hasFlag, bag: host.bag, ownedCount: 0, facing: map === 'CeladonDiner' ? 'left' : 'up',
    step: { x: host.player.mapStepX, y: host.player.mapStepY }, party: host.playerParty }));
  until(() => host.state === 'overworld' && !getActiveScript(), pulseA, 12000);
}

function fillBag(): void {
  for (const id of getAllItemIds()) {
    if (!host.bag.add(id)) break;
  }
  expect(host.bag.items).toHaveLength(20);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  vi.stubGlobal('localStorage', saveStore); saveStore.clear();
  resetMainBattleRig();
  clearFlag('GOT_TM41'); clearFlag('GOT_COIN_CASE');
});
afterEach(() => vi.restoreAllMocks());

describe('D3 checkpoint-02 Celadon gifts', () => {
  it('matches the TM41 and COIN CASE branches, full-bag retry rules and received-text sounds', () => {
    const tm = celadonTm41Text(ctx());
    const tmGift = tm.find(command => command.type === 'giveItem');
    expect(printPrograms(tm)).toEqual(['CeladonCityGramps3Text.Text']);
    expect(tmGift).toMatchObject({ type: 'giveItem', itemId: 'TM41',
      successCommands: [{ type: 'printText', program: 'CeladonCityGramps3Text.ReceivedTM41Text' },
        { type: 'setFlag', flag: 'GOT_TM41' }],
      failCommands: [{ type: 'printText', program: 'CeladonCityGramps3Text.TM41NoRoomText' }] });
    expect(printPrograms(celadonTm41Text(ctx(['GOT_TM41'])))).toEqual(['CeladonCityGramps3Text.TM41ExplanationText']);

    const coin = celadonCoinCaseText(ctx());
    const coinGift = coin.find(command => command.type === 'giveItem');
    expect(printPrograms(coin)).toEqual(['CeladonDinerPrintGymGuideText.ImFlatOutBustedText']);
    expect(coinGift).toMatchObject({ type: 'giveItem', itemId: 'COIN_CASE',
      successCommands: [{ type: 'setFlag', flag: 'GOT_COIN_CASE' },
        { type: 'printText', program: 'CeladonDinerPrintGymGuideText.ReceivedCoinCaseText' }],
      failCommands: [{ type: 'printText', program: 'CeladonDinerPrintGymGuideText.CoinCaseNoRoomText' }] });
    expect(printPrograms(celadonCoinCaseText(ctx(['GOT_COIN_CASE'])))).toEqual(['CeladonDinerPrintGymGuideText.WinItBackText']);

    const programs = getTextProgramData().programs;
    expect(programs['CeladonCityGramps3Text.ReceivedTM41Text']).toContainEqual({ op: 'sound', sound: 'get_item1' });
    expect(programs['CeladonDinerPrintGymGuideText.ReceivedCoinCaseText']).toContainEqual({ op: 'sound', sound: 'get_key_item' });
  });

  it('gives TM41 once: a full bag leaves it available, flag follows the received text, reload preserves it', async () => {
    expect(getTextHandler('CeladonCity', 5)).toBeDefined();
    const printed: { program: string; flagAtPrint: boolean }[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source: any, options: any) => {
      if (source && typeof source === 'object' && 'program' in source)
        printed.push({ program: source.program, flagAtPrint: hasFlag('GOT_TM41') });
      return originalPrint(source, options);
    });

    fillBag();
    await talk('CeladonCity', 22, 17);
    expect(host.bag.getCount('TM41')).toBe(0);
    expect(hasFlag('GOT_TM41')).toBe(false);
    expect(printed.map(row => row.program)).toContain('CeladonCityGramps3Text.TM41NoRoomText');

    host.bag.items.splice(0); printed.splice(0);
    await talk('CeladonCity', 22, 17);
    expect([host.bag.getCount('TM41'), hasFlag('GOT_TM41')]).toEqual([1, true]);
    expect(printed.find(row => row.program === 'CeladonCityGramps3Text.ReceivedTM41Text')?.flagAtPrint).toBe(false);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([host.bag.getCount('TM41'), hasFlag('GOT_TM41')]).toEqual([1, true]);
    printed.splice(0);
    await talk('CeladonCity', 22, 17);
    expect(host.bag.getCount('TM41')).toBe(1);
    expect(printed.map(row => row.program)).toContain('CeladonCityGramps3Text.TM41ExplanationText');
  });

  it('gives the COIN CASE once: flag precedes its text, full bag leaves it available, reload prevents a second gift', async () => {
    expect(getTextHandler('CeladonDiner', 5)).toBeDefined();
    const printed: { program: string; flagAtPrint: boolean }[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source: any, options: any) => {
      if (source && typeof source === 'object' && 'program' in source)
        printed.push({ program: source.program, flagAtPrint: hasFlag('GOT_COIN_CASE') });
      return originalPrint(source, options);
    });

    fillBag();
    await talk('CeladonDiner', 1, 1);
    expect(host.bag.getCount('COIN_CASE')).toBe(0);
    expect(hasFlag('GOT_COIN_CASE')).toBe(false);
    expect(printed.map(row => row.program)).toContain('CeladonDinerPrintGymGuideText.CoinCaseNoRoomText');

    host.bag.items.splice(0); printed.splice(0);
    await talk('CeladonDiner', 1, 1);
    expect([host.bag.getCount('COIN_CASE'), hasFlag('GOT_COIN_CASE')]).toEqual([1, true]);
    expect(printed.find(row => row.program === 'CeladonDinerPrintGymGuideText.ReceivedCoinCaseText')?.flagAtPrint).toBe(true);
    host.writeSave(); host.reset(); await host.loadSavedGame();
    expect([host.bag.getCount('COIN_CASE'), hasFlag('GOT_COIN_CASE')]).toEqual([1, true]);
    printed.splice(0);
    await talk('CeladonDiner', 1, 1);
    expect(host.bag.getCount('COIN_CASE')).toBe(1);
    expect(printed.map(row => row.program)).toContain('CeladonDinerPrintGymGuideText.WinItBackText');
  });

  it('uses Poliwrath internal species index $6F for its cry after the text', () => {
    const commands = celadonPoliwrathText();
    expect(printPrograms(commands)).toEqual(['CeladonCityPoliwrathText']);
    expect(commands).toContainEqual({ type: 'playCry', species: 0x6f });
    expect(getTextHandler('CeladonCity', 7)?.(ctx())).toEqual(commands);
  });
});

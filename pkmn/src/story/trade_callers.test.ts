import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { Bag } from '../items';
import { getMonsterNames, loadBattleData } from '../battle/data';
import { inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from '../in_game_trades';
import { tradeDialogue } from './trade_dialogue';
import { getTextHandler } from './text_handlers';
import './small_text_handlers';
import './pokemon_fan_club';
import type { ScriptCommand } from '../script/types';

const root = resolve(__dirname, '../../data');
const programs = JSON.parse(readFileSync(resolve(root, 'text_programs.json'), 'utf8')).programs as Record<string, unknown>;
const callers = [
  ['Route2TradeHouse', 2, 1], ['Route11Gate2F', 1, 0], ['Route18Gate2F', 1, 5],
  ['UndergroundPathRoute5', 1, 9], ['CinnabarLabTradeRoom', 2, 7],
  ['CinnabarLabTradeRoom', 3, 8], ['CinnabarLabFossilRoom', 2, 3],
] as const;
const printed = (tree: ScriptCommand[]) => tree.filter((c): c is Extract<ScriptCommand, { type: 'printText' }> => c.type === 'printText');
const shape = (tree: ScriptCommand[]) => JSON.parse(JSON.stringify(tree));
const context = (party: Parameters<typeof tradeDialogue>[1]) => ({ hasFlag: () => false, bag: new Bag(), ownedCount: 1,
  facing: 'up' as const, step: { x: 0, y: 0 }, party });

beforeAll(async () => { await Promise.all([loadInGameTrades(), loadBattleData()]); });
beforeEach(() => restoreCompletedTradeFlags());

it('binds all ten rows to the source dialogue set and both MonsterNames, before and after the flag', () => {
  const names = getMonsterNames();
  const sourceSets = [0, 0, 2, 0, 2, 0, 1, 1, 2, 2];
  const roots = ['WannaTrade', 'NoTrade', 'WrongMon', 'Thanks', 'AfterTrade'];
  for (let index = 0; index < 10; index++) {
    const offer = inGameTradeOffer(index), n = sourceSets[index] + 1;
    expect(offer.row.dialogueSet).toBe(sourceSets[index]);
    for (const name of roots) {
      const program = `${name}${n}Text`;
      expect(programs[program], program).toBeDefined();
      expect(programs[`_${program}`], `_${program}`).toBeDefined();
    }
    const fresh = tradeDialogue(index, []);
    expect(fresh[1]).toEqual({ type: 'saveTradeScreen' });
    expect(printed(fresh).map(c => c.program)).toEqual([`WannaTrade${n}Text`]);
    const choice = fresh.find(c => c.type === 'yesNoChoice');
    expect(choice?.type).toBe('yesNoChoice');
    if (choice?.type === 'yesNoChoice') expect(printed(choice.no).map(c => c.program)).toEqual([`NoTrade${n}Text`]);
    const binding = { inGameTradeGiveMonName: names[offer.row.giveSpecies],
      inGameTradeReceiveMonName: names[offer.row.receiveSpecies] };
    expect(printed(fresh)[0].bindings).toEqual(binding);
    restoreCompletedTradeFlags(1 << index);
    const repeat = tradeDialogue(index, []);
    expect(repeat[1]).toEqual({ type: 'saveTradeScreen' });
    expect(printed(repeat)).toEqual([{ type: 'printText', program: `AfterTrade${n}Text`, bindings: binding }]);
    expect(repeat.some(c => c.type === 'yesNoChoice')).toBe(false);
    restoreCompletedTradeFlags();
  }
});

it('requires every extracted future trade map to register its exact source text ID and index', () => {
  for (const [map, textId, index] of callers) {
    const file = resolve(root, 'maps', `${map}.json`);
    const handler = getTextHandler(map, textId);
    const line = `registerTextHandler('${map}', ${textId}, ctx => tradeDialogue(${index}, ctx.party))`;
    if (!existsSync(file)) {
      expect(handler, `${map} is absent; remove premature ${line}`).toBeUndefined();
      continue;
    }
    expect(handler, `${map} exists; add ${line}`).toBeDefined();
    const party: Parameters<typeof tradeDialogue>[1] = [];
    expect(shape(handler!(context(party)))).toEqual(shape(tradeDialogue(index, party)));
    restoreCompletedTradeFlags(1 << index);
    expect(shape(handler!(context(party)))).toEqual(shape(tradeDialogue(index, party)));
    expect(printed(handler!(context(party))).map(c => c.program)).toEqual([
      `AfterTrade${inGameTradeOffer(index).row.dialogueSet + 1}Text`,
    ]);
    restoreCompletedTradeFlags();
  }
});

it('keeps the Fan Club pointers as five handlers plus a plain receptionist, with no trade movie', () => {
  const pointers = (JSON.parse(readFileSync(resolve(root, 'text_programs.json'), 'utf8')) as {
    textPointers: Record<string, { call: string; program?: string }[]>;
  }).textPointers.PokemonFanClub_TextPointers;
  expect(pointers).toEqual([
    { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' }, { call: 'handler' },
    { call: 'text', program: 'PokemonFanClubReceptionistText' },
  ]);
  const auditedMaps = new Set<string>(callers.map(([map]) => map));
  expect(auditedMaps.has('PokemonFanClub')).toBe(false);
  for (const id of [1, 2, 3, 4, 5]) expect(getTextHandler('PokemonFanClub', id)).toBeDefined();
  expect(getTextHandler('PokemonFanClub', 6)).toBeUndefined();
  const chairman = getTextHandler('PokemonFanClub', 5)!(context([]));
  const all = (tree: ScriptCommand[]): ScriptCommand[] => tree.flatMap(command => [command,
    ...(command.type === 'yesNoChoice' ? [...all(command.yes), ...all(command.no)] : []),
    ...(command.type === 'giveItem' ? [...all(command.successCommands ?? []), ...all(command.failCommands ?? [])] : []),
  ]);
  expect(all(chairman).some(command => command.type === 'tradeHandoff')).toBe(false);
});

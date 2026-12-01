import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const callers = [
  { map: 'Route2TradeHouse', pointers: '07:57fa', handler: '07:5803', label: 'Route2TradeHouseGameboyKidText', textId: 2, index: 1 },
  { map: 'Route11Gate2F', pointers: '12:53ed', handler: '12:53f5', label: 'Route11Gate2FYoungsterText', textId: 1, index: 0 },
  { map: 'Route18Gate2F', pointers: '12:590f', handler: '12:5915', label: 'Route18Gate2FCookText', textId: 1, index: 5 },
  { map: 'UndergroundPathRoute5', pointers: '17:55bb', handler: '17:55bd', label: 'UndergroundPathRoute5LittleGirlText', textId: 1, index: 9 },
  { map: 'CinnabarLabTradeRoom', pointers: '1d:549f', handler: '1d:54aa', label: 'CinnabarLabTradeRoomGrampsText', textId: 2, index: 7 },
  { map: 'CinnabarLabTradeRoom', pointers: '1d:549f', handler: '1d:54b2', label: 'CinnabarLabTradeRoomBeautyText', textId: 3, index: 8 },
  { map: 'CinnabarLabFossilRoom', pointers: '1d:55af', handler: '1d:5655', label: 'CinnabarLabFossilRoomScientist2Text', textId: 2, index: 3 },
] as const;
const address = (symbol: string) => {
  const [bank, offset] = symbol.split(':').map(n => parseInt(n, 16));
  return bank * 0x4000 + (offset & 0x3fff);
};

it.skipIf(!process.env.ROM_PATH)('pins all seven trade text pointers, handler instructions and unused caller indices in the owned ROM', () => {
  const bytes = readFileSync(process.env.ROM_PATH!);
  const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8' });
  const at = (symbol: string, count: number) => [...bytes.subarray(address(symbol), address(symbol) + count)];
  expect(sym).toContain('1c:5b86 DoInGameTradeDialogue');
  expect(sym).toContain('00:cd3d wWhichTrade');
  expect(sym).toContain('3d:681d PredefPointers');
  expect(sym).toContain('00:23d2 TextScriptEnd');
  expect(at('3d:681d', 3 * 0x55).slice(3 * 0x54, 3 * 0x55)).toEqual([0x1c, 0x86, 0x5b]);
  expect([...new Set(callers.map(c => c.index))].sort((a, b) => a - b)).toEqual([0, 1, 3, 5, 7, 8, 9]);
  for (const c of callers) {
    expect(sym).toContain(`${c.pointers} ${c.map}_TextPointers`);
    expect(sym).toContain(`${c.handler} ${c.label}`);
    const pointer = address(c.pointers) + 2 * (c.textId - 1);
    expect(bytes[pointer] | bytes[pointer + 1] << 8, c.map).toBe(parseInt(c.handler.slice(3), 16));
    expect(at(c.handler, 6), c.map).toEqual([0x08, 0x3e, c.index, 0xea, 0x3d, 0xcd]);
    if (c.index === 9) {
      expect(at('17:55c3', 5)).toEqual([0x3e, 0x54, 0xcd, 0xb4, 0x3e]);
      expect(at('17:55c8', 4)).toEqual([0x21, 0xba, 0x55, 0xc9]);
      expect(at('17:55ba', 1)).toEqual([0x50]);
    } else if (c.index === 7 || c.index === 8) {
      expect(at(c.index === 7 ? '1d:54b0' : '1d:54b8', c.index === 7 ? 2 : 5))
        .toEqual(c.index === 7 ? [0x18, 0x06] : [0x3e, 0x54, 0xcd, 0xb4, 0x3e]);
      expect(sym).toContain('1d:54b8 CinnabarLabTradeRoomDoTrade');
      expect(at('1d:54bd', 3)).toEqual([0xc3, 0xd2, 0x23]);
    } else {
      expect(at(c.handler, 14).slice(6)).toEqual([0x3e, 0x54, 0xcd, 0xb4, 0x3e, 0xc3, 0xd2, 0x23]);
    }
  }
  const scripts = resolve(__dirname, '../../../../refs/pokeyellow/scripts');
  const source = readdirSync(scripts).filter(f => f.endsWith('.asm'))
    .map(f => readFileSync(resolve(scripts, f), 'utf8')).join('\n');
  for (const unused of ['STINGER', 'BART', 'MARTY']) expect(source).not.toContain(`TRADE_FOR_${unused}`);
});

import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BinaryReader } from '../binary_reader';
import { extractTrades, TRADE_MONS } from '../extractors/trades';
import data from '../../../data/trades.json';

it('preserves all ten indexed rows and seven Yellow callers', () => {
  expect(data.map(row => row.nickname)).toEqual(['GURIO','MILES','STINGER','STICKY','BART','SPIKE','MARTY','BUFFY','CEZANNE','RICKY']);
  expect(data.map(row => [row.giveSpecies,row.receiveSpecies])).toEqual([[11,118],[4,42],[125,114],[2,136],[21,21],[30,46],[151,151],[128,1],[33,120],[17,41]]);
  expect(data.map(row => row.dialogueSet)).toEqual([0,0,2,0,2,0,1,1,2,2]);
  const root = resolve(__dirname, '../../../../refs/pokeyellow/scripts');
  const callers: [string, string][] = [['Route11Gate2F','GURIO'],['Route2TradeHouse','MILES'],['CinnabarLabFossilRoom','STICKY'],['Route18Gate2F','SPIKE'],['CinnabarLabTradeRoom','BUFFY'],['CinnabarLabTradeRoom','CEZANNE'],['UndergroundPathRoute5','RICKY']];
  for (const [file, name] of callers) expect(readFileSync(resolve(root, file + '.asm'), 'utf8')).toContain('TRADE_FOR_' + name);
  expect(readFileSync(resolve(__dirname, '../../../static/trades.json'))).toEqual(readFileSync(resolve(__dirname, '../../../data/trades.json')));
});
it.skipIf(!process.env.ROM_PATH)('matches all 140 ROM bytes', () => {
  const bytes = readFileSync(process.env.ROM_PATH!);
  const rom = new BinaryReader(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  expect(TRADE_MONS).toBe(rom.resolvePointer(0x1c, 0x5c1d));
  expect(extractTrades(rom)).toEqual(data);
  for (let i=0;i<10;i++) expect([...rom.readBytes(TRADE_MONS+i*14,3)]).toEqual([data[i].giveSpecies,data[i].receiveSpecies,data[i].dialogueSet]);
});

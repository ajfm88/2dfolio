import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const names = ['ConnectCableText', 'TradedForText', ...[1, 2, 3].flatMap(i =>
  ['WannaTrade', 'NoTrade', 'WrongMon', 'Thanks', 'AfterTrade'].map(n => `${n}${i}Text`))];
const roots = [0x5e5c, 0x5e61, 0x5e68, 0x5e6d, 0x5e72, 0x5e77, 0x5e7c, 0x5e81, 0x5e86, 0x5e8b, 0x5e90, 0x5e95, 0x5e9a, 0x5e9f, 0x5ea4, 0x5ea9, 0x5eae];
const children = [0x6f08, 0x6f2a, 0x6f46, 0x6f79, 0x6f8b, 0x6fc3, 0x6fd0, 0x6fea, 0x7023, 0x7041, 0x7077, 0x7080, 0x70ad, 0x70e1, 0x70f1, 0x7129, 0x7137];
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

it('keeps the Route 2 map pointer as a handler, extracted NPC dialogue empty and no inline controller trade path', () => {
  const data = json('data/text_programs.json');
  expect(data.textPointers.Route2TradeHouse_TextPointers[1]).toEqual({ call: 'handler' });
  expect(json('data/maps/Route2TradeHouse.json').npcs.find((n: { textId: number }) => n.textId === 2).dialogue).toBe('');
  expect(readFileSync('src/overworld/overworld_controller.ts', 'utf8')).not.toContain('DoInGameTrade');
});

describe.skipIf(!process.env.ROM_PATH)('trade dialogue cartridge extraction', () => {
  it('pins every symbol and ROM far pointer and extracts both copies', () => {
    const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8' });
    const bytes = readFileSync(process.env.ROM_PATH!);
    const result = extractTextPrograms(new BinaryReader(Uint8Array.from(bytes).buffer));
    names.forEach((name, i) => {
      for (const [label, bank, addr, root] of [[name, 0x1c, roots[i], true], [`_${name}`, 0x2d, children[i], false]] as const) {
        expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([label, bank, addr, root]);
        expect(sym).toContain(`${bank.toString(16)}:${addr.toString(16)} ${label}`);
      }
      const offset = 0x1c * 0x4000 + roots[i] - 0x4000;
      expect([...bytes.subarray(offset, offset + 4)]).toEqual([0x17, children[i] & 0xff, children[i] >> 8, 0x2d]);
      expect(result.programs[name][0]).toEqual({ op: 'far', program: `_${name}` });
      expect(result.programs[`_${name}`].length).toBeGreaterThan(0);
    });
    expect(result.programs.TradedForText).toEqual([{ op: 'far', program: '_TradedForText' }, { op: 'sound', sound: 'get_key_item' }, { op: 'pause' }]);
    expect(result.programs._TradedForText).toEqual([
      { op: 'text', text: '<PLAYER> traded\n' }, { op: 'ram', binding: 'inGameTradeGiveMonName' },
      { op: 'text', text: ' for\n' }, { op: 'ram', binding: 'inGameTradeReceiveMonName' }, { op: 'text', text: '!' },
    ]);
    expect(result.programs._WannaTrade1Text).toEqual([
      { op: 'text', text: "I'm looking for\n" }, { op: 'ram', binding: 'inGameTradeGiveMonName' },
      { op: 'text', text: '! Wanna\ftrade one for\n' }, { op: 'ram', binding: 'inGameTradeReceiveMonName' }, { op: 'text', text: '? <DONE>' },
    ]);
    expect(result.programs._AfterTrade3Text).toEqual([
      { op: 'text', text: 'How is my old\n' }, { op: 'ram', binding: 'inGameTradeReceiveMonName' },
      { op: 'text', text: '?\fMy ' }, { op: 'ram', binding: 'inGameTradeGiveMonName' }, { op: 'text', text: ' is\ndoing great!<DONE>' },
    ]);
    expect(json('data/text_programs.json')).toEqual(result);
    expect(json('static/text_programs.json')).toEqual(result);
  });
});

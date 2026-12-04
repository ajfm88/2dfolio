import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const pairs = [
  ['CeruleanCityRivalText.PreBattleText', 0x5708, '_CeruleanCityRivalPreBattleText', 0x4e62],
  ['CeruleanCityRivalDefeatedText', 0x570d, '_CeruleanCityRivalDefeatedText', 0x4ef5],
  ['CeruleanCityRivalVictoryText', 0x5712, '_CeruleanCityRivalVictoryText', 0x4f1a],
  ['CeruleanCityRivalIWentToBillsText', 0x5717, '_CeruleanCityRivalIWentToBillsText', 0x4f3e],
  ['CeruleanCityRocketText.Text', 0x5779, '_CeruleanCityRocketText', 0x505e],
  ['CeruleanCityRocketText.ReceivedTM28Text', 0x577e, '_CeruleanCityRocketReceivedTM28Text', 0x50b9],
  ['CeruleanCityRocketText.TM28NoRoomText', 0x5789, '_CeruleanCityRocketTM28NoRoomText', 0x50ea],
  ['CeruleanCityRocketText.IGiveUpText', 0x578e, '_CeruleanCityRocketIGiveUpText', 0x5122],
  ['CeruleanCityRocketText.IllReturnTheTMText', 0x5793, '_CeruleanCityRocketIllReturnTheTMText', 0x5147],
] as const;
const committed = JSON.parse(readFileSync('data/text_programs.json', 'utf8'));

describe('Cerulean rival and Rocket ROM data', () => {
  it('extracts all nine roots, ten bank-2d children, and the received-item opcode sequence', () => {
    for (const [root, rootAddress, child, childAddress] of pairs) {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([root, 0x06, rootAddress, true]);
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([child, 0x2d, childAddress, false]);
      expect(committed.programs[root][0]).toEqual({ op: 'far', program: child });
    }
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_CeruleanCityRocketIBetterGetMovingText', 0x2d, 0x50cd, false]);
    expect(committed.programs['CeruleanCityRocketText.ReceivedTM28Text']).toEqual([
      { op: 'far', program: '_CeruleanCityRocketReceivedTM28Text' },
      { op: 'sound', sound: 'get_item1' },
      { op: 'far', program: '_CeruleanCityRocketIBetterGetMovingText' },
      { op: 'waitButton' },
    ]);
    expect(committed.textPointers.CeruleanCity_TextPointers.slice(0, 2))
      .toEqual([{ call: 'handler' }, { call: 'handler' }]);
    expect(readFileSync('static/text_programs.json', 'utf8')).toBe(readFileSync('data/text_programs.json', 'utf8'));
  });

  it('keeps the third RIVAL1 and fifth ROCKET parties and four toggle defaults', () => {
    const t = JSON.parse(readFileSync('data/trainers.json', 'utf8'));
    expect(t.RIVAL1.parties[2]).toEqual([
      { species: 'SPEAROW', level: 18 }, { species: 'SANDSHREW', level: 15 },
      { species: 'RATTATA', level: 15 }, { species: 'EEVEE', level: 17 },
    ]);
    expect(t.ROCKET.parties[4]).toEqual([{ species: 'MACHOP', level: 17 }, { species: 'DROWZEE', level: 17 }]);
    const toggles = JSON.parse(readFileSync('data/toggleable_objects.json', 'utf8')).states;
    expect(toggles.slice(6, 11).map((s: { on: boolean }) => s.on)).toEqual([false, true, false, true, true]);
  });
});

describe.skipIf(!process.env.ROM_PATH)('Cerulean city in the cartridge', () => {
  const bytes = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const offset = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
  const at = (bank: number, address: number, count: number) => [...bytes.subarray(offset(bank, address), offset(bank, address) + count)];
  const sym = () => execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
    { encoding: 'utf8', windowsHide: true });

  it('matches every new label and far pointer to the ROM', () => {
    const symbols = sym();
    for (const [root, address, child, childAddress] of pairs) {
      expect(symbols).toContain(`06:${address.toString(16)} ${root}`);
      expect(symbols).toContain(`2d:${childAddress.toString(16)} ${child}`);
      expect(at(0x06, address, 4)).toEqual([0x17, childAddress & 0xff, childAddress >> 8, 0x2d]);
    }
    expect(symbols).toContain('2d:50cd _CeruleanCityRocketIBetterGetMovingText');
    expect(at(0x06, 0x577e, 11)).toEqual([0x17, 0xb9, 0x50, 0x2d, 0x0b, 0x17, 0xcd, 0x50, 0x2d, 0x0d, 0x50]);
  });

  it('holds Rocket and rival coordinate lists in y,x order and matches extraction', () => {
    expect(at(0x06, 0x5607, 5)).toEqual([7, 30, 9, 30, 0xff]);
    expect(at(0x06, 0x560c, 5)).toEqual([6, 20, 6, 21, 0xff]);
    const extracted = extractTextPrograms(new BinaryReader(Uint8Array.from(bytes).buffer));
    expect(committed).toEqual(extracted);
  });
});

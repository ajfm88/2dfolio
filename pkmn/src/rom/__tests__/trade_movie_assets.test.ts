import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractSfx } from '../extractors/audio';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import { sfxNameForSound, SFX_IDS } from '../../audio/sound_ids';

const assets = [
  ['game_boy', 0x0e, 0x6a68, 34, 1, 'af1a5372d1de9907384b765e3bd1dfa22f8be600eda1577492f7905081b047e3'],
  ['link_cable', 0x0e, 0x6c88, 15, 1, '9f9a9707cd57b206973808df532343e0e25b245c8964815ab9813ccd53720bc6'],
  ['cable_ball', 0x0e, 0x6d78, 4, 2, 'f808f6afb5790954cd19cc80d24df7468148b17c52c41e9a8c8c7d34e15c4b9b'],
  ['bubble', 0x1c, 0x5b06, 8, 2, 'af61ea6f431cbb0d412e18d09be465aa05545ac66fa38e1eaecce266b949d59d'],
] as const;
const names = ['TradeWentToText', 'TradeForText', 'TradeSendsText', 'TradeWavesFarewellText', 'TradeTransferredText', 'TradeTakeCareText'];
const roots = [0x5921, 0x5938, 0x593d, 0x5957, 0x595c, 0x596a];
const children = [0x5eb8, 0x5ecc, 0x5edb, 0x5eed, 0x5f04, 0x5f19];
const offset = (bank: number, addr: number) => bank * 0x4000 + (addr & 0x3fff);
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

describe.skipIf(!process.env.ROM_PATH)('internal trade movie extraction', () => {
  const rom = () => readFileSync(process.env.ROM_PATH!);
  it.each(assets)('%s preserves every decoded tile pixel', (name, bank, addr, count, wide, hash) => {
    const raw = rom().subarray(offset(bank, addr), offset(bank, addr) + count * 16);
    expect(sha(raw)).toBe(hash);
    const png = PNG.sync.read(readFileSync(`static/gfx/trade/${name}.png`));
    expect([png.width, png.height]).toEqual([wide * 8, Math.ceil(count / wide) * 8]);
    for (let tile = 0; tile < count; tile++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const shade = ((raw[tile * 16 + y * 2] >> (7 - x)) & 1) | (((raw[tile * 16 + y * 2 + 1] >> (7 - x)) & 1) << 1);
      const pixel = ((Math.floor(tile / wide) * 8 + y) * png.width + (tile % wide) * 8 + x) * 4;
      expect([...png.data.subarray(pixel, pixel + 4)]).toEqual([255 - 85 * shade, 255 - 85 * shade, 255 - 85 * shade, 255]);
    }
  });
  it.each([
    ['game_boy', 0x5d7c, 6, 8, '9c3a47cd1e6ba131e767a2a2044f56c4d25941993833a1d048a418f6aa4fd8a8'],
    ['link_cable', 0x5dac, 12, 3, '043e1270f58886ed0a43ff6ef31e88507ee842ef863df8eaa1c0eba848dadf13'],
  ])('%s tilemap preserves dimensions and IDs', (name, addr, width, height, hash) => {
    const raw = rom().subarray(offset(0x1e, addr), offset(0x1e, addr) + width * height);
    expect(sha(raw)).toBe(hash);
    expect(readFileSync(`static/gfx/trade/${name}.tilemap`)).toEqual(raw);
  });
  it('pins all six far roots, children and their actual operands', () => {
    const bytes = rom(), result = extractTextPrograms(new BinaryReader(Uint8Array.from(bytes).buffer));
    names.forEach((name, i) => {
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([name, 0x10, roots[i], true]);
      expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([`_${name}`, 0x27, children[i], false]);
      expect([...bytes.subarray(offset(0x10, roots[i]), offset(0x10, roots[i]) + 4)]).toEqual([0x17, children[i] & 255, children[i] >> 8, 0x27]);
      expect(result.programs[name][0]).toEqual({ op: 'far', program: `_${name}` });
    });
    const bind = (name: string) => result.programs[`_${name}`].filter(op => op.op === 'ram').map(op => op.binding);
    expect(names.map(bind)).toEqual([['stringBuffer', 'linkEnemyTrainerName'], ['stringBuffer'], ['linkEnemyTrainerName', 'nameBuffer'], ['linkEnemyTrainerName'], ['nameBuffer'], ['nameBuffer']]);
    expect(result.programs._TradeForText[0]).toEqual({ op: 'text', text: "For <PLAYER>'s\n" });
    expect(JSON.parse(readFileSync('data/text_programs.json', 'utf8'))).toEqual(result);
    expect(JSON.parse(readFileSync('static/text_programs.json', 'utf8'))).toEqual(result);
  });
  it('shares the identical Audio 1 and Audio 3 trade machine channel', () => {
    const bytes = rom();
    expect([...bytes.subarray(offset(2, 0x41c8), offset(2, 0x41c8) + 3)]).toEqual([4, 0x8c, 0x44]);
    expect([...bytes.subarray(offset(0x1f, 0x41c8), offset(0x1f, 0x41c8) + 3)]).toEqual([4, 0x62, 0x44]);
    const expected = Buffer.from('ec0210152ff0f0042ff250061008ff', 'hex');
    expect(bytes.subarray(offset(2, 0x448c), offset(2, 0x448c) + expected.length)).toEqual(expected);
    expect(bytes.subarray(offset(0x1f, 0x4462), offset(0x1f, 0x4462) + expected.length)).toEqual(expected);
    const result = extractSfx(new BinaryReader(Uint8Array.from(bytes).buffer), 'trade_machine');
    expect(result).toEqual(JSON.parse(readFileSync('data/audio/sfx/trade_machine.json', 'utf8')));
    expect(result).toEqual(JSON.parse(readFileSync('static/audio/sfx/trade_machine.json', 'utf8')));
    expect(SFX_IDS.trade_machine).toBe(0x98);
    expect(sfxNameForSound(0x98, 2)).toBe('trade_machine');
    expect(sfxNameForSound(0x98, 0x1f)).toBe('trade_machine');
  });
});

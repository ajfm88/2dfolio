import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe as _describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractTextPrograms } from '../extractors/text_programs';
import { extractGymTrashCans3c } from '../extractors/gym_trash_cans';
import { GYM_TRASH_CANS_3C, GYM_TRASH_CANS_3C_LENGTH, symToOffset } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';

const committed = JSON.parse(readFileSync(resolve('data/gym_trash_cans.json'), 'utf8')) as { bytes: number[] };
const staticCopy = readFileSync(resolve('static/gym_trash_cans.json'), 'utf8');
const ROM_PATH = process.env.ROM_PATH;
const describeRom = _describe.skipIf(!ROM_PATH);

function reader(bytes: Uint8Array): BinaryReader {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new BinaryReader(buffer);
}

describe('GymTrashCans3c extraction', () => {
  it('reads the 585-byte raw window from 3c:6d31', () => {
    expect(GYM_TRASH_CANS_3C).toBe(symToOffset(0x3c, 0x6d31));
    const synthetic = new Uint8Array(GYM_TRASH_CANS_3C + GYM_TRASH_CANS_3C_LENGTH);
    for (let i = 0; i < GYM_TRASH_CANS_3C_LENGTH; i++) synthetic[GYM_TRASH_CANS_3C + i] = i * 29 & 0xff;
    const result = extractGymTrashCans3c(reader(synthetic));
    expect(result.bytes).toHaveLength(585);
    expect(result.bytes).toEqual(Array.from({ length: 585 }, (_, i) => i * 29 & 0xff));
  });

  it('keeps the data and static mirror in step', () => {
    expect(committed.bytes).toHaveLength(585);
    expect(JSON.parse(staticCopy)).toEqual(committed);
  });
});

describeRom('GymTrashCans3c ROM extraction', () => {
  const rom = () => {
    const buffer = readFileSync(ROM_PATH!);
    return reader(new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength));
  };

  it('matches all 585 cartridge bytes and extracts the three result wrappers and children', () => {
    const input = rom();
    const extracted = extractGymTrashCans3c(input);
    expect(extracted.bytes).toEqual(Array.from(input.readBytes(GYM_TRASH_CANS_3C, GYM_TRASH_CANS_3C_LENGTH)));
    expect(extracted).toEqual(committed);

    const programs = extractTextPrograms(input).programs;
    expect(programs.VermilionGymTrashSuccessText1).toEqual([{ op: 'far', program: '_VermilionGymTrashSuccessText1' }, { op: 'asm' }]);
    expect(programs.VermilionGymTrashSuccessText3).toEqual([{ op: 'far', program: '_VermilionGymTrashSuccessText3' }, { op: 'asm' }]);
    expect(programs.VermilionGymTrashFailText).toEqual([{ op: 'far', program: '_VermilionGymTrashFailText' }, { op: 'asm' }]);
    expect(programs._VermilionGymTrashSuccessText1?.[0]).toMatchObject({ op: 'text' });
    expect(programs._VermilionGymTrashSuccessText3?.[0]).toMatchObject({ op: 'text' });
    expect(programs._VermilionGymTrashFailText?.[0]).toMatchObject({ op: 'text' });
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['VermilionGymTrashSuccessText1', 0x17, 0x5f13, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['VermilionGymTrashSuccessText3', 0x17, 0x5f3a, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['VermilionGymTrashFailText', 0x17, 0x5f4d, true]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_VermilionGymTrashSuccessText1', 0x27, 0x729e, false]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_VermilionGymTrashSuccessText3', 0x27, 0x7329, false]);
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['_VermilionGymTrashFailText', 0x27, 0x7364, false]);
  });
});

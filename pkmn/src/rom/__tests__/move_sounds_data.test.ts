import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { BinaryReader } from '../binary_reader';
import { extractSfx, SFX_HEADERS } from '../extractors/audio';
import { decodeMoveSoundRows, extractMoveSounds, NUM_MOVE_SOUNDS, type MoveSound } from '../extractors/move_sounds';
import { MOVE_SOUND_TABLE, MOVE_SOUND_TABLE_LD, symToOffset } from '../rom_offsets';
import { MOVE_SFX_FILES } from '../../audio/sound_ids';

const ROM_PATH = process.env.ROM_PATH;
const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const DATA = resolve(__dirname, '../../../data');
const symbolText = execFileSync('git', ['-C', REFS, 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8' });
const source = (path: string): string[] => readFileSync(resolve(REFS, path), 'utf8').split(/\r?\n/)
  .map(line => line.replace(/;.*/, '').trim()).filter(Boolean);

function symbolBankAddress(label: string): [number, number] {
  const row = symbolText.split('\n').map(line => /^(\w+):(\w+) (\S+)\s*$/.exec(line)).find(match => match?.[3] === label);
  if (!row) throw new Error(`missing pinned symbol ${label}`);
  return [parseInt(row[1], 16), parseInt(row[2], 16)];
}
const symbolOffset = (label: string): number => symToOffset(...symbolBankAddress(label));
const symbolAddress = (label: string): number => symbolBankAddress(label)[1];

interface SourceMoveSound { row: MoveSound; move: string; soundConstant: string; label: string; name: string; bank: number; address: number }
function sourceMoveSounds(): SourceMoveSound[] {
  const raw = readFileSync(resolve(REFS, 'data/moves/sfx.asm'), 'utf8').split(/\r?\n/);
  const lines = raw.map(line => line.replace(/;.*/, '').trim());
  const start = lines.indexOf('MoveSoundTable:');
  if (start < 0) throw new Error('MoveSoundTable: failed to find its source label');
  const region = lines.slice(start + 1).filter(Boolean);
  const sourceRows = raw.slice(start + 1).filter(line => /^\s*db\s+/.test(line));
  const assertIndex = region.indexOf('assert_table_length NUM_ATTACKS');
  if (assertIndex < 0 || region.slice(assertIndex + 1).filter(line => line.startsWith('db ')).length !== 1)
    throw new Error('MoveSoundTable: expected the asserted attack rows and one trailing db row');
  const attacks = source('constants/move_constants.asm');
  const firstAttack = attacks.indexOf('const POUND');
  const attackCountEnd = attacks.indexOf('DEF NUM_ATTACKS EQU const_value - 1');
  if (firstAttack < 0 || attackCountEnd < 0) throw new Error('NUM_ATTACKS definition moved');
  const attackCount = attacks.slice(firstAttack, attackCountEnd).filter(line => line.startsWith('const ')).length;
  if (sourceRows.length !== attackCount + 1 || sourceRows.length !== NUM_MOVE_SOUNDS)
    throw new Error(`MoveSoundTable source has ${sourceRows.length} rows, expected NUM_ATTACKS + 1 = ${NUM_MOVE_SOUNDS}`);

  const musicConstants = new Map<string, string>();
  for (const line of source('constants/music_constants.asm')) {
    const match = /^music_const\s+(SFX_\w+)\s*,\s*(SFX_\w+)$/.exec(line);
    if (match) musicConstants.set(match[1], match[2]);
  }
  return sourceRows.map((rawRow, index) => {
    const rowText = rawRow.replace(/;.*/, '').trim();
    const match = /^db\s+(SFX_\w+)\s*,\s*\$([\da-f]{2})\s*,\s*\$([\da-f]{2})$/i.exec(rowText);
    if (!match) throw new Error(`MoveSoundTable row ${index}: unexpected source row ${rowText}`);
    const [, soundConstant, pitchHex, tempoHex] = match;
    const label = musicConstants.get(soundConstant);
    if (!label) throw new Error(`${soundConstant} has no music_constants.asm header mapping`);
    const [bank, address] = symbolBankAddress(label);
    if (bank !== 0x08 || address < 0x4000 || address > 0x7fff || (address - 0x4000) % 3 !== 0)
      throw new Error(`${label}: expected a bank-$08 header on a 3-byte slot`);
    return {
      row: { index, sound: (address - 0x4000) / 3, pitch: parseInt(pitchHex, 16), tempo: parseInt(tempoHex, 16) },
      move: rawRow.split(';')[1]?.trim() ?? '', soundConstant, label,
      name: label.replace(/^SFX_/, '').toLowerCase(), bank, address,
    };
  });
}

const sourceRows = sourceMoveSounds();
const file: MoveSound[] = JSON.parse(readFileSync(resolve(DATA, 'move_sounds.json'), 'utf8'));
const existingFiles = new Set(['damage', 'not_very_effective', 'super_effective', 'faint_fall', 'trainer_appeared']);
const newMoveSfx = [...new Map(sourceRows.map(row => [row.name, row])).values()]
  .filter(row => !existingFiles.has(row.name)).sort((a, b) => a.row.sound - b.row.sound);

function idFromAudio2Header(name: string, header: { bank: number; addr: number }): number {
  if (header.bank !== 0x08) throw new Error(`${name}: header is not in bank $08`);
  if (header.addr < 0x4000 || header.addr > 0x7fff) throw new Error(`${name}: header is outside bank $08`);
  const offset = header.addr - 0x4000;
  if (offset % 3 !== 0) throw new Error(`${name}: header is not on a 3-byte slot`);
  return offset / 3;
}

describe('move_sounds.json (checkpoint-01b)', () => {
  it('contains the 166 raw rows in MoveSoundTable order', () => {
    expect(file).toHaveLength(NUM_MOVE_SOUNDS);
    expect(file.map(row => row.index)).toEqual(Array.from({ length: NUM_MOVE_SOUNDS }, (_, index) => index));
    expect(Object.keys(file[0])).toEqual(['index', 'sound', 'pitch', 'tempo']);
  });

  it('matches an independent parse of all MoveSoundTable rows and their SFX constants', () => {
    expect(file).toEqual(sourceRows.map(({ row }) => row));
    expect(sourceRows).toHaveLength(165 + 1);
  });

  it('pins POUND, Psychic, Growl, Roar, SUBSTITUTE and the trailing raw row to source', () => {
    const rowForMove = (name: string): SourceMoveSound => {
      const match = sourceRows.find(row => row.move === name);
      if (!match) throw new Error(`missing ${name} row in MoveSoundTable`);
      return match;
    };
    const pound = rowForMove('POUND');
    expect(pound.row.index).toBe(0);
    expect(pound.soundConstant).toBe('SFX_POUND');
    expect(file[pound.row.index]).toEqual(pound.row);
    expect([pound.row.pitch, pound.row.tempo]).toEqual([0x00, 0x80]);

    expect(sourceRows[0x5d].soundConstant).toBe('SFX_PSYCHIC_M');
    expect(file[0x5d]).toEqual(sourceRows[0x5d].row);

    for (const move of ['GROWL', 'ROAR']) {
      const sourceRow = rowForMove(move);
      expect(file[sourceRow.row.index]).toEqual(sourceRow.row);
      expect(sourceRow.soundConstant).toBe('SFX_BATTLE_0B');
    }
    const substitute = rowForMove('SUBSTITUTE');
    expect(substitute.soundConstant).toBe('SFX_BATTLE_2C');
    expect([substitute.row.pitch, substitute.row.tempo]).toEqual([0xd8, 0x04]);
    expect(file[substitute.row.index]).toEqual(substitute.row);

    const trailing = sourceRows[NUM_MOVE_SOUNDS - 1];
    expect(trailing.soundConstant).toBe('SFX_BATTLE_0B');
    expect([trailing.row.index, trailing.row.pitch, trailing.row.tempo]).toEqual([165, 0x00, 0x80]);
    expect(file[165]).toEqual(trailing.row);
  });

  it('covers all 48 source SFX IDs in MOVE_SFX_FILES', () => {
    const expected = Object.fromEntries([...new Map(sourceRows.map(row => [row.row.sound, row.name])).entries()]);
    expect(Object.keys(expected)).toHaveLength(48);
    expect(MOVE_SFX_FILES).toEqual(expected);
  });
});

describe.skipIf(!ROM_PATH)('move sounds and Audio 2 battle SFX (checkpoint-01b)', () => {
  let romBytes: Uint8Array;
  let rom: BinaryReader;
  beforeAll(() => {
    romBytes = Uint8Array.from(readFileSync(ROM_PATH!));
    rom = new BinaryReader(romBytes.slice().buffer);
  });

  it('matches the extracted MoveSoundTable and pins its sym address and ld hl operand', () => {
    expect(MOVE_SOUND_TABLE).toBe(symbolOffset('MoveSoundTable'));
    expect(MOVE_SOUND_TABLE_LD).toBe(symbolOffset('GetMoveSound'));
    expect(rom.readByte(MOVE_SOUND_TABLE_LD)).toBe(0x21);
    expect(rom.readWord(MOVE_SOUND_TABLE_LD + 1)).toBe(symbolAddress('MoveSoundTable'));
    expect(extractMoveSounds(rom)).toEqual(file);
  });

  it.each(newMoveSfx.map(row => [row.name, row.label, row.address, row.row.sound] as const))(
    '%s decodes from its sym header to the committed SFX file', (name, label, address, id) => {
      expect(symbolBankAddress(label)).toEqual([0x08, address]);
      expect(SFX_HEADERS[name]).toEqual({ bank: 0x08, addr: address });
      expect(idFromAudio2Header(name, SFX_HEADERS[name])).toBe(id);
      const extracted = extractSfx(rom, name);
      if (!extracted) throw new Error(`${name}: extractSfx returned no data`);
      expect(extracted).toEqual(JSON.parse(readFileSync(resolve(DATA, 'audio', 'sfx', `${name}.json`), 'utf8')));
      const headerOffset = symToOffset(0x08, address);
      expect(extracted.channels).toHaveLength((rom.readByte(headerOffset) >> 6) + 1);
    },
  );

  it('recomputes MOVE_SFX_FILES from the Audio 2 header slots used by every move sound', () => {
    const soundIds = [...new Set(file.map(row => row.sound))].sort((a, b) => a - b);
    const computed: Record<number, string> = {};
    for (const id of soundIds) {
      const matches = Object.entries(SFX_HEADERS).filter(([, header]) => header.bank === 0x08)
        .filter(([name, header]) => idFromAudio2Header(name, header) === id);
      expect(matches, `SFX_Headers_2 slot $${id.toString(16)}`).toHaveLength(1);
      const [name, header] = matches[0];
      const romOffset = symToOffset(0x08, 0x4000 + id * 3);
      expect(header.addr).toBe(0x4000 + id * 3);
      expect(rom.readByte(romOffset)).toBeGreaterThanOrEqual(0);
      computed[id] = name;
    }
    expect(soundIds).toHaveLength(48);
    expect(MOVE_SFX_FILES).toEqual(computed);
  });

  const guardCases: [string, () => void][] = [
    ['a moved ld hl operand', () => {
      const changed = romBytes.slice(); changed[MOVE_SOUND_TABLE_LD + 1] ^= 1;
      expect(() => extractMoveSounds(new BinaryReader(changed.buffer))).toThrow('code operand');
    }],
    ['a MoveSoundTable row count that is off', () => {
      const shortTable = rom.readBytes(MOVE_SOUND_TABLE, (NUM_MOVE_SOUNDS - 1) * 3);
      expect(() => decodeMoveSoundRows(shortTable)).toThrow('expected 166 rows (498 bytes), got 165 rows (495 bytes)');
    }],
    ['a header not on a 3-byte slot', () => {
      expect(() => idFromAudio2Header('bad_alignment', { bank: 0x08, addr: 0x41de })).toThrow('not on a 3-byte slot');
    }],
    ['a header outside bank $08', () => {
      expect(() => idFromAudio2Header('bad_bank', { bank: 0x02, addr: 0x41dd })).toThrow('not in bank $08');
    }],
  ];
  it.each(guardCases)('fails loudly on %s', (_name, check) => check());
});

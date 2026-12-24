import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../extractors/maps';
import { MAP_TEXT_PTRS } from '../rom_offsets';
import { TEXT_PROGRAM_SYMBOLS } from '../text_program_symbols';
import type { TextProgramsFile } from '../extractors/text_programs';

const map = JSON.parse(readFileSync('data/maps/Daycare.json', 'utf8')) as {
  name: string; width: number; height: number; tileset: string;
  warps: { x: number; y: number; destMap: string; destWarpId: number }[];
  npcs: { id: string; textId: number; sprite: string; x: number; y: number; direction?: string }[];
};
const programs = JSON.parse(readFileSync('data/text_programs.json', 'utf8')) as TextProgramsFile;

it('extracts Daycare $48, Route 5 LAST_MAP doors, and its gentleman text pointer', () => {
  expect(EXTRACTABLE_MAPS.Daycare).toBe(0x48);
  expect(resolveLastMap('Daycare')).toBe('Route5');
  expect(map).toMatchObject({ name: 'Daycare', width: 4, height: 4, tileset: 'HOUSE',
    warps: [{ x: 2, y: 7, destMap: 'Route5', destWarpId: 4 }, { x: 3, y: 7, destMap: 'Route5', destWarpId: 4 }],
    npcs: [{ id: 'gentleman', textId: 1, sprite: 'gentleman', x: 2, y: 3, direction: 'right' }] });
  expect(MAP_TEXT_PTRS.Daycare).toMatchObject({ bank: 0x15, count: 1 });
  expect(programs.textPointers.Daycare_TextPointers).toEqual([{ call: 'handler' }]);
});

it('extracts all fifteen source texts and the one-print All right then/Come again wrapper', () => {
  const labels = [
    '_DaycareGentlemanIntroText', '_DaycareGentlemanWhichMonText', '_DaycareGentlemanWillLookAfterMonText',
    '_DaycareGentlemanComeSeeMeInAWhileText', '_DaycareGentlemanMonHasGrownText', '_DaycareGentlemanOweMoneyText',
    '_DaycareGentlemanGotMonBackText', '_DaycareGentlemanMonNeedsMoreTimeText', '_DaycareGentlemanAllRightThenText',
    '_DaycareGentlemanComeAgainText', '_DaycareGentlemanNoRoomForMonText', '_DaycareGentlemanOnlyHaveOneMonText',
    '_DaycareGentlemanCantAcceptMonWithHMText', '_DaycareGentlemanHeresYourMonText', '_DaycareGentlemanNotEnoughMoneyText',
  ];
  for (const label of labels) {
    expect(TEXT_PROGRAM_SYMBOLS).toContainEqual([label, 0x28, expect.any(Number), true]);
    expect(programs.programs).toHaveProperty(label);
  }
  expect(TEXT_PROGRAM_SYMBOLS).toContainEqual(['DaycareGentlemanAllRightThenText', 0x15, 0x6469, true]);
  expect(programs.programs.DaycareGentlemanAllRightThenText).toEqual([
    { op: 'far', program: '_DaycareGentlemanAllRightThenText' },
    { op: 'far', program: '_DaycareGentlemanComeAgainText' },
  ]);
});

import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { resolve } from 'path';
import { mapTextKind, mapTextTable } from './map_text_calls';
import type { TextProgramsFile } from '../rom/extractors/text_programs';
const data = JSON.parse(readFileSync(resolve(__dirname, '../../data/text_programs.json'), 'utf8')) as TextProgramsFile;

describe('current map text-pointer bridge (A5b4)', () => {
  it('resolves all 59 current maps, plus both source-selected alternate tables', () => {
    const maps = readdirSync(resolve(__dirname, '../../data/maps')).map(name => name.replace(/\.json$/, ''));
    expect(maps).toHaveLength(59); // C1 checkpoint-04: 56 + the three small houses. C1 checkpoint-03: 53 + Vermilion City, its Pokecenter and Mart. C1 checkpoint-02: 49 + the Route 6 set
    // UndergroundPathNorthSouth_TextPointers is `def_text_pointers` with only `text_end` (no texts), so no table is extracted for it.
    const noTextTable = ['UndergroundPathNorthSouth'];
    for (const map of maps.filter(name => !noTextTable.includes(name))) expect(data.textPointers[mapTextTable(map)], map).toBeDefined();
    expect(data.textPointers[mapTextTable('UndergroundPathNorthSouth')]).toBeUndefined();
    for (const map of ['OaksLab', 'ViridianMart']) expect(data.textPointers[mapTextTable(map, true)]).toBeDefined();
  });
  it('pins direct/wrapped Viridian signs, and leaves handlers/script entries unmigrated', () => {
    expect(mapTextKind('ViridianCity', 9, data)).toBe('printText');
    expect(mapTextKind('ViridianCity', 12, data)).toBe('text');
    expect(mapTextKind('ViridianCity', 6, data)).toBeUndefined(); // Fisher's TM-gift handler
    expect(mapTextKind('ViridianPokecenter', 1, data)).toBeUndefined();
    expect(mapTextKind('PalletTown', undefined, data)).toBeUndefined();
  });
});

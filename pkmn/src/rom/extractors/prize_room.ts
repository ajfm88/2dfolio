// PrizeDifferentMenuPtrs and PrizeMonLevels (data/events/prizes.asm).
import { BinaryReader } from '../binary_reader';
import { PRIZE_MENU_POINTERS, PRIZE_MON_LEVELS } from '../rom_offsets';
import { readItemDisplayNames, readItemNames, readMonsterNames } from './text';

export interface PrizePokemon { kind: 'pokemon'; id: number; name: string; price: number; level: number }
export interface PrizeTm { kind: 'tm'; id: number; itemId: string; name: string; price: number }
export interface PrizeRoomData {
  windows: { kind: 'pokemon' | 'tm'; prizes: (PrizePokemon | PrizeTm)[] }[];
  levels: { species: number; level: number }[];
}

function bcd2(rom: BinaryReader, at: number): number {
  const hi = rom.readByte(at), lo = rom.readByte(at + 1);
  const digits = [hi >> 4, hi & 0x0f, lo >> 4, lo & 0x0f];
  if (digits.some(digit => digit > 9)) throw new Error(`Prize Room invalid BCD at $${at.toString(16)}`);
  return digits.reduce((value, digit) => value * 10 + digit, 0);
}

/** Read the three cartridge prize lists, their BCD prices, and the six species levels. */
export function extractPrizeRoom(rom: BinaryReader): PrizeRoomData {
  const internalNames = readItemNames(rom);
  const displayNames = readItemDisplayNames(rom);
  const monsterNames = readMonsterNames(rom);
  const windows: PrizeRoomData['windows'] = [];

  for (let window = 0; window < 3; window++) {
    const row = PRIZE_MENU_POINTERS + window * 4;
    const entries = rom.resolvePointer(0x14, rom.readWord(row));
    const costs = rom.resolvePointer(0x14, rom.readWord(row + 2));
    const ids: number[] = [];
    for (let i = 0; i < 4; i++) {
      const id = rom.readByte(entries + i);
      if (id === 0x50) break;
      ids.push(id);
    }
    if (ids.length !== 3 || rom.readByte(entries + 3) !== 0x50 || rom.readByte(costs + 6) !== 0x50)
      throw new Error(`Prize Room window ${window + 1} has an unexpected list terminator`);

    const prizes = ids.map((id, index) => {
      const price = bcd2(rom, costs + index * 2);
      if (window < 2) {
        const name = monsterNames[id]?.trim();
        if (!name) throw new Error(`Prize Room window ${window + 1}: unknown species $${id.toString(16)}`);
        return { kind: 'pokemon' as const, id, name, price, level: 0 };
      }
      const itemId = id >= 0xc9 && id <= 0xfa
        ? `TM${String(id - 0xc8).padStart(2, '0')}` : internalNames[id];
      const name = itemId && (displayNames[itemId] ?? itemId);
      if (!itemId || !name) throw new Error(`Prize Room TM window: unknown item $${id.toString(16)}`);
      return { kind: 'tm' as const, id, itemId, name, price };
    });
    windows.push({ kind: window < 2 ? 'pokemon' : 'tm', prizes });
  }

  const levels: PrizeRoomData['levels'] = [];
  const seen = new Set<number>();
  for (let i = 0; i < 6; i++) {
    const species = rom.readByte(PRIZE_MON_LEVELS + i * 2);
    const level = rom.readByte(PRIZE_MON_LEVELS + i * 2 + 1);
    if (!monsterNames[species] || level < 1 || level > 100 || seen.has(species))
      throw new Error(`Prize Room invalid species level row ${i + 1}`);
    seen.add(species);
    levels.push({ species, level });
  }
  const levelsBySpecies = new Map(levels.map(row => [row.species, row.level]));
  for (const window of windows.slice(0, 2)) for (const prize of window.prizes) {
    if (prize.kind !== 'pokemon' || !levelsBySpecies.has(prize.id))
      throw new Error(`Prize Room species $${prize.id.toString(16)} has no PrizeMonLevels row`);
    prize.level = levelsBySpecies.get(prize.id)!;
  }
  if (windows[2]?.prizes.some(prize => prize.kind !== 'tm'))
    throw new Error('Prize Room TM window contains a non-TM prize');

  return { windows, levels };
}

// data/items/prices.asm and key_items.asm: NUM_ITEMS = 83, NUM_FLOORS = 14
// (constants/item_constants.asm). home/item_price.asm GetItemPrice reads bcd3;
// engine/items/item_effects.asm IsKeyItem_ reads LSB-first KeyItemFlags.
import type { BinaryReader } from '../binary_reader';
import { readItemNames } from './text';

export const ITEM_PRICES_OFFSET = 0x01 * 0x4000 + 0x0494; // ItemPrices 01:4494
export const KEY_ITEM_FLAGS_OFFSET = 0x03 * 0x4000 + 0x26dd; // KeyItemFlags 03:66dd
const NUM_ITEMS = 83;
const NUM_FLOORS = 14;

export interface ItemAttributesData {
  items: { id: string; price: number; keyItem: boolean }[];
}

function bcd3(bytes: Uint8Array, row: number): number {
  const digits = [...bytes].flatMap(byte => [byte >> 4, byte & 0x0f]);
  if (digits.length !== 6 || digits.some(digit => digit > 9))
    throw new Error(`ItemPrices: invalid BCD row ${row}`);
  return digits.reduce((value, digit) => value * 10 + digit, 0);
}

export function extractItemAttributes(rom: BinaryReader): ItemAttributesData {
  const names = readItemNames(rom);
  const flags = rom.readBytes(KEY_ITEM_FLAGS_OFFSET, Math.ceil(NUM_ITEMS / 8));
  if (flags.length !== 11) throw new Error('KeyItemFlags: truncated table');
  const keyCount = Array.from({ length: NUM_ITEMS }, (_, index) =>
    (flags[index >> 3] >> (index & 7)) & 1).reduce((sum, flag) => sum + flag, 0);
  if (keyCount !== 31) throw new Error(`KeyItemFlags: expected 31 keys, got ${keyCount}`);

  const prices = Array.from({ length: NUM_ITEMS + NUM_FLOORS }, (_, index) =>
    bcd3(rom.readBytes(ITEM_PRICES_OFFSET + index * 3, 3), index + 1));
  if (prices.slice(NUM_ITEMS).some(price => price !== 0))
    throw new Error('ItemPrices: nonzero floor price');

  return { items: prices.slice(0, NUM_ITEMS).map((price, index) => {
    const id = names[index + 1];
    if (!id) throw new Error(`ItemNames: missing item ${index + 1}`);
    return { id, price, keyItem: Boolean((flags[index >> 3] >> (index & 7)) & 1) };
  }) };
}

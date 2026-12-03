import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BinaryReader } from '../binary_reader';
import { extractItemAttributes, ITEM_PRICES_OFFSET, KEY_ITEM_FLAGS_OFFSET, type ItemAttributesData } from '../extractors/item_attributes';

const data = JSON.parse(readFileSync('data/item_attributes.json', 'utf8')) as ItemAttributesData;
const keys = ['TOWN_MAP', 'BICYCLE', 'SURFBOARD', 'SAFARI_BALL', 'POKEDEX',
  'BOULDERBADGE', 'CASCADEBADGE', 'THUNDERBADGE', 'RAINBOWBADGE', 'SOULBADGE',
  'MARSHBADGE', 'VOLCANOBADGE', 'EARTHBADGE', 'OLD_AMBER', 'DOME_FOSSIL',
  'HELIX_FOSSIL', 'SECRET_KEY', 'ITEM_2C', 'BIKE_VOUCHER', 'CARD_KEY',
  'S_S_TICKET', 'GOLD_TEETH', 'COIN_CASE', 'OAKs_PARCEL', 'ITEMFINDER',
  'SILPH_SCOPE', 'POKE_FLUTE', 'LIFT_KEY', 'OLD_ROD', 'GOOD_ROD', 'SUPER_ROD'];

describe('B1 checkpoint-08a committed item attributes', () => {
  it('has 83 ordered names from item_names, 31 exact key flags and matching mirrors', () => {
    const names = Object.keys(JSON.parse(readFileSync('data/item_names.json', 'utf8')) as Record<string, string>);
    expect(data.items).toHaveLength(83);
    expect(data.items.map(item => item.id)).toEqual(names.slice(0, 83));
    expect(data.items.filter(item => item.keyItem).map(item => item.id)).toEqual(keys);
    expect(data.items.find(item => item.id === 'SAFARI_BALL')?.keyItem).toBe(true);
    for (const id of ['HP_UP', 'MOON_STONE']) expect(data.items.find(item => item.id === id)?.keyItem).toBe(false);
    expect(readFileSync('static/item_attributes.json')).toEqual(readFileSync('data/item_attributes.json'));
  });

  it('pins representative prices and all 23 pre-08b ITEM_DEFS outcomes', () => {
    const byId = new Map(data.items.map(item => [item.id, item]));
    for (const [id, price] of Object.entries({ MASTER_BALL: 0, ULTRA_BALL: 1200, POTION: 300,
      ESCAPE_ROPE: 550, HP_UP: 9800, RARE_CANDY: 4800, MOON_STONE: 0,
      NUGGET: 10000, MAX_ELIXER: 0 })) expect(byId.get(id)?.price, id).toBe(price);
    // Frozen outcomes of the 23 rows removed from items.ts by checkpoint-08b.
    const legacy = [
      ['POKE_BALL', 200, false], ['GREAT_BALL', 600, false], ['ULTRA_BALL', 1200, false], ['MASTER_BALL', 0, false],
      ['POTION', 300, false], ['SUPER_POTION', 700, false], ['HYPER_POTION', 1500, false],
      ['MAX_POTION', 2500, false], ['FULL_RESTORE', 3000, false], ['ANTIDOTE', 100, false],
      ['PARALYZE_HEAL', 200, false], ['BURN_HEAL', 250, false], ['ICE_HEAL', 250, false],
      ['AWAKENING', 200, false], ['FULL_HEAL', 600, false], ['REVIVE', 1500, false],
      ['ESCAPE_ROPE', 550, false], ['REPEL', 350, false], ['SUPER_REPEL', 500, false],
      ['MAX_REPEL', 700, false], ['OAKS_PARCEL', 0, true], ['TOWN_MAP', 0, true], ['OLD_AMBER', 0, true],
    ] as const;
    expect(legacy).toHaveLength(23);
    for (const [rawId, price, keyItem] of legacy) {
      const id = rawId === 'PARALYZE_HEAL' ? 'PARLYZ_HEAL' : rawId === 'OAKS_PARCEL' ? 'OAKs_PARCEL' : rawId;
      expect(byId.get(id)?.price, id).toBe(price);
      expect(byId.get(id)?.keyItem, id).toBe(keyItem);
    }
  });
});

describe.skipIf(!process.env.ROM_PATH)('B1 checkpoint-08a ROM attributes', () => {
  const raw = process.env.ROM_PATH ? readFileSync(process.env.ROM_PATH) : Buffer.alloc(0);
  const reader = () => new BinaryReader(Uint8Array.from(raw).buffer);

  it('matches both symbol addresses, key bytes, floor zeros and the committed mirrors', () => {
    const sym = execFileSync('git', ['-C', '../refs/pokeyellow', 'show', 'origin/symbols:pokeyellow.sym'],
      { encoding: 'utf8', windowsHide: true });
    expect(sym).toContain('01:4494 ItemPrices');
    expect(sym).toContain('03:66dd KeyItemFlags');
    expect([...raw.subarray(KEY_ITEM_FLAGS_OFFSET, KEY_ITEM_FLAGS_OFFSET + 11)])
      .toEqual([0xf0, 0x01, 0xf0, 0x4f, 0x00, 0x9f, 0x00, 0xc0, 0xf0, 0x3b, 0x00]);
    expect([...raw.subarray(ITEM_PRICES_OFFSET + 83 * 3, ITEM_PRICES_OFFSET + 97 * 3)])
      .toEqual(Array(42).fill(0));
    expect(extractItemAttributes(reader())).toEqual(data);
  });

  it('rejects invalid BCD, nonzero floor, and either wrong key-bit count', () => {
    const cases: Array<[number, number, string]> = [
      [ITEM_PRICES_OFFSET, 0xa0, 'ItemPrices'],
      [ITEM_PRICES_OFFSET + 83 * 3, 0x01, 'ItemPrices'],
      [KEY_ITEM_FLAGS_OFFSET, 0xe0, 'KeyItemFlags'],
      [KEY_ITEM_FLAGS_OFFSET, 0xf1, 'KeyItemFlags'],
    ];
    for (const [offset, value, error] of cases) {
      const bytes = Uint8Array.from(raw);
      bytes[offset] = value;
      expect(() => extractItemAttributes(new BinaryReader(bytes.buffer))).toThrow(error);
    }
  });
});

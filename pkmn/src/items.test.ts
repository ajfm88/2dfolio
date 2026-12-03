import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Bag, addToInventory, removeFromInventoryAt, BAG_ITEM_CAPACITY, PC_ITEM_CAPACITY,
  CLOSE_MENU_ITEMS, ITEM_USE_ROUTINE, PARTY_MENU_ITEMS,
} from './items';
import {
  getBagSavedMenuItem, getCurrentMenuItem, getListScrollOffset, getSavedListScrollOffset,
  setBagSavedMenuItem, setCurrentMenuItem, setListScrollOffset, setSavedListScrollOffset,
} from './list_state';
import type { ItemStack } from './items';
import { restoreBag } from './save';
import type { SaveData } from './save';
import { isPressed } from './input';
import { drawText } from './menus/menu_render';
import { loadBattleData } from './battle/data';
import { loadGameText } from './text/game_text';

vi.mock('./input', () => ({ isPressed: vi.fn(() => false), isHeld: vi.fn(() => false) }));
vi.mock('./audio', () => ({ playSFX: vi.fn() }));
vi.mock('./menus/menu_render', () => ({ drawText: vi.fn(), drawBox: vi.fn() }));
vi.mock('./renderer', () => ({ fillRect: vi.fn() }));
vi.mock('./menus/party_icons', () => ({ loadPartyIcons: vi.fn(async () => {}), drawPartyIcon: vi.fn() }));
vi.mock('./menus/party_menu', async importOriginal => ({
  ...await importOriginal<typeof import('./menus/party_menu')>(), loadPartyTiles: vi.fn(async () => {}),
}));

beforeAll(async () => { await loadBattleData(); await loadGameText(); });

function full(capacity = BAG_ITEM_CAPACITY): ItemStack[] {
  return [{ id: 'POTION', count: 99 }, ...Array.from({ length: capacity - 1 }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }))];
}

beforeEach(() => { vi.mocked(isPressed).mockReturnValue(false); vi.mocked(drawText).mockClear(); });

describe('AddItemToInventory_ slot order and byte arithmetic', () => {
  it('appends a new item', () => {
    const bag = new Bag();
    expect(bag.add('POTION')).toBe(true);
    expect(bag.items).toEqual([{ id: 'POTION', count: 1 }]);
  });
  it.each([
    [98, 1, [99]], [99, 1, [99, 1]], [50, 60, [99, 11]], [99, 99, [99, 99]],
    // add b is an eight-bit operation, even for an unusual saved quantity.
    [200, 60, [4]],
  ])('%i + %i yields slots %j', (existing, count, expected) => {
    const bag = new Bag();
    bag.items = [{ id: 'POTION', count: existing }];
    expect(bag.add('POTION', count)).toBe(true);
    expect(bag.items.map(item => item.count)).toEqual(expected);
  });
  it.each([BAG_ITEM_CAPACITY, PC_ITEM_CAPACITY])('full capacity %i rejects new/overflowing items without writes', capacity => {
    const items = full(capacity);
    const before = structuredClone(items);
    expect(addToInventory(items, 'ANTIDOTE', 1, capacity)).toBe(false);
    expect(items).toEqual(before);
    expect(addToInventory(items, 'POTION', 1, capacity)).toBe(false);
    expect(items).toEqual(before);
    items[0].count = 98;
    expect(addToInventory(items, 'POTION', 1, capacity)).toBe(true);
    expect(items[0].count).toBe(99);
  });
  it.each([BAG_ITEM_CAPACITY, PC_ITEM_CAPACITY])('capacity %i: later matching slots only receive overflow with room', capacity => {
    const items = full(capacity);
    items[items.length - 1] = { id: 'POTION', count: 50 };
    const before = structuredClone(items);
    expect(addToInventory(items, 'POTION', 1, capacity)).toBe(false);
    expect(items).toEqual(before); // first-overflow quirk
    items.splice(1, 1);
    expect(addToInventory(items, 'POTION', 1, capacity)).toBe(true);
    expect(items[items.length - 1]).toEqual({ id: 'POTION', count: 51 });
    expect(items).toHaveLength(capacity - 1);
  });
});

describe('RemoveItemFromInventory_ and save slots', () => {
  it('decrements the selected slot, removes only that empty slot, and shifts', () => {
    const items = [{ id: 'POTION', count: 99 }, { id: 'POTION', count: 2 }, { id: 'ANTIDOTE', count: 1 }];
    expect(removeFromInventoryAt(items, 1, 1)).toBe(true);
    expect(items[1].count).toBe(1);
    expect(removeFromInventoryAt(items, 1, 1)).toBe(true);
    expect(items).toEqual([{ id: 'POTION', count: 99 }, { id: 'ANTIDOTE', count: 1 }]);
  });
  it('RemoveItemByID takes only the first matching slot', () => {
    const bag = new Bag();
    bag.items = [{ id: 'POTION', count: 1 }, { id: 'POTION', count: 50 }];
    expect(bag.remove('POTION')).toBe(true);
    expect(bag.items).toEqual([{ id: 'POTION', count: 50 }]);
    expect(bag.removeAt(0, 51)).toBe(false);
    expect(bag.items[0].count).toBe(50);
  });
  it('zeroes the shared list cursors only when the removed quantity empties the slot', () => {
    setListScrollOffset(3);
    setCurrentMenuItem(1);
    setBagSavedMenuItem(2);
    setSavedListScrollOffset(4);
    const items = [{ id: 'POTION', count: 2 }, { id: 'ANTIDOTE', count: 1 }];
    expect(removeFromInventoryAt(items, 0, 1)).toBe(true);
    expect(getListScrollOffset()).toBe(3);
    expect(getCurrentMenuItem()).toBe(1);
    expect(getBagSavedMenuItem()).toBe(2);
    expect(getSavedListScrollOffset()).toBe(4);
    expect(removeFromInventoryAt(items, 0, 1)).toBe(true);
    expect(items).toEqual([{ id: 'ANTIDOTE', count: 1 }]);
    expect(getListScrollOffset()).toBe(0);
    expect(getCurrentMenuItem()).toBe(0);
    expect(getBagSavedMenuItem()).toBe(0);
    expect(getSavedListScrollOffset()).toBe(0);
    setListScrollOffset(5);
    const parcel = new Bag();
    parcel.items = [{ id: 'OAKS_PARCEL', count: 1 }];
    expect(parcel.remove('OAKS_PARCEL')).toBe(true);
    expect(getListScrollOffset()).toBe(0);
  });
  it('restores all saved slots verbatim, without aliasing or GiveItem merging', () => {
    const saved = { bag: full() } as SaveData;
    saved.bag[19] = { id: 'POTION', count: 1 };
    const bag = restoreBag(saved);
    expect(bag.items).toEqual(saved.bag);
    expect(bag.items[0]).not.toBe(saved.bag[0]);
  });
});

describe('inventory callers through menu input', () => {
  it('names the use routines for the items defined today', () => {
    expect(ITEM_USE_ROUTINE.POKE_BALL).toBe('ItemUseBall');
    expect(ITEM_USE_ROUTINE.TOWN_MAP).toBe('ItemUseTownMap');
    expect(ITEM_USE_ROUTINE.OAKS_PARCEL).toBe('ItemUseOaksParcel');
    expect(ITEM_USE_ROUTINE.POTION).toBe('ItemUseMedicine');
    expect(ITEM_USE_ROUTINE.ESCAPE_ROPE).toBe('ItemUseEscapeRope');
    expect(PARTY_MENU_ITEMS.has('POTION')).toBe(true);
    expect(PARTY_MENU_ITEMS.has('POKE_BALL')).toBe(false);
    expect(CLOSE_MENU_ITEMS.has('ESCAPE_ROPE')).toBe(true);
  });
});

describe('item display names come from the extracted ROM names', () => {
  it('all machine names, prices, and item rules match the extracted tables and pret ranges', async () => {
    const { getAllItemIds, getItemName, getItemPrice, isKeyItem } = await import('./items');
    const { cannotToss } = await import('./menus/toss_item');
    const machineData = (await import('../data/machine_data.json')).default;
    const ids = getAllItemIds();
    const machines = ids.filter(id => /^(?:HM|TM)\d{2}$/.test(id));
    expect(machines).toEqual([
      ...Array.from({ length: 5 }, (_, i) => `HM${String(i + 1).padStart(2, '0')}`),
      ...Array.from({ length: 50 }, (_, i) => `TM${String(i + 1).padStart(2, '0')}`),
    ]);
    for (const id of machines) {
      expect(getItemName(id)).toBe(id);
      if (id.startsWith('HM')) {
        expect(getItemPrice(id), id).toBe(0);
        expect(isKeyItem(id), id).toBe(true);
        expect(cannotToss(id), id).toBe(true);
      } else {
        const number = Number(id.slice(2));
        expect(getItemPrice(id), id).toBe(machineData.prices[number - 1] * 1000);
        expect(isKeyItem(id), id).toBe(false);
        expect(cannotToss(id), id).toBe(false);
      }
    }
    expect(getItemPrice('TM01')).toBe(machineData.prices[0] * 1000);
    expect(getItemPrice('TM34')).toBe(2000);
    expect(getItemPrice('TM50')).toBe(machineData.prices[49] * 1000);
    for (const id of ['HM00', 'HM06', 'TM00', 'TM51', 'TM1', 'tm01', 'TM01_EXTRA']) {
      expect(getItemPrice(id), id).toBe(0);
      expect(isKeyItem(id), id).toBe(false);
      expect(cannotToss(id), id).toBe(false);
      expect(getItemName(id), id).toBe(id.replace(/_/g, ' '));
    }
    expect(isKeyItem('OLD_AMBER')).toBe(true);
  });
  it('every ordinary runtime item id has a ROM name, including the two renamed constants', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const { initItemNames, getItemName, getAllItemIds } = await import('./items');
    const names: Record<string, string> = JSON.parse(readFileSync(resolve(__dirname, '../data/item_names.json'), 'utf8'));
    initItemNames(names);
    expect(getItemName('PARALYZE_HEAL')).toBe('PARLYZ HEAL'); // 11 chars: fits the Mart list
    expect(getItemName('OAKS_PARCEL')).toBe("OAK's PARCEL");
    const rom = new Set(Object.values(names));
    for (const id of getAllItemIds().filter(id => !/^(?:HM|TM)\d{2}$/.test(id))) {
      expect(rom.has(getItemName(id)), id).toBe(true);
    }
  });
});

describe('cartridge item attributes at runtime (B1 checkpoint-08b)', () => {
  it('uses every one of the 83 ordered rows and retains the 55 machine rules', async () => {
    const { getAllItemIds, getItemPrice, isKeyItem } = await import('./items');
    const rows = (await import('../data/item_attributes.json')).default.items;
    const runtime = (id: string) => id === 'PARLYZ_HEAL' ? 'PARALYZE_HEAL' : id === 'OAKs_PARCEL' ? 'OAKS_PARCEL' : id;
    const ids = getAllItemIds();
    expect(ids).toHaveLength(138);
    expect(new Set(ids).size).toBe(138);
    expect(ids.slice(0, 83)).toEqual(rows.map(row => runtime(row.id)));
    for (const row of rows) {
      expect(getItemPrice(runtime(row.id)), row.id).toBe(row.price);
      expect(isKeyItem(runtime(row.id)), row.id).toBe(row.keyItem);
    }
    expect(ids.slice(83, 88)).toEqual(['HM01', 'HM02', 'HM03', 'HM04', 'HM05']);
    expect(ids.slice(88)).toEqual(Array.from({ length: 50 }, (_, i) => `TM${String(i + 1).padStart(2, '0')}`));
  });

  it('keeps the four field balls and the old prices while exposing fossil and vitamin attributes', async () => {
    const { getItemPrice, isBall, isKeyItem, ITEM_USE_ROUTINE } = await import('./items');
    const balls = Object.entries(ITEM_USE_ROUTINE).filter(([, routine]) => routine === 'ItemUseBall').map(([id]) => id);
    expect(balls).toEqual(['MASTER_BALL', 'ULTRA_BALL', 'GREAT_BALL', 'POKE_BALL']);
    for (const id of balls) expect(isBall(id)).toBe(true);
    expect(isBall('SAFARI_BALL')).toBe(false);
    expect(isKeyItem('SAFARI_BALL')).toBe(true);
    for (const id of ['DOME_FOSSIL', 'HELIX_FOSSIL', 'OLD_AMBER']) expect(isKeyItem(id)).toBe(true);
    expect(getItemPrice('HP_UP')).toBe(9800);
    expect(getItemPrice('RARE_CANDY')).toBe(4800);
    expect(getItemPrice('POTION')).toBe(300);
    expect(isKeyItem('TOWN_MAP')).toBe(true);
    expect(isKeyItem('OAKS_PARCEL')).toBe(true);
    expect(getItemPrice('NO_ITEM')).toBe(0);
    expect(isKeyItem('NO_ITEM')).toBe(false);
  });

  it('debug derives its options from the complete item list', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const source = readFileSync(resolve(__dirname, 'debug.ts'), 'utf8');
    // The user asked to drop the eight badges from the debug list (2026-12-01): they are never bag items.
    expect(source).toContain("for (const id of getAllItemIds().filter(id => !id.endsWith('BADGE')))");
    expect(source).not.toMatch(/const extras\s*=/);
    const { getAllItemIds } = await import('./items');
    const listed = getAllItemIds().filter(id => !id.endsWith('BADGE'));
    expect(getAllItemIds().length - listed.length).toBe(8);
    expect(listed).toContain('HP_UP');
    expect(listed).toContain('HELIX_FOSSIL');
  });
});

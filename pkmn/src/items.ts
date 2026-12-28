// Simple item inventory system

import { resetListStateForEmptySlot } from './list_state';
import machineData from '../data/machine_data.json';
import itemAttributes from '../data/item_attributes.json';
import type { ItemAttributesData } from './rom/extractors/item_attributes';

export interface ItemStack {
  id: string;
  count: number;
}

const ITEM_ATTRIBUTES = (itemAttributes as ItemAttributesData).items;
const ATTRIBUTES_BY_ID = new Map(ITEM_ATTRIBUTES.map(row => [row.id, row]));

// constants/item_constants.asm: HM01–HM05 precede TM01–TM50.
// GetMachinePrice reads each TM's price in thousands (engine/items/tm_prices.asm).
const HM_COUNT = machineData.moves.length - machineData.prices.length;
const TM_COUNT = machineData.prices.length;

export function parseMachineId(id: string): { kind: 'HM' | 'TM'; number: number } | null {
  const match = /^(HM|TM)(\d{2})$/.exec(id);
  if (!match) return null;
  const kind = match[1] as 'HM' | 'TM';
  const number = Number(match[2]);
  return number >= 1 && number <= (kind === 'HM' ? HM_COUNT : TM_COUNT)
    ? { kind, number }
    : null;
}

/** TMToMove indexes TechnicalMachines with TMs first, then HMs. */
export function machineMove(id: string): number | null {
  const machine = parseMachineId(id);
  return machine ? machineData.moves[(machine.kind === 'TM' ? 0 : TM_COUNT) + machine.number - 1] : null;
}

const MACHINE_IDS = [
  ...Array.from({ length: HM_COUNT }, (_, i) => `HM${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: TM_COUNT }, (_, i) => `TM${String(i + 1).padStart(2, '0')}`),
];

// Dynamic item display names — loaded from ROM or static data at startup
let itemDisplayNames: Record<string, string> = {};

/** Initialize item display names (called during startup after data loads). */
export function initItemNames(names: Record<string, string>): void {
  itemDisplayNames = names;
}

export function getAllItemIds(): string[] {
  return [...ITEM_ATTRIBUTES.map(row => RUNTIME_ITEM_KEYS[row.id] ?? row.id), ...MACHINE_IDS];
}

// Runtime ids that differ from pret's constants, which key the extracted names
// (constants/item_constants.asm: PARLYZ_HEAL, OAKs_PARCEL).
const PRET_ITEM_KEYS: Record<string, string> = { PARALYZE_HEAL: 'PARLYZ_HEAL', OAKS_PARCEL: 'OAKs_PARCEL' };
const RUNTIME_ITEM_KEYS: Record<string, string> = Object.fromEntries(
  Object.entries(PRET_ITEM_KEYS).map(([runtime, pret]) => [pret, runtime]));

export function getItemName(id: string): string {
  if (parseMachineId(id)) return id; // GetMachineName prints the prefix and two digits.
  return itemDisplayNames[PRET_ITEM_KEYS[id] ?? id] ?? id.replace(/_/g, " ");
}

export function getItemPrice(id: string): number {
  const machine = parseMachineId(id);
  if (machine) return machine.kind === 'TM' ? machineData.prices[machine.number - 1] * 1000 : 0;
  return ATTRIBUTES_BY_ID.get(PRET_ITEM_KEYS[id] ?? id)?.price ?? 0;
}

export function isBall(id: string): boolean {
  return ITEM_USE_ROUTINE[id] === 'ItemUseBall';
}

export function isKeyItem(id: string): boolean {
  const machine = parseMachineId(id);
  if (machine) return machine.kind === 'HM';
  return ATTRIBUTES_BY_ID.get(PRET_ITEM_KEYS[id] ?? id)?.keyItem ?? false;
}

/** UsableItems_PartyMenu (data/items/use_party.asm), for items that exist here. */
export const PARTY_MENU_ITEMS = new Set([
  'ANTIDOTE', 'BURN_HEAL', 'ICE_HEAL', 'AWAKENING', 'PARALYZE_HEAL', 'FULL_RESTORE',
  'MAX_POTION', 'HYPER_POTION', 'SUPER_POTION', 'POTION', 'FULL_HEAL', 'REVIVE',
  'FRESH_WATER', 'SODA_POP', 'LEMONADE',
  'HP_UP', 'PROTEIN', 'IRON', 'CARBOS', 'CALCIUM', 'RARE_CANDY',
  'PP_UP', 'ETHER', 'MAX_ETHER', 'ELIXER', 'MAX_ELIXER',
  'MOON_STONE', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE',
]);

/** UsableItems_CloseMenu (data/items/use_overworld.asm). Escape Rope is the one sold later. */
export const CLOSE_MENU_ITEMS = new Set([
  'ESCAPE_ROPE', 'ITEMFINDER', 'POKE_FLUTE', 'OLD_ROD', 'GOOD_ROD', 'SUPER_ROD',
]);

/**
 * ItemUsePtrTable routine names for the items defined today.
 * OAK'S PARCEL is ItemUseOaksParcel, which jumps to ItemUseNotYoursToUse.
 */
export const ITEM_USE_ROUTINE: Record<string, string> = {
  MASTER_BALL: 'ItemUseBall',
  ULTRA_BALL: 'ItemUseBall',
  GREAT_BALL: 'ItemUseBall',
  POKE_BALL: 'ItemUseBall',
  TOWN_MAP: 'ItemUseTownMap',
  POTION: 'ItemUseMedicine',
  SUPER_POTION: 'ItemUseMedicine',
  HYPER_POTION: 'ItemUseMedicine',
  MAX_POTION: 'ItemUseMedicine',
  FULL_RESTORE: 'ItemUseMedicine',
  ANTIDOTE: 'ItemUseMedicine',
  PARALYZE_HEAL: 'ItemUseMedicine',
  BURN_HEAL: 'ItemUseMedicine',
  ICE_HEAL: 'ItemUseMedicine',
  AWAKENING: 'ItemUseMedicine',
  FULL_HEAL: 'ItemUseMedicine',
  REVIVE: 'ItemUseMedicine',
  FRESH_WATER: 'ItemUseMedicine', SODA_POP: 'ItemUseMedicine', LEMONADE: 'ItemUseMedicine',
  ESCAPE_ROPE: 'ItemUseEscapeRope',
  REPEL: 'ItemUseRepel',
  SUPER_REPEL: 'ItemUseSuperRepel',
  MAX_REPEL: 'ItemUseMaxRepel',
  OAKS_PARCEL: 'ItemUseOaksParcel',
  HP_UP: 'ItemUseVitamin', PROTEIN: 'ItemUseVitamin', IRON: 'ItemUseVitamin',
  CARBOS: 'ItemUseVitamin', CALCIUM: 'ItemUseVitamin',
  RARE_CANDY: 'ItemUseVitamin',
  ETHER: 'ItemUsePPRestore', MAX_ETHER: 'ItemUsePPRestore',
  ELIXER: 'ItemUsePPRestore', MAX_ELIXER: 'ItemUsePPRestore',
  MOON_STONE: 'ItemUseEvoStone', FIRE_STONE: 'ItemUseEvoStone',
  THUNDER_STONE: 'ItemUseEvoStone', WATER_STONE: 'ItemUseEvoStone',
  LEAF_STONE: 'ItemUseEvoStone',
  POKE_DOLL: 'UnusableItem', X_ACCURACY: 'UnusableItem', GUARD_SPEC: 'UnusableItem',
  DIRE_HIT: 'UnusableItem', X_ATTACK: 'UnusableItem', X_DEFEND: 'UnusableItem',
  X_SPEED: 'UnusableItem', X_SPECIAL: 'UnusableItem',
  THUNDERBADGE: 'UnusableItem', RAINBOWBADGE: 'UnusableItem', SOULBADGE: 'UnusableItem',
  MARSHBADGE: 'UnusableItem', VOLCANOBADGE: 'UnusableItem', EARTHBADGE: 'UnusableItem',
  OLD_AMBER: 'UnusableItem', DOME_FOSSIL: 'UnusableItem', HELIX_FOSSIL: 'UnusableItem',
  SECRET_KEY: 'UnusableItem', ITEM_2C: 'UnusableItem', BIKE_VOUCHER: 'UnusableItem',
  NUGGET: 'UnusableItem', ITEM_32: 'UnusableItem', COIN: 'UnusableItem',
  S_S_TICKET: 'UnusableItem', GOLD_TEETH: 'UnusableItem', SILPH_SCOPE: 'UnusableItem',
  LIFT_KEY: 'UnusableItem', EXP_ALL: 'UnusableItem',
  CARD_KEY: 'ItemUseCardKey',
};

// Assembly: constants/menu_constants.asm
export const BAG_ITEM_CAPACITY = 20;
export const PC_ITEM_CAPACITY = 50;

/** AddItemToInventory_ (engine/items/inventory.asm): scan in slot order, splitting
 * at 99 only when a new slot is available. A full inventory fails at its FIRST
 * overflowing matching stack, even if a later stack has room. */
export function addToInventory(
  items: ItemStack[],
  id: string,
  count: number,
  capacity: number
): boolean {
  const room = items.length < capacity;
  let remaining = count;
  for (const item of items) {
    if (item.id !== id) continue;
    const sum = (item.count + remaining) & 0xff;
    if (sum < 100) {
      item.count = sum;
      return true;
    }
    // No writes have happened if room is false, so failure is atomic.
    if (!room) return false;
    item.count = 99;
    remaining = sum - 99;
  }
  if (!room) return false;
  items.push({ id, count: remaining });
  return true;
}

/** RemoveItemFromInventory_ (engine/items/inventory.asm): subtract from the
 * selected slot; remove just that slot at zero and shift later slots up. */
export function removeFromInventoryAt(items: ItemStack[], index: number, count: number): boolean {
  const item = items[index];
  if (!item || count < 0 || item.count < count) return false;
  item.count -= count;
  if (item.count === 0) {
    items.splice(index, 1);
    // A partial removal changes none of the list cursors.
    resetListStateForEmptySlot();
  }
  return true;
}

/** Remove items from an inventory array. Returns false if insufficient. */
export function removeFromInventory(
  items: ItemStack[],
  id: string,
  count: number
): boolean {
  return removeFromInventoryAt(items, items.findIndex(i => i.id === id), count);
}

/** The player's bag. */
export class Bag {
  items: ItemStack[] = [];

  add(id: string, count = 1): boolean {
    return addToInventory(this.items, id, count, BAG_ITEM_CAPACITY);
  }

  remove(id: string, count = 1): boolean {
    // RemoveItemByID (engine/menus/pc.asm): the first matching slot only.
    return removeFromInventory(this.items, id, count);
  }

  removeAt(index: number, count = 1): boolean {
    return removeFromInventoryAt(this.items, index, count);
  }

  getCount(id: string): number {
    return this.items.find((i) => i.id === id)?.count ?? 0;
  }

  getBalls(): ItemStack[] {
    return this.items.filter((i) => isBall(i.id));
  }

}

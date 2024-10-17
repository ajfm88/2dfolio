/**
 * Singleton of data tables loaded from the decomp.
 *
 * Each scene that consumes these tables (typically OverworldScene) loads them
 * in its `preload`, then calls the `loadXxx()` from its `create`
 * or `afterMapLoad`. Once loaded, the `getXxx()` are synchronous.
 *
 * Source of the JSON: `public/decomp/em/` produced by the `extract-*.mjs`.
 */

import { reverseDecompConstant } from './decomp-constants';

// ----- Text tables (text-tables.json) -----
export interface TextTables {
  species: Record<string, string>;
  moves: Record<string, string>;
  trainer_classes: Record<string, string>;
  natures: Record<string, string>;
  item_descriptions: Record<string, string>;
  move_descriptions: Record<string, string>;
  ability_descriptions: Record<string, string>;
}
let textTables: TextTables | null = null;
export function loadTextTables(t: TextTables): void { textTables = t; }
export function getSpeciesName(species: string): string {
  return textTables?.species[species] ?? species.replace(/^SPECIES_/, '');
}
export function getMoveDisplayName(move: string): string {
  return textTables?.moves[move] ?? move.replace(/^MOVE_/, '');
}
// getTrainerClassNameFr REMOVED (batch C1): the trainer class now goes through the
// 1:1 GetTrainerClassNameFromId (pokemon.ts) → _gTrainerClassName (international_string_util.ts),
// which resolves the class name by its id.
export function getNatureDisplayName(nature: string): string {
  return textTables?.natures[nature] ?? nature.replace(/^NATURE_/, '');
}
export function getItemDescriptionText(label: string): string {
  if (!textTables) return '';
  // 1st attempt: direct hit (= label already in clean form "PokeBall").
  const direct = textTables.item_descriptions[label];
  if (direct) return direct;
  // 2nd attempt: strip the `s` prefix + the `Desc` suffix of the decomp symbol
  // (= "sPokeBallDesc" → "PokeBall"). 1:1 decomp convention, src/data/items.h.
  if (label.startsWith('s') && label.endsWith('Desc')) {
    const cleaned = label.slice(1, -4);
    const stripped = textTables.item_descriptions[cleaned];
    if (stripped) return stripped;
  }
  return '';
}

// ----- Items (items.json) -----
export interface ItemDef {
  name: string;
  price: number;
  pocket: string;
  type?: string;
  descriptionLabel?: string;
  battleUsage?: string;
  holdEffect?: string;
  holdEffectParam?: number;
  /** 1:1 decomp `gItems[id].importance` (item.c:910). 1 for KEY ITEMS and
   *  HM (= never discardable, never displayed with a quantity). 0 (absent) = default. */
  importance?: number;
  /** 1:1 decomp `gItems[id].registrability`. true = item assignable to the
   *  SELECT shortcut (Bike, Bag Pyramid…). */
  registrability?: boolean;
  /** 1:1 decomp `gItems[id].fieldUseFunc` (item.h struct Item). Name of the
   *  handler called when the user presses A on the item from the bag in the field
   *  (e.g. "ItemUseOutOfBattle_Medicine"). null/undefined = the item has no
   *  field use. */
  fieldUseFunc?: string;
  /** 1:1 decomp `gItems[id].battleUseFunc`. */
  battleUseFunc?: string;
  /** 1:1 decomp `gItems[id].secondaryId`. Sub-ID to tell apart the variants
   *  of one same handler (Mach Bike/Acro Bike, super/max repel, ...). */
  secondaryId?: string;
}
let itemsTable: Record<string, ItemDef> | null = null;
export function loadItemsTable(t: Record<string, ItemDef>): void {
  itemsTable = t;
  // Phase 1.4 J: exposed via globalThis for the battle-string-decoder reverse cache.
  (globalThis as Record<string, unknown>).gameDataItems = t;
}
export function getItem(itemId: string): ItemDef | undefined {
  return itemsTable?.[itemId];
}
/** 1:1 decomp `GetPocketByItemId(u16 itemId)` (item.c): itemId → POCKET_* enum
 *  (1-based, item.h:5-10). POCKET_NONE=0, ITEMS=1, POKE_BALLS=2, TM_HM=3, BERRIES=4,
 *  KEY_ITEMS=5. Single source for ScrCmd_checkitemtype (parsed + byte-VM). */
export function GetPocketByItemId(itemId: number): number {
  const itemKey = reverseDecompConstant(itemId, 'ITEM_');
  if (!itemKey) return 0;
  switch (getItem(itemKey)?.pocket) {
    case 'POCKET_ITEMS': return 1;
    case 'POCKET_POKE_BALLS': return 2;
    case 'POCKET_TM_HM': return 3;
    case 'POCKET_BERRIES': return 4;
    case 'POCKET_KEY_ITEMS': return 5;
    default: return 0;
  }
}
/** Returns all the itemKeys known to the game (= keys of items.json).
 *  Skips ITEM_NONE (= decomp placeholder) and ITEM_B_USE_* (= virtual items
 *  battle-only, not inventory). Useful for `?nointro` visual testing. */
export function getAllItemKeys(): string[] {
  if (!itemsTable) return [];
  return Object.keys(itemsTable).filter(k =>
    k !== 'ITEM_NONE' && !k.startsWith('ITEM_B_USE'));
}
export function getItemName(itemId: string): string {
  return itemsTable?.[itemId]?.name ?? itemId.replace(/^ITEM_/, '');
}

// ----- Trainers (trainer-parties.json) -----
export interface TrainerDef {
  trainerClass: string;
  trainerPic: string;
  name: string;             // proper name of the trainer (ex. "SAWYER")
  doubleBattle: boolean;
  encounterMusic: string;
  aiFlags: string[];
  items: string[];
  partyType: string | null; // "NoItemDefaultMoves" | etc.
  party: Array<{
    iv: number;
    level: number;
    species: string;
    heldItem?: string;
    moves?: string[];
  }>;
}
let trainersTable: Record<string, TrainerDef> | null = null;
export function loadTrainersTable(t: Record<string, TrainerDef>): void { trainersTable = t; }
export function getTrainer(trainerId: string): TrainerDef | undefined {
  return trainersTable?.[trainerId];
}
// getTrainerNameFr REMOVED (batch C1): the trainer name now goes through the 1:1
// GetTrainerNameFromId (pokemon.ts) = gTrainers[id].trainerName.

// ----- Wild encounters (wild-encounters.json) -----
export interface WildEncounterMon {
  min_level: number;
  max_level: number;
  species: string;
}
export interface MapWildEncounters {
  land?: { encounter_rate: number; mons: WildEncounterMon[] };
  water?: { encounter_rate: number; mons: WildEncounterMon[] };
  rock_smash?: { encounter_rate: number; mons: WildEncounterMon[] };
  fishing?: { encounter_rate: number; mons: WildEncounterMon[] };
}
let wildEncountersTable: { byMap: Record<string, MapWildEncounters>; encounter_rates: Record<string, number[]> } | null = null;
export function loadWildEncountersTable(t: typeof wildEncountersTable): void { wildEncountersTable = t; }
export function getWildEncounters(mapId: string): MapWildEncounters | undefined {
  return wildEncountersTable?.byMap[mapId];
}
export function getEncounterRates(type: 'land' | 'water' | 'rock_smash' | 'fishing'): number[] {
  return wildEncountersTable?.encounter_rates[`${type}_mons`] ?? [];
}

// ----- Metatile labels (metatile-labels.json) -----
let metatileLabels: Record<string, number> | null = null;
export function loadMetatileLabels(t: Record<string, number>): void { metatileLabels = t; }
export function getMetatileId(label: string): number | undefined {
  return metatileLabels?.[label];
}

// ----- Constants (constants.json) -----
export interface ConstantsTable {
  species: Record<string, number>;
  moves: Record<string, number>;
  items: Record<string, number>;
  abilities: Record<string, number>;
  natures: Record<string, number>;
}
let constants: ConstantsTable | null = null;
export function loadConstantsTable(t: ConstantsTable): void { constants = t; }
/** Idempotence for the screens that must guarantee their data dependency
 *  (e.g. bag opened via a scene path that did not run afterMapLoad). */
export function isConstantsLoaded(): boolean { return constants !== null; }
export function getSpeciesId(enumName: string): number { return constants?.species[enumName] ?? 0; }
export function getMoveId(enumName: string): number { return constants?.moves[enumName] ?? 0; }
export function getItemId(enumName: string): number { return constants?.items[enumName] ?? 0; }
// Bridge with 1:1 semantics for the decomp indexing `gItems[itemId]` (numeric) to
// our itemKey-string model: inverse of `constants.items` (itemKey→id).
// Lazy reverse Map, invalidated if `constants` is reloaded (loaded 1× in
// practice). id collision → the 1st key wins (ITEM_NONE=0 included). Serves
// CopyItemName/GetItemNameFromPocket/PrintItemDescription (bag, shop, PC…).
let _itemKeyById: Map<number, string> | null = null;
let _itemKeyByIdSrc: ConstantsTable | null = null;
export function getItemKeyById(id: number): string {
  if (!constants) return `ITEM_${id}`;
  if (_itemKeyById === null || _itemKeyByIdSrc !== constants) {
    _itemKeyById = new Map<number, string>();
    for (const k of Object.keys(constants.items)) {
      const v = constants.items[k];
      if (!_itemKeyById.has(v)) _itemKeyById.set(v, k);
    }
    _itemKeyByIdSrc = constants;
  }
  return _itemKeyById.get(id) ?? `ITEM_${id}`;
}
export function getAbilityId(enumName: string): number { return constants?.abilities[enumName] ?? 0; }
export function getNatureId(enumName: string): number { return constants?.natures[enumName] ?? 0; }

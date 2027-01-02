// The cartridge's toggleable objects (V5c checkpoint-03a/03b, note 93 §12, §16). Live since checkpoint-03b.
// engine/overworld/toggleable_objects.asm, data/maps/toggleable_objects.asm, constants/toggle_constants.asm.
import type { ToggleableObjectsData } from '../rom/extractors/toggleable_objects';

/** constants/toggle_constants.asm: the TOGGLE_* indexes of the rows today's maps own and scripts name. */
export const TOGGLE = {
  PALLET_TOWN_OAK: 0x00,
  LYING_OLD_MAN: 0x01,
  OLD_MAN_1: 0x02,
  OLD_MAN_2: 0x03,
  MUSEUM_GUY: 0x04,
  GYM_GUY: 0x05,
  CERULEAN_RIVAL: 0x06,
  CERULEAN_ROCKET: 0x07,
  CERULEAN_GUARD_1: 0x08,
  CERULEAN_CAVE_GUY: 0x09,
  CERULEAN_GUARD_2: 0x0a,
  POKEMON_TOWER_2F_RIVAL: 0x39,
  POKEMON_TOWER_3F_ITEM: 0x3a,
  POKEMON_TOWER_4F_ITEM_1: 0x3b,
  POKEMON_TOWER_4F_ITEM_2: 0x3c,
  POKEMON_TOWER_4F_ITEM_3: 0x3d,
  POKEMON_TOWER_5F_ITEM: 0x3e,
  POKEMON_TOWER_6F_ITEM_1: 0x3f,
  POKEMON_TOWER_6F_ITEM_2: 0x40,
  POKEMON_TOWER_7F_JESSIE: 0x41,
  POKEMON_TOWER_7F_JAMES: 0x42,
  POKEMON_TOWER_7F_MR_FUJI: 0x43,
  MR_FUJIS_HOUSE_MR_FUJI: 0x44,
  GAME_CORNER_ROCKET: 0x46,
  WARDENS_HOUSE_ITEM: 0x47,
  SILPH_CO_1F_RECEPTIONIST: 0x4c,
  SILPH_CO_11F_1: 0xbb,
  SILPH_CO_11F_JAMES: 0xbc,
  SILPH_CO_11F_2: 0xbd,
  SILPH_CO_11F_JESSIE: 0xbe,
  FIGHTING_DOJO_GIFT_1: 0x4a,
  FIGHTING_DOJO_GIFT_2: 0x4b,
  SILPH_CO_7F_RIVAL: 0xab,
  CELADON_MANSION_EEVEE_GIFT: 0x45,
  SS_ANNE_2F_RIVAL: 0x73,
  ROUTE_12_SNORLAX: 0x1e,
  ROUTE_15_ITEM: 0x21,
  ROUTE_16_SNORLAX: 0x22,
  ROUTE_22_RIVAL_1: 0x23,
  ROUTE_22_RIVAL_2: 0x24,
  NUGGET_BRIDGE_GUY: 0x25,
  ROUTE_24_ITEM: 0x26,
  ROUTE_25_ITEM: 0x27,
  BILL_POKEMON: 0x61,
  BILL_1: 0x62,
  BILL_2: 0x63,
  DAISY_SITTING: 0x28,
  DAISY_WALKING: 0x29,
  TOWN_MAP: 0x2a,
  OAKS_LAB_RIVAL: 0x2b,
  STARTER_BALL_1: 0x2c,
  OAKS_LAB_OAK_1: 0x2d,
  POKEDEX_1: 0x2e,
  POKEDEX_2: 0x2f,
  OAKS_LAB_OAK_2: 0x30,
  VIRIDIAN_GYM_GIOVANNI: 0x31,
  VIRIDIAN_GYM_ITEM: 0x32,
  OLD_AMBER: 0x33,
  CERULEAN_BULBASAUR: 0x34,
  MT_MOON_B2F_JESSIE: 0x6d,
  MT_MOON_B2F_JAMES: 0x6e,
  MT_MOON_B2F_FOSSIL_1: 0x6f,
  MT_MOON_B2F_FOSSIL_2: 0x70,
  ROCKET_HIDEOUT_B4F_GIOVANNI: 0x85,
  ROCKET_HIDEOUT_B4F_JAMES: 0x86,
  ROCKET_HIDEOUT_B4F_JESSIE: 0x87,
  ROCKET_HIDEOUT_B4F_ITEM_1: 0x88,
  ROCKET_HIDEOUT_B4F_ITEM_2: 0x89,
  ROCKET_HIDEOUT_B4F_ITEM_3: 0x8a,
  ROCKET_HIDEOUT_B4F_ITEM_4: 0x8b,
  ROCKET_HIDEOUT_B4F_ITEM_5: 0x8c,
  SAFARI_ZONE_EAST_ITEM_1: 0xc8,
  SAFARI_ZONE_EAST_ITEM_2: 0xc9,
  SAFARI_ZONE_EAST_ITEM_3: 0xca,
  SAFARI_ZONE_EAST_ITEM_4: 0xcb,
  SAFARI_ZONE_NORTH_ITEM_1: 0xcc,
  SAFARI_ZONE_NORTH_ITEM_2: 0xcd,
  SAFARI_ZONE_WEST_ITEM_1: 0xce,
  SAFARI_ZONE_WEST_ITEM_2: 0xcf,
  SAFARI_ZONE_WEST_ITEM_3: 0xd0,
  SAFARI_ZONE_WEST_ITEM_4: 0xd1,
  SAFARI_ZONE_CENTER_ITEM: 0xd2,
  // H1 checkpoint-02a: the five Seafoam floors' boulders and ARTICUNO (constants/toggle_constants.asm, $DF-$EB).
  SEAFOAM_ISLANDS_1F_BOULDER_1: 0xdf,
  SEAFOAM_ISLANDS_1F_BOULDER_2: 0xe0,
  SEAFOAM_ISLANDS_B1F_BOULDER_1: 0xe1,
  SEAFOAM_ISLANDS_B1F_BOULDER_2: 0xe2,
  SEAFOAM_ISLANDS_B2F_BOULDER_1: 0xe3,
  SEAFOAM_ISLANDS_B2F_BOULDER_2: 0xe4,
  SEAFOAM_ISLANDS_B3F_BOULDER_1: 0xe5,
  SEAFOAM_ISLANDS_B3F_BOULDER_2: 0xe6,
  SEAFOAM_ISLANDS_B3F_BOULDER_3: 0xe7,
  SEAFOAM_ISLANDS_B3F_BOULDER_4: 0xe8,
  SEAFOAM_ISLANDS_B4F_BOULDER_1: 0xe9,
  SEAFOAM_ISLANDS_B4F_BOULDER_2: 0xea,
  ARTICUNO: 0xeb,
  // I1 checkpoint-04b: MOLTRES on 2F (constants/toggle_constants.asm:178, marked X: no script names it; wToggleableObjectList does).
  MOLTRES: 0x5b,
  VICTORY_ROAD_2F_BOULDER: 0x60,
  VICTORY_ROAD_3F_BOULDER: 0x7c,
  // I2 checkpoint-02: OAK in ChampionsRoom, hidden until the scene shows him (constants/toggle_constants.asm:378).
  CHAMPIONS_ROOM_OAK: 0xde,
} as const;

/** wToggleableObjectFlags: `flag_array $100` (ram/wram.asm), one bit per global toggle index. */
export const TOGGLEABLE_OBJECT_FLAG_BYTES = 0x20;
const flags = new Uint8Array(TOGGLEABLE_OBJECT_FLAG_BYTES);

let data: ToggleableObjectsData | undefined;
/** Called from startup (main.ts init). No extraction code runs in the browser. The flags start as New Game's:
 *  the cartridge runs InitializeToggleableObjectsFlags or loads a save before any map is entered. */
export async function loadToggleableObjects(): Promise<void> {
  const response = await fetch('toggleable_objects.json');
  if (!response.ok) throw new Error(`toggleable objects: HTTP ${response.status}`);
  data = await response.json() as ToggleableObjectsData;
  flags.set(initial());
}
function table(): ToggleableObjectsData {
  if (!data) throw new Error('toggleable objects not loaded');
  return data;
}

// ToggleableObjectFlagAction: byte = index >> 3, mask = 1 << (index & 7).
function checked(index: number): number {
  if (!Number.isInteger(index) || index < 0 || index > 0xff) throw new Error(`toggle index ${index}`);
  return index;
}
function write(bytes: Uint8Array, index: number, hidden: boolean): void {
  const mask = 1 << (checked(index) & 7);
  if (hidden) bytes[index >> 3] |= mask;
  else bytes[index >> 3] &= ~mask;
}
function test(bytes: Uint8Array, index: number): boolean {
  return (bytes[checked(index) >> 3] & (1 << (index & 7))) !== 0;
}
function initial(): Uint8Array {
  const bytes = new Uint8Array(TOGGLEABLE_OBJECT_FLAG_BYTES);
  table().states.forEach((row, index) => { if (!row.on) write(bytes, index, true); });
  return bytes;
}

/** NUM_TOGGLEABLE_OBJECTS in the extracted constants table. */
export function getToggleableObjectCount(): number {
  return table().states.length;
}

/** InitializeToggleableObjectsFlags (New Game): clear every flag, then set the flag of each OFF row. */
export function initializeToggleableObjectFlags(): void {
  flags.set(initial());
}

/** MarkTownVisitedAndLoadToggleableObjects' wToggleableObjectList: the map's (object, global index) pairs,
 *  from the map's pointer until the rows stop naming that map. */
export function toggleableObjectList(mapName: string): { object: number; index: number }[] {
  const { states, mapFirst } = table();
  const first = mapFirst[mapName];
  if (first === undefined) throw new Error(`toggleable objects: ${mapName} is not an extracted map`);
  const list: { object: number; index: number }[] = [];
  if (first === null) return list; // NoToggleData
  for (let index = first; index < states.length && states[index].map === states[first].map; index++) {
    list.push({ object: states[index].object, index });
  }
  return list;
}

/** PickUpItem's and EndTrainerBattle's lookup: the object's global index, or null when it has no list entry. */
export function toggleableObjectIndex(mapName: string, objectId: number): number | null {
  return toggleableObjectList(mapName).find(entry => entry.object === objectId)?.index ?? null;
}

/** IsObjectHidden: an object without a list entry is never hidden; otherwise its flag decides. */
export function isObjectHidden(mapName: string, objectId: number): boolean {
  const index = toggleableObjectIndex(mapName, objectId);
  return index !== null && test(flags, index);
}

/** FLAG_TEST on wToggleableObjectFlags. */
export function isToggledOff(index: number): boolean {
  return test(flags, index);
}

/** HideObject's flag write (FLAG_SET). Its `jp UpdateSprites` is the caller's. */
export function hideObject(index: number): void {
  write(flags, index, true);
}

/** ShowObject's flag write (FLAG_RESET). Its `jp UpdateSprites` is the caller's. */
export function showObject(index: number): void {
  write(flags, index, false);
}

/** The save's copy of wToggleableObjectFlags. */
export function getToggleableObjectFlags(): number[] {
  return [...flags];
}

export function restoreToggleableObjectFlags(saved: readonly number[], savedCount?: number): void {
  if (!Array.isArray(saved) || saved.length !== TOGGLEABLE_OBJECT_FLAG_BYTES
    || saved.some(byte => !Number.isInteger(byte) || byte < 0 || byte > 0xff)) {
    throw new Error('saved toggleable-object flags');
  }
  if (savedCount === undefined || savedCount === getToggleableObjectCount()) {
    flags.set(saved);
    return;
  }
  // B4F's eight rows were inserted at $85, before existing late-map rows. Saves without a
  // count use the preceding 231-row table; keep those old bits attached to their map objects.
  const oldCount = getToggleableObjectCount() - 8;
  if (savedCount !== oldCount) throw new Error('saved toggleable-object count');
  const migrated = initial();
  const savedBytes = Uint8Array.from(saved);
  for (let oldIndex = 0; oldIndex < oldCount; oldIndex++) {
    const newIndex = oldIndex < TOGGLE.ROCKET_HIDEOUT_B4F_GIOVANNI ? oldIndex : oldIndex + 8;
    write(migrated, newIndex, test(savedBytes, oldIndex));
  }
  flags.set(migrated);
}

/** Migration, not cartridge behaviour: a save whose flags went through the 231-row conversion above twice (they were
 *  already in the 239-row layout, but the save had no count). New Game's marks for B4F's James, Jessie, SILPH SCOPE
 *  and LIFT KEY then landed eight rows later, on Silph Co 2F's two scientists, 3F's scientist and its HYPER POTION,
 *  and every row after the Safari Zone's moved by eight too. Those last rows, all of them exactly so, are the sign:
 *  no play makes them. Runs on the live flags, after restoreToggleableObjectFlags. */
export function repairTwiceMigratedFlags(hasFlag: (flag: string) => boolean): void {
  const newGame = initial();
  const first = TOGGLE.SAFARI_ZONE_CENTER_ITEM + 1;
  const count = getToggleableObjectCount();
  for (let index = first; index < count; index++) {
    if (test(flags, index) !== test(newGame, index - 8)) return;
  }
  for (let index = first; index < count; index++) write(flags, index, test(newGame, index));
  // The scientists were never there to fight, and leave with the others once Giovanni is beaten. The item was never there to take.
  for (const scientist of [0x8e, 0x8f, 0x93]) write(flags, scientist, hasFlag('EVENT_BEAT_SILPH_CO_GIOVANNI'));
  write(flags, 0x94, false);
}

/** Saves made before checkpoint-03b keep hidden objects as `Map:npcId` keys (A1b). Each key's toggle index. */
export const LEGACY_HIDDEN_OBJECT_TOGGLES: Readonly<Record<string, number>> = {
  'PalletTown:prof': TOGGLE.PALLET_TOWN_OAK,
  'ViridianCity:oldman_blocking': TOGGLE.LYING_OLD_MAN,
  'ViridianCity:oldman1': TOGGLE.OLD_MAN_1,
  'ViridianCity:oldman2': TOGGLE.OLD_MAN_2,
  'PewterCity:super_nerd1': TOGGLE.MUSEUM_GUY,
  'PewterCity:youngster': TOGGLE.GYM_GUY,
  'Route2:moon_stone': 0x1a,
  'Route2:hp_up': 0x1b,
  'Route22:rival1': TOGGLE.ROUTE_22_RIVAL_1, // PewterGym hides this map object until Oak's Lab turns it on.
  'BluesHouse:daisy': TOGGLE.DAISY_SITTING,
  'BluesHouse:town_map': TOGGLE.TOWN_MAP,
  'OaksLab:rival': TOGGLE.OAKS_LAB_RIVAL,
  'OaksLab:item_ball': TOGGLE.STARTER_BALL_1,
  'OaksLab:prof': TOGGLE.OAKS_LAB_OAK_1,
  'OaksLab:pokedex1': TOGGLE.POKEDEX_1,
  'OaksLab:pokedex2': TOGGLE.POKEDEX_2,
  'Museum1F:old_amber': TOGGLE.OLD_AMBER,
  'ViridianForest:potion1': 0x64,
  'ViridianForest:potion2': 0x65,
  'ViridianForest:poke_ball': 0x66,
};

/** Migration, not cartridge behaviour: the flags an older save stands for. New Game's flags, then the
 *  visibility rules overworld/story_state.ts applied from event flags, then the saved `hiddenObjects`
 *  keys (a key hid its object before any rule ran). Pure: the live flags are not touched. */
export function legacyToggleableObjectFlags(hiddenObjects: readonly string[], hasFlag: (flag: string) => boolean): number[] {
  const bytes = initial();
  const pokedex = hasFlag('GOT_POKEDEX');
  const battled = pokedex || hasFlag('BATTLED_RIVAL_IN_OAKS_LAB');
  const starter = battled || hasFlag('GOT_STARTER');
  write(bytes, TOGGLE.LYING_OLD_MAN, pokedex);
  write(bytes, TOGGLE.OLD_MAN_2, !pokedex || hasFlag('COMPLETED_CATCH_TRAINING'));
  write(bytes, TOGGLE.OLD_MAN_1, !hasFlag('SPAWNED_OLD_MAN_1'));
  write(bytes, TOGGLE.OAKS_LAB_OAK_1, !starter && !hasFlag('OAK_ASKED_TO_CHOOSE_MON'));
  if (starter) write(bytes, TOGGLE.STARTER_BALL_1, true);
  if (battled) write(bytes, TOGGLE.OAKS_LAB_RIVAL, true);
  if (pokedex) { write(bytes, TOGGLE.POKEDEX_1, true); write(bytes, TOGGLE.POKEDEX_2, true); }
  if (hasFlag('GOT_TOWN_MAP')) write(bytes, TOGGLE.TOWN_MAP, true);
  for (const key of hiddenObjects) {
    const index = LEGACY_HIDDEN_OBJECT_TOGGLES[key];
    if (index === undefined) throw new Error(`legacy hidden object ${key} has no toggle`);
    write(bytes, index, true);
  }
  return [...bytes];
}

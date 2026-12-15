// Event flags system — tracks story progression
// Flags are simple strings stored in a Set, persisted via save/load

const flags = new Set<string>();

// wStatusFlags3 BIT_NO_NPC_FACE_PLAYER (ram_constants.asm:102), shared by every NPC's
// MakeNPCFacePlayer path. EnterMap clears it; the Captain's room map script may set it again.
let noNpcFacePlayer = false;
export function isNoNpcFacePlayer(): boolean { return noNpcFacePlayer; }
export function setNoNpcFacePlayer(disabled: boolean): void { noNpcFacePlayer = disabled; }

export function setFlag(flag: string): void {
  flags.add(flag);
}

export function hasFlag(flag: string): boolean {
  return flags.has(flag);
}

export function clearFlag(flag: string): void {
  flags.delete(flag);
}

/** Get all flags for save serialization. */
export function getAllFlags(): string[] {
  return [...flags];
}

/** Restore flags from saved data. */
export function restoreFlags(saved: string[]): void {
  flags.clear();
  for (const f of saved) flags.add(f);
  noNpcFacePlayer = false;
}

// Map script states — the resting value of each map's w<Map>CurScript (wram.asm
// wGameProgressFlags), saved with the game and cleared only by a new game
// (init_player_data.asm). Maps without an entry are at 0. DECISIONS #34.

const mapScripts = new Map<string, number>();

/** wPikachuMapScriptFlags bit 7, inside wMainDataStart...End. */
let pikachuMapScriptFlags = 0;
export function isPikachuMapScriptActive(): boolean { return (pikachuMapScriptFlags & 0x80) !== 0; }
export function setPikachuMapScriptActive(active: boolean): void {
  pikachuMapScriptFlags = active ? pikachuMapScriptFlags | 0x80 : pikachuMapScriptFlags & ~0x80;
}
/** Route25ToggleBillsScript clears bits 2, 3, 4 and 7 on every run. */
export function resetRoute25PikachuMapFlags(): void { pikachuMapScriptFlags &= ~0x9c; }
export function getPikachuMapScriptFlags(): number { return pikachuMapScriptFlags; }
export function restorePikachuMapScriptFlags(value: number): void { pikachuMapScriptFlags = value & 0xff; }

/** wStatusFlags1 (ram/wram.asm; bits in constants/ram_constants.asm). One saved byte, since C1 checkpoint-01:
 *  BIT_GAVE_SAFFRON_GUARDS_DRINK (bit 6) and BIT_GOT_OLD_ROD (bit 3) share it. A save without it loads as 0. */
let statusFlags1 = 0;
export function isStatusFlag1Set(bit: number): boolean { return (statusFlags1 & (1 << bit)) !== 0; }
export function setStatusFlag1(bit: number): void { statusFlags1 |= 1 << bit; }
export function getStatusFlags1(): number { return statusFlags1; }
export function restoreStatusFlags1(value: number): void { statusFlags1 = value & 0xff; }

/** wFirstLockTrashCanIndex (ram/wram.asm, inside wMainDataStart..wMainDataEnd): the even index 0-14 that
 *  Vermilion City rolls on entry (scripts/VermilionCity.asm .setFirstLockTrashCanIndex). One saved byte since C1
 *  checkpoint-03; an older save has none and loads as 0 (save.ts). */
let firstLockTrashCanIndex = 0;
export function getFirstLockTrashCanIndex(): number { return firstLockTrashCanIndex; }
export function setFirstLockTrashCanIndex(value: number): void { firstLockTrashCanIndex = value & 0xff; }
export function restoreFirstLockTrashCanIndex(value: number): void { firstLockTrashCanIndex = value & 0xff; }

/** wSecondLockTrashCanIndex, retained after the first switch is found and saved with the can index. */
let secondLockTrashCanPair: [number, number] = [0, 0];
export function getSecondLockTrashCanPair(): [number, number] { return [...secondLockTrashCanPair]; }
export function setSecondLockTrashCanPair(first: number, second: number): void {
  secondLockTrashCanPair = [first & 0xff, second & 0xff];
}
export function restoreSecondLockTrashCanPair(pair: readonly number[]): void {
  secondLockTrashCanPair = [(pair[0] ?? 0) & 0xff, (pair[1] ?? 0) & 0xff];
}

export function getMapScript(mapName: string): number {
  return mapScripts.get(mapName) ?? 0;
}

export function setMapScript(mapName: string, state: number): void {
  if (state === 0) mapScripts.delete(mapName);
  else mapScripts.set(mapName, state);
}

/** Get all map script states for save serialization. */
export function getAllMapScripts(): Record<string, number> {
  return Object.fromEntries(mapScripts);
}

/** Restore map script states from saved data. */
export function restoreMapScripts(saved: Record<string, number>): void {
  mapScripts.clear();
  for (const [mapName, state] of Object.entries(saved)) setMapScript(mapName, state);
}

// HideObject / ShowObject and wToggleableObjectFlags live in overworld/toggleable_objects.ts (V5c checkpoint-03b).

// Event flag constants
export const EVENT = {
  RUBBED_CAPTAINS_BACK: 'RUBBED_CAPTAINS_BACK',
  SS_ANNE_LEFT: 'SS_ANNE_LEFT',
  STARTED_WALKING_OUT_OF_DOCK: 'STARTED_WALKING_OUT_OF_DOCK',
  WALKED_OUT_OF_DOCK: 'WALKED_OUT_OF_DOCK',
  WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT: 'WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT',
  // Pallet Town intro sequence
  OAK_APPEARED_IN_PALLET: 'OAK_APPEARED_IN_PALLET',
  FOLLOWED_OAK_INTO_LAB: 'FOLLOWED_OAK_INTO_LAB',
  GOT_STARTER: 'GOT_STARTER',
  OAK_ASKED_TO_CHOOSE_MON: 'OAK_ASKED_TO_CHOOSE_MON',
  BATTLED_RIVAL_IN_OAKS_LAB: 'BATTLED_RIVAL_IN_OAKS_LAB',
  GOT_POKEDEX: 'GOT_POKEDEX',
  GOT_POKEBALLS_FROM_OAK: 'GOT_POKEBALLS_FROM_OAK',
  GOT_OAKS_PARCEL: 'GOT_OAKS_PARCEL',
  OAK_GOT_PARCEL: 'OAK_GOT_PARCEL',
  GOT_TOWN_MAP: 'GOT_TOWN_MAP',
  // Gym badges (assembly: wObtainedBadges bits 0-7)
  BADGE_1: 'BADGE_1',
  BADGE_2: 'BADGE_2',
  BADGE_3: 'BADGE_3',
  BADGE_4: 'BADGE_4',
  BADGE_5: 'BADGE_5',
  BADGE_6: 'BADGE_6',
  BADGE_7: 'BADGE_7',
  BADGE_8: 'BADGE_8',
  EVENT_1ST_LOCK_OPENED: 'EVENT_1ST_LOCK_OPENED',
  EVENT_2ND_LOCK_OPENED: 'EVENT_2ND_LOCK_OPENED',
} as const;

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

// Safari SRAM/WRAM fields (ram/wram.asm). The next gate script is transient and intentionally
// absent from save data; the gate's current script uses the ordinary mapScripts save field.
let safariSteps = 0;
let numSafariBalls = 0;
let safariZoneGameOver = 0;
let nextSafariZoneGateScript = 0;

export const EVENT_SAFARI_GAME_OVER = 'EVENT_SAFARI_GAME_OVER';
export const EVENT_IN_SAFARI_ZONE = 'EVENT_IN_SAFARI_ZONE';

export function getSafariSteps(): number { return safariSteps & 0xffff; }
export function setSafariSteps(value: number): void { safariSteps = value & 0xffff; }
/** The debug panel's switch, not the cartridge's: the steps stand still and never end the game. Not saved. */
let safariStepsFrozen = false;
export function isSafariStepsFrozen(): boolean { return safariStepsFrozen; }
export function setSafariStepsFrozen(on: boolean): void { safariStepsFrozen = on; }
/** SafariZoneGateLeavingSafariScript writes wSafariSteps twice, both times at the high byte. */
export function setSafariStepsHighByte(value: number): void {
  safariSteps = ((value & 0xff) << 8) | (safariSteps & 0xff);
}
export function getNumSafariBalls(): number { return numSafariBalls & 0xff; }
export function setNumSafariBalls(value: number): void { numSafariBalls = value & 0xff; }
export function getSafariZoneGameOver(): number { return safariZoneGameOver & 0xff; }
export function setSafariZoneGameOver(value: number): void { safariZoneGameOver = value & 0xff; }
export function getNextSafariZoneGateScript(): number { return nextSafariZoneGateScript & 0xff; }
export function setNextSafariZoneGateScript(value: number): void { nextSafariZoneGateScript = value & 0xff; }

/** Optional Safari save fields were introduced without a save version change. */
export function restoreSafariState(steps = 0, balls = 0, gameOver = 0): void {
  setSafariSteps(steps);
  setNumSafariBalls(balls);
  setSafariZoneGameOver(gameOver);
  setNextSafariZoneGateScript(0);
}

/** PrepareOakSpeech plus InitializePlayerData clears all Safari fields for NEW GAME. */
export function resetSafariState(): void {
  restoreSafariState(0, 0, 0);
  clearFlag(EVENT_SAFARI_GAME_OVER);
  clearFlag(EVENT_IN_SAFARI_ZONE);
  setMapScript('SafariZoneGate', 0);
}

/** DisplayPlayerBlackedOutText uses EventFlagAddressA, zeroing byte $49 (both named Safari bits). */
export function clearSafariEventByte(): void {
  clearFlag(EVENT_SAFARI_GAME_OVER);
  clearFlag(EVENT_IN_SAFARI_ZONE);
}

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

/** BIT_STRENGTH_ACTIVE (wStatusFlags1 bit 0, constants/ram_constants.asm). */
export const BIT_STRENGTH_ACTIVE = 0;
export function isStrengthActive(): boolean { return isStatusFlag1Set(BIT_STRENGTH_ACTIVE); }
export function setStrengthActive(active: boolean): void {
  if (active) setStatusFlag1(BIT_STRENGTH_ACTIVE);
  else statusFlags1 &= ~(1 << BIT_STRENGTH_ACTIVE);
}

// wMiscFlags' boulder fields (constants/ram_constants.asm). This byte is transient WRAM;
// only PUSHED_BOULDER is retained until a map script consumes it.
const MISC_BOULDER_DUST = 1 << 1;
const MISC_TRIED_PUSH_BOULDER = 1 << 6;
const MISC_PUSHED_BOULDER = 1 << 7;
let miscFlags = 0;
export function isBoulderDustActive(): boolean { return (miscFlags & MISC_BOULDER_DUST) !== 0; }
export function hasTriedPushingBoulder(): boolean { return (miscFlags & MISC_TRIED_PUSH_BOULDER) !== 0; }
export function hasPushedBoulder(): boolean { return (miscFlags & MISC_PUSHED_BOULDER) !== 0; }
/** The Seafoam floors' `bit BIT_PUSHED_BOULDER, [hl]` then `res BIT_PUSHED_BOULDER, [hl]`: returns the bit and
 *  clears that bit alone (resetMiscFlags clears the whole byte; nothing else here does). */
export function takePushedBoulder(): boolean {
  const pushed = hasPushedBoulder();
  miscFlags &= ~MISC_PUSHED_BOULDER;
  return pushed;
}
export function setBoulderDustActive(active: boolean): void {
  miscFlags = active ? miscFlags | MISC_BOULDER_DUST : miscFlags & ~MISC_BOULDER_DUST;
}
export function setTriedPushingBoulder(tried: boolean): void {
  miscFlags = tried ? miscFlags | MISC_TRIED_PUSH_BOULDER : miscFlags & ~MISC_TRIED_PUSH_BOULDER;
}
export function resetBoulderPushFlags(): void { miscFlags &= ~(MISC_BOULDER_DUST | MISC_TRIED_PUSH_BOULDER); }
export function finishBoulderDust(): void {
  resetBoulderPushFlags();
  miscFlags |= MISC_PUSHED_BOULDER;
}
export function resetMiscFlags(): void { miscFlags = 0; }

/** wFirstLockTrashCanIndex (ram/wram.asm, inside wMainDataStart..wMainDataEnd): the even index 0-14 that
 *  Vermilion City rolls on entry (scripts/VermilionCity.asm .setFirstLockTrashCanIndex). One saved byte since C1
 *  checkpoint-03; an older save has none and loads as 0 (save.ts). */
let firstLockTrashCanIndex = 0;
export function getFirstLockTrashCanIndex(): number { return firstLockTrashCanIndex; }
export function setFirstLockTrashCanIndex(value: number): void { firstLockTrashCanIndex = value & 0xff; }
export function restoreFirstLockTrashCanIndex(value: number): void { firstLockTrashCanIndex = value & 0xff; }

/** wFossilMon (ram/wram.asm): the selected fossil's revived species, retained through the Lab walk. */
let fossilMon = 0;
export function getFossilMon(): number { return fossilMon; }
export function setFossilMon(value: number): void { fossilMon = value & 0xff; }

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

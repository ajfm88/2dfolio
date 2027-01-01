// Save/Load system — persists game state to localStorage

import type { Direction } from './core';
import type { BattlePokemon } from './battle';
import type { StatExperience, StatusCondition } from './battle/types';
import { A, BattleState, NAME_LENGTH, PARTYMON_STRUCT_LENGTH } from './battle/battle_state';
import { worldPartyRecord, boxedPokemonToRecord, encodePartyMon, decodePartyMon,
  encodeBoxMon, decodeBoxMon } from './battle/battle_bridge';
import { partyRecordToPokemon } from './battle/battle_party_codec';
import { boxRecordToPokemon } from './battle/battle_live';
import { getSpecies, speciesDisplayName } from './battle/data';
import { BattleUnsupportedState } from './battle/battle_move_data';
import { D } from './battle/battle_end_state';
import { I } from './battle/battle_item_state';
import { boxStatsMon } from './pokemon_transfers';
import { Bag } from './items';
import type { BoxedPokemon } from './pokemon_storage';

const SAVE_KEY = 'p151-s';
const SAVE_VERSION = 2;

interface SavedPokemon {
  speciesName: string;
  nickname: string;
  level: number;
  currentHp: number;
  moves: { id: string; pp: number; maxPp: number }[];
  status: StatusCondition;
  atkDV: number;
  defDV: number;
  spdDV: number;
  spcDV: number;
  exp: number;
  statExp?: StatExperience;
  otName?: string;
  otId?: number;
}

interface SaveFields {
  mapName: string;
  playerX: number;
  playerY: number;
  playerDirection: Direction;
  /** wPlayerMovingDirection, set only when START was pressed during a step, and wPlayerLastStopDirection (O-62). Absent in older
   *  saves means standing still, and stopped the way playerDirection looks. No version bump: optional fields. */
  playerMovingDirection?: Direction;
  playerLastStopDirection?: Direction;
  bag: { id: string; count: number }[];
  money: number;
  /** wPlayerCoins; optional for saves made before D4 checkpoint-01, with no version bump. */
  playerCoins?: number;
  defeatedTrainers: string[];
  eventFlags?: string[];
  pcItems?: { id: string; count: number }[];
  playTimeMs?: number;
  pikachuHappiness?: number;
  pikachuMood?: number;
  currentPcBox?: number;
  pokedexSeen?: number[];
  pokedexOwned?: number[];
  playerName?: string;
  playerId?: number;
  completedInGameTradeFlags?: number;
  rivalName?: string;
  lastBlackoutWarp?: { destMap: string; destWarpId: number };
  rivalStarter?: number;
  /** Each map's resting w<Map>CurScript (events.ts), since V1e. */
  mapScripts?: Record<string, number>;
  /** wPikachuMapScriptFlags; absent in pre-07b saves means clear. */
  pikachuMapScriptFlags?: number;
  /** wStatusFlags1 (events.ts), since C1 checkpoint-01; absent in older saves means clear. No version bump: an optional field. */
  statusFlags1?: number;
  /** wFirstLockTrashCanIndex (events.ts), since C1 checkpoint-03; absent in older saves means 0. No version bump: an optional field. */
  firstLockTrashCanIndex?: number;
  /** wSecondLockTrashCanIndex (events.ts), since C3 checkpoint-05; absent in older saves means [0, 0]. */
  secondLockTrashCanPair?: [number, number];
  /** Bicycle state (engine/items/item_effects.asm); absent in older saves means walking. No version bump. */
  walkBikeSurfState?: 0 | 1 | 2;
  /** wPlayerState, optional for saves made before field SURF. */
  surfPlayerState?: 0 | 1 | 2;
  /** wTownVisitedFlag; absent on saves made before F2 checkpoint-05. No version bump. */
  townVisitedFlags?: number;
  /** wFossilMon, optional since H2 checkpoint-02; an older save restores 0. No version bump. */
  fossilMon?: number;
  /** BIT_ALWAYS_ON_BIKE, bit 5 of wStatusFlags6; absent in older saves means clear. No version bump. */
  alwaysOnBike?: boolean;
  /** wSafariSteps, optional since F2 checkpoint-01; older saves restore zero. */
  safariSteps?: number;
  /** wNumSafariBalls, optional since F2 checkpoint-01; older saves restore zero. */
  numSafariBalls?: number;
  /** wSafariZoneGameOver, optional since F2 checkpoint-01; older saves restore zero. */
  safariZoneGameOver?: number;
  /** wDestinationWarpID; absent in older saves means the initialized value 0. */
  destinationWarpId?: number;
  /** BIT_STANDING_ON_WARP; absent in older saves means clear. */
  standingOnWarp?: boolean;
  /** WarpFound2's last walking source; absent in saves made before the elevator port. */
  warpOrigin?: { mapName: string; warpId: number };
  /** wMapPalOffset; absent in older saves means a lit map. */
  mapPalOffset?: number;
  /** HideObject keys (Map:npcId), A1b to V5c checkpoint-03a. Read for migration only; never written. */
  hiddenObjects?: string[];
  /** wToggleableObjectFlags, 32 bytes, since V5c checkpoint-03b. A save without it is migrated from
   *  `hiddenObjects` and `eventFlags` (overworld/toggleable_objects.ts legacyToggleableObjectFlags). */
  toggleableObjectFlags?: number[];
  /** Number of map rows represented in toggleableObjectFlags; absent on saves before D4 checkpoint-06a. */
  toggleableObjectCount?: number;
  /** Daycare SRAM bytes; absent on older saves means an unused, empty Daycare. */
  dayCareInUse?: boolean;
  dayCareMonName?: string;
  dayCareMonOT?: string;
  dayCareMon?: SavedMonBytes;
}

type LegacyBoxedPokemon = Omit<BoxedPokemon, 'sleepTurns'> & { sleepTurns?: number };
export interface SavedMonBytes { mon: number[]; ot: number[]; nick: number[] }
export interface SaveDataV1 extends SaveFields {
  version: 1;
  party: SavedPokemon[];
  pcBoxes?: LegacyBoxedPokemon[][];
}
export interface SaveDataV2 extends SaveFields {
  version: 2;
  party: SavedMonBytes[];
  pcBoxes: SavedMonBytes[][];
  options: number;
  pikachuEmotionModifier: number;
}
export type SaveData = SaveDataV1 | SaveDataV2;

const PARTY = {base:A.wPartyMons,ot:A.wPartyMonOT,nick:A.wPartyMonNicks,size:PARTYMON_STRUCT_LENGTH};
const BOX = {base:D.wBoxMons,ot:D.wBoxMonOT,nick:I.wBoxMonNicks,size:33};
interface RecordAddresses { base:number;ot:number;nick:number;size:number }
function stored(state:BattleState,where:RecordAddresses):SavedMonBytes {
  return {mon:[...state.mem.slice(where.base,where.base+where.size)],
    ot:[...state.mem.slice(where.ot,where.ot+NAME_LENGTH)],nick:[...state.mem.slice(where.nick,where.nick+NAME_LENGTH)]};
}
function readStored(record:SavedMonBytes,where:RecordAddresses):BattleState {
  const state=new BattleState();
  for(const [bytes,base,length] of [[record.mon,where.base,where.size],[record.ot,where.ot,NAME_LENGTH],
    [record.nick,where.nick,NAME_LENGTH]] as const){
    if(!Array.isArray(bytes)||bytes.length!==length||bytes.some(b=>!Number.isInteger(b)||b<0||b>255))
      throw new BattleUnsupportedState('saved mon bytes');
    state.mem.set(bytes,base);
  }
  return state;
}
function serializePokemon(mon:BattlePokemon):SavedMonBytes {
  const state=new BattleState();encodePartyMon(state,0,worldPartyRecord(mon));return stored(state,PARTY);
}
function serializeBoxed(mon:BoxedPokemon):SavedMonBytes {
  const state=new BattleState();encodeBoxMon(state,0,boxedPokemonToRecord(mon));return stored(state,BOX);
}
/** Version-1 saves hold upstream's default nickname, pokemon.json's `name`; the record's default is
 *  MonsterNames' entry (V5e checkpoint-02). Any other nickname stays as saved. */
function legacyNickname(saved:{speciesName:string;nickname:string}):string {
  const species=getSpecies(saved.speciesName);
  return species&&saved.nickname===species.name?speciesDisplayName(species):saved.nickname;
}
function restoreLegacyMon(saved:SavedPokemon):BattlePokemon {
  // Version-1 migration value, not cartridge behaviour: old saves omitted sleep turns.
  return boxStatsMon({...saved,nickname:legacyNickname(saved),maxHp:0,sleepTurns:saved.status==='SLP'?1:0});
}

export function saveGame(
  mapName: string,
  playerX: number,
  playerY: number,
  playerDirection: Direction,
  party: BattlePokemon[],
  bag: Bag,
  money: number,
  defeatedTrainers: Set<string>,
  eventFlags?: string[],
  pcItems?: { id: string; count: number }[],
  playTimeMs?: number,
  pikachuHappiness?: number,
  pikachuMood?: number,
  pcBoxes?: BoxedPokemon[][],
  currentPcBox?: number,
  pokedexSeen?: number[],
  pokedexOwned?: number[],
  playerName?: string,
  rivalName?: string,
  lastBlackoutWarp?: { destMap: string; destWarpId: number },
  rivalStarter?: number,
  mapScripts?: Record<string, number>,
  toggleableObjectFlags?: number[],
  options: number = 3,
  pikachuEmotionModifier: number = 0,
  playerId: number = 0,
  completedInGameTradeFlags: number = 0,
  pikachuMapScriptFlags: number = 0,
  statusFlags1: number = 0,
  firstLockTrashCanIndex: number = 0,
  walkBikeSurfState: 0 | 1 | 2 = 0,
  destinationWarpId = 0,
  secondLockTrashCanPair: [number, number] = [0, 0],
  mapPalOffset = 0,
  warpOrigin: { mapName: string; warpId: number } | null = null,
  playerCoins = 0,
  toggleableObjectCount?: number,
  daycare?: { inUse: boolean; name: string; ot: string; mon: BoxedPokemon | null },
  alwaysOnBike = false,
  safariSteps = 0,
  numSafariBalls = 0,
  safariZoneGameOver = 0,
  surfPlayerState: 0 | 1 | 2 = 0,
  townVisitedFlags = 0,
  standingOnWarp = false,
  fossilMon = 0,
  playerMovingDirection: Direction | null = null,
  playerLastStopDirection: Direction | null = null,
): void {
  const data: SaveDataV2 = {
    version: SAVE_VERSION,
    mapName,
    playerX,
    playerY,
    playerDirection,
    playerMovingDirection: playerMovingDirection ?? undefined,
    playerLastStopDirection: playerLastStopDirection ?? undefined,
    party: party.map(serializePokemon),
    bag: bag.items.map(i => ({ id: i.id, count: i.count })),
    money,
    playerCoins,
    toggleableObjectCount,
    dayCareInUse: daycare?.inUse,
    dayCareMonName: daycare?.name,
    dayCareMonOT: daycare?.ot,
    dayCareMon: daycare?.mon ? serializeBoxed(daycare.mon) : undefined,
    defeatedTrainers: [...defeatedTrainers],
    eventFlags,
    pcItems: pcItems?.map(i => ({ id: i.id, count: i.count })),
    playTimeMs,
    pikachuHappiness,
    pikachuMood,
    pcBoxes: (pcBoxes ?? []).map(box=>box.map(serializeBoxed)),
    currentPcBox,
    pokedexSeen,
    pokedexOwned,
    playerName,
    playerId,
    completedInGameTradeFlags,
    rivalName,
    lastBlackoutWarp,
    rivalStarter,
    mapScripts,
    pikachuMapScriptFlags,
    statusFlags1,
    firstLockTrashCanIndex,
    walkBikeSurfState,
    surfPlayerState,
    townVisitedFlags,
    fossilMon,
    standingOnWarp: standingOnWarp || undefined,
    alwaysOnBike,
    safariSteps,
    numSafariBalls,
    safariZoneGameOver,
    destinationWarpId,
    secondLockTrashCanPair,
    mapPalOffset,
    warpOrigin: warpOrigin ?? undefined,
    toggleableObjectFlags,
    options,
    pikachuEmotionModifier,
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

export function loadGame(): SaveData | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1 && data.version !== SAVE_VERSION) return null;
    return data;
  } catch {
    return null;
  }
}

export function restoreParty(saved: SaveData): BattlePokemon[] {
  if(saved.version===1)return saved.party.map(restoreLegacyMon);
  return saved.party.map(bytes=>partyRecordToPokemon(decodePartyMon(readStored(bytes,PARTY),0)));
}

export function restoreBoxes(saved:SaveData):BoxedPokemon[][] {
  if(saved.version===1)return (saved.pcBoxes??[]).map(box=>box.map(mon=>({
    ...mon,nickname:legacyNickname(mon),
    // Version-1 migration value, not cartridge behaviour: old saves omitted sleep turns.
    sleepTurns:mon.sleepTurns??(mon.status==='SLP'?1:0),
    moves:mon.moves.map(move=>({...move})),statExp:mon.statExp?[...mon.statExp]:undefined,
  })));
  return saved.pcBoxes.map(box=>box.map(bytes=>boxRecordToPokemon(decodeBoxMon(readStored(bytes,BOX),0))));
}

export function restoreDaycare(saved: SaveData): { inUse: boolean; name: string; ot: string; mon: BoxedPokemon | null } {
  const record = saved.version === 2 ? saved.dayCareMon : undefined;
  return {
    inUse: saved.version === 2 && (saved.dayCareInUse ?? false),
    name: saved.version === 2 ? saved.dayCareMonName ?? '' : '',
    ot: saved.version === 2 ? saved.dayCareMonOT ?? '' : '',
    mon: record ? boxRecordToPokemon(decodeBoxMon(readStored(record, BOX), 0)) : null,
  };
}

export function restoreBag(saved: SaveData): Bag {
  const bag = new Bag();
  // Saves hold the inventory's slots, not a sequence of GiveItem requests.
  bag.items = saved.bag.map(item => ({ id: item.id, count: item.count }));
  return bag;
}

export function hasSavedGame(): boolean {
  return localStorage.getItem(SAVE_KEY) !== null;
}

/** ClearAllSRAMBanks (engine/menus/save.asm): every SRAM byte $FF, so CheckForPlayerNameInSRAM finds no save. The port's
 *  SRAM is this one key; the sim-FPS key is the port's own setting (note 116 §2.7). */
export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY);
}

/**
 * battle/battle-trainer-data-bridge.ts — populates `globalThis.__gTrainers`
 * (trainer table indexed by numId) that `CreateNPCTrainerParty`
 * (battle-trainer-party.ts:121 `_getTrainerData`) reads.
 *
 * Why: the decomp does `gTrainers[trainerNum]` (static table indexed by
 * numId, data/trainers.h). Here, the extraction exists STRING-keyed
 * (`public/decomp/em/trainer-parties.json`, key = `TRAINER_X`). This bridge JOINS
 * the two existing sources -> Record<numId, TrainerData> 1:1:
 *   - `opponents-data.ts`: `TRAINER_X` -> numId (= gTrainers index).
 *   - `trainer-parties.json`: `TRAINER_X` -> party data.
 *
 * Does NOT touch CreateNPCTrainerParty (it already reads `__gTrainers`). Slice T1 of the
 * 1:1 trainer port (cf. [[voie-v-suppression-plan]]). DORMANT until the reroute
 * of the trainerbattle opcode (T4), which calls `ensureGTrainersLoaded()` before the boot.
 *
 * Explicit 1:1 debt:
 *   - `trainerName` = char codes (not the GBA encoding) -> nameHash DETERMINISTIC
 *     but != exact ROM -> the NATURE (pid%25) may diverge; ability/gender/shiny
 *     stay correct (derived from the base 0x88/0x78, byte-exact). cf. blueprint S3.
 *   - `partyFlags` re-derived from the `partyType` string (data.h:67-70 / trainers.h:375).
 *   - trainerClass RESOLVED (l.116, string→id): consumed OUTSIDE CreateNPCTrainerParty by
 *     GetBattleBGM (_getTrainerClassBgm), GetTrainerBattleTransition, victory-BGM
 *     (_getTrainerClass). trainerPic (via _trainerPicByNumId), items/aiFlags still 0/[].
 *   - REMATCH/PYRAMID/HILL modes (gTrainerBattleOpponent_A rewritten) = out of scope.
 */

import { getSpeciesId } from '../../../harness/runtime/data-tables';
import { resolveDecompConstant } from '../../../harness/runtime/decomp-constants';
import * as _opponents from '../../../include/constants/opponents';

// 1:1 decomp `partyFlags` (include/data.h:67-70) — re-derived from the `partyType` macro string.
const PARTY_FLAGS_BY_TYPE: Record<string, number> = {
  NO_ITEM_DEFAULT_MOVES: 0,
  NO_ITEM_CUSTOM_MOVES: 1,   // F_TRAINER_PARTY_CUSTOM_MOVESET
  ITEM_DEFAULT_MOVES: 2,     // F_TRAINER_PARTY_HELD_ITEM
  ITEM_CUSTOM_MOVES: 3,      // F_TRAINER_PARTY_CUSTOM_MOVESET | F_TRAINER_PARTY_HELD_ITEM
};

// JSON shape (public/decomp/em/trainer-parties.json, string-keyed) — the subset read.
interface JsonTrainerMember {
  species: string; level: number; iv?: number;
  moves?: string[]; heldItem?: string;
}
interface JsonTrainer {
  trainerClass?: string; trainerPic?: string; name?: string; trainerName?: string;
  encounterMusic?: string; doubleBattle?: boolean; partyType?: string | null;
  party: JsonTrainerMember[];
}

// Target: the `TrainerData` shape read by CreateNPCTrainerParty (battle-trainer-party.ts:104).
interface BridgeMon { iv: number; lvl: number; species: number; moves?: number[]; heldItem?: number; }
interface BridgeTrainer {
  partyFlags: number; trainerClass: number; encounterMusic_gender: number;
  trainerPic: number; trainerName: number[]; items: number[];
  doubleBattle: boolean; aiFlags: number; partySize: number;
  party: {
    NoItemDefaultMoves?: BridgeMon[]; NoItemCustomMoves?: BridgeMon[];
    ItemDefaultMoves?: BridgeMon[]; ItemCustomMoves?: BridgeMon[];
  };
}

/** Resolves a `TRAINER_X` key -> numId (= gTrainers index), via opponents-data. 0 if unknown. */
export function resolveTrainerNumId(key: string): number {
  const v = (_opponents as Record<string, unknown>)[key];
  return typeof v === 'number' ? v : 0;
}

// 1:1 decomp `gTrainers[numId].trainerPic` -> enum string "TRAINER_PIC_X" (= key of
// trainer-pics.json, read by showOpponentTrainerSprite). The `trainerPic` field of
// BridgeTrainer stays 0 (not read by CreateNPCTrainerParty); we store the ENUM string
// separately because the opponent intro sprite (OpponentHandleDrawTrainerPic) needs it for
// DecompressTrainerFrontPic. Populated by ensureGTrainersLoaded (at the same time as __gTrainers).
const _trainerPicByNumId: Record<number, string> = {};

/** numId -> "TRAINER_PIC_X" (= gTrainers[numId].trainerPic). '' if unknown / not yet loaded. */
export function getTrainerPicEnum(numId: number): string {
  return _trainerPicByNumId[numId] ?? '';
}

let _loadStarted = false;
let _loadDone = false;

/** 1:1 decomp: `trainerName` -> bytes (for nameHash battle_main.c:2000).
 *  DEBT: char codes (not GBA encoding). */
function _nameBytes(name: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < name.length; i++) out.push(name.charCodeAt(i));
  return out;
}

function _buildMon(m: JsonTrainerMember): BridgeMon {
  const mon: BridgeMon = {
    iv: m.iv ?? 0,
    lvl: m.level,
    species: getSpeciesId(m.species) || 0,
  };
  if (m.moves && m.moves.length) mon.moves = m.moves.map((mv) => resolveDecompConstant(mv) ?? 0);
  if (m.heldItem) mon.heldItem = resolveDecompConstant(m.heldItem) ?? 0;
  return mon;
}

function _buildTrainer(j: JsonTrainer): BridgeTrainer {
  const partyFlags = PARTY_FLAGS_BY_TYPE[j.partyType ?? 'NO_ITEM_DEFAULT_MOVES'] ?? 0;
  const mons = (j.party ?? []).map(_buildMon);
  // 1:1: only the F_TRAINER_FEMALE bit (0x80) of encounterMusic_gender is read (battle_main.c:1995).
  const encounterMusic_gender = (j.encounterMusic ?? '').includes('FEMALE') ? 0x80 : 0;
  const party: BridgeTrainer['party'] = {};
  switch (partyFlags) {
    case 0: party.NoItemDefaultMoves = mons; break;
    case 1: party.NoItemCustomMoves = mons; break;
    case 2: party.ItemDefaultMoves = mons; break;
    case 3: party.ItemCustomMoves = mons; break;
  }
  return {
    partyFlags,
    trainerClass: resolveDecompConstant(j.trainerClass ?? '') ?? 0,  // 1:1 gTrainers[].trainerClass: "TRAINER_CLASS_X"→id (same pattern as moves/heldItem l.97-98)
    encounterMusic_gender,
    trainerPic: 0,                    // not read here
    trainerName: _nameBytes(j.name ?? j.trainerName ?? ''),
    items: [],                        // not read here
    doubleBattle: j.doubleBattle ?? false,
    aiFlags: 0,                       // not read here
    partySize: mons.length,
    party,
  };
}

/** Populates `globalThis.__gTrainers` (numId -> TrainerData) by joining opponents-data
 *  (numId<->key) + trainer-parties.json (key<->data). Idempotent + async (fetch JSON).
 *  AWAIT it before a trainer battle boots (CreateNPCTrainerParty reads synchronously).
 *  ⚠️ RACE fixed (2026-06-12): the old `if (_loadStarted) return` meant that
 *  a 2nd call made during the 1st fetch returned IMMEDIATELY without waiting
 *  → DoTrainerBattle (.then) ran BEFORE __gTrainers was set →
 *  GetTrainerBattleTransition read an empty table → sumEnemy=0 → the "player is stronger" (trail)
 *  transition played SYSTEMATICALLY at the 1st trainer battle.
 *  All callers now share THE same promise. */
export function ensureGTrainersLoaded(): Promise<void> {
  if (!_loadPromise) _loadPromise = _doLoadGTrainers();
  return _loadPromise;
}
let _loadPromise: Promise<void> | null = null;
async function _doLoadGTrainers(): Promise<void> {
  if (_loadDone || _loadStarted) return;
  _loadStarted = true;
  try {
    const resp = await fetch('/decomp/em/trainer-parties.json');
    if (!resp.ok) { console.warn('[trainer-data-bridge] trainer-parties.json HTTP', resp.status); _loadDone = true; return; }
    const byKey = await resp.json() as Record<string, JsonTrainer>;

    const table: Record<number, BridgeTrainer> = {};
    for (const [key, numId] of Object.entries(_opponents)) {
      if (!key.startsWith('TRAINER_') || typeof numId !== 'number') continue;
      const j = byKey[key];
      if (!j || !j.party) continue;            // no party data for this trainer -> skip (1:1: empty gTrainers -> partySize 0)
      table[numId] = _buildTrainer(j);
      if (j.trainerPic) _trainerPicByNumId[numId] = j.trainerPic;   // "TRAINER_PIC_X" enum for the opponent intro sprite
    }
    (globalThis as { __gTrainers?: Record<number, BridgeTrainer> }).__gTrainers = table;
    _loadDone = true;
  } catch (e) {
    console.warn('[trainer-data-bridge] load failed:', e);
    _loadDone = true;
  }
}

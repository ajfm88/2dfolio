/**
 * battle-sprites-data.ts — Strict 1:1 port of `gBattleSpritesDataPtr`
 * (struct BattleSpriteData, battle.h / battle_main.c).
 *
 * Source of truth: `refs/pokeemeraude/include/battle.h`
 *   struct BattleSpriteData {
 *     struct BattleSpriteInfo *battlerData;        // [MAX_BATTLERS_COUNT]
 *     struct BattleHealthboxInfo *healthBoxesData; // [MAX_BATTLERS_COUNT]
 *     struct BattleAnimationInfo *animationData;
 *     struct BattleBarInfo *battleBars;
 *   };
 *   struct BattleHealthboxInfo { u8 ... animationState; u8 specialAnimActive:1; u8 statusAnimActive:1; ... };
 *   struct BattleSpriteInfo { ... behindSubstitute:1; ... };
 *
 * This module BACKS the fields read by the controllers (Player/Opponent
 * HandleFaintAnimation, StatusAnimation, etc.), which until now read a
 * `globalThis.__battleSpritesData` that was NEVER defined → the state machines
 * short-circuited (`_healthBoxAnimStateWired()===false`). By defining
 * the backing, the 1:1 state machines RUN (= faint slide/drop animated).
 *
 * STRICT 1:1: no invented logic — just the storage of the struct fields +
 * the accessors the controllers call (same names/semantics).
 * Fields not yet used (animationData/battleBars) = absent (the optional hooks
 * stay no-op via optional chaining on the caller side).
 */

import { MAX_BATTLERS_COUNT } from './state';

// ─── struct BattleHealthboxInfo (used fields) ───────────────────────────
const _animationState: number[] = new Array(MAX_BATTLERS_COUNT).fill(0);
const _specialAnimActive: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);
const _statusAnimActive: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);

// ─── struct BattleSpriteInfo (used fields) ──────────────────────────────
const _behindSubstitute: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);
// 1:1 `battlerData[b].invisible:1` — remembers the invisibility of the mon's sprite (Fly/
// Dig…); written by CopyBattleSpriteInvisibility, RESTORED by the reshow
// (reshow_battle_screen.c:272 CreateBattlerSprite). NOT touched by
// ClearSpritesHealthboxAnimData (battlerData ≠ healthBoxesData, 1:1).
const _battlerInvisible: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);

// ─── struct BattleHealthboxInfo (send-out ball, pokeball.c) ─────────────────
// 1:1 `ballAnimActive:1` (TRUE during the send-out anim of a battler, set by
// DoPokeballSendOutAnimation, cleared by HandleBallAnimEnd) + `waitForCry:1` (TRUE
// while the cry of the released mon plays, Task_PlayCryWhenReleasedFromBall).
const _ballAnimActive: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);
const _waitForCry: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);

// ─── struct BattleHealthboxInfo (bounce, battle_main.c DoBounceEffect/EndBounceEffect) ─
// 1:1 `healthboxIsBouncing:1` / `battlerIsBouncing:1` + `healthboxBounceSpriteId` /
// `battlerBounceSpriteId` (u8). Stored as an OBJECT PER BATTLER (not separate arrays) because
// DoBounceEffect/EndBounceEffect MUTATE these fields directly via the struct pointer
// (`gBattleSpritesDataPtr->healthBoxesData[b].healthboxIsBouncing = 1`) -> a stable,
// mutable reference is needed, exactly like the decomp struct.
interface BattleHealthboxBounceInfo {
  healthboxIsBouncing: number;
  battlerIsBouncing: number;
  healthboxBounceSpriteId: number;
  battlerBounceSpriteId: number;
}
const _healthBoxesData: BattleHealthboxBounceInfo[] = Array.from(
  { length: MAX_BATTLERS_COUNT },
  () => ({ healthboxIsBouncing: 0, battlerIsBouncing: 0, healthboxBounceSpriteId: 0, battlerBounceSpriteId: 0 }),
);

// ─── struct BattleHealthboxInfo (party summary, battle_interface.c) ─────────
// 1:1 `partyStatusSummaryShown:1` (bar+balls displayed for this battler),
// `partyStatusDelayTimer` (u8, EndDrawPartyStatusSummary waits for >92),
// `opponentDrawPartyStatusSummaryDelay` (u8, the opponent waits 2 frames at the intro).
const _partyStatusSummaryShown: boolean[] = new Array(MAX_BATTLERS_COUNT).fill(false);
const _partyStatusDelayTimer: number[] = new Array(MAX_BATTLERS_COUNT).fill(0);
const _opponentDrawPartyStatusSummaryDelay: number[] = new Array(MAX_BATTLERS_COUNT).fill(0);

// 1:1 `gBattleSpritesDataPtr->animationData->field_9_x1C`: counts the active
// party-summary bars at the intro — the RESOURCES (tiles/pal per tag) are only
// freed when it drops back to 0 (Task_HidePartyStatusSummary_BattleStart_2).
let _summaryBarsActive = 0;

// ─── struct BattleAnimationInfo (animationData, singleton) ──────────────────
// 1:1 `introAnimActive:1` (TRUE during the intro sending out both sides in a double battle).
let _introAnimActive = false;
// 1:1 `u8 numBallParticles` (battle.h:546) — counts the living ball-opening spark
// sprites; when it drops back to 0 AND no *OpenParticleAnimation task is active, the
// 12 particle tags are freed (DestroyBallOpenAnimationParticle, battle_anim_throw.c:1998-2014).
let _numBallParticles = 0;

/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].animationState`. */
export function getHealthBoxAnimationState(battler: number): number {
  return _animationState[battler] ?? 0;
}
export function setHealthBoxAnimationState(battler: number, v: number): void {
  _animationState[battler] = v & 0xFF;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].specialAnimActive`. */
export function isSpecialAnimActive(battler: number): boolean {
  return !!_specialAnimActive[battler];
}
export function setSpecialAnimActive(battler: number, v: boolean): void {
  _specialAnimActive[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].statusAnimActive`. */
export function isStatusAnimActive(battler: number): boolean {
  return !!_statusAnimActive[battler];
}
export function setStatusAnimActive(battler: number, v: boolean): void {
  _statusAnimActive[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->battlerData[b].invisible`. */
export function isBattlerDataInvisible(battler: number): boolean {
  return !!_battlerInvisible[battler];
}
export function setBattlerDataInvisible(battler: number, v: boolean): void {
  _battlerInvisible[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->battlerData[b].behindSubstitute`. */
export function isBehindSubstitute(battler: number): boolean {
  return !!_behindSubstitute[battler];
}
export function setBehindSubstitute(battler: number, v: boolean): void {
  _behindSubstitute[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->battlerData[b].transformSpecies` (u16, SPECIES_NONE=0
 *  outside Transform). Written by HandleSpeciesGfxDataChange (Transform); READ by
 *  BattleLoad{Opponent,Player}MonSpriteGfx (the transformed mon keeps the target's
 *  pic on reload); reset by ClearTemporarySpeciesSpriteData (switch/KO). */
const _transformSpecies: number[] = new Array(MAX_BATTLERS_COUNT).fill(0);
export function getTransformSpecies(battler: number): number {
  return _transformSpecies[battler] ?? 0;
}
export function setTransformSpecies(battler: number, species: number): void {
  _transformSpecies[battler] = species & 0xFFFF;
}
/** Reset transformSpecies (called by the module's full reset). */
export function resetTransformSpecies(): void {
  _transformSpecies.fill(0);
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].ballAnimActive`. */
export function isBallAnimActive(battler: number): boolean {
  return !!_ballAnimActive[battler];
}
export function setBallAnimActive(battler: number, v: boolean): void {
  _ballAnimActive[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].waitForCry`. */
export function isWaitForCry(battler: number): boolean {
  return !!_waitForCry[battler];
}
export function setWaitForCry(battler: number, v: boolean): void {
  _waitForCry[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].partyStatusSummaryShown`. */
export function isPartyStatusSummaryShown(battler: number): boolean {
  return !!_partyStatusSummaryShown[battler];
}
export function setPartyStatusSummaryShown(battler: number, v: boolean): void {
  _partyStatusSummaryShown[battler] = v;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].partyStatusDelayTimer`. */
export function getPartyStatusDelayTimer(battler: number): number {
  return _partyStatusDelayTimer[battler] ?? 0;
}
export function setPartyStatusDelayTimer(battler: number, v: number): void {
  _partyStatusDelayTimer[battler] = v & 0xFF;
}
/** 1:1 `gBattleSpritesDataPtr->healthBoxesData[b].opponentDrawPartyStatusSummaryDelay`. */
export function getOpponentDrawPartyStatusSummaryDelay(battler: number): number {
  return _opponentDrawPartyStatusSummaryDelay[battler] ?? 0;
}
export function setOpponentDrawPartyStatusSummaryDelay(battler: number, v: number): void {
  _opponentDrawPartyStatusSummaryDelay[battler] = v & 0xFF;
}
/** 1:1 `animationData->field_9_x1C` (counter of active party-summary bars). */
export function incSummaryBarsActive(): void { _summaryBarsActive++; }
export function decSummaryBarsActive(): void { if (_summaryBarsActive > 0) _summaryBarsActive--; }
export function getSummaryBarsActive(): number { return _summaryBarsActive; }

/** 1:1 `gBattleSpritesDataPtr->animationData->introAnimActive`. */
export function isIntroAnimActive(): boolean {
  return _introAnimActive;
}
export function setIntroAnimActive(v: boolean): void {
  _introAnimActive = v;
}
/** 1:1 `gBattleSpritesDataPtr->animationData->numBallParticles` (u8 — the
 *  & 0xFF reproduces the u8 wrap of the C decrement). */
export function getNumBallParticles(): number {
  return _numBallParticles;
}
export function setNumBallParticles(v: number): void {
  _numBallParticles = v & 0xFF;
}
/** 1:1 `&gBattleSpritesDataPtr->healthBoxesData[battler]` (bounce subset). Returns
 *  the mutable OBJECT per battler (DoBounceEffect/EndBounceEffect write into it). null if OOB. */
export function getHealthBoxBounceData(battler: number): BattleHealthboxBounceInfo | null {
  return _healthBoxesData[battler] ?? null;
}

/** 1:1 decomp `void ClearSpritesHealthboxAnimData(void)` (battle_gfx_sfx_util.c):
 *    memset(healthBoxesData, 0, …) ; memset(animationData, 0, …)
 *  = resets the HEALTHBOX fields (anim/special/status/ball/cry/bounce/party-summary)
 *  + ANIMATION (intro/summary count) — NOT battlerData (behindSubstitute survives the
 *  reshow: a mon behind a Substitute keeps it after the party menu) nor battleBars.
 *  Called by the reshow case 5 (reshow_battle_screen.c:79). */
export function ClearSpritesHealthboxAnimData(): void {
  _animationState.fill(0);
  _specialAnimActive.fill(false);
  _statusAnimActive.fill(false);
  _ballAnimActive.fill(false);
  _waitForCry.fill(false);
  _partyStatusSummaryShown.fill(false);
  _partyStatusDelayTimer.fill(0);
  _opponentDrawPartyStatusSummaryDelay.fill(0);
  _summaryBarsActive = 0;
  _introAnimActive = false;
  _numBallParticles = 0;
  for (const d of _healthBoxesData) {
    d.healthboxIsBouncing = 0; d.battlerIsBouncing = 0;
    d.healthboxBounceSpriteId = 0; d.battlerBounceSpriteId = 0;
  }
}

/** Full reset (= fresh alloc of gBattleSpritesDataPtr at each battle,
 *  battle_main.c BattleStartClearSetData → AllocateBattleResources). */
export function resetBattleSpritesData(): void {
  _animationState.fill(0);
  _specialAnimActive.fill(false);
  _statusAnimActive.fill(false);
  _behindSubstitute.fill(false);
  _battlerInvisible.fill(false);
  _transformSpecies.fill(0);
  _ballAnimActive.fill(false);
  _waitForCry.fill(false);
  _partyStatusSummaryShown.fill(false);
  _partyStatusDelayTimer.fill(0);
  _opponentDrawPartyStatusSummaryDelay.fill(0);
  _summaryBarsActive = 0;
  _introAnimActive = false;
  _numBallParticles = 0;
  // In-place mutation (stable refs): DoBounceEffect re-fetches each frame, but
  // a bouncer in progress may hold a ref -> we reset to 0 without recreating the object.
  for (const d of _healthBoxesData) {
    d.healthboxIsBouncing = 0; d.battlerIsBouncing = 0;
    d.healthboxBounceSpriteId = 0; d.battlerBounceSpriteId = 0;
  }
}

// ─── Registration on globalThis.__battleSpritesData (= surface read by the
//     controllers via lazy lookup, to avoid ESM cycles). MERGES with
//     any existing backing (clearTemporarySpeciesSpriteData/gBattleControllerData
//     stay no-op if not defined elsewhere = optional chaining on the caller side). ──
const _g = globalThis as Record<string, unknown>;
_g.__battleSpritesData = Object.assign(
  (_g.__battleSpritesData as Record<string, unknown> | undefined) ?? {},
  {
    getHealthBoxAnimationState, setHealthBoxAnimationState,
    isSpecialAnimActive, setSpecialAnimActive,
    isStatusAnimActive, setStatusAnimActive,
    isBehindSubstitute, setBehindSubstitute,
    // battlerData.invisible (consumed by AnimTask_SetAttackerInvisibleWaitForSignal
    // 1:1 — the LOGICAL flag saved/restored, not sprite.invisible).
    isBattlerDataInvisible, setBattlerDataInvisible,
    isBallAnimActive, setBallAnimActive,
    getHealthBoxBounceData,
    // 1:1 decomp `ClearSpritesHealthboxAnimData` (reshow case 5): resets the bounce flags
    // (healthboxIsBouncing/battlerIsBouncing). It was NOT exposed -> the reshow called it
    // as a no-op -> on reshow, ResetSpriteData destroys the bounce tickers but the flags
    // stayed at 1 (stale ids) -> DoBounceEffect in the menu thought the bounce was active and
    // SKIPPED -> the mon+healthbox bobbing froze after a switch/return from the menu.
    resetBattleSpritesData,
  },
);

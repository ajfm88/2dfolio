/**
 * load_save.ts — Hooks 1:1 decomp `src/load_save.c`.
 *
 * Source of truth (= NEVER diverge):
 *   - `refs/pokeemeraude/src/load_save.c`
 *   - `refs/pokeemeraude/src/save.c` (TrySavingData)
 *   - `refs/pokeemeraude/src/overworld.c` (SetContinueGameWarp*)
 *
 * Pattern 1:1 decomp save flow:
 *   1. SAVE :
 *      a. SetContinueGameWarpStatusToDynamicWarp()
 *         (= `gSaveBlock1Ptr->continueGameWarp = gSaveBlock1Ptr->dynamicWarp`)
 *      b. CopyPartyAndObjectsToSave()
 *         = SavePlayerParty() + SaveObjectEvents()
 *         (= `gSaveBlock1Ptr->playerParty[i] = gPlayerParty[i]` +
 *            `gSaveBlock1Ptr->objectEvents[i] = gObjectEvents[i]`)
 *      c. SaveMapView() (= snapshot of 256 metatiles around the player)
 *      d. WriteSaveBlocks (= TrySavingData)
 *
 *   2. LOAD :
 *      a. LoadGameSave (= read sectors + checksum + alternation)
 *      b. CB2_ContinueSavedGame → LoadMap at block1.location
 *      c. CopyPartyAndObjectsFromSave()
 *         = LoadPlayerParty() + LoadObjectEvents()
 *      d. SetPlayerCoordsFromWarp (= use location.warpId, location.x/y, or
 *         center map)
 */

import {
  type SaveBlock1, type ObjectEventSnapshot, type Coords16,
  emptySaveBlock1,
} from './engine/save/save-blocks';
import { GetSaveBlock1, GetSaveBlock2 } from './save';
import { SetSaveBlock1 } from './engine/save/save-block-state';
import { SetBagItemsPointers } from './engine/bag/bag';
import { SetDecorationInventoriesPointers } from './decoration_inventory';
import { RefreshPlayerPartyViews, gPlayerParty, createEmptyPokemon, PARTY_SIZE, CopyMon, CalculatePlayerPartyCount, type Pokemon } from './engine/battle/party-storage';
import {
  gObjectEvents, OBJECT_EVENTS_COUNT, type ObjectEvent,
  SetObjectEventSpritePosToMapCoords,
} from './event_object_movement';
import { GetPlayerFacingDirection } from './field_player_avatar';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { GetCameraTopLeftCoords } from './field_camera';
import { SaveMapView, MAP_OFFSET } from './fieldmap';

// ─── ObjectEvent ↔ ObjectEventSnapshot mapping ──────────────────────────────

/** Snapshot a live ObjectEvent (= runtime fields web-port enriched) into
 *  a persistable ObjectEventSnapshot (= 1:1 decomp struct ObjectEvent fields). */
function objectEventToSnapshot(npc: ObjectEvent): ObjectEventSnapshot {
  return {
    active: npc.active ? 1 : 0,
    singleMovementActive: 0,
    triggerGroundEffectsOnMove: 0,
    triggerGroundEffectsOnStop: 0,
    disableCoveringGroundEffects: 0,
    landingJump: 0,
    heldMovementActive: 0,
    heldMovementFinished: 0,
    frozen: npc.frozen ? 1 : 0,
    facingDirectionLocked: 0,
    disableAnim: 0,
    enableAnim: 0,
    inanimate: 0,
    invisible: npc.invisible ? 1 : 0,
    offScreen: 0,
    trackedByCamera: 0,
    isPlayer: npc.localId === 0xFF ? 1 : 0,
    hasReflection: 0,
    inShortGrass: 0,
    inShallowFlowingWater: 0,
    inSandPile: 0,
    inHotSprings: 0,
    hasShadow: 0,
    spriteAnimPausedBackup: 0,
    spriteAffineAnimPausedBackup: 0,
    disableJumpLandingGroundEffect: 0,
    fixedPriority: 0,
    hideReflection: 0,
    spriteId: npc.spriteId,
    graphicsId: npc.graphicsId,
    movementType: npc.movementType,
    trainerType: 0,
    localId: npc.localId,
    mapNum: 0,                  // web port uses mapId string
    mapGroup: 0,
    mapId: npc.mapId,
    currentElevation: 0,
    previousElevation: 0,
    initialCoords: { x: npc.initialCoordsX, y: npc.initialCoordsY },
    currentCoords: { x: npc.currentCoordsX, y: npc.currentCoordsY },
    previousCoords: { x: npc.previousCoordsX, y: npc.previousCoordsY },
    facingDirection: npc.facingDirection,
    movementDirection: npc.walkDirection,
    rangeX: npc.movementRangeX,
    rangeY: npc.movementRangeY,
    fieldEffectSpriteId: 0,
    warpArrowSpriteId: 0,
    movementActionId: 0,
    trainerRange_berryTreeId: 0,
    currentMetatileBehavior: 0,
    previousMetatileBehavior: 0,
    previousMovementDirection: 0,
    directionSequenceIndex: npc.directionSeqIdx,
    playerCopyableMovement: 0,
  };
}

/** Apply a persisted snapshot to a live ObjectEvent. Used when resuming
 *  a save: after the map has been loaded and the NPCs spawned from their
 *  template, we apply their saved positions/states. */
function applySnapshotToObjectEvent(npc: ObjectEvent, snap: ObjectEventSnapshot): void {
  npc.active = snap.active !== 0;
  npc.invisible = snap.invisible !== 0;
  npc.frozen = snap.frozen !== 0;
  npc.localId = snap.localId;
  npc.mapId = snap.mapId ?? '';
  npc.facingDirection = snap.facingDirection;
  npc.initialCoordsX = snap.initialCoords.x;
  npc.initialCoordsY = snap.initialCoords.y;
  npc.currentCoordsX = snap.currentCoords.x;
  npc.currentCoordsY = snap.currentCoords.y;
  npc.previousCoordsX = snap.previousCoords.x;
  npc.previousCoordsY = snap.previousCoords.y;
  npc.directionSeqIdx = snap.directionSequenceIndex;
  npc.walkDirection = snap.movementDirection;
  // graphics/movement type: only if snap has valid values.
  if (snap.graphicsId) npc.graphicsId = snap.graphicsId as string;
  if (snap.movementType) npc.movementType = snap.movementType as string;
  npc.movementRangeX = snap.rangeX;
  npc.movementRangeY = snap.rangeY;
  // FIX bug "npc reset but not their hitbox": collision reads currentCoords
  // (restored above) but the sprite is driven by worldX/Y → re-anchor
  // the sprite to the restored pos (1:1 decomp SetSpritePosToMapCoords; otherwise
  // sprite at the template ≠ hitbox at the saved pos). Must be AFTER currentCoords
  // + walkDirection (the helper cuts the residual walk = NPC at rest).
  // Post R3 refactor: currentCoords INTERNAL → convert to LOGICAL for the
  // signature of SetObjectEventSpritePosToMapCoords which expects LOGICAL.
  SetObjectEventSpritePosToMapCoords(npc, npc.currentCoordsX - MAP_OFFSET, npc.currentCoordsY - MAP_OFFSET);
}

// ─── Public API 1:1 decomp ──────────────────────────────────────────────────

/** 1:1 decomp `void ClearSav1(void)` (load_save.c:64-67):
 *  CpuFill16(0, &gSaveblock1, sizeof) → ours: SaveBlock1 ← zeroed struct
 *  (emptySaveBlock1) + re-wiring of the derived pointers (gBagPockets +
 *  gDecorationInventories point at the new object — 1:1 load_save.c:80
 *  SetSaveBlocksPointers does the same after the ASLR move). Does NOT erase the
 *  flash, SaveBlock2 or the PC storage. Called by NewGameInitData. */
export function ClearSav1(): void {
  SetSaveBlock1(emptySaveBlock1());
  SetBagItemsPointers();
  SetDecorationInventoriesPointers();
}

/** 1:1 decomp `SaveObjectEvents(void)` (load_save.c:180).
 *  Snapshot all live gObjectEvents → block1.objectEvents persisted.
 *  Includes the player (= localId 0xFF in our runtime, live position). */
export function SaveObjectEvents(): void {
  const block1 = GetSaveBlock1();
  block1.objectEvents = [];
  for (let i = 0; i < OBJECT_EVENTS_COUNT; i++) {
    const npc = gObjectEvents[i];
    if (!npc) continue;
    block1.objectEvents.push(objectEventToSnapshot(npc));
  }
}

/** 1:1 decomp `LoadObjectEvents(void)` (load_save.c:188).
 *  Apply the persisted snapshots to the live gObjectEvents. To call AFTER the
 *  initial spawn of the NPCs from their template (= overrides the positions
 *  default with the saved positions). */
export function LoadObjectEvents(): void {
  const block1 = GetSaveBlock1();
  if (!block1.objectEvents || block1.objectEvents.length === 0) return;
  // Audit session 126 fix: do NOT apply the snaps that are not from the
  // current map. Without this check, after a Truck warp → MaysHouse_1F, the snaps
  // MOVING_BOX (= Truck NPCs) with localId 1,2,3 matched the NEW NPCs
  // MaysHouse (= Mom/Vigoroth/Vigoroth also localId 1,2,3) → applySnapshot
  // OVERWRITES the new NPCs with MOVING_BOX → 1) visual zombies, 2) blocks
  // the player because (2,3) becomes a collidable MOVING_BOX.
  // The 1:1 decomp does not have this problem because the NPC indexes (= sObjectEvents[i])
  // are stable within a map AND the saves contain mapId-tagged snaps.
  // Our runtime spawns dynamically → matching by localId alone is ambiguous
  // between maps. Added the mapId check.
  const currentMapId = (block1 as { __mapId?: string }).__mapId ?? '';
  for (let i = 0; i < OBJECT_EVENTS_COUNT && i < block1.objectEvents.length; i++) {
    const snap = block1.objectEvents[i];
    if (!snap || !snap.active) continue;
    // Skip the snaps of another map (= NPCs persisted from a previous session/map
    // previous). If snap.mapId is empty (= old snap without mapId), apply
    // for compat (= old save format).
    if (snap.mapId && currentMapId && snap.mapId !== currentMapId) continue;
    // Match by localId (= NPCs spawned from template have their localId set).
    const target = gObjectEvents.find(npc => npc.active && npc.localId === snap.localId);
    if (target) applySnapshotToObjectEvent(target, snap);
  }
}

/** 1:1 decomp `SavePlayerParty(void)` (load_save.c:155 or similar).
 *  Sync `gPlayerParty` → `block1.playerParty`. Our web port uses
 *  `block1.playerParty` directly as the source of truth (= shared), so
 *  this function is mainly a sync of `playerPartyCount`. */
export function SavePlayerParty(): void {
  const block1 = GetSaveBlock1();
  block1.playerPartyCount = block1.playerParty.length;
}

/** 1:1 decomp `LoadPlayerParty(void)` (load_save.c:170): `gPlayerParty[i] = block1.playerParty[i]`.
 *  block1.playerParty (deserialized from the save = flat NUMERIC Pokemon, compact) → copied into the
 *  gPlayerParty slots (the source of truth), empty padding beyond. Then RefreshPlayerPartyViews
 *  re-sets block1.playerParty = refs to the slots. (Former PokemonInstance conversion removed:
 *  view layer collapsed 2026-07-02.) */
export function LoadPlayerParty(): void {
  const block1 = GetSaveBlock1();
  const saved = block1.playerParty;  // Pokemon[] (compact, from the save)
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (i < saved.length && saved[i]) Object.assign(gPlayerParty[i], saved[i]);
    else Object.assign(gPlayerParty[i], createEmptyPokemon());
  }
  RefreshPlayerPartyViews();  // block1.playerParty ← numeric refs to the gPlayerParty slots
}

/** DEDICATED backup buffer (deep copy) of the player party for the MULTI battle (Steven Mossdeep,
 *  Battle Tent). 1:1 role of decomp `SavePlayerParty`/`LoadPlayerParty` (load_save.c:160/170):
 *  backup gPlayerParty BEFORE `ReducePlayerPartyToSelectedMons` + `FillPartnerParty` (which set
 *  the partner's mons in slots 4-6), restore AFTER the battle.
 *
 *  ⚠️ TRAP (paid for): in the decomp the backup goes to `gSaveBlock1Ptr->playerParty` (REAL storage,
 *  distinct from gPlayerParty). In the port, `block1.playerParty` is ALIASED to gPlayerParty
 *  (RefreshPlayerPartyViews = numeric refs) → copying gPlayerParty into it saves NOTHING. We
 *  therefore MATERIALISE a separate buffer (field-by-field deep copy via CopyMon, as
 *  ReducePlayerPartyToSelectedMons). This backup is the FRONTIER role (mem-to-mem) — DISTINCT from
 *  `SavePlayerParty`/`LoadPlayerParty` above, which serve the SAVE system (CopyPartyAndObjectsTo/
 *  FromSave, account sync via the alias). The two cannot be merged: the save system
 *  Load reads block1.playerParty (data deserialized on RESUME), the frontier reads THIS buffer. */
const sSavedPlayerParty: Pokemon[] = [];

/** 1:1 role of decomp `SavePlayerParty(void)` (load_save.c:160), FRONTIER variant (mem-to-mem, buffer
 *  dedicated — cf. sSavedPlayerParty). Deep copy gPlayerParty → backup before the multi party reduction. */
export function SavePlayerPartyBackup(): void {
  sSavedPlayerParty.length = 0;
  for (let i = 0; i < PARTY_SIZE; i++) {
    const mon = createEmptyPokemon();
    CopyMon(mon, gPlayerParty[i]);
    sSavedPlayerParty.push(mon);
  }
}

/** 1:1 role of decomp `LoadPlayerParty(void)` (load_save.c:170), FRONTIER variant. Restore gPlayerParty
 *  ← backup after the multi battle (undoes ReducePlayerPartyToSelectedMons + FillPartnerParty). */
export function LoadPlayerPartyBackup(): void {
  if (sSavedPlayerParty.length === 0) return;  // no backup in flight → safe no-op
  for (let i = 0; i < PARTY_SIZE; i++) {
    if (sSavedPlayerParty[i]) CopyMon(gPlayerParty[i], sSavedPlayerParty[i]);
  }
  CalculatePlayerPartyCount();
  RefreshPlayerPartyViews();  // re-aligns block1.playerParty (refs) to the restored slots
}

/** 1:1 decomp `CopyPartyAndObjectsToSave(void)` (load_save.c:196). */
export function CopyPartyAndObjectsToSave(): void {
  SavePlayerParty();
  SaveObjectEvents();
}

/** 1:1 decomp `CopyPartyAndObjectsFromSave(void)` (load_save.c:202). */
export function CopyPartyAndObjectsFromSave(): void {
  LoadPlayerParty();
  LoadObjectEvents();
}

/** 1:1 decomp `ClearContinueGameWarpStatus(void)` (load_save.c:139):
 *  `gSaveBlock2Ptr->specialSaveWarpFlags &= ~CONTINUE_GAME_WARP`. */
export function ClearContinueGameWarpStatus(): void {
  GetSaveBlock2().specialSaveWarpFlags &= ~0x4;
}

/** 1:1 decomp `SetContinueGameWarpStatus(void)` (load_save.c:144):
 *  `gSaveBlock2Ptr->specialSaveWarpFlags |= CONTINUE_GAME_WARP`.
 *  Called by GameClear (post_battle_event_funcs.c) → on Continue, the boot
 *  must warp to `continueGameWarp` (the player's room) instead of the
 *  saved position. */
export function SetContinueGameWarpStatus(): void {
  GetSaveBlock2().specialSaveWarpFlags |= 0x4;  // CONTINUE_GAME_WARP = 0x4
}

/** 1:1 decomp `SetContinueGameWarpStatusToDynamicWarp(void)` (load_save.c:149).
 *  Set `block1.continueGameWarp = block1.dynamicWarp` + flag CONTINUE_GAME_WARP.
 *
 *  ⚠️ **DO NOT CALL on a normal save**: binary analysis of a real .sav ROM
 *  Emerald (= save in truck) shows that `specialSaveWarpFlags = 0` and
 *  `continueGameWarp = zeros`. The decomp `start_menu.c` SETS the flag then
 *  CLEARS via ClearContinueGameWarpStatus2 in the same save flow (= timing
 *  async / write incremental over frames), persisted result = flag CLEAR.
 *
 *  This fn is kept for the special cases where we want to explicitly force
 *  a warp on Continue (= post-Battle Frontier, contest, link-trade exit). */
export function SetContinueGameWarpStatusToDynamicWarp(): void {
  const block1 = GetSaveBlock1();
  block1.continueGameWarp = { ...block1.dynamicWarp };
  // Also propagate the custom mapId string for the web port bridge.
  const dwMapId = (block1 as { __dynamicWarpMapId?: string }).__dynamicWarpMapId;
  if (dwMapId) {
    (block1 as { __mapId?: string }).__mapId = dwMapId;
  }
  // Set CONTINUE_GAME_WARP bit in specialSaveWarpFlags.
  const block2 = GetSaveBlock2();
  block2.specialSaveWarpFlags |= 0x4;  // CONTINUE_GAME_WARP = 0x4
}

/** 1:1 decomp `ClearContinueGameWarpStatus2(void)` (load_save.c:155). */
export function ClearContinueGameWarpStatus2(): void {
  const block2 = GetSaveBlock2();
  block2.specialSaveWarpFlags &= ~0x4;
}

/** 1:1 decomp `UseContinueGameWarp(void)` (load_save.c:134).
 *  Returns true if the CONTINUE_GAME_WARP flag is set in specialSaveWarpFlags. */
export function UseContinueGameWarp(): boolean {
  return (GetSaveBlock2().specialSaveWarpFlags & 0x4) !== 0;
}

/** Web-port helper: syncs the player's current position to `block1.pos`.
 *  To call before the save so that pos reflects where the player REALLY is.
 *
 *  ⚠️ Source of truth: `gPlayerAvatar.x/y` is updated at each player
 *  step (= player-avatar.ts:706 in CameraUpdate). This is the
 *  LOGICAL position of the player. `_camPos` (field-camera.ts) can diverge beyond
 *  the map bounds (= small maps with camera scroll), so less
 *  reliable as a source for the save.
 *
 *  Also preserves `__facing` for the spawn direction on resume. */
export function SyncPlayerPositionToBlock(): void {
  const block1 = GetSaveBlock1();
  // gPlayerAvatar is the primary source (= updated at each step).
  // If gPlayerAvatar is not initialised (= boot before the 1st map load), fallback
  // to _camPos (= field-camera).
  const gpaX = gSaveBlock1Ptr.pos.x;
  const gpaY = gSaveBlock1Ptr.pos.y;
  const cp = GetCameraTopLeftCoords();
  let x = gpaX;
  let y = gpaY;
  if (x === 0 && y === 0) {
    if (cp.x >= 0 && cp.y >= 0 && (cp.x !== 0 || cp.y !== 0)) {
      x = cp.x;
      y = cp.y;
    }
  }
  // Sanitize : reject negative values (= invalid map coord).
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  block1.pos = { x, y };
  (block1 as { __facing?: number }).__facing = GetPlayerFacingDirection();
  // Debug log: helps diagnose why pos is (0,0) at save time.
  console.log(`[SyncPlayerPositionToBlock] gSaveBlock1Ptr.pos=(${gpaX},${gpaY}) camPos=(${cp.x},${cp.y}) → block1.pos=(${x},${y}) facing=${GetPlayerFacingDirection()}`);
}

/** Web-port helper: syncs the current map to `block1.location` and updates
 *  `block1.__mapId`. To call on map load (= each warp). */
export function SetCurrentMapLocation(mapId: string, x: number, y: number, warpId = -1): void {
  const block1 = GetSaveBlock1();
  block1.location = { mapGroup: 0, mapNum: 0, warpId, x, y };
  (block1 as { __mapId?: string }).__mapId = mapId;
  // Also syncs the initial block1.pos to the spawn position.
  block1.pos = { x, y };
}

// ─── ObjectEventTemplate coords (= 1:1 decomp `setobjectxyperm` opcode) ──────

/** 1:1 decomp `void SetObjEventTemplateCoords(u8 localId, s16 x, s16 y)`
 *  (overworld.c:490) :
 *    struct ObjectEventTemplate *savObjTemplates = gSaveBlock1Ptr->objectEventTemplates;
 *    for (i = 0; i < OBJECT_EVENT_TEMPLATES_COUNT; i++)
 *        if (savObjTemplates[i].localId == localId)
 *            { savObjTemplates[i].x = x; y = y; return; }
 *
 *  Web-port extension: adds a `mapId` field to identify the template
 *  cross-map (the decomp ROM reloads `objectEventTemplates[]` from mapHeader
 *  on each map switch via `LoadObjectEvents`; our port persists cross-
 *  map via the `mapId` field for the `?nointro` mods). If there is no template
 *  match, it adds a new one (= non-1:1 behaviour but necessary for
 *  our boot-mode preset flow).
 *
 *  Called by `setobjectxyperm` scrcmd.c:1093 + via the boot-mode preset hack. */
export function SetObjEventTemplateCoords(mapId: string, localId: number | string, x: number, y: number): void {
  const block1 = GetSaveBlock1();
  const templates = block1.objectEventTemplates;
  const localIdNum = typeof localId === 'number' ? localId : 0; // string localId = web-port; numeric = decomp
  for (const t of templates) {
    const idMatch = typeof localId === 'string'
      ? (t as { localIdRaw?: string }).localIdRaw === localId
      : t.localId === localIdNum;
    if (idMatch && (!t.mapId || t.mapId === mapId)) {
      t.x = x;
      t.y = y;
      t.mapId = mapId;
      return;
    }
  }
  // No template found: append new (= web-port persistence helper).
  templates.push({
    localId: localIdNum,
    graphicsId: 0,
    kind: 0,
    x, y,
    elevation: 0,
    movementType: 0,
    movementRangeX: 0,
    movementRangeY: 0,
    trainerType: 0,
    trainerRange_berryTreeId: 0,
    script: '',
    flagId: 0,
    mapId,
    ...(typeof localId === 'string' ? { localIdRaw: localId } : {}),
  } as never);
}

/** Web-port helper: lookup of coords override for a (mapId, localId).
 *  Returns undefined if there is no override = the template must use the default
 *  mapHeader coords. */
export function GetObjEventTemplateCoords(mapId: string, localId: number | string): { x: number; y: number } | undefined {
  const block1 = GetSaveBlock1();
  for (const t of block1.objectEventTemplates) {
    if (t.mapId !== mapId) continue;
    const idMatch = typeof localId === 'string'
      ? (t as { localIdRaw?: string }).localIdRaw === localId
      : t.localId === localId;
    if (idMatch) return { x: t.x, y: t.y };
  }
  return undefined;
}

// ─── 1:1 STRICT decomp `LoadObjEventTemplatesFromHeader` (overworld.c:469-478) ──
/**
 *  void LoadObjEventTemplatesFromHeader(void)
 *  {
 *      // Clear map object templates
 *      CpuFill32(0, gSaveBlock1Ptr->objectEventTemplates,
 *                sizeof(gSaveBlock1Ptr->objectEventTemplates));
 *
 *      // Copy map header events to save block
 *      CpuCopy32(gMapHeader.events->objectEvents,
 *                gSaveBlock1Ptr->objectEventTemplates,
 *                gMapHeader.events->objectEventCount * sizeof(struct ObjectEventTemplate));
 *  }
 *
 *  Called by `LoadMapFromCameraTransition` (overworld.c:796) AND
 *  `LoadMapFromWarp` (overworld.c:840) — so on EVERY normal map switch
 *  (cross-border or warp). The decomp WIPES the saveblock templates then copies
 *  from mapHeader → the previous setobjectxyperm calls ARE LOST on the map
 *  switch. This is intentional: OnTransition fires afterwards and re-applies
 *  the setobjectxyperm calls according to the current state of the vars.
 *
 *  Our port had the opposite (= persistent cross-map overlay) → user bug
 *  2026-05-24 "MOM comes back in front of the TV when leaving/entering the house". Fix 1:1
 *  strict: wipe the saveblock on map switch.
 */
export function LoadObjEventTemplatesFromHeader(mapId: string, headerTemplates: ReadonlyArray<{ localId: number; localIdRaw?: string; graphicsId: number | string; graphicsIdRaw?: string; kind: number; x: number; y: number; elevation: number; movementType: number | string; movementTypeRaw?: string; movementRangeX: number; movementRangeY: number; trainerType: number; trainerRange_berryTreeId: number; script: string; flagId: number | string }>): void {
  const block1 = GetSaveBlock1();
  // 1:1 decomp CpuFill32: clear all templates.
  // Our port: removes all the templates for this mapId (= overlay cleanup).
  // Divergence note: the decomp wipes the global array of 64 entries for all
  // maps. Our port keeps a mapId field → wipes only the entries of this
  // map. Behaviourally equivalent: on the next spawn of this map, the
  // saveblock just contains the fresh templates from mapHeader (no overlay).
  block1.objectEventTemplates = block1.objectEventTemplates.filter(
    (t: { mapId?: string }) => t.mapId !== mapId,
  );
  // 1:1 decomp CpuCopy32: copy mapHeader events → saveblock.
  // A10: also copy the *Raw fields (graphicsIdRaw, localIdRaw, movementTypeRaw)
  // so that SpawnObjectEventsOnMap can iterate the saveblock directly
  // (= 1:1 decomp event_object_movement.c:1666 reads the saveblock, not mapHeader).
  for (const ht of headerTemplates) {
    block1.objectEventTemplates.push({
      localId: ht.localId,
      localIdRaw: ht.localIdRaw,
      graphicsId: ht.graphicsId,
      graphicsIdRaw: ht.graphicsIdRaw,
      kind: ht.kind,
      x: ht.x,
      y: ht.y,
      elevation: ht.elevation,
      movementType: ht.movementType,
      movementTypeRaw: ht.movementTypeRaw,
      movementRangeX: ht.movementRangeX,
      movementRangeY: ht.movementRangeY,
      trainerType: ht.trainerType,
      trainerRange_berryTreeId: ht.trainerRange_berryTreeId,
      script: ht.script,
      flagId: ht.flagId,
      mapId,
    } as never);
  }
}

// ─── Current map helpers (= 1:1 decomp `gSaveBlock1Ptr->location` + `pos`) ──

/** 1:1 decomp accessor: composite `{ name, x, y, facing? }` from
 *  `gSaveBlock1Ptr->location` + `gSaveBlock1Ptr->pos` + `__mapId/__facing`
 *  overlay (= our web port stores the mapId string and facing in addition). */
export function GetCurrentMap(): { name: string; x: number; y: number; facing?: number } | undefined {
  const block1 = GetSaveBlock1();
  const loc = block1.location;
  const mapId = (block1 as { __mapId?: string }).__mapId;
  // location invalid sentinel: (-1, -1, -1, -1, -1) after emptySaveBlock1
  // OR (0, 0, 0, 0, 0) before WarpIntoMap.
  const isDummy = (loc.mapGroup === -1 && loc.mapNum === -1)
               || (loc.mapGroup === 0 && loc.mapNum === 0 && !mapId);
  if (isDummy || !mapId) return undefined;
  // 1:1 decomp: pos is the current position of the player (= updated by
  // CameraMove). If pos is invalid (= initial 0, 0), fall back to location.x/y.
  const px = (block1.pos.x === 0 && block1.pos.y === 0 && loc.x >= 0) ? loc.x : block1.pos.x;
  const py = (block1.pos.x === 0 && block1.pos.y === 0 && loc.y >= 0) ? loc.y : block1.pos.y;
  return { name: mapId, x: px, y: py, facing: (block1 as { __facing?: number }).__facing };
}

/** 1:1 strict setter: update `gSaveBlock1Ptr->location` + `pos` + overlay
 *  `__mapId/__facing` from the composite. v=undefined → clear (= sentinel). */
export function SetCurrentMap(v: { name: string; x: number; y: number; facing?: number } | undefined): void {
  const block1 = GetSaveBlock1();
  if (!v) {
    // Clear → reset location + pos to invalid sentinel.
    block1.location = { mapGroup: -1, mapNum: -1, warpId: -1, x: -1, y: -1 };
    block1.pos = { x: 0, y: 0 };
    delete (block1 as { __mapId?: string }).__mapId;
    delete (block1 as { __facing?: number }).__facing;
    return;
  }
  // 1:1 decomp `WarpIntoMap` flow: location = current map info (= warp dest),
  // pos = spawn coords (= from SetPlayerCoordsFromWarp).
  block1.location = { mapGroup: 0, mapNum: 0, warpId: -1, x: -1, y: -1 };
  block1.pos = { x: v.x, y: v.y };
  (block1 as { __mapId?: string }).__mapId = v.name;
  (block1 as { __facing?: number }).__facing = v.facing;
}

// ─── Full save flow (= 1:1 decomp HandleSavingData) ──────────────────────
//
// `PreSaveSyncBlocks` + `PostLoadApplyBlocks` wrappers REMOVED (= task #3
// elimination). The decomp uses `CopyPartyAndObjectsToSave/
// FromSave` + `SaveMapView` + `SyncPlayerPositionToBlock` directly. The callers
// now call these individual 1:1 decomp helpers directly:
//
//   - `save-system.ts:SaveGame()` → SyncPlayerPositionToBlock +
//     SaveMapView + CopyPartyAndObjectsToSave (= 1:1 HandleSavingData).
//   - `OverworldScene.ts` post-load → CopyPartyAndObjectsFromSave
//     (= 1:1 decomp direct call).

// Re-export for easier access.
export { GetSaveBlock1, GetSaveBlock2, emptySaveBlock1 };

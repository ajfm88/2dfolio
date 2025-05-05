/**
 * scrcmd_object.ts — shared logic for the object-event opcodes (byte-VM path A).
 *
 * The game's object-event handlers are adapted to the web (localIds resolved via
 * findNpcByLocalId/resolveObjectLocalIdRaw, sprite/camera position, player-position
 * unification). To avoid DUPLICATING this logic between the parsed engine
 * (`scrcmd.ts`) and the byte-VM (`scrcmd_bytevm.ts`) — which would create
 * divergence — we extract it here into shared fns that BOTH call.
 *
 * Interface = STRING args (as in the parsed engine); the byte-VM passes `String(num)`
 * (the helpers already have a numeric fallback → match `npc.localId`).
 *
 * 1:1 decomp: scrcmd.c ScrCmd_setobjectxy / setobjectxyperm / removeobject /
 * addobject / showobjectat / hideobjectat.
 */

// Shared helpers: home scrcmd.ts (benign scrcmd ↔ scrcmd_object cycle, functions
// hoisted) + findTemplateByLocalId = adaptation of GetBaseTemplateForObjectEvent (EOM).
import { findNpcByLocalId, resolveObjectLocalIdRaw } from './scrcmd';
import { findTemplateByLocalId } from './event_object_movement';
import { VarGet, FlagSet, FlagClear } from './engine/script/script-vars';
import { MAP_OFFSET, gMapHeader } from './fieldmap';
import { SetObjectEventSpritePosToMapCoords, TrySpawnObjectEvent, gObjectEvents, MoveObjectEventToMapCoords } from './event_object_movement';
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
import { GetCurrentMap, SetObjEventTemplateCoords } from './load_save';
import { getRuntime } from '../harness/runtime/decomp-globals';
import { DestroySprite } from './sprite';

/** 1:1 decomp `ScrCmd_setobjectxy` → TryMoveObjectEventToMapCoords
 *  (event_object_movement.c:2151): logical x/y + MAP_OFFSET then
 *  MoveObjectEventToMapCoords — which does the CameraObjectReset if trackedByCamera
 *  (Birch tutorial fix, verdict wf_6b138a4f-02b). The decomp NEVER writes
 *  gSaveBlock1Ptr.pos here (pos = camera; the former write "pos = single source"
 *  was the faulty adaptation: the camera brought it back to the old anchor). */
export function doSetObjectXY(localIdArg: string, x: number, y: number): void {
  const npc = findNpcByLocalId(localIdArg);
  if (!npc) return;
  MoveObjectEventToMapCoords(npc, x + MAP_OFFSET, y + MAP_OFFSET);
}

/** 1:1 decomp `ScrCmd_setobjectxyperm` → SetObjEventTemplateCoords (persistent). */
export function doSetObjectXYPerm(localIdArg: string, x: number, y: number): void {
  const currentMapId = gMapHeader?.id ?? GetCurrentMap()?.name ?? '';
  // 1:1 decomp `SetObjEventTemplateCoords(localId, x, y)` matches `template->localId == localId`
  // (NUMERIC). The byte-VM (`ScrCmd_setobjectxyperm`) passes `String(localId)`: without this
  // conversion, SetObjEventTemplateCoords tried a match by `localIdRaw` (never equal to
  // "<num>") → appended a BOGUS template (localId 0) instead of mutating the real template. The
  // map-load spawn (SpawnObjectEventsOnMap iterates the saveblock) then placed the NPC at its
  // ROM coords. E.g. LittlerootTown_BrendansHouse_1F OnTransition `MoveMomToDoor`
  // (setobjectxyperm MOM 9,8) was ignored → Mom spawned on her ROM tile (2,6) instead of at the
  // door when moving in. Fix: resolve the numeric id for the 1:1 template match.
  const idForTemplate: number | string = /^-?\d+$/.test(localIdArg) ? parseInt(localIdArg, 10) : localIdArg;
  SetObjEventTemplateCoords(currentMapId, idForTemplate, x, y);
  const npc = findNpcByLocalId(localIdArg);
  if (npc) {
    npc.initialCoordsX = x + MAP_OFFSET;
    npc.initialCoordsY = y + MAP_OFFSET;
    npc.currentCoordsX = x + MAP_OFFSET;
    npc.currentCoordsY = y + MAP_OFFSET;
    npc.previousCoordsX = x + MAP_OFFSET;
    npc.previousCoordsY = y + MAP_OFFSET;
    SetObjectEventSpritePosToMapCoords(npc, x, y);
  }
}

/** 1:1 decomp `ScrCmd_addobject` → TrySpawnObjectEvent (+ clear flag). */
export function doAddObject(localIdArg: string): void {
  const localIdRaw = resolveObjectLocalIdRaw(localIdArg);
  const tpl = gMapHeader?.events?.objectEvents?.find((t) => t.localIdRaw === localIdRaw);
  if (tpl?.flagId) FlagClear(tpl.flagId);
  const rt = getRuntime();
  if (rt) TrySpawnObjectEvent(localIdRaw, rt);
}

/** 1:1 decomp `ScrCmd_removeobject` → set flag + destroy sprite + inactive. */
export function doRemoveObject(localIdArg: string): void {
  const localIdRaw = resolveObjectLocalIdRaw(localIdArg);
  const tpl = gMapHeader?.events?.objectEvents?.find((t) => t.localIdRaw === localIdRaw);
  if (tpl?.flagId) FlagSet(tpl.flagId);
  const npc = gObjectEvents.find((n) => n.active && n.localIdRaw === localIdRaw);
  if (npc) {
    if (npc.spriteId >= 0) {
      try { DestroySprite(npc.spriteId); } catch (e) { console.warn(`[removeobject] DestroySprite ${npc.spriteId} threw:`, e); }
      npc.spriteId = -1;
    }
    npc.active = false;
    npc.invisible = true;
  }
}

/** 1:1 decomp `ScrCmd_showobjectat`/`hideobjectat` → SetObjectInvisibility. */
export function doSetObjectInvisibility(localIdArg: string, invisible: boolean): void {
  if (!invisible) {
    const npc = findNpcByLocalId(localIdArg);
    if (npc) npc.invisible = false;
  } else {
    const localId = VarGet(localIdArg);
    const obj = gObjectEvents.find((o) => o.active && (o as unknown as { localId?: number }).localId === localId);
    if (obj) obj.invisible = true;
  }
}

/** 1:1 decomp `ObjectEventTurn` anim (event_object_movement.c:1867): StartSpriteAnim
 *  (GetFaceDirectionAnimNum(dir)) + SeekSpriteAnim(0) via globalThis.__npcSetFaceAnim. */
function npcTurnAnim(npc: { facingDirection: number; spriteId: number; inanimate: boolean }): void {
  const setFace = (globalThis as Record<string, unknown>).__npcSetFaceAnim as ((rt: unknown, npc: unknown) => void) | undefined;
  if (!setFace) return;
  try { setFace(getRuntime(), npc); } catch { /* rt not ready */ }
}

/** 1:1 decomp `ScrCmd_turnobject` → ObjectEventTurnByLocalIdAndMap → ObjectEventTurn:
 *  sets facingDirection (= DIR_ value, 1=SOUTH..4=EAST) + restarts the facing anim. */
export function doTurnObject(localIdArg: string, direction: number): void {
  const npc = findNpcByLocalId(localIdArg);
  if (!npc) return;
  npc.facingDirection = direction;
  npcTurnAnim(npc as unknown as { facingDirection: number; spriteId: number; inanimate: boolean });
}

/** 1:1 decomp `ScrCmd_copyobjectxytoperm` → TryOverrideObjectEventTemplateCoords:
 *  persists the NPC's current position into its template (no reset on reload). */
export function doCopyObjectXYToPerm(localIdArg: string): void {
  const npc = findNpcByLocalId(localIdArg);
  const tmpl = findTemplateByLocalId(localIdArg);
  if (npc && tmpl) {
    tmpl.x = npc.currentCoordsX - MAP_OFFSET;
    tmpl.y = npc.currentCoordsY - MAP_OFFSET;
  }
}

/** 1:1 decomp `ScrCmd_setobjectsubpriority` → SetObjectSubpriority(localId, …, priority+83).
 *  Sets obj.subpriority + fixedPriority + the sprite's subpriority. */
export function doSetObjectSubpriority(localId: number, priority: number): void {
  const effective = (priority + 83) & 0xFF;
  const obj = gObjectEvents.find((o) => o.active && (o as unknown as { localId?: number }).localId === localId);
  if (!obj) return;
  (obj as unknown as { subpriority?: number; fixedPriority?: boolean }).subpriority = effective;
  (obj as unknown as { fixedPriority?: boolean }).fixedPriority = true;
  const rt = getRuntime() as unknown as { gSprites?: Array<{ subpriority?: number } | undefined> } | undefined;
  const spriteId = (obj as unknown as { spriteId?: number }).spriteId;
  if (rt?.gSprites && typeof spriteId === 'number' && spriteId >= 0) {
    const spr = rt.gSprites[spriteId];
    if (spr) spr.subpriority = effective;
  }
}

/** 1:1 decomp `ScrCmd_resetobjectsubpriority` → ResetObjectSubpriority: subpriority=0 (sprite 0xFF). */
export function doResetObjectSubpriority(localId: number): void {
  const obj = gObjectEvents.find((o) => o.active && (o as unknown as { localId?: number }).localId === localId);
  if (!obj) return;
  (obj as unknown as { subpriority?: number; fixedPriority?: boolean }).subpriority = undefined;
  (obj as unknown as { fixedPriority?: boolean }).fixedPriority = false;
  const rt = getRuntime() as unknown as { gSprites?: Array<{ subpriority?: number } | undefined> } | undefined;
  const spriteId = (obj as unknown as { spriteId?: number }).spriteId;
  if (rt?.gSprites && typeof spriteId === 'number' && spriteId >= 0) {
    const spr = rt.gSprites[spriteId];
    if (spr) spr.subpriority = 0xFF;
  }
}

/** 1:1 decomp `ScrCmd_setobjectmovementtype` → SetObjEventTemplateMovementType.
 *  movementTypeRaw = string "MOVEMENT_TYPE_*" (the byte-VM converts the numeric id).
 *  Immediate facingDirection sync for FACE_x / WALK_IN_PLACE_x even if the NPC is frozen. */
export function doSetObjectMovementType(localIdArg: string, movementTypeRaw: string): void {
  const tpl = findTemplateByLocalId(localIdArg);
  if (tpl) tpl.movementTypeRaw = movementTypeRaw;
  const npc = findNpcByLocalId(localIdArg);
  if (npc) {
    npc.movementType = movementTypeRaw;
    npc.movementStep = 0;
    if (movementTypeRaw) {
      const m = movementTypeRaw.toUpperCase();
      let newFacing = 0;
      if (m.endsWith('_FACE_UP') || m === 'MOVEMENT_TYPE_FACE_UP') newFacing = 2;          // DIR_NORTH
      else if (m.endsWith('_FACE_DOWN') || m === 'MOVEMENT_TYPE_FACE_DOWN') newFacing = 1;  // DIR_SOUTH
      else if (m.endsWith('_FACE_LEFT') || m === 'MOVEMENT_TYPE_FACE_LEFT') newFacing = 3;  // DIR_WEST
      else if (m.endsWith('_FACE_RIGHT') || m === 'MOVEMENT_TYPE_FACE_RIGHT') newFacing = 4; // DIR_EAST
      else if (m.includes('WALK_IN_PLACE_DOWN')) newFacing = 1;
      else if (m.includes('WALK_IN_PLACE_UP')) newFacing = 2;
      else if (m.includes('WALK_IN_PLACE_LEFT')) newFacing = 3;
      else if (m.includes('WALK_IN_PLACE_RIGHT')) newFacing = 4;
      if (newFacing > 0) npc.facingDirection = newFacing;
    }
  }
}

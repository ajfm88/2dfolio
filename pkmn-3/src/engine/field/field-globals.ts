/**
 * field-globals.ts — Foundation for TYPE-SAFE exchanges between player-avatar
 * ↔ object-events without a circular import via `globalThis.__X`.
 *
 * Before: player-avatar.ts did
 *   `(globalThis as any).__gObjectEvents` for the collision check
 *   `(globalThis as any).__updateNpcSpriteFrame` for interact face
 *   `(globalThis as any).__UnfreezeAllNpcs` for walk-resume
 *
 * The globalThis.__X pattern:
 *   - is not type-safe (= an `any` cast)
 *   - can be undefined if the init order is wrong
 *   - makes refactoring risky (= TS does not flag a rename)
 *
 * This foundation exposes the references through a `getter` registry that
 * is set up once by object-events.ts at load. player-avatar.ts (and other
 * consumers) look up via the helpers exported here.
 *
 * Advantages:
 *   - Type-safe: clear signatures
 *   - Detected at compile time if not set at runtime
 *   - Decoupling maintained (= no circular import)
 */

import type { ObjectEvent } from '../../event_object_movement';

// ─── Internal registry ─────────────────────────────────────────────────────

interface FieldGlobals {
  /** Reference to gObjectEvents[] from object-events.ts */
  gObjectEvents: ReadonlyArray<ObjectEvent>;
  /** Force update of an NPC's sprite frame (= for interact face-toward-player). */
  updateNpcSpriteFrame: ((rt: unknown, npc: ObjectEvent) => void) | null;
  /** Un-freeze all NPCs (= player walk away from interact). */
  unfreezeAllNpcs: (() => void) | null;
  /** 1:1 decomp `UpdateObjectEventsForCameraUpdate(s16, s16)` (event_object_movement.c:2217).
   *  Orchestrator called by CameraUpdate at the tile boundary. Rt passed for
   *  TrySpawn + RemoveOutsideView, which need the runtime. */
  updateObjectEventsForCameraUpdate: ((rt: unknown, deltaX: number, deltaY: number) => void) | null;
  /** 1:1 decomp `AddCameraObject(u8 followSpriteId)` (event_object_movement.c:2227).
   *  Creates the invisible camera sprite that follows `followSpriteId`. Called by
   *  `InitCameraUpdateCallback` (field-camera.ts) → anti-cycle bridge. */
  addCameraObject: ((followSpriteId: number) => number) | null;
  /** 1:1 decomp `CameraObjectReset(void)` (event_object_movement.c:2286). */
  cameraObjectReset: (() => void) | null;
  /** 1:1 decomp `RotatingGatePuzzleCameraUpdate(s16, s16)` (rotating_gate.c:942).
   *  Called by CameraUpdate (field_camera.c:417) at the tile boundary to create/
   *  destroy the sprites of gates entering/leaving the viewport. Anti-cycle bridge
   *  (field-camera.ts ↔ rotating_gate.ts). */
  rotatingGatePuzzleCameraUpdate: ((deltaX: number, deltaY: number) => void) | null;
}

const _registry: FieldGlobals = {
  gObjectEvents: [],
  updateNpcSpriteFrame: null,
  unfreezeAllNpcs: null,
  updateObjectEventsForCameraUpdate: null,
  addCameraObject: null,
  cameraObjectReset: null,
  rotatingGatePuzzleCameraUpdate: null,
};

// ─── Setup (= called by object-events.ts module init) ──────────────────────

/** Registers the gObjectEvents array. Called by object-events.ts at module level. */
export function _registerGObjectEvents(arr: ReadonlyArray<ObjectEvent>): void {
  _registry.gObjectEvents = arr;
}

/** Registers the NPC sprite/freeze helpers. Called by object-events.ts. */
export function _registerNpcHelpers(
  updateNpcSpriteFrame: (rt: unknown, npc: ObjectEvent) => void,
  unfreezeAllNpcs: () => void,
): void {
  _registry.updateNpcSpriteFrame = updateNpcSpriteFrame;
  _registry.unfreezeAllNpcs = unfreezeAllNpcs;
}

// ─── Public accessors ──────────────────────────────────────────────────────

/** Gets the gObjectEvents array (= read-only).
 *  Used by player-avatar collision check + warp-system + scripts. */
export function getGObjectEvents(): ReadonlyArray<ObjectEvent> {
  return _registry.gObjectEvents;
}

/** Registers the UpdateObjectEventsForCameraUpdate orchestrator. Called by
 *  object-events.ts at module level. */
export function _registerUpdateObjectEventsForCameraUpdate(
  fn: (rt: unknown, deltaX: number, deltaY: number) => void,
): void {
  _registry.updateObjectEventsForCameraUpdate = fn;
}

/** Calls the orchestrator from CameraUpdate (field-camera.ts) at the tile boundary.
 *  No-op if not registered yet (= boot). */
export function callUpdateObjectEventsForCameraUpdate(rt: unknown, deltaX: number, deltaY: number): void {
  _registry.updateObjectEventsForCameraUpdate?.(rt, deltaX, deltaY);
}

/** Registers the CameraObject helpers (AddCameraObject + CameraObjectReset).
 *  Called by object-events.ts at module level. */
export function _registerCameraObjectHelpers(
  addCameraObject: (followSpriteId: number) => number,
  cameraObjectReset: () => void,
): void {
  _registry.addCameraObject = addCameraObject;
  _registry.cameraObjectReset = cameraObjectReset;
}

/** Calls `AddCameraObject(followSpriteId)` from field-camera.ts (InitCameraUpdateCallback).
 *  Returns MAX_SPRITES(64) if not registered (= boot) or if creation fails. */
export function callAddCameraObject(followSpriteId: number): number {
  return _registry.addCameraObject?.(followSpriteId) ?? 64;
}

/** Registers RotatingGatePuzzleCameraUpdate. Called by rotating_gate.ts at module level. */
export function _registerRotatingGatePuzzleCameraUpdate(
  fn: (deltaX: number, deltaY: number) => void,
): void {
  _registry.rotatingGatePuzzleCameraUpdate = fn;
}

/** Calls `RotatingGatePuzzleCameraUpdate(deltaX, deltaY)` from CameraUpdate (field-camera.ts)
 *  at the tile boundary. No-op if not registered (= boot / no puzzle on the map). */
export function callRotatingGatePuzzleCameraUpdate(deltaX: number, deltaY: number): void {
  _registry.rotatingGatePuzzleCameraUpdate?.(deltaX, deltaY);
}


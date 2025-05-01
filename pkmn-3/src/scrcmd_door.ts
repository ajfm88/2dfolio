/**
 * scrcmd_door.ts — shared logic for the "door" opcodes (byte-VM path A).
 *
 * The door fns (field_door.ts) are ASYNC in our port (animation driven by
 * a task) whereas the decomp is synchronous (starts the task + `waitdooranim`
 * polls `IsDoorAnimationStopped`). Adaptation: we set a `_doorAnimActive` flag
 * around the await, and `waitdooranim` polls `isDoorAnimationStopped()`. Extracted
 * here so that THE PARSED ENGINE AND THE BYTE-VM call the same logic (zero
 * divergence).
 *
 * ⚠️ coords: field_door takes map-relative coords WITHOUT MAP_OFFSET (it adds it
 * internally). The decomp adds MAP_OFFSET before the call → here we pass the raw
 * coords (VarGet); the offset is absorbed by field_door.
 *
 * 1:1 decomp scrcmd.c:2050-2108 (opendoor/closedoor/waitdooranim/setdooropen/setdoorclosed).
 */
import {
  GetDoorSoundEffect, FieldAnimateDoorOpen, FieldAnimateDoorClose,
  FieldSetDoorOpened, FieldSetDoorClosed,
} from './field_door';
import { PlaySE } from '../harness/runtime/decomp-globals';

let _doorAnimActive = false;
/** 1:1 decomp `IsDoorAnimationStopped`: true when no door animation is in progress. */
export function isDoorAnimationStopped(): boolean { return !_doorAnimActive; }

/** 1:1 decomp `ScrCmd_opendoor`: PlaySE(GetDoorSoundEffect) + FieldAnimateDoorOpen. */
export function doOpenDoor(x: number, y: number): void {
  void (async () => {
    try {
      PlaySE(GetDoorSoundEffect(x, y));
      _doorAnimActive = true;
      await FieldAnimateDoorOpen(x, y);
    } catch (e) { console.warn('[opendoor] failed', e); }
    finally { _doorAnimActive = false; }
  })();
}

/** 1:1 decomp `ScrCmd_closedoor`: FieldAnimateDoorClose. */
export function doCloseDoor(x: number, y: number): void {
  void (async () => {
    try { _doorAnimActive = true; await FieldAnimateDoorClose(x, y); }
    catch (e) { console.warn('[closedoor] failed', e); }
    finally { _doorAnimActive = false; }
  })();
}

/** 1:1 decomp `ScrCmd_setdooropen`: FieldSetDoorOpened (instant drawing, no SE). */
export function doSetDoorOpen(x: number, y: number): void {
  void (async () => {
    try { await FieldSetDoorOpened(x, y); } catch (e) { console.warn('[setdooropen] failed', e); }
  })();
}

/** 1:1 decomp `ScrCmd_setdoorclosed`: FieldSetDoorClosed (instant drawing, sync). */
export function doSetDoorClosed(x: number, y: number): void {
  try { FieldSetDoorClosed(x, y); } catch (e) { console.warn('[setdoorclosed] failed', e); }
}

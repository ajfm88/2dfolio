/**
 * scrcmd_fieldeffect.ts — shared logic for the "field effect" opcodes (path A).
 *
 * Called by THE PARSED ENGINE AND THE BYTE-VM (single source). The state crosses the
 * engine-script → game/ boundary via globalThis (anti-cycle ESM, as the parsed engine
 * established):
 *   - `gFieldEffectArguments[8]`: shared s16 buffer (adopt-or-create via globalThis;
 *     otherwise the slot set here doesn't reach the FldEff_* of field_effect.ts → bug
 *     surf freeze tMonId=255). cf. memory gFieldEffectArguments desync→globalThis.
 *   - `FieldEffectStart(id)`: exposed on globalThis by game/field_effect.
 * `sFieldEffectScriptId` is module-local (1:1 scrcmd.c:50, written by dofieldeffect
 * AND waitfieldeffect). `FieldEffectActiveListContains` = the real module (no cycle).
 *
 * 1:1 decomp scrcmd.c:1973-2003 (dofieldeffect/setfieldeffectargument/waitfieldeffect).
 */
import { FieldEffectActiveListContains } from './field_effect';

/** 1:1 decomp `sFieldEffectScriptId` (scrcmd.c:50). */
let _sFieldEffectScriptId = 0;

/** Shared `gFieldEffectArguments[8]` buffer (adopt-or-create via globalThis). */
function fieldEffectArgs(): number[] {
  const g = globalThis as Record<string, unknown>;
  let a = g.gFieldEffectArguments as number[] | undefined;
  if (!a) { a = new Array(8).fill(0); g.gFieldEffectArguments = a; }
  return a;
}

/** 1:1 decomp `ScrCmd_dofieldeffect`: sFieldEffectScriptId=effectId; FieldEffectStart. */
export function doFieldEffect(effectId: number): void {
  _sFieldEffectScriptId = effectId;
  const start = (globalThis as Record<string, unknown>).FieldEffectStart as ((id: number) => unknown) | undefined;
  if (typeof start === 'function') {
    try { start(effectId); } catch (e) { console.warn(`[dofieldeffect] FLDEFF id=${effectId} threw`, e); }
  } else {
    console.warn(`[dofieldeffect] FieldEffectStart not exposed — FLDEFF id=${effectId} ignored`);
  }
}

/** 1:1 decomp `ScrCmd_setfieldeffectargument`: gFieldEffectArguments[argNum]=(s16)value. */
export function setFieldEffectArgument(argNum: number, value: number): void {
  if (argNum < 0 || argNum >= 8) return;
  let v = value & 0xFFFF;
  if (v & 0x8000) v -= 0x10000;   // cast (s16) — sign-extension 16 bits
  fieldEffectArgs()[argNum] = v;
}

/** 1:1 decomp `ScrCmd_waitfieldeffect`: sets sFieldEffectScriptId and returns the poll
 *  `WaitForFieldEffectFinish` = !FieldEffectActiveListContains(sFieldEffectScriptId). */
export function setWaitFieldEffect(effectId: number): () => boolean {
  _sFieldEffectScriptId = effectId;
  return () => !FieldEffectActiveListContains(_sFieldEffectScriptId);
}

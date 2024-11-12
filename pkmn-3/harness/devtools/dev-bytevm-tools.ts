/**
 * dev-bytevm-tools.ts — deterministic check of the byte-VM (vertical slice, harness).
 *
 * Loads the bytecode image + installs the slice's handlers, then runs real
 * scripts from the image and CHECKS the game state (flags/vars) — proves the chain
 * bytecode → VM → dispatch → handler → state, control flow included.
 *
 * NOT wired to the game: runs scripts in isolation (immediate context) without
 * touching the overworld loop. Exposed on window.__byteVm for A/B via the console.
 */

import {
  loadByteVmImage, isByteVmLoaded, RunScriptImmediatelyByLabel, RunScriptImmediately, getScriptOffset,
  getSymbols, getMapSymbols, ScriptContext_SetupScript, ScriptContext_RunScript, getLabelAtOffset,
  _getGlobalContext, _getGlobalStatus, ArePlayerFieldControlsLocked as _BVAreLocked, ptrFromLabel,
} from '../../src/script';
import { GetMartItemList, IsShopMenuOpen } from '../../src/shop';
import type { ScriptPtr } from '../../src/script';
import { setPendingWarp, getPendingWarp } from '../../src/overworld';
import { GetMoney, AddMoney, RemoveMoney } from '../../src/money';
import { CheckBagHasItem, RemoveBagItem } from '../../src/engine/bag/bag';
import { MapGridGetMetatileIdAt, MapGridSetMetatileIdAt, MAP_OFFSET } from '../../src/fieldmap';
import { installByteVmHandlers, setSpecialNames, registerSpecial, invokeSpecial } from '../../src/scrcmd';
import { ShowEasyChatScreen, DoEasyChatScreen, easyChatGfxReady } from '../../src/easy_chat';
import { getText, loadMapScripts } from '../../src/script';
import { IsFieldMessageBoxHidden, HideFieldMessageBox } from '../../src/field_message_box';
import { VarGet, VarSet, FlagSet, FlagClear } from '../../src/event_data';
import { isMovementDone } from '../../src/engine/field/movement-system';
import { gObjectEvents } from '../../src/event_object_movement';
import { gPlayerAvatar } from '../../src/field_player_avatar';
import { resolveDecompConstant } from '../runtime/decomp-constants';
import { getStringVar } from '../../src/text';
import { getSpeciesName, getItemName } from '../runtime/data-tables';
import { CalculatePlayerPartyCount } from '../../src/engine/battle/party-storage';
import { gSaveBlock1Ptr } from '../../src/engine/save/save-block-state';
import { gSelectedObjectEvent } from '../../src/engine/script/script-vars';
import { LoadMessageBoxAndBorderGfx } from '../../src/menu';
import { GetSavedWeather, SetSavedWeather } from '../../src/field_weather_effect';
import { WEATHER_RAIN, WEATHER_SUNNY } from '../../include/constants/weather';
import { MapGridGetMetatileBehaviorAt } from '../../src/fieldmap';
import { MB_ANIMATED_DOOR } from '../../src/engine/field/tilemap-loader';
import { isDoorAnimationStopped } from '../../src/scrcmd_door';
import { findTemplateByLocalId } from '../../src/event_object_movement';
import { getRuntime } from '../runtime/decomp-globals';
import { FadeScreen } from '../../src/field_weather';
import { GetBerryTypeByBerryTreeId } from '../../src/berry';
import { gBattleMons, gBattleOutcome, gBattleTypeFlags, gTrainerBattleOpponent_A, setTrainerBattleOpponentA } from '../../src/engine/battle/state';
import { SPECIAL_BATTLE_STEVEN } from '../../include/constants/battle_frontier';
import { gEnemyParty, gPlayerParty } from '../../src/engine/battle/party-storage';
import { GetMonData as _GetMonData, MON_DATA_SPECIES as _MON_DATA_SPECIES, MON_DATA_HP as _MON_DATA_HP, MON_DATA_LEVEL as _MON_DATA_LEVEL, MON_DATA_MET_LOCATION as _MON_DATA_MET_LOCATION, MON_DATA_MODERN_FATEFUL_ENCOUNTER as _MON_DATA_MODERN } from '../../src/engine/battle/party-storage';

let _installed = false;
let _enum: { cmdId: number; handler: string; op: string }[] = [];
let _specials: string[] = [];

/** Loads the image + the cmd-table (enum) + the specials table + installs the handlers. */
export async function loadAndInstall(): Promise<number> {
  await loadByteVmImage();
  let installed = 0;
  if (!_installed) {
    _enum = await (await fetch('/decomp/em/script-cmd-table.json')).json().then((t) => t.enum);
    _specials = await (await fetch('/decomp/em/specials-table.json')).json().then((t) => t.specials);
    setSpecialNames(_specials);
    installed = installByteVmHandlers(_enum);
    _installed = true;
    console.log(`[byte-vm] ${installed} handlers installed, ${_specials.length} specials`);
  }
  return installed;
}

function cmdIdOf(handler: string): number {
  const e = _enum?.find((x) => x.handler === handler);
  if (!e) {
    throw new Error(_enum?.length
      ? `cmdId not found for ${handler}`
      : `command table not loaded — call first: await __byteVm.load()`);
  }
  return e.cmdId;
}
const lo = (v: number) => v & 0xFF, hi = (v: number) => (v >> 8) & 0xFF;

const num = (name: string): number => {
  const v = resolveDecompConstant(name);
  if (v === undefined) throw new Error(`unresolved constant: ${name}`);
  return v;
};

/** Deterministic control-flow test entirely inside the slice:
 *  AquaHideout_B2F_OnTransition = call_if_set FLAG, PreventMattNoticing ; end
 *    PreventMattNoticing = setvar VAR_TEMP_1, 1 ; return
 *  → checkflag + call_if (condition table) + call (offset+stack) + setvar +
 *    return (pop) + end. Depending on the flag, VAR_TEMP_1 is 1 or stays 0. */
export async function test(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const VAR_TEMP_1 = num('VAR_TEMP_1');
  const FLAG = num('FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE');
  const offT = getScriptOffset('AquaHideout_B2F_OnTransition');
  const offP = getScriptOffset('AquaHideout_B2F_EventScript_PreventMattNoticing');

  // Case 1: flag set → branch taken → VAR_TEMP_1 = 1.
  FlagSet(FLAG); VarSet(VAR_TEMP_1, 0);
  RunScriptImmediatelyByLabel('AquaHideout_B2F_OnTransition');
  const v1 = VarGet(VAR_TEMP_1);

  // Case 2: flag absent → branch NOT taken → VAR_TEMP_1 stays 0.
  FlagClear(FLAG); VarSet(VAR_TEMP_1, 0);
  RunScriptImmediatelyByLabel('AquaHideout_B2F_OnTransition');
  const v2 = VarGet(VAR_TEMP_1);

  // Case 3: direct execution of the called script (setvar + return).
  VarSet(VAR_TEMP_1, 0);
  RunScriptImmediatelyByLabel('AquaHideout_B2F_EventScript_PreventMattNoticing');
  const v3 = VarGet(VAR_TEMP_1);

  const pass = v1 === 1 && v2 === 0 && v3 === 1;
  const details = {
    'offset OnTransition': offT, 'offset PreventMattNoticing': offP,
    'case1 flag=set → VAR_TEMP_1 (expected 1)': v1,
    'case2 flag=clear → VAR_TEMP_1 (expected 0)': v2,
    'case3 direct setvar → VAR_TEMP_1 (expected 1)': v3,
  };
  console.log(`[byte-vm] TEST slice: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** Deterministic test of `special`/`specialvar` via SYNTHETIC bytecode:
 *  registers a probe special returning 1234, adds it to the table at a known id,
 *  then runs `specialvar VAR_TEMP_1, <id> ; end` → VAR_TEMP_1 must be 1234.
 *  Also checks the id→name mapping (specials[0] = HealPlayerParty). */
export async function testSpecials(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const VAR_TEMP_1 = num('VAR_TEMP_1');
  // probe: id = end of table (overwrites no real special)
  const probeId = _specials.length;
  _specials.push('__byteVmProbe');
  setSpecialNames(_specials);
  registerSpecial('__byteVmProbe', () => 1234);

  const SPECIALVAR = cmdIdOf('ScrCmd_specialvar');
  const END = cmdIdOf('ScrCmd_end');
  // specialvar VAR_TEMP_1, probeId ; end
  const code = Uint8Array.from([SPECIALVAR, lo(VAR_TEMP_1), hi(VAR_TEMP_1), lo(probeId), hi(probeId), END]);

  VarSet(VAR_TEMP_1, 0);
  RunScriptImmediately({ buf: code, off: 0 });
  const v = VarGet(VAR_TEMP_1);

  const mapOk = _specials[0] === 'HealPlayerParty';
  const pass = v === 1234 && mapOk;
  const details = {
    'specialvar VAR_TEMP_1, probe() → (expected 1234)': v,
    'mapping id 0 → name (expected HealPlayerParty)': _specials[0],
    'specials count': _specials.length - 1,
  };
  console.log(`[byte-vm] TEST specials: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** Test of the DIALOGUE path via synthetic bytecode:
 *  loadword 0, <textSym> ; callstd MSGBOX_DEFAULT ; end
 *  → callstd jumps to Std_MsgboxDefault (image offset) → message NULL (data[0])
 *    → ShowFieldMessage → the message box is shown. Checks: std offset
 *    resolved, text resolved (getText non-empty), and box not hidden after execution. */
export async function testDialogue(mapName = 'LittlerootTown'): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  await loadMapScripts(mapName);   // loads the map's texts

  // 1) offset of the std script MSGBOX_DEFAULT
  const stdOff = getScriptOffset('Std_MsgboxDefault');

  // 2) finds a text symbol of this map for which getText returns bytes
  let textSymId = -1; let textLabel = ''; let textLen = 0;
  const syms = getSymbols();
  for (let id = 1; id < syms.length; id++) {
    const s = syms[id];
    if (s.kind !== 'text' || !s.label.startsWith(mapName)) continue;
    const b = getText(s.label);
    if (b && b.length > 0) { textSymId = id; textLabel = s.label; textLen = b.length; break; }
  }

  let boxShown = false;
  if (textSymId >= 0 && stdOff !== undefined) {
    const LOADWORD = cmdIdOf('ScrCmd_loadword');
    const CALLSTD = cmdIdOf('ScrCmd_callstd');
    const END = cmdIdOf('ScrCmd_end');
    const MSGBOX_DEFAULT = (resolveDecompConstant('MSGBOX_DEFAULT') ?? 4);
    // loadword 0, textSym ; callstd MSGBOX_DEFAULT ; end
    const code = Uint8Array.from([
      LOADWORD, 0, lo(textSymId), hi(textSymId), ((textSymId >> 16) & 0xFF), ((textSymId >>> 24) & 0xFF),
      CALLSTD, MSGBOX_DEFAULT, END,
    ]);
    HideFieldMessageBox();
    const ptr: ScriptPtr = { buf: code, off: 0 };
    ScriptContext_SetupScript(ptr);
    for (let i = 0; i < 6; i++) ScriptContext_RunScript();
    boxShown = !IsFieldMessageBoxHidden();
    HideFieldMessageBox();
  }

  const pass = stdOff !== undefined && textSymId >= 0 && boxShown;
  const details = {
    'offset Std_MsgboxDefault': stdOff,
    'chosen text': textLabel, 'text bytes': textLen,
    'message box shown after execution': boxShown,
  };
  console.log(`[byte-vm] TEST dialogue: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** Full NPC INTERACTION test via synthetic bytecode:
 *  lock ; faceplayer ; loadword 0,<textSym> ; callstd MSGBOX_DEFAULT ; release ; end
 *  → proves that lock + faceplayer + the msgbox path run in sequence
 *    (the message box is shown after lock has returned control + faceplayer). */
export async function testNpc(mapName = 'LittlerootTown'): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  await loadMapScripts(mapName);
  let textSymId = -1, textLabel = '';
  const syms = getSymbols();
  for (let id = 1; id < syms.length; id++) {
    const s = syms[id];
    if (s.kind !== 'text' || !s.label.startsWith(mapName)) continue;
    const b = getText(s.label);
    if (b && b.length > 0) { textSymId = id; textLabel = s.label; break; }
  }
  const LOCK = cmdIdOf('ScrCmd_lock'), FACEPLAYER = cmdIdOf('ScrCmd_faceplayer');
  const LOADWORD = cmdIdOf('ScrCmd_loadword'), CALLSTD = cmdIdOf('ScrCmd_callstd');
  const RELEASE = cmdIdOf('ScrCmd_release'), END = cmdIdOf('ScrCmd_end');
  const MSGBOX_DEFAULT = resolveDecompConstant('MSGBOX_DEFAULT') ?? 4;
  const code = Uint8Array.from([
    LOCK, FACEPLAYER,
    LOADWORD, 0, lo(textSymId), hi(textSymId), (textSymId >> 16) & 0xFF, (textSymId >>> 24) & 0xFF,
    CALLSTD, MSGBOX_DEFAULT, RELEASE, END,
  ]);
  HideFieldMessageBox();
  ScriptContext_SetupScript({ buf: code, off: 0 } as ScriptPtr);
  for (let i = 0; i < 10; i++) ScriptContext_RunScript();
  const boxShown = !IsFieldMessageBoxHidden();
  HideFieldMessageBox();

  const pass = textSymId >= 0 && boxShown;
  const details = { 'text': textLabel, 'lock+faceplayer+msgbox → box shown': boxShown };
  console.log(`[byte-vm] TEST NPC interaction: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** APPLYMOVEMENT test via synthetic bytecode on a REAL object of the current map:
 *  applymovement <localId>, <movSym> ; end → after execution, isMovementDone(localId)
 *  must be false (movement in progress). Uses a Common_Movement (always loaded). */
export async function testMovement(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const syms = getSymbols();
  // resolvable movement symbol (Common_Movement_* loaded via _common)
  let movSym = -1, movLabel = '';
  for (let id = 1; id < syms.length; id++) {
    if (syms[id].kind === 'movement' && syms[id].label.startsWith('Common_Movement')) { movSym = id; movLabel = syms[id].label; break; }
  }
  // active non-player object on the current map
  let objLocalId = -1;
  for (let i = 0; i < gObjectEvents.length; i++) {
    const o = gObjectEvents[i];
    if (o && o.active && i !== gPlayerAvatar.objectEventId && typeof o.localId === 'number') { objLocalId = o.localId; break; }
  }
  let moving = false;
  if (movSym >= 0 && objLocalId >= 0) {
    const APPLY = cmdIdOf('ScrCmd_applymovement');
    const END = cmdIdOf('ScrCmd_end');
    // applymovement <localId>, <movSym> ; end
    const code = Uint8Array.from([
      APPLY, lo(objLocalId), hi(objLocalId),
      lo(movSym), hi(movSym), (movSym >> 16) & 0xFF, (movSym >>> 24) & 0xFF,
      END,
    ]);
    RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
    moving = !isMovementDone(String(objLocalId));
  }
  const pass = movSym >= 0 && objLocalId >= 0 && moving;
  const details = { 'movement': movLabel, 'object localId': objLocalId, 'isMovementDone=false (in progress)': moving };
  console.log(`[byte-vm] TEST applymovement: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** WARP test via synthetic bytecode: warp <mapSym>, warpId, x, y ; end →
 *  setPendingWarp must receive the right destMap (MAP_*). */
export async function testWarp(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const mapSyms = getMapSymbols();
  let mapSymId = -1, mapConst = '';
  for (let id = 0; id < mapSyms.length; id++) { if (mapSyms[id] && mapSyms[id].startsWith('MAP_')) { mapSymId = id; mapConst = mapSyms[id]; break; } }
  let w: { destMap?: string; x?: number; y?: number; warpId?: number } | undefined;
  if (mapSymId >= 0) {
    const WARP = cmdIdOf('ScrCmd_warp'), END = cmdIdOf('ScrCmd_end');
    // warp <mapSym(u16)>, warpId=3 (u8), x=11 (u16), y=22 (u16) ; end
    const code = Uint8Array.from([WARP, lo(mapSymId), hi(mapSymId), 3, 11, 0, 22, 0, END]);
    setPendingWarp(null);
    RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
    // getPendingWarp() returns { kind, warp:{destMap,x,y,warpId,...} }
    const pw = getPendingWarp() as { warp?: { destMap?: string; x?: number; y?: number; warpId?: number } } | null;
    w = pw?.warp;
    setPendingWarp(null); // cleanup
  }
  const got = w;
  const pass = mapSymId >= 0 && !!got && got.destMap === mapConst && got.x === 11 && got.y === 22 && got.warpId === 3;
  const details = { 'mapSymbol': mapConst, 'pendingWarp': got };
  console.log(`[byte-vm] TEST warp: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** MONEY test via synthetic bytecode: addmoney 1000,0 ; removemoney 400,0 ;
 *  checkmoney 100,0 ; end → money +600, VAR_RESULT=1 (≥100). */
export async function testMoney(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const ADDM = cmdIdOf('ScrCmd_addmoney'), REMM = cmdIdOf('ScrCmd_removemoney'), CHKM = cmdIdOf('ScrCmd_checkmoney'), END = cmdIdOf('ScrCmd_end');
  const w32 = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  const before = GetMoney();
  // addmoney 1000,0 ; removemoney 400,0 ; checkmoney 100,0 ; end
  const code = Uint8Array.from([
    ADDM, ...w32(1000), 0,
    REMM, ...w32(400), 0,
    CHKM, ...w32(100), 0,
    END,
  ]);
  const VAR_RESULT = num('VAR_RESULT');
  VarSet(VAR_RESULT, 0);
  RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
  const after = GetMoney();
  const result = VarGet(VAR_RESULT);
  const delta = after - before;
  // restores the original money
  if (delta > 0) RemoveMoney(delta); else if (delta < 0) AddMoney(-delta);
  const pass = delta === 600 && result === 1;
  const details = { 'money before': before, 'money after (Δ expected +600)': after, 'Δ': delta, 'checkmoney VAR_RESULT (expected 1)': result };
  console.log(`[byte-vm] TEST money: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** ITEM test via synthetic bytecode: additem ITEM_POTION, 5 ; end →
 *  VAR_RESULT=1 (added) + bag has ≥5 potions. Cleans up afterwards (removeitem). */
export async function testItem(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const ITEM_POTION = num('ITEM_POTION');
  const VAR_RESULT = num('VAR_RESULT');
  const ADDITEM = cmdIdOf('ScrCmd_additem'), END = cmdIdOf('ScrCmd_end');
  // additem ITEM_POTION (u16), 5 (u16) ; end
  const code = Uint8Array.from([ADDITEM, lo(ITEM_POTION), hi(ITEM_POTION), 5, 0, END]);
  VarSet(VAR_RESULT, 0);
  RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
  const result = VarGet(VAR_RESULT);
  const has5 = CheckBagHasItem('ITEM_POTION', 5);
  RemoveBagItem('ITEM_POTION', 5);   // cleanup
  const pass = result === 1 && has5;
  const details = { 'additem VAR_RESULT (expected 1)': result, 'bag has ≥5 ITEM_POTION': has5 };
  console.log(`[byte-vm] TEST item: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** SETMETATILE test via synthetic bytecode: setmetatile x,y,id,0 → the tile changes.
 *  Reads the old value, sets a new one, checks via MapGridGetMetatileIdAt, restores. */
export async function testMetatile(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const X = 5, Y = 5;
  const gx = X + MAP_OFFSET, gy = Y + MAP_OFFSET;
  const orig = MapGridGetMetatileIdAt(gx, gy);
  const newId = (orig === 1 ? 2 : 1);
  const SETMT = cmdIdOf('ScrCmd_setmetatile'), END = cmdIdOf('ScrCmd_end');
  // setmetatile X, Y, newId, 0(impassable) ; end  (4 halfwords)
  const code = Uint8Array.from([SETMT, lo(X), hi(X), lo(Y), hi(Y), lo(newId), hi(newId), 0, 0, END]);
  RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
  const after = MapGridGetMetatileIdAt(gx, gy);
  MapGridSetMetatileIdAt(gx, gy, orig);   // restores
  const pass = after === newId;
  const details = { 'tile before': orig, 'tile set': newId, 'tile read after': after };
  console.log(`[byte-vm] TEST setmetatile: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** OBJECT (setobjectxy) test via synthetic bytecode on a real object:
 *  setobjectxy <localId>, x, y → the object moves (currentCoordsX = x+MAP_OFFSET). Restores. */
export async function testObject(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  let idx = -1;
  for (let i = 0; i < gObjectEvents.length; i++) {
    const o = gObjectEvents[i];
    if (o && o.active && i !== gPlayerAvatar.objectEventId && typeof o.localId === 'number') { idx = i; break; }
  }
  let moved = false; let localId = -1;
  if (idx >= 0) {
    const o = gObjectEvents[idx];
    localId = o.localId;
    const origCX = o.currentCoordsX, origCY = o.currentCoordsY;
    const newX = (o.currentCoordsX - MAP_OFFSET) + 1, newY = (o.currentCoordsY - MAP_OFFSET);
    const SX = cmdIdOf('ScrCmd_setobjectxy'), END = cmdIdOf('ScrCmd_end');
    // setobjectxy localId, newX, newY ; end (3 halfwords)
    const code = Uint8Array.from([SX, lo(localId), hi(localId), lo(newX), hi(newX), lo(newY), hi(newY), END]);
    RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
    moved = gObjectEvents[idx].currentCoordsX === newX + MAP_OFFSET;
    // restores
    gObjectEvents[idx].currentCoordsX = origCX; gObjectEvents[idx].currentCoordsY = origCY;
    gObjectEvents[idx].previousCoordsX = origCX; gObjectEvents[idx].previousCoordsY = origCY;
  }
  const pass = idx >= 0 && moved;
  const details = { 'object localId': localId, 'setobjectxy → currentCoordsX moved': moved };
  console.log(`[byte-vm] TEST object (setobjectxy): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** BUFFERS test via synthetic bytecode:
 *  bufferspeciesname STR_VAR_2, SPECIES_PIKACHU ; bufferitemname STR_VAR_1, ITEM_POTION ;
 *  buffernumberstring STR_VAR_3, 42 ; end
 *  → gStringVar2 = species name, gStringVar1 = item name, gStringVar3 = "42".
 *  (the stringVarId bytes are 0/1/2 = STR_VAR_1/2/3 ; VarGet(literal<VARS_START)=literal.) */
export async function testBuffers(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SPECIES = num('SPECIES_PIKACHU'), ITEM = num('ITEM_POTION');
  const BSP = cmdIdOf('ScrCmd_bufferspeciesname'), BIT = cmdIdOf('ScrCmd_bufferitemname');
  const BNUM = cmdIdOf('ScrCmd_buffernumberstring'), END = cmdIdOf('ScrCmd_end');
  // bufferspeciesname STR_VAR_2(=1), SPECIES ; bufferitemname STR_VAR_1(=0), ITEM ;
  // buffernumberstring STR_VAR_3(=2), 42 ; end
  const code = Uint8Array.from([
    BSP, 1, lo(SPECIES), hi(SPECIES),
    BIT, 0, lo(ITEM), hi(ITEM),
    BNUM, 2, 42, 0,
    END,
  ]);
  RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
  const sp = getStringVar(2), it = getStringVar(1), numStr = getStringVar(3);
  const expSp = getSpeciesName('SPECIES_PIKACHU'), expIt = getItemName('ITEM_POTION');
  const pass = sp === expSp && expSp.length > 0 && it === expIt && expIt.length > 0 && numStr === '42';
  const details = {
    'gStringVar2 species (expected)': `${sp} / ${expSp}`,
    'gStringVar1 item (expected)': `${it} / ${expIt}`,
    'gStringVar3 number (expected 42)': numStr,
  };
  console.log(`[byte-vm] TEST buffers: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** GETPLAYERXY + GETPARTYSIZE test via synthetic bytecode:
 *  getplayerxy VAR_TEMP_1, VAR_TEMP_2 ; getpartysize ; end
 *  → VAR_TEMP_1=pos.x, VAR_TEMP_2=pos.y, VAR_RESULT=CalculatePlayerPartyCount(). */
export async function testPlayer(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const VT1 = num('VAR_TEMP_1'), VT2 = num('VAR_TEMP_2'), VR = num('VAR_RESULT');
  const GXY = cmdIdOf('ScrCmd_getplayerxy'), GSZ = cmdIdOf('ScrCmd_getpartysize'), END = cmdIdOf('ScrCmd_end');
  const code = Uint8Array.from([GXY, lo(VT1), hi(VT1), lo(VT2), hi(VT2), GSZ, END]);
  VarSet(VT1, 0); VarSet(VT2, 0); VarSet(VR, 0);
  RunScriptImmediately({ buf: code, off: 0 } as ScriptPtr);
  const gx = VarGet(VT1), gy = VarGet(VT2), sz = VarGet(VR);
  const expX = gSaveBlock1Ptr.pos.x & 0xFFFF, expY = gSaveBlock1Ptr.pos.y & 0xFFFF, expSz = CalculatePlayerPartyCount();
  const pass = gx === expX && gy === expY && sz === expSz;
  const details = {
    'getplayerxy → x (expected)': `${gx} / ${expX}`,
    'getplayerxy → y (expected)': `${gy} / ${expY}`,
    'getpartysize → VAR_RESULT (expected)': `${sz} / ${expSz}`,
  };
  console.log(`[byte-vm] TEST player: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** WEATHER test via synthetic bytecode: setweather WEATHER_RAIN ; end →
 *  GetSavedWeather()===WEATHER_RAIN ; same for WEATHER_SUNNY ; resetweather + doweather
 *  run without throwing. Restores the original weather. */
export async function testWeather(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SETW = cmdIdOf('ScrCmd_setweather'), RESETW = cmdIdOf('ScrCmd_resetweather'),
        DOW = cmdIdOf('ScrCmd_doweather'), END = cmdIdOf('ScrCmd_end');
  const RAIN = WEATHER_RAIN, SUNNY = WEATHER_SUNNY;
  const orig = GetSavedWeather();
  // setweather WEATHER_RAIN ; end
  RunScriptImmediately({ buf: Uint8Array.from([SETW, lo(RAIN), hi(RAIN), END]), off: 0 } as ScriptPtr);
  const w1 = GetSavedWeather();
  RunScriptImmediately({ buf: Uint8Array.from([SETW, lo(SUNNY), hi(SUNNY), END]), off: 0 } as ScriptPtr);
  const w2 = GetSavedWeather();
  let noThrow = true;
  try {
    RunScriptImmediately({ buf: Uint8Array.from([RESETW, END]), off: 0 } as ScriptPtr);
    RunScriptImmediately({ buf: Uint8Array.from([DOW, END]), off: 0 } as ScriptPtr);
  } catch { noThrow = false; }
  SetSavedWeather(orig);   // restores
  const pass = w1 === RAIN && w2 === SUNNY && noThrow;
  const details = { 'setweather RAIN (expected)': `${w1}/${RAIN}`, 'setweather SUNNY (expected)': `${w2}/${SUNNY}`, 'reset+doweather without throw': noThrow };
  console.log(`[byte-vm] TEST weather: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** DOORS test via synthetic bytecode on a REAL door of the current map:
 *  scans the live grid for an MB_ANIMATED_DOOR tile, then opendoor <x>,<y> ; end
 *  → isDoorAnimationStopped()===false (anim started). Then setdoorclosed (no throw).
 *  If no door on the map → explicit fail (launch from a town). */
export async function testDoor(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const player = gObjectEvents[gPlayerAvatar.objectEventId];
  const cx = player?.currentCoordsX ?? 20, cy = player?.currentCoordsY ?? 20;
  let door: { gx: number; gy: number } | null = null;
  for (let gy = cy - 30; gy <= cy + 30 && !door; gy++) {
    for (let gx = Math.max(0, cx - 30); gx <= cx + 30; gx++) {
      if (gy < 0) continue;
      if (MapGridGetMetatileBehaviorAt(gx, gy) === MB_ANIMATED_DOOR) { door = { gx, gy }; break; }
    }
  }
  let animStarted = false, noThrow = true;
  if (door) {
    const rawX = door.gx - MAP_OFFSET, rawY = door.gy - MAP_OFFSET;
    const OPEN = cmdIdOf('ScrCmd_opendoor'), CLOSE = cmdIdOf('ScrCmd_setdoorclosed'), END = cmdIdOf('ScrCmd_end');
    try {
      RunScriptImmediately({ buf: Uint8Array.from([OPEN, lo(rawX), hi(rawX), lo(rawY), hi(rawY), END]), off: 0 } as ScriptPtr);
      animStarted = !isDoorAnimationStopped();
      RunScriptImmediately({ buf: Uint8Array.from([CLOSE, lo(rawX), hi(rawX), lo(rawY), hi(rawY), END]), off: 0 } as ScriptPtr);
    } catch (e) { noThrow = false; console.warn('[testDoor]', e); }
  }
  const pass = !!door && animStarted && noThrow;
  const details = { 'door found (grid)': door, 'opendoor → anim active': animStarted, 'setdoorclosed without throw': noThrow };
  console.log(`[byte-vm] TEST doors: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** FIELD EFFECTS test via synthetic bytecode:
 *  setfieldeffectargument 0, 1234 ; setfieldeffectargument 1, 0xFFFF ; end
 *  → gFieldEffectArguments[0]===1234, [1]===-1 (s16 cast). Then dofieldeffect/
 *  waitfieldeffect run without throwing. */
export async function testFieldEffect(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SETARG = cmdIdOf('ScrCmd_setfieldeffectargument'), DOFX = cmdIdOf('ScrCmd_dofieldeffect'),
        WAITFX = cmdIdOf('ScrCmd_waitfieldeffect'), END = cmdIdOf('ScrCmd_end');
  // arg[0] from a literal (1234) ; arg[1] from a VAR=0xFFFF → cast (s16)=-1.
  // (an immediate ≥ VARS_START would be read as a var id by VarGet — so the s16 is only
  //  tested with a value coming from a variable.)
  const VT1 = num('VAR_TEMP_1');
  VarSet(VT1, 0xFFFF);
  // setfieldeffectargument 0, 1234 ; setfieldeffectargument 1, VAR_TEMP_1 ; end
  RunScriptImmediately({ buf: Uint8Array.from([
    SETARG, 0, lo(1234), hi(1234),
    SETARG, 1, lo(VT1), hi(VT1),
    END,
  ]), off: 0 } as ScriptPtr);
  const args = (globalThis as Record<string, unknown>).gFieldEffectArguments as number[] | undefined;
  const a0 = args?.[0], a1 = args?.[1];
  // dofieldeffect <id absent from the active list> ; waitfieldeffect <same id> ; end — no throw
  let noThrow = true;
  try {
    RunScriptImmediately({ buf: Uint8Array.from([WAITFX, lo(99), hi(99), END]), off: 0 } as ScriptPtr);
    RunScriptImmediately({ buf: Uint8Array.from([DOFX, lo(99), hi(99), END]), off: 0 } as ScriptPtr);
  } catch (e) { noThrow = false; console.warn('[testFieldEffect]', e); }
  const pass = a0 === 1234 && a1 === -1 && noThrow;
  const details = { 'gFieldEffectArguments[0] (expected 1234)': a0, 'gFieldEffectArguments[1] (s16 0xFFFF→-1)': a1, 'do/waitfieldeffect without throw': noThrow };
  console.log(`[byte-vm] TEST field-effect: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** VIRTUAL OBJECTS test via synthetic bytecode + spy (proves the byte read order
 *  without depending on the renderer/async gfx-load):
 *  createvobject GFX=7, VOBJ=3, x=10, y=12, elev=1, dir=2 → spy receives (7,3,10,12,1,2).
 *  turnvobject 3, 1 → spy receives (3,1). Restores the real API. */
export async function testVobject(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const g = globalThis as { __virtualObjects?: Record<string, unknown> };
  const api = g.__virtualObjects ?? (g.__virtualObjects = {});
  const realCreate = api.CreateVirtualObject, realTurn = api.TurnVirtualObject;
  let createArgs: number[] | null = null, turnArgs: number[] | null = null;
  api.CreateVirtualObject = (...a: number[]) => { createArgs = a; return Promise.resolve(1); };
  api.TurnVirtualObject = (...a: number[]) => { turnArgs = a; };
  try {
    const CV = cmdIdOf('ScrCmd_createvobject'), TV = cmdIdOf('ScrCmd_turnvobject'), END = cmdIdOf('ScrCmd_end');
    // createvobject 7,3,10,12,1,2 ; end  (u8 u8 u16 u16 u8 u8)
    RunScriptImmediately({ buf: Uint8Array.from([CV, 7, 3, lo(10), hi(10), lo(12), hi(12), 1, 2, END]), off: 0 } as ScriptPtr);
    // turnvobject 3,1 ; end
    RunScriptImmediately({ buf: Uint8Array.from([TV, 3, 1, END]), off: 0 } as ScriptPtr);
  } finally {
    api.CreateVirtualObject = realCreate; api.TurnVirtualObject = realTurn;
  }
  const ca = createArgs as number[] | null, ta = turnArgs as number[] | null;
  const createOk = !!ca && ca.join(',') === '7,3,10,12,1,2';
  const turnOk = !!ta && ta.join(',') === '3,1';
  const pass = createOk && turnOk;
  const details = { 'createvobject args (expected 7,3,10,12,1,2)': ca, 'turnvobject args (expected 3,1)': ta };
  console.log(`[byte-vm] TEST vobject: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** OBJECT MOVEMENT test (turnobject/setobjectmovementtype/copyobjectxytoperm) on a
 *  real NPC of the map: turnobject→facingDirection ; setobjectmovementtype id 7→
 *  movementType="MOVEMENT_TYPE_FACE_UP"+facing NORTH ; copyobjectxytoperm→template XY.
 *  Restores the NPC's state. */
export async function testObjectMovement(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  let idx = -1;
  for (let i = 0; i < gObjectEvents.length; i++) {
    const o = gObjectEvents[i];
    if (o && o.active && i !== gPlayerAvatar.objectEventId && typeof o.localId === 'number') { idx = i; break; }
  }
  if (idx < 0) { console.warn('[testObjectMovement] no active NPC'); return { pass: false, details: { note: 'no active NPC' } }; }
  const o = gObjectEvents[idx];
  const localId = o.localId as number;
  const origFacing = o.facingDirection, origMt = o.movementType, origStep = o.movementStep;
  const TURN = cmdIdOf('ScrCmd_turnobject'), SETMT = cmdIdOf('ScrCmd_setobjectmovementtype'),
        COPYP = cmdIdOf('ScrCmd_copyobjectxytoperm'), END = cmdIdOf('ScrCmd_end');
  // turnobject localId, 4(EAST) ; end
  RunScriptImmediately({ buf: Uint8Array.from([TURN, lo(localId), hi(localId), 4, END]), off: 0 } as ScriptPtr);
  const turnedEast = o.facingDirection === 4;
  // setobjectmovementtype localId, 7(MOVEMENT_TYPE_FACE_UP) ; end
  RunScriptImmediately({ buf: Uint8Array.from([SETMT, lo(localId), hi(localId), 7, END]), off: 0 } as ScriptPtr);
  const mtSet = o.movementType === 'MOVEMENT_TYPE_FACE_UP';
  const facedUp = o.facingDirection === 2;
  // copyobjectxytoperm localId ; end
  RunScriptImmediately({ buf: Uint8Array.from([COPYP, lo(localId), hi(localId), END]), off: 0 } as ScriptPtr);
  const tmpl = findTemplateByLocalId(String(localId));
  const permOk = !!tmpl && tmpl.x === o.currentCoordsX - MAP_OFFSET && tmpl.y === o.currentCoordsY - MAP_OFFSET;
  // restores
  o.facingDirection = origFacing; o.movementType = origMt; o.movementStep = origStep;
  const pass = turnedEast && mtSet && facedUp && permOk;
  const details = {
    'turnobject EAST → facing=4': turnedEast,
    'setobjectmovementtype 7 → movementType (expected MOVEMENT_TYPE_FACE_UP)': `${o.movementType === origMt ? '(restored)' : ''}${mtSet}`,
    'setobjectmovementtype → facing NORTH=2': facedUp,
    'copyobjectxytoperm → template XY = current-MAP_OFFSET': permOk,
  };
  console.log(`[byte-vm] TEST object-movement: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** FADESCREEN test via synthetic bytecode (BOUNDED ticks — not RunScriptImmediately
 *  because the IsPaletteNotActive poll would loop: the fade only advances on OW frames):
 *  fadescreen FADE_TO_BLACK ; end → gPaletteFade.active becomes true (fade started).
 *  Then restores via FadeScreen(FADE_FROM_BLACK) so as not to leave the screen black. */
export async function testFade(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const FADE = cmdIdOf('ScrCmd_fadescreen'), END = cmdIdOf('ScrCmd_end');
  const FADE_TO_BLACK = 1, FADE_FROM_BLACK = 0;
  const code = Uint8Array.from([FADE, FADE_TO_BLACK, END]);
  ScriptContext_SetupScript({ buf: code, off: 0 } as ScriptPtr);
  for (let i = 0; i < 3; i++) ScriptContext_RunScript();
  const active = !!getRuntime()?.gPaletteFade?.active;
  FadeScreen(FADE_FROM_BLACK, 0);   // restores (the screen fades back to normal on OW frames)
  const pass = active;
  const details = { 'fadescreen TO_BLACK → gPaletteFade.active': active };
  console.log(`[byte-vm] TEST fadescreen: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 1 test: random (deterministic) + setberrytree (state) + ALIGNMENT of the
 *  byte stream on the money/coins box chain (a final marker setvar only comes out
 *  right if each handler has consumed exactly its bytes). */
export async function testLongTail1(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const RAND = cmdIdOf('ScrCmd_random'), SETBT = cmdIdOf('ScrCmd_setberrytree'),
        SMB = cmdIdOf('ScrCmd_showmoneybox'), HMB = cmdIdOf('ScrCmd_hidemoneybox'),
        UCB = cmdIdOf('ScrCmd_updatecoinsbox'), SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VR = num('VAR_RESULT'), VT1 = num('VAR_TEMP_1');
  // random max=1 → VAR_RESULT always 0 (deterministic)
  VarSet(VR, 5);
  RunScriptImmediately({ buf: Uint8Array.from([RAND, lo(1), hi(1), END]), off: 0 } as ScriptPtr);
  const rnd1 = VarGet(VR);
  // random max=100 → [0,100)
  RunScriptImmediately({ buf: Uint8Array.from([RAND, lo(100), hi(100), END]), off: 0 } as ScriptPtr);
  const rnd100 = VarGet(VR);
  // setberrytree tree=0, berry=5, stage=3 → GetBerryTypeByBerryTreeId(0)===5
  RunScriptImmediately({ buf: Uint8Array.from([SETBT, 0, 5, 3, END]), off: 0 } as ScriptPtr);
  const berry = GetBerryTypeByBerryTreeId(0);
  // alignment: showmoneybox 1,2,0 ; hidemoneybox(+2 zeros=nops) ; updatecoinsbox 1,2 ;
  //            setvar VAR_TEMP_1, 0xBEEF ; end  → VAR_TEMP_1 must be 0xBEEF.
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    SMB, 1, 2, 0,
    HMB, 0, 0,
    UCB, 1, 2,
    SETVAR, lo(VT1), hi(VT1), lo(0xBEEF), hi(0xBEEF),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xBEEF;
  const pass = rnd1 === 0 && rnd100 >= 0 && rnd100 < 100 && berry === 5 && aligned;
  const details = {
    'random max=1 → 0': rnd1, 'random max=100 ∈ [0,100)': rnd100,
    'setberrytree berry (expected 5)': berry, 'money/coins stream alignment (setvar=0xBEEF)': aligned,
  };
  console.log(`[byte-vm] TEST long-tail 1: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 2 test: checkpartymove(MOVE_NONE)→PARTY_SIZE + ALIGNMENT of the stream on
 *  setvaddress (4B) + copybyte (8B) + dotimebasedevents (0B) via a final marker setvar. */
export async function testLongTail2(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const CPM = cmdIdOf('ScrCmd_checkpartymove'), SETVADDR = cmdIdOf('ScrCmd_setvaddress'),
        COPYB = cmdIdOf('ScrCmd_copybyte'), DTBE = cmdIdOf('ScrCmd_dotimebasedevents'),
        SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VR = num('VAR_RESULT'), VT1 = num('VAR_TEMP_1');
  const w32 = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  // checkpartymove <dummy move 0xFFFE> → no mon knows it → result = PARTY_SIZE(6).
  // (NB: MOVE_NONE(0) would match the EMPTY move slots → 1:1 decomp, so not a clean test.)
  VarSet(VR, 0);
  RunScriptImmediately({ buf: Uint8Array.from([CPM, 0xFE, 0xFF, END]), off: 0 } as ScriptPtr);
  const noneResult = VarGet(VR);
  // alignment: setvaddress(4B) ; copybyte(4B+4B) ; dotimebasedevents(0B) ; setvar VT1,0xCAFE
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    SETVADDR, ...w32(0),
    COPYB, ...w32(0), ...w32(0),
    DTBE,
    SETVAR, lo(VT1), hi(VT1), lo(0xCAFE), hi(0xCAFE),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xCAFE;
  const pass = noneResult === 6 && aligned;
  const details = { 'checkpartymove MOVE_NONE → PARTY_SIZE(6)': noneResult, 'setvaddress+copybyte+dotimebasedevents alignment (setvar=0xCAFE)': aligned };
  console.log(`[byte-vm] TEST long-tail 2: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** WARP VARIANTS test via synthetic bytecode: setwarp/setdivewarp/setholewarp/
 *  setescapewarp set their respective globals (gSavedWarp/gDiveWarp/gHoleWarp/
 *  __escapeWarp) ; setdynamicwarp runs without throwing. Layout = 2map,u8,u16,u16. */
export async function testWarpVariants(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const mapSyms = getMapSymbols();
  let mapSymId = -1, mapConst = '';
  for (let id = 0; id < mapSyms.length; id++) { if (mapSyms[id] && mapSyms[id].startsWith('MAP_')) { mapSymId = id; mapConst = mapSyms[id]; break; } }
  const END = cmdIdOf('ScrCmd_end');
  const g = globalThis as Record<string, unknown>;
  // bytecode <OP> mapSym(u16), warpId=4, x=11(u16), y=22(u16) ; end
  const mk = (op: number) => Uint8Array.from([op, lo(mapSymId), hi(mapSymId), 4, 11, 0, 22, 0, END]);
  type W = { destMap?: string; warpId?: number; x?: number; y?: number };
  RunScriptImmediately({ buf: mk(cmdIdOf('ScrCmd_setwarp')), off: 0 } as ScriptPtr);
  const saved = g.gSavedWarp as W;
  RunScriptImmediately({ buf: mk(cmdIdOf('ScrCmd_setdivewarp')), off: 0 } as ScriptPtr);
  const dive = g.gDiveWarp as W;
  RunScriptImmediately({ buf: mk(cmdIdOf('ScrCmd_setholewarp')), off: 0 } as ScriptPtr);
  const hole = g.gHoleWarp as W;
  RunScriptImmediately({ buf: mk(cmdIdOf('ScrCmd_setescapewarp')), off: 0 } as ScriptPtr);
  const esc = g.__escapeWarp as { mapName?: string; x?: number; y?: number };
  let dynNoThrow = true;
  try { RunScriptImmediately({ buf: mk(cmdIdOf('ScrCmd_setdynamicwarp')), off: 0 } as ScriptPtr); } catch { dynNoThrow = false; }
  const okWarp = (w: W) => !!w && w.destMap === mapConst && w.warpId === 4 && w.x === 11 && w.y === 22;
  const savedOk = okWarp(saved), diveOk = okWarp(dive), holeOk = okWarp(hole);
  const escOk = !!esc && esc.mapName === mapConst.replace(/^MAP_/, '') && esc.x === 11 && esc.y === 22;
  const pass = mapSymId >= 0 && savedOk && diveOk && holeOk && escOk && dynNoThrow;
  const details = { map: mapConst, 'setwarp→gSavedWarp': savedOk, 'setdivewarp→gDiveWarp': diveOk, 'setholewarp→gHoleWarp': holeOk, 'setescapewarp→__escapeWarp': escOk, 'setdynamicwarp without throw': dynNoThrow };
  console.log(`[byte-vm] TEST warp variants: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 3 test: getpokenewsactive→0, setobjectsubpriority/reset on a real NPC
 *  (obj.subpriority=priority+83 then reset), + ALIGNMENT erasebox+messageautoscroll+
 *  savebgm via marker setvar 0xD00D. */
export async function testLongTail3(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const GPNA = cmdIdOf('ScrCmd_getpokenewsactive'), SOSP = cmdIdOf('ScrCmd_setobjectsubpriority'),
        ROSP = cmdIdOf('ScrCmd_resetobjectsubpriority'), ERASE = cmdIdOf('ScrCmd_erasebox'),
        MAS = cmdIdOf('ScrCmd_messageautoscroll'), SBGM = cmdIdOf('ScrCmd_savebgm'),
        SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VR = num('VAR_RESULT'), VT1 = num('VAR_TEMP_1');
  const w32 = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  // getpokenewsactive 1 → VAR_RESULT=0
  VarSet(VR, 9);
  RunScriptImmediately({ buf: Uint8Array.from([GPNA, 1, 0, END]), off: 0 } as ScriptPtr);
  const pokenews = VarGet(VR);
  // setobjectsubpriority on a real NPC: localId, map(u16 ignored), priority=5 → subpriority=88
  let idx = -1;
  for (let i = 0; i < gObjectEvents.length; i++) { const o = gObjectEvents[i]; if (o && o.active && i !== gPlayerAvatar.objectEventId && typeof o.localId === 'number') { idx = i; break; } }
  let subOk = false, resetOk = false;
  if (idx >= 0) {
    const o = gObjectEvents[idx] as unknown as { localId: number; subpriority?: number; fixedPriority?: boolean };
    const origSub = o.subpriority, origFixed = o.fixedPriority;
    RunScriptImmediately({ buf: Uint8Array.from([SOSP, lo(o.localId), hi(o.localId), 0, 0, 5, END]), off: 0 } as ScriptPtr);
    subOk = o.subpriority === 88 && o.fixedPriority === true;
    RunScriptImmediately({ buf: Uint8Array.from([ROSP, lo(o.localId), hi(o.localId), 0, 0, END]), off: 0 } as ScriptPtr);
    resetOk = o.subpriority === undefined && o.fixedPriority === false;
    o.subpriority = origSub; o.fixedPriority = origFixed;   // restores
  }
  // alignment: erasebox(4B) + messageautoscroll(4B) + savebgm(2B) + setvar VT1,0xD00D
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    ERASE, 1, 2, 3, 4,
    MAS, ...w32(0),
    SBGM, 0, 0,
    SETVAR, lo(VT1), hi(VT1), lo(0xD00D), hi(0xD00D),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xD00D;
  const pass = pokenews === 0 && idx >= 0 && subOk && resetOk && aligned;
  const details = { 'getpokenewsactive → 0': pokenews, 'setobjectsubpriority → subpriority 88+fixed': subOk, 'resetobjectsubpriority → reset': resetOk, 'erase+autoscroll+savebgm alignment (setvar=0xD00D)': aligned };
  console.log(`[byte-vm] TEST long-tail 3: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 4 test: ALIGNMENT of the stream on setmonmove(u8,u8,u16) + bufferboxname
 *  (u8,u16) + braillemessage(u32) + closebraillemessage(0) + fadenewbgm(u16) via marker
 *  setvar 0xBABE (setmonmove on empty slot 5 = harmless). */
export async function testLongTail4(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SETMM = cmdIdOf('ScrCmd_setmonmove'), BBN = cmdIdOf('ScrCmd_bufferboxname'),
        BMSG = cmdIdOf('ScrCmd_braillemessage'), CBMSG = cmdIdOf('ScrCmd_closebraillemessage'),
        FNB = cmdIdOf('ScrCmd_fadenewbgm'), SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VT1 = num('VAR_TEMP_1');
  const w32 = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    SETMM, 5, 3, 0, 0,        // setmonmove partyIndex=5(empty slot), slot=3, move=0
    BBN, 0, 0, 0,             // bufferboxname stringvar=0, boxId=0
    BMSG, ...w32(0),          // braillemessage ptr=0
    CBMSG,                    // closebraillemessage (0 byte)
    FNB, 0, 0,                // fadenewbgm songId=0
    SETVAR, lo(VT1), hi(VT1), lo(0xBABE), hi(0xBABE),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xBABE;
  const pass = aligned;
  const details = { 'setmonmove+bufferboxname+braille+fadenewbgm alignment (setvar=0xBABE)': aligned };
  console.log(`[byte-vm] TEST long-tail 4: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** FLASH test (path A): setflashlevel 7→globalThis.gFlashLevel=7, 0→0 ; animateflash 5
 *  (auto-incremented poll → RunScriptImmediately finishes in 16 iterations) → gFlashLevel=5.
 *  Restores to 0. */
export async function testFlash(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SFL = cmdIdOf('ScrCmd_setflashlevel'), AF = cmdIdOf('ScrCmd_animateflash'), END = cmdIdOf('ScrCmd_end');
  const g = globalThis as Record<string, unknown>;
  RunScriptImmediately({ buf: Uint8Array.from([SFL, 7, 0, END]), off: 0 } as ScriptPtr);
  const lvl7 = g.gFlashLevel;
  RunScriptImmediately({ buf: Uint8Array.from([SFL, 0, 0, END]), off: 0 } as ScriptPtr);
  const lvl0 = g.gFlashLevel;
  RunScriptImmediately({ buf: Uint8Array.from([AF, 5, END]), off: 0 } as ScriptPtr);
  const animated = g.gFlashLevel;
  RunScriptImmediately({ buf: Uint8Array.from([SFL, 0, 0, END]), off: 0 } as ScriptPtr);   // restores
  const pass = lvl7 === 7 && lvl0 === 0 && animated === 5;
  const details = { 'setflashlevel 7 → gFlashLevel': lvl7, 'setflashlevel 0 → gFlashLevel': lvl0, 'animateflash 5 → gFlashLevel': animated };
  console.log(`[byte-vm] TEST flash: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** GIVEMON/GIVEEGG test: stream alignment (givemon = 14B of args, giveegg = 2B) via
 *  marker setvar, with species=SPECIES_NONE(0) → no-op gift → party count UNCHANGED
 *  (no save pollution). VAR_RESULT set async (parsed mirror). */
export async function testGiveMon(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const GM = cmdIdOf('ScrCmd_givemon'), GE = cmdIdOf('ScrCmd_giveegg'),
        SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VT1 = num('VAR_TEMP_1');
  const w32 = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  const before = CalculatePlayerPartyCount();
  // givemon species=0(NONE), level=5, item=0, 3 fixed args ; setvar VT1,0xF00D ; end
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    GM, lo(0), hi(0), 5, lo(0), hi(0), ...w32(0), ...w32(0), 0,
    SETVAR, lo(VT1), hi(VT1), lo(0xF00D), hi(0xF00D), END,
  ]), off: 0 } as ScriptPtr);
  const gmAligned = VarGet(VT1) === 0xF00D;
  // giveegg species=0 ; setvar VT1,0xEEEE ; end
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([GE, lo(0), hi(0), SETVAR, lo(VT1), hi(VT1), lo(0xEEEE), hi(0xEEEE), END]), off: 0 } as ScriptPtr);
  const geAligned = VarGet(VT1) === 0xEEEE;
  // lets the async dynamic imports resolve, then checks: party count unchanged
  await new Promise((r) => setTimeout(r, 200));
  const after = CalculatePlayerPartyCount();
  const noMutation = after === before;
  const pass = gmAligned && geAligned && noMutation;
  const details = { 'givemon alignment (setvar=0xF00D)': gmAligned, 'giveegg alignment (setvar=0xEEEE)': geAligned, 'party count unchanged (SPECIES_NONE)': `${before}→${after}` };
  console.log(`[byte-vm] TEST givemon/giveegg: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** BATTLE STATE ORACLE (inspector) — reads the LIVE battle state by code: inBattle,
 *  flags, opponent, outcome, enemy party (species/level/hp), battlers. Lets you
 *  check "what SHOULD be" (decomp data) vs "what IS" without a manual test. */
/** SWAP diagnostic: live state of the byte-VM context (status/mode/lock) — to run
 *  after a freeze to see whether the lock stayed true while the context is SHUTDOWN. */
export function diag(): Record<string, unknown> {
  const ctx = _getGlobalContext();
  const STATUS = ['RUNNING', 'WAITING', 'SHUTDOWN'];
  const MODE = ['STOPPED', 'BYTECODE', 'NATIVE'];
  return {
    status: STATUS[_getGlobalStatus()] ?? _getGlobalStatus(),
    mode: MODE[ctx.mode] ?? ctx.mode,
    lock_byteVm: _BVAreLocked(),
    hasNativePoll: !!ctx.nativePtr,
    scriptPtrOff: ctx.scriptPtr?.off ?? null,
  };
}

export function battleState(): Record<string, unknown> {
  const rt = (globalThis as { __rt?: { gMain?: { inBattle?: boolean } } }).__rt;
  const enemyParty = gEnemyParty.slice(0, 6).map((m) => {
    const sp = _GetMonData(m, _MON_DATA_SPECIES) as number;
    return sp ? { species: sp, level: _GetMonData(m, _MON_DATA_LEVEL), hp: _GetMonData(m, _MON_DATA_HP) } : null;
  }).filter(Boolean);
  const battlers = gBattleMons.map((b) => (b && b.species ? { species: b.species, hp: b.hp, maxHP: b.maxHP, level: b.level } : null));
  return {
    inBattle: rt?.gMain?.inBattle ?? false,
    gBattleTypeFlags, gTrainerBattleOpponent_A, gBattleOutcome,
    enemyParty, battlers,
  };
}

/** TRAINERBATTLE test (deterministic STEP 1): proves that the byte-VM reads the BINARY
 *  byType layout (mode u8, opponent u16, localId u16, intro/defeat u32) → sets
 *  gTrainerBattleOpponent_A + jumps into EventScript_TryDoNormalTrainerBattle (1st
 *  tick = trainerbattle + lock waiting). */
export async function testTrainerbattleArgs(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const TB = cmdIdOf('ScrCmd_trainerbattle'), END = cmdIdOf('ScrCmd_end');
  const tid = 42;
  // trainerbattle TRAINER_BATTLE_SINGLE(0), opponent=tid, localId=0, intro=NULL, defeat=NULL
  const buf = Uint8Array.from([TB, 0, lo(tid), hi(tid), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, END]);
  let threw = false;
  try {
    ScriptContext_SetupScript({ buf, off: 0 } as ScriptPtr);
    ScriptContext_RunScript();   // trainerbattle (sets opponent + jump) → lock (wait)
  } catch (e) { threw = true; console.warn('[testTrainerbattleArgs]', e); }
  const opp = (battleState().gTrainerBattleOpponent_A as number);
  const jumpResolves = getScriptOffset('EventScript_TryDoNormalTrainerBattle') !== undefined;
  const pass = !threw && opp === tid && jumpResolves;
  const details = { 'gTrainerBattleOpponent_A (expected 42)': opp, 'event-script resolved': jumpResolves, 'without throw': !threw };
  console.log(`[byte-vm] TEST trainerbattle args: ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 5 test (niche batch): setmonmetlocation/setmodernfatefulencounter set the
 *  fields of gPlayerParty[0] ; warphole(map) sets a pending warp ; byte ALIGNMENT of the stream
 *  setmonmetlocation(3B)+setmodernfatefulencounter(2B)+fadeoutbgm(1B)+fadeinbgm(1B)+
 *  pokenavcall(4B)+messageinstant(4B) via final marker setvar 0xF00D. */
export async function testLongTail5(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SMML = cmdIdOf('ScrCmd_setmonmetlocation'), SMFE = cmdIdOf('ScrCmd_setmodernfatefulencounter'),
        FOB = cmdIdOf('ScrCmd_fadeoutbgm'), FIB = cmdIdOf('ScrCmd_fadeinbgm'),
        PNC = cmdIdOf('ScrCmd_pokenavcall'), MI = cmdIdOf('ScrCmd_messageinstant'),
        WH = cmdIdOf('ScrCmd_warphole'), SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VT1 = num('VAR_TEMP_1');
  // setmonmetlocation idx=0(u16 literal), location=88 → gPlayerParty[0].metLocation=88
  RunScriptImmediately({ buf: Uint8Array.from([SMML, 0, 0, 88, END]), off: 0 } as ScriptPtr);
  const metLoc = _GetMonData(gPlayerParty[0], _MON_DATA_MET_LOCATION) as number;
  // setmodernfatefulencounter idx=0(u16 literal) → gPlayerParty[0].modernFatefulEncounter=1
  RunScriptImmediately({ buf: Uint8Array.from([SMFE, 0, 0, END]), off: 0 } as ScriptPtr);
  const modern = _GetMonData(gPlayerParty[0], _MON_DATA_MODERN) as number;
  // warphole map(u16 = 1st MAP_ symbol) → pending warp 'fall'
  const mapSyms = getMapSymbols();
  let mapSymId = -1, mapConst = '';
  for (let id = 0; id < mapSyms.length; id++) { if (mapSyms[id] && mapSyms[id].startsWith('MAP_')) { mapSymId = id; mapConst = mapSyms[id]; break; } }
  RunScriptImmediately({ buf: Uint8Array.from([WH, lo(mapSymId), hi(mapSymId), END]), off: 0 } as ScriptPtr);
  const pw = getPendingWarp();
  const warpOk = !!pw && pw.warp.destMap === mapConst && pw.kind === 'fall';
  // byte alignment: chain the whole sequence + marker setvar 0xF00D
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    SMML, 0, 0, 0,
    SMFE, 0, 0,
    FOB, 0,
    FIB, 0,
    PNC, 0, 0, 0, 0,
    MI, 0, 0, 0, 0,
    SETVAR, lo(VT1), hi(VT1), lo(0xF00D), hi(0xF00D),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xF00D;
  const pass = metLoc === 88 && modern === 1 && warpOk && aligned;
  const details = { 'setmonmetlocation → metLocation(88)': metLoc, 'setmodernfatefulencounter → modern(1)': modern, [`warphole → pending '${mapConst}'`]: warpOk, 'niche stream alignment (setvar=0xF00D)': aligned };
  console.log(`[byte-vm] TEST long-tail 5 (niche): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 6 test (MEDIUM batch path A): checkitemtype(ITEM_POKE_BALL)→POCKET_POKE_BALLS(2)
 *  + checkitemtype(ITEM_POTION)→POCKET_ITEMS(1) ; setrespawn(3)→respawnLocation HEAL_LOCATION_
 *  PETALBURG_CITY ; selectapproachingtrainer→gSelectedObjectEvent.index = getter(stub 0) ;
 *  byte ALIGNMENT checkitemtype(2B)+setrespawn(2B)+selectapproachingtrainer(0B) via marker. */
export async function testLongTail6(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const CIT = cmdIdOf('ScrCmd_checkitemtype'), SR = cmdIdOf('ScrCmd_setrespawn'),
        SAT = cmdIdOf('ScrCmd_selectapproachingtrainer'), SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VR = num('VAR_RESULT'), VT1 = num('VAR_TEMP_1');
  const pokeBall = num('ITEM_POKE_BALL'), potion = num('ITEM_POTION');
  // checkitemtype ITEM_POKE_BALL (literal < VARS_START → VarGet returns the id) → POCKET_POKE_BALLS=2
  VarSet(VR, 0);
  RunScriptImmediately({ buf: Uint8Array.from([CIT, lo(pokeBall), hi(pokeBall), END]), off: 0 } as ScriptPtr);
  const pocketBall = VarGet(VR);
  RunScriptImmediately({ buf: Uint8Array.from([CIT, lo(potion), hi(potion), END]), off: 0 } as ScriptPtr);
  const pocketPotion = VarGet(VR);
  // setrespawn id=3 (HEAL_LOCATION_PETALBURG_CITY = index 2 +1) → respawnLocation string
  RunScriptImmediately({ buf: Uint8Array.from([SR, 3, 0, END]), off: 0 } as ScriptPtr);
  const respawn = (gSaveBlock1Ptr as { respawnLocation?: string }).respawnLocation;
  // selectapproachingtrainer → gSelectedObjectEvent.index = GetCurrentApproachingTrainerObjectEventId() (stub 0)
  const sel = (globalThis as { __selBefore?: number }); void sel;
  RunScriptImmediately({ buf: Uint8Array.from([SAT, END]), off: 0 } as ScriptPtr);
  const selIdx = gSelectedObjectEvent.index;
  // byte alignment: checkitemtype(2B) + setrespawn(2B) + selectapproachingtrainer(0B) + setvar 0xBA11
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    CIT, lo(potion), hi(potion),
    SR, 3, 0,
    SAT,
    SETVAR, lo(VT1), hi(VT1), lo(0xBA11), hi(0xBA11),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xBA11;
  const pass = pocketBall === 2 && pocketPotion === 1 && respawn === 'HEAL_LOCATION_PETALBURG_CITY' && selIdx === 0 && aligned;
  const details = { 'checkitemtype POKE_BALL → POCKET_POKE_BALLS(2)': pocketBall, 'checkitemtype POTION → POCKET_ITEMS(1)': pocketPotion, 'setrespawn(3) → respawnLocation': respawn, 'selectapproachingtrainer → index(stub 0)': selIdx, 'alignment (setvar=0xBA11)': aligned };
  console.log(`[byte-vm] TEST long-tail 6 (MEDIUM path A): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** LONG-TAIL 7 test (UI + Tier B batch): adddecoration/checkdecorspace (path A decoration,
 *  VAR_RESULT + save block) ; buffercontestname (STR_VAR_1) ; checkpcitem (stub 0) ; byte ALIGNMENT
 *  of the whole niche queue (decoration + checkpcitem + showcontestpainting + showmonpic +
 *  rotating-tile + contest stubs + warpteleport) via final marker. */
export async function testLongTail7(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const ADD = cmdIdOf('ScrCmd_adddecoration'), CDS = cmdIdOf('ScrCmd_checkdecorspace'),
        BCN = cmdIdOf('ScrCmd_buffercontestname'), CPI = cmdIdOf('ScrCmd_checkpcitem'),
        SCP = cmdIdOf('ScrCmd_showcontestpainting'), SMP = cmdIdOf('ScrCmd_showmonpic'),
        IRT = cmdIdOf('ScrCmd_initrotatingtilepuzzle'), TRT = cmdIdOf('ScrCmd_turnrotatingtileobjects'),
        CCM = cmdIdOf('ScrCmd_choosecontestmon'), WT = cmdIdOf('ScrCmd_warpteleport'),
        SETVAR = cmdIdOf('ScrCmd_setvar'), END = cmdIdOf('ScrCmd_end');
  const VR = num('VAR_RESULT'), VT1 = num('VAR_TEMP_1');
  // adddecoration decorId=77 (literal u16) → VAR_RESULT=1 + decorations contains 77
  VarSet(VR, 0);
  RunScriptImmediately({ buf: Uint8Array.from([ADD, 77, 0, END]), off: 0 } as ScriptPtr);
  const addRes = VarGet(VR);
  const hasDecor = ((gSaveBlock1Ptr as { decorations?: number[] }).decorations ?? []).includes(77);
  // checkdecorspace → VAR_RESULT=1 (space available)
  RunScriptImmediately({ buf: Uint8Array.from([CDS, 77, 0, END]), off: 0 } as ScriptPtr);
  const spaceRes = VarGet(VR);
  // buffercontestname idx=0, category=0 (literal) → STR_VAR_1 = 'COOLNESS CONTEST'
  RunScriptImmediately({ buf: Uint8Array.from([BCN, 0, 0, 0, END]), off: 0 } as ScriptPtr);
  const contestName = getStringVar(1);
  // checkpcitem item, qty → VAR_RESULT=0 (stub)
  VarSet(VR, 9);
  RunScriptImmediately({ buf: Uint8Array.from([CPI, 13, 0, 1, 0, END]), off: 0 } as ScriptPtr);
  const pcRes = VarGet(VR);
  // ALIGNMENT: chain the whole niche queue + marker setvar 0xDEC0
  VarSet(VT1, 0);
  RunScriptImmediately({ buf: Uint8Array.from([
    ADD, 1, 0,            // adddecoration (halfword)
    CDS, 1, 0,            // checkdecorspace (halfword)
    CPI, 13, 0, 1, 0,     // checkpcitem (2 halfwords)
    SCP, 0,               // showcontestpainting (byte)
    SMP, 1, 0, 4, 4,      // showmonpic (halfword + 2 bytes)
    IRT, 0, 0,            // initrotatingtilepuzzle (halfword)
    TRT,                  // turnrotatingtileobjects (0 arg)
    CCM,                  // choosecontestmon (0 arg)
    WT, 0, 0, 0, 0, 0, 0, 0,   // warpteleport (warp layout: u16 map + u8 + u16 + u16 = 8B)
    SETVAR, lo(VT1), hi(VT1), lo(0xDEC0), hi(0xDEC0),
    END,
  ]), off: 0 } as ScriptPtr);
  const aligned = VarGet(VT1) === 0xDEC0;
  const pass = addRes === 1 && hasDecor && spaceRes === 1 && contestName === 'COOLNESS CONTEST' && pcRes === 0 && aligned;
  const details = { 'adddecoration(77)→VAR_RESULT(1)': addRes, 'decorations contains 77': hasDecor, 'checkdecorspace→1': spaceRes, 'buffercontestname→STR_VAR_1': contestName, 'checkpcitem→0': pcRes, 'niche queue alignment (setvar=0xDEC0)': aligned };
  console.log(`[byte-vm] TEST long-tail 7 (UI+Tier B): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** POKEMART test (deterministic): the products ptr is a reloc OFFSET → getLabelAtOffset must
 *  find the exact label again (round-trip), and GetMartItemList(label) must return the item
 *  list (mart-lists.json). Proves "by code" the offset→label fix of the byte-VM handler. */
export async function testPokemart(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const label = 'OldaleTown_Mart_Pokemart_Basic';
  const off = getScriptOffset(label);
  const roundTrip = off !== undefined ? getLabelAtOffset(off) : undefined;
  const items = GetMartItemList(label);
  const pass = off !== undefined && roundTrip === label && items.length > 0;
  const details = { 'getScriptOffset': off, 'getLabelAtOffset round-trip': roundTrip, 'GetMartItemList count': items.length, 'items[0..2]': items.slice(0, 3) };
  console.log(`[byte-vm] TEST pokemart (offset→label): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** Launches a script by LABEL via the byte-VM (global context, supports waitstates:
 *  dialogue/menus). The OW pump keeps ticking. Then check the screenshot/dialog. */
export function launchScript(label: string): string {
  const ptr = ptrFromLabel(label);
  if (!ptr) return `byte-VM: label '${label}' absent from the image`;
  ScriptContext_SetupScript(ptr);
  ScriptContext_RunScript();
  return `byte-VM script '${label}' launched`;
}

/** Launches a `special <index>` via the byte-VM (global context) — tests the inline special
 *  flows (ChooseStarter/wallclock/PC/regionmap/rematch/berry) routed via special_flows. */
export function launchSpecial(specialIndex: number): string {
  const SP = cmdIdOf('ScrCmd_special'), END = cmdIdOf('ScrCmd_end');
  ScriptContext_SetupScript({ buf: Uint8Array.from([SP, lo(specialIndex), hi(specialIndex), END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();
  return `byte-VM special #${specialIndex} launched`;
}

/** Launches a MULTICHOICE via the byte-VM (visual proof): spawns the real vertical menu
 *  (ScriptMenu_Multichoice). Then check preview_screenshot (the menu must appear). */
export function launchMultichoice(multichoiceId: number): string {
  LoadMessageBoxAndBorderGfx();   // in-game precondition (message/init loads the std border)
  const MC = cmdIdOf('ScrCmd_multichoice'), END = cmdIdOf('ScrCmd_end');
  // multichoice left=1 top=1 id ignoreBPress=0
  ScriptContext_SetupScript({ buf: Uint8Array.from([MC, 1, 1, multichoiceId & 0xFF, 0, END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();
  return `byte-VM multichoice id ${multichoiceId} launched (screenshot to see the menu)`;
}

/** Launches a YESNOBOX via the byte-VM (visual proof): spawns the YES/NO window. */
export function launchYesNo(): string {
  LoadMessageBoxAndBorderGfx();   // in-game precondition
  const YN = cmdIdOf('ScrCmd_yesnobox'), END = cmdIdOf('ScrCmd_end');
  ScriptContext_SetupScript({ buf: Uint8Array.from([YN, 20, 8, END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();
  return 'byte-VM yesnobox launched (screenshot to see YES/NO)';
}

/** Launches a POKEMART via the byte-VM (visual proof): finds a mart symbol in
 *  the image, runs pokemart <ptr u32> → doPokemart opens the shop. */
export function launchPokemart(martLabel = 'OldaleTown_Mart_Pokemart_Basic'): string {
  const PM = cmdIdOf('ScrCmd_pokemart'), END = cmdIdOf('ScrCmd_end');
  // The products ptr = (reloc) OFFSET of the mart label in the image (not a synthetic symbol).
  const off = getScriptOffset(martLabel);
  if (off === undefined) return `byte-VM pokemart: label '${martLabel}' absent from the image`;
  const w = (v: number) => [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >>> 24) & 0xFF];
  ScriptContext_SetupScript({ buf: Uint8Array.from([PM, ...w(off), END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();
  return `byte-VM pokemart '${martLabel}' (@${off}) launched (screenshot to see the shop)`;
}

/** SETWILDBATTLE test (deterministic STEP 1): setwildbattle species(u16) level(u8) item(u16)
 *  → CreateScriptedWildMon populates gEnemyParty[0] (correct species + level). Does NOT boot the
 *  battle (no dowildbattle, which swaps CB2). */
export async function testWildbattle(): Promise<{ pass: boolean; details: Record<string, unknown> }> {
  await loadAndInstall();
  const SWB = cmdIdOf('ScrCmd_setwildbattle'), END = cmdIdOf('ScrCmd_end');
  const species = num('SPECIES_POOCHYENA'), level = 7;
  // setwildbattle species(u16) level(u8) item(u16=ITEM_NONE) ; end
  RunScriptImmediately({ buf: Uint8Array.from([SWB, lo(species), hi(species), level, 0, 0, END]), off: 0 } as ScriptPtr);
  const sp = _GetMonData(gEnemyParty[0], _MON_DATA_SPECIES) as number;
  const lv = _GetMonData(gEnemyParty[0], _MON_DATA_LEVEL) as number;
  const pass = sp === species && lv === level;
  const details = { [`gEnemyParty[0].species (expected ${species})`]: sp, 'level (expected 7)': lv };
  console.log(`[byte-vm] TEST wildbattle (setwildbattle): ${pass ? '✅ PASS' : '❌ FAIL'}`, details);
  return { pass, details };
}

/** Launches a WILD battle via the BYTE-VM (setwildbattle + dowildbattle) — visual proof
 *  STEP 2: populates gEnemyParty[0] then boots the battle loop. Check battleState()+screenshot. */
export function launchWild(species: number, level: number): string {
  const SWB = cmdIdOf('ScrCmd_setwildbattle'), DWB = cmdIdOf('ScrCmd_dowildbattle'), END = cmdIdOf('ScrCmd_end');
  ScriptContext_SetupScript({ buf: Uint8Array.from([SWB, lo(species), hi(species), level, 0, 0, DWB, END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();   // setwildbattle (sets gEnemyParty[0]) → dowildbattle → BattleSetup_StartScriptedWildBattle (async)
  return `byte-VM wild battle launched: species ${species} Lv${level}`;
}

/** Launches a trainer battle via the BYTE-VM dotrainerbattle (visual proof STEP 2):
 *  sets the opponent, runs `dotrainerbattle` in a byte-VM context → DoTrainerBattle
 *  (async) launches the battle via the OW. Then check battleState() + screenshot. */
export function launchTB(trainerId: number): string {
  setTrainerBattleOpponentA(trainerId);
  const DTB = cmdIdOf('ScrCmd_dotrainerbattle'), END = cmdIdOf('ScrCmd_end');
  ScriptContext_SetupScript({ buf: Uint8Array.from([DTB, END]), off: 0 } as ScriptPtr);
  ScriptContext_RunScript();   // dotrainerbattle → startTrainerBattleAndGetPoll → DoTrainerBattle (async)
  return `byte-VM dotrainerbattle launched vs trainer ${trainerId}`;
}

/** Launches the STEVEN MULTI BATTLE (Mossdeep Space Center) — BYPASSES the half-party menu.
 *  Mimics MossdeepCity_SpaceCenter_2F_EventScript_DoStevenMultiBattle (scripts.inc:237-252):
 *    ChooseHalfPartyForBattle (auto-select v1: first 3 valid mons) →
 *    ReducePlayerPartyToSelectedMons (compacts the party) → setvar VAR_0x8004=SPECIAL_BATTLE_STEVEN →
 *    special DoSpecialTrainerBattle (sets MULTI/INGAME_PARTNER flags + FillPartnerParty(Steven) +
 *    ConfigureTrainerBattle Maxie/Tabitha + battle boot).
 *  After: gPlayerParty[0..2] = your mons, [3..5] = Steven's team ; gEnemyParty = Maxie+Tabitha.
 *  ⚠️ The player party is COMPACTED (ReducePlayer…) → reload to get the original team
 *  back after the test. Then check battleState() + screenshot. */
export function launchStevenMulti(): string {
  // 1:1 script :242 special ChooseHalfPartyForBattle (auto-select v1 → gSelectedOrderFromParty + VAR_RESULT).
  invokeSpecial('ChooseHalfPartyForBattle');
  const selected = getVar('VAR_RESULT');
  if (selected === 0) return 'byte-VM Steven multi: no selectable mon (empty party?)';
  // 1:1 script :248 special ReducePlayerPartyToSelectedMons (player party → chosen mons at the front).
  invokeSpecial('ReducePlayerPartyToSelectedMons');
  // 1:1 script :250-251 setvar VAR_0x8004, SPECIAL_BATTLE_STEVEN ; setvar VAR_0x8005, 0.
  setVar('VAR_0x8004', SPECIAL_BATTLE_STEVEN);
  setVar('VAR_0x8005', 0);
  // 1:1 script :252 special DoSpecialTrainerBattle → boot of the multi battle (same path as __byteVm.special).
  const before = _cb2Name();
  const r = invokeSpecial('DoSpecialTrainerBattle');
  return `byte-VM Steven multi launched (SPECIAL_BATTLE_STEVEN=${SPECIAL_BATTLE_STEVEN}, ${selected ? 'party selected' : ''}) → ${r} | CB2 ${before} → ${_cb2Name()}`;
}

/** Runs an image script by label (immediate context) — A/B debug. */
export function run(label: string): boolean {
  if (!isByteVmLoaded()) { console.warn('[byte-vm] image not loaded (call __byteVm.load())'); return false; }
  return RunScriptImmediatelyByLabel(label);
}

// ─── Vars/specials inspection (resolves NAME ↔ id on the game's runtime instance) ───
// VarSet/VarGet are imported STATICALLY above → same `gSpecialVars`/`vars` as the
// game (no dynamic `import()` = fresh Vite instance). resolveVarId handles 'VAR_RESULT'
// (decomp constant) AND 'VAR_0x8004' (the hex is in the name → direct parse).
function resolveVarId(nameOrId: string | number): number {
  if (typeof nameOrId === 'number') return nameOrId;
  const c = resolveDecompConstant(nameOrId);
  if (typeof c === 'number') return c;
  const m = /0x([0-9A-Fa-f]+)/.exec(nameOrId);
  if (m) return parseInt(m[1], 16);
  return Number(nameOrId);
}
function _cb2Name(): string {
  const g = (globalThis as { gMain?: { callback2?: { name?: string } } }).gMain;
  return g && g.callback2 ? (g.callback2.name || 'anon') : 'n/a';
}

/** Reads a var by NAME ('VAR_0x8004', 'VAR_RESULT') or id — the game's runtime instance. */
export function getVar(nameOrId: string | number): number { return VarGet(resolveVarId(nameOrId)); }

/** Writes a var by NAME or id, then reads it back (proof). Same instance as the game. */
export function setVar(nameOrId: string | number, value: number): number {
  const id = resolveVarId(nameOrId);
  VarSet(id, value & 0xFFFF);
  return VarGet(id);
}

/** Invokes a special by NAME directly (`gSpecials[i]()`), without the bytecode or the
 *  inline-flow poll — deterministic path to open a special's screen. Reports the CB2 switch. */
export function special(name: string): string {
  const before = _cb2Name();
  const r = invokeSpecial(name);
  return `special '${name}' → ${r} | CB2 ${before} → ${_cb2Name()}`;
}

/** Runtime SaveBlock1 (same instance as the game) — inspect/prepare a test from the console. */
export function sb1(): unknown { return gSaveBlock1Ptr; }

/** Opens ANY type of easy-chat screen for VISUAL INSPECTION (dev menu), via
 *  `DoEasyChatScreen(type, demoWords, …)` DIRECTLY — independent of the save state (no
 *  need for valid mail/tvShows/dewfordTrends). Shows the layout/frames/instructions of the
 *  type. The interview sprites (reporter) are not ported yet → empty person area. */
export async function openEasyChatDemo(type: number): Promise<string> {
  await easyChatGfxReady();
  const EC_EMPTY = 0xFFFF;
  const words = new Uint16Array(9).fill(EC_EMPTY);
  words[0] = (5 << 9) | 0;   // EC_WORD(group, index) — 2 example words
  words[1] = (2 << 9) | 3;
  const EASY_CHAT_PERSON_DISPLAY_NONE = 3;
  try {
    DoEasyChatScreen(type, words, null, EASY_CHAT_PERSON_DISPLAY_NONE);
    return `openEasyChatDemo(${type}) opened (demo, dummy words) | CB2 ${_cb2Name()}`;
  } catch (e) {
    return `openEasyChatDemo(${type}) ERROR: ${String((e as Error)?.message ?? e)}`;
  }
}

/** Opens the easy-chat screen DIRECTLY from the main bundle (same instance as the game),
 *  bypassing the bytecode/poll — deterministic path to VALIDATE the screen visually.
 *  type = EASY_CHAT_TYPE_* (0=PROFILE, 4=MAIL, 9=TRENDY_PHRASE, 11=CONTEST_INTERVIEW…).
 *  Also diagnoses: getRuntime()===__rt live? + tasks reset (proof that DoEasyChatScreen
 *  did hit the live runtime) + CB2 switch. */
export async function openEasyChat(type = 9): Promise<string> {
  await easyChatGfxReady();
  setVar('VAR_0x8004', type);
  const rt = getRuntime() as { gTasks?: Array<{ isActive: boolean }> } | null;
  const liveRt = (globalThis as { __rt?: unknown }).__rt;
  const nActive = (r: typeof rt) => (r?.gTasks || []).filter((t) => t.isActive).length;
  const tasksBefore = nActive(rt);
  ShowEasyChatScreen();
  const tasksAfter = nActive(rt);
  return `openEasyChat(${type}) | getRuntime===__rt: ${rt === liveRt} | tasks ${tasksBefore}→${tasksAfter} | CB2 ${_cb2Name()}`;
}

// Expose for the console / A/B.
(globalThis as Record<string, unknown>).__byteVm = { load: loadAndInstall, test, testSpecials, testDialogue, testNpc, testMovement, testWarp, testMoney, testItem, testMetatile, testObject, testBuffers, testPlayer, testWeather, testDoor, testFieldEffect, testVobject, testObjectMovement, testFade, testLongTail1, testLongTail2, testWarpVariants, testLongTail3, testLongTail4, testFlash, testGiveMon, testTrainerbattleArgs, testWildbattle, testLongTail5, testLongTail6, testLongTail7, testPokemart, battleState, diag, launchTB, launchWild, launchStevenMulti, launchMultichoice, launchYesNo, launchPokemart, launchSpecial, launchScript, run, VarGet, getVar, setVar, special, sb1, openEasyChat, openEasyChatDemo, getScriptOffset };

/**
 * item-use-callbacks.ts — Shared substrate bag↔party for items with an effect on
 * a Pokémon. 1:1 decomp `item_use.c` (SetUpItemUseCallback) + `party_menu.c`
 * (ItemUseCB_Medicine + dispatch PARTY_ACTION_USE_ITEM).
 *
 * Flow 1:1 (item Medicine, e.g. POTION):
 *   1. User presses A on Medicine in the bag, ctx menu USE → dispatcher
 *      `ItemMenu_UseOutOfBattle` → `ItemUseOutOfBattle_Medicine(taskId)`:
 *           gItemUseCB = ItemUseCB_Medicine;
 *           SetUpItemUseCallback(taskId);   // (item_use.c:755)
 *
 *   2. SetUpItemUseCallback (item_use.c:98):
 *           type = GetItemType(itemId) - 1;
 *           gBagMenu->newScreenCallback = sItemUseCallbacks[type];
 *           Task_FadeAndCloseBagMenu(taskId);
 *      → bag fades out, then SetMainCallback2(newScreenCallback) opens
 *      `CB2_ShowPartyMenuForItemUse` (party_menu.c:4225-4274).
 *
 *   3. CB2_ShowPartyMenuForItemUse:
 *           InitPartyMenu(FIELD, SINGLE, PARTY_ACTION_USE_ITEM, ...,
 *                         PARTY_MSG_USE_ON_WHICH_MON,
 *                         Task_HandleChooseMonInput, CB2_ReturnToBagMenu);
 *      → party screen open, msg "Use on which POKéMON?".
 *
 *   4. User selects a mon: Task_HandleChooseMonInput dispatches
 *      PARTY_ACTION_USE_ITEM (party_menu.c:1309):
 *           PartyMenuRemoveWindow(&sPartyMenuInternal->windowId[1]);
 *           gItemUseCB(taskId, Task_ClosePartyMenuAfterText);
 *
 *   5. ItemUseCB_Medicine (party_menu.c:4396):
 *           mon = &gPlayerParty[gPartyMenu.slotId];
 *           ApplyMedicineEffect(item, mon)  // 1:1-sem
 *           If cannotUse → "It won't have any effect." gText_WontHaveEffect
 *           Otherwise → RemoveBagItem(item, 1) + message per type
 *
 *   6. Task_ClosePartyMenuAfterText → SetMainCallback2(gPartyMenu.
 *      exitCallback) = CB2_ReturnToBagMenu → bag reopened at the previous
 *      position.
 *
 *  Leaf module: imported by bag-menu-ctx (Medicine handler), not the reverse.
 */

import { gSpecialVar } from './engine/script/script-vars';
import {
  ApplyMedicineEffect, PokemonUseItemEffects, GetItemEffectType,
  ITEM_EFFECT_HEAL_HP, ITEM_EFFECT_RAISE_LEVEL, ITEM_EFFECT_HEAL_PP,
  ITEM_EFFECT_PP_UP, ITEM_EFFECT_PP_MAX,
  ITEM_EFFECT_HP_EV, ITEM_EFFECT_ATK_EV, ITEM_EFFECT_DEF_EV,
  ITEM_EFFECT_SPEED_EV, ITEM_EFFECT_SPATK_EV, ITEM_EFFECT_SPDEF_EV,
  ITEM_EFFECT_EVO_STONE, ITEM_EFFECT_SACRED_ASH,
  ITEM_EFFECT_CURE_POISON, ITEM_EFFECT_CURE_SLEEP, ITEM_EFFECT_CURE_BURN,
  ITEM_EFFECT_CURE_FREEZE, ITEM_EFFECT_CURE_PARALYSIS,
  ITEM_EFFECT_CURE_CONFUSION, ITEM_EFFECT_CURE_INFATUATION,
  ITEM_EFFECT_CURE_ALL_STATUS,
} from './engine/bag/bag-item-effects';
import { getItem as _getItem } from '../harness/runtime/data-tables';
import { GetItemType, GetBagItemKey, GetItemName, GetItemPocket } from './item';
import {
  gBagMenu,
  Task_FadeAndCloseBagMenu,
  GoToBagMenu,
  ITEMMENULOCATION_LAST,
  DisplayItemMessage,
  CloseItemMessage,
  UpdatePocketItemList,
  UpdatePocketListPosition,
} from './item_menu';
import {
  OpenPartyScreenForItemUse,
  GetPartyScreenSlotId,
  ClosePartyScreen,
  ShowPartyMenuItemMessage,
  ShowLevelUpStatsBox,
  RefreshPartySlot,
  PartyMenuAnimateHP,
  CB2_ChooseMonToGiveItem,
  ItemUseCB_TMHM,
  ItemUseCB_EvolutionStone,
  ItemUseCB_PPRecovery,
  ItemUseCB_PPUp,
} from './party_menu';
// Re-export for item_menu.ts (ItemMenu_Give sets gBagMenu.newScreenCallback =
// CB2_ChooseMonToGiveItem). Routed via item_use to reuse the existing edge
// item_menu→item_use→party_menu (avoids a direct item_menu→party_menu edge = cycle).
export { CB2_ChooseMonToGiveItem };
import { GetMonLevelUpWindowStats } from './menu_specialized';
import { getString } from '../harness/runtime/decomp-strings';
import type { DecompTask } from '../harness/runtime/decomp-runtime';
import { getRuntime, PlaySE, FillPalBufferBlack } from '../harness/runtime/decomp-globals';
import { FadeScreen, FADE_FROM_BLACK } from './field_weather';
import { CB2_ReturnToField_Manual, Overworld_ResetStateAfterDigEscRope, ResetInitialPlayerAvatarState } from './overworld';
import { gPlayerParty, IsPlayerPartyAndPokemonStorageFull } from './engine/battle/party-storage';
import { gMoveNames } from './engine/data/game-data';
import { RemoveBagItem } from './engine/bag/bag';
import { SE_USE_ITEM, SE_SELECT } from '../include/constants/songs';
// 1:1 decomp `gSaveBlock1Ptr` single source via Foundation save-block-state.
import { gSaveBlock1Ptr } from './engine/save/save-block-state';
// ─── Battle deps (item use IN BATTLE — ItemUseInBattle_*) ────────────────────
// Battle globals: state.ts = leaf (does not import item_use/item_menu/party_menu) → no cycle.
import { gBattlerPartyIndexes, gBattlerInMenuId, gBattleTypeFlags } from './engine/battle/state';
import { BATTLE_TYPE_TRAINER } from './engine/battle/constants';
import { FONT_NORMAL } from './text';
import { JOY_NEW } from '../harness/runtime/decomp-globals';
import { A_BUTTON, B_BUTTON } from '../include/gba/io_reg';
import { encodeOwText, setStringVar } from '../include/text';
import { gStringVar4, StringExpandPlaceholders } from '../include/string_util';
import { ITEMS_POCKET, BALLS_POCKET, TMHM_POCKET, BERRIES_POCKET, KEYITEMS_POCKET } from '../include/constants/item';
// ─── Overworld deps for ItemUseOutOfBattle_Berry / WailmerPail (VIS-9) ───────
// (item_use is imported ONLY by item_menu → none of these edges closes a cycle:
// field_control_avatar/field_player_avatar/fieldmap/event_object_movement/
// script/berry import neither item_use nor item_menu — verified.)
import { ScriptContext_SetupScript, LockPlayerFieldControls } from './script';
import { GetPlayerMovementDirection, GetXYCoordsOneStepInFrontOfPlayer, PlayerGetElevation } from './field_player_avatar';
import { GetInFrontOfPlayerPosition, GetInteractedObjectEventScript, type MapPosition } from './field_control_avatar';
import { MapGridGetMetatileBehaviorAt, gMapHeader } from './fieldmap';
// DisplayItemMessageOnField (menu.ts): DEFERRED capture (dynamic import) — a STATIC
// import item_use→menu re-orders the evaluation of the circular cluster item_use↔party_menu↔
// item_menu and breaks the resolution of the `gPlayerPartyCount` re-export of party-storage
// in party_menu (TS2724). Project anti-cycle pattern (cf. field_screen_effect anti-TDZ).
let _DisplayItemMessageOnField:
  ((taskId: number, str: string | Uint8Array, cb: (t: DecompTask) => void) => void) | null = null;
import('./menu').then((m) => { _DisplayItemMessageOnField = m.DisplayItemMessageOnField; })
  .catch((e) => console.error('[item_use] import menu (DisplayItemMessageOnField) failed', e));
import { GetObjectEventIdByPosition, GetObjectEventBerryTreeId, gObjectEvents, OBJECT_EVENTS_COUNT } from './event_object_movement';
import { gSelectedObjectEvent } from './engine/script/script-vars';
import {
  GetBerryTreeInfo, GetStageByBerryTreeId,
  BERRY_STAGE_NO_BERRY, BERRY_STAGE_PLANTED, BERRY_STAGE_SPROUTED,
  BERRY_STAGE_TALLER, BERRY_STAGE_FLOWERING,
} from './berry';

// ─── gItemUseCB registry global (1:1 decomp party_menu.c:234) ────────────────
// `COMMON_DATA void (*gItemUseCB)(u8, TaskFunc) = NULL;`
// Assigned by ItemUseOutOfBattle_Medicine / ItemUseOutOfBattle_PPRecovery / etc.
// Read by Task_HandleChooseMonInput case PARTY_ACTION_USE_ITEM.
export type ItemUseCB = (taskId: number, returnTask: ((task: DecompTask) => void) | null) => void;
export let gItemUseCB: ItemUseCB | null = null;
export function setItemUseCB(cb: ItemUseCB | null): void {
  gItemUseCB = cb;
  // Exposed for party-screen.ts (reads via globalThis to avoid an import cycle).
  (globalThis as Record<string, unknown>).gItemUseCB = cb;
}

// ─── CB2_ReturnToBagMenu (item_menu.c:2006) ─────────────────────────────────
// `GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, NULL)` — reopens the bag
// at the previous position (pocket + scroll + cursor kept via gBagPosition).
export function CB2_ReturnToBagMenu(): void {
  const POCKETS_COUNT = 5;
  GoToBagMenu(ITEMMENULOCATION_LAST, POCKETS_COUNT, null);
}

// ─── CB2_ShowPartyMenuForItemUse (party_menu.c:4225) ────────────────────────
// 1:1 decomp: opens the party screen in PARTY_ACTION_USE_ITEM mode with msg
// PARTY_MSG_USE_ON_WHICH_MON ("Use on which POKéMON?"). The return is
// CB2_ReturnToBagMenu (= reopen bag at the previous position).
//
// The decomp also handles the ITEM_EFFECT_SACRED_ASH case (auto-select the first fainted mon
// + task=Task_SetSacredAshCB). Not ported: SacredAsh → DadsAdvice fallback.
export function CB2_ShowPartyMenuForItemUse(): void {
  OpenPartyScreenForItemUse(CB2_ReturnToBagMenu);
}

// ─── sItemUseCallbacks[] (item_use.c:82) ─────────────────────────────────────
// `[ITEM_USE_PARTY_MENU - 1]  = CB2_ShowPartyMenuForItemUse,`
// `[ITEM_USE_FIELD - 1]       = CB2_ReturnToField,`
// `[ITEM_USE_PBLOCK_CASE - 1] = NULL,`
// Indexed by `GetItemType(itemId) - 1`.
const _sItemUseCallbacks: Array<(() => void) | null> = [
  CB2_ShowPartyMenuForItemUse,  // ITEM_USE_PARTY_MENU - 1 = 0
  // ITEM_USE_FIELD - 1 = 1 → CB2_ReturnToField (1:1 item_use.c:85). CRITICAL: OW return
  // WITHOUT setting gFieldCallback2 (unlike CB2_ReturnToFieldWithOpenMenu = default
  // exitCallback, which sets gFieldCallback2 = open start menu → would overwrite our gFieldCallback).
  // This is what lets RunFieldCallback run gFieldCallback = FieldCB_UseItemOnField
  // (= the bike/rod chain). Before: null → fallback exitCallback WithOpenMenu → bike no-op.
  CB2_ReturnToField_Manual,
  null,  // ITEM_USE_PBLOCK_CASE - 1 = 2
];

// ─── SetUpItemUseCallback (item_use.c:98) — 1:1 decomp ──────────────────────
// `type = GetItemType(itemId) - 1;`
// `gBagMenu->newScreenCallback = sItemUseCallbacks[type];`
// `Task_FadeAndCloseBagMenu(taskId);`
//
// item_use.c first branches on ITEM_ENIGMA_BERRY (= type = tEnigmaBerryType
// - 1) — not ported here (EnigmaBerry = DadsAdvice fallback).
export function SetUpItemUseCallback(task: DecompTask): void {
  const itemId = gSpecialVar.ItemId;
  const itemType = GetItemType(itemId); // 'ITEM_USE_PARTY_MENU' | 'ITEM_USE_FIELD' | ...
  // Map string → index 0..2 (1:1 decomp constants/item.h enum ItemUse).
  let typeIdx = 0;
  if (itemType === 'ITEM_USE_PARTY_MENU') typeIdx = 0;
  else if (itemType === 'ITEM_USE_FIELD') typeIdx = 1;
  else if (itemType === 'ITEM_USE_PBLOCK_CASE') typeIdx = 2;
  if (!gBagMenu) return;
  gBagMenu.newScreenCallback = _sItemUseCallbacks[typeIdx];
  Task_FadeAndCloseBagMenu(task);
}

// ─── Field-callback infra (item_use.c:75,117-140) — for ITEM_USE_FIELD items ─
// (bike, rod, Itemfinder, Escape Rope…). The 1:1 flow:
//   ItemUseOutOfBattle_X → sItemUseOnFieldCB = ItemUseOnFieldCB_X ; SetUpItemUseOnFieldCallback(task)
//   → gFieldCallback = FieldCB_UseItemOnField + SetUpItemUseCallback (newScreenCallback =
//     CB2_ReturnToField) + Task_FadeAndCloseBagMenu.
//   → bag fade-out → CB2_ReturnToField → OW return → RunFieldCallback runs gFieldCallback
//     = FieldCB_UseItemOnField → fade-in + CreateTask(Task_CallItemUseOnFieldCallback)
//   → once the fade is done, Task_CallItemUseOnFieldCallback calls sItemUseOnFieldCB(task)
//     = the actual effect (GetOnOffBike, StartFishing, …) which MUST DestroyTask so it runs only once.

/** 1:1 decomp `EWRAM_DATA static TaskFunc sItemUseOnFieldCB` (item_use.c:75). */
let sItemUseOnFieldCB: ((task: DecompTask) => void) | null = null;
export function setItemUseOnFieldCB(cb: ((task: DecompTask) => void) | null): void {
  sItemUseOnFieldCB = cb;
}

/** 1:1 decomp `Task_CallItemUseOnFieldCallback` (item_use.c:136):
 *      if (IsWeatherNotFadingIn() == 1) sItemUseOnFieldCB(taskId);
 *  Port: waits for the end of the palette fade (= equivalent of IsWeatherNotFadingIn, cf.
 *  Task_FieldMoveWaitForFade) then launches the real CB. sItemUseOnFieldCB MUST
 *  DestroyTask(task.taskId) (otherwise it is ticked again every frame). */
function Task_CallItemUseOnFieldCallback(task: DecompTask): void {
  const rt = getRuntime();
  if (!rt || rt.gPaletteFade.active) return;
  sItemUseOnFieldCB?.(task);
}

/** 1:1 decomp `FieldCB_UseItemOnField` (item_use.c:130):
 *      FadeInFromBlack();
 *      CreateTask(Task_CallItemUseOnFieldCallback, 8);
 *  Set as `gFieldCallback` by SetUpItemUseOnFieldCallback → run by
 *  RunFieldCallback on the OW return. gFieldCallback returns void (≠ gFieldCallback2). */
function FieldCB_UseItemOnField(): void {
  // 1:1 FadeInFromBlack() = FillPalBufferBlack + FadeScreen(FADE_FROM_BLACK,0)
  // (anti-flash pattern, cf. FieldCallback_PrepareFadeInFromMenu party-screen).
  FillPalBufferBlack();
  FadeScreen(FADE_FROM_BLACK, 0);
  getRuntime().CreateTask(Task_CallItemUseOnFieldCallback, 8);
}

/** 1:1 decomp `SetUpItemUseOnFieldCallback` (item_use.c:117):
 *      if (tUsingRegisteredKeyItem != TRUE) { gFieldCallback = FieldCB_UseItemOnField;
 *                                             SetUpItemUseCallback(taskId); }
 *      else sItemUseOnFieldCB(taskId);
 *  tUsingRegisteredKeyItem = task.data[3] (item_use.c:78). Registered branch
 *  (SELECT on the registered key item): DIRECT call of the CB (NO bag fade, there is
 *  no bag open) — UseRegisteredKeyItemOnField has already locked+set the item. */
export function SetUpItemUseOnFieldCallback(task: DecompTask): void {
  if (task.data[3] === 1) {  // tUsingRegisteredKeyItem == TRUE
    sItemUseOnFieldCB?.(task);
    return;
  }
  (globalThis as Record<string, unknown>).gFieldCallback = FieldCB_UseItemOnField;
  SetUpItemUseCallback(task);
}

// ─── RemoveBagItem helper (1:1 sem `RemoveBagItem(itemId, 1)`) ──────────────
// Uses bag-pockets via gameState. Converts itemId → items.json KEY via
// GetBagItemKey (item.ts): also normalises TM/HM enum-numbered → move-named
// ("ITEM_TM_TOXIC") — a raw getItemKeyById would return "ITEM_TM06" → RemoveBagItem
// silent no-op (lesson: CheckBagHasItem expects a KEY).
function _itemKeyForId(itemId: number): string | undefined {
  return GetBagItemKey(itemId);
}

function _removeOneFromBag(itemId: number): void {
  const key = _itemKeyForId(itemId);
  if (!key) return;
  // 1:1 decomp `RemoveBagItem(item, 1)` (item.c:570) — operates on the REAL bag
  // `gBagPockets` (decrements the quantity, removes the slot at 0). ⚠️ the old
  // composite `gSaveBlock1Ptr.bag` was migrated to `bagPocket_*` (= undefined)
  // → using it crashed `Object.keys(undefined)`.
  RemoveBagItem(key, 1);
}

// ─── Berries: plant / water from the bag (VIS-9) — 1:1 decomp ──────────────
// item_use.c:684-757 (ItemUseOutOfBattle_Berry / WailmerPail + ItemUseOnFieldCB_*)
// + berry.c:997-1035 (ObjectEventInteractionWaterBerryTree / IsPlayerFacingEmpty
// BerryTreePatch / TryToWaterBerryTree). The berry.c/field_control_avatar.c functions
// are TRANSCRIBED HERE (not in berry.ts / field_control_avatar.ts): berry.ts is
// downstream of event_object_movement (berry import) → making it import field_control_
// avatar would close the cycle berry→field_control_avatar→event_object_movement→berry
// (TDZ bomb, cf memory find-import-cycle); field_control_avatar.ts is LOCKED.
// item_use.ts is a safe leaf (imported only by item_menu). 1:1 names preserved.

/** 1:1 decomp `GetObjectEventScriptPointerPlayerFacing` (field_control_avatar.c:985-993).
 *  Canonical home = field_control_avatar.ts (LOCKED) → relocated here. Returns the
 *  label of the script of the object event facing the player (= the `scriptLabel` string,
 *  compared to `'BerryTreeScript'` below — 1:1 equivalent of the decomp's pointer equality).
 *  1:1 SIDE EFFECT: GetInteractedObjectEventScript sets gSelectedObjectEvent = the tree. */
function GetObjectEventScriptPointerPlayerFacing(): string | null {
  const direction = GetPlayerMovementDirection();
  const position: MapPosition = { x: 0, y: 0, elevation: 0 };
  GetInFrontOfPlayerPosition(position);
  return GetInteractedObjectEventScript(
    position, MapGridGetMetatileBehaviorAt(position.x, position.y), direction);
}

/** 1:1 decomp `ObjectEventInteractionWaterBerryTree` (berry.c:997-1019): sets watered1..4
 *  according to the current stage of the selected tree (= +1 watered stage → better yield at
 *  maturity). Returns TRUE if watered, FALSE outside stages PLANTED..FLOWERING. (The
 *  same-named special in specials-registry duplicates this body for the BerryTree script
 *  flow — here we need the return value for TryToWaterBerryTree.) */
function ObjectEventInteractionWaterBerryTree(): boolean {
  const tree = GetBerryTreeInfo(GetObjectEventBerryTreeId(gSelectedObjectEvent.index));
  if (!tree) return false;
  switch (tree.stage) {
    case BERRY_STAGE_PLANTED:   tree.watered1 = 1; break;
    case BERRY_STAGE_SPROUTED:  tree.watered2 = 1; break;
    case BERRY_STAGE_TALLER:    tree.watered3 = 1; break;
    case BERRY_STAGE_FLOWERING: tree.watered4 = 1; break;
    default: return false;
  }
  return true;
}

/** 1:1 decomp `IsPlayerFacingEmptyBerryTreePatch` (berry.c:1021-1028): the player faces
 *  an empty planting patch (BerryTree script + stage BERRY_STAGE_NO_BERRY). */
export function IsPlayerFacingEmptyBerryTreePatch(): boolean {
  if (GetObjectEventScriptPointerPlayerFacing() === 'BerryTreeScript'
   && GetStageByBerryTreeId(GetObjectEventBerryTreeId(gSelectedObjectEvent.index)) === BERRY_STAGE_NO_BERRY)
    return true;
  else
    return false;
}

/** 1:1 decomp `TryToWaterBerryTree` (berry.c:1030-1036): if the player faces a
 *  berry tree (BerryTree script), waters it (ObjectEventInteractionWaterBerryTree). */
export function TryToWaterBerryTree(): boolean {
  if (GetObjectEventScriptPointerPlayerFacing() !== 'BerryTreeScript')
    return false;
  else
    return ObjectEventInteractionWaterBerryTree();
}

/** 1:1 decomp `TryToWaterSudowoodo` (item_use.c:735-745, static): the player faces
 *  an object event SUDOWOODO (OBJ_EVENT_GFX_SUDOWOODO). graphicsId is stored here as a
 *  string OBJ_EVENT_GFX_* (cf. precedents field_player_avatar.c:1306 boulder). */
export function TryToWaterSudowoodo(): boolean {
  const { x, y } = GetXYCoordsOneStepInFrontOfPlayer();
  const elevation = PlayerGetElevation();
  const objId = GetObjectEventIdByPosition(x, y, elevation);
  if (objId === OBJECT_EVENTS_COUNT || gObjectEvents[objId].graphicsId !== 'OBJ_EVENT_GFX_SUDOWOODO')
    return false;
  else
    return true;
}

/** 1:1 decomp `FieldCB_UseItemOnField` (item_use.c:130) — exposed for the berry path
 *  (ItemUseOutOfBattle_Berry sets `gFieldCallback` directly, cf. item_use.c:690). */
export function getFieldCB_UseItemOnField(): () => void {
  return FieldCB_UseItemOnField;
}

/** 1:1 decomp `ItemUseOnFieldCB_Berry` (item_use.c:699-705): consumes the berry, locks,
 *  runs BerryTree_EventScript_ItemUsePlantBerry (msgbox "It's soft, loamy soil." → plants). */
export function ItemUseOnFieldCB_Berry(task: DecompTask): void {
  _removeOneFromBag(gSpecialVar.ItemId);   // 1:1 :701 RemoveBagItem(item, 1)
  LockPlayerFieldControls();               // 1:1 :702
  ScriptContext_SetupScript('BerryTree_EventScript_ItemUsePlantBerry');  // 1:1 :703
  getRuntime()?.DestroyTask(task.taskId);  // 1:1 :704
}

/** 1:1 decomp `ItemUseOnFieldCB_WailmerPailBerry` (item_use.c:725-730): lock + runs
 *  BerryTree_EventScript_ItemUseWailmerPail (waters the tree). */
export function ItemUseOnFieldCB_WailmerPailBerry(task: DecompTask): void {
  LockPlayerFieldControls();               // 1:1 :727
  ScriptContext_SetupScript('BerryTree_EventScript_ItemUseWailmerPail');  // 1:1 :728
  getRuntime()?.DestroyTask(task.taskId);  // 1:1 :729
}

/** 1:1 decomp `ItemUseOnFieldCB_WailmerPailSudowoodo` (item_use.c:746-751): lock + runs
 *  BattleFrontier_OutsideEast_EventScript_WaterSudowoodo (wakes the Sudowoodo). */
export function ItemUseOnFieldCB_WailmerPailSudowoodo(task: DecompTask): void {
  LockPlayerFieldControls();               // 1:1 :748
  ScriptContext_SetupScript('BattleFrontier_OutsideEast_EventScript_WaterSudowoodo');  // 1:1 :749
  getRuntime()?.DestroyTask(task.taskId);  // 1:1 :750
}

// ─── Escape Rope — 1:1 decomp item_use.c:905-943 ────────────────────────────
// Flow: ItemUseOutOfBattle_EscapeRope → sItemUseOnFieldCB = ItemUseOnFieldCB_EscapeRope
// + SetUpItemUseOnFieldCallback (bag fade-out → OW return → FieldCB_UseItemOnField →
// Task_CallItemUseOnFieldCallback) → ItemUseOnFieldCB_EscapeRope (reset state + removes
// the item + message) → Task_UseDigEscapeRopeOnField → StartEscapeRopeFieldEffect (exit
// spin + warp to escapeWarp + arrival spin).
// ⚠️ PILOT WIRING: the item_menu.ts dispatch (case 'ItemUseOutOfBattle_EscapeRope',
// ~item_menu.c) still calls the SIMPLIFIED inline version (fldeff_dig.StartEscapeRope
// FieldEffect, warp+fade without spin) — repoint it to `ItemUseOutOfBattle_EscapeRope`
// below (item_menu.ts LOCKED for this agent).

/** 1:1 decomp `bool8 CanUseDigOrEscapeRopeOnCurMap(void)` (item_use.c:922):
 *      if (gMapHeader.allowEscaping) return TRUE; else return FALSE; */
export function CanUseDigOrEscapeRopeOnCurMap(): boolean {
  return gMapHeader?.allowEscaping === true;
}

/** 1:1 decomp `void Task_UseDigEscapeRopeOnField(u8 taskId)` (item_use.c:907):
 *      ResetInitialPlayerAvatarState();
 *      StartEscapeRopeFieldEffect();
 *      DestroyTask(taskId);
 *  PORT ADAPTATION: `StartEscapeRopeFieldEffect` = the COMPLETE 1:1 version (exit
 *  wobble spin + deferred warp + arrival spin) transcribed in
 *  field_effect_helpers.ts, consumed via the bridge
 *  `globalThis.__StartEscapeRopeFieldEffect_1to1` (anti-cycle: item_use →
 *  field_effect_helpers would close an evaluation edge). Replaces the old
 *  simplified version (warp + fade without spin) of fldeff_dig.ts. */
export function Task_UseDigEscapeRopeOnField(task: DecompTask): void {
  ResetInitialPlayerAvatarState();
  const start = (globalThis as Record<string, unknown>).__StartEscapeRopeFieldEffect_1to1 as (() => void) | undefined;
  if (start) start();
  else console.error('[EscapeRope] __StartEscapeRopeFieldEffect_1to1 absent (field_effect_helpers not loaded)');
  getRuntime()?.DestroyTask(task.taskId);
}

/** 1:1 decomp `static void ItemUseOnFieldCB_EscapeRope(u8 taskId)` (item_use.c:914):
 *      Overworld_ResetStateAfterDigEscRope();
 *      RemoveUsedItem();
 *      gTasks[taskId].data[0] = 0;
 *      DisplayItemMessageOnField(taskId, gStringVar4, Task_UseDigEscapeRopeOnField); */
export function ItemUseOnFieldCB_EscapeRope(task: DecompTask): void {
  Overworld_ResetStateAfterDigEscRope();
  RemoveUsedItem();                    // 1:1 :917 — also sets gStringVar4 = "{PLAYER} used the {STR_VAR_2}."
  task.data[0] = 0;                    // 1:1 :918 gTasks[taskId].data[0] = 0
  if (_DisplayItemMessageOnField) _DisplayItemMessageOnField(task.taskId, gStringVar4, Task_UseDigEscapeRopeOnField);  // 1:1 :919
  else console.error('[EscapeRope] DisplayItemMessageOnField absent (menu not loaded)');
}

/** 1:1 decomp `void ItemUseOutOfBattle_EscapeRope(u8 taskId)` (item_use.c:930):
 *      if (CanUseDigOrEscapeRopeOnCurMap() == TRUE) {
 *          sItemUseOnFieldCB = ItemUseOnFieldCB_EscapeRope;
 *          SetUpItemUseOnFieldCallback(taskId);
 *      } else {
 *          DisplayDadsAdviceCannotUseItemMessage(taskId, tUsingRegisteredKeyItem);
 *      }
 *  tUsingRegisteredKeyItem = task.data[3] (item_use.c:78). */
export function ItemUseOutOfBattle_EscapeRope(task: DecompTask): void {
  if (CanUseDigOrEscapeRopeOnCurMap()) {
    setItemUseOnFieldCB(ItemUseOnFieldCB_EscapeRope);
    SetUpItemUseOnFieldCallback(task);
  } else {
    DisplayDadsAdviceCannotUseItemMessage(task.taskId, task.data[3] === 1);
  }
}
// globalThis bridges (read by the item_menu dispatch when repointed — anti-cycle).
(globalThis as Record<string, unknown>).__ItemUseOutOfBattle_EscapeRope = ItemUseOutOfBattle_EscapeRope;

// ─── ItemUseCB_Medicine (party_menu.c:4396) — 1:1-semantics ────────────────
// Called from Task_HandleChooseMonInput PARTY_ACTION_USE_ITEM A_BUTTON
// (party_menu.c:1316) with slotId = the mon currently under the cursor.
//
// Decomp flow (party_menu.c:4396-4460):
//   mon = &gPlayerParty[gPartyMenu.slotId];
//   item = gSpecialVar_ItemId;
//   canHeal = IsHPRecoveryItem(item);
//   if (canHeal) {
//       hp = GetMonData(mon, MON_DATA_HP);
//       if (hp == GetMonData(mon, MON_DATA_MAX_HP)) canHeal = FALSE;
//   }
//   cannotUse = ExecuteTableBasedItemEffect_(slotId, item, 0);
//   if (cannotUse) → "It won't have any effect." → close
//   else:
//       RemoveBagItem(item, 1);
//       SetPartyMonAilmentGfx(mon, ...);
//       if (canHeal && hp_healed > 0) → "{NICK}'s HP was restored by N point(s)." → close
//       else (status cured) → GetMedicineItemEffectMessage → close
//
// Ours: ApplyMedicineEffect (1:1-semantics) returns {hpHealed, statusCured,
// cannotUse}. The message is shown in the party-screen msgWid (= bottom
// bar) then closes straight to CB2_ReturnToBagMenu.
// ─── _expandStr: substitutes the placeholders (STR_VAR_1/2/3) ───────────────
// = StringExpandPlaceholders (variable expansion ONLY). The control
// codes ({PAUSE_UNTIL_PRESS}/{PAUSE n}/{WAIT_SE}/{PLAY_SE X}) and the prompts
// \p/\l/\n are KEPT: the party printer (encodeStringForFont + RenderText)
// renders them natively, 1:1 decomp — the old strip broke the ▼/final pause
// (the message closed on an extra press instead of the press of the
// pause itself).
function _expandStr(
  template: string,
  vars: { var1?: string; var2?: string; var3?: string },
): string {
  return template
    .replace(/\{STR_VAR_1\}/g, vars.var1 ?? '')
    .replace(/\{STR_VAR_2\}/g, vars.var2 ?? '')
    .replace(/\{STR_VAR_3\}/g, vars.var3 ?? '');
}

/** 1:1 decomp `GetMedicineItemEffectMessage(item)` (party_menu.c:4309-4372).
 *  Returns the message for `gStringVar4` according to `GetItemEffectType(item)`. */
function _getMedicineItemEffectMessage(itemId: number, monNick: string, moveName: string | null): string {
  const ef = GetItemEffectType(itemId);
  const vars = { var1: monNick, var2: moveName ?? '' };
  switch (ef) {
    case ITEM_EFFECT_CURE_POISON:
      return _expandStr(getString('gText_PkmnCuredOfPoison'), vars);
    case ITEM_EFFECT_CURE_SLEEP:
      return _expandStr(getString('gText_PkmnWokeUp2'), vars);
    case ITEM_EFFECT_CURE_BURN:
      return _expandStr(getString('gText_PkmnBurnHealed'), vars);
    case ITEM_EFFECT_CURE_FREEZE:
      return _expandStr(getString('gText_PkmnThawedOut'), vars);
    case ITEM_EFFECT_CURE_PARALYSIS:
      return _expandStr(getString('gText_PkmnCuredOfParalysis'), vars);
    case ITEM_EFFECT_CURE_CONFUSION:
      return _expandStr(getString('gText_PkmnSnappedOutOfConfusion'), vars);
    case ITEM_EFFECT_CURE_INFATUATION:
      return _expandStr(getString('gText_PkmnGotOverInfatuation'), vars);
    case ITEM_EFFECT_CURE_ALL_STATUS:
      return _expandStr(getString('gText_PkmnBecameHealthy'), vars);
    case ITEM_EFFECT_HP_EV:
    case ITEM_EFFECT_ATK_EV:
    case ITEM_EFFECT_DEF_EV:
    case ITEM_EFFECT_SPEED_EV:
    case ITEM_EFFECT_SPATK_EV:
    case ITEM_EFFECT_SPDEF_EV: {
      // 1:1 :4338-4359 — StringCopy gStringVar2 = stat name ; expand
      // gText_PkmnBaseVar2StatIncreased = "{STR_VAR_1}'s base {STR_VAR_2}\nstat was raised.".
      const statName = {
        [ITEM_EFFECT_HP_EV]: getString('gText_HP3'),       // "HP"
        [ITEM_EFFECT_ATK_EV]: getString('gText_Attack3'),  // "ATTACK"
        [ITEM_EFFECT_DEF_EV]: getString('gText_Defense3'), // "DEFENSE"
        [ITEM_EFFECT_SPEED_EV]: getString('gText_Speed2'), // "SPEED"
        [ITEM_EFFECT_SPATK_EV]: getString('gText_SpAtk3'), // "SP. ATK"
        [ITEM_EFFECT_SPDEF_EV]: getString('gText_SpDef3'), // "SP. DEF"
      }[ef] ?? '';
      return _expandStr(getString('gText_PkmnBaseVar2StatIncreased'), { var1: monNick, var2: statName });
    }
    case ITEM_EFFECT_PP_UP:
    case ITEM_EFFECT_PP_MAX:
      // 1:1 :4361-4363 gText_MovesPPIncreased "{STR_VAR_1}'s PP increased.".
      return _expandStr(getString('gText_MovesPPIncreased'), vars);
    case ITEM_EFFECT_HEAL_PP:
      // 1:1 :4365-4366 gText_PPWasRestored "PP was restored."
      return _expandStr(getString('gText_PPWasRestored'), vars);
    default:
      return _expandStr(getString('gText_WontHaveEffect'), vars);
  }
}

export function ItemUseCB_Medicine(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask; void taskId;
  const rt = getRuntime();
  if (!rt) return;
  const slotId = GetPartyScreenSlotId();
  const mon = gPlayerParty[slotId];
  if (!mon || !mon.species) return;  // 1:1 IsSelectedMonNotEgg FALSE → silent return.
  const itemId = gSpecialVar.ItemId;
  // 1:1 decomp party_menu.c:4396: check IsHPRecoveryItem + save hpBefore.
  const hpBefore = mon.hp;
  const result = ApplyMedicineEffect(itemId, mon);
  if (result.cannotUse) {
    // 1:1 :4423 DisplayPartyMenuMessage(gText_WontHaveEffect, TRUE).
    ShowPartyMenuItemMessage(_expandStr(getString('gText_WontHaveEffect'), {}));
    return;
  }
  // 1:1 :4432 PlaySE(SE_USE_ITEM) at the moment of applying.
  PlaySE(SE_USE_ITEM);
  // 1:1 :4434 RemoveBagItem(item, 1).
  _removeOneFromBag(itemId);
  if (result.hpHealed > 0) {
    // 1:1 :4447 PartyMenuModifyHP(taskId, slotId, 1, hpDelta,
    //   Task_DisplayHPRestoredMessage). HP bar animated frame-by-frame from
    //   hpBefore → newHp, then message "X's HP was restored by N point(s).".
    // The anim does its own initial draw (= reverse to hpBefore + redraw),
    // no need for RefreshPartySlot here. Status icon refresh outside the anim.
    const newHp = mon.hp;
    const msg = _expandStr(getString('gText_PkmnHPRestoredByVar2'),
      { var1: mon.nickname, var2: String(result.hpHealed) });
    PartyMenuAnimateHP(slotId, hpBefore, newHp, () => {
      // 1:1 :4440-4442 SetPartyMonAilmentGfx — refresh status icon + level
      // once the HP anim is done.
      RefreshPartySlot(slotId);
      ShowPartyMenuItemMessage(msg);
    });
  } else {
    // 1:1 :4440-4442 SetPartyMonAilmentGfx + DisplayPartyPokemonLevelCheck —
    // refresh status icon + level in the party box (= status cure path).
    RefreshPartySlot(slotId);
    // 1:1 :4453-4456 GetMedicineItemEffectMessage(item) → direct message.
    const msg = _getMedicineItemEffectMessage(itemId, mon.nickname, null);
    ShowPartyMenuItemMessage(msg);
  }
}

// ─── ItemUseCB_PPRecovery / ItemUseCB_PPUp (party_menu.c:4610/4680) ─────────
// Ported 1:1 INTO party_menu.ts (decomp home file: access to ShowMoveSelectWindow +
// Task_HandleWhichMoveInput + _actionWindowId/_msgWid/_phase — the "which move?"
// flow VIS-12). Re-exported here for the item_menu → item_use edge
// (setItemUseCB(ItemUseCB_PPRecovery) + ItemUseInBattle_PPRecovery below).
export { ItemUseCB_PPRecovery, ItemUseCB_PPUp };

// ─── ItemUseCB_RareCandy (party_menu.c:4955) — 1:1-semantics ────────────────
export function ItemUseCB_RareCandy(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask; void taskId;
  const slotId = GetPartyScreenSlotId();
  const mon = gPlayerParty[slotId];
  if (!mon || !mon.species) return;
  const itemId = gSpecialVar.ItemId;

  // 1:1 decomp party_menu.c:4963-4972 — if level != MAX_LEVEL: buffer stats
  // BEFORE, applies the effect (level up + CalculateMonStats = 6 stats), buffer
  // stats AFTER. (The level==MAX case → cannotUseEffect=TRUE, handled by result.)
  const statsBefore = new Array<number>(6).fill(0);
  const statsAfter = new Array<number>(6).fill(0);
  GetMonLevelUpWindowStats(mon, statsBefore);   // 1:1 BufferMonStatsToTaskData(mon, arrayPtr)
  const result = PokemonUseItemEffects(mon, itemId, slotId, 0, false);
  GetMonLevelUpWindowStats(mon, statsAfter);    // 1:1 BufferMonStatsToTaskData(mon, &data[NUM_STATS])

  // 1:1 :4973 PlaySE(SE_SELECT).
  PlaySE(SE_SELECT);
  if (result.cannotUse) {
    // 1:1 :4974-4980 cannotUseEffect → "It won't have any effect." (no box).
    ShowPartyMenuItemMessage(_expandStr(getString('gText_WontHaveEffect'), {}));
    return;
  }
  // 1:1 :4985 UpdateMonDisplayInfoAfterRareCandy (refresh slot: level/HP/bar).
  RefreshPartySlot(slotId);
  // 1:1 :4986 RemoveBagItem(item, 1).
  _removeOneFromBag(itemId);
  // 1:1 :4987-4989 ConvertIntToDecimalStringN(new level) + gText_PkmnElevatedToLvVar2
  // = "{STR_VAR_1} was elevated to\nLv. {STR_VAR_2}.".
  const msg = _expandStr(getString('gText_PkmnElevatedToLvVar2'),
    { var1: mon.nickname, var2: String(result.newLevel) });
  // 1:1 :4984 PlayFanfare + :4990 DisplayPartyMenuMessage + :4992 func=
  // Task_DisplayLevelUpStatsPg1 → the stats box sequence (pages 1/2).
  ShowLevelUpStatsBox(statsBefore, statsAfter, msg);
}

// ─── ItemUseCB_ReduceEV (party_menu.c:4482) — 1:1-semantics ─────────────────
export function ItemUseCB_ReduceEV(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask; void taskId;
  const slotId = GetPartyScreenSlotId();
  const mon = gPlayerParty[slotId];
  if (!mon || !mon.species) return;
  const itemId = gSpecialVar.ItemId;
  const result = PokemonUseItemEffects(mon, itemId, slotId, 0, false);
  if (result.cannotUse) {
    ShowPartyMenuItemMessage(_expandStr(getString('gText_WontHaveEffect'), {}));
    return;
  }
  PlaySE(SE_USE_ITEM);  // 1:1 :4504
  _removeOneFromBag(itemId);
  // 1:1 :4517 gText_PkmnAdoresBaseVar2Fell = "{STR_VAR_1} adores you!\nThe base {STR_VAR_2} fell!"
  // (= friendship not changed but EV is).
  // Our approximation: uses gText_PkmnFriendlyBaseVar2Fell (= both
  // changes). 1:1 polish = check pre/post friendship.
  const ef = GetItemEffectType(itemId);
  const statName = {
    [ITEM_EFFECT_HP_EV]: getString('gText_HP3'),
    [ITEM_EFFECT_ATK_EV]: getString('gText_Attack3'),
    [ITEM_EFFECT_DEF_EV]: getString('gText_Defense3'),
    [ITEM_EFFECT_SPEED_EV]: getString('gText_Speed2'),
    [ITEM_EFFECT_SPATK_EV]: getString('gText_SpAtk3'),
    [ITEM_EFFECT_SPDEF_EV]: getString('gText_SpDef3'),
  }[ef] ?? '';
  ShowPartyMenuItemMessage(_expandStr(
    getString('gText_PkmnFriendlyBaseVar2Fell'),
    { var1: mon.nickname, var2: statName },
  ));
}

// ─── ItemUseCB_SacredAsh (party_menu.c:5149) — 1:1-semantics ────────────────
export function ItemUseCB_SacredAsh(taskId: number, _returnTask: ((task: DecompTask) => void) | null): void {
  void _returnTask; void taskId;
  const party = gPlayerParty;
  const itemId = gSpecialVar.ItemId;
  let anyEffect = false;
  // Captures the FIRST mon actually revived (effect applied = !cannotUse, so KO→revived)
  // for the message — not a `find(hp>0)` which could designate a mon ALREADY alive.
  let firstRevivedNick = '';
  let firstRevivedMaxHP = 0;
  for (let i = 0; i < party.length; i++) {
    const mon = party[i];
    if (!mon || !mon.species) continue;
    const r = PokemonUseItemEffects(mon, itemId, i, 0, false);
    if (!r.cannotUse) {
      anyEffect = true;
      if (firstRevivedNick === '') { firstRevivedNick = mon.nickname; firstRevivedMaxHP = mon.maxHP; }
    }
  }
  if (!anyEffect) {
    ShowPartyMenuItemMessage(_expandStr(getString('gText_WontHaveEffect'), {}));
    return;
  }
  PlaySE(SE_USE_ITEM);  // 1:1 :5175
  _removeOneFromBag(itemId);
  // 1:1 refresh all party slots (= all fainted mons have been revived).
  for (let i = 0; i < 6; i++) RefreshPartySlot(i);
  // 1:1 decomp UseSacredAsh/Task_SacredAshDisplayHPRestored: shows one message per revived
  // mon. Simplification: message for the FIRST revived mon (real nickname captured
  // during the effect loop, no fabricated fallback). Remaining 1:1 polish = loop of
  // messages per mon (UseSacredAsh = Task state machine).
  ShowPartyMenuItemMessage(_expandStr(
    getString('gText_PkmnHPRestoredByVar2'),
    { var1: firstRevivedNick, var2: String(firstRevivedMaxHP) },
  ));
}

// ─── ItemUseCB_EvolutionStone (party_menu.c:5232) — ported 1:1 INTO party_menu.ts ──
// (GetEvolutionTargetSpecies EVO_MODE_ITEM_USE + BeginEvolutionScene via
// PokemonUseItemEffects case EVO_STONE ; teardown = _partyMenuTryEvolution). Re-exported
// here for the item_menu → item_use edge (setItemUseCB(ItemUseCB_EvolutionStone)).
export { ItemUseCB_EvolutionStone };

// ─── ItemUseCB_TMHM (party_menu.c:4733) — ported 1:1 INTO party_menu.ts ─────
// (with CanMonLearnTMTutor :2033 + Task_LearnedMove :4769 + the full replace-move
// flow YesNo → summary select-move → Task_PartyMenuReplaceMove). Re-exported
// here for the existing item_menu → item_use edge (UseTMHM sets gItemUseCB).
export { ItemUseCB_TMHM };

// ═══════════════════════════════════════════════════════════════════════════
//  Item use IN BATTLE (item_use.c:949-1061) — 1:1 home file, INERT (batch 2)
// ═══════════════════════════════════════════════════════════════════════════
// These functions are the `gItems[].battleUseFunc` pointer (dispatched by
// `ItemMenu_UseInBattle`, item_menu.c:1997 → GetItemBattleFunc). NO call-site
// calls them yet: the battle bag goes through the bag-screen.ts clone until
// batch 5 (wiring battle_controller_player.ts + reshow). 1:1 PORT, INERT.
//
// Documented adaptations (Rule 1 — transcribe, never improvise):
//  · Battle Pyramid (gPyramidBagMenu, CloseBattlePyramidBag, DisplayItemMessage-
//    InBattlePyramid) = OUT OF SOLO SCOPE (battle_pyramid_bag.c not ported); in solo
//    `CurrentBattlePyramidLocation()` (battle_util.c:1362) ALWAYS equals
//    PYRAMID_LOCATION_NONE → ONLY the NONE branch is active. The pyramid branch is
//    noted but not transcribed (honest deferral, cf. memory "frontier out-of-solo").
//  · `ExecuteTableBasedItemEffect(mon,item,i,0)` = `PokemonUseItemEffects(...,gMain.inBattle)`
//    → our port auto-detects inBattle (gBattleTypeFlags); cannotUse return identical.
//  · `UseStatIncreaseItem` (home file pokemon.c:5433, outside item_use) + `ChooseMonForInBattleItem`
//    (home file party_menu.c, outside item_use) = globalThis bridges (wiring batches 4/5).

/** 1:1 decomp `ItemUseInBattle_PokeBall(u8 taskId)` (item_use.c:949): free slot
 *  (party/PC)? RemoveBagItem + closing of the bag (the throw anim follows on the battle
 *  engine side); otherwise → "The BOX is full." + back to the list. */
export function ItemUseInBattle_PokeBall(task: DecompTask): void {
  if (IsPlayerPartyAndPokemonStorageFull() === false) { // have room for mon?
    _removeOneFromBag(gSpecialVar.ItemId);              // 1:1 :953 RemoveBagItem(item, 1)
    // 1:1 :954-957 solo : CurrentBattlePyramidLocation() == PYRAMID_LOCATION_NONE.
    Task_FadeAndCloseBagMenu(task);
  } else {
    // 1:1 :959-962 party+box full (solo) → DisplayItemMessage(gText_BoxFull, CloseItemMessage).
    DisplayItemMessage(task.taskId, FONT_NORMAL, encodeOwText(getString('gText_BoxFull')), CloseItemMessage);
  }
}

/** 1:1 decomp `Task_CloseStatIncreaseMessage(u8 taskId)` (item_use.c:969): A/B → close. */
function Task_CloseStatIncreaseMessage(task: DecompTask): void {
  if (JOY_NEW(A_BUTTON | B_BUTTON)) {
    // solo : CurrentBattlePyramidLocation() == PYRAMID_LOCATION_NONE.
    Task_FadeAndCloseBagMenu(task);
  }
}

/** 1:1 decomp `Task_UseStatIncreaseItem(u8 taskId)` (item_use.c:980): after 8 frames (>7),
 *  SE + RemoveBagItem + message UseStatIncreaseItem → Task_CloseStatIncreaseMessage.
 *  data[8] = frame counter (1:1 gTasks[taskId].data[8]). */
function Task_UseStatIncreaseItem(task: DecompTask): void {
  if (++task.data[8] > 7) {
    PlaySE(SE_USE_ITEM);                    // 1:1 :984
    _removeOneFromBag(gSpecialVar.ItemId);  // 1:1 :985 RemoveBagItem(item, 1)
    // 1:1 :986-989 solo : DisplayItemMessage(UseStatIncreaseItem(item), Task_CloseStatIncreaseMessage).
    DisplayItemMessage(task.taskId, FONT_NORMAL, _useStatIncreaseItemMessage(gSpecialVar.ItemId), Task_CloseStatIncreaseMessage);
  }
}

/** Bridge to `UseStatIncreaseItem(itemId)` (home file pokemon.c:5433 = the "MON's ATTACK rose!"
 *  message built by `BufferStatRoseMessage` → gStatNamesTable + gText_DefendersStatRose
 *  + BattleStringExpandPlaceholdersToDisplayedString). DEFERRED out of batch 5 scope: the body
 *  depends on the battle_message infra NOT ported (gStatNamesTable, sStatsToRaise, the
 *  `...ToDisplayedString` variant, the gItemEffectTable X-stat access). ⚠️ The EFFECT is already applied by
 *  `PokemonUseItemEffects` in `ItemUseInBattle_StatIncrease` — only the success flavour
 *  message falls back to this fallback until `__UseStatIncreaseItem` is set. */
function _useStatIncreaseItemMessage(itemId: number): string | Uint8Array {
  const fn = (globalThis as Record<string, unknown>).__UseStatIncreaseItem as ((id: number) => string | Uint8Array) | undefined;
  if (fn) return fn(itemId);
  console.error('[item-use-battle] __UseStatIncreaseItem not ported (pokemon.c:5433 UseStatIncreaseItem + BufferStatRoseMessage depend on battle_message not ported) — fallback message');
  return encodeOwText(getString('gText_WontHaveEffect'));
}

/** 1:1 decomp `ItemUseInBattle_StatIncrease(u8 taskId)` (item_use.c:994): applies the table
 *  effect (X Attack / Guard Spec. / Detector…) to the ACTIVE MON of the menu; failure (no
 *  effect) → message + close; success → Task_UseStatIncreaseItem. */
export function ItemUseInBattle_StatIncrease(task: DecompTask): void {
  const partyId = gBattlerPartyIndexes[gBattlerInMenuId]; // 1:1 :996
  // 1:1 :998 ExecuteTableBasedItemEffect(&gPlayerParty[partyId], item, partyId, 0) — APPLIES
  // the effect, returns cannotUse (TRUE = no effect). inBattle auto-detected (gBattleTypeFlags).
  const result = PokemonUseItemEffects(gPlayerParty[partyId], gSpecialVar.ItemId, partyId, 0, false);
  if (result.cannotUse) {
    // 1:1 :1000-1001 solo: "It won't have any effect." + CloseItemMessage.
    StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_WontHaveEffect')));
    DisplayItemMessage(task.taskId, FONT_NORMAL, gStringVar4, CloseItemMessage);
  } else {
    // 1:1 :1007-1008 func = Task_UseStatIncreaseItem ; data[8] = 0.
    task.func = Task_UseStatIncreaseItem;
    task.data[8] = 0;
  }
}

/** 1:1 decomp `ItemUseInBattle_ShowPartyMenu(u8 taskId)` (item_use.c:1012):
 *  `gBagMenu->newScreenCallback = ChooseMonForInBattleItem ; Task_FadeAndCloseBagMenu(taskId);`
 *  → the bag closes TOWARDS the party menu (choose the target mon). `ChooseMonForInBattleItem`
 *  (home file party_menu.c) resolved by a globalThis bridge (wiring party_menu.ts, batch 4/5 ; plan §5.a
 *  = reuse OpenPartyScreenForItemUse with the battle return). */
function ItemUseInBattle_ShowPartyMenu(task: DecompTask): void {
  // solo: CurrentBattlePyramidLocation() == PYRAMID_LOCATION_NONE (gPyramidBagMenu out-of-solo branch).
  if (gBagMenu) gBagMenu.newScreenCallback = _ChooseMonForInBattleItem;
  Task_FadeAndCloseBagMenu(task);
}

/** Anti-cycle bridge to `ChooseMonForInBattleItem` (party_menu.c:5781) — set by
 *  party_menu.ts at the top level (statically loaded by item_menu.ts/item_use.ts, so
 *  resolved as soon as the bag opens). */
function _ChooseMonForInBattleItem(): void {
  const cb = (globalThis as Record<string, unknown>).__ChooseMonForInBattleItem as (() => void) | undefined;
  if (cb) { cb(); return; }
  console.error('[item-use-battle] __ChooseMonForInBattleItem absent (party_menu.ts not loaded?)');
}

/** 1:1 decomp `ItemUseInBattle_Medicine(u8 taskId)` (item_use.c:1026). */
export function ItemUseInBattle_Medicine(task: DecompTask): void {
  setItemUseCB(ItemUseCB_Medicine);       // 1:1 :1028 gItemUseCB = ItemUseCB_Medicine
  ItemUseInBattle_ShowPartyMenu(task);     // 1:1 :1029
}

/** 1:1 decomp `ItemUseInBattle_PPRecovery(u8 taskId)` (item_use.c:1039). */
export function ItemUseInBattle_PPRecovery(task: DecompTask): void {
  setItemUseCB(ItemUseCB_PPRecovery);      // 1:1 :1041 gItemUseCB = ItemUseCB_PPRecovery
  ItemUseInBattle_ShowPartyMenu(task);     // 1:1 :1042
}

/** GetItemPocket (item.ts, returns the POCKET_* NAME) → 0-indexed id (ITEMS_POCKET..KEYITEMS_POCKET),
 *  = what UpdatePocketItemList/UpdatePocketListPosition expect. The decomp GetItemPocket returns
 *  the numeric enum directly; our data-table stores the string. */
function _pocketIdForItem(itemId: number): number {
  switch (GetItemPocket(itemId)) {
    case 'POCKET_POKE_BALLS': return BALLS_POCKET;
    case 'POCKET_TM_HM':      return TMHM_POCKET;
    case 'POCKET_BERRIES':    return BERRIES_POCKET;
    case 'POCKET_KEY_ITEMS':  return KEYITEMS_POCKET;
    default:                  return ITEMS_POCKET; // POCKET_ITEMS
  }
}

/** 1:1 decomp `RemoveUsedItem(void)` (item_use.c:824): removes the item from the bag, builds
 *  gStringVar4 = "{PLAYER} used the {STR_VAR_2}." and refreshes the current pocket. */
function RemoveUsedItem(): void {
  const itemId = gSpecialVar.ItemId;
  _removeOneFromBag(itemId);                                  // 1:1 :826 RemoveBagItem(item, 1)
  setStringVar(2, GetItemName(itemId));                       // 1:1 :827 CopyItemName(item, gStringVar2)
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString('gText_PlayerUsedVar2'))); // 1:1 :828
  // 1:1 :829-833 solo: CurrentBattlePyramidLocation() == PYRAMID_LOCATION_NONE.
  const pocketId = _pocketIdForItem(itemId);                  // GetItemPocket(item)
  UpdatePocketItemList(pocketId);
  UpdatePocketListPosition(pocketId);
}

/** 1:1 decomp `DisplayCannotUseItemMessage(taskId, isUsingRegisteredKeyItemOnField, str)`
 *  (item_use.c:142): NON-field branch (battle/menu, solo) → DisplayItemMessage + CloseItemMessage.
 *  The field-registered branch (DisplayItemMessageOnField) is NOT reached from battle
 *  (tUsingRegisteredKeyItem == 0 in battle) → deferred (field infra, out of scope). */
function DisplayCannotUseItemMessage(taskId: number, isUsingRegisteredKeyItemOnField: boolean, strKey: string): void {
  StringExpandPlaceholders(gStringVar4, encodeOwText(getString(strKey))); // 1:1 :144
  if (!isUsingRegisteredKeyItemOnField) {
    // solo: DisplayItemMessage(taskId, FONT_NORMAL, gStringVar4, CloseItemMessage) (1:1 :148).
    DisplayItemMessage(taskId, FONT_NORMAL, gStringVar4, CloseItemMessage);
  } else {
    // 1:1 :153 DisplayItemMessageOnField + Task_CloseCantUseKeyItemMessage (field-registered)
    // — not reached from battle (field wiring out of scope). Honest deferral.
    console.error('[item-use-battle] DisplayCannotUseItemMessage field-registered branch not ported (not reached in battle)');
  }
}

/** 1:1 decomp `DisplayDadsAdviceCannotUseItemMessage(taskId, isUsingRegisteredKeyItemOnField)`
 *  (item_use.c:158): "…there's a time and place for everything!" (gText_DadsAdvice). */
function DisplayDadsAdviceCannotUseItemMessage(taskId: number, isUsingRegisteredKeyItemOnField: boolean): void {
  DisplayCannotUseItemMessage(taskId, isUsingRegisteredKeyItemOnField, 'gText_DadsAdvice');
}

/** 1:1 decomp `ItemUseInBattle_Escape(u8 taskId)` (item_use.c:1046): POKé DOLL / FLUFFY
 *  TAIL. Wild battle → RemoveUsedItem + message + close (the engine plays the escape);
 *  trainer → refusal (Dad's advice). */
export function ItemUseInBattle_Escape(task: DecompTask): void {
  if ((gBattleTypeFlags & BATTLE_TYPE_TRAINER) === 0) {
    RemoveUsedItem();
    // 1:1 :1052-1053 solo: DisplayItemMessage(gStringVar4, Task_FadeAndCloseBagMenu).
    DisplayItemMessage(task.taskId, FONT_NORMAL, gStringVar4, Task_FadeAndCloseBagMenu);
  } else {
    // 1:1 :1059 DisplayDadsAdviceCannotUseItemMessage(taskId, tUsingRegisteredKeyItem).
    // tUsingRegisteredKeyItem = data[3] (item_use.c:78) — 0 in battle.
    DisplayDadsAdviceCannotUseItemMessage(task.taskId, task.data[3] === 1);
  }
}

// Expose globals (= gItemUseCB lookup by party-screen, etc.).
{
  const _g: Record<string, unknown> = {
    gItemUseCB,
    SetUpItemUseCallback,
    ItemUseCB_Medicine,
    ItemUseCB_PPRecovery,
    ItemUseCB_PPUp,
    ItemUseCB_RareCandy,
    ItemUseCB_ReduceEV,
    ItemUseCB_SacredAsh,
    ItemUseCB_EvolutionStone,
    ItemUseCB_TMHM,
    CB2_ShowPartyMenuForItemUse,
    CB2_ReturnToBagMenu,
  };
  for (const [k, v] of Object.entries(_g)) {
    if (typeof (globalThis as Record<string, unknown>)[k] === 'undefined') {
      (globalThis as Record<string, unknown>)[k] = v;
    }
  }
}

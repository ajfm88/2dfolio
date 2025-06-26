/**
 * special_flows.ts — inline UI flows of the `special`s (path A, shared by parsed + byte-VM).
 *
 * Some specials (waitstate=1) open an inline UI in the overworld (state machine
 * via SetupNativeScript, NOT a gSpecials[] fn). They were hard-coded in the PARSED
 * `special` handler (scrcmd.ts) → invisible to the byte-VM. Here = the SINGLE source: each engine
 * calls `makeSpecialInlineFlowPoll(name)`; if non-null → SetupNativeScript(poll)+return true,
 * otherwise → invokeSpecial/callSpecial (classic special). Zero divergence at the Phase 5 swap.
 */

import { StartFirstBattle } from './battle_setup';

/** Overlay poll: opens the UI (async), then waits for its closing (= decomp _runUIOverlay). */
function overlayPoll(open: () => Promise<{ isOpen: () => boolean }>): () => boolean {
  let opened = false;
  let isOpenChecker: (() => boolean) | null = null;
  void open().then(({ isOpen }) => { isOpenChecker = isOpen; opened = true; });
  return () => { if (!opened) return false; return !isOpenChecker!(); };
}

/** Returns the native-script poll for a `special` with an inline UI, or null if it is not
 *  one of these specials (→ the caller runs the classic special). 1:1 with the cases of the parsed handler. */
export function makeSpecialInlineFlowPoll(name: string): (() => boolean) | null {
  switch (name) {
    // ChooseStarter: starter state machine (ShowFieldMessage + CreateYesNoMenu, no scene swap).
    case 'ChooseStarter': {
      let ready = false;
      let flow: { tick: () => boolean } | null = null;
      void import('./starter_choose').then((m) => { flow = m.startChooseStarterFlow(); ready = true; });
      // `special ChooseStarter` is `waitstate=1` (specials.inc:175): the flow "ends" when
      // FIRST_BATTLE starts → the next `waitstate` only runs ON RETURN from the battle.
      // Its release is emitted by ReturnToFieldFromBattleOrMenu (src/overworld.ts) at the END of
      // the field restoration — 1:1 CB2_EndFirstBattle → CB2_ReturnToFieldContinueScript… →
      // FieldCB_ContinueScriptHandleMusic → ScriptContext_Enable. (An early latch HERE, set
      // before the battle, released the script DURING the restoration → tutorial warp executed
      // halfway: location set, objects purged, map never reloaded — user bug 2026-07-19.)
      return () => (ready && flow ? flow.tick() : false);
    }
    // Birch tutorial : CB2_GiveStarter → CB2_StartFirstBattle (BATTLE_TYPE_FIRST_BATTLE).
    case 'StartBirchTutorialBattle': {
      StartFirstBattle();
      let framesWaited = 0;
      return () => { framesWaited++; return framesWaited >= 1; };
    }
    // FieldShowRegionMap: HOENN map overlay (waitstate until closed).
    case 'FieldShowRegionMap':
      return overlayPoll(async () => {
        const m = await import('./engine/field/region-map');
        await m.OpenRegionMap();
        return { isOpen: m.IsRegionMapOpen };
      });
    // BedroomPC / PlayerPC: PC overlay.
    case 'BedroomPC':
    case 'PlayerPC': {
      const isBedroom = name === 'BedroomPC';
      return overlayPoll(async () => {
        const m = await import('./player_pc');
        m.OpenBedroomPC(isBedroom);
        return { isOpen: m.IsBedroomPCOpen };
      });
    }
    // NOTE: ScriptMenu_CreatePCMultichoice AND ShowPokemonStorageSystemPC are `waitstate=1`
    // (specials.inc:79/281) → the script has a `waitstate` opcode INSERTED after the special. They
    // are therefore NOT special-flows: a blocking poll here would DOUBLE the waitstate (the poll
    // resolves but the waitstate opcode waits for a SignalWaitState that is never emitted → freeze — same trap
    // as DoTrainerApproach below). They are PLAIN specials (specials-registry.ts) whose
    // task emits SignalWaitState on the choice / at LOG OFF to release the waitstate. 1:1 decomp.
    // Wall clock VIEW / SET: clock overlay.
    case 'Special_ViewWallClock':
    case 'StartWallClock': {
      const mode: 'VIEW' | 'SET' = name === 'StartWallClock' ? 'SET' : 'VIEW';
      return overlayPoll(async () => {
        const m = await import('./wallclock');
        m.OpenWallClock(mode);
        return { isOpen: m.IsWallClockOpen };
      });
    }
    // Rematch battle: DoTrainerBattle + script suspension (boot+poll in battle_setup, anti-cycle).
    case 'BattleSetup_StartRematchBattle': {
      const bs = (globalThis as { __battleSetup?: { _bootRematchBattleForScript?: () => () => boolean } }).__battleSetup;
      return bs?._bootRematchBattleForScript ? bs._bootRematchBattleForScript() : null;
    }
    // Bag_ChooseBerry: opens the bag's BERRIES pocket (implicit waitstate of the macro).
    case 'Bag_ChooseBerry': {
      void import('./item_menu').then((m) => m.CB2_ChooseBerry());
      let framesWaited = 0;
      return () => { framesWaited++; return framesWaited >= 1; };
    }
    // NOTE: DoTrainerApproach is NOT a special-flow. The decomp declares it
    // `def_special DoTrainerApproach, waitstate=1` → the script does a `waitstate`
    // (ScriptContext_Stop) AFTER the special, released by the ScriptContext_Enable() of
    // Task_EndTrainerApproach. Here, DoTrainerApproach is a PLAIN special (registry)
    // that starts the task; the `waitstate` opcode (already in the byte-VM image) blocks, and
    // Task_EndTrainerApproach emits SignalWaitState to resume — 1:1, a single blocking mechanism
    // (a special-flow poll here doubled the waitstate → freeze).
    default:
      return null;
  }
}

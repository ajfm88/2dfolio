/**
 * battle/memory-map.ts — Resolve GBA memory addresses to TS getters/setters.
 *
 * The decomp uses native opcodes (0x29 jumpifbyte..0x38 bicword) that
 * take a `u32 ptr` = absolute GBA EWRAM/IWRAM/IORAM memory address.
 * On GBA they dereference directly. On TS, we must map the asm symbol
 * (gHitMarker, sDMG_MULTIPLIER, etc.) to a JS variable.
 *
 * Sources of truth:
 *   - `data/battle_scripts_1.s` + `battle_scripts_2.s` (= symbol usage)
 *   - `include/battle.h` (= source structs for the `s` prefix sBattleScripting fields)
 *   - `include/battle_message.h` (= cMULTISTRING_CHOOSER etc.)
 *
 * Architecture:
 *   - Each asm symbol has an accessor `{ read(): number, write(v: number): void, size: 1|2|4 }`.
 *   - The bytecode compiler (= `scripts/compile-decomp-bytecode.mjs`) encodes
 *     the unresolved symbols as u32 with the convention `0xF0000000 | symbol_id`.
 *   - At runtime, native opcodes (cmd-niveau-33.ts) recognize the high bits
 *     and resolve via `resolveSymbol(id)`.
 *
 * Phase 1.3 G plan:
 *   1. ✅ This file: skeleton + ~28 symbols.
 *   2. Compiler refactor done: `compile-decomp-bytecode.mjs` exports
 *      `SYMBOLS: { id, name }[]` + uses the convention `0xF0000000 | id` for
 *      unresolved.
 *   3. cmd-niveau-33.ts decodes + resolves via `resolveAddress()` (= wired).
 *
 * Once done: ~412 unresolved symbols → 0, and the 14 native opcodes
 * become FULL 1:1 decomp.
 */

import { gBattleMons, gBattlerAttacker, gBattlerTarget } from './state';

/** 1:1 decomp signature for a memory accessor of a battle variable.
 *
 *  Phase 1.4 J: added offset arg for array accessors (= sMULTIHIT_STRING,
 *  gBattleTextBuff1, gBattleCommunication, etc.). Scalar accessors ignore
 *  the offset (= always read/write the single scalar). */
export interface MemoryAccessor {
  /** Read current value (= u8/u16/u32 depending on size). Offset (default 0)
   *  for array accessors (= byte index into the array). */
  read(offset?: number): number;
  /** Write new value (= clamped to size per u8/u16/u32). Offset same as read. */
  write(value: number, offset?: number): void;
  /** Byte width of the variable (1=u8, 2=u16, 4=u32). */
  size: 1 | 2 | 4;
}

/** 1:1 decomp asm symbol table — each entry maps asm `name` → JS accessor.
 *  Covers the symbols used by the native opcodes (0x29-0x38) in
 *  `data/battle_scripts_1.s` + `battle_scripts_2.s`.
 *
 *  Note: `s` prefix = gBattleScripting field. `c` prefix = gBattleCommunication.
 *  `g` prefix = global ewram var. */
export const MEMORY_SYMBOLS: Record<string, MemoryAccessor> = {
  // ─── Global ewram vars (u8/u16/u32) ────────────────────────────────────
  // Lazy-bound via globalThis.__battleState to avoid circular deps.
  // 1:1 decomp: read/write via __battleStateMutators (= the single source of
  // truth, avoids ESM live-binding instances duplicated via HMR/dynamic import).
  // Pattern: every read/write of the global ewram vars goes through the global mutators
  // exposed from state.ts. Lets the native opcodes setbyte/setword/etc.
  // propagate writes correctly even when several ESM instances exist.
  gHitMarker: {
    size: 4,
    read: () => (globalThis as { __battleStateMutators?: { getHitMarker?: () => number } }).__battleStateMutators?.getHitMarker?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setHitMarker?: (v: number) => void } }).__battleStateMutators?.setHitMarker?.(v >>> 0),
  },
  gMoveResultFlags: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getMoveResultFlags?: () => number } }).__battleStateMutators?.getMoveResultFlags?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setMoveResultFlags?: (v: number) => void } }).__battleStateMutators?.setMoveResultFlags?.(v & 0xFF),
  },
  gChosenMove: {
    size: 2,
    read: () => (globalThis as { __battleStateMutators?: { getChosenMove?: () => number } }).__battleStateMutators?.getChosenMove?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setChosenMove?: (v: number) => void } }).__battleStateMutators?.setChosenMove?.(v & 0xFFFF),
  },
  gCurrentMove: {
    size: 2,
    read: () => (globalThis as { __battleStateMutators?: { getCurrentMove?: () => number } }).__battleStateMutators?.getCurrentMove?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setCurrentMove?: (v: number) => void } }).__battleStateMutators?.setCurrentMove?.(v & 0xFFFF),
  },
  gBattleMoveDamage: {
    size: 4,
    read: () => (globalThis as { __battleStateMutators?: { getBattleMoveDamage?: () => number } }).__battleStateMutators?.getBattleMoveDamage?.() ?? 0,
    // s32 scalar: `setword gBattleMoveDamage, N` is decompiled into 4 `setbyte`
    // (one per LE byte, offsets 0..3). Read-modify-write per byte to assemble the
    // u32 — otherwise each setbyte overwrites the whole value and the last one (byte 3 = 0)
    // resets it to 0 → all the FIXED-damage moves (Sonic Boom 20, Dragon Rage 40,
    // Night Shade, Psywave, Super Fang…) dealt 0 damage.
    write: (v, off = 0) => {
      const m = (globalThis as { __battleStateMutators?: { getBattleMoveDamage?: () => number; setBattleMoveDamage?: (v: number) => void } }).__battleStateMutators;
      const cur = (m?.getBattleMoveDamage?.() ?? 0) >>> 0;
      const merged = ((cur & ~(0xFF << (off * 8))) | ((v & 0xFF) << (off * 8))) >>> 0;
      m?.setBattleMoveDamage?.(merged | 0);
    },
  },
  gBattleOutcome: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getBattleOutcome?: () => number } }).__battleStateMutators?.getBattleOutcome?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setBattleOutcome?: (v: number) => void } }).__battleStateMutators?.setBattleOutcome?.(v & 0xFF),
  },
  gCritMultiplier: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getCritMultiplier?: () => number } }).__battleStateMutators?.getCritMultiplier?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setCritMultiplier?: (v: number) => void } }).__battleStateMutators?.setCritMultiplier?.(v & 0xFF),
  },
  gBattleWeather: {
    size: 2,
    read: () => (globalThis as { __battleStateMutators?: { getBattleWeather?: () => number } }).__battleStateMutators?.getBattleWeather?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setBattleWeather?: (v: number) => void } }).__battleStateMutators?.setBattleWeather?.(v & 0xFFFF),
  },
  gBattleTypeFlags: {
    size: 4,
    read: () => (globalThis as { __battleStateMutators?: { getBattleTypeFlags?: () => number } }).__battleStateMutators?.getBattleTypeFlags?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setBattleTypeFlags?: (v: number) => void } }).__battleStateMutators?.setBattleTypeFlags?.(v >>> 0),
  },
  gBattlerTarget: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getTarget?: () => number } }).__battleStateMutators?.getTarget?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setTarget?: (v: number) => void } }).__battleStateMutators?.setTarget?.(v & 0xFF),
  },
  gBattlerAttacker: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getAttacker?: () => number } }).__battleStateMutators?.getAttacker?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setAttacker?: (v: number) => void } }).__battleStateMutators?.setAttacker?.(v & 0xFF),
  },
  gLastUsedItem: {
    size: 2,
    read: () => (globalThis as { __battleStateMutators?: { getLastUsedItem?: () => number } }).__battleStateMutators?.getLastUsedItem?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setLastUsedItem?: (v: number) => void } }).__battleStateMutators?.setLastUsedItem?.(v & 0xFFFF),
  },
  gTrainerBattleOpponent_A: {
    size: 2,
    read: () => (globalThis as { __battleStateMutators?: { getTrainerBattleOpponent_A?: () => number } }).__battleStateMutators?.getTrainerBattleOpponent_A?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setTrainerBattleOpponent_A?: (v: number) => void } }).__battleStateMutators?.setTrainerBattleOpponent_A?.(v & 0xFFFF),
  },
  gNumSafariBalls: {
    size: 1,
    read: () => (globalThis as { __battleStateMutators?: { getNumSafariBalls?: () => number } }).__battleStateMutators?.getNumSafariBalls?.() ?? 0,
    write: (v) => (globalThis as { __battleStateMutators?: { setNumSafariBalls?: (v: number) => void } }).__battleStateMutators?.setNumSafariBalls?.(v & 0xFF),
  },

  // ─── sXxx prefix = gBattleScripting fields ─────────────────────────────
  // (battle.h:489-518 BattleScripting struct).
  sPAINSPLIT_HP: {
    size: 4,
    // s32 scalar accessed BYTE-BY-BYTE by `copyword gBattleMoveDamage, sPAINSPLIT_HP`
    // (BattleScript_EffectPainSplit). SAME bug as sBIDE_DMG: read ignoring the offset
    // → garbage [v,v,v,v] in gBattleMoveDamage (byte-level) → Pain Split broken.
    // Byte-level read/write. (sPAINSPLIT_HP is read ONLY by this copyword → safe.)
    read: (off = 0) => (((globalThis as { __battleState?: { gBattleScripting?: { painSplitHp: number } } }).__battleState?.gBattleScripting?.painSplitHp ?? 0) >>> ((off | 0) * 8)) & 0xFF,
    write: (v, off = 0) => {
      const bs = (globalThis as { __battleState?: { gBattleScripting?: { painSplitHp: number } } }).__battleState?.gBattleScripting;
      if (bs) { const cur = (bs.painSplitHp ?? 0) >>> 0; bs.painSplitHp = (((cur & ~(0xFF << (off * 8))) | ((v & 0xFF) << (off * 8))) >>> 0) | 0; }
    },
  },
  sBIDE_DMG: {
    size: 4,
    // s32 scalar accessed BYTE-BY-BYTE by `copyword gBattleMoveDamage, sBIDE_DMG`
    // (BattleScript_BideAttack). BUG FIXED: read ignored the offset → returned the
    // WHOLE value for EACH byte → copyarray wrote [v,v,v,v] (e.g. 80→0x50505050)
    // into gBattleMoveDamage (byte-level since the setword fix) → Bide dealt
    // garbage = systematic one-shot. Byte-level read/write like gBattleMoveDamage.
    // (sBIDE_DMG is read ONLY by this copyword → byte-level safe.)
    read: (off = 0) => (((globalThis as { __battleState?: { gBattleScripting?: { bideDmg: number } } }).__battleState?.gBattleScripting?.bideDmg ?? 0) >>> ((off | 0) * 8)) & 0xFF,
    write: (v, off = 0) => {
      const bs = (globalThis as { __battleState?: { gBattleScripting?: { bideDmg: number } } }).__battleState?.gBattleScripting;
      if (bs) { const cur = (bs.bideDmg ?? 0) >>> 0; bs.bideDmg = (((cur & ~(0xFF << (off * 8))) | ((v & 0xFF) << (off * 8))) >>> 0) | 0; }
    },
  },
  sDMG_MULTIPLIER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { dmgMultiplier: number } } }).__battleState?.gBattleScripting?.dmgMultiplier ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { dmgMultiplier: number } } }).__battleState?.gBattleScripting; if (bs) bs.dmgMultiplier = v & 0xFF; },
  },
  sB_ANIM_ARG1: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { animArg1: number } } }).__battleState?.gBattleScripting?.animArg1 ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { animArg1: number } } }).__battleState?.gBattleScripting; if (bs) bs.animArg1 = v & 0xFF; },
  },
  sB_ANIM_ARG2: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { animArg2: number } } }).__battleState?.gBattleScripting?.animArg2 ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { animArg2: number } } }).__battleState?.gBattleScripting; if (bs) bs.animArg2 = v & 0xFF; },
  },
  sMOVEEND_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { moveendState: number } } }).__battleState?.gBattleScripting?.moveendState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { moveendState: number } } }).__battleState?.gBattleScripting; if (bs) bs.moveendState = v & 0xFF; },
  },
  sBATTLER_WITH_ABILITY: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { battlerWithAbility: number } } }).__battleState?.gBattleScripting?.battlerWithAbility ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { battlerWithAbility: number } } }).__battleState?.gBattleScripting; if (bs) bs.battlerWithAbility = v & 0xFF; },
  },
  sSTATCHANGER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { statChanger: number } } }).__battleState?.gBattleScripting?.statChanger ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { statChanger: number } } }).__battleState?.gBattleScripting; if (bs) bs.statChanger = v & 0xFF; },
  },
  sPURSUIT_DOUBLES_ATTACKER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { pursuitDoublesAttacker: number } } }).__battleState?.gBattleScripting?.pursuitDoublesAttacker ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { pursuitDoublesAttacker: number } } }).__battleState?.gBattleScripting; if (bs) bs.pursuitDoublesAttacker = v & 0xFF; },
  },
  sRESHOW_MAIN_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { reshowMainState: number } } }).__battleState?.gBattleScripting?.reshowMainState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { reshowMainState: number } } }).__battleState?.gBattleScripting; if (bs) bs.reshowMainState = v & 0xFF; },
  },
  sRESHOW_HELPER_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { reshowHelperState: number } } }).__battleState?.gBattleScripting?.reshowHelperState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { reshowHelperState: number } } }).__battleState?.gBattleScripting; if (bs) bs.reshowHelperState = v & 0xFF; },
  },
  sLVLUP_HP: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { levelUpHP: number } } }).__battleState?.gBattleScripting?.levelUpHP ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { levelUpHP: number } } }).__battleState?.gBattleScripting; if (bs) bs.levelUpHP = v & 0xFF; },
  },
  sWINDOWS_TYPE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { windowsType: number } } }).__battleState?.gBattleScripting?.windowsType ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { windowsType: number } } }).__battleState?.gBattleScripting; if (bs) bs.windowsType = v & 0xFF; },
  },
  sMULTIPLAYER_ID: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { multiplayerId: number } } }).__battleState?.gBattleScripting?.multiplayerId ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { multiplayerId: number } } }).__battleState?.gBattleScripting; if (bs) bs.multiplayerId = v & 0xFF; },
  },
  sSPECIAL_TRAINER_BATTLE_TYPE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { specialTrainerBattleType: number } } }).__battleState?.gBattleScripting?.specialTrainerBattleType ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { specialTrainerBattleType: number } } }).__battleState?.gBattleScripting; if (bs) bs.specialTrainerBattleType = v & 0xFF; },
  },
  sB_ANIM_TURN: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { animTurn: number } } }).__battleState?.gBattleScripting?.animTurn ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { animTurn: number } } }).__battleState?.gBattleScripting; if (bs) bs.animTurn = v; },
  },
  sB_ANIM_TARGETS_HIT: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { animTargetsHit: number } } }).__battleState?.gBattleScripting?.animTargetsHit ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { animTargetsHit: number } } }).__battleState?.gBattleScripting; if (bs) bs.animTargetsHit = v; },
  },
  sTWOTURN_STRINGID: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { twoTurnsMoveStringId: number } } }).__battleState?.gBattleScripting?.twoTurnsMoveStringId ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { twoTurnsMoveStringId: number } } }).__battleState?.gBattleScripting; if (bs) bs.twoTurnsMoveStringId = v; },
  },
  sMULTIHIT_EFFECT: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { multihitMoveEffect: number } } }).__battleState?.gBattleScripting?.multihitMoveEffect ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { multihitMoveEffect: number } } }).__battleState?.gBattleScripting; if (bs) bs.multihitMoveEffect = v; },
  },
  sMULTIHIT_STRING: {
    size: 1,
    read: (offset = 0) => {
      const bs = (globalThis as { __battleState?: { gBattleScripting?: { multihitString: number[] } } }).__battleState?.gBattleScripting;
      return bs?.multihitString?.[offset] ?? 0;
    },
    write: (v, offset = 0) => {
      const bs = (globalThis as { __battleState?: { gBattleScripting?: { multihitString: number[] } } }).__battleState?.gBattleScripting;
      if (bs?.multihitString) bs.multihitString[offset] = v & 0xFF;
    },
  },
  sSTAT_ANIM_PLAYED: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { statAnimPlayed: number } } }).__battleState?.gBattleScripting?.statAnimPlayed ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { statAnimPlayed: number } } }).__battleState?.gBattleScripting; if (bs) bs.statAnimPlayed = v; },
  },
  sTRIPLE_KICK_POWER: {
    size: 2,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { tripleKickPower: number } } }).__battleState?.gBattleScripting?.tripleKickPower ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { tripleKickPower: number } } }).__battleState?.gBattleScripting; if (bs) bs.tripleKickPower = v; },
  },
  sGIVEEXP_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { getexpState: number } } }).__battleState?.gBattleScripting?.getexpState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { getexpState: number } } }).__battleState?.gBattleScripting; if (bs) bs.getexpState = v; },
  },
  sLVLBOX_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { drawlvlupboxState: number } } }).__battleState?.gBattleScripting?.drawlvlupboxState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { drawlvlupboxState: number } } }).__battleState?.gBattleScripting; if (bs) bs.drawlvlupboxState = v; },
  },
  sLEARNMOVE_STATE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { learnMoveState: number } } }).__battleState?.gBattleScripting?.learnMoveState ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { learnMoveState: number } } }).__battleState?.gBattleScripting; if (bs) bs.learnMoveState = v; },
  },
  sBATTLE_STYLE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { battleStyle: number } } }).__battleState?.gBattleScripting?.battleStyle ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { battleStyle: number } } }).__battleState?.gBattleScripting; if (bs) bs.battleStyle = v; },
  },
  sBATTLER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleScripting?: { battler: number } } }).__battleState?.gBattleScripting?.battler ?? 0,
    write: (v) => { const bs = (globalThis as { __battleState?: { gBattleScripting?: { battler: number } } }).__battleState?.gBattleScripting; if (bs) bs.battler = v; },
  },

  // ─── gBattleCommunication (= u8[6] array used as scratch for chooser/state) ─
  gBattleCommunication: {
    size: 1,
    read: (offset = 0) => (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication?.[offset] ?? 0,
    write: (v, offset = 0) => {
      const bc = (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication;
      if (bc) bc[offset] = v & 0xFF;
    },
  },

  // ─── cEFFECT_CHOOSER = gBattleCommunication[MOVE_EFFECT_BYTE=3] (= move effect lookup) ─
  // AUDIT BUG FIX: was missing from memory-map, so setbyte
  // cEFFECT_CHOOSER (= setmoveeffect macro) was a silent no-op → every
  // status move (sleep/poison/etc.) was not applied via bytecode.
  cEFFECT_CHOOSER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication?.[3] ?? 0,
    write: (v) => {
      const bc = (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication;
      if (bc) bc[3] = v & 0xFF;
    },
  },

  // ─── cMULTISTRING_CHOOSER = gBattleCommunication[MULTISTRING_CHOOSER=5] ─
  cMULTISTRING_CHOOSER: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication?.[5] ?? 0,
    write: (v) => {
      const bc = (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication;
      if (bc) bc[5] = v & 0xFF;
    },
  },

  // ─── cMISS_TYPE = gBattleCommunication[MISS_TYPE=6] ────────────────────
  // AUDIT BUG FIX: was mapped to index 5 (= conflict with MULTISTRING_CHOOSER).
  // The decomp battle_script_commands.h:295 says MISS_TYPE=6, not 5.
  cMISS_TYPE: {
    size: 1,
    read: () => (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication?.[6] ?? 0,
    write: (v) => {
      const bc = (globalThis as { __battleState?: { gBattleCommunication?: number[] } }).__battleState?.gBattleCommunication;
      if (bc) bc[6] = v & 0xFF;
    },
  },

  // ─── Cross-battler refs (= gBattlerAttacker/Target as ptr-of-target) ───
  // Note: these are not really memory pointers, but when the script
  // uses an `arg battlerArg` via T2_READ_PTR, we have a ref to gBattlerXxx.
  // gBattleMons[gBattlerTarget] etc. — accessed via field path:
  // `gBattleMons[X].hp`, `.status1`, `.statStages[Y]`, etc.

  // gBattleTextBuff1 (= u8[~16] text buffer) — Note: text buffer accessible via the text-buffers.ts module.
  gBattleTextBuff1: {
    size: 1,
    read: (offset = 0) => {
      const tb = (globalThis as { __gBattleTextBuff1?: Uint8Array }).__gBattleTextBuff1;
      return tb?.[offset] ?? 0;
    },
    write: (v, offset = 0) => {
      const tb = (globalThis as { __gBattleTextBuff1?: Uint8Array }).__gBattleTextBuff1;
      if (tb && offset < tb.length) tb[offset] = v & 0xFF;
    },
  },
};

/** Marker bit to tell symbol IDs apart from real GBA addresses.
 *  Convention: 0xF0000000 | id. */
export const SYMBOL_MARKER = 0xF0000000;
export const SYMBOL_MASK   = 0x0FFFFFFF;

/** Resolves a u32 address read from the bytecode → MemoryAccessor.
 *  If the marker is set: `id = addr & SYMBOL_MASK` → lookup in SYMBOLS_TABLE.
 *  Otherwise: a real GBA address (= Phase 1.3 G — mapping EWRAM/IWRAM deferred (rare
 *  ranges if needed).
 *
 *  AUDIT BUG FIX: JavaScript `&` op converts operands to signed int32, so
 *  `0xF0000007 & 0xF0000000` returned -268435456 (= int32 negative, bit set
 *  high), which was != 0xF0000000 (= positive Number 4026531840). The check
 *  failed silently → resolveAddress returned null → every setbyte to
 *  battle script symbols was a no-op. Fix: `>>> 0` forces unsigned. */
export function resolveAddress(addr: number): MemoryAccessor | null {
  if (((addr & SYMBOL_MARKER) >>> 0) === SYMBOL_MARKER) {
    // Phase 1.4 J: id = bits 0-15, offset = bits 16-27 (= array index for
    // multi-byte accessors like sMULTIHIT_STRING / gBattleTextBuff1).
    const id = addr & 0xFFFF;
    return SYMBOLS_BY_ID[id] ?? null;
  }
  return null;  // Real GBA address — not mapped in Phase 1.3 G.
}

/** Phase 1.4 J: extracts the offset from an address for array accessors.
 *  Offset = bits 16-27 (0..4095). */
export function resolveAddressOffset(addr: number): number {
  return ((addr >>> 16) & 0xFFF);
}

/** Index-based symbol lookup table (= built dynamically by the compiler).
 *  Phase 1.3 G: the compiler exports `SYMBOLS_TABLE: { id: number; name: string }[]`
 *  which we load here via initMemoryMap(). */
export const SYMBOLS_BY_ID: Record<number, MemoryAccessor> = {};

/** Binds a symbol name to an ID (= called at boot after SYMBOLS_TABLE is loaded). */
export function bindSymbol(id: number, name: string): void {
  const accessor = MEMORY_SYMBOLS[name];
  if (accessor) {
    SYMBOLS_BY_ID[id] = accessor;
  } else {
    console.warn(`[memory-map] no accessor for symbol '${name}' (id=${id})`);
  }
}

/** Initializes the memory-map at boot: loads the auto-generated SYMBOLS_TABLE and binds
 *  each entry. Idempotent (= safe to call several times).
 *
 *  Phase 1.4 J: also adds the symbols for data tables (= gStatDownStringIds,
 *  etc.) resolved via the BATTLE_STRING_ID_TABLES lookup. These tables are read-only
 *  (= Cmd_printfromtable uses the addr as tableOffset, then reads u16 at idx*2). */
let _memoryMapInitialized = false;
export function initMemoryMap(): void {
  if (_memoryMapInitialized) return;
  for (const entry of SYMBOLS_TABLE) {
    if (BATTLE_STRING_ID_TABLES[entry.name]) {
      // Phase 1.4 J: string id table — store the name for the resolveStringIdTable lookup.
      _SYMBOL_ID_TO_TABLE_NAME[entry.id] = entry.name;
    } else {
      bindSymbol(entry.id, entry.name);
    }
  }
  _memoryMapInitialized = true;
}

// ─── String ID tables (= data, not state) — Phase 1.4 J ─────────────────────

import { BATTLE_STRING_ID_TABLES } from '../../battle_message';

/** Maps the internal id (= bytecode SYMBOL_MARKER|id) → table name for lookup.
 *  Populated by initMemoryMap for the symbols that match BATTLE_STRING_ID_TABLES. */
const _SYMBOL_ID_TO_TABLE_NAME: Record<number, string> = {};

/** Resolves a u32 address → string id u16[] (= 1:1 decomp data table).
 *  If addr is a SYMBOL_MARKER for a g*StringIds table, returns a Uint16Array.
 *  Otherwise returns null. */
export function resolveStringIdTable(addr: number): Uint16Array | null {
  if (((addr & SYMBOL_MARKER) >>> 0) !== SYMBOL_MARKER) return null;
  const id = addr & SYMBOL_MASK;
  const tableName = _SYMBOL_ID_TO_TABLE_NAME[id];
  if (!tableName) return null;
  return BATTLE_STRING_ID_TABLES[tableName] ?? null;
}

/** Debug: lists the string id tables resolved at init. */
export function getStringIdTableSymbols(): Array<{ id: number; name: string }> {
  return Object.entries(_SYMBOL_ID_TO_TABLE_NAME).map(([id, name]) => ({ id: Number(id), name }));
}

import { SYMBOLS_TABLE } from '../decomp-data/auto-asm-bytecode/_symbols-table';

// Auto-init at module load (= each HMR/dyn-import instance gets its SYMBOLS_BY_ID
// populated directly). Otherwise: native opcodes setbyte/addbyte etc. find
// SYMBOLS_BY_ID empty → silent no-op write → infinite loops Intimidate etc.
// ⚠️ via queueMicrotask: the SYNCHRONOUS call read BATTLE_STRING_ID_TABLES
// (battle_message.ts, const) during an ESM eval CYCLE → TDZ at boot
// (reordering from the batch 8b unification). The microtask runs after the
// whole graph has evaluated (well before any runtime opcode); initMemoryMap stays
// idempotent if a consumer calls it earlier.
queueMicrotask(initMemoryMap);

// Expose battler refs for debug.
void gBattleMons;
void gBattlerAttacker;

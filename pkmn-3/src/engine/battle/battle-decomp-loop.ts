/**
 * battle/battle-decomp-loop.ts — Activation of the decomp battle loop + deterministic
 * verification harness.
 *
 * WORKSTREAM #41 P0: battle currently runs on the monolith `battle-flow.ts` (path V). The faithful
 * decomp architecture (CB2_InitBattle →
 * CB2_HandleStartBattle → BattleMainCB1 + gBattleMainFunc + controllers) is
 * ported but DORMANT. This module activates it behind a flag (default OFF =
 * guaranteed fallback to battle-flow).
 *
 * Source of truth for the boot: `battle_main.c`:
 *   - `CB2_InitBattle` (588) → `CB2_InitBattleInternal` (619, sets
 *     SetUpBattleVarsAndBirchZigzagoon + callback2 = CB2_HandleStartBattle)
 *   - `CB2_HandleStartBattle` (953, case 15 = InitBattleControllers → sets
 *     gBattleMainFunc = BeginBattleIntro ; case 18 = callback1 = BattleMainCB1,
 *     callback2 = BattleMainCB2)
 *   - `BattleMainCB1` (3026): gBattleMainFunc() + pump controllers each frame
 *
 * The runtime ticks `gMain.callback1()` THEN `gMain.callback2()` each frame
 * (CallCallbacks, decomp-runtime.ts:2253) — exactly the GBA AgbMain model.
 * So "activating" = setting callback2 = CB2_InitBattle; the runtime runs everything.
 */

import { getRuntime, m4aSongNumStart, m4aMPlayAllStop, getCurrentSongId, FillPalBufferBlack } from '../../../harness/runtime/decomp-globals';
import { DestroySprite } from '../../sprite';
import { MAX_SPRITES } from '../../../harness/runtime/decomp-runtime';
import { FadeScreen, FADE_FROM_BLACK } from '../../field_weather';
// Return-to-OW patch: read through the overworld-host leaf registry (a static import
// of src/overworld.ts would close the cycle overworld → … → wild_encounter → battle-decomp-loop).
import { GetReturnToFieldFn } from '../overworld-host';
import { gBattleControllerExecFlags, gBattlersCount, getBattlerControllerFunc, gBattleTypeFlags, gTrainerBattleOpponent_A } from './state';
import { getRecentOpcodes } from './script-interpreter';
import {
  BATTLE_TYPE_TRAINER, BATTLE_TYPE_LINK, BATTLE_TYPE_FIRST_BATTLE,
  BATTLE_TYPE_KYOGRE_GROUDON, BATTLE_TYPE_REGI, BATTLE_TYPE_RECORDED_LINK,
  BATTLE_TYPE_FRONTIER, BATTLE_TYPE_TRAINER_HILL,
} from './constants';
// TRAINER_CLASS_* (switch GetBattleBGM 1:1 pokemon.c:6419) + getString (Wally's name).
import {
  TRAINER_CLASS_AQUA_LEADER, TRAINER_CLASS_MAGMA_LEADER, TRAINER_CLASS_TEAM_AQUA,
  TRAINER_CLASS_TEAM_MAGMA, TRAINER_CLASS_AQUA_ADMIN, TRAINER_CLASS_MAGMA_ADMIN,
  TRAINER_CLASS_LEADER, TRAINER_CLASS_CHAMPION, TRAINER_CLASS_RIVAL,
  TRAINER_CLASS_ELITE_FOUR, TRAINER_CLASS_SALON_MAIDEN, TRAINER_CLASS_DOME_ACE,
  TRAINER_CLASS_PALACE_MAVEN, TRAINER_CLASS_ARENA_TYCOON, TRAINER_CLASS_FACTORY_HEAD,
  TRAINER_CLASS_PIKE_QUEEN, TRAINER_CLASS_PYRAMID_KING, TRAINER_CLASS_EXPERT,
} from '../../../include/constants/trainers';
import { getString } from '../../../harness/runtime/decomp-strings';
// (The mirror src/game/battle_transition.ts is loaded by the scene — importing it here
//  = ESM TDZ cycle at cold boot, BG_SCREEN_SIZE before initialization.)
import {
  MUS_VS_WILD, MUS_VS_TRAINER, MUS_VS_KYOGRE_GROUDON, MUS_VS_REGI,
  MUS_VS_AQUA_MAGMA_LEADER, MUS_VS_AQUA_MAGMA, MUS_VS_GYM_LEADER, MUS_VS_CHAMPION,
  MUS_VS_RIVAL, MUS_VS_ELITE_FOUR, MUS_VS_FRONTIER_BRAIN,
} from '../../../include/constants/songs';
// Entry transition = MIRROR src/battle_transition.ts (1:1 decomp framework),
// consumed via the global surface __battleTransitionCore (lazy: the static import
// of the mirror = ESM TDZ cycle at cold boot). See _makeBattleStartTransitionCB2.
import { ENUM_B_1 as B_TRANSITION } from '../../../include/battle_transition';
import { ensureBallGfxLoaded, ensureBallParticlesLoaded } from '../../../harness/boot/intro-asset-loader';

// ─── Activation flag ──────────────────────────────────────────────────────

/** Flag `__USE_DECOMP_BATTLE_LOOP__` (default OFF). When ON, battle entry
 *  boots the decomp path instead of the inline battle-flow. Same pattern as
 *  `isControllerDispatchEnabled` / `isBytecodeDamageEnabled`. */
export function isDecompBattleLoopEnabled(): boolean {
  // Default OFF: path V (battle-flow) stays playable during the RECONSTRUCTION of the 1:1 mirror of
  // path L (A/B 2026-06-07: path L bootable but terrain/sprite/anim bugs = ad-hoc
  // inherited from path V). Path L testable via `__decompBattleLoop.enable()` or `&`+`'`.
  return !!(globalThis as { __USE_DECOMP_BATTLE_LOOP__?: boolean }).__USE_DECOMP_BATTLE_LOOP__;
}

// ─── Lazy lookups (= avoid ESM cycles; everything is exposed on globalThis) ────

function _CB2_InitBattle(): (() => void) | null {
  const m = (globalThis as Record<string, unknown>).__battleInit as {
    CB2_InitBattle?: () => void;
  } | undefined;
  return m?.CB2_InitBattle ?? null;
}

function _SetUpBattleVarsAndBirchZigzagoon(): void {
  const m = (globalThis as Record<string, unknown>).__battleSetupHelpers as {
    SetUpBattleVarsAndBirchZigzagoon?: () => void;
  } | undefined;
  m?.SetUpBattleVarsAndBirchZigzagoon?.();
}

function _InitBattleControllers(): void {
  const m = (globalThis as Record<string, unknown>).__battleControllersInit as {
    InitBattleControllers?: () => void;
  } | undefined;
  m?.InitBattleControllers?.();
}

function _BattleMainCB1(): void {
  const m = (globalThis as Record<string, unknown>).__battleCB2 as {
    BattleMainCB1?: () => void;
  } | undefined;
  m?.BattleMainCB1?.();
}

/** 1:1 decomp `GetWildBattleTransition()` (battle_setup.c:790). Lazy via global
 *  (= this module's anti-cycle pattern). Defaults to SLICE if the helper is not loaded. */
function _GetWildBattleTransition(): number {
  const m = (globalThis as Record<string, unknown>).__battleSetupHelpers as {
    GetWildBattleTransition?: () => number;
  } | undefined;
  const t = m?.GetWildBattleTransition?.();
  return (typeof t === 'number') ? t : B_TRANSITION.B_TRANSITION_SLICE;
}

function _getBattleMainFuncName(): string {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    getBattleMainFunc?: () => (() => void) | null;
  } | undefined;
  return m?.getBattleMainFunc?.()?.name ?? '(null)';
}

function _setMainSavedCallback(cb: (() => void) | null): void {
  const m = (globalThis as Record<string, unknown>).__battleMainFunctions as {
    setMainSavedCallback?: (cb: (() => void) | null) => void;
  } | undefined;
  m?.setMainSavedCallback?.(cb);
}

// ─── Real boot (in-game) ────────────────────────────────────────────────────

// ─── Battle BGM (1:1 decomp PlayBattleBGM/GetBattleBGM, pokemon.c:6394-6464) ─
/** OW song saved before the battle, to resume it on return. */
let _savedOwSong: number | null = null;

/** 1:1 decomp `gTrainers[gTrainerBattleOpponent_A].trainerClass` (pokemon.c:6417).
 *  Reads the __gTrainers mirror (battle-trainer-data-bridge). ⚠️ SYSTEMIC DEBT: the
 *  bridge sets trainerClass=0 (deferred, cf. bridge:116 "not read by CreateNPCTrainerParty")
 *  → today ALL trainers fall to `default → MUS_VS_TRAINER` (=
 *  current behaviour preserved). The switch below is 1:1 and will light up
 *  (leader/champion/rival/team → their music, assets present) as soon as the bridge
 *  populates the class — the SAME debt that neutralises the class branches of
 *  GetTrainerBattleTransition (battle_setup.ts:1599) and _getTrainerClass
 *  (battle_main.ts:4379). `gameDataTrainers[key].trainerClass` carries the real class
 *  (string) if a workstream wants to wire the population of __gTrainers. */
function _getTrainerClassBgm(trainerId: number): number {
  return (globalThis as { __gTrainers?: Record<number, { trainerClass?: number }> })
    .__gTrainers?.[trainerId]?.trainerClass ?? 0;
}

/** 1:1 decomp `StringCompare(gTrainers[id].trainerName, gText_<key>)`: 0 if equal.
 *  Port: trainerName = char codes of __gTrainers (encoding debt bridge:18);
 *  gText via getString (same) → consistent string comparison. RIVAL branch
 *  unreachable while trainerClass=0 (cf. debt above). */
function _trainerNameCompareBgm(trainerId: number, textKey: string): number {
  const t = (globalThis as { __gTrainers?: Record<number, { trainerName?: number[] }> })
    .__gTrainers?.[trainerId];
  const name = t?.trainerName ? String.fromCharCode(...t.trainerName) : '';
  return name === getString(textKey) ? 0 : 1;
}

/** 1:1 decomp `GetFrontierOpponentClass(u16)` (battle_tower.c) — NOT PORTED (Battle
 *  Frontier outside the solo-core scope). NAMED REF-THROW: the calling branch
 *  `if (gBattleTypeFlags & BATTLE_TYPE_FRONTIER)` is NEVER true in a main battle
 *  → unreachable. To be transcribed with the battle_tower/frontier_util base. */
function GetFrontierOpponentClass(_trainerId: number): number {
  throw new Error('[GetBattleBGM] GetFrontierOpponentClass not ported (Battle Frontier out of scope for solo-core)');
}

/** 1:1 decomp `u16 GetBattleBGM(void)` (pokemon.c:6394-6457): battle BGM chosen from
 *  gBattleTypeFlags then (trainer) the trainer's class. Kyogre/Groudon, Regi,
 *  link/recorded, wild = branches by FLAG (live). The trainerClass switch is 1:1;
 *  cf. _getTrainerClassBgm for the trainerClass=0 debt (→ default MUS_VS_TRAINER
 *  today). No species test here (the decomp detects legendaries via the
 *  FLAGS set upstream by battle_setup, NOT via GetMonData). */
function _getBattleBGM(): number {
  if (gBattleTypeFlags & BATTLE_TYPE_KYOGRE_GROUDON) {
    return MUS_VS_KYOGRE_GROUDON;
  } else if (gBattleTypeFlags & BATTLE_TYPE_REGI) {
    return MUS_VS_REGI;
  } else if (gBattleTypeFlags & (BATTLE_TYPE_LINK | BATTLE_TYPE_RECORDED_LINK)) {
    return MUS_VS_TRAINER;
  } else if (gBattleTypeFlags & BATTLE_TYPE_TRAINER) {
    let trainerClass: number;

    if (gBattleTypeFlags & BATTLE_TYPE_FRONTIER)
      trainerClass = GetFrontierOpponentClass(gTrainerBattleOpponent_A);
    else if (gBattleTypeFlags & BATTLE_TYPE_TRAINER_HILL)
      trainerClass = TRAINER_CLASS_EXPERT;
    else
      trainerClass = _getTrainerClassBgm(gTrainerBattleOpponent_A);

    switch (trainerClass) {
      case TRAINER_CLASS_AQUA_LEADER:
      case TRAINER_CLASS_MAGMA_LEADER:
        return MUS_VS_AQUA_MAGMA_LEADER;
      case TRAINER_CLASS_TEAM_AQUA:
      case TRAINER_CLASS_TEAM_MAGMA:
      case TRAINER_CLASS_AQUA_ADMIN:
      case TRAINER_CLASS_MAGMA_ADMIN:
        return MUS_VS_AQUA_MAGMA;
      case TRAINER_CLASS_LEADER:
        return MUS_VS_GYM_LEADER;
      case TRAINER_CLASS_CHAMPION:
        return MUS_VS_CHAMPION;
      case TRAINER_CLASS_RIVAL:
        if (gBattleTypeFlags & BATTLE_TYPE_FRONTIER)
          return MUS_VS_RIVAL;
        if (!_trainerNameCompareBgm(gTrainerBattleOpponent_A, 'gText_BattleWallyName'))
          return MUS_VS_TRAINER;
        return MUS_VS_RIVAL;
      case TRAINER_CLASS_ELITE_FOUR:
        return MUS_VS_ELITE_FOUR;
      case TRAINER_CLASS_SALON_MAIDEN:
      case TRAINER_CLASS_DOME_ACE:
      case TRAINER_CLASS_PALACE_MAVEN:
      case TRAINER_CLASS_ARENA_TYCOON:
      case TRAINER_CLASS_FACTORY_HEAD:
      case TRAINER_CLASS_PIKE_QUEEN:
      case TRAINER_CLASS_PYRAMID_KING:
        return MUS_VS_FRONTIER_BRAIN;
      default:
        return MUS_VS_TRAINER;
    }
  } else {
    return MUS_VS_WILD;
  }
}

/** 1:1 decomp `PlayBattleBGM()` (pokemon.c:6459): stop the OW music (ResetMapMusic
 *  + m4aMPlayAllStop) then play the battle BGM. We save the current OW song first
 *  to resume it on return. loop=true (1:1 path V, markers .mid). */
function _playBattleBGM(song?: number): void {
  // Safety guard (user feedback: "no more sounds", 2026-06-11): if one step throws
  // (getCurrentSongId on an audio state that is not ready?), the following ones keep running —
  // the battle BGM must NEVER drop out silently.
  try { _savedOwSong = getCurrentSongId(); } catch (e) { _savedOwSong = null; console.warn('[battle-bgm] getCurrentSongId failed', e); }
  try { m4aMPlayAllStop(); } catch (e) { console.warn('[battle-bgm] m4aMPlayAllStop failed', e); }
  // 1:1 decomp `PlayMapChosenOrBattleBGM(songId)` (pokemon.c:6466): songId != 0 →
  // PlayNewMapMusic(songId) ; songId == 0 → PlayNewMapMusic(GetBattleBGM()). Legendary
  // battles (BattleSetup_StartLegendaryBattle :513) pass an EXPLICIT song
  // (MUS_VS_RAYQUAZA/MEW/RG_VS_DEOXYS/…) because GetBattleBGM only detects the flags
  // KYOGRE_GROUDON/REGI → Rayquaza/Deoxys/Lugia/HoOh/Mew would otherwise fall to MUS_VS_WILD.
  try { m4aSongNumStart(song ? song : _getBattleBGM(), true); } catch (e) { console.warn('[battle-bgm] m4aSongNumStart failed', e); }
}

/** 1:1 decomp `Task_BattleStart` (battle_setup.c) + `Task_BattleTransition`
 *  (battle_transition.c:1063): the entry TRANSITION runs as callback2 BEFORE
 *  CB2_InitBattle, then switches to CB2_InitBattle when it is finished.
 *
 *  The CB2 runs the 1:1 framework via __battleTransitionCore.BattleTransition_StartOnField
 *  (grey flash CreateIntroTask COMMON + the transition selected per zone:
 *  Slice/WhiteBarsFade/PokeballsTrail/…), replicates the overworld loop per frame, then
 *  when IsBattleTransitionDone() (OW gone, black screen via FadeScreenBlack) →
 *  SetMainCallback2(CB2_InitBattle) (= 1:1 Task_BattleStart state 1: IsBattleTransitionDone
 *  → CleanupOverworld + SetMainCallback2(CB2_InitBattle)).
 *
 *  EXACT mirror of the path V flow (battle-flow.ts:2105-2131). Gated in-game (returnToOverworld):
 *  the harness boots CB2_InitBattle directly (no OW to cut out). */
function _makeBattleStartTransitionCB2(cb2InitBattle: () => void, transition: number): () => void {
  // Devtool: override "force a transition" (panel F2 🎬 Studio). Pure harness.
  const forced = (globalThis as { __forcedBattleTransition?: number }).__forcedBattleTransition;
  if (typeof forced === 'number' && forced >= 0) {
    console.log(`[decomp-loop] transition FORCED (devtool): ${forced} (instead of ${transition})`);
    transition = forced;
  }
  // ── 1:1 FRAMEWORK (battle_transition.ts): the decomp core (Task_BattleTransition +
  //    12 real Task_* transitions) is ALWAYS loaded (imported by this module via
  //    battle_controller_opponent → __battleTransitionCore set at boot). The CB2 replicates
  //    the overworld loop during the transition (RunTasks + AnimateSprites + BuildOamBuffer
  //    + UpdatePaletteFade) and boots the battle on IsBattleTransitionDone.
  const core = (globalThis as Record<string, unknown>).__battleTransitionCore as {
    BattleTransition_StartOnField?: (t: number) => void;
    IsBattleTransitionDone?: () => boolean;
  } | undefined;
  if (!core?.BattleTransition_StartOnField || !core.IsBattleTransitionDone) {
    // THEORETICAL safety net (unreachable: the core is imported by this very module). If the load
    // order changed and the core were missing, we do NOT soft-lock: we boot the
    // battle directly (the OW is not cut out, but the game goes on). Logs loudly to the console.
    console.error('[decomp-loop] __battleTransitionCore missing (should never happen) → boot battle directly without transition');
    return function CB2_BattleStartTransition_NoCore(): void {
      getRuntime()?.SetMainCallback2?.(cb2InitBattle as never);
    };
  }
  const transitionFinal = transition;
  let started = false;
  return function CB2_BattleStartTransition_1to1(): void {
    const rt = getRuntime();
    if (!rt) return;
    if (!started) { started = true; core.BattleTransition_StartOnField!(transitionFinal); }
    rt.runTasks?.();
    rt.animateSprites?.();
    rt.buildOamBuffer?.();
    rt.UpdatePaletteFade?.();
    if (core.IsBattleTransitionDone!()) rt.SetMainCallback2?.(cb2InitBattle as never);
  };
}

/** Boots the decomp path: sets `gMain.callback2 = CB2_InitBattle`. The runtime
 *  then runs CB2_InitBattle → CB2_HandleStartBattle → BattleMainCB1/CB2.
 *  Assumes the battle state (gBattleTypeFlags, gPlayerParty, gEnemyParty) already set
 *  by the caller (= equivalent of BattleSetup_StartWildBattle on the setup data). */
let _animGfxPreloaded = false;
async function _ensureAnimSpriteGfx(): Promise<void> {
  if (_animGfxPreloaded) return;
  try {
    const { assetCache } = await import('../../../harness/runtime/decomp-globals');
    const { loadGbaPal } = await import('../../../harness/gba/png-loader');
    const loadBin = async (key: string, url: string) => {
      if (assetCache.has(key)) return;
      const resp = await fetch(url);
      assetCache.set(key, new Uint8Array(await resp.arrayBuffer()));
    };
    // the .4bpp.bin files are byte-exact (converter validated on balls) — direct fetch.
    await loadBin('gAnimGfx_Impact', '/decomp/em/battle_anims/sprites/impact.4bpp.bin');
    if (!assetCache.has('gAnimPal_Impact')) assetCache.set('gAnimPal_Impact', await loadGbaPal('/decomp/em/battle_anims/sprites/impact.gbapal'));
    await loadBin('gAnimGfx_Scratch', '/decomp/em/battle_anims/sprites/scratch.4bpp.bin');
    if (!assetCache.has('gAnimPal_Scratch')) assetCache.set('gAnimPal_Scratch', await loadGbaPal('/decomp/em/battle_anims/sprites/scratch.gbapal'));
    await loadBin('gAnimGfx_NoiseLine', '/decomp/em/battle_anims/sprites/noise_line.4bpp.bin');
    if (!assetCache.has('gAnimPal_NoiseLine')) assetCache.set('gAnimPal_NoiseLine', await loadGbaPal('/decomp/em/battle_anims/sprites/noise_line.gbapal'));
    await loadBin('gAnimGfx_SmallEmber', '/decomp/em/battle_anims/sprites/small_ember.4bpp.bin');
    if (!assetCache.has('gAnimPal_SmallEmber')) assetCache.set('gAnimPal_SmallEmber', await loadGbaPal('/decomp/em/battle_anims/sprites/small_ember.gbapal'));
    await loadBin('gAnimGfx_Bubble', '/decomp/em/battle_anims/sprites/bubble.4bpp.bin');
    if (!assetCache.has('gAnimPal_Bubble')) assetCache.set('gAnimPal_Bubble', await loadGbaPal('/decomp/em/battle_anims/sprites/bubble.gbapal'));
    await loadBin('gAnimGfx_Orbs', '/decomp/em/battle_anims/sprites/orbs.4bpp.bin');
    if (!assetCache.has('gAnimPal_Orbs')) assetCache.set('gAnimPal_Orbs', await loadGbaPal('/decomp/em/battle_anims/sprites/orbs.gbapal'));
    await loadBin('gAnimGfx_GoldStars', '/decomp/em/battle_anims/sprites/gold_stars.4bpp.bin');
    if (!assetCache.has('gAnimPal_GoldStars')) assetCache.set('gAnimPal_GoldStars', await loadGbaPal('/decomp/em/battle_anims/sprites/gold_stars.gbapal'));
    await loadBin('gAnimGfx_MudSand', '/decomp/em/battle_anims/sprites/mud_sand_0.4bpp.bin');
    if (!assetCache.has('gAnimPal_MudSand')) assetCache.set('gAnimPal_MudSand', await loadGbaPal('/decomp/em/battle_anims/sprites/mud_sand_0.gbapal'));
    await loadBin('gAnimGfx_Leer', '/decomp/em/battle_anims/sprites/leer.4bpp.bin');
    if (!assetCache.has('gAnimPal_Leer')) assetCache.set('gAnimPal_Leer', await loadGbaPal('/decomp/em/battle_anims/sprites/leer.gbapal'));
    await loadBin('gAnimGfx_SharpTeeth', '/decomp/em/battle_anims/sprites/sharp_teeth.4bpp.bin');
    if (!assetCache.has('gAnimPal_SharpTeeth')) assetCache.set('gAnimPal_SharpTeeth', await loadGbaPal('/decomp/em/battle_anims/sprites/sharp_teeth.gbapal'));
    // FULL PRELOAD OF THE 289 ANIM GFX (fix "I see almost no effect",
    // user 2026-06-11): the generic loader fetched ASYNC on the first
    // loadspritegfx -> the sprite played BEFORE its sheet arrived (garbage
    // tiles/OW shown, sheet arrived too late). The decomp loads
    // SYNCHRONOUSLY (mapped ROM) -> we preload EVERYTHING at battle boot
    // (~500KB local), each load becomes synchronous as in the ROM.
    try {
      // DECOMP-DIRECT (user directive 2026-06-13: "use the decomp's palettes — the problem is us, not the decomp"): preloads the
      // 289 tags from the 1:1 table gBattleAnimPicTable (by POSITION, cross-recolours
      // resolved) + the png/.pal SOURCES copied AS-IS (sprites-src/),
      // decoded by png-loader = the same colour chain as the mons/balls.
      // Replaces the intermediate .bin/.gbapal manifest (2 generations of
      // converters with divergent conventions: CYAN hit, PINK mist).
      const [{ G_BATTLE_ANIM_PIC_TABLE }, pl] = await Promise.all([
        import('../../data/battle_anim'),
        import('../../../harness/gba/png-loader'),
      ]);
      const SRC = '/decomp/em/battle_anims/sprites-src/';
      await Promise.all(Object.entries(G_BATTLE_ANIM_PIC_TABLE).map(async ([tagValue, e]) => {
        const gfxKey = 'gAnimGfxTag_' + tagValue;
        const palKey = 'gAnimPalTag_' + tagValue;
        if (!assetCache.has(gfxKey)) {
          const [parts, pal] = await Promise.all([
            Promise.all(e.gfx.map((f) => pl.loadTileBin(SRC + f, 4))),
            e.pal
              ? (e.pal.endsWith('.pal')
                  ? pl.loadGbaPal(SRC + e.pal)
                  : pl.loadIndexedPngStrict(SRC + e.pal, 4).then((p) => p.palette))
              : Promise.resolve(null),
          ]);
          // concat (gfx multi-png .mk) + truncates/pads to size (ROM bytes)
          let total = 0;
          for (const p of parts) total += p.length;
          let bin = new Uint8Array(Math.max(total, e.size));
          let off = 0;
          for (const p of parts) { bin.set(p, off); off += p.length; }
          if (bin.length > e.size) bin = bin.subarray(0, e.size);
          assetCache.set(gfxKey, bin);
          if (pal) assetCache.set(palKey, pal);
        }
      }));
      console.log('[decomp-loop] 289 anim gfx preloaded DECOMP-DIRECT (sources png/pal, synchronous loads).');
    } catch (e) {
      console.warn('[decomp-loop] preload decomp-direct gfx:', e);
    }
    _animGfxPreloaded = true;
  } catch (e) {
    console.warn('[decomp-loop] anim sprite gfx preload:', e);
  }
}

export function bootDecompBattleLoop(
  returnToOverworld = false,
  opts?: { transition?: number; song?: number },
): void {
  // Side-effect modules (T3/T4) DYNAMICALLY: a static import caused the
  // TDZ of ST_OAM_AFFINE_DOUBLE (ESM cycle via pokeball) -> the app no longer
  // booted. Loaded here = set before any use in battle.
  // DEVTOOL workstream move-anims (2026-06-11): test a move's anim
  // directly from the menu, without playing the turn. Usage (console/harness):
  //   await __testMoveAnim(33 /* MOVE_POUND */)  -> { ok, frames, residuals }
  // Plays DoMoveAnim(moveId) attacker 0 -> target 1, ticks until the end
  // (timeout 900 ticks), counts the residual anim sprites (must be 0).
  // ─── 1:1 FIDELITY CHECK (user qualification 2026-06-11): opcode trace ──
  // __verifyMoveAnim(id): plays the move in trace mode and reports the DEFECTS
  // (sheet 0xFFFF, unresolved sprite/task, safety-guard duration, residuals).
  (globalThis as Record<string, unknown>).__verifyMoveAnim = async (moveId: number, attacker = 0, target = 1): Promise<unknown> => {
    const g = globalThis as Record<string, unknown>;
    g.__animVerifyMode = true;
    g.__animTrace = [];
    const r = await (g.__testMoveAnim as (m: number, a?: number, t?: number) => Promise<{ ok: boolean; frames: number; oamResiduals: unknown[]; monMoved?: unknown }>)(moveId, attacker, target);
    g.__animVerifyMode = false;
    const trace = (g.__animTrace as Array<Record<string, unknown>>) ?? [];
    const defects: string[] = [];
    for (const e of trace) {
      if (e.op === 'load' && e.tileStart === 0xFFFF) defects.push(`sheet:${e.tag}`);
      if (e.op === 'sprite' && !e.resolved) defects.push(`sprite:${e.name}`);
      if (e.op === 'sprite' && e.resolved && e.cb === 'none' && (e.tileTag as number) > 0) defects.push(`cb-none:${e.name}`);
      if (e.op === 'task' && !e.resolved) defects.push(`task:${e.name}`);
    }
    if (r.frames >= 590) defects.push(`duration:${r.frames}`);
    if ((r.oamResiduals?.length ?? 0) > 0) defects.push(`residuals:${r.oamResiduals.length}`);
    const nSprites = trace.filter((e) => e.op === 'sprite').length;
    const nTasks = trace.filter((e) => e.op === 'task').length;
    return { moveId, ok: r.ok, frames: r.frames, nSprites, nTasks, defects, faithful: defects.length === 0 };
  };
  // The full sweep: all moves -> ranking by defect.
  (globalThis as Record<string, unknown>).__fidelitySweep = async (ids: number[]): Promise<unknown> => {
    const g = globalThis as Record<string, unknown>;
    const verify = g.__verifyMoveAnim as (m: number) => Promise<{ moveId: number; frames: number; defects: string[]; faithful: boolean }>;
    const out: Array<{ moveId: number; frames: number; defects: string[]; faithful: boolean }> = [];
    for (const id of ids) {
      try { out.push(await verify(id)); }
      catch (e) { out.push({ moveId: id, frames: -1, defects: ['EXC:' + String(e).slice(0, 60)], faithful: false }); }
    }
    g.__fidelityResults = out;
    const byDefect: Record<string, number[]> = {};
    for (const r of out) {
      for (const d of r.defects) {
        const k = d.split(':')[0] + ':' + (d.split(':')[1] ?? '');
        (byDefect[k] ??= []).push(r.moveId);
      }
    }
    return { total: out.length, faithfulCount: out.filter((r) => r.faithful).length, byDefect };
  };
  (globalThis as Record<string, unknown>).__testMoveAnim = async (moveId: number, attacker = 0, target = 1): Promise<unknown> => {
    const itf = (globalThis as Record<string, unknown>).__battleAnimInterpreter as {
      setBattleAnimAttackerTarget?: (a: number, t: number) => void;
      DoMoveAnim?: (m: number) => void;
      tickAnimScript?: () => void;
      isAnimScriptActive?: () => boolean;
    } | undefined;
    if (!itf?.DoMoveAnim) return { ok: false, err: 'interpreter missing (start a battle first)' };
    const rt = (globalThis as Record<string, unknown>).__rt as {
      gSprites?: Array<{ callback?: { name?: string } | null } | undefined>;
      gba?: { oam?: Array<{ visible?: boolean; tileId?: number; x?: number; y?: number }> };
    } | undefined;
    // OAM SNAPSHOT before (user rule "nothing must stay displayed": the
    // criterion = NO NEW visible OAM after the anim vs before).
    const visibleBefore = new Set<number>();
    const tasksBefore = new Set<number>((rt as { gTasks?: unknown[] } | undefined)?.gTasks?.keys() ?? []);
    rt?.gba?.oam?.forEach((o, i) => { if (o.visible) visibleBefore.add(i); });
    // BATTLERS snapshot (user feedback: some moves move the mon):
    // position/flips identical after the anim, otherwise monMoved is flagged.
    const co2 = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
    const monBefore: Array<{ id: number; x: number; y: number; x2: number; y2: number; hFlip: boolean }> = [];
    for (let b = 0; b < 2; b++) {
      const id = co2?.getBattlerMonSpriteId?.(b);
      const sp = id !== undefined && id >= 0 ? rt?.gSprites?.[id] as { x?: number; y?: number; x2?: number; y2?: number; hFlip?: boolean } | undefined : undefined;
      if (sp) monBefore.push({ id: id as number, x: sp.x ?? 0, y: sp.y ?? 0, x2: sp.x2 ?? 0, y2: sp.y2 ?? 0, hFlip: !!sp.hFlip });
    }
    itf.DoMoveAnim(moveId);
    // AFTER DoMoveAnim (which overwrites with the turn's gBattlerAttacker/Target —
    // 0/0 outside a turn = the anim played ON OUR MON, user feedback "you attack yourself"
    // 2026-06-11). The Cmds read gBattleAnim* at the
    // ticks -> setting it here = correct.
    itf.setBattleAnimAttackerTarget?.(attacker, target);
    let frames = 0;
    // 1 tick = 1 REAL frame (the AnimTasks are ticked by runOneFrame — spamming
    // ticks made the anims depending on tasks at N real frames time out: false reds
    // ABSORB/SMOG, fix 2026-06-11).
    while ((itf.isAnimScriptActive?.() ?? false) && frames < 1800) {
      itf.tickAnimScript?.();
      frames++;
      await new Promise(r => setTimeout(r, 0));
    }
    // SYSTEMIC CLEANUP (2026-06-11 v2): kill EVERY task created DURING the
    // move and still alive (diff of taskIds — robust to names; the `_Blend*` steps
    // with underscores escaped the name filter -> accumulated zombies,
    // each following move hit the 600f safety guard in cascade).
    {
      try {
        if (frames >= 590) (itf as { forceFinishAnim?: () => void }).forceFinishAnim?.();
        const gT = (rt as { gTasks?: { func?: { name?: string } }[] } | undefined)?.gTasks;
        const dT = (rt as { DestroyTask?: (id: number) => void } | undefined)?.DestroyTask;
        if (gT && dT) {
          for (const [tid, t] of gT.entries()) {
            if (!tasksBefore.has(tid)) {
              const n = t.func?.name ?? '';
              // spare the legitimate system tasks (cry, healthbox...)
              if (!/Cry|Health|Intro|SlideIn/i.test(n)) { try { dT(tid); } catch { /* dead */ } }
            }
          }
        }
        // re-zero the anim counter (the zombies had inflated it)
        (itf as { forceFinishAnim?: () => void }).forceFinishAnim?.();
      } catch { /* best effort */ }
    }
    // let 30 game frames pass (the sprites with their own lifetime finish)
    await new Promise(r => setTimeout(r, 600));
    const residuals: string[] = [];
    for (let _si = 0; _si < MAX_SPRITES; _si++) {
      const sp = rt?.gSprites?.[_si];
      if (sp === undefined) continue;
      const n = sp.callback?.name ?? '';
      if (/Anim|Splat|Scratch|Noise|Ember|Orb|Translate|Shiny|Dirt|Leer/i.test(n)) residuals.push('cb:' + n);
    }
    const oamResiduals: string[] = [];
    rt?.gba?.oam?.forEach((o, i) => {
      if (o.visible && !visibleBefore.has(i)) oamResiduals.push(`oam${i}@${o.x},${o.y} tile${o.tileId}`);
    });
    // Test CLEANUP (2026-06-11): an anim sprite can survive if a controller overwrites its
    // callback via a STALE spriteId (seen: dirt slot 3
    // -> SpriteCallbackDummy -> displayed orphan; DEBT: find the overwriter).
    // We destroy every anim sprite still bound to an anim-tag sheet (tile
    // >= reserve 0x140) that was not visible before — the test stays reliable.
    if (rt?.gSprites) {
      for (let id = 0; id < MAX_SPRITES; id++) {
        const sp = rt.gSprites[id];
        if (sp === undefined) continue;
        const oamIdx = (sp as { oamIndex?: number }).oamIndex;
        const o = oamIdx !== undefined ? rt.gba?.oam?.[oamIdx] : undefined;
        if (o?.visible && !visibleBefore.has(oamIdx as number) && (o.tileId ?? 0) >= 0x140) {
          try { DestroySprite(id); } catch { /* already dead */ }
        }
      }
    }
    const monMoved: string[] = [];
    for (const m of monBefore) {
      const sp = rt?.gSprites?.[m.id] as { x?: number; y?: number; x2?: number; y2?: number; hFlip?: boolean } | undefined;
      if (!sp) { monMoved.push(`mon${m.id} DESTROYED`); continue; }
      if ((sp.x ?? 0) !== m.x || (sp.y ?? 0) !== m.y || (sp.x2 ?? 0) !== m.x2 || (sp.y2 ?? 0) !== m.y2 || !!sp.hFlip !== m.hFlip) {
        monMoved.push(`mon${m.id} x:${m.x}->${sp.x} y:${m.y}->${sp.y} x2:${m.x2}->${sp.x2} y2:${m.y2}->${sp.y2} flip:${m.hFlip}->${!!sp.hFlip}`);
      }
    }
    return { ok: frames < 1800, frames, residuals, oamResiduals, monMoved };
  };

  // FIX user 2026-06-11 ("your last one broke our HP bars"): our
  // healthbox/mons use FIXED OBJ tiles (0..~300) WITHOUT marking the
  // allocation bitmap -> the anim sheets by tag (AllocSpriteTiles)
  // were allocated ON TOP (scratch.png overwrote the box's name panel).
  // Reserved via the 1:1 mechanism (gReservedSpriteTileCount, cf. pokemon_storage 0x280):
  // the allocator scans from 0x140 -> fixed zone untouchable.
  (globalThis as Record<string, unknown>).gReservedSpriteTileCount = 0x140;
  void Promise.all([
    import('../../battle_anim_mon_movement'),  // registry AnimTask/templates (T4)
    import('../../battle_anim_normal'),        // registry hitsplat + gfx IMPACT (T4)
    import('../../battle_anim_effects_3'),     // registry scratch + noise lines (T4)
    import('../../battle_anim_sound_tasks'),   // registry sound tasks Growl (T4)
    import('../../battle_anim_fire'),           // registry Ember + generic projectile (T4)
    import('../../battle_anim_water'),          // registry Bubble (T4)
    import('../../battle_anim_effects_1'),      // registry Absorb orbs (T4)
    import('../../battle_anim_ground'),          // registry Sand-Attack (C1b)
    import('../../battle_anim_dark'),             // registry Bite fangs (mini-wave)
    import('../../battle_anim'),           // PHASE 1a: generated data (387 tpl)
    import('../../battle_anim_rock'),               // wave 2c: vortex
    import('../../battle_anim_utility_funcs'),       // wave 2e: BlendBattleAnimPal (89 usages)
    import('../../battle_anim_fight'),                // wave 3h: punches/kicks
    import('../../battle_anim_electric'),                 // massive port 2026-06-11
    import('../../battle_anim_ice'),                 // massive port 2026-06-11
    import('../../battle_anim_poison'),                 // massive port 2026-06-11
    import('../../battle_anim_bug'),                 // massive port 2026-06-11
    import('../../battle_anim_psychic'),                 // massive port 2026-06-11
    import('../../battle_anim_ghost'),                 // massive port 2026-06-11
    import('../../battle_anim_dragon'),                 // massive port 2026-06-11
    import('../../battle_anim_effects_1b'),             // massive port (music/fingers)
    import('../../battle_anim_flying'),                  // massive port (flying)
    import('../../battle_anim_effects_2'),               // massive port (38 callbacks)
    import('../../battle_anim_smokescreen'),             // F50 (SmokescreenImpact)
    import('../../battle_gfx_sfx_util'),       // __battleGfxSfxUtil surface (status T3)
  ]).catch((e) => console.warn('[decomp-loop] side-effect anim modules:', e));
  // BATCH 2 (Rule 3): never a bare `void promise` → `.catch` LOUDLY. The promise
  // is exposed (readable via window.__animGfxPreloadPromise) to diagnose
  // a late anim gfx preload (tile-0 race).
  (globalThis as Record<string, unknown>).__animGfxPreloadPromise =
    _ensureAnimSpriteGfx().catch((e) => console.error('[decomp-loop] _ensureAnimSpriteGfx (anim gfx preload) failed', e));
  const cb = _CB2_InitBattle();
  if (!cb) {
    console.warn('[decomp-loop] CB2_InitBattle unavailable (battle-init not loaded)');
    return;
  }
  // Resets the path-L healthbox layer (gHealthboxSpriteIds + _hbInitState) AT THE START of the
  // boot — BEFORE CB2_InitBattle → BEFORE _BattleInitAllSprites (case 18), which (re)creates the
  // healthbox. (Putting this reset in BattleStartClearSetData failed: it runs AFTER
  // case 18, so it erased the ids that the ASYNC creation had just set = race.)
  (globalThis as { __battleHealthbox?: { resetHealthboxL?: () => void } }).__battleHealthbox?.resetHealthboxL?.();
  // Preloads the Poke Ball gfx (gBallGfx_Poke/gBallPal_Poke/gOpenPokeballGfx) into assetCache
  // for EACH battle. Otherwise LoadBallGfx (pokeball.c:1309, resolved SYNC via getAsset) fails outside the
  // Birch flow (assetCache miss → ball tileId 0 + black palette bank = "Tetris" garble reported by user).
  // Async, but finished well before the send-out (~250f after boot, > the fetch latency). 1:1: the
  // decomp has gBallGfx_Poke in ROM (always available); here we preload into our equivalent cache.
  void ensureBallGfxLoaded();
  // ALSO preloads the ball-opening sparks (gBattleAnimSpriteGfx/Pal_Particles) into
  // assetCache for EACH battle. AnimateBallOpenParticles (pokeball.ts SpriteCB_ReleaseMonFromBall)
  // resolves them SYNC via getAsset; outside the Birch flow they were missing (console "Particles not in cache")
  // → 0 sparks at the send-out (#5). Same mechanism/reason as ensureBallGfxLoaded.
  void ensureBallParticlesLoaded();
  // OW RETURN: ReturnFromBattleToOverworld (battle_main.c:5249) does
  // `SetMainCallback2(gMain.savedCallback)`. Launched outside an encounter (dev key '),
  // path L has NO savedCallback set → at the end of the battle the loop stays
  // displayed = FREEZE (no OW return, reported by user). We set a return CB2 that
  // re-inits the field via `ReturnToFieldFromBattleOrMenu` (= 1:1 CB2_ReturnToField, which
  // path V battle-flow also does at cleanup: re-load OW tilesets/palettes/sprites
  // after the battle VRAM wipe). One-shot (the restore re-establishes the OW rendering).
  // ⚠️ returnToOverworld DEFAULT false → the harness (throwaway probe that restores its
  // own callbacks + break at ReturnFromBattleToOverworld) is NOT affected.
  if (returnToOverworld) {
    // 1:1 decomp `BattleSetup_StartWildBattle` → `PlayBattleBGM()` BEFORE the transition:
    // stops the OW music + plays the battle BGM (loop). Gated on the IN-GAME boot
    // (dev `'` / real encounters); the harness probes (returnToOverworld=false) do not
    // play music. OW resume on return (below).
    _playBattleBGM(opts?.song);
    // 1:1 decomp `CB2_StartFirstBattle` (battle_setup.c:936): the FIRST battle (Birch tutorial)
    // sets `gMain.savedCallback = CB2_EndFirstBattle` — an end callback DIFFERENT from the
    // wild/trainer battles. The port has only ONE generic savedCallback (closure
    // below) → we capture the flag AT BOOT (= at the moment the decomp CHOOSES the
    // callback; at the end of the battle gBattleTypeFlags may have been reset) and we add
    // the only line that distinguishes CB2_EndFirstBattle: `Overworld_ClearSavedMusic()`.
    const isFirstBattleEnd = (gBattleTypeFlags & BATTLE_TYPE_FIRST_BATTLE) !== 0;
    let restored = false;
    _setMainSavedCallback(() => {
      if (restored) return;
      restored = true;
      // 1:1 decomp `CB2_EndFirstBattle` (battle_setup.c:950-954):
      //     Overworld_ClearSavedMusic();
      //     SetMainCallback2(CB2_ReturnToFieldContinueScriptPlayMapMusic);
      // The 2nd line = the field return below (restore()). The 1st clears the
      // `savedMusic` set by `playbgm MUS_HELP, TRUE` of the Birch tutorial — otherwise
      // Overworld_PlaySpecialMapMusic (overworld.c:1146, called on the field return)
      // re-reads it and MUS_HELP stays forever. Dynamic import (module already evaluated →
      // resolution in a microtask, so BEFORE the 1st real await of restore()): a
      // static import of src/overworld.ts would close the ESM cycle (cf. header
      // GetReturnToFieldFn), same precedent as the `import('../../overworld')` of the
      // whiteout path below.
      if (isFirstBattleEnd) {
        void import('../../overworld')
          .then((m) => m.Overworld_ClearSavedMusic())
          .catch((e) => console.error('[decomp-loop] CB2_EndFirstBattle : Overworld_ClearSavedMusic failed', e));
      }
      // 1:1 decomp CB2_EndWildBattle/CB2_EndTrainerBattle (battle_setup.c:614/1327):
      // defeat (B_OUTCOME_LOST=2) or draw (DREW=3) -> CB2_WhiteOut (overworld.c) ->
      // DoWhiteOut (overworld.c:358): RunScriptImmediately(EventScript_WhiteOut) +
      // SetMoney(money/2) + HealPlayerParty() + Overworld_ResetStateAfterWhiteOut() +
      // SetWarpDestinationToLastHealLocation() + WarpIntoMap().
      // Port: money/2 + heal direct here; the respawn WARP (to the last Center)
      // is set as a pending warp in the .then() of the restore (= MainCB2_Overworld consumes it
      // on the next frame). isWhiteout gates this warp (NOT on victory).
      let isWhiteout = false;
      try {
        const oc = (globalThis as { __battleState?: { getBattleOutcome?: () => number } }).__battleState?.getBattleOutcome?.() ?? 0;
        isWhiteout = (oc === 2 || oc === 3);
        if (isWhiteout) {
          const sb1 = (globalThis as Record<string, unknown>).gSaveBlock1 as { money?: number } | undefined;
          if (sb1 && typeof sb1.money === 'number') sb1.money = Math.floor(sb1.money / 2);
          // 1:1 decomp `HealPlayerParty()`: heals the party (HP/PP/statuses). ⚠️ FIX: the old
          // call `__specials.HealPlayerParty()` was a NO-OP (__specials never exposed on
          // globalThis) → the party was NOT healed on whiteout. invokeSpecial dispatches the
          // registered 1:1 handler (the SAME as `special HealPlayerParty` of the nurse).
          void import('../../scrcmd').then((m) => {
            try { m.invokeSpecial('HealPlayerParty'); } catch (e) { console.warn('[whiteout] heal failed', e); }
          });
          void import('../../script').then((m) => {
            // EventScript_WhiteOut (event_scripts.s:584) = reset Elite Four + Mr Briney
            // (NOT the warp; the warp is done in C by DoWhiteOut, ported below).
            try { m.RunScriptImmediately('EventScript_WhiteOut'); } catch (e) { console.warn('[whiteout] script reset failed', e); }
          });
        }
      } catch (e) { console.warn('[whiteout] net-effect failed', e); }
      const restore = GetReturnToFieldFn();
      if (typeof restore === 'function') {
        // Resumes the OW BGM (saved by _playBattleBGM) after the field re-init
        // (= 1:1 decomp CB2_ReturnToField → Overworld_PlaySpecialMapMusic).
        restore()
          .then(() => {
            // 1:1 decomp `DoWhiteOut` (overworld.c:364-365): SetWarpDestinationToLastHealLocation()
            // + WarpIntoMap() → warp to the LAST CENTER (respawnLocation, set by setrespawn on
            // entering the Center). The port resolves respawnLocation (string) → heal location (map,x,y)
            // via the heal_location table → pending warp, consumed by MainCB2_Overworld on the
            // next frame (same mechanism as Teleport). Without this: lose → healed but stay in place.
            if (isWhiteout) {
              void Promise.all([
                import('../../heal_location'),
                import('../save/save-block-state'),
                import('../../overworld'),
              ]).then(([hl, sb, ow]) => {
                // 1:1 decomp `Overworld_ResetStateAfterWhiteOut()` (DoWhiteOut, BEFORE the warp):
                // puts the avatar back on foot + cancels surf/strength/flash/bike (otherwise respawn while surfing).
                ow.Overworld_ResetStateAfterWhiteOut();
                const respawn = (sb.gSaveBlock1Ptr as { respawnLocation?: string }).respawnLocation;
                const heal = hl.GetHealLocationByName(respawn);
                if (heal) {
                  ow.setPendingWarp({ destMap: heal.map, x: heal.x, y: heal.y, elevation: 0, warpId: -1 }, 'step');
                  console.log(`[whiteout] respawn warp → ${heal.map} (${heal.x},${heal.y})`);
                } else {
                  console.warn('[whiteout] respawnLocation not resolved:', respawn);
                }
              });
            }
            // 1:1 decomp `FieldCB_ReturnToFieldNoScriptCheckMusic` (field_screen_effect.c:463),
            // launched by `CB2_EndWildBattle` (battle_setup.c:614) via gFieldCallback →
            // `RunFieldCallback` at case 2 of `ReturnToFieldLocal` (overworld.c):
            //   1) `Overworld_PlaySpecialMapMusic()` → OW BGM resumes (below).
            //   2) `FadeInFromBlack()` (field_screen_effect.c:95) = `FillPalBufferBlack()` +
            //      `FadeScreen(FADE_FROM_BLACK, 0)` → fade FROM the black left by
            //      `BeginFastPaletteFade(3)` at the end of the battle (HandleEndTurn_FinishBattle).
            //   Without this, `ReturnToFieldFromBattleOrMenu` rewrote gPlttBufferFaded with live colours
            //   (LoadMapTilesetPalettes) → the 1st frame MainCB2_Overworld flushes them = an
            //   INSTANT POP. The fade here = 1:1 order (music THEN FadeInFromBlack).
            // ⚠️ SPECIFIC to the BATTLE return: NOT in `ReturnToFieldFromBattleOrMenu` (shared by
            //   the bag/option-menu which, 1:1 decomp, have NO fade-in). Same pattern as the
            //   resume paths (OverworldScene:436-442) / warp.
            if (_savedOwSong) m4aSongNumStart(_savedOwSong, true);
            const r = getRuntime();
            if (r) {
              FillPalBufferBlack();
              r.gPlttBufferFaded.flushTo();
              r.gPaletteFade.bufferTransferDisabled = false;
              FadeScreen(FADE_FROM_BLACK, 0);
            }
          })
          .catch((e) => console.error('[decomp-loop] ReturnToFieldFromBattleOrMenu THREW:', e));
      } else {
        console.warn('[decomp-loop] OW return: ReturnToFieldFromBattleOrMenu not exposed — battle without return');
      }
    });
    // 1:1 decomp: wild → CreateBattleStartTask(GetWildBattleTransition()) (battle_setup.c:414);
    // trainer → CreateBattleStartTask(GetTrainerBattleTransition()) (DoTrainerBattle :461).
    // The entry transition runs BEFORE CB2_InitBattle; SLICE fallback for the
    // visuals not yet ported. The harness (returnToOverworld=false) boots directly.
    const isTrainer = (gBattleTypeFlags & BATTLE_TYPE_TRAINER) !== 0;
    const isFirstBattle = (gBattleTypeFlags & BATTLE_TYPE_FIRST_BATTLE) !== 0;
    const helpers = (globalThis as Record<string, unknown>).__battleSetupHelpers as {
      GetTrainerBattleTransition?: () => number;
    } | undefined;
    // 1:1 decomp CB2_GiveStarter (battle_setup.c): the 1st battle (Birch tutorial) forces
    // `BattleTransition_Start(B_TRANSITION_BLUR)` (pixelation) — not the wild transition.
    // 1:1 decomp: legendary battles (BattleSetup_StartLegendaryBattle/StartRegiBattle/
    // StartGroudonKyogreBattle :513-600) choose an EXPLICIT transition per species
    // (B_TRANSITION_GROUDON/KYOGRE/RAYQUAZA/REGI…) passed via opts.transition — otherwise the
    // standard wild/trainer selection (GetWildBattleTransition / GetTrainerBattleTransition).
    const transition = (opts?.transition != null)
      ? opts.transition
      : isFirstBattle
        ? B_TRANSITION.B_TRANSITION_BLUR
        : (isTrainer && helpers?.GetTrainerBattleTransition)
          ? helpers.GetTrainerBattleTransition()
          : _GetWildBattleTransition();
    getRuntime()?.SetMainCallback2?.(_makeBattleStartTransitionCB2(cb, transition) as never);
    return;
  }
  getRuntime()?.SetMainCallback2?.(cb as never);
}

// ─── Deterministic verification harness ───────────────────────────────────

interface DecompLoopFrame {
  f: number;
  cb2: string;
  cb1: string;
  mainFunc: string;
  execFlags: number;
  ctrl0: string;
  ctrl1: string;
}

interface DecompLoopHarnessResult {
  frames: DecompLoopFrame[];
  reachedActionMenu: boolean;
  crashed: boolean;
  error: string | null;
  finalMainFunc: string;
  framesRun: number;
}

/** P0 deterministic verification: ticks `callback1()` THEN `callback2()` by hand
 *  (= mimics the CallCallbacks runtime), N frames, and records the progression of
 *  `gBattleMainFunc`. Boots via callback2 = CB2_InitBattle. Assumes a valid battle state
 *  already in place (start a normal battle before, then call).
 *
 *  P0 success = `gBattleMainFunc` walk BeginBattleIntro → intro states →
 *  TryDoEventsBeforeFirstTurn → `_HandleTurnActionSelectionStateStub` (the
 *  action menu boundary) WITHOUT a crash.
 *
 *  ⚠️ Mutates the progression of the shared battle state (BattleStartClearSetData) —
 *  only use as a throwaway probe (reload after). */
export function harnessRunDecompLoop(maxFrames = 1200): DecompLoopHarnessResult {
  const rt = getRuntime();
  const frames: DecompLoopFrame[] = [];
  let crashed = false;
  let error: string | null = null;
  let reachedActionMenu = false;

  if (!rt) {
    return {
      frames, reachedActionMenu: false, crashed: true,
      error: 'runtime unavailable', finalMainFunc: '(null)', framesRun: 0,
    };
  }

  // Saves the runtime callbacks BEFORE booting the decomp path, to RESTORE them on exit: the harness is a
  // throwaway probe, it must NOT leave the runtime driven by the decomp loop (= black screen, because the rendering is still
  // on path V). Without this, the screen stays black after a harness run.
  const _gmain = rt.gMain as { callback1?: unknown; callback2?: unknown };
  const _savedCb1 = _gmain.callback1;
  const _savedCb2 = _gmain.callback2;

  // Boot: callback2 = CB2_InitBattle.
  bootDecompBattleLoop();

  let f = 0;
  for (; f < maxFrames; f++) {
    try {
      const g = rt.gMain as { callback1?: ((rt: unknown) => void) | null; callback2?: ((rt: unknown) => void) | null };
      if (g.callback1) g.callback1(rt);
      if (g.callback2) g.callback2(rt);
    } catch (e) {
      crashed = true;
      error = `frame ${f} (${_getBattleMainFuncName()}): ${(e as Error)?.message ?? String(e)}`;
      break;
    }

    const g = rt.gMain as { callback1?: { name?: string } | null; callback2?: { name?: string } | null };
    const mainFunc = _getBattleMainFuncName();
    // Records only the "interesting" frames (changes) to limit the noise.
    const prev = frames[frames.length - 1];
    const frame: DecompLoopFrame = {
      f,
      cb2: g.callback2?.name ?? '(null)',
      cb1: g.callback1?.name ?? '(null)',
      mainFunc,
      execFlags: gBattleControllerExecFlags,
      ctrl0: getBattlerControllerFunc(0)?.name ?? '(null)',
      ctrl1: getBattlerControllerFunc(1)?.name ?? '(null)',
    };
    if (!prev || prev.mainFunc !== frame.mainFunc || prev.cb2 !== frame.cb2
        || prev.execFlags !== frame.execFlags || prev.ctrl0 !== frame.ctrl0
        || prev.ctrl1 !== frame.ctrl1) {
      frames.push(frame);
    }

    // Menu LIVE = gBattleMainFunc at HandleTurnActionSelectionState AND the
    // player controller has installed an input handler (HandleInputChooseAction /
    // HandleChooseActionAfterDma3) = the action selection is waiting for input.
    const ctrl0Now = getBattlerControllerFunc(0)?.name ?? '';
    if ((mainFunc === 'HandleTurnActionSelectionState' && /^Handle(Input|Choose)/.test(ctrl0Now))
        || mainFunc === '_HandleTurnActionSelectionStateStub') {
      reachedActionMenu = true;
      break;
    }
  }

  // Restores the runtime callbacks (= the path V rendering takes over again, no
  // black screen post-harness). The scratch battle state stays mutated by the test → reload
  // advised before replaying, but at least the screen is not frozen black.
  _gmain.callback1 = _savedCb1;
  _gmain.callback2 = _savedCb2;

  return {
    frames, reachedActionMenu, crashed, error,
    finalMainFunc: _getBattleMainFuncName(), framesRun: f,
  };
}

// ─── P2 harness: drives a turn by SIMULATING the player input ────────────────

interface DriveTurnResult {
  frames: string[];
  actionPicked: boolean;
  movePicked: boolean;
  reachedExec: boolean;
  crashed: boolean;
  error: string | null;
  finalMainFunc: string;
  framesRun: number;
}

/** P2 deterministic verification: boots the decomp path + injects gMain.newKeys = A_BUTTON
 *  on the action menu (cursor 0 = FIGHT/USE_MOVE), and stops when the
 *  MOVES sub-menu is reached (HandleInputChooseMove installed). Proves the
 *  selection chain: action menu → A → EmitChooseAction/Move → moves sub-menu,
 *  1:1, WITHOUT executing the move's script (which waits for async text timers that cannot
 *  resolve inside a synchronous loop → freeze). Restores the callbacks.
 *
 *  ⚠️ To run AFTER a V battle (gBattleMons populated), reload after. */
export function harnessDriveTurn(maxFrames = 300, injectInput = false): DriveTurnResult {
  const A_BUTTON = 1 << 0;
  const rt = getRuntime();
  const frames: string[] = [];
  let crashed = false, error: string | null = null;
  let actionPicked = false, movePicked = false, reachedExec = false;

  if (!rt) {
    return { frames, actionPicked, movePicked, reachedExec, crashed: true,
      error: 'runtime unavailable', finalMainFunc: '(null)', framesRun: 0 };
  }

  const gm = rt.gMain as { newKeys?: number; callback1?: ((rt: unknown) => void) | null; callback2?: ((rt: unknown) => void) | null };
  const savedCb1 = gm.callback1, savedCb2 = gm.callback2, savedKeys = gm.newKeys;

  bootDecompBattleLoop();

  let pending = 0;
  let prevLine = '';
  let f = 0;
  for (; f < maxFrames; f++) {
    gm.newKeys = pending;                       // injects the input BEFORE the tick
    try {
      if (gm.callback1) gm.callback1(rt);
      if (gm.callback2) gm.callback2(rt);
    } catch (e) {
      crashed = true;
      error = `frame ${f} (${_getBattleMainFuncName()}): ${(e as Error)?.message ?? String(e)}`;
      break;
    }
    gm.newKeys = 0;                             // edge: the press lasts only 1 frame
    pending = 0;

    const ctrl0 = getBattlerControllerFunc(0)?.name ?? '';
    const mf = _getBattleMainFuncName();
    const line = `mf=${mf} ex=${gBattleControllerExecFlags} c0=${ctrl0}`;
    if (line !== prevLine) { frames.push(`f${f} ${line}`); prevLine = line; }

    if (!injectInput) {
      // SAFE MODE (default): only checks that the action menu is REACHED
      // (input handler installed), then STOP. Does NOT touch the input: a SYNCHRONOUS
      // tick post-input freezes the thread (within-frame loop waiting for a
      // text timer `setTimeout`, which cannot run during a
      // synchronous loop). The real input/turn check = ASYNC frame-loop.
      if (/^Handle(Input|Choose)/.test(ctrl0)) { reachedExec = true; break; }
      continue;
    }

    // INPUT MODE (injectInput=true) — ⚠️ CURRENTLY FREEZES: within-frame loop
    // in the response to the A press. Only re-enable after diagnosing the loop.
    if (ctrl0 === 'HandleInputChooseAction' && !actionPicked) { pending = A_BUTTON; actionPicked = true; }
    if (actionPicked && ctrl0 === 'HandleInputChooseMove') {
      movePicked = true;
      reachedExec = true;
      break;
    }
  }

  gm.callback1 = savedCb1; gm.callback2 = savedCb2; gm.newKeys = savedKeys;

  return { frames, actionPicked, movePicked, reachedExec, crashed, error,
    finalMainFunc: _getBattleMainFuncName(), framesRun: f };
}

// ─── P2 harness: EXECUTION OF A TURN via path L (ASYNC, anti-freeze) ────

interface ExecuteTurnLResult {
  ok: boolean;
  reason?: string;
  moveSlot0: number;          // numeric ID of the move actually used (gBattleMons[0].moves[0])
  enemySpecies: string;
  hpBefore: number;
  hpAfter: number;
  damage: number;
  framesRun: number;
  reachedEnd: boolean;        // gCurrentTurnActionNumber >= gBattlersCount
  finalActionFuncId: number;
  finalScriptPtr: number;
  transitions: string[];      // log of the changes (action/turn/execFlags/scriptPtr/HP)
  messages: string[];         // texts displayed, observed (B_WIN_MSG)
  recentOpcodes: string[];    // last executed commands (ring buffer)
  maxMoveDamage: number;      // diag: max gBattleMoveDamage observed
  lastResultFlags: number;    // diag: last non-zero gMoveResultFlags
  expGain: number;            // diag: EXP gain of gBattleMons[0] (bar) over the turn
  partyExpGain: number;       // diag: EXP gain of gPlayerParty[0] (= where getexp deposits)
  lvlBefore: number;
  lvlAfter: number;
  partyLvlAfter: number;
  gBattleOutcome: number;     // 0/WON(1)/LOST(2)/…
}

/** P2 verification of the 1:1 TURN EXECUTION MODEL (pieces 1+2+3a), in ASYNC frame-loop
 *  (= never freezes: 1 logic tick then `await sleep`, so the text
 *  `setTimeout` timers of BattlePutTextOnWindow can run).
 *
 *  Sets up an ad-hoc battle (createPokemonInstance + fillActiveBattleMonsForBattleStart),
 *  installs the Player/Opponent controllers, sets a turn `[USE_MOVE, FINISHED]`
 *  (= isolates the PLAYER's move), then ticks RunTurnActionsFunctions + controllers
 *  1×/frame. Proves: the script runs command by command (scriptPtr advances per
 *  frame), blocks on the text (execFlags!=0 → scriptPtr frozen during display),
 *  applies the damage (gBattleMons[1].hp drops), and reaches
 *  Cmd_end → TRY_FINISH → ActionFinished (end of turn).
 *
 *  ⚠️ Mutates the shared battle state (throwaway probe). Injects NO keyboard input
 *  (no gMain.newKeys) → does not touch the V rendering. */
export async function harnessExecuteTurnL(opts?: {
  playerSpecies?: string;
  playerLevel?: number;
  forceMoveNum?: number;      // NUMERIC ID of a move forced into slot 0 (post-fill); otherwise natural moves.
  forceEnemyMoveNum?: number; // same for the ENEMY (slot 0); useful for deterministic scenarios (e.g. player defeat).
  enemySpecies?: string;
  enemyLevel?: number;
  bothTurns?: boolean;        // true = [USE_MOVE, USE_MOVE] (enemy turn included, may block on CompleteOnHealthbarDone)
  runToTurnEnd?: boolean;     // true = continue AFTER the turn's actions, until BattleTurnPassed (poison/burn/weather) + the next menu. To test the END-OF-TURN effects.
  playerStatus1?: number;     // injects gBattleMons[0].status1 (e.g. STATUS1_BURN=0x10, POISON=0x08) after the setup, to test the status effects.
  enemyStatus1?: number;      // same for gBattleMons[1].status1.
  playerHp?: number;          // injects gBattleMons[0].hp after the setup (e.g. low HP to test drain/heal).
  enemyHp?: number;           // same for gBattleMons[1].hp.
  maxFrames?: number;
  frameDelayMs?: number;
}): Promise<ExecuteTurnLResult> {
  const playerSpecies = opts?.playerSpecies ?? 'SPECIES_TREECKO';
  const playerLevel = opts?.playerLevel ?? 10;
  const enemySpecies = opts?.enemySpecies ?? 'SPECIES_POOCHYENA';
  const enemyLevel = opts?.enemyLevel ?? 3;
  const maxFrames = opts?.maxFrames ?? 2000;
  const frameDelayMs = opts?.frameDelayMs ?? 4;

  const fail = (reason: string): ExecuteTurnLResult => ({
    ok: false, reason, moveSlot0: -1, enemySpecies, hpBefore: 0, hpAfter: 0, damage: 0,
    framesRun: 0, reachedEnd: false, finalActionFuncId: -1, finalScriptPtr: -1,
    transitions: [], messages: [], recentOpcodes: [], maxMoveDamage: 0, lastResultFlags: 0,
    expGain: 0, partyExpGain: 0, lvlBefore: 0, lvlAfter: 0, partyLvlAfter: 0, gBattleOutcome: 0,
  });

  // Dynamic imports (= anti-cycle; resolved at runtime).
  const si = await import('./script-interpreter');
  await si.loadBattleScriptBytecode();
  const ps = await import('./party-storage');
  const st = await import('./state');
  const td = await import('./battle-turn-dispatch');
  const bmf = await import('./battle-main-functions');
  const cp = await import('../../battle_controller_player');
  const co = await import('../../battle_controller_opponent');
  const C = await import('./constants');

  // 1. Ad-hoc battle + populating gBattleMons[0],[1].
  const playerMon = ps.createTestMon(playerSpecies, playerLevel);
  const enemyMon = ps.createTestMon(enemySpecies, enemyLevel);
  ps.setupPartyForBattle([playerMon], [enemyMon]);
  ps.fillActiveBattleMonsForBattleStart();

  /* @strings-ignore-start: internal dev diagnostic (fail() = error-result builder), not played */
  if (!st.gBattleMons[0] || !st.gBattleMons[1]) return fail('gBattleMons not populated');
  /* @strings-ignore-end */

  // Optional override: direct NUMERIC move ID in slot 0 (post-fill = no
  // format-string resolution). Otherwise, the mon uses its natural moves.
  if (typeof opts?.forceMoveNum === 'number') {
    st.gBattleMons[0].moves[0] = opts.forceMoveNum;
    st.gBattleMons[0].pp[0] = 35;
  }
  if (typeof opts?.forceEnemyMoveNum === 'number') {
    st.gBattleMons[1].moves[0] = opts.forceEnemyMoveNum;
    st.gBattleMons[1].pp[0] = 35;
  }
  if (typeof opts?.playerStatus1 === 'number') st.gBattleMons[0].status1 = opts.playerStatus1;
  if (typeof opts?.enemyStatus1 === 'number') st.gBattleMons[1].status1 = opts.enemyStatus1;
  if (typeof opts?.playerHp === 'number') st.gBattleMons[0].hp = opts.playerHp;
  if (typeof opts?.enemyHp === 'number') st.gBattleMons[1].hp = opts.enemyHp;

  // 2. Clean per-turn state reset (= like prepareTestBattle).
  st.setBattleOutcome(0);
  st.setBattleMoveDamage(0);
  st.setCritMultiplier(1);
  st.setBattleControllerExecFlags(0);
  st.setHitMarker(0);
  st.setMoveResultFlags(0);
  st.gBattlerPartyIndexes[0] = 0;
  st.gBattlerPartyIndexes[1] = 0;
  si.gBattleScriptContext.scriptPtr = -1;
  si.gBattleScriptContext.scriptPtrStack.length = 0;
  // Resets the EXP/faint chain state between harness runs (= the game does it via
  // BattleStartClearSetData, NOT run by the harness). WITHOUT this, `givenExpMons` stays
  // set from a previous run → GiveExp is SKIPPED on the 2nd+ run of the same session →
  // partyExpGain=0 (ISOLATION artefact, not a game bug: the 1st run after reload does
  // give the 1:1 EXP, e.g. Poochyena Lv2 → 15).
  {
    const bs = st.gBattleStruct as {
      givenExpMons?: number; expGetterMonId?: number; faintedActionsState?: number; wildVictorySong?: number;
    };
    bs.givenExpMons = 0;
    bs.expGetterMonId = 0;
    bs.faintedActionsState = 0;
    bs.wildVictorySong = 0;
    (st.gBattleScripting as { getexpState?: number }).getexpState = 0;
  }

  // 3. Install the controllers (1:1 InitSinglePlayerBtlControllers).
  st.setActiveBattler(0); cp.SetControllerToPlayer();
  st.setActiveBattler(1); co.SetControllerToOpponent();

  // 4. Set the turn: move positions (slot 0), chosen moves, turn order.
  const chosenPos = st.gBattleStruct.chosenMovePositions as number[] | undefined;
  if (chosenPos) { chosenPos[0] = 0; chosenPos[1] = 0; }
  st.gChosenMoveByBattler[0] = st.gBattleMons[0].moves[0];
  st.gChosenMoveByBattler[1] = st.gBattleMons[1].moves[0];
  st.gBattlerByTurnOrder[0] = 0;
  st.gBattlerByTurnOrder[1] = 1;
  st.gActionsByTurnOrder[0] = C.B_ACTION_USE_MOVE;
  st.gActionsByTurnOrder[1] = opts?.bothTurns ? C.B_ACTION_USE_MOVE : C.B_ACTION_FINISHED;
  st.setCurrentTurnActionNumber(0);
  st.setCurrentActionFuncId(st.gActionsByTurnOrder[0]);
  // gBattleMainFunc = RunTurnActionsFunctions (= 1:1; the harness ticks gBattleMainFunc
  // DYNAMICALLY, to follow BattleScriptExecute which switches it to
  // RunBattleScriptCommands_PopCallbacksStack during nested scripts).
  bmf.setBattleMainFunc(td.RunTurnActionsFunctions);
  // The target: the port (_getMoveTargetForBattler) returns the global gBattlerTarget
  // (debt: per-battler gBattleStruct.moveTarget[] table deferred). In the real
  // flow, gBattlerTarget is set by the selection; the harness simulates it (player
  // 0 → target 1). Otherwise datahpupdate applies the damage to the attacker.
  st.setBattlerTarget(1);
  const moveTarget = (st.gBattleStruct as { moveTarget?: number[] }).moveTarget;
  if (moveTarget) { moveTarget[0] = 1; moveTarget[1] = 0; }
  // gSentPokesToOpponent: set by the in-game send-out (= bitmask of the party slots
  // of the player who took part facing the enemy). getexp (BattleScript_GiveExp) needs it
  // to distribute the XP. Harness: the player (slot 0) took part → flank 0.
  st.gSentPokesToOpponent[0] = 1;
  st.gSentPokesToOpponent[1] = 0;

  // 5. ASYNC frame-loop.
  const B_WIN_MSG = 0;  // 1:1 decomp battle.h.
  const sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
  const ctx = si.gBattleScriptContext;
  const hpBefore = st.gBattleMons[1].hp;
  const expBefore = st.gBattleMons[0].experience ?? 0;
  const lvlBefore = st.gBattleMons[0].level;
  const _pp0 = () => ps.gPlayerParty[0] as { experience?: number; level?: number } | undefined;
  const partyExpBefore = _pp0()?.experience ?? 0;
  const transitions: string[] = [];
  const messages: string[] = [];
  let prevLine = '';
  let lastMsg = '';
  let reachedEnd = false;
  let turnActionsDone = false;  // runToTurnEnd: set to true when the turn's actions are finished, to then break at the next menu (after BattleTurnPassed).
  let frame = 0;
  let maxMoveDamage = 0;   // diag: max of gBattleMoveDamage observed (calculation OK?)
  let lastResultFlags = 0;

  for (; frame < maxFrames; frame++) {
    // DYNAMIC gBattleMainFunc tick (= 1:1 BattleMainCB1): follows BattleScriptExecute
    // which switches gBattleMainFunc to RunBattleScriptCommands_PopCallbacksStack.
    const mainFn = bmf.getBattleMainFunc();
    if (mainFn) mainFn();
    for (let b = 0; b < st.gBattlersCount; b++) {
      st.setActiveBattler(b);
      st.getBattlerControllerFunc(b)?.();
    }
    if (Math.abs(st.gBattleMoveDamage) > Math.abs(maxMoveDamage)) maxMoveDamage = st.gBattleMoveDamage;
    if (st.gMoveResultFlags) lastResultFlags = st.gMoveResultFlags;

    // Capture displayed text (B_WIN_MSG).
    const dt = (globalThis as { __battleDisplayedText?: Record<number, string | number> }).__battleDisplayedText;
    const curMsg = dt ? String(dt[B_WIN_MSG] ?? '') : '';
    if (curMsg && curMsg !== lastMsg) { messages.push(`f${frame}: ${curMsg}`); lastMsg = curMsg; }

    const mfName = bmf.getBattleMainFunc()?.name ?? '?';
    const fas = (st.gBattleStruct as { faintedActionsState?: number }).faintedActionsState ?? 0;
    const line = `mf=${mfName} act=${st.gCurrentActionFuncId} turn=${st.gCurrentTurnActionNumber} fas=${fas} out=${st.gBattleOutcome} ex=${st.gBattleControllerExecFlags} sp=${ctx.scriptPtr} hp1=${st.gBattleMons[1].hp}`;
    if (line !== prevLine) { transitions.push(`f${frame} ${line}`); prevLine = line; }

    // End:
    //  - normal turn finished WITHOUT a battle outcome (outcome==0) → stop (battle continues).
    //  - otherwise (outcome!=0) we LET the end chain run (HandleEndTurn_BattleWon
    //    → PayDay script → HandleEndTurn_FinishBattle → cleanup+fade) until the
    //    terminal state (FreeResetData / return to overworld).
    if (st.gBattleOutcome === 0 && st.gCurrentTurnActionNumber >= st.gBattlersCount) {
      if (!opts?.runToTurnEnd) { reachedEnd = true; break; }
      turnActionsDone = true;  // continue: lets BattleTurnPassed run (end-of-turn effects)
    }
    // runToTurnEnd: break when the NEXT turn's menu reappears (= BattleTurnPassed + end-of-turn effects finished).
    if (opts?.runToTurnEnd && turnActionsDone && mfName === 'HandleTurnActionSelectionState') { reachedEnd = true; break; }
    if (mfName === 'FreeResetData_ReturnToOvOrDoEvolutions' || mfName === 'ReturnFromBattleToOverworld') { reachedEnd = true; break; }
    await sleep(frameDelayMs);
  }

  const hpAfter = st.gBattleMons[1].hp;
  return {
    ok: true,
    moveSlot0: st.gBattleMons[0].moves[0], enemySpecies,
    hpBefore, hpAfter, damage: hpBefore - hpAfter,
    framesRun: frame,
    reachedEnd,
    finalActionFuncId: st.gCurrentActionFuncId,
    finalScriptPtr: ctx.scriptPtr,
    transitions,
    messages,
    recentOpcodes: si.getRecentOpcodes().map((o) => `@0x${o.scriptPtr.toString(16)} ${o.name}`),
    maxMoveDamage,
    lastResultFlags,
    expGain: (st.gBattleMons[0].experience ?? 0) - expBefore,
    partyExpGain: (_pp0()?.experience ?? 0) - partyExpBefore,
    lvlBefore,
    lvlAfter: st.gBattleMons[0].level,
    partyLvlAfter: _pp0()?.level ?? 0,
    gBattleOutcome: st.gBattleOutcome,
  };
}

// ─── P3 harness: boots path L in ASYNC (goes through the intro → menu) ───────────

/** Like harnessRunDecompLoop but ASYNC (await sleep between frames) → the intro
 *  texts (setTimeout) can run (the sync one freezes them). Sets
 *  `__battleTextInstant` to speed up. Boots path L (callback2=CB2_InitBattle),
 *  ticks the runtime callback1/callback2 each frame, and stops when the action
 *  menu is reached (HandleTurnActionSelectionState + input handler installed)
 *  OR at the cap. Restores the callbacks on exit (throwaway probe, reload after).
 *  ⚠️ Run AFTER a battle (startWild) to have gPlayerParty/gEnemyParty. */
export async function harnessRunDecompLoopAsync(maxFrames = 3000, frameDelayMs = 0, injectInput = false): Promise<{
  reachedMenu: boolean; reachedTurn: boolean; crashed: boolean; error: string | null; finalMainFunc: string;
  framesRun: number; frames: string[]; m0hp: number; m1hp: number; m1hpStart: number;
}> {
  const rt = getRuntime();
  const frames: string[] = [];
  if (!rt) return { reachedMenu: false, reachedTurn: false, crashed: true, error: 'runtime unavailable', finalMainFunc: '(null)', framesRun: 0, frames, m0hp: 0, m1hp: 0, m1hpStart: 0 };
  const G = globalThis as { __battleTextInstant?: boolean };
  const savedInstant = G.__battleTextInstant;
  G.__battleTextInstant = true;
  const gmain = rt.gMain as { callback1?: ((rt: unknown) => void) | null; callback2?: ((rt: unknown) => void) | null; newKeys?: number };
  const savedCb1 = gmain.callback1, savedCb2 = gmain.callback2, savedKeys = gmain.newKeys;
  const sleep = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
  const bs = (globalThis as { __battleState?: { gBattleMons?: Array<{ hp: number }>; gCurrentActionFuncId?: number } }).__battleState;
  const A_BUTTON = 1 << 0;
  let crashed = false, error: string | null = null, reachedMenu = false, reachedTurn = false, prevLine = '', f = 0;
  let pending = 0, actionPicked = false, movePicked = false, m1hpStart = -1;
  // Party setup (party-storage) BEFORE the boot: the path-L intro
  // (BattleIntroDrawTrainersOrMonsSprites) reads _getEnemyParty()/gBattlerPartyIndexes,
  // and CB2_InitBattle inits the ENGINE without populating the parties (= 1:1: the code that
  // triggers the battle sets gPlayerParty/gEnemyParty BEFORE CB2_InitBattle). The
  // rest (fillActiveBattleMons, gBattleMons, controllers) is done by the intro.
  const _ps = await import('./party-storage');
  const _pMon = _ps.createTestMon('SPECIES_TREECKO', 10);
  const _eMon = _ps.createTestMon('SPECIES_POOCHYENA', 7);
  _ps.setupPartyForBattle([_pMon], [_eMon]);
  bootDecompBattleLoop();
  for (; f < maxFrames; f++) {
    gmain.newKeys = pending; pending = 0;          // injects the input BEFORE the tick
    try {
      if (gmain.callback1) gmain.callback1(rt);
      if (gmain.callback2) gmain.callback2(rt);
    } catch (e) { crashed = true; error = `f${f} (${_getBattleMainFuncName()}): ${(e as Error)?.message ?? String(e)}`; break; }
    gmain.newKeys = 0;                             // the press lasts only 1 frame (edge)
    const mf = _getBattleMainFuncName();
    const ctrl0 = getBattlerControllerFunc(0)?.name ?? '';
    const ctrl1 = getBattlerControllerFunc(1)?.name ?? '';
    const bsx = bs as unknown as { gBattleCommunication?: number[]; gChosenActionByBattler?: number[]; gChosenMoveByBattler?: number[] };
    const comm = (bsx?.gBattleCommunication ?? []).slice(0, 6).join(',');
    const ca = (bsx?.gChosenActionByBattler ?? []).slice(0, 2).join(',');
    const cm = (bsx?.gChosenMoveByBattler ?? []).slice(0, 2).join(',');
    const line = `mf=${mf} ex=${gBattleControllerExecFlags} c0=${ctrl0} c1=${ctrl1} comm=[${comm}] ca=[${ca}] cm=[${cm}] hp1=${bs?.gBattleMons?.[1]?.hp ?? '?'}`;
    if (line !== prevLine) { frames.push(`f${f} ${line}`); prevLine = line; }
    const atMenu = (mf === 'HandleTurnActionSelectionState' && /^Handle(Input|Choose)/.test(ctrl0)) || mf === '_HandleTurnActionSelectionStateStub';
    if (atMenu && !reachedMenu) { reachedMenu = true; m1hpStart = bs?.gBattleMons?.[1]?.hp ?? -1; }
    if (!injectInput) {
      if (reachedMenu) break;
    } else {
      if (ctrl0 === 'HandleInputChooseAction' && !actionPicked) { pending = A_BUTTON; actionPicked = true; }
      else if (actionPicked && ctrl0 === 'HandleInputChooseMove' && !movePicked) { pending = A_BUTTON; movePicked = true; }
      const hp1 = bs?.gBattleMons?.[1]?.hp ?? -1;
      if (movePicked && ((mf === 'RunTurnActionsFunctions' && (bs?.gCurrentActionFuncId ?? 0) === 10) || (m1hpStart >= 0 && hp1 >= 0 && hp1 < m1hpStart))) {
        reachedTurn = true;
        if (m1hpStart >= 0 && hp1 < m1hpStart) break;   // damage applied → success
      }
    }
    await sleep(frameDelayMs);
  }
  gmain.callback1 = savedCb1; gmain.callback2 = savedCb2; gmain.newKeys = savedKeys;
  G.__battleTextInstant = savedInstant;
  return { reachedMenu, reachedTurn, crashed, error, finalMainFunc: _getBattleMainFuncName(), framesRun: f, frames,
    m0hp: bs?.gBattleMons?.[0]?.hp ?? -1, m1hp: bs?.gBattleMons?.[1]?.hp ?? -1, m1hpStart };
}

/** Party setup (party-storage) BEFORE a run of the SYNC harness. Async (await
 *  anti-cycle import), but ticks NOTHING (= fast). Sets gPlayerParty/gEnemyParty
 *  that the path-L intro reads (= 1:1: the battle trigger populates the parties before
 *  CB2_InitBattle). To call from the eval BEFORE harnessRunDecompLoopSync. */
export async function harnessSetupParties(
  playerSpecies = 'SPECIES_TREECKO', playerLevel = 10,
  enemySpecies = 'SPECIES_POOCHYENA', enemyLevel = 7,
  pOpts?: { moves?: string[]; nature?: string; ivs?: object; evs?: object; ability?: string; personality?: number },
  eOpts?: { moves?: string[]; nature?: string; ivs?: object; evs?: object; ability?: string; personality?: number },
  trainerOpponent?: number,
): Promise<boolean> {
  const ps = await import('./party-storage');
  const si = await import('./script-interpreter');
  const st = await import('./state');
  const cst = await import('./constants');
  await si.loadBattleScriptBytecode();
  // pOpts/eOpts → createPokemonInstance: allows FORCING moves (slot 0 = move
  // tested by autoPlay), nature, ivs/evs, ability, personality (PID → shiny/nature/
  // gender) for the targeted 1:1 checks (status/drain/multi-hit/type, EV/IV/shiny).
  const pMon = ps.createTestMon(playerSpecies, playerLevel, pOpts as never);
  const eMon = ps.createTestMon(enemySpecies, enemyLevel, eOpts as never);
  ps.setupPartyForBattle([pMon], [eMon]);
  // Battle type: TRAINER (BATTLE_TYPE_TRAINER + gTrainerBattleOpponent_A for
  // getmoneyreward/class/intro) if trainerOpponent is given, otherwise WILD. We touch ONLY
  // the TRAINER bit (keeps the rest) + reset between runs so that
  // a trainer battle does not contaminate the next wild one. battle-init does not reset the flag.
  if (trainerOpponent !== undefined) {
    st.setBattleTypeFlags((st.gBattleTypeFlags | cst.BATTLE_TYPE_TRAINER) >>> 0);
    st.setTrainerBattleOpponentA(trainerOpponent);
  } else {
    st.setBattleTypeFlags((st.gBattleTypeFlags & ~cst.BATTLE_TYPE_TRAINER) >>> 0);
  }
  return true;
}

/** MULTI-MON variant of harnessSetupParties: parties with several Pokémon (test
 *  switch-in / faint→send-next). Each spec = {species, level, opts?}. TRAINER
 *  battle if trainerOpponent is given. NB: CreateNPCTrainerParty is a no-op without trainer
 *  data (return early BEFORE ZeroEnemyPartyMons) → the mons given here stay,
 *  so we test the switch-in machinery without depending on the CreateNPCTrainerParty port. */
export async function harnessSetupPartiesN(
  players: Array<{ species: string; level: number; opts?: object }>,
  enemies: Array<{ species: string; level: number; opts?: object }>,
  trainerOpponent?: number,
): Promise<boolean> {
  const ps = await import('./party-storage');
  const si = await import('./script-interpreter');
  const st = await import('./state');
  const cst = await import('./constants');
  await si.loadBattleScriptBytecode();
  const pMons = players.map((p) => ps.createTestMon(p.species, p.level, p.opts as never));
  const eMons = enemies.map((e) => ps.createTestMon(e.species, e.level, e.opts as never));
  ps.setupPartyForBattle(pMons, eMons);
  if (trainerOpponent !== undefined) {
    st.setBattleTypeFlags((st.gBattleTypeFlags | cst.BATTLE_TYPE_TRAINER) >>> 0);
    st.setTrainerBattleOpponentA(trainerOpponent);
    // Trainer battle: loads gTrainers (pic + data) BEFORE the boot — in real play
    // it is the trainerbattle flow that awaits it; without it the trainer sprite (intro
    // DrawTrainerPic + victory TrainerSlide) is silently absent in the harness.
    const tb = await import('./battle-trainer-data-bridge');
    await tb.ensureGTrainersLoaded();
  } else {
    st.setBattleTypeFlags((st.gBattleTypeFlags & ~cst.BATTLE_TYPE_TRAINER) >>> 0);
  }
  return true;
}

/** SYNCHRONOUS variant of harnessRunDecompLoopAsync: ticks callback1+callback2 in a
 *  PURE for loop (no await) → monopolises the thread → the runtime's rAF does NOT
 *  interleave (otherwise double-tick = freeze). The text is rendered instant+sync
 *  (BattlePutTextOnWindow + __battleTextInstant) → no blocking on the pollers.
 *  Assumes the parties are already set (harnessSetupParties). Menu→turn check tool. */
export function harnessRunDecompLoopSync(maxFrames = 600, injectInput = false, autoPlay = false): {
  reachedMenu: boolean; reachedTurn: boolean; crashed: boolean; error: string | null;
  finalMainFunc: string; framesRun: number; frames: string[];
  m0hp: number; m1hp: number; m1hpStart: number; actionPicked: boolean; movePicked: boolean;
  gBattleOutcome: number; turnsPlayed: number; messages: string[];
} {
  const rt = getRuntime();
  const frames: string[] = [];
  if (!rt) return { reachedMenu: false, reachedTurn: false, crashed: true, error: 'runtime unavailable', finalMainFunc: '(null)', framesRun: 0, frames, m0hp: 0, m1hp: 0, m1hpStart: 0, actionPicked: false, movePicked: false, gBattleOutcome: 0, turnsPlayed: 0, messages: [] };
  const G = globalThis as { __battleTextInstant?: boolean };
  const savedInstant = G.__battleTextInstant;
  G.__battleTextInstant = true;
  const gmain = rt.gMain as { callback1?: ((rt: unknown) => void) | null; callback2?: ((rt: unknown) => void) | null; newKeys?: number };
  const savedCb1 = gmain.callback1, savedCb2 = gmain.callback2, savedKeys = gmain.newKeys;
  const bs = (globalThis as { __battleState?: { gBattleMons?: Array<{ hp: number }>; gCurrentActionFuncId?: number; gBattleOutcome?: number } }).__battleState;
  const A_BUTTON = 1 << 0;
  let crashed = false, error: string | null = null, reachedMenu = false, reachedTurn = false, prevLine = '', prevCtrl0 = '', f = 0;
  let pending = 0, actionPicked = false, movePicked = false, m1hpStart = -1, turnsPlayed = 0, maxOutcome = 0;
  const seenMsgs = new Set<string>();
  const messages: string[] = [];
  bootDecompBattleLoop();
  for (; f < maxFrames; f++) {
    gmain.newKeys = pending; pending = 0;
    try {
      if (gmain.callback1) gmain.callback1(rt);
      if (gmain.callback2) gmain.callback2(rt);
    } catch (e) { crashed = true; error = `f${f} (${_getBattleMainFuncName()}): ${(e as Error)?.message ?? String(e)}`; break; }
    gmain.newKeys = 0;
    const mf = _getBattleMainFuncName();
    const ctrl0 = getBattlerControllerFunc(0)?.name ?? '';
    const ctrl1 = getBattlerControllerFunc(1)?.name ?? '';
    const bsx = bs as unknown as { gBattleCommunication?: number[]; gChosenActionByBattler?: number[]; gChosenMoveByBattler?: number[] };
    const comm = (bsx?.gBattleCommunication ?? []).slice(0, 6).join(',');
    const ca = (bsx?.gChosenActionByBattler ?? []).slice(0, 2).join(',');
    const cm = (bsx?.gChosenMoveByBattler ?? []).slice(0, 2).join(',');
    const line = `mf=${mf} ex=${gBattleControllerExecFlags} c0=${ctrl0} c1=${ctrl1} comm=[${comm}] ca=[${ca}] cm=[${cm}] hp1=${bs?.gBattleMons?.[1]?.hp ?? '?'}`;
    if (line !== prevLine) { frames.push(`f${f} ${line}`); prevLine = line; }
    const atMenu = (mf === 'HandleTurnActionSelectionState' && /^Handle(Input|Choose)/.test(ctrl0)) || mf === '_HandleTurnActionSelectionStateStub';
    if (atMenu && !reachedMenu) { reachedMenu = true; m1hpStart = bs?.gBattleMons?.[1]?.hp ?? -1; }
    // Captures the displayed texts (hunting wrong texts: unresolved {codes},
    // undefined, NaN, wrong name). Deduplicated, in order of appearance.
    const dt = (globalThis as { __battleDisplayedText?: Record<number, unknown> }).__battleDisplayedText;
    if (dt) {
      for (const v of Object.values(dt)) {
        if (typeof v === 'string' && v && !seenMsgs.has(v)) { seenMsgs.add(v); messages.push(v); }
      }
    }
    if (!injectInput) {
      if (reachedMenu) break;
    } else if (autoPlay) {
      // Multi-turn: re-injects A at EACH menu opening (transition to the
      // handler) → picks FIGHT (slot 0) then the move (slot 0), turn after turn,
      // until the end of the battle (gBattleOutcome != 0).
      if (ctrl0 === 'HandleInputChooseAction' && prevCtrl0 !== 'HandleInputChooseAction') { pending = A_BUTTON; turnsPlayed++; }
      else if (ctrl0 === 'HandleInputChooseMove' && prevCtrl0 !== 'HandleInputChooseMove') { pending = A_BUTTON; }
      else {
        // SCRIPT Yes/No box (player faint in a wild battle "Use next POKéMON?",
        // opcode 0x67 'yesnobox', ≠ yesnoboxlearnmove): answer YES (cursor stays at 0
        // → jump to FaintedMonTryChoose → openpartyscreen). It is a script opcode,
        // not a controller func → detected via the last executed opcode (getRecentOpcodes).
        // 1:1 = the player chooses to send out the next mon.
        const recent = getRecentOpcodes();
        if (recent.length && recent[recent.length - 1].name === 'yesnobox') { pending = A_BUTTON; }
      }
      const hp1 = bs?.gBattleMons?.[1]?.hp ?? -1;
      if (m1hpStart >= 0 && hp1 >= 0 && hp1 < m1hpStart) reachedTurn = true;
      // Capture the outcome BEFORE the end of battle resets it to 0.
      // gBattleOutcome is accessed via getBattleOutcome() (a function), not the property.
      const bsg = bs as unknown as { getBattleOutcome?: () => number; gBattleOutcome?: number };
      const oc = bsg?.getBattleOutcome?.() ?? bsg?.gBattleOutcome ?? 0;
      if (oc !== 0 && maxOutcome === 0) maxOutcome = oc;
      // Final end of the battle (return to overworld) → stop.
      if (mf === 'ReturnFromBattleToOverworld' || mf === 'FreeResetData_ReturnToOvOrDoEvolutions') break;
    } else {
      if (ctrl0 === 'HandleInputChooseAction' && !actionPicked) { pending = A_BUTTON; actionPicked = true; }
      else if (actionPicked && ctrl0 === 'HandleInputChooseMove' && !movePicked) { pending = A_BUTTON; movePicked = true; }
      const hp1 = bs?.gBattleMons?.[1]?.hp ?? -1;
      if (movePicked && ((mf === 'RunTurnActionsFunctions' && (bs?.gCurrentActionFuncId ?? 0) === 10) || (m1hpStart >= 0 && hp1 >= 0 && hp1 < m1hpStart))) {
        reachedTurn = true;
        if (m1hpStart >= 0 && hp1 < m1hpStart) break;
      }
    }
    prevCtrl0 = ctrl0;
  }
  gmain.callback1 = savedCb1; gmain.callback2 = savedCb2; gmain.newKeys = savedKeys;
  G.__battleTextInstant = savedInstant;
  return { reachedMenu, reachedTurn, crashed, error, finalMainFunc: _getBattleMainFuncName(), framesRun: f, frames,
    m0hp: bs?.gBattleMons?.[0]?.hp ?? -1, m1hp: bs?.gBattleMons?.[1]?.hp ?? -1, m1hpStart, actionPicked, movePicked,
    gBattleOutcome: maxOutcome || ((bs as unknown as { gBattleOutcome?: number })?.gBattleOutcome ?? 0), turnsPlayed, messages };
}

// ─── Devtools expose ───────────────────────────────────────────────────────

/** Dev (A/B animations): boots RIVAL BATTLE #1 (May/Flora Route 103) on path L, to iterate fast
 *  on the TRAINER battle animations (opponent trainer slide-in/throw, send-out, ball, idle bob...).
 *  player Treecko Lv5 vs May (BATTLE_TYPE_TRAINER + gTrainerBattleOpponent_A=numId); the rival party is
 *  generated at boot by CreateNPCTrainerParty from gTrainers[numId] (loaded here via ensureGTrainersLoaded).
 *  The exact starter matters little for the anims (3 rivals depending on the starter; we take TREECKO). Button
 *  "(" (numpad-5, DebugOverlayScene). To use from the overworld (NOT during a battle). */
export async function harnessBootRivalBattle1(): Promise<void> {
  const bdb = await import('./battle-trainer-data-bridge');
  await bdb.ensureGTrainersLoaded();
  const numId = bdb.resolveTrainerNumId('TRAINER_MAY_ROUTE_103_TREECKO');
  await harnessSetupParties(
    'SPECIES_TREECKO', 5, 'SPECIES_TORCHIC', 5,
    { moves: ['MOVE_POUND', 'MOVE_LEER', 'MOVE_ABSORB'] },
    { moves: ['MOVE_SCRATCH', 'MOVE_GROWL'] },
    numId,
  );
  const st = await import('./state');
  st.setBattleOutcome(0);
  // 1:1 OW flow: trainerbattle_no_intro TRAINER_MAY_..., Route103_Text_MayDefeated
  // (Route103/scripts.inc:62) sets the lose text — without it the end of the battle shows
  // the placeholder "B TRAINER1 LOSE TEXT" (A/B verdict, rival debug battle).
  const bsh = await import('../../battle_setup');
  const scriptMod = await import('../../script');
  bsh.setTrainerADefeatSpeech(scriptMod.getText('Route103_Text_MayDefeated') ?? null);
  bootDecompBattleLoop(true);   // CreateNPCTrainerParty (at boot) generates the rival party from gTrainers
}

(globalThis as Record<string, unknown>).__decompBattleLoop = {
  harnessDriveTurn,
  harnessBootRivalBattle1,
  harnessExecuteTurnL,
  harnessRunDecompLoopAsync,
  harnessSetupParties,
  harnessSetupPartiesN,
  harnessRunDecompLoopSync,
  isDecompBattleLoopEnabled,
  bootDecompBattleLoop,
  harnessRunDecompLoop,
  getRecentOpcodes,
  enable: () => { (globalThis as { __USE_DECOMP_BATTLE_LOOP__?: boolean }).__USE_DECOMP_BATTLE_LOOP__ = true; },
  disable: () => { (globalThis as { __USE_DECOMP_BATTLE_LOOP__?: boolean }).__USE_DECOMP_BATTLE_LOOP__ = false; },
};

// ─── USER test-battle DEVTOOL (2026-06-11, direct request) ──────────────
// REAL battle: your pokemon with the moves to test, an INDESTRUCTIBLE opponent
// (Wailord lvl 100, Splash only -> 0 damage). YOU play the turns YOURSELF
// (real whole frames, real controller flow).
// Console: __battleTest(['MOVE_SCRATCH','MOVE_BITE','MOVE_EMBER','MOVE_GROWL'])
(globalThis as Record<string, unknown>).__battleTest = async (moves?: string[]): Promise<string> => {
  const mv = (moves && moves.length) ? moves.slice(0, 4) : ['MOVE_SCRATCH', 'MOVE_BITE', 'MOVE_EMBER', 'MOVE_GROWL'];
  await harnessSetupPartiesN(
    [{ species: 'SPECIES_TREECKO', level: 60, opts: { moves: mv } }],
    [{ species: 'SPECIES_WAILORD', level: 100, opts: { moves: ['MOVE_SPLASH'] } }],
  );
  void bootDecompBattleLoop(true);
  return 'test battle: TREECKO lvl60 [' + mv.join(', ') + '] vs WAILORD indestructible (Splash only)';
};

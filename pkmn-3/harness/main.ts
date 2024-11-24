import Phaser from 'phaser';

// ─── Network interceptor for decomp assets (ENGINE, outside 1:1) ────────────────
// Replaces the old inline cache-bust monkey-patch. Routes the game's decomp asset fetches
// (1:1 code, UNCHANGED) to a persistent cache (Cache API) + deduplication +
// learned preloading, so the byte is already there when the 1:1 code asks for it
// (instant, like the ROM). /src/ modules (HMR) + m4a blob: dev cache-bust preserved.
// Dev escape: ?freshassets / window.__decompNet.clear(). Details: decomp-asset-net.ts.
// Must install BEFORE any game fetch → first thing in main.
import { installDecompAssetNet } from './runtime/decomp-asset-net';
installDecompAssetNet();

import { GameScene } from './scenes/GameScene';
import { DebugOverlayScene } from './scenes/DebugOverlayScene';
// Devtools v2 (2026-07-10): F2 sidebar generated from the single command registry
// (console/UI parity, see harness/devtools/registry.ts). Replaces devtools-panel
// v1 AND util/audio-devtool (absorbed into the Audio category) — archived files.
import { mountDevtoolsV2 } from './devtools/panel-v2';
// Workstream "c" Step 0 (2026-06-22): BirchRuntimeScene = DEAD host (never
// `scene.start`'d; the Birch flow runs in GameScene via the CB2 main-menu chain,
// see docs/RUNTIME-MERGE-PLAN.md). Unregistered from the scene array. File kept
// until the final cleanup (Step 5).
// import { BirchRuntimeScene } from './scenes/BirchRuntimeScene';
// import { OverworldScene } from './scenes/OverworldScene';  // LEGACY-RETIRED — see test below
import { OverworldScene } from './scenes/OverworldScene';
import './util/remap-modal'; // exposes window.openRemapModal for the topbar button
// Side-effect: install window.cheat debug helpers (= skipIntro/heal/resetSave).
import './devtools/dev-cheat';
import { setMasterVolume } from './m4a/audio-context';
import { installAudioArbiter } from './m4a/audio-arbiter';

// 1:1 decomp main.c `LoadGameSave` at boot BEFORE MainMenu launches.
// Sets `gSaveFileStatus` so that `Task_MainMenuCheckSaveFile` can choose
// HAS_SAVED_GAME vs HAS_NO_SAVED_GAME at the menu screen.
import { LoadGameSave } from '../src/save';
import { SetSaveFileStatus } from '../src/save';
// Side-effect import: sets up window.rng debug helpers (= dev console access).
import { SeedRngAndSetTrainerId } from '../src/main';
import './devtools/rng-debug'; // registers window.rng at boot
// Side-effect import: sets up window.dev.audit.* helpers (= state inspection,
// asset cache, save slots, tile preview, audit reports). See dev-audit-tools.ts.
import './devtools/dev-audit-tools';
// Side-effect import: sets up window.__testDamage (deterministic bench for the damage
// calculation, diag « Treecko takes Surf from Gyarados » without driving a battle).
// See dev-damage-probe.ts.
import './devtools/dev-damage-probe';
// Side-effect import: sets up window.dev.breakpoint.* helpers (= pause-on-event
// for frame-precise debugging: fade-out/fade-in/map-change/palette-leak/etc.).
import './devtools/dev-breakpoint-tools';
// Side-effect import: sets up window.dev.bridge.* helpers (= coverage of the
// decomp-bridge.ts + tracking helpers missing per auto-generated module).
import './devtools/dev-bridge-audit-tools';
// Side-effect import: sets up window.dev.fx.* helpers (= overworld / field effects:
// tp, player, force-spawn FLDEFF_* via the live path, list effect sprites). See
// dev-fieldfx-tools.ts. Used to verify the field_effect_helpers.c ports in-game.
import './devtools/dev-fieldfx-tools';
// Side-effect import: sets up window.dev.battle.startTrainer (= trainer battle
// flow registered at boot for debugging). Without it, the devtool is only
// registered after the first dynamic import from the _runTrainerBattle opcode.
// Side-effect import: initializes the RTC core (= PC time as source) + registers
// `globalThis.__rtcModule` for save sync. See session 124 fix Bug 4.
import { exposeRtcDevApi } from '../src/rtc';
exposeRtcDevApi();

// Audit session 126 fix Bug #3: exposes the bridge fns (gMain, FlagSet,
// Overworld_GetMapHeaderByGroupAndId, MapGridGetCollisionAt, etc) on globalThis
// AT BOOT, before Phaser.Game creates the scenes. Previously: exposeGbaGlobals() was
// called by GameScene.create() / OverworldScene.create(), but the runtime tick
// could fire CB2_ContinueSavedGame from runOneFrame before any scene had run its
// create() → free identifiers in the auto-files (= overworld-all-auto.ts
// LoadSaveblockMapHeader) looked up the fns on globalThis and found undefined
// → ReferenceError → boot crash. Exposing at boot in main.ts guarantees they are
// available on globalThis before any tick. Idempotent: scenes calling it again only
// re-set the same values (no negative side effect).
import { exposeGbaGlobals } from './runtime/gba-global-scope';
exposeGbaGlobals();

// Audit session 126 batch D2: preloads the multichoice lists data from
// `public/decomp/em/multichoice-lists.json` (= 102 lists, 114 index entries
// extracted via `scripts/extract-multichoice-lists.mjs` from the decomp script_menu.h).
// Async, idempotent. Without it: the `multichoice` opcode falls back to "VAR_RESULT=0" =
// 1st option automatically, and choice dialogues break (Latias TV broadcast, contests,
// PC menus, etc.).
import { loadMultichoiceLists } from '../src/script_menu';
void loadMultichoiceLists();

// Audit session 126 (post-test): devtools "see without seeing the screen" for advanced
// audit via the JS console only. window.scope.help() for usage.
import { installScopeDevtools } from './devtools/dev-scope';
installScopeDevtools();

// (Batch 6 dissolution of the bag screen: the CLONE preload was removed along with it —
// item_menu.ts loads its assets lazily in SetupBagMenu→LoadBagMenu_Graphics.)

// Session 127: preloads text-tables.json AT BOOT (= English species/moves/items/abilities).
// Previously: only loaded by starter-choose-flow.ts on demand → bag screen shown BEFORE
// starter-choose (= ?nointro with an advanced save) got empty descriptions. Now the
// tables are available from boot.
import { loadTextTables, type TextTables } from './runtime/data-tables';
void (async () => {
  try {
    const resp = await fetch('/decomp/em/text-tables.json');
    if (resp.ok) {
      const json = await resp.json() as TextTables;
      loadTextTables(json);
    }
  } catch (e) {
    console.warn('[main] text-tables preload failed', e);
  }
})();

// Phase 2 substrate (2026-05-19): preload constants.json AT BOOT (=
// species/moves/items/abilities/natures enum→id). BEFORE: loaded ONLY
// by OverworldScene (= LEGACY scene, dead in the 2 live paths:
// GameScene prod + OverworldScene debug) → `constants` singleton null →
// getItemId/getSpeciesId/getMoveId = 0 everywhere in the real loop (a
// systemic bug exposed by the bag: empty list). Aligned with the other tables
// preloaded here. Idempotent (OverworldScene legacy re-set = same data).
import { loadConstantsTable, type ConstantsTable } from './runtime/data-tables';
void (async () => {
  try {
    const resp = await fetch('/decomp/em/constants.json');
    if (resp.ok) {
      const json = await resp.json() as ConstantsTable;
      loadConstantsTable(json);
    }
  } catch (e) {
    console.warn('[main] constants preload failed', e);
  }
})();

// Session 127: preload strings.json AT BOOT (= gText_* from the decomp).
// Without it, the screens that call getString() see "[MISSING:gText_...]".
// 1:1 pattern, ABSOLUTE ZERO HARDCODE: all the text comes from the decomp.
import { initStringsFromDecomp } from './runtime/decomp-strings';
void initStringsFromDecomp();

// Session 136 audit fix: preload battle moves data + battle script bytecode
// AT BOOT. Without these calls, `getBattleMove(moveId)` always returned
// EMPTY_MOVE (= flags=0, power=0, type=0), and the bytecode interpreter did not
// find its labels (= scriptPtr=-1 everywhere). All the battle opcodes that call
// `getBattleMove(...).flags & FLAG_MAKES_CONTACT` fail silently
// (= secondary effects/ability triggers/etc. never work).
import { loadBattleMoves } from '../src/data/battle_moves';
import { loadBattleScriptBytecode } from '../src/engine/battle/script-interpreter';
import { loadAiScriptBytecode } from '../src/engine/battle/ai/ai-state';
import { loadItemHoldEffects } from '../src/item';
import { loadItemEffects } from '../src/data/pokemon/item_effects';
import { loadGameData } from '../src/engine/data/game-data';
void loadBattleMoves();
void loadBattleScriptBytecode();
// 1:1 decomp: AI bytecode (gBattleAI_ScriptsTable + scripts) loaded at boot,
// required by BattleAI_ChooseMoveOrAction (trainer battles).
void loadAiScriptBytecode();
void loadItemHoldEffects();
// 1:1 decomp: gItemEffectTable (itemEffect[] bytes) required by
// ShouldUseItem/GetAI_ItemType/GetItemEffectParamOffset (trainer AI item use).
void loadItemEffects();
// 1:1 decomp: game-data (species/moves/learnsets/abilities) must be loaded at
// boot so that createPokemonInstance picks the right 1:1 learnset (= previously
// the [tackle, growl] fallback everywhere). Also: ability-battle-effects /
// item-battle-effects look up gSpeciesInfo via __game_data.
void loadGameData().then(async () => {
  const gd = await import('../src/engine/data/game-data');
  (globalThis as { __game_data?: unknown }).__game_data = gd;
});

const _saveLoadStatus = LoadGameSave();
SetSaveFileStatus(_saveLoadStatus);
console.log(`[main] LoadGameSave at boot → status=${_saveLoadStatus}`);

// 1:1 decomp `SeedRngAndSetTrainerId()` (main.c:201). Called at boot, very early
// in `Init()` (= main loop init). Seeds gRngValue + stores sTrainerId so that
// `InitPlayerTrainerId()` at new game has a deterministic base per run. Without
// it, `(Random() << 16) | sTrainerId` would make playerTrainerId = 0 for the 1st
// save of each session = identical trainer ID = bugs in the Pokemon ownership
// checks.
SeedRngAndSetTrainerId();

// Host dimensions moved to './config' (module with no imports, anti-cycle
// TDZ). Re-exported here for compatibility with the existing imports `from '../main'`.
export { TILE_SIZE, MAP_W, MAP_H, GAME_W, GAME_H } from './config';
import { GAME_W, GAME_H } from './config';

const DEFAULT_ZOOM = 4;

// The "ROM" Pokemon Emerald runs entirely in GameScene (= 1:1 decomp
// `AgbMain` boot loop), OR in OverworldScene (unified host, the default).
// TestGbaScene (the old « press A » launcher of the legacy MIDI player) was removed
// along with the dissolution of the sound shim (2026-07-11).
//
// Boot flow:
//   OverworldScene (default, unified host) → boots intro + OW in ONE runtime.
//   GameScene (legacy, ?no-un) → init Gba + DecompRuntime + audio →
//             SetMainCallback2(CB2_InitCopyrightScreenAfterBootup) → tickFixed 60Hz
//             → decomp CB2/Task chain (Copyright → Intro → Title → native Main Menu).
//   (BirchRuntimeScene + OverworldScene = DEAD hosts, unregistered, see workstream "c".)
//   DebugOverlayScene: global overlay (fps / frame / tasks / sprites) on all scenes.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  zoom: DEFAULT_ZOOM,
  pixelArt: true,
  backgroundColor: '#000000',
  // Boot scene order:
  //   - Default: OverworldScene in 1st position (unified host — boots the full
  //     intro then the OW in a single runtime: Copyright → Anim1/2/3 →
  //     TitleScreen → MainMenu (New Game) → Birch intro (Lotad pokeball + naming)).
  //   - `?nointro`/`?debug`/… : OverworldScene boots straight to the OW (introMode=false).
  //   - `?no-un`: legacy GameScene path (intro in its own runtime), then OW.
  // The other scenes remain available via game.scene.start() in the chain.
  scene: (() => {
    if (typeof window === 'undefined') return [OverworldScene, GameScene];
    const params = new URLSearchParams(window.location.search);
    // ?no-un → LEGACY 2-scene path, ARCHIVED but available (user decision 2026-07-10):
    // GameScene (intro chain in ITS runtime) → scene.start(OverworldScene) for
    // the OW. Each scene recreates a runtime → RNG/seed/boot state LOST at the
    // transitions — that is why the default is now the unified host below.
    if (params.has('no-un')) return [GameScene, OverworldScene];
    // DEFAULT = UNIFIED HOST (formerly ?unified of workstream "c", switched to
    // default — user 2026-07-10): OverworldScene boots EVERYTHING in ONE SINGLE
    // 1:1 AgbMain runtime (Copyright → intro → Title → MainMenu → Birch → OW via
    // SetMainCallback2, ZERO scene.start; RNG/seed/boot state continuous).
    // The dev presets (?nointro/?debug/?clock/?truck) take the same scene, booting
    // straight to the OW (introMode=false — see OverworldScene.create).
    // GameScene stays REGISTERED (available via ESC / ?no-un).
    return [OverworldScene, GameScene];
  })(),
  // Restrict input listeners to the canvas only (= clicks/keys outside the
  // game window don't start/affect the game). Default Phaser behavior is to
  // listen window-wide which interferes with the audio devtool topbar.
  input: {
    windowEvents: false,
  },
  physics: {
    default: 'arcade',
    arcade: { debug: false }
  },
  // 1:1 GBA = strict 60Hz. forceSetTimeOut:true makes Phaser use
  // setTimeout(16.67) instead of requestAnimationFrame (= bypasses the rAF
  // throttle when the tab is inactive or the monitor refresh is non-60Hz).
  // Critical for audio/anim sync at 60Hz.
  //
  // Optimization: update() only renders if tickFixed accumulates at least
  // 1 logical frame (= avoids gba.tick + putImageData spam when the tick
  // is called > 60Hz). See OverworldScene.update().
  fps: {
    target: 60,
    forceSetTimeOut: true,
    smoothStep: false,
  },
};

const game = new Phaser.Game(config);
// Expose game globally for cross-module access (= dev tools, scene-launching specials).
(window as any).__phaserGame = game;

// Starts the debug overlay in parallel on all scenes
void game.scene.add('DebugOverlayScene', DebugOverlayScene, true);

// DEVTOOLS V2 (right sidebar, F2 toggle or floating 🛠 button): generated from the
// single command registry — console (dev.cmd/dev.cmds) / UI parity. Pushes the
// layout (body padding-right) instead of covering the canvas. Observes the live
// state via globalThis.__rt — alters the runtime only through the intended devtools
// levers (rt.paused/stepBudget/speedMultiplier) + the battle harness. Idempotent.
mountDevtoolsV2();

// No pause on visibilitychange: removed on request. The background tab keeps
// the game + music running. If the MIDI loop repeats while the tab is hidden,
// no big deal (acceptable web behaviour).
// BUT between SEVERAL instances (the app's Browser pane + the user's tab),
// only one sounds at a time: the last focused one (see audio-arbiter.ts).
installAudioArbiter();

// NATIVE m4a sound engine: preloads the data blob (3.3 MB byte-exact ROM)
// from boot so the first music starts without delay. The worklet and the
// dispatch live in decomp-globals (ensureNativeEngine).
import('./m4a/native')
  .then(({ M4A_NATIVE, initM4aNative }) => { if (M4A_NATIVE) return initM4aNative().then(() => undefined); })
  .catch((e) => console.error('[m4a-native] preload', e));

// E2E harness (end-of-budget plan): scripted game scenarios + objective
// JSON report — console: __e2e.run('boot-overworld') / __e2e.list().
import('./e2e/scenarios')
  .then(() => import('./e2e/runner'))
  .then(({ installE2e }) => installE2e())
  .catch((e) => console.error('[e2e] install', e));

// ─── Zoom pixel-perfect DPR-aware ──────────────────────────────────────────
// The RENDERED canvas stays at the NATIVE GBA resolution (240×160). We ONLY touch
// the CSS size so that the PHYSICAL PIXELS = 240×z (an INTEGER multiple) →
// `image-rendering: pixelated` (see index.html) makes an exact N× upscale =
// pixel-perfect at EVERY zoom.
//
// Previously: we let Phaser set CSS = 240×z. But with a devicePixelRatio
// ≠ 1 (e.g. Windows at 125% → dpr 1.25), the physical pixels = CSS×dpr fell on a
// NON-integer factor (240×1×1.25=300=2.5×, 240×3×1.25=900=3.75×, …) except
// x4 by chance (240×4×1.25=1200=exactly 5×) → blurry at x1/x2/x3/x5/x6, sharp only at x4.
// We divide the CSS by dpr → physical = 240×z integer → sharp everywhere.
let _currentZoom = DEFAULT_ZOOM;
function applyPixelPerfectZoom(z: number): void {
  _currentZoom = Math.max(1, Math.min(8, Math.round(z)));
  const canvas = game.canvas;
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${(GAME_W * _currentZoom) / dpr}px`;
  canvas.style.height = `${(GAME_H * _currentZoom) / dpr}px`;
  // Highlights the active zoom button in the topbar.
  document.querySelectorAll<HTMLElement>('.tb-zoom-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.zoom) === _currentZoom);
  });
}
(window as unknown as { setGameZoom: (z: number) => void }).setGameZoom = applyPixelPerfectZoom;
// Applies the default zoom (overrides the CSS set by config.zoom) once the canvas
// is created, then re-applies if the dpr changes (browser zoom Ctrl+±, or the window
// moved to a screen with a different scaling — both emit 'resize').
game.events.once(Phaser.Core.Events.READY, () => applyPixelPerfectZoom(DEFAULT_ZOOM));
window.addEventListener('resize', () => applyPixelPerfectZoom(_currentZoom));

// ─── Master volume (= topbar slider, visible user-facing) ─────────────────
// The audio devtool has a mirror slider (synced via storage event + custom event).
// Persists in localStorage.audioDevtoolVolume (= shared with the devtool).
const VOLUME_KEY = 'audioDevtoolVolume';
const initialVolStr = localStorage.getItem(VOLUME_KEY);
const initialVol = Math.max(0, Math.min(1, parseFloat(initialVolStr ?? '1') || 1));
setMasterVolume(initialVol);

function syncVolumeUI(v: number): void {
  const slider = document.getElementById('game-volume') as HTMLInputElement | null;
  const label = document.getElementById('game-volume-value');
  const pct = Math.round(v * 100);
  if (slider) slider.value = String(pct);
  if (label) label.textContent = `${pct}%`;
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => syncVolumeUI(initialVol));
  } else {
    syncVolumeUI(initialVol);
  }
}

(window as unknown as { setGameVolume: (v: number | string) => void }).setGameVolume = (v) => {
  const n = typeof v === 'string' ? parseInt(v, 10) : v;
  if (!Number.isFinite(n)) return;
  const clamped = Math.max(0, Math.min(100, n));
  const norm = clamped / 100;
  setMasterVolume(norm);
  localStorage.setItem(VOLUME_KEY, String(norm));
  syncVolumeUI(norm);
  // Notifies the audio devtool that the volume changed (to sync the slider).
  window.dispatchEvent(new CustomEvent('audio-volume-changed', { detail: { volume: norm } }));
};

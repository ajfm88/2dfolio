// post-transpile-patches.mjs — applies the manual patches of session 68
// after each regen of `transpile-callbacks.mjs`.
//
// Why: the base transpiler does not (yet) know how to:
// - Auto-inject the decomp-globals imports (helpers + symbols + constants)
// - Declare the EWRAM vars as a local `let` (ES modules do not allow writes
//   to an import binding)
// - Replace the `/* TODO LZ77UnCompVram */` with the real calls
// - Remove the `rt: DecompRuntime` param from the local helpers that take the
//   wrong signature
//
// This post-process script applies these patches AUTOMATICALLY. Run at the end of
// `transpile-callbacks.mjs`. Re-runnable safely (idempotent: skip if the patch
// is already applied).
//
// TODO Phase 2: integrate these transformations directly into the transpiler
// so that the post-process becomes unnecessary.

import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve('src/engine/decomp-data/auto/src');
const FILE = path.resolve(SRC_DIR, 'intro-callbacks-auto.ts');

function patchIntroCallbacks() {
  let s = fs.readFileSync(FILE, 'utf8');
  const before = s;

  // PATCH 1a : Inject _data-tables-flat import (sGameFreakLetterData etc.)
  // if not already present. Idempotent via a separate check (the PATCH 1b decomp-globals
  // can be applied without this data-tables-flat in some legacy cases).
  if (!s.includes(`from './_data-tables-flat'`)) {
    const dataFlatImport = `\nimport {\n  sGameFreakLetterData, sGameFreakLetterStartDelays, sGameFreakLettersMoveSpeed,\n  sPresentsLetterData, sSparkleCoords, sGroudonRockData, sKyogreBubbleData,\n} from './_data-tables-flat';`;
    s = s.replace(`} from '../../intro-data';`, `} from '../../intro-data';${dataFlatImport}`);
  }

  // PATCH 1b.0: The main transpiler now auto-imports from decomp-globals
  // (= see the dynamic scan of the exports). But it does NOT have the `getRuntime as _getRuntime` alias
  // that PATCH 4 needs. We just inject this alias into the existing block.
  if (s.includes(`from '../../../decomp-globals'`) && !s.includes('getRuntime as _getRuntime')) {
    s = s.replace(
      /(import\s*\{)([\s\S]*?)(\}\s*from\s*'\.\.\/\.\.\/\.\.\/decomp-globals')/,
      (_, open, body, close) => {
        // Strip trailing whitespace + comma to avoid `,,` after merge.
        const cleanBody = body.replace(/[\s,]+$/, '');
        return `${open}${cleanBody},\n  getRuntime as _getRuntime,\n${close}`;
      },
    );
  }

  // PATCH 1b.1: EWRAM_DATA vars that are MUTABLE, local to the module scope.
  // The decomp src/intro.c + intro_credits_graphics.c use them for read+write.
  // In ES modules, you can NOT mutate an import binding (= "Assignment to
  // constant variable"). Solution: declare these vars LOCALLY in the file,
  // shadowing the `export let`s of decomp-globals. For each var added to
  // _mutableGlobals in decomp-globals.ts, add it here too (= future-proof).
  const ewramLocals = [
    'sIntroCharacterGender',
    'sFlygonYOffset',
    'gIntroCredits_MovingSceneryVBase',
    'gIntroCredits_MovingSceneryVOffset',
    'gIntroCredits_MovingSceneryState',
    // Add more here as discovered. Pattern: if the auto code does `X = ...` and
    // X is `export let X` in decomp-globals → add X here.
  ];
  // Insert after the last import (= `} from '...';` followed by newlines).
  // Skip if already injected.
  if (!s.includes('// EWRAM_DATA vars local to the module scope')) {
    const reLastImport = /(\}\s*from\s*['"][^'"]+['"];\s*\n)(?![\s\S]*\}\s*from)/;
    const localsBlock = `\n// EWRAM_DATA vars local to the module scope (1:1 decomp .c + ES module shadow\n// const binding to allow re-assignment). Auto-injected by post-transpile-patches.mjs.\n${ewramLocals.map(v => `let ${v} = 0;`).join('\n')}\n`;
    if (reLastImport.test(s)) {
      s = s.replace(reLastImport, (m) => m + localsBlock);
    }
  }

  // PATCH 1b: Inject decomp-globals import block after the import from intro-data.
  // Skip if already applied (= legacy path when the transpiler did not auto-import).
  if (!s.includes(`from '../../../decomp-globals'`)) {
    const importMarker = `} from '../../intro-data';`;
    if (s.includes(importMarker)) {
      const decompGlobalsImport = `} from '../../intro-data';
// MANUAL FIX session 68 phase 0b — auto-injected by post-transpile-patches.mjs
// Global decomp helpers + symbols + constants from decomp-globals.ts.
import {
  // Global helpers (equivalent of the decomp's extern)
  LZ77UnCompVram, LoadPalette, DmaClear16, CpuFill16, CpuFill32,
  LoadCompressedSpriteSheet, LoadSpritePalettes,
  LoadIntroPart2Graphics, FreeAllSpritePalettes,
  // Runtime singleton accessor (for helpers that took rt as a param)
  getRuntime as _getRuntime,
  // Global tables extern (cross-module)
  gTitleScreenAlphaBlend,
  // Symbol-name strings (= keys into assetCache)
  sIntro1Bg_Gfx, sIntro1Bg_Pal,
  sIntro1Bg0_Tilemap, sIntro1Bg1_Tilemap, sIntro1Bg2_Tilemap, sIntro1Bg3_Tilemap,
  sIntroDropsLogo_Gfx, sIntroDrops_Pal, sIntroLogo_Pal, sIntroFlygonSilhouette_Pal,
  gIntroSparkle_Gfx, gIntroFlygonSilhouette_Gfx, gIntroGameFreakTextFade_Pal,
  gIntroBrendan_Gfx, gIntroMay_Gfx, gIntroBicycle_Gfx, gIntroFlygon_Gfx,
  gIntroVolbeat_Gfx, gIntroTorchic_Gfx, gIntroManectric_Gfx,
  gIntroVolbeat_Pal, gIntroTorchic_Pal, gIntroManectric_Pal,
  sIntroPokeball_Pal, sIntroPokeball_Tilemap, sIntroPokeball_Gfx,
  sIntroStreaks_Pal, sIntroStreaks_Gfx, sIntroStreaks_Tilemap,
  sIntroRayquzaOrb_Pal, sIntroMisc_Pal, sIntroMisc_Gfx, sIntroLati_Gfx,
  gIntroLightning_Gfx, gIntroLightning_Pal, gIntroBubbles_Gfx, gIntroBubbles_Pal,
  // Scene 2 stubs (Phase 0b minimum viable)
  sSpriteSheet_RunningPokemon, sAnims_PlayerBicycle,
  CreateIntroBrendanSprite, CreateIntroMaySprite, CreateIntroFlygonSprite,
  CreateBicycleBgAnimationTask, SetIntroPart2BgCnt, CycleSceneryPalette,
  // Audio (Phase 1 Action 4 #1)
  m4aSongNumStart, MUS_INTRO, MUS_INTRO_BATTLE, PlaySE,
  // Scene 3 palette dyn (Phase 1 Action 4 #5)
  INTRO3_RAW_PTR,
  // Constants
  BG_SCREEN_SIZE, PALETTES_ALL,
  // Display + addressing
  BG_PLTT_ID, OBJ_PLTT_ID, BG_CHAR_ADDR, BG_SCREEN_ADDR,
  DISPLAY_WIDTH, DISPLAY_HEIGHT,
  // REG_OFFSET_*
  REG_OFFSET_DISPCNT,
  REG_OFFSET_BG0CNT, REG_OFFSET_BG1CNT, REG_OFFSET_BG2CNT, REG_OFFSET_BG3CNT,
  REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS,
  REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS,
  REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS,
  REG_OFFSET_BG3HOFS, REG_OFFSET_BG3VOFS,
  REG_OFFSET_WIN0H, REG_OFFSET_WIN1H, REG_OFFSET_WIN0V, REG_OFFSET_WIN1V,
  REG_OFFSET_WININ, REG_OFFSET_WINOUT,
  REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA, REG_OFFSET_BLDY,
  // BGCNT_*
  BGCNT_PRIORITY, BGCNT_CHARBASE, BGCNT_SCREENBASE,
  BGCNT_16COLOR, BGCNT_256COLOR,
  BGCNT_TXT256x256, BGCNT_TXT512x256, BGCNT_TXT256x512, BGCNT_TXT512x512,
  BGCNT_AFF128x128, BGCNT_AFF256x256, BGCNT_AFF512x512, BGCNT_AFF1024x1024,
  // DISPCNT_*
  DISPCNT_MODE_0, DISPCNT_MODE_1, DISPCNT_MODE_2, DISPCNT_OBJ_1D_MAP,
  DISPCNT_BG0_ON, DISPCNT_BG1_ON, DISPCNT_BG2_ON, DISPCNT_BG3_ON,
  DISPCNT_OBJ_ON, DISPCNT_WIN0_ON, DISPCNT_BG_ALL_ON,
  // BLDCNT_*
  BLDCNT_TGT1_BG0, BLDCNT_TGT1_BG1, BLDCNT_TGT1_BG2, BLDCNT_TGT1_BG3,
  BLDCNT_TGT1_OBJ, BLDCNT_TGT1_BD,
  BLDCNT_EFFECT_NONE, BLDCNT_EFFECT_BLEND, BLDCNT_EFFECT_LIGHTEN, BLDCNT_EFFECT_DARKEN,
  BLDCNT_TGT2_BG0, BLDCNT_TGT2_BG1, BLDCNT_TGT2_BG2, BLDCNT_TGT2_BG3,
  BLDCNT_TGT2_OBJ, BLDCNT_TGT2_BD,
} from '../../../decomp-globals';

// EWRAM_DATA vars local to the module scope (1:1 decomp src/intro.c +
// src/intro_credits_graphics.c). Local to allow direct assignment
// (ES modules do not allow writing to an import binding).
let sIntroCharacterGender = 0;
let sFlygonYOffset = 0;
let gIntroCredits_MovingSceneryVBase = 0;
let gIntroCredits_MovingSceneryVOffset = 0;
let gIntroCredits_MovingSceneryState = 0;
`;
      s = s.replace(importMarker, decompGlobalsImport);
    } else {
      console.warn('[post-transpile-patches] import marker not found, skipping import injection');
    }
  }

  // PATCH 2: Replace TODO LZ77UnCompVram(sIntro1Bg_Gfx, VRAM) line before Bg0_Tilemap
  // Pattern: `/* TODO LZ77UnCompVram — load via rt.LZ77UnCompVram_* at scene init */;` followed
  // in the next 2 lines by `LZ77UnCompVram(sIntro1Bg0_Tilemap`.
  s = s.replace(
    /\/\* TODO LZ77UnCompVram — load via rt\.LZ77UnCompVram_\* at scene init \*\/;\s*\n(\s*LZ77UnCompVram\(sIntro1Bg0_Tilemap)/g,
    'LZ77UnCompVram(sIntro1Bg_Gfx, 0);\n$1',
  );

  // PATCH 3: Replace TODOs LoadCompressedSpriteSheet/LoadSpritePalettes Scene 1
  // with the real calls with data + tag (1:1 decomp src/intro.c:1192-1196)
  s = s.replace(
    /\/\* TODO LoadCompressedSpriteSheet — load via rt\.LoadCompressedSpriteSheetsFromTable \*\/;\s*\n\s*\/\* TODO LoadCompressedSpriteSheet — load via rt\.LoadCompressedSpriteSheetsFromTable \*\/;\s*\n\s*\/\* TODO LoadSpritePalettes — load via rt\.LoadSpritePalettesFromTable \*\/;\s*\n\s*\/\* TODO LoadCompressedSpriteSheet — load via rt\.LoadCompressedSpriteSheetsFromTable \*\/;\s*\n\s*\/\* TODO LoadSpritePalettes — load via rt\.LoadSpritePalettesFromTable \*\/;/,
    `LoadCompressedSpriteSheet({ data: sIntroDropsLogo_Gfx, size: 0, tag: 'GFXTAG_DROPS_LOGO' });
      LoadCompressedSpriteSheet({ data: gIntroFlygonSilhouette_Gfx, size: 0, tag: 'TAG_FLYGON_SILHOUETTE' });
      LoadSpritePalettes([
        { data: sIntroDrops_Pal, tag: 'PALTAG_DROPS' },
        { data: sIntroLogo_Pal, tag: 'PALTAG_LOGO' },
      ]);
      LoadCompressedSpriteSheet({ data: gIntroSparkle_Gfx, size: 0, tag: 'GFXTAG_SPARKLE' });
      LoadSpritePalettes([
        { data: 'gIntroSparkle_Pal', tag: 'PALTAG_SPARKLE' },
      ]);`,
  );

  // PATCH 4: Helpers signature — remove `rt: DecompRuntime` from the param + add
  // `const rt = _getRuntime();` at the start. 5 helpers concerned.
  const helpersToFix = [
    'CreateGameFreakLogoSprites',
    'CreateWaterDrop',
    'CreateGroudonRockSprites',
    'CreateKyogreBubbleSprites_Body',
    'CreateKyogreBubbleSprites_Fins',
  ];
  for (const helper of helpersToFix) {
    // export function HELPER(rt: DecompRuntime, x, y, ...): TYPE { → export function HELPER(x, y, ...): TYPE { const rt = _getRuntime();
    const re = new RegExp(`(export function ${helper}\\()rt: DecompRuntime,?\\s*([^)]*)\\)(\\s*:[^{]+)\\{`, 'g');
    s = s.replace(re, (_, prefix, args, retType) => {
      const cleanArgs = args.replace(/^\s*,\s*/, '').replace(/\s+/g, ' ').trim();
      return `${prefix}${cleanArgs})${retType}{\n  const rt = _getRuntime();`;
    });
  }

  // PATCH 4b: Replace ONLY the FIRST TODO sound with m4aSongNumStart(MUS_INTRO).
  // The decomp `Task_Scene1_FadeIn` line 1216 = `m4aSongNumStart(MUS_INTRO)` →
  //   unlocks the intro music ✓
  // The decomp `Task_Scene3_Load` line 1739 = `m4aSongNumStart(MUS_INTRO_BATTLE)` →
  //   Phase 2: commented out for now because the song swap corrupts the audio
  //   (TODO Phase 3 audit: implement stopSong + clean up voices properly
  //   before the 2nd song starts).
  let soundReplaceCount = 0;
  s = s.replace(/\/\* TODO sound: m4aSongNumStart \*\/;/g, () => {
    soundReplaceCount++;
    if (soundReplaceCount === 1) return 'm4aSongNumStart(MUS_INTRO);';
    return `/* TODO sound: m4aSongNumStart #${soundReplaceCount} (Phase 3) */;`;
  });

  // PATCH 4c: Replace `/* TODO: INTRO3_RAW_PTR(X) */ new Uint16Array(0)` with
  // `INTRO3_RAW_PTR(X)` (= 1:1 decomp src/intro.c:1870 macro).
  s = s.replace(
    /\/\* TODO: INTRO3_RAW_PTR\(([^)]+)\) \*\/ new Uint16Array\(0\)/g,
    'INTRO3_RAW_PTR($1)',
  );

  // PATCH 4d: Replace TODO LZ77 in Task_Scene3_Load with sIntroPokeball_Gfx → 0
  // (1:1 decomp src/intro.c:1724 `LZ77UnCompVram(sIntroPokeball_Gfx, (void *)VRAM)`).
  s = s.replace(
    /\/\* TODO LZ77UnCompVram — load via rt\.LZ77UnCompVram_\* at scene init \*\/;\s*\n(\s*LZ77UnCompVram\(sIntroPokeball_Tilemap)/g,
    'LZ77UnCompVram(sIntroPokeball_Gfx, 0);\n$1',
  );

  // PATCH 5: transpiler bug "N (...)" → "N * (...)" multiplications
  // 3 occurrences in SpriteCB_WaterDrop_Ripple + line CreateWaterDrop SetOamMatrix
  s = s.replace(
    /sprite\.data\[3\] = 8 \(sprite\.data\[1\] & 3\);/g,
    'sprite.data[3] = 8 * (sprite.data[1] & 3);',
  );
  s = s.replace(
    /SetOamMatrix\(rt\.gba, d \+ 2, c \+ 32, 0, 0, 2 \(c \+ 32\)\);/g,
    'SetOamMatrix(rt.gba, d + 2, c + 32, 0, 0, 2 * (c + 32));',
  );

  // PATCH 6: MainCB2_EndIntro (= static void in intro.c → filtered out by the transpiler).
  // Referenced by Task_EndIntroMovie (cb2Transitions) and copyright-boot.ts (import).
  // Source 1:1 decomp src/intro.c:1054:
  //   static void MainCB2_EndIntro(void) {
  //     if (!UpdatePaletteFade()) SetMainCallback2(CB2_InitTitleScreen);
  //   }
  if (!s.includes('export const MainCB2_EndIntro')) {
    s = s.trimEnd() + `\n\n/** Source: intro.c:1054 → MainCB2_EndIntro (= static in the decomp, so\n *  filtered out by transpile-callbacks.mjs; re-injected manually here).\n *  1:1 decomp: if !UpdatePaletteFade() SetMainCallback2(CB2_InitTitleScreen). */\nexport const MainCB2_EndIntro: CB2Callback = (rt) => {\n  if (!rt.UpdatePaletteFade()) {\n    rt.SetMainCallback2(CB2_InitTitleScreen);\n  }\n};\n`;
  }

  if (s !== before) {
    fs.writeFileSync(FILE, s, 'utf8');
    console.log('[post-transpile-patches] intro-callbacks-auto.ts patched');
  } else {
    console.log('[post-transpile-patches] intro-callbacks-auto.ts already patched (idempotent skip)');
  }
}

patchIntroCallbacks();

function patchTitleScreenCallbacks() {
  const FILE = path.resolve(SRC_DIR, 'title_screen-callbacks-auto.ts');
  if (!fs.existsSync(FILE)) {
    console.log('[post-transpile-patches] title_screen-callbacks-auto.ts not found, skip');
    return;
  }
  let s = fs.readFileSync(FILE, 'utf8');
  const before = s;

  // PATCH T1: (placeholder — sSpritePalette_PressStart correctly defined
  // as an array in decomp-globals, the transpiler's `[0]` is correct).

  // PATCH T2 (session 81): import CB2_InitCopyrightScreenAfterTitleScreen
  // from copyright-boot.ts (= defined outside decomp-data/auto).
  if (!s.includes("from '../../../copyright-boot'")) {
    s = s.replace(
      `import { CB2_InitMainMenu } from './main_menu-callbacks-auto';`,
      `import { CB2_InitMainMenu } from './main_menu-callbacks-auto';\nimport { CB2_InitCopyrightScreenAfterTitleScreen } from '../../../copyright-boot';`,
    );
  }

  // PATCH T3 (session 81): demo loop when MUS_TITLE ends (Phase3) → fade
  // + transition to CB2_GoToCopyrightScreen. 1:1 decomp title_screen.c:818-822.
  s = s.replace(
    /(rt\.BeginNormalPaletteFade\("PALETTES_ALL", 0, 0, 16, "RGB_WHITEALPHA"\);\s*)\/\* TODO scene transition: SetMainCallback2\(CB2_GoToCopyrightScreen\) \*\/;/g,
    `$1// MANUAL FIX session 81\n              rt.SetMainCallback2(CB2_GoToCopyrightScreen);`,
  );

  // PATCH T4 (session 81): CB2_GoToCopyrightScreen → CB2_InitCopyrightScreenAfterTitleScreen.
  // 1:1 decomp title_screen.c:832-836.
  s = s.replace(
    /(if \(!UpdatePaletteFade\(\)\)\s*)\/\* TODO scene transition: SetMainCallback2\(CB2_InitCopyrightScreenAfterTitleScreen\) \*\/;/g,
    `$1// MANUAL FIX session 81\n          rt.SetMainCallback2(CB2_InitCopyrightScreenAfterTitleScreen);`,
  );

  if (s !== before) {
    fs.writeFileSync(FILE, s, 'utf8');
    console.log('[post-transpile-patches] title_screen-callbacks-auto.ts patched');
  } else {
    console.log('[post-transpile-patches] title_screen-callbacks-auto.ts already patched (idempotent skip)');
  }
}

patchTitleScreenCallbacks();

// ─── Option menu (session 82) ────────────────────────────────────────────────

function patchOptionMenuCallbacks() {
  const FILE = path.resolve(SRC_DIR, 'option_menu-callbacks-auto.ts');
  if (!fs.existsSync(FILE)) {
    console.log('[post-transpile-patches] option_menu-callbacks-auto.ts not found, skip');
    return;
  }
  let s = fs.readFileSync(FILE, 'utf8');
  const before = s;

  // PATCH O1 (session 82): case 10 of CB2_InitOptionMenu uses `task.data[X]`
  // but `task` does not exist in the CB2 scope (= ReferenceError → state stuck
  // at 10 → CreateTask in a loop). Fix: use the local helper `_gt(rt, taskId)`
  // instead of the bare `task`.
  if (s.includes(`let taskId = rt.CreateTask((t) => Task_OptionMenuFadeIn(t, rt), 0);\n\n          task.data[0] = 0;`)) {
    s = s.replace(
      `let taskId = rt.CreateTask((t) => Task_OptionMenuFadeIn(t, rt), 0);\n\n          task.data[0] = 0;`,
      `const taskId = rt.CreateTask((t) => Task_OptionMenuFadeIn(t, rt), 0);\n          // ✅ FIX session 82: \`task\` undefined in CB2 scope → use _gt helper.\n          const task = _gt(rt, taskId);\n          task.data[0] = 0;`,
    );
  }

  // PATCH O2 (session 82): case 11 has `/* TODO scene transition: SetMainCallback2(MainCB2) */`
  // → the fade fires in a loop, no transition. Fix: real call.
  s = s.replace(
    /(rt\.BeginNormalPaletteFade\("PALETTES_ALL", 0, 16, 0, "RGB_BLACK"\);\s*\/\* noop SetVBlankCallback \*\/;\s*)\/\* TODO scene transition: SetMainCallback2\(MainCB2\) \*\/;/g,
    `$1// ✅ FIX session 82: transition to MainCB2 (= was \`/* TODO */\`).\n          rt.SetMainCallback2(MainCB2);`,
  );

  // PATCH O3 (session 82): Task_OptionMenuFadeOut has `/* TODO scene transition:
  // SetMainCallback2(gMain.savedCallback) */` → stuck on a black screen. Fix: real call.
  s = s.replace(
    /(FreeAllWindowBuffers\(\);\s*)\/\* TODO scene transition: SetMainCallback2\(gMain\.savedCallback\) \*\/;/g,
    `$1// ✅ FIX session 82: return to the caller (= main menu CB2_ReinitMainMenu, or field menu).\n          rt.SetMainCallback2(gMain.savedCallback ?? null);`,
  );

  // PATCH O5 (session 82): DmaClear16 on PLTT at case 1 (= was `/* TODO DmaClear16 */`).
  // Without it, the previous palette persists during init → bright flash during fade-in.
  // 1:1 decomp option_menu.c:159.
  s = s.replace(
    /\/\* TODO DmaClear16 \(memory clear\) \*\/;/g,
    `// ✅ FIX session 82: DmaClear16 on PLTT (= 0x05000000-0x050003FF) to clear\n          // the HW palette right from init (= screen black during state 1-10 until the fade-in).\n          DmaClear16(3, 0x05000000, 0x400);`,
  );

  // PATCH O6 (session 82): `/* noop SetVBlankCallback */` → `rt.SetVBlankCallback(NULL/VBlankCB)`.
  // Decomp `SetVBlankCallback(NULL)` at state 0 disables the PLTT transfer during init →
  // no flash. Reinstalled at state 11 (= via VBlankCB) → clean fade-in.
  // The transpiler converts these calls into TODO comments; we re-enable them here.
  // CASE 0: SetVBlankCallback(NULL).
  s = s.replace(
    /(case 0:\s*)\/\* noop SetVBlankCallback \*\/;/g,
    `$1// ✅ FIX session 82: disable VBlankCB during init to avoid a bright flash.\n          rt.SetVBlankCallback(null);`,
  );
  // CASE 11: SetVBlankCallback(VBlankCB) — between BeginNormalPaletteFade and SetMainCallback2.
  s = s.replace(
    /(rt\.BeginNormalPaletteFade\("PALETTES_ALL", 0, 16, 0, "RGB_BLACK"\);\s*)\/\* noop SetVBlankCallback \*\/;/g,
    `$1// ✅ FIX session 82: reinstall VBlankCB → TransferPlttBuffer resumes → fade-in.\n          rt.SetVBlankCallback(VBlankCB);`,
  );

  // PATCH O4 (session 82): add `export const MainCB2 + VBlankCB = (_rt) => {}` (= no-op,
  // our runtime drives RunTasks/UpdatePaletteFade/TransferPlttBuffer automatically). The
  // transpiler omits these exports, so we add them at the end of the file.
  if (!s.includes('export const MainCB2: CB2Callback')) {
    s = s.trimEnd() + `\n\n/** Source: option_menu.c → MainCB2 (no-op here: the runtime drives RunTasks\n *  + UpdatePaletteFade automatically for the \`MainCB2*\` callbacks).\n *  ⚠️ MANUAL FIX session 82: the transpiler omits this export, added in place. */\nexport const MainCB2: CB2Callback = (_rt) => {\n  // No-op : runtime drives the rest.\n};\n`;
  }
  if (!s.includes('export const VBlankCB:')) {
    s = s.trimEnd() + `\n\n/** Source: option_menu.c → VBlankCB. 1:1 decomp call TransferPlttBuffer.\n *  Our runtime factors out the TransferPlttBuffer call when vblankCallback is non-null.\n *  ⚠️ MANUAL FIX session 82: the transpiler omits this export, added in place. */\nexport const VBlankCB: () => void = () => {\n  // No-op : runtime calls TransferPlttBuffer when vblankCallback is set.\n};\n`;
  }

  if (s !== before) {
    fs.writeFileSync(FILE, s, 'utf8');
    console.log('[post-transpile-patches] option_menu-callbacks-auto.ts patched');
  } else {
    console.log('[post-transpile-patches] option_menu-callbacks-auto.ts already patched (idempotent skip)');
  }
}

patchOptionMenuCallbacks();

// ─── Option menu ALL-AUTO patch (session post-transpile-fix) ────────────────

function patchOptionMenuAllAuto() {
  const ALL_AUTO_FILE = path.resolve('src/engine/decomp-data/auto/src-all/option_menu-all-auto.ts');
  if (!fs.existsSync(ALL_AUTO_FILE)) {
    console.log('[post-transpile-patches] option_menu-all-auto.ts not found, skip');
    return;
  }
  let s = fs.readFileSync(ALL_AUTO_FILE, 'utf8');
  const before = s;

  // PATCH OA1: DrawOptionMenuChoice — the auto-extracted body uses pointer
  // arithmetic C (`text != EOS`, `text++`) which becomes a no-op in JS. The `dst`
  // array stays empty → AddTextPrinterParameterized with `[]` → nothing rendered.
  // Solution: delegate to globalThis (= option-menu-impl.ts exposed version).
  s = s.replace(
    /\/\*\* static void DrawOptionMenuChoice[\s\S]*?\*\/\s*\nexport function DrawOptionMenuChoice\([^)]*\): any \{[\s\S]*?\n\}/,
    `/** ⚠️ MANUAL FIX post-transpile: auto body used \`text++\` pointer arith
 *  (= no-op in JS). Delegate to globalThis.DrawOptionMenuChoice (= option-menu-impl.ts). */
export function DrawOptionMenuChoice(text: any, x: any, y: any, style: any): any {
  return (globalThis as any).__optionMenuImpl_DrawOptionMenuChoice(text, x, y, style);
}`,
  );

  // PATCH OA2: DrawHeaderText — auto body calls `AddTextPrinterParameterized(...)`
  // which works through the option-menu-impl wrapper, but the 1:1 semantics is to
  // delegate (= so that if the impl changes, the decomp follows).
  s = s.replace(
    /\/\*\* static void DrawHeaderText[\s\S]*?\*\/\s*\nexport function DrawHeaderText\(\): any \{[\s\S]*?\n\}/,
    `/** ⚠️ MANUAL FIX post-transpile: delegate to option-menu-impl.ts. */
export function DrawHeaderText(): any {
  return (globalThis as any).__optionMenuImpl_DrawHeaderText();
}`,
  );

  // PATCH OA3: DrawOptionMenuTexts — same, delegate.
  s = s.replace(
    /\/\*\* static void DrawOptionMenuTexts[\s\S]*?\*\/\s*\nexport function DrawOptionMenuTexts\(\): any \{[\s\S]*?\n\}/,
    `/** ⚠️ MANUAL FIX post-transpile: delegate to option-menu-impl.ts. */
export function DrawOptionMenuTexts(): any {
  return (globalThis as any).__optionMenuImpl_DrawOptionMenuTexts();
}`,
  );

  if (s !== before) {
    fs.writeFileSync(ALL_AUTO_FILE, s, 'utf8');
    console.log('[post-transpile-patches] option_menu-all-auto.ts patched (OA1/OA2/OA3)');
  } else {
    console.log('[post-transpile-patches] option_menu-all-auto.ts already patched (idempotent skip)');
  }
}

patchOptionMenuAllAuto();

// ─── Generic patches on all the *-all-auto.ts ─────────────────────────────

function patchAllAutoSyntaxBugs() {
  const ALL_DIR = path.resolve('src/engine/decomp-data/auto/src-all');
  if (!fs.existsSync(ALL_DIR)) return;

  const files = fs.readdirSync(ALL_DIR).filter(f => f.endsWith('-all-auto.ts'));
  let totalPatched = 0;
  for (const fname of files) {
    const fp = path.resolve(ALL_DIR, fname);
    let s = fs.readFileSync(fp, 'utf8');
    const before = s;

    // PATCH AA1 : `*?GetVarPointer(arg) = Y;` → `VarSet(arg, Y);`
    // arg accepts identifier, array-indexed `arr[y]`, or paren-wrapped value
    // (= `(0x4049)` after object macro substitution).
    // Optional `*` prefix (= deref of pointer return).
    const VARPTR_ARG = '\\s*\\(?\\s*([^()]+(?:\\[[^\\]]*\\])?)\\s*\\)?\\s*';
    s = s.replace(
      new RegExp(`\\*?\\s*GetVarPointer\\(${VARPTR_ARG}\\)\\s*=(?!=)\\s*([^;\\n]+);`, 'g'),
      'VarSet($1, $2);',
    );

    // PATCH AA2: `*?GetVarPointer(arg) += delta` → equivalent expression.
    s = s.replace(
      new RegExp(`\\*?\\s*GetVarPointer\\(${VARPTR_ARG}\\)\\s*\\+=\\s*([^);]+)\\)`, 'g'),
      '(VarSet($1, VarGet($1) + ($2)), VarGet($1)))',
    );

    // PATCH AA2b : `*?GetVarPointer(arg) op= rhs;` for op in `|& ^- * / %`.
    // → `VarSet(arg, VarGet(arg) <op> (rhs));`
    s = s.replace(
      new RegExp(`\\*?\\s*GetVarPointer\\(${VARPTR_ARG}\\)\\s*([\\|\\&\\^\\-\\*\\/%])=\\s*([^;\\n]+);`, 'g'),
      (m, arg, op, rhs) => `VarSet(${arg}, VarGet(${arg}) ${op} (${rhs}));`,
    );

    // PATCH AA3 : `++(*?GetVarPointer(arg))` → `(VarSet(X, VarGet(X) + 1), VarGet(X))`.
    s = s.replace(
      new RegExp(`\\+\\+\\(\\*?\\s*GetVarPointer\\(${VARPTR_ARG}\\)\\)`, 'g'),
      '(VarSet($1, VarGet($1) + 1), VarGet($1))',
    );

    // PATCH AA4 : `--(*?GetVarPointer(arg))` → same, decrement.
    s = s.replace(
      new RegExp(`--\\(\\*?\\s*GetVarPointer\\(${VARPTR_ARG}\\)\\)`, 'g'),
      '(VarSet($1, VarGet($1) - 1), VarGet($1))',
    );

    // PATCH AA5 : `*VarSet(...)` (= transpiler bug, extra `*`) → `VarSet(...)`.
    s = s.replace(/(?<![\w.])\*\s*(VarSet\(\w+,\s*[^)]+\))/g, '$1');

    // PATCH AA6: `\` line continuation orphans (= transpiler generated
    // `\<newline>` by mistake on some for/expr). Lines "  \;" and "  \"
    // → empty statement `;` (= valid after a for without body, does not break the
    // for/expr chain).
    s = s.replace(/^(\s*)\\;\s*$/gm, '$1;');
    s = s.replace(/^(\s*)\\\s*$/gm, '$1');

    // PATCH AA6b : `\ = X;` (= bare backslash macro-LHS orphan, transpiler
    // didn't expand multi-line macro). Comment-out the line.
    s = s.replace(/^(\s*)\\\s*=\s*([^;\n]+);/gm, '$1/* transpiler bug \\= : $2; */');

    // PATCH AA6c : `id = \;` (= backslash mid-assignment, RHS lost). Replace
    // with `id = 0;` (lossy but parses).
    s = s.replace(/^(\s*)([A-Za-z_]\w*(?:\.\w+|\[[^\]]+\])*)\s*=\s*\\;/gm, '$1$2 = 0; /* transpiler bug : RHS=\\ */');

    // PATCH AA6d : Standalone `\` mid-expression (= macro-arg orphan).
    // Patterns : `(\` `\)` `\,` `&\` `\ |` `\ <<` `\ >>` etc. Replace with `0`.
    // Skip if preceded by `\` (= escape) or inside string literal (= we don't
    // detect strings here, so this can corrupt strings — but auto files rarely
    // have non-trivial strings).
    // Special case `&\` at arg position (= addr-of orphan macro arg) → `0`
    // (drop `&` AND the `\` to a single 0 placeholder).
    s = s.replace(/&\\(?=\s*[,)])/g, '0');
    s = s.replace(/(?<![\\"])\\(?=\s*[|&^<>+\-*\/%,)\]])/g, '0');
    s = s.replace(/(?<=[(,&|<>+\-*\/%\[])\s*\\(?=\s)/g, ' 0');

    // PATCH AA7: `customtype_t identifier` (= unknown typedef C type) at
    // start of body → prefix `let ` for valid TS. Observed patterns:
    // mapsec_*_t, metloc_*_t, match_call_t, vBgCnt, unsigned int, etc.
    // Also covers `static customtype_t X;` and `unsigned int X`.
    s = s.replace(
      /^(\s*)(?:static\s+)?(?:const\s+)?(mapsec_(?:u8|u16|s16|s32)_t|metloc_(?:u8|s32)_t|match_call_t|vBgCnt|movmenu_state_t|unsigned\s+int|unsigned\s+long|unsigned\s+short|unsigned\s+char|long\s+long|long|short|register\s+int)\s+([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*([=;])/gm,
      '$1let $3$4',
    );

    // PATCH AA8: `void FuncName(void);` inside a body (= forward
    // C decl, invalid). Empty statement (= safe statement).
    s = s.replace(/^(\s+)void\s+\w+\s*\(\s*void\s*\)\s*;\s*$/gm, '$1;');

    // PATCH AA8b : `const u8 identifier[] = [...]` (= sized const array
    // with C type u8 prefix). Convert to `const identifier: any[] = [...]`
    // (= TS-valid array decl, drop the C type + add `: any[]`).
    s = s.replace(
      /^(\s*)const\s+(?:u8|u16|u32|s8|s16|s32|int|char)\s+([A-Za-z_]\w*)\s*\[\s*\]\s*=/gm,
      '$1const $2: any[] =',
    );

    // PATCH AA8c : body-local struct decl + array `struct X { ... } id[N];`
    // (= C inline struct typedef + variable decl). Convert to `let id: any[] = [];`
    // (= lossy but parses). Multi-line match with `[\s\S]*?` non-greedy.
    s = s.replace(
      /^(\s+)struct\s+\w+\s*\{[\s\S]*?\}\s*([A-Za-z_]\w*)\s*\[[^\]]*\]\s*;/gm,
      '$1let $2: any[] = []; /* transpiler bug : inline struct decl */',
    );
    // Same without array suffix.
    s = s.replace(
      /^(\s+)struct\s+\w+\s*\{[\s\S]*?\}\s*([A-Za-z_]\w*)\s*;/gm,
      '$1let $2: any = {}; /* transpiler bug : inline struct decl */',
    );

    // PATCH AA9 : `struct X identifier[N];` body-local (= sized struct array
    // decl, the transpiler does not convert the sizeof). Replace with `let id`.
    s = s.replace(/^(\s*)struct\s+\w+\s+([A-Za-z_]\w*)\s*\[[^\]]*\]\s*;/gm, '$1let $2: any[] = [];');

    // PATCH AA10 : `(expr) op= X;` body-level (= invalid LHS). Comment-out
    // the line; the runtime will lose this write but the file parses.
    // Allow nested parens via greedy match.
    // ⚠️ RHS [^;\n]+ (NOT [^;]+) to prevent the multi-line span (= was
    // source of the broken comment blocks battle_script_commands/field_specials).
    // ⚠️ Trailing `;` after the comment to remain a valid empty statement
    // (= otherwise `for (...) /* */` has no body, parse fail).
    // Op covers : `=`, `+= -= *= /= %= |= &= ^=`, `<<=`, `>>=`.
    s = s.replace(
      /^(\s+)\(([^=;\n]+(?:\([^)]*\)[^=;\n]*)*)\)\s*((?:[\+\-\*\/%\|\&\^]?|<<|>>)=)(?!=)\s*([^;\n]+);/gm,
      '$1/* transpiler bug LHS : ($2) $3 $4; */ ;',
    );

    // PATCH AA11 : `func(args) op= X;` (= invalid LHS function-call assignment).
    // Comment-out (= cases not covered by AA1, such as StringCopyN(...) = EOS).
    // ⚠️ RHS [^;\n]+ + lookahead `(?!=)` so as not to match `==` (comparison).
    // ⚠️ Trailing `;` (= empty statement after for/if).
    s = s.replace(
      /^(\s+)([A-Z]\w*\([^()]*(?:\([^()]*\)[^()]*)*\))\s*((?:[\+\-\*\/%\|\&\^]?|<<|>>)=)(?!=)\s*([^;\n]+);/gm,
      '$1/* transpiler bug : $2 $3 $4; */ ;',
    );

    // PATCH AA12 : `INFO_BUF(rtc, off) &= mask;` (= macro returns lvalue).
    // Comment-out (= rtc-related code, not critical for our web build).
    // ⚠️ Trailing `;`.
    s = s.replace(
      /^(\s+)((?:INFO|TIME|DATETIME)_BUF\([^()]*\))\s*([&|^]=|=)\s*([^;\n]+);/gm,
      '$1/* transpiler bug : $2 $3 $4; */ ;',
    );

    // PATCH AA13 : `for (;*str != X; str++)` C string iter → comment-out
    // (= refactor needed for JS string iteration).
    s = s.replace(
      /^(\s+)for\s*\(\s*;\s*\*[^;]+;\s*[^)]+\+\+\s*\)\s*$/gm,
      '$1for (let __i__ = 0; __i__ < 0; __i__++) /* transpiler bug : C str iter */',
    );

    // PATCH AA14 : `Alloc(sizeof(struct X[N]))` → `Alloc(0)` (= sizeof + size N
    // not handled, so `Alloc` receives a valid argument even if lossy).
    s = s.replace(
      /Alloc\s*\(\s*sizeof\s*\(\s*struct\s+\w+\s*\[[^\]]*\]\s*\)\s*\)/g,
      'Alloc(0)',
    );

    // PATCH AA15 : `(ptr + offset)` LHS array-write pattern (= invalid).
    // Already covered by AA10 generic.

    // PATCH AA16 : strip C preprocessor token-paste `##` (= invalid JS).
    // Pattern: `IDENT##(N)` → `IDENT(N)` (= drop `##`, the result will be
    // a function call that resolves at runtime via globalThis or throw).
    s = s.replace(/##/g, '');

    // PATCH AA17: `(*&expr)` (= C addr-of+deref that cancel out) → `(expr)`.
    s = s.replace(/\(\s*\*\s*&\s*/g, '(');

    // PATCH AA18: Auto-declare the file-scope vars used as bare
    // identifier in the function bodies (= EWRAM_DATA static / IWRAM_DATA
    // static from the C source, which are NOT extracted by the transpiler).
    // Algorithm: scan all the bodies for `ident = ...;` and `(ident)` and
    // detects the names that are not:
    //   - neither an import (top-level `import { X } from`)
    //   - nor a local export (top-level `export function/const X`)
    //   - nor a TS keyword / global (NULL, TRUE, FALSE, gMain, etc.)
    // For each missing ident, prepend `let <ident>: any = null;` at the start
    // of the file (= after the imports). These vars become file-scope locals
    // initialised to null. Lossy but allows the PARSE + execution without
    // ReferenceError.
    {
      // Detect imported names (from `import { X } from`).
      const importedNames = new Set();
      for (const m of s.matchAll(/^import\s*(?:type\s*)?\{([^}]+)\}\s*from/gm)) {
        for (const sym of m[1].split(',')) {
          const name = sym.trim().split(/\s+as\s+/)[0].trim();
          if (name) importedNames.add(name);
        }
      }
      // Detect locally declared (export const, export function, let, const).
      const localNames = new Set();
      for (const m of s.matchAll(/^(?:export\s+)?(?:const|function|let|var)\s+(\w+)/gm)) {
        localNames.add(m[1]);
      }
      // Pre-known global names (= our runtime exposes these symbols via
      // gba-global-scope.ts or decomp-globals.ts). The undefined-but-provided-
      // by-runtime must NOT be re-declared.
      const KNOWN_GLOBALS = new Set([
        'NULL', 'TRUE', 'FALSE', 'undefined', 'null', 'true', 'false',
        'globalThis', 'window', 'console', 'document',
        'Math', 'Number', 'String', 'Boolean', 'Object', 'Array', 'Error',
        'Promise', 'Date', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'isFinite',
        'Symbol', 'Map', 'Set', 'WeakMap', 'WeakSet',
        // Decomp + runtime
        'gMain', 'gTasks', 'gSprites', 'gPaletteFade', 'gPlttBufferFaded',
        'gPlttBufferUnfaded', 'gSaveBlock1Ptr', 'gSaveBlock2Ptr',
        'gObjectEvents', 'gPlayerAvatar', 'gFieldEffectArguments',
        'gBattleStruct', 'gBattleMons', 'gBattlerAttacker', 'gBattlerTarget',
        'gActiveBattler', 'gBattlersCount', 'gBattleTypeFlags',
        'gBattleCommunication', 'gBattleBufferB', 'gBattleBufferA',
        'gChosenActionByBattler', 'gChosenMoveByBattler', 'gDisableStructs',
        'gProtectStructs', 'gBattleScripting', 'gMoveResultFlags',
        'gHitMarker', 'gRngValue', 'gLastUsedItem', 'gLastUsedAbility',
        'gBitTable', 'gStatuses3', 'gSelectionBattleScripts', 'gBattlescriptCurrInstr',
        'gSpecialVar_Result', 'gSpecialVar_LastTalked', 'gSpecialVar_Facing',
        'gMonSpritesGfxPtr', 'gContestPaintingMonPalette', 'gContestPaintingWinner',
        'gContestMonPixels', 'gMonFrontPicTable', 'gMonBackPicTable',
        'gEnemyParty', 'gPlayerParty', 'gWildMonHeaders',
        'gFieldCallback', 'gFieldCallback2', 'gWirelessCommType',
        // Hardware regs
        'REG_DISPCNT', 'REG_DISPSTAT', 'REG_VCOUNT',
        'REG_BG0CNT', 'REG_BG1CNT', 'REG_BG2CNT', 'REG_BG3CNT',
        'REG_BG0HOFS', 'REG_BG0VOFS', 'REG_BG1HOFS', 'REG_BG1VOFS',
        'REG_BG2HOFS', 'REG_BG2VOFS', 'REG_BG3HOFS', 'REG_BG3VOFS',
        'REG_WIN0H', 'REG_WIN1H', 'REG_WIN0V', 'REG_WIN1V',
        'REG_WININ', 'REG_WINOUT', 'REG_BLDCNT', 'REG_BLDALPHA', 'REG_BLDY',
        'REG_IME', 'REG_IE', 'REG_IF', 'REG_TM3CNT_H', 'REG_WAITCNT',
        'REG_SIOMLT_SEND', 'REG_SIOMLT_RECV', 'REG_SIODATA32',
        'GPIO_PORT_DATA', 'GPIO_PORT_DIRECTION',
        // Memory helpers
        'MEM_WRITE', 'MEM_OP_ASSIGN', 'MEM_PRE_DEC', 'MEM_PRE_INC',
        // Common helpers
        'memset', 'memcpy', 'strcmp', 'strlen', 'sprintf', 'snprintf',
        'va_arg', 'va_start', 'va_end',
      ]);
      // Function params (= scoped to body, do NOT declare as file-scope).
      // Extract params from `export function X(p1: any, p2: any, ...): any {`.
      const paramNames = new Set();
      for (const m of s.matchAll(/^export\s+function\s+\w+\s*\(([^)]*)\)/gm)) {
        const params = m[1].split(',');
        for (const p of params) {
          const name = p.trim().split(':')[0].trim();
          if (name) paramNames.add(name);
        }
      }
      // Local lets/consts inside function bodies (= scoped).
      // Approximation: all the `let X` or `const X` in the file, whatever
      // the scope. Presence in localNames is enough.
      for (const m of s.matchAll(/\b(?:let|const)\s+(\w+)/g)) {
        localNames.add(m[1]);
      }

      // Find candidates : ONLY bare assignments `^\s+IDENT = ...;` inside
      // bodies. Strict mode requires declaration before assign. READS-only
      // resolves correctly via globalThis fallback (= module scope → global).
      // ⚠️ Do NOT inject on reads-only, otherwise we shadow the exports
      // globalThis.X (= e.g. sOptionMenuBgTemplates exposed by option-menu-impl
      // would end up shadowed by `let sOptionMenuBgTemplates = null` →
      // InitBgsFromTemplates receives null → "templates is not iterable").
      const candidates = new Set();
      // Pattern: assignment LHS at function body indent (= 2+ spaces/tabs).
      // Skip if part of `let X =` / `const X =` etc.
      for (const m of s.matchAll(/^[ \t]{2,}(?!let\s|const\s|var\s|return\s|if\s|else|while\s|for\s|switch\s|case\s|do\s|try\s|throw\s|continue|break|MEM_WRITE|MEM_OP_ASSIGN)([A-Za-z_]\w*)\s*=(?!=)/gm)) {
        candidates.add(m[1]);
      }

      // Filter : remove imports, locals, params, known globals.
      const toDecl = new Set();
      for (const name of candidates) {
        if (importedNames.has(name)) continue;
        if (localNames.has(name)) continue;
        if (paramNames.has(name)) continue;
        if (KNOWN_GLOBALS.has(name)) continue;
        if (/^[A-Z_]+$/.test(name)) continue;  // ALL_CAPS = constant macro, likely defined elsewhere.
        toDecl.add(name);
      }

      if (toDecl.size > 0) {
        // Inject after the last import (or at file start if no imports).
        const declBlock = '\n// ─── AUTO-INJECTED file-scope vars (= EWRAM/IWRAM static C decls) ──\n'
          + Array.from(toDecl).sort().map(n => `let ${n}: any = null;`).join('\n')
          + '\n';
        // Find insertion point : after last `import ... from '...';` or after
        // `// @ts-nocheck` comment if no imports.
        const lastImportMatch = [...s.matchAll(/^import[^\n]+\n/gm)].pop();
        if (lastImportMatch) {
          const insertAt = lastImportMatch.index + lastImportMatch[0].length;
          if (!s.slice(insertAt, insertAt + 200).includes('AUTO-INJECTED file-scope vars')) {
            s = s.slice(0, insertAt) + declBlock + s.slice(insertAt);
          }
        } else {
          // No imports — inject after `// @ts-nocheck` line.
          const tsNocheckMatch = s.match(/\/\/\s*@ts-nocheck\s*\n/);
          if (tsNocheckMatch) {
            const insertAt = tsNocheckMatch.index + tsNocheckMatch[0].length;
            if (!s.slice(insertAt, insertAt + 200).includes('AUTO-INJECTED file-scope vars')) {
              s = s.slice(0, insertAt) + declBlock + s.slice(insertAt);
            }
          }
        }
      }
    }

    if (s !== before) {
      fs.writeFileSync(fp, s, 'utf8');
      totalPatched++;
    }
  }
  console.log(`[post-transpile-patches] [all-auto syntax] ${totalPatched}/${files.length} files patched`);
}

patchAllAutoSyntaxBugs();

// ─── Main menu Mystery Gift/Event/EReader stubs (= unreachable without wireless) ─

function patchMainMenuMysteryStubs() {
  const FILE = path.resolve(SRC_DIR, 'main_menu-callbacks-auto.ts');
  if (!fs.existsSync(FILE)) {
    console.log('[post-transpile-patches] main_menu-callbacks-auto.ts not found, skip');
    return;
  }
  let s = fs.readFileSync(FILE, 'utf8');
  const before = s;

  // PATCH M1 (audit session 83): the 3 actions Mystery Gift/Event/EReader are
  // gated by IsWirelessAdapterConnected (= always false for us, web has no
  // wireless adapter) + IsMysteryGiftEnabled (= same). So these transitions
  // are dead code that cannot be reached in the normal flow.
  // For 1:1 decomp + safe runtime: replace the TODOs with a console.warn
  // explicit (= no scene transition). If someone triggers these actions
  // (via a dev tool), they will see a warning instead of a silent fail.
  const mysteryReplacements = [
    {
      from: '/* TODO scene transition: SetMainCallback2(CB2_InitMysteryGift) */;',
      to: "console.warn('[main_menu] Mystery Gift unreachable (no wireless adapter in web build)');",
    },
    {
      from: '/* TODO scene transition: SetMainCallback2(CB2_InitMysteryEventMenu) */;',
      to: "console.warn('[main_menu] Mystery Events unreachable (no wireless adapter in web build)');",
    },
    {
      from: '/* TODO scene transition: SetMainCallback2(CB2_InitEReader) */;',
      to: "console.warn('[main_menu] EReader unreachable (no e-Reader cartridge in web build)');",
    },
  ];
  for (const { from, to } of mysteryReplacements) {
    if (s.includes(from)) {
      s = s.replace(from, `// ✅ FIX session 83 audit: action gated by IsWirelessAdapterConnected(false).\n                  ${to}`);
    }
  }

  // PATCH M2 (audit session 83): remove 2× console.log debug noise in
  // CB2_MainMenu + CB2_InitMainMenu (= pure 1:1 decomp, the decomp does not have
  // these logs). The transpiler had left them in as debug.
  s = s.replace(
    /\s*if \(rt\.gIntroFrameCounter % 60 === 0\) \{\s*\n\s*console\.log\('\[CB2_MainMenu\][^\n]+\);\s*\n\s*\}/,
    '',
  );
  s = s.replace(
    /\s*console\.log\('\[CB2_InitMainMenu\] called'\);\s*\n/,
    '\n  ',
  );

  // PATCH M3 (Phase E): CB2_NewGameBirchSpeech_ReturnFromNamingScreen uses
  // `task.data[X]` but `task` does not exist in the CB2 scope (= bug of the
  // transpiler, analogous to PATCH O1 for option_menu). Fix: extract task via
  // helper `_gt(rt, taskId)` after CreateTask.
  if (s.includes(`taskId = rt.CreateTask((t) => Task_NewGameBirchSpeech_ReturnFromNamingScreenShowTextbox(t, rt), 0);\n      task.data[7] = 5;`)) {
    s = s.replace(
      `taskId = rt.CreateTask((t) => Task_NewGameBirchSpeech_ReturnFromNamingScreenShowTextbox(t, rt), 0);\n      task.data[7] = 5;`,
      `taskId = rt.CreateTask((t) => Task_NewGameBirchSpeech_ReturnFromNamingScreenShowTextbox(t, rt), 0);\n      // ✅ FIX session Phase E: \`task\` undefined in CB2 scope → use _gt helper (analogous to PATCH O1).\n      const task = _gt(rt, taskId);\n      task.data[7] = 5;`,
    );
  }

  if (s !== before) {
    fs.writeFileSync(FILE, s, 'utf8');
    console.log('[post-transpile-patches] main_menu-callbacks-auto.ts mystery stubs patched');
  } else {
    console.log('[post-transpile-patches] main_menu-callbacks-auto.ts mystery stubs already patched (idempotent skip)');
  }
}

patchMainMenuMysteryStubs();

// ─── Generic patches (= applied to ALL the *-callbacks-auto.ts) ─────────
//
// Architecture observation #1 (audit session 83): the transpiler pattern
// `/* TODO scene transition: SetMainCallback2(X) */;` and
// `/* noop SetVBlankCallback */;` appear in 73 auto files. Rather than
// duplicating a patch function per file, we factor the generic one here.
//
// The 3 specific functions (intro/title_screen/option_menu) above
// patch the special cases FIRST, then the generic one sweeps the rest.
// Idempotent: the searched patterns (`/* TODO */`, `/* noop */`) have
// disappeared after replacement, so re-run is safe.

/**
 * Apply generic patches that work on any *-callbacks-auto.ts file.
 * @param {string} content
 * @returns {{ content: string, changed: boolean, notes: string[] }}
 */
function applyGenericPatches(content) {
  let s = content;
  const notes = [];
  const before = s;

  // Extract import names to know which CB2_* are resolvable in this file.
  // Avoid runtime ReferenceError on unimplemented scenes by only patching
  // when the target is in scope (= imported, declared local, or in a known
  // safe-globals list like `gMain.savedCallback`).
  const importedSymbols = new Set();
  for (const match of s.matchAll(/import\s*(?:type\s*)?\{([^}]+)\}\s*from/g)) {
    for (const sym of match[1].split(',')) {
      const name = sym.trim().split(/\s+as\s+/)[0].trim();
      if (name) importedSymbols.add(name);
    }
  }
  // Local exports (`export const X`) also callable from the file.
  for (const match of s.matchAll(/export\s+(?:const|function)\s+(\w+)/g)) {
    importedSymbols.add(match[1]);
  }

  function isResolvable(target) {
    target = target.trim();
    // Always resolvable : property access on globals (gMain.X, etc.).
    if (target.startsWith('gMain.') || target.startsWith('gMain?.')) return true;
    // Identifier — check imports/exports.
    if (/^\w+$/.test(target)) return importedSymbols.has(target);
    return false;  // Complex expression — safer to skip.
  }

  // ─── G1 : /* TODO scene transition: SetMainCallback2(X) */; → rt.SetMainCallback2(X) ─
  let g1Patched = 0, g1Skipped = 0;
  s = s.replace(
    /\/\* TODO scene transition: SetMainCallback2\(([^)]+)\) \*\/;/g,
    (match, target) => {
      if (!isResolvable(target)) {
        g1Skipped++;
        return match;  // Leave TODO — target not in scope.
      }
      g1Patched++;
      // gMain.savedCallback may be null → ?? null fallback.
      if (target.includes('savedCallback')) {
        return `rt.SetMainCallback2(${target} ?? null);`;
      }
      return `rt.SetMainCallback2(${target});`;
    },
  );
  if (g1Patched) notes.push(`G1 SetMainCallback2 ×${g1Patched}`);
  if (g1Skipped) notes.push(`G1 skipped ×${g1Skipped} (target not imported)`);

  // ─── G4 : sprite.affineAnims = X → sprite.affineAnimsTableName = X ──────
  // Our DecompSprite struct uses `affineAnimsTableName` (= string lookup
  // in SPRITE_AFFINE_ANIM_TABLES) instead of the decomp's C-pointer `affineAnims`.
  // The transpiler generates `affineAnims = ...` → we rename it to match our struct.
  let g4Patched = 0;
  s = s.replace(/(\b_gs\(rt, [^)]+\)|\bsprite|\b\w+)\.affineAnims = /g, (m, prefix) => {
    g4Patched++;
    return `${prefix}.affineAnimsTableName = `;
  });
  if (g4Patched) notes.push(`G4 affineAnimsTableName ×${g4Patched}`);

  // ─── G2 : /* noop SetVBlankCallback */; → rt.SetVBlankCallback(VBlankCB) ──
  // Our runtime drives TransferPlttBuffer automatically if vblankCallback is non-null.
  // The decomp sets `SetVBlankCallback(VBlankCB)` at the end of an init to
  // re-enable the transfer. We follow this behaviour by default.
  // Specific case (= disable VBlankCB during init to avoid a flash) handled
  // by the scene-specific patches (cf. PATCH O6 option_menu) BEFORE this generic one.
  let g2Patched = 0;
  s = s.replace(/\/\* noop SetVBlankCallback \*\/;/g, () => {
    g2Patched++;
    return 'rt.SetVBlankCallback(VBlankCB);';
  });
  if (g2Patched) notes.push(`G2 SetVBlankCallback(VBlankCB) ×${g2Patched}`);

  // ─── G3: Inject `const VBlankCB` no-op if referenced but not defined ─────
  // Our runtime does TransferPlttBuffer automatically, so the scene-side VBlankCB
  // is essentially a no-op (= its non-null presence is enough to enable the transfer).
  if (s.includes('rt.SetVBlankCallback(VBlankCB)') &&
      !/(?:^|\n)(?:export\s+)?const\s+VBlankCB[\s:=]/.test(s) &&
      !importedSymbols.has('VBlankCB')) {
    s = s.trimEnd() + `

/** ⚠️ Generic patch (post-transpile-patches.mjs) — VBlankCB no-op.
 *  Our runtime calls TransferPlttBuffer automatically if vblankCallback is non-null,
 *  so the scene-side VBlankCB is essentially a "transfer ON" marker. */
const VBlankCB: () => void = () => { /* no-op */ };
`;
    notes.push('G3 added VBlankCB no-op');
  }

  return { content: s, changed: s !== before, notes };
}

function patchAllAutoFilesGeneric() {
  const files = fs.readdirSync(SRC_DIR).filter(f => f.endsWith('-callbacks-auto.ts'));
  let totalPatched = 0;
  for (const fname of files) {
    const filePath = path.resolve(SRC_DIR, fname);
    const before = fs.readFileSync(filePath, 'utf8');
    const { content: after, changed, notes } = applyGenericPatches(before);
    if (changed) {
      fs.writeFileSync(filePath, after, 'utf8');
      totalPatched++;
      console.log(`[post-transpile-patches] [generic] ${fname} : ${notes.join(', ')}`);
    }
  }
  console.log(`[post-transpile-patches] [generic] ${totalPatched}/${files.length} auto files patched`);
}

patchAllAutoFilesGeneric();

console.log('[post-transpile-patches] done');

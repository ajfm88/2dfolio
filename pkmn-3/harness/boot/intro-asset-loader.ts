/**
 * intro-asset-loader.ts — async preload of the assets used by the intro Tasks.
 *
 * Task_Scene1_Load (transcribed 1:1 from the decomp) calls `LZ77UnCompVram(sIntro1Bg_Gfx, ...)`
 * SYNCHRONOUSLY. Our engine = data in PNGs/binaries fetched async.
 * Solution: preload everything BEFORE posting the Task → cache populated → helpers
 * lookup-cache + write sync.
 *
 * Mapping symbol → URL via GFX_SOURCES (local const below, formerly intro-data.ts, now dissolved).
 *
 * 1:1 decomp src/intro.c — `static const u32 sIntro1Bg_Gfx[] = INCGFX_U32(...)`
 * = ROM data decompressible at runtime via LZ77UnCompVram.
 */
import { assetCache } from '../runtime/decomp-globals';
import { loadIndexedPng, loadIndexedPngStrict, loadTilemapBin, loadAffineTilemapBin, loadGbaPal } from '../gba/png-loader';

/** Decomp INCGFX symbol mapping → path/ext/type. Relocated from intro-data.ts (dissolved 2026-06-30
 *  — auto-generated metadata of which only GFX_SOURCES was consumed; here = the harness asset glue).
 *  1:1 decomp src/intro.c `static const u32 sIntroX_Gfx[] = INCGFX_U32(...)` (ROM data). */
const GFX_SOURCES: Record<string, { path: string; ext: string; type: string }> = {
  'sIntroDrops_Pal': { path: 'graphics/intro/scene_1/drops.pal', ext: '.gbapal', type: 'u16' },
  'sIntroLogo_Pal': { path: 'graphics/intro/scene_1/logo.pal', ext: '.gbapal', type: 'u16' },
  'sIntroDropsLogo_Gfx': { path: 'graphics/intro/scene_1/drops_logo.png', ext: '.4bpp.lz', type: 'u32' },
  'sIntro1Bg_Pal': { path: 'graphics/intro/scene_1/bg.png', ext: '.gbapal', type: 'u16' },
  'sIntro1Bg0_Tilemap': { path: 'graphics/intro/scene_1/bg0_map.bin', ext: '.lz', type: 'u32' },
  'sIntro1Bg1_Tilemap': { path: 'graphics/intro/scene_1/bg1_map.bin', ext: '.lz', type: 'u32' },
  'sIntro1Bg2_Tilemap': { path: 'graphics/intro/scene_1/bg2_map.bin', ext: '.lz', type: 'u32' },
  'sIntro1Bg3_Tilemap': { path: 'graphics/intro/scene_1/bg3_map.bin', ext: '.lz', type: 'u32' },
  'sIntro1Bg_Gfx': { path: 'graphics/intro/scene_1/bg.png', ext: '.4bpp.lz', type: 'u32' },
  'sIntroPokeball_Pal': { path: 'graphics/intro/scene_3/pokeball.png', ext: '.gbapal', type: 'u16' },
  'sIntroPokeball_Tilemap': { path: 'graphics/intro/scene_3/pokeball_map.bin', ext: '.lz', type: 'u32' },
  'sIntroPokeball_Gfx': { path: 'graphics/intro/scene_3/pokeball.png', ext: '.8bpp.lz', type: 'u32' },
  'sIntroStreaks_Pal': { path: 'graphics/intro/scene_3/streaks.png', ext: '.gbapal', type: 'u16' },
  'sIntroStreaks_Gfx': { path: 'graphics/intro/scene_3/streaks.png', ext: '.4bpp.lz', type: 'u32' },
  'sIntroStreaks_Tilemap': { path: 'graphics/intro/scene_3/streaks_map.bin', ext: '.lz', type: 'u32' },
  'sIntroRayquzaOrb_Pal': { path: 'graphics/intro/scene_3/rayquaza_orb.pal', ext: '.gbapal', type: 'u16' },
  'sIntroMisc_Pal': { path: 'graphics/intro/scene_3/misc.pal', ext: '.gbapal', type: 'u16' },
  'sIntroMisc_Gfx': { path: 'graphics/intro/scene_3/misc.png', ext: '.4bpp.lz', type: 'u32' },
  'sIntroFlygonSilhouette_Pal': { path: 'graphics/intro/scene_1/flygon.png', ext: '.gbapal', type: 'u16' },
  'sIntroLati_Gfx': { path: 'graphics/intro/scene_1/lati.png', ext: '.4bpp.lz', type: 'u32' },
};

/** Loads a .4bpp.bin or .8bpp.bin pre-extracted via scripts/extract-png-indexed-tiles.mjs.
 *  These files parse the PNG IDAT directly → they preserve the original palette
 *  indices even when the PLTE has duplicate colors (= the Rayquaza case:
 *  marking idx 15 vs body idx 11 which have the same RGB(0,74,98)).
 *  Transparent fallback if the .bin is not found: load the PNG normally. */
async function loadTileBin(url: string, bpp: 4 | 8, fallbackPng?: string): Promise<Uint8Array> {
  const binUrl = url.replace(/\.png$/, `.${bpp}bpp.bin`);
  try {
    const resp = await fetch(binUrl);
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      return new Uint8Array(buf);
    }
  } catch {/* fall through */}
  // PNG fallback via canvas (loses the duplicate-color indices but better than nothing)
  console.warn(`[intro-asset-loader] no ${binUrl}, fallback PNG canvas extraction`);
  const png = bpp === 4
    ? await loadIndexedPngStrict(fallbackPng ?? url, 4)
    : await loadIndexedPngStrict(fallbackPng ?? url, 8);
  return png.charData;
}

/** Loads a 4bpp PNG while preserving the palette indices of the embedded PLTE.
 *  To use for sprites/BGs that share a master palette (title screen,
 *  intro scenes) instead of `loadIndexedPng`, which remaps "first insert wins". */
async function loadIndexedPngPreserveIndices(url: string): Promise<{ charData: Uint8Array; palette: Uint16Array }> {
  return loadIndexedPngStrict(url, 4);
}

/** Preloads the ball opening sparks (= AnimateBallOpenParticles,
 *  1:1 sBallParticleSpriteSheets[BALL_POKE] = gBattleAnimSpriteGfx_Particles).
 *  Idempotent. Called by the Birch preload AND by battle-flow LOAD_ASSETS — otherwise,
 *  when starting a battle without going through the Birch intro (= dev / loaded save),
 *  the asset is never cached → `not in cache` warning + no sparks/flash. */
let _ballParticlesPreloaded = false;
export async function ensureBallParticlesLoaded(): Promise<void> {
  if (_ballParticlesPreloaded) return;
  // ⚠ gate on ALL the keys (lesson from ensureBallGfxLoaded: a key set by another
  // path → early-return → the others never loaded).
  if (assetCache.has('gBattleAnimSpriteGfx_Particles') && assetCache.has('gBattleAnimSpritePal_Particles')
      && assetCache.has('gBattleAnimSpritePal_CircleImpact')) {
    _ballParticlesPreloaded = true;
    return;
  }
  try {
    const particlesGfx = await loadTileBin('/decomp/em/battle_anims/particles.png', 4);
    assetCache.set('gBattleAnimSpriteGfx_Particles', particlesGfx);
    const particlesPal = await loadIndexedPngStrict('/decomp/em/battle_anims/particles.png', 4);
    assetCache.set('gBattleAnimSpritePal_Particles', particlesPal.palette);
    // 1:1 decomp battle_anim_throw.c:159 sBallParticlePalettes[*]: the palette of the
    // sparks is gBattleAnimSpritePal_CircleImpact (NOT the one of the particles PNG —
    // that one stays for the Birch/OW path of pokeball-effects).
    assetCache.set('gBattleAnimSpritePal_CircleImpact',
      await loadGbaPal('/decomp/em/battle_anims/sprites/circle_impact.gbapal'));
    _ballParticlesPreloaded = true;
  } catch (e) {
    console.warn('[intro-asset-loader] Ball particles load failed:', e);
  }
}

/** Preloads the Poke Ball gfx (= gBallGfx_Poke / gBallPal_Poke / gOpenPokeballGfx,
 *  pokeball.c:62/78) into assetCache → LoadBallGfx (pokeball.ts) does a lookup-cache +
 *  SYNC LoadSpriteSheet (1:1 the data is in ROM). Modeled on ensureBallParticlesLoaded;
 *  called at the same sites (Birch preload + battle LOAD_ASSETS). Only BALL_POKE (the
 *  other ball types = debt: assets not extracted). */
let _ballGfxPreloaded = false;
export async function ensureBallGfxLoaded(): Promise<void> {
  if (_ballGfxPreloaded) return;
  // The gate ALSO checks a key of the 11 other balls (otherwise: the 3 poke keys
  // set by another path -> early-return -> Master/Ultra/... never
  // loaded -> garbage tiles with the right palette, A/B user 2026-06-10).
  if (assetCache.has('gBallGfx_Poke') && assetCache.has('gBallPal_Poke') && assetCache.has('gOpenPokeballGfx')
      && assetCache.has('gBallGfx_Master')) {
    _ballGfxPreloaded = true;
    return;
  }
  try {
    assetCache.set('gBallGfx_Poke', await loadTileBin('/decomp/em/balls/poke.png', 4));   // poke.4bpp.bin (384B = 12 tiles, 3 frames)
    assetCache.set('gOpenPokeballGfx', await loadTileBin('/decomp/em/balls/open.png', 4)); // open.4bpp.bin (128B = 4 tiles, open frame)
    assetCache.set('gBallPal_Poke', await loadGbaPal('/decomp/em/balls/poke.gbapal'));     // poke.gbapal (16 colors)
    // The 11 OTHER balls (their own gfx + palette — user fix "the ball has neither
    // color nor shape": only the Poke was preloaded, Master/Ultra/... =
    // tile 0 + black palette). Extracted 2026-06-10 (PLTE->gbapal).
    const others: Array<[string, string]> = [
      ['Great', 'great'], ['Safari', 'safari'], ['Ultra', 'ultra'],
      ['Master', 'master'], ['Net', 'net'], ['Dive', 'dive'],
      ['Nest', 'nest'], ['Repeat', 'repeat'], ['Timer', 'timer'],
      ['Luxury', 'luxury'], ['Premier', 'premier'],
    ];
    await Promise.all(others.map(async ([sym, file]) => {
      assetCache.set('gBallGfx_' + sym, await loadTileBin('/decomp/em/balls/' + file + '.png', 4));
      assetCache.set('gBallPal_' + sym, await loadGbaPal('/decomp/em/balls/' + file + '.gbapal'));
    }));
    _ballGfxPreloaded = true;
  } catch (e) {
    console.warn('[intro-asset-loader] Ball gfx load failed:', e);
  }
}

/** Converts a GFX_SOURCES path "graphics/intro/scene_1/bg.pal" → public URL. */
function urlFor(decompPath: string): string {
  return '/decomp/em/' + decompPath.replace(/^graphics\//, '');
}

/** Loads an asset from GFX_SOURCES + populates the cache.
 *  The asset type (palette/tilemap/charData) is determined by the extension:
 *    - .gbapal → loadGbaPal → Uint16Array (16 colors RGB15)
 *    - .lz (tilemap) → loadTilemapBin → Uint16Array (tile indices)
 *    - .lz (charData) → loadIndexedPng → Uint8Array (4bpp tile data)
 *
 *  Symbol → cache key directly (= as the decomp accesses it via symbol). */
async function loadSymbol(symbol: string, source: { path: string; ext: string; type: string }): Promise<void> {
  const url = urlFor(source.path);
  if (source.ext === '.gbapal') {
    // If path is .png: extract the PLTE of the PNG (= embedded palette).
    // 1:1 decomp INCGFX_U16(png, ".gbapal") = reads PLTE directly (= 16 or 256 entries).
    // loadIndexedPngStrict uses the FULL PLTE chunk (vs loadIndexedPng which dedups
    // the unique colors observed in the pixels — wrong for the Pokemon
    // sprites/BG that have a 256-color PLTE but do not all use them).
    if (source.path.endsWith('.png')) {
      try {
        // 8bpp PNGs (Pokeball/Groudon/Kyogre) → preserve the full 256-color PLTE
        const png = await loadIndexedPngStrict(url, 8);
        assetCache.set(symbol, png.palette);
      } catch {
        // 4bpp fallback (most other PNGs)
        try {
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(symbol, png.palette);
        } catch {
          // Final fallback: canvas-based (= remap indices, may be wrong)
          const png = await loadIndexedPng(url);
          assetCache.set(symbol, png.palette);
        }
      }
    } else {
      const pal = await loadGbaPal(url);
      assetCache.set(symbol, pal);
    }
  } else if (source.path.endsWith('.bin')) {
    // Raw u16 tilemap (already decompressed by our extractor)
    const tilemap = await loadTilemapBin(url);
    assetCache.set(symbol, tilemap);
  } else if (source.ext.includes('.4bpp.lz') || source.ext.includes('.4bpp')) {
    // 4bpp char data via .4bpp.bin directly (preserves the original indices).
    const charData = await loadTileBin(url, 4);
    assetCache.set(symbol, charData);
    // If the matching _Pal symbol is not in the cache, extract it via PNG canvas
    const palSymbol = symbol.endsWith('_Gfx') ? symbol.replace(/_Gfx$/, '_Pal') : null;
    if (palSymbol && !assetCache.has(palSymbol) && !(palSymbol in GFX_SOURCES)) {
      const png = await loadIndexedPngStrict(url, 4);
      assetCache.set(palSymbol, png.palette);
    }
  } else if (source.ext.includes('.8bpp')) {
    // 8bpp char data via .8bpp.bin directly
    const charData = await loadTileBin(url, 8);
    assetCache.set(symbol, charData);
  } else {
    console.warn(`[intro-asset-loader] unknown ext for ${symbol}: ${source.ext}`);
  }
}

/** Preloads all the assets needed by the Scene 1 + copyright Tasks.
 *  Hardcoded list here (= what Task_Scene1_Load + its subtasks use).
 *  To be completed as new Tasks consume new assets. */
export async function preloadScene1Assets(): Promise<void> {
  const scene1Symbols = [
    // Copyright screen (boot)
    'gIntroCopyright_Gfx',
    'gIntroCopyright_Tilemap',
    'gIntroCopyright_Pal',
    // BG layers (Task_Scene1_Load LZ77UnCompVram + LoadPalette)
    'sIntro1Bg_Gfx',
    'sIntro1Bg_Pal',
    'sIntro1Bg0_Tilemap',
    'sIntro1Bg1_Tilemap',
    'sIntro1Bg2_Tilemap',
    'sIntro1Bg3_Tilemap',
    // Sprite sheets + palettes (Task_Scene1_Load via LoadCompressedSpriteSheet/Palettes)
    'sIntroDropsLogo_Gfx',
    'sIntroDrops_Pal',
    'sIntroLogo_Pal',
    // Flygon silhouette (appears at TIMER_FLYGON_SILHOUETTE_APPEAR)
    'sIntroFlygonSilhouette_Pal',
  ];

  await Promise.all(scene1Symbols.map(async (sym) => {
    const src = (GFX_SOURCES as Record<string, { path: string; ext: string; type: string }>)[sym];
    if (!src) {
      console.warn(`[intro-asset-loader] symbol ${sym} not in GFX_SOURCES`);
      return;
    }
    try {
      await loadSymbol(sym, src);
    } catch (e) {
      console.error(`[intro-asset-loader] failed to load ${sym}:`, e);
    }
  }));

  // Also loads the g-prefixed extras (Sparkle, Lightning, Flygon Scene 2,
  // text fade palette) that are not in GFX_SOURCES (= externs graphics.c).
  await loadGPrefixedExtras();

  // Copyright screen assets (not in GFX_SOURCES — direct from public/)
  // gIntroCopyright_Gfx = 'png-strict-4bpp' (loadIndexedPngStrict) and NOT 'png' (loadIndexedPng):
  // copyright.png has a 16-color PLTE (idx 0-5 black, gray ramp 6→15, WHITE at idx 15). The STRICT
  // extraction preserves the ORIGINAL PLTE indices (text = idx 15) and sets the palette = the 16 colors
  // (idx 15 = white). loadIndexedPng on the contrary REMAPPED the 5 unique colors (text = idx 2) → 5-color
  // palette inconsistent with (a) the generic that reloads gIntroCopyright_Pal in STRICT 16-color
  // (intro-asset-loader.ts ~:795, `palfromgfx`) ⇒ on reboot after THE END the 16-color palette persisted on
  // a remapped gfx (idx 2) → BLACK text; (b) the "THE END" screen (credits.c LoadTheEndScreen) which shares
  // gIntroCopyright_Pal with a gfx (the_end_copyright.4bpp) at indices 9/13/15 = outside the 5 colors.
  // STRICT makes both loaders IDENTICAL (16 colors, idx 15 = white) → copyright white at boot AND on
  // reboot, THE END correct. 1:1 decomp: gIntroCopyright_Pal = INCGFX(copyright.png, ".gbapal") = the PLTE.
  const copyrightAssets: Array<{ symbol: string; url: string; type: 'png' | 'png-strict-4bpp' | 'tilemap' | 'pal' }> = [
    { symbol: 'gIntroCopyright_Gfx', url: '/decomp/em/intro/copyright.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroCopyright_Tilemap', url: '/decomp/em/intro/copyright.bin', type: 'tilemap' },
  ];
  await Promise.all(copyrightAssets.map(async ({ symbol, url, type }) => {
    try {
      if (type === 'png' || type === 'png-strict-4bpp') {
        const png = type === 'png-strict-4bpp'
          ? await loadIndexedPngStrict(url, 4)
          : await loadIndexedPng(url);
        assetCache.set(symbol, png.charData);
        const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
        if (!assetCache.has(palSymbol)) assetCache.set(palSymbol, png.palette);
      } else if (type === 'tilemap') {
        const tm = await loadTilemapBin(url);
        assetCache.set(symbol, tm);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Copyright load failed for ${symbol}:`, e);
    }
  }));

  console.log(`[intro-asset-loader] Scene 1 preload done (${assetCache.size} symbols cached)`);
}

/** Preloads all the assets needed by the Scene 2 Tasks.
 *  1:1 decomp src/intro_credits_graphics.c — BG bike road (grass + trees) +
 *  player sprite sheets (Brendan/May/Bicycle) + Pokémon (Volbeat/Torchic/
 *  Manectric/Flygon).
 *
 *  Note: the Scene 2 paths are NOT in GFX_SOURCES (= intro-data.ts
 *  which only covers src/intro.c). They are hardcoded here for now.
 *  TODO Phase 2: extend the intro-data.ts extractor to intro_credits_graphics.c. */
export async function preloadScene2Assets(): Promise<void> {
  const scene2Assets: Array<{ symbol: string; url: string; type: 'png' | 'png-strict-4bpp' | 'palfile' | 'tilemap' }> = [
    // BG ground
    { symbol: 'sGrass_Gfx', url: '/decomp/em/intro/scene_2/grass.png', type: 'png-strict-4bpp' },
    { symbol: 'sGrass_Tilemap', url: '/decomp/em/intro/scene_2/grass_map.bin', type: 'tilemap' },
    // BG trees (scenery=1)
    { symbol: 'sTrees_Gfx', url: '/decomp/em/intro/scene_2/trees.png', type: 'png-strict-4bpp' },
    { symbol: 'sTrees_Tilemap', url: '/decomp/em/intro/scene_2/trees_map.bin', type: 'tilemap' },
    // Sprite sheets (Brendan/May/Bicycle/Pokémon — for Action 4 Phase 2)
    { symbol: 'gIntroBrendan_Gfx', url: '/decomp/em/intro/scene_2/brendan.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroMay_Gfx', url: '/decomp/em/intro/scene_2/may.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroBicycle_Gfx', url: '/decomp/em/intro/scene_2/bicycle.png', type: 'png-strict-4bpp' },
    { symbol: 'sBicycle_Gfx', url: '/decomp/em/intro/scene_2/bicycle.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroFlygon_Gfx', url: '/decomp/em/intro/scene_2/flygon.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroVolbeat_Gfx', url: '/decomp/em/intro/scene_2/volbeat.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroTorchic_Gfx', url: '/decomp/em/intro/scene_2/torchic.png', type: 'png-strict-4bpp' },
    { symbol: 'gIntroManectric_Gfx', url: '/decomp/em/intro/scene_2/manectric.png', type: 'png-strict-4bpp' },
    // Palettes player (Brendan/May)
    { symbol: 'gIntroPlayer_Pal', url: '/decomp/em/intro/scene_2/player.pal', type: 'palfile' },
  ];

  await Promise.all(scene2Assets.map(async ({ symbol, url, type }) => {
    try {
      if (type === 'png-strict-4bpp') {
        // .4bpp.bin directly (preserves the original indices)
        const charData = await loadTileBin(url, 4);
        assetCache.set(symbol, charData);
        const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
        if (palSymbol !== symbol && !assetCache.has(palSymbol)) {
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'png') {
        const png = await loadIndexedPng(url);
        assetCache.set(symbol, png.charData);
        const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
        if (palSymbol !== symbol && !assetCache.has(palSymbol)) {
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'tilemap') {
        const tilemap = await loadTilemapBin(url);
        assetCache.set(symbol, tilemap);
      } else if (type === 'palfile') {
        const pal = await loadGbaPal(url);
        assetCache.set(symbol, pal);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Scene 2 load failed for ${symbol}:`, e);
    }
  }));
  console.log(`[intro-asset-loader] Scene 2 preload done (${assetCache.size} symbols total cached)`);
}

/** Preloads all the Scene 3 assets (Pokeball spin + Groudon/Kyogre/Rayquaza).
 *  Loads from GFX_SOURCES (which contains the Scene 3 paths). */
export async function preloadScene3Assets(): Promise<void> {
  const scene3Symbols = [
    'sIntroPokeball_Pal', 'sIntroPokeball_Tilemap', 'sIntroPokeball_Gfx',
    'sIntroStreaks_Pal', 'sIntroStreaks_Gfx', 'sIntroStreaks_Tilemap',
    'sIntroRayquzaOrb_Pal', 'sIntroMisc_Pal', 'sIntroMisc_Gfx',
    'sIntroLati_Gfx',
  ];
  await Promise.all(scene3Symbols.map(async (sym) => {
    const src = (GFX_SOURCES as Record<string, { path: string; ext: string; type: string }>)[sym];
    if (!src) {
      console.warn(`[intro-asset-loader] Scene 3 symbol ${sym} not in GFX_SOURCES`);
      return;
    }
    try {
      await loadSymbol(sym, src);
    } catch (e) {
      console.error(`[intro-asset-loader] Scene 3 load failed for ${sym}:`, e);
    }
  }));
  // The Pokeball Tilemap is an AFFINE tilemap u8 (BG2 affine ScreenSize 1 = 32x32 tiles).
  // loadSymbol loaded it via loadTilemapBin (u16 packed) → wrong format. Reloads
  // via loadAffineTilemapBin (u8 → u16, each expanded as a separate entry).
  try {
    const tm = await loadAffineTilemapBin('/decomp/em/intro/scene_3/pokeball_map.bin');
    assetCache.set('sIntroPokeball_Tilemap', tm);
  } catch (e) {
    console.warn('[intro-asset-loader] sIntroPokeball_Tilemap reload failed:', e);
  }
  // gIntro3Bg_Pal = full 256-color Scene 3 palette (= graphics/intro/scene_3/bg.pal).
  // Used by Task_Scene3_LoadGroudon `CpuCopy16(gIntro3Bg_Pal, gPlttBufferUnfaded, sizeof(gIntro3Bg_Pal))`.
  // The old version loaded misc.pal (16 colors only) → truncated palette.
  // ALSO registered in runtime.extraPalettes so that getExtraPalette() finds it
  // (= used by auto-callbacks via `rt.getExtraPalette("gIntro3Bg_Pal")`).
  try {
    const pal = await loadGbaPal('/decomp/em/intro/scene_3/bg.pal');
    assetCache.set('gIntro3Bg_Pal', pal);
    const { getRuntime } = await import('../runtime/decomp-globals');
    try {
      getRuntime().extraPalettes.set('gIntro3Bg_Pal', pal);
    } catch { /* runtime not yet set, will fall back to assetCache */ }
  } catch (e) {
    console.warn('[intro-asset-loader] gIntro3Bg_Pal not loaded:', e);
  }
  // g-prefixed externs Scene 3 (4bpp PNGs)
  const externs4bpp: Array<{ symbol: string; url: string }> = [
    { symbol: 'gIntroLightning_Gfx', url: '/decomp/em/intro/scene_3/lightning.png' },
    { symbol: 'gIntroBubbles_Gfx', url: '/decomp/em/intro/scene_3/bubbles.png' },
    { symbol: 'gIntroLegendBg_Gfx', url: '/decomp/em/intro/scene_3/legend_bg.png' },
    { symbol: 'gIntroClouds_Gfx', url: '/decomp/em/intro/scene_3/clouds.png' },
    { symbol: 'gIntroRayquaza_Gfx', url: '/decomp/em/intro/scene_3/rayquaza.png' },
    { symbol: 'gIntroRayquazaClouds_Gfx', url: '/decomp/em/intro/scene_3/rayquaza_clouds.png' },
  ];
  await Promise.all(externs4bpp.map(async ({ symbol, url }) => {
    try {
      const charData = await loadTileBin(url, 4);
      assetCache.set(symbol, charData);
      const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
      if (!assetCache.has(palSymbol)) {
        const png = await loadIndexedPngStrict(url, 4);
        assetCache.set(palSymbol, png.palette);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Scene 3 extern ${symbol} failed:`, e);
    }
  }));

  // Scene 3 8bpp PNGs
  const externs8bpp: Array<{ symbol: string; url: string }> = [
    { symbol: 'gIntroGroudon_Gfx', url: '/decomp/em/intro/scene_3/groudon.png' },
    { symbol: 'gIntroKyogre_Gfx', url: '/decomp/em/intro/scene_3/kyogre.png' },
  ];
  await Promise.all(externs8bpp.map(async ({ symbol, url }) => {
    try {
      const charData = await loadTileBin(url, 8);
      assetCache.set(symbol, charData);
      const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
      if (!assetCache.has(palSymbol)) {
        const png = await loadIndexedPngStrict(url, 8);
        assetCache.set(palSymbol, png.palette);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Scene 3 8bpp ${symbol} failed:`, e);
    }
  }));

  // Scene 3 battle anim Rocks (Groudon scene). The decomp uses
  // gBattleAnimPicTable[ANIM_TAG_ROCKS] to fetch the 32x192 sprite sheet
  // (96 tiles 4bpp) with 4 anim frames for the ancient rocks.
  try {
    const rocksGfx = await loadTileBin('/decomp/em/battle_anims/rocks.png', 4);
    assetCache.set('gBattleAnimSpriteGfx_Rocks', rocksGfx);
    const png = await loadIndexedPngStrict('/decomp/em/battle_anims/rocks.png', 4);
    assetCache.set('gBattleAnimSpritePal_Rocks', png.palette);
  } catch (e) {
    console.warn('[intro-asset-loader] rocks.png failed:', e);
  }

  // Scene 3 tilemaps (.bin) — split between text BGs (u16/tile) and affine BGs (u8/tile).
  // 1:1 decomp: `gIntroGroudon_Tilemap` goes to `BG_CHAR_ADDR(3)` (= screenBase 24
  // = mapBase of the affine BG2). `gIntroGroudonBg_Tilemap` goes to BG_SCREEN_ADDR(28)
  // (= text BG1). The names are counter-intuitive! Same for Kyogre.
  const externsTilemapText: Array<{ symbol: string; url: string }> = [
    { symbol: 'gIntroGroudonBg_Tilemap', url: '/decomp/em/intro/scene_3/groudon_bg.bin' },
    { symbol: 'gIntroKyogreBg_Tilemap', url: '/decomp/em/intro/scene_3/kyogre_bg.bin' },
    { symbol: 'gIntroCloudsLeft_Tilemap', url: '/decomp/em/intro/scene_3/clouds_left.bin' },
    { symbol: 'gIntroCloudsRight_Tilemap', url: '/decomp/em/intro/scene_3/clouds_right.bin' },
    { symbol: 'gIntroRayquaza_Tilemap', url: '/decomp/em/intro/scene_3/rayquaza.bin' },
    { symbol: 'gIntroRayquazaClouds_Tilemap', url: '/decomp/em/intro/scene_3/rayquaza_clouds.bin' },
    // gIntroCloudsSun_Tilemap = BG2 TEXT mode (BGCNT_TXT256x256, 16 colors) per
    // intro.c:2347-2351. The file is 2048 bytes = 1024 u16 entries (NOT affine 1024 u8).
    { symbol: 'gIntroCloudsSun_Tilemap', url: '/decomp/em/intro/scene_3/clouds_sun.bin' },
  ];
  // Affine BG tilemaps: 1 byte/tile but our engine expects a Uint16Array → expand u8 → u16.
  const externsTilemapAffine: Array<{ symbol: string; url: string }> = [
    { symbol: 'gIntroGroudon_Tilemap', url: '/decomp/em/intro/scene_3/groudon.bin' },
    { symbol: 'gIntroKyogre_Tilemap', url: '/decomp/em/intro/scene_3/kyogre.bin' },
  ];
  await Promise.all(externsTilemapText.map(async ({ symbol, url }) => {
    try {
      const tm = await loadTilemapBin(url);
      assetCache.set(symbol, tm);
    } catch (e) {
      console.warn(`[intro-asset-loader] Scene 3 tilemap ${symbol} failed:`, e);
    }
  }));
  await Promise.all(externsTilemapAffine.map(async ({ symbol, url }) => {
    try {
      const tm = await loadAffineTilemapBin(url);
      assetCache.set(symbol, tm);
    } catch (e) {
      console.warn(`[intro-asset-loader] Scene 3 affine tilemap ${symbol} failed:`, e);
    }
  }));
  console.log(`[intro-asset-loader] Scene 3 preload done (${assetCache.size} symbols total cached)`);
}

/** Preloads the Title screen assets (Rayquaza + Clouds + Pokemon Logo + Version). */
export async function preloadTitleAssets(): Promise<void> {
  const titleAssets: Array<{ symbol: string; url: string; type: 'png' | 'png-strict-4bpp' | 'png8bpp' | 'tilemap' | 'affinetilemap' | 'pal' }> = [
    { symbol: 'sTitleScreenRayquazaGfx', url: '/decomp/em/boot/title_screen/rayquaza.png', type: 'png-strict-4bpp' },
    { symbol: 'sTitleScreenRayquazaTilemap', url: '/decomp/em/boot/title_screen/rayquaza.bin', type: 'tilemap' },
    { symbol: 'sTitleScreenCloudsGfx', url: '/decomp/em/boot/title_screen/clouds.png', type: 'png-strict-4bpp' },
    { symbol: 'gTitleScreenCloudsTilemap', url: '/decomp/em/boot/title_screen/clouds.bin', type: 'tilemap' },
    // pokemon_logo is 8bpp affine BG (256 colors) — not 4bpp
    { symbol: 'gTitleScreenPokemonLogoGfx', url: '/decomp/em/boot/title_screen/pokemon_logo.png', type: 'png8bpp' },
    // Affine tilemap = 1 byte per tile, must be expanded to u16 for the compositor
    { symbol: 'gTitleScreenPokemonLogoTilemap', url: '/decomp/em/boot/title_screen/pokemon_logo.bin', type: 'affinetilemap' },
    { symbol: 'gTitleScreenBgPalettes', url: '/decomp/em/boot/title_screen/pokemon_logo.pal', type: 'pal' },
    // emerald_version: 8bpp sprite (decomp INCGFX .8bpp.lz, sheet size 4096 bytes)
    { symbol: 'gTitleScreenEmeraldVersionGfx', url: '/decomp/em/boot/title_screen/emerald_version.png', type: 'png8bpp' },
    // press_start : 4bpp sprite sheet
    { symbol: 'gTitleScreenPressStartGfx', url: '/decomp/em/boot/title_screen/press_start.png', type: 'png-strict-4bpp' },
    // logo_shine : 4bpp sprite sheet
    { symbol: 'sTitleScreenLogoShineGfx', url: '/decomp/em/boot/title_screen/logo_shine.png', type: 'png-strict-4bpp' },
    // Main menu palettes (needed when transitioning from title to menu)
    { symbol: 'sMainMenuBgPal', url: '/decomp/em/ui/interface/main_menu_bg.pal', type: 'pal' },
    { symbol: 'sMainMenuTextPal', url: '/decomp/em/ui/interface/main_menu_text.pal', type: 'pal' },
    // Note: the 20 `gTextWindowFrame*_Gfx/Pal` are preloaded by
    // `preloadTextWindowFrames()` (see `gba-text-window.ts`, shared foundation).
    // Used by the main menu + option menu + dialogues.
  ];
  await Promise.all(titleAssets.map(async ({ symbol, url, type }) => {
    try {
      if (type === 'png-strict-4bpp') {
        // .4bpp.bin directly (= IDAT-parse, preserves duplicate-color indices).
        const charData = await loadTileBin(url, 4);
        assetCache.set(symbol, charData);
        // If the _Pal symbol is absent, extract it via PNG canvas for the palette
        const palSymbol = symbol.replace(/Gfx$/, 'Pal');
        if (palSymbol !== symbol && !assetCache.has(palSymbol)) {
          const { loadIndexedPngStrict } = await import('../gba/png-loader');
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'png8bpp') {
        // .8bpp.bin directly
        const charData = await loadTileBin(url, 8);
        assetCache.set(symbol, charData);
        const palSymbol = symbol.replace(/Gfx$/, 'Pal');
        if (palSymbol !== symbol && !assetCache.has(palSymbol)) {
          const { loadIndexedPngStrict } = await import('../gba/png-loader');
          const png = await loadIndexedPngStrict(url, 8);
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'png') {
        // Legacy: PNG via canvas
        const png = await loadIndexedPng(url);
        if (symbol.endsWith('Pal')) {
          assetCache.set(symbol, png.palette);
        } else {
          assetCache.set(symbol, png.charData);
          const palSymbol = symbol.replace(/Gfx$/, 'Pal');
          if (palSymbol !== symbol && !assetCache.has(palSymbol)) assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'tilemap') {
        const tilemap = await loadTilemapBin(url);
        assetCache.set(symbol, tilemap);
      } else if (type === 'affinetilemap') {
        const tilemap = await loadAffineTilemapBin(url);
        assetCache.set(symbol, tilemap);
      } else if (type === 'pal') {
        const pal = await loadGbaPal(url);
        assetCache.set(symbol, pal);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Title load failed for ${symbol}:`, e);
    }
  }));

  // 1:1 decomp graphics.c:1508: gTitleScreenBgPalettes = INCBIN(pokemon_logo.gbapal,
  // rayquaza_and_clouds.gbapal) concatenated. pokemon_logo only uses 14 banks
  // (224 colors), bank 14 comes from the second file (= Rayquaza/Clouds palette).
  // LoadPalette(gTitleScreenBgPalettes, 0, 15 * PLTT_SIZE_4BPP) loads 240 colors:
  // banks 0-13 = logo, bank 14 = Rayquaza/Clouds.
  try {
    const logoPal = await loadGbaPal('/decomp/em/boot/title_screen/pokemon_logo.pal');
    const rcPal = await loadGbaPal('/decomp/em/boot/title_screen/rayquaza_and_clouds.pal');
    const concatPal = new Uint16Array(14 * 16 + rcPal.length);
    concatPal.set(logoPal.subarray(0, 14 * 16), 0);
    concatPal.set(rcPal, 14 * 16);
    assetCache.set('gTitleScreenBgPalettes', concatPal);
  } catch (e) {
    console.warn('[intro-asset-loader] gTitleScreenBgPalettes concat failed:', e);
  }

  console.log(`[intro-asset-loader] Title preload done (${assetCache.size} symbols total cached)`);
}

/** Preloads the Birch Speech assets (= forest scene with Birch + Lotad).
 *  1:1 decomp main_menu.c data section:
 *    - sBirchSpeechShadowGfx (= shadow.png 4bpp)
 *    - sBirchSpeechBgMap (= map.bin tilemap)
 *    - sBirchSpeechBgPals (= bg0.pal + bg1.pal concatenated = 32 colors)
 *    - sBirchSpeechBgGradientPal (= bg2.pal gradient palette)
 *    - sBirchSpeechPlatformBlackPal (= 8 RGB_BLACK colors hardcoded in the decomp)
 *  The raw files are copied from `decomps/pokeemeraude/graphics/birch_speech/`. */
export async function preloadBirchSpeechAssets(): Promise<void> {
  const birchAssets: Array<{ symbol: string; url: string; type: 'png-strict-4bpp' | 'pal' | 'tilemap' }> = [
    // Shadow sprite (= shadow under Birch/Lotad)
    { symbol: 'sBirchSpeechShadowGfx', url: '/decomp/em/birch_speech/shadow.png', type: 'png-strict-4bpp' },
    // BG tilemap (= 30x20 tiles forest scene)
    { symbol: 'sBirchSpeechBgMap', url: '/decomp/em/birch_speech/map.bin', type: 'tilemap' },
    // 3 gradient palettes for the BG (bg0=top, bg1=mid, bg2=gradient anim)
    { symbol: 'sBirchSpeechBgPal_0', url: '/decomp/em/birch_speech/bg0.pal', type: 'pal' },
    { symbol: 'sBirchSpeechBgPal_1', url: '/decomp/em/birch_speech/bg1.pal', type: 'pal' },
    { symbol: 'sBirchSpeechBgGradientPal', url: '/decomp/em/birch_speech/bg2.pal', type: 'pal' },
    // Birch character sprite (4bpp)
    { symbol: 'sBirchSpeechBirchSpriteGfx', url: '/decomp/em/birch_speech/birch.png', type: 'png-strict-4bpp' },
  ];
  await Promise.all(birchAssets.map(async ({ symbol, url, type }) => {
    try {
      if (type === 'png-strict-4bpp') {
        const charData = await loadTileBin(url, 4);
        assetCache.set(symbol, charData);
        const palSymbol = symbol.replace(/Gfx$/, 'Pal');
        if (palSymbol !== symbol && !assetCache.has(palSymbol)) {
          const { loadIndexedPngStrict } = await import('../gba/png-loader');
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'pal') {
        const pal = await loadGbaPal(url);
        assetCache.set(symbol, pal);
      } else if (type === 'tilemap') {
        const tilemap = await loadTilemapBin(url);
        assetCache.set(symbol, tilemap);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Birch speech load failed for ${symbol}:`, e);
    }
  }));

  // 1:1 decomp main_menu.c:258 — sBirchSpeechBgPals = bg0 + bg1 concatenated (= 2 palettes
  // of 16 colors = 32 u16 entries). Our code caches them separately, so we concatenate here.
  const p0 = assetCache.get('sBirchSpeechBgPal_0');
  const p1 = assetCache.get('sBirchSpeechBgPal_1');
  if (p0 instanceof Uint16Array && p1 instanceof Uint16Array) {
    const merged = new Uint16Array(p0.length + p1.length);
    merged.set(p0, 0);
    merged.set(p1, p0.length);
    assetCache.set('sBirchSpeechBgPals', merged);
  }

  // 1:1 decomp main_menu.c:258 — sBirchSpeechPlatformBlackPal = 8x RGB_BLACK.
  // Hardcoded in the decomp (not an asset file), we build it here.
  const platformBlack = new Uint16Array(8).fill(0);
  assetCache.set('sBirchSpeechPlatformBlackPal', platformBlack);

  // 1:1 decomp src/field_effect.c:245 — sNewGameBirch_Gfx + sNewGameBirch_Pal
  // come from the same PNG `graphics/birch_speech/birch.png` (= already loaded as
  // sBirchSpeechBirchSpriteGfx). We register them under the field_effect.c names
  // so that AddNewGameBirchObject (= LoadSpritePalette + CreateSprite) finds
  // them in assetCache.
  const birchGfx = assetCache.get('sBirchSpeechBirchSpriteGfx');
  if (birchGfx) assetCache.set('sNewGameBirch_Gfx', birchGfx);
  // sBirchSpeechBirchSpritePal is extracted via PNG canvas by loadSymbol → we remap it.
  const birchPal = assetCache.get('sBirchSpeechBirchSpritePal');
  if (birchPal) assetCache.set('sNewGameBirch_Pal', birchPal);

  // ─── Trainer front pics: Brendan + May ─────────────────────────────────────
  // 1:1 decomp data/trainer_graphics/front_pic_tables.h:
  //   gTrainerFrontPic_Brendan = INCBIN(.4bpp.lz, "graphics/trainers/front_pics/brendan.png")
  //   gTrainerPalette_Brendan = INCBIN(.gbapal.lz, palette of the PNG)
  // Our engine: .4bpp.bin directly + palette extracted via the PLTE chunk.
  // CreateTrainerSprite(picId, ...) → LoadCompressedSpritePalette + LoadCompressedSpriteSheet
  // for the tags of gTrainerFrontPicTable. We load them under the decomp names.
  const trainerPics: Array<{ symbol: string; url: string }> = [
    { symbol: 'gTrainerFrontPic_Brendan', url: '/decomp/em/trainer_pics/brendan.png' },
    { symbol: 'gTrainerFrontPic_May', url: '/decomp/em/trainer_pics/may.png' },
  ];
  await Promise.all(trainerPics.map(async ({ symbol, url }) => {
    try {
      const charData = await loadTileBin(url, 4);
      assetCache.set(symbol, charData);
      const palSymbol = symbol.replace(/^gTrainerFrontPic_/, 'gTrainerPalette_');
      if (!assetCache.has(palSymbol)) {
        const png = await loadIndexedPngStrict(url, 4);
        assetCache.set(palSymbol, png.palette);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Trainer pic ${symbol} load failed:`, e);
    }
  }));

  // ─── Lotad front pic ───────────────────────────────────────────────────────
  // 1:1 decomp graphics/pokemon/lotad/anim_front.png (= 64×128 = 2 frames:
  // frame 0 idle pose, frame 1 breath/blink pose). Used by
  // DoMonFrontSpriteAnimation idle anim (= LaunchAnimationTaskForFrontSprite
  // toggles between anims that switch the tile region between frame 0 and 1).
  //
  // Session 91 fix: V2 audit reverted to single-frame `front.png` because the
  // PNG canvas fallback was producing garbage tile data when the PLTE chunk
  // had >16 colors. With `anim_front.4bpp.bin` (extracted from PNG IDAT
  // directly via scripts/extract-png-indexed-tiles.mjs), the tile data preserves
  // the canonical palette indices identical to the ROM build artifacts. The .bin
  // file is 4096 bytes = 128 tiles = 2 × 64-tile frames, matching the decomp
  // INCBIN(.4bpp.lz, "graphics/pokemon/lotad/anim_front.png") layout.
  try {
    const lotadGfx = await loadTileBin('/decomp/em/pokemon/lotad/anim_front.png', 4);
    assetCache.set('gMonFrontPic_Lotad', lotadGfx);
    const lotadPal = await loadGbaPal('/decomp/em/pokemon/lotad/normal.pal');
    assetCache.set('gMonPalette_Lotad', lotadPal);
  } catch (e) {
    console.warn('[intro-asset-loader] Lotad pic load failed:', e);
  }

  // ─── Pokeball sprite (= release Lotad in Birch + battle releases) ─────────
  // 1:1 decomp src/data/graphics/pokeballs.h:1 — gBallGfx_Poke + gBallPal_Poke.
  // Sprite = 16x48 (= 12 tiles 4bpp = 384 bytes per gBallSpriteSheets[BALL_POKE].size).
  // 4 anim frames: closed, half-open, opening, fully-open.
  try {
    const pokeballGfx = await loadTileBin('/decomp/em/balls/poke.png', 4);
    assetCache.set('gBallGfx_Poke', pokeballGfx);
    // 1:1 ad-hoc PROVEN (battle-sendout-anim.ts:144-145): the ball palette comes from the
    // .gbapal (poke.gbapal, 16 RGB15 colors), NOT from the PNG PLTE. The PNG path can key the
    // white/a wrong index 0 → BLACK/corrupted ball. Consistent with ensureBallGfxLoaded (l.85).
    assetCache.set('gBallPal_Poke', await loadGbaPal('/decomp/em/balls/poke.gbapal'));
    // 1:1 decomp src/data/graphics/pokeballs.h:37 gOpenPokeballGfx (= open.png 16x16 = 4 tiles).
    // LoadBallGfx (pokeball.c:1326) overwrites the frames 8-11 of poke.png with open.png.
    const openBallGfx = await loadTileBin('/decomp/em/balls/open.png', 4);
    assetCache.set('gOpenPokeballGfx', openBallGfx);
  } catch (e) {
    console.warn('[intro-asset-loader] Pokeball pic load failed:', e);
  }

  // ─── Ball-open particle sparkles (= AnimateBallOpenParticles) ─────────────
  // 1:1 decomp src/battle_anim_throw.c:143 sBallParticleSpriteSheets[BALL_POKE]
  // = gBattleAnimSpriteGfx_Particles. Used by EVERY pokeball release (Birch,
  // battles, eggs, evolutions). Extracted into a reusable function (= also called
  // by battle-flow LOAD_ASSETS for the non-intro battles).
  await ensureBallParticlesLoaded();
  await ensureBallGfxLoaded();

  console.log(`[intro-asset-loader] Birch speech preload done (${assetCache.size} symbols total cached)`);
}

/** Loads the g-prefixed assets (= decomp graphics.c externs, outside GFX_SOURCES). */
async function loadGPrefixedExtras(): Promise<void> {
  const externs: Array<{ symbol: string; url: string; type: 'png' | 'pal' }> = [
    { symbol: 'gIntroSparkle_Gfx', url: '/decomp/em/intro/scene_1/sparkle.png', type: 'png' },
    { symbol: 'gIntroFlygonSilhouette_Gfx', url: '/decomp/em/intro/scene_1/flygon.png', type: 'png' },
    // Text palette for the GAME FREAK letters color cycle (CpuCopy16 in Task_Scene1_Load)
    { symbol: 'gIntroGameFreakTextFade_Pal', url: '/decomp/em/intro/scene_1/text.pal', type: 'pal' },
  ];

  await Promise.all(externs.map(async ({ symbol, url, type }) => {
    try {
      if (type === 'png') {
        const png = await loadIndexedPng(url);
        assetCache.set(symbol, png.charData);
        const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
        if (!assetCache.has(palSymbol)) assetCache.set(palSymbol, png.palette);
      } else {
        const pal = await loadGbaPal(url);
        assetCache.set(symbol, pal);
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] extern ${symbol} failed:`, e);
    }
  }));
}

/** Preloads ALL the assets of the CREDITS sequence (end credits, reached after the
 *  Hall of Fame). 1:1 decomp: credits.c + intro_credits_graphics.c (shared bike scenes) +
 *  starter_choose.c (Pokémon interlude BGs) + graphics.c (THE END screen).
 *
 *  Must be called BEFORE `CB2_StartCreditsSequence`: that one (+ LoadBikeScene /
 *  Task_LoadShowMons / LoadTheEndScreen) does SYNCHRONOUS `LZ77UnCompVram`/`LoadPalette`
 *  calls that look up the assetCache — no possible async gate in the CB2 (FREEZE trap).
 *  Any missing asset → the loader SHOUTS in the console (console.warn/error) WITHOUT freezing. */
export async function preloadCreditsAssets(): Promise<void> {
  type Entry = { symbol: string; url: string; type: 'gfx4' | 'gfx8' | 'pal' | 'tilemap' | 'palfromgfx' };
  const assets: Entry[] = [
    // ── Bike scenes (intro_credits_graphics.c LoadCreditsSceneGraphics) ────────
    // Ground (grass) + morning/sunset/night palette variants.
    { symbol: 'sGrass_Gfx', url: '/decomp/em/intro/scene_2/grass.png', type: 'gfx4' },
    { symbol: 'sGrass_Tilemap', url: '/decomp/em/intro/scene_2/grass_map.bin', type: 'tilemap' },
    { symbol: 'sGrass_Pal', url: '/decomp/em/intro/scene_2/grass.png', type: 'palfromgfx' },
    { symbol: 'sGrassSunset_Pal', url: '/decomp/em/intro/scene_2/grass_sunset.pal', type: 'pal' },
    { symbol: 'sGrassNight_Pal', url: '/decomp/em/intro/scene_2/grass_night.pal', type: 'pal' },
    // Background clouds (SCENE_OCEAN_MORNING / SUNSET).
    { symbol: 'sCloudsBg_Gfx', url: '/decomp/em/intro/scene_2/clouds_bg.png', type: 'gfx4' },
    { symbol: 'sCloudsBg_Tilemap', url: '/decomp/em/intro/scene_2/clouds_bg_map.bin', type: 'tilemap' },
    { symbol: 'sCloudsBg_Pal', url: '/decomp/em/intro/scene_2/clouds_bg.pal', type: 'pal' },
    { symbol: 'sCloudsBgSunset_Pal', url: '/decomp/em/intro/scene_2/clouds_bg_sunset.pal', type: 'pal' },
    // Cloud sprites (OBJ) + sunset variant.
    { symbol: 'sClouds_Gfx', url: '/decomp/em/intro/scene_2/clouds.png', type: 'gfx4' },
    { symbol: 'sClouds_Pal', url: '/decomp/em/intro/scene_2/clouds.gbapal', type: 'pal' },
    { symbol: 'sCloudsSunset_Pal', url: '/decomp/em/intro/scene_2/clouds_sunset.pal', type: 'pal' },
    // Trees (SCENE_FOREST_*).
    { symbol: 'sTrees_Gfx', url: '/decomp/em/intro/scene_2/trees.png', type: 'gfx4' },
    { symbol: 'sTrees_Tilemap', url: '/decomp/em/intro/scene_2/trees_map.bin', type: 'tilemap' },
    { symbol: 'sTreesSunset_Pal', url: '/decomp/em/intro/scene_2/trees_sunset.pal', type: 'pal' },
    { symbol: 'sTreesSmall_Gfx', url: '/decomp/em/intro/scene_2/trees_small.png', type: 'gfx4' },
    { symbol: 'sTreesSmall_Pal', url: '/decomp/em/intro/scene_2/trees_small.png', type: 'palfromgfx' },
    // Houses (SCENE_CITY_NIGHT).
    { symbol: 'sHouses_Gfx', url: '/decomp/em/intro/scene_2/houses.png', type: 'gfx4' },
    { symbol: 'sHouses_Tilemap', url: '/decomp/em/intro/scene_2/houses_map.bin', type: 'tilemap' },
    { symbol: 'sHouses_Pal', url: '/decomp/em/intro/scene_2/houses.pal', type: 'pal' },
    { symbol: 'sHouseSilhouette_Gfx', url: '/decomp/em/intro/scene_2/house_silhouette.png', type: 'gfx4' },
    { symbol: 'sHouseSilhouette_Pal', url: '/decomp/em/intro/scene_2/house_silhouette.png', type: 'palfromgfx' },
    // ── Credits bike sprites (Brendan/May big leaves 0x3800 + rival 0x2000) ─
    { symbol: 'sBrendanCredits_Gfx', url: '/decomp/em/intro/scene_2/brendan_credits.png', type: 'gfx4' },
    { symbol: 'sBrendanCredits_Pal', url: '/decomp/em/intro/scene_2/brendan_credits.png', type: 'palfromgfx' },
    { symbol: 'sMayCredits_Gfx', url: '/decomp/em/intro/scene_2/may_credits.png', type: 'gfx4' },
    { symbol: 'sMayCredits_Pal', url: '/decomp/em/intro/scene_2/may_credits.png', type: 'palfromgfx' },
    { symbol: 'sBicycle_Gfx', url: '/decomp/em/intro/scene_2/bicycle.png', type: 'gfx4' },
    { symbol: 'sLatios_Pal', url: '/decomp/em/intro/scene_2/latios.gbapal', type: 'pal' },
    { symbol: 'sLatias_Pal', url: '/decomp/em/intro/scene_2/latias.gbapal', type: 'pal' },
    // ── Pokémon interludes (Task_LoadShowMons — BG birch bag/grass, starter_choose.c) ─
    { symbol: 'gBirchBagGrass_Gfx', url: '/decomp/em/starter_choose/tiles.png', type: 'gfx4' },
    { symbol: 'gBirchBagGrass_Pal', url: '/decomp/em/starter_choose/tiles.gbapal', type: 'pal' },
    { symbol: 'gBirchGrassTilemap', url: '/decomp/em/starter_choose/birch_grass.bin', type: 'tilemap' },
    // ── THE END screen (credits.c sCreditsCopyrightEnd_Gfx, LoadTheEndScreen) ─
    { symbol: 'sCreditsCopyrightEnd_Gfx', url: '/decomp/em/credits/the_end_copyright.png', type: 'gfx4' },
    { symbol: 'sCredits_Pal', url: '/decomp/em/credits/credits.pal', type: 'pal' },
    // gIntroCopyright_Pal: normally preloaded by preloadScene1Assets (copyright screen);
    // reloaded here (idempotent) for a COLD credits launch (without going through the intro).
    // `palfromgfx` = loadIndexedPngStrict(copyright.png,4).palette = the 16 colors of the PLTE
    // (idx 15 = white), NOW CONSISTENT with preloadScene1Assets which loads gIntroCopyright_Gfx
    // as `png-strict-4bpp` (same ORIGINAL indices) → no more 5-color↔16-color divergence
    // (black copyright bug on reboot). Also serves the THE END screen (LoadTheEndScreen shares this symbol).
    { symbol: 'gIntroCopyright_Pal', url: '/decomp/em/intro/copyright.png', type: 'palfromgfx' },
  ];

  // Symbols that have an EXPLICIT entry in `assets` (dedicated pal/palfromgfx). Otherwise the gfx4
  // handler auto-derives a palette from the PNG's PLTE (≤ 16 colors) — WRONG for a MULTI-BANK BG
  // like sCloudsBg, whose real palette is a 48-color .pal (3 banks 0/1/2).
  // Without this guard, the 16-color auto-derive PREEMPTS the explicit `sCloudsBg_Pal` entry (race +
  // idempotent `has` check) → banks 1 and 2 never loaded → BLACK SKY in the credits bike scene.
  const explicitSymbols = new Set(assets.map((a) => a.symbol));

  await Promise.all(assets.map(async ({ symbol, url, type }) => {
    if (assetCache.has(symbol)) return;  // idempotent (grass/trees/bicycle already cached via Scene 2)
    try {
      if (type === 'gfx4') {
        assetCache.set(symbol, await loadTileBin(url, 4));
        const palSymbol = symbol.replace(/_Gfx$/, '_Pal');
        // Auto-derives the PNG palette ONLY if no explicit _Pal entry (pal/palfromgfx)
        // exists: that one is authoritative (e.g. sCloudsBg_Pal = clouds_bg.pal 48 colors).
        if (palSymbol !== symbol && !explicitSymbols.has(palSymbol) && !assetCache.has(palSymbol)) {
          const png = await loadIndexedPngStrict(url, 4);
          assetCache.set(palSymbol, png.palette);
        }
      } else if (type === 'gfx8') {
        assetCache.set(symbol, await loadTileBin(url, 8));
      } else if (type === 'palfromgfx') {
        const png = await loadIndexedPngStrict(url, 4);
        assetCache.set(symbol, png.palette);
      } else if (type === 'pal') {
        assetCache.set(symbol, await loadGbaPal(url));
      } else if (type === 'tilemap') {
        assetCache.set(symbol, await loadTilemapBin(url));
      }
    } catch (e) {
      console.warn(`[intro-asset-loader] Credits load failed for ${symbol}:`, e);
    }
  }));

  console.log(`[intro-asset-loader] Credits preload done (${assetCache.size} symbols total cached)`);
}

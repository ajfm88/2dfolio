#!/usr/bin/env node
import { decompRoot as getDecompRoot, projectRoot as localProjectRoot } from './lib/decomp-root.cjs';
import { resolve as resolveS2Path } from 'node:path';
const resolveDecomp = (...parts) => resolveS2Path(getDecompRoot(), ...parts);
/**
 * extract-all-tile-bins.mjs
 *
 * Re-extracts all the critical PNGs to .4bpp.bin or .8bpp.bin via direct IDAT
 * parsing (= preserves the original palette indices, no folding via an RGBA canvas).
 *
 * Usage: node scripts/extract-all-tile-bins.mjs
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const SCRIPT = path.resolve('scripts/extract-png-indexed-tiles.mjs');
const PALETTE_SCRIPT = path.resolve('scripts/extract-png-palette.mjs');
const PUBLIC = 'public/decomp/em';
const DECOMP_GRAPHICS = resolveDecomp('graphics');

// Each entry: { src: png path, bpp: 4|8 [, mwidth, mheight, numTiles: gbagfx metatile flags] }
const targets = [
  // Title screen
  { src: `${PUBLIC}/boot/title_screen/rayquaza.png`, bpp: 4 },
  { src: `${PUBLIC}/boot/title_screen/clouds.png`, bpp: 4 },
  { src: `${PUBLIC}/boot/title_screen/pokemon_logo.png`, bpp: 8 },
  // gbagfx metatile flags (pokeemerald src/graphics.c:1513,1515): emerald_version
  // is built with -mwidth 8 -mheight 4, press_start with -mwidth 4 -mheight 1
  // -num_tiles 48 (keep the first 48 tiles).
  { src: `${PUBLIC}/boot/title_screen/emerald_version.png`, bpp: 8, mwidth: 8, mheight: 4 },
  { src: `${PUBLIC}/boot/title_screen/press_start.png`, bpp: 4, mwidth: 4, mheight: 1, numTiles: 48 },
  { src: `${PUBLIC}/boot/title_screen/logo_shine.png`, bpp: 4 },
  // Intro Scene 1
  { src: `${PUBLIC}/intro/scene_1/bg.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_1/drops_logo.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_1/flygon.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_1/sparkle.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_1/lati.png`, bpp: 4 },
  // Intro Scene 2
  { src: `${PUBLIC}/intro/scene_2/bicycle.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/brendan.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/may.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/clouds.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/clouds_bg.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/flygon.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/grass.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/houses.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/house_silhouette.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/manectric.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/torchic.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/trees.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/trees_small.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/volbeat.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/latias.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_2/latios.png`, bpp: 4 },
  // Intro Scene 3
  { src: `${PUBLIC}/intro/scene_3/groudon.png`, bpp: 8 },
  { src: `${PUBLIC}/intro/scene_3/kyogre.png`, bpp: 8 },
  { src: `${PUBLIC}/intro/scene_3/rayquaza.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/rayquaza_clouds.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/lightning.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/clouds.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/bubbles.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/streaks.png`, bpp: 4 },
  { src: `${PUBLIC}/intro/scene_3/pokeball.png`, bpp: 8 },
  { src: `${PUBLIC}/intro/scene_3/misc.png`, bpp: 4 },
  // Birch speech (sBirchSpeechShadowGfx + sBirchSpeechBirchSpriteGfx)
  { src: `${PUBLIC}/birch_speech/shadow.png`, bpp: 4 },
  { src: `${PUBLIC}/birch_speech/birch.png`, bpp: 4 },
  // Trainer front pics (FacilityClassToPicIndex → CreateTrainerSprite)
  { src: `${PUBLIC}/trainer_pics/brendan.png`, bpp: 4 },
  { src: `${PUBLIC}/trainer_pics/may.png`, bpp: 4 },
  // Lotad front pic (NewGameBirchSpeech_CreateLotadSprite via CreateMonPicSprite_Affine)
  { src: `${PUBLIC}/pokemon/lotad/front.png`, bpp: 4 },
  // Dialog box frame tiles (gMessageBox_Gfx + gMessageBox_Pal — used everywhere in the game)
  { src: `${PUBLIC}/text_window/message_box.png`, bpp: 4 },
  // Pokeball release sprite (Birch Lotad release scene + battle pokemon release)
  { src: `${PUBLIC}/balls/poke.png`, bpp: 4 },
  { src: `${PUBLIC}/balls/open.png`, bpp: 4 },
  // Phase 5.1 — ChooseStarter Birch BG (= 32-color palette via 2 sub-palettes,
  // previously blocked the strict loadIndexedPng). bpp:4 + extractPalette:true generates
  // tiles.4bpp.bin + tiles.gbapal for LoadPalette(BG_PLTT_ID(0), 64 bytes).
  { src: `${PUBLIC}/starter_choose/tiles.png`, bpp: 4, extractPalette: true },
  // Session 127 — Bag screen (= BAG option of the start menu). 1:1 decomp item_menu.c:
  //   gBagScreen_Gfx = menu.png 4bpp.lz (53 tiles, 8 colors palette = sub-palette 0)
  //   gBagMaleTiles / gBagFemaleTiles = bag_male/female.png 4bpp.lz (sprite OAM)
  //   select_button + rotating_ball = sprite icons OAM
  // bpp:4 + extractPalette:true → matches the runtime LoadCompressedPalette(...).
  { src: `${PUBLIC}/bag/menu.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/bag/bag_male.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/bag/bag_female.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/bag/select_button.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/bag/rotating_ball.png`, bpp: 4, extractPalette: true },
  // Phase 5.2 trainer card: tiles.png (= card foreground tiles, 192 tiles total)
  //   + badges.png (= 8 badges sheet) — used by BG0 (front.bin) and BG2 (bg.bin).
  { src: `${PUBLIC}/trainer_card/tiles.png`, bpp: 4, extractPalette: false },
  { src: `${PUBLIC}/trainer_card/badges.png`, bpp: 4, extractPalette: true },
  // Phase 5.3 party menu: bg.png (= background tiles with slot frames),
  // hold_icons.png (= 16x16 held item indicators), pokeball.png (= large
  // Poké Ball decoration), pokeball_small.png (= small Poké Ball for CANCEL).
  { src: `${PUBLIC}/party_menu/bg.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/party_menu/hold_icons.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/party_menu/pokeball.png`, bpp: 4, extractPalette: true },
  { src: `${PUBLIC}/party_menu/pokeball_small.png`, bpp: 4, extractPalette: true },
  // ROOT FIX 2026-05-17: these .png files were loaded via loadTileBin without
  // an extracted .4bpp.bin → the Vite dev server returned index.html (SPA fallback)
  // loaded as 4bpp tile data → red/blue garbage (battle textbox, etc.).
  // gBattleTextboxTiles = INCGFX_U32("graphics/battle_interface/textbox.png", ".4bpp.lz")
  { src: `${PUBLIC}/battle_interface/textbox.png`, bpp: 4 },
  // summary_screen/tiles: loadTileBin static, .bin was missing.
  { src: `${PUBLIC}/summary_screen/tiles.png`, bpp: 4 },
  // SwapLine sprite (= 1:1 decomp menu_helpers.c:72 sSpriteSheet_SwapLine,
  // used by bag/PC/pokeblock when the user reorders items via SELECT).
  // gSwapLineGfx + gSwapLinePal: graphics/interface/swap_line.png 4bpp 0x100 bytes.
  { src: `${PUBLIC}/interface/swap_line.png`, bpp: 4, extractPalette: true },
  // Menu info icons (= 1:1 decomp menu.c:113 sMenuInfoIcons, used by
  // bag TM/HM ctx menu + secret base placement). graphics/interface/menu_info.png
  // 128×128 4bpp = 8 KB sheet. Contains labels (Type/Power/Acc/PP) + 18 icons
  // of elemental type (Normal/Fighting/Flying/...) + Ball red/blue.
  { src: `${PUBLIC}/interface/menu_info.png`, bpp: 4, extractPalette: true },
  // Session 2026-05-20 — Wallclock (= 1:1 decomp src/wallclock.c):
  //   gWallClock_Gfx = clock.png 4bpp.lz (128×64 = 128 BG tiles, PLTE palette)
  //   sHand_Gfx = hand.png 4bpp.lz (64×144 = 4 sprite frames: minute/hour 64×64 + AM/PM 16×16)
  // hand.png is `4-bit grayscale` (= no PLTE). gbagfx inverts the pixel
  // values (= white bg → idx 0 transparent, dark hand → idx 10-15 colored).
  // Our `extract-png-indexed-tiles.mjs` reproduces this behaviour
  // (= colorType=0 → invertColors=true line 84).
  { src: `${PUBLIC}/wallclock/clock.png`, bpp: 4 },
  { src: `${PUBLIC}/wallclock/hand.png`, bpp: 4 },
];

// trainer_pics: trainer-card-screen.ts does loadTileBin(`.../trainer_pics/
// ${trainerName}.png`, 4). 89 PNG, only brendan/may had their .bin → 87
// loaded the Vite HTML fallback. Auto glob = 1:1 decomp (each
// gTrainerFrontPic_* is an INCGFX_U32 .4bpp).
{
  const tpDir = `${PUBLIC}/trainer_pics`;
  if (fs.existsSync(tpDir)) {
    for (const f of fs.readdirSync(tpDir)) {
      if (f.endsWith('.png')) targets.push({ src: `${tpDir}/${f}`, bpp: 4 });
    }
  }
}

// bag/*.png: bag-screen.ts does loadTileBin(`/decomp/em/bag/bag_${gender}.png`)
// + menu.png. Auto glob covers bag_pyramid/check_berry/check_berry_circle/hm
// which had no .4bpp.bin (Vite HTML fallback if ever loadTileBin'd).
{
  const bagDir = `${PUBLIC}/bag`;
  if (fs.existsSync(bagDir)) {
    for (const f of fs.readdirSync(bagDir)) {
      if (f.endsWith('.png')) targets.push({ src: `${bagDir}/${f}`, bpp: 4 });
    }
  }
}

// items/icons/*.png: 1:1 decomp `gItemIcon_X[] = INCGFX_U32("graphics/items/
// icons/<slug>.png", ".4bpp.lz")` (src/data/graphics/items.h). Each item
// icon = 24×24 4bpp = 9 tiles 3×3 = 0x120 bytes (= gItemIconDecompression
// Buffer Alloc(0x120), item_icon.c:58). We extract the DECOMP FORM (tiles
// 4bpp) — 1:1 in meaning with LZDecompressWram (the extraction = the decompression;
// same clean data, a tileset editable by ROM hackers). NO .gbapal here: the
// decomp uses a SEPARATE palette per item (gItemIconPalette_X), already
// extracted in decomp form by scripts/extract-item-icon-map.mjs (→ icon_
// palettes/*.pal). Auto glob = the 218 icons 1:1 graphics/items/icons.
{
  const iconDir = `${PUBLIC}/items/icons`;
  if (fs.existsSync(iconDir)) {
    for (const f of fs.readdirSync(iconDir)) {
      if (f.endsWith('.png')) targets.push({ src: `${iconDir}/${f}`, bpp: 4 });
    }
  }
}

// Phase 5.1 — Tilemaps copied directly from the decomp source (= raw uncompressed
// .bin files). The decomp ROM uses `.bin.lz` LZ77-compressed, but our source
// files are uncompressed → direct VRAM write OK.
const TILEMAP_COPIES = [
  { src: `${DECOMP_GRAPHICS}/starter_choose/birch_bag.bin`,   dst: `${PUBLIC}/starter_choose/birch_bag.bin` },
  { src: `${DECOMP_GRAPHICS}/starter_choose/birch_grass.bin`, dst: `${PUBLIC}/starter_choose/birch_grass.bin` },
];

let success = 0, fail = 0;
for (const target of targets) {
  const { src, bpp, extractPalette, mwidth, mheight, numTiles } = target;
  if (!fs.existsSync(src)) {
    console.warn(`[extract-all-tile-bins] skip (not found): ${src}`);
    continue;
  }
  const out = src.replace(/\.png$/, `.${bpp}bpp.bin`);
  try {
    const flags = (mwidth ? ` --mwidth ${mwidth} --mheight ${mheight}` : '') + (numTiles ? ` --num-tiles ${numTiles}` : '');
    execSync(`node "${SCRIPT}" "${src}" "${out}" ${bpp}${flags}`, { stdio: 'pipe', encoding: 'utf8' });
    success++;
  } catch (e) {
    console.warn(`[extract-all-tile-bins] FAIL ${src}: ${e.stderr || e.message}`);
    fail++;
  }
  // Phase 5.1 — for BG scenes with sub-palettes (PLTE > 16 colors), also
  // extract the palette to .gbapal for runtime LoadPalette.
  if (extractPalette) {
    const palOut = src.replace(/\.png$/, '.gbapal');
    try {
      execSync(`node "${PALETTE_SCRIPT}" "${src}" "${palOut}"`, { stdio: 'pipe', encoding: 'utf8' });
    } catch (e) {
      console.warn(`[extract-all-tile-bins] palette FAIL ${src}: ${e.stderr || e.message}`);
      fail++;
    }
  }
}

// Phase 5.1 — copy raw tilemaps from decomp source (= uncompressed .bin files).
for (const { src, dst } of TILEMAP_COPIES) {
  if (!fs.existsSync(src)) {
    console.warn(`[extract-all-tile-bins] tilemap copy skip (not found): ${src}`);
    continue;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  success++;
}

console.log(`[extract-all-tile-bins] done: ${success} OK, ${fail} failed.`);

/**
 * starter_choose.ts — Port 1:1 STRICT decomp `src/starter_choose.c` (669l).
 *
 * Source of truth: `refs/pokeemeraude/src/starter_choose.c`.
 *
 * Structure:
 *   - DEFINES (= C:27-34)
 *   - Static data tables (= C:36-348)
 *   - GetStarterPokemon (= C:351-356)
 *   - CB2_ChooseStarter (= C:374-463) — entry init function
 *   - CB2_StarterChoose (= C:465-472) — per-frame tick callback
 *   - Task_StarterChoose (= C:474-482)
 *   - Task_HandleStarterChooseInput (= C:484-516)
 *   - Task_WaitForStarterSprite (= C:518-526)
 *   - Task_AskConfirmStarter (= C:528-536)
 *   - Task_HandleConfirmStarterInput (= C:538-563)
 *   - Task_DeclineStarter (= C:565-568)
 *   - CreateStarterPokemonLabel (= C:570-606)
 *   - ClearStarterLabel (= C:608-617)
 *   - Task_MoveStarterChooseCursor (= C:619-623)
 *   - Task_CreateStarterLabel (= C:625-629)
 *   - CreatePokemonFrontSprite (= C:631-638)
 *   - SpriteCB_SelectionHand (= C:640-647)
 *   - SpriteCB_Pokeball (= C:649-656)
 *   - SpriteCB_StarterPokemon (= C:658-669)
 *
 * Documented architectural divergences:
 *   - The decomp uses `SetMainCallback2(CB2_StarterChoose)` which swaps the main
 *     callback. Our inline TS simulates it via setupNativeScript polling tick().
 *     To emulate the scene swap, we `setObjectEventsSuspended(true)` + hide
 *     the NPC sprites at SCENE_INIT, restore at CLEANUP.
 *   - The decomp uses ROM-resident assets accessible sync via
 *     `LZ77UnCompVram(asset_ptr, dest)`. Our TS fetches the PNG async, then decompresses it.
 *     Asset preload happens at START (= blocks tick() until done), then all
 *     the rest runs sync 1:1 strict.
 *   - The decomp uses CreateTask + gTasks[id].func = X. Our TS reproduces it
 *     via a module-local Map<id, {data, func}>, dispatch via tick() which calls
 *     the registered funcs.
 */

import { CreateYesNoMenu, Menu_ProcessInputNoWrapClearOnChoose } from './menu';
import {
  AddWindow, ClearStdWindowAndFrame, ClearWindowTilemap, FillWindowPixelBuffer,
  PutWindowTilemap, RemoveWindow, ShowBg, HideBg, InitBgFromTemplate,
  InitWindows, DrawStdFrameWithCustomTileAndPalette, ScheduleBgCopyTilemapToVram,
  type WindowTemplate,
} from './window';
import { AddTextPrinterParameterized, GetStringCenterAlignXOffset, FONT_NORMAL, FONT_NARROW } from './text';
import { AddTextPrinterParameterized3 } from './menu';
import { LoadUserWindowBorderGfx, preloadTextWindowFrames } from './text_window';
import { getRuntime, LoadPalette, ResetTasks, RunTasks } from '../harness/runtime/decomp-globals';
// 1:1 decomp task.c via the home file src/task.ts (workstream item 7-②: dissolution of the
// local mini task-system — precedent: egg_hatch.ts:420 `CreateTask((t) => Task_X(t.taskId), n)`).
import { CreateTask, DestroyTask, gTasks } from './task';
import { DestroySprite, FreeOamMatrix, _CreateSpriteAtTemplate, ANIMCMD_FRAME, ANIMCMD_END, ANIMCMD_JUMP, FreeAllSpritePalettes, LoadSpriteSheet, LoadSpritePalette, TAG_NONE, ResetSpriteData, type SpriteTemplate } from './sprite';
import { CreateMonPicSprite_Affine, FreeAndDestroyMonPicSprite, ResetAllPicSprites, MON_PIC_AFFINE_FRONT, _registerMonPicSubstrate } from './trainer_pokemon_sprites';
import { BG_PLTT_ID, MAX_SPRITES } from '../harness/runtime/decomp-runtime';
import { GetOverworldTextboxPalettePtr } from './text_window';
// CreateMon NUMERIC 1:1 (home file pokemon.c) — replaces the legacy convenience
// engine/pokemon/pokemon:CreateMon(speciesEnum, opts). createEmptyPokemon = the target struct.
import { CreateMon, createEmptyPokemon, SpeciesToNationalPokedexNum } from './pokemon';
import { CopyMonCategoryText } from './international_string_util';
import { resolveDecompConstant } from '../harness/runtime/decomp-constants';
import { PlayCry_Normal } from './sound';
import { OT_ID_PLAYER_ID } from '../include/constants/pokemon';
import { GiveMonToPlayer } from './engine/battle/party-storage';
import { VarSet } from './engine/script/script-vars';
import { Sin } from '../harness/runtime/decomp-helpers';
import { CopyMapTilesetsToVram, gMapHeader } from './fieldmap';
import { pauseTilesetAnimations, resumeTilesetAnimations } from './tileset_anims';
import { setFieldCameraSuspended, flushOverworldTilemaps } from './field_camera';
import { setObjectEventsSuspended } from './event_object_movement';
import { getString, initStringsFromDecomp } from '../harness/runtime/decomp-strings';
import { getSpeciesName, loadTextTables, type TextTables } from '../harness/runtime/data-tables';
/** Local type (ex-V path, removed): the old Birch flow no longer returns anything. */
type BattleFlow = { tick(): boolean };
// L path (V path removed): 1st battle (Birch) via the REAL decomp loop.
import { StartFirstBattle } from './battle_setup';
import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
import { StartSpriteAffineAnim } from './engine/decomp-impls/sprite-engine-impl';
import {
  A_BUTTON, B_BUTTON, DPAD_RIGHT, DPAD_LEFT,
} from '../include/gba/io_reg';

// ─── DEFINES (= starter_choose.c:27-34) ───────────────────────────────────
const STARTER_MON_COUNT = 3;
const STARTER_PKMN_POS_X = 240 / 2;  // DISPLAY_WIDTH / 2 = 120
const STARTER_PKMN_POS_Y = 64;
const TAG_POKEBALL_SELECT = 0x1000;
const TAG_STARTER_CIRCLE = 0x1001;

// ─── Affine anims (1:1 decomp C:267-272) ─────────────────────────────────
// sAffineAnim_StarterPokemon: delta scale up from 16 to 256 over 16 frames.
//   AFFINEANIMCMD_FRAME(16, 16, 0, 0)   ← frame 0: Absolute set xScale=16
//   AFFINEANIMCMD_FRAME(16, 16, 0, 15)  ← frame 1: Relative +16/+16 per frame × 15
//   AFFINEANIMCMD_END
// Registered once at module load (= idempotent in the registry).
registerAffineAnim('sAffineAnim_StarterPokemon', {
  frames: [
    { xScale: 16, yScale: 16, rotation: 0, duration: 0 },
    { xScale: 16, yScale: 16, rotation: 0, duration: 15 },
  ],
  terminator: 'END',
});
registerAffineAnimTable('sAffineAnims_StarterPokemon', {
  affineAnims: ['sAffineAnim_StarterPokemon'],
});

// sAffineAnim_StarterCircle (= C:274-279): scale up from 20 to 320.
registerAffineAnim('sAffineAnim_StarterCircle', {
  frames: [
    { xScale: 20, yScale: 20, rotation: 0, duration: 0 },
    { xScale: 20, yScale: 20, rotation: 0, duration: 15 },
  ],
  terminator: 'END',
});
registerAffineAnimTable('sAffineAnims_StarterCircle', {
  affineAnims: ['sAffineAnim_StarterCircle'],
});

// ─── BG/Window/OAM/anim data (= C:120-282) ────────────────────────────────

/** 1:1 decomp `sBgTemplates[3]` (C:120-149). */
const sBgTemplates = [
  { bg: 0, charBaseIndex: 2, mapBaseIndex: 31, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 2, charBaseIndex: 0, mapBaseIndex: 7,  screenSize: 0, paletteMode: 0, priority: 3, baseTile: 0 },
  { bg: 3, charBaseIndex: 0, mapBaseIndex: 6,  screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
];

/** 1:1 decomp `sWindowTemplates[]` (C:63-75). */
const sWindowTemplates: WindowTemplate[] = [
  { bg: 0, tilemapLeft: 3, tilemapTop: 15, width: 24, height: 4, paletteNum: 14, baseBlock: 0x0200 },
];

/** 1:1 decomp `sWindowTemplate_ConfirmStarter` (C:77-86). */
const sWindowTemplate_ConfirmStarter: WindowTemplate = {
  bg: 0, tilemapLeft: 24, tilemapTop: 9, width: 5, height: 4, paletteNum: 14, baseBlock: 0x0260,
};

/** 1:1 decomp `sWindowTemplate_StarterLabel` (C:88-97). */
const sWindowTemplate_StarterLabel: WindowTemplate = {
  bg: 0, tilemapLeft: 0, tilemapTop: 0, width: 13, height: 4, paletteNum: 14, baseBlock: 0x0274,
};

/** 1:1 decomp `sPokeballCoords[STARTER_MON_COUNT][2]` (C:99-104). */
const sPokeballCoords: readonly (readonly [number, number])[] = [
  [60, 64], [120, 88], [180, 64],
];

/** 1:1 decomp `sStarterLabelCoords[STARTER_MON_COUNT][2]` (C:106-111). */
const sStarterLabelCoords: readonly (readonly [number, number])[] = [
  [0, 9], [16, 10], [8, 4],
];

/** 1:1 decomp `sStarterMon[STARTER_MON_COUNT]` (C:113-118).
 *  TS: species enum names (= no SPECIES_ index lookup). */
const sStarterMon: readonly string[] = [
  'SPECIES_TREECKO', 'SPECIES_TORCHIC', 'SPECIES_MUDKIP',
];

/** 1:1 decomp `sTextColors[]` (C:151).
 *  {TEXT_COLOR_TRANSPARENT, TEXT_COLOR_WHITE, TEXT_COLOR_LIGHT_GRAY}. */
const sTextColors: readonly number[] = [0, 1, 2];

/** 1:1 decomp `sCursorCoords[][]` (C:204-209). Hand cursor base position
 *  above the selected pokeball. */
const sCursorCoords: readonly (readonly [number, number])[] = [
  [60, 32], [120, 56], [180, 32],
];

// ─── OAM / anims / templates 1:1 starter_choose.c (DIRECT objects, NUMERIC tags
//     consistent → fix circle/pokeball color + wiring of the circle callback → fix jitter.
//     Replaces the by-name `CreateSpriteFromTemplate` path (corrupt data registry). ──
/** 1:1 sOam_Hand (c:153): 32x32, affine OFF, prio 1. */
const sOam_Hand: SpriteTemplate['oam'] = { shape: 0, size: 2, priority: 1, affineMode: 0 };
/** 1:1 sOam_Pokeball (c:170): 32x32, affine OFF, prio 1. */
const sOam_Pokeball: SpriteTemplate['oam'] = { shape: 0, size: 2, priority: 1, affineMode: 0 };
/** 1:1 sOam_StarterCircle (c:187): 64x64, AFFINE_DOUBLE(3), prio 1. */
const sOam_StarterCircle: SpriteTemplate['oam'] = { shape: 0, size: 3, priority: 1, affineMode: 3 };
// Anims (c:211-249) — tileNum = offset in the sheet.
const sAnim_Hand = [ANIMCMD_FRAME(48, 30), ANIMCMD_END];
const sAnim_Pokeball_Still = [ANIMCMD_FRAME(0, 30), ANIMCMD_END];
const sAnim_Pokeball_Moving = [
  ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(32, 4), ANIMCMD_FRAME(0, 4),
  ANIMCMD_FRAME(16, 4), ANIMCMD_FRAME(0, 4), ANIMCMD_FRAME(32, 4), ANIMCMD_FRAME(0, 4),
  ANIMCMD_FRAME(0, 32),
  ANIMCMD_FRAME(16, 8), ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(32, 8), ANIMCMD_FRAME(0, 8),
  ANIMCMD_FRAME(16, 8), ANIMCMD_FRAME(0, 8), ANIMCMD_FRAME(32, 8), ANIMCMD_FRAME(0, 8),
  ANIMCMD_JUMP(0),
];
const sAnim_StarterCircle = [ANIMCMD_FRAME(0, 8), ANIMCMD_END];
const sAnims_Hand: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_Hand];
const sAnims_Pokeball: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_Pokeball_Still, sAnim_Pokeball_Moving];
const sAnims_StarterCircle: ReadonlyArray<ReadonlyArray<unknown>> = [sAnim_StarterCircle];
/** 1:1 sSpriteTemplate_Hand (c:317): callback = SpriteCB_SelectionHand. */
const sSpriteTemplate_Hand: SpriteTemplate = {
  tileTag: TAG_POKEBALL_SELECT, paletteTag: TAG_POKEBALL_SELECT, oam: sOam_Hand, anims: sAnims_Hand,
  affineAnims: null, callback: (s) => SpriteCB_SelectionHand(s as never),
};
/** 1:1 sSpriteTemplate_Pokeball (c:328). */
const sSpriteTemplate_Pokeball: SpriteTemplate = {
  tileTag: TAG_POKEBALL_SELECT, paletteTag: TAG_POKEBALL_SELECT, oam: sOam_Pokeball, anims: sAnims_Pokeball,
  affineAnims: null, callback: (s) => SpriteCB_Pokeball(s as never, (s as { spriteId: number }).spriteId),
};
/** 1:1 sSpriteTemplate_StarterCircle (c:339): affine + callback = SpriteCB_StarterPokemon (the MOVEMENT of the circle toward the center). */
const sSpriteTemplate_StarterCircle: SpriteTemplate = {
  tileTag: TAG_STARTER_CIRCLE, paletteTag: TAG_STARTER_CIRCLE, oam: sOam_StarterCircle, anims: sAnims_StarterCircle,
  affineAnims: 'sAffineAnims_StarterCircle', callback: (s) => SpriteCB_StarterPokemon(s as never),
};

// ─── Asset URLs (= ROM equivalents) ──────────────────────────────────────
// J16 — tiles.png has 32 colors (2 sub-palettes: bag=sub-pal 0, grass=sub-pal 1).
// loadIndexedPngStrict truncates to 16 → grass pixels lost. 1:1 strict solution:
// load .4bpp.bin (= raw 4bpp indices preserved 0-15 per sub-pal) + .gbapal (= full
// 32-color palette). This is the canonical output of gbagfx (decomp tool).
const BIRCH_TILES_BIN_URL = '/decomp/em/starter_choose/tiles.4bpp.bin';
const BIRCH_TILES_PAL_URL = '/decomp/em/starter_choose/tiles.gbapal';
const BIRCH_BAG_TILEMAP_URL = '/decomp/em/starter_choose/birch_bag.bin';
const BIRCH_GRASS_TILEMAP_URL = '/decomp/em/starter_choose/birch_grass.bin';
const POKEBALL_SHEET_URL = '/decomp/em/starter_choose/pokeball_selection.png';
const STARTER_CIRCLE_SHEET_URL = '/decomp/em/starter_choose/starter_circle.png';

// ─── Module state (= 1:1 decomp C:52) ───────────────────────────────────

/** 1:1 decomp `static u16 sStarterLabelWindowId` (C:52). WINDOW_NONE = -1 in TS. */
let sStarterLabelWindowId = -1;

/** 1:1 decomp `sStarterChooseWindowId = 0` (= InitWindows index 0).
 *  Our TS: AddWindow returns a dynamic id, we track it here. */
let sStarterChooseWindowId = -1;

// ─── Task system: DISSOLVED (item 7-②) — the tasks live in the REAL registry
// global gTasks (src/task.ts → rt.gTasks), 1:1 decomp. The local mini task-system
// (module-level Map + in-house CreateTask/getTask) duplicated the task.c engine core.

// ─── Task data alias (= 1:1 decomp C:366-368) ───────────────────────────
const T_STARTER_SELECTION = 0;  // tStarterSelection = data[0]
const T_PKMN_SPRITE_ID = 1;     // tPkmnSpriteId = data[1]
const T_CIRCLE_SPRITE_ID = 2;   // tCircleSpriteId = data[2]

// ─── Sprite data alias (= 1:1 decomp C:371-372) ─────────────────────────
const S_TASK_ID = 0;  // sTaskId = data[0]
const S_BALL_ID = 1;  // sBallId = data[1]

// ─── Asset state ────────────────────────────────────────────────────────
interface Assets {
  birchTilesData: Uint8Array;
  birchPalette: Uint16Array;
  birchBagTilemap: Uint8Array;
  birchGrassTilemap: Uint8Array;
  /** Standard overworld message box palette (= gMessageBox_Pal).
   *  Fallback because GetOverworldTextboxPalettePtr() can return null if
   *  the asset is not in assetCache. */
  messageBoxPalette: Uint16Array;
}
let _assets: Assets | null = null;

// ─── Flow done flag + result + cleanup state ───────────────────────────
let _done = false;
let _committedStarter = -1;
let _initRan = false;
let _firstBattleFlow: BattleFlow | null = null;
let _firstBattleStarted = false;
let _savedVisibleOam = new Set<number>();
let _savedVisibleSpriteIds: number[] = [];
let _starterPokeballSpriteIds: number[] = [];
let _starterHandSpriteId = -1;

// ─── GetStarterPokemon (= 1:1 decomp C:351-356) ─────────────────────────
export function GetStarterPokemon(chosenStarterId: number): string {
  if (chosenStarterId > STARTER_MON_COUNT) chosenStarterId = 0;
  return sStarterMon[chosenStarterId];
}

// ─── async asset preload (= ROM equivalent for fetch+decompress) ────────
async function preloadAssets(): Promise<void> {
  if (_assets) return;
  // Ensure decomp strings + species names loaded
  await initStringsFromDecomp();
  try {
    const resp = await fetch('/decomp/em/text-tables.json');
    if (resp.ok) loadTextTables(await resp.json() as TextTables);
  } catch (e) { void e; }
  // J16 — ensure user-chosen window frame assets are loaded (= LoadUserWindowBorderGfx
  // depends on them). Idempotent if already loaded by boot.
  await preloadTextWindowFrames();

  // Birch bag scene assets + standard message box palette.
  // J16: tiles.4bpp.bin (raw 4bpp indices 0-15 per sub-pal) + tiles.gbapal
  // (32 colors = 2 sub-palettes: bag + grass).
  const [tilesBinResp, tilesPalResp, tilemapBagResp, tilemapGrassResp, msgBoxPalResp] = await Promise.all([
    fetch(BIRCH_TILES_BIN_URL),
    fetch(BIRCH_TILES_PAL_URL),
    fetch(BIRCH_BAG_TILEMAP_URL),
    fetch(BIRCH_GRASS_TILEMAP_URL),
    fetch('/decomp/em/text_window/message_box.gbapal'),
  ]);
  const { loadIndexedPngStrict, loadGbaPal } = await import('../harness/gba/png-loader');
  // tiles.4bpp.bin: raw tile data
  const tilesData = new Uint8Array(await tilesBinResp.arrayBuffer());
  // tiles.gbapal: 64 bytes = 32 u16 colors (= 2 sub-palettes 4bpp).
  const tilesPalBuf = await tilesPalResp.arrayBuffer();
  const tilesPalette = new Uint16Array(tilesPalBuf);
  // tilemap: raw .bin (uncompressed in our extract)
  const bagTilemap = new Uint8Array(await tilemapBagResp.arrayBuffer());
  const grassTilemap = new Uint8Array(await tilemapGrassResp.arrayBuffer());
  // message_box.gbapal: raw 32 bytes = 16 u16 colors (= gMessageBox_Pal).
  const msgBoxPalBuf = await msgBoxPalResp.arrayBuffer();
  const messageBoxPalette = new Uint16Array(msgBoxPalBuf);

  // Pre-load 3 starter front sprites + palettes → substrate sync of trainer_pokemon_sprites
  // (= ROM-resident equivalent for CreateMonPicSprite_Affine sync).
  for (const speciesEnum of sStarterMon) {
    const speciesPath = speciesEnum.replace('SPECIES_', '').toLowerCase();
    const pngUrl = `/decomp/em/pokemon/${speciesPath}/front.png`;
    const palUrl = `/decomp/em/pokemon/${speciesPath}/normal.pal`;
    try {
      const [front, pal] = await Promise.all([
        loadIndexedPngStrict(pngUrl, 4),
        loadGbaPal(palUrl),
      ]);
      // Pre-fills the sync substrate of trainer_pokemon_sprites (= ROM-resident equivalent)
      // so that CreateMonPicSprite_Affine(species,...) (sync, 1:1) reads from it.
      _registerMonPicSubstrate(speciesEnum, front.charData, pal.subarray(0, 16));
    } catch (e) {
      console.warn(`[StarterChoose] failed to load mon pic for ${speciesEnum}:`, e);
    }
  }

  _assets = {
    birchTilesData: tilesData,
    birchPalette: tilesPalette,
    birchBagTilemap: bagTilemap,
    birchGrassTilemap: grassTilemap,
    messageBoxPalette,
  };
}

// ─── CB2_ChooseStarter (= 1:1 decomp C:374-463) ─────────────────────────
async function CB2_ChooseStarter(): Promise<void> {
  await preloadAssets();
  if (!_assets) throw new Error('[StarterChoose] asset preload failed');
  const rt = getRuntime();
  if (!rt) throw new Error('[StarterChoose] no runtime');

  // SetVBlankCallback(NULL); — NOP (our compositor handles vblank).

  // SetGpuReg(REG_OFFSET_DISPCNT, 0);
  rt.SetGpuReg(0x00, 0);
  // SetGpuReg(REG_OFFSET_BG3CNT/BG2CNT/BG1CNT/BG0CNT, 0);
  rt.SetGpuReg(0x08, 0); rt.SetGpuReg(0x0A, 0);
  rt.SetGpuReg(0x0C, 0); rt.SetGpuReg(0x0E, 0);

  // ChangeBgX/Y to 0 for all 4 BGs
  for (let i = 0x10; i <= 0x1F; i += 2) rt.SetGpuReg(i, 0);

  // DmaFill16(3, 0, VRAM, VRAM_SIZE);
  rt.gba.vram.fill(0);
  // DmaFill32(3, 0, OAM, OAM_SIZE);
  for (let i = 0; i < 128; i++) {
    const oam = rt.gba.oam[i];
    if (oam) {
      _savedVisibleOam.add(i);
      oam.visible = false;
    }
  }
  // DmaFill16(3, 0, PLTT, PLTT_SIZE);
  // Our TS: gPlttBufferUnfaded/Faded are PaletteBuffers (= .set/.get API).
  // Clear via .set(i, 0) loop. Length 512 = 32 palettes × 16 colors.
  const pbufU = rt.gPlttBufferUnfaded as { set?: (i: number, v: number) => void; length?: number } | undefined;
  const pbufF = rt.gPlttBufferFaded as { set?: (i: number, v: number) => void; length?: number } | undefined;
  if (pbufU?.set) for (let i = 0; i < (pbufU.length ?? 512); i++) pbufU.set(i, 0);
  if (pbufF?.set) for (let i = 0; i < (pbufF.length ?? 512); i++) pbufF.set(i, 0);

  // 1:1 decomp emulation of SetMainCallback2: suspend OW NPCs + PLAYER (= our TS
  // inline does not swap the main callback, so we freeze the OW tick + hide ALL
  // pre-existing sprites). The decomp swaps the main callback + DmaFill32 OAM
  // → the OW disappears. Our TS must hide ALL pre-existing sprites to emulate it.
  // (The player avatar uses 2+ OAM slots: body + reflection/shadow.)
  _savedVisibleSpriteIds = [];
  // 1:1 decomp: indexed loop over the MAX_SPRITES fixed slots (gSprites[id]).
  for (let id = 0; id < MAX_SPRITES; id++) {
    const s = rt.gSprites[id];
    if (s && !s.invisible) {
      _savedVisibleSpriteIds.push(id);
      s.invisible = true;
    }
  }
  setObjectEventsSuspended(true);
  pauseTilesetAnimations();
  setFieldCameraSuspended(true);

  // LZ77UnCompVram(gBirchBagGrass_Gfx, VRAM); — write tiles at charBase 0.
  rt.gba.vram.set(_assets.birchTilesData, 0);
  // LZ77UnCompVram(gBirchBagTilemap, BG_SCREEN_ADDR(6)); — mapBase 6.
  rt.gba.vram.set(_assets.birchBagTilemap, 6 * 0x800);
  // LZ77UnCompVram(gBirchGrassTilemap, BG_SCREEN_ADDR(7)); — mapBase 7.
  rt.gba.vram.set(_assets.birchGrassTilemap, 7 * 0x800);

  // ResetBgsAndClearDma3BusyFlags(0); — NOP.
  // InitBgsFromTemplates(0, sBgTemplates, 3);
  for (const tpl of sBgTemplates) InitBgFromTemplate(tpl);
  // InitWindows(sWindowTemplates); — 1:1 decomp: FreeAllWindowBuffers + push windows.
  // CRITICAL: without FreeAllWindowBuffers, the pre-existing windows (= overworld
  // dialog / other screen) remain → AddWindow increments nextWindowId beyond,
  // and our AddTextPrinterParameterized3 calls target invalid residual windows.
  const winIds = InitWindows(sWindowTemplates);
  sStarterChooseWindowId = winIds[0];

  // DeactivateAllTextPrinters(); — NOP (our printers re-trigger per-window).
  // LoadUserWindowBorderGfx(0, 0x2A8, BG_PLTT_ID(13));
  LoadUserWindowBorderGfx(0, 0x2A8, BG_PLTT_ID(13));
  // ClearScheduledBgCopiesToVram(); — NOP.
  // ScanlineEffect_Stop(); — NOP.
  // ResetTasks(); — 1:1 decomp C:412 (GLOBAL gTasks registry — same gesture as every
  // ported screen, cf. party_menu.ts:4485 / egg_hatch.ts:470. The field tasks that were
  // killed are recreated by the post-battle ResumeMap flow, overworld.ts:1266, as after
  // any battle — battle_main does the same ResetTasks at its init).
  ResetTasks();
  // ResetSpriteData(): 1:1 decomp CB2_ChooseStarter (starter_choose.c:413).
  // 🩸 WAS a misleading comment ("already done via OAM fill above"): the DmaFill32 OAM
  // + the hide-all above ONLY clear the display — the OBJ tile ALLOCATOR
  // (sSpriteTileAllocBitmap / sSpriteTileRanges / gReservedSpriteTileCount) remained loaded with
  // ALL the overworld sheets. Observed in game (live probe): the pokeball sheet
  // was allocated at tile 895/1024 on an almost empty map; as soon as one more sheet is
  // loaded field-side, AllocSpriteTiles no longer finds 64 contiguous tiles → LoadSpriteSheet
  // returns 0 WITHOUT copying to OBJ VRAM → pokeballs + hand + starter pic INVISIBLE.
  // So we reset the allocator here, exactly as ResetSpriteData does (sprite.ts:1537)
  // and as InitPlayerAvatar already does on map load (field_player_avatar.ts:775-784).
  // ⚠️ The gSprites wipe is PART of the fix, it is not optional: hiding the OW sprites
  // is not enough — their frame copy requests (ProcessSpriteCopyRequests) keep
  // writing to OBJ VRAM at their tileBase, so freeing the allocator WITHOUT destroying them makes
  // the pokeball sheet land on the player's tiles, which then overwrite it (verified in
  // game: pokeballs garbled). The OW sprites are fully recreated on return to the field by
  // loadAndInitMap → InitPlayerAvatar + SpawnObjectEventsOnReturnToField, exactly as
  // after any battle.
  ResetSpriteData();
  // ResetPaletteFade(); — NOP (runtime manages).
  // FreeAllSpritePalettes(): 1:1 decomp CB2_ChooseStarter (c:415) — frees ALL the slots
  // OBJ palette (reserved=0 + tags=TAG_NONE). 🩸 WAS a silent no-op: called via
  // `__sprite.FreeAllSpritePalettes?.()` which is UNDEFINED (not exposed on __sprite) → the
  // OBJ palettes of the overworld (slots 0-13) remained → the pokeball/circle took
  // high slots (14/15) → COLLISION with the hardcoded slot 14 of the mon-pic (pokeball displayed
  // the chosen starter's palette). Fix = direct import of FreeAllSpritePalettes.
  FreeAllSpritePalettes();
  // ResetAllPicSprites(): 1:1 decomp CB2_ChooseStarter (c:416) — clears the mon-pic registry.
  ResetAllPicSprites();

  // LoadPalette(GetOverworldTextboxPalettePtr(), BG_PLTT_ID(14), PLTT_SIZE_4BPP);
  // Fallback: GetOverworldTextboxPalettePtr() can return null if the asset
  // gMessageBox_Pal is not in assetCache. We pre-cached it via a direct fetch.
  const textboxPal = GetOverworldTextboxPalettePtr() ?? _assets.messageBoxPalette;
  LoadPalette(textboxPal, BG_PLTT_ID(14), textboxPal.length * 2);
  // LoadPalette(gBirchBagGrass_Pal, BG_PLTT_ID(0), sizeof(gBirchBagGrass_Pal));
  LoadPalette(_assets.birchPalette, BG_PLTT_ID(0), _assets.birchPalette.length * 2);
  // 1:1 decomp LoadCompressedSpriteSheet(&sSpriteSheet_PokeballSelect[0]) +
  // LoadCompressedSpriteSheet(&sSpriteSheet_StarterCircle[0]) + LoadSpritePalettes(sSpritePalettes_StarterChoose).
  // DIRECT loading via the 1:1 fns in sprite.ts (LoadSpriteSheet/LoadSpritePalette) — no more
  // lookup in the auto sprite-system.ts registry (decomp-data dissolution: it loses SPRITE_SHEETS/
  // SPRITE_PALETTES). NUMERIC tags 1:1 (TAG_POKEBALL_SELECT=0x1000 / TAG_STARTER_CIRCLE=0x1001).
  // sheet = .4bpp via loadIndexedPngStrict (PLTE-consistent indices); palette = PLTE chunk (same order).
  {
    const { loadIndexedPngStrict, extractPngPlte } = await import('../harness/gba/png-loader');
    const pokeballGfx = await loadIndexedPngStrict(POKEBALL_SHEET_URL, 4);
    LoadSpriteSheet({ data: pokeballGfx.charData, size: pokeballGfx.charData.length, tag: TAG_POKEBALL_SELECT });
    const circleGfx = await loadIndexedPngStrict(STARTER_CIRCLE_SHEET_URL, 4);
    LoadSpriteSheet({ data: circleGfx.charData, size: circleGfx.charData.length, tag: TAG_STARTER_CIRCLE });
    const pokeballPlte = await extractPngPlte(POKEBALL_SHEET_URL);
    if (pokeballPlte) LoadSpritePalette({ data: pokeballPlte.subarray(0, 16), tag: TAG_POKEBALL_SELECT });
    const circlePlte = await extractPngPlte(STARTER_CIRCLE_SHEET_URL);
    if (circlePlte) LoadSpritePalette({ data: circlePlte.subarray(0, 16), tag: TAG_STARTER_CIRCLE });
  }
  // BeginNormalPaletteFade(PALETTES_ALL, 0, 0x10, 0, RGB_BLACK);
  rt.BeginNormalPaletteFade(0xFFFFFFFF, 0, 0x10, 0, 0);

  // EnableInterrupts(DISPSTAT_VBLANK); — NOP.
  // SetVBlankCallback(VblankCB_StarterChoose); — NOP.
  // SetMainCallback2(CB2_StarterChoose); — handled by tick polling.

  // SetGpuReg(REG_OFFSET_WININ, WININ_WIN0_BG_ALL | WININ_WIN0_OBJ | WININ_WIN0_CLR);
  rt.SetGpuReg(0x48, 0x003F);
  // SetGpuReg(REG_OFFSET_WINOUT, WINOUT_WIN01_BG_ALL | WINOUT_WIN01_OBJ);
  rt.SetGpuReg(0x4A, 0x001F);
  // SetGpuReg(REG_OFFSET_WIN0H/V, 0);
  rt.SetGpuReg(0x40, 0); rt.SetGpuReg(0x44, 0);
  // SetGpuReg(REG_OFFSET_BLDCNT, TGT1 BG1|BG2|BG3|OBJ|BD | DARKEN);
  // DARKEN = bits 6-7 = 0b11 = 0xC0. Target1 BG1|BG2|BG3|OBJ|BD = bits 1..5 = 0x3E.
  // Total = 0xC0 | 0x3E = 0xFE. (Before: 0x00BE = LIGHTEN instead of DARKEN → BUG.)
  rt.SetGpuReg(0x50, 0x00FE);
  // SetGpuReg(REG_OFFSET_BLDALPHA, 0);
  rt.SetGpuReg(0x52, 0);
  // SetGpuReg(REG_OFFSET_BLDY, 7);
  rt.SetGpuReg(0x54, 7);
  // SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_WIN0_ON | DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP);
  // = 0x2000 | 0x1000 | 0x0040 = 0x3040. Also BG_ON for BG0/2/3:
  // BG0_ON=0x0100, BG2_ON=0x0400, BG3_ON=0x0800 → 0x0D00. Total = 0x3D40.
  rt.SetGpuReg(0x00, 0x3D40);

  // ShowBg(0); ShowBg(2); ShowBg(3);
  ShowBg(0); ShowBg(2); ShowBg(3);
  // Hide overworld BGs not used
  HideBg(1);

  // taskId = CreateTask(Task_StarterChoose, 0);
  const taskId = CreateTask((t: { taskId: number }) => Task_StarterChoose(t.taskId), 0);
  // gTasks[taskId].tStarterSelection = 1;
  gTasks[taskId].data[T_STARTER_SELECTION] = 1;

  // Create hand sprite: spriteId = CreateSprite(&sSpriteTemplate_Hand, 120, 56, 2);
  const handSpriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Hand, 120, 56, 2);
  // gSprites[spriteId].data[0] = taskId; (callback SpriteCB_SelectionHand set by the template)
  const handSprite = rt.gSprites[handSpriteId];
  if (handSprite) {
    handSprite.data ||= new Array(8).fill(0);
    handSprite.data[0] = taskId;
  }
  _starterHandSpriteId = handSpriteId;

  // Create 3 Poké Ball sprites (= 1:1 decomp C:450-460)
  _starterPokeballSpriteIds = [];
  for (let i = 0; i < STARTER_MON_COUNT; i++) {
    const spriteId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_Pokeball, sPokeballCoords[i][0], sPokeballCoords[i][1], 2);
    // gSprites[spriteId].sTaskId = taskId; sBallId = i; (callback SpriteCB_Pokeball set by the template)
    const sprite = rt.gSprites[spriteId];
    if (sprite) {
      sprite.data ||= new Array(8).fill(0);
      sprite.data[S_TASK_ID] = taskId;
      sprite.data[S_BALL_ID] = i;
    }
    _starterPokeballSpriteIds.push(spriteId);
  }

  // sStarterLabelWindowId = WINDOW_NONE;
  sStarterLabelWindowId = -1;
}

// ─── CB2_StarterChoose (= 1:1 decomp C:465-472) ─────────────────────────
/** Per-frame callback. Polled via tick() returned by startChooseStarterFlow.
 *  The decomp does:
 *    RunTasks();
 *    AnimateSprites();
 *    BuildOamBuffer();
 *    DoScheduledBgTilemapCopiesToVram();
 *    UpdatePaletteFade();
 *  Our runtime handles AnimateSprites/BuildOamBuffer/UpdatePaletteFade in the main
 *  loop. We just run the tasks here. */
function CB2_StarterChoose(): boolean {
  // 1:1 decomp C:467: RunTasks() on the GLOBAL registry. The idempotent guard of the
  // runtime (decomp-runtime.ts:1936 `_runTasksCalledThisFrame`) guarantees 1 run/frame
  // even if another CB2/scene has already pumped this frame.
  RunTasks();
  // First battle flow tick (= post-COMMIT chained battle).
  if (_firstBattleFlow && _firstBattleStarted) {
    if (_firstBattleFlow.tick()) {
      _firstBattleFlow = null;
      _done = true;  // exit ChooseStarter flow → script resumes
    }
  }
  return _done;
}

// ─── Task_StarterChoose (= 1:1 decomp C:474-482) ────────────────────────
function Task_StarterChoose(taskId: number): void {
  const task = gTasks[taskId];
  CreateStarterPokemonLabel(task.data[T_STARTER_SELECTION]);
  // DrawStdFrameWithCustomTileAndPalette(0, FALSE, 0x2A8, 0xD);
  DrawStdFrameWithCustomTileAndPalette(sStarterChooseWindowId, false, 0x2A8, 0xD);
  // AddTextPrinterParameterized(0, FONT_NORMAL, gText_BirchInTrouble, 0, 1, 0, NULL);
  FillWindowPixelBuffer(sStarterChooseWindowId, 0x11);
  AddTextPrinterParameterized(
    sStarterChooseWindowId, 1 /* FONT_NORMAL */,
    getString('gText_BirchInTrouble'), 0, 1, 0, null,
  );
  // PutWindowTilemap(0);
  PutWindowTilemap(sStarterChooseWindowId);
  // ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(0);
  // gTasks[taskId].func = Task_HandleStarterChooseInput;
  task.func = (t: { taskId: number }) => Task_HandleStarterChooseInput(t.taskId);
}

// ─── Task_HandleStarterChooseInput (= 1:1 decomp C:484-516) ─────────────
function Task_HandleStarterChooseInput(taskId: number): void {
  const task = gTasks[taskId];
  const selection = task.data[T_STARTER_SELECTION];
  const rt = getRuntime();
  if (!rt) return;
  const newKeys = rt.gMain?.newKeys ?? 0;

  if (newKeys & A_BUTTON) {
    // 1:1 decomp C:488-505: ClearStarterLabel + spawn StarterCircle + mon sprite.
    ClearStarterLabel();
    // spriteId = CreateSprite(&sSpriteTemplate_StarterCircle, ...). _CreateSpriteAtTemplate sets
    // the affine (AllocOamMatrix + StartSpriteAffineAnim on sAffineAnims_StarterCircle) AND the
    // callback SpriteCB_StarterPokemon = the MOVEMENT of the circle toward the center (1:1 c:347).
    const circleId = _CreateSpriteAtTemplate(rt, sSpriteTemplate_StarterCircle, sPokeballCoords[selection][0], sPokeballCoords[selection][1], 1);
    task.data[T_CIRCLE_SPRITE_ID] = circleId;
    // CreatePokemonFrontSprite: spawn front mon sprite at pokeball pos.
    const pkmnId = CreatePokemonFrontSprite(
      GetStarterPokemon(selection),
      sPokeballCoords[selection][0], sPokeballCoords[selection][1],
    );
    // 1:1 decomp C:500-501:
    //   gSprites[spriteId].affineAnims = &sAffineAnims_StarterPokemon;
    //   gSprites[spriteId].callback = SpriteCB_StarterPokemon;
    // The OAM matrix + the affine anim were already allocated/started by CreateMonPicSprite_Affine
    // (1:1 InitSpriteAffineAnim); here we just OVERRIDE the affine table (battle → starter) + the
    // callback (movement toward the center), then re-StartSpriteAffineAnim to reinit with the table.
    const pkmnSprite = rt.gSprites[pkmnId];
    if (pkmnSprite) {
      pkmnSprite.affineAnimsTableName = 'sAffineAnims_StarterPokemon';
      StartSpriteAffineAnim(pkmnSprite as never, 0);
      pkmnSprite.callback = (s) => SpriteCB_StarterPokemon(s);
    }
    task.data[T_PKMN_SPRITE_ID] = pkmnId;
    task.func = (t: { taskId: number }) => Task_WaitForStarterSprite(t.taskId);
  } else if ((newKeys & DPAD_LEFT) && selection > 0) {
    // 1:1 decomp C:506-509.
    task.data[T_STARTER_SELECTION]--;
    task.func = (t: { taskId: number }) => Task_MoveStarterChooseCursor(t.taskId);
  } else if ((newKeys & DPAD_RIGHT) && selection < STARTER_MON_COUNT - 1) {
    // 1:1 decomp C:511-514.
    task.data[T_STARTER_SELECTION]++;
    task.func = (t: { taskId: number }) => Task_MoveStarterChooseCursor(t.taskId);
  }
}

// ─── Task_WaitForStarterSprite (= 1:1 decomp C:518-526) ─────────────────
function Task_WaitForStarterSprite(taskId: number): void {
  const task = gTasks[taskId];
  const rt = getRuntime();
  if (!rt) return;
  const circleSprite = rt.gSprites[task.data[T_CIRCLE_SPRITE_ID]];
  if (!circleSprite) {
    // R3 debt: without circle sprite (= asset load failed), skip wait → confirm directly.
    task.func = (t: { taskId: number }) => Task_AskConfirmStarter(t.taskId);
    return;
  }
  // 1:1 STRICT decomp C:518-526: the circle moves via ITS callback SpriteCB_StarterPokemon
  // (set by sSpriteTemplate_StarterCircle = 1:1 c:347) + its affine scale (sAffineAnims_StarterCircle).
  // The task just WAITS: affineAnimEnded && x==POS && y==POS. (Before: emulation of the movement INSIDE
  // the task because the circle's callback was not wired → sub-pixel = 1px jitter. Fixed.)
  if ((circleSprite as { affineAnimEnded?: boolean }).affineAnimEnded
      && circleSprite.x === STARTER_PKMN_POS_X
      && circleSprite.y === STARTER_PKMN_POS_Y) {
    task.func = (t: { taskId: number }) => Task_AskConfirmStarter(t.taskId);
  }
}

// ─── Task_AskConfirmStarter (= 1:1 decomp C:528-536) ────────────────────
function Task_AskConfirmStarter(taskId: number): void {
  const task = gTasks[taskId];
  // 1:1 decomp starter_choose.c:530: PlayCry_Normal(GetStarterPokemon(tStarterSelection), 0).
  // GetStarterPokemon returns the species NAME (sStarterMon = string[]) → resolveDecompConstant
  // to get the species NUMBER expected by the native engine.
  const starterSpecies = resolveDecompConstant(GetStarterPokemon(task.data[T_STARTER_SELECTION])) ?? 0;
  if (starterSpecies) PlayCry_Normal(starterSpecies, 0);
  // FillWindowPixelBuffer(0, PIXEL_FILL(1));
  FillWindowPixelBuffer(sStarterChooseWindowId, 0x11);
  // AddTextPrinterParameterized(0, FONT_NORMAL, gText_ConfirmStarterChoice, 0, 1, 0, NULL);
  AddTextPrinterParameterized(
    sStarterChooseWindowId, 1 /* FONT_NORMAL */,
    getString('gText_ConfirmStarterChoice'), 0, 1, 0, null,
  );
  // ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(0);
  // CreateYesNoMenu(&sWindowTemplate_ConfirmStarter, 0x2A8, 0xD, 0);
  CreateYesNoMenu(sWindowTemplate_ConfirmStarter, 0x2A8, 0xD, 0);
  // gTasks[taskId].func = Task_HandleConfirmStarterInput;
  task.func = (t: { taskId: number }) => Task_HandleConfirmStarterInput(t.taskId);
}

// ─── Task_HandleConfirmStarterInput (= 1:1 decomp C:538-563) ────────────
function Task_HandleConfirmStarterInput(taskId: number): void {
  const task = gTasks[taskId];
  const rt = getRuntime();
  if (!rt) return;
  const choice = Menu_ProcessInputNoWrapClearOnChoose();
  if (choice === 0) {
    // YES: 1:1 decomp C:544-548:
    //   gSpecialVar_Result = gTasks[taskId].tStarterSelection;
    //   ResetAllPicSprites();
    //   SetMainCallback2(gMain.savedCallback);
    const selection = task.data[T_STARTER_SELECTION];
    // 1:1 decomp Task_HandleConfirmStarterInput: gSpecialVar_Result = tStarterSelection.
    VarSet('VAR_RESULT', selection);
    // 1:1 decomp CB2_GiveStarter (battle_setup.c): *GetVarPointer(VAR_STARTER_MON) = gSpecialVar_Result.
    // VAR_STARTER_MON (=16419) determines the rival's starter + IsStarterInParty + refs "your starter".
    // WAS MISSING → everything read Treecko (idx 0) whatever the real choice was. [bug #1]
    VarSet('VAR_STARTER_MON', selection);
    _committedStarter = selection;

    // 1:1 decomp post-CB2_GiveStarter: addToParty + chain CB2_StartFirstBattle.
    const speciesEnum = GetStarterPokemon(selection);
    // Direct NATIVE creation (CreateMon numeric 1:1 decomp), no more PokemonInstance detour.
    // 1:1: CreateMon(&mon, species, 5, USE_RANDOM_IVS, FALSE, 0, OT_ID_PLAYER_ID, 0).
    const starterMon = createEmptyPokemon();
    CreateMon(starterMon, (resolveDecompConstant(speciesEnum) as number | undefined) ?? 0, 5,
      32 /* USE_RANDOM_IVS = MAX_PER_STAT_IVS + 1 */, false, 0, OT_ID_PLAYER_ID, 0);
    GiveMonToPlayer(starterMon);

    // 1:1 decomp C:546 `ResetAllPicSprites()`: destroy circle + pkmn sprites
    // explicitly (= otherwise they persist over battle scene + repop at the lab
    // post-tutorial with a visible shadow and residual colors).
    // User feedback: "the shadow of the chosen Pokémon remains + its color when
    // we repop at the lab".
    // Divergence ASSUMED (the decomp YES just does ResetAllPicSprites + SetMainCallback2, and
    // relies on the battle's ResetSpriteData to clear the sprites): we destroy the mon
    // (via the REAL system = inline free tiles + palette) + the circle explicitly to avoid
    // the residual shadow/colors on return to the lab. User: "the shadow of the chosen Pokémon remains".
    const circleId = task.data[T_CIRCLE_SPRITE_ID];
    const pkmnId = task.data[T_PKMN_SPRITE_ID];
    if (pkmnId >= 0) {
      const s = rt.gSprites[pkmnId];
      if (s) { try { FreeOamMatrix(s.matrixNum); } catch (e) { void e; } }
      try { FreeAndDestroyMonPicSprite(pkmnId); } catch (e) { void e; }
    }
    if (circleId >= 0) {
      const s = rt.gSprites[circleId];
      if (s) { try { FreeOamMatrix(s.matrixNum); } catch (e) { void e; } }
      try { DestroySprite(circleId); } catch (e) { void e; }
    }
    // 1:1 decomp C:547: ResetAllPicSprites (clears the mon-pic registry).
    ResetAllPicSprites();

    // Inline-flow adaptation: the decomp swaps the CB2 (SetMainCallback2(savedCallback))
    // which stops the task de facto; with us the global registry keeps running
    // until the battle-init ResetTasks → explicit destroy so that the task does not
    // run again between the COMMIT and the battle.
    DestroyTask(taskId);

    // 1:1 decomp CB2_GiveStarter: NO overworld restoration here. The transition
    // BLUR (pixelation) captures the starter screen and fades toward the battle; the overworld
    // returns AFTER the battle (CB2_EndFirstBattle → ReturnToField). The old cleanupScene()
    // re-initialised BG1/2/3 on the map + ShowBg → erased the starter screen before the
    // transition (= no pixelation effect, screen cleared). [bug #2]

    // 1:1 decomp `CB2_StartFirstBattle` (battle_setup.c:930): chained battle.
    // L path: boots the REAL decomp loop (CB2 swap). _firstBattleFlow stays null ->
    // the V path tick-loop (l.520) is a no-op; we mark the ChooseStarter flow finished
    // (_done): its role - drive starter + chain battle - is finished. The battle + the return
    // to the OW (CB2_EndFirstBattle -> ReturnToFieldContinueScript) are driven by the CB2 chain.
    // 1:1 decomp: on the CB2 swap to the battle, the starter-screen sprites cease
    // to exist (ResetSpriteData at battle boot). Our flow stays inline → the cursor
    // (SpriteCB_SelectionHand) kept ticking during CB2_BattleStartTransition, on
    // a TASK SLOT already recycled by the battle → `sel` out of bounds → throw EVERY FRAME
    // in runSpriteCallbacks → tickFixed died (no more camera or object events), and the
    // hand stayed displayed jumping to the center. So we cut the callback here, at the exit
    // of the screen, as the decomp does (the sprite itself goes with the battle's ResetSpriteData).
    // 🐛 fix 2026-07-26: the identity comparison `_s.callback === SpriteCB_SelectionHand`
    // NEVER matched (the template sets a wrapper `(s) => SpriteCB_SelectionHand(s)`,
    // cf. sSpriteTemplate_Hand l.197) → neutralization was DEAD. In-game consequence: the hand
    // (and the pokeballs) kept ticking during the transition while the task slot
    // had just been freed by `DestroyTask` above and then RECYCLED by the battle →
    // `tStarterSelection` read = data[0] of ANOTHER task (=1) → the hand JUMPED TO THE CENTER
    // ~0.7 s instead of staying above the chosen ball (user bug: "after a NO then
    // re-choice, the hand always returns to the center"). 1:1 reference: `CB2_GiveStarter`
    // does `ResetTasks()` (battle_setup.c:924) and `CB2_StartFirstBattle` (c:930-948)
    // calls ONLY `UpdatePaletteFade()` + `RunTasks()` — NOT `AnimateSprites()`: on GBA
    // no sprite callback runs during the BLUR transition, the hand stays FROZEN
    // above the chosen ball until the battle's ResetSpriteData. We reproduce this freeze
    // by removing the callbacks of the screen's sprites (by registered ID, not by identity),
    // WITHOUT touching visibility (the GBA keeps them on screen for the BLUR capture).
    {
      for (const _id of [_starterHandSpriteId, ..._starterPokeballSpriteIds]) {
        const _s = _id >= 0 ? rt.gSprites[_id] : undefined;
        if (_s?.inUse) _s.callback = null;
      }
    }
    // NB: the release `setFieldCameraSuspended(false)` was MOVED to
    // ReturnToFieldFromBattleOrMenu (src/overworld.ts, on the VBlank re-arm of the
    // field): setting it HERE (before StartFirstBattle) let the field VBlank
    // run a few frames → FieldUpdateBgTilemapScroll rewrote the VOFS
    // while the starter screen still holds the BGs = starter background shifted
    // (observed in game). The field only becomes the owner of the BGs again on restore.
    StartFirstBattle();
    _firstBattleStarted = true;
    _done = true;
  } else if (choice === 1 || choice === -1 /* MENU_B_PRESSED */) {
    // NO: 1:1 decomp C:551-561:
    //   PlaySE(SE_SELECT);
    //   FreeOamMatrix + FreeAndDestroyMonPicSprite(tPkmnSpriteId);
    //   FreeOamMatrix + DestroySprite(tCircleSpriteId);
    //   gTasks[taskId].func = Task_DeclineStarter;
    void (async () => {
      try {
        const { PlaySE } = await import('../harness/runtime/decomp-globals');
        PlaySE(5);  // SE_SELECT = 5 (= 1:1 decomp constants/songs.h:11)
      } catch (e) { void e; }
    })();
    // 1:1 STRICT decomp C:553-559:
    //   spriteId = tPkmnSpriteId;  FreeOamMatrix(gSprites[spriteId].oam.matrixNum);  FreeAndDestroyMonPicSprite(spriteId);
    //   spriteId = tCircleSpriteId; FreeOamMatrix(gSprites[spriteId].oam.matrixNum);  DestroySprite(&gSprites[spriteId]);
    const pkmnId = task.data[T_PKMN_SPRITE_ID];
    const circleId = task.data[T_CIRCLE_SPRITE_ID];
    if (pkmnId >= 0) {
      const s = rt.gSprites[pkmnId];
      if (s) { try { FreeOamMatrix(s.matrixNum); } catch (e) { void e; } }
      try { FreeAndDestroyMonPicSprite(pkmnId); } catch (e) { void e; }
    }
    if (circleId >= 0) {
      const s = rt.gSprites[circleId];
      if (s) { try { FreeOamMatrix(s.matrixNum); } catch (e) { void e; } }
      try { DestroySprite(circleId); } catch (e) { void e; }
    }
    task.func = (t: { taskId: number }) => Task_DeclineStarter(t.taskId);
  }
}

// ─── Task_DeclineStarter (= 1:1 decomp C:565-568) ───────────────────────
function Task_DeclineStarter(taskId: number): void {
  // gTasks[taskId].func = Task_StarterChoose;
  gTasks[taskId].func = (t: { taskId: number }) => Task_StarterChoose(t.taskId);
}

// ─── CreateStarterPokemonLabel (= 1:1 pokeemerald/src/starter_choose.c:570-606) ─────
function CreateStarterPokemonLabel(selection: number): void {
  const rt = getRuntime();
  if (!rt) return;
  // u16 species = GetStarterPokemon(selection);
  const speciesEnum = GetStarterPokemon(selection);
  // CopyMonCategoryText(SpeciesToNationalPokedexNum(species), categoryText);
  const speciesNum = resolveDecompConstant(speciesEnum) ?? 0;
  const categoryText = new Uint8Array(32);
  CopyMonCategoryText(SpeciesToNationalPokedexNum(speciesNum), categoryText);
  // speciesName = gSpeciesNames[species];
  const speciesName = getSpeciesName(speciesEnum);

  // winTemplate = sWindowTemplate_StarterLabel;
  // winTemplate.tilemapLeft = sStarterLabelCoords[selection][0];
  // winTemplate.tilemapTop = sStarterLabelCoords[selection][1];
  const [tilemapLeft, tilemapTop] = sStarterLabelCoords[selection];
  const winTemplate: WindowTemplate = {
    ...sWindowTemplate_StarterLabel,
    tilemapLeft, tilemapTop,
  };

  // sStarterLabelWindowId = AddWindow(&winTemplate);
  sStarterLabelWindowId = AddWindow(winTemplate);
  // FillWindowPixelBuffer(sStarterLabelWindowId, PIXEL_FILL(0));
  FillWindowPixelBuffer(sStarterLabelWindowId, 0);

  // width = GetStringCenterAlignXOffset(FONT_NARROW, categoryText, 0x68);
  const widthCat = GetStringCenterAlignXOffset(categoryText, 0x68, FONT_NARROW);
  // AddTextPrinterParameterized3(sStarterLabelWindowId, FONT_NARROW, width, 1, sTextColors, 0, categoryText);
  AddTextPrinterParameterized3(
    sStarterLabelWindowId, FONT_NARROW, widthCat, 1, sTextColors, 0, categoryText,
  );

  // width = GetStringCenterAlignXOffset(FONT_NORMAL, speciesName, 0x68);
  const widthSpecies = GetStringCenterAlignXOffset(speciesName, 0x68, FONT_NORMAL);
  // AddTextPrinterParameterized3(sStarterLabelWindowId, FONT_NORMAL, width, 17, sTextColors, 0, speciesName);
  AddTextPrinterParameterized3(
    sStarterLabelWindowId, FONT_NORMAL, widthSpecies, 17, sTextColors, 0, speciesName,
  );

  // PutWindowTilemap(sStarterLabelWindowId);
  PutWindowTilemap(sStarterLabelWindowId);
  // ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(0);

  // 1:1 decomp C:600-605: WIN0 mask on the label area for DARKEN effect.
  //   labelLeft = sStarterLabelCoords[selection][0] * 8 - 4;
  //   labelRight = (sStarterLabelCoords[selection][0] + 13) * 8 + 4;
  //   labelTop = sStarterLabelCoords[selection][1] * 8;
  //   labelBottom = (sStarterLabelCoords[selection][1] + 4) * 8;
  //   SetGpuReg(REG_OFFSET_WIN0H, WIN_RANGE(labelLeft, labelRight));
  //   SetGpuReg(REG_OFFSET_WIN0V, WIN_RANGE(labelTop, labelBottom));
  const labelLeft = tilemapLeft * 8 - 4;
  const labelRight = (tilemapLeft + 13) * 8 + 4;
  const labelTop = tilemapTop * 8;
  const labelBottom = (tilemapTop + 4) * 8;
  rt.SetGpuReg(0x40, (labelLeft << 8) | labelRight);
  rt.SetGpuReg(0x44, (labelTop << 8) | labelBottom);
}

// ─── ClearStarterLabel (= 1:1 decomp C:608-617) ─────────────────────────
function ClearStarterLabel(): void {
  const rt = getRuntime();
  if (sStarterLabelWindowId < 0) {
    if (rt) { rt.SetGpuReg(0x40, 0); rt.SetGpuReg(0x44, 0); }
    return;
  }
  // FillWindowPixelBuffer(sStarterLabelWindowId, PIXEL_FILL(0));
  FillWindowPixelBuffer(sStarterLabelWindowId, 0);
  // ClearWindowTilemap(sStarterLabelWindowId);
  ClearWindowTilemap(sStarterLabelWindowId);
  // RemoveWindow(sStarterLabelWindowId);
  RemoveWindow(sStarterLabelWindowId);
  // sStarterLabelWindowId = WINDOW_NONE;
  sStarterLabelWindowId = -1;
  // SetGpuReg(REG_OFFSET_WIN0H, 0);
  // SetGpuReg(REG_OFFSET_WIN0V, 0);
  if (rt) { rt.SetGpuReg(0x40, 0); rt.SetGpuReg(0x44, 0); }
  // ScheduleBgCopyTilemapToVram(0);
  ScheduleBgCopyTilemapToVram(0);
}

// ─── Task_MoveStarterChooseCursor (= 1:1 decomp C:619-623) ──────────────
function Task_MoveStarterChooseCursor(taskId: number): void {
  // ClearStarterLabel();
  ClearStarterLabel();
  // gTasks[taskId].func = Task_CreateStarterLabel;
  gTasks[taskId].func = (t: { taskId: number }) => Task_CreateStarterLabel(t.taskId);
}

// ─── Task_CreateStarterLabel (= 1:1 decomp C:625-629) ───────────────────
function Task_CreateStarterLabel(taskId: number): void {
  const task = gTasks[taskId];
  // CreateStarterPokemonLabel(gTasks[taskId].tStarterSelection);
  CreateStarterPokemonLabel(task.data[T_STARTER_SELECTION]);
  // gTasks[taskId].func = Task_HandleStarterChooseInput;
  task.func = (t: { taskId: number }) => Task_HandleStarterChooseInput(t.taskId);
}

// ─── CreatePokemonFrontSprite (= 1:1 decomp C:631-638) ──────────────────
function CreatePokemonFrontSprite(species: string, x: number, y: number): number {
  // 1:1 STRICT decomp C:631-638:
  //   spriteId = CreateMonPicSprite_Affine(species, SHINY_ODDS, 0, MON_PIC_AFFINE_FRONT, x, y, 14, TAG_NONE);
  //   gSprites[spriteId].oam.priority = 0;
  //   return spriteId;
  // SHINY_ODDS = 8 (decomp constants/pokemon.h) — otId: not relevant here (our substrate
  // = pre-loaded normal palette). The REAL system (trainer_pokemon_sprites) handles inline tiles
  // + palette slot 14 + registry sSpritePics → DestroySprite frees the tiles on decline/re-select.
  const rt = getRuntime();
  if (!rt) return -1;
  const SHINY_ODDS = 8;
  const spriteId = CreateMonPicSprite_Affine(species, SHINY_ODDS, 0, MON_PIC_AFFINE_FRONT, x, y, 14, TAG_NONE);
  if (spriteId === 0xFFFF) return -1;
  // 1:1 decomp C:636: gSprites[spriteId].oam.priority = 0 (in front of the pokeball/circle).
  const sprite = rt.gSprites[spriteId];
  if (sprite) rt.gba.oam[sprite.oamIndex].priority = 0;
  return spriteId;
}

// ─── SpriteCB_SelectionHand (= 1:1 decomp C:640-647) ────────────────────
function SpriteCB_SelectionHand(sprite: { x: number; y: number; y2: number; data: number[] }): void {
  // Inline-flow adaptation: the decomp cuts these callbacks at the CB2 swap (COMMIT);
  // with us the sprites tick until battle-init → no-op if the task is dead.
  const task = gTasks[sprite.data[0]];
  if (!task?.isActive) return;
  // sprite->x = sCursorCoords[gTasks[sprite->data[0]].tStarterSelection][0];
  // sprite->y = sCursorCoords[gTasks[sprite->data[0]].tStarterSelection][1];
  const sel = task.data[T_STARTER_SELECTION];
  // 🐛 fix 2026-07-19: the decomp DESTROYS these sprites at the CB2 swap; with us they tick
  // until battle-init, and the task SLOT is then RECYCLED by the battle → `isActive` is
  // true but data[] belongs to another task → `sel` out of bounds → `sCursorCoords[sel][0]`
  // throws EVERY FRAME in runSpriteCallbacks → `tickFixed THREW` → THE WHOLE TICK DIES
  // (no more camera or object-event updates: "the map no longer scrolls", "the NPCs
  // stay frozen" after the Birch tutorial). Clean exit = equivalent of the destroyed sprite.
  if (!(sel >= 0 && sel < sCursorCoords.length)) return;
  sprite.x = sCursorCoords[sel][0];
  sprite.y = sCursorCoords[sel][1];
  // sprite->y2 = Sin(sprite->data[1], 8);
  sprite.y2 = Sin(sprite.data[1], 8);
  // sprite->data[1] = (u8)(sprite->data[1]) + 4;  (u8 wrap = & 0xFF)
  sprite.data[1] = (sprite.data[1] + 4) & 0xFF;
}

// ─── SpriteCB_Pokeball (= 1:1 decomp C:649-656) ─────────────────────────
function SpriteCB_Pokeball(sprite: { data: number[]; animNum?: number }, spriteId: number): void {
  // 1:1 decomp:
  //   if (gTasks[sprite->sTaskId].tStarterSelection == sprite->sBallId)
  //       StartSpriteAnimIfDifferent(sprite, 1);  // Moving
  //   else
  //       StartSpriteAnimIfDifferent(sprite, 0);  // Still
  const taskId = sprite.data[S_TASK_ID];
  const ballId = sprite.data[S_BALL_ID];
  // Inline-flow adaptation: no-op if the task is dead (cf. SpriteCB_SelectionHand).
  const task = gTasks[taskId];
  if (!task?.isActive) return;
  const wantAnim = task.data[T_STARTER_SELECTION] === ballId ? 1 : 0;
  if (sprite.animNum !== wantAnim) {
    const rt = getRuntime();
    if (rt) rt.StartSpriteAnim(spriteId, wantAnim);
    sprite.animNum = wantAnim;
  }
}

// ─── SpriteCB_StarterPokemon (= 1:1 decomp C:658-669) ───────────────────
function SpriteCB_StarterPokemon(sprite: { x: number; y: number }): void {
  // Move sprite to upper center of screen.
  if (sprite.x > STARTER_PKMN_POS_X) sprite.x -= 4;
  if (sprite.x < STARTER_PKMN_POS_X) sprite.x += 4;
  if (sprite.y > STARTER_PKMN_POS_Y) sprite.y -= 2;
  if (sprite.y < STARTER_PKMN_POS_Y) sprite.y += 2;
}

// (cleanupScene REMOVED 2026-07-02 — dead code since the bug #2 fix: it
//  restored the overworld BEFORE the battle, breaking the BLUR transition; not
//  in the decomp CB2_GiveStarter. Post-battle OW return verified in game.)

// ─── Public interface ───────────────────────────────────────────────────

export interface ChooseStarterFlow {
  /** Per-frame tick. Returns true when done (= script can resume). */
  tick(): boolean;
}

/** Build a fresh ChooseStarter flow. Sync return + internal async preload:
 *  tick() returns false until assets loaded + CB2_ChooseStarter init done. */
export function startChooseStarterFlow(): ChooseStarterFlow {
  _done = false;
  _initRan = false;
  _committedStarter = -1;
  _firstBattleFlow = null;
  _firstBattleStarted = false;

  // Fire-and-forget init (= async asset preload + CB2_ChooseStarter setup).
  (async () => {
    try {
      await CB2_ChooseStarter();
      _initRan = true;
    } catch (e) {
      console.error('[StarterChoose] init failed', e);
      _done = true;  // exit on error
    }
  })();

  return {
    tick(): boolean {
      if (!_initRan) return false;
      return CB2_StarterChoose();
    },
  };
}

/**
 * mail.ts — Strict 1:1 port of `src/mail.c` (753 lines of decomp).
 *
 * Source of truth:
 *   - `refs/pokeemeraude/src/mail.c`
 *   - `refs/pokeemeraude/include/mail.h`
 *   - `refs/pokeemeraude/include/global.h:770` (struct Mail)
 *
 * Role in the port:
 *   - ReadMail(mail, exitCallback, hasText): entry point CB2 swap that displays
 *     a mail held by a Pokémon (= party menu context → "READ MAIL" item
 *     menu → this CB2 swap, key A/B → restore exitCallback).
 *   - sMailGraphics[12] table palette/tiles/tilemap per mail type.
 *   - sMailLayouts_Wide / sMailLayouts_Tall: positional data per mail type.
 *   - VBlank pipeline + icon sprite (BEAD = poke icon @96/128, DREAM @40/128).
 *
 * Dependencies deferred 1:1 (explicit stubs, runtime warn):
 *   - easy_chat.c: `CopyEasyChatWord`, `ConvertEasyChatWordsToString` — already
 *     stubbed in decomp-bridge (throws NI). We wrap them to expose a warn
 *     that does not throw (= mail readable with a placeholder, no crash).
 *   - pokemon_icon.c: `GetIconSpeciesNoPersonality`, `LoadMonIconPalette`,
 *     `CreateMonIconNoPersonality`, `FreeMonIconPalette`,
 *     `FreeAndDestroyMonIconSprite` — not ported. No-op stubs (= mail bead/dream
 *     displayed without the Pokémon icon, background/text 1:1).
 *   - scanline_effect.c: `ScanlineEffect_Stop` — runtime no-op stub (engine
 *     does not model scanline effects for static menus).
 *   - international_string_util.c: `ConvertInternationalPlayerName` — no-op stub
 *     (= player name already UTF-8 in our port).
 *   - text_window.c: `LoadMessageBoxGfx` not required here (= mail.c uses
 *     GetOverworldTextboxPalettePtr directly, not a message box frame).
 *
 * Graphics assets (DEBT):
 *   - No mail asset extracted into `public/decomp/em/mail/`. The 12 mail
 *     designs (orange/harbor/glitter/mech/wood/wave/bead/shadow/tropic/dream/
 *     fab/retro) each have palette + tiles + tilemap in
 *     `graphics/mail/<name>/{palette.gbapal, tiles.4bpp.lz, tilemap.bin.lz}`
 *     of the source decomp. To be extracted with the existing script
 *     `scripts/extract_emerald_assets.py`; until that is done,
 *     `sMailGraphics[*].tiles/tileMap/palette` return null and the BG is
 *     empty (= happy path A/B = wireframe testable but not pixel-perfect).
 *   - The pipeline is nonetheless 1:1: DecompressAndCopyTileDataToVram +
 *     CopyToBgTilemapBuffer + LoadPalette are called; they will take effect
 *     as soon as the assets are present (= zero code diff to make).
 *
 *
 *  TS / 1:1 conventions:
 *   - `sMailRead` is our EWRAM (= the only module-local singleton allowed).
 *   - The state machine cases (= MailReadBuildGraphics switch state++) are
 *     preserved in full.
 *   - The callbacks (CB2_*, VBlankCB_*) are module-level functions.
 */

import {
  getRuntime,
  LoadPalette,
  ResetPaletteFade,
  ResetTasks,
  ScanlineEffect_Stop,
  FreeAllSpritePalettes,
  PALETTES_ALL,
  CpuFill16, OAM_SIZE, OAM,
} from '../harness/runtime/decomp-globals';
import {AllocZeroed, SetVBlankCallback} from "../harness/runtime/decomp-bridge";
import { ResetSpriteData } from './sprite';
import { BeginNormalPaletteFade, UpdatePaletteFade } from './palette';
import { SetGpuReg } from './gpu_regs';
import { GetOverworldTextboxPalettePtr } from './text_window';
import { JOY_NEW, AnimateSprites, BuildOamBuffer } from '../harness/runtime/decomp-globals';
import {
  InitWindows,
  PutWindowTilemap,
  FillWindowPixelBuffer,
  CopyWindowToVram,
  FreeAllWindowBuffers,
  type WindowTemplate,
} from './window';
import { ShowBg, FillBgTilemapBufferRect_Palette0, CopyToBgTilemapBuffer, CopyBgTilemapBufferToVram, ResetBgsAndClearDma3BusyFlags, InitBgsFromTemplates } from './window';
import { loadTileBin, loadGbaPal, loadTilemapBin } from '../harness/gba/png-loader';
import { ConvertEasyChatWordsToString, CopyEasyChatWord } from './easy_chat';
import { GetIconSpeciesNoPersonality, LoadMonIconPalette, CreateMonIconNoPersonality, FreeMonIconPalette, FreeAndDestroyMonIconSprite, PreloadMonIcon, IsMonIconLoaded } from './pokemon_icon';
import { RunTextPrinters, DeactivateAllTextPrinters, FONT_NORMAL, GetStringCenterAlignXOffset } from './text';
import { AddTextPrinterParameterized3 } from './menu';
import { StringCopy, StringAppend, StringLength } from '../include/string_util';
import { encodeOwText } from '../include/text';
import { RGB, RGB_BLACK, RGB_WHITE, PLTT_SIZE_4BPP } from '../include/gba/defines';
import { BG_PLTT_ID, REG_OFFSET_DISPCNT, REG_OFFSET_BG0HOFS, REG_OFFSET_BG0VOFS, REG_OFFSET_BG1HOFS, REG_OFFSET_BG1VOFS, REG_OFFSET_BG2HOFS, REG_OFFSET_BG2VOFS, REG_OFFSET_BG3HOFS, REG_OFFSET_BG3VOFS, REG_OFFSET_BLDCNT, REG_OFFSET_BLDALPHA, DISPCNT_OBJ_ON, DISPCNT_OBJ_1D_MAP } from '../harness/runtime/decomp-runtime';
import { gSaveBlock2Ptr } from './engine/save/save-block-state';
import { TEXT_COLOR_TRANSPARENT, TEXT_DYNAMIC_COLOR_1, TEXT_DYNAMIC_COLOR_2 } from '../include/constants/characters';
import { PIXEL_FILL } from './window';
import { A_BUTTON, B_BUTTON } from '../include/gba/io_reg';
import type { Mail } from './engine/save/save-blocks';
import { DISPLAY_WIDTH, DISPLAY_HEIGHT, TILE_WIDTH, TILE_HEIGHT } from '../include/gba/defines';
import { GENDER_COUNT, LANGUAGE_ENGLISH, MALE, FEMALE } from '../include/constants/global';
import {
  ITEM_ORANGE_MAIL, ITEM_HARBOR_MAIL, ITEM_GLITTER_MAIL, ITEM_MECH_MAIL,
  ITEM_WOOD_MAIL, ITEM_WAVE_MAIL, ITEM_BEAD_MAIL, ITEM_SHADOW_MAIL,
  ITEM_TROPIC_MAIL, ITEM_DREAM_MAIL, ITEM_FAB_MAIL, ITEM_RETRO_MAIL,
  FIRST_MAIL_INDEX, ITEM_TO_MAIL,
  SPECIES_NONE, NUM_SPECIES,
  MailSpeciesToSpecies,
} from './mail_data';

// ─── Type aliases 1:1 decomp ─────────────────────────────────────────────────

/** 1:1 decomp `typedef void (*MainCallback)(void)` (main.h). */
export type MainCallback = (() => void) | null;

// ─── Local constants 1:1 decomp ───────────────────────────────────────────

/** 1:1 decomp `gba/defines.h:75-76` — `DISPLAY_TILE_WIDTH = (DISPLAY_WIDTH / TILE_WIDTH)`. */
const DISPLAY_TILE_WIDTH = DISPLAY_WIDTH / TILE_WIDTH;    // = 240/8 = 30
const DISPLAY_TILE_HEIGHT = DISPLAY_HEIGHT / TILE_HEIGHT; // = 160/8 = 20

/** 1:1 decomp `window.h:24` — `enum { COPYWIN_NONE, COPYWIN_MAP, COPYWIN_GFX, COPYWIN_FULL }`. */
const COPYWIN_FULL = 3;

/** 1:1 decomp `mail.c:24-28` — `enum { ICON_TYPE_NONE, ICON_TYPE_BEAD, ICON_TYPE_DREAM }`. */
const ICON_TYPE_NONE = 0;
const ICON_TYPE_BEAD = 1;
const ICON_TYPE_DREAM = 2;

/** 1:1 decomp `include/constants/global.h:25` — `#define GENDER_COUNT 2`.
 *  Moved to import from decomp-data global-data.ts (cleanup B7). */

/** 1:1 decomp `include/constants/global.h:8` — `#define GAME_LANGUAGE LANGUAGE_ENGLISH (=2)`.
 *  Our English port: we align 1:1 on GAME_LANGUAGE = LANGUAGE_ENGLISH = 2.
 *  Moved to import from decomp-data global-data.ts (cleanup B7). */
const GAME_LANGUAGE = LANGUAGE_ENGLISH;

// ─── Internal types 1:1 decomp ───────────────────────────────────────────────

/** 1:1 decomp `mail.c:30-35` `struct MailLineLayout`.
 *
 *  numEasyChatWords:2 + xOffset:6 = 1 byte; height = 1 byte.
 *  TS: no bitfield → 2 numbers.
 */
interface MailLineLayout {
  numEasyChatWords: number;
  xOffset: number;
  height: number;
}

/** 1:1 decomp `mail.c:37-45` `struct MailLayout`. */
interface MailLayout {
  numLines: number;
  signatureYPos: number;
  signatureWidth: number;
  wordsYPos: number;
  wordsXPos: number;
  lines: readonly MailLineLayout[];
}

/** 1:1 decomp `mail.c:47-55` `struct MailGraphics`.
 *
 *  The palette/tiles/tileMap are `const u16 *` / `const u32 *` in the decomp
 *  (= asset symbols). In the TS port, we store directly the
 *  preloaded `Uint16Array | Uint8Array` (or `null` as long as the asset is not
 *  extracted into `public/decomp/em/mail/`).
 */
interface MailGraphics {
  palette: Uint16Array | null;
  tiles: Uint8Array | null;
  tileMap: Uint16Array | null;
  unused: number;
  textColor: number;
  textShadow: number;
}

/** 1:1 decomp `mail.c:57-76` `struct MailRead`. EWRAM runtime state. */
interface MailRead {
  /*0x0000*/ message: Uint8Array[];      // [8][64] — buffer text per line
  /*0x0200*/ playerName: Uint8Array;       // u8[12] decomp; TS: Uint8Array (byte-level, G2)
  /*0x020C*/ exitCallback: MainCallback;
  /*0x0210*/ callback: (() => void) | null;
  /*0x0214*/ mail: Mail | null;
  /*0x0218*/ hasText: boolean;
  /*0x0219*/ signatureWidth: number;
  /*0x021a*/ mailType: number;
  /*0x021b*/ iconType: number;
  /*0x021c*/ monIconSpriteId: number;
  /*0x021d*/ language: number;
  /*0x021e*/ international: boolean;
  /*0x0220*/ parserSingle: ((dest: any, word: number) => any) | null;
  /*0x0224*/ parserMultiple: ((dest: any, src: number[] | Uint16Array, length1: number, length2: number) => any) | null;
  /*0x0228*/ layout: MailLayout | null;
  /*0x022c*/ bg1TilemapBuffer: Uint8Array;  // [0x1000]
  /*0x122c*/ bg2TilemapBuffer: Uint8Array;  // [0x1000]
}

// ─── EWRAM (= module-local singleton) ────────────────────────────────────────

/** 1:1 decomp `static EWRAM_DATA struct MailRead *sMailRead = NULL;` (mail.c:78). */
let sMailRead: MailRead | null = null;

// ─── BG / Window templates 1:1 decomp ────────────────────────────────────────

/** 1:1 decomp `static const struct BgTemplate sBgTemplates[]` (mail.c:89-106). */
const sBgTemplates = [
  { bg: 0, charBaseIndex: 2, mapBaseIndex: 31, screenSize: 0, paletteMode: 0, priority: 0, baseTile: 0 },
  { bg: 1, charBaseIndex: 0, mapBaseIndex: 30, screenSize: 0, paletteMode: 0, priority: 1, baseTile: 0 },
  { bg: 2, charBaseIndex: 0, mapBaseIndex: 29, screenSize: 0, paletteMode: 0, priority: 2, baseTile: 0 },
] as const;

/** 1:1 decomp `static const struct WindowTemplate sWindowTemplates[]` (mail.c:108-119).
 *  Followed by `DUMMY_WIN_TEMPLATE` (= sentinel `bg == 0xFF`, cf.
 *  gba-window-system.ts:155 InitWindows). */
const sWindowTemplates: readonly WindowTemplate[] = [
  { bg: 0, tilemapLeft: 2, tilemapTop: 3, width: 26, height: 15, paletteNum: 15, baseBlock: 1 },
  // 1:1 decomp DUMMY_WIN_TEMPLATE — bg = 0xFF sentinel stops the allocation.
  { bg: 0xFF, tilemapLeft: 0, tilemapTop: 0, width: 0, height: 0, paletteNum: 0, baseBlock: 0 },
];

/** 1:1 decomp `static const u8 sTextColors[]` (mail.c:121-125). */
const sTextColors: readonly number[] = [
  TEXT_COLOR_TRANSPARENT,
  TEXT_DYNAMIC_COLOR_1,
  TEXT_DYNAMIC_COLOR_2,
];

/** 1:1 decomp `static const u16 sBgColors[GENDER_COUNT][2]` (mail.c:129-132).
 *  Alternating bars dark/light. MALE = blue, FEMALE = red.
 *
 *    [MALE]   = { RGB(13, 22, 26), RGB(5, 13, 20) },
 *    [FEMALE] = { RGB(28, 15, 17), RGB(20, 6, 14) }
 */
const sBgColors: readonly (readonly number[])[] = (() => {
  const out: number[][] = new Array(GENDER_COUNT);
  out[MALE] = [RGB(13, 22, 26), RGB(5, 13, 20)];
  out[FEMALE] = [RGB(28, 15, 17), RGB(20, 6, 14)];
  return out;
})();

// ─── sMailGraphics[12] 1:1 decomp (mail.c:134-231) ───────────────────────────
//
// The `gMailPalette_*`, `gMailTiles_*`, `gMailTilemap_*` assets are
// `extern const ...` symbols of the decomp pointing to `graphics/mail/<name>/`.
// The decomp has them IN ROM (synchronous); we load them from the network
// (async) via `_mailLoadGraphics(mailType)` on the first hit of case 8 of
// `MailReadBuildGraphics`. The fields start at `null` (initial value) and
// are filled once the fetch is done → case 8 GATES (return false) for the time
// of the load. Minimal M3 deviation (1 line of gate), otherwise 1:1.

function _stubAsset(_name: string): null {
  // Initial value `null` (filled async by _mailLoadGraphics). The decomp
  // symbol name is kept for 1:1 traceability.
  return null;
}

const sMailGraphics: readonly MailGraphics[] = [
  // [ITEM_TO_MAIL(ITEM_ORANGE_MAIL)] = 0
  {
    palette: _stubAsset('gMailPalette_Orange'),
    tiles: _stubAsset('gMailTiles_Orange'),
    tileMap: _stubAsset('gMailTilemap_Orange'),
    unused: 0x2C0,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_HARBOR_MAIL)] = 1
  {
    palette: _stubAsset('gMailPalette_Harbor'),
    tiles: _stubAsset('gMailTiles_Harbor'),
    tileMap: _stubAsset('gMailTilemap_Harbor'),
    unused: 0x2E0,
    textColor: RGB_WHITE,
    textShadow: RGB(17, 17, 17),
  },
  // [ITEM_TO_MAIL(ITEM_GLITTER_MAIL)] = 2
  {
    palette: _stubAsset('gMailPalette_Glitter'),
    tiles: _stubAsset('gMailTiles_Glitter'),
    tileMap: _stubAsset('gMailTilemap_Glitter'),
    unused: 0x400,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_MECH_MAIL)] = 3
  {
    palette: _stubAsset('gMailPalette_Mech'),
    tiles: _stubAsset('gMailTiles_Mech'),
    tileMap: _stubAsset('gMailTilemap_Mech'),
    unused: 0x1E0,
    textColor: RGB_WHITE,
    textShadow: RGB(17, 17, 17),
  },
  // [ITEM_TO_MAIL(ITEM_WOOD_MAIL)] = 4
  {
    palette: _stubAsset('gMailPalette_Wood'),
    tiles: _stubAsset('gMailTiles_Wood'),
    tileMap: _stubAsset('gMailTilemap_Wood'),
    unused: 0x2E0,
    textColor: RGB_WHITE,
    textShadow: RGB(17, 17, 17),
  },
  // [ITEM_TO_MAIL(ITEM_WAVE_MAIL)] = 5
  {
    palette: _stubAsset('gMailPalette_Wave'),
    tiles: _stubAsset('gMailTiles_Wave'),
    tileMap: _stubAsset('gMailTilemap_Wave'),
    unused: 0x300,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_BEAD_MAIL)] = 6
  {
    palette: _stubAsset('gMailPalette_Bead'),
    tiles: _stubAsset('gMailTiles_Bead'),
    tileMap: _stubAsset('gMailTilemap_Bead'),
    unused: 0x140,
    textColor: RGB_WHITE,
    textShadow: RGB(17, 17, 17),
  },
  // [ITEM_TO_MAIL(ITEM_SHADOW_MAIL)] = 7
  {
    palette: _stubAsset('gMailPalette_Shadow'),
    tiles: _stubAsset('gMailTiles_Shadow'),
    tileMap: _stubAsset('gMailTilemap_Shadow'),
    unused: 0x300,
    textColor: RGB_WHITE,
    textShadow: RGB(17, 17, 17),
  },
  // [ITEM_TO_MAIL(ITEM_TROPIC_MAIL)] = 8
  {
    palette: _stubAsset('gMailPalette_Tropic'),
    tiles: _stubAsset('gMailTiles_Tropic'),
    tileMap: _stubAsset('gMailTilemap_Tropic'),
    unused: 0x220,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_DREAM_MAIL)] = 9
  {
    palette: _stubAsset('gMailPalette_Dream'),
    tiles: _stubAsset('gMailTiles_Dream'),
    tileMap: _stubAsset('gMailTilemap_Dream'),
    unused: 0x340,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_FAB_MAIL)] = 10
  {
    palette: _stubAsset('gMailPalette_Fab'),
    tiles: _stubAsset('gMailTiles_Fab'),
    tileMap: _stubAsset('gMailTilemap_Fab'),
    unused: 0x2a0,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
  // [ITEM_TO_MAIL(ITEM_RETRO_MAIL)] = 11
  {
    palette: _stubAsset('gMailPalette_Retro'),
    tiles: _stubAsset('gMailTiles_Retro'),
    tileMap: _stubAsset('gMailTilemap_Retro'),
    unused: 0x520,
    textColor: RGB(10, 10, 10),
    textShadow: RGB(25, 25, 25),
  },
];

// ─── Async loading of mail graphics (M3 bridge ROM→network) ───────────────
//
// The decomp reads `sMailGraphics[t].{tiles,tileMap,palette}` directly from the ROM.
// Here we fetch the extracted assets (`public/decomp/em/mail/<design>/`):
//   - tiles.png   → loadTileBin (loads the `.4bpp.bin` sibling = raw indices;
//                   size = the decomp's `unused` field, verified byte-exact)
//   - palette.pal → loadGbaPal (= gMailPalette_<design>, 16 RGB15; == PLTE 16/16)
//   - map.bin     → loadTilemapBin (Uint16Array of tilemap entries)
// Once loaded, we fill the (mutable) fields of the table → case 8 of
// MailReadBuildGraphics is unblocked (gate). Idempotent (guard _mailGfxLoading).

/** `graphics/mail/<design>/` directories indexed by mailType (= ITEM_TO_MAIL). */
const sMailDesignDirs = [
  'orange', 'harbor', 'glitter', 'mech', 'wood', 'wave',
  'bead', 'shadow', 'tropic', 'dream', 'fab', 'retro',
] as const;

const _mailGfxLoaded: boolean[] = new Array(sMailDesignDirs.length).fill(false);
const _mailGfxLoading: Array<Promise<void> | null> = new Array(sMailDesignDirs.length).fill(null);
// M3: set by case 8 when it GATES on the async fetch → signals to
// CB2_InitMailRead to yield the frame (otherwise its solo do-while spins → freeze).
let _mailGfxWaiting = false;

/** Loads (once) the tiles/palette/tileMap of design `mailType` into the table.
 *  Fire-and-forget: case 8 gates on `_mailGfxLoaded[mailType]`. On a network
 *  failure, it still releases the gate → mail rendered as wireframe (= former
 *  fallback), never a freeze. */
function _mailLoadGraphics(mailType: number): void {
  if (mailType < 0 || mailType >= sMailDesignDirs.length) return;
  if (_mailGfxLoaded[mailType] || _mailGfxLoading[mailType]) return;
  const dir = sMailDesignDirs[mailType];
  const base = `/decomp/em/mail/${dir}`;
  _mailGfxLoading[mailType] = (async () => {
    try {
      const [tiles, palette, tileMap] = await Promise.all([
        loadTileBin(`${base}/tiles.png`, 4),
        loadGbaPal(`${base}/palette.pal`),
        loadTilemapBin(`${base}/map.bin`),
      ]);
      const g = sMailGraphics[mailType];
      g.tiles = tiles;
      g.palette = palette;
      g.tileMap = tileMap;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn(`[mail] graphics load failed ${dir} (mail rendered as wireframe):`, e);
    } finally {
      _mailGfxLoaded[mailType] = true; // release the gate (success → real, failure → wireframe)
    }
  })();
}

// ─── sLineLayouts_Wide / sMailLayouts_Wide 1:1 decomp ────────────────────────

/** 1:1 decomp `static const struct MailLineLayout sLineLayouts_Wide[]`
 *  (mail.c:233-237). 3 lines × 3 easy chat words. */
const sLineLayouts_Wide: readonly MailLineLayout[] = [
  { numEasyChatWords: 3, xOffset: 0, height: 16 },
  { numEasyChatWords: 3, xOffset: 0, height: 16 },
  { numEasyChatWords: 3, xOffset: 0, height: 16 },
];

/** 1:1 decomp `static const struct MailLayout sMailLayouts_Wide[]`
 *  (mail.c:239-336). 12 entries, indexed by ITEM_TO_MAIL(ITEM_*_MAIL).
 *
 *  All have `numLines = 3`, `wordsYPos = 2`. Diffs: Fab has `signatureYPos = 8`,
 *  Retro has `wordsXPos = 0` (vs 4 for all the others). */
const sMailLayouts_Wide: readonly MailLayout[] = [
  // Orange (0)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Harbor (1)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Glitter (2)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Mech (3)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Wood (4)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Wave (5)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Bead (6)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Shadow (7)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Tropic (8)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Dream (9)
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Fab (10) — signatureYPos = 8
  { numLines: sLineLayouts_Wide.length, signatureYPos: 8, signatureWidth: 0, wordsYPos: 2, wordsXPos: 4, lines: sLineLayouts_Wide },
  // Retro (11) — wordsXPos = 0
  { numLines: sLineLayouts_Wide.length, signatureYPos: 0, signatureWidth: 0, wordsYPos: 2, wordsXPos: 0, lines: sLineLayouts_Wide },
];

// ─── sLineLayouts_Tall / sMailLayouts_Tall 1:1 decomp ────────────────────────

/** 1:1 decomp `static const struct MailLineLayout sLineLayouts_Tall[]`
 *  (mail.c:338-344). 5 lines: 4× 2 words then 1× 1 word. */
const sLineLayouts_Tall: readonly MailLineLayout[] = [
  { numEasyChatWords: 2, xOffset: 0, height: 16 },
  { numEasyChatWords: 2, xOffset: 0, height: 16 },
  { numEasyChatWords: 2, xOffset: 0, height: 16 },
  { numEasyChatWords: 2, xOffset: 0, height: 16 },
  { numEasyChatWords: 1, xOffset: 0, height: 16 },
];

/** 1:1 decomp `static const struct MailLayout sMailLayouts_Tall[]`
 *  (mail.c:346-443). All `wordsXPos = 30`, diffs on signatureYPos /
 *  signatureWidth / wordsYPos. */
const sMailLayouts_Tall: readonly MailLayout[] = [
  // Orange (0)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 7,  signatureWidth: 88,  wordsYPos: 11, wordsXPos: 30, lines: sLineLayouts_Tall },
  // Harbor (1)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 10, signatureWidth: 96,  wordsYPos: 9,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Glitter (2)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 12, signatureWidth: 104, wordsYPos: 5,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Mech (3)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 5,  signatureWidth: 96,  wordsYPos: 8,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Wood (4)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 10, signatureWidth: 96,  wordsYPos: 9,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Wave (5)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 9,  signatureWidth: 112, wordsYPos: 5,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Bead (6)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 12, signatureWidth: 104, wordsYPos: 9,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Shadow (7)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 13, signatureWidth: 104, wordsYPos: 13, wordsXPos: 30, lines: sLineLayouts_Tall },
  // Tropic (8)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 9,  signatureWidth: 96,  wordsYPos: 9,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Dream (9)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 9,  signatureWidth: 96,  wordsYPos: 9,  wordsXPos: 30, lines: sLineLayouts_Tall },
  // Fab (10)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 17, signatureWidth: 104, wordsYPos: 15, wordsXPos: 30, lines: sLineLayouts_Tall },
  // Retro (11)
  { numLines: sLineLayouts_Tall.length, signatureYPos: 9,  signatureWidth: 96,  wordsYPos: 5,  wordsXPos: 30, lines: sLineLayouts_Tall },
];

// ─── ReadMail entry point 1:1 decomp (mail.c:445-499) ────────────────────────

/** 1:1 decomp `void ReadMail(struct Mail *mail, MainCallback exitCallback, bool8 hasText)`.
 *
 *  Public entry point: allocates sMailRead, sets the easy_chat parsers, computes
 *  the mailType / iconType / layout, then swaps CB2 to CB2_InitMailRead. */
export function ReadMail(mail: Mail, exitCallback: MainCallback, hasText: boolean): void {
  // u16 buffer[2]; u16 species;
  const buffer = new Uint16Array(2);
  let species: number;

  sMailRead = AllocZeroed<MailRead>(0x222C) as unknown as MailRead;
  // AllocZeroed gives an empty object; we initialize the runtime fields
  // explicitly (= C equivalent `AllocZeroed(sizeof(*sMailRead))`
  // zero-fill, then ReadMail sets the fields below).
  _initMailReadStruct(sMailRead);

  sMailRead.language = GAME_LANGUAGE;
  sMailRead.international = true;
  sMailRead.parserSingle = CopyEasyChatWord;
  sMailRead.parserMultiple = ConvertEasyChatWordsToString;

  if (IS_ITEM_MAIL(mail.itemId)) {
    sMailRead.mailType = ITEM_TO_MAIL(mail.itemId);
  } else {
    sMailRead.mailType = ITEM_TO_MAIL(FIRST_MAIL_INDEX);
    hasText = false;
  }

  // 🐛 fix 2026-07-19: `international` is a JS boolean; `true as unknown as number`
  // does NOT coerce at runtime (`true === 1` is false) → it fell into `default`/case 0 =
  // sMailLayouts_Wide (JP, 3 lines). The decomp (mail.c:464, bool8 0/1) takes `case TRUE`
  // = sMailLayouts_Tall. `? 1 : 0` reproduces the decomp bool8.
  switch (sMailRead.international ? 1 : 0) {
    case 0: // FALSE
    default:
      // Never reached. JP only?
      sMailRead.layout = sMailLayouts_Wide[sMailRead.mailType];
      break;
    case 1: // TRUE
      sMailRead.layout = sMailLayouts_Tall[sMailRead.mailType];
      break;
  }

  species = MailSpeciesToSpecies(mail.species, buffer);
  if (species > SPECIES_NONE && species < NUM_SPECIES) {
    switch (sMailRead.mailType) {
      default:
        sMailRead.iconType = ICON_TYPE_NONE;
        break;
      case ITEM_TO_MAIL(ITEM_BEAD_MAIL):
        sMailRead.iconType = ICON_TYPE_BEAD;
        break;
      case ITEM_TO_MAIL(ITEM_DREAM_MAIL):
        sMailRead.iconType = ICON_TYPE_DREAM;
        break;
    }
  } else {
    sMailRead.iconType = ICON_TYPE_NONE;
  }

  sMailRead.mail = mail;
  sMailRead.exitCallback = exitCallback;
  sMailRead.hasText = hasText;
  SetMainCallback2(CB2_InitMailRead);
}

// ─── State machine builder 1:1 decomp (mail.c:501-625) ───────────────────────

/** Module-local state for the MailReadBuildGraphics state machine.
 *  1:1 decomp `gMain.state` shared between the CB2_Init scenes; here we keep
 *  a separate local (= no pollution of gMain.state between scenes). Reset to 0
 *  at the start of each ReadMail via _initMailReadStruct. */
let _gMailState = 0;

/** 1:1 decomp `static bool8 MailReadBuildGraphics(void)` (mail.c:501-625).
 *
 *  State machine 0..18: complete init pipeline of the mail scene.
 *  Returns TRUE when done (default case or 18).
 *
 *  See the decomp for the detail of each case. */
function MailReadBuildGraphics(): boolean {
  const rt = getRuntime();
  if (!sMailRead || !rt) return false;
  let icon: number;

  switch (_gMailState) {
    case 0:
      SetVBlankCallback(null);
      ScanlineEffect_Stop();
      SetGpuReg(REG_OFFSET_DISPCNT, 0);
      break;
    case 1:
      // CpuFill16(0, (void *)OAM, OAM_SIZE).
      CpuFill16(0, OAM, OAM_SIZE);
      break;
    case 2:
      ResetPaletteFade();
      break;
    case 3:
      ResetTasks();
      break;
    case 4:
      ResetSpriteData();
      break;
    case 5:
      FreeAllSpritePalettes();
      ResetTempTileDataBuffers();
      SetGpuReg(REG_OFFSET_BG0HOFS, 0);
      SetGpuReg(REG_OFFSET_BG0VOFS, 0);
      SetGpuReg(REG_OFFSET_BG1HOFS, 0);
      SetGpuReg(REG_OFFSET_BG1VOFS, 0);
      SetGpuReg(REG_OFFSET_BG2VOFS, 0);
      SetGpuReg(REG_OFFSET_BG2HOFS, 0);
      SetGpuReg(REG_OFFSET_BG3HOFS, 0);
      SetGpuReg(REG_OFFSET_BG3VOFS, 0);
      SetGpuReg(REG_OFFSET_BLDCNT,  0);
      SetGpuReg(REG_OFFSET_BLDALPHA, 0);
      break;
    case 6:
      ResetBgsAndClearDma3BusyFlags(0);
      InitBgsFromTemplates(0, sBgTemplates as any, sBgTemplates.length);
      // 1:1 decomp: SetBgTilemapBuffer(1, sMailRead->bg1TilemapBuffer)
      //              SetBgTilemapBuffer(2, sMailRead->bg2TilemapBuffer)
      // Our engine: the buffers are module-local Uint8Array that
      // _bgScheduleCopy copies to VRAM; we do not register a pointer
      // (see pattern bag-menu.ts _bagScheduleBgCopy).
      SetBgTilemapBuffer(1, sMailRead.bg1TilemapBuffer);
      SetBgTilemapBuffer(2, sMailRead.bg2TilemapBuffer);
      break;
    case 7:
      InitWindows(sWindowTemplates);
      DeactivateAllTextPrinters();
      break;
    case 8: {
      // M3: the assets are loaded async (ROM→network). Kick-off on the 1st hit +
      // GATE (return false → stays in the same state) for the time of the fetch. We wait
      // for the design AND (for BEAD/DREAM) the mon icon → cases 8/10/12 = design,
      // case 17 = icon, all synchronous once loaded.
      const mt = sMailRead.mailType;
      const needIcon = sMailRead.iconType !== ICON_TYPE_NONE && sMailRead.mail !== null;
      const iconSpecies = needIcon ? GetIconSpeciesNoPersonality(sMailRead.mail!.species) : -1;
      if (!_mailGfxLoaded[mt] || (needIcon && !IsMonIconLoaded(iconSpecies))) {
        _mailLoadGraphics(mt);
        if (needIcon) PreloadMonIcon(iconSpecies);
        _mailGfxWaiting = true; // → CB2_InitMailRead yields the frame
        return false;
      }
      const tiles = sMailGraphics[mt].tiles;
      // 1:1 decomp: DecompressAndCopyTileDataToVram(1, gMailGraphics[t].tiles, 0, 0, 0).
      // If tiles == null (network failure), we no-op (= mail wireframe).
      if (tiles) DecompressAndCopyTileDataToVram(1, tiles, 0, 0, 0);
      break;
    }
    case 9:
      // 1:1 decomp: if (FreeTempTileDataBuffersIfPossible()) return FALSE;
      // Our engine does not defer the tile-data uploads → always done.
      if (FreeTempTileDataBuffersIfPossible()) return false;
      break;
    case 10: {
      FillBgTilemapBufferRect_Palette0(0, 0, 0, 0, DISPLAY_TILE_WIDTH, DISPLAY_TILE_HEIGHT);
      FillBgTilemapBufferRect_Palette0(2, 1, 0, 0, DISPLAY_TILE_WIDTH, DISPLAY_TILE_HEIGHT);
      // 1:1 decomp: CopyToBgTilemapBuffer(1, gMailGraphics[t].tileMap, 0, 0).
      const tileMap = sMailGraphics[sMailRead.mailType].tileMap;
      if (tileMap) {
        CopyToBgTilemapBuffer(1, tileMap, 0, 0);
      }
      break;
    }
    case 11:
      CopyBgTilemapBufferToVram(0);
      CopyBgTilemapBufferToVram(1);
      CopyBgTilemapBufferToVram(2);
      break;
    case 12: {
      // 1:1 decomp:
      //  LoadPalette(GetOverworldTextboxPalettePtr(), BG_PLTT_ID(15), PLTT_SIZE_4BPP);
      //  gPlttBufferUnfaded[BG_PLTT_ID(15) + 10] = sMailGraphics[t].textColor;
      //  gPlttBufferFaded  [BG_PLTT_ID(15) + 10] = sMailGraphics[t].textColor;
      //  gPlttBufferUnfaded[BG_PLTT_ID(15) + 11] = sMailGraphics[t].textShadow;
      //  gPlttBufferFaded  [BG_PLTT_ID(15) + 11] = sMailGraphics[t].textShadow;
      const overworldTextPal = GetOverworldTextboxPalettePtr();
      if (overworldTextPal) {
        LoadPalette(overworldTextPal, BG_PLTT_ID(15), PLTT_SIZE_4BPP);
      }
      const gfx = sMailGraphics[sMailRead.mailType];
      rt.gPlttBufferUnfaded.set(BG_PLTT_ID(15) + 10, gfx.textColor);
      rt.gPlttBufferFaded.set(BG_PLTT_ID(15) + 10, gfx.textColor);
      rt.gPlttBufferUnfaded.set(BG_PLTT_ID(15) + 11, gfx.textShadow);
      rt.gPlttBufferFaded.set(BG_PLTT_ID(15) + 11, gfx.textShadow);

      // 1:1 decomp: LoadPalette(sMailGraphics[t].palette, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
      if (gfx.palette) {
        LoadPalette(gfx.palette, BG_PLTT_ID(0), PLTT_SIZE_4BPP);
      }
      const gender = (gSaveBlock2Ptr as any).playerGender as number;
      const colors = sBgColors[gender] ?? sBgColors[MALE];
      rt.gPlttBufferUnfaded.set(BG_PLTT_ID(0) + 10, colors[0]);
      rt.gPlttBufferFaded.set(BG_PLTT_ID(0) + 10, colors[0]);
      rt.gPlttBufferUnfaded.set(BG_PLTT_ID(0) + 11, colors[1]);
      rt.gPlttBufferFaded.set(BG_PLTT_ID(0) + 11, colors[1]);
      break;
    }
    case 13:
      if (sMailRead.hasText) BufferMailText();
      break;
    case 14:
      if (sMailRead.hasText) {
        PrintMailText();
        RunTextPrinters();
      }
      break;
    case 15:
      // 1:1 decomp: if (Overworld_IsRecvQueueAtMax() == TRUE) return FALSE;
      // Single player: link queue never saturated → return false (= done).
      if (Overworld_IsRecvQueueAtMax()) return false;
      break;
    case 16:
      SetVBlankCallback(VBlankCB_MailRead);
      // 1:1 decomp: gPaletteFade.bufferTransferDisabled = TRUE;
      rt.gPaletteFade.bufferTransferDisabled = true;
      break;
    case 17:
      // 1:1 decomp sprite icon BEAD/DREAM. No-op stubs as long as pokemon_icon
      // is not ported (= mail is displayed without the Pokémon icon).
      icon = GetIconSpeciesNoPersonality(sMailRead.mail!.species);
      switch (sMailRead.iconType) {
        case ICON_TYPE_BEAD:
          LoadMonIconPalette(icon);
          sMailRead.monIconSpriteId = CreateMonIconNoPersonality(icon, SpriteCallbackDummy, 96, 128, 0, false);
          break;
        case ICON_TYPE_DREAM:
          LoadMonIconPalette(icon);
          sMailRead.monIconSpriteId = CreateMonIconNoPersonality(icon, SpriteCallbackDummy, 40, 128, 0, false);
          break;
      }
      break;
    case 18:
      SetGpuReg(REG_OFFSET_DISPCNT, DISPCNT_OBJ_ON | DISPCNT_OBJ_1D_MAP);
      ShowBg(0); ShowBg(1); ShowBg(2);
      BeginNormalPaletteFade(PALETTES_ALL, 0, 16, 0, RGB_BLACK);
      rt.gPaletteFade.bufferTransferDisabled = false;
      sMailRead.callback = CB2_WaitForPaletteExitOnKeyPress;
      return true;
    default:
      return false;
  }
  _gMailState++;
  return false;
}

// ─── CB2_InitMailRead 1:1 decomp (mail.c:627-637) ────────────────────────────

/** 1:1 decomp `static void CB2_InitMailRead(void)`.
 *
 *    do { if (MailReadBuildGraphics() == TRUE) { SetMainCallback2(CB2_MailRead); break; } }
 *    while (MenuHelpers_IsLinkActive() != TRUE);
 */
function CB2_InitMailRead(): void {
  do {
    _mailGfxWaiting = false;
    if (MailReadBuildGraphics()) {
      SetMainCallback2(CB2_MailRead);
      break;
    }
    // M3: the decomp loops through all the states in 1 frame (ROM assets). We,
    // case 8 GATES on an async fetch → we YIELD the frame (break) to let the
    // loader's microtasks resolve, otherwise this solo do-while spins → freeze.
    // The other states stay 1:1 (synchronous spin in the same frame).
    if (_mailGfxWaiting) break;
  } while (MenuHelpers_IsLinkActive() !== true);
}

// ─── BufferMailText / PrintMailText 1:1 decomp (mail.c:639-697) ──────────────

/** 1:1 decomp `static void BufferMailText(void)` (mail.c:639-666).
 *
 *  Converts the easy_chat words into strings line by line into
 *  sMailRead->message[i], then buffers the playerName signature. */
function BufferMailText(): void {
  if (!sMailRead || !sMailRead.layout || !sMailRead.mail) return;
  let numWords = 0;
  for (let i = 0; i < sMailRead.layout.numLines; i++) {
    // 1:1 decomp ConvertEasyChatWordsToString(sMailRead->message[i],
    //   &sMailRead->mail->words[numWords],
    //   sMailRead->layout->lines[i].numEasyChatWords, 1).
    const wordsSlice = sMailRead.mail.words.slice(numWords, numWords + sMailRead.layout.lines[i].numEasyChatWords);
    // 1:1 decomp: writes the charmap bytes directly into message[i]
    // (u8 versions of CopyEasyChatWord/ConvertEasyChatWordsToString, no more .__str).
    ConvertEasyChatWordsToString(
      sMailRead.message[i],
      wordsSlice,
      sMailRead.layout.lines[i].numEasyChatWords,
      1,
    );
    numWords += sMailRead.layout.lines[i].numEasyChatWords;
  }

  // 1:1 decomp: ptr = StringCopy(sMailRead->playerName, sMailRead->mail->playerName).
  // Stage 4b: mail.playerName = native charmap bytes → DIRECT copy (no more
  // encoding round-trip). playerName = byte buffer (mail.ts:954, Uint8Array).
  StringCopy(sMailRead.playerName, Uint8Array.from(sMailRead.mail.playerName));
  if (!sMailRead.international) {
    // 1:1 decomp Never reached. JP-only. Kept for full fidelity.
    StringAppend(sMailRead.playerName, encodeOwText(GetText_FromSpace()));
    sMailRead.signatureWidth = sMailRead.layout.signatureWidth - (StringLength(sMailRead.playerName) * 8 - 96);
  } else {
    ConvertInternationalPlayerName(sMailRead.playerName);
    sMailRead.signatureWidth = sMailRead.layout.signatureWidth;
  }
}

/** 1:1 decomp `static void PrintMailText(void)` (mail.c:668-697).
 *
 *  Prints the lines message[i] on window 0 (BG0), then the centered signature
 *  via GetStringCenterAlignXOffset + offsets (signatureYPos + 88, x = center
 *  + 104). */
function PrintMailText(): void {
  if (!sMailRead || !sMailRead.layout) return;
  let y = 0;
  PutWindowTilemap(0);
  PutWindowTilemap(1);
  FillWindowPixelBuffer(0, PIXEL_FILL(0));
  FillWindowPixelBuffer(1, PIXEL_FILL(0));

  for (let i = 0; i < sMailRead.layout.numLines; i++) {
    // 1:1 decomp: if first char is EOS or CHAR_SPACE → skip line.
    const buf = sMailRead.message[i];
    // 1:1 decomp: if first char is EOS or CHAR_SPACE → skip line.
    const first = buf[0];
    if (first === 0xFF /* EOS */ || first === 0x00 /* CHAR_SPACE */) continue;

    // 1:1 decomp: prints the message[i] buffer (charmap bytes) directly.
    AddTextPrinterParameterized3(
      0,
      FONT_NORMAL,
      sMailRead.layout.lines[i].xOffset + sMailRead.layout.wordsXPos,
      y + sMailRead.layout.wordsYPos,
      sTextColors as any,
      0,
      buf as unknown as string,
    );
    y += sMailRead.layout.lines[i].height;
  }

  // 1:1 decomp:
  //   bufptr = StringCopy(signature, gText_FromSpace);   // = "From "
  //   StringCopy(bufptr, sMailRead->playerName);
  //   box_x = GetStringCenterAlignXOffset(FONT_NORMAL, signature, sMailRead->signatureWidth) + 104;
  //   box_y = sMailRead->layout->signatureYPos + 88;
  //   AddTextPrinterParameterized3(0, FONT_NORMAL, box_x, box_y, sTextColors, 0, signature);
  // 1:1 decomp byte buffer: bufptr = StringCopy(signature, gText_FromSpace) (= "From ");
  // StringCopy(bufptr, sMailRead->playerName). signature = buffer from the string_util.ts home file.
  const signature = new Uint8Array(32);
  const bufptr = StringCopy(signature, encodeOwText(GetText_FromSpace()));
  StringCopy(bufptr, sMailRead.playerName);
  // 1:1 decomp signature: `GetStringCenterAlignXOffset(FONT_NORMAL, signature,
  //   sMailRead->signatureWidth)`. Our TS port omits `fontId` (= FONT_NORMAL
  //   implicit) — functionally 1:1 equivalent, see gba-text-system.ts:146.
  const boxX = GetStringCenterAlignXOffset(signature, sMailRead.signatureWidth) + 104;
  const boxY = sMailRead.layout.signatureYPos + 88;
  AddTextPrinterParameterized3(0, FONT_NORMAL, boxX, boxY, sTextColors as any, 0, signature);

  CopyWindowToVram(0, COPYWIN_FULL);
  CopyWindowToVram(1, COPYWIN_FULL);
}

// ─── VBlankCB_MailRead 1:1 decomp (mail.c:699-704) ───────────────────────────

/** 1:1 decomp `static void VBlankCB_MailRead(void)`. */
function VBlankCB_MailRead(): void {
  LoadOam();
  ProcessSpriteCopyRequests();
  TransferPlttBuffer();
}

// ─── CB2_MailRead 1:1 decomp (mail.c:706-714) ────────────────────────────────

/** 1:1 decomp `static void CB2_MailRead(void)`.
 *
 *    if (sMailRead->iconType != ICON_TYPE_NONE) { AnimateSprites(); BuildOamBuffer(); }
 *    sMailRead->callback();
 */
function CB2_MailRead(): void {
  if (!sMailRead) return;
  if (sMailRead.iconType !== ICON_TYPE_NONE) {
    // 1:1 ROM: the icon is FROZEN at frame 0 (SpriteCallbackDummy + animPaused=TRUE
    // set by CreateMonIconSprite, pokemon_icon.c:1289) — AnimateSprites does not
    // advance it.
    AnimateSprites();
    BuildOamBuffer();
  }
  if (sMailRead.callback) sMailRead.callback();
}

// ─── CB2_WaitForPaletteExitOnKeyPress 1:1 decomp (mail.c:716-722) ────────────

function CB2_WaitForPaletteExitOnKeyPress(): void {
  if (!sMailRead) return;
  if (!UpdatePaletteFade()) {
    sMailRead.callback = CB2_ExitOnKeyPress;
  }
}

// ─── CB2_ExitOnKeyPress 1:1 decomp (mail.c:724-731) ──────────────────────────

function CB2_ExitOnKeyPress(): void {
  if (!sMailRead) return;
  if (JOY_NEW(A_BUTTON | B_BUTTON)) {
    BeginNormalPaletteFade(PALETTES_ALL, 0, 0, 16, RGB_BLACK);
    sMailRead.callback = CB2_ExitMailReadFreeVars;
  }
}

// ─── CB2_ExitMailReadFreeVars 1:1 decomp (mail.c:733-753) ────────────────────

function CB2_ExitMailReadFreeVars(): void {
  if (!sMailRead) return;
  if (!UpdatePaletteFade()) {
    SetMainCallback2(sMailRead.exitCallback);
    switch (sMailRead.iconType) {
      case ICON_TYPE_BEAD:
      case ICON_TYPE_DREAM: {
        const icon = GetIconSpeciesNoPersonality(sMailRead.mail ? sMailRead.mail.species : 0);
        FreeMonIconPalette(icon);
        FreeAndDestroyMonIconSprite(sMailRead.monIconSpriteId);
        break;
      }
    }
    // 1:1 decomp: memset(sMailRead, 0, sizeof(*sMailRead)); ResetPaletteFade();
    //              UnsetBgTilemapBuffer(0); UnsetBgTilemapBuffer(1);
    //              ResetBgsAndClearDma3BusyFlags(0); FreeAllWindowBuffers();
    //              FREE_AND_SET_NULL(sMailRead);
    _zeroMailReadStruct(sMailRead);
    ResetPaletteFade();
    UnsetBgTilemapBuffer(0);
    UnsetBgTilemapBuffer(1);
    ResetBgsAndClearDma3BusyFlags(0);
    FreeAllWindowBuffers();
    sMailRead = null;
  }
}

// ─── Internal helpers (= init/zero for AllocZeroed) ──────────────────────────

function _initMailReadStruct(s: MailRead): void {
  // 1:1 decomp: AllocZeroed → struct zero-init. _gMailState reset to 0 so
  // that the MailReadBuildGraphics state machine starts clean.
  _gMailState = 0;
  s.message = new Array(8);
  for (let i = 0; i < 8; i++) s.message[i] = new Uint8Array(64);
  s.playerName = new Uint8Array(12);  // 1:1 decomp u8 playerName[12]
  s.exitCallback = null;
  s.callback = null;
  s.mail = null;
  s.hasText = false;
  s.signatureWidth = 0;
  s.mailType = 0;
  s.iconType = ICON_TYPE_NONE;
  s.monIconSpriteId = 0xFF;
  s.language = 0;
  s.international = false;
  s.parserSingle = null;
  s.parserMultiple = null;
  s.layout = null;
  s.bg1TilemapBuffer = new Uint8Array(0x1000);
  s.bg2TilemapBuffer = new Uint8Array(0x1000);
}

function _zeroMailReadStruct(s: MailRead): void {
  // 1:1 decomp memset(sMailRead, 0, sizeof(*sMailRead)).
  s.bg1TilemapBuffer.fill(0);
  s.bg2TilemapBuffer.fill(0);
  for (const buf of s.message) buf.fill(0);
  s.exitCallback = null;
  s.callback = null;
  s.mail = null;
  s.layout = null;
  s.parserSingle = null;
  s.parserMultiple = null;
}

// ─── Helpers macros 1:1 decomp ───────────────────────────────────────────────

/** 1:1 decomp `IS_ITEM_MAIL(itemId)` macro (mail.h:6-17). */
function IS_ITEM_MAIL(itemId: number): boolean {
  return (
    itemId === ITEM_ORANGE_MAIL ||
    itemId === ITEM_HARBOR_MAIL ||
    itemId === ITEM_GLITTER_MAIL ||
    itemId === ITEM_MECH_MAIL ||
    itemId === ITEM_WOOD_MAIL ||
    itemId === ITEM_WAVE_MAIL ||
    itemId === ITEM_BEAD_MAIL ||
    itemId === ITEM_SHADOW_MAIL ||
    itemId === ITEM_TROPIC_MAIL ||
    itemId === ITEM_DREAM_MAIL ||
    itemId === ITEM_FAB_MAIL ||
    itemId === ITEM_RETRO_MAIL
  );
}

// ─── Explicit stubs for dependencies not ported 1:1 ──────────────────────────

let _warnedSetMainCallback2 = false;
/** 1:1 decomp `SetMainCallback2(cb)` — already in the runtime, we wrap it so as
 *  not to create an import cycle via decomp-bridge. */
function SetMainCallback2(cb: MainCallback | (() => void) | null): void {
  const rt = getRuntime();
  if (!rt) {
    if (!_warnedSetMainCallback2) {
      _warnedSetMainCallback2 = true;
      // eslint-disable-next-line no-console
      console.warn('[mail] SetMainCallback2 called without runtime ready.');
    }
    return;
  }
  rt.SetMainCallback2(cb as any);
}

let _warnedSetBgTilemapBuffer = false;
/** 1:1 decomp `SetBgTilemapBuffer(bg, buffer)` (bg.c) — the decomp registers the
 *  buffer pointer for later copies. Our engine does the copy via explicit
 *  CopyBgTilemapBufferToVram + the buffer is in sMailRead, so
 *  setBgTilemapBuffer = no-op (= functionally 1:1 equivalent, not a
 *  divergence: just no pointer-stash because the buffer is known). */
function SetBgTilemapBuffer(_bg: number, _buffer: Uint8Array): void {
  if (!_warnedSetBgTilemapBuffer) {
    _warnedSetBgTilemapBuffer = true;
    // eslint-disable-next-line no-console
    console.debug('[mail] SetBgTilemapBuffer: no-op (buffer = sMailRead.bg{1,2}TilemapBuffer module-local, copy via CopyBgTilemapBufferToVram).');
  }
}

let _warnedUnsetBgTilemapBuffer = false;
/** 1:1 decomp `UnsetBgTilemapBuffer(bg)`. Counterpart of the SetBg above: no-op. */
function UnsetBgTilemapBuffer(_bg: number): void {
  if (!_warnedUnsetBgTilemapBuffer) {
    _warnedUnsetBgTilemapBuffer = true;
    // eslint-disable-next-line no-console
    console.debug('[mail] UnsetBgTilemapBuffer: no-op (counterpart of SetBgTilemapBuffer).');
  }
}

let _warnedResetTempTileDataBuffers = false;
/** 1:1 TODO: `bg.c ResetTempTileDataBuffers()`. Our engine does not defer the
 *  tile-data uploads (DecompressAndCopyTileDataToVram copies directly), so
 *  ResetTempTileDataBuffers = no-op. */
function ResetTempTileDataBuffers(): void {
  if (!_warnedResetTempTileDataBuffers) {
    _warnedResetTempTileDataBuffers = true;
    // eslint-disable-next-line no-console
    console.debug('[mail] ResetTempTileDataBuffers: no-op (engine = direct upload, no defer queue).');
  }
}

/** 1:1 TODO: `bg.c FreeTempTileDataBuffersIfPossible()` — returns TRUE if
 *  still deferred, FALSE if done. Our engine = synchronous upload → done. */
function FreeTempTileDataBuffersIfPossible(): boolean {
  return false;
}

let _warnedDecompressAndCopyTileDataToVram = false;
/** 1:1 TODO: `bg.c DecompressAndCopyTileDataToVram(bg, src, size, offset, mode)`.
 *
 *  Our engine: sMailGraphics[t].tiles is already decompressed (= asset extraction
 *  gives raw 4bpp). So we copy directly into the BG's VRAM charBase per the
 *  template. As long as the assets are not extracted, src == null = no-op. */
function DecompressAndCopyTileDataToVram(
  bg: number,
  src: Uint8Array | null,
  _size: number,
  _offset: number,
  _mode: number,
): void {
  if (!src) return;
  const rt = getRuntime();
  if (!rt) return;
  // 1:1 decomp: copy raw tile bytes to VRAM @ charBase * 0x4000 of the BG.
  const bgTmpl = sBgTemplates[bg];
  if (!bgTmpl) {
    if (!_warnedDecompressAndCopyTileDataToVram) {
      _warnedDecompressAndCopyTileDataToVram = true;
      // eslint-disable-next-line no-console
      console.warn('[mail] DecompressAndCopyTileDataToVram: bg index out of range');
    }
    return;
  }
  const dest = bgTmpl.charBaseIndex * 0x4000;
  rt.gba.vram.set(src.subarray(0, Math.min(src.length, rt.gba.vram.length - dest)), dest);
}

let _warnedLoadOam = false;
function LoadOam(): void {
  // 1:1 decomp `sprite.c LoadOam()` — the engine VBlank already handles this.
  if (!_warnedLoadOam) {
    _warnedLoadOam = true;
    // eslint-disable-next-line no-console
    console.debug('[mail] LoadOam: no-op (engine VBlank).');
  }
}

let _warnedProcessSpriteCopyRequests = false;
function ProcessSpriteCopyRequests(): void {
  if (!_warnedProcessSpriteCopyRequests) {
    _warnedProcessSpriteCopyRequests = true;
    // eslint-disable-next-line no-console
    console.debug('[mail] ProcessSpriteCopyRequests: no-op (engine direct copy).');
  }
}

function TransferPlttBuffer(): void {
  // 1:1 decomp: copy gPlttBufferFaded → PLTT register. Engine does
  // this automatically at each VBlank tick. No-op here.
}

// AnimateSprites / BuildOamBuffer: 1:1 decomp global helpers (sprite.c).
// Imported from decomp-globals (re-export of game/sprite.ts), like
// CB2_MainMenu / overworld-welcome — no more local copy (workstream D dedup).
// Note: the old local copy called `animateAllSprites` (a nonexistent method
// → no-op); the global really ticks the mon icon (bead/dream) = 1:1 correct.

// ─── Pokemon icon: imported from game/pokemon_icon.ts (1:1 pokemon_icon.c) ────
// GetIconSpeciesNoPersonality / LoadMonIconPalette / CreateMonIconNoPersonality /
// FreeMonIconPalette / FreeAndDestroyMonIconSprite + PreloadMonIcon/IsMonIconLoaded
// (async loading of the icon assets, gated by case 8 like the graphics).

function SpriteCallbackDummy(_sprite: any): void {
  // 1:1 decomp: no-op callback.
}

// ─── Easy chat: ConvertEasyChatWordsToString imported from game/easy_chat.ts ──
// (1:1 decomp easy_chat.c, English data src/game/data/easy-chat-words.ts).
// The old stub returned '' (empty mail content); now the real text.

let _warnedConvertIntlName = false;
/** 1:1 TODO: `international_string_util.c ConvertInternationalPlayerName`.
 *  For our FR port: player name already in UTF-8, no-op acceptable. */
function ConvertInternationalPlayerName(_name: Uint8Array): void {
  if (_warnedConvertIntlName) return;
  _warnedConvertIntlName = true;
  // eslint-disable-next-line no-console
  console.debug('[mail] ConvertInternationalPlayerName: no-op (player name UTF-8).');
}

// ─── Overworld / MenuHelpers stubs ───────────────────────────────────────────

/** 1:1 decomp `Overworld_IsRecvQueueAtMax()` — link queue saturated. Single
 *  player port: always false. */
function Overworld_IsRecvQueueAtMax(): boolean {
  return false;
}

// MenuHelpers_IsLinkActive: RELOCATED into the mirror `src/game/menu_helpers.ts`
// (1:1 menu_helpers.c:298, single-player → false). Import hoisted.
import { MenuHelpers_IsLinkActive } from './menu_helpers';

// ─── gText_FromSpace = "From " (1:1 pokeemerald strings.c:1586) ──────────────

/** 1:1 pokeemerald `const u8 gText_FromSpace[] = _("From ")` (strings.c:1586).
 *  Note: the decomp comment at `mail.c:658`: "Odd, 'From' text is already
 *  printed in PrintMailText". The prefix of the signature drawn by
 *  PrintMailText (mail.c:690). */
function GetText_FromSpace(): string {
  return 'From ';
}

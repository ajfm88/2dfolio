/**
 * src/game/battle_gfx_sfx_util.ts — 1:1 MIRROR of `src/battle_gfx_sfx_util.c`
 * (refs/pokeemeraude/src/battle_gfx_sfx_util.c) — IN PROGRESS.
 *
 * FULL COVERAGE of the .c (35 functions — certified 2026-06-10):
 *   ✅ HERE (1:1 body): AllocateBattleSpritesData (:87) · FreeBattleSpritesData
 *      (:96) · BattleLoadOpponentMonSpriteGfx (:577) · BattleLoadPlayerMonSpriteGfx
 *      (:630, + 1:1 transformSpecies branch) · DecompressTrainerFrontPic (:701) ·
 *      DecompressTrainerBackPic (:710) · FreeTrainerFrontPicPalette (:732) ·
 *      BattleLoadAllHealthBoxesGfxAtOnce (:738) · LoadBattleBarGfx (:826, asset
 *      battle_bar.json extracted; consumer RenderTextHandleBold still to port) ·
 *      BattleInitAllSprites (:831, CALLED FROM the boot commands) ·
 *      CopyAllBattleSpritesInvisibilities (:922) · CopyBattleSpriteInvisibility
 *      (:930) · HandleSpeciesGfxDataChange (:935, Transform single — dormant) ·
 *      BattleLoadSubstituteOrMonSpriteGfx (:1034, doll = asset debt) ·
 *      LoadBattleMonGfxAndAnimate (:1072) · TrySetBehindSubstituteSpriteBit
 *      (:1083) · ClearBehindSubstituteBit (:1089) · GetMonHPBarLevel (:1135) ·
 *      IsBattleSEPlaying (:554, platform false, documented) · SetBattlerSpriteAffineMode
 *      (:1159, platform no-op, documented) · LoadAndCreateEnemyShadowSprites (:1183) ·
 *      SpriteCB_EnemyShadow (:1207) · SpriteCB_SetInvisible (:1234) ·
 *      SetBattlerShadowSpriteCallback (:1239) · HideBattlerShadowSprite (:1252) ·
 *      FillAroundBattleWindows (:1260) · ClearTemporarySpeciesSpriteData (:1278) ·
 *      AllocateMonSpritesGfx (:1291) · FreeMonSpritesGfx (:1316) + gMonSpritesGfxPtr.
 *   ✅ NOMINAL RE-HOME: ClearSpritesHealthboxAnimData (:910, lives in
 *      battle-sprites-data, re-exported here); ClearSpritesBattlerHealthboxAnimData
 *      (:916, static = resetBattleSpritesData).
 *   📍 LIVE ELSEWHERE (decomp origin = this file, consolidation deferred):
 *      ChooseMoveAndTargetInBattlePalace (:109) + GetBattlePalaceMoveGroup (:296)
 *      → battle_controller_opponent (_ChooseMoveAndTargetInBattlePalace);
 *      SpriteCB_TrainerSlideIn (:396) + SpriteCB_TrainerSlideVertical (:412)
 *      → local player/opponent copies (minor de-duplication debt);
 *      SpriteCB_WaitForBattlerBallReleaseAnim (:361) → send-out chain (pokeball).
 *   ⏳ ANIMS WORKSTREAM (__battleAnim hooks, move-anim debt):
 *      InitAndLaunchChosenStatusAnimation (:421) · TryHandleLaunchBattleTableAnimation
 *      (:458) + Task (:493) + ShouldAnimBeDoneRegardlessOfSubstitute (:505) ·
 *      InitAndLaunchSpecialAnimation (:523) + Task (:535) · IsMoveWithoutAnimation
 *      (:548).
 *   🔇 BGM/SE RULE (do not touch): HandleLowHpMusicChange (:1094) ·
 *      BattleStopLowHpSound (:1124) · HandleBattleLowHpMusicChange (:1143)
 *      (__battleHealthbox.handleLowHpMusicChange hooks on the player side).
 *   ⚠️ TRAINER-FLOW DEBT: the trainer intro RENDER still goes through
 *      battle-sendout-anim (tagged sheets) — DecompressTrainer*Pic below is
 *      the structural target (re-home the flow at the next trainer pass).
 *
 * Platform divergences: sheet via a pre-extracted PNG (enemy_mon_shadow.png 32×8 =
 * 4 tiles, = gEnemyMonShadow_Gfx 0x80) + palette = the PNG's PLTE (tag PALTAG_SHADOW);
 * gBattlerSpriteIds via the __battleController* bridge (flat model, see sprite-c-platform).
 * transformSpecies not modelled (Transform inactive → 1:1 default branch).
 * shadowSpriteId: stored module-local (1:1 `healthBoxesData[b].shadowSpriteId` —
 * to re-home in battle-sprites-data with the struct field, minor debt).
 */

import { CreateTask as _CreateTask, DestroyTask as _DestroyTask } from './task';
import { getRuntime, syncSubspriteOam, LoadPalette } from '../harness/runtime/decomp-globals';
import { OBJ_PLTT_ID } from '../harness/runtime/decomp-runtime';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';
import { LoadSpriteSheet, LoadSpritePalette, FreeSpritePaletteByTag } from './sprite';
import { loadIndexedPngStrict, extractPngPlte, loadTileBin, loadGbaPal } from '../harness/gba/png-loader';
import { GetBattlerSpriteCoord, GetBattlerElevation } from './battle_anim_mons';
import { GET_BATTLER_SIDE, B_SIDE_PLAYER } from './engine/battle/constants';
import { GetBattlerPosition } from './engine/battle/util';
import { GetMonData, MON_DATA_SPECIES, MON_DATA_HP, MON_DATA_MAX_HP, MON_DATA_STATUS, MON_DATA_OT_ID, MON_DATA_PERSONALITY } from './engine/battle/party-storage';
import {
  isBehindSubstitute, setBehindSubstitute, ClearSpritesHealthboxAnimData,
  isBattlerDataInvisible, setBattlerDataInvisible,
  getTransformSpecies, setTransformSpecies,
} from './engine/battle/battle-sprites-data';
import { gBattlersCount } from './engine/battle/state';

// Nominal 1:1 re-home (the decomp origin file = THIS one).
export { ClearSpritesHealthboxAnimData };

import { resetBattleSpritesData } from './engine/battle/battle-sprites-data';

/** 1:1 decomp `void AllocateBattleSpritesData(void)` (battle_gfx_sfx_util.c):
 *  allocates gBattleSpritesDataPtr (battlerData/healthBoxesData/animationData/battleBars).
 *  Platform: STATIC storage (battle-sprites-data) → "fresh alloc" = full reset
 *  (same observable state as a decomp AllocZeroed). */
export function AllocateBattleSpritesData(): void {
  resetBattleSpritesData();
}

/** 1:1 decomp `void FreeBattleSpritesData(void)`: FREE_AND_SET_NULL of the 4 blocks.
 *  Platform: static → reset (a post-free access reads zeros, like a
 *  freshly reallocated decomp pointer). */
export function FreeBattleSpritesData(): void {
  resetBattleSpritesData();
}

// ─── gMonSpritesGfxPtr + 1:1 MON GFX LOAD ────────────────────────────────────

/** 1:1 include/constants/pokemon.h `MON_PIC_SIZE` (64×64 4bpp = 0x800). */
export const MON_PIC_SIZE = 0x800;

/** 1:1 decomp `EWRAM_DATA struct MonSpritesGfx *gMonSpritesGfxPtr` (pokemon.h:248) —
 *  MINIMAL model: `sprites.ptr[position]` = the decompressed tile buffer of the mon at
 *  each position (all frames stacked; frame j = subarray(j*MON_PIC_SIZE)).
 *  templates/frameImages not modelled (platform CreateSpriteInline); barFontGfx =
 *  opp-doubles HP text debt. Static storage (nullable decomp pointer → ptr null). */
export const gMonSpritesGfxPtr: {
  sprites: { ptr: (Uint8Array | null)[] };
  /** 1:1 `barFontGfx` (AllocZeroed 0x1000) — font of the opp DOUBLES HP digits
   *  (loaded by LoadBattleBarGfx from battle_bar.json; null until
   *  LoadBattleBarGfx has run). */
  barFontGfx: Uint8Array | null;
} = {
  sprites: { ptr: [null, null, null, null] },
  barFontGfx: null,
};

/** 1:1 decomp `void AllocateMonSpritesGfx(void)` (:1291): AllocZeroed of the struct +
 *  firstDecompressed (4 buffers MON_PIC_SIZE*4) + templates/frameImages/barFontGfx.
 *  Platform: the buffers are born at LOAD (loadTileBin) → the alloc = reset to zero
 *  (same observable state as a fresh AllocZeroed). Called by CB2_InitBattle
 *  (battle_main.c:593), right after AllocateBattleSpritesData. */
export function AllocateMonSpritesGfx(): void {
  gMonSpritesGfxPtr.sprites.ptr.fill(null);
  gMonSpritesGfxPtr.barFontGfx = null;
}

/** 1:1 decomp `void FreeMonSpritesGfx(void)` (:1316): FREE_AND_SET_NULL + ptr[i]=NULL. */
export function FreeMonSpritesGfx(): void {
  gMonSpritesGfxPtr.sprites.ptr.fill(null);
  gMonSpritesGfxPtr.barFontGfx = null;
}

/** species num → asset folder (= decomp lookup `gMonFrontPicTable[species]`/`gMonBackPicTable
 *  [species]`; our pre-extracted PNGs live under graphics/pokemon/<folder>/). */
function _speciesAssetFolder(species: number): string | null {
  const enumName = reverseDecompConstant(species, 'SPECIES_');
  if (!enumName) return null;
  return enumName.replace(/^SPECIES_/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** 1:1 decomp `void BattleLoadOpponentMonSpriteGfx(struct Pokemon *mon, u8 battler)`
 *  (:577). Loads the FRONT pic into gMonSpritesGfxPtr->sprites.ptr[position] +
 *  OBJ palette in the battler slot + copy to BG palette 8+battler (used by the move
 *  anims that draw the mon on BG). Platform divergences: ASYNC (pre-extracted PNG =
 *  HandleLoadSpecialPokePic_DontHandleDeoxys + LZDecompressWram); transformSpecies
 *  not modelled (Transform inactive → SPECIES_NONE 1:1 branch :587-590); shiny not
 *  modelled (GetMonFrontSpritePal → normal.pal, debt); Castform (:615) not reachable. */
/** 1:1 decomp `GetMonSpritePalFromSpeciesAndPersonality`: shiny if
 *  GET_SHINY_VALUE(otId, personality) < SHINY_ODDS(8) → shiny.pal (extracted),
 *  otherwise normal.pal. (User fix 2026-06-11: "the sprite is NOT shiny".) */
function _monSpritePalFile(mon: unknown): string {
  try {
    const otId = (GetMonData(mon as never, MON_DATA_OT_ID as never) as number) >>> 0;
    const personality = (GetMonData(mon as never, MON_DATA_PERSONALITY as never) as number) >>> 0;
    const shinyValue = ((otId >> 16) & 0xFFFF) ^ (otId & 0xFFFF) ^ ((personality >> 16) & 0xFFFF) ^ (personality & 0xFFFF);
    if (shinyValue < 8) return 'shiny.pal';
  } catch { /* incomplete mon -> normal */ }
  return 'normal.pal';
}

export async function BattleLoadOpponentMonSpriteGfx(mon: unknown, battler: number): Promise<void> {
  // 1:1 :585-595: transformSpecies != SPECIES_NONE → species of the Transform TARGET
  // (battlerData field, written by HandleSpeciesGfxDataChange); otherwise the mon's species.
  const transformSpecies = getTransformSpecies(battler);
  const species = transformSpecies !== 0 ? transformSpecies
    : (GetMonData(mon as never, MON_DATA_SPECIES) as number);
  const position = GetBattlerPosition(battler);
  const folder = _speciesAssetFolder(species);
  if (!folder) { console.warn('[gfx_sfx_util] BattleLoadOpponentMonSpriteGfx: unknown species', species); return; }
  // 1:1 :600 HandleLoadSpecialPokePic_DontHandleDeoxys(&gMonFrontPicTable[species],
  //   gMonSpritesGfxPtr->sprites.ptr[position], species, currentPersonality).
  gMonSpritesGfxPtr.sprites.ptr[position] =
    await loadTileBin(`/decomp/em/pokemon/${folder}/anim_front.png`, 4);
  // 1:1 :604-613: lzPaletteData = GetMonFrontSpritePal(mon); LZDecompressWram;
  //   LoadPalette(buf, OBJ_PLTT_ID(battler), PLTT_SIZE_4BPP) ;
  //   LoadPalette(buf, BG_PLTT_ID(8) + BG_PLTT_ID(battler), PLTT_SIZE_4BPP).
  const pal = await loadGbaPal(`/decomp/em/pokemon/${folder}/${_monSpritePalFile(mon)}`);
  LoadPalette(pal, OBJ_PLTT_ID(battler), 32);
  LoadPalette(pal, (8 + battler) * 16, 32);
  // 1:1 :615-619 (Castform) + :622-626 (transform white blend): not reachable.
}

/** 1:1 decomp `void BattleLoadPlayerMonSpriteGfx(struct Pokemon *mon, u8 battler)`
 *  (:630). Same as the opponent but with the BACK pic (gMonBackPicTable). The
 *  ShouldIgnoreDeoxysForm/transform branch (:656) only changes the Deoxys HANDLING
 *  (HandleLoadSpecialPokePic vs _DontHandleDeoxys) — same platform load. */
export async function BattleLoadPlayerMonSpriteGfx(mon: unknown, battler: number): Promise<void> {
  // 1:1 :638-648: transformSpecies (Transform), otherwise the mon's species.
  const transformSpecies = getTransformSpecies(battler);
  const species = transformSpecies !== 0 ? transformSpecies
    : (GetMonData(mon as never, MON_DATA_SPECIES) as number);
  const position = GetBattlerPosition(battler);
  const folder = _speciesAssetFolder(species);
  if (!folder) { console.warn('[gfx_sfx_util] BattleLoadPlayerMonSpriteGfx: unknown species', species); return; }
  // 1:1 :656-667: HandleLoadSpecialPokePic(&gMonBackPicTable[species], ...).
  gMonSpritesGfxPtr.sprites.ptr[position] =
    await loadTileBin(`/decomp/em/pokemon/${folder}/back.png`, 4);
  // 1:1 :669-678: the same two LoadPalette calls as the front (OBJ battler + BG 8+battler).
  const pal = await loadGbaPal(`/decomp/em/pokemon/${folder}/${_monSpritePalFile(mon)}`);
  LoadPalette(pal, OBJ_PLTT_ID(battler), 32);
  LoadPalette(pal, (8 + battler) * 16, 32);
  // 1:1 :680-691 (Castform + transform pink): not reachable.
}

// ─── Trainer pics 1:1 (:701-:736) ────────────────────────────────────────────

let _trainerPicMap: Record<string, { png: string }> | null = null;
/** Map TRAINER_PIC_X → {png} (= gTrainerFrontPicTable, /decomp/em/trainer-pics.json). */
async function _ensureTrainerPicMap(): Promise<Record<string, { png: string }>> {
  if (_trainerPicMap) return _trainerPicMap;
  try {
    const resp = await fetch('/decomp/em/trainer-pics.json');
    _trainerPicMap = await resp.json() as Record<string, { png: string }>;
  } catch { _trainerPicMap = {}; }
  return _trainerPicMap;
}

/** 1:1 decomp `void DecompressTrainerFrontPic(u16 frontPicId, u8 battler)` (:701):
 *  DecompressPicFromTable_2(gTrainerFrontPicTable[picId]) → gMonSpritesGfxPtr->
 *  sprites.ptr[position] + LoadCompressedSpritePalette (palette TAGGED by picId).
 *  Platform: picId = the "TRAINER_PIC_X" string enum (our currency, = the decomp
 *  index); async PNG. NB: the current trainer intro RENDER still goes through
 *  battle-sendout-anim (tagged sheet) — this mirror is the structural target
 *  (trainer-flow re-home debt, see the header). */
export async function DecompressTrainerFrontPic(frontPicEnum: string, battler: number): Promise<void> {
  const position = GetBattlerPosition(battler);
  const map = await _ensureTrainerPicMap();
  const entry = map[frontPicEnum];
  if (!entry) { console.warn('[gfx_sfx_util] DecompressTrainerFrontPic: unknown pic', frontPicEnum); return; }
  gMonSpritesGfxPtr.sprites.ptr[position] = await loadTileBin('/decomp/em/' + entry.png, 4);
  // 1:1 LoadCompressedSpritePalette(&gTrainerFrontPicPaletteTable[picId]): palette
  // tagged (dynamic slot per picId tag), PLTE of the PNG.
  const plte = await extractPngPlte('/decomp/em/' + entry.png);
  if (plte) LoadSpritePalette({ data: plte.subarray(0, 16), tag: frontPicEnum });
}

/** 1:1 decomp `void DecompressTrainerBackPic(u16 backPicId, u8 battler)` (:710):
 *  copies gTrainerBackPicTable[picId] → position buffer + LoadCompressedPalette
 *  into OBJ_PLTT_ID(battler) (NOT tagged — direct battler slot, like a mon).
 *  Platform: backPicId = gender (0=Brendan/1=May, = TRAINER_BACK_PIC_BRENDAN+gender
 *  of the single path; the RS/FRLG variants = link, not reachable). */
export async function DecompressTrainerBackPic(backPicId: number, battler: number): Promise<void> {
  const position = GetBattlerPosition(battler);
  const url = backPicId === 1 ? '/decomp/em/trainers/back_pics/may.png'
                              : '/decomp/em/trainers/back_pics/brendan.png';
  gMonSpritesGfxPtr.sprites.ptr[position] = await loadTileBin(url, 4);
  const pal = await loadGbaPal(url.replace(/\.png$/, '.pal')).catch(() => null);
  if (pal) LoadPalette(pal, OBJ_PLTT_ID(battler), 32);
  else {
    const plte = await extractPngPlte(url);
    if (plte) LoadPalette(plte.subarray(0, 16), OBJ_PLTT_ID(battler), 32);
  }
}

/** 1:1 decomp `void FreeTrainerFrontPicPalette(u16 frontPicId)` (:732):
 *  FreeSpritePaletteByTag(gTrainerFrontPicPaletteTable[picId].tag). */
export function FreeTrainerFrontPicPalette(frontPicEnum: string): void {
  FreeSpritePaletteByTag(frontPicEnum);
}

// ─── LoadBattleBarGfx 1:1 (:826) ─────────────────────────────────────────────

/** 1:1 decomp `void LoadBattleBarGfx(u8 unused)`: LZDecompressWram(
 *  gBattleInterfaceGfx_BattleBar → gMonSpritesGfxPtr->barFontGfx). Sole consumer =
 *  rendering the opponent's HP digits in DOUBLES (battle_interface barFontGfx,
 *  via RenderTextHandleBold — still to port) — not reachable in single.
 *
 *  Asset: `battle_bar.4bpp` = concat(hpbar_anim_unused, numbers1, numbers2) (=41
 *  tiles = 0x520 bytes, see graphics_file_rules.mk:89), pre-extracted into
 *  `battle_bar.json` by scripts/extract-battle-bar.mjs (final 4bpp indices, same
 *  structure as keypad_icons.json). LZDecompressWram decompresses into an
 *  AllocZeroed(0x1000) buffer → we replicate it: 0x1000 bytes, the 41 tiles in [0..0x520[,
 *  the rest 0 (text-render scratch). */
let _barFontJsonCache: { width: number; height: number; pixels: number[][] } | null = null;
export async function LoadBattleBarGfx(_unused: number): Promise<void> {
  if (gMonSpritesGfxPtr.barFontGfx) return;
  try {
    if (!_barFontJsonCache) {
      const resp = await fetch('/decomp/em/battle_interface/battle_bar.json');
      _barFontJsonCache = await resp.json() as { width: number; height: number; pixels: number[][] };
    }
    const { width, height, pixels } = _barFontJsonCache;
    // Pack indices → 4bpp tiled (tile-major, low nibble = left pixel), 1:1 gbagfx.
    const widthTiles = width / 8, heightTiles = height / 8;
    const buf = new Uint8Array(0x1000); // = AllocZeroed(0x1000), rest = 0
    for (let ty = 0; ty < heightTiles; ty++) {
      for (let tx = 0; tx < widthTiles; tx++) {
        const tileBase = (ty * widthTiles + tx) * 32;
        for (let row = 0; row < 8; row++) {
          for (let pc = 0; pc < 4; pc++) {
            const p1 = pixels[ty * 8 + row][tx * 8 + pc * 2] & 0xf;
            const p2 = pixels[ty * 8 + row][tx * 8 + pc * 2 + 1] & 0xf;
            buf[tileBase + row * 4 + pc] = p1 | (p2 << 4);
          }
        }
      }
    }
    gMonSpritesGfxPtr.barFontGfx = buf;
  } catch (e) {
    console.warn('[gfx_sfx_util] LoadBattleBarGfx: battle_bar.json unreadable', e);
    gMonSpritesGfxPtr.barFontGfx = null;
  }
}

// ─── globalThis exposure of barFontGfx (= gMonSpritesGfxPtr->barFontGfx) ──────
// Read by battle_interface.ts::UpdateHpTextInHealthboxInDoubles (rendering the HP
// digits in DOUBLES via RenderTextHandleBold). Via globalThis (NOT a static import) because
// battle_gfx_sfx_util IMPORTS battle_interface → a reverse import would create an ESM/TDZ cycle.
(globalThis as Record<string, unknown>).__monSpritesGfx = Object.assign(
  ((globalThis as Record<string, unknown>).__monSpritesGfx as Record<string, unknown> | undefined) ?? {},
  {
    getBarFontGfx: (): Uint8Array | null => gMonSpritesGfxPtr.barFontGfx,
    LoadBattleBarGfx,
  },
);

// ─── Transform / Substitute 1:1 (:935-:1093) — structural DORMANTS ─────────
// (Transform/Substitute = moves not wired while the anims workstream does not emit
// B_ANIM_TRANSFORM/SUBSTITUTE; the full STRUCTURE is ported, wired to the
// transformSpecies/behindSubstitute of battle-sprites-data.)

/** 1:1 decomp `void HandleSpeciesGfxDataChange(u8 battlerAtk, u8 battlerDef, bool8 castform)`
 *  (:935). Single branch (not Contest): targetSpecies = the DEF's species →
 *  loads the pic (back if ATK is on the player side, front otherwise) of the TARGET into the
 *  ATK's position buffer + the target's palette in OBJ slot ATK + BG 8+atk +
 *  transformSpecies[atk] = targetSpecies + gBattleMonForms[atk] = 0.
 *  Documented debts: Castform (:944, forms), Transform white blend (:1024,
 *  BlendPalette +6 WHITE = cosmetic flash), Contest. */
export async function HandleSpeciesGfxDataChange(battlerAtk: number, battlerDef: number, castform: boolean): Promise<void> {
  if (castform) return;   // Castform forms: not reachable (see header doc).
  const position = GetBattlerPosition(battlerAtk);
  const defIsPlayer = GET_BATTLER_SIDE(battlerDef) === B_SIDE_PLAYER;
  const defParty = defIsPlayer ? _gPP : _gEP;
  const defMon = defParty[_gBPI[battlerDef] ?? 0];
  if (!defMon) return;
  const targetSpecies = GetMonData(defMon as never, MON_DATA_SPECIES) as number;
  const folder = _speciesAssetFolder(targetSpecies);
  if (!folder) return;
  const atkIsPlayer = GET_BATTLER_SIDE(battlerAtk) === B_SIDE_PLAYER;
  // 1:1 :980-1010: back pic if the attacker is on the player side, front otherwise.
  const pic = atkIsPlayer ? 'back.png' : 'anim_front.png';
  gMonSpritesGfxPtr.sprites.ptr[position] =
    await loadTileBin(`/decomp/em/pokemon/${folder}/${pic}`, 4);
  // 1:1 :1012-1020: palette of the TARGET species → OBJ slot ATK + BG 8+atk.
  const pal = await loadGbaPal(`/decomp/em/pokemon/${folder}/normal.pal`);
  LoadPalette(pal, OBJ_PLTT_ID(battlerAtk), 32);
  LoadPalette(pal, (8 + battlerAtk) * 16, 32);
  // 1:1 :1008-1010 (wave F78): DmaCopy32(src, OBJ_VRAM0 + tileNum*32,
  // MON_PIC_SIZE) — the mon's SPRITE shows the new pic immediately
  // (the compositor's tile cache is purged every frame). It was missing:
  // the sprite kept its old tiles (Transform did not "take").
  {
    const rt = getRuntime() as unknown as {
      gSprites?: Array<{ oamIndex: number } | undefined>;
      gba?: { oam: Array<{ tileId: number }>; objVram: Uint8Array };
    } | null;
    const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
    const sid = co?.getBattlerMonSpriteId?.(battlerAtk);
    const sp = sid !== undefined && sid !== 0xFF ? rt?.gSprites?.[sid] : undefined;
    const oam = sp ? rt?.gba?.oam[sp.oamIndex] : undefined;
    const src = gMonSpritesGfxPtr.sprites.ptr[position];
    if (oam && src && rt?.gba) {
      rt.gba.objVram.set(src.subarray(0, 0x800), oam.tileId * 32);
    }
  }
  // 1:1 :1029-1030: transformSpecies set + form reset.
  setTransformSpecies(battlerAtk, targetSpecies);
}

/** 1:1 decomp `void BattleLoadSubstituteOrMonSpriteGfx(u8 battler, bool8 loadMonSprite)`
 *  (:1034). loadMonSprite=TRUE → reloads the mon's gfx (BattleLoad* by side);
 *  FALSE → the Substitute doll (asset gSubstituteDollGfx NOT extracted → debt, see doc). */
export async function BattleLoadSubstituteOrMonSpriteGfx(battler: number, loadMonSprite: boolean): Promise<void> {
  if (!loadMonSprite) {
    // 1:1 :1040-1058 (wave F79): the Substitute DOLL — back on the player side,
    // front on the opponent side (assets substitute_doll_*.4bpp.bin extracted
    // byte-exact from graphics/battle_anims/sprites/substitute*.png) +
    // doll palette in the battler's OBJ slot + OBJ VRAM copy (the
    // C's LZDecompressVram writes the mon's VRAM directly).
    const isPlayer = GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER;
    const pic = isPlayer ? 'substitute_doll_back' : 'substitute_doll_front';
    const [tilesBuf, palBuf] = await Promise.all([
      fetch(`/decomp/em/battle_anims/sprites/${pic}.4bpp.bin`).then((r) => r.arrayBuffer()),
      fetch('/decomp/em/battle_anims/sprites/substitute_doll.gbapal').then((r) => r.arrayBuffer()),
    ]);
    const tiles = new Uint8Array(tilesBuf);
    const position = GetBattlerPosition(battler) & 3;
    gMonSpritesGfxPtr.sprites.ptr[position] = tiles;
    LoadPalette(new Uint16Array(palBuf), OBJ_PLTT_ID(battler), 32);
    {
      const rt = getRuntime() as unknown as {
        gSprites?: Array<{ oamIndex: number } | undefined>;
        gba?: { oam: Array<{ tileId: number }>; objVram: Uint8Array };
      } | null;
      const co = (globalThis as Record<string, unknown>).__battleControllerOpponent as { getBattlerMonSpriteId?: (b: number) => number } | undefined;
      const sid = co?.getBattlerMonSpriteId?.(battler);
      const sp = sid !== undefined && sid !== 0xFF ? rt?.gSprites?.[sid] : undefined;
      const oam = sp ? rt?.gba?.oam[sp.oamIndex] : undefined;
      if (oam && rt?.gba) rt.gba.objVram.set(tiles.subarray(0, 0x800), oam.tileId * 32);
    }
    return;
  }
  const isPlayer = GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER;
  const mon = (isPlayer ? _gPP : _gEP)[_gBPI[battler] ?? 0];
  if (!mon) return;
  await (isPlayer ? BattleLoadPlayerMonSpriteGfx(mon, battler)
                  : BattleLoadOpponentMonSpriteGfx(mon, battler));
}

/** 1:1 decomp `void LoadBattleMonGfxAndAnimate(u8 battler, bool8 loadMonSprite, u8 spriteId)`
 *  (:1072): BattleLoadSubstituteOrMonSpriteGfx + StartSpriteAnim(forms=0) +
 *  repositions y (GetBattlerSpriteDefault_Y — platform: the sprite keeps its y,
 *  the transformed mon is single-frame here). */
export async function LoadBattleMonGfxAndAnimate(battler: number, loadMonSprite: boolean, _spriteId: number): Promise<void> {
  await BattleLoadSubstituteOrMonSpriteGfx(battler, loadMonSprite);
}

/** 1:1 decomp `void ClearTemporarySpeciesSpriteData(u8 battler, bool8 dontClearSubstitute)`
 *  (:1283): transformSpecies = SPECIES_NONE + gBattleMonForms = 0 +
 *  (if !dontClearSubstitute) ClearBehindSubstituteBit. Called on switch/send-out. */
export function ClearTemporarySpeciesSpriteData(battler: number, dontClearSubstitute: boolean): void {
  setTransformSpecies(battler, 0);
  if (!dontClearSubstitute) ClearBehindSubstituteBit(battler);
}

// ─── Nominal 1:1 re-homes (the decomp origin file = THIS one) ─────────────

/** 1:1 decomp `bool8 IsBattleSEPlaying(u8 battler)` (:554): polls the SE channels
 *  of m4a + 30-frame timeout. Platform: no per-battler SE channels (__PlaySE
 *  fire-and-forget pattern) → false (= "SE finished"), same contract as the
 *  historical local copies in the controllers. */
export function IsBattleSEPlaying(_battler: number): boolean {
  return false;
}

/** 1:1 decomp `void BattleLoadAllHealthBoxesGfxAtOnce(void)` (:738): non-iterative
 *  variant of BattleLoadAllHealthBoxesGfx — our interface mirror already loads
 *  everything at once (async) → direct delegation. */
export async function BattleLoadAllHealthBoxesGfxAtOnce(): Promise<void> {
  await _BLAHBG();
}

/** 1:1 decomp `u8 GetMonHPBarLevel(struct Pokemon *mon)` (:1135):
 *  GetHPBarLevel(GetMonData(HP), GetMonData(MAX_HP)) from the interface mirror. */
export function GetMonHPBarLevel(mon: unknown): number {
  const hp = GetMonData(mon as never, MON_DATA_HP) as number;
  const maxHP = GetMonData(mon as never, MON_DATA_MAX_HP) as number;
  return GetHPBarLevel(hp, maxHP);
}

/** 1:1 decomp `bool32 ShouldPlayNormalMonCry(struct Pokemon *mon)`
 *  (battle_gfx_sfx_util.c:1332-1348): NORMAL cry, except for a major status / toxic
 *  counter, or HP bar <= yellow → WEAK cry (FALSE). */
export function ShouldPlayNormalMonCry(mon: unknown): boolean {
  if ((GetMonData(mon as never, MON_DATA_STATUS) as number) & (STATUS1_ANY | STATUS1_TOXIC_COUNTER))
    return false;

  const hp = GetMonData(mon as never, MON_DATA_HP) as number;
  const maxHP = GetMonData(mon as never, MON_DATA_MAX_HP) as number;

  const barLevel = GetHPBarLevel(hp, maxHP);
  if (barLevel <= HP_BAR_YELLOW)
    return false;

  return true;
}

/** 1:1 decomp `void TrySetBehindSubstituteSpriteBit(u8 battler, u16 move)` (:1083):
 *  if (move == MOVE_SUBSTITUTE) behindSubstitute = TRUE. (MOVE_SUBSTITUTE = 164.) */
export function TrySetBehindSubstituteSpriteBit(battler: number, move: number): void {
  if (move === 164) setBehindSubstitute(battler, true);
}

/** 1:1 decomp `void ClearBehindSubstituteBit(u8 battler)` (:1089). */
export function ClearBehindSubstituteBit(battler: number): void {
  setBehindSubstitute(battler, false);
}

/** 1:1 decomp `void SetBattlerSpriteAffineMode(u8 affineMode)` (battle_gfx_sfx_util.c):
 *  for each battler present: oam.affineMode = mode; at OFF, SAVES matrixNum
 *  then sets it to 0; at NORMAL, RESTORES the saved matrixNum. This is THE protocol
 *  that brackets the move anims (decomp PlayerDoMoveAnimation: OFF before
 *  DoMoveAnim, NORMAL after). The old no-op "handled by the runtime" was a
 *  masked debt: the anims corrupted the mons' matrix/scale (user feedback
 *  "Wailord misplaced after its affine" ×3, 2026-06-11). */
const _savedBattlerMatrixNum = [0, 0, 0, 0];
export function SetBattlerSpriteAffineMode(affineMode: number): void {
  const rt = getRuntime();
  if (!rt) return;
  const bs = (globalThis as { __battleState?: { gBattlersCount?: number } }).__battleState;
  const count = bs?.gBattlersCount ?? 2;
  for (let i = 0; i < count; i++) {
    const sid = _battlerSpriteId(i);
    if (sid === undefined || sid === 0xFF) continue;
    const sp = _spr(sid);
    if (!sp) continue;
    // Target = the SPRITE fields (single source, item 6): the C writes gSprites[..].oam.*
    // = our sprite.affineMode/matrixNum; syncSpritesToOam propagates to the OAM.
    // (Before: the oam.affineMode write was overwritten by the sync merge and oam.matrixNum
    // was a phantom field — the real one is called affineParamIndex → the function
    // was a near no-op.)
    sp.affineMode = affineMode as 0 | 1 | 2 | 3;
    if (affineMode === 0 /* ST_OAM_AFFINE_OFF */) {
      _savedBattlerMatrixNum[i] = sp.matrixNum;
      sp.matrixNum = 0;
    } else {
      sp.matrixNum = _savedBattlerMatrixNum[i];
    }
  }
}
(globalThis as Record<string, unknown>).__SetBattlerSpriteAffineMode = SetBattlerSpriteAffineMode;

// ─── Constantes 1:1 ──────────────────────────────────────────────────────────
const MAX_BATTLERS_COUNT = 4;
/** 1:1 battle_anim.h `BATTLER_COORD_X` / `BATTLER_COORD_Y`. */
const BATTLER_COORD_X = 0;
const BATTLER_COORD_Y = 1;

// ─── Sprite plumbing (flat runtime model) ───────────────────────────────────
interface Spr {
  spriteId: number; oamIndex: number;
  x: number; y: number; x2: number; y2: number;
  data: number[]; tileBase: number; invisible: boolean; inUse: boolean;
  affineMode: 0 | 1 | 2 | 3; matrixNum: number;
  callback: ((s: Spr) => void) | null;
}
function _spr(id: number): Spr | undefined {
  return getRuntime()?.gSprites[id] as unknown as Spr | undefined;
}
/** 1:1 `gBattlerSpriteIds[battler]` — via the controllers bridge (the port's model). */
function _battlerSpriteId(battler: number): number {
  const g = globalThis as {
    __battleControllerPlayer?: { getBattlerMonSpriteId?: (b: number) => number };
    __battleControllerOpponent?: { getBattlerMonSpriteId?: (b: number) => number };
  };
  const fn = battler % 2 === 0
    ? g.__battleControllerPlayer?.getBattlerMonSpriteId
    : g.__battleControllerOpponent?.getBattlerMonSpriteId;
  return fn ? fn(battler) : -1;
}

// ─── Shadow assets (gSpriteSheet_EnemyShadow, battle_anim_smokescreen.c.c:127) ──────────────
const ENEMY_SHADOW_PNG = '/decomp/em/battle_interface/enemy_mon_shadow.png';
const GFXTAG_SHADOW = 'GFXTAG_SHADOW';
const PALTAG_SHADOW = 'PALTAG_SHADOW';
let _shadowGfx: Uint8Array | null = null;     // 4 tiles (0x80)
let _shadowPal: Uint16Array | null = null;
let _shadowTileStart = -1;
let _shadowPalSlot = -1;

/** Preloads the shadow gfx (PNG → module cache). Platform divergence: async. */
export async function ensureEnemyShadowAssets(): Promise<boolean> {
  if (_shadowGfx && _shadowPal) return true;
  try {
    const png = await loadIndexedPngStrict(ENEMY_SHADOW_PNG, 4);
    const plte = await extractPngPlte(ENEMY_SHADOW_PNG);
    if (!plte) return false;
    _shadowGfx = png.charData;
    _shadowPal = plte.subarray(0, 16);
    return true;
  } catch { return false; }
}

/** 1:1 `healthBoxesData[battler].shadowSpriteId` (battle.h) — module storage
 *  (debt: struct field in battle-sprites-data). -1 = no shadow. */
const _shadowSpriteIds: number[] = new Array(MAX_BATTLERS_COUNT).fill(-1);

// ─── SpriteCB 1:1 ────────────────────────────────────────────────────────────

/** 1:1 decomp `void SpriteCB_SetInvisible(struct Sprite *sprite)` (:1234). */
export function SpriteCB_SetInvisible(sprite: Spr): void {
  sprite.invisible = true;
}

/** 1:1 decomp `void SpriteCB_EnemyShadow(struct Sprite *shadowSprite)` (:1207).
 *  Follows the battler's sprite (x/x2); invisible if a script anim is active, the mon
 *  is invisible, or behind Clone. (transformSpecies not modelled → skip branch,
 *  1:1 Transform inactive. IsBattlerSpritePresent ≈ sprite inUse in single.) */
export function SpriteCB_EnemyShadow(shadowSprite: Spr): void {
  let invisible = false;
  const battler = shadowSprite.data[0];   // tBattlerId
  const monSpriteId = _battlerSpriteId(battler);
  const battlerSprite = monSpriteId >= 0 ? _spr(monSpriteId) : undefined;

  if (!battlerSprite || !battlerSprite.inUse) {
    shadowSprite.callback = SpriteCB_SetInvisible as unknown as Spr['callback'];
    return;
  }
  const animActive = !!(globalThis as { __battleState?: { gAnimScriptActive?: boolean } })
    .__battleState?.gAnimScriptActive;
  if (animActive || battlerSprite.invisible) invisible = true;
  if (isBehindSubstitute(battler)) invisible = true;

  shadowSprite.x = battlerSprite.x;
  shadowSprite.x2 = battlerSprite.x2;
  shadowSprite.invisible = invisible;
}

// ─── API 1:1 ─────────────────────────────────────────────────────────────────

/** 1:1 decomp `void LoadAndCreateEnemyShadowSprites(void)` (:1183).
 *  Loads the shadow sheet + creates the shadow sprite of the OPPONENT_LEFT battler
 *  (32×8, priority 3, subpriority 0xC8, initial callback SetInvisible — enabled
 *  by SetBattlerShadowSpriteCallback according to the species' elevation).
 *  (Double: OPPONENT_RIGHT — not reachable, single only.) */
export function LoadAndCreateEnemyShadowSprites(): void {
  const rt = getRuntime();
  if (!rt || !_shadowGfx || !_shadowPal) return;

  // 1:1 LoadCompressedSpriteSheet(&gSpriteSheet_EnemyShadow) (0x80 = 4 tiles).
  _shadowTileStart = LoadSpriteSheet({ data: _shadowGfx, size: 0x80, tag: GFXTAG_SHADOW });
  _shadowPalSlot = LoadSpritePalette({ data: _shadowPal, tag: PALTAG_SHADOW });

  // 1:1: battler = GetBattlerAtPosition(B_POSITION_OPPONENT_LEFT) = 1 in single.
  const battler = 1;
  const created = rt.CreateSpriteAtOam({
    tileId: _shadowTileStart, paletteBank: _shadowPalSlot,
    x: GetBattlerSpriteCoord(battler, BATTLER_COORD_X),
    y: GetBattlerSpriteCoord(battler, BATTLER_COORD_Y) + 29,
    shape: 1, size: 1,            // 1:1 sOamData_EnemyShadow (32×8)
    priority: 3,                  // 1:1 .priority = 3 (below the mon)
    subpriority: 0xC8 & 0xFF,     // 1:1 CreateSprite(..., 0xC8)
  });
  const sp = _spr(created.spriteId);
  if (!sp) return;
  sp.tileBase = _shadowTileStart;
  sp.data[0] = battler;                                        // 1:1 .data[0] = battler
  sp.invisible = true;                                         // initial callback = SetInvisible
  sp.callback = SpriteCB_SetInvisible as unknown as Spr['callback'];  // 1:1 template .callback
  _shadowSpriteIds[battler] = created.spriteId;
}

/** 1:1 decomp `void SetBattlerShadowSpriteCallback(u8 battler, u16 species)` (:1239).
 *  The player's shadow never exists; the opponent's shadow is enabled if the species has an
 *  elevation (gEnemyMonElevation[species] != 0, via GetBattlerElevation 1:1). */
export function SetBattlerShadowSpriteCallback(battler: number, species: number): void {
  if (GET_BATTLER_SIDE(battler) === B_SIDE_PLAYER) return;   // 1:1 :1242
  const shadow = _spr(_shadowSpriteIds[battler]);
  if (!shadow) return;
  // (transformSpecies not modelled → species as is, 1:1 Transform inactive.)
  if (GetBattlerElevation(battler, species) !== 0) {
    shadow.callback = SpriteCB_EnemyShadow as unknown as Spr['callback'];
  } else {
    shadow.callback = SpriteCB_SetInvisible as unknown as Spr['callback'];
  }
}

/** 1:1 decomp `void HideBattlerShadowSprite(u8 battler)` (:1252). */
export function HideBattlerShadowSprite(battler: number): void {
  const shadow = _spr(_shadowSpriteIds[battler]);
  if (shadow) shadow.callback = SpriteCB_SetInvisible as unknown as Spr['callback'];
}

/** 1:1 decomp `void CopyBattleSpriteInvisibility(u8 battler)` (:930-933):
 *  battlerData[battler].invisible = gSprites[gBattlerSpriteIds[battler]].invisible.
 *  Records the invisibility (Fly/Dig…) — RESTORED by the reshow (CreateBattlerSprite,
 *  reshow_battle_screen.c:272) so the mon stays invisible after a party menu. */
export function CopyBattleSpriteInvisibility(battler: number): void {
  const sp = _spr(_battlerSpriteId(battler));
  if (sp) setBattlerDataInvisible(battler, !!sp.invisible);
}

/** 1:1 decomp `void CopyAllBattleSpritesInvisibilities(void)`. */
export function CopyAllBattleSpritesInvisibilities(): void {
  for (let i = 0; i < gBattlersCount; i++) CopyBattleSpriteInvisibility(i);
}

/** 1:1 read of `battlerData[b].invisible` (for the reshow restore). */
export { isBattlerDataInvisible };

/** 1:1 decomp `void FillAroundBattleWindows(void)` (:1260): sets every zero nibble of the
 *  9×16 u16 starting at VRAM+0x240 to 0xF (= transparent pixels of tiles
 *  18-26 of the textbox tileset, charblock BG 0 → made opaque with colour 15). Our BG VRAM
 *  is unified + mapped 1:1 to the hardware (gba.ts) → bg(0).vram = view of VRAM+0
 *  (battle BG0: charBase=0). u16 LE: 0xF000/0x0F00 = high byte, 0x00F0/0x000F = low. */
export function FillAroundBattleWindows(): void {
  const rt = getRuntime();
  const vram = (rt as unknown as { gba?: { bg?: (n: number) => { vram: Uint8Array } } })
    ?.gba?.bg?.(0)?.vram;
  if (!vram || vram.length < 0x240 + 9 * 16 * 2) return;
  let off = 0x240;
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 16; j++) {
      let lo = vram[off], hi = vram[off + 1];
      if (!(hi & 0xF0)) hi |= 0xF0;   // 1:1 !(*vramPtr & 0xF000)
      if (!(hi & 0x0F)) hi |= 0x0F;   // 1:1 !(*vramPtr & 0x0F00)
      if (!(lo & 0xF0)) lo |= 0xF0;   // 1:1 !(*vramPtr & 0x00F0)
      if (!(lo & 0x0F)) lo |= 0x0F;   // 1:1 !(*vramPtr & 0x000F)
      vram[off] = lo; vram[off + 1] = hi;
      off += 2;
    }
  }
}

// ─── BattleInitAllSprites 1:1 (battle_gfx_sfx_util.c:846-905) — ⚠️ DORMANT ─────
// The battle sprite init state machine (healthboxes + shadows), ticked by
// CB2_InitBattleInternal (battle_main). Ported 1:1; the port's CURRENT call site
// (battle-decomp-loop case 18 → __battleHealthbox.initAllHealthboxes) will be switched to
// THIS machine after a dedicated A/B (next step of the migration). Platform
// divergence: async creations → "busy" cases (reshow pattern); safari/link skipped
// (not reachable); BufferBattlePartyCurrentOrder = optional hook (link-only).

import {
  CreateBattlerHealthboxSprites as _CBHS,
  InitBattlerHealthboxCoords as _IBHC,
  UpdateHealthboxAttribute as _UHA,
  SetHealthboxSpriteInvisible as _SHSI,
  BattleLoadAllHealthBoxesGfx as _BLAHBG,
  gHealthboxSpriteIds as _gHbIds,
  GetHPBarLevel,
  HP_BAR_YELLOW,
} from './battle_interface';
import { gPlayerParty as _gPP, gEnemyParty as _gEP } from './engine/battle/party-storage';
import { gBattlerPartyIndexes as _gBPI } from './engine/battle/state';

let _biasBusy = false;
const HEALTHBOX_ALL = 0;

/** 1:1 decomp `bool8 BattleInitAllSprites(u8 *state1, u8 *battler)` — returns true
 *  when the init is finished. state/battler passed by reference ({value}). DORMANT. */
export function BattleInitAllSprites(state1: { value: number }, battler: { value: number }): boolean {
  if (_biasBusy) return false;
  const bc = gBattlersCount;
  let retVal = false;
  switch (state1.value) {
    case 0:
      // 1:1 ClearSpritesBattlerHealthboxAnimData (= healthbox + battlerData):
      // our fresh alloc (AllocateBattleSpritesData) covers the same reset.
      resetBattleSpritesData();
      // Bar sub-sprites: registers the per-frame sync (1:1 AddSubspritesToOamBuffer
      // in BuildOamBuffer) — the old initAllHealthboxes path set it, the state
      // machine takes over that platform role.
      (globalThis as Record<string, unknown>)._syncSubspriteOam = syncSubspriteOam;
      state1.value++;
      break;
    case 1:
      // 1:1 BattleLoadAllHealthBoxesGfx(*battler) iterative — our version loads
      // everything at once (async). + preloads the shadow assets (case 6 depends on it).
      _biasBusy = true;
      void Promise.all([_BLAHBG(), ensureEnemyShadowAssets()]).then(() => { _biasBusy = false; });
      battler.value = 0;
      state1.value++;
      break;
    case 2:
      state1.value++;
      break;
    case 3: {
      // (Safari not reachable → CreateBattlerHealthboxSprites direct, 1:1 else.)
      const b3 = battler.value;   // capture BEFORE the increment (the .then runs later)
      _biasBusy = true;
      void _CBHS(b3).then((id) => { _gHbIds[b3] = id; _biasBusy = false; });
      battler.value++;
      if (battler.value === bc) { battler.value = 0; state1.value++; }
      break;
    }
    case 4:
      _IBHC(battler.value);
      // (DummyBattleInterfaceFunc = 1:1 no-op.)
      battler.value++;
      if (battler.value === bc) { battler.value = 0; state1.value++; }
      break;
    case 5: {
      const b = battler.value;
      const isPlayer = GET_BATTLER_SIDE(b) === B_SIDE_PLAYER;
      const mon = isPlayer ? _gPP[_gBPI[b] ?? 0] : _gEP[_gBPI[b] ?? 0];
      if (mon) _UHA(_gHbIds[b], mon, HEALTHBOX_ALL);
      _SHSI(_gHbIds[b]);
      battler.value++;
      if (battler.value === bc) { battler.value = 0; state1.value++; }
      break;
    }
    case 6:
      LoadAndCreateEnemyShadowSprites();
      // 1:1 BufferBattlePartyCurrentOrder (link-only) → optional hook.
      (globalThis as { __battleLink?: { BufferBattlePartyCurrentOrder?: () => void } })
        .__battleLink?.BufferBattlePartyCurrentOrder?.();
      retVal = true;
      break;
  }
  return retVal;
}

// Persistent refs of the machine (= gBattleCommunication[SPRITES_INIT_STATE1/2]
// in the decomp, CB2_InitBattleInternal). Reset at every boot via
// resetBattleInitAllSpritesState (called by resetHealthboxL → global hook).
const _biasState = { value: 0 };
const _biasBattler = { value: 0 };
export function resetBattleInitAllSpritesState(): void {
  _biasState.value = 0;
  _biasBattler.value = 0;
  _biasBusy = false;
}
/** Tick of the call site (battle-link-start case 18): passes the module refs 1:1. */
export function BattleInitAllSpritesTick(): boolean {
  return BattleInitAllSprites(_biasState, _biasBattler);
}

// ─── Registration (structural hook read by reshow_battle_screen case 19) ────
(globalThis as Record<string, unknown>).__battleGfxSfxUtil = {
  LoadAndCreateEnemyShadowSprites,
  SetBattlerShadowSpriteCallback,
  HideBattlerShadowSprite,
  SpriteCB_EnemyShadow, SpriteCB_SetInvisible,
  ensureEnemyShadowAssets,
  ClearSpritesHealthboxAnimData,
  CopyBattleSpriteInvisibility, CopyAllBattleSpritesInvisibilities,
  BattleInitAllSprites, BattleInitAllSpritesTick, resetBattleInitAllSpritesState,
  AllocateBattleSpritesData, FreeBattleSpritesData,
  BattleLoadOpponentMonSpriteGfx, BattleLoadPlayerMonSpriteGfx,
  AllocateMonSpritesGfx, FreeMonSpritesGfx, gMonSpritesGfxPtr,
  DecompressTrainerFrontPic, DecompressTrainerBackPic, FreeTrainerFrontPicPalette,
  LoadBattleBarGfx, HandleSpeciesGfxDataChange, BattleLoadSubstituteOrMonSpriteGfx,
  LoadBattleMonGfxAndAnimate, ClearTemporarySpeciesSpriteData,
  IsBattleSEPlaying, BattleLoadAllHealthBoxesGfxAtOnce, GetMonHPBarLevel,
  TrySetBehindSubstituteSpriteBit, ClearBehindSubstituteBit, SetBattlerSpriteAffineMode,
};

// ─── STATUS anims + GENERAL anims via table (goal T3 2026-06-10) ─────────
// 1:1 battle_gfx_sfx_util.c:349-466.

import { LaunchStatusAnimation } from './battle_anim_status_effects';
import {
  LaunchBattleAnimation as _LaunchBattleAnim, isAnimScriptActive as _animActive,
  tickAnimScript as _tickAnim, setBattleAnimAttackerTarget as _setAnimAtkTgt,
} from './battle_anim';
import {
  setStatusAnimActive as _setStatusAnimActive, isStatusAnimActive as _isStatusAnimActive,
  isBehindSubstitute as _behindSub,
  setSpecialAnimActive as _setSpecialAnimActive,
} from './engine/battle/battle-sprites-data';

import {
  STATUS1_FREEZE as _S1_FRZ, STATUS1_POISON as _S1_PSN, STATUS1_TOXIC_POISON as _S1_TOX,
  STATUS1_BURN as _S1_BRN, STATUS1_SLEEP as _S1_SLP, STATUS1_PARALYSIS as _S1_PRZ,
  STATUS2_INFATUATION as _S2_INF, STATUS2_CONFUSION as _S2_CNF, STATUS2_CURSED as _S2_CRS,
  STATUS2_NIGHTMARE as _S2_NGT, STATUS2_WRAPPED as _S2_WRP,
  STATUS1_ANY, STATUS1_TOXIC_COUNTER,
} from './engine/battle/constants';

// 1:1 battle_anim.h:391-400.
const B_ANIM_STATUS_PSN = 0, B_ANIM_STATUS_CONFUSION = 1, B_ANIM_STATUS_BRN = 2,
  B_ANIM_STATUS_INFATUATION = 3, B_ANIM_STATUS_SLP = 4, B_ANIM_STATUS_PRZ = 5,
  B_ANIM_STATUS_FRZ = 6, B_ANIM_STATUS_CURSED = 7, B_ANIM_STATUS_NIGHTMARE = 8,
  B_ANIM_STATUS_WRAPPED = 9;

function _activeBattlerGfx(): number {
  return ((globalThis as Record<string, unknown>).gActiveBattler as number) ?? 0;
}

/** 1:1 decomp `InitAndLaunchChosenStatusAnimation(isStatus2, status)`
 *  (battle_gfx_sfx_util.c:349-381). */
export function InitAndLaunchChosenStatusAnimation(isStatus2: boolean, status: number): void {
  const battler = _activeBattlerGfx();
  _setStatusAnimActive(battler, true);
  if (!isStatus2) {
    if (status === _S1_FRZ) LaunchStatusAnimation(battler, B_ANIM_STATUS_FRZ);
    else if (status === _S1_PSN || (status & _S1_TOX)) LaunchStatusAnimation(battler, B_ANIM_STATUS_PSN);
    else if (status === _S1_BRN) LaunchStatusAnimation(battler, B_ANIM_STATUS_BRN);
    else if (status & _S1_SLP) LaunchStatusAnimation(battler, B_ANIM_STATUS_SLP);
    else if (status === _S1_PRZ) LaunchStatusAnimation(battler, B_ANIM_STATUS_PRZ);
    else _setStatusAnimActive(battler, false); // no animation
  } else {
    if (status & _S2_INF) LaunchStatusAnimation(battler, B_ANIM_STATUS_INFATUATION);
    else if (status & _S2_CNF) LaunchStatusAnimation(battler, B_ANIM_STATUS_CONFUSION);
    else if (status & _S2_CRS) LaunchStatusAnimation(battler, B_ANIM_STATUS_CURSED);
    else if (status & _S2_NGT) LaunchStatusAnimation(battler, B_ANIM_STATUS_NIGHTMARE);
    else if (status & _S2_WRP) LaunchStatusAnimation(battler, B_ANIM_STATUS_WRAPPED); // does not exist (1:1)
    else _setStatusAnimActive(battler, false);
  }
}

// gBattleSpritesDataPtr->healthBoxesData[b].animFromTableActive (module-local,
// same pattern as the other healthBoxesData bits).
const _animFromTableActive: boolean[] = [false, false, false, false];
export function isAnimFromTableActive(battler: number): boolean { return _animFromTableActive[battler] ?? false; }

/** 1:1 decomp `ShouldAnimBeDoneRegardlessOfSubstitute(animId)` (:428-442). */
function ShouldAnimBeDoneRegardlessOfSubstitute(animId: number): boolean {
  // B_ANIM_* general ids (battle_anim.h): SUBSTITUTE_TO_MON=5, SUBSTITUTE_FADE=2(?),
  // SNATCH_MOVE, etc. — 1:1 the cases of the decomp switch:
  switch (animId) {
    case 2:  // B_ANIM_SUBSTITUTE_FADE
    case 10: // B_ANIM_RAIN_CONTINUES
    case 11: // B_ANIM_SUN_CONTINUES
    case 12: // B_ANIM_SANDSTORM_CONTINUES
    case 13: // B_ANIM_HAIL_CONTINUES
    case 17: // B_ANIM_SNATCH_MOVE
      return true;
    default:
      return false;
  }
}

/** 1:1 decomp `Task_ClearBitWhenBattleTableAnimDone(taskId)` (:444-453). */
function Task_ClearBitWhenBattleTableAnimDone(task: { data: number[]; taskId: number }): void {
  _tickAnim();
  if (!_animActive()) {
    _animFromTableActive[task.data[0]] = false;
    _DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `TryHandleLaunchBattleTableAnimation(activeBattler, atkBattler,
 *  defBattler, tableId, argument)` (:383-426). Returns TRUE if SKIPPED. */
export function TryHandleLaunchBattleTableAnimation(
  activeBattler: number, atkBattler: number, defBattler: number,
  tableId: number, argument: number,
): boolean {
  // 1:1: Castform behind substitute → set form, skip (CASTFORM_SUBSTITUTE = 0x80).
  if (tableId === 0 /* B_ANIM_CASTFORM_CHANGE */ && (argument & 0x80)) {
    // gBattleMonForms[activeBattler] = argument & ~0x80 — forms = Castform debt.
    return true;
  }
  if (_behindSub(activeBattler) && !ShouldAnimBeDoneRegardlessOfSubstitute(tableId)) {
    return true;
  }
  // 1:1 behindSubstitute && SUBSTITUTE_FADE && invisible → reload gfx, skip:
  // (LoadBattleMonGfxAndAnimate + ClearBehindSubstituteBit — substitute path,
  //  rare; soft debt, log if encountered.)
  _setAnimAtkTgt(atkBattler, defBattler);
  // gBattleSpritesDataPtr->animationData->animArg = argument (consumed by
  // some General scripts via the args — set on the anim surface).
  (globalThis as Record<string, unknown>).__battleAnimArg = argument;
  _LaunchBattleAnim('gBattleAnims_General', tableId, false);
  const taskId = _CreateTask(Task_ClearBitWhenBattleTableAnimDone, 10);
  const t = (globalThis as { __rt?: { gTasks?: { data: number[] }[] } }).__rt?.gTasks?.[taskId];
  if (t) t.data[0] = activeBattler;
  _animFromTableActive[activeBattler] = true;
  return false;
}

/** 1:1 decomp `Task_ClearBitWhenSpecialAnimDone(taskId)` (battle_gfx_sfx_util.c:535-543):
 *  ticks the anim script (gAnimScriptCallback()) every frame; at the end
 *  (gAnimScriptActive == FALSE) → specialAnimActive = 0 + DestroyTask.
 *  tBattlerId = data[0]. */
function Task_ClearBitWhenSpecialAnimDone(task: { data: number[]; taskId: number }): void {
  _tickAnim();
  if (!_animActive()) {
    _setSpecialAnimActive(task.data[0], false);
    _DestroyTask(task.taskId);
  }
}

/** 1:1 decomp `InitAndLaunchSpecialAnimation(activeBattler, atkBattler, defBattler,
 *  tableId)` (battle_gfx_sfx_util.c:523-533): gBattleAnimAttacker/Target set,
 *  LaunchBattleAnimation(gBattleAnims_Special, tableId), tick task + bit
 *  specialAnimActive[activeBattler]. Consumed by DoSwitchOutAnimation
 *  (recall into the ball on switch) on the player AND opponent side. */
export function InitAndLaunchSpecialAnimation(activeBattler: number, atkBattler: number, defBattler: number, tableId: number): void {
  _setAnimAtkTgt(atkBattler, defBattler);
  _LaunchBattleAnim('gBattleAnims_Special', tableId, false);
  const taskId = _CreateTask(Task_ClearBitWhenSpecialAnimDone, 10);
  const t = (globalThis as { __rt?: { gTasks?: { data: number[] }[] } }).__rt?.gTasks?.[taskId];
  if (t) t.data[0] = activeBattler;
  _setSpecialAnimActive(activeBattler, true);
}

// Harness surface (anti dynamic import(): the fresh Vite instance LIES).
// ⚠️ EXTEND the surface set above (:728), do NOT reassign it: the old
// reassignment OVERWROTE the 25 functions of the first block (HideBattlerShadowSprite,
// LoadAndCreateEnemyShadowSprites, reshow case 19…) → silent no-ops in
// every globalThis consumer (bug exposed when porting the switch-out).
Object.assign((globalThis as Record<string, unknown>).__battleGfxSfxUtil as Record<string, unknown>, {
  InitAndLaunchChosenStatusAnimation, TryHandleLaunchBattleTableAnimation, isAnimFromTableActive,
  InitAndLaunchSpecialAnimation,
});

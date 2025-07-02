/**
 * src/trainer_pokemon_sprites.ts — 1:1 port of decomp `src/trainer_pokemon_sprites.c` (395l).
 *
 * Source of truth : `refs/pokeemeraude/src/trainer_pokemon_sprites.c`
 *                  + `include/trainer_pokemon_sprites.h`.
 *
 * Mon-pic / trainer-pic system : decompresses an image (mon front/back or trainer pic),
 * allocates OBJ VRAM tiles **INLINE** (`tileTag = TAG_NONE`) via `CreateSprite`, loads the
 * palette (direct slot or tag system), creates the sprite, and tracks it all in `sSpritePics[]`
 * for a CLEAN free :
 *   - `FreeAndDestroyMonPicSprite(spriteId)` → free palette (if tagged) + `DestroySprite`
 *     (which frees the inline tiles — 1:1 sprite.c:622-628) + Free(framePics/images).
 *
 * It is THIS system (not an ad-hoc tag / hardcoded slot patched together) that handles the mon-pic of the
 * starter_choose, the pokédex, the battle screens, etc. → ELIMINATES the old
 * ad-hoc `CreatePokemonFrontSprite` (which set `__sprite.AllocSpriteTiles` without ever
 * setting `sprite.images` → `DestroySprite` freed nothing → leak → mon invisible on re-select).
 *
 * ── Divergence hardware-exempt (ASSET) ──
 * The decomp `DecompressPic` reads the ROM (sync via `LZ77UnComp`/`LoadSpecialPokePic`). We
 * fetch the PNGs async → a **sync substrate** `_monPicSubstrate` (Map species→{tileData,
 * palette}) is pre-filled by the caller (async preload) BEFORE `CreateMonPicSprite_Affine`
 * (sync, 1:1). The rest (inline CreateSprite, palette slot, sSpritePics registry, free) is
 * 1:1 strict. Cf. [[hardware-non-1to1-exemptions]] (assets = clean loading).
 */
import type { DecompRuntime } from '../harness/runtime/decomp-runtime';
import { getRuntime } from '../harness/runtime/decomp-globals';
import {
  DestroySprite, FreeSpritePaletteByTag, GetSpritePaletteTagByPaletteNum,
  DoLoadSpritePalette, LoadSpritePalette, _CreateSpriteAtTemplate, AllocOamMatrix,
  TAG_NONE, MAX_SPRITES, type SpriteTemplate,
} from './sprite';
import { StartSpriteAffineAnim } from './engine/decomp-impls/sprite-engine-impl';
import { reverseDecompConstant } from '../harness/runtime/decomp-constants';

// ─── 1:1 decomp constants ──────────────────────────────────────────────────
/** 1:1 decomp `#define PICS_COUNT 8` (trainer_pokemon_sprites.c:12). */
const PICS_COUNT = 8;
/** 1:1 decomp `#define MAX_MON_PIC_FRAMES 4` (constants/pokemon.h:275). */
const MAX_MON_PIC_FRAMES = 4;
/** 1:1 decomp `MON_PIC_SIZE = MON_PIC_WIDTH * MON_PIC_HEIGHT / 2` = 64×64/2 = 2048 (4bpp). */
const MON_PIC_SIZE = 2048;

// 1:1 decomp include/trainer_pokemon_sprites.h:5-8 (flags of CreateMonPicSprite_Affine).
export const MON_PIC_AFFINE_BACK = 0;
export const MON_PIC_AFFINE_FRONT = 1;
export const MON_PIC_AFFINE_NONE = 3;
export const F_MON_PIC_NO_AFFINE = 1 << 7;

// ─── struct PicData (1:1 decomp trainer_pokemon_sprites.c:18-25) ─────────────
/**
 * struct PicData {
 *     u8 *frames;
 *     struct SpriteFrameImage *images;
 *     u16 paletteTag;
 *     u8 spriteId;
 *     u8 active;
 * };
 */
interface PicData {
  frames: Uint8Array | null;
  images: Array<{ data: Uint8Array; size: number }> | null;
  paletteTag: number;
  spriteId: number;
  active: boolean;
}

/** 1:1 decomp `static EWRAM_DATA struct PicData sSpritePics[PICS_COUNT]` (c:28). */
const sSpritePics: PicData[] = Array.from({ length: PICS_COUNT }, () => ({
  frames: null, images: null, paletteTag: TAG_NONE, spriteId: 0, active: false,
}));

// ─── Sync asset substrate (hardware-exempt — ROM `DecompressPic` equivalent) ──
interface MonPicSubstrate { tileData: Uint8Array; palette: Uint16Array; }
const _monPicSubstrate = new Map<string, MonPicSubstrate>();

/** Pre-fills the sync substrate (= ROM-resident equivalent) for `species`. Called by the
 *  caller (async preload) BEFORE `CreateMonPicSprite_Affine` (sync). `tileData` = front pic 4bpp
 *  decompressed (64×64 = 2048 bytes), `palette` = 16 colors RGB15. */
export function _registerMonPicSubstrate(species: string, tileData: Uint8Array, palette: Uint16Array): void {
  _monPicSubstrate.set(species, { tileData, palette });
}

// ─── Sync TRAINER-pic substrate (= ROM `gTrainerFrontPicTable`/`gTrainerFrontPicPaletteTable`) ──
// Strict parallel to the mon substrate : the decomp `CreatePicSprite(..., isTrainer=TRUE)` decompresses
// `gTrainerFrontPicTable[picId]` (sync ROM). We fetch the PNG async → substrate pre-filled
// BEFORE `CreateTrainerPicSprite` (sync, 1:1). Key = enumName 'TRAINER_PIC_X' (= the decomp index).
const _trainerPicSubstrate = new Map<string, MonPicSubstrate>();

/** Pre-fills the trainer-pic substrate (= ROM `DecompressPic` isTrainer) for `picId`. Called by
 *  the caller (async preload) BEFORE `CreateTrainerPicSprite` (sync). `tileData` = trainer front pic
 *  4bpp decompressed (64×64 = 2048 bytes), `palette` = 16 colors RGB15. */
export function _registerTrainerPicSubstrate(picId: string, tileData: Uint8Array, palette: Uint16Array): void {
  _trainerPicSubstrate.set(picId, { tileData, palette });
}

// ─── ResetAllPicSprites (1:1 decomp c:50-58) ────────────────────────────────
/**
 * bool16 ResetAllPicSprites(void) {
 *     for (i = 0; i < PICS_COUNT; i++) sSpritePics[i] = sDummyPicData;
 *     return FALSE;
 * }
 */
export function ResetAllPicSprites(): boolean {
  for (let i = 0; i < PICS_COUNT; i++) {
    sSpritePics[i].frames = null;
    sSpritePics[i].images = null;
    sSpritePics[i].paletteTag = TAG_NONE;
    sSpritePics[i].spriteId = 0;
    sSpritePics[i].active = false;
  }
  return false;
}

// ─── CreateMonPicSprite_Affine (1:1 decomp c:213-288) ───────────────────────
/**
 * u16 CreateMonPicSprite_Affine(u16 species, u32 otId, u32 personality, u8 flags,
 *                               s16 x, s16 y, u8 paletteSlot, u16 paletteTag)
 *
 * 1:1 STRICT : find free sSpritePics slot → DecompressPic (sync substrate) → images[] →
 * sCreatingSpriteTemplate (tileTag=TAG_NONE inline + affineAnims depending on `type`) →
 * LoadPicPaletteByTagOrSlot → CreateSprite (inline path) → if paletteTag==TAG_NONE :
 * oam.paletteNum = paletteSlot → register sSpritePics.
 */
export function CreateMonPicSprite_Affine(
  species: string, _otId: number, _personality: number, flags: number,
  x: number, y: number, paletteSlot: number, paletteTag: number,
): number {
  const rt: DecompRuntime = getRuntime();

  // 1:1 decomp c:222-228 : find free sSpritePics slot.
  let i = 0;
  for (; i < PICS_COUNT; i++) if (!sSpritePics[i].active) break;
  if (i === PICS_COUNT) return 0xFFFF;

  // 1:1 decomp DecompressPic (c:60-101) : framePics = decompressed pic data. Sync substrate.
  const sub = _monPicSubstrate.get(species);
  if (!sub) {
    console.warn(`[trainer_pokemon_sprites] CreateMonPicSprite_Affine: no substrate for ${species} (missing preload)`);
    return 0xFFFF;
  }
  const framePics = sub.tileData;

  // 1:1 decomp c:234-242 : `type` resolution from flags.
  let type: number;
  if (flags & F_MON_PIC_NO_AFFINE) {
    type = MON_PIC_AFFINE_NONE;
  } else {
    type = flags;
  }

  // 1:1 decomp c:254-258 : splits framePics into MAX_MON_PIC_FRAMES images of MON_PIC_SIZE.
  // The substrate carries AS MANY frames as the decompressed front pic (anim_front = 2 frames :
  // idle + respiration ; front.png = 1 frame). CreateSprite (inline path) allocates images[0].size/32
  // OBJ VRAM tiles and loads them CONTIGUOUSLY → DoMonFrontSpriteAnimation switches oam.tileId to the
  // frame 1 (tileBase + tilesPerFrame), which then points at tiles ACTUALLY loaded (end of
  // the mon anim CORRUPTED in the Hall of Fame). Capped at MAX_MON_PIC_FRAMES (decomp cap) ; a substrate
  // 1-frame (starter/pokédex) stays at 64 tiles, unchanged.
  const frameSize = Math.min(MON_PIC_SIZE * MAX_MON_PIC_FRAMES, framePics.length);
  const images: Array<{ data: Uint8Array; size: number }> = [{ data: framePics, size: frameSize }];

  // 1:1 decomp c:259-277 : sCreatingSpriteTemplate (tileTag=TAG_NONE inline, oam + affineAnims).
  const affineMode = (type === MON_PIC_AFFINE_FRONT || type === MON_PIC_AFFINE_BACK) ? 1 : 0;
  const affineAnimsName = type === MON_PIC_AFFINE_FRONT ? 'gAffineAnims_BattleSpriteOpponentSide'
    : type === MON_PIC_AFFINE_BACK ? 'gAffineAnims_BattleSpritePlayerSide'
    : null;
  const template: SpriteTemplate = {
    // tileTag omitted = TAG_NONE → inline path `_CreateSpriteAtTemplate` (sprite.ts).
    // 1:1 sOamData_Affine (trainer_pokemon_sprites.c:38-43) : priority 0 by DEFAULT (bitfield at 0).
    // Callers then set the wanted priority : starter_choose/pokedex/ribbons re-set 0
    // explicitly ; HOF pushes the mons to 1 (Task_Hof_DoConfetti) so that the trainer (pri 0)
    // goes IN FRONT. The previous hardcoded `priority: 1` broke this z-order (trainer behind).
    oam: { shape: 0, size: 3, priority: 0, affineMode: affineMode as 0 | 1, paletteNum: paletteSlot },
    images,
    anims: null,
    affineAnims: affineAnimsName,
    callback: null,
  };

  // 1:1 decomp LoadPicPaletteByTagOrSlot (c:108-136) — !isTrainer :
  //   paletteTag == TAG_NONE → LoadCompressedPalette(...) at OBJ_PLTT_ID(paletteSlot)  [NOT tag-registered]
  //   otherwise              → LoadCompressedSpritePalette(...) (tag system)
  if (paletteTag === TAG_NONE) {
    // OBJ_PLTT_ID(slot) = slot × 16 (DoLoadSpritePalette adds OBJ_PLTT_OFFSET).
    DoLoadSpritePalette(sub.palette, paletteSlot * 16);
  } else {
    LoadSpritePalette({ data: sub.palette, tag: paletteTag });
  }

  // 1:1 decomp c:279 : spriteId = CreateSprite(&sCreatingSpriteTemplate, x, y, 0). Inline path.
  const spriteId = _CreateSpriteAtTemplate(rt, template, x, y, 0);
  if (spriteId < 0 || spriteId >= MAX_SPRITES) {
    return 0xFFFF;
  }
  const sprite = rt.gSprites[spriteId];

  // 1:1 decomp c:280-281 : if (paletteTag == TAG_NONE) gSprites[spriteId].oam.paletteNum = paletteSlot.
  if (sprite && paletteTag === TAG_NONE) {
    rt.gba.oam[sprite.oamIndex].paletteBank = paletteSlot;
  }

  // Affine : allocates the OAM matrix + starts the affine anim. 1:1 decomp CreateSpriteAt calls
  // InitSpriteAffineAnim (allocates matrix, affineAnimBeginning=TRUE) for the inline affine sprites.
  // Our inline path does not do this → we complete it here (the caller can then override the table).
  if (sprite && affineMode !== 0) {
    const mNum = AllocOamMatrix();
    if (mNum > 0) {
      sprite.matrixNum = mNum;
      const oam = rt.gba.oam[sprite.oamIndex];
      oam.affineParamIndex = mNum;
      oam.affineMode = affineMode as 0 | 1 | 2 | 3;
    }
    sprite.affineAnimsTableName = affineAnimsName;
    StartSpriteAffineAnim(sprite as never, 0);
  }

  // 1:1 decomp c:282-286 : register sSpritePics.
  sSpritePics[i].frames = framePics;
  sSpritePics[i].images = images;
  sSpritePics[i].paletteTag = paletteTag;
  sSpritePics[i].spriteId = spriteId;
  sSpritePics[i].active = true;
  return spriteId;
}

// ─── FreeAndDestroyPicSpriteInternal (1:1 decomp c:290-313) ──────────────────
/**
 * static u16 FreeAndDestroyPicSpriteInternal(u16 spriteId) {
 *     ... find sSpritePics[i] by spriteId ...
 *     if (sSpritePics[i].paletteTag != TAG_NONE)
 *         FreeSpritePaletteByTag(GetSpritePaletteTagByPaletteNum(gSprites[spriteId].oam.paletteNum));
 *     DestroySprite(&gSprites[spriteId]);   // frees the inline tiles (usingSheet=FALSE)
 *     Free(framePics); Free(images);
 *     sSpritePics[i] = sDummyPicData;
 *     return 0;
 * }
 */
function FreeAndDestroyPicSpriteInternal(spriteId: number): number {
  const rt: DecompRuntime = getRuntime();
  let i = 0;
  for (; i < PICS_COUNT; i++) if (sSpritePics[i].spriteId === spriteId) break;
  if (i === PICS_COUNT) return 0xFFFF;

  // 1:1 decomp c:306-307 : if the palette is tagged, free it (otherwise the direct slot is left).
  if (sSpritePics[i].paletteTag !== TAG_NONE) {
    const sprite = rt.gSprites[spriteId];
    if (sprite) {
      const oam = rt.gba.oam[sprite.oamIndex];
      FreeSpritePaletteByTag(GetSpritePaletteTagByPaletteNum(oam.paletteBank));
    }
  }
  // 1:1 decomp c:308 : DestroySprite → frees the INLINE tiles (usingSheet=FALSE).
  DestroySprite(spriteId);
  // Free(framePics)/Free(images) : GC in JS (dereference) + slot reset (= sDummyPicData).
  sSpritePics[i].frames = null;
  sSpritePics[i].images = null;
  sSpritePics[i].paletteTag = TAG_NONE;
  sSpritePics[i].spriteId = 0;
  sSpritePics[i].active = false;
  return 0;
}

/** 1:1 decomp `u16 FreeAndDestroyMonPicSprite(u16 spriteId)` (c:349-352). */
export function FreeAndDestroyMonPicSprite(spriteId: number): number {
  return FreeAndDestroyPicSpriteInternal(spriteId);
}

/** 1:1 decomp `u16 FreeAndDestroyTrainerPicSprite(u16 spriteId)` (c:370-373). */
export function FreeAndDestroyTrainerPicSprite(spriteId: number): number {
  return FreeAndDestroyPicSpriteInternal(spriteId);
}

// ─── CreatePicSprite (NON-affine path) + wrappers (1:1 decomp c:165-347) ─────
/**
 * 1:1 decomp `static u16 CreatePicSprite(u16 species, u32 otId, u32 personality, bool8 isFrontPic,
 *   s16 x, s16 y, u8 paletteSlot, u16 paletteTag, bool8 isTrainer, bool8 ignoreDeoxys)`
 * (trainer_pokemon_sprites.c:165-206) — NON-affine path (sOamData_Normal, DummyPicSpriteCallback,
 * AssignSpriteAnimsTable). Strict parallel to `CreateMonPicSprite_Affine` (type MON_PIC_AFFINE_NONE)
 * but WITHOUT OAM matrix. Sync substrate (= ROM `DecompressPic`) : the caller must have pre-filled
 * `_monPicSubstrate` (async preload) BEFORE this call. `species` accepts the numeric decomp id
 * (converted to an enumName key via reverseDecompConstant) or directly the enumName key.
 */
function CreatePicSprite(
  species: number | string, _otId: number, _personality: number, _isFrontPic: boolean,
  x: number, y: number, paletteSlot: number, paletteTag: number, isTrainer: boolean, _ignoreDeoxys: boolean,
): number {
  const rt: DecompRuntime = getRuntime();
  // 1:1 decomp : `species` indexes gMonFrontPicTable (mon) OR gTrainerFrontPicTable (trainer) depending on
  // isTrainer → enumName key prefixed 'SPECIES_' or 'TRAINER_PIC_'.
  const key = typeof species === 'number'
    ? (reverseDecompConstant(species, isTrainer ? 'TRAINER_PIC_' : 'SPECIES_') ?? (isTrainer ? 'TRAINER_PIC_BRENDAN' : 'SPECIES_NONE'))
    : species;

  // 1:1 decomp c:172-178 : find free sSpritePics slot.
  let i = 0;
  for (; i < PICS_COUNT; i++) if (!sSpritePics[i].active) break;
  if (i === PICS_COUNT) return 0xFFFF;

  // 1:1 decomp DecompressPic (sync substrate). Absent = pic not yet fetched → 0xFFFF (the caller
  // handles the failure the way the ROM handles a decompress failure : return 0xFFFF, see c:180-184).
  const sub = (isTrainer ? _trainerPicSubstrate : _monPicSubstrate).get(key);
  if (!sub) {
    console.warn(`[trainer_pokemon_sprites] CreatePicSprite: no substrate for ${key} (missing preload)`);
    return 0xFFFF;
  }
  const framePics = sub.tileData;

  // 1:1 decomp c:185-195 : images[] + template inline (tileTag=TAG_NONE, sOamData_Normal, dummy anims).
  const frameSize = Math.min(MON_PIC_SIZE, framePics.length);
  const images: Array<{ data: Uint8Array; size: number }> = [{ data: framePics, size: frameSize }];
  const template: SpriteTemplate = {
    // 1:1 sOamData_Normal (trainer_pokemon_sprites.c:32-36) : priority 0 by DEFAULT (bitfield at 0).
    // HOF trainer-pic path : the trainer stays at pri 0 = IN FRONT of the mons (pushed to 1 by
    // Task_Hof_DoConfetti). cf. CreateMonPicSprite_Affine above.
    oam: { shape: 0, size: 3, priority: 0, affineMode: 0, paletteNum: paletteSlot },
    images,
    anims: null,
    affineAnims: null,
    callback: null,
  };

  // 1:1 decomp c:196 LoadPicPaletteByTagOrSlot (!isTrainer) : direct slot (TAG_NONE) or tag system.
  if (paletteTag === TAG_NONE) {
    DoLoadSpritePalette(sub.palette, paletteSlot * 16);
  } else {
    LoadSpritePalette({ data: sub.palette, tag: paletteTag });
  }

  // 1:1 decomp c:197-199 : CreateSprite (inline path) + paletteNum = paletteSlot if TAG_NONE.
  const spriteId = _CreateSpriteAtTemplate(rt, template, x, y, 0);
  if (spriteId < 0 || spriteId >= MAX_SPRITES) return 0xFFFF;
  const sprite = rt.gSprites[spriteId];
  if (sprite && paletteTag === TAG_NONE) {
    rt.gba.oam[sprite.oamIndex].paletteBank = paletteSlot;
  }

  // 1:1 decomp c:200-205 : register sSpritePics.
  sSpritePics[i].frames = framePics;
  sSpritePics[i].images = images;
  sSpritePics[i].paletteTag = paletteTag;
  sSpritePics[i].spriteId = spriteId;
  sSpritePics[i].active = true;
  return spriteId;
}

/** 1:1 decomp `static u16 CreateMonPicSprite(u16 species, u32 otId, u32 personality, bool8 isFrontPic,
 *  s16 x, s16 y, u8 paletteSlot, u16 paletteTag, bool8 ignoreDeoxys)` (c:339-342). */
function CreateMonPicSprite(
  species: number | string, otId: number, personality: number, isFrontPic: boolean,
  x: number, y: number, paletteSlot: number, paletteTag: number, ignoreDeoxys: boolean,
): number {
  return CreatePicSprite(species, otId, personality, isFrontPic, x, y, paletteSlot, paletteTag, false, ignoreDeoxys);
}

/** 1:1 decomp `u16 CreateMonPicSprite_HandleDeoxys(u16 species, u32 otId, u32 personality,
 *  bool8 isFrontPic, s16 x, s16 y, u8 paletteSlot, u16 paletteTag)` (c:344-347). */
export function CreateMonPicSprite_HandleDeoxys(
  species: number | string, otId: number, personality: number, isFrontPic: boolean,
  x: number, y: number, paletteSlot: number, paletteTag: number,
): number {
  return CreateMonPicSprite(species, otId, personality, isFrontPic, x, y, paletteSlot, paletteTag, false);
}

/** 1:1 decomp `u16 CreateTrainerPicSprite(u16 species, bool8 isFrontPic, s16 x, s16 y,
 *  u8 paletteSlot, u16 paletteTag)` (trainer_pokemon_sprites.c:355-358). `species` = index
 *  gTrainerFrontPicTable (= enumName key 'TRAINER_PIC_X', or the numeric decomp id). Substrate
 *  trainer-pic pre-filled by the caller (async preload) BEFORE this call. Consumer : Hall of
 *  Fame (Task_Hof_DisplayPlayer). */
export function CreateTrainerPicSprite(
  species: number | string, isFrontPic: boolean,
  x: number, y: number, paletteSlot: number, paletteTag: number,
): number {
  return CreatePicSprite(species, 0, 0, isFrontPic, x, y, paletteSlot, paletteTag, true, false);
}

// NOTE mirror : CreateTrainerCard* (window blit path) are still to be ported, when a screen
// will use them (window-blit substrate not wired). 1:1 skeleton kept above.

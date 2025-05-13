/**
 * item_menu_icons.ts — 1:1 decomp `src/item_menu_icons.c` (bag subset)
 * ============================================================================
 * Thin layer above `item-icon.ts` (AddItemIconSprite 1:1). Handles the bag's
 * item-icon double buffer (2 slots TAG_ITEM_ICON+0/+1 = decomp anti-
 * flicker) + `gBagMenu->spriteIds` bookkeeping.
 *
 * Cycle-safe: `gBagMenu` (`let` export of bag-menu.ts) is read ONLY in
 * function bodies (ESM live binding resolved at call time, not at module-eval)
 * → no TDZ despite the bag-menu ↔ bag-menu-icons edge (cf. lesson
 * feedback-map-loader-var-tdz: the danger = use AT THE TOP LEVEL of a hub).
 */
import { AddItemIconSprite, MAX_SPRITES } from './item_icon';
import { gBagMenu } from './item_menu';
import { IndexOfSpritePaletteTag, FreeSpritePaletteByTag as _spFreeSpritePaletteByTag, GetSpriteTileStartByTag as _spGetSpriteTileStartByTag, AllocOamMatrix, FreeOamMatrix, setSpriteAnims } from './sprite';
import {
  getRuntime,
  FreeSpriteTilesByTag as _rtFreeSpriteTilesByTag,
  LoadCompressedSpriteSheet,
  LoadSpritePalette,
  assetCache,
} from '../harness/runtime/decomp-globals';
import { loadTileBin, loadGbaPal } from '../harness/gba/png-loader';
import { DestroySprite } from './sprite';
import { getItemKeyById } from '../harness/runtime/data-tables';
import { ENUM_ITEMMENUSPRITE_2 } from '../include/item_menu';
import { ITEM_LIST_END } from '../include/constants/items';
// 1:1 decomp item_menu_icons.c:14-19 — file-local anonymous enum (TAG_BAG_GFX=100,
// TAG_ROTATING_BALL_GFX=101, TAG_ITEM_ICON=102, TAG_ITEM_ICON_ALT=103). TAG_BAG_GFX
// exported because bag-menu.ts (item_menu.c port) loads the bag sprite sheet onto it
// (use in a function → ESM live binding, cycle-safe). TAG_ITEM_ICON / _ALT are
// defined further down (port value, cf. divergence note).
export const TAG_BAG_GFX = 100;            // bag sprite sheet
export const TAG_ROTATING_BALL_GFX = 101;  // rotating ball, pocket switch
import { registerAffineAnim, registerAffineAnimTable } from './engine/decomp-impls/sprite-affine-extras';
import type { DecompSprite, DecompRuntime } from '../harness/runtime/decomp-runtime';

// 1:1 decomp `SPRITE_NONE` (sprite.h:6 TAIL_SENTINEL 0xFF).
const SPRITE_NONE = 0xFF;
// 1:1 decomp `ITEMMENUSPRITE_*` (item_menu.h) — slots in gBagMenu->spriteIds.
const ITEMMENUSPRITE_BAG  = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_BAG;   // 0
const ITEMMENUSPRITE_BALL = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_BALL;  // 1
const ITEMMENUSPRITE_ITEM = ENUM_ITEMMENUSPRITE_2.ITEMMENUSPRITE_ITEM;  // 2 (base, double-buffer id^1)
// 1:1 decomp item_menu_icons.c:17 — TAG_ITEM_ICON = 102 (file-local enum, continuing
// TAG_BAG_GFX=100/TAG_ROTATING_BALL_GFX=101). Base GFXTAG/PALTAG; the 2 slots =
// TAG_ITEM_ICON + id (id ∈ {0,1}) → 102, 103 (= TAG_ITEM_ICON_ALT). Free tags in
// the bag's space (100,101,110,111 = scroll arrows). [divergence fix: was 5557,
// a fabricated « #define 5557 » comment — no such #define in item_menu_icons.c.]
const TAG_ITEM_ICON = 102;

// 1:1 decomp `enum Pocket` (constants/items.h) — index into sBagSpriteAnimTable
// (anims[POCKET_NONE..POCKET_KEY_ITEMS] = frame per pocket).
const POCKET_NONE = 0;

/** 1:1 decomp `FreeSpriteTilesByTag(tag)` (sprite.c) — releases the record
 *  tag→tileStart so that LoadCompressedSpriteSheet re-allocates on reload (a
 *  reload of the same tag is otherwise ignored, decomp-globals:1774). Pattern proven
 *  list-menu.ts:1101. (The VRAM cursor is monotonic — no rewinding:
 *  documented substrate limitation, refinement Phase 3; functional here.) */
function FreeSpriteTilesByTag(tag: number): void {
  _rtFreeSpriteTilesByTag(tag); // reclaim VRAM 1:1 (≠ simple Map.delete)
}
/** 1:1 decomp `FreeSpritePaletteByTag(tag)` (sprite.c:1652-1657). Delegates to
 *  the REAL impl in sprite.ts, which clears sSpritePaletteTags[index] = TAG_NONE +
 *  syncs the paletteTagToSlot Map. Without clearing the primary array, the next
 *  LoadSpritePalette of the same tag sees the slot still allocated via Index
 *  OfSpritePaletteTag → returns early without reloading the palette → item icon
 *  drawn with the palette of the PREVIOUS item (= user bug "black POTION"
 *  after scrolling from ITEM_LIST_END/return_arrow). */
function FreeSpritePaletteByTag(tag: number): void {
  _spFreeSpritePaletteByTag(tag);
}

/** 1:1 decomp `RemoveBagSprite(id)` (item_menu_icons.c:425):
 *  FreeSpriteTilesByTag(id+TAG_BAG_GFX) + FreeSpritePaletteByTag(id+TAG_BAG_GFX)
 *  + FreeSpriteOamMatrix(&gSprites[id]) + DestroySprite + SPRITE_NONE. */
export function RemoveBagSprite(id: number): void {
  const bm = gBagMenu;
  if (!bm) return;
  const spriteId = bm.spriteIds[id];
  if (spriteId !== SPRITE_NONE) {
    // 1:1 :429-430 FreeSpriteTilesByTag(id + TAG_BAG_GFX) + FreeSpritePaletteByTag.
    _rtFreeSpriteTilesByTag(id + TAG_BAG_GFX);
    _spFreeSpritePaletteByTag(id + TAG_BAG_GFX);
    const rt = getRuntime() as unknown as {
      gSprites?: Array<{ matrixNum: number; affineMode: number } | undefined>;
      FreeOamMatrix?: (matrixNum: number) => void;
    } | null;
    // 1:1 :431 FreeSpriteOamMatrix(&gSprites[*spriteId]) — frees the matrix
    // OAM if the sprite was affine (= ITEMMENUSPRITE_BAG, ITEMMENUSPRITE_BALL).
    const spr = rt?.gSprites?.[spriteId];
    if (spr && spr.affineMode) FreeOamMatrix(spr.matrixNum);
    DestroySprite(spriteId);
    bm.spriteIds[id] = SPRITE_NONE;
  }
}

/** 1:1 decomp `AddBagItemIconSprite(itemId, id)` (item_menu_icons.c:535):
 *  slot = &gBagMenu->spriteIds[id + ITEMMENUSPRITE_ITEM] ; if SPRITE_NONE:
 *  FreeSpriteTilesByTag/FreeSpritePaletteByTag(id+TAG_ITEM_ICON) ;
 *  iconSpriteId = AddItemIconSprite(id+TAG_ITEM_ICON, id+TAG_ITEM_ICON,
 *  itemId) ; if != MAX_SPRITES: *slot = iconSpriteId ; gSprites[id].x2=24 ;
 *  y2=88. Numeric `itemId` (1:1 call site) → itemKey string CONFINED here
 *  (getItemKeyById ; ITEM_LIST_END → return arrow, item_icon.c:157). */
export function AddBagItemIconSprite(itemId: number, id: number): void {
  const bm = gBagMenu;
  if (!bm) return;
  const itemKey = itemId === ITEM_LIST_END ? 'ITEM_LIST_END' : getItemKeyById(itemId);
  const slot = id + ITEMMENUSPRITE_ITEM;
  if (bm.spriteIds[slot] === SPRITE_NONE) {
    FreeSpriteTilesByTag(id + TAG_ITEM_ICON);
    FreeSpritePaletteByTag(id + TAG_ITEM_ICON);
    const iconSpriteId = AddItemIconSprite(id + TAG_ITEM_ICON, id + TAG_ITEM_ICON, itemKey);
    if (iconSpriteId !== MAX_SPRITES) {
      bm.spriteIds[slot] = iconSpriteId;
      // 1:1 :549-550 gSprites[iconSpriteId].x2 = 24 ; .y2 = 88 (left slot).
      const rt = getRuntime() as unknown as { gSprites?: Array<{ x2: number; y2: number } | undefined> } | null;
      const spr = rt?.gSprites?.[iconSpriteId];
      if (spr) { spr.x2 = 24; spr.y2 = 88; }
    }
  }
}

/** 1:1 decomp `RemoveBagItemIconSprite(id)` (item_menu_icons.c:555-572,
 *  **BUGFIX** branch): releases the own ITEM_ICON tags + destroy + hide
 *  the other slot. The non-BUGFIX branch called `RemoveBagSprite(id+ITEMMENU
 *  SPRITE_ITEM)`, which frees `(id+ITEMMENUSPRITE_ITEM)+TAG_BAG_GFX` instead
 *  of `id+TAG_ITEM_ICON` (= WRONG TAG) → the item palette stays taken
 *  in sSpritePaletteTags → next LoadSpritePalette sees it existing → does
 *  NOT reload the palette of the new item → item icon drawn with the palette
 *  of the previous one (= user bug "black POTION" after scrolling). */
export function RemoveBagItemIconSprite(id: number): void {
  const bm = gBagMenu;
  if (!bm) return;
  // 1:1 :562-563 hide the OTHER slot before destroying the current slot —
  // avoids the 1-frame flicker mentioned in the decomp comment.
  const otherSpriteId = bm.spriteIds[(id ^ 1) + ITEMMENUSPRITE_ITEM];
  if (otherSpriteId !== SPRITE_NONE) {
    const rt = getRuntime() as unknown as { setSpriteInvisible?: (id: number, v: boolean) => void } | null;
    rt?.setSpriteInvisible?.(otherSpriteId, true);
  }
  // 1:1 :565-569 destroy the current slot + free its own ITEM_ICON tags.
  const spriteId = bm.spriteIds[id + ITEMMENUSPRITE_ITEM];
  if (spriteId !== SPRITE_NONE) {
    FreeSpriteTilesByTag(id + TAG_ITEM_ICON);
    FreeSpritePaletteByTag(id + TAG_ITEM_ICON);
    DestroySprite(spriteId);
    bm.spriteIds[id + ITEMMENUSPRITE_ITEM] = SPRITE_NONE;
  }
}

// ─── Bag sprite (gender + animation per pocket + affine shake) ───────────────
// 1:1 decomp `src/item_menu_icons.c`: sBagSpriteTemplate :145 (tileTag/paletteTag
// =TAG_BAG_GFX, oam=sBagOamData 64×64 AFFINE_NORMAL prio1, anims=sBagSpriteAnimTable
// :94, affineAnims=sBagAffineAnimCmds :124, callback=SpriteCallbackDummy).

const BAG_ANIM_TABLE_NAME = 'sBagSpriteAnimTable';
const BAG_AFFINE_TABLE_NAME = 'sBagAffineAnimCmds';
const ANIM_BAG_NORMAL = 0;  // sBagAffineAnimCmds[0] = sSpriteAffineAnim_BagNormal
const ANIM_BAG_SHAKE  = 1;  // sBagAffineAnimCmds[1] = sSpriteAffineAnim_BagShake

// 1:1 decomp `sBagSpriteAnimTable` (item_menu_icons.c:94-102):
//   [POCKET_NONE]      = sSpriteAnim_Bag_Closed    (frame tile=0)
//   [POCKET_ITEMS]     = sSpriteAnim_Bag_Items     (frame tile=64)
//   [POCKET_POKE_BALLS]= sSpriteAnim_Bag_Pokeballs (frame tile=192)
//   [POCKET_TM_HM]     = sSpriteAnim_Bag_TMsHMs    (frame tile=256)
//   [POCKET_BERRIES]   = sSpriteAnim_Bag_Berries   (frame tile=320)
//   [POCKET_KEY_ITEMS] = sSpriteAnim_Bag_KeyItems  (frame tile=128)
// (each anim: ANIMCMD_FRAME(tileOffset, 4) + ANIMCMD_END, duration 4 frames)
const _BAG_ANIM_NAMES = [
  'sSpriteAnim_Bag_Closed',
  'sSpriteAnim_Bag_Items',
  'sSpriteAnim_Bag_Pokeballs',
  'sSpriteAnim_Bag_TMsHMs',
  'sSpriteAnim_Bag_Berries',
  'sSpriteAnim_Bag_KeyItems',
] as const;
const _BAG_ANIM_TILE_OFFSETS = [0, 64, 192, 256, 320, 128] as const;

let _bagSpriteAnimsRegistered = false;
function _registerBagSpriteAnimsIfNeeded(): void {
  if (_bagSpriteAnimsRegistered) return;
  const rt = getRuntime() as unknown as {
    registerExtraAnim: (name: string, def: { frames: ReadonlyArray<{ tileNum: number; duration: number }>; terminator: 'END' | 'JUMP'; jumpTo?: number }) => void;
    registerExtraAnimTable: (name: string, table: { anims: ReadonlyArray<string> }) => void;
  } | null;
  if (!rt) return;
  _bagSpriteAnimsRegistered = true;
  // Frame anims: 1 frame each, ANIMCMD_FRAME(tileOffset, 4) (item_menu_icons.c:58-91).
  for (let i = 0; i < 6; i++) {
    rt.registerExtraAnim(_BAG_ANIM_NAMES[i], {
      frames: [{ tileNum: _BAG_ANIM_TILE_OFFSETS[i], duration: 4 }],
      terminator: 'END',
    });
  }
  rt.registerExtraAnimTable(BAG_ANIM_TABLE_NAME, { anims: _BAG_ANIM_NAMES });
  // Affine anims (item_menu_icons.c:104-117). Note: scale=256 = 1.0×.
  registerAffineAnim('sSpriteAffineAnim_BagNormal', {
    frames: [{ xScale: 256, yScale: 256, rotation: 0, duration: 0 }],
    terminator: 'END',
  });
  registerAffineAnim('sSpriteAffineAnim_BagShake', {
    // AFFINEANIMCMD_FRAME(0,0,254,2) + (0,0,2,4) + (0,0,254,4) + (0,0,2,2) + END.
    // rotation 254 = s8 -2 (= ~-2.8° per tick) ; 2 = +2.8° per tick. Oscillates.
    frames: [
      { xScale: 0, yScale: 0, rotation: 254, duration: 2 },
      { xScale: 0, yScale: 0, rotation: 2,   duration: 4 },
      { xScale: 0, yScale: 0, rotation: 254, duration: 4 },
      { xScale: 0, yScale: 0, rotation: 2,   duration: 2 },
    ],
    terminator: 'END',
  });
  registerAffineAnimTable(BAG_AFFINE_TABLE_NAME, {
    affineAnims: ['sSpriteAffineAnim_BagNormal', 'sSpriteAffineAnim_BagShake'],
  });
}

/** 1:1 decomp `AddBagVisualSprite` (item_menu_icons.c:437):
 *  spriteId = CreateSprite(&sBagSpriteTemplate, 68, 66, 0) ; SetBagVisualPocketId
 *  (pocket, FALSE). LoadCompressedSpriteSheet(bag{Male,Female}) + LoadSprite
 *  Palette(gBagPaletteTable) are already done by LoadBagMenu_Graphics (case 3+4).
 *  Dynamic sprite substrate: tag → tileStart/palBank → CreateSpriteAtOam +
 *  spriteAnimStatesRegister + affineAnimsTableName (= net 1:1 of the template). */
export function AddBagVisualSprite(bagPocketId: number): void {
  const bm = gBagMenu;
  if (!bm) return;
  _registerBagSpriteAnimsIfNeeded();
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    AllocOamMatrix: () => number;
    gSprites?: Array<DecompSprite | undefined>;
    StartSpriteAffineAnim: (id: number, num: number) => void;
  } | null;
  if (!rt) return;
  // 1:1 STRICT lookups via array primary sprite.ts (sprite.c:1542 + :1637).
  const tileStartRaw = _spGetSpriteTileStartByTag(TAG_BAG_GFX);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankBag = IndexOfSpritePaletteTag(TAG_BAG_GFX);
  const palBank = palBankBag === 0xFF ? 0 : palBankBag;
  // AFFINE_NORMAL requires an OAM matrix (= sAffineAnimStates[matrixNum]).
  const matrixNum = AllocOamMatrix();
  if (matrixNum < 0) return; // 32 slots saturated → impossible (cf. decomp MAX_SPRITES).
  // sBagOamData (item_menu_icons.c:41): shape=0(square), size=3(64x64),
  // bpp=4, prio=1, AFFINE_NORMAL=1, matrixNum (allocated dynamically).
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: palBank,
    x: 68, y: 66, shape: 0, size: 3, priority: 1, subpriority: 0,
    affineMode: 1, affineParamIndex: matrixNum,
  });
  if (spriteId === MAX_SPRITES) {
    // Sprite alloc failure → frees the matrix we just allocated.
    const rt2 = getRuntime() as unknown as { FreeOamMatrix?: (n: number) => void } | null;
    FreeOamMatrix(matrixNum);
    return;
  }
  bm.spriteIds[ITEMMENUSPRITE_BAG] = spriteId;
  // Bind anim table (= sBagSpriteAnimTable) + affine anim table on the sprite.
  // CONVERGENCE 1:1: `sprite->anims = sBagSpriteAnimTable` (inline decomp path via
  // setSpriteAnims/AnimateSprite) instead of the legacy `spriteAnimStates` state machine.
  // The StartSpriteAnim(spriteId, pocket+1) calls of the switch FSM route inline (sprite.anims set).
  setSpriteAnims(getRuntime(), spriteId, BAG_ANIM_TABLE_NAME, 0, tileStart);
  const spr = rt.gSprites?.[spriteId];
  if (spr) spr.affineAnimsTableName = BAG_AFFINE_TABLE_NAME;
  // Init affine = NORMAL (scale 1.0, no rotation).
  rt.StartSpriteAffineAnim(spriteId, ANIM_BAG_NORMAL);
  // :441 SetBagVisualPocketId(bagPocketId, FALSE) — applies the pocket's frame.
  SetBagVisualPocketId(bagPocketId, false);
}

/** 1:1 decomp `SetBagVisualPocketId` (item_menu_icons.c:446).
 *  `#define sPocketId data[0]` — sprite.data[0] stores the target pocket+1 for
 *  the switch anim (the SpriteCB reads it when y2 reaches 0). */
export function SetBagVisualPocketId(bagPocketId: number, isSwitchingPockets: boolean): void {
  const bm = gBagMenu;
  if (!bm) return;
  const rt = getRuntime();
  if (!rt) return;
  const spriteId = bm.spriteIds[ITEMMENUSPRITE_BAG];
  if (spriteId === SPRITE_NONE) return;
  const spr = rt.gSprites[spriteId];
  if (!spr) return;
  if (isSwitchingPockets) {
    spr.y2 = -5;
    spr.callback = SpriteCB_BagVisualSwitchingPockets;
    spr.data[0] = bagPocketId + 1;
    getRuntime().StartSpriteAnim(spriteId, POCKET_NONE);
  } else {
    getRuntime().StartSpriteAnim(spriteId, bagPocketId + 1);
  }
}

/** 1:1 decomp `SpriteCB_BagVisualSwitchingPockets` (item_menu_icons.c:462).
 *  Bag "bounce" anim on each pocket change: y2 starts at -5, rises
 *  +1 per frame up to 0; when y2==0, we apply the final frame of the
 *  new pocket (data[0]) and restore the dummy callback. */
function SpriteCB_BagVisualSwitchingPockets(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.y2 !== 0) {
    sprite.y2++;
  } else {
    getRuntime().StartSpriteAnim(sprite.spriteId, sprite.data[0]);
    sprite.callback = null; // SpriteCallbackDummy (1:1 :471).
  }
}

/** 1:1 decomp `ShakeBagSprite` (item_menu_icons.c:477).
 *  Starts the affine shake (sSpriteAffineAnim_BagShake) ONLY if the previous anim
 *  has finished (= no re-shake in the middle of a shake). */
export function ShakeBagSprite(): void {
  const bm = gBagMenu;
  if (!bm) return;
  const rt = getRuntime();
  if (!rt) return;
  const spriteId = bm.spriteIds[ITEMMENUSPRITE_BAG];
  if (spriteId === SPRITE_NONE) return;
  const spr = rt.gSprites[spriteId];
  if (!spr) return;
  if (spr.affineAnimEnded) {
    getRuntime().StartSpriteAffineAnim(spriteId, ANIM_BAG_SHAKE);
    spr.callback = SpriteCB_ShakeBagSprite;
  }
}

/** 1:1 decomp `SpriteCB_ShakeBagSprite` (item_menu_icons.c:487).
 *  Waits for the shake to end (affineAnimEnded), then restores NORMAL + dummy cb. */
function SpriteCB_ShakeBagSprite(sprite: DecompSprite, _rt: DecompRuntime): void {
  if (sprite.affineAnimEnded) {
    getRuntime().StartSpriteAffineAnim(sprite.spriteId, ANIM_BAG_NORMAL);
    sprite.callback = null; // SpriteCallbackDummy.
  }
}

// ─── Rotating ball pocket-switch (item_menu_icons.c:184-225, 497-533) ────────
// sRotatingBallSpriteTemplate :216: tileTag=paletteTag=TAG_ROTATING_BALL_GFX,
// oam=sRotatingBallOamData (16×16 4bpp prio2, AFFINE_OFF init), anims=stationary,
// affineAnims=sRotatingBallAnimCmds (data[0]=-1) or _FullRotation (data[0]=+1),
// callback=SpriteCB_SwitchPocketRotatingBallInit.
// 1:1 decomp tables :184/190 — rotation frame +8 or +248(=-8) per tick, 16 ticks.

const ROTATING_BALL_AFFINE_TABLE_NEG = 'sRotatingBallAnimCmds';
const ROTATING_BALL_AFFINE_TABLE_POS = 'sRotatingBallAnimCmds_FullRotation';

let _rotatingBallAffineRegistered = false;
function _registerRotatingBallAnimsIfNeeded(): void {
  if (_rotatingBallAffineRegistered) return;
  _rotatingBallAffineRegistered = true;
  // sSpriteAffineAnim_RotatingBallRotation1 (item_menu_icons.c:184-188) :
  //   AFFINEANIMCMD_FRAME(0, 0, 8, 16) + END.
  registerAffineAnim('sSpriteAffineAnim_RotatingBallRotation1', {
    frames: [{ xScale: 0, yScale: 0, rotation: 8, duration: 16 }],
    terminator: 'END',
  });
  // sSpriteAffineAnim_RotatingBallRotation2 (item_menu_icons.c:190-194) :
  //   AFFINEANIMCMD_FRAME(0, 0, 248, 16). 248 = s8(-8) — rotation in the reverse direction.
  registerAffineAnim('sSpriteAffineAnim_RotatingBallRotation2', {
    frames: [{ xScale: 0, yScale: 0, rotation: 248, duration: 16 }],
    terminator: 'END',
  });
  // Tables (item_menu_icons.c:196-204).
  registerAffineAnimTable(ROTATING_BALL_AFFINE_TABLE_NEG, {
    affineAnims: ['sSpriteAffineAnim_RotatingBallRotation1'],
  });
  registerAffineAnimTable(ROTATING_BALL_AFFINE_TABLE_POS, {
    affineAnims: ['sSpriteAffineAnim_RotatingBallRotation2'],
  });
}

/** 1:1 decomp `AddSwitchPocketRotatingBallSprite` (item_menu_icons.c:497).
 *  Called by SwitchBagPocket(:1359). LoadSpriteSheet+LoadSpritePalette
 *  (idempotent at runtime) ; CreateSprite(&sRotatingBallSpriteTemplate, 16,
 *  16, 0) ; data[0] = rotationDirection (MENU_CURSOR_DELTA_LEFT/RIGHT). */
export function AddSwitchPocketRotatingBallSprite(rotationDirection: number): void {
  const bm = gBagMenu;
  if (!bm) return;
  _registerRotatingBallAnimsIfNeeded();
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    AllocOamMatrix: () => number;
    FreeOamMatrix?: (n: number) => void;
    gSprites?: Array<DecompSprite | undefined>;
  } | null;
  if (!rt) return;
  // 1:1 :500-501: assets loaded on each switch (idempotent in the
  // tag-keyed substrate). Assets preloaded at bag boot (__rotatingBallTiles/Pal).
  LoadCompressedSpriteSheet({ data: '__rotatingBallTiles', size: 0x80, tag: TAG_ROTATING_BALL_GFX });
  LoadSpritePalette({ data: '__rotatingBallPal', tag: TAG_ROTATING_BALL_GFX });
  // 1:1 STRICT lookups via array primary (sprite.c:1542 + :1637).
  const tileStartRaw = _spGetSpriteTileStartByTag(TAG_ROTATING_BALL_GFX);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankRot = IndexOfSpritePaletteTag(TAG_ROTATING_BALL_GFX);
  const palBank = palBankRot === 0xFF ? 0 : palBankRot;
  // sRotatingBallOamData (item_menu_icons.c:156-171): shape=0(sq), size=1(16x16),
  // bpp=4, prio=2, AFFINE_OFF init (SpriteCB_Init switches it to NORMAL :514).
  const matrixNum = AllocOamMatrix();
  if (matrixNum < 0) return;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: palBank,
    x: 16, y: 16, shape: 0, size: 1, priority: 2, subpriority: 0,
    affineMode: 0, // AFFINE_OFF — SpriteCB_Init will switch it to NORMAL :514.
    affineParamIndex: matrixNum,
  });
  if (spriteId === MAX_SPRITES) {
    FreeOamMatrix(matrixNum);
    return;
  }
  bm.spriteIds[ITEMMENUSPRITE_BALL] = spriteId;
  // 1:1 :503 gSprites[id].data[0] = rotationDirection.
  // Our dynamic path: we attach the Init callback manually (= the
  // decomp does it via template.callback). The runtime calls this callback
  // each frame → 1st tick = affine init (oam mode + table) + switch
  // to SpriteCB_Continue.
  const spr = rt.gSprites?.[spriteId];
  if (spr) {
    spr.data[0] = rotationDirection;
    spr.callback = SpriteCB_SwitchPocketRotatingBallInit;
  }
}

/** 1:1 decomp `SpriteCB_SwitchPocketRotatingBallInit` (item_menu_icons.c:512).
 *  1st tick after creation: enables AFFINE_NORMAL, picks the affine table
 *  per data[0] (-1 → Rotation1, otherwise Rotation2), InitSpriteAffineAnim,
 *  data[1] = centerToCornerVecY (1:1 decomp bug where data[1] is overwritten), then
 *  switches to SpriteCB_Continue. */
function SpriteCB_SwitchPocketRotatingBallInit(sprite: DecompSprite, rt: DecompRuntime): void {
  // :514 sprite->oam.affineMode = ST_OAM_AFFINE_NORMAL — SPRITE field = single source
  // (item 6), the sync propagates to the OAM.
  sprite.affineMode = 1;
  // :515-518: affine table per data[0].
  sprite.affineAnimsTableName = sprite.data[0] === -1
    ? ROTATING_BALL_AFFINE_TABLE_NEG
    : ROTATING_BALL_AFFINE_TABLE_POS;
  // :520 InitSpriteAffineAnim — reset state + begin flag so that the engine
  // applies the 1st frame on the next affine tick.
  sprite.affineAnimBeginning = true;
  sprite.affineAnimEnded = false;
  sprite.affineAnimNum = 0;
  sprite.affineAnimCmdIndex = 0;
  sprite.affineAnimDelayCounter = 0;
  sprite.xScale = 0x100;
  sprite.yScale = 0x100;
  sprite.rotation = 0;
  // :521-522: data[1] = centerToCornerVecX then data[1] = centerToCornerVecY
  // (= decomp bug: only Y is kept, X overwritten). We preserve 1:1.
  sprite.data[1] = sprite.centerToCornerVecY;
  UpdateSwitchPocketRotatingBallCoords(sprite);
  // :524 sprite->callback = SpriteCB_SwitchPocketRotatingBallContinue.
  sprite.callback = SpriteCB_SwitchPocketRotatingBallContinue;
}

/** 1:1 decomp `SpriteCB_SwitchPocketRotatingBallContinue` (item_menu_icons.c:527).
 *  data[3]++ each frame; coords update; when data[3]==16,
 *  RemoveBagSprite (= frees the sprite + its OAM matrix). */
function SpriteCB_SwitchPocketRotatingBallContinue(sprite: DecompSprite, _rt: DecompRuntime): void {
  sprite.data[3]++;
  UpdateSwitchPocketRotatingBallCoords(sprite);
  if (sprite.data[3] === 16)
    RemoveBagSprite(ITEMMENUSPRITE_BALL);
}

/** 1:1 decomp `UpdateSwitchPocketRotatingBallCoords` (item_menu_icons.c:506).
 *  Adjusts the centerToCornerVec X/Y by ±1 per the timer's parity (= visual
 *  jitter on the rotation). NOTE: decomp sets X and Y with the same formula
 *  (= bug or intentional, to align; 1:1 preserved). */
function UpdateSwitchPocketRotatingBallCoords(sprite: DecompSprite): void {
  const adj = sprite.data[1] - ((sprite.data[3] + 1) & 1);
  sprite.centerToCornerVecX = adj;
  sprite.centerToCornerVecY = adj;
}

// ═══════════════════════════════════════════════════════════════════════════════
// BERRY TAG SCREEN sprites (item_menu_icons.c:374-663) — 1:1 home file of the .c.
// Consumed by src/berry_tag_screen.ts (DoBerryTagScreen). Berry sprite +
// 5 flavor circles + palette release.
// ═══════════════════════════════════════════════════════════════════════════════
// 1:1 decomp item_menu_icons.h:20-21.
const TAG_BERRY_CHECK_CIRCLE_GFX = 10000;
const TAG_BERRY_PIC_PAL = 30020;

let _berryCircleSheetLoaded = false;
let _berryPicTodoWarned = false;

/** Preloads the sprite sheet + palette of the flavor circle (check_berry_circle,
 *  64×64 4bpp = 0x800). Engine adaptation (pattern item-icon.ts _preloadOne:
 *  loadTileBin/loadGbaPal → assetCache → LoadCompressedSpriteSheet). Idempotent.
 *  1:1 decomp = LoadCompressedSpriteSheet(&gBerryCheckCircleSpriteSheet) +
 *  LoadCompressedSpritePalette(&gBerryCheckCirclePaletteTable) (berry_tag LoadBerryTagGfx). */
export async function prefetchBerryTagSprites(): Promise<void> {
  if (_berryCircleSheetLoaded) return;
  try {
    const [tiles, pal] = await Promise.all([
      loadTileBin('decomp/em/bag/check_berry_circle.png', 4),
      loadGbaPal('decomp/em/bag/check_berry_circle.gbapal'),
    ]);
    assetCache.set('__berryCheckCircleTiles', tiles);
    assetCache.set('__berryCheckCirclePal', pal);
    _berryCircleSheetLoaded = true;
  } catch (e) {
    console.error('[berry-tag] prefetchBerryTagSprites: flavor circle not loaded', e);
  }
}

/** 1:1 decomp `u8 CreateBerryFlavorCircleSprite(s16 x)` (item_menu_icons.c:659) :
 *  `return CreateSprite(&sBerryCheckCircleSpriteTemplate, x, 116, 0)`.
 *  sBerryCheckCircleOamData (:384) : shape=SPRITE_SHAPE(64x64)=square(0),
 *  size=SPRITE_SIZE(64x64)=3, 4bpp, AFFINE_OFF, priority=1, tag=TAG_BERRY_CHECK_CIRCLE_GFX.
 *  Dynamic sprite substrate (pattern AddBagVisualSprite: tag→tileStart/palBank
 *  → CreateSpriteAtOam). Returns spriteId (0xFF if the asset is missing). */
export function CreateBerryFlavorCircleSprite(x: number): number {
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    gSprites?: Array<DecompSprite | undefined>;
  } | null;
  if (!rt) return SPRITE_NONE;
  // Loads the sheet (idempotent — registered by prefetchBerryTagSprites).
  LoadCompressedSpriteSheet({ data: '__berryCheckCircleTiles', size: 0x800, tag: TAG_BERRY_CHECK_CIRCLE_GFX });
  LoadSpritePalette({ data: '__berryCheckCirclePal', tag: TAG_BERRY_CHECK_CIRCLE_GFX });
  const tileStartRaw = _spGetSpriteTileStartByTag(TAG_BERRY_CHECK_CIRCLE_GFX);
  const tileStart = tileStartRaw === 0xFFFF ? 0 : tileStartRaw;
  const palBankRaw = IndexOfSpritePaletteTag(TAG_BERRY_CHECK_CIRCLE_GFX);
  const palBank = palBankRaw === 0xFF ? 0 : palBankRaw;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: tileStart, paletteBank: palBank,
    x, y: 116, shape: 0, size: 3, priority: 1, subpriority: 0,
    affineMode: 0, affineParamIndex: 0,
  });
  return spriteId;
}

/** 1:1 decomp `u8 CreateBerryTagSprite(u8 id, s16 x, s16 y)` (item_menu_icons.c:634) :
 *  `LoadBerryGfx(id); return CreateSprite(&sBerryPicSpriteTemplate, x, y, 0)`.
 *
 *  ⚠️ TODO-ASSET (DATA rule): LoadBerryGfx (:618) unrolls sBerryPicTable[id]
 *  (44 gfx/pal compressed per berry) + ArrangeBerryGfx (:590, 6×6 tiles → 8×8
 *  64×64 with margins) → `images`-based sprite (sBerryPicSpriteTemplate). This
 *  per-berry pipeline (table + arrange + pic PNG public/decomp/em/berries/*.png)
 *  is not wired yet. We create an INVISIBLE 64×64 sprite (no fake art,
 *  honest) so that berrySpriteId is valid and the scroll (y2) works;
 *  the berry image remains to be wired. */
export function CreateBerryTagSprite(id: number, x: number, y: number): number {
  void id;
  if (!_berryPicTodoWarned) {
    console.warn('[berry-tag] CreateBerryTagSprite: berry pic TODO-ASSET (sBerryPicTable + ArrangeBerryGfx not wired) — invisible sprite');
    _berryPicTodoWarned = true;
  }
  const rt = getRuntime() as unknown as {
    CreateSpriteAtOam: (c: Record<string, number>) => { spriteId: number };
    gSprites?: Array<DecompSprite | undefined>;
  } | null;
  if (!rt) return SPRITE_NONE;
  const { spriteId } = rt.CreateSpriteAtOam({
    tileId: 0, paletteBank: 0,
    x, y, shape: 0, size: 3, priority: 1, subpriority: 0,
    affineMode: 0, affineParamIndex: 0,
  });
  const spr = rt.gSprites?.[spriteId];
  if (spr) spr.invisible = true; // no art → invisible (no garbage tile 0)
  return spriteId;
}

/** 1:1 decomp `void FreeBerryTagSpritePalette(void)` (item_menu_icons.c:640) :
 *  `FreeSpritePaletteByTag(TAG_BERRY_PIC_PAL)`. */
export function FreeBerryTagSpritePalette(): void {
  _spFreeSpritePaletteByTag(TAG_BERRY_PIC_PAL);
}

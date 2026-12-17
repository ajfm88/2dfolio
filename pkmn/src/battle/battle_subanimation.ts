// A5e checkpoint-06b (note 81): the OAM sub-animation player, live since checkpoint-07.
// pret b452f2ab engine/battle/animations.asm: DrawFrameBlock 3-188, PlayAnimation 191-293, LoadSubanimation
// 295-372, LoadMoveAnimationTiles 375-392, PlaySubanimation 619-683, AnimationCleanOAM 685-695,
// DoSpecialEffectByAnimationId 700-718, DoBallTossSpecialEffects 724-777, DoBallShakeSpecialEffects 779-811,
// DoPoofSpecialEffects 813-818. Move-animation checkpoint-04a (note 203 §23) adds the extracted picture tile
// lists, CallWithTurnFlipped, 22 mon-picture command effects and the $E3/$E4 enemy HUD shake (04b);
// effects scheduled for checkpoints 05/06 keep the 30-frame stand-in in battle_move_anim.ts.
import type { BattleState } from './battle_state';
import type { BattleScreen } from './battle_screen';
import type { BattleAudio, BattleSfx } from './battle_audio';
import type { BattleRenderTiles, RawImage } from './battle_screen_render';
import type {
  BattleAnimationData, FrameBlock, Subanimation,
} from '../rom/extractors/battle_animations';
import { delayFrames, type Program } from './battle_menu_context';
import { BattleUnsupportedState } from './battle_move_data';
import { MOVE_ANIM, shakeHorizontallyFast, shakeVertically } from './battle_move_anim';
import { I } from './battle_item_state';
import { INTRO_SCROLL } from './battle_intro_timing';
import { getCryData } from '../audio/cries';
import { sfxModifierState } from '../audio/sfx_modifiers';
import { MOVE_SFX_FILES } from '../audio/sound_ids';
import { textBgTransfer } from '../text/bg_transfer';
import type { MoveSound } from '../rom/extractors/move_sounds';
import {
  animationBlinkMon, animationBoundUpAndDown, animationFlashMonPic, animationHideMonPic, animationMinimizeMon,
  animationMoveMonHorizontally, animationResetMonPosition, animationShakeBackAndForth, animationShowMonPic,
  animationSlideMonDown, animationSlideMonDownAndHide, animationSlideMonHalfOff, animationSlideMonUp,
  animationSquishMonPic, animationSubstitute, animationTransformMon, type PicVariantHost,
} from './battle_pic_variants';
import { animationSlideEnemyMonOff, animationSlideMonOff, callWithTurnFlipped } from './battle_slides';
import { animationShakeEnemyHUD, battleAnimWriteOamEntry } from './battle_enemy_hud_shake';
import { animationWavyScreen } from './battle_wavy_screen';

/** pret ram/wram.asm; pokeyellow.sym 573535d. Several alias live variables (note 81 §5.2). */
export const SUBANIM = {
  wTempTilesetNumTiles: 0xd07c, // = wPartyMenuTypeOrMessageID
  wBaseCoordX: 0xd080, wBaseCoordY: 0xd081, wFBTileCounter: 0xd083, wSubAnimFrameDelay: 0xd085,
  wSubAnimCounter: 0xd086, wNumFBTiles: 0xd088,
  wFlashScreenLongCounter: 0xd089, // = wUnusedWaterDropletsByte
  wSubAnimTransform: 0xd08a, // = wSlideMonDelay
  wSubAnimAddrPtr: 0xd093, wSubAnimSubEntryAddr: 0xd095,
  wFBDestAddr: 0xd09b, // high byte first
  wFBMode: 0xd09d,
  wDropletTile: 0xd09e, wWhichBattleAnimTileset: 0xd09e, // aliases; = wSlideMonUpBottomRowLeftTile and others
  wBattleObjPalID: 0xdef4,
  hROMBankTemp: 0xff8b, // = hBaseTileID
} as const;

/** constants/move_animation_constants.asm and move_constants.asm. */
export const SUBANIMTYPE = { NORMAL: 0, HVFLIP: 1, HFLIP: 2, COORDFLIP: 3, REVERSE: 4, ENEMY: 5 } as const;
const TOSS_ANIM = 0xc1, SHAKE_ANIM = 0xc2, POOF_ANIM = 0xc3, GREATTOSS_ANIM = 0xc5, ULTRATOSS_ANIM = 0xc6;
const GROWL = 0x2d;
const GREAT_BALL = 3; // constants/item_constants.asm: MASTER_BALL 1, ULTRA_BALL 2, GREAT_BALL 3, POKE_BALL 4
const TRAINER_BATTLE = 2;
const TRADE_DROP = 0xaa, TRADE_SHAKE = 0xab, TRADE_TILT = 0xac;
/** wPokeBallAnimData's "can't be caught" value: a ghost (item_effects.asm:146-149,174-180). */
const GHOST_ANIM_DATA = 0x10;
/** data/battle_anims/special_effects.asm: AnimationIdSpecialEffects' IDs, in table order (IsInArray's array).
 *  An ID outside it has no special effect (BLOCKBALL_ANIM). */
export const SPECIAL_EFFECT_IDS: readonly number[] = [
  0x05, 0x0c, 0x19, 0x1d, 0x27, 0x2d, 0x32, 0x3b, 0x3d, 0x3f, 0x55, 0x73, 0x78, 0x93, 0x99, 0x9d, 0xaa, 0xab, 0xac,
  TOSS_ANIM, SHAKE_ANIM, POOF_ANIM, GREATTOSS_ANIM, ULTRATOSS_ANIM,
];
const SHADOW_OAM = 0xc300;
const BASE_TILE = 0x31;
const OAM_XFLIP = 0x20;
const OAM_YFLIP = 0x40;

export interface SubanimationHost {
  screen: BattleScreen;
  /** Existing session owner for picture VRAM, picture variants and extracted tile-ID lists. */
  pictures?: PicVariantHost;
  audio: Pick<BattleAudio, 'play'> & Partial<Pick<BattleAudio, 'writeSweep' | 'frequencyModifier' | 'tempoModifier'>>;
  /** The session's shared $8000 atlas, replaced (never mutated) as VBlank copies land. */
  renderTiles: Pick<BattleRenderTiles, 'sprites'>;
  /** Decoded gfx/battle/move_anim_0.png (MoveAnimationTiles0). */
  moveAnimationTiles: RawImage;
  /** Decoded gfx/battle/move_anim_1.png (MoveAnimationTiles1). Trade commands do not use it. */
  moveAnimationTiles1?: RawImage;
  /** MoveSoundTable rows keyed by their raw command byte. */
  moveSoundRows?: readonly MoveSound[];
  /** The 48 MoveSoundTable SFX bodies keyed by Audio 2 ID. */
  moveSounds?: ReadonlyMap<number, BattleSfx>;
  /** Session cry bodies keyed by their Audio 2 ID. */
  cries?: ReadonlyMap<number, BattleSfx>;
  ballPoof: BattleSfx;
  animations: BattleAnimationData;
  /** A5f: the toss's and the shake's Audio 2 sounds (SFX_BALL_TOSS $91, SFX_TINK $8C). Their effects throw without them. */
  ball?: { toss: BattleSfx; tink: BattleSfx };
  /** Internal trade movie only; absent from ordinary battles. */
  trade?: { machine: BattleSfx; swap: BattleSfx };
  saveScreenTilesToBuffer1?: () => void;
  loadScreenTilesFromBuffer1?: () => void;
}

const word = (state: BattleState, at: number): number => state.mem[at] | state.mem[at + 1] << 8;
function setWord(state: BattleState, at: number, value: number): void {
  state.mem[at] = value & 0xff; state.mem[at + 1] = value >> 8 & 0xff;
}

const NO_SOUND = 0xff;
const SHAKE_ENEMY_HUD = 0xe4, UNUSED_SHAKE_ENEMY_HUD = 0xe3;
const SPIRAL_BALLS_INWARD = 0xe2, SHOOT_BALLS_UPWARD = 0xed, SHOOT_MANY_BALLS_UPWARD = 0xec;
const LEAVES_FALLING = 0xe7, PETALS_FALLING = 0xe6;
const DELAY_ANIMATION_10 = 0xe1, FLASH_SCREEN = 0xfe;
const FLASH_SCREEN_LONG = 0xf8, SHAKE_SCREEN = 0xfb, WATER_DROPLETS = 0xfa;
const DARK_SCREEN_PALETTE = 0xfd, RESET_SCREEN_PALETTE = 0xfc, LIGHT_SCREEN_PALETTE = 0xf0, DARKEN_MON_PALETTE = 0xf9;
const ANIMATION_SLIDE_MON_UP = 0xf7, ANIMATION_SLIDE_MON_DOWN = 0xf6, ANIMATION_FLASH_MON_PIC = 0xf5;
const ANIMATION_SLIDE_MON_OFF = 0xf4, ANIMATION_BLINK_MON = 0xf3, ANIMATION_MOVE_MON_HORIZONTALLY = 0xf2;
const ANIMATION_RESET_MON_POSITION = 0xf1, ANIMATION_HIDE_MON_PIC = 0xef, ANIMATION_SQUISH_MON_PIC = 0xee;
const ANIMATION_BOUND_UP_AND_DOWN = 0xeb, ANIMATION_MINIMIZE_MON = 0xea, ANIMATION_SLIDE_MON_DOWN_AND_HIDE = 0xe9;
const ANIMATION_TRANSFORM_MON = 0xe8, ANIMATION_SLIDE_MON_HALF_OFF = 0xe5, ANIMATION_FLASH_ENEMY_MON_PIC = 0xe0;
const ANIMATION_HIDE_ENEMY_MON_PIC = 0xdf, ANIMATION_BLINK_ENEMY_MON = 0xde, ANIMATION_SHOW_MON_PIC = 0xdd;
const ANIMATION_SHOW_ENEMY_MON_PIC = 0xdc, ANIMATION_SLIDE_ENEMY_MON_OFF = 0xdb;
const ANIMATION_SHAKE_BACK_AND_FORTH = 0xda, ANIMATION_SUBSTITUTE = 0xd9;
const ANIMATION_WAVY_SCREEN = 0xd8;
const PICTURE_SPECIAL_EFFECTS = new Set([
  ANIMATION_SLIDE_MON_UP, ANIMATION_SLIDE_MON_DOWN, ANIMATION_FLASH_MON_PIC, ANIMATION_SLIDE_MON_OFF,
  ANIMATION_BLINK_MON, ANIMATION_MOVE_MON_HORIZONTALLY, ANIMATION_RESET_MON_POSITION, ANIMATION_HIDE_MON_PIC,
  ANIMATION_SQUISH_MON_PIC, ANIMATION_BOUND_UP_AND_DOWN, ANIMATION_MINIMIZE_MON,
  ANIMATION_SLIDE_MON_DOWN_AND_HIDE, ANIMATION_TRANSFORM_MON, ANIMATION_SLIDE_MON_HALF_OFF,
  ANIMATION_FLASH_ENEMY_MON_PIC, ANIMATION_HIDE_ENEMY_MON_PIC, ANIMATION_BLINK_ENEMY_MON,
  ANIMATION_SHOW_MON_PIC, ANIMATION_SHOW_ENEMY_MON_PIC, ANIMATION_SLIDE_ENEMY_MON_OFF,
  ANIMATION_SHAKE_BACK_AND_FORTH, ANIMATION_SUBSTITUTE,
]);
const BG_PALETTES: Readonly<Record<number, number>> = {
  [DARK_SCREEN_PALETTE]: 0x6f, [RESET_SCREEN_PALETTE]: 0xe4,
  [LIGHT_SCREEN_PALETTE]: 0x90, [DARKEN_MON_PALETTE]: 0xf4,
};
const FLASH_EVERY_BLOCK = new Set([0x05, 0x0c, 0x19, 0x1d, 0x32, 0x3d, 0x73]);
const FLASH_EVERY_FOUR = new Set([0x3f, 0x93]);
const FLASH_EVERY_EIGHT = 0x55, BLIZZARD = 0x3b, ROAR = 0x2e, TAIL_WHIP = 0x27;
const EXPLOSIONS = new Set([0x78, 0x99]), ROCK_SLIDE = 0x9d;
export const PORTED_SPECIAL_EFFECTS: ReadonlySet<number> = new Set([
  SPIRAL_BALLS_INWARD, SHOOT_BALLS_UPWARD, SHOOT_MANY_BALLS_UPWARD, LEAVES_FALLING, PETALS_FALLING,
  DELAY_ANIMATION_10, FLASH_SCREEN, FLASH_SCREEN_LONG, SHAKE_SCREEN, WATER_DROPLETS,
  DARK_SCREEN_PALETTE, RESET_SCREEN_PALETTE, LIGHT_SCREEN_PALETTE, DARKEN_MON_PALETTE,
  ANIMATION_SLIDE_MON_UP, ANIMATION_SLIDE_MON_DOWN, ANIMATION_FLASH_MON_PIC, ANIMATION_SLIDE_MON_OFF,
  ANIMATION_BLINK_MON, ANIMATION_MOVE_MON_HORIZONTALLY, ANIMATION_RESET_MON_POSITION, ANIMATION_HIDE_MON_PIC,
  ANIMATION_SQUISH_MON_PIC, ANIMATION_BOUND_UP_AND_DOWN, ANIMATION_MINIMIZE_MON,
  ANIMATION_SLIDE_MON_DOWN_AND_HIDE, ANIMATION_TRANSFORM_MON, ANIMATION_SLIDE_MON_HALF_OFF,
  ANIMATION_FLASH_ENEMY_MON_PIC, ANIMATION_HIDE_ENEMY_MON_PIC, ANIMATION_BLINK_ENEMY_MON,
  ANIMATION_SHOW_MON_PIC, ANIMATION_SHOW_ENEMY_MON_PIC, ANIMATION_SLIDE_ENEMY_MON_OFF,
  ANIMATION_SHAKE_BACK_AND_FORTH, ANIMATION_SUBSTITUTE,
  SHAKE_ENEMY_HUD, UNUSED_SHAKE_ENEMY_HUD, ANIMATION_WAVY_SCREEN,
]);

/** PlayAnimation (animations.asm:191-293): table-backed effects, sounds and all frame-block routines. */
export function* playAnimation(state: BattleState, host: SubanimationHost): Program {
  state.mem[SUBANIM.hROMBankTemp] = 0;
  state.mem[SUBANIM.wSubAnimTransform] = 0;
  const id = state.wAnimationID;
  const animation = host.animations.animations.find(entry => entry.id === id);
  if (!animation) throw new BattleUnsupportedState(`animation $${id.toString(16)} has no traced data (#94)`);
  for (const command of animation.commands) {
    if (command.kind === 'specialEffect') {
      let found = false;
      // SpecialEffectPointers is an ordered table searched one three-byte row at a time.
      for (const row of host.animations.specialEffects) if (row.id === command.effect) { found = true; break; }
      if (!found) throw new BattleUnsupportedState(`special effect $${command.effect.toString(16)} is not in SpecialEffectPointers`);
      if (command.sound !== NO_SOUND) {
        state.mem[MOVE_ANIM.wAnimSoundID] = command.sound;
        host.audio.play(getMoveSound(state, host, command.sound));
      }
      if (!PORTED_SPECIAL_EFFECTS.has(command.effect))
        throw new BattleUnsupportedState(`special effect $${command.effect.toString(16)} is not ported`);
      if (command.effect === DELAY_ANIMATION_10) yield* delayFrames(10);
      else if (command.effect === FLASH_SCREEN) yield* animationFlashScreen(host.screen);
      else if (command.effect === FLASH_SCREEN_LONG)
        yield* animationFlashScreenLong(state, host.screen, host.animations.tables.flashScreenLongSGB);
      else if (command.effect === SHAKE_SCREEN) yield* shakeHorizontallyFast(state, host.screen, 8);
      else if (command.effect === WATER_DROPLETS) yield* animationWaterDropletsEverywhere(state, host);
      else if (command.effect === ANIMATION_WAVY_SCREEN)
        yield* animationWavyScreen(state, host.screen, host.animations.tables.wavyScreenLineOffsets);
      else if (command.effect === SHAKE_ENEMY_HUD || command.effect === UNUSED_SHAKE_ENEMY_HUD)
        yield* animationShakeEnemyHUD(state, host);
      else if (command.effect === SPIRAL_BALLS_INWARD) yield* animationSpiralBallsInward(state, host);
      else if (command.effect === SHOOT_BALLS_UPWARD) yield* animationShootBallsUpward(state, host);
      else if (command.effect === SHOOT_MANY_BALLS_UPWARD) yield* animationShootManyBallsUpward(state, host);
      else if (command.effect === LEAVES_FALLING) yield* animationLeavesFalling(state, host);
      else if (command.effect === PETALS_FALLING) yield* animationPetalsFalling(state, host);
      else if (isPictureEffect(command.effect)) yield* playPictureSpecialEffect(state, host, command.effect);
      else {
        const palette = BG_PALETTES[command.effect];
        if (palette === undefined) throw new BattleUnsupportedState(`special effect $${command.effect.toString(16)} is not ported`);
        host.screen.bgp = palette; // SetAnimationBGPalette -> UpdateCGBPal_BGP; no frames.
      }
      continue;
    }
    state.mem[MOVE_ANIM.wAnimSoundID] = command.sound;
    state.mem[SUBANIM.wSubAnimFrameDelay] = command.delay;
    state.mem[SUBANIM.wWhichBattleAnimTileset] = command.tileset;
    const sub = host.animations.subanimations.find(entry => entry.id === command.subanimation);
    if (!sub) throw new BattleUnsupportedState(`subanimation ${command.subanimation} has no data`);
    setWord(state, SUBANIM.wSubAnimAddrPtr, sub.pointer);
    const saved = host.screen.obp0;
    host.screen.obp0 = state.mem[MOVE_ANIM.wAnimPalette]; // UpdateCGBPal_OBP0 takes no frames.
    yield* loadMoveAnimationTiles(state, host);
    loadSubanimation(state, sub);
    yield* playSubanimation(state, host, sub);
    host.screen.obp0 = saved;
  }
}

function isPictureEffect(effect: number): boolean {
  return PICTURE_SPECIAL_EFFECTS.has(effect);
}

function pictureHost(host: SubanimationHost): PicVariantHost {
  if (!host.pictures) throw new BattleUnsupportedState('picture special effect needs the session picture owner');
  return host.pictures;
}

function* playPictureSpecialEffect(state: BattleState, host: SubanimationHost, effect: number): Program {
  const pictures = pictureHost(host), screen = pictures.screen, tileLists = pictures.tileIdLists;
  switch (effect) {
    case ANIMATION_SLIDE_MON_UP: yield* animationSlideMonUp(state, screen); return;
    case ANIMATION_SLIDE_MON_DOWN: yield* animationSlideMonDown(state, screen, tileLists); return;
    case ANIMATION_FLASH_MON_PIC: yield* animationFlashMonPic(state, pictures); return;
    case ANIMATION_SLIDE_MON_OFF: yield* animationSlideMonOff(state, screen); return;
    case ANIMATION_BLINK_MON: yield* animationBlinkMon(state, screen, tileLists); return;
    case ANIMATION_MOVE_MON_HORIZONTALLY: yield* animationMoveMonHorizontally(state, screen, tileLists); return;
    case ANIMATION_RESET_MON_POSITION: yield* animationResetMonPosition(state, screen, tileLists); return;
    case ANIMATION_HIDE_MON_PIC: animationHideMonPic(state, screen); return;
    case ANIMATION_SQUISH_MON_PIC: yield* animationSquishMonPic(state, screen); return;
    case ANIMATION_BOUND_UP_AND_DOWN: yield* animationBoundUpAndDown(state, screen, tileLists); return;
    case ANIMATION_MINIMIZE_MON: yield* animationMinimizeMon(state, pictures); return;
    case ANIMATION_SLIDE_MON_DOWN_AND_HIDE: yield* animationSlideMonDownAndHide(state, pictures); return;
    case ANIMATION_TRANSFORM_MON: yield* animationTransformMon(state, pictures); return;
    case ANIMATION_SLIDE_MON_HALF_OFF: yield* animationSlideMonHalfOff(state, screen); return;
    case ANIMATION_FLASH_ENEMY_MON_PIC:
      yield* callWithTurnFlipped(state, () => animationFlashMonPic(state, pictures)); return;
    case ANIMATION_HIDE_ENEMY_MON_PIC:
      textBgTransfer.enabled = false;
      try { yield* callWithTurnFlipped(state, function* () { animationHideMonPic(state, screen); }); }
      finally { textBgTransfer.enabled = true; }
      yield* delayFrames(3); return;
    case ANIMATION_BLINK_ENEMY_MON:
      yield* callWithTurnFlipped(state, () => animationBlinkMon(state, screen, tileLists)); return;
    case ANIMATION_SHOW_MON_PIC: yield* animationShowMonPic(state, screen, tileLists); return;
    case ANIMATION_SHOW_ENEMY_MON_PIC:
      yield* callWithTurnFlipped(state, () => animationShowMonPic(state, screen, tileLists)); return;
    case ANIMATION_SLIDE_ENEMY_MON_OFF: yield* animationSlideEnemyMonOff(state, screen); return;
    case ANIMATION_SHAKE_BACK_AND_FORTH: yield* animationShakeBackAndForth(state, screen, tileLists); return;
    case ANIMATION_SUBSTITUTE: yield* animationSubstitute(state, pictures); return;
    default: throw new BattleUnsupportedState(`picture special effect $${effect.toString(16)} has no routine`);
  }
}

/** LoadMoveAnimationTiles (375-392): CopyVideoData to vSprites tile $31; the tiles stay afterwards. */
export function* loadMoveAnimationTiles(state: BattleState, host: SubanimationHost): Program {
  const which = state.mem[SUBANIM.wWhichBattleAnimTileset];
  const tileset = host.animations.tilesets.find(entry => entry.id === which);
  if (!tileset) throw new BattleUnsupportedState(`move animation tileset ${which} has no data`);
  state.mem[SUBANIM.wTempTilesetNumTiles] = tileset.tiles;
  const atlas = host.renderTiles.sprites;
  const source = which === 1 ? host.moveAnimationTiles1 : host.moveAnimationTiles;
  if (!source) throw new BattleUnsupportedState('move animation tileset 1 image is not bound');
  const across = atlas.width >>> 3, sourceAcross = source.width >>> 3;
  if (atlas.width * atlas.height < (BASE_TILE + tileset.tiles) * 64 || source.width * source.height < tileset.tiles * 64)
    throw new BattleUnsupportedState('move animation sprite atlas');
  let data: ArrayLike<number> = atlas.data;
  for (const _ of host.screen.copyVideoData(tileset.tiles, index => {
    const tile = BASE_TILE + index;
    const copy = new Uint8ClampedArray(data); // copy-on-write: an atlas, once published, never changes
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (let c = 0; c < 4; c++) {
      const from = ((Math.floor(index / sourceAcross) * 8 + y) * source.width + (index % sourceAcross) * 8 + x) * 4 + c;
      const to = ((Math.floor(tile / across) * 8 + y) * atlas.width + (tile % across) * 8 + x) * 4 + c;
      copy[to] = source.data[from];
    }
    // Publish each tile as VBlank lands it (8 per frame): the renderer caches decoded tiles by image identity.
    data = copy;
    host.renderTiles.sprites = { width: atlas.width, height: atlas.height, data: copy };
  })) { void _; yield 'serviced'; }
}

/** LoadSubanimation (295-372), including GetSubanimationTransform1/2 and the reverse start. */
export function loadSubanimation(state: BattleState, sub: Subanimation): void {
  if (word(state, SUBANIM.wSubAnimAddrPtr) !== sub.pointer) throw new BattleUnsupportedState('wSubAnimAddrPtr mismatch');
  const count = sub.entries.length;
  state.mem[SUBANIM.wSubAnimCounter] = count;
  const enemyTurn = state.hWhoseTurn !== 0;
  const transform = sub.type === SUBANIMTYPE.ENEMY
    ? (enemyTurn ? SUBANIMTYPE.NORMAL : SUBANIMTYPE.HFLIP)
    : (enemyTurn ? sub.type : SUBANIMTYPE.NORMAL);
  state.mem[SUBANIM.wSubAnimTransform] = transform;
  let offset = 0;
  if (transform === SUBANIMTYPE.REVERSE) {
    // `dec a` then a do-while: one entry runs the loop 256 times.
    let a = (count - 1) & 0xff;
    do { offset += 3; a = (a - 1) & 0xff; } while (a !== 0);
  }
  setWord(state, SUBANIM.wSubAnimSubEntryAddr, (sub.address + 1 + offset) & 0xffff);
}

/** PlaySubanimation (619-683). */
export function* playSubanimation(state: BattleState, host: SubanimationHost, sub: Subanimation): Program {
  const sound = state.mem[MOVE_ANIM.wAnimSoundID];
  if (sound !== NO_SOUND) host.audio.play(getMoveSound(state, host, sound));
  state.mem[SUBANIM.wFBDestAddr] = SHADOW_OAM >> 8; state.mem[SUBANIM.wFBDestAddr + 1] = SHADOW_OAM & 0xff;
  for (;;) {
    const at = word(state, SUBANIM.wSubAnimSubEntryAddr) - (sub.address + 1);
    if (at % 3 !== 0 || at < 0 || at / 3 >= sub.entries.length) throw new BattleUnsupportedState('subentry outside its data');
    const entry = sub.entries[at / 3];
    const block = host.animations.frameBlocks.find(fb => fb.id === entry.frameBlock);
    const base = host.animations.baseCoords.find(bc => bc.id === entry.baseCoord);
    if (!block || !base) throw new BattleUnsupportedState('frame block or base coordinate has no data');
    state.mem[SUBANIM.wBaseCoordY] = base.y;
    state.mem[SUBANIM.wBaseCoordX] = base.x;
    state.mem[SUBANIM.wFBMode] = entry.mode;
    yield* drawFrameBlock(state, host.screen, block);
    yield* doSpecialEffectByAnimationId(state, host);
    const counter = (state.mem[SUBANIM.wSubAnimCounter] - 1) & 0xff;
    state.mem[SUBANIM.wSubAnimCounter] = counter;
    if (counter === 0) return;
    const step = state.mem[SUBANIM.wSubAnimTransform] === SUBANIMTYPE.REVERSE ? -3 : 3;
    setWord(state, SUBANIM.wSubAnimSubEntryAddr, (word(state, SUBANIM.wSubAnimSubEntryAddr) + step) & 0xffff);
  }
}

/** pret home/clear_sprites.asm:1-9. */
function clearSprites(screen: BattleScreen): void {
  for (let slot = 0; slot < 40; slot++) screen.setOam(slot, { y: 0, x: 0, tile: 0, attributes: 0 });
}

/** DrawFrameBlock (3-188): all four transforms and modes 00-04. */
export function* drawFrameBlock(state: BattleState, screen: BattleScreen, block: FrameBlock): Program {
  const m = state.mem;
  m[SUBANIM.wNumFBTiles] = block.tiles.length;
  let dest = m[SUBANIM.wFBDestAddr] << 8 | m[SUBANIM.wFBDestAddr + 1];
  m[SUBANIM.wFBTileCounter] = 0;
  const baseY = m[SUBANIM.wBaseCoordY], baseX = m[SUBANIM.wBaseCoordX];
  for (const tile of block.tiles) {
    m[SUBANIM.wFBTileCounter] = (m[SUBANIM.wFBTileCounter] + 1) & 0xff;
    m[SUBANIM.wBattleObjPalID] = 2;
    const transform = m[SUBANIM.wSubAnimTransform];
    let y: number, x: number, flags: number;
    if (transform === SUBANIMTYPE.HVFLIP) {
      y = (136 - ((baseY + tile.y) & 0xff)) & 0xff;
      x = (168 - ((baseX + tile.x) & 0xff)) & 0xff;
      flags = tile.flags === 0 ? OAM_YFLIP | OAM_XFLIP : tile.flags === OAM_XFLIP ? OAM_YFLIP
        : tile.flags === OAM_YFLIP ? OAM_XFLIP : 0;
    } else if (transform === SUBANIMTYPE.HFLIP) {
      y = (baseY + tile.y + 40) & 0xff;
      x = (168 - ((baseX + tile.x) & 0xff)) & 0xff;
      flags = tile.flags ^ OAM_XFLIP;
    } else if (transform === SUBANIMTYPE.COORDFLIP) {
      y = (((136 - baseY) & 0xff) + tile.y) & 0xff;
      x = (((168 - baseX) & 0xff) + tile.x) & 0xff;
      flags = tile.flags;
    } else {
      y = (baseY + tile.y) & 0xff;
      x = (baseX + tile.x) & 0xff;
      flags = tile.flags;
    }
    if (x >= 88) m[SUBANIM.wBattleObjPalID] = (m[SUBANIM.wBattleObjPalID] + 1) & 0xff;
    const index = (dest - SHADOW_OAM) / 4;
    if (!Number.isInteger(index) || index < 0 || index >= 40) throw new BattleUnsupportedState('frame block past shadow OAM');
    screen.setOam(index, { y, x, tile: (tile.tile + BASE_TILE) & 0xff, attributes: m[SUBANIM.wBattleObjPalID] | flags });
    dest += 4;
  }
  const mode = m[SUBANIM.wFBMode];
  const advance = () => { m[SUBANIM.wFBDestAddr + 1] = dest & 0xff; m[SUBANIM.wFBDestAddr] = dest >> 8; };
  if (mode === 2) { advance(); return; }
  yield* delayFrames(m[SUBANIM.wSubAnimFrameDelay]);
  if (mode === 3) { advance(); return; }
  if (mode === 4) return;
  if (state.wAnimationID !== GROWL) { yield* delayFrames(1); clearSprites(screen); } // AnimationCleanOAM
  m[SUBANIM.wFBDestAddr] = SHADOW_OAM >> 8; m[SUBANIM.wFBDestAddr + 1] = SHADOW_OAM & 0xff;
}

/** DoSpecialEffectByAnimationId (700-718): IsInArray over the table, then the ID's routine. An ID the table lacks has
 *  none; a listed attack ID whose routine isn't ported throws (#94). */
function* doSpecialEffectByAnimationId(state: BattleState, host: SubanimationHost): Program {
  const id = state.wAnimationID;
  if (!SPECIAL_EFFECT_IDS.includes(id)) return;
  if (id === TRADE_DROP || id === TRADE_SHAKE || id === TRADE_TILT) {
    if (!host.trade) throw new BattleUnsupportedState('the trade sub-animation port is not bound');
    if (id === TRADE_DROP) { tradeHidePokemon(state, host.screen); return; }
    if (id === TRADE_SHAKE) { yield* tradeShakePokeball(state, host); return; }
    yield* tradeJumpPokeball(state, host);
    return;
  }
  if (id === POOF_ANIM) { doPoofSpecialEffects(state, host); return; }
  if (id === TOSS_ANIM || id === GREATTOSS_ANIM || id === ULTRATOSS_ANIM) { doBallTossSpecialEffects(state, host); return; }
  if (id === SHAKE_ANIM) { yield* doBallShakeSpecialEffects(state, host); return; }
  const counter = state.mem[SUBANIM.wSubAnimCounter];
  if (FLASH_EVERY_BLOCK.has(id)) { yield* animationFlashScreen(host.screen); return; }
  if (FLASH_EVERY_FOUR.has(id)) {
    if ((counter & 3) === 0) yield* animationFlashScreen(host.screen);
    return;
  }
  if (id === FLASH_EVERY_EIGHT) {
    if ((counter & 7) === 0) yield* animationFlashScreen(host.screen);
    return;
  }
  if (id === BLIZZARD) {
    if ([13, 9, 5, 1].includes(counter)) yield* animationFlashScreen(host.screen);
    return;
  }
  if (EXPLOSIONS.has(id)) {
    if (counter === 1) animationHideMonPic(state, host.screen);
    else if ((counter & 3) === 0) yield* animationFlashScreen(host.screen);
    return;
  }
  if (id === ROCK_SLIDE) {
    if (counter >= 12) return;
    if (counter >= 8) {
      yield* shakeHorizontallyFast(state, host.screen, 1);
      yield* shakeVertically(state, host.screen, 1);
    } else if (counter === 1) yield* animationFlashScreen(host.screen);
    return;
  }
  if (id === GROWL) {
    for (let slot = 0; slot < 4; slot++) host.screen.setOam(slot + 4, host.screen.shadowOam(slot));
    if (((counter - 1) & 0xff) === 0) { yield* delayFrames(1); clearSprites(host.screen); }
    return;
  }
  if (id === TAIL_WHIP) return;
  throw new BattleUnsupportedState(`AnimationIdSpecialEffects row $${id.toString(16)} has no routine`);
}

/** GetMoveSound (animations.asm:2361-2413). The command byte is a raw MoveSoundTable row index. */
export function getMoveSound(state: BattleState, host: SubanimationHost, index: number): BattleSfx {
  const row = host.moveSoundRows?.[index];
  if (!row || row.index !== index) throw new BattleUnsupportedState(`MoveSoundTable row ${index} is not bound`);
  const frequency = host.audio.frequencyModifier, tempo = host.audio.tempoModifier;
  if (frequency === undefined || tempo === undefined)
    throw new BattleUnsupportedState('move animation sound modifiers are not bound');
  let id = row.sound;
  const cryMove = state.wAnimationID === GROWL || state.wAnimationID === ROAR;
  if (cryMove) {
    id = getCryData(state.hWhoseTurn === 0 ? state.wBattleMonSpecies : state.wEnemyMonSpecies);
    // GetCryData writes the shared audio modifier bytes before GetMoveSound adds the row.
    host.audio.frequencyModifier = (sfxModifierState.frequency + row.pitch) & 0xff;
    host.audio.tempoModifier = (sfxModifierState.tempo + row.tempo) & 0xff;
  } else {
    host.audio.frequencyModifier = row.pitch;
    host.audio.tempoModifier = row.tempo;
  }
  const mapped = cryMove ? host.cries?.get(id) : MOVE_SFX_FILES[id] ? host.moveSounds?.get(id) : undefined;
  if (!mapped)
    throw new BattleUnsupportedState(`move animation sound ${cryMove ? 'cry' : 'SFX'} $${id.toString(16)} is not bound`);
  return mapped;
}

/** AnimationFlashScreen (animations.asm:1080-1097), including each UpdateCGBPal_BGP write. */
function* animationFlashScreen(screen: BattleScreen): Program {
  const saved = screen.bgp;
  screen.bgp = 0x1b;
  yield* delayFrames(2);
  screen.bgp = 0;
  yield* delayFrames(2);
  screen.bgp = saved;
}

/** AnimationFlashScreenLong (animations.asm:1007-1078). Each packed table byte is written once per cycle. */
function* animationFlashScreenLong(state: BattleState, screen: BattleScreen, table: readonly number[]): Program {
  const terminator = table.indexOf(1);
  if (terminator < 0) throw new BattleUnsupportedState('FlashScreenLongSGB has no $01 terminator');
  state.mem[SUBANIM.wFlashScreenLongCounter] = 3;
  for (let cycle = 0; cycle < 3; cycle++) {
    const counter = state.mem[SUBANIM.wFlashScreenLongCounter];
    for (let index = 0; index < terminator; index++) {
      screen.bgp = table[index]; // ld [hli]; ldh [rBGP], a; call UpdateCGBPal_BGP
      yield* delayFrames(counter === 3 ? 2 : 1);
    }
    state.mem[SUBANIM.wFlashScreenLongCounter] = (counter - 1) & 0xff;
  }
}

/** AnimationWaterDropletsEverywhere (animations.asm:1158-1183). */
function* animationWaterDropletsEverywhere(state: BattleState, host: SubanimationHost): Program {
  state.mem[SUBANIM.wWhichBattleAnimTileset] = 0;
  yield* loadMoveAnimationTiles(state, host); // tileset 0: 79 tiles, 10 CopyVideoData frames
  state.mem[SUBANIM.wBaseCoordX] = 0xf0;
  state.mem[SUBANIM.wDropletTile] = 0x71; // aliases and overwrites wWhichBattleAnimTileset
  for (let pass = 0; pass < 32; pass++) {
    state.mem[SUBANIM.wBaseCoordY] = 16;
    state.mem[SUBANIM.wFlashScreenLongCounter] = 0; // same byte as wUnusedWaterDropletsByte
    yield* animationWaterDroplets(state, host.screen);
    state.mem[SUBANIM.wBaseCoordY] = 24;
    state.mem[SUBANIM.wFlashScreenLongCounter] = 32;
    yield* animationWaterDroplets(state, host.screen);
  }
}

/** _AnimationWaterDroplets (animations.asm:1185-1223), exported so its OAM bound can be tested directly. */
export function* animationWaterDroplets(state: BattleState, screen: BattleScreen): Program {
  let slot = 0;
  for (;;) {
    if (slot >= 40) throw new BattleUnsupportedState('water droplets exceed shadow OAM slot 39');
    const y = state.mem[SUBANIM.wBaseCoordY];
    const x = (state.mem[SUBANIM.wBaseCoordX] + 27) & 0xff;
    let palette = 1;
    if (y >= 40) palette++;
    state.mem[SUBANIM.wBaseCoordX] = x;
    if (x >= 88) palette = (palette + 2) & 3;
    screen.setOam(slot, { y, x, tile: state.mem[SUBANIM.wDropletTile], attributes: palette });
    slot++;
    if (x >= 144) {
      state.mem[SUBANIM.wBaseCoordX] = (x - 168) & 0xff;
      const nextY = (y + 16) & 0xff;
      state.mem[SUBANIM.wBaseCoordY] = nextY;
      if (nextY >= 112) break;
    }
  }
  // AnimationCleanOAM is DelayFrame + ClearSprites, followed by the routine's DelayFrame.
  yield* delayFrames(1);
  clearSprites(screen);
  yield* delayFrames(1);
}

// engine/battle/animations.asm:1553-1618, 1703-1806, 2231-2250, 2472-2652.
// These are the source's live aliases, not extra animation state:
// D089 = wSpiralBallsBaseY = wNumShootingBalls = wFallingObjectMovementByte;
// D08A = wSpiralBallsBaseX = wNumFallingObjects = wSubAnimTransform;
// CD3D = wSavedY = wFallingObjectsMovementData = wTempSCX.
const W_OBJECT_BASE_Y_OR_COUNT = 0xd089, W_OBJECT_BASE_X_OR_COUNT = 0xd08a;
const W_OBJECT_MOVEMENT_DATA_OR_SAVED_Y = 0xcd3d;

/** InitMultipleObjectsOAM: LoadMoveAnimationTiles, then B/ C sequential Y entries with X zero. */
function* initMultipleObjectsOam(state: BattleState, host: SubanimationHost, tileset: number, count: number, tile: number): Program {
  const { screen } = host;
  state.mem[SUBANIM.wWhichBattleAnimTileset] = tileset;
  yield* loadMoveAnimationTiles(state, host);
  state.mem[SUBANIM.wBaseCoordX] = 0;
  let e = 0;
  for (let slot = 0; slot < count; slot++)
    e = battleAnimWriteOamEntry(state, screen, slot, e, tile);
}

/** The spiral ORs its palette into the old attribute's high nibble (not the falling-object palette rule). */
export function writeSpiralBallOamEntry(screen: BattleScreen, slot: number, baseY: number, baseX: number,
  deltaY: number, deltaX: number): void {
  const old = screen.shadowOam(slot), x = (baseX + deltaX) & 0xff;
  const palette = x >= 88 ? 3 : 2;
  screen.setOam(slot, { ...old, y: (baseY + deltaY) & 0xff, x,
    attributes: (old.attributes & 0xf0) | palette });
}

function* animationSpiralBallsInward(state: BattleState, host: SubanimationHost): Program {
  const enemyTurn = state.hWhoseTurn !== 0;
  state.mem[W_OBJECT_BASE_Y_OR_COUNT] = enemyTurn ? 0xd8 : 0;
  state.mem[W_OBJECT_BASE_X_OR_COUNT] = enemyTurn ? 80 : 0;
  yield* initMultipleObjectsOam(state, host, 0, 3, 0x7a);

  const coordinates = host.animations.tables.spiralBallCoordinates;
  let foundEnd = false;
  for (let start = 0; start < coordinates.length; start += 2) {
    for (let slot = 0; slot < 3; slot++) {
      const at = start + slot * 2, deltaY = coordinates[at];
      if (deltaY === 0xff) { foundEnd = true; break; }
      const deltaX = coordinates[at + 1];
      if (deltaX === undefined) throw new BattleUnsupportedState('SpiralBallAnimationCoordinates has an incomplete pair');
      writeSpiralBallOamEntry(host.screen, slot, state.mem[W_OBJECT_BASE_Y_OR_COUNT],
        state.mem[W_OBJECT_BASE_X_OR_COUNT], deltaY, deltaX);
    }
    if (foundEnd) break;
    yield* delayFrames(5);
  }
  if (!foundEnd) throw new BattleUnsupportedState('SpiralBallAnimationCoordinates has no $FF terminator');
  yield* animationCleanOam(host.screen);
  yield* animationFlashScreen(host.screen);
}

/** _AnimationShootBallsUpward: each call reloads tileset 0 and leaves counted-off balls moving above Y=0. */
function* animationShootBallsUpwardPillar(state: BattleState, host: SubanimationHost, count: number, delay: number): Program {
  const { screen } = host;
  state.mem[SUBANIM.wWhichBattleAnimTileset] = 0;
  yield* loadMoveAnimationTiles(state, host);
  let e = state.mem[SUBANIM.wBaseCoordY];
  for (let slot = 0; slot < count; slot++) e = battleAnimWriteOamEntry(state, screen, slot, e, 0x7a);
  yield* delayFrames(1);

  state.mem[W_OBJECT_BASE_Y_OR_COUNT] = count;
  let remaining = count;
  const top = (state.mem[SUBANIM.wBaseCoordY] + 8) & 0xff;
  while (remaining !== 0) {
    for (let slot = 0; slot < count; slot++) {
      const old = screen.shadowOam(slot);
      if (old.y === top) {
        screen.setOam(slot, { ...old, y: 0 });
        remaining--;
        state.mem[W_OBJECT_BASE_Y_OR_COUNT] = remaining;
      } else screen.setOam(slot, { ...old, y: (old.y - 4) & 0xff });
    }
    yield* delayFrames(delay);
  }
}

function* animationCleanOam(screen: BattleScreen): Program {
  yield* delayFrames(1); // AnimationCleanOAM calls DelayFrame before ClearSprites.
  clearSprites(screen);
}

function* animationShootBallsUpward(state: BattleState, host: SubanimationHost): Program {
  const enemyTurn = state.hWhoseTurn !== 0;
  state.mem[SUBANIM.wBaseCoordY] = enemyTurn ? 0 : 6 * 8;
  state.mem[SUBANIM.wBaseCoordX] = enemyTurn ? 16 * 8 : 5 * 8;
  yield* animationShootBallsUpwardPillar(state, host, 5, 1);
  yield* animationCleanOam(host.screen);
}

function* animationShootManyBallsUpward(state: BattleState, host: SubanimationHost): Program {
  const enemyTurn = state.hWhoseTurn !== 0;
  const coordinates = enemyTurn ? host.animations.tables.upwardBallsXEnemyTurn
    : host.animations.tables.upwardBallsXPlayerTurn;
  state.mem[W_OBJECT_MOVEMENT_DATA_OR_SAVED_Y] = enemyTurn ? 0x28 : 0x50;
  let foundEnd = false;
  for (const x of coordinates) {
    if (x === 0xff) { foundEnd = true; break; }
    state.mem[SUBANIM.wBaseCoordY] = state.mem[W_OBJECT_MOVEMENT_DATA_OR_SAVED_Y];
    state.mem[SUBANIM.wBaseCoordX] = x;
    yield* animationShootBallsUpwardPillar(state, host, 4, 1);
  }
  if (!foundEnd) throw new BattleUnsupportedState('UpwardBallsAnimXCoordinates has no $FF terminator');
  yield* animationCleanOam(host.screen);
}

/** FallingObjects_UpdateOAMEntry: independent palette wrap, directional XFLIP, and Y>=112 clamp. */
export function updateFallingObjectOamEntry(state: BattleState, screen: BattleScreen, slot: number,
  deltaXs: readonly number[]): void {
  const movement = state.mem[W_OBJECT_BASE_Y_OR_COUNT], index = movement & 0x7f, dx = deltaXs[index];
  if (dx === undefined) throw new BattleUnsupportedState(`FallingObjects_DeltaXs has no ROM byte at index ${index}`);
  const old = screen.shadowOam(slot);
  let y = (old.y + 2) & 0xff;
  if (y >= 112) y = 160;
  let palette = 1;
  if (y >= 40) palette++;
  const movingLeft = (movement & 0x80) !== 0;
  const x = movingLeft ? (old.x - dx) & 0xff : (old.x + dx) & 0xff;
  if (x >= 88) palette = (palette + 2) & 3;
  state.mem[SUBANIM.wBattleObjPalID] = palette;
  screen.setOam(slot, { ...old, y, x, attributes: palette | (movingLeft ? OAM_XFLIP : 0) });
}

function updateFallingObjectMovementByte(value: number): number {
  const incremented = (value + 1) & 0xff;
  if ((incremented & 0x7f) !== 9) return incremented;
  return (incremented & 0x80) ^ 0x80;
}

function* animationFallingObjects(state: BattleState, host: SubanimationHost, tile: number): Program {
  const { screen, animations } = host;
  const count = state.mem[W_OBJECT_BASE_X_OR_COUNT];
  if (count > animations.tables.fallingObjectsInitialXCoords.length ||
      count > animations.tables.fallingObjectsInitialMovementData.length)
    throw new BattleUnsupportedState('FallingObjects initial tables are shorter than wNumFallingObjects');
  yield* initMultipleObjectsOam(state, host, 1, count, tile);
  for (let slot = 0; slot < count; slot++) {
    const old = screen.shadowOam(slot), x = animations.tables.fallingObjectsInitialXCoords[slot];
    if (x === undefined) throw new BattleUnsupportedState(`FallingObjects_InitialXCoords has no entry ${slot}`);
    screen.setOam(slot, { ...old, x });
    const movement = animations.tables.fallingObjectsInitialMovementData[slot];
    if (movement === undefined) throw new BattleUnsupportedState(`FallingObjects_InitialMovementData has no entry ${slot}`);
    state.mem[W_OBJECT_MOVEMENT_DATA_OR_SAVED_Y + slot] = movement;
  }
  screen.setOam(0, { ...screen.shadowOam(0), y: 0 });

  for (;;) {
    for (let slot = 0; slot < count; slot++) {
      const movementAt = W_OBJECT_MOVEMENT_DATA_OR_SAVED_Y + slot;
      state.mem[W_OBJECT_BASE_Y_OR_COUNT] = updateFallingObjectMovementByte(state.mem[movementAt]);
      updateFallingObjectOamEntry(state, screen, slot, animations.tables.fallingObjectsDeltaXs);
      state.mem[movementAt] = state.mem[W_OBJECT_BASE_Y_OR_COUNT];
    }
    yield* delayFrames(3); // Delay3 is inside the 52-pass falling loop.
    if (screen.shadowOam(0).y === 104) return;
  }
}

function* animationLeavesFalling(state: BattleState, host: SubanimationHost): Program {
  host.screen.obp0 = state.mem[MOVE_ANIM.wAnimPalette]; // UpdateCGBPal_OBP0 is register-only.
  state.mem[W_OBJECT_BASE_X_OR_COUNT] = 3;
  yield* animationFallingObjects(state, host, 0x37);
}

function* animationPetalsFalling(state: BattleState, host: SubanimationHost): Program {
  state.mem[W_OBJECT_BASE_X_OR_COUNT] = 20;
  yield* animationFallingObjects(state, host, 0x71);
  clearSprites(host.screen); // ClearSprites has no frame; the last shown OAM remains until the next DMA.
}

/** TailWhipAnimationUnused (animations.asm:976-982); no committed attack animation calls it. */
export function* tailWhipAnimationUnused(state: BattleState): Program {
  state.mem[SUBANIM.wSubAnimCounter] = 1;
  yield* delayFrames(20);
}

/** TradeHidePokemon (884-890) -> ClearMonPicFromTileMap (2264-2277). */
function tradeHidePokemon(state: BattleState, screen: BattleScreen): void {
  if (state.mem[SUBANIM.wSubAnimCounter] !== 6) return;
  for (let y = 2; y < 9; y++) for (let x = 7; x < 14; x++) screen.put(x, y, ' ');
}

/** BallMoveDistances1/2 add the same signed byte to the four shadow-OAM Y fields. */
function tradeMoveBall(screen: BattleScreen, distance: number): void {
  for (let slot = 0; slot < 4; slot++) {
    const entry = screen.shadowOam(slot);
    screen.setOam(slot, { ...entry, y: (entry.y + distance) & 0xff });
  }
}

/** TradeShakePokeball (892-922): the last subentry alone jumps and cleans. */
function* tradeShakePokeball(state: BattleState, host: SubanimationHost): Program {
  if (state.mem[SUBANIM.wSubAnimCounter] !== 1) return;
  for (const distance of [-12, -12, -8]) {
    tradeMoveBall(host.screen, distance);
    yield* delayFrames(3);
  }
  // AnimationCleanOAM waits one more frame before clearing shadow OAM.
  yield* delayFrames(1);
  clearSprites(host.screen);
  host.audio.play(host.trade!.machine);
}

/** TradeJumpPokeball (926-959): one full travel on each call, then ClearScreen/Delay3. */
function* tradeJumpPokeball(state: BattleState, host: SubanimationHost): Program {
  const distances = [11, 12, -12, -7, 7, 12, -8, 8];
  for (let index = 0; index < distances.length; index++) {
    tradeMoveBall(host.screen, distances[index]);
    if (distances[index + 1] === 12 || index === distances.length - 1) host.audio.play(host.trade!.swap);
    yield* delayFrames(5);
    state.mem[INTRO_SCROLL.hSCX] = (state.mem[INTRO_SCROLL.hSCX] - 8) & 0xff;
  }
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) host.screen.put(x, y, ' ');
  yield* delayFrames(3);
}

/** DoPoofSpecialEffects (813-818): the sound after the poof's second frame block. */
function doPoofSpecialEffects(state: BattleState, host: SubanimationHost): void {
  if (state.mem[SUBANIM.wSubAnimCounter] === 5) host.audio.play(host.ballPoof);
}

function ballSounds(host: SubanimationHost): { toss: BattleSfx; tink: BattleSfx } {
  if (!host.ball) throw new BattleUnsupportedState('the ball sub-animation sounds are not bound');
  return host.ball;
}

/** DoBallTossSpecialEffects (724-777): the Master/Ultra Ball flash, the toss sound, the trainer battle's shorter toss. */
function doBallTossSpecialEffects(state: BattleState, host: SubanimationHost): void {
  const m = state.mem, sounds = ballSounds(host);
  // cp ULTRA_BALL + 1: a Master or Ultra Ball complements OBP0 colours 1 and 2. UpdateCGBPal_OBP0 takes no frames.
  if (m[I.wCurItem] < GREAT_BALL) host.screen.obp0 ^= 0x3c;
  if (m[SUBANIM.wSubAnimCounter] === 11) host.audio.play(sounds.toss);
  if (state.wIsInBattle === TRAINER_BATTLE) {
    if (m[SUBANIM.wSubAnimCounter] === 3) m[SUBANIM.wSubAnimCounter] = 2; // one frame block shorter
    return;
  }
  if (m[I.wPokeBallAnimData] !== GHOST_ANIM_DATA) return;
  const counter = m[SUBANIM.wSubAnimCounter];
  if (counter !== 3 && counter !== 2 && counter !== 1) return;
  for (let y = 0; y < 7; y++) {
    for (let x = 17; x >= 11; x--) host.screen.put(x + 1, y, host.screen.at(x, y) ?? ' ');
  }
  host.audio.writeSweep?.(0x08); // rAUD1SWEEP off. The 16-frame toss sound has already ended by now.
}

/** DoBallShakeSpecialEffects (779-811): the tink and 40 frames at each shake's start; restart while shakes remain. */
function* doBallShakeSpecialEffects(state: BattleState, host: SubanimationHost): Program {
  const m = state.mem, sounds = ballSounds(host);
  if (m[SUBANIM.wSubAnimCounter] === 4) {
    host.audio.play(sounds.tink);
    yield* delayFrames(40);
  }
  if (((m[SUBANIM.wSubAnimCounter] - 1) & 0xff) !== 0) return;
  m[I.wNumShakes] = (m[I.wNumShakes] - 1) & 0xff;
  if (m[I.wNumShakes] === 0) return;
  // 4 subentries of 3 bytes back, and 5: the subentry count plus one, decremented by PlaySubanimation.
  setWord(state, SUBANIM.wSubAnimSubEntryAddr, (word(state, SUBANIM.wSubAnimSubEntryAddr) - 4 * 3) & 0xffff);
  m[SUBANIM.wSubAnimCounter] = 5;
}

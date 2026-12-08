// Checkpoint-01a: the complete attack-animation data from pret's bank-$1E tables.
// The runtime gate stays limited to the ten animations already played by the engine.
import { BinaryReader } from '../binary_reader';
import {
  ANIMATION_ID_SPECIAL_EFFECTS, ANIMATION_ID_SPECIAL_EFFECTS_LD, ANIMATION_MINIMIZE_MON, ATTACK_ANIMATION_POINTERS, ATTACK_ANIMATION_POINTERS_LD,
  BG_MAP_ATTRIBUTES_BATTLE, BG_MAP_ATTRIBUTES_POINTERS, BG_MAP_ATTRIBUTES_POINTERS_LD, BG_MAP_ATTRIBUTES_SHAKE_ENEMY_HUD,
  FALLING_OBJECTS_DELTA_XS, FALLING_OBJECTS_DELTA_XS_LD, FALLING_OBJECTS_INITIAL_MOVEMENT_DATA,
  FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD, FALLING_OBJECTS_INITIAL_X_COORDS, FALLING_OBJECTS_INITIAL_X_COORDS_LD,
  FLASH_SCREEN_LONG_MONOCHROME, FLASH_SCREEN_LONG_MONOCHROME_LD, FLASH_SCREEN_LONG_SGB, FLASH_SCREEN_LONG_SGB_LD,
  FRAME_BLOCK_BASE_COORDS, FRAME_BLOCK_BASE_COORDS_LD, FRAME_BLOCK_POINTERS, FRAME_BLOCK_POINTERS_LD,
  GET_TILE_ID_LIST_LD, MON_TILES, SLIDE_DOWN_MON_TILES_7X3, SLIDE_DOWN_MON_TILES_7X5, TILE_ID_LIST_POINTER_TABLE,
  MOVE_ANIMATION_TILES_POINTERS, MOVE_ANIMATION_TILES_POINTERS_LD, MOVE_ANIM_TILES_0, MOVE_ANIM_TILES_1,
  MINIMIZED_MON_SPRITE, NUM_MOVES, SPECIAL_EFFECT_POINTERS, SPECIAL_EFFECT_POINTERS_LD, SPIRAL_BALL_COORDINATES,
  SPIRAL_BALL_COORDINATES_LD, SUBANIMATION_POINTERS, SUBANIMATION_POINTERS_LD,
  UPWARD_BALLS_X_ENEMY_TURN, UPWARD_BALLS_X_ENEMY_TURN_LD, UPWARD_BALLS_X_PLAYER_TURN,
  UPWARD_BALLS_X_PLAYER_TURN_LD, WAVY_SCREEN_LINE_OFFSETS, WAVY_SCREEN_LINE_OFFSETS_LD, symToOffset,
} from '../rom_offsets';
import { readMoveNames } from './text';

/** Source constants in constants/move_constants.asm. The first NUM_MOVES names come from readMoveNames(). */
const NON_MOVE_ANIMATION_NAMES = [
  'SHOWPIC_ANIM', 'STATUS_AFFECTED_ANIM', 'ANIM_A8', 'ENEMY_HUD_SHAKE_ANIM',
  'TRADE_BALL_DROP_ANIM', 'TRADE_BALL_SHAKE_ANIM', 'TRADE_BALL_TILT_ANIM', 'TRADE_BALL_POOF_ANIM',
  'XSTATITEM_ANIM', 'XSTATITEM_DUPLICATE_ANIM', 'SHRINKING_SQUARE_ANIM', 'ANIM_B1', 'ANIM_B2', 'ANIM_B3',
  'ANIM_B4', 'ANIM_B5', 'ANIM_B6', 'ANIM_B7', 'ANIM_B8', 'ANIM_B9', 'BURN_PSN_ANIM', 'ANIM_BB',
  'SLP_PLAYER_ANIM', 'SLP_ANIM', 'CONF_PLAYER_ANIM', 'CONF_ANIM', 'SLIDE_DOWN_ANIM', 'TOSS_ANIM',
  'SHAKE_ANIM', 'POOF_ANIM', 'BLOCKBALL_ANIM', 'GREATTOSS_ANIM', 'ULTRATOSS_ANIM', 'SHAKE_SCREEN_ANIM',
  'HIDEPIC_ANIM', 'ROCK_ANIM', 'BAIT_ANIM',
] as const;

/** Counts from constants/move_animation_constants.asm and move_constants.asm; source-parse tests pin them. */
export const NUM_ATTACK_ANIMS = 202;
export const NUM_SUBANIMS = 86;
export const NUM_FRAMEBLOCKS = 122;
export const NUM_BASECOORDS = 177;
// The ROM table has 9 declared deltas; Petal Dance indexes through byte 61, so keep its ROM overrun.
const FALLING_OBJECTS_DELTA_XS_BYTES = 128;

const FIRST_SE_ID = 0xd8; // FIRST_SE_ID after const_skip $18 from $C0
const NO_SOUND = 0xff; // NO_MOVE - 1
const MAX_SUBANIMTYPE = 5; // SUBANIMTYPE_NORMAL ... SUBANIMTYPE_ENEMY
const MAX_FRAMEBLOCKMODE = 4; // FRAMEBLOCKMODE_00 ... FRAMEBLOCKMODE_04
const MAX_COMMANDS = 16;
const MAX_FRAMEBLOCK_TILES = 40; // hardware OAM entry count
const ANIM_BANK = 0x1e;

export type BattleAnimationCommand =
  | { kind: 'subanimation'; tileset: number; delay: number; sound: number; subanimation: number }
  | { kind: 'specialEffect'; effect: number; sound: number };
export interface BattleAnimation { id: number; name: string; address: number; commands: BattleAnimationCommand[] }
export interface SubanimationEntry { frameBlock: number; baseCoord: number; mode: number }
/** The header is (type << 5) | entry count; pointer/address are CPU addresses in bank $1E. */
export interface Subanimation { id: number; pointer: number; address: number; type: number; entries: SubanimationEntry[] }
/** OAM entry in DrawFrameBlock order: Y offset, X offset, tile (before + $31), flags. */
export interface FrameBlockTile { y: number; x: number; tile: number; flags: number }
export interface FrameBlock { id: number; tiles: FrameBlockTile[] }
export interface BaseCoord { id: number; y: number; x: number }
export interface MoveAnimationTileset { id: number; tiles: number; address: number }
export interface AnimationEffect { id: number; routine: number }
export interface TileIdList { index: number; label: string; width: number; height: number; address: number; tiles: number[] }
export interface BgMapAttributePacket { bg0: number[]; bg1: number[] }
export function validateTileIdList(list: Pick<TileIdList, 'label' | 'width' | 'height' | 'tiles'>): void {
  if (list.tiles.length !== list.width * list.height)
    throw new Error(`${list.label}: ${list.tiles.length} tile IDs, expected ${list.width * list.height}`);
}
export interface BattleAnimationTables {
  flashScreenLongMonochrome: number[];
  flashScreenLongSGB: number[];
  spiralBallCoordinates: number[];
  upwardBallsXPlayerTurn: number[];
  upwardBallsXEnemyTurn: number[];
  fallingObjectsDeltaXs: number[];
  fallingObjectsInitialXCoords: number[];
  fallingObjectsInitialMovementData: number[];
  wavyScreenLineOffsets: number[];
  tileIdLists: TileIdList[];
  bgMapAttributes: { shakeEnemyHud: BgMapAttributePacket; battle: BgMapAttributePacket };
}
export interface BattleAnimationData {
  animations: BattleAnimation[];
  subanimations: Subanimation[];
  frameBlocks: FrameBlock[];
  baseCoords: BaseCoord[];
  tilesets: MoveAnimationTileset[];
  specialEffects: AnimationEffect[];
  animationIdSpecialEffects: AnimationEffect[];
  tables: BattleAnimationTables;
  /** AnimationMinimizeMon's 1bpp rows, each copied to both bitplanes. */
  minimizedMonSprite: number[];
}

/** The CPU address held by a bank-$1E pointer-table entry. */
function pointerValue(rom: BinaryReader, table: number, index: number, what: string): number {
  const addr = rom.readWord(table + index * 2);
  if (addr < 0x4000 || addr > 0x7fff) throw new Error(`${what} ${index}: pointer $${addr.toString(16)} is outside bank $1e`);
  return addr;
}
function pointer(rom: BinaryReader, table: number, index: number, what: string): number {
  return symToOffset(ANIM_BANK, pointerValue(rom, table, index, what));
}
/** A bank-$1E file offset as the CPU sees it in the switchable bank. */
const cpuAddress = (offset: number): number => 0x4000 | (offset & 0x3fff);

/** Assert the actual `ld hl/de, label` instruction which consumes a sym-defined table. */
function assertTableOperand(rom: BinaryReader, instruction: number, opcode: 0x11 | 0x21, table: number, label: string): void {
  if (rom.readByte(instruction) !== opcode)
    throw new Error(`${label}: table operand instruction opcode moved or changed at $${cpuAddress(instruction).toString(16)}`);
  const operand = rom.readWord(instruction + 1);
  if (operand !== cpuAddress(table))
    throw new Error(`${label}: code operand $${operand.toString(16)} is not $${cpuAddress(table).toString(16)}`);
}

export function extractBattleAnimations(rom: BinaryReader): BattleAnimationData {
  if (NUM_MOVES + NON_MOVE_ANIMATION_NAMES.length !== NUM_ATTACK_ANIMS)
    throw new Error('animation name list does not match NUM_ATTACK_ANIMS');
  const moveNames = readMoveNames(rom).slice(1);
  if (moveNames.length !== NUM_MOVES) throw new Error(`MoveNames has ${moveNames.length} rows, expected ${NUM_MOVES}`);
  const names = [...moveNames, ...NON_MOVE_ANIMATION_NAMES];

  const animations: BattleAnimation[] = [];
  for (let id = 1; id <= NUM_ATTACK_ANIMS; id++) {
    const name = names[id - 1];
    const address = pointerValue(rom, ATTACK_ANIMATION_POINTERS, id - 1, name);
    let p = symToOffset(ANIM_BANK, address);
    const commands: BattleAnimationCommand[] = [];
    for (;;) {
      const op = rom.readByte(p);
      if (op === 0xff) break;
      if (commands.length === MAX_COMMANDS) throw new Error(`${name}: missing terminator`);
      const sound = rom.readByte(p + 1);
      if (sound !== NO_SOUND && sound > 0xa5)
        throw new Error(`${name}: invalid move sound byte $${sound.toString(16)}`);
      if (op >= FIRST_SE_ID) {
        commands.push({ kind: 'specialEffect', effect: op, sound });
        p += 2;
      } else {
        const subanimation = rom.readByte(p + 2);
        if (subanimation >= NUM_SUBANIMS) throw new Error(`${name}: invalid subanimation ${subanimation}`);
        const tileset = op >> 6;
        if (tileset > 2) throw new Error(`${name}: invalid tileset ${tileset}`);
        commands.push({ kind: 'subanimation', tileset, delay: op & 0x3f, sound, subanimation });
        p += 3;
      }
    }
    if (commands.length === 0) throw new Error(`${name}: no commands`);
    animations.push({ id, name, address, commands });
  }

  const subanimations = Array.from({ length: NUM_SUBANIMS }, (_, id) => readSubanimation(rom, id));
  const frameBlocks = Array.from({ length: NUM_FRAMEBLOCKS }, (_, id) => readFrameBlock(rom, id));
  const baseCoords = Array.from({ length: NUM_BASECOORDS }, (_, id) => ({
    id, y: rom.readByte(FRAME_BLOCK_BASE_COORDS + id * 2), x: rom.readByte(FRAME_BLOCK_BASE_COORDS + id * 2 + 1),
  }));
  for (const animation of animations) for (const command of animation.commands) {
    if (command.kind === 'subanimation' && command.subanimation >= subanimations.length)
      throw new Error(`${animation.name}: subanimation ${command.subanimation} is outside the table`);
    if (command.kind === 'specialEffect' && (command.effect < FIRST_SE_ID || command.effect >= 0xff))
      throw new Error(`${animation.name}: invalid special effect $${command.effect.toString(16)}`);
  }
  for (const sub of subanimations) for (const entry of sub.entries) {
    if (!frameBlocks[entry.frameBlock] || !baseCoords[entry.baseCoord])
      throw new Error(`subanimation ${sub.id}: frame block/base coordinate index is outside its table`);
  }

  const tilesets = [0, 1, 2].map(id => readTileset(rom, id));
  const specialEffects = readEffectTable(rom, SPECIAL_EFFECT_POINTERS, 'SpecialEffectPointers', 39);
  const animationIdSpecialEffects = readEffectTable(rom, ANIMATION_ID_SPECIAL_EFFECTS, 'AnimationIdSpecialEffects', 24);
  for (const id of Array.from({ length: 0x27 }, (_, i) => 0xd8 + i)) {
    if (specialEffects.filter(row => row.id === id).length !== 1)
      throw new Error(`SpecialEffectPointers must contain effect $${id.toString(16)} exactly once`);
  }

  assertTableOperand(rom, ATTACK_ANIMATION_POINTERS_LD, 0x11, ATTACK_ANIMATION_POINTERS, 'AttackAnimationPointers');
  assertTableOperand(rom, SPECIAL_EFFECT_POINTERS_LD, 0x11, SPECIAL_EFFECT_POINTERS, 'SpecialEffectPointers');
  assertTableOperand(rom, SUBANIMATION_POINTERS_LD, 0x11, SUBANIMATION_POINTERS, 'SubanimationPointers');
  assertTableOperand(rom, ANIMATION_ID_SPECIAL_EFFECTS_LD, 0x21, ANIMATION_ID_SPECIAL_EFFECTS, 'AnimationIdSpecialEffects');
  assertTableOperand(rom, FRAME_BLOCK_POINTERS_LD, 0x21, FRAME_BLOCK_POINTERS, 'FrameBlockPointers');
  assertTableOperand(rom, FRAME_BLOCK_BASE_COORDS_LD, 0x21, FRAME_BLOCK_BASE_COORDS, 'FrameBlockBaseCoords');
  assertTableOperand(rom, MOVE_ANIMATION_TILES_POINTERS_LD, 0x21, MOVE_ANIMATION_TILES_POINTERS, 'MoveAnimationTilesPointers');
  assertTableOperand(rom, FLASH_SCREEN_LONG_MONOCHROME_LD, 0x21, FLASH_SCREEN_LONG_MONOCHROME, 'FlashScreenLongMonochrome');
  assertTableOperand(rom, FLASH_SCREEN_LONG_SGB_LD, 0x21, FLASH_SCREEN_LONG_SGB, 'FlashScreenLongSGB');
  assertTableOperand(rom, SPIRAL_BALL_COORDINATES_LD, 0x21, SPIRAL_BALL_COORDINATES, 'SpiralBallAnimationCoordinates');
  assertTableOperand(rom, UPWARD_BALLS_X_PLAYER_TURN_LD, 0x21, UPWARD_BALLS_X_PLAYER_TURN, 'UpwardBallsAnimXCoordinatesPlayerTurn');
  assertTableOperand(rom, UPWARD_BALLS_X_ENEMY_TURN_LD, 0x21, UPWARD_BALLS_X_ENEMY_TURN, 'UpwardBallsAnimXCoordinatesEnemyTurn');
  assertTableOperand(rom, WAVY_SCREEN_LINE_OFFSETS_LD, 0x21, WAVY_SCREEN_LINE_OFFSETS, 'WavyScreenLineOffsets');
  assertTableOperand(rom, FALLING_OBJECTS_DELTA_XS_LD, 0x11, FALLING_OBJECTS_DELTA_XS, 'FallingObjects_DeltaXs');
  assertTableOperand(rom, FALLING_OBJECTS_INITIAL_X_COORDS_LD, 0x11, FALLING_OBJECTS_INITIAL_X_COORDS, 'FallingObjects_InitialXCoords');
  assertTableOperand(rom, FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD, 0x11, FALLING_OBJECTS_INITIAL_MOVEMENT_DATA, 'FallingObjects_InitialMovementData');
  assertTableOperand(rom, GET_TILE_ID_LIST_LD, 0x21, TILE_ID_LIST_POINTER_TABLE, 'TileIDListPointerTable');

  assertTableOperand(rom, BG_MAP_ATTRIBUTES_POINTERS_LD, 0x21, BG_MAP_ATTRIBUTES_POINTERS, 'BGMapAttributesPointers');
  const bgMapAttributes = {
    shakeEnemyHud: readBgMapAttributePacket(rom, 13, BG_MAP_ATTRIBUTES_SHAKE_ENEMY_HUD, 0x024d, 'ShakeEnemyHUD'),
    battle: readBgMapAttributePacket(rom, 11, BG_MAP_ATTRIBUTES_BATTLE, 0x000d, 'Battle'),
  };

  const tileIdLists = readTileIdLists(rom);

  return {
    animations, subanimations, frameBlocks, baseCoords, tilesets, specialEffects, animationIdSpecialEffects,
    tables: {
      flashScreenLongMonochrome: readTerminatedBytes(rom, FLASH_SCREEN_LONG_MONOCHROME, 13, 1, 'FlashScreenLongMonochrome'),
      flashScreenLongSGB: readTerminatedBytes(rom, FLASH_SCREEN_LONG_SGB, 13, 1, 'FlashScreenLongSGB'),
      spiralBallCoordinates: readTerminatedBytes(rom, SPIRAL_BALL_COORDINATES, 43, 0xff, 'SpiralBallAnimationCoordinates'),
      upwardBallsXPlayerTurn: readTerminatedBytes(rom, UPWARD_BALLS_X_PLAYER_TURN, 7, 0xff, 'UpwardBallsAnimXCoordinatesPlayerTurn'),
      upwardBallsXEnemyTurn: readTerminatedBytes(rom, UPWARD_BALLS_X_ENEMY_TURN, 7, 0xff, 'UpwardBallsAnimXCoordinatesEnemyTurn'),
      fallingObjectsDeltaXs: readFixedBytes(rom, FALLING_OBJECTS_DELTA_XS, FALLING_OBJECTS_DELTA_XS_BYTES),
      fallingObjectsInitialXCoords: readFixedBytes(rom, FALLING_OBJECTS_INITIAL_X_COORDS, 20),
      fallingObjectsInitialMovementData: readFixedBytes(rom, FALLING_OBJECTS_INITIAL_MOVEMENT_DATA, 20),
      wavyScreenLineOffsets: readTerminatedBytes(rom, WAVY_SCREEN_LINE_OFFSETS, 33, 0x80, 'WavyScreenLineOffsets'),
      tileIdLists,
      bgMapAttributes,
    },
    minimizedMonSprite: readMinimizedMonSprite(rom),
  };
}

/** BGMapAttributesPointers selects a 16-byte header; LoadBGMapAttributes copies two 576-byte halves. */
function readBgMapAttributePacket(rom: BinaryReader, packet: number, expectedOffset: number, expectedDisplacement: number,
  name: string): BgMapAttributePacket {
  const pointerAt = BG_MAP_ATTRIBUTES_POINTERS + (packet - 1) * 2;
  const pointer = rom.readWord(pointerAt);
  const expectedPointer = 0x4000 | (expectedOffset & 0x3fff);
  if (pointer !== expectedPointer) throw new Error(`${name}: BGMapAttributesPointers entry ${packet} is not $${expectedPointer.toString(16)}`);
  const header = symToOffset(0x2f, pointer);
  const count = rom.readByte(header), displacement = rom.readWord(header + 1);
  if (count !== 0x23 || displacement !== expectedDisplacement)
    throw new Error(`${name}: expected header $23/$${expectedDisplacement.toString(16).padStart(4, '0')}`);
  const bytes = (at: number): number[] => Array.from(rom.readBytes(at, 576));
  return { bg0: bytes(header + 16), bg1: bytes(header + 3 + displacement) };
}

const TILE_ID_LIST_SPECS = [
  { label: 'MonTiles', offset: MON_TILES, width: 7, height: 7 },
  { label: 'SlideDownMonTiles_7x5', offset: SLIDE_DOWN_MON_TILES_7X5, width: 7, height: 5 },
  { label: 'SlideDownMonTiles_7x3', offset: SLIDE_DOWN_MON_TILES_7X3, width: 7, height: 3 },
] as const;
function readTileIdLists(rom: BinaryReader): TileIdList[] {
  return TILE_ID_LIST_SPECS.map((spec, index) => {
    const row = TILE_ID_LIST_POINTER_TABLE + index * 3;
    const address = rom.readWord(row), dimensions = rom.readByte(row + 2);
    const width = dimensions & 0x0f, height = dimensions >> 4;
    const expectedAddress = 0x4000 | (spec.offset & 0x3fff);
    if (address !== expectedAddress)
      throw new Error(`${spec.label}: pointer $${address.toString(16)} is not $${expectedAddress.toString(16)}`);
    if (width !== spec.width || height !== spec.height)
      throw new Error(`${spec.label}: dimensions ${width}x${height}, expected ${spec.width}x${spec.height}`);
    const tiles = readFixedBytes(rom, symToOffset(ANIM_BANK, address), width * height);
    const list = { index, label: spec.label, width, height, address, tiles };
    validateTileIdList(list);
    return list;
  });
}

function readEffectTable(rom: BinaryReader, table: number, name: string, rows: number): AnimationEffect[] {
  const result: AnimationEffect[] = [];
  for (let i = 0; i <= rows; i++) {
    const at = table + i * 3, id = rom.readByte(at);
    if (i === rows) {
      if (id !== 0xff) throw new Error(`${name}: missing $FF terminator after ${rows} rows`);
      return result;
    }
    if (id === 0xff) throw new Error(`${name}: early $FF terminator at row ${i}`);
    const routine = rom.readWord(at + 1);
    if (routine < 0x4000 || routine > 0x7fff) throw new Error(`${name} row ${i}: routine pointer outside bank $1e`);
    result.push({ id, routine });
  }
  throw new Error(`${name}: missing terminator`);
}

function readTerminatedBytes(rom: BinaryReader, at: number, length: number, terminator: number, name: string): number[] {
  const values = readFixedBytes(rom, at, length);
  if (values[length - 1] !== terminator) throw new Error(`${name}: expected $${terminator.toString(16)} terminator`);
  return values;
}
function readFixedBytes(rom: BinaryReader, at: number, length: number): number[] {
  return Array.from(rom.readBytes(at, length));
}

/** AnimationMinimizeMon (animations.asm:1808-1830) names the data and length through its code operands. */
const MINIMIZE_CODE_OFFSET = 16;
const MINIMIZED_MON_SPRITE_ROWS = 5;
function readMinimizedMonSprite(rom: BinaryReader): number[] {
  const at = ANIMATION_MINIMIZE_MON + MINIMIZE_CODE_OFFSET;
  if (rom.readByte(at) !== 0x11 || rom.readByte(at + 3) !== 0x0e)
    throw new Error('AnimationMinimizeMon: ld de / ld c are not where they were traced');
  const spritePointer = rom.readWord(at + 1);
  if (symToOffset(ANIM_BANK, spritePointer) !== MINIMIZED_MON_SPRITE)
    throw new Error(`AnimationMinimizeMon: sprite pointer $${spritePointer.toString(16)} is not MinimizedMonSprite`);
  const length = rom.readByte(at + 4);
  if (length !== MINIMIZED_MON_SPRITE_ROWS) throw new Error(`MinimizedMonSprite: ${length} rows, not ${MINIMIZED_MON_SPRITE_ROWS}`);
  return Array.from(rom.readBytes(MINIMIZED_MON_SPRITE, length));
}

function readSubanimation(rom: BinaryReader, id: number): Subanimation {
  const address = pointerValue(rom, SUBANIMATION_POINTERS, id, 'subanimation');
  const p = symToOffset(ANIM_BANK, address);
  const header = rom.readByte(p), type = header >> 5, count = header & 0x1f;
  if (type > MAX_SUBANIMTYPE) throw new Error(`subanimation ${id}: invalid type ${type}`);
  if (count === 0) throw new Error(`subanimation ${id}: no frame blocks`);
  const entries: SubanimationEntry[] = [];
  for (let i = 0; i < count; i++) {
    const at = p + 1 + i * 3, frameBlock = rom.readByte(at), baseCoord = rom.readByte(at + 1), mode = rom.readByte(at + 2);
    if (frameBlock >= NUM_FRAMEBLOCKS) throw new Error(`subanimation ${id}: invalid frame block ${frameBlock}`);
    if (baseCoord >= NUM_BASECOORDS) throw new Error(`subanimation ${id}: invalid base coordinate ${baseCoord}`);
    if (mode > MAX_FRAMEBLOCKMODE) throw new Error(`subanimation ${id}: invalid frame block mode ${mode}`);
    entries.push({ frameBlock, baseCoord, mode });
  }
  return { id, pointer: cpuAddress(SUBANIMATION_POINTERS) + id * 2, address, type, entries };
}

function readFrameBlock(rom: BinaryReader, id: number): FrameBlock {
  const p = pointer(rom, FRAME_BLOCK_POINTERS, id, 'frame block');
  const count = rom.readByte(p);
  // FrameBlock00 is the source's unused, zero-tile placeholder; every actual block has 1-40 OAM tiles.
  if ((count === 0 && id !== 0) || count > MAX_FRAMEBLOCK_TILES) throw new Error(`frame block ${id}: invalid tile count ${count}`);
  const tiles: FrameBlockTile[] = [];
  for (let i = 0; i < count; i++) {
    const at = p + 1 + i * 4;
    tiles.push({ y: rom.readByte(at), x: rom.readByte(at + 1), tile: rom.readByte(at + 2), flags: rom.readByte(at + 3) });
  }
  return { id, tiles };
}

function readTileset(rom: BinaryReader, id: number): MoveAnimationTileset {
  const at = MOVE_ANIMATION_TILES_POINTERS + id * 4;
  const tiles = rom.readByte(at), address = rom.readWord(at + 1), expectedAddress = cpuAddress(id === 1 ? MOVE_ANIM_TILES_1 : MOVE_ANIM_TILES_0);
  if (address !== expectedAddress) throw new Error(`tileset ${id}: pointer is not MoveAnimationTiles${id === 1 ? 1 : 0}`);
  if (rom.readByte(at + 3) !== 0xff) throw new Error(`tileset ${id}: missing padding`);
  const expectedTiles = id === 2 ? 64 : 79;
  if (tiles !== expectedTiles) throw new Error(`tileset ${id}: expected ${expectedTiles} tiles, got ${tiles}`);
  return { id, tiles, address };
}

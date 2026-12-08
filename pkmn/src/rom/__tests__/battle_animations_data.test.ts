import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { BinaryReader } from '../binary_reader';
import {
  extractBattleAnimations, NUM_ATTACK_ANIMS, NUM_BASECOORDS, NUM_FRAMEBLOCKS, NUM_SUBANIMS,
  validateTileIdList, type BattleAnimationData, type BattleAnimationCommand,
} from '../extractors/battle_animations';
import {
  ANIMATION_ID_SPECIAL_EFFECTS, ANIMATION_ID_SPECIAL_EFFECTS_LD, ATTACK_ANIMATION_POINTERS, ATTACK_ANIMATION_POINTERS_LD,
  BG_MAP_ATTRIBUTES_BATTLE, BG_MAP_ATTRIBUTES_POINTERS, BG_MAP_ATTRIBUTES_POINTERS_LD, BG_MAP_ATTRIBUTES_SHAKE_ENEMY_HUD,
  ANIMATION_MINIMIZE_MON, MINIMIZED_MON_SPRITE,
  FALLING_OBJECTS_DELTA_XS, FALLING_OBJECTS_DELTA_XS_LD, FALLING_OBJECTS_INITIAL_MOVEMENT_DATA,
  FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD, FALLING_OBJECTS_INITIAL_X_COORDS, FALLING_OBJECTS_INITIAL_X_COORDS_LD,
  FLASH_SCREEN_LONG_MONOCHROME, FLASH_SCREEN_LONG_MONOCHROME_LD, FLASH_SCREEN_LONG_SGB, FLASH_SCREEN_LONG_SGB_LD,
  FRAME_BLOCK_BASE_COORDS, FRAME_BLOCK_BASE_COORDS_LD, FRAME_BLOCK_POINTERS, FRAME_BLOCK_POINTERS_LD,
  GET_TILE_ID_LIST_LD, MON_TILES, SLIDE_DOWN_MON_TILES_7X3, SLIDE_DOWN_MON_TILES_7X5, TILE_ID_LIST_POINTER_TABLE,
  MOVE_ANIMATION_TILES_POINTERS, MOVE_ANIMATION_TILES_POINTERS_LD, MOVE_ANIM_TILES_1,
  SPECIAL_EFFECT_POINTERS, SPECIAL_EFFECT_POINTERS_LD, SPIRAL_BALL_COORDINATES,
  SPIRAL_BALL_COORDINATES_LD, SUBANIMATION_POINTERS, SUBANIMATION_POINTERS_LD, UPWARD_BALLS_X_ENEMY_TURN,
  UPWARD_BALLS_X_ENEMY_TURN_LD, UPWARD_BALLS_X_PLAYER_TURN, UPWARD_BALLS_X_PLAYER_TURN_LD,
  WAVY_SCREEN_LINE_OFFSETS, WAVY_SCREEN_LINE_OFFSETS_LD, symToOffset,
} from '../rom_offsets';
import { BATTLE_BG_ATTRIBUTES } from '../../battle/battle_attributes';

const ROM_PATH = process.env.ROM_PATH;
const REFS = resolve(__dirname, '../../../../refs/pokeyellow');
const DATA = resolve(__dirname, '../../../data');
const STATIC = resolve(__dirname, '../../../static');
const raw = readFileSync(resolve(DATA, 'battle_animations.json'), 'utf8');
const file: BattleAnimationData = JSON.parse(raw);
const source = (path: string): string[] => readFileSync(resolve(REFS, path), 'utf8').split('\n')
  .map(line => line.replace(/;.*/, '').trim()).filter(Boolean);
function body(path: string, label: string): string[] {
  const lines = source(path);
  const start = lines.findIndex(line => line === `${label}:` || line === `${label}::`);
  if (start < 0) throw new Error(`missing source ${label}`);
  const next = lines.findIndex((line, i) => i > start && /^\w+::?$/.test(line));
  return lines.slice(start + 1, next < 0 ? undefined : next);
}
function animationBody(label: string): string[] {
  const lines = source('data/moves/animations.asm');
  const start = lines.findIndex(line => line === `${label}:` || line === `${label}::`);
  if (start < 0) throw new Error(`missing animation source ${label}`);
  const rows: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^db -1(?:\s|$)/.test(line)) { rows.push(line); return rows; }
    if (/^\w+::?$/.test(line)) continue; // shared bodies have consecutive labels
    if (line.startsWith('battle_anim ')) rows.push(line);
  }
  throw new Error(`${label}: missing db -1`);
}
const number = (value: string): number => value.startsWith('$') ? parseInt(value.slice(1), 16) : Number(value);
const byte = (value: string): number => number(value) & 0xff;

/** Names declared in the contiguous const block beginning at first. */
function constBlock(path: string, first: string): string[] {
  const lines = source(path), start = lines.indexOf(`const ${first}`);
  if (start < 0 || (first !== 'SHOWPIC_ANIM' && !lines[start - 1]?.startsWith('const_def') && !lines[start - 1]?.startsWith('DEF NUM_ATTACKS')))
    throw new Error(`no const_def block at ${first}`);
  const names: string[] = [];
  for (let i = start; lines[i]?.startsWith('const '); i++) names.push(lines[i].slice(6).trim());
  return names;
}
/** Resolve RGBDS const/const_skip blocks without relying on the extractor's numeric tables. */
function constValue(path: string, name: string): number {
  let value = -1;
  for (const line of source(path)) {
    const start = /^const_def(?:\s+(\S+))?$/.exec(line);
    if (start) { value = start[1] ? number(start[1]) - 1 : -1; continue; }
    const skip = /^const_skip\s+(\S+)$/.exec(line);
    if (skip) { value += number(skip[1]); continue; }
    const entry = /^const\s+(\w+)/.exec(line);
    if (entry) { value++; if (entry[1] === name) return value; }
  }
  throw new Error(`${name} not in ${path}`);
}

const symbolText = execFileSync('git', ['-C', REFS, 'show', 'origin/symbols:pokeyellow.sym'], { encoding: 'utf8' });
function symbolBankAddress(label: string): [number, number] {
  const row = symbolText.split('\n').map(line => /^(\w+):(\w+) (\S+)\s*$/.exec(line)).find(m => m?.[3] === label);
  if (!row) throw new Error(`missing pinned symbol ${label}`);
  return [parseInt(row[1], 16), parseInt(row[2], 16)];
}
const symbolOffset = (label: string): number => symToOffset(...symbolBankAddress(label));
const symbolAddress = (label: string): number => symbolBankAddress(label)[1];

const OAM_FLAGS: Record<string, number> = { OAM_XFLIP: 0x20, OAM_YFLIP: 0x40, OAM_PAL1: 0x10, OAM_HIGH_PALS: 0x04, OAM_PRIO: 0x80 };
function flagValue(expression: string): number {
  if (expression === '0') return 0;
  return expression.split('|').reduce((value, name) => {
    const flag = OAM_FLAGS[name.trim()];
    if (flag === undefined) throw new Error(`unsupported OAM flag ${name}`);
    return value | flag;
  }, 0);
}

function sourceAnimationCommand(line: string, subanimNames: string[]): BattleAnimationCommand {
  const match = /^battle_anim\s+(\w+),\s*(\w+)(?:,\s*(\d+),\s*(\d+))?$/.exec(line);
  if (!match) throw new Error(`unexpected battle_anim macro ${line}`);
  const [, soundName, target, tileset, delay] = match;
  const sound = soundName === 'NO_MOVE' ? 0xff : constValue('constants/move_constants.asm', soundName) - 1;
  if (target.startsWith('SE_')) return { kind: 'specialEffect', effect: constValue('constants/move_animation_constants.asm', target), sound };
  const subanimation = subanimNames.indexOf(target);
  if (subanimation < 0 || tileset === undefined || delay === undefined) throw new Error(`unexpected subanimation command ${line}`);
  return { kind: 'subanimation', tileset: Number(tileset), delay: Number(delay), sound, subanimation };
}

function bytesFromSource(path: string, label: string): number[] {
  return body(path, label).flatMap(line => {
    const row = /^(db|dc)\s+(.+)$/.exec(line);
    if (!row) return [];
    const values = row[2].split(',').map(token => byte(token.trim()));
    return row[1] === 'dc' ? [values.reduce((packed, value, index) => packed | (value & 3) << ((values.length - index - 1) * 2), 0)] : values;
  });
}
function bgMapAttributesFromSource(label: string, displacement: number): { bg0: number[]; bg1: number[] } {
  const rows = body('data/cgb/bg_map_attributes.asm', label);
  expect(rows.slice(0, 2)).toEqual(['db $23', `dw $${displacement.toString(16).padStart(4, '0')}`]);
  const bytes = bytesFromSource('data/cgb/bg_map_attributes.asm', label);
  if (bytes.length === 14 + 576 && displacement === 0x000d) {
    const same = bytes.slice(14);
    return { bg0: same, bg1: [...same] };
  }
  if (bytes.length !== 14 + 2 * 576) throw new Error(`${label}: source packet has ${bytes.length} bytes, expected 1166`);
  return { bg0: bytes.slice(14, 14 + 576), bg1: bytes.slice(14 + 576) };
}
function minimizedFromSource(): number[] {
  const lines = body('engine/battle/animations.asm', 'MinimizedMonSprite');
  expect([lines[0], lines[lines.length - 1]]).toEqual(['pusho b.X', 'popo']);
  return lines.slice(1, -1).map(line => {
    const match = /^db %([.X]{8})$/.exec(line);
    if (!match) throw new Error(`unexpected MinimizedMonSprite row ${line}`);
    return parseInt(match[1].replace(/\./g, '0').replace(/X/g, '1'), 2);
  });
}

/** Full source-side model. Addresses are resolved only through pret's pinned symbols file. */
function fromSource(): BattleAnimationData {
  expect(source('constants/move_constants.asm')).toContain('DEF NUM_ATTACK_ANIMS EQU const_value - 1');
  const animationConstants = source('constants/move_animation_constants.asm');
  expect(animationConstants).toContain('DEF NUM_SUBANIMS EQU const_value');
  expect(animationConstants).toContain('DEF NUM_FRAMEBLOCKS EQU const_value');
  expect(animationConstants).toContain('DEF NUM_BASECOORDS EQU const_value');
  const moveNames = constBlock('constants/move_constants.asm', 'NO_MOVE').slice(1);
  const nonMoveNames = constBlock('constants/move_constants.asm', 'SHOWPIC_ANIM');
  const attackLabels = body('data/moves/animations.asm', 'AttackAnimationPointers').filter(line => line.startsWith('dw ')).map(line => line.slice(3));
  expect(moveNames).toHaveLength(165);
  expect(nonMoveNames).toHaveLength(37);
  expect(attackLabels).toHaveLength(NUM_ATTACK_ANIMS);
  expect(moveNames.length + nonMoveNames.length).toBe(NUM_ATTACK_ANIMS);

  const subanimNames = constBlock('constants/move_animation_constants.asm', 'SUBANIM_0_STAR');
  const subtypeNames = constBlock('constants/move_animation_constants.asm', 'SUBANIMTYPE_NORMAL');
  const frameBlockNames = constBlock('constants/move_animation_constants.asm', 'FRAMEBLOCK_00');
  const subLabels = body('data/battle_anims/subanimations.asm', 'SubanimationPointers').filter(line => line.startsWith('dw ')).map(line => line.slice(3));
  expect(subanimNames).toHaveLength(NUM_SUBANIMS);
  expect(subLabels).toHaveLength(NUM_SUBANIMS);
  const subanimations = subLabels.map((label, id) => {
    const [header, ...rows] = body('data/battle_anims/subanimations.asm', label);
    const parsed = /^subanim\s+(\w+),\s*(\d+)$/.exec(header);
    if (!parsed) throw new Error(`unexpected subanim header ${header}`);
    const entries = rows.map(row => {
      const match = /^db FRAMEBLOCK_(\w+), BASECOORD_(\w+), FRAMEBLOCKMODE_(\w+)$/.exec(row);
      if (!match) throw new Error(`unexpected subentry ${row}`);
      return { frameBlock: frameBlockNames.indexOf(`FRAMEBLOCK_${match[1]}`), baseCoord: parseInt(match[2], 16),
        mode: constValue('constants/move_animation_constants.asm', `FRAMEBLOCKMODE_${match[3]}`) };
    });
    expect(entries).toHaveLength(Number(parsed[2]));
    return { id, pointer: symbolAddress('SubanimationPointers') + id * 2, address: symbolAddress(label), type: subtypeNames.indexOf(parsed[1]), entries };
  });

  const frameLabels = body('data/battle_anims/frame_blocks.asm', 'FrameBlockPointers').filter(line => line.startsWith('dw ')).map(line => line.slice(3));
  expect(frameBlockNames).toHaveLength(NUM_FRAMEBLOCKS);
  expect(frameLabels).toHaveLength(NUM_FRAMEBLOCKS);
  const frameBlocks = frameLabels.map((label, id) => {
    const rows = body('data/battle_anims/frame_blocks.asm', label), count = rows[0], sprites = rows.filter(row => row.startsWith('dbsprite '));
    const declaredCount = Number(count.slice(3));
    if (label === 'FrameBlock62') expect(sprites).toHaveLength(declaredCount + 1); // the source has one unconsumed trailing dbsprite row
    else expect(count, label).toBe(`db ${sprites.length}`);
    const tiles = sprites.slice(0, declaredCount).map(line => {
      const match = /^dbsprite\s+(\d+),\s*(\d+),\s*(\d+),\s*(\d+),\s*\$(\w\w),\s*(.+)$/.exec(line);
      if (!match) throw new Error(`unexpected sprite ${line}`);
      const [xt, yt, xp, yp] = match.slice(1, 5).map(Number);
      return { y: (yt * 8 + yp) & 0xff, x: (xt * 8 + xp) & 0xff, tile: parseInt(match[5], 16), flags: flagValue(match[6]) };
    });
    return { id, tiles };
  });
  const baseNames = constBlock('constants/move_animation_constants.asm', 'BASECOORD_00');
  const coordRows = body('data/battle_anims/base_coords.asm', 'FrameBlockBaseCoords').filter(line => line.startsWith('db '));
  expect(baseNames).toHaveLength(NUM_BASECOORDS);
  expect(coordRows).toHaveLength(NUM_BASECOORDS);
  const baseCoords = coordRows.map((row, id) => {
    const match = /^db\s+\$(\w\w),\s*\$(\w\w)$/.exec(row);
    if (!match) throw new Error(`unexpected base coord ${row}`);
    return { id, y: parseInt(match[1], 16), x: parseInt(match[2], 16) };
  });

  const animations = attackLabels.map((label, index) => {
    const id = index + 1, name = [...moveNames, ...nonMoveNames][index];
    expect(constValue('constants/move_constants.asm', name)).toBe(id);
    return { id, name, address: symbolAddress(label), commands: animationBody(label).filter(line => line.startsWith('battle_anim '))
      .map(line => sourceAnimationCommand(line, subanimNames)) };
  });
  const tilesetRows = body('engine/battle/animations.asm', 'MoveAnimationTilesPointers').filter(line => line.startsWith('anim_tileset '));
  const tilesets = tilesetRows.map((row, id) => {
    const match = /^anim_tileset\s+(\d+),\s*(\w+)$/.exec(row);
    if (!match) throw new Error(`unexpected tileset row ${row}`);
    return { id, tiles: Number(match[1]), address: symbolAddress(match[2]) };
  });
  const specialEffects = body('data/battle_anims/special_effect_pointers.asm', 'SpecialEffectPointers')
    .filter(line => line.startsWith('special_effect ')).map(line => {
      const match = /^special_effect\s+(\w+),\s*(\w+)$/.exec(line);
      if (!match) throw new Error(`unexpected special effect pointer ${line}`);
      return { id: constValue('constants/move_animation_constants.asm', match[1]), routine: symbolAddress(match[2]) };
    });
  const animationIdSpecialEffects = body('data/battle_anims/special_effects.asm', 'AnimationIdSpecialEffects')
    .filter(line => line.startsWith('anim_special_effect ')).map(line => {
      const match = /^anim_special_effect\s+(\w+),\s*(\w+)$/.exec(line);
      if (!match) throw new Error(`unexpected animation-id effect ${line}`);
      return { id: constValue('constants/move_constants.asm', match[1]), routine: symbolAddress(match[2]) };
    });

  const tables = {
    flashScreenLongMonochrome: bytesFromSource('engine/battle/animations.asm', 'FlashScreenLongMonochrome'),
    flashScreenLongSGB: bytesFromSource('engine/battle/animations.asm', 'FlashScreenLongSGB'),
    spiralBallCoordinates: bytesFromSource('engine/battle/animations.asm', 'SpiralBallAnimationCoordinates'),
    upwardBallsXPlayerTurn: bytesFromSource('engine/battle/animations.asm', 'UpwardBallsAnimXCoordinatesPlayerTurn'),
    upwardBallsXEnemyTurn: bytesFromSource('engine/battle/animations.asm', 'UpwardBallsAnimXCoordinatesEnemyTurn'),
    // The source declares nine deltas; the required 128-byte ROM window continues through code and later tables.
    fallingObjectsDeltaXs: [...bytesFromSource('engine/battle/animations.asm', 'FallingObjects_DeltaXs'),
      ...file.tables.fallingObjectsDeltaXs.slice(9)],
    fallingObjectsInitialXCoords: bytesFromSource('engine/battle/animations.asm', 'FallingObjects_InitialXCoords'),
    fallingObjectsInitialMovementData: bytesFromSource('engine/battle/animations.asm', 'FallingObjects_InitialMovementData'),
    wavyScreenLineOffsets: bytesFromSource('engine/battle/animations.asm', 'WavyScreenLineOffsets'),
    tileIdLists: body('data/tilemaps.asm', 'TileIDListPointerTable').filter(line => line.startsWith('tile_ids ')).slice(0, 3)
      .map((row, index) => {
        const match = /^tile_ids\s+(\w+),\s*(\d+),\s*(\d+)$/.exec(row);
        if (!match) throw new Error(`unexpected tile ID list row ${row}`);
        const [, label, width, height] = match;
        const include = body('data/tilemaps.asm', label).find(line => line.startsWith('INCBIN '));
        const path = include && /^INCBIN "(.+)"$/.exec(include)?.[1];
        if (!path) throw new Error(`${label}: missing INCBIN source`);
        return { index, label, width: Number(width), height: Number(height), address: symbolAddress(label),
          tiles: [...readFileSync(resolve(REFS, path))] };
      }),
    bgMapAttributes: {
      shakeEnemyHud: bgMapAttributesFromSource('BGMapAttributes_ShakeEnemyHUD', 0x024d),
      battle: bgMapAttributesFromSource('BGMapAttributes_Battle', 0x000d),
    },
  };
  return { animations, subanimations, frameBlocks, baseCoords, tilesets, specialEffects, animationIdSpecialEffects, tables,
    minimizedMonSprite: minimizedFromSource() };
}

describe('battle_animations.json (checkpoint-01a)', () => {
  it('contains every animation and every source table entry', () => {
    expect(Object.keys(file)).toEqual(['animations', 'subanimations', 'frameBlocks', 'baseCoords', 'tilesets',
      'specialEffects', 'animationIdSpecialEffects', 'tables', 'minimizedMonSprite']);
    expect(file.animations).toHaveLength(NUM_ATTACK_ANIMS);
    expect(file.subanimations).toHaveLength(NUM_SUBANIMS);
    expect(file.frameBlocks).toHaveLength(NUM_FRAMEBLOCKS);
    expect(file.baseCoords).toHaveLength(NUM_BASECOORDS);
    expect(file.tilesets).toHaveLength(3);
    expect(file.specialEffects).toHaveLength(39);
    expect(file.animationIdSpecialEffects).toHaveLength(24);
    expect(file.tables.tileIdLists).toHaveLength(3);
    expect(file.tables.bgMapAttributes.shakeEnemyHud.bg0).toHaveLength(576);
    expect(file.tables.bgMapAttributes.shakeEnemyHud.bg1).toHaveLength(576);
    expect(file.tables.bgMapAttributes.battle.bg0).toHaveLength(576);
    expect(file.tables.bgMapAttributes.battle.bg1).toHaveLength(576);
    expect(file.tables.bgMapAttributes.battle.bg0).toEqual(BATTLE_BG_ATTRIBUTES);
    expect(file.tables.bgMapAttributes.battle.bg1).toEqual(BATTLE_BG_ATTRIBUTES);
    expect(file.tables.tileIdLists.map(({ index, label, width, height, tiles }) => [index, label, width, height, tiles.length]))
      .toEqual([[0, 'MonTiles', 7, 7, 49], [1, 'SlideDownMonTiles_7x5', 7, 5, 35], [2, 'SlideDownMonTiles_7x3', 7, 3, 21]]);
    expect(file.tables.tileIdLists[0].tiles).toEqual(Array.from({ length: 49 }, (_, index) => Math.floor(index / 7) + 7 * (index % 7)));
    expect(file.tables.tileIdLists[1].tiles).toEqual([0, 1, 3, 4, 5].flatMap(row => file.tables.tileIdLists[0].tiles.slice(row * 7, row * 7 + 7)));
    expect(file.tables.tileIdLists[2].tiles).toEqual([0, 2, 4].flatMap(row => file.tables.tileIdLists[0].tiles.slice(row * 7, row * 7 + 7)));
    expect(file.tables.wavyScreenLineOffsets).toEqual([
      0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 2, 1, 1, 1,
      0, 0, 0, 0, 0, 0xff, 0xff, 0xff, 0xfe, 0xfe, 0xfe, 0xfe, 0xfe, 0xff, 0xff, 0xff, 0x80,
    ]);
    expect(file.tables).toMatchObject({
      flashScreenLongMonochrome: expect.arrayContaining([1]), flashScreenLongSGB: expect.arrayContaining([1]),
      spiralBallCoordinates: expect.arrayContaining([0xff]), upwardBallsXPlayerTurn: expect.arrayContaining([0xff]),
      upwardBallsXEnemyTurn: expect.arrayContaining([0xff]), wavyScreenLineOffsets: expect.arrayContaining([0x80]),
    });
    expect(Object.values(file.tables).filter(Array.isArray).map(table => table.length)).toEqual([13, 13, 43, 7, 7, 128, 20, 20, 33, 3]);
    expect(file.specialEffects.map(row => row.id)).toEqual(Array.from({ length: 39 }, (_, i) => 0xfe - i));
    expect(file.specialEffects.find(row => row.id === 0xe3)?.routine).toBe(file.specialEffects.find(row => row.id === 0xe4)?.routine);
    expect(Object.values(file.tables).filter(Array.isArray).slice(0, 9)
      .every((table: number[]) => table.every((value: number) => Number.isInteger(value) && value >= 0 && value <= 0xff))).toBe(true);
    expect(() => validateTileIdList({ label: 'short list', width: 7, height: 5, tiles: Array(34).fill(0) }))
      .toThrow('short list: 34 tile IDs, expected 35');
    expect(readFileSync(resolve(STATIC, 'battle_animations.json'), 'utf8')).toBe(raw);
    expect(raw).toBe(JSON.stringify(file, null, 2) + '\n');
  });

  it('matches an independent source parse for all 202 commands and every table', () => {
    expect(file).toEqual(fromSource());
  });

  it('keeps all 128 DeltaXs ROM bytes, including the Petal Dance overrun window', () => {
    const table = Uint8Array.from(file.tables.fallingObjectsDeltaXs);
    expect(table).toHaveLength(128);
    expect([...table.slice(0, 9)]).toEqual(bytesFromSource('engine/battle/animations.asm', 'FallingObjects_DeltaXs'));
    expect(createHash('sha256').update(table).digest('hex')).toBe('f112f86a008a2a7d84deca72bb0a644f460e47fab55785116765318683412ca1');
  });

  it('pins the requested move and sub-animation examples against source-derived values', () => {
    const pound = file.animations.find(animation => animation.name === 'POUND')!;
    const struggle = file.animations.find(animation => animation.name === 'STRUGGLE')!;
    expect(pound.address).toBe(struggle.address);
    const thunderPunch = file.animations.find(animation => animation.name === 'THUNDERPUNCH')!;
    expect(thunderPunch.id).toBe(9);
    expect(thunderPunch.commands).toEqual([
      { kind: 'subanimation', tileset: 0, delay: 6, sound: 0x08, subanimation: 2 },
      { kind: 'specialEffect', effect: 0xfd, sound: 0xff },
      { kind: 'subanimation', tileset: 1, delay: 6, sound: 0xff, subanimation: 43 },
      { kind: 'specialEffect', effect: 0xfc, sound: 0xff },
    ]);
    const psychic = file.animations.find(animation => animation.id === 0x5e)!;
    expect(psychic.commands).toEqual([
      { kind: 'specialEffect', effect: 0xf8, sound: 0x5d },
      { kind: 'specialEffect', effect: 0xd8, sound: 0xff },
    ]);
    const reverse = file.subanimations.find(row => row.type === 4)!;
    const enemy = file.subanimations.find(row => row.type === 5)!;
    expect([reverse.id, reverse.type]).toEqual([16, 4]);
    expect([enemy.id, enemy.type]).toEqual([24, 5]);
    const largest = file.frameBlocks.reduce((max, row) => row.tiles.length > max.tiles.length ? row : max);
    expect([largest.id, largest.tiles.length]).toEqual([34, 19]);
  });

  it('pins each D8 row and the source-specific sound placement for Psychic, Night Shade and Psywave', () => {
    expect(file.animations.find(animation => animation.id === 0x5e)?.commands).toEqual([
      { kind: 'specialEffect', effect: 0xf8, sound: 0x5d },
      { kind: 'specialEffect', effect: 0xd8, sound: 0xff },
    ]);
    // The Confusion sound is on Night Shade's preceding $F8; its $D8 command uses NO_MOVE.
    expect(file.animations.find(animation => animation.id === 0x65)?.commands).toEqual([
      { kind: 'specialEffect', effect: 0xf8, sound: 0x5c },
      { kind: 'specialEffect', effect: 0xd8, sound: 0xff },
    ]);
    expect(file.animations.find(animation => animation.id === 0x95)?.commands).toEqual([
      { kind: 'subanimation', tileset: 0, delay: 6, sound: 0x2f, subanimation: 49 },
      { kind: 'specialEffect', effect: 0xd8, sound: 0x5c },
    ]);
  });

});

describe.skipIf(!ROM_PATH)('battle_animations ROM extraction (checkpoint-01a)', () => {
  let rom: Uint8Array, reader: BinaryReader;
  beforeAll(() => {
    rom = Uint8Array.from(readFileSync(ROM_PATH!));
    reader = new BinaryReader(rom.slice().buffer);
  });
  const word = (at: number): number => rom[at] | rom[at + 1] << 8;
  const target = (table: number, index: number): number => symToOffset(0x1e, word(table + index * 2));
  const animationPointer = (id: number): number => target(ATTACK_ANIMATION_POINTERS, id - 1);
  const subanimationPointer = (id: number): number => target(SUBANIMATION_POINTERS, id);
  const frameBlockPointer = (id: number): number => target(FRAME_BLOCK_POINTERS, id);

  it('extracts the exact committed data and pins each table to origin/symbols', () => {
    expect(extractBattleAnimations(reader)).toEqual(file);
    const offsets: [number, string][] = [
      [ATTACK_ANIMATION_POINTERS, 'AttackAnimationPointers'], [SUBANIMATION_POINTERS, 'SubanimationPointers'],
      [FRAME_BLOCK_POINTERS, 'FrameBlockPointers'], [FRAME_BLOCK_BASE_COORDS, 'FrameBlockBaseCoords'],
      [MOVE_ANIMATION_TILES_POINTERS, 'MoveAnimationTilesPointers'], [ANIMATION_ID_SPECIAL_EFFECTS, 'AnimationIdSpecialEffects'],
      [SPECIAL_EFFECT_POINTERS, 'SpecialEffectPointers'], [FLASH_SCREEN_LONG_MONOCHROME, 'FlashScreenLongMonochrome'],
      [FLASH_SCREEN_LONG_SGB, 'FlashScreenLongSGB'], [SPIRAL_BALL_COORDINATES, 'SpiralBallAnimationCoordinates'],
      [UPWARD_BALLS_X_PLAYER_TURN, 'UpwardBallsAnimXCoordinatesPlayerTurn'], [UPWARD_BALLS_X_ENEMY_TURN, 'UpwardBallsAnimXCoordinatesEnemyTurn'],
      [WAVY_SCREEN_LINE_OFFSETS, 'WavyScreenLineOffsets'], [FALLING_OBJECTS_DELTA_XS, 'FallingObjects_DeltaXs'],
      [FALLING_OBJECTS_INITIAL_X_COORDS, 'FallingObjects_InitialXCoords'], [FALLING_OBJECTS_INITIAL_MOVEMENT_DATA, 'FallingObjects_InitialMovementData'],
      [TILE_ID_LIST_POINTER_TABLE, 'TileIDListPointerTable'], [MON_TILES, 'MonTiles'],
      [SLIDE_DOWN_MON_TILES_7X5, 'SlideDownMonTiles_7x5'], [SLIDE_DOWN_MON_TILES_7X3, 'SlideDownMonTiles_7x3'],
    ];
    for (const [offset, label] of offsets) expect(offset).toBe(symbolOffset(label));
    expect(BG_MAP_ATTRIBUTES_POINTERS).toBe(symbolOffset('BGMapAttributesPointers'));
    expect(BG_MAP_ATTRIBUTES_POINTERS_LD).toBe(symbolOffset('LoadBGMapAttributes'));
    expect(BG_MAP_ATTRIBUTES_BATTLE).toBe(symbolOffset('BGMapAttributes_Battle'));
    expect(BG_MAP_ATTRIBUTES_SHAKE_ENEMY_HUD).toBe(symbolOffset('BGMapAttributes_ShakeEnemyHUD'));
    const operands: [number, string][] = [
      [ATTACK_ANIMATION_POINTERS_LD, 'AttackAnimationPointers'], [SPECIAL_EFFECT_POINTERS_LD, 'SpecialEffectPointers'],
      [SUBANIMATION_POINTERS_LD, 'SubanimationPointers'], [ANIMATION_ID_SPECIAL_EFFECTS_LD, 'AnimationIdSpecialEffects'],
      [FRAME_BLOCK_POINTERS_LD, 'FrameBlockPointers'],
      [FRAME_BLOCK_BASE_COORDS_LD, 'FrameBlockBaseCoords'], [MOVE_ANIMATION_TILES_POINTERS_LD, 'MoveAnimationTilesPointers'],
      [FLASH_SCREEN_LONG_MONOCHROME_LD, 'FlashScreenLongMonochrome'], [FLASH_SCREEN_LONG_SGB_LD, 'FlashScreenLongSGB'],
      [SPIRAL_BALL_COORDINATES_LD, 'SpiralBallAnimationCoordinates'], [UPWARD_BALLS_X_PLAYER_TURN_LD, 'UpwardBallsAnimXCoordinatesPlayerTurn'],
      [UPWARD_BALLS_X_ENEMY_TURN_LD, 'UpwardBallsAnimXCoordinatesEnemyTurn'], [WAVY_SCREEN_LINE_OFFSETS_LD, 'WavyScreenLineOffsets'],
      [FALLING_OBJECTS_DELTA_XS_LD, 'FallingObjects_DeltaXs'], [FALLING_OBJECTS_INITIAL_X_COORDS_LD, 'FallingObjects_InitialXCoords'],
      [FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD, 'FallingObjects_InitialMovementData'],
      [GET_TILE_ID_LIST_LD, 'TileIDListPointerTable'],
    ];
    for (const [instruction, label] of operands) expect(word(instruction + 1)).toBe(symbolAddress(label));
    expect(word(BG_MAP_ATTRIBUTES_POINTERS_LD + 1)).toBe(symbolAddress('BGMapAttributesPointers'));
    for (const list of file.tables.tileIdLists) {
      const pointer = TILE_ID_LIST_POINTER_TABLE + list.index * 3;
      const packed = rom[pointer + 2];
      expect(word(pointer)).toBe(symbolAddress(list.label));
      expect([packed & 0x0f, packed >>> 4]).toEqual([list.width, list.height]);
      expect([...rom.subarray(symbolOffset(list.label), symbolOffset(list.label) + list.width * list.height)])
        .toEqual(list.tiles);
    }
    for (const animation of file.animations)
      expect(target(ATTACK_ANIMATION_POINTERS, animation.id - 1)).toBe(symbolOffset(animation.name === 'POUND' ? 'PoundAnim' :
        body('data/moves/animations.asm', 'AttackAnimationPointers').filter(line => line.startsWith('dw '))[animation.id - 1].slice(3)));
    expect([rom[MOVE_ANIMATION_TILES_POINTERS], word(MOVE_ANIMATION_TILES_POINTERS + 1), rom[MOVE_ANIMATION_TILES_POINTERS + 3],
      rom[MOVE_ANIMATION_TILES_POINTERS + 4], word(MOVE_ANIMATION_TILES_POINTERS + 5), rom[MOVE_ANIMATION_TILES_POINTERS + 7],
      rom[MOVE_ANIMATION_TILES_POINTERS + 8], word(MOVE_ANIMATION_TILES_POINTERS + 9), rom[MOVE_ANIMATION_TILES_POINTERS + 11]])
      .toEqual([79, symbolAddress('MoveAnimationTiles0'), 0xff, 79, symbolAddress('MoveAnimationTiles1'), 0xff,
        64, symbolAddress('MoveAnimationTiles2'), 0xff]);
  });

  it('pins all six OAM effect tables and the complete DeltaXs overrun window to ROM bytes', () => {
    const tables: [string, number, readonly number[], number][] = [
      ['SpiralBallAnimationCoordinates', SPIRAL_BALL_COORDINATES, file.tables.spiralBallCoordinates, 43],
      ['UpwardBallsAnimXCoordinatesPlayerTurn', UPWARD_BALLS_X_PLAYER_TURN, file.tables.upwardBallsXPlayerTurn, 7],
      ['UpwardBallsAnimXCoordinatesEnemyTurn', UPWARD_BALLS_X_ENEMY_TURN, file.tables.upwardBallsXEnemyTurn, 7],
      ['FallingObjects_InitialXCoords', FALLING_OBJECTS_INITIAL_X_COORDS, file.tables.fallingObjectsInitialXCoords, 20],
      ['FallingObjects_InitialMovementData', FALLING_OBJECTS_INITIAL_MOVEMENT_DATA, file.tables.fallingObjectsInitialMovementData, 20],
      ['FallingObjects_DeltaXs', FALLING_OBJECTS_DELTA_XS, file.tables.fallingObjectsDeltaXs, 128],
    ];
    for (const [label, offset, values, length] of tables) {
      expect(offset, label).toBe(symbolOffset(label));
      expect(values, label).toHaveLength(length);
      expect(values, label).toEqual([...rom.subarray(offset, offset + length)]);
    }
    expect(file.tables.fallingObjectsDeltaXs.slice(9, 62)).toEqual([...rom.subarray(FALLING_OBJECTS_DELTA_XS + 9, FALLING_OBJECTS_DELTA_XS + 62)]);
  });

  it('pins all 33 WavyScreenLineOffsets ROM bytes at 1e:578e, including the $80 terminator', () => {
    const expected = [
      0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 2, 1, 1, 1,
      0, 0, 0, 0, 0, 0xff, 0xff, 0xff, 0xfe, 0xfe, 0xfe, 0xfe, 0xfe, 0xff, 0xff, 0xff, 0x80,
    ];
    expect(WAVY_SCREEN_LINE_OFFSETS).toBe(symbolOffset('WavyScreenLineOffsets'));
    expect(WAVY_SCREEN_LINE_OFFSETS).toBe(symToOffset(0x1e, 0x578e));
    expect(file.tables.wavyScreenLineOffsets).toEqual(expected);
    expect([...rom.subarray(WAVY_SCREEN_LINE_OFFSETS, WAVY_SCREEN_LINE_OFFSETS + 33)]).toEqual(expected);
  });

  it('pins both CGB battle packets, their pointer entries, and ShakeEnemyHUD rows 12–17 at 2f:7390–744f', () => {
    const packetRows = [
      { name: 'battle', index: 10, address: 0x6960, displacement: 0x000d },
      { name: 'shakeEnemyHud', index: 12, address: 0x6fc0, displacement: 0x024d },
    ] as const;
    for (const { name, index, address, displacement } of packetRows) {
      const pointerAt = BG_MAP_ATTRIBUTES_POINTERS + index * 2;
      const headerAt = symToOffset(0x2f, address);
      const expected = file.tables.bgMapAttributes[name];
      expect(word(pointerAt)).toBe(address);
      expect([...rom.subarray(headerAt, headerAt + 3)]).toEqual([0x23, displacement & 0xff, displacement >> 8]);
      expect([...rom.subarray(headerAt + 16, headerAt + 16 + 576)]).toEqual(expected.bg0);
      const bg1At = headerAt + 3 + displacement;
      expect([...rom.subarray(bg1At, bg1At + 576)]).toEqual(expected.bg1);
    }
    const shakeBg1 = symToOffset(0x2f, 0x7210);
    expect(shakeBg1 + 12 * 32).toBe(symToOffset(0x2f, 0x7390));
    expect(shakeBg1 + 18 * 32).toBe(symToOffset(0x2f, 0x7450));
    expect([...rom.subarray(shakeBg1 + 12 * 32, shakeBg1 + 18 * 32)])
      .toEqual(file.tables.bgMapAttributes.shakeEnemyHud.bg1.slice(12 * 32));
    expect(file.tables.bgMapAttributes.battle.bg0).toEqual(BATTLE_BG_ATTRIBUTES);
    expect(file.tables.bgMapAttributes.battle.bg1).toEqual(BATTLE_BG_ATTRIBUTES);
  });

  it('pins the four trade animation command bytes and AnimationIdSpecialEffects rows', () => {
    const expected: [number, string, number, number, number][] = [
      [0xaa, 'TradeHidePokemon', 6, 72, 0x86], [0xab, 'TradeShakePokeball', 4, 73, 0x84],
      [0xac, 'TradeJumpPokeball', 6, 74, 0x86], [0xad, '', 6, 75, 0x86],
    ];
    const sourceRows = body('data/battle_anims/special_effects.asm', 'AnimationIdSpecialEffects');
    const rows: [number, number][] = [];
    for (let at = symbolOffset('AnimationIdSpecialEffects'); rom[at] !== 0xff; at += 3) rows.push([rom[at], word(at + 1)]);
    for (const [id, effect, delay, subanimation, opcode] of expected) {
      const animation = file.animations.find(row => row.id === id)!;
      expect(animation.commands).toEqual([{ kind: 'subanimation', tileset: 2, delay, sound: 0xff, subanimation }]);
      expect([...rom.subarray(animationPointer(id), animationPointer(id) + 4)]).toEqual([opcode, 0xff, subanimation, 0xff]);
      expect(rows.filter(([rowId]) => rowId === id)).toEqual(effect ? [[id, symbolAddress(effect)]] : []);
      if (effect) expect(sourceRows.some(row => row.replace(/\s+/g, ' ') === `anim_special_effect ${animation.name}, ${effect}`)).toBe(true);
    }
  });

  it("pins POOF_ANIM's special-effect row and DoPoofSpecialEffects' counter and sound", () => {
    const rows: [number, number][] = [];
    for (let at = symbolOffset('AnimationIdSpecialEffects'); rom[at] !== 0xff; at += 3) rows.push([rom[at], word(at + 1)]);
    expect(rows.filter(([id]) => id === 0xc3)).toEqual([[0xc3, symbolAddress('DoPoofSpecialEffects')]]);
    const at = symbolOffset('DoPoofSpecialEffects'), counter = symbolAddress('wSubAnimCounter'), playSound = symbolAddress('PlaySound');
    // ld a, [wSubAnimCounter]; cp 5; ret nz; ld a, SFX_BALL_POOF; jp PlaySound
    expect([...rom.subarray(at, at + 11)]).toEqual([0xfa, counter & 255, counter >> 8, 0xfe, 5, 0xc0, 0x3e, 0x93, 0xc3,
      playSound & 255, playSound >> 8]);
  });

  it('pins MinimizedMonSprite and both routines that copy it', () => {
    expect([ANIMATION_MINIMIZE_MON, MINIMIZED_MON_SPRITE]).toEqual([symbolOffset('AnimationMinimizeMon'), symbolOffset('MinimizedMonSprite')]);
    const sprite = symbolAddress('MinimizedMonSprite'), length = symbolAddress('MinimizedMonSpriteEnd') - sprite;
    // ld de, MinimizedMonSprite; ld c, MinimizedMonSpriteEnd - MinimizedMonSprite
    const load = [0x11, sprite & 255, sprite >> 8, 0x0e, length];
    expect([length, ...rom.subarray(ANIMATION_MINIMIZE_MON + 16, ANIMATION_MINIMIZE_MON + 21)]).toEqual([5, ...load]);
    // HideSubstituteShowMonAnim's .monIsMinimized copies the same rows; ReshowSubstituteAnim follows it.
    const hide = symbolOffset('HideSubstituteShowMonAnim'), end = symbolOffset('ReshowSubstituteAnim'), code = [...rom.subarray(hide, end)];
    const hits = code.flatMap((_, index) => load.every((value, byteIndex) => code[index + byteIndex] === value) ? [index] : []);
    expect(hits).toHaveLength(1);
  });

  it('decodes the committed tileset-1 PNG from the ROM 2bpp bytes', () => {
    const png = PNG.sync.read(readFileSync(resolve(STATIC, 'gfx/battle/move_anim_1.png')));
    const pixels = new Uint8Array(128 * 40 * 4), shades = [255, 170, 85, 0];
    for (let tile = 0; tile < 79; tile++) for (let row = 0; row < 8; row++) {
      const lo = rom[MOVE_ANIM_TILES_1 + tile * 16 + row * 2], hi = rom[MOVE_ANIM_TILES_1 + tile * 16 + row * 2 + 1];
      for (let col = 0; col < 8; col++) {
        const bit = 7 - col, shade = ((hi >> bit) & 1) * 2 + ((lo >> bit) & 1), x = (tile % 16) * 8 + col, y = Math.floor(tile / 16) * 8 + row;
        const at = (y * 128 + x) * 4;
        pixels[at] = pixels[at + 1] = pixels[at + 2] = shades[shade]; pixels[at + 3] = 255;
      }
    }
    expect([png.width, png.height]).toEqual([128, 40]);
    expect(png.data).toEqual(Buffer.from(pixels));
  });

  const codeOperands: [string, number][] = [
    ['AttackAnimationPointers', ATTACK_ANIMATION_POINTERS_LD], ['SpecialEffectPointers', SPECIAL_EFFECT_POINTERS_LD],
    ['SubanimationPointers', SUBANIMATION_POINTERS_LD], ['AnimationIdSpecialEffects', ANIMATION_ID_SPECIAL_EFFECTS_LD],
    ['FrameBlockPointers', FRAME_BLOCK_POINTERS_LD], ['FrameBlockBaseCoords', FRAME_BLOCK_BASE_COORDS_LD],
    ['MoveAnimationTilesPointers', MOVE_ANIMATION_TILES_POINTERS_LD], ['FlashScreenLongMonochrome', FLASH_SCREEN_LONG_MONOCHROME_LD],
    ['FlashScreenLongSGB', FLASH_SCREEN_LONG_SGB_LD], ['SpiralBallAnimationCoordinates', SPIRAL_BALL_COORDINATES_LD],
    ['UpwardBallsAnimXCoordinatesPlayerTurn', UPWARD_BALLS_X_PLAYER_TURN_LD],
    ['UpwardBallsAnimXCoordinatesEnemyTurn', UPWARD_BALLS_X_ENEMY_TURN_LD], ['WavyScreenLineOffsets', WAVY_SCREEN_LINE_OFFSETS_LD],
    ['FallingObjects_DeltaXs', FALLING_OBJECTS_DELTA_XS_LD], ['FallingObjects_InitialXCoords', FALLING_OBJECTS_INITIAL_X_COORDS_LD],
    ['FallingObjects_InitialMovementData', FALLING_OBJECTS_INITIAL_MOVEMENT_DATA_LD],
    ['TileIDListPointerTable', GET_TILE_ID_LIST_LD],
  ];
  const movedOperandCases = codeOperands.map(([label, instruction]) => [
    `a moved ${label} code operand`, (changed: Uint8Array) => { changed[instruction + 1] ^= 1; }, 'code operand',
  ] as [string, (r: Uint8Array) => void, string]);
  const set = (offset: number | (() => number), value: number) => (changed: Uint8Array) => {
    changed[typeof offset === 'function' ? offset() : offset] = value;
  };
  // A special-effect opcode outside $D8-$FE cannot be represented: below $D8 it is a subanimation byte, and $FF terminates the stream.
  it.each<[string, (r: Uint8Array) => void, string]>([
    ['a move sound above $A5', set(() => animationPointer(1) + 1, 0xa6), 'invalid move sound byte'],
    ['a missing terminator', changed => {
      const start = animationPointer(0xaa);
      for (let i = 0; i < 17 * 3; i++) changed[start + i] = [0x04, 0xff, 0x0a][i % 3];
    }, 'TRADE_BALL_DROP_ANIM: missing terminator'],
    ['tileset index 3', set(() => animationPointer(1), 0xc4), 'invalid tileset 3'],
    ['an invalid subanimation type', set(() => subanimationPointer(0), 0xc6), 'invalid type 6'],
    ['an invalid frame block mode', set(() => subanimationPointer(0) + 3, 5), 'invalid frame block mode 5'],
    ['an empty frame block', set(() => frameBlockPointer(6), 0), 'invalid tile count 0'],
    ['a tileset 2 pointer alias $0237', set(MOVE_ANIMATION_TILES_POINTERS + 10, 0x02), 'tileset 2: pointer is not MoveAnimationTiles0'],
    ['a tileset 2 pointer alias $8237', set(MOVE_ANIMATION_TILES_POINTERS + 10, 0x82), 'tileset 2: pointer is not MoveAnimationTiles0'],
    ['a tileset 2 pointer alias $c237', set(MOVE_ANIMATION_TILES_POINTERS + 10, 0xc2), 'tileset 2: pointer is not MoveAnimationTiles0'],
    ['a moved tileset 0 pointer', set(MOVE_ANIMATION_TILES_POINTERS + 1, 0x38), 'tileset 0: pointer is not MoveAnimationTiles0'],
    ['a moved tileset 1 pointer', set(MOVE_ANIMATION_TILES_POINTERS + 5, 0x28), 'tileset 1: pointer is not MoveAnimationTiles1'],
    ['a moved tileset 2 pointer', set(MOVE_ANIMATION_TILES_POINTERS + 9, 0x38), 'tileset 2: pointer is not MoveAnimationTiles0'],
    ['a tileset 1 pointer alias to MoveAnimationTiles0', changed => {
      changed[MOVE_ANIMATION_TILES_POINTERS + 5] = 0x37; changed[MOVE_ANIMATION_TILES_POINTERS + 6] = 0x42;
    }, 'tileset 1: pointer is not MoveAnimationTiles1'],
    ['a sub-animation with no frame blocks', set(() => subanimationPointer(0), 0x40), 'no frame blocks'],
    ['a sub-animation pointer outside the bank', changed => {
      changed[SUBANIMATION_POINTERS + 20] = 0; changed[SUBANIMATION_POINTERS + 21] = 0;
    }, 'is outside bank $1e'],
    ['a frame block over 40 tiles', set(() => frameBlockPointer(6), 41), 'invalid tile count 41'],
    ['a moved ld de opcode', set(ANIMATION_MINIMIZE_MON + 16, 0x21), 'ld de / ld c are not where they were traced'],
    ['a different minimized sprite pointer', set(ANIMATION_MINIMIZE_MON + 17, 0x94), 'is not MinimizedMonSprite'],
    ['a different minimized sprite row count', set(ANIMATION_MINIMIZE_MON + 20, 6), 'MinimizedMonSprite: 6 rows, not 5'],
    ['a moved TileIDListPointerTable pointer', changed => { changed[TILE_ID_LIST_POINTER_TABLE] ^= 1; }, 'MonTiles: pointer'],
    ['a malformed MonTiles width/height byte', changed => { changed[TILE_ID_LIST_POINTER_TABLE + 2] ^= 1; }, 'MonTiles: dimensions'],
    ...movedOperandCases,
    ['a missing FlashScreenLongSGB terminator', set(FLASH_SCREEN_LONG_SGB + 12, 0), 'FlashScreenLongSGB: expected $1 terminator'],
    // Grok's review (note 203 §9, mutation 8): a witness for every other terminated table.
    ['a missing FlashScreenLongMonochrome terminator', set(FLASH_SCREEN_LONG_MONOCHROME + 12, 0),
      'FlashScreenLongMonochrome: expected $1 terminator'],
    ['a missing SpiralBallAnimationCoordinates terminator', set(SPIRAL_BALL_COORDINATES + 42, 0),
      'SpiralBallAnimationCoordinates: expected $ff terminator'],
    ['a missing UpwardBallsAnimXCoordinatesPlayerTurn terminator', set(UPWARD_BALLS_X_PLAYER_TURN + 6, 0),
      'UpwardBallsAnimXCoordinatesPlayerTurn: expected $ff terminator'],
    ['a missing UpwardBallsAnimXCoordinatesEnemyTurn terminator', set(UPWARD_BALLS_X_ENEMY_TURN + 6, 0),
      'UpwardBallsAnimXCoordinatesEnemyTurn: expected $ff terminator'],
    ['a missing WavyScreenLineOffsets terminator', set(WAVY_SCREEN_LINE_OFFSETS + 32, 0),
      'WavyScreenLineOffsets: expected $80 terminator'],
  ])('fails loudly on %s', (_, mutate, message) => {
    const changed = rom.slice();
    mutate(changed);
    expect(() => extractBattleAnimations(new BinaryReader(changed.buffer))).toThrow(message);
  });
});

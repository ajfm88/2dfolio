import { describe, expect, it, afterEach, vi } from 'vitest';
vi.mock('../renderer', () => ({ loadTileset: vi.fn(), getCtx: vi.fn(), getScale: vi.fn() }));
vi.mock('../menus', () => ({ drawBox: vi.fn() }));
import { selectPikachuEmotion, pikachuAnimScriptFor } from './pikachu_happiness';
import { BILL_EMOTIONS, billEmotionCry, applyPikachuEmotionFollowCheck } from './pikachu_emotion';
import { disablePikachuFollowing, enablePikachuFollowing, isPikachuFollowingDisabled } from './pikachu_following';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PikachuMovementData } from '../rom/extractors/pikachu_movement';
import { PikachuMovementRun, createPikachuMovementWork, decodePikachuMovementProgram, SPRITE_FACING } from './pikachu_movement';
import type { BattlePokemon } from '../battle';

afterEach(() => enablePikachuFollowing());

const movement: PikachuMovementData = JSON.parse(readFileSync(resolve(__dirname, '../../data/pikachu_movement.json'), 'utf8'));
const programs = [
  ['billsHouseConfused', [0x00, 0x20, 0x20, 0x20, 0x1e, 0x3f], [208, 144, 13, 9, SPRITE_FACING.up]],
  ['billsHouseWatchPlayer1', [0x00, 0x1f, 0x1d, 0x38, 0x3f], [144, 176, 9, 11, SPRITE_FACING.right]],
  ['billsHouseWatchPlayer2', [0x00, 0x1e, 0x1f, 0x1f, 0x1d, 0x38, 0x3f], [128, 160, 8, 10, SPRITE_FACING.right]],
  ['billsHouseEnterSeparatorDown', [0x00, 0x1e, 0x1e, 0x1e, 0x3f], [160, 112, 10, 7, SPRITE_FACING.up]],
  ['billsHouseEnterSeparatorNotDown', [0x00, 0x1e, 0x1f, 0x1e, 0x1e, 0x20, 0x36, 0x3f], [160, 112, 10, 7, SPRITE_FACING.up]],
  ['billsHouseExitSeparator', [0x00, 0x37, 0x3f], [160, 160, 10, 10, SPRITE_FACING.left]],
] as const;

describe('Bill house Pikachu movement', () => {
  for (const [id, bytes, final] of programs) it(`${id}: exact bytes, decoding and final position/facing`, () => {
    const program = movement.programs[id];
    expect(program).toEqual(bytes);
    expect(decodePikachuMovementProgram(movement.commands, program)).toHaveLength(bytes.length - 1);
    const sprite = { x: 160, y: 160, mapX: 10, mapY: 10, facing: SPRITE_FACING.up, image: SPRITE_FACING.up,
      intra: 0, anim: 0, grass: false };
    const run = new PikachuMovementRun(movement, program, sprite, createPikachuMovementWork());
    for (let frame = 0; frame < 200; frame++) if (run.tick()) break;
    expect([sprite.x, sprite.y, sprite.mapX, sprite.mapY, sprite.facing]).toEqual(final);
  });
});

describe('Bill house Pikachu emotions', () => {
  it('has the five ASM cry, dummy2, face and subcommand rows', () => {
    expect(BILL_EMOTIONS).toEqual({
      22: { cry: 4, dummy2: true, subcommands: [] }, // D2 checkpoint-02: PikachuEmotionScared
      23: { cry: 19, dummy2: true, subcommands: ['SHOWMAPVIEW'] },
      27: { cry: 9, dummy2: true, subcommands: [] },
      31: { cry: 19, dummy2: false, subcommands: ['SHOWMAPVIEW', 'CHECKBILLSHOUSE'] },
      32: { cry: 26, dummy2: false, subcommands: [] },
    });
    expect([22, 23, 27, 31, 32].map(billEmotionCry)).toEqual([4, 19, 9, 19, 26]);
  });

  it('has a committed clip for every cry an emotion asks for, the Fan Club\'s PikachuCry5 included', () => {
    for (const cry of [5, ...Object.values(BILL_EMOTIONS).map(row => row.cry)])
      expect(existsSync(`static/audio/pikachu_cries/pikachu_cry_${cry}.json`), `clip ${cry}`).toBe(true);
  });

  it('uses the BG frame lists and durations for Confused and Surprised', () => {
    const confused = pikachuAnimScriptFor(23);
    expect(confused).toMatchObject({ baseFace: '/gfx/pikachu/unknown_e718f.png', duration: 70,
      frames: [{ overlay: null, ticks: 16 }, { overlay: 0, ticks: 16 },
        { overlay: null, ticks: 16 }, { overlay: 0, ticks: 16 }] });
    expect(confused.overlays[0].path).toBe('/gfx/pikachu/unknown_e731f.png');
    expect(pikachuAnimScriptFor(27)).toMatchObject({ baseFace: '/gfx/pikachu/unknown_f0abf.png', duration: 30,
      overlays: [{ path: '/gfx/pikachu/unknown_f0b64.png' }],
      frames: [{ overlay: null, ticks: 4 }, { overlay: 0, ticks: 100 }] });
    for (const id of [31, 32]) expect(pikachuAnimScriptFor(id)).toEqual(confused);
  });

  it('selects Bill states before status, only when following is disabled', () => {
    disablePikachuFollowing();
    expect(selectPikachuEmotion([], 'BillsHouse', { script: 5, metBill2: false })).toBe(27);
    expect(selectPikachuEmotion([], 'BillsHouse', { script: 0, metBill2: true })).toBe(23);
    expect(selectPikachuEmotion([], 'BillsHouse', { script: 1, metBill2: false })).toBe(32);
    expect(selectPikachuEmotion([], 'BillsHouse', { script: 9, metBill2: true })).toBe(31);
    expect(selectPikachuEmotion([], 'PewterPokecenter')).toBe(26);
    expect(selectPikachuEmotion([], 'Route25', { script: 5, metBill2: false })).not.toBe(27);
    enablePikachuFollowing();
    expect(selectPikachuEmotion([], 'BillsHouse', { script: 5, metBill2: false })).toBe(selectPikachuEmotion([]));
    const asleep = [{ species: { id: 25 }, status: 'SLP' }] as BattlePokemon[];
    expect(selectPikachuEmotion(asleep, 'BillsHouse', { script: 5, metBill2: false })).toBe(11);
    disablePikachuFollowing();
    expect(selectPikachuEmotion(asleep, 'BillsHouse', { script: 5, metBill2: false })).toBe(27);
  });

  it('only Confused2 reenables following in Bill house; Pewter 26 stays map gated', () => {
    for (const id of [23, 27, 32]) {
      disablePikachuFollowing(); applyPikachuEmotionFollowCheck(id, 'BillsHouse');
      expect(isPikachuFollowingDisabled()).toBe(true);
    }
    applyPikachuEmotionFollowCheck(31, 'Route25');
    expect(isPikachuFollowingDisabled()).toBe(true);
    applyPikachuEmotionFollowCheck(31, 'BillsHouse');
    expect(isPikachuFollowingDisabled()).toBe(false);
    disablePikachuFollowing(); applyPikachuEmotionFollowCheck(26, 'BillsHouse');
    expect(isPikachuFollowingDisabled()).toBe(true);
    applyPikachuEmotionFollowCheck(26, 'PewterPokecenter');
    expect(isPikachuFollowingDisabled()).toBe(false);
  });
});

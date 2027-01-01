import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }));
import type { MapData } from '../core';
import { getMapMusic } from '../main';
import { resolveLastMap } from '../rom/extractors/maps';
import { MAP_TEXT_PTRS } from '../rom/rom_offsets';
import { getMapPalette } from '../renderer/palettes';
import { cinnabarGymGateBlocks, gateFlag } from '../story/cinnabar_gym';

// H2 checkpoint-04 (note 428 §22.3): Blaine's Gym as data, and the six gates' block list.
const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;

it('extracts the Gym: header, warps, people, hidden events in the cartridge order, music and palette', () => {
  const gym = map('CinnabarGym');
  expect(gym).toMatchObject({ width: 10, height: 9, tileset: 'FACILITY', borderBlock: 0x2e, connections: [], signs: [],
    warps: [
      { x: 16, y: 17, destMap: 'CinnabarIsland', destWarpId: 1 },
      { x: 17, y: 17, destMap: 'CinnabarIsland', destWarpId: 1 },
    ] });
  expect(resolveLastMap('CinnabarGym')).toBe('CinnabarIsland');
  expect(MAP_TEXT_PTRS.CinnabarGym).toMatchObject({ bank: 0x1d, count: 12 });
  expect([getMapMusic('CinnabarGym'), getMapPalette('CinnabarGym')]).toEqual(['gym', 'CINNABAR']);

  expect(gym.npcs.map(n => [n.id, n.textId, n.sprite, n.x, n.y, n.movement, n.direction, n.trainerClass])).toEqual([
    ['blaine', 1, 'silph_president', 3, 3, 'stay', 'down', undefined],
    ['super_nerd1', 2, 'super_nerd', 17, 2, 'stay', 'down', undefined],
    ['super_nerd2', 3, 'super_nerd', 17, 8, 'stay', 'down', undefined],
    ['super_nerd3', 4, 'super_nerd', 11, 4, 'stay', 'down', undefined],
    ['super_nerd4', 5, 'super_nerd', 11, 8, 'stay', 'down', undefined],
    ['super_nerd5', 6, 'super_nerd', 11, 14, 'stay', 'down', undefined],
    ['super_nerd6', 7, 'super_nerd', 3, 14, 'stay', 'down', undefined],
    ['super_nerd7', 8, 'super_nerd', 3, 8, 'stay', 'down', undefined],
    ['gym_guide', 9, 'gym_guide', 16, 13, 'stay', 'down', undefined],
  ]);
  expect(gym.hiddenEvents?.map(e => [e.x, e.y, e.scriptId, e.facing, e.argument])).toEqual([
    [17, 13, 'CINNABAR_GYM_STATUES', 'up', undefined],
    [15, 7, 'CINNABAR_QUIZ', 'up', 0x01],
    [10, 1, 'CINNABAR_QUIZ', 'up', 0x12],
    [9, 7, 'CINNABAR_QUIZ', 'up', 0x13],
    [9, 13, 'CINNABAR_QUIZ', 'up', 0x14],
    [1, 13, 'CINNABAR_QUIZ', 'up', 0x05],
    [1, 7, 'CINNABAR_QUIZ', 'up', 0x16],
  ]);
});

it('holds the seven trainers\' parties and Blaine\'s, as data/trainers/parties.asm has them', () => {
  const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, { parties: { species: string; level: number }[][] }>;
  const party = (cls: string, index: number) => trainers[cls]!.parties[index]!.map(m => `${m.species} ${m.level}`);
  expect([['SUPER_NERD', 8], ['BURGLAR', 3], ['SUPER_NERD', 9], ['BURGLAR', 4], ['SUPER_NERD', 10], ['BURGLAR', 5], ['SUPER_NERD', 11]]
    .map(([cls, index]) => party(cls as string, index as number))).toEqual([
    ['VULPIX 36', 'VULPIX 36', 'NINETALES 36'],
    ['GROWLITHE 36', 'VULPIX 36', 'NINETALES 36'],
    ['PONYTA 34', 'CHARMANDER 34', 'VULPIX 34', 'GROWLITHE 34'],
    ['PONYTA 41'],
    ['RAPIDASH 41'],
    ['VULPIX 37', 'GROWLITHE 37'],
    ['GROWLITHE 37', 'VULPIX 37'],
  ]);
  expect(party('BLAINE', 0)).toEqual(['NINETALES 48', 'RAPIDASH 50', 'ARCANINE 54']);
});

it('writes the six gate blocks from gate 6 down to gate 1, each at its own place and closed block', () => {
  // UpdateCinnabarGymGateTileBlocks_ (engine/events/hidden_events/cinnabar_gym_quiz.asm:160-218): an open gate is $0e.
  const closed = [
    { x: 2, y: 3, block: 0x54 }, { x: 2, y: 6, block: 0x54 }, { x: 3, y: 8, block: 0x5f },
    { x: 6, y: 6, block: 0x54 }, { x: 6, y: 3, block: 0x54 }, { x: 9, y: 3, block: 0x54 },
  ];
  expect(cinnabarGymGateBlocks(() => false)).toEqual(closed);
  for (let gate = 1; gate <= 6; gate++) {
    const open = cinnabarGymGateBlocks(flag => flag === gateFlag(gate));
    expect(open, `gate ${gate} open`).toEqual(closed.map((b, i) => i === 6 - gate ? { ...b, block: 0x0e } : b));
  }
  // The map's own data has every gate open: the script is what closes them.
  const gym = map('CinnabarGym');
  expect(closed.map(({ x, y }) => gym.blocks[y * gym.width + x])).toEqual(Array(6).fill(0x0e));
});

import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { Bag } from '../items';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { TOGGLE } from '../overworld/toggleable_objects';
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { viridianGymGiovanniPostBattle, VIRIDIAN_GYM } from './viridian_gym';

const map = JSON.parse(readFileSync('data/maps/ViridianGym.json', 'utf8')) as MapData;
const spinnerFile = JSON.parse(readFileSync('data/spinner_arrows.json', 'utf8')) as {
  maps: Record<string, { arrows: { x: number; y: number; movementPointer: number }[];
    movementLists: Record<string, number[]> }>;
  gym: { sourceAddress: number; sourceBank: number; destinationTile: number; animatedTile: number | null }[];
};
const trainers = JSON.parse(readFileSync('data/trainers.json', 'utf8')) as Record<string, {
  parties: { species: string; level: number; moveOverrides?: Record<string, string> }[][];
}>;
const ctx = (...flags: string[]): TextHandlerContext => ({ hasFlag: flag => flags.includes(flag), bag: new Bag(),
  ownedCount: 1, facing: 'up', step: { x: 2, y: 2 }, party: [] });
const flatten = (commands: ScriptCommand[]): ScriptCommand[] => commands.flatMap(command => [command,
  ...(command.type === 'giveItem' ? [...flatten(command.successCommands ?? []), ...flatten(command.failCommands ?? [])] : [])]);

it('extracts the Gym, its two warps, statues, people, toggle rows, text table and all nine trainer parties', () => {
  expect([map.name, map.width, map.height, map.tileset, map.borderBlock, map.signs]).toEqual(['ViridianGym', 10, 9, 'GYM', 3, []]);
  expect(map.warps).toEqual([
    { x: 16, y: 17, destMap: 'ViridianCity', destWarpId: 4 },
    { x: 17, y: 17, destMap: 'ViridianCity', destWarpId: 4 },
  ]);
  expect(map.hiddenEvents).toEqual([
    { x: 15, y: 15, scriptId: 'VIRIDIAN_GYM_STATUES', facing: 'up' },
    { x: 18, y: 15, scriptId: 'VIRIDIAN_GYM_STATUES', facing: 'up' },
  ]);
  const rows = map.npcs.map(npc => [npc.id, npc.objectId, npc.x, npc.y, npc.direction, npc.trainerClass,
    npc.trainerParty, npc.sightRange, npc.item]);
  expect(rows).toEqual([
    ['giovanni', 1, 2, 1, 'down', undefined, undefined, undefined, undefined],
    ['cooltrainer_m1', 2, 12, 7, 'down', 'COOLTRAINER_M', 8, 4, undefined],
    ['hiker1', 3, 11, 11, 'up', 'BLACKBELT', 5, 4, undefined],
    ['rocker1', 4, 10, 7, 'down', 'TAMER', 2, 4, undefined],
    ['hiker2', 5, 3, 7, 'left', 'BLACKBELT', 6, 2, undefined],
    ['cooltrainer_m2', 6, 13, 5, 'right', 'COOLTRAINER_M', 9, 3, undefined],
    ['hiker3', 7, 10, 1, 'down', 'BLACKBELT', 7, 4, undefined],
    ['rocker2', 8, 2, 16, 'right', 'TAMER', 3, 3, undefined],
    ['cooltrainer_m3', 9, 6, 5, 'down', 'COOLTRAINER_M', 0, 4, undefined],
    ['gym_guide', 10, 16, 15, 'down', undefined, undefined, undefined, undefined],
    ['revive', 11, 16, 9, undefined, undefined, undefined, undefined, 'REVIVE'],
  ]);
  const partyRows = [
    ['COOLTRAINER_M', 8], ['BLACKBELT', 5], ['TAMER', 2], ['BLACKBELT', 6], ['COOLTRAINER_M', 9],
    ['BLACKBELT', 7], ['TAMER', 3], ['COOLTRAINER_M', 0], ['GIOVANNI', 2],
  ] as const;
  expect(partyRows.map(([name, index]) => trainers[name]!.parties[index]!.map(mon => [mon.species, mon.level]))).toEqual([
    [['SANDSLASH', 39], ['DUGTRIO', 39]], [['MACHOP', 40], ['MACHOKE', 40]], [['RHYHORN', 43]],
    [['MACHOKE', 43]], [['RHYHORN', 43]], [['MACHOKE', 38], ['MACHOP', 38], ['MACHOKE', 38]],
    [['ARBOK', 39], ['TAUROS', 39]], [['NIDORINO', 39], ['NIDOKING', 39]],
    [['DUGTRIO', 50], ['PERSIAN', 53], ['NIDOQUEEN', 53], ['NIDOKING', 55], ['RHYDON', 55]],
  ]);
  expect(trainers.GIOVANNI!.parties[2]!.map(mon => mon.moveOverrides)).toEqual([
    { 3: 'FISSURE' }, { 2: 'DOUBLE_TEAM' }, { 1: 'EARTHQUAKE', 3: 'THUNDER' }, { 1: 'EARTHQUAKE', 2: 'LEER', 3: 'THUNDER' },
    { 1: 'ROCK_SLIDE', 4: 'EARTHQUAKE' },
  ]);
  const arrows = spinnerFile.maps.ViridianGym!;
  expect(arrows.arrows.map(({ x, y }) => [x, y])).toEqual([
    [19, 11], [19, 1], [18, 2], [11, 2], [16, 10], [4, 6], [5, 13], [4, 14], [0, 15], [1, 15], [13, 16], [13, 17],
  ]);
  expect(arrows.arrows.map(({ movementPointer }) => arrows.movementLists[movementPointer.toString(16).toUpperCase().padStart(4, '0')])).toEqual([
    [64, 9, 255], [32, 8, 255], [128, 9, 255], [16, 6, 255], [128, 2, 255], [128, 7, 255],
    [16, 8, 255], [16, 9, 255], [64, 8, 255], [64, 6, 255], [32, 6, 255], [32, 12, 255],
  ]);
  expect(spinnerFile.gym.map(row => [row.destinationTile, row.animatedTile])).toEqual([
    [0x3c, 1], [0x3d, 3], [0x4c, 0], [0x4d, 2], [0x3c, null], [0x3d, null], [0x4c, null], [0x4d, null],
  ]);
});

it('runs Giovanni pre-battle text, evil meet music, and the leader battle parameters', () => {
  const handler = getTextHandler(VIRIDIAN_GYM, 1)!;
  const commands = handler(ctx());
  expect(commands.map(command => command.type)).toEqual([
    'displayOpen', 'printText', 'callback', 'setMapScript', 'displayClose', 'startBattle',
  ]);
  expect(commands.filter(command => command.type === 'printText').map(command => command.program))
    .toEqual(['ViridianGymGiovanniText.PreBattleText']);
  expect(commands[3]).toEqual({ type: 'setMapScript', map: VIRIDIAN_GYM, state: TRAINER_SCRIPT.GIOVANNI_POST_BATTLE });
  expect(commands[5]).toMatchObject({ type: 'startBattle', trainerClass: 'GIOVANNI', partyIndex: 2, gymLeaderNo: 8,
    endBattleLabels: { win: 'ViridianGymGiovanniText.ReceivedEarthBadgeText', lose: 'ViridianGymGiovanniText.ReceivedEarthBadgeText' } });
  const stop = vi.spyOn(audio, 'stopMusic').mockImplementation(() => {});
  const play = vi.spyOn(audio, 'playMusic').mockImplementation(async () => {});
  const callback = commands[2];
  if (callback?.type !== 'callback') throw new Error('expected the meet-music callback');
  callback.fn();
  expect([stop.mock.calls.length, play.mock.calls[0]?.[0]]).toEqual([1, 'meeteviltrainer']);
});

it('gives badge and TM27 in order, then sets badge, trainer and Route 22 events in both bag outcomes', () => {
  const commands = viridianGymGiovanniPostBattle();
  const flat = flatten(commands);
  expect(flat.map(command => command.type)).toEqual([
    'displayOpen', 'printText', 'displayClose', 'setFlag', 'giveItem', 'displayOpen', 'printText', 'displayClose',
    'setFlag', 'displayOpen', 'printText', 'displayClose', 'setFlag',
    ...Array(8).fill('setTrainerBeaten'), 'showObject', 'setFlag', 'setFlag', 'joyIgnore', 'setMapScript', 'overworldLoop',
  ]);
  expect(flat.find(command => command.type === 'giveItem')).toMatchObject({ itemId: 'TM27' });
  const give = commands.find(command => command.type === 'giveItem');
  if (give?.type !== 'giveItem') throw new Error('expected TM27 gift');
  expect(give.successCommands).toEqual([
    { type: 'displayOpen', autoBox: true, spriteIndex: 13 },
    { type: 'printText', program: 'ViridianGymGiovanniReceivedTM27Text', box: 'keep' },
    { type: 'displayClose', outerWait: true }, { type: 'setFlag', flag: 'GOT_TM27' },
  ]);
  expect(give.failCommands).toEqual([
    { type: 'displayOpen', autoBox: true, spriteIndex: 14 },
    { type: 'printText', program: 'ViridianGymGiovanniTM27NoRoomText', box: 'keep' },
    { type: 'displayClose', outerWait: true },
  ]);
  expect(flat.filter(command => command.type === 'setTrainerBeaten').map(command => command.npcId)).toEqual([
    'cooltrainer_m1', 'hiker1', 'rocker1', 'hiker2', 'cooltrainer_m2', 'hiker3', 'rocker2', 'cooltrainer_m3',
  ]);
  expect(flat.slice(-5)).toEqual([
    { type: 'setFlag', flag: '2ND_ROUTE22_RIVAL_BATTLE' }, { type: 'setFlag', flag: 'ROUTE22_RIVAL_WANTS_BATTLE' },
    { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: VIRIDIAN_GYM, state: 0 },
    { type: 'overworldLoop', resumeInput: true },
  ]);
});

it('keeps the retry nested and fades Giovanni out only on the later post-TM talk', () => {
  const handler = getTextHandler(VIRIDIAN_GYM, 1)!;
  const retry = handler(ctx('BEAT_VIRIDIAN_GYM_GIOVANNI'));
  expect(retry[0]).toEqual({ type: 'displayOpen', autoBox: true });
  expect(retry[retry.length - 1]).toEqual({ type: 'displayClose', outerWait: false, reload: 'full' });
  expect(retry.some(command => command.type === 'giveItem' && command.itemId === 'TM27')).toBe(true);
  const farewell = handler(ctx('BEAT_VIRIDIAN_GYM_GIOVANNI', 'GOT_TM27'));
  expect(farewell).toEqual([
    { type: 'displayOpen', autoBox: true, spriteIndex: 1 },
    { type: 'printText', program: 'ViridianGymGiovanniText.PostBattleAdviceText' },
    { type: 'gbFade', direction: 'out' }, { type: 'hideObject', toggle: TOGGLE.VIRIDIAN_GYM_GIOVANNI },
    { type: 'updateSprites' }, { type: 'wait', frames: 3, native: true }, { type: 'gbFade', direction: 'in' },
    { type: 'displayClose', outerWait: false },
  ]);
  expect(getTextHandler(VIRIDIAN_GYM, 10)!(ctx()).filter(command => command.type === 'printText').map(command => command.program))
    .toEqual(['ViridianGymGuidePreBattleText']);
  expect(getTextHandler(VIRIDIAN_GYM, 10)!(ctx('BEAT_VIRIDIAN_GYM_GIOVANNI')).filter(command => command.type === 'printText')
    .map(command => command.program)).toEqual(['ViridianGymGuidePostBattleText']);
});

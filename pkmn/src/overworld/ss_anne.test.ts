import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction } from '../core';
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script';
import type { TextHandlerContext } from '../story/text_handlers';
import { getHiddenEventScript } from '../story/hidden_events';
import { ssAnneKitchenCook7Text } from '../story/ss_anne_kitchen';
import { getTextProgramData } from '../text/program_data';
import { getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { frameNow, mon, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getActiveScript } from '../script/script_controller';
import { setKey, updateInput } from '../input';
import * as audio from '../audio';
import { getTrainerClass } from '../battle';
import { A, PARTYMON_STRUCT_LENGTH, POKEDEX_ORDER } from '../battle/battle_state';
import { D } from '../battle/battle_end_state';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapPalette } from '../renderer/palettes';
import { mapTileAnimations } from '../battle/battle_session';
import { canUseEscapeRope, escapeRopeDestination } from './escape_rope';
import { mapChangeSound } from './map_change_sound';
import { trainerEngages } from './trainer_sight';
import { isObjectHidden } from './toggleable_objects';
import { recordDefeated } from './story_state';
import { canRunVermilionDockMapScript } from './ss_anne';
import * as dockScript from './ss_anne';
import { GameMap } from './map';
import { handleStepComplete, runMapScript, updateOverworld } from './overworld_controller';
import { getTextHandler } from '../story/text_handlers';
import { getPikachuSpawnState } from '../pikachu/pikachu_spawn';
import { isBikeRidingAllowed } from './bicycle';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & { handleBlackoutWarp(): void; defeatedTrainers: Set<string> };
const programs = (commands: ScriptCommand[]) => commands.flatMap(command => command.type === 'printText' ? [command.program] : []);
const context = (): TextHandlerContext => ({
  hasFlag, bag: host.bag, ownedCount: 0, facing: 'down', step: { x: 11, y: 13 }, party: host.playerParty,
});
const DIRECTIONS = [
  { direction: 'up' as const, dx: 0, dy: -1 }, { direction: 'down' as const, dx: 0, dy: 1 },
  { direction: 'left' as const, dx: -1, dy: 0 }, { direction: 'right' as const, dx: 1, dy: 0 },
];
const framePulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const frameTap = () => frameNow() % 4 < 2 ? ['a' as const] : [];

function pathToWarp(destination: string, destinationWarpId?: number, sourceWarp?: { x: number; y: number }): Direction[] | null {
  const data = host.gameMap.mapData;
  if (!data) return null;
  const start = { x: host.player.mapStepX, y: host.player.mapStepY };
  const key = (x: number, y: number) => `${x},${y}`;
  const startKey = key(start.x, start.y);
  const goals = new Set(data.warps.filter(warp => warp.destMap === destination
    && (destinationWarpId === undefined || warp.destWarpId === destinationWarpId)
    && (!sourceWarp || (warp.x === sourceWarp.x && warp.y === sourceWarp.y)))
    .map(warp => key(warp.x, warp.y)));
  const previous = new Map<string, { from: string; direction: Direction }>();
  const cells = new Map([[startKey, start]]);
  const queue = [startKey];
  let goalKey = goals.has(startKey) ? startKey : null;
  const occupied = new Set(host.overworldDeps().npcs.map(npc => key(npc.mapStepX, npc.mapStepY)));
  while (queue.length && !goalKey) {
    const currentKey = queue.shift()!;
    const current = cells.get(currentKey)!;
    for (const { direction, dx, dy } of DIRECTIONS) {
      const x = current.x + dx, y = current.y + dy, nextKey = key(x, y);
      if (cells.has(nextKey) || x < 0 || y < 0 || x >= data.width * 2 || y >= data.height * 2) continue;
      const isGoal = goals.has(nextKey);
      const warp = host.gameMap.getWarpAt(x * 2, y * 2);
      const wrongWarp = warp !== null && (warp.destMap !== destination
        || (destinationWarpId !== undefined && warp.destWarpId !== destinationWarpId)
        || (sourceWarp !== undefined && (warp.x !== sourceWarp.x || warp.y !== sourceWarp.y)));
      if (!isGoal && (occupied.has(nextKey) || !host.gameMap.isWalkable(x * 2, y * 2) || wrongWarp)) continue;
      cells.set(nextKey, { x, y }); previous.set(nextKey, { from: currentKey, direction });
      if (isGoal) { goalKey = nextKey; break; }
      queue.push(nextKey);
    }
  }
  if (!goalKey) return null;
  const path: Direction[] = [];
  for (let cursor = goalKey; cursor !== startKey;) {
    const step = previous.get(cursor)!;
    path.push(step.direction); cursor = step.from;
  }
  return path.reverse();
}

async function walkToWarp(destination: string, destinationWarpId?: number, sourceWarp?: { x: number; y: number }): Promise<Direction> {
  const source = host.gameMap.mapData!.name;
  const path = pathToWarp(destination, destinationWarpId, sourceWarp);
  if (!path) throw new Error(`no walkable path from ${source} (${host.player.mapStepX},${host.player.mapStepY}) to ${destination}:${destinationWarpId} via ${sourceWarp?.x},${sourceWarp?.y}`);
  if (path.length === 0 && !host.ow.standingOnWarp) {
    const x = host.player.mapStepX, y = host.player.mapStepY;
    const direction: Direction = y === 0 ? 'down' : y >= host.gameMap.mapData!.height * 2 - 1 ? 'up'
      : x === 0 ? 'right' : x >= host.gameMap.mapData!.width * 2 - 1 ? 'left' : 'down';
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === source
      && host.player.mapStepX === x && host.player.mapStepY === y; frame++) {
      tick([direction]); await Promise.resolve();
    }
    if (host.gameMap.mapData?.name === source && host.player.mapStepX === x && host.player.mapStepY === y)
      throw new Error(`blocked backing away from ${source} warp at (${x},${y})`);
    for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
    return walkToWarp(destination, destinationWarpId, sourceWarp);
  }
  for (const direction of path) {
    const x = host.player.mapStepX, y = host.player.mapStepY;
    host.player.direction = direction;
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === source
      && host.player.mapStepX === x && host.player.mapStepY === y; frame++) {
      tick([direction]); await Promise.resolve();
    }
    if (host.gameMap.mapData?.name === source && host.player.mapStepX === x && host.player.mapStepY === y)
      throw new Error(`blocked walking ${direction} from ${source} (${x},${y}) toward ${destination}:${destinationWarpId} via ${sourceWarp?.x},${sourceWarp?.y}`);
    for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
    if (host.gameMap.mapData?.name !== source) return direction;
  }
  if (host.gameMap.mapData?.name === source && host.ow.standingOnWarp) {
    // Pressing into an edge warp's collision uses CheckWarpsCollision without ExtraWarpCheck.
    const direction = path[path.length - 1] ?? host.player.direction;
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === source; frame++) {
      tick([direction]); await Promise.resolve();
    }
  }
  for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
  expect(host.gameMap.mapData?.name,
    `position ${host.player.mapStepX},${host.player.mapStepY}; standingOnWarp=${host.ow.standingOnWarp}; facing=${host.player.direction}`)
    .toBe(destination);
  return path[path.length - 1] ?? host.player.direction;
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

describe('C2 S.S. Anne extracted maps', () => {
  it('resolves every Dock, 1F and Kitchen warp in ROM order', () => {
    const dock = map('VermilionDock'), firstFloor = map('SSAnne1F'), kitchen = map('SSAnneKitchen');
    expect([dock.width, dock.height, dock.tileset]).toEqual([14, 6, 'SHIP_PORT']);
    expect(dock.warps).toEqual([
      { x: 14, y: 0, destMap: 'VermilionCity', destWarpId: 5 },
      { x: 14, y: 2, destMap: 'SSAnne1F', destWarpId: 1 },
    ]);
    expect(firstFloor.warps).toEqual([
      { x: 26, y: 0, destMap: 'VermilionDock', destWarpId: 1 },
      { x: 27, y: 0, destMap: 'VermilionDock', destWarpId: 1 },
      { x: 31, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 0 },
      { x: 23, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 1 },
      { x: 19, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 2 },
      { x: 15, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 3 },
      { x: 11, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 4 },
      { x: 7, y: 8, destMap: 'SSAnne1FRooms', destWarpId: 5 },
      { x: 2, y: 6, destMap: 'SSAnne2F', destWarpId: 6 },
      { x: 37, y: 15, destMap: 'SSAnneB1F', destWarpId: 5 },
      { x: 3, y: 16, destMap: 'SSAnneKitchen', destWarpId: 0 },
    ]);
    expect(map('SSAnne2F').warps).toEqual([
      { x: 9, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 0 },
      { x: 13, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 2 },
      { x: 17, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 4 },
      { x: 21, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 6 },
      { x: 25, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 8 },
      { x: 29, y: 11, destMap: 'SSAnne2FRooms', destWarpId: 10 },
      { x: 2, y: 4, destMap: 'SSAnne1F', destWarpId: 8 },
      { x: 2, y: 12, destMap: 'SSAnne3F', destWarpId: 1 },
      { x: 36, y: 4, destMap: 'UnknownMap_101', destWarpId: 0 },
    ]);
    expect(map('SSAnne2FRooms').warps.map(w => [w.x, w.y, w.destWarpId])).toEqual([
      [2, 5, 0], [3, 5, 0], [12, 5, 1], [13, 5, 1], [22, 5, 2], [23, 5, 2],
      [2, 15, 3], [3, 15, 3], [12, 15, 4], [13, 15, 4], [22, 15, 5], [23, 15, 5],
    ]);
    expect(map('SSAnne3F').warps).toEqual([
      { x: 0, y: 3, destMap: 'SSAnneBow', destWarpId: 0 },
      { x: 19, y: 3, destMap: 'SSAnne2F', destWarpId: 7 },
    ]);
    expect(map('SSAnneBow').warps).toEqual([
      { x: 13, y: 6, destMap: 'SSAnne3F', destWarpId: 0 },
      { x: 13, y: 7, destMap: 'SSAnne3F', destWarpId: 0 },
    ]);
    expect(kitchen.warps).toEqual([{ x: 6, y: 0, destMap: 'SSAnne1F', destWarpId: 10 }]);
    expect(map('SSAnne1FRooms').warps).toEqual([
      { x: 0, y: 0, destMap: 'SSAnne1F', destWarpId: 2 }, { x: 10, y: 0, destMap: 'SSAnne1F', destWarpId: 3 },
      { x: 20, y: 0, destMap: 'SSAnne1F', destWarpId: 4 }, { x: 0, y: 10, destMap: 'SSAnne1F', destWarpId: 5 },
      { x: 10, y: 10, destMap: 'SSAnne1F', destWarpId: 6 }, { x: 20, y: 10, destMap: 'SSAnne1F', destWarpId: 7 },
    ]);
    expect(map('SSAnneB1F').warps).toEqual([
      { x: 23, y: 3, destMap: 'SSAnneB1FRooms', destWarpId: 8 }, { x: 19, y: 3, destMap: 'SSAnneB1FRooms', destWarpId: 6 },
      { x: 15, y: 3, destMap: 'SSAnneB1FRooms', destWarpId: 4 }, { x: 11, y: 3, destMap: 'SSAnneB1FRooms', destWarpId: 2 },
      { x: 7, y: 3, destMap: 'SSAnneB1FRooms', destWarpId: 0 }, { x: 27, y: 5, destMap: 'SSAnne1F', destWarpId: 9 },
    ]);
    expect(map('SSAnneB1FRooms').warps.map(w => [w.x, w.y, w.destWarpId])).toEqual([
      [2, 5, 4], [3, 5, 4], [12, 5, 3], [13, 5, 3], [22, 5, 2], [23, 5, 2],
      [2, 15, 1], [3, 15, 1], [12, 15, 0], [13, 15, 0],
    ]);
  });

  it('keeps object positions, movement axes and Kitchen hidden-event order from the headers', () => {
    expect(map('VermilionDock').npcs).toEqual([]);
    expect(map('SSAnne1F').npcs.map(npc => [npc.id, npc.sprite, npc.x, npc.y, npc.movement, npc.walkDir, npc.textId])).toEqual([
      ['waiter', 'waiter', 12, 6, 'walk', 'left_right', 1],
      ['sailor', 'sailor', 27, 5, 'stay', undefined, 2],
    ]);
    expect(map('SSAnneKitchen').npcs.map(npc => [npc.id, npc.x, npc.y, npc.movement, npc.direction, npc.walkDir, npc.textId])).toEqual([
      ['cook1', 1, 8, 'walk', undefined, 'up_down', 1], ['cook2', 5, 8, 'walk', undefined, 'up_down', 2],
      ['cook3', 9, 7, 'walk', undefined, 'up_down', 3], ['cook4', 13, 6, 'stay', undefined, undefined, 4],
      ['cook5', 13, 8, 'stay', undefined, undefined, 5], ['cook6', 13, 10, 'stay', undefined, undefined, 6],
      ['cook7', 11, 13, 'stay', 'up', undefined, 7],
    ]);
    expect(map('SSAnneKitchen').hiddenEvents).toEqual([
      { x: 13, y: 5, scriptId: 'PRINT_TRASH_TEXT' },
      { x: 13, y: 7, scriptId: 'PRINT_TRASH_TEXT' },
      { x: 13, y: 9, item: 'GREAT_BALL', flag: 'HIDDEN_ITEM_SS_ANNE_KITCHEN_GREAT_BALL' },
    ]);
  });

  it('walks the 1F stairs both ways and keeps only the Captain room door safely unextracted', async () => {
    await world('SSAnne1F', 6, 4, []);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(map('SSAnne1F').warps.find(entry => entry.destWarpId === 6)).toEqual(
      { x: 2, y: 6, destMap: 'SSAnne2F', destWarpId: 6 });
    const unknown = map('SSAnne2F').warps.filter(entry => entry.destMap.startsWith('UnknownMap_'));
    expect(unknown).toEqual([{ x: 36, y: 4, destMap: 'UnknownMap_101', destWarpId: 0 }]);
    for (const warp of unknown) {
      await host.handleWarpLoad(warp.destMap, warp.destWarpId);
      expect(host.gameMap.mapData?.name, `${warp.destMap}:${warp.destWarpId}`).toBe('SSAnne1F');
      expect(host.state).toBe('overworld');
    }

  });

  it('keeps the 2F rival toggled off, the trigger coordinates idle and the Captain door safe', async () => {
    await world('SSAnne2F', 36, 7, []);
    const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival');
    expect(rival?.hidden).toBe(true);
    expect(isObjectHidden('SSAnne2F', 2)).toBe(true);
    expect(getMapScript('SSAnne2F')).toBe(0);

    for (const [x, y] of [[36, 8], [37, 8]] as const) {
      await world('SSAnne2F', x, y, []);
      for (let frame = 0; frame < 12; frame++) { tick(['a']); await Promise.resolve(); }
      expect(host.state, `trigger ${x},${y}`).toBe('overworld');
      expect(getActiveScript(), `trigger ${x},${y}`).toBeNull();
      expect(getMapScript('SSAnne2F'), `trigger ${x},${y}`).toBe(0);
    }

    await world('SSAnne2F', 36, 5, []);
    for (let frame = 0; frame < 80; frame++) { tick(['up']); await Promise.resolve(); }
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([36, 4]);
    expect(host.gameMap.mapData?.name).toBe('SSAnne2F');
    expect(host.state).toBe('overworld');
    expect(getMapScript('SSAnne2F')).toBe(0);
  });

  it('the map text pointers extract Cook7 and trash as source handlers', () => {
    const data = getTextProgramData();
    expect(data.textPointers.VermilionDock_TextPointers).toEqual([
      { call: 'text', program: 'VermilionDockUnusedText' },
    ]);
    expect(data.textPointers.SSAnne1F_TextPointers).toEqual([
      { call: 'text', program: 'SSAnne1FWaiterText' }, { call: 'text', program: 'SSAnne1FSailorText' },
    ]);
    expect(data.textPointers.SSAnne2F_TextPointers).toEqual([
      { call: 'text', program: 'SSAnne2FWaiterText' }, { call: 'handler' },
      { call: 'text', program: 'SSAnne2FRivalCutMasterText' },
    ]);
    expect(data.textPointers.SSAnne2FRooms_TextPointers).toEqual([
      ...Array.from({ length: 6 }, () => ({ call: 'handler' as const })),
      { call: 'printText', program: 'SSAnne2FRoomsGentleman4Text.Text' },
      { call: 'printText', program: 'SSAnne2FRoomsGrampsText.Text' },
      { call: 'handler' },
      { call: 'printText', program: 'SSAnne2FRoomsPrintGentleman5Text.text' },
      { call: 'printText', program: 'SSAnne2FRoomsPrintLittleBoyText.text' },
      { call: 'printText', program: 'SSAnne2FRoomsPrintBrunetteGirlText.text' },
      { call: 'printText', program: 'SSAnne2FRoomsPrintBeautyText.text' },
    ]);
    expect(data.textPointers.SSAnne3F_TextPointers).toEqual([
      { call: 'text', program: 'SSAnne3FSailorText' },
    ]);
    expect(data.textPointers.SSAnneBow_TextPointers).toEqual([
      { call: 'text', program: 'SSAnneBowSuperNerdText' }, { call: 'text', program: 'SSAnneBowSailor1Text' },
      { call: 'text', program: 'SSAnneBowCooltrainerMText' }, { call: 'handler' }, { call: 'handler' },
    ]);
    expect(data.programs.SSAnne2FRivalCutMasterText).toBeDefined();
    expect(data.programs['SSAnne2FRoomsGentleman4Text.Text']).toBeDefined();
    expect(data.programs['SSAnne2FRoomsGrampsText.Text']).toBeDefined();
    expect(data.programs['SSAnne2FRoomsPrintBeautyText.text']).toBeDefined();
    expect(data.textPointers.SSAnne1FRooms_TextPointers).toHaveLength(11);
    expect(data.textPointers.SSAnne1FRooms_TextPointers.slice(0, 4)).toEqual(Array(4).fill({ call: 'handler' }));
    expect(data.textPointers.SSAnne1FRooms_TextPointers[7]).toEqual({ call: 'text', program: 'SSAnne1FRoomsWigglytuffText' });
    expect(data.textPointers.SSAnneB1F_TextPointers).toEqual([]);
    expect(data.textPointers.SSAnneB1FRooms_TextPointers.slice(0, 6)).toEqual(Array(6).fill({ call: 'handler' }));
    expect(data.textPointers.SSAnneB1FRooms_TextPointers[7]).toEqual({ call: 'text', program: 'SSAnneB1FRoomsMachokeText' });
    expect(data.textPointers.SSAnneKitchen_TextPointers).toEqual([
      ...Array.from({ length: 6 }, (_, i) => ({ call: 'text' as const, program: `SSAnneKitchenCook${i + 1}Text` })),
      { call: 'handler' },
    ]);
    expect(data.programs.SSAnneKitchenCook7Text).toEqual([{ op: 'asm' }]);
    expect(data.programs.SSAnne1FRoomsWigglytuffText).toEqual([
      { op: 'far', program: '_SSAnne1FRoomsWigglytuffText' }, { op: 'asm' },
    ]);
    expect(data.programs.SSAnneB1FRoomsMachokeText).toEqual([
      { op: 'far', program: '_SSAnneB1FRoomsMachokeText' }, { op: 'asm' },
    ]);
    expect(data.programs.VermilionGymTrashText).toEqual([{ op: 'far', program: '_VermilionGymTrashText' }]);
  });
});

describe('C2 Cook7, trash and Dock scripts', () => {
  it.each([
    [0x80, 'SSAnneKitchenCook7SalmonDuSaladText'],
    [0x10, 'SSAnneKitchenCook7EelsAuBarbecueText'],
    [0x00, 'SSAnneKitchenCook7PrimeBeefSteakText'],
  ] as const)('Cook7 reads hRandomAdd $%02x and prints both source programs without another draw', (value, mainCourse) => {
    const random = host.random;
    random.hRandomAdd = value;
    const draw = vi.spyOn(random, 'random');
    const commands = ssAnneKitchenCook7Text(context());
    expect(programs(commands)).toEqual(['SSAnneKitchenCook7Text.MainCourseIsText', mainCourse]);
    expect(commands[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(draw).not.toHaveBeenCalled();
  });

  it('PrintTrashText enables an automatic box and calls VermilionGymTrashText', () => {
    expect(getHiddenEventScript('PRINT_TRASH_TEXT')).toEqual([
      { type: 'displayOpen', autoBox: true },
      { type: 'printText', program: 'VermilionGymTrashText' },
      { type: 'displayClose', outerWait: true },
    ]);
  });

  it.each([
    [13, 4, 'down'], [13, 6, 'up'], [13, 6, 'down'], [13, 8, 'up'],
  ] as const)('opens the shared trash text from (%i,%i) facing %s: CheckForHiddenEvent matches coordinates only', async (x, y, direction) => {
    await world('SSAnneKitchen', x, y, []);
    host.player.direction = direction;
    until(() => host.state === 'script', () => ['a'], 180);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionGymTrashText' });
  });

  it('does not open a Kitchen trash can while facing away from it', async () => {
    await world('SSAnneKitchen', 13, 4, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 40; frame++) tick(['a']);
    expect(host.state).toBe('overworld');
  });

  it('the hidden Great Ball pickup and flag survive Continue', async () => {
    await world('SSAnneKitchen', 13, 8, []);
    host.player.direction = 'down';
    until(() => hasFlag('HIDDEN_ITEM_SS_ANNE_KITCHEN_GREAT_BALL'), () => ['a'], 1200);
    expect(host.bag.getCount('GREAT_BALL')).toBe(1);
    await saveAndContinue();
    expect(hasFlag('HIDDEN_ITEM_SS_ANNE_KITCHEN_GREAT_BALL')).toBe(true);
    expect(host.bag.getCount('GREAT_BALL')).toBe(1);
  });

  it('collects all six cabin item balls and the hidden Hyper Potion, then keeps them through Continue', async () => {
    const balls = [
      ['SSAnne1FRooms', 11, 15, 'TM08', 'tm_body_slam', 10],
      ['SSAnneB1FRooms', 19, 2, 'ETHER', 'ether', 9],
      ['SSAnneB1FRooms', 9, 2, 'TM44', 'tm_rest', 10],
      ['SSAnneB1FRooms', 11, 11, 'MAX_POTION', 'max_potion', 11],
      ['SSAnne2FRooms', 11, 1, 'MAX_ETHER', 'max_ether', 6],
      ['SSAnne2FRooms', 1, 12, 'RARE_CANDY', 'rare_candy', 9],
    ] as const;
    for (const [mapName, x, y, item, id, objectId] of balls) {
      await world(mapName, x, y, []);
      host.player.direction = id === 'rare_candy' ? 'left' : 'right';
      until(() => host.bag.getCount(item) === 1, frameTap, 1200);
      expect(isObjectHidden(mapName, objectId), id).toBe(true);
      tick(); tick();
    }
    await world('SSAnneB1FRooms', 2, 1, []);
    host.player.direction = 'right';
    until(() => host.bag.getCount('HYPER_POTION') === 1, frameTap, 1200);
    expect(hasFlag('HIDDEN_ITEM_SS_ANNE_B1F_ROOMS_HYPER_POTION')).toBe(true);
    await saveAndContinue();
    expect(['TM08', 'ETHER', 'TM44', 'MAX_POTION', 'MAX_ETHER', 'RARE_CANDY', 'HYPER_POTION']
      .map(item => host.bag.getCount(item))).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(hasFlag('HIDDEN_ITEM_SS_ANNE_B1F_ROOMS_HYPER_POTION')).toBe(true);
    expect([isObjectHidden('SSAnne1FRooms', 10), isObjectHidden('SSAnneB1FRooms', 9),
      isObjectHidden('SSAnneB1FRooms', 10), isObjectHidden('SSAnneB1FRooms', 11),
      isObjectHidden('SSAnne2FRooms', 6), isObjectHidden('SSAnne2FRooms', 9)]).toEqual([true, true, true, true, true, true]);
  });

  it('the Dock map script checks GOT_HM01 before it runs', async () => {
    await world('VermilionDock', 8, 4, []);
    expect(hasFlag('GOT_HM01')).toBe(false);
    const guard = vi.spyOn(dockScript, 'canRunVermilionDockMapScript');
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(guard).toHaveBeenCalledWith(false);
    expect(canRunVermilionDockMapScript(false)).toBe(false);
    setFlag('GOT_HM01');
    expect(canRunVermilionDockMapScript(hasFlag('GOT_HM01'))).toBe(true);
    // The departure is checkpoint-05's: with the flag set the Dock script is still idle.
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
  });
});

describe('C2 checkpoint-02 trainers and cries', () => {
  const trainers = [
    ['SSAnne1FRooms', 'gentleman1', 2, 3, 'left', 'GENTLEMAN', 0, 2, [[58, 18], [58, 18]]],
    ['SSAnne1FRooms', 'gentleman2', 11, 4, 'up', 'GENTLEMAN', 1, 3, [[32, 19], [29, 19]]],
    ['SSAnne1FRooms', 'youngster', 11, 14, 'up', 'YOUNGSTER', 7, 2, [[32, 21]]],
    ['SSAnne1FRooms', 'cooltrainer_f', 13, 11, 'left', 'LASS', 10, 2, [[16, 18], [29, 18]]],
    ['SSAnneB1FRooms', 'sailor1', 0, 13, 'down', 'SAILOR', 2, 2, [[90, 21]]],
    ['SSAnneB1FRooms', 'sailor2', 2, 11, 'down', 'SAILOR', 3, 3, [[116, 17], [90, 17], [72, 17]]],
    ['SSAnneB1FRooms', 'sailor3', 12, 3, 'left', 'SAILOR', 4, 2, [[72, 18], [120, 18]]],
    ['SSAnneB1FRooms', 'sailor4', 22, 2, 'down', 'SAILOR', 5, 2, [[116, 17], [116, 17], [116, 17]]],
    ['SSAnneB1FRooms', 'sailor5', 0, 2, 'right', 'SAILOR', 6, 2, [[66, 20]]],
    ['SSAnneB1FRooms', 'fisher', 0, 4, 'right', 'FISHER', 1, 3, [[72, 17], [120, 17], [90, 17]]],
    ['SSAnne2FRooms', 'gentleman1', 10, 2, 'right', 'GENTLEMAN', 2, 2, [[100, 22], [81, 22]]],
    ['SSAnne2FRooms', 'fisher', 13, 4, 'left', 'FISHER', 0, 3, [[118, 17], [72, 17], [118, 17]]],
    ['SSAnne2FRooms', 'gentleman2', 0, 14, 'right', 'GENTLEMAN', 4, 3, [[58, 17], [77, 17]]],
    ['SSAnne2FRooms', 'cooltrainer_f', 2, 11, 'down', 'LASS', 11, 2, [[39, 20]]],
    ['SSAnneBow', 'sailor2', 4, 4, 'down', 'SAILOR', 0, 3, [[66, 18], [90, 18]]],
    ['SSAnneBow', 'sailor3', 10, 8, 'up', 'SAILOR', 1, 3, [[66, 17], [72, 17]]],
  ] as const;

  it.each(trainers)('%s %s engages at its header range, not one tile beyond, and starts its extracted party',
    async (mapName, id, x, y, facing, trainerClass, party, sight, expectedParty) => {
      const axis = facing === 'up' || facing === 'down' ? 'vertical' : 'horizontal';
      const distance = sight * 16;
      const sightTrainer = axis === 'vertical'
        ? { x: 0x40, y: facing === 'up' ? 0x3c + distance : 0x3c - distance }
        : { x: facing === 'left' ? 0x40 + distance : 0x40 - distance, y: 0x3c };
      expect(trainerEngages({ ...sightTrainer, facing, onScreen: true, engageDistance: distance })).toBe(true);
      expect(trainerEngages({
        ...sightTrainer,
        ...(axis === 'vertical' ? { y: sightTrainer.y + (facing === 'up' ? 16 : -16) }
          : { x: sightTrainer.x + (facing === 'left' ? 16 : -16) }),
        facing, onScreen: true, engageDistance: distance,
      })).toBe(false);

      const [dx, dy] = facing === 'right' ? [1, 0] : facing === 'left' ? [-1, 0]
        : facing === 'down' ? [0, 1] : [0, -1];
      await world(mapName, x + dx * sight, y + dy * sight, [mon(25, 100)]);
      until(() => host.state === 'battle', () => framePulse(), 9000);
      const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === id)!;
      expect([npc.data.trainerClass, npc.data.trainerParty, npc.data.sightRange]).toEqual([trainerClass, party, sight]);
      expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass(trainerClass)!.id + 200);
      const mem = host.session!.state.mem;
      expect(mem[W_TRAINER_NO]).toBe(party + 1);
      expect(Array.from({ length: mem[D.wEnemyPartyCount] }, (_, i) => {
        const base = A.wEnemyMons + i * PARTYMON_STRUCT_LENGTH;
        return [POKEDEX_ORDER[mem[base] - 1], mem[base + 33]];
      })).toEqual(expectedParty);
    });

  it('plays Wigglytuff then Machoke with each source text box retained', () => {
    const cases = [
      ['SSAnne1FRooms', 8, '_SSAnne1FRoomsWigglytuffText', 0x65],
      ['SSAnneB1FRooms', 8, '_SSAnneB1FRoomsMachokeText', 0x29],
    ] as const;
    for (const [mapName, textId, program, species] of cases) {
      const handler = getTextHandler(mapName, textId);
      expect(handler, `${mapName}:${textId}`).toBeDefined();
      const commands = handler!(context());
      const text = commands.find(command => command.type === 'printText');
      const cry = commands.find(command => command.type === 'playCry');
      expect(text).toMatchObject({ program, box: 'keep' });
      expect(cry).toEqual({ type: 'playCry', species });
      expect(commands.indexOf(text!)).toBeLessThan(commands.indexOf(cry!));
    }
  });

  it('persists all sixteen defeated trainer records and each trainer map script across Continue', async () => {
    await world('SSAnne1FRooms', 5, 5, []);
    const defeated = live.defeatedTrainers;
    for (const [mapName, id] of trainers) recordDefeated(mapName, id, defeated);
    const scripts = [['SSAnne1FRooms', 1], ['SSAnne2FRooms', 2], ['SSAnneB1FRooms', 3], ['SSAnneBow', 4]] as const;
    for (const [mapName, state] of scripts) setMapScript(mapName, state);
    await saveAndContinue();
    expect(scripts.map(([mapName]) => getMapScript(mapName))).toEqual(scripts.map(([, state]) => state));
    expect(host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).every(npc => npc.data.defeated)).toBe(true);
    for (const name of ['SSAnne2FRooms', 'SSAnneB1FRooms', 'SSAnneBow']) {
      await world(name, 4, 4, []);
      const savedTrainers = host.overworldDeps().npcs.filter(npc => npc.data.trainerClass);
      expect(savedTrainers.every(npc => npc.data.defeated), name).toBe(true);
      expect(savedTrainers.every(npc => !!npc.data.afterBattleText), name).toBe(true);
    }
  });
});

describe('C2 S.S. Anne warp checks and map rules', () => {
  it('walks between the extracted 1F and Kitchen through their real door warps', async () => {
    await world('SSAnne1F', 3, 15, []);
    await walkToWarp('SSAnneKitchen');
    expect(host.gameMap.mapData?.name).toBe('SSAnneKitchen');
    await walkToWarp('SSAnne1F');
    expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
    await walkToWarp('VermilionDock');
    expect(host.gameMap.mapData?.name).toBe('VermilionDock');
    await walkToWarp('VermilionCity');
    expect(host.gameMap.mapData?.name).toBe('VermilionCity');
  });

  it('walks through each 1F cabin door and back, landing on the matching warp tile', async () => {
    const doors = map('SSAnne1F').warps.slice(2, 8);
    const cabinDoors = map('SSAnne1FRooms').warps;
    for (let i = 0; i < doors.length; i++) {
      const door = doors[i], cabinDoor = cabinDoors[i];
      await world('SSAnne1F', door.x, door.y + 1, []);
      const enteredFacing = await walkToWarp('SSAnne1FRooms', i, { x: door.x, y: door.y });
      expect(host.gameMap.mapData?.name).toBe('SSAnne1FRooms');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([cabinDoor.x, cabinDoor.y]);
      expect(enteredFacing).toBe('up');
      expect(host.player.direction).toBe(enteredFacing);
      expect(getPikachuSpawnState()).toBe(0);
      const exitedFacing = await walkToWarp('SSAnne1F', i + 2, { x: cabinDoor.x, y: cabinDoor.y });
      expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([door.x, door.y]);
      expect(exitedFacing).toBe('up');
      expect(host.player.direction).toBe(exitedFacing);
      expect(getPikachuSpawnState()).toBe(0);
    }
  });

  it('walks through all six 2F cabin doors and back, landing on each paired arrival tile', async () => {
    const upper = map('SSAnne2F'), rooms = map('SSAnne2FRooms');
    const sourceWarpIds = [0, 2, 4, 6, 8, 10];
    for (let cabin = 0; cabin < sourceWarpIds.length; cabin++) {
      const source = upper.warps[cabin], entry = rooms.warps[sourceWarpIds[cabin]];
      await world('SSAnne2F', source.x, source.y + 1, []);
      const enteredFacing = await walkToWarp('SSAnne2FRooms', sourceWarpIds[cabin], { x: source.x, y: source.y });
      expect(host.gameMap.mapData?.name).toBe('SSAnne2FRooms');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([entry.x, entry.y]);
      expect(enteredFacing).toBe('up');
      expect(getPikachuSpawnState()).toBe(0);

      const exits = rooms.warps.filter(w => w.destWarpId === cabin);
      expect(exits).toHaveLength(2);
      for (const exit of exits) {
        await world('SSAnne2FRooms', exit.x, exit.y - 1, []);
        const exitedFacing = await walkToWarp('SSAnne2F', cabin, { x: exit.x, y: exit.y });
        expect(host.gameMap.mapData?.name, `exit ${exit.x},${exit.y}`).toBe('SSAnne2F');
        expect([host.player.mapStepX, host.player.mapStepY]).toEqual([source.x, source.y]);
        expect(exitedFacing).toBe('down');
        expect(getPikachuSpawnState()).toBe(0);
      }
    }
  });

  it('walks from 2F to 3F and the Bow, then returns through the paired warp tiles', async () => {
    await world('SSAnne2F', 2, 11, []);
    const up = await walkToWarp('SSAnne3F', 1, { x: 2, y: 12 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne3F');
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([19, 3, up]);
    expect(up).toBe('down');
    expect(getPikachuSpawnState()).toBe(0);

    const bowFacing = await walkToWarp('SSAnneBow', 0, { x: 0, y: 3 });
    expect(host.gameMap.mapData?.name).toBe('SSAnneBow');
    expect([host.player.mapStepX, host.player.mapStepY, bowFacing]).toEqual([13, 6, host.player.direction]);
    expect(bowFacing).toBe('left');
    expect(getPikachuSpawnState()).toBe(0);

    await world('SSAnneBow', 12, 6, []);
    host.player.direction = 'right';
    const bowExitFacing = await walkToWarp('SSAnne3F', 0, { x: 13, y: 6 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne3F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([0, 3]);
    expect(bowExitFacing).toBe('right');
    const down = await walkToWarp('SSAnne2F', 7, { x: 19, y: 3 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne2F');
    expect([host.player.mapStepX, host.player.mapStepY, down]).toEqual([2, 12, host.player.direction]);
    expect(down).toBe('right');
    expect(getPikachuSpawnState()).toBe(0);
  });

  it('walks between 1F and B1F through the matching stair warp tiles', async () => {
    await world('SSAnne1F', 37, 14, []);
    const downFacing = await walkToWarp('SSAnneB1F', 5, { x: 37, y: 15 });
    expect(host.gameMap.mapData?.name).toBe('SSAnneB1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 5]);
    expect(downFacing).toBe('down');
    expect(host.player.direction).toBe(downFacing);
    expect(getPikachuSpawnState()).toBe(0);

    await world('SSAnneB1F', 27, 4, []);
    const returnFacing = await walkToWarp('SSAnne1F', 9, { x: 27, y: 5 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([37, 15]);
    expect(returnFacing).toBe('down');
    expect(host.player.direction).toBe(returnFacing);
    expect(getPikachuSpawnState()).toBe(0);
  });

  it('walks from B1F into all five cabins and back through both tiles of every lower door', async () => {
    const b1f = map('SSAnneB1F');
    const rooms = map('SSAnneB1FRooms');
    for (let doorIndex = 0; doorIndex < 5; doorIndex++) {
      const source = b1f.warps[doorIndex];
      const entryId = source.destWarpId;
      const entry = rooms.warps[entryId];
      await world('SSAnneB1F', source.x, source.y - 1, []);
      const enteredFacing = await walkToWarp('SSAnneB1FRooms', entryId, { x: source.x, y: source.y });
      expect(host.gameMap.mapData?.name).toBe('SSAnneB1FRooms');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([entry.x, entry.y]);
      expect(enteredFacing).toBe('down');
      expect(host.player.direction).toBe(enteredFacing);
      expect(getPikachuSpawnState()).toBe(0);
      const returnIds = [...new Set(rooms.warps.filter(w => w.destWarpId === doorIndex).map(w => `${w.x},${w.y}`))]
        .map(key => key.split(',').map(Number) as [number, number]);
      expect(returnIds).toHaveLength(2);
      for (const [x, y] of returnIds) {
        await world('SSAnneB1FRooms', x, y, []);
        const exitedFacing = await walkToWarp('SSAnneB1F', doorIndex, { x, y });
        expect(host.gameMap.mapData?.name).toBe('SSAnneB1F');
        expect([host.player.mapStepX, host.player.mapStepY]).toEqual([source.x, source.y]);
        expect(exitedFacing).toBe('down');
        expect(host.player.direction).toBe(exitedFacing);
        expect(getPikachuSpawnState()).toBe(0);
      }
    }
  });

  it.each([
    ['down', 12, 15, 0x18, 0x5c], ['up', 12, 11, 0x5c, 0x18], ['left', 10, 13, 0x1a, 0x4e], ['right', 14, 13, 0x4e, 0x1a],
  ] as const)('checks the carpet tile in front when facing %s (WarpTileListPointers)', (direction, x, y, carpet, other) => {
    const gameMap = new GameMap();
    gameMap.mapData = map('SSAnne1F');
    const getTile = vi.spyOn(gameMap, 'getTileAt').mockReturnValue(carpet);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction as Direction)).toBe(true);
    expect(getTile).toHaveBeenCalledWith(x, y);
    getTile.mockReturnValue(other);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction as Direction)).toBe(false);
    getTile.mockReturnValue(0x37); // a standing warp tile (WarpTileIDPointers), not a carpet tile
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction as Direction)).toBe(false);
  });

  it('SHIP_PORT uses the same carpet lists; other tilesets skip function 2', () => {
    const gameMap = new GameMap();
    gameMap.mapData = map('VermilionDock');
    vi.spyOn(gameMap, 'getTileAt').mockReturnValue(0x5c);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(28, 0, 'up')).toBe(true);
    gameMap.mapData = map('VermilionCity');
    expect(gameMap.usesExtraWarpCheck()).toBe(false);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(28, 0, 'up')).toBe(false);
  });

  it.each([
    ['down', 20, 10, 20, 8], ['up', 20, 0, 20, 2], ['left', 0, 6, 2, 6], ['right', 38, 6, 36, 6],
  ] as const)('SSAnne3F function 1 checks only the outward %s edge', (direction, edgeX, edgeY, insideX, insideY) => {
    const gameMap = new GameMap();
    gameMap.mapData = map('SSAnne3F');
    const tile = vi.spyOn(gameMap, 'getTileAt');
    expect(gameMap.usesExtraWarpCheck()).toBe(true);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(edgeX, edgeY, direction)).toBe(true);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(insideX, insideY, direction)).toBe(false);
    expect(tile).not.toHaveBeenCalled();
  });

  it('SSAnne3F (0,3) needs left and (19,3) needs right; up/down and inward facings fail', () => {
    const gameMap = new GameMap();
    gameMap.mapData = map('SSAnne3F');
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(0, 6, 'left')).toBe(true);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(0, 6, 'up')).toBe(false);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(0, 6, 'down')).toBe(false);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(38, 6, 'right')).toBe(true);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(38, 6, 'left')).toBe(false);
  });

  it.each([
    ['down', 12, 15], ['up', 12, 11], ['left', 10, 13], ['right', 14, 13],
  ] as const)('SSAnneBow checks only front tile $15 while facing %s', (direction, x, y) => {
    const gameMap = new GameMap();
    gameMap.mapData = map('SSAnneBow');
    const tile = vi.spyOn(gameMap, 'getTileAt').mockReturnValue(0x15);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction)).toBe(true);
    expect(tile).toHaveBeenCalledWith(x, y);
    tile.mockReturnValue(0x14);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction)).toBe(false);

    gameMap.mapData = map('SSAnne1F');
    tile.mockReturnValue(0x15);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(12, 12, direction)).toBe(false);
  });

  it.each([
    ['VermilionDock', 14, 0, 'up', true], ['VermilionDock', 14, 0, 'left', false], ['VermilionDock', 14, 0, 'right', false],
    ['VermilionDock', 14, 2, 'down', true], ['VermilionDock', 14, 2, 'left', false], ['VermilionDock', 14, 2, 'right', false],
    ['SSAnne1F', 26, 0, 'up', true], ['SSAnne1F', 26, 0, 'left', false],
    ['SSAnne1F', 27, 0, 'up', true], ['SSAnne1F', 27, 0, 'right', false],
  ] as const)('%s (%i,%i) facing %s: real front tile passes function 2 = %s', async (name, x, y, direction, expected) => {
    await world(name, x, y, []);
    expect(host.gameMap.isExtraWarpTileInFrontOfPlayer(host.player.tileX, host.player.tileY, direction)).toBe(expected);
  });

  it('the SHIP no-collision path requires a front carpet tile and a held D-pad', async () => {
    await world('SSAnne1F', 7, 4, []);
    host.gameMap.mapData = map('SSAnne1F');
    vi.spyOn(host.gameMap, 'getWarpAt').mockReturnValue({ x: 7, y: 4, destMap: 'SSAnneKitchen', destWarpId: 0 });
    vi.spyOn(host.gameMap, 'isInstantWarpTile').mockReturnValue(false);
    const frontTile = vi.spyOn(host.gameMap, 'isExtraWarpTileInFrontOfPlayer').mockReturnValue(true);
    host.player.direction = 'right';
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toBeNull();
    expect(host.ow.standingOnWarp).toBe(true);
    setKey('right', true); updateInput();
    frontTile.mockReturnValue(false);
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toBeNull();
    frontTile.mockReturnValue(true);
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toEqual({
      type: 'warp', destMap: 'SSAnneKitchen', destWarpId: 0,
    });
  });

  it('arriving on 3F (19,3) from 2F has BIT_STANDING_ON_WARP clear: bumps right and up stay on 3F', async () => {
    // 2F's (2,12) stair is the non-door warp tile $39: IsPlayerStandingOnDoorTileOrWarpTile clears the
    // bit before WarpFound1 (engine/overworld/player_state.asm), so function 1 is never consulted.
    for (const press of ['right', 'up'] as const) {
      await world('SSAnne2F', 2, 11, []);
      await walkToWarp('SSAnne3F', 1, { x: 2, y: 12 });
      expect(host.gameMap.mapData?.name).toBe('SSAnne3F');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([19, 3]);
      expect(host.ow.standingOnWarp).toBe(false);
      for (let frame = 0; frame < 80; frame++) { tick([press]); await Promise.resolve(); }
      expect(host.gameMap.mapData?.name, press).toBe('SSAnne3F');
      expect([host.player.mapStepX, host.player.mapStepY], press).toEqual([19, 3]);
    }
  });

  it('the 1F and B1F stairs land with the bit clear both ways (non-door warp tiles)', async () => {
    await world('SSAnne1F', 37, 14, []);
    await walkToWarp('SSAnneB1F', 5, { x: 37, y: 15 });
    expect(host.gameMap.mapData?.name).toBe('SSAnneB1F');
    expect(host.ow.standingOnWarp).toBe(false);
    for (let frame = 0; frame < 80; frame++) { tick(['down']); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('SSAnneB1F');
    await world('SSAnneB1F', 26, 5, []);
    await walkToWarp('SSAnne1F', 9, { x: 27, y: 5 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
    expect(host.ow.standingOnWarp).toBe(false);
    for (let frame = 0; frame < 80; frame++) { tick(['down']); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
  });

  it('a 2F cabin door ($1E) carries the bit into the cabin; leaving lands on the door and its step-out clears it', async () => {
    const upper = map('SSAnne2F'), rooms = map('SSAnne2FRooms');
    const door = upper.warps[0];
    await world('SSAnne2F', door.x, door.y + 1, []);
    await walkToWarp('SSAnne2FRooms', 0, { x: door.x, y: door.y });
    expect(host.gameMap.mapData?.name).toBe('SSAnne2FRooms');
    expect(host.ow.standingOnWarp).toBe(true);

    const exit = rooms.warps.find(w => w.destWarpId === 0)!;
    await world('SSAnne2FRooms', exit.x, exit.y - 1, []);
    await walkToWarp('SSAnne2F', 0, { x: exit.x, y: exit.y });
    expect(host.gameMap.mapData?.name).toBe('SSAnne2F');
    expect(host.gameMap.isDoorTile(host.player.tileX, host.player.tileY)).toBe(true);
    expect(host.ow.doorExitStep).toBe(true);
    expect(host.ow.standingOnWarp).toBe(false);
  });

  it('a 1F cabin exit (mat source) lands on the hallway $4A with the bit kept; a down bump re-enters the cabin', async () => {
    // The cabin mat is an extra-check tile, so IsPlayerStandingOnDoorTileOrWarpTile never clears the bit; the
    // hallway's $4A is a warp tile but not a door, so there is no step-out. A down bump passes function 2 ($01).
    const lower = map('SSAnne1F'), rooms = map('SSAnne1FRooms');
    const exit = rooms.warps[0], hallway = lower.warps[exit.destWarpId];
    await world('SSAnne1FRooms', exit.x, exit.y + 1, []);
    await walkToWarp('SSAnne1F', exit.destWarpId, { x: exit.x, y: exit.y });
    expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([hallway.x, hallway.y]);
    expect(host.gameMap.getTileAt(host.player.tileX, host.player.tileY + 1)).toBe(0x4a);
    expect(host.ow.doorExitStep).toBe(false);
    expect(host.ow.standingOnWarp).toBe(true);
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === 'SSAnne1F'; frame++) {
      tick(['down']); await Promise.resolve();
    }
    for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('SSAnne1FRooms');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([exit.x, exit.y]);
  });

  it('SSAnne3F function 1 gates both the no-collision and collision warp paths at the outward edge', async () => {
    const target = { type: 'warp' as const, destMap: 'SSAnne2F', destWarpId: 7 };
    await world('SSAnne3F', 19, 3, []);
    vi.spyOn(host.gameMap, 'getWarpAt').mockReturnValue({ x: 19, y: 3, destMap: 'SSAnne2F', destWarpId: 7 });
    vi.spyOn(host.gameMap, 'isInstantWarpTile').mockReturnValue(false);
    host.player.direction = 'right'; setKey('right', true); updateInput();
    expect(handleStepComplete(host.overworldDeps(), host.ow, false)).toEqual(target);

    await world('SSAnne3F', 19, 3, []);
    host.player.direction = 'right'; host.ow.standingOnWarp = true;
    vi.spyOn(host.gameMap, 'getWarpAt').mockReturnValue({ x: 19, y: 3, destMap: 'SSAnne2F', destWarpId: 7 });
    vi.spyOn(host.player, 'update').mockImplementation(() => { host.player.justCollided = true; });
    expect(updateOverworld(host.overworldDeps(), host.ow)).toEqual(target);
  });

  it.each([[false, null], [true, { type: 'warp', destMap: 'SSAnneKitchen', destWarpId: 0 }]] as const)(
    'CheckWarpsCollision on SHIP warps only when function 2 passes (front tile %s)', async (pass, expected) => {
      await world('SSAnne1F', 10, 4, []);
      host.ow.standingOnWarp = true;
      vi.spyOn(host.gameMap, 'getWarpAt').mockReturnValue({ x: 10, y: 4, destMap: 'SSAnneKitchen', destWarpId: 0 });
      const frontTile = vi.spyOn(host.gameMap, 'isExtraWarpTileInFrontOfPlayer').mockReturnValue(pass);
      vi.spyOn(host.player, 'update').mockImplementation(() => { host.player.justCollided = true; });
      expect(updateOverworld(host.overworldDeps(), host.ow)).toEqual(expected);
      expect(frontTile).toHaveBeenCalled();
    });

  it('holding up onto Dock (14,0) warps at the end of the step; a side bump there does not', async () => {
    await world('VermilionDock', 14, 1, []);
    host.player.direction = 'up';
    host.player.justCollided = false; // an earlier test's mocked update can leave it set
    let bumped = false;
    for (let i = 0; i < 120 && host.state === 'overworld'; i++) { tick(['up']); bumped ||= host.player.justCollided; }
    expect(host.state).toBe('transition');
    expect(bumped).toBe(false);
    for (let i = 0; i < 600 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('VermilionCity');
    await world('VermilionDock', 14, 0, []);
    for (const side of ['left', 'right'] as const) {
      for (let i = 0; i < 60; i++) tick([side]);
      expect(host.player.direction).toBe(side);
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([14, 0]);
      expect(host.gameMap.mapData?.name).toBe('VermilionDock');
    }
  });

  it('checks door sound from the player tile for all 61 Dock and ship warps', async () => {
    const sounds: string[] = [];
    for (const name of ['VermilionDock', 'SSAnne1F', 'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms',
      'SSAnneKitchen', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow']) {
      await world(name, 3, 3, []);
      const data = host.gameMap.mapData!;
      for (const warp of data.warps) sounds.push(mapChangeSound(data.tileset, host.gameMap.getTileAt(warp.x * 2, warp.y * 2)));
    }
    expect(sounds).toHaveLength(61);
    expect(sounds).toEqual(Array(61).fill('go_outside'));
    expect(mapChangeSound('SHIP', 0x1e)).toBe('go_outside');
  });

  it('checks every tile in both cabin maps for the SHIP bookshelf predef', async () => {
    for (const name of ['SSAnne1FRooms', 'SSAnne2FRooms', 'SSAnneB1FRooms']) {
      await world(name, 4, 7, []);
      const data = host.gameMap.mapData!;
      const bookshelves: [number, number, string][] = [];
      for (let y = 0; y < data.height * 4; y++) for (let x = 0; x < data.width * 4; x++) {
        const predef = host.gameMap.getBookshelfPredef(x, y);
        if (predef) bookshelves.push([x, y, predef]);
      }
      expect(bookshelves, name).toEqual([]);
    }
  });

  it('keeps Girl1 and Gentleman3 inside the 1F cabin map while their walk axes run', async () => {
    await world('SSAnne1FRooms', 18, 5, []);
    const walkers = host.overworldDeps().npcs.filter(npc => npc.data.id === 'girl1' || npc.data.id === 'gentleman3');
    expect(walkers.map(npc => [npc.data.id, npc.data.walkDir])).toEqual([
      ['girl1', 'up_down'], ['gentleman3', 'left_right'],
    ]);
    for (let frame = 0; frame < 900; frame++) { tick(); await Promise.resolve(); }
    const data = host.gameMap.mapData!;
    expect(walkers.every(npc => npc.mapStepX >= 0 && npc.mapStepX < data.width * 2
      && npc.mapStepY >= 0 && npc.mapStepY < data.height * 2)).toBe(true);
  });

  it('keeps the 3F Sailor walking inside the one-tile corridor', async () => {
    await world('SSAnne3F', 9, 3, []);
    const sailor = host.overworldDeps().npcs.find(npc => npc.data.id === 'sailor')!;
    expect(sailor.data.walkDir).toBe('left_right');
    for (let frame = 0; frame < 900; frame++) { tick(); await Promise.resolve(); }
    const data = host.gameMap.mapData!;
    expect(sailor.mapStepX >= 0 && sailor.mapStepX < data.width * 2
      && sailor.mapStepY >= 0 && sailor.mapStepY < data.height * 2).toBe(true);
  });

  it.each([
    ['VermilionDock', 'SHIP_PORT', 'ssanne'], ['SSAnne1F', 'SHIP', 'ssanne'], ['SSAnne2F', 'SHIP', 'ssanne'],
    ['SSAnne2FRooms', 'SHIP', 'ssanne'], ['SSAnne3F', 'SHIP', 'ssanne'], ['SSAnneBow', 'SHIP', 'ssanne'],
    ['SSAnne1FRooms', 'SHIP', 'ssanne'], ['SSAnneB1F', 'SHIP', 'ssanne'],
    ['SSAnneB1FRooms', 'SHIP', 'ssanne'], ['SSAnneKitchen', 'SHIP', 'ssanne'],
  ] as const)('%s keeps S.S. Anne music, the Vermilion palette and the cartridge tile animation', async (name, tileset, track) => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world(name, 3, 3, []);
    until(() => music.mock.calls.some(call => call[0] === track), () => [], 900);
    expect(music.mock.calls.map(call => call[0])).toContain(track);
    expect(host.gameMap.mapData?.tileset).toBe(tileset);
    expect(getMapPalette(name)).toBe('VERMILION');
    expect(mapTileAnimations(name)).toBe(1);
  });

  it('keeps Ship/Dock outside Escape Rope and uses the existing Vermilion whiteout destination', async () => {
    const shipMaps = ['VermilionDock', 'SSAnne1F', 'SSAnne1FRooms', 'SSAnne2F', 'SSAnne2FRooms',
      'SSAnne3F', 'SSAnneBow', 'SSAnneB1F', 'SSAnneB1FRooms', 'SSAnneKitchen'];
    for (const name of shipMaps) {
      expect(canUseEscapeRope({ mapName: name, tileset: map(name).tileset }), name).toBe(false);
      if (name !== 'VermilionDock') expect(isBikeRidingAllowed(name, map(name).tileset), name).toBe(false);
    }
    expect(escapeRopeDestination({ destMap: 'VermilionDock', destWarpId: 0 })).toBeNull();
    expect(escapeRopeDestination({ destMap: 'VermilionCity', destWarpId: 5 }))
      .toEqual({ destMap: 'VermilionCity', stepPos: { x: 11, y: 4 } });
  });

  it.each(['SSAnne1F', 'SSAnne1FRooms', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
    'SSAnneB1F', 'SSAnneB1FRooms'] as const)(
    'blacks out from %s to the last Vermilion Pokecenter destination', async name => {
    await world('VermilionPokecenter', 3, 2, []);
    host.overworldDeps().onPokecenterHeal?.();
    await world(name, 15, 4, []);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['VermilionCity', 11, 4]);
    },
  );

  it('exposes debug warps for all extracted ship maps', () => {
    const debug = readFileSync('src/debug.ts', 'utf8');
    expect(debug).toContain("map: 'VermilionDock', warpId: 1, stepPos: { x: 14, y: 4 }");
    expect(debug).toContain("map: 'SSAnne1F', warpId: 1");
    expect(debug).toContain("map: 'SSAnne2F', warpId: 6");
    expect(debug).toContain("map: 'SSAnne2FRooms', warpId: 0");
    expect(debug).toContain("map: 'SSAnne3F', warpId: 0");
    expect(debug).toContain("map: 'SSAnneBow', warpId: 0");
    expect(debug).toContain("map: 'SSAnne1FRooms', warpId: 0");
    expect(debug).toContain("map: 'SSAnneB1F', warpId: 5");
    expect(debug).toContain("map: 'SSAnneB1FRooms', warpId: 0");
    expect(debug).toContain("map: 'SSAnneKitchen', warpId: 0");
  });

  it('walks the 1F stairs both ways through the real warp path', async () => {
    await world('SSAnne1F', 2, 7, []);
    const up = await walkToWarp('SSAnne2F', 6, { x: 2, y: 6 });
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, up])
      .toEqual(['SSAnne2F', 2, 4, 'up']);
    expect(getPikachuSpawnState()).toBe(0);
    await world('SSAnne2F', 2, 5, []);
    const down = await walkToWarp('SSAnne1F', 8, { x: 2, y: 4 });
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, down])
      .toEqual(['SSAnne1F', 2, 6, 'up']);
    expect(getPikachuSpawnState()).toBe(0);
  });
});

async function saveAndContinue(): Promise<void> {
  const previousStorage = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0,
  } as Storage;
  try {
    host.writeSave();
    await host.loadSavedGame();
  } finally {
    globalThis.localStorage = previousStorage;
  }
}

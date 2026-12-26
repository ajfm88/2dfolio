import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction } from '../core';
import type { MapData } from '../core/types';
import type { ScriptCommand } from '../script';
import type { TextHandlerContext } from '../story/text_handlers';
import { getHiddenEventScript } from '../story/hidden_events';
import { ssAnneKitchenCook7Text } from '../story/ss_anne_kitchen';
import { getTextProgramData } from '../text/program_data';
import { EVENT, getMapScript, hasFlag, isNoNpcFacePlayer, setFlag, setMapScript } from '../events';
import { frameNow, mon, host, loadMainBattleRig, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { getActiveScript } from '../script/script_controller';
import { setKey, updateInput } from '../input';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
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
import { isObjectHidden, showObject } from './toggleable_objects';
import { recordDefeated } from './story_state';
import { canRunVermilionDockMapScript, ssAnne2FScript,
  SS_ANNE_2F, SS_ANNE_2F_RIVAL_AFTER_BATTLE, SS_ANNE_2F_RIVAL_EXIT, SS_ANNE_2F_NOOP } from './ss_anne';
import * as dockScript from './ss_anne';
import { GameMap } from './map';
import { handleStepComplete, runMapScript, updateOverworld } from './overworld_controller';
import { getTextHandler } from '../story/text_handlers';
import { getPikachuSpawnState } from '../pikachu/pikachu_spawn';
import { areSpritesUpdateEnabled, setSpritesUpdateEnabled, updateSprites } from './sprites';
import { isBikeRidingAllowed } from './bicycle';
import { getAllItemIds } from '../items';
import { MAP_TEXT_PTRS, symToOffset } from '../rom/rom_offsets';
import { getDockDepartureVisual } from './dock_departure_overlay';
import { getTileAnimationState } from './tile_animation';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & { handleBlackoutWarp(): void; defeatedTrainers: Set<string>;
  warpTransition: { phase: 'fade' | 'loading' | 'dark'; pending: Promise<void> | null } | null };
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
async function driveUntil(predicate: () => boolean, limit: number): Promise<void> {
  for (let frame = 0; frame < limit && !predicate(); frame++) {
    tick(framePulse());
    await Promise.resolve();
  }
  expect(predicate()).toBe(true);
}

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

async function walkToWarp(
  destination: string, destinationWarpId?: number, sourceWarp?: { x: number; y: number }, blockedRetries = 0, stopAtDark = false,
): Promise<Direction> {
  const source = host.gameMap.mapData!.name;
  const path = pathToWarp(destination, destinationWarpId, sourceWarp);
  const retry = async (): Promise<Direction> => {
    if (blockedRetries >= 8) throw new Error(`blocked by moving NPCs after 8 route retries from ${source} to ${destination}:${destinationWarpId}`);
    for (let frame = 0; frame < 80; frame++) { tick(); await Promise.resolve(); }
    return walkToWarp(destination, destinationWarpId, sourceWarp, blockedRetries + 1, stopAtDark);
  };
  if (!path) return retry();
  if (path.length === 0 && !host.ow.standingOnWarp) {
    const x = host.player.mapStepX, y = host.player.mapStepY;
    const direction: Direction = y === 0 ? 'down' : y >= host.gameMap.mapData!.height * 2 - 1 ? 'up'
      : x === 0 ? 'right' : x >= host.gameMap.mapData!.width * 2 - 1 ? 'left' : 'down';
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === source
      && host.player.mapStepX === x && host.player.mapStepY === y; frame++) {
      tick([direction]); await Promise.resolve();
      if (stopAtDark && host.gameMap.mapData?.name !== source && live.warpTransition) {
        await live.warpTransition.pending;
        if (live.warpTransition?.phase === 'dark') return direction;
      }
    }
    if (host.gameMap.mapData?.name === source && host.player.mapStepX === x && host.player.mapStepY === y)
      return retry();
    for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
    return walkToWarp(destination, destinationWarpId, sourceWarp, 0, stopAtDark);
  }
  for (const direction of path) {
    const x = host.player.mapStepX, y = host.player.mapStepY;
    host.player.direction = direction;
    for (let frame = 0; frame < 80 && host.gameMap.mapData?.name === source
      && host.player.mapStepX === x && host.player.mapStepY === y; frame++) {
      tick([direction]); await Promise.resolve();
      if (stopAtDark && host.gameMap.mapData?.name !== source && live.warpTransition) {
        await live.warpTransition.pending;
        if (live.warpTransition?.phase === 'dark') return direction;
      }
    }
    if (host.gameMap.mapData?.name === source && host.player.mapStepX === x && host.player.mapStepY === y)
      return retry();
    for (let frame = 0; frame < 120 && host.state !== 'overworld'; frame++) {
      tick(); await Promise.resolve();
      if (stopAtDark && host.gameMap.mapData?.name !== source && live.warpTransition) {
        await live.warpTransition.pending;
        if (live.warpTransition?.phase === 'dark') return direction;
      }
    }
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
      { x: 36, y: 4, destMap: 'SSAnneCaptainsRoom', destWarpId: 0 },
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
    expect(map('SSAnneCaptainsRoom')).toMatchObject({
      width: 3, height: 4, tileset: 'SHIP', borderBlock: 12,
      warps: [{ x: 0, y: 7, destMap: 'SSAnne2F', destWarpId: 8 }],
      signs: [{ textId: 2, x: 4, y: 1 }, { textId: 3, x: 1, y: 2 }],
      npcs: [{ id: 'captain', sprite: 'captain', x: 4, y: 2, movement: 'stay', direction: 'up', textId: 1 }],
    });
  });

  it('walks the Captain room door both ways through its real S.S. Anne warps', async () => {
    await world('SSAnne1F', 6, 4, []);
    expect(map('SSAnne1F').warps.find(entry => entry.destWarpId === 6)).toEqual(
      { x: 2, y: 6, destMap: 'SSAnne2F', destWarpId: 6 });
    const upperWarps = map('SSAnne2F').warps;
    expect(upperWarps[upperWarps.length - 1]).toEqual({ x: 36, y: 4, destMap: 'SSAnneCaptainsRoom', destWarpId: 0 });
    expect(map('SSAnneCaptainsRoom').warps).toEqual([
      { x: 0, y: 7, destMap: 'SSAnne2F', destWarpId: 8 },
    ]);
    await world('SSAnne2F', 36, 6, []);
    await walkToWarp('SSAnneCaptainsRoom', 0, { x: 36, y: 4 });
    expect(host.gameMap.mapData?.name).toBe('SSAnneCaptainsRoom');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([0, 7]);
    expect(getPikachuSpawnState()).toBe(0);
    expect([host.ow.standingOnWarp, host.ow.doorExitStep]).toEqual([false, false]);
    for (let frame = 0; frame < 80; frame++) { tick(['left']); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('SSAnneCaptainsRoom'); // tile $37 has no carried bit, so a collision does not bump back.
    await walkToWarp('SSAnne2F', 8, { x: 0, y: 7 });
    expect(host.gameMap.mapData?.name).toBe('SSAnne2F');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([36, 4]);
    expect(getPikachuSpawnState()).toBe(0);
    expect([host.ow.standingOnWarp, host.ow.doorExitStep]).toEqual([false, false]);
    for (let frame = 0; frame < 80; frame++) { tick(['up']); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('SSAnne2F'); // tile $39 has no carried bit either.
  });

  it('keeps the rival hidden away from the trigger and selects each source walk-in path', async () => {
    await world('SSAnne2F', 36, 7, []);
    const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival');
    expect(rival?.hidden).toBe(true);
    expect(isObjectHidden('SSAnne2F', 2)).toBe(true);
    expect(getMapScript('SSAnne2F')).toBe(0);

    for (const [x, y, steps] of [[36, 8, 3], [37, 8, 4]] as const) {
      setMapScript(SS_ANNE_2F, 0);
      await world('SSAnne2F', x, y, []);
      const action = runMapScript(host.overworldDeps(), host.ow, true);
      expect(action?.type, `trigger ${x},${y}`).toBe('script');
      if (action?.type === 'script') {
        expect(action.commands).toContainEqual({ type: 'showObject', toggle: 0x73 });
        host.startScript(action.commands);
        const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival')!;
        await driveUntil(() => rival.movement.scripted, 500);
        expect(joyIgnore()).toBe('dpad');
        expect(getMapScript('SSAnne2F')).toBe(1);
        await driveUntil(() => !rival.movement.scripted, 4000);
        expect([rival.mapStepX, rival.mapStepY]).toEqual([36, steps === 4 ? 8 : 7]);
      }
      expect(getMapScript('SSAnne2F'), `trigger ${x},${y} stores state 1`).toBe(1);
    }

  });

  it('reaches the Captain doorway from (36,5) without crossing the rival trigger', async () => {
    setMapScript(SS_ANNE_2F, 0);
    setJoyIgnore('none');
    await world('SSAnne2F', 36, 5, []);
    await walkToWarp('SSAnneCaptainsRoom', 0, { x: 36, y: 4 });
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['SSAnneCaptainsRoom', 0, 7]); // the doorway is reachable without crossing the trigger at y=8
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
    expect(data.textPointers.SSAnneCaptainsRoom_TextPointers).toEqual([
      { call: 'handler' }, { call: 'text', program: 'SSAnneCaptainsRoomTrashText' },
      { call: 'text', program: 'SSAnneCaptainsRoomSeasickBookText' },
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
    expect(data.programs['SSAnne2FRivalText.Text']).toEqual([{ op: 'far', program: '_SSAnne2FRivalText' }]);
    expect(data.programs.SSAnneCaptainsRoomRubCaptainsBackText).toEqual([
      { op: 'far', program: '_SSAnneCaptainsRoomRubCaptainsBackText' }, { op: 'asm' },
    ]);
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

  it.skipIf(!process.env.ROM_PATH)('checks the Rival and Captain text_asm table pointers and nested rub opcode', () => {
    const bytes = readFileSync(process.env.ROM_PATH!);
    const off = (bank: number, address: number) => bank * 0x4000 + (address & 0x3fff);
    const tableWord = (mapName: string, index: number) => {
      const table = MAP_TEXT_PTRS[mapName]!;
      return bytes.readUInt16LE(table.offset + index * 2);
    };
    expect(MAP_TEXT_PTRS.SSAnne2F).toEqual({ offset: symToOffset(0x18, 0x5509), bank: 0x18, count: 3 });
    expect(tableWord('SSAnne2F', 1)).toBe(0x5514);
    expect(bytes[off(0x18, 0x5514)]).toBe(0x08); // SSAnne2FRivalText: text_asm
    expect(tableWord('SSAnne2F', 2)).toBe(0x553d);
    for (const address of [0x552e, 0x5533, 0x5538, 0x553d]) {
      expect(bytes[off(0x18, address)], `SSAnne2F text_far at $${address.toString(16)}`).toBe(0x17);
    }
    expect(MAP_TEXT_PTRS.SSAnneCaptainsRoom).toEqual({ offset: symToOffset(0x18, 0x58d5), bank: 0x18, count: 3 });
    expect(tableWord('SSAnneCaptainsRoom', 0)).toBe(0x58db);
    expect(bytes[off(0x18, 0x58db)]).toBe(0x08); // CaptainText: text_asm
    expect(tableWord('SSAnneCaptainsRoom', 1)).toBe(0x5965);
    expect(tableWord('SSAnneCaptainsRoom', 2)).toBe(0x596a);
    for (const address of [0x591a, 0x5950, 0x5955, 0x595b, 0x5960, 0x5965, 0x596a]) {
      expect(bytes[off(0x18, address)], `Captain-room text_far at $${address.toString(16)}`).toBe(0x17);
    }
    expect(bytes[off(0x18, 0x591a)]).toBe(0x17); // RubCaptainsBackText starts with text_far.
    expect(bytes[off(0x18, 0x591e)]).toBe(0x08); // Its nested text_asm after text_far.
  });
});

describe('C2 checkpoint-04 rival scene and Captain', () => {
  it('ports SetFacingDirection without changing the x=36 player facing', async () => {
    for (const [x, playerFacing, expectedPlayerFacing, rivalFacing] of [
      [36, 'down', 'down', 'down'], [37, 'up', 'left', 'right'],
    ] as const) {
      await world('SSAnne2F', x, 8, []);
      host.player.direction = playerFacing;
      setMapScript(SS_ANNE_2F, 1);
      const facing = ssAnne2FScript(host.player, host.overworldDeps().npcs)!;
      expect(facing.type).toBe('script');
      if (facing.type !== 'script') continue;
      for (const command of facing.commands) if (command.type === 'callback') command.fn();
      expect(host.player.direction).toBe(expectedPlayerFacing);
      expect(facing.commands).toContainEqual({ type: 'faceNpc', npcId: 'rival', direction: rivalFacing, write: 'live' });
    }
  });

  it('uses the source two start facings, RIVAL2 first party (trainer no. 1), and the saved result texts', async () => {
    for (const [x, playerFacing, rivalFacing] of [[36, 'down', 'down'], [37, 'left', 'right']] as const) {
      host.playerParty.push(mon(25, 20));
      await world('SSAnne2F', x, 8, []);
      expect(host.pikachuFollower.visible).toBe(true);
      host.player.direction = playerFacing;
      const entry = runMapScript(host.overworldDeps(), host.ow, true);
      expect(entry?.type).toBe('script');
      if (entry?.type !== 'script') continue;
      host.startScript(entry.commands);
      const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival')!;
      await driveUntil(() => rival.movement.scripted, 500);
      expect(joyIgnore()).toBe('dpad');
      until(() => host.state === 'battle', framePulse, 7000);
      const waiter = host.overworldDeps().npcs.find(npc => npc.data.id === 'waiter')!;
      expect([rival.mapStepX, rival.mapStepY, rival.direction]).toEqual([36, x === 37 ? 8 : 7, rivalFacing]);
      expect(waiter.data.walkDir).toBe('up_down');
      expect(Math.abs(waiter.mapStepX - rival.mapStepX)).toBeGreaterThan(20);
      expect(host.pikachuFollower.visible).toBe(true);
      expect(getMapScript(SS_ANNE_2F)).toBe(SS_ANNE_2F_RIVAL_AFTER_BATTLE);
      expect(host.session?.state.wCurOpponent).toBe(getTrainerClass('RIVAL2')!.id + 200);
      // scripts/SSAnne2F.asm loads wTrainerNo $1: RIVAL2's first party, not Pokémon Tower's.
      expect(host.session?.state.mem[W_TRAINER_NO]).toBe(1);
      expect(getTrainerClass('RIVAL2')!.parties[0]).toMatchObject([
        { species: 'SPEAROW', level: 19 }, { species: 'RATTATA', level: 16 },
        { species: 'SANDSHREW', level: 18 }, { species: 'EEVEE', level: 20 },
      ]);
      expect(getActiveScript()?.commands).toContainEqual(expect.objectContaining({
        type: 'startBattle', trainerClass: 'RIVAL2', partyIndex: 0,
        endBattleLabels: { win: 'SSAnne2FRivalDefeatedText', lose: 'SSAnne2FRivalVictoryText' },
      }));
      host.state = 'overworld';
      resetMainBattleRig();
    }
  });

  it('resets a lost RIVAL2 encounter without hiding the rival or printing the rival victory text', async () => {
    await world('SSAnne2F', 36, 8, []);
    const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival')!;
    showObject(0x73);
    rival.hidden = false;
    setMapScript(SS_ANNE_2F, SS_ANNE_2F_RIVAL_AFTER_BATTLE);
    setJoyIgnore('dpad');
    const blackoutAction = runMapScript(host.overworldDeps(), host.ow, true, true);
    expect(blackoutAction).toBeNull();
    expect(programs(blackoutAction?.type === 'script' ? blackoutAction.commands : []))
      .not.toContain('SSAnne2FRivalVictoryText');
    expect([getMapScript(SS_ANNE_2F), rival.hidden, isObjectHidden(SS_ANNE_2F, 2), joyIgnore()])
      .toEqual([0, false, false, 'none']);
    expect(programs(getActiveScript()?.commands ?? [])).not.toContain('SSAnne2FRivalVictoryText');
    await world('SSAnne2F', 36, 4, []);
    expect(ssAnne2FScript(host.player, host.overworldDeps().npcs)).toBeNull();
    const repeatTalk = getTextHandler('SSAnne2F', 2)!(context());
    expect(repeatTalk.some(command => command.type === 'startBattle')).toBe(false);
    expect(programs(repeatTalk)).toContain('SSAnne2FRivalText.Text');
    await world('SSAnne2F', 37, 8, []);
    expect(runMapScript(host.overworldDeps(), host.ow, true)?.type).toBe('script');
  });

  it.each([
    [37, ['down', 'down', 'down', 'down']],
    [36, ['right', 'down', 'down', 'down', 'down', 'down']],
  ] as const)('uses the x=%i win exit, alternate music and terminal no-op state', async (x, path) => {
    host.playerParty.push(mon(25, 20));
    await world('SSAnne2F', x, 8, []);
    const rival = host.overworldDeps().npcs.find(npc => npc.data.id === 'rival')!;
    expect(host.pikachuFollower.visible).toBe(true);
    const pikachuTile = [host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY];
    showObject(0x73);
    rival.setSpritePosition1({ x: 36, y: x === 37 ? 8 : 7 });
    rival.setMovementBytesToFF();
    rival.hidden = false;
    setMapScript(SS_ANNE_2F, SS_ANNE_2F_RIVAL_AFTER_BATTLE);
    const stop = vi.spyOn(audio, 'stopAllMusic').mockImplementation(() => {});
    const music = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    const won = runMapScript(host.overworldDeps(), host.ow, true);
    expect(won?.type).toBe('script');
    if (won?.type !== 'script') return;
    expect(path).toHaveLength(x === 37 ? 4 : 6);
    expect(programs(won.commands)).toContain('SSAnne2FRivalCutMasterText');
    host.startScript(won.commands);
    await driveUntil(() => rival.movement.scripted, 7000);
    expect(joyIgnore()).toBe('dpad');
    expect([stop.mock.calls.length, music.mock.calls.length, getMapScript(SS_ANNE_2F)])
      .toEqual([1, 1, SS_ANNE_2F_RIVAL_EXIT]);
    await driveUntil(() => host.state === 'overworld' && getMapScript(SS_ANNE_2F) === SS_ANNE_2F_NOOP, 7000);
    expect(stop).toHaveBeenCalled();
    expect(music).toHaveBeenCalledWith('meetrival', 'rivalAlternate');
    expect([rival.mapStepX, rival.mapStepY]).toEqual(x === 37 ? [36, 12] : [37, 12]);
    expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual(pikachuTile);
    expect(rival.hidden).toBe(true);
    expect(isObjectHidden(SS_ANNE_2F, 2)).toBe(true);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    await saveAndContinue();
    expect(getMapScript(SS_ANNE_2F)).toBe(SS_ANNE_2F_NOOP);
    expect(isObjectHidden(SS_ANNE_2F, 2)).toBe(true);
    resetMainBattleRig();
  });

  it('sets the shared no-face bit only in the Captain room before HM01', async () => {
    await world('SSAnneCaptainsRoom', 4, 3, []);
    expect(isNoNpcFacePlayer()).toBe(false); // EnterMap clears the bit.
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(isNoNpcFacePlayer()).toBe(true);
    setFlag('GOT_HM01');
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(isNoNpcFacePlayer()).toBe(false);
  });

  it('dispatches the Captain room trash and seasick-book text handlers', () => {
    expect(programs(getTextHandler('SSAnneCaptainsRoom', 2)!(context()))).toContain('SSAnneCaptainsRoomTrashText');
    expect(programs(getTextHandler('SSAnneCaptainsRoom', 3)!(context()))).toContain('SSAnneCaptainsRoomSeasickBookText');
  });

  it('binds HM01 into the received text and keeps rub, jingle, and the full-bag retry separate', async () => {
    await world('SSAnneCaptainsRoom', 4, 3, []);
    runMapScript(host.overworldDeps(), host.ow, true);
    host.player.direction = 'up';
    host.bag.items.push(...getAllItemIds().filter(id => id !== 'HM01').slice(0, 20).map(id => ({ id, count: 1 })));
    let jingleActive = false;
    const musicOrder: string[] = [];
    vi.spyOn(audio, 'playMusicNew').mockImplementation(async name => {
      musicOrder.push(name);
      jingleActive = name === 'pkmnhealed';
    });
    vi.spyOn(audio, 'isMusicChannelActive').mockImplementation(channel => channel === 1 && jingleActive);

    const received = getTextHandler('SSAnneCaptainsRoom', 1)!(context());
    const captain = host.overworldDeps().npcs.find(npc => npc.data.id === 'captain')!;
    captain.requestFacePlayer(); captain.serviceFacePlayer(host.player.direction); // player.ts talk path
    host.startScript(received);
    const gift = received.find(command => command.type === 'giveItem');
    expect(gift).toMatchObject({ itemId: 'HM01', count: 1 });
    if (gift?.type !== 'giveItem') throw new Error('Captain HM01 gift missing');
    expect(gift.successCommands).toContainEqual(expect.objectContaining({
      type: 'printText', program: 'SSAnneCaptainsRoomCaptainReceivedHM01Text', bindings: { stringBuffer: 'HM01' },
    }));
    expect(gift.successCommands).toContainEqual({ type: 'setFlag', flag: 'GOT_HM01' });
    expect(gift.failCommands).toContainEqual({ type: 'printText', program: 'SSAnneCaptainsRoomCaptainHM01NoRoomText' });

    await driveUntil(() => host.state === 'script', 200);
    await driveUntil(() => musicOrder.includes('pkmnhealed'), 1500);
    expect(isNoNpcFacePlayer()).toBe(true);
    expect(hasFlag(EVENT.RUBBED_CAPTAINS_BACK)).toBe(false);
    expect(hasFlag('GOT_HM01')).toBe(false);
    expect(captain.direction).toBe('up'); // the queued turn remains blocked during the rub jingle.
    jingleActive = false;
    // "I feel much better" goes through PrintText, whose UpdateSprites serves the queued turn.
    await driveUntil(() => captain.direction === 'down', 3000);
    expect(host.state).toBe('script');
    expect(isNoNpcFacePlayer()).toBe(false);
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 6000);
    expect(captain.direction).toBe('up'); // CloseTextDisplay restores the facing DisplayTextIDInit saved.
    expect(hasFlag(EVENT.RUBBED_CAPTAINS_BACK)).toBe(true);
    expect(hasFlag('GOT_HM01')).toBe(false);
    expect(host.bag.getCount('HM01')).toBe(0);
    expect(musicOrder.slice(0, 2)).toEqual(['pkmnhealed', 'ssanne']);

    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(isNoNpcFacePlayer()).toBe(true); // the Captain map script sets the gate again while HM01 is missing.
    host.bag.items.pop();
    host.player.direction = 'up';
    musicOrder.length = 0;
    jingleActive = false;
    captain.requestFacePlayer(); captain.serviceFacePlayer(host.player.direction); // player.ts talk path
    host.startScript(getTextHandler('SSAnneCaptainsRoom', 1)!(context()));
    await driveUntil(() => host.state === 'script', 200);
    await driveUntil(() => musicOrder.includes('pkmnhealed'), 1500);
    jingleActive = false;
    await driveUntil(() => captain.direction === 'down', 3000);
    expect(hasFlag('GOT_HM01')).toBe(false); // turned for "I feel much better", before the gift text
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null && hasFlag('GOT_HM01'), 6000);
    expect(captain.direction).toBe('up');
    expect(host.bag.getCount('HM01')).toBe(1);
    expect(hasFlag(EVENT.RUBBED_CAPTAINS_BACK)).toBe(true);
    expect(isNoNpcFacePlayer()).toBe(false);
    expect(programs(getTextHandler('SSAnneCaptainsRoom', 1)!(context()))).toContain('SSAnneCaptainsRoomCaptainNotSickAnymoreText');
    captain.direction = 'up';
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(isNoNpcFacePlayer()).toBe(false);
    captain.requestFacePlayer(); captain.serviceFacePlayer(host.player.direction); // player.ts talk path
    host.startScript(getTextHandler('SSAnneCaptainsRoom', 1)!(context()));
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 3000);
    expect(captain.direction).toBe('down'); // with GOT_HM01 the ordinary pending turn is no longer gated.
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

  it('the Dock map script gates departure on HM01 and destination warp 1', async () => {
    await world('VermilionDock', 8, 4, []);
    const playMusic = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    expect(hasFlag('GOT_HM01')).toBe(false);
    const guard = vi.spyOn(dockScript, 'canRunVermilionDockMapScript');
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(guard).toHaveBeenCalledWith(false);
    expect(canRunVermilionDockMapScript(false)).toBe(false);
    setFlag('GOT_HM01');
    expect(canRunVermilionDockMapScript(hasFlag('GOT_HM01'))).toBe(true);
    host.ow.destinationWarpId = 0;
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    host.ow.destinationWarpId = 1;
    const departure = runMapScript(host.overworldDeps(), host.ow, true);
    expect(departure?.type).toBe('script');
    const commands = departure?.type === 'script' ? departure.commands : [];
    expect(commands.filter(command => command.type === 'wait').map(command => command.type === 'wait' ? command.frames : 0))
      .toEqual([4, 120, 3, 3, 1024, 2, 120, 3]);
    expect(commands.filter(command => command.type === 'pushPlayer')).toEqual(Array(3).fill({ type: 'pushPlayer', direction: 'up' }));
    expect(commands.filter(command => command.type === 'sound')).toEqual([
      { type: 'sound', name: 'ss_anne_horn', waitForCurrent: true, waitForFinish: false },
      { type: 'sound', name: 'ss_anne_horn', waitForFinish: false },
    ]);
    expect(hasFlag('SS_ANNE_LEFT')).toBe(true);
    expect(joyIgnore()).toBe('all');
    expect(playMusic).toHaveBeenCalledTimes(1);
    expect(playMusic).toHaveBeenCalledWith('surfing');
    expect(hasFlag('STARTED_WALKING_OUT_OF_DOCK')).toBe(false);
    expect(hasFlag('WALKED_OUT_OF_DOCK')).toBe(false);
  });

  it('writes IMAGEINDEX 0 after the smoke copy and before the first 120-frame delay', async () => {
    await world('VermilionDock', 8, 4, []);
    setFlag('GOT_HM01');
    host.ow.destinationWarpId = 1;
    const departure = runMapScript(host.overworldDeps(), host.ow, true);
    expect(departure?.type).toBe('script');
    if (departure?.type !== 'script') return;
    const start = frameNow();
    host.startScript(departure.commands);
    await driveUntil(() => host.player.imageIndexOverride === 0, 12);
    expect(frameNow() - start).toBe(4);
    expect(getDockDepartureVisual()?.model.imageIndex).toBe(0);
  });

  it('continues servicing the Dock water tile animation during the frozen scroll', async () => {
    await world('VermilionDock', 8, 4, []);
    setFlag('GOT_HM01');
    host.ow.destinationWarpId = 1;
    const departure = runMapScript(host.overworldDeps(), host.ow, true);
    expect(departure?.type).toBe('script');
    if (departure?.type !== 'script') return;
    host.startScript(departure.commands);
    await driveUntil(() => !areSpritesUpdateEnabled(), 450);
    const waterBefore = Array.from(getTileAnimationState().pixels.water);
    await driveUntil(() => Array.from(getTileAnimationState().pixels.water).some((byte, i) => byte !== waterBefore[i]), 24);
    expect(getDockDepartureVisual()?.model.scrollFrames).toBeGreaterThan(0);
  });

  it('when the ship is already gone, warp 1 starts the scripted walk-out without replaying departure', async () => {
    await world('VermilionDock', 14, 2, []);
    setFlag('GOT_HM01');
    setFlag('SS_ANNE_LEFT');
    host.ow.destinationWarpId = 1;
    const playMusic = vi.spyOn(audio, 'playMusic').mockResolvedValue();
    const walkOut = runMapScript(host.overworldDeps(), host.ow, true);
    expect(walkOut?.type).toBe('script');
    const commands = walkOut?.type === 'script' ? walkOut.commands : [];
    expect(commands).toEqual([
      { type: 'wait', frames: 3, native: true },
      { type: 'joyIgnore', mask: 'all' },
      { type: 'pushPlayer', direction: 'up' },
      { type: 'pushPlayer', direction: 'up' },
      { type: 'pushPlayer', direction: 'up' },
    ]);
    expect([hasFlag('STARTED_WALKING_OUT_OF_DOCK'), hasFlag('WALKED_OUT_OF_DOCK'), host.gameMap.numberOfWarps])
      .toEqual([true, false, 2]);
    expect(playMusic).not.toHaveBeenCalled();
    const sounds = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    host.startScript(commands);
    await driveUntil(() => host.gameMap.mapData?.name === 'VermilionCity' && host.state === 'overworld'
      && !getActiveScript() && host.player.mapStepY === 29, 300);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([18, 29]);
    expect(sounds.mock.calls.map(([name]) => name).filter(name => name === 'collision' || name === 'go_outside'))
      .toEqual(['collision', 'go_outside']);
  });

  it('the third Dock UP collides into Vermilion, then the city runs its own entry movement', async () => {
    await world('VermilionDock', 14, 2, [mon(25, 45)]);
    const sounds = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    host.player.direction = 'up';
    setFlag('GOT_HM01');
    host.ow.destinationWarpId = 1;
    const departure = runMapScript(host.overworldDeps(), host.ow, true)!;
    expect(departure.type).toBe('script');
    if (departure.type !== 'script') return;
    const departureFrame = frameNow();
    host.startScript(departure.commands);

    await driveUntil(() => !areSpritesUpdateEnabled(), 450);
    expect(frameNow() - departureFrame).toBe(130); // four VBlanks, Delay120, CopyScreen(3), water transfer(3)
    expect([getDockDepartureVisual()?.model.stage, getDockDepartureVisual()?.model.obp1,
      getDockDepartureVisual()?.model.driftCalls]).toEqual(['scrolling', 0, 1]);
    expect(getDockDepartureVisual()?.model.frozenPlayer.map(sprite => sprite.frameY)).toEqual([0]);
    const followerUpdate = vi.spyOn(host.pikachuFollower, 'updateSprite');
    updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
    expect(followerUpdate).not.toHaveBeenCalled(); // UpdateSprites returns before Pikachu's slot 15.
    await driveUntil(() => hasFlag('STARTED_WALKING_OUT_OF_DOCK'), 1400);
    expect(frameNow() - departureFrame).toBe(1276); // Source marks Started before its final Delay3.
    expect([getDockDepartureVisual()?.model.windowY, getDockDepartureVisual()?.model.windowHoldFrames,
      getDockDepartureVisual()?.model.obp1, host.player.imageIndexOverride]).toEqual([0x90, 120, 0, null]);
    expect([host.gameMap.mapData?.name, host.gameMap.numberOfWarps, areSpritesUpdateEnabled()])
      .toEqual(['VermilionDock', 1, true]);

    await driveUntil(() => host.gameMap.mapData?.name === 'VermilionCity'
      && host.state === 'overworld' && !getActiveScript() && host.player.mapStepY === 29, 300);
    expect([host.player.mapStepX, host.player.mapStepY, host.ow.destinationWarpId]).toEqual([18, 29, 5]);
    expect(host.ow.curMapLoaded2).toBe(false); // EnterMap bit was consumed by the left-ship callback.
    expect(hasFlag('WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT')).toBe(true);
    expect(sounds.mock.calls.map(([name]) => name).filter(name => name === 'collision' || name === 'go_outside'))
      .toEqual(['collision', 'go_outside']); // wJoyIgnore masks the Dock's simulated UP at the end-step check.
    expect(hasFlag('WALKED_OUT_OF_DOCK')).toBe(false); // The third Dock UP itself collides; the city owns its later movement.

    await host.handleWarpLoad('VermilionDock', 0);
    await host.finishFade();
    host.state = 'overworld';
    expect([host.gameMap.numberOfWarps, host.ow.destinationWarpId]).toEqual([2, 0]);
    expect(runMapScript(host.overworldDeps(), host.ow, true)).toBeNull();
    expect(hasFlag('WALKED_OUT_OF_DOCK')).toBe(true);
    expect(joyIgnore()).toBe('none');
  });

  it('persists wDestinationWarpID through Continue and resets the sprite-update gate on map entry', async () => {
    const previousStorage = globalThis.localStorage;
    let saved: string | null = null;
    vi.stubGlobal('localStorage', {
      getItem: () => saved,
      setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0,
    } as Storage);
    try {
      await world('VermilionDock', 8, 4, []);
      expect(areSpritesUpdateEnabled()).toBe(true);
      host.ow.destinationWarpId = 1;
      host.writeSave();
      host.ow.destinationWarpId = 0;
      setSpritesUpdateEnabled(false);
      await host.loadSavedGame();
      expect(host.ow.destinationWarpId).toBe(1);
      expect(areSpritesUpdateEnabled()).toBe(true);
    } finally { vi.stubGlobal('localStorage', previousStorage); }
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
      const enteredFacing = await walkToWarp('SSAnne1FRooms', i, { x: door.x, y: door.y }, 0, true);
      expect(host.gameMap.mapData?.name).toBe('SSAnne1FRooms');
      await live.warpTransition!.pending;
      expect(live.warpTransition?.phase).toBe('dark');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([cabinDoor.x, cabinDoor.y]);
      expect(enteredFacing).toBe('up');
      expect(host.player.direction).toBe(enteredFacing); // arrival facing is read while the screen is black
      await host.finishFade();
      expect(getPikachuSpawnState()).toBe(0);
      const exitedFacing = await walkToWarp('SSAnne1F', i + 2, { x: cabinDoor.x, y: cabinDoor.y }, 0, true);
      expect(host.gameMap.mapData?.name).toBe('SSAnne1F');
      await live.warpTransition!.pending;
      expect(live.warpTransition?.phase).toBe('dark');
      expect([host.player.mapStepX, host.player.mapStepY]).toEqual([door.x, door.y]);
      expect(exitedFacing).toBe('up');
      expect(host.player.direction).toBe(exitedFacing); // arrival facing is read while the screen is black
      if (i < doors.length - 1) await host.finishFade();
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

  it('SHIP_PORT and OVERWORLD use function 2; indoor tilesets skip it', () => {
    const gameMap = new GameMap();
    gameMap.mapData = map('VermilionDock');
    vi.spyOn(gameMap, 'getTileAt').mockReturnValue(0x5c);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(28, 0, 'up')).toBe(true);
    gameMap.mapData = map('VermilionCity');
    expect(gameMap.usesExtraWarpCheck()).toBe(false);
    expect(gameMap.usesFunction2CarpetCheck()).toBe(true);
    expect(gameMap.isExtraWarpTileInFrontOfPlayer(28, 0, 'up')).toBe(true);
    gameMap.mapData = map('VermilionGym');
    expect(gameMap.usesFunction2CarpetCheck()).toBe(false);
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
    const target = { type: 'warp' as const, destMap: 'SSAnne2F', destWarpId: 7,
      source: { mapName: 'SSAnne3F', warpId: 1 } };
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

  it('checks door sound from the player tile for all 62 Dock and ship warps', async () => {
    const sounds: string[] = [];
    for (const name of ['VermilionDock', 'SSAnne1F', 'SSAnne1FRooms', 'SSAnneB1F', 'SSAnneB1FRooms',
      'SSAnneKitchen', 'SSAnne2F', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow', 'SSAnneCaptainsRoom']) {
      await world(name, 3, 3, []);
      const data = host.gameMap.mapData!;
      for (const warp of data.warps) sounds.push(mapChangeSound(data.tileset, host.gameMap.getTileAt(warp.x * 2, warp.y * 2)));
    }
    expect(sounds).toHaveLength(62);
    expect(sounds).toEqual(Array(62).fill('go_outside'));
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
    ['SSAnneCaptainsRoom', 'SHIP', 'ssanne'],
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
    const shipMaps = ['VermilionDock', 'SSAnne1F', 'SSAnne1FRooms', 'SSAnne2F', 'SSAnneCaptainsRoom', 'SSAnne2FRooms',
      'SSAnne3F', 'SSAnneBow', 'SSAnneB1F', 'SSAnneB1FRooms', 'SSAnneKitchen'];
    for (const name of shipMaps) {
      expect(canUseEscapeRope({ mapName: name, tileset: map(name).tileset }), name).toBe(false);
      if (name !== 'VermilionDock') expect(isBikeRidingAllowed(name, map(name).tileset), name).toBe(false);
    }
    expect(escapeRopeDestination({ destMap: 'VermilionDock', destWarpId: 0 })).toBeNull();
    expect(escapeRopeDestination({ destMap: 'VermilionCity', destWarpId: 5 }))
      .toEqual({ destMap: 'VermilionCity', stepPos: { x: 11, y: 4 } });
  });

  it.each(['SSAnne1F', 'SSAnne1FRooms', 'SSAnne2F', 'SSAnneCaptainsRoom', 'SSAnne2FRooms', 'SSAnne3F', 'SSAnneBow',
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
    expect(debug).toContain("map: 'SSAnneCaptainsRoom', warpId: 0");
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

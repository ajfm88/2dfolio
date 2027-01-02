import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Direction, MapData } from '../core';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import * as audio from '../audio';
import { MUSIC_IDS, SFX_IDS } from '../audio/sound_ids';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { chooseBattleTransition, getBattleTransitionData } from './battle_transition_choice';
import { getActiveScript } from '../script/script_controller';
import { hasFlag, setFlag } from '../events';
import { loadFieldMoveData } from '../menus/field_move_data';
import { hideObject, isObjectHidden } from './toggleable_objects';
import { setBattleAndStartSavedMenuItem } from '../list_state';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';
import { landTilePairCollision } from './tile_pair_collision';
import { TOGGLE } from './toggleable_objects';
import { runMapScript } from './overworld_controller';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & {
  defeatedTrainers: Set<string>;
  beginEscapeRope(): void;
  openStartMenu(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  trainerCard: { update(): boolean };
  handleOverworldAction(action: { type: 'mapBlockRedraw'; x: number; y: number; block: number; sound?: string; resume: 'mapScript' }): void;
};
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: storage });
  return storage;
});

beforeAll(async () => { await loadMainBattleRig(); await loadFieldMoveData(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

function pathTo(goalX: number, goalY: number): Direction[] {
  const start = [host.player.mapStepX, host.player.mapStepY] as const;
  const key = (x: number, y: number) => `${x},${y}`;
  const directions = [
    ['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0],
  ] as const;
  const queue: { x: number; y: number; path: Direction[] }[] = [{ x: start[0], y: start[1], path: [] }];
  const seen = new Set([key(...start)]);
  for (let i = 0; i < queue.length; i++) {
    const { x, y, path } = queue[i];
    if (x === goalX && y === goalY) return path;
    for (const [direction, dx, dy] of directions) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (nx < 0 || nx >= host.gameMap.width * 2 || ny < 0 || ny >= host.gameMap.height * 2 || seen.has(k)) continue;
      const target = nx === goalX && ny === goalY;
      if (!host.gameMap.isWalkable(nx * 2, ny * 2)) continue;
      const standing = host.gameMap.getTileAt(x * 2, y * 2 + 1);
      const front = host.gameMap.getTileAt(nx * 2, ny * 2 + 1);
      if (landTilePairCollision(host.gameMap.mapData?.tileset, standing, front)) continue;
      if (!target && host.gameMap.getWarpAt(nx * 2, ny * 2)) continue;
      seen.add(k); queue.push({ x: nx, y: ny, path: [...path, direction] });
    }
  }
  throw new Error(`no path from ${start} to ${goalX},${goalY} on ${host.gameMap.mapData?.name}`);
}

async function walkTo(x: number, y: number): Promise<void> {
  for (let count = 0; count < host.gameMap.width * host.gameMap.height * 4; count++) {
    if (host.player.mapStepX === x && host.player.mapStepY === y) return;
    const path = pathTo(x, y);
    const before = `${host.player.mapStepX},${host.player.mapStepY}`;
    await step(path[0]);
    if (`${host.player.mapStepX},${host.player.mapStepY}` === before)
      throw new Error(`blocked while walking to ${x},${y} on ${host.gameMap.mapData?.name}`);
  }
  throw new Error(`walk exceeded bound toward ${x},${y} on ${host.gameMap.mapData?.name}`);
}

describe('D4 checkpoint-04 Rocket Hideout B1F', () => {
  it('adds B1F at its Game Corner return warp to the debug destinations', () => {
    expect(readFileSync('src/debug.ts', 'utf8')).toContain("map: 'RocketHideoutB1F', warpId: 1");
  });

  it('extracts map C7, its ROM-ordered objects, return points, and non-dungeon battle choice', () => {
    const floor = map('RocketHideoutB1F');
    expect(EXTRACTABLE_MAPS.RocketHideoutB1F).toBe(0xc7);
    expect([floor.width, floor.height, floor.tileset, floor.borderBlock]).toEqual([15, 14, 'FACILITY', 0x2e]);
    expect(floor.blocks[8 * floor.width + 12]).toBe(0x0e); // DoorCallback replaces the static floor block on entry.
    expect(floor.warps).toEqual([
      { x: 23, y: 2, destMap: 'RocketHideoutB2F', destWarpId: 0 },
      { x: 21, y: 2, destMap: 'GameCorner', destWarpId: 2 },
      { x: 24, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 0 },
      { x: 21, y: 24, destMap: 'RocketHideoutB2F', destWarpId: 3 },
      { x: 25, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 1 },
    ]);
    expect(floor.npcs.map(npc => [npc.id, npc.x, npc.y, npc.direction, npc.trainerParty, npc.sightRange])).toEqual([
      ['rocket1', 26, 8, 'left', 7, 3], ['rocket2', 12, 6, 'right', 8, 2],
      ['rocket3', 18, 17, 'down', 9, 2], ['rocket4', 15, 25, 'right', 10, 3],
      ['rocket5', 28, 18, 'left', 11, 3], ['escape_rope', 11, 14, undefined, undefined, undefined],
      ['hyper_potion', 9, 17, undefined, undefined, undefined],
    ]);
    expect(floor.hiddenEvents).toEqual([{ x: 21, y: 15, item: 'PP_UP', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B1F_PP_UP' }]);
    expect(getMapMusic('RocketHideoutB1F')).toBe('dungeon1');
    expect(MUSIC_IDS.dungeon1).toEqual({ id: 0xdf, bank: 0x1f });
    expect(getMapPalette('RocketHideoutB1F')).toBe('CELADON');
    expect(resolveLastMap('RocketHideoutB1F')).toBe('CeladonCity');
    expect(JSON.parse(readFileSync('data/town_map.json', 'utf8')).entries.RocketHideoutB1F)
      .toEqual({ x: 7, y: 5, name: 'ROCKET HQ' });
    expect(getBattleTransitionData().mapIds.RocketHideoutB1F).toBe(0xc7);
    expect(chooseBattleTransition({ opponentIsTrainer: true, enemyLevel: 20, leadLevel: 100,
      mapId: 0xc7 }).id).toBe(1); // Same as a non-dungeon trainer battle.
  });

  it.each([
    { id: 'rocket1', sight: 3, at: [23, 8] as const, beyond: [22, 8] as const, party: 8 },
    { id: 'rocket2', sight: 2, at: [14, 6] as const, beyond: [15, 6] as const, party: 9 },
    { id: 'rocket3', sight: 2, at: [18, 19] as const, beyond: [18, 20] as const, party: 10 },
    { id: 'rocket4', sight: 3, at: [18, 25] as const, beyond: [19, 25] as const, party: 11 },
    { id: 'rocket5', sight: 3, at: [25, 18] as const, beyond: [24, 18] as const, party: 12 },
  ])('$id engages at $sight steps and not one step beyond', async ({ id, at, beyond, party }) => {
    await world('RocketHideoutB1F', beyond[0], beyond[1], [mon(6, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== id;
    for (let frame = 0; frame < 80; frame++) { tick(); await Promise.resolve(); }
    expect(host.state).toBe('overworld');

    resetMainBattleRig();
    await world('RocketHideoutB1F', at[0], at[1], [mon(6, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== id;
    until(() => host.state === 'battle', pulseA, 5000);
    const expected = host.overworldDeps().npcs.find(npc => npc.data.id === id)!;
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(party);
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('ROCKET')!.id + 200);
    expect(expected.data.sightRange).toBe(({ rocket1: 3, rocket2: 2, rocket3: 2, rocket4: 3, rocket5: 3 } as const)[id as 'rocket1']);
  });

  it('routes both B1F elevator doors to the extracted Hideout elevator', async () => {
    const floor = map('RocketHideoutB1F');
    const elevatorWarps = floor.warps.filter(warp => warp.destMap === 'RocketHideoutElevator');
    expect(elevatorWarps).toEqual([
      { x: 24, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 0 },
      { x: 25, y: 19, destMap: 'RocketHideoutElevator', destWarpId: 1 },
    ]);
    await world('RocketHideoutB1F', 10, 10, [mon()]);
    const handleWarpLoad = (host as typeof host & { handleWarpLoad(map: string, warp: number): Promise<void> }).handleWarpLoad;
    for (const warp of elevatorWarps) {
      await handleWarpLoad(warp.destMap, warp.destWarpId);
      await host.finishFade();
      expect(host.gameMap.mapData?.name).toBe('RocketHideoutElevator');
      expect(host.state).toBe('overworld');
    }
  });

  it.each([
    { warp: 0, x: 23, y: 2, fromY: 3, direction: 'up' as const, destination: 'RocketHideoutB2F' },
    { warp: 0, x: 23, y: 2, fromY: 1, direction: 'down' as const, destination: 'RocketHideoutB2F' },
    { warp: 1, x: 21, y: 2, fromY: 3, direction: 'up' as const, destination: 'GameCorner' },
    { warp: 1, x: 21, y: 2, fromY: 1, direction: 'down' as const, destination: 'GameCorner' },
    { warp: 2, x: 24, y: 19, fromY: 20, direction: 'up' as const, destination: 'RocketHideoutElevator' },
    { warp: 2, x: 24, y: 19, fromY: 18, direction: 'down' as const, destination: 'RocketHideoutElevator' },
    { warp: 3, x: 21, y: 24, fromY: 25, direction: 'up' as const, destination: 'RocketHideoutB2F' },
    { warp: 3, x: 21, y: 24, fromY: 23, direction: 'down' as const, destination: 'RocketHideoutB2F' },
    { warp: 4, x: 25, y: 19, fromY: 20, direction: 'up' as const, destination: 'RocketHideoutElevator' },
    { warp: 4, x: 25, y: 19, fromY: 18, direction: 'down' as const, destination: 'RocketHideoutElevator' },
  ])('walks onto B1F warp $warp from the open $direction carpet', async ({ x, fromY, direction, destination }) => {
    await world('RocketHideoutB1F', x, fromY, [mon()]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = true;
    for (let frame = 0; frame < 500 && (host.gameMap.getBlock(12, 8) !== 0x54 || host.state !== 'overworld'); frame++) {
      tick(); await Promise.resolve();
    }
    host.player.direction = direction;
    await step(direction);
    expect(host.gameMap.mapData?.name).toBe(destination);
  });

  it('keeps the door shut for Rocket 4, opens it from the Rocket 5 event, and repeats GO_INSIDE on entry and menu reload', async () => {
    const { banks } = audio.getBattleAudioEngines();
    const soundIds: { id: number; bank: number; frame: number }[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.go_inside) soundIds.push({ id, bank: banks.audioBank, frame: frameNow() });
      return playSound(id);
    });

    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_3'); // Rocket 4's flag.
    await world('RocketHideoutB1F', 25, 18, [mon(6, 100)]);
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e); // The callback runs on the next main pass.
    host.ow.curMapLoaded1 = true;
    expect(runFloorCallback()?.type).toBe('mapBlockRedraw');
    expect(host.gameMap.getBlock(12, 8)).toBe(0x54);
    expect(soundIds).toEqual([]);
    await finishMapBlockRedraw();

    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4'); // Rocket 5's end-text bit.
    host.ow.curMapLoaded1 = true;
    expect(runFloorCallback()?.type).toBe('mapBlockRedraw');
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e);
    expect(soundIds).toEqual([{ id: 0xad, bank: 0x1f, frame: expect.any(Number) }]);
    await finishMapBlockRedraw();

    soundIds.length = 0;
    await world('RocketHideoutB1F', 25, 18, [mon(6, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = true;
    host.ow.curMapLoaded1 = true;
    runFloorCallback();
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e);
    expect(soundIds).toHaveLength(1);
    await finishMapBlockRedraw();
    soundIds.length = 0;
    host.ow.curMapLoaded1 = false;
    live.openStartMenu();
    for (let frame = 0; frame < 25; frame++) tick();
    expect(host.state).toBe('start_menu');
    vi.spyOn(live.trainerCard, 'update').mockReturnValue(true);
    host.state = 'trainer_card';
    tick();
    expect(host.ow.curMapLoaded1).toBe(false); // ReloadMapData sets no map-loaded bit, so GO_INSIDE doesn't repeat.
    host.state = 'overworld';
    for (let frame = 0; frame < 20; frame++) {
      tick();
      expect(host.state).toBe('overworld');
    }
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e);
    expect(soundIds).toEqual([]);
  });

  it('sets Rocket 5’s event during end text, then redraws the open door as dungeon music starts', async () => {
    const { banks } = audio.getBattleAudioEngines();
    const soundFrames: number[] = [];
    const playSound = banks.playSound.bind(banks);
    vi.spyOn(banks, 'playSound').mockImplementation(id => {
      if (id === SFX_IDS.go_inside) soundFrames.push(frameNow());
      return playSound(id);
    });
    const musicFrames: { track: string; afterBattle?: boolean; frame: number }[] = [];
    const playMusic = audio.playDefaultMusicFadeOutCurrent.bind(audio);
    vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation((track, afterBattle) => {
      musicFrames.push({ track, afterBattle, frame: frameNow() });
      return playMusic(track, afterBattle);
    });

    await world('RocketHideoutB1F', 25, 18, [mon(25, 100)]);
    for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = npc.data.id !== 'rocket5';
    const redrawRows: [number, number][] = [];
    const copyRows = host.gameMap.copyViewRedrawRows.bind(host.gameMap);
    vi.spyOn(host.gameMap, 'copyViewRedrawRows').mockImplementation((first = 0, count = 2) => {
      redrawRows.push([first, count]); copyRows(first, count);
    });
    for (let frame = 0; frame < 500 && (host.gameMap.getBlock(12, 8) !== 0x54 || host.state !== 'overworld'); frame++) {
      tick(); await Promise.resolve();
    }
    expect(host.gameMap.getBlock(12, 8)).toBe(0x54); // DoorCallback's entry redraw.
    expect(redrawRows).toEqual(Array.from({ length: 9 }, (_, row) => [row * 2, 2]));
    redrawRows.length = 0;

    for (let frame = 0; frame < 5000 && host.state !== 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).toBe('battle');
    const session = host.session!;
    for (let frame = 0; frame < 20000 && !hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4'); frame++) {
      tick(pulseA()); await Promise.resolve();
    }
    expect(hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4')).toBe(true);
    expect(host.state).toBe('battle'); // text_asm runs before EndTrainerBattle returns.
    expect(session.textLog[session.textLog.length - 1]).toEqual({ label: 'TrainerEndBattleText', complete: false });
    expect(hasFlag('EVENT_ENTERED_ROCKET_HIDEOUT')).toBe(false);

    for (let frame = 0; frame < 20000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
    const returnedFromBattleAt = frameNow();
    expect(host.state).not.toBe('battle');
    for (let frame = 0; frame < 500 && (host.state !== 'overworld' || !redrawRows.length); frame++) {
      tick(); await Promise.resolve();
    }
    expect(host.state).toBe('overworld');
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e);
    expect(redrawRows).toEqual(Array.from({ length: 9 }, (_, row) => [row * 2, 2]));
    expect(soundFrames).toEqual([expect.any(Number)]);
    const doorSoundAt = soundFrames[0];
    const returningMusic = musicFrames.find(event => event.track === 'dungeon1' && event.afterBattle
      && event.frame >= returnedFromBattleAt);
    expect(returningMusic).toBeDefined();
    expect(returningMusic!.frame).toBeLessThanOrEqual(doorSoundAt);
    expect(SFX_IDS.go_inside).toBe(0xad);
  });

  it('collects both item balls and the hidden PP UP through main, then saves them with the open door and defeated Rockets', async () => {
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4');
    await world('RocketHideoutB1F', 11, 15, [mon()]);
    host.player.direction = 'up';
    const pulseAAcrossRedraw = () => frameNow() % 4 < 2 ? ['a' as const] : [];
    for (let frame = 0; frame < 5000 && host.bag.getCount('ESCAPE_ROPE') !== 1; frame++) tick(pulseAAcrossRedraw());
    expect({ state: host.state, count: host.bag.getCount('ESCAPE_ROPE'), player: [host.player.mapStepX, host.player.mapStepY, host.player.direction],
      script: getActiveScript()?.commands[getActiveScript()!.index], screen: host.textBox.saveScreen().buffer.join(''),
      item: host.overworldDeps().npcs.find(npc => npc.data.id === 'escape_rope')?.data })
      .toMatchObject({ count: 1, item: { item: 'ESCAPE_ROPE' } });
    until(() => host.state === 'overworld' && !getActiveScript(), pulseAAcrossRedraw, 3000);

    await world('RocketHideoutB1F', 9, 18, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 5000 && host.bag.getCount('HYPER_POTION') !== 1; frame++) tick(['a']);
    expect({ state: host.state, count: host.bag.getCount('HYPER_POTION'), player: [host.player.mapStepX, host.player.mapStepY, host.player.direction],
      script: getActiveScript()?.commands[getActiveScript()!.index],
      item: host.overworldDeps().npcs.find(npc => npc.data.id === 'hyper_potion')?.data })
      .toMatchObject({ count: 1, item: { item: 'HYPER_POTION' } });
    until(() => host.state === 'overworld' && !getActiveScript(), pulseA, 3000);

    await world('RocketHideoutB1F', 21, 16, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 5000 && host.bag.getCount('PP_UP') !== 1; frame++) tick(['a']);
    until(() => host.state === 'overworld' && !getActiveScript(), pulseA, 3000);
    expect(hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B1F_PP_UP')).toBe(true);
    expect(isObjectHidden('RocketHideoutB1F', 6)).toBe(true);
    expect(isObjectHidden('RocketHideoutB1F', 7)).toBe(true);

    setFlag('EVENT_FOUND_ROCKET_HIDEOUT');
    hideObject(TOGGLE.GAME_CORNER_ROCKET);
    for (const id of ['rocket1', 'rocket2', 'rocket3', 'rocket4', 'rocket5']) live.defeatedTrainers.add(`RocketHideoutB1F:${id}`);
    host.writeSave();
    host.reset();
    await host.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('ESCAPE_ROPE'), host.bag.getCount('HYPER_POTION'),
      host.bag.getCount('PP_UP'), hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B1F_PP_UP'),
      hasFlag('EVENT_FOUND_ROCKET_HIDEOUT'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4'),
      isObjectHidden('GameCorner', 11)]).toEqual([
      'RocketHideoutB1F', 1, 1, 1, true, true, true, true,
    ]);
    expect(host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).every(npc => npc.data.defeated)).toBe(true);
    expect(host.gameMap.getBlock(12, 8)).toBe(0x0e);
  });

  it('returns from B1F by its Game Corner stair and exits the Game Corner front door to Celadon', async () => {
    setFlag('EVENT_FOUND_ROCKET_HIDEOUT');
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_1_TRAINER_4');
    const tracks: string[] = [];
    const playDefault = audio.playDefaultMusicFadeOutCurrent.bind(audio);
    vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation((track, afterBattle) => {
      tracks.push(track);
      return playDefault(track, afterBattle);
    });

    await world('CeladonCity', 28, 20, [mon()]);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCorner');
    expect(host.gameMap.getBlock(8, 2)).toBe(0x43);
    await walkTo(17, 5);
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('RocketHideoutB1F');
    expect(host.pikachuFollower.visible).toBe(true);
    expect(tracks).toContain('gamecorner');
    expect(tracks).toContain('dungeon1');

    // The B1F warp at (21,2) is the return stair. Its DOWN carpet is a function-2 tile.
    await world('RocketHideoutB1F', 21, 3, [mon()]); // Approach return stair warp 2 from its lower carpet.
    host.player.direction = 'up';
    await step('up');
    expect(host.gameMap.mapData?.name).toBe('GameCorner');
    expect(host.pikachuFollower.visible).toBe(true);

    await world('GameCorner', 15, 16, [mon()]);
    host.player.direction = 'down';
    await step('down');
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');
    expect(host.pikachuFollower.visible).toBe(true);
    expect(tracks).toContain('celadon');
    expect(MUSIC_IDS.gamecorner).toEqual({ id: 0xd9, bank: 0x1f });
  });

  it('allows Dig and Escape Rope on FACILITY B1F and returns to the last Celadon door', async () => {
    await world('CeladonCity', 28, 20, [mon()]);
    host.overworldDeps().onPokecenterHeal?.();
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    const lead = host.playerParty[0]!;
    lead.moves = [{ id: 'DIG', pp: 10, maxPp: 10 }];
    await world('RocketHideoutB1F', 10, 10, []);

    setBattleAndStartSavedMenuItem(1);
    live.openStartMenu();
    for (let i = 0; i < 23; i++) tick();
    tick(['a']); for (let i = 0; i < 26; i++) tick();
    expect(host.state).toBe('party_menu');
    tick(['a']); for (let i = 0; i < 5; i++) tick(); tick(['a']);
    expect(host.state).toBe('field_move_return');
    for (let i = 0; i < 2500 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');

    await world('RocketHideoutB1F', 10, 10, [mon()]);
    live.beginEscapeRope();
    for (let i = 0; i < 1500 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
    expect(host.gameMap.mapData?.name).toBe('CeladonCity');
  });
});

function runFloorCallback() {
  // Use the exported map-script dispatcher directly to pin the callback's action before
  // main constructs MapBlockRedraw; visible redraw frames are covered by map_block_redraw.test.ts.
  const action = runMapScript(host.overworldDeps(), host.ow, true);
  if (action?.type === 'mapBlockRedraw') live.handleOverworldAction(action);
  return action;
}

async function finishMapBlockRedraw(): Promise<void> {
  for (let frame = 0; frame < 40 && host.state === 'map_block_redraw'; frame++) {
    tick(); await Promise.resolve();
  }
}

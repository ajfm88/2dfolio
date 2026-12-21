import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { hasFlag, setFlag } from '../events';
import { getActiveScript } from '../script/script_controller';
import { EXTRACTABLE_MAPS, resolveLastMap } from '../rom/extractors/maps';
import { getBattleTransitionData, chooseBattleTransition } from './battle_transition_choice';
import { TOGGLE, isObjectHidden } from './toggleable_objects';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import { step } from '../test/route7_route8_test_helpers';

const mapData = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const live = host as typeof host & {
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  beginEscapeRope(): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  defeatedTrainers: Set<string>;
  openStartMenu(): void;
  trainerCard: { update(): boolean };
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

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

async function collectItem(x: number, y: number, item: string): Promise<void> {
  const count = host.bag.getCount(item);
  await world('RocketHideoutB4F', x, y + 1, []);
  host.player.direction = 'up';
  for (let frame = 0; frame < 3000 && host.bag.getCount(item) === count; frame++) {
    tick(frameNow() % 4 < 2 ? ['a'] : []);
    await Promise.resolve();
  }
  expect(host.bag.getCount(item), `B4F ${item}`).toBe(count + 1);
  for (let frame = 0; frame < 3000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
    tick(frameNow() % 4 < 2 ? ['a'] : []);
    await Promise.resolve();
  }
  expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
}

describe('D4 checkpoint-06a Rocket Hideout B4F', () => {
  it('loads the two B4F sections, keeps the literal map links, and starts with only the ROM-on objects visible', async () => {
    const floor = mapData('RocketHideoutB4F');
    const elevator = mapData('RocketHideoutElevator');
    expect([EXTRACTABLE_MAPS.RocketHideoutB4F, EXTRACTABLE_MAPS.RocketHideoutElevator]).toEqual([0xca, 0xcb]);
    expect([floor.width, floor.height, floor.tileset, floor.borderBlock]).toEqual([15, 12, 'FACILITY', 0x2e]);
    expect(floor.warps).toEqual([
      { x: 19, y: 10, destMap: 'RocketHideoutB3F', destWarpId: 1 },
      { x: 24, y: 15, destMap: 'RocketHideoutElevator', destWarpId: 0 },
      { x: 25, y: 15, destMap: 'RocketHideoutElevator', destWarpId: 1 },
    ]);
    expect(floor.npcs.map(npc => [npc.id, npc.x, npc.y, npc.trainerParty, npc.sightRange, npc.item])).toEqual([
      ['giovanni', 25, 3, undefined, undefined, undefined], ['james', 25, 10, undefined, undefined, undefined],
      ['jessie', 24, 10, undefined, undefined, undefined], ['rocket', 11, 2, 17, 1, undefined],
      ['hp_up', 10, 12, undefined, undefined, 'HP_UP'], ['tm_razor_wind', 9, 4, undefined, undefined, 'TM02'],
      ['iron', 12, 20, undefined, undefined, 'IRON'], ['silph_scope', 25, 2, undefined, undefined, 'SILPH_SCOPE'],
      ['lift_key', 10, 2, undefined, undefined, 'LIFT_KEY'],
    ]);
    expect(floor.hiddenEvents).toEqual([
      { x: 25, y: 1, item: 'SUPER_POTION', flag: 'HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION' },
    ]);
    expect(elevator).toMatchObject({
      width: 3, height: 4, tileset: 'LOBBY', borderBlock: 0x0f,
      warps: [
        { x: 2, y: 1, destMap: 'RocketHideoutB1F', destWarpId: 2 },
        { x: 3, y: 1, destMap: 'RocketHideoutB1F', destWarpId: 4 },
      ],
    });
    expect(getMapMusic('RocketHideoutB4F')).toBe('dungeon1');
    expect(getMapMusic('RocketHideoutElevator')).toBe('dungeon1');
    expect(getMapPalette('RocketHideoutB4F')).toBe('CELADON');
    expect(getMapPalette('RocketHideoutElevator')).toBe('CELADON');
    expect(resolveLastMap('RocketHideoutB4F')).toBe('CeladonCity');
    expect(getBattleTransitionData().mapIds.RocketHideoutB4F).toBe(0xca);
    expect(chooseBattleTransition({ opponentIsTrainer: true, enemyLevel: 20, leadLevel: 100, mapId: 0xca }).id).toBe(1);

    await world('RocketHideoutB4F', 9, 12, [mon()]);
    expect([host.gameMap.width, host.gameMap.height, host.gameMap.usesFunction2CarpetCheck(),
      host.overworldDeps().npcs.filter(npc => npc.data.trainerClass).length]).toEqual([15, 12, true, 1]);
    expect([isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 2),
      isObjectHidden('RocketHideoutB4F', 3), isObjectHidden('RocketHideoutB4F', 4),
      isObjectHidden('RocketHideoutB4F', 8), isObjectHidden('RocketHideoutB4F', 9)]).toEqual([
      false, true, true, false, true, true,
    ]);
    expect(TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_5).toBe(0x8c);
  });

  it.each([
    { source: 'RocketHideoutB3F', x: 19, y: 19, direction: 'up' as const, destination: 'RocketHideoutB4F' },
    { source: 'RocketHideoutB4F', x: 19, y: 9, direction: 'down' as const, destination: 'RocketHideoutB3F' },
    { source: 'RocketHideoutB4F', x: 19, y: 11, direction: 'up' as const, destination: 'RocketHideoutB3F' },
  ])('walks the open $direction side of the $source stair to $destination', async ({ source, x, y, direction, destination }) => {
    await world(source, x, y, []);
    await step(direction);
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual([
      destination, 19, source === 'RocketHideoutB3F' ? 10 : 19,
    ]);
    expect(getMapMusic(host.gameMap.mapData!.name)).toBe('dungeon1');
  });

  it('spots the Rocket at one step, never at two, and drops the visible LIFT KEY only on a win', async () => {
    await world('RocketHideoutB4F', 11, 4, [mon(6, 100)]);
    for (let frame = 0; frame < 80; frame++) { tick(); await Promise.resolve(); }
    expect(host.state).toBe('overworld');

    resetMainBattleRig();
    await world('RocketHideoutB4F', 11, 3, [mon(6, 100)]);
    expect([hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2'), hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY'),
      isObjectHidden('RocketHideoutB4F', 9)]).toEqual([false, false, true]);
    until(() => host.state === 'battle', pulseA, 5000);
    expect([hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY'), isObjectHidden('RocketHideoutB4F', 9)]).toEqual([false, true]);
    const session = host.session!;
    expect(session.state.mem[W_TRAINER_NO]).toBe(18);
    expect(session.state.mem[0xd058]).toBe(getTrainerClass('ROCKET')!.id + 200);
    const endBattlePages: string[] = [];
    for (let frame = 0; frame < 20000 && !hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY'); frame++) {
      tick(pulseA()); await Promise.resolve();
      if (session.video.textBox.active && session.video.textBox.isWaitingForInput) {
        endBattlePages.push([14, 16].map(y => session.screen.cells.slice(y * 20 + 1, y * 20 + 19)
          .map(cell => typeof cell === 'string' ? cell : ' ').join('').replace(/▼/g, '').trim()).join(' / '));
      }
    }
    expect(hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2')).toBe(true);
    expect(hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY')).toBe(true);
    expect(isObjectHidden('RocketHideoutB4F', 9)).toBe(false);
    expect(session.textLog.some(row => row.label === 'TrainerEndBattleText')).toBe(true);
    expect(endBattlePages.join(' ').toUpperCase()).toContain('NO!');
    for (let frame = 0; frame < 20000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).not.toBe('battle');
    const liftKey = host.overworldDeps().npcs.find(npc => npc.data.id === 'lift_key')!;
    expect([liftKey.data.x, liftKey.data.y, liftKey.hidden]).toEqual([10, 2, false]);

    expect(host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')?.data.defeated).toBe(true);
    const shown = vi.spyOn(live.textBox, 'show');
    host.player.direction = 'up';
    until(() => shown.mock.calls.length > 0, pulseA, 1000);
    expect(shown.mock.calls[0]?.[0]).toBe('Oh no! I dropped\nthe LIFT KEY!');
    for (let frame = 0; frame < 600; frame++) tick(frameNow() % 8 < 4 ? ['b'] : []);
    expect(host.state).toBe('overworld');

    await collectItem(10, 2, 'LIFT_KEY');
    expect([host.bag.getCount('LIFT_KEY'), isObjectHidden('RocketHideoutB4F', 9)]).toEqual([1, true]);
    live.writeSave();
    host.reset();
    await live.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('LIFT_KEY'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2'),
      hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY'), isObjectHidden('RocketHideoutB4F', 9),
      live.defeatedTrainers.has('RocketHideoutB4F:rocket')]).toEqual([
      'RocketHideoutB4F', 1, true, true, true, true,
    ]);
  });

  it('leaves Giovanni and the 06b Jessie and James trigger squares inert', async () => {
    await world('RocketHideoutB4F', 25, 4, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 80; frame++) { tick(['a']); await Promise.resolve(); }
    expect([host.state, host.textBox.active, getActiveScript()]).toEqual(['overworld', false, null]);

    await world('RocketHideoutB4F', 24, 15, []);
    await step('up');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY,
      host.state, host.textBox.active, getActiveScript()]).toEqual(['RocketHideoutB4F', 24, 14, 'overworld', false, null]);
    await step('right');
    expect([host.player.mapStepX, host.player.mapStepY, host.state, host.textBox.active, getActiveScript()])
      .toEqual([25, 14, 'overworld', false, null]);
  });

  it('does not start the generic trainer check after the B4F Rocket flag is already set', async () => {
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2');
    await world('RocketHideoutB4F', 11, 3, [mon(6, 100)]);
    const rocket = host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!;
    rocket.data.defeated = false; // Keep CheckFightingMapTrainers eligible if the map-specific stop is removed.
    for (let frame = 0; frame < 100; frame++) { tick(); await Promise.resolve(); }
    expect(host.state).toBe('overworld');
    expect(rocket.data.defeated).toBe(false);
  });

  it('collects the west items and the east hidden SUPER POTION, then saves and continues the flags and objects', async () => {
    live.defeatedTrainers.add('RocketHideoutB4F:rocket');
    await world('RocketHideoutB4F', 10, 3, []);
    await collectItem(10, 12, 'HP_UP');
    await collectItem(9, 4, 'TM02');
    await collectItem(12, 20, 'IRON');

    await world('RocketHideoutB4F', 25, 2, []);
    host.player.direction = 'down';
    for (let frame = 0; frame < 60; frame++) tick(['a']);
    expect(hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION')).toBe(false);
    host.player.direction = 'up';
    for (let frame = 0; frame < 3000 && !hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION'); frame++) {
      tick(frameNow() % 4 < 2 ? ['a'] : []); await Promise.resolve();
    }
    expect([host.bag.getCount('SUPER_POTION'), hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION')]).toEqual([1, true]);
    for (let frame = 0; frame < 3000 && (host.state !== 'overworld' || getActiveScript()); frame++) {
      tick(frameNow() % 4 < 2 ? ['a'] : []); await Promise.resolve();
    }

    // Giovanni is present but has no live text handler; Jessie, James and the Silph Scope stay ROM-off.
    expect([isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 2),
      isObjectHidden('RocketHideoutB4F', 3), isObjectHidden('RocketHideoutB4F', 8),
      isObjectHidden('RocketHideoutB4F', 9)]).toEqual([false, true, true, true, true]);
    expect(host.bag.getCount('SILPH_SCOPE')).toBe(0);
    await world('RocketHideoutB4F', 25, 4, []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 80; frame++) { tick(['a']); await Promise.resolve(); }
    expect(host.textBox.active).toBe(false);
    expect(host.state).toBe('overworld');

    live.writeSave();
    host.reset();
    await live.loadSavedGame();
    expect([host.gameMap.mapData?.name, host.bag.getCount('HP_UP'),
      host.bag.getCount('TM02'), host.bag.getCount('IRON'), host.bag.getCount('SUPER_POTION'),
      host.bag.getCount('SILPH_SCOPE'), hasFlag('HIDDEN_ITEM_ROCKET_HIDEOUT_B4F_SUPER_POTION'),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3),
      isObjectHidden('RocketHideoutB4F', 5), isObjectHidden('RocketHideoutB4F', 6), isObjectHidden('RocketHideoutB4F', 7),
      isObjectHidden('RocketHideoutB4F', 8), isObjectHidden('RocketHideoutB4F', 9)])
      .toEqual(['RocketHideoutB4F', 1, 1, 1, 1, 0, true, true, true, true, true, true, true, true]);
  });

  it('uses Escape Rope from B4F to the last Celadon warp', async () => {
    await world('CeladonCity', 28, 20, [mon()]);
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    await world('RocketHideoutB4F', 10, 10, []);
    live.beginEscapeRope();
    for (let frame = 0; frame < 1500 && (host.state !== 'overworld' || host.gameMap.mapData?.name !== 'CeladonCity'); frame++) {
      tick(); await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name]).toEqual(['overworld', 'CeladonCity']);
  });

  it('re-arms the B4F loaded-map bit on menu reload without changing the visible map', async () => {
    await world('RocketHideoutB4F', 10, 10, []);
    const blocks = [...host.gameMap.mapData!.blocks];
    const visibleNpcs = host.overworldDeps().npcs.map(npc => [npc.data.id, npc.hidden]);
    host.ow.curMapLoaded1 = false;
    vi.spyOn(live.trainerCard, 'update').mockReturnValue(true);
    host.state = 'trainer_card';
    tick();
    expect(host.ow.curMapLoaded1).toBe(true);
    host.state = 'overworld';
    for (let frame = 0; frame < 40; frame++) tick();
    expect(host.gameMap.mapData?.blocks).toEqual(blocks);
    expect(host.overworldDeps().npcs.map(npc => [npc.data.id, npc.hidden])).toEqual(visibleNpcs);
  });
});

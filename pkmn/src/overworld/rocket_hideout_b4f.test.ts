import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import * as audio from '../audio';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { TextBox } from '../text';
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

type Facing = 'up' | 'down' | 'left' | 'right';

/** Picks up a ball from a square the player can really stand on (note 318 §33). */
async function collectItem(x: number, y: number, facing: Facing, item: string): Promise<void> {
  const count = host.bag.getCount(item);
  await world('RocketHideoutB4F', x, y, []);
  expect(host.gameMap.isWalkable(2 * x, 2 * y), `${item} stand square ${x},${y}`).toBe(true);
  host.player.direction = facing;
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

/** The open squares reachable from a start square, by the map's own collision tiles. */
function region(startX: number, startY: number): Set<string> {
  const { widthTiles, heightTiles } = host.gameMap;
  const seen = new Set([`${startX},${startY}`]);
  const queue = [[startX, startY]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || 2 * nx >= widthTiles || 2 * ny >= heightTiles || seen.has(key)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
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

    await collectItem(10, 3, 'up', 'LIFT_KEY');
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

  it('starts Jessie and James at row 14 after the Lift Key Rocket is beaten', async () => {
    await world('RocketHideoutB4F', 25, 4, [mon()]);
    host.player.direction = 'left'; // don't face Giovanni in this setup; his active talk is covered below.
    for (let frame = 0; frame < 80; frame++) { tick(['a']); await Promise.resolve(); }
    expect([host.state, host.textBox.active, getActiveScript()]).toEqual(['overworld', false, null]);

    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2');
    await world('RocketHideoutB4F', 24, 15, [mon()]);
    expect(host.gameMap.isWalkable(2 * 24, 2 * 15)).toBe(true);
    await step('up');
    for (let frame = 0; frame < 20 && host.state === 'overworld'; frame++) { tick(); await Promise.resolve(); }
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY,
      host.state, hasFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT')]).toEqual([
      'RocketHideoutB4F', 24, 14, 'script', false,
    ]);
    for (let frame = 0; frame < 800
      && (isObjectHidden('RocketHideoutB4F', 2) || isObjectHidden('RocketHideoutB4F', 3)); frame++) {
      tick(); await Promise.resolve();
    }
    for (let frame = 0; frame < 800 && !host.textBox.isWaitingForInput; frame++) { tick(); await Promise.resolve(); }
    expect([host.state, host.textBox.active, host.textBox.isWaitingForInput]).toEqual(['script', true, true]);
    expect([isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)]).toEqual([false, false]);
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
    // The stair (19,10) and the elevator doors (24,15) open into two parts that never meet (note 318 §33):
    // HP UP and TM02 are on the stair side; IRON is on the elevator side, with the hidden SUPER POTION.
    const stairSide = region(19, 10);
    const elevatorSide = region(24, 15);
    expect(stairSide.has('24,15') || elevatorSide.has('19,10')).toBe(false);
    expect(['9,12', '9,5', '10,3'].map(square => stairSide.has(square))).toEqual([true, true, true]);
    expect(['12,19', '11,20', '25,2'].map(square => elevatorSide.has(square))).toEqual([true, true, true]);
    await collectItem(9, 12, 'right', 'HP_UP');
    await collectItem(9, 5, 'up', 'TM02');
    await collectItem(12, 19, 'down', 'IRON');

    await world('RocketHideoutB4F', 25, 2, []);
    host.player.direction = 'left'; // avoid starting Giovanni's newly live text while staging the hidden item.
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

    // Stage Giovanni's beaten branch so the new text runs without entering a second battle.
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI');
    expect([isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 2),
      isObjectHidden('RocketHideoutB4F', 3), isObjectHidden('RocketHideoutB4F', 8),
      isObjectHidden('RocketHideoutB4F', 9)]).toEqual([false, true, true, true, true]);
    expect(host.bag.getCount('SILPH_SCOPE')).toBe(0);
    const giovanniText = vi.spyOn(TextBox.prototype, 'print');
    await world('RocketHideoutB4F', 24, 3, [mon()]); // (25,4) is a wall (section 36.4).
    expect(host.gameMap.isWalkable(48, 6)).toBe(true);
    host.player.direction = 'right';
    for (let frame = 0; frame < 1000 && !host.textBox.isWaitingForInput; frame++) { tick(['a']); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true);
    expect(giovanniText.mock.calls.map(call => (call[0] as { program?: string }).program))
      .toContain('RocketHideoutB4FGiovanniHopeWeMeetAgainText');
    for (let frame = 0; frame < 1000 && host.textBox.active; frame++) { tick(frameNow() % 4 === 0 ? ['a'] : []); await Promise.resolve(); }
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

  it('loses to the Rocket on B4F: the blackout skips PrintEndBattleText, so no key flag and no ball', async () => {
    // TrainerBattleVictory alone calls PrintEndBattleText (engine/battle/core.asm); a blackout never reaches it.
    const weak = mon(19, 2); // a level-2 Rattata that only knows GROWL cannot win
    weak.moves = [{ id: 'GROWL', pp: 40, maxPp: 40 }];
    live.defeatedTrainers.delete('RocketHideoutB4F:rocket'); // an earlier case records him beaten
    await world('RocketHideoutB4F', 11, 3, [weak]);
    expect([hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2'), isObjectHidden('RocketHideoutB4F', 9)]).toEqual([false, true]);
    host.overworldDeps().npcs.find(npc => npc.data.id === 'rocket')!.data.defeated = false; // cached map data from earlier cases
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    until(() => host.state === 'battle', pulseA, 5000);
    const session = host.session!;
    for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).not.toBe('battle');
    expect(session.textLog.some(row => row.label === 'TrainerEndBattleText')).toBe(false);
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false); // the rig's audio never finishes the fade
    for (let frame = 0; frame < 3000 && host.gameMap.mapData?.name === 'RocketHideoutB4F'; frame++) {
      tick(pulseA()); await Promise.resolve();
    }
    await host.finishFade();
    expect([host.gameMap.mapData?.name, hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2'),
      hasFlag('EVENT_ROCKET_DROPPED_LIFT_KEY'), isObjectHidden('RocketHideoutB4F', 9),
      live.defeatedTrainers.has('RocketHideoutB4F:rocket')]).toEqual(['CeladonCity', false, false, true, false]);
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

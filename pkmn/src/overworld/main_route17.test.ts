// F1 checkpoint-04a: main-loop cycling-road input, speed and trainer approach.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import * as audio from '../audio';
import { hasFlag } from '../events';
import * as input from '../input';
import type { GameButton } from '../core';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { clearAlwaysOnBike, getWalkBikeSurfState, setAlwaysOnBike, setWalkBikeSurfState } from './bicycle';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); clearAlwaysOnBike(); setWalkBikeSurfState(0);
  debugSwitches.noEncounters = true;
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  clearAlwaysOnBike(); setWalkBikeSurfState(0); host.reset();
});

async function cyclingRoad(x = 8, y = 40, party: ReturnType<typeof mon>[] = []): Promise<void> {
  await world('Route17', x, y, party);
  setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
}

function location(): [string | undefined, number, number] {
  return [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY];
}

function engagedTrainerId(): string | undefined {
  const npc = Reflect.get(host.ow, 'engagedNpc') as { data: { id: string } } | null;
  return npc?.data.id;
}

function stepFrames(button: 'up' | 'down'): number {
  const before = host.player.stepsCompleted;
  for (let frame = 1; frame <= 60; frame++) {
    tick([button]);
    if (host.player.stepsCompleted > before) return frame;
  }
  throw new Error(`${button} did not complete a Route 17 step; at ${JSON.stringify(location())}`);
}

function text(): string {
  return host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
}

function tapA(): void {
  input.setKey('a', false); input.updateInput(); input.syncJoypadRead();
  tick(['a']); tick(['a']); tick(['a']);
}

function closeText(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) { tick(); tick(); tick(['a']); }
    else tick();
  }
  expect([host.state, host.textBox.active]).toEqual(['overworld', false]);
}

describe('F1 checkpoint-04a live Route 17', () => {
  it('uses routes3 on foot and the bicycle sheet/music while riding', async () => {
    expect(getMapMusic('Route17')).toBe('routes3');
    expect(getMapPalette('Route17')).toBe('ROUTE');
    await cyclingRoad();
    expect([host.player.showsBikeSheet, host.pikachuFollower.visible]).toEqual([true, false]);
  });

  it('injects DOWN on an idle pass and keeps the player still while A is held', async () => {
    await cyclingRoad();
    const before = host.player.stepsCompleted;
    for (let frame = 0; frame < 30 && host.player.stepsCompleted === before; frame++) tick();
    expect(host.player.stepsCompleted).toBe(before + 1);
    expect(location()).toEqual(['Route17', 8, 41]);

    await cyclingRoad();
    const heldAt = location(), heldSteps = host.player.stepsCompleted;
    for (let frame = 0; frame < 30; frame++) tick(['a']);
    expect([location(), host.player.stepsCompleted]).toEqual([heldAt, heldSteps]);
  });

  it('takes fewer frames to ride DOWN than UP on Route 17', async () => {
    await cyclingRoad();
    const down = stepFrames('down');
    await cyclingRoad();
    const up = stepFrames('up');
    expect(down).toBeLessThan(up);
  });

  it('does not inject DOWN while a Route 17 trainer is approaching', async () => {
    await cyclingRoad(4, 14);
    const trace: string[] = [];
    for (let frame = 0; frame < 20 && !host.ow.seenByTrainer; frame++) {
      tick();
      trace.push(`${frame + 1}:${location().join(',')}:seen=${host.ow.seenByTrainer}:npc=${host.ow.engagedNpc?.data.id ?? '-'}`);
    }
    expect(host.ow.engagedNpc?.data.id, trace.join('\n')).toBe('biker3');
    const held = location();
    for (let frame = 0; frame < 12; frame++) {
      tick();
      trace.push(`${frame + 21}:${location().join(',')}:seen=${host.ow.seenByTrainer}:npc=${host.ow.engagedNpc?.data.id ?? '-'}`);
    }
    expect(location(), trace.join('\n')).toEqual(held);
  });

  it('does not inject DOWN after the trainer approach sets BIT_SEEN_BY_TRAINER', async () => {
    await cyclingRoad(8, 40);
    host.ow.seenByTrainer = true;
    const held = location(), steps = host.player.stepsCompleted;
    for (let frame = 0; frame < 30; frame++) tick();
    expect([location(), host.player.stepsCompleted]).toEqual([held, steps]);
  });

  it('enters from Route 16, coasts without input and is stopped by Biker 1', async () => {
    await world('Route16', 10, 16, [mon(150, 100)]);
    setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
    const entryTrace: string[] = [];
    for (let frame = 0; frame < 90 && host.gameMap.mapData?.name !== 'Route17'; frame++) {
      tick(['down']);
      for (let settle = 0; settle < 50 && host.state !== 'overworld'; settle++)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
      entryTrace.push(`${frame + 1}: map=${host.gameMap.mapData?.name} square=${location().slice(1).join(',')}` +
        ` state=${host.state} moving=${host.player.isMoving}`);
    }
    expect(host.gameMap.mapData?.name, entryTrace.join('\n')).toBe('Route17');

    const coastTrace: string[] = [];
    for (let frame = 0; frame < 360 && !engagedTrainerId() && host.state === 'overworld'; frame++) {
      tick();
      coastTrace.push(`${frame + 1}: map=${host.gameMap.mapData?.name} square=${location().slice(1).join(',')}` +
        ` seen=${host.ow.seenByTrainer} trainer=${engagedTrainerId() ?? '-'}`);
    }
    expect(engagedTrainerId(), coastTrace.join('\n')).toBe('biker1');
    expect(location()[0]).toBe('Route17');
    host.playerParty[0]!.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a'] : [], 5000);
    until(() => host.state === 'overworld' && !host.textBox.active,
      () => frameNow() % 4 === 0 ? ['a'] : [], 30000);
    const resumedAt = host.player.mapStepY;
    const resumeTrace: string[] = [];
    for (let frame = 0; frame < 120 && host.player.mapStepY === resumedAt; frame++) {
      tick();
      resumeTrace.push(`${frame + 1}: map=${host.gameMap.mapData?.name} square=${location().slice(1).join(',')}` +
        ` state=${host.state} seen=${host.ow.seenByTrainer}`);
    }
    expect(host.player.mapStepY, resumeTrace.join('\n')).toBeGreaterThan(resumedAt);
    const lowerTrace: string[] = [];
    for (let frame = 0; frame < 600 && host.player.mapStepY < 25; frame++) {
      tick();
      lowerTrace.push(`${frame + 1}: map=${host.gameMap.mapData?.name} square=${location().slice(1).join(',')}` +
        ` moving=${host.player.isMoving} nextDownWalkable=${host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2)}` +
        ` downLedge=${host.gameMap.isLedge(host.player.tileX, host.player.tileY, 'down')}` +
        ` warp=${JSON.stringify(host.gameMap.getWarpAt(host.player.tileX, host.player.tileY))}`);
    }
    expect({ map: location()[0], square: location().slice(1), downWalkable: host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2),
      downLedge: host.gameMap.isLedge(host.player.tileX, host.player.tileY, 'down'), warp: host.gameMap.getWarpAt(host.player.tileX, host.player.tileY) },
    lowerTrace.join('\n')).toEqual({ map: 'Route17', square: [10, 25], downWalkable: false, downLedge: false, warp: null });
  });

  it('keeps idle DOWN off Route 16 and preserves START while it is injected on Route 17', async () => {
    await world('Route16', 10, 16, []);
    setAlwaysOnBike(true); setWalkBikeSurfState(1); host.player.syncBikeSprite();
    const before = host.player.stepsCompleted;
    for (let frame = 0; frame < 30; frame++) tick();
    expect(host.player.stepsCompleted).toBe(before);

    await cyclingRoad();
    for (let frame = 0; frame < 80 && host.state !== 'start_menu'; frame++) tick(['start']);
    expect(host.state).toBe('start_menu');
  });

  it('reads all six signs and collects all five hidden items from reachable interaction squares', async () => {
    const signApproaches: [number, number, 'down'][] = [
      [9, 50, 'down'], [9, 62, 'down'], [9, 74, 'down'], [9, 86, 'down'], [9, 110, 'down'], [9, 140, 'down'],
    ];
    const signTexts = [
      'notice', 'TRAINER TIPS', 'TRAINER TIPS', 'ROUTE 17', 'notice', 'CYCLING ROAD',
    ];
    for (const [index, [x, y, facing]] of signApproaches.entries()) {
      await cyclingRoad(x, y);
      const sign = host.gameMap.mapData?.signs[index];
      expect(sign).toBeDefined();
      host.player.direction = facing;
      tapA();
      const expected = signTexts[index]!.toLowerCase();
      for (let frame = 0; frame < 1200 && !text().toLowerCase().includes(expected); frame++) tick();
      expect(text().toLowerCase(), `sign ${index + 1} at ${sign?.x},${sign?.y}`).toContain(expected);
      closeText();
    }

    const items = [
      [15, 13, 'down', 'RARE_CANDY', 'HIDDEN_ITEM_ROUTE_17_RARE_CANDY'],
      [8, 44, 'down', 'FULL_RESTORE', 'HIDDEN_ITEM_ROUTE_17_FULL_RESTORE'],
      [17, 71, 'down', 'PP_UP', 'HIDDEN_ITEM_ROUTE_17_PP_UP'],
      [4, 90, 'down', 'MAX_REVIVE', 'HIDDEN_ITEM_ROUTE_17_MAX_REVIVE'],
      [8, 120, 'down', 'MAX_ELIXER', 'HIDDEN_ITEM_ROUTE_17_MAX_ELIXER'],
    ] as const;
    for (const [x, y, facing, item, flag] of items) {
      await cyclingRoad(x, y);
      expect(host.gameMap.getHiddenEventAt(x, y + 1), `${item} event at ${x},${y + 1}`).toMatchObject({ item, flag });
      host.player.direction = facing;
      tapA();
      for (let frame = 0; frame < 3000 && !hasFlag(flag); frame++) tick(frame % 4 === 0 ? ['a'] : []);
      expect(hasFlag(flag), `${item} at ${x},${y}: map=${host.gameMap.mapData?.name}, square=${host.player.mapStepX},${host.player.mapStepY}, state=${host.state}, text=${text()}, bag=${host.bag.getCount(item)}`).toBe(true);
      expect(host.bag.getCount(item), `${item} at ${x},${y}`).toBe(1);
      closeText();
    }
  });

  it('shows Cannot Get Off Here in rendered pixels and returns to the main item menu', async () => {
    await cyclingRoad();
    host.bag.items = [{ id: 'BICYCLE', count: 1 }];
    const use = vi.fn();
    host.bagMenu.open(host.bag, host.playerParty, {
      mapName: 'Route17', tileset: 'OVERWORLD', onEscapeRopeStart: () => {}, onBicycleUse: use,
    });
    host.state = 'item_menu';
    for (let frame = 0; frame < 15; frame++) tick();
    const renderFrame = (): Uint8ClampedArray => {
      host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
      host.drawUiLayer();
      return output.pixels.slice();
    };
    const itemListFrame = renderFrame();
    tick(['a']);
    for (let frame = 0; frame < 1200 && !host.textBox.isWaitingForInput; frame++) tick();
    expect([host.textBox.active, host.textBox.isWaitingForInput]).toEqual([true, true]);
    expect(host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase())
      .toContain("you can't get off here.");
    const refusalFrame = renderFrame();
    let changed = 0;
    for (let y = 96; y < 144; y++) for (let x = 0; x < 160; x++) {
      const offset = (y * 160 + x) * 4;
      if (itemListFrame[offset] !== refusalFrame[offset] || itemListFrame[offset + 1] !== refusalFrame[offset + 1]
        || itemListFrame[offset + 2] !== refusalFrame[offset + 2]) changed++;
    }
    expect(changed).toBeGreaterThan(100);
    expect(use).not.toHaveBeenCalled();
    expect(host.bag.items).toEqual([{ id: 'BICYCLE', count: 1 }]);
    for (let frame = 0; frame < 900 && host.textBox.active; frame++) {
      if (host.textBox.isWaitingForInput) { tick(); tick(); tick(['a']); }
      else tick();
    }
    expect([host.state, host.textBox.active, use.mock.calls.length, host.bag.items])
      .toEqual(['item_menu', false, 0, [{ id: 'BICYCLE', count: 1 }]]);
  });

  it('stops at a Route 17 trainer, battles, then resumes coasting after moving around the beaten trainer', async () => {
    await cyclingRoad(4, 14, [mon(150, 100)]);
    host.playerParty[0]!.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
    const trace: string[] = [];
    for (let frame = 0; frame < 40 && !engagedTrainerId() && host.state === 'overworld'; frame++) {
      tick();
      trace.push(`${frame}:${location().join(',')}:walkable=${host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2)}:seen=${host.ow.seenByTrainer}:npc=${engagedTrainerId() ?? '-'}`);
    }
    expect(engagedTrainerId(), trace.join('\n')).toBe('biker3');
    const spottedAt = location();
    for (let frame = 0; frame < 20; frame++) tick();
    expect(location()).toEqual(spottedAt);

    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['a'] : [], 5000);
    until(() => host.state === 'overworld' && !host.textBox.active, () => frameNow() % 4 === 0 ? ['a'] : [], 30000);
    const eastTrace: string[] = [];
    for (let frame = 0; frame < 80 && host.player.mapStepX === 4; frame++) {
      tick(['right']);
      eastTrace.push(`${frame}:RIGHT ${location().join(',')} walkable=${host.gameMap.isWalkable(host.player.tileX + 2, host.player.tileY + 1)} warp=${JSON.stringify(host.gameMap.getWarpAt(host.player.tileX, host.player.tileY))} state=${host.state}`);
    }
    expect(host.player.mapStepX, eastTrace.join('\n')).toBe(5);
    const resumedAt = host.player.mapStepY;
    const resumeTrace: string[] = [];
    for (let frame = 0; frame < 120 && host.player.mapStepY === resumedAt; frame++) {
      tick();
      resumeTrace.push(`${frame}: map=${host.gameMap.mapData?.name} square=${host.player.mapStepX},${host.player.mapStepY}` +
        ` downWalkable=${host.gameMap.isWalkable(host.player.tileX, host.player.tileY + 2)}` +
        ` warp=${JSON.stringify(host.gameMap.getWarpAt(host.player.tileX, host.player.tileY))}` +
        ` state=${host.state} bike=${getWalkBikeSurfState()} forced=${host.ow.seenByTrainer}/${host.ow.engagedNpc?.data.id ?? '-'} ` +
        `busy=${host.player.isBusy} moving=${host.player.isMoving} collided=${host.player.justCollided}`);
    }
    expect(host.player.mapStepY, resumeTrace.join('\n')).toBeGreaterThan(resumedAt);
    expect(host.ow.seenByTrainer).toBe(false);
  });

  it('opens the south edge to Route18 and the forced DOWN ride crosses it', async () => {
    await cyclingRoad(10, 143);
    expect(host.gameMap.mapData?.connections).toContainEqual({ direction: 'south', mapName: 'Route18', offset: 0 });
    const collision = vi.spyOn(audio, 'playSFX').mockResolvedValue();
    for (let frame = 0; frame < 1200 && host.gameMap.mapData?.name !== 'Route18'; frame++) tick();
    await vi.waitFor(() => expect(host.gameMap.mapData?.name).toBe('Route18'));
    expect(location()).toEqual(['Route18', 10, 0]);
    expect(collision).not.toHaveBeenCalledWith('collision');
  });

  // DoBikeSpeedup reads hJoyHeld, which only the standing JoypadOverworld read writes
  // (home/overworld.asm:45-53). A key let go or pressed mid-step must not change the step's speed.
  it.each([
    { start: 'left' as const, then: [] as GameButton[], endX: 15 },
    { start: 'down' as const, then: ['left'] as GameButton[], endX: 16 },
    { start: 'right' as const, then: [] as GameButton[], endX: 17 },
  ])('keeps the step on the grid when $start is changed to [$then] mid-step', async ({ start, then, endX }) => {
    await cyclingRoad(16, 25);
    const before = host.player.stepsCompleted;
    for (let frame = 0; frame < 6; frame++) tick([start]);
    expect(host.player.isMoving).toBe(true);
    for (let frame = 0; frame < 60 && host.player.stepsCompleted === before; frame++) tick(then);
    expect(host.player.stepsCompleted).toBe(before + 1);
    expect([host.player.x % 16, host.player.y % 16, host.player.mapStepX]).toEqual([0, 0, endX]);
  });

  it('stays on the grid through seeded random steering down Cycling Road', async () => {
    await cyclingRoad(16, 36);
    const firstStep = host.player.stepsCompleted;
    let seed = 7919;
    const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    let held: GameButton[] = [];
    let hold = 0;
    const misaligned: string[] = [];
    for (let frame = 0; frame < 3000; frame++) {
      if (hold-- <= 0) {
        const p = random();
        held = p < 0.3 ? ['left'] : p < 0.6 ? ['right'] : p < 0.7 ? ['up'] : [];
        hold = Math.floor(random() * 12);
      }
      tick(held);
      if (!host.player.isMoving && (host.player.x % 16 || host.player.y % 16)) misaligned.push(`${frame}:${host.player.x},${host.player.y}`);
    }
    expect(misaligned).toEqual([]);
    expect(host.player.stepsCompleted - firstStep).toBeGreaterThan(30);
  });

  it('loads a save holding a pixel offset back onto whole squares, so a biker walks up one step', async () => {
    await cyclingRoad(16, 25, [mon()]);
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try {
      host.writeSave();
      saved = JSON.stringify({ ...JSON.parse(saved!), playerX: 16 * 16 + 2 }); // an offset an older build could save
      await host.loadSavedGame();
    } finally { globalThis.localStorage = previous; }
    host.state = 'overworld';
    expect([host.player.x, host.player.y]).toEqual([256, 400]);
    const biker5 = host.overworldDeps().npcs.find(npc => npc.data.x === 14 && npc.data.y === 34)!;
    for (let frame = 0; frame < 900 && host.state !== 'textbox'; frame++) { tick(); await Promise.resolve(); }
    expect([biker5.mapStepX, biker5.mapStepY, location()]).toEqual([15, 34, ['Route17', 16, 34]]);
  });
});

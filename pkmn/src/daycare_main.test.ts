import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { hasFlag } from './events';
import * as audio from './audio';
import { clear } from './renderer';
import { daycareGentlemanText } from './story/daycare';
import type { TextHandlerContext } from './story/text_handlers';
import { host, loadMainBattleRig, output, resetMainBattleRig, tick, world, mon, frameNow } from './test/main_battle_rig';
import { getActiveScript } from './script/script_controller';
import { getDaycareState } from './daycare_state';
import { getPikachuSpawnState } from './pikachu/pikachu_spawn';
import { getPlayerId, getPlayerName } from './core/player_state';
import type { GameButton } from './core';

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  const fetchJson = globalThis.fetch;
  vi.stubGlobal('fetch', async (path: string) => path.endsWith('.tilemap')
    ? new Response(new Uint8Array(readFileSync('static/' + path))) : fetchJson(path));
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

async function walkIntoDaycare(): Promise<void> {
  await world('Route5', 10, 22, []);
  host.player.direction = 'up';
  for (let frame = 0; frame < 120; frame++) {
    tick(frame < 40 ? ['up'] : []);
    await Promise.resolve();
  }
  expect(host.mapName).toBe('Daycare');
  expect(host.state).toBe('overworld');
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([2, 7]);
}

async function walkOutThrough(x: 2 | 3): Promise<void> {
  host.player.setTilePosition(x * 2, 12); // one step inside the selected south doorway
  host.player.cancelMovement();
  host.player.direction = 'down';
  for (let frame = 0; frame < 120; frame++) {
    tick(frame < 40 ? ['down'] : []);
    await Promise.resolve();
  }
  expect(host.mapName).toBe('Route5');
  expect(host.state).toBe('overworld');
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([10, 22]);
}

it('walks through the Route 5 door and returns to the route through both Daycare warps', async () => {
  const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
  for (const exit of [2, 3] as const) {
    await walkIntoDaycare();
    await walkOutThrough(exit);
  }
  expect(music.mock.calls.map(([track]) => track)).toContain('cities1');
});

it('draws the Daycare dialogue on top of the house reached through the live door', async () => {
  await walkIntoDaycare();
  const context: TextHandlerContext = { hasFlag, bag: host.bag, ownedCount: 0, facing: host.player.direction,
    step: { x: host.player.tileX, y: host.player.tileY }, party: host.playerParty };
  host.startScript(daycareGentlemanText(context));
  for (let frame = 0; frame < 100; frame++) { tick(); await Promise.resolve(); }
  expect(host.textBox.active).toBe(true);
  clear();
  host.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const mapOnly = output.pixels.slice();
  host.drawUiLayer();
  const first = 96 * 160 * 4, last = 144 * 160 * 4;
  let changedTextBoxPixels = 0;
  for (let i = first; i < last; i += 4)
    if (mapOnly[i] !== output.pixels[i] || mapOnly[i + 1] !== output.pixels[i + 1] || mapOnly[i + 2] !== output.pixels[i + 2])
      changedTextBoxPixels++;
  expect(changedTextBoxPixels).toBeGreaterThan(100);
});

// E2 checkpoint-03 close-out (note 355 §20): the gentleman by A on foot, and the follower around both PrintTexts.
// Deposit: RemovePokemon, clip 28, then ComeSeeMeInAWhileText's PrintText UpdateSprites hides Pikachu. Withdraw:
// wPikachuSpawnState = LEFT, clip 35, then GotMonBackText's PrintText UpdateSprites spawns him one step left of the
// player, facing as the player faces (CalculatePikachuSpawnCoordsAndFacing; home/window.asm:281-292).
function currentPrint(): string | null {
  const script = getActiveScript();
  const command = script?.commands[script.index];
  return command?.type === 'printText' ? command.program : null;
}
async function frames(count: number, press: () => GameButton[] = () => []): Promise<void> {
  for (let frame = 0; frame < count; frame++) { tick(press()); await Promise.resolve(); }
}
async function framesUntil(done: () => boolean, press: () => GameButton[], limit = 3000): Promise<void> {
  for (let frame = 0; frame < limit && !done(); frame++) { tick(press()); await Promise.resolve(); }
  expect(done()).toBe(true);
}
const pressA = (): GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];

it('talks to the gentleman by A on foot; the starter shows through clip 28 and returns one step left', async () => {
  const starter = mon(25, 12);
  starter.otId = getPlayerId(); starter.otName = getPlayerName();
  await world('Route5', 10, 22, [starter, mon(19, 8)]);
  host.player.direction = 'up';
  await frames(120, () => frameNow() < 40 ? ['up'] : []);
  expect(host.mapName).toBe('Daycare');
  await framesUntil(() => host.player.mapStepY === 4 && !host.player.isMoving, () => ['up']);
  await frames(8);
  expect([host.player.mapStepX, host.player.mapStepY, host.player.direction]).toEqual([2, 4, 'up']);
  expect(host.pikachuFollower.visible).toBe(true);

  const realClip = audio.playPikachuSoundClip;
  const visibleAtClip: boolean[] = [];
  vi.spyOn(audio, 'playPikachuSoundClip').mockImplementation((...args: Parameters<typeof realClip>) => {
    visibleAtClip.push(host.pikachuFollower.visible);
    return realClip(...args);
  });

  // Deposit, started by A facing the gentleman at (2,3).
  await framesUntil(() => currentPrint() === '_DaycareGentlemanIntroText', pressA);
  await framesUntil(() => getDaycareState().inUse, pressA);
  await framesUntil(() => currentPrint() === '_DaycareGentlemanComeSeeMeInAWhileText', () => []);
  expect(visibleAtClip).toEqual([true]); // clip 28 plays with Pikachu still on screen
  expect(host.pikachuFollower.visible).toBe(false); // COME_SEE's UpdateSprites hid him
  await framesUntil(() => host.state === 'overworld' && getActiveScript() === null, pressA);

  // Withdraw ("Back already?" still charges 100 yen and returns him).
  await framesUntil(() => currentPrint() === '_DaycareGentlemanGotMonBackText', pressA);
  expect(visibleAtClip).toEqual([true, false]); // clip 35 plays before GOT_BACK's UpdateSprites
  expect(host.pikachuFollower.visible).toBe(true);
  expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction]).toEqual([1, 4, 'up']);
  expect(getPikachuSpawnState()).toBe(0);
});

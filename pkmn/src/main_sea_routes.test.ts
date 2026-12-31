import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import * as audio from './audio';
import { getTrainerClass } from './battle';
import { speciesInternalId, W_TRAINER_NO } from './battle/battle_trainer_party';
import type { Direction, GameButton } from './core';
import { setFlag } from './events';
import { joyIgnore } from './input/joy_ignore';
import { setBattleAndStartSavedMenuItem, setBagSavedMenuItem } from './list_state';
import { canUseEscapeRope } from './overworld/escape_rope';
import { isBikeRidingAllowed, clearAlwaysOnBike, getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { debugSwitches, frameNow, gameLoopFrame, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { pinOverworldRandom, pinOverworldRandomSequence, unpinOverworldRandom } from './test/overworld_random_pin';
import { step } from './test/route7_route8_test_helpers';
import { getActiveScript } from './script/script_controller';
import { getMapMusic } from './main';
import { getMapScript } from './events';
import { landTilePairCollision } from './overworld/tile_pair_collision';
import { isNextTileShoreOrWater } from './overworld/field_fishing';

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
/** wLastMusicSoundID: the song the game last asked for (audio/sound_ids.ts). */
const song = () => audio.getBattleAudioEngines().banks.lastMusicSoundId;
const PALLET = 0xba, CITIES2 = 0xc7, ROUTES3 = 0xf3, SURFING = 0xd6;
const onWater = () => isNextTileShoreOrWater('OVERWORLD', host.gameMap.getTileAt(2 * host.player.mapStepX, 2 * host.player.mapStepY + 1));
const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const routeTrainers = () => host.overworldDeps().npcs.filter(npc => npc.data.trainerClass);
function quietTrainers(): void { for (const npc of routeTrainers()) npc.data.defeated = true; }
function quietExcept(id: string): void {
  for (const npc of routeTrainers()) {
    if (npc.data.id === id) npc.data.defeated = false;
    else npc.data.defeated = true;
  }
}
function surf(): void {
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  audio.playDefaultMusic('surfing');
}
/** Saves, forgets the surf state, the place and the song, then takes the main menu's CONTINUE: whatever is right afterwards came from the save. */
async function saveAndContinue(): Promise<void> {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); }, removeItem: (key: string) => { saved.delete(key); } });
  host.writeSave();
  setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite();
  host.reset(); await world('PalletTown', 5, 6, []);
  for (let i = 0; i < 60; i++) tick(); // Pallet's own song request
  audio.playDefaultMusic('pallettown'); expect(song()).toBe(PALLET);
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let i = 0; i < 400 && !(host.state === 'overworld' && host.fade === 0); i++) {
    tick(); await new Promise(resolve => setTimeout(resolve, 0));
  }
  choice.mockRestore(); quietTrainers();
}
async function startText(): Promise<void> {
  for (let i = 0; i < 80; i++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
  throw new Error(`interaction did not start at ${at().join(',')}, facing ${host.player.direction}`);
}
function tap(button: GameButton): void {
  while (frameNow() % 4) tick();
  tick([button]); tick(); tick(); tick();
}
async function finishText(): Promise<void> {
  for (let i = 0; i < 4000 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); i++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) tap('a'); else tick();
    await Promise.resolve();
  }
  expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
async function useSurfFromMenu(direction?: Direction): Promise<string | undefined> {
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tick(['a']);
  for (let i = 0; i < 24; i++) tick(); tick(['a']);
  for (let i = 0; i < 5; i++) tick(); tick(['a']);
  let result: string | undefined;
  const start = [host.player.mapStepX, host.player.mapStepY] as const;
  const delta: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  for (let i = 0; i < 700; i++) {
    const field = Reflect.get(host.partyMenu, 'fieldResultText');
    if (typeof field === 'string') result = field;
    const held: GameButton[] = frameNow() % 16 < 8 ? ['a'] : [];
    if (direction) held.push(direction);
    tick(held); await Promise.resolve();
    if (direction && host.state === 'overworld' && !host.player.isMoving
      && host.player.mapStepX === start[0] + delta[direction][0] && host.player.mapStepY === start[1] + delta[direction][1]) break;
    if (!direction && host.state === 'overworld') break;
  }
  if (!direction && host.state !== 'overworld') {
    for (let i = 0; i < 120 && host.state !== 'overworld'; i++) tick(frameNow() % 4 === 0 ? ['b'] : []);
  }
  if (direction) expect([host.state, host.player.mapStepX, host.player.mapStepY]).toEqual([
    'overworld', start[0] + delta[direction][0], start[1] + delta[direction][1],
  ]);
  else expect(host.state).toBe('overworld');
  return result;
}
function battlePulse(): GameButton[] {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
  if (session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
}
function fighter() {
  const result = mon(25, 100); result.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }]; return result;
}
function assertReleased(): void {
  expect([host.state, host.player.isMoving, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
function landPath(goal: readonly [number, number]): Direction[] | null {
  const data = host.gameMap.mapData;
  if (!data) throw new Error('walk path requires a loaded map');
  const width = host.gameMap.width * 2, height = host.gameMap.height * 2;
  const key = (x: number, y: number) => `${x},${y}`;
  const start: [number, number] = [host.player.mapStepX, host.player.mapStepY];
  const queue: [number, number][] = [start];
  const previous = new Map<string, { from: string; direction: Direction }>();
  const seen = new Set([key(...start)]);
  const blocked = new Set(data.npcs.map(npc => key(npc.x, npc.y)));
  const options: readonly [number, number, Direction][] = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];
  let finish: string | undefined;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index]!;
    if (x === goal[0] && y === goal[1]) { finish = key(x, y); break; }
    for (const [dx, dy, direction] of options) {
      const ledge = host.gameMap.isLedge(2 * x, 2 * y, direction);
      const nx = x + dx * (ledge ? 2 : 1), ny = y + dy * (ledge ? 2 : 1), next = key(nx, ny);
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || seen.has(next) || blocked.has(next)) continue;
      if (!host.gameMap.isWalkable(2 * nx, 2 * ny)) continue;
      if (!ledge && landTilePairCollision(data.tileset, host.gameMap.getTileAt(2 * x, 2 * y + 1),
        host.gameMap.getTileAt(2 * nx, 2 * ny + 1))) continue;
      if (host.gameMap.getWarpAt(2 * nx, 2 * ny) && (nx !== goal[0] || ny !== goal[1])) continue;
      seen.add(next); previous.set(next, { from: key(x, y), direction }); queue.push([nx, ny]);
    }
  }
  if (!finish) return null;
  const path: Direction[] = [];
  for (let cursor = finish; cursor !== key(...start);) {
    const edge = previous.get(cursor)!; path.push(edge.direction); cursor = edge.from;
  }
  return path.reverse();
}
async function useBagItem(item: string): Promise<void> {
  host.bag.items = [{ id: item, count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tap('a');
  for (let i = 0; i < 16; i++) tick(); tap('a');
  for (let i = 0; i < 3; i++) tick(); tap('a');
}
async function startBicycleUse(): Promise<void> {
  host.bag.items = [{ id: 'BICYCLE', count: 1 }]; setBagSavedMenuItem(0); setBattleAndStartSavedMenuItem(2);
  host.openStartMenu(); for (let i = 0; i < 23; i++) tick(); tap('a');
  for (let i = 0; i < 16; i++) tick(); tap('a');
  for (let i = 0; i < 800 && !host.textBox.active; i++) tick();
  for (let i = 0; i < 800 && host.textBox.active && !host.textBox.isWaitingForInput; i++) tick();
  expect(host.textBox.isWaitingForInput).toBe(true);
}
async function closeCurrentMessage(): Promise<void> {
  for (let i = 0; i < 1500 && host.textBox.active; i++) {
    if (host.textBox.isWaitingForInput) tap('a'); else tick();
  }
  expect([host.textBox.active, getActiveScript(), joyIgnore()]).toEqual([false, null, 'none']);
}
async function leaveMenus(): Promise<void> {
  for (let i = 0; i < 300 && host.state !== 'overworld'; i++) {
    tick(frameNow() % 16 < 8 ? ['b'] : []); await Promise.resolve();
  }
  expect(host.state).toBe('overworld');
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); debugSwitches.noEncounters = true; setWalkBikeSurfState(0); clearAlwaysOnBike(); });
afterEach(() => { debugSwitches.noEncounters = false; unpinOverworldRandom(); setWalkBikeSurfState(0); clearAlwaysOnBike(); host.reset(); vi.restoreAllMocks(); });

it('connects each open Fuchsia south column, blocks the seventh gap, and walks the beach ledges both ways', async () => {
  const follower = host.pikachuFollower;
  for (const x of [16, 17, 18, 19, 20, 21, 23]) {
    await world('FuchsiaCity', x, 35, [mon()]); quietTrainers();
    audio.playDefaultMusic('cities2'); expect(song()).toBe(CITIES2);
    await step('down');
    expect(at(), `Fuchsia south x=${x}`).toEqual(['Route19', x - 10, 0]);
    expect([song(), follower.visible]).toEqual([ROUTES3, true]);
    assertReleased();
  }
  await world('FuchsiaCity', 22, 35, [mon()]); quietTrainers();
  await step('down'); expect(at()).toEqual(['FuchsiaCity', 22, 35]); assertReleased();

  await world('FuchsiaCity', 18, 34, [mon()]); quietTrainers();
  const walk: unknown[] = [at()];
  await step('down'); walk.push(at()); await step('down'); walk.push(at());
  for (let i = 0; i < 3; i++) { await step('down'); walk.push(at()); }
  await step('down'); walk.push(at());
  expect(walk).toEqual([['FuchsiaCity', 18, 34], ['FuchsiaCity', 18, 35], ['Route19', 8, 0],
    ['Route19', 8, 2], ['Route19', 8, 4], ['Route19', 8, 6], ['Route19', 8, 7]]);
  await step('up'); expect(at()).toEqual(['Route19', 8, 6]);
  await step('up'); expect(at()).toEqual(['Route19', 8, 6]); assertReleased();
  await world('Route19', 13, 6, [mon()]); quietTrainers();
  const up = [at()]; for (let i = 0; i < 6; i++) { await step('up'); up.push(at()); }
  await step('up'); up.push(at());
  expect(up).toEqual([['Route19', 13, 6], ['Route19', 13, 5], ['Route19', 13, 4], ['Route19', 13, 3],
    ['Route19', 13, 2], ['Route19', 13, 1], ['Route19', 13, 0], ['FuchsiaCity', 23, 35]]);
});

it('crosses the seam at y 40 and 52 both ways, stops at the rocks, and keeps the surf state, sheet and song', async () => {
  await audio.preloadMusic('surfing');
  for (const y of [40, 52]) {
    await world('Route19', 0, y, [mon()]); quietTrainers(); surf();
    for (let i = 0; i < 8; i++) tick();
    const channel = audio.getBattleAudioEngines().music.getChannel(1);
    await step('left'); expect(at()).toEqual(['Route20', 99, y - 36]);
    expect([getWalkBikeSurfState(), host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet,
      song()]).toEqual([2, 1, false, SURFING]);
    expect(audio.getBattleAudioEngines().music.getChannel(1)).toBe(channel);
    await step('right'); expect(at()).toEqual(['Route19', 0, y]);
    expect([getWalkBikeSurfState(), host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet,
      song()]).toEqual([2, 1, false, SURFING]);
    expect(audio.getBattleAudioEngines().music.getChannel(1)).toBe(channel);
    assertReleased();
  }
  // Rows 36-39: Route 19's own west column is rock ($3a), so these are the squares next to it that hold a player,
  // and Route 20's side of the same rows. Row 53, Route 20's row 17, is rock on both sides: only its neighbours count.
  for (const [mapName, x, y, direction] of [
    ['Route19', 1, 36, 'left'], ['Route19', 1, 37, 'left'], ['Route19', 2, 38, 'left'], ['Route19', 2, 39, 'left'], ['Route19', 0, 52, 'down'],
    ['Route20', 99, 0, 'right'], ['Route20', 99, 2, 'right'], ['Route20', 99, 3, 'right'], ['Route20', 99, 16, 'down'],
  ] as const) {
    await world(mapName, x, y, [mon()]); quietTrainers(); surf();
    expect(onWater(), `${mapName} (${x},${y}) holds a surfing player`).toBe(true);
    await step(direction);
    expect(at(), `${mapName} (${x},${y}) ${direction}`).toEqual([mapName, x, y]);
    expect([getWalkBikeSurfState(), host.player.surfPlayerState, host.player.spriteSheet === host.player.walkingSpriteSheet]).toEqual([2, 1, false]);
    assertReleased();
  }
});

it('engages all twenty trainers at their listed far approach and keeps the two cartridge blind spots quiet', async () => {
  const rows = [
    ['Route19', 'cooltrainer_m1', 'SWIMMER', 1, 4, 13, 8, 'up', false],
    ['Route19', 'cooltrainer_m2', 'SWIMMER', 2, 4, 8, 10, 'up', false],
    ['Route19', 'swimmer1', 'SWIMMER', 3, 3, 10, 26, 'up', true],
    ['Route19', 'swimmer2', 'SWIMMER', 4, 4, 8, 28, 'up', true],
    ['Route19', 'swimmer3', 'SWIMMER', 5, 4, 16, 26, 'down', true],
    ['Route19', 'swimmer4', 'SWIMMER', 6, 4, 10, 16, 'left', true],
    ['Route19', 'swimmer5', 'BEAUTY', 11, 3, 5, 44, 'up', true],
    ['Route19', 'swimmer6', 'BEAUTY', 12, 4, 15, 44, 'up', true],
    ['Route19', 'swimmer7', 'SWIMMER', 7, 4, 9, 37, 'down', true],
    ['Route19', 'swimmer8', 'BEAUTY', 13, 4, 11, 47, 'left', true],
    ['Route20', 'swimmer1', 'SWIMMER', 8, 4, 87, 3, 'down', true],
    ['Route20', 'swimmer2', 'BEAUTY', 14, 4, 68, 6, 'down', true],
    ['Route20', 'swimmer3', 'BEAUTY', 5, 2, 46, 12, 'left', true],
    ['Route20', 'swimmer4', 'JR_TRAINER_F', 23, 4, 59, 15, 'up', true],
    ['Route20', 'swimmer5', 'SWIMMER', 9, 3, 39, 16, 'left', true],
    ['Route20', 'swimmer6', 'SWIMMER', 10, 4, 88, 9, 'left', true],
    ['Route20', 'cooltrainer_m', 'BIRD_KEEPER', 10, 2, 35, 8, 'left', false],
    ['Route20', 'swimmer7', 'BEAUTY', 6, 4, 25, 2, 'down', true],
    ['Route20', 'swimmer8', 'JR_TRAINER_F', 15, 3, 24, 16, 'up', true],
    ['Route20', 'swimmer9', 'BEAUTY', 7, 4, 15, 3, 'down', true],
  ] as const;
  for (const [mapName, id, trainerClass, party, sight, x, y, direction, onWater] of rows) {
    await world(mapName, x, y, [fighter()]); quietExcept(id);
    if (onWater) surf();
    const target = routeTrainers().find(npc => npc.data.id === id)!;
    expect([target.data.trainerClass, target.data.trainerParty, target.data.sightRange], id).toEqual([trainerClass, party, sight]);
    const before = at(); await step(direction);
    for (let i = 0; i < 5000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    const trace = { mapName, id, from: before, to: at(), state: host.state, sight: target.data.sightRange,
      trainer: [target.data.x, target.data.y, target.data.direction] };
    expect(host.state, JSON.stringify(trace)).toBe('battle');
    expect([getWalkBikeSurfState(), host.player.surfPlayerState], JSON.stringify(trace)).toEqual(onWater ? [2, 1] : [0, 0]);
    expect([host.session?.state.wCurOpponent, host.session?.state.mem[W_TRAINER_NO]], JSON.stringify(trace))
      .toEqual([getTrainerClass(trainerClass)!.id + 200, party + 1]);
    host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true; unpinOverworldRandom();
  }
  // One square nearer the same wait does start the battle, so the quiet squares mean something.
  for (const [id, x, y, seen] of [['swimmer4', 9, 16, true], ['swimmer4', 9, 17, false], ['swimmer8', 10, 47, true], ['swimmer8', 10, 48, false]] as const) {
    await world('Route19', x, y, [fighter()]); quietExcept(id); surf();
    for (let i = 0; i < 60; i++) tick();
    expect([host.ow.seenByTrainer, host.ow.engagedNpc?.data.id ?? null], `${id} at (${x},${y})`).toEqual(seen ? [true, id] : [false, null]);
    host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true;
  }
});

it('sees the player at the end of each sight and not one square beyond, and confirms the five outer squares nobody can stand on', async () => {
  const rows = [
    ['Route19', 'swimmer1', 13, 25, 'left', 3, true], ['Route19', 'swimmer2', 4, 27, 'right', 4, true],
    ['Route19', 'swimmer3', 16, 31, 'up', 4, true], ['Route19', 'swimmer4', 9, 13, 'down', 4, true],
    ['Route19', 'swimmer5', 8, 43, 'left', 3, true], ['Route19', 'swimmer6', 11, 43, 'right', 4, true],
    ['Route19', 'swimmer7', 9, 42, 'up', 4, true], ['Route19', 'swimmer8', 10, 44, 'down', 4, true],
    ['Route20', 'swimmer1', 87, 8, 'up', 4, true], ['Route20', 'swimmer2', 68, 11, 'up', 4, true],
    ['Route20', 'swimmer4', 55, 14, 'right', 4, true], ['Route20', 'cooltrainer_m', 34, 9, 'up', 2, true],
    ['Route20', 'swimmer7', 25, 7, 'up', 4, true],
    ['Route20', 'swimmer8', 24, 12, 'down', 3, true], ['Route20', 'swimmer9', 15, 8, 'up', 4, true],
  ] as const;
  const delta: Record<Direction, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  for (const [mapName, id, x, y, direction, sight, water] of rows) {
    const [dx, dy] = delta[direction];
    // The last square in sight starts the walk-up, except four below a trainer who looks down (the two blind spots).
    for (const distance of [sight, sight + 1]) {
      if (direction === 'down' && distance === 4 && sight === 4) continue;
      await world(mapName, x + dx * distance, y + dy * distance, [fighter()]); quietExcept(id);
      if (water) surf();
      for (let i = 0; i < 60; i++) tick();
      expect([host.ow.seenByTrainer, host.ow.engagedNpc?.data.id ?? null], `${mapName} ${id}, ${distance} squares away`)
        .toEqual(distance === sight ? [true, id] : [false, null]);
      host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true;
    }
  }
  const blockedOuter = [
    ['Route19', 14, 7], ['Route19', 7, 9], ['Route20', 45, 13], ['Route20', 38, 17], ['Route20', 87, 8],
  ] as const;
  for (const [mapName, x, y] of blockedOuter) {
    await world(mapName, x, y, [mon()]);
    expect(host.gameMap.isWalkable(2 * x, 2 * y), `${mapName} (${x},${y}) cannot hold the player`).toBe(false);
  }
});

it('wins the five measured trainer battles with SWIFT, shows their text, and restores route control and music', async () => {
  const rows = [
    ['Route19', 'cooltrainer_m1', 13, 8, 'up', false], ['Route19', 'swimmer3', 16, 26, 'down', true],
    ['Route20', 'swimmer4', 59, 15, 'up', true], ['Route20', 'swimmer7', 25, 2, 'down', true],
    ['Route20', 'cooltrainer_m', 35, 8, 'left', false],
  ] as const;
  for (const [mapName, id, x, y, direction, onWater] of rows) {
    await world(mapName, x, y, [fighter()]);
    quietExcept(id);
    if (onWater) surf(); else { setWalkBikeSurfState(0); host.player.surfPlayerState = 0; host.player.syncBikeSprite(); }
    const target = routeTrainers().find(npc => npc.data.id === id)!;
    const startingSurf = getWalkBikeSurfState();
    const beforeText = vi.spyOn(host.textBox, 'show');
    const resumedMusic = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await step(direction);
    for (let i = 0; i < 5000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    const battleSession = host.session;
    for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(battlePulse()); await Promise.resolve(); }
    for (let i = 0; i < 4000 && (host.textBox.active || getActiveScript() || host.ow.seenByTrainer); i++) {
      tick(host.textBox.isWaitingForInput ? pulseA() : []); await Promise.resolve();
    }
    expect([target.data.defeated, host.state, getMapScript(mapName), getActiveScript(), joyIgnore(), getWalkBikeSurfState()], id)
      .toEqual([true, 'overworld', 0, null, 'none', startingSurf]);
    expect([target.data.dialogue, target.data.endBattleText, target.data.afterBattleText].every(value => !!value)).toBe(true);
    expect(beforeText.mock.calls.map(([shown]) => shown), id).toContain(target.data.dialogue);
    expect(battleSession?.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(resumedMusic.mock.calls.map(([song, fade]) => [song, fade]), id).toContainEqual([onWater ? 'surfing' : 'routes3', true]);
    host.player.setTilePosition(target.mapStepX * 2, (target.mapStepY + 1) * 2);
    host.player.direction = 'up'; host.ow.justWarped = false; beforeText.mockClear();
    await startText();
    expect(beforeText.mock.calls.map(([shown]) => shown), `${id} after battle`).toContain(target.data.afterBattleText);
    await finishText();
    expect(getMapMusic(mapName)).toBe('routes3');
  }
});

it('loses to Route19 Swimmer 3 from water and blacks out at the last Pokecenter with free control', async () => {
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  const weak = mon(19, 2); weak.currentHp = 1;
  await world('Route19', 16, 26, [weak]); quietExcept('swimmer3'); surf();
  host.lastBlackoutWarp = { destMap: 'FuchsiaCity', destWarpId: 2 };
  host.money = 2000;
  const trainer = routeTrainers().find(npc => npc.data.id === 'swimmer3')!;
  const trace: unknown[] = [at(), [trainer.data.sightRange, trainer.data.defeated, trainer.data.x, trainer.data.y]];
  await step('down');
  trace.push([at(), host.state, host.ow.seenByTrainer, host.ow.engagedNpc?.data.id ?? null]);
  for (let i = 0; i < 5000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  const session = host.session;
  trace.push([at(), host.state, host.ow.seenByTrainer, host.ow.engagedNpc?.data.id ?? null, session?.state.wBattleMonHP]);
  for (let i = 0; i < 18000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  trace.push(['battle-end', host.state, session?.state.wBattleMonHP, weak.currentHp, host.money, host.session?.foreground]);
  for (let i = 0; i < 2500 && !(host.state === 'overworld' && host.gameMap.mapData?.name === 'FuchsiaCity'
    && getActiveScript() === null && joyIgnore() === 'none'); i++) { tick(pulseA()); await Promise.resolve(); }
  expect([host.gameMap.mapData?.name, getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet,
    host.money, trainer.data.defeated, getMapScript('Route19'), getActiveScript(), joyIgnore()], JSON.stringify(trace))
    .toEqual(['FuchsiaCity', 0, true, 1000, false, 0, null, 'none']);
  expect(host.lastBlackoutWarp).toEqual({ destMap: 'FuchsiaCity', destWarpId: 2 });
});

it('uses SURF from the party menu at the two banks, dismounts to the map song, and refuses the land and house mats', async () => {
  for (const [mapName, x, y, direction, to] of [
    ['Route19', 9, 11, 'down', ['Route19', 9, 12]], ['Route20', 35, 8, 'right', ['Route20', 36, 8]],
  ] as const) {
    await world(mapName, x, y, [mon()]); host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
    setFlag('BADGE_5'); host.player.direction = direction;
    expect(host.pikachuFollower.visible).toBe(true);
    const surfText = await useSurfFromMenu(direction); expect(surfText).toBe('SurfingGotOnText');
    expect(at()).toEqual(to); expect([getWalkBikeSurfState(), song(), host.pikachuFollower.visible]).toEqual([2, SURFING, false]);
    await step(direction === 'down' ? 'up' : 'left');
    expect([at(), getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet, host.pikachuFollower.visible, song()])
      .toEqual([[mapName, x, y], 0, true, true, ROUTES3]);
    assertReleased();
  }
  await world('Route19', 6, 10, [mon()]); host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5'); host.player.direction = 'left';
  expect(await useSurfFromMenu()).toBe('NoSurfingHereText'); expect(getWalkBikeSurfState()).toBe(0);
  await world('SummerBeachHouse', 2, 6, [mon()]); host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5'); host.player.direction = 'down';
  expect(await useSurfFromMenu()).toBe('NoSurfingHereText'); expect(getWalkBikeSurfState()).toBe(0);
});

it('reads the Route19 sign and both Route20 Seafoam signs through live interaction', async () => {
  for (const [mapName, x, y, words] of [
    ['Route19', 11, 12, 'Sea Route 19'], ['Route20', 51, 8, 'Seafoam Islands'], ['Route20', 57, 12, 'Seafoam Islands'],
  ] as const) {
    await world(mapName, x, y, [mon()]); host.player.direction = 'up';
    await startText();
    for (let i = 0; i < 500 && !host.textBox.isWaitingForInput; i++) tick();
    expect(text().toLowerCase(), `${mapName} sign at ${x},${y}`).toContain(words.toLowerCase());
    await finishText(); assertReleased();
  }
});

it('starts water encounters and SUPER ROD bites on both routes, but refuses the house mat', async () => {
  for (const [mapName, x, y] of [['Route19', 10, 20], ['Route20', 70, 9]] as const) {
    await world(mapName, x, y, [mon()]); quietTrainers(); surf(); debugSwitches.noEncounters = false; pinOverworldRandom(0);
    await step(mapName === 'Route19' ? 'right' : 'right');
    for (let i = 0; i < 3000 && host.state !== 'battle'; i++) tick();
    expect([host.state, host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel, getWalkBikeSurfState()])
      .toEqual(['battle', speciesInternalId('TENTACOOL'), 5, 2]);
    host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true; unpinOverworldRandom();
  }
  for (const [mapName, x, y, direction, level] of [
    ['Route19', 9, 11, 'down', 15], ['Route20', 35, 8, 'right', 20],
  ] as const) {
    await world(mapName, x, y, [mon()]); quietTrainers();
    const dice = pinOverworldRandomSequence([0, 1]);
    host.bag.items = [{ id: 'SUPER_ROD', count: 1 }]; setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0); host.player.direction = direction;
    host.openStartMenu(); for (let i = 0; i < 23; i++) tick(); tap('a'); for (let i = 0; i < 16; i++) tick(); tap('a'); for (let i = 0; i < 3; i++) tick(); tap('a');
    const fishingView = () => Reflect.get(host.bagMenu, 'fishingView') as { phase?: string } | null;
    for (let i = 0; i < 5000 && fishingView() === null; i++) tick();
    expect(fishingView()).not.toBeNull(); expect(dice.draws()).toBe(2);
    for (let i = 0; i < 1000 && fishingView()?.phase !== 'text'; i++) tick();
    for (let i = 0; i < 1000 && !host.textBox.isWaitingForInput; i++) tick();
    expect([fishingView()?.phase, host.textBox.isWaitingForInput, text().toLowerCase().includes('bite')]).toEqual(['text', true, true]);
    tick(); tick(); tick();
    tap('a');
    for (let i = 0; i < 100 && fishingView() !== null; i++) tick();
    for (let i = 0; i < 700 && host.state !== 'battle'; i++) tick();
    expect([host.state, host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel, getWalkBikeSurfState()],
      `${mapName}; text=${text()}; waiting=${host.textBox.isWaitingForInput}; view=${JSON.stringify(fishingView())}`)
      .toEqual(['battle', speciesInternalId('TENTACOOL'), level, 0]);
    host.reset(); resetMainBattleRig(); debugSwitches.noEncounters = true; unpinOverworldRandom();
  }
  await world('SummerBeachHouse', 2, 6, [mon()]); host.bag.items = [{ id: 'SUPER_ROD', count: 1 }];
  setBattleAndStartSavedMenuItem(2); setBagSavedMenuItem(0); host.player.direction = 'down'; host.openStartMenu();
  for (let i = 0; i < 23; i++) tick(); tap('a'); for (let i = 0; i < 16; i++) tick(); tap('a'); for (let i = 0; i < 3; i++) tick(); tap('a');
  const refusalPages: string[] = [];
  for (let i = 0; i < 4000 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); i++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) { refusalPages.push(text()); tap('a'); }
    else tick();
  }
  expect(refusalPages.join(' ').toLowerCase()).toContain("this isn't the time");
  expect([host.state, host.bag.getCount('SUPER_ROD'), host.textBox.active, getActiveScript(), joyIgnore()])
    .toEqual(['item_menu', 1, false, null, 'none']);
  await leaveMenus(); assertReleased();
});

it('walks through both Seafoam doors and surfs over the Route20 west seam onto Cinnabar', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); const sfx = vi.spyOn(audio, 'playSFX');
  // H1 checkpoint-02a: both cave doors are open; each arrives on the 1F warp its destWarpId names (warps 1 and 3).
  for (const [x, y, arrival] of [[48, 6, [4, 17]], [58, 10, [26, 17]]] as const) {
    await world('Route20', x, y, [mon()]); quietTrainers();
    warn.mockClear(); sfx.mockClear();
    await step('up');
    expect([at(), warn.mock.calls.length, sfx.mock.calls.map(([name]) => name)]).toEqual([['SeafoamIslands1F', ...arrival], 0, ['go_outside']]);
    assertReleased();
  }
  // H2 checkpoint-01: SURF ends on the island's shore at row 8 and goes on over the water at row 15.
  for (const [y, surfState] of [[8, 0], [15, 2]] as const) {
    await world('Route20', 0, y, [mon()]); quietTrainers(); surf(); await step('left');
    expect([at(), getWalkBikeSurfState()]).toEqual([['CinnabarIsland', 19, y], surfState]); assertReleased();
  }
});

it('refuses Escape Rope in both routes and the house, and permits route biking while rejecting the house', async () => {
  for (const [name, tileset, x, y] of [['Route19', 'OVERWORLD', 6, 10], ['Route20', 'OVERWORLD', 35, 8], ['SummerBeachHouse', 'BEACH_HOUSE', 2, 6]] as const) {
    await world(name, x, y, [mon()]);
    expect(canUseEscapeRope({ mapName: name, tileset })).toBe(false);
    expect(isBikeRidingAllowed(name, tileset)).toBe(name !== 'SummerBeachHouse');
    await useBagItem('ESCAPE_ROPE');
    for (let i = 0; i < 800 && !host.textBox.active; i++) tick();
    expect([host.bag.getCount('ESCAPE_ROPE'), host.textBox.active]).toEqual([1, true]);
    await closeCurrentMessage();
    await leaveMenus();
  }
  for (const [name, x, y] of [['Route19', 6, 10], ['Route20', 35, 8]] as const) {
    setWalkBikeSurfState(0);
    await world(name, x, y, [mon()]); await startBicycleUse();
    expect([host.state, text().toLowerCase().includes('got on'), host.textBox.isWaitingForInput,
      getWalkBikeSurfState()], `${name}: ${text()}`).toEqual(['item_menu', true, true, 0]);
    await closeCurrentMessage(); await leaveMenus();
    expect([getWalkBikeSurfState(), host.player.showsBikeSheet]).toEqual([1, true]);
    await step('right'); expect([host.gameMap.mapData?.name, getWalkBikeSurfState()]).toEqual([name, 1]);
  }
  await world('SummerBeachHouse', 2, 6, [mon()]);
  await startBicycleUse();
  expect(text().toLowerCase()).toContain('no cycling allowed here');
  expect(host.bag.getCount('BICYCLE')).toBe(1);
  await closeCurrentMessage();
});

it('continues surfing from each tested water square and can still step afterward', async () => {
  for (const [name, x, y] of [['Route19', 10, 30], ['Route20', 70, 9], ['Route20', 0, 15]] as const) {
    await world(name, x, y, [mon()]); quietTrainers(); surf();
    await saveAndContinue();
    expect([at(), getWalkBikeSurfState(), host.player.surfPlayerState, song()]).toEqual([[name, x, y], 2, 1, SURFING]);
    const direction = x === 0 ? 'right' : 'left'; await step(direction);
    expect(getWalkBikeSurfState()).toBe(2); expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet); assertReleased();
  }
  await world('SummerBeachHouse', 2, 7, [mon()]);
  await saveAndContinue(); expect(song()).toBe(ROUTES3);
  expect(at()).toEqual(['SummerBeachHouse', 2, 7]); await step('down'); expect(at()).toEqual(['Route19', 5, 10]); assertReleased();
});

it('plays the sea route walk in one live main loop, from Fuchsia through the house and seam to a cave door', async () => {
  const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await world('FuchsiaCity', 18, 34, [mon()]); quietTrainers();
  const path: unknown[] = [at()];
  await step('down'); path.push(at()); await step('down'); path.push(at());
  for (let i = 0; i < 3; i++) { await step('down'); path.push(at()); }
  await step('down'); path.push(at());
  quietTrainers();
  const approach = landPath([5, 10]);
  expect(approach, `land route from beach landing ${at().join(',')}`).not.toBeNull();
  for (const direction of approach ?? []) await step(direction);
  expect(at()).toEqual(['Route19', 5, 10]);
  host.player.direction = 'up'; await step('up'); expect(at()).toEqual(['SummerBeachHouse', 2, 7]);
  await step('down'); expect(at()).toEqual(['Route19', 5, 10]);
  quietTrainers();
  for (let i = 0; i < 4; i++) await step('right'); await step('down');
  expect(at()).toEqual(['Route19', 9, 11]);
  host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }]; setFlag('BADGE_5'); host.player.direction = 'down';
  await useSurfFromMenu(); await step('down'); await step('right');
  const descent: unknown[] = [at()];
  for (let i = 0; i < 28; i++) { await step('down'); descent.push([at(), host.state, getWalkBikeSurfState()]); }
  expect(at(), JSON.stringify(descent)).toEqual(['Route19', 10, 40]);
  for (let i = 0; i < 10; i++) await step('left');
  expect(at()).toEqual(['Route19', 0, 40]);
  await step('left'); expect(at()).toEqual(['Route20', 99, 4]);
  quietTrainers();
  for (let i = 0; i < 47; i++) await step('left');
  expect(at()).toEqual(['Route20', 52, 4]);
  await step('down'); expect(at()).toEqual(['Route20', 52, 5]);
  await step('down'); expect(at()).toEqual(['Route20', 52, 6]);
  for (let i = 0; i < 4; i++) await step('left');
  expect(at()).toEqual(['Route20', 48, 6]); await step('up');
  // H1 checkpoint-02a: the cave door opens onto SeafoamIslands1F's warp 1 at (4,17), with no warning.
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]); expect(warnings).not.toHaveBeenCalled();
  gameLoopFrame();
  expect(path).toEqual([['FuchsiaCity', 18, 34], ['FuchsiaCity', 18, 35], ['Route19', 8, 0],
    ['Route19', 8, 2], ['Route19', 8, 4], ['Route19', 8, 6], ['Route19', 8, 7]]);
  expect(at()).toEqual(['SeafoamIslands1F', 4, 17]); assertReleased();
});

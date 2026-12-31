import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from './test/main_battle_rig';
import { step, steps } from './test/route7_route8_test_helpers';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { getActiveScript } from './script/script_controller';
import { joyIgnore } from './input/joy_ignore';
import { hasFlag, restoreSafariState, setFlag } from './events';
import { safariZoneGameOverScript } from './story/safari_zone';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { updateSprites } from './overworld/sprites';
import * as audio from './audio';
import { lowHealthAlarm } from './audio/low_health_alarm';
import { setBattleAndStartSavedMenuItem } from './list_state';

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const pressA = () => frameNow() % 16 < 8 ? ['a' as const] : [];
function useSurfFromStartMenu(): void {
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tick(['a']);
  for (let i = 0; i < 24; i++) tick();
  expect(host.state).toBe('party_menu');
  tick(['a']);
  expect(Reflect.get(host.partyMenu, 'state')).toBe('submenu');
  for (let i = 0; i < 5; i++) tick();
  tick(['a']);
}

it('mounts from START through the party menu while A and LEFT stay held across the simulated pass', async () => {
  await world('PalletTown', 8, 16, [mon()]);
  host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5'); host.player.direction = 'left';
  useSurfFromStartMenu();
  expect(getWalkBikeSurfState()).toBe(2);
  for (let i = 0; i < 700 && (host.state !== 'overworld' || host.player.mapStepX !== 7 || host.player.isMoving); i++) {
    tick(pressA().length ? ['a', 'left'] : ['left']); await Promise.resolve();
  }
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()])
    .toEqual([['PalletTown', 7, 16], 2, 'overworld', null, 'none']);
  for (let i = 0; i < 2; i++) tick(['left']);
  expect(host.player.mapStepX).toBe(7);
});

it('starts mount music and got-on text only when the real A sound finishes', async () => {
  await world('PalletTown', 8, 16, [mon()]);
  host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5'); host.player.direction = 'left';
  audio.stopAllSounds(); audio.playDefaultMusic('pallettown');
  useSurfFromStartMenu();
  const track = audio.getBattleAudioEngines().banks;
  expect(audio.isSoundFinished(), JSON.stringify({ bank: track.audioBank, fade: track.fadeControl, lowHealth: lowHealthAlarm(),
    sfx5: audio.channelSoundId(5), sfx6: audio.channelSoundId(6), sfx8: audio.channelSoundId(8) })).toBe(false);
  const before = track.lastMusicSoundId;
  let frames = 0;
  while (Reflect.get(host.partyMenu, 'fieldResultText') === null && frames < 80) {
    tick(); frames++;
    if (Reflect.get(host.partyMenu, 'fieldResultText') === null) expect(track.lastMusicSoundId).toBe(before);
  }
  expect([frames, Reflect.get(host.partyMenu, 'fieldResultText')]).toEqual([17, 'SurfingGotOnText']);
  expect(track.lastMusicSoundId).not.toBe(before);
});

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => { setWalkBikeSurfState(0); unpinOverworldRandom(); vi.restoreAllMocks(); });

it('crosses from Pallet to Route 21 on water with the same sheet and returns', async () => {
  await world('PalletTown', 7, 16, [mon()]);
  expect(host.pikachuFollower.visible).toBe(true);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  await audio.preloadMusic('surfing'); audio.playDefaultMusic('surfing');
  for (let i = 0; i < 8; i++) tick();
  const musicChannel = audio.getBattleAudioEngines().music.getChannel(1);
  expect(musicChannel).toBeDefined();
  expect(host.pikachuFollower.visible).toBe(false);
  const trace: unknown[] = [at()];
  await step('down'); trace.push(at());
  await step('down'); trace.push(at());
  expect(at(), JSON.stringify(trace)).toEqual(['Route21', 7, 0]);
  expect([getWalkBikeSurfState(), host.player.surfPlayerState]).toEqual([2, 1]);
  expect(host.player.spriteSheet).not.toBe(host.player.walkingSpriteSheet);
  await step('up'); trace.push(at());
  expect(at(), JSON.stringify(trace)).toEqual(['PalletTown', 7, 17]);
  expect([getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()]).toEqual([2, 'overworld', null, 'none']);
  expect(audio.getBattleAudioEngines().music.getChannel(1)).toBe(musicChannel);
});

it('keeps Pikachu hidden through every walk-off frame after a map crossing', async () => {
  await world('PalletTown', 7, 16, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Dismount is under test.
  await steps('D2U');
  expect(at()).toEqual(['PalletTown', 7, 17]);
  await step('up');
  expect(at()).toEqual(['PalletTown', 7, 16]);
  const before = host.player.x;
  let stillFrames = 0;
  for (let i = 0; i < 80 && host.player.x < before + 16; i++) {
    tick(['right']); await Promise.resolve();
    if (host.player.x === before && getWalkBikeSurfState() === 0) stillFrames++;
    if (host.player.x < before + 16) expect(host.pikachuFollower.visible).toBe(false);
  }
  expect(stillFrames).toBeGreaterThanOrEqual(4);
  expect([host.player.x, host.pikachuFollower.visible, host.pikachuFollower.x, host.pikachuFollower.y,
    host.pikachuFollower.direction]).toEqual([before + 16, true, host.player.x, host.player.y, 'down']);
});

it.each(['crossing', 'battle', 'continue'] as const)('keeps Pikachu hidden through menu get-off after %s', async source => {
  await world('PalletTown', 7, 16, [mon(25, 100)]);
  host.playerParty[0]!.moves = [{ id: 'SURF', pp: 15, maxPp: 15 }, { id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  setFlag('BADGE_5');
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Menu dismount is under test.
  if (source === 'crossing') await steps('D2U2');
  else if (source === 'battle') {
    host.startBattle(mon(19, 3));
    until(() => host.state === 'overworld' && !host.textBox.active, pressA, 30000);
  } else {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => { saved.set(key, value); } });
    host.writeSave(); await host.loadSavedGame(); await host.finishFade();
  }
  expect(at()).toEqual(['PalletTown', 7, 16]);
  host.player.direction = 'right';
  useSurfFromStartMenu();
  expect(getWalkBikeSurfState()).toBe(0);
  const startX = host.player.x;
  for (let i = 0; i < 500 && host.player.x < startX + 16; i++) {
    tick(['right']); await Promise.resolve();
    if (host.player.x < startX + 16) expect(host.pikachuFollower.visible).toBe(false);
  }
  expect([host.state, host.player.x, host.pikachuFollower.visible, host.pikachuFollower.x,
    host.pikachuFollower.y, host.pikachuFollower.direction])
    .toEqual(['overworld', startX + 16, true, host.player.x, host.player.y, 'down']);
});

it.each(['battle', 'continue'] as const)('keeps Pikachu hidden through walk-off after %s', async source => {
  await world('PalletTown', 7, 16, [mon(25, 100)]);
  host.playerParty[0]!.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Dismount is under test.
  if (source === 'battle') {
    host.startBattle(mon(19, 3));
    until(() => host.state === 'overworld' && !host.textBox.active, pressA, 30000);
  } else {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => { saved.set(key, value); } });
    host.writeSave(); await host.loadSavedGame(); await host.finishFade();
  }
  expect(getWalkBikeSurfState()).toBe(2);
  const startX = host.player.x;
  for (let i = 0; i < 80 && host.player.x < startX + 16; i++) {
    tick(['right']); await Promise.resolve();
    if (host.player.x < startX + 16) expect(host.pikachuFollower.visible).toBe(false);
  }
  expect([host.player.x, host.pikachuFollower.visible, host.pikachuFollower.x, host.pikachuFollower.y,
    host.pikachuFollower.direction]).toEqual([startX + 16, true, host.player.x, host.player.y, 'down']);
});

it('stops where Route 21 meets Cinnabar because the island shore tile blocks walking', async () => {
  await world('Route21', 7, 89, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  host.ow.standingOnWarp = true;
  vi.spyOn(host.gameMap, 'getWarpAt').mockReturnValue({ destMap: 'PalletTown', destWarpId: 0, x: 14, y: 178 });
  vi.spyOn(host.gameMap, 'usesFunction1WarpCheck').mockReturnValue(false);
  vi.spyOn(host.gameMap, 'usesFunction2CarpetCheck').mockReturnValue(false);
  vi.spyOn(host.gameMap, 'usesExtraWarpCheck').mockReturnValue(false);
  const before = at();
  await step('down');
  expect(at(), JSON.stringify({ before, after: at(), collision: host.player.justCollided,
    tileset: host.gameMap.mapData?.tileset, tileAhead: host.gameMap.getTileAt(14, 181) })).toEqual(before);
  expect([host.state, getWalkBikeSurfState(), getActiveScript(), joyIgnore()]).toEqual(['overworld', 2, null, 'none']);
});

it.each(['wall', 'sprite'] as const)('collides once with a %s while riding', async obstruction => {
  await world(obstruction === 'wall' ? 'Route21' : 'PalletTown', 7, obstruction === 'wall' ? 89 : 16, [mon()]);
  audio.stopAllSounds();
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Riding collision is under test.
  if (obstruction === 'sprite') {
    const npc = host.overworldDeps().npcs.find(candidate => candidate.data.id === 'fisher')!;
    npc.x = host.player.x - 16; npc.y = host.player.y;
    updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
  }
  for (let i = 0; i < 4; i++) tick();
  const before = at(), sfx = vi.spyOn(audio, 'playSFX');
  let collided = false;
  for (let i = 0; i < 8 && !collided; i++) {
    tick([obstruction === 'wall' ? 'down' : 'left']);
    collided = host.player.justCollided;
  }
  expect(collided).toBe(true);
  expect([at(), getWalkBikeSurfState(), host.state]).toEqual([before, 2, 'overworld']);
  expect(sfx.mock.calls.filter(([name]) => name === 'collision'), JSON.stringify({ calls: sfx.mock.calls,
    playing: audio.isSfxPlaying('collision'), obstruction })).toHaveLength(1);
});

it('ends a Safari game from water in the gate with walking graphics', async () => {
  await world('SafariZoneCenter', 20, 11, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  restoreSafariState(0, 5, 0); setFlag('EVENT_IN_SAFARI_ZONE');
  host.startScript(safariZoneGameOverScript());
  for (let i = 0; i < 8000 && (host.gameMap.mapData?.name !== 'SafariZoneGate' || host.state !== 'overworld'); i++) {
    tick(frameNow() % 4 === 0 ? ['a'] : []);
    await Promise.resolve();
  }
  expect([host.gameMap.mapData?.name, getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()])
    .toEqual(['SafariZoneGate', 0, 'overworld', null, 'none']);
  expect(host.player.spriteSheet).toBe(host.player.walkingSpriteSheet);
});

it('ends Surf on blackout at the Center return square with walking graphics', async () => {
  await world('Route21', 7, 1, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Blackout reset is under test.
  host.lastBlackoutWarp = { destMap: 'ViridianCity', destWarpId: 0 };
  host.handleBlackoutWarp();
  for (let i = 0; i < 2000 && (host.state !== 'overworld' || host.gameMap.mapData?.name !== 'ViridianCity'); i++) {
    tick(); await Promise.resolve();
    if (i % 16 === 0) await new Promise(resolve => setTimeout(resolve, 0));
  }
  expect([at(), getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet,
    joyIgnore()]).toEqual([['ViridianCity', 23, 26], 0, true, 'none']);
  expect(audio.getBattleAudioEngines().banks.lastMusicSoundId).not.toBe(0xd6);
});

it('starts a live Route 21 water encounter from the standing water tile', async () => {
  await world('Route21', 7, 1, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  pinOverworldRandom(0);
  const tile = host.gameMap.getTileAt(14, 3);
  expect(tile).toBe(0x14);
  for (let i = 0; i < 240 && host.state === 'overworld'; i++) tick(['down']);
  expect(host.state, JSON.stringify({ at: at(), tile, state: host.state })).not.toBe('overworld');
  expect(getWalkBikeSurfState()).toBe(2);
});

it('returns from a Route 21 water battle on the Surf sheet with control', async () => {
  await world('Route21', 7, 1, [mon(150, 100)]);
  host.playerParty[0]!.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Battle return is under test.
  pinOverworldRandom(0);
  until(() => host.state === 'battle', () => ['down'], 1000);
  unpinOverworldRandom();
  until(() => host.state === 'overworld' && !host.textBox.active, pressA, 30000);
  until(() => audio.getBattleAudioEngines().banks.lastMusicSoundId === 0xd6, () => [], 500);
  expect([getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet,
    getActiveScript(), joyIgnore()]).toEqual([2, false, null, 'none']);
  const y = host.player.mapStepY;
  pinOverworldRandom(255);
  await step('down');
  expect([host.player.mapStepY, host.state]).toEqual([y + 1, 'overworld']);
});

it('fights Route 21 SWIMMER from the water and resumes surfing', async () => {
  await world('Route21', 10, 27, [mon(150, 100)]);
  host.playerParty[0]!.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Trainer return is under test.
  pinOverworldRandom(255);
  until(() => host.state === 'battle', pressA, 5000);
  until(() => host.state === 'overworld' && !host.textBox.active, pressA, 30000);
  until(() => audio.getBattleAudioEngines().banks.lastMusicSoundId === 0xd6, () => [], 500);
  expect([at()[0], getWalkBikeSurfState(), host.player.spriteSheet === host.player.walkingSpriteSheet,
    joyIgnore()]).toEqual(['Route21', 2, false, 'none']);
});

it('does not start a water encounter when a step ends on a shore tile', async () => {
  await world('Route21', 5, 2, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  expect([host.gameMap.getTileAt(10, 5), host.gameMap.getTileAt(8, 5)]).toEqual([0x14, 0x32]);
  // Turning on the spot rolls an encounter too, so turn before pinning the roll that always hits.
  pinOverworldRandom(255);
  for (let i = 0; i < 20 && host.player.mapStepX === 5 && !host.player.isMoving; i++) tick(['left']);
  pinOverworldRandom(0);
  for (let i = 0; i < 24; i++) tick();
  expect([at(), host.state, getWalkBikeSurfState()]).toEqual([['Route21', 4, 2], 'overworld', 2]);
});

it('reaches the Safari Center NUGGET island by surfing and walking off', async () => {
  await world('SafariZoneCenter', 20, 13, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  const trace: unknown[] = [at()];
  for (const direction of ['up', 'up', 'left', 'left', 'left', 'left', 'left', 'left'] as const) {
    await step(direction); trace.push(at());
  }
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()], JSON.stringify(trace))
    .toEqual([['SafariZoneCenter', 14, 11], 0, 'overworld', null, 'none']);
  host.player.direction = 'up';
  until(() => host.bag.getCount('NUGGET') === 1, pressA, 1500);
  until(() => host.state === 'overworld' && getActiveScript() === null, pressA, 1500);
  expect(host.bag.getCount('NUGGET')).toBe(1);
});

it('reaches Celadon Gramps and Route 12 TM16 landing squares', async () => {
  await world('CeladonCity', 24, 21, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  await steps('U4L2');
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()])
    .toEqual([['CeladonCity', 22, 17], 0, 'overworld', null, 'none']);
  host.player.direction = 'up';
  until(() => hasFlag('GOT_TM41'), pressA, 1500);
  until(() => host.state === 'overworld' && getActiveScript() === null, pressA, 1500);
  expect(host.bag.getCount('TM41')).toBe(1);

  await world('Route12', 10, 36, [mon()]);
  pinOverworldRandom(255);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  await steps('R4');
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()])
    .toEqual([['Route12', 14, 36], 0, 'overworld', null, 'none']);
  host.player.direction = 'up';
  until(() => host.bag.getCount('TM16') === 1, pressA, 1500);
  until(() => host.state === 'overworld' && getActiveScript() === null, pressA, 1500);
});

it('reaches Vermilion hidden MAX ETHER and Route 10 Power Plant approach', async () => {
  await world('VermilionCity', 11, 8, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  const vermilionTrace: unknown[] = [at()];
  for (const direction of ['right', 'right', 'down', 'down', 'down'] as const) {
    await step(direction); vermilionTrace.push(at());
  }
  expect([at(), getWalkBikeSurfState(), host.state], JSON.stringify(vermilionTrace))
    .toEqual([['VermilionCity', 13, 11], 2, 'overworld']);
  host.player.direction = 'right';
  until(() => hasFlag('HIDDEN_ITEM_VERMILION_CITY_MAX_ETHER'), pressA, 1500);
  until(() => host.state === 'overworld' && getActiveScript() === null, pressA, 1500);
  expect(host.bag.getCount('MAX_ETHER')).toBe(1);

  await world('Route10', 16, 4, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  const trace: unknown[] = [at()];
  for (let i = 0; i < 41; i++) { await step('down'); trace.push(at()); }
  await step('left'); trace.push(at());
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()], JSON.stringify(trace))
    .toEqual([['Route10', 15, 45], 0, 'overworld', null, 'none']);
});

it('finds Route 4 lower water cliff without changing the collision rule', async () => {
  await world('CeruleanCity', 0, 15, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  const before = at();
  await step('left');
  expect([at(), getWalkBikeSurfState(), host.state, getActiveScript(), joyIgnore()], JSON.stringify({ before, after: at() }))
    .toEqual([['Route4', 89, 7], 2, 'overworld', null, 'none']);
  const trace: unknown[] = [at()];
  for (let i = 0; i < 26 && host.state === 'overworld'; i++) {
    const x = host.player.mapStepX;
    await step('left'); trace.push(at());
    if (host.player.mapStepX === x) break;
  }
  expect([at(), getWalkBikeSurfState(), host.gameMap.getTileAt(160, 15), host.gameMap.isWalkable(160, 14)], JSON.stringify(trace))
    .toEqual([['Route4', 81, 7], 2, 0x3a, false]);
});

it('reaches Route 4 LASS by landing on Cerulean shore and entering its upper strip', async () => {
  await world('CeruleanCity', 0, 14, [mon(25, 100)]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Route path is under test.
  pinOverworldRandom(255);
  const trace: unknown[] = [at()];
  for (const direction of ['up', 'up', 'left'] as const) { await step(direction); trace.push(at()); }
  expect([at(), getWalkBikeSurfState()], JSON.stringify(trace)).toEqual([['Route4', 89, 4], 0]);
  for (let i = 0; i < 17; i++) { await step('left'); trace.push(at()); }
  await step('up'); trace.push(at());
  for (let i = 0; i < 10 && host.state === 'overworld'; i++) { await step('left'); trace.push(at()); }
  expect(host.state, JSON.stringify(trace)).not.toBe('overworld');
  expect(host.gameMap.mapData?.name).toBe('Route4');
});

it('lands from Cerulean water and hears the cave guard', async () => {
  await world('CeruleanCity', 6, 13, [mon()]);
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Landing path is under test.
  await steps('LU');
  expect([at(), getWalkBikeSurfState()]).toEqual([['CeruleanCity', 5, 12], 0]);
  host.player.direction = 'left';
  until(() => host.textBox.active && host.textBox.saveScreen().buffer.join('').includes('CERULEAN'), pressA, 300);
  expect(host.textBox.saveScreen().buffer.join('')).toContain('CERULEAN');
});

it('cannot bypass the departed-ship sailor from the water beside the pier', async () => {
  for (const [x, direction] of [[15, 'right'], [22, 'left']] as const) {
    const y = 30;
    await world('VermilionCity', x, y, [mon()]);
    expect(host.gameMap.getTileAt(2 * x, 2 * y + 1)).toBe(0x14);
    setFlag('SS_ANNE_LEFT');
    host.ow.curMapLoaded2 = false; // Stage an already-loaded waterfront after departure.
    setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite(); // Pier water collision is under test.
    const before = at();
    await step(direction);
    expect(at()).toEqual(before);
    expect([host.gameMap.getTileAt(30, 63), host.gameMap.getTileAt(44, 63)]).toEqual([0x3a, 0x3a]);
    resetMainBattleRig();
  }
  await world('VermilionCity', 18, 30, [mon()]);
  setFlag('SS_ANNE_LEFT'); host.ow.curMapLoaded2 = false; host.player.direction = 'right';
  until(() => host.state === 'script', pressA, 300);
  expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'VermilionCitySailor1Text.ShipSetSailText' });
});

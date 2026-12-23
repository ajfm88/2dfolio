import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } });
});
import { getLastBattleResult, wasLastBattleWon } from './script';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from './events';
import * as input from './input';
import { setLastBattleResult } from './script/script_controller';
import * as sprites from './overworld/sprites';
import * as audio from './audio';
import { setBattleAndStartSavedMenuItem, setBagSavedMenuItem } from './list_state';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { runMapScript, updateOverworld } from './overworld/overworld_controller';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world, mon, row, frameNow } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';
import { hideObject, isObjectHidden, showObject, TOGGLE } from './overworld/toggleable_objects';

const ROUTE16_FIGHT = 'EVENT_FIGHT_ROUTE16_SNORLAX';
const ROUTE16_BEAT = 'EVENT_BEAT_ROUTE16_SNORLAX';
const pulse = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';

const saveValues = new Map<string, string>();
beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  setFlag('BATTLED_RIVAL_IN_OAKS_LAB');
  showObject(TOGGLE.ROUTE_16_SNORLAX);
  saveValues.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saveValues.get(key) ?? null,
    setItem: (key: string, value: string) => { saveValues.set(key, value); },
    removeItem: (key: string) => { saveValues.delete(key); },
  });
});
afterEach(() => { unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

async function openSnorlaxBattle(party: ReturnType<typeof mon>[], items: { id: string; count: number }[] = []) {
  await world('Route16', 27, 10, party);
  host.bag.items = items;
  setBattleAndStartSavedMenuItem(0);
  setBagSavedMenuItem(0);
  setFlag(ROUTE16_FIGHT);
  until(() => host.state === 'battle', pulse, 12000);
  const session = host.session;
  if (!session) throw new Error('Route 16 Snorlax battle did not start');
  return session;
}

function tap(button: 'a' | 'b' | 'right' | 'left' | 'up' | 'down'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  tick(); tick(); tick();
}

function useFieldFluteFromStart(): void {
  host.bag.items = [{ id: 'POKE_FLUTE', count: 1 }];
  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let i = 0; i < 23; i++) tick();
  tap('a');
  for (let i = 0; i < 16; i++) tick();
  tap('a');
  for (let i = 0; i < 3; i++) tick();
  tap('a');
  expect(host.state).toBe('item_menu');
}

function waitForText(contains: string, limit = 3000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (!host.textBox.active) {
      if (host.state === 'item_menu') tap('a');
      else tick();
      continue;
    }
    if (host.textBox.isWaitingForInput) {
      tick(); tick(); tick();
      if (text().toLowerCase().includes(contains.toLowerCase())) return;
      tap('a');
    } else tick();
  }
  throw new Error(`text did not show ${contains}; state=${host.state}; active=${host.textBox.active}; text=${text()}`);
}

function finishTextAndMenu(): void {
  for (let frame = 0; frame < 5000 && (host.state !== 'overworld' || host.textBox.active); frame++) {
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      tick(); tick(); tick(); tap('a');
    } else tick();
  }
  expect(host.state).toBe('overworld');
  expect(host.textBox.active).toBe(false);
}

function finishBattleText(flag = ROUTE16_BEAT): void {
  until(() => hasFlag(flag) && host.state === 'overworld', pulse, 30000);
}

async function continueSavedGame(): Promise<void> {
  host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
}

it('loads Route 16 wild grass at its extracted rate through the main encounter loop', async () => {
  await world('Route16', 30, 2, [mon(25, 35)]);
  expect(host.gameMap.mapData?.name).toBe('Route16');
  expect(host.gameMap.isGrassTile(60, 4)).toBe(true);
  pinOverworldRandom(0);
  host.ow.encounterCooldown = 0;
  until(() => host.state === 'battle', () => ['right'], 5000);
  expect(host.session?.state.wEnemyMonLevel).toBeGreaterThan(0);
  expect(host.session?.state.wEnemyMonSpecies).not.toBe(0);
});

it('engages a staged west-side Route 16 Biker through main map-script dispatch', async () => {
  await world('Route16', 16, 12, [mon(25, 35)]);
  until(() => host.state === 'battle', pulse, 12000);
  expect(getMapScript('Route16')).toBe(2); // Biker 1 reached from the staged west side.
  expect(host.session).not.toBeNull();
});

it('loads the extracted Route 16 gate door destination at its paired landing warp', async () => {
  await world('Route16', 24, 11, []);
  const gateDoor = host.gameMap.mapData?.warps.find(warp => warp.x === 24 && warp.y === 11);
  expect(gateDoor).toMatchObject({ destMap: 'Route16Gate1F', destWarpId: 2 });
  if (!gateDoor) throw new Error('Route16 gate door warp is missing');
  await host.handleWarpLoad(gateDoor.destMap, gateDoor.destWarpId);
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route16Gate1F', 7, 8]);
  expect(host.state).toBe('overworld');
});

it('the live flute plays before FIGHT, wakes and hides level-30 Snorlax, wins, and survives Continue', async () => {
  await world('Route16', 27, 10, [mon(150, 100)]);
  const strong = host.playerParty[0]!;
  strong.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  const update = vi.spyOn(sprites, 'updateSprites');
  let fluteActive = false;
  const stop = vi.spyOn(audio, 'stopAllMusic');
  const flute = vi.spyOn(audio, 'playMusicSfx').mockImplementation(() => { fluteActive = true; return Promise.resolve(); });
  const channel = vi.spyOn(audio, 'isAudioChannelActive').mockImplementation(ch => ch === 3 && fluteActive);
  const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
  useFieldFluteFromStart();
  waitForText('played the');
  expect(text().toLowerCase()).toContain('poké flute');
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);
  expect(stop).not.toHaveBeenCalled();
  tick(['a']);
  expect(stop).toHaveBeenCalledOnce();
  expect(flute).toHaveBeenCalledExactlyOnceWith('pokeflute');
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false); // SetEvent follows PrintText and the tune.
  fluteActive = false;
  finishTextAndMenu();
  expect(channel).toHaveBeenCalledWith(3);
  expect(defaultMusic).toHaveBeenCalledOnce();
  expect(hasFlag(ROUTE16_FIGHT)).toBe(true);

  const wakePrint = vi.spyOn(host.textBox, 'print');
  until(() => host.state === 'battle', pulse, 12000);
  expect(wakePrint.mock.calls.some(([request]) => 'program' in request && request.program === 'Route16SnorlaxWokeUpText')).toBe(true);
  expect(host.session?.state.wEnemyMonLevel).toBe(30);
  expect(isObjectHidden('Route16', 7)).toBe(true);
  expect(update.mock.calls.some(([npcs]) => npcs.some(npc => npc.data.id === 'snorlax' && npc.hidden))).toBe(true);
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);

  until(() => host.state !== 'battle', pulse, 30000);
  expect(getLastBattleResult()).toBe(0);
  expect(wasLastBattleWon()).toBe(true);
  waitForText('returned to the mountains');
  finishBattleText();
  expect(wakePrint.mock.calls.some(([request]) => 'program' in request && request.program === 'Route16SnorlaxReturnedToMountainsText')).toBe(true);
  // Claude's close-out: the wake script's expand and the state-3 map script must not both print it.
  expect(wakePrint.mock.calls.filter(([request]) => 'program' in request && request.program === 'Route16SnorlaxReturnedToMountainsText')).toHaveLength(1);
  expect(hasFlag(ROUTE16_BEAT)).toBe(true);
  expect(isObjectHidden('Route16', 7)).toBe(true);
  expect(getMapScript('Route16')).toBe(0);

  await continueSavedGame();
  expect([host.gameMap.mapData?.name, hasFlag(ROUTE16_BEAT), isObjectHidden('Route16', 7)])
    .toEqual(['Route16', true, true]);
  until(() => host.player.mapStepX === 26, () => ['left'], 2000);
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY, host.state])
    .toEqual(['Route16', 26, 10, 'overworld']);
});

it('Route 16 post-battle text follows the raw result byte used by RUN and capture', async () => {
  await world('Route16', 27, 10, []);
  for (const result of [0, 1, 2]) {
    setLastBattleResult(result);
    expect(getLastBattleResult()).toBe(result);
  }
  setMapScript('Route16', 3);
  setLastBattleResult(0);
  const won = runMapScript(host.overworldDeps(), host.ow, true);
  expect(won?.type).toBe('script');
  if (won?.type !== 'script') throw new Error('winning post-battle route script missing');
  expect(won.commands).toContainEqual({ type: 'printText', program: 'Route16SnorlaxReturnedToMountainsText' });

  setMapScript('Route16', 3);
  setLastBattleResult(2); // core.asm TryRunningFromBattle and returnAfterCapturingMon both write 2.
  const noText = runMapScript(host.overworldDeps(), host.ow, true);
  expect(noText?.type).toBe('script');
  if (noText?.type !== 'script') throw new Error('post-battle route script missing');
  expect(noText.commands).not.toContainEqual({ type: 'printText', program: 'Route16SnorlaxReturnedToMountainsText' });
  expect(noText.commands).toContainEqual({ type: 'setFlag', flag: ROUTE16_BEAT });
});

it('a catch skips the returned text, keeps SNORLAX, and sets BEAT', async () => {
  const catchSession = await openSnorlaxBattle([mon(25, 30)], [{ id: 'MASTER_BALL', count: 1 }]);
  const catchPrint = vi.spyOn(host.textBox, 'print');
  until(() => host.state !== 'battle', () => {
    if (frameNow() % 4) return [];
    if (catchSession.foreground === 'pokedex' || row(8).includes('YES')) return ['b'];
    if (row(14).includes('FIGHT') && !catchSession.video.textBox.active)
      return row(16).includes('▶') ? ['a'] : ['down'];
    return ['a'];
  }, 20000);
  expect(catchSession.state.wBattleResult).toBe(2);
  expect(getLastBattleResult()).toBe(2);
  finishBattleText();
  expect(host.playerParty.some(pokemon => pokemon.species.id === 143) || host.boxes.some(box => box.some(mon => mon.speciesName === 'SNORLAX'))).toBe(true);
  expect(catchPrint.mock.calls.some(([request]) => 'program' in request && request.program === 'Route16SnorlaxReturnedToMountainsText')).toBe(false);
  expect(hasFlag(ROUTE16_BEAT)).toBe(true);
  await continueSavedGame();
  expect([host.gameMap.mapData?.name, hasFlag(ROUTE16_BEAT), isObjectHidden('Route16', 7)]).toEqual(['Route16', true, true]);
});

it('a live successful RUN shares wBattleResult 2 with capture and still sets BEAT', async () => {
  const session = await openSnorlaxBattle([mon(25, 100)]);
  until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pulse, 10000);
  tap('left'); tap('up'); tap('down'); tap('right'); tap('a');
  until(() => host.state !== 'battle', pulse, 30000);
  expect(session.state.wBattleResult).toBe(2);
  expect(getLastBattleResult()).toBe(2);
  expect(wasLastBattleWon()).toBe(false);
  finishBattleText();
  expect(host.textBox.active).toBe(false); // Route16.asm skips returned text for raw result 2.
  expect([hasFlag(ROUTE16_BEAT), isObjectHidden('Route16', 7), getMapScript('Route16')]).toEqual([true, true, 0]);
  await continueSavedGame();
  expect([host.gameMap.mapData?.name, hasFlag(ROUTE16_BEAT), isObjectHidden('Route16', 7)]).toEqual(['Route16', true, true]);
});

it('a live loss blacks out to the last Center and the flute starts a second battle with Snorlax still hidden', async () => {
  const blackoutHost = host as typeof host & { lastBlackoutWarp: { destMap: string; destWarpId: number } };
  blackoutHost.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 5 };
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  const weak = mon(25, 1); weak.currentHp = 1;
  const session = await openSnorlaxBattle([weak]);
  until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pulse, 10000);
  tap('a'); // FIGHT
  tap('a'); // TACKLE
  until(() => host.state !== 'battle', pulse, 30000);
  for (let frame = 0; frame < 3000 && host.state !== 'overworld'; frame++) {
    tick(pulse()); await Promise.resolve();
  }
  expect([host.gameMap.mapData?.name, host.state, blackoutHost.lastBlackoutWarp, getLastBattleResult(),
    hasFlag(ROUTE16_BEAT), hasFlag(ROUTE16_FIGHT), isObjectHidden('Route16', 7), getMapScript('Route16'), joyIgnore()])
    .toEqual(['CeladonCity', 'overworld', { destMap: 'CeladonCity', destWarpId: 5 }, 0, false, false, true, 0, 'none']);

  await world('Route16', 27, 10, []);
  await continueSavedGame();
  expect([host.gameMap.mapData?.name, hasFlag(ROUTE16_BEAT), hasFlag(ROUTE16_FIGHT), isObjectHidden('Route16', 7)])
    .toEqual(['Route16', false, false, true]);
  useFieldFluteFromStart();
  waitForText('played the');
  finishTextAndMenu();
  until(() => host.state === 'battle', pulse, 12000);
  expect([host.session?.state.wEnemyMonLevel, isObjectHidden('Route16', 7), hasFlag(ROUTE16_BEAT)])
    .toEqual([30, true, false]);
});

it('a lost Snorlax battle resets the map script, keeps BEAT clear, and leaves the hidden toggle', async () => {
  await world('Route16', 27, 10, []);
  setMapScript('Route16', 3);
  hideObject(TOGGLE.ROUTE_16_SNORLAX);
  setLastBattleResult(0); // main.ts applies black_out.asm:6's result-byte reset.
  setJoyIgnore('all');
  const action = runMapScript(host.overworldDeps(), host.ow, true, true);
  expect(action).toBeNull();
  expect(getLastBattleResult()).toBe(0);
  expect(hasFlag(ROUTE16_BEAT)).toBe(false);
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);
  expect(isObjectHidden('Route16', 7)).toBe(true);
  expect(getMapScript('Route16')).toBe(0);
  expect(joyIgnore()).toBe('none');
});

it.each([
  ['an unlisted square', 28, 10, false],
  ['a beaten Snorlax square', 27, 10, true],
] as const)('the flute has no effect on %s', async (_case, x, y, beaten) => {
  await world('Route16', x, y, []);
  if (beaten) setFlag(ROUTE16_BEAT);
  const flute = vi.spyOn(audio, 'playMusicSfx');
  useFieldFluteFromStart();
  waitForText('catchy tune');
  expect(text().toLowerCase()).toContain("now, that's a catchy tune!");
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);
  expect(flute).not.toHaveBeenCalled();
  finishTextAndMenu();
  expect(host.bag.items).toEqual([{ id: 'POKE_FLUTE', count: 1 }]);
});

it('Route16DefaultScript resets FIGHT on the clear path and its visible Snorlax blocks movement', async () => {
  await world('Route16', 27, 10, []);
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);
  host.player.direction = 'left';
  const snorlaxNpc = host.overworldDeps().npcs.find(npc => npc.data.id === 'snorlax');
  expect({ hidden: snorlaxNpc?.hidden, toggleHidden: isObjectHidden('Route16', 7), facing: host.player.getFacingTile(), npcTile: [snorlaxNpc?.tileX, snorlaxNpc?.tileY] })
    .toEqual({ hidden: false, toggleHidden: false, facing: { tx: 52, ty: 20 }, npcTile: [52, 20] });
  expect(snorlaxNpc?.data.textId).toBe(7);
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 10]);
  const pressA = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a');
  const talk = updateOverworld(host.overworldDeps(), host.ow);
  pressA.mockRestore();
  expect(talk).toMatchObject({ type: 'textbox', program: 'Route16SnorlaxText' });
  until(() => host.state === 'overworld' && !host.textBox.active, pulse, 4000);
  for (let i = 0; i < 100; i++) { tick(['left']); }
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 10]);

  clearFlag(ROUTE16_BEAT);
  const noFight = runMapScript(host.overworldDeps(), host.ow, true);
  expect(noFight).toBeNull();
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);

  setFlag(ROUTE16_FIGHT);
  const wake = runMapScript(host.overworldDeps(), host.ow, true);
  expect(wake?.type).toBe('script');
  expect(hasFlag(ROUTE16_FIGHT)).toBe(false);
  if (wake?.type !== 'script') throw new Error('FIGHT did not produce the Snorlax script');
  expect(wake.commands).toContainEqual({ type: 'printText', program: 'Route16SnorlaxWokeUpText' });
  expect(wake.commands).toContainEqual({ type: 'hideObject', toggle: TOGGLE.ROUTE_16_SNORLAX });
  expect(wake.commands.filter(command => command.type === 'updateSprites')).toHaveLength(2);
  expect(wake.commands).toContainEqual({ type: 'startWildBattle', species: 'SNORLAX', level: 30 });

  setFlag(ROUTE16_BEAT);
  setFlag(ROUTE16_FIGHT);
  // The beat branch returns to trainers before the default script reads or clears FIGHT.
  const beaten = runMapScript(host.overworldDeps(), host.ow, true);
  expect(beaten).toBeNull();
  expect(hasFlag(ROUTE16_FIGHT)).toBe(true);
});

// Claude's close-out (note 346 §8): Grok's lows 1, 2 and 4.
it('Route16SnorlaxPostBattleScript holds Delay3 between SetEvent BEAT and the default script', async () => {
  await world('Route16', 27, 10, []);
  setMapScript('Route16', 3);
  setLastBattleResult(2); // no text, so the frames between BEAT and the script byte are only Delay3
  const action = runMapScript(host.overworldDeps(), host.ow, true);
  if (action?.type !== 'script') throw new Error('post-battle route script missing');
  host.startScript(action.commands);
  let beatFrame = -1;
  let defaultFrame = -1;
  for (let frame = 0; frame < 60 && defaultFrame < 0; frame++) {
    tick();
    if (beatFrame < 0 && hasFlag(ROUTE16_BEAT)) beatFrame = frame;
    if (getMapScript('Route16') === 0) defaultFrame = frame;
  }
  expect(beatFrame).toBeGreaterThanOrEqual(0);
  // The script engine takes one tick from setFlag to the next command (1 with the wait removed); Delay3 adds 3.
  expect(defaultFrame - beatFrame).toBe(4);
});

it('Route 16 grass uses rate 25 and the extracted slot 0 (SPEAROW L22)', async () => {
  // wild_encounters.asm: hRandomAdd < rate encounters. 25 must not, 24 must.
  await world('Route16', 30, 2, [mon(25, 35)]);
  expect(host.gameMap.isGrassTile(60, 4)).toBe(true);
  pinOverworldRandom(25);
  host.ow.encounterCooldown = 0;
  for (let frame = 0; frame < 400; frame++) tick([frame % 64 < 32 ? 'right' : 'left']);
  expect(host.state).toBe('overworld');
  await world('Route16', 30, 2, [mon(25, 35)]);
  pinOverworldRandom(24); // hRandomSub 24 < slot 0's threshold 51
  host.ow.encounterCooldown = 0;
  until(() => host.state === 'battle', () => ['right'], 5000);
  expect(host.session?.state.wEnemyMonSpecies).toBe(0x05); // SPEAROW (pokemon_constants.asm)
  expect(host.session?.state.wEnemyMonLevel).toBe(22);
});

it('Route 16 signs 8 and 9 print their texts when faced', async () => {
  for (const [x, y, sign, expected] of [[27, 10, 8, 'cycling road'], [5, 16, 9, 'route 16 celadon city -']] as const) {
    await world('Route16', x, y, []);
    host.player.direction = 'down';
    expect(host.state, `sign ${sign}`).toBe('overworld');
    for (let frame = 0; frame < 30 && !host.textBox.active; frame++) tick(frame < 4 ? ['a'] : []);
    expect([host.state, host.textBox.active]).toEqual(['textbox', true]);
    for (let frame = 0; frame < 300 && !text().toLowerCase().includes(expected); frame++) tick();
    expect(text().toLowerCase()).toContain(expected);
    finishTextAndMenu();
  }
});

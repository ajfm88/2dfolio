vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { clearFlag, hasFlag, resetMiscFlags, restoreStatusFlags1, setStrengthActive,
  hasPushedBoulder, hasTriedPushingBoulder, isBoulderDustActive, isStrengthActive, setFlag } from '../events';
import { getAllItemIds } from '../items';
import { joyHeldAtRead, PAD, readJoypad, setKey } from '../input';
import { setJoyIgnore } from '../input/joy_ignore';
import { setBattleAndStartSavedMenuItem } from '../list_state';
import { loadFieldMoveData } from '../menus/field_move_data';
import { tryPushingBoulder } from '../overworld/boulder';
import { getActiveScript } from '../script/script_controller';
import { disablePikachuFollowing, enablePikachuFollowing } from '../pikachu/pikachu_following';
import { frameNow, host, output, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { step, steps } from '../test/route7_route8_test_helpers';
import { isObjectHidden, isToggledOff, TOGGLE } from '../overworld/toggleable_objects';

const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const currentCommand = (): string | undefined => {
  const script = getActiveScript();
  return script?.commands[script.index]?.type;
};
const printPrograms = (spy: ReturnType<typeof vi.spyOn>): string[] => spy.mock.calls.flatMap((args: unknown[]) => {
  const source = args[0];
  return source && typeof source === 'object' && 'program' in source && typeof source.program === 'string'
    ? [source.program] : [];
});
function captureTextSounds(): string[] {
  const played: string[] = [];
  const owner = Reflect.get(host.textBox, 'host') as { sound?: { play(name: string): void; finished(): boolean; beep(): void } };
  owner.sound = { play: name => { played.push(name); }, finished: () => true, beep() {} };
  return played;
}

function pulse(button: 'a' | 'b' | 'down'): void {
  while (frameNow() % 4 !== 0) tick();
  for (let frame = 0; frame < 8; frame++) tick([button]);
  for (let frame = 0; frame < 4; frame++) tick();
}

function waitFor(predicate: () => boolean, label: string, limit = 2500): void {
  for (let frame = 0; frame < limit; frame++) {
    if (predicate()) return;
    tick();
  }
  throw new Error(`${label}; map=${host.gameMap.mapData?.name}; at=${host.player.mapStepX},${host.player.mapStepY}; state=${host.state}; command=${currentCommand()}; text=${text()}`);
}

function waitForProgram(spy: ReturnType<typeof vi.spyOn>, program: string): void {
  waitFor(() => printPrograms(spy).includes(program), `${program} did not print; calls=${printPrograms(spy).join(',')}`);
}

function advanceUntilProgram(spy: ReturnType<typeof vi.spyOn>, program: string): void {
  for (let frame = 0; frame < 2500 && !printPrograms(spy).includes(program); frame++) {
    if (host.textBox.isWaitingForInput) pulse('a');
    else tick();
  }
  waitForProgram(spy, program);
}

function waitForPrompt(): void {
  waitFor(() => host.textBox.isWaitingForInput, 'text prompt did not appear');
}

function finishPrompt(button: 'a' | 'b' = 'a'): void {
  waitForPrompt();
  for (let attempt = 0; attempt < 16 && host.textBox.isWaitingForInput; attempt++) pulse(button);
}

function finishDialogue(): void {
  waitFor(() => host.state === 'overworld' && !host.textBox.active && !getActiveScript(), 'dialogue did not close');
}

function finishAllDialogue(): void {
  for (let frame = 0; frame < 2500; frame++) {
    if (host.state === 'overworld' && !host.textBox.active && !getActiveScript()) return;
    if (host.textBox.isWaitingForInput) pulse('a');
    else tick();
  }
  throw new Error(`dialogue did not close; text=${text()}`);
}

function talkToWarden(): void {
  host.player.setTilePosition(4, 8); // step (2,4), facing the Warden at (2,3).
  host.player.direction = 'up';
  for (let frame = 0; frame < 30; frame++) {
    tick(['a']);
    if (getActiveScript()) break;
  }
  tick();
  if (!getActiveScript()) throw new Error(`Warden interaction did not start at ${host.player.mapStepX},${host.player.mapStepY}`);
}

function interact(): void {
  for (let frame = 0; frame < 32; frame++) {
    tick(['a']);
    if (getActiveScript() || host.textBox.active) break;
  }
  tick();
  if (!getActiveScript() && !host.textBox.active) throw new Error('A interaction did not start');
}

function chooseGibberish(answer: 'yes' | 'no' | 'b'): void {
  waitFor(() => currentCommand() === 'yesNoChoice' || host.textBox.isWaitingForInput, 'Warden gibberish text did not reach a prompt');
  for (let page = 0; page < 8 && currentCommand() !== 'yesNoChoice'; page++) {
    pulse('a');
    waitFor(() => currentCommand() === 'yesNoChoice' || host.textBox.isWaitingForInput, 'Warden gibberish choice did not open');
  }
  waitFor(() => currentCommand() === 'yesNoChoice', 'Warden gibberish choice did not open');
  if (answer === 'no') pulse('down');
  if (answer === 'b') pulse('b');
  else pulse('a');
}

function getBoulder() {
  const boulder = host.overworldDeps().npcs.find(npc => npc.data.id === 'boulder');
  if (!boulder) throw new Error('WardensHouse boulder is missing');
  return boulder;
}

function waitForBoulderDust(button: 'right' | 'up' = 'right', limit = 240): number {
  const started = frameNow();
  for (let frame = 0; frame < limit && host.state !== 'boulder_dust'; frame++) tick([button]);
  if (host.state !== 'boulder_dust') throw new Error(`boulder dust did not start; state=${host.state}; at=${host.player.mapStepX},${host.player.mapStepY}`);
  return frameNow() - started;
}

beforeAll(async () => { await Promise.all([loadMainBattleRig(), loadFieldMoveData()]); });
beforeEach(() => {
  resetMainBattleRig();
  delete (Reflect.get(host.textBox, 'host') as { sound?: unknown }).sound;
  restoreStatusFlags1(0); resetMiscFlags(); setJoyIgnore('none');
  setStrengthActive(false);
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  });
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

it('runs the Warden gibberish YES, NO and B branches through live text and choice input', async () => {
  await world('WardensHouse', 2, 4, [mon()]);
  const print = vi.spyOn(host.textBox, 'print');

  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenGibberish1Text');
  chooseGibberish('yes');
  waitForProgram(print, 'WardensHouseWardenGibberish2Text');
  finishPrompt(); finishDialogue();
  expect([hasFlag('GAVE_GOLD_TEETH'), hasFlag('GOT_HM04')]).toEqual([false, false]);

  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenGibberish1Text');
  chooseGibberish('no');
  waitForProgram(print, 'WardensHouseWardenGibberish3Text');
  finishPrompt(); finishDialogue();

  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenGibberish1Text');
  chooseGibberish('b');
  waitForProgram(print, 'WardensHouseWardenGibberish3Text');
  finishPrompt(); finishDialogue();
  expect(host.bag.getCount('HM04')).toBe(0);
});

it('prints both GOLD TEETH halves with the jingle, removes the item, grants HM04, saves the intermediate flag, retries, and explains later', async () => {
  await world('WardensHouse', 2, 4, [mon()]);
  expect(host.bag.add('GOLD_TEETH')).toBe(true);
  const print = vi.spyOn(host.textBox, 'print');
  const sound = captureTextSounds();

  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenGaveTheGoldTeethText');
  waitForPrompt();
  expect(text()).toContain('GOLD TEETH');
  expect(host.bag.getCount('GOLD_TEETH')).toBe(1); // RemoveItem follows the full two-part print.
  expect(hasFlag('GAVE_GOLD_TEETH')).toBe(false);
  pulse('a');
  waitForPrompt();
  expect(text()).toContain('WARDEN');
  expect(sound.filter(name => name === 'get_item1')).toHaveLength(1);
  pulse('a');
  waitForPrompt();
  expect(text().toLowerCase()).toContain('popped');
  finishPrompt();
  waitForProgram(print, 'WardensHouseWardenThanksText');
  expect([host.bag.getCount('GOLD_TEETH'), hasFlag('GAVE_GOLD_TEETH')]).toEqual([0, true]);
  advanceUntilProgram(print, 'WardensHouseWardenReceivedHM04Text');
  expect(host.bag.getCount('HM04')).toBe(1);
  expect(hasFlag('GOT_HM04')).toBe(false); // The obtained event is after the receipt prompt.
  finishPrompt(); finishDialogue();
  expect(hasFlag('GOT_HM04')).toBe(true);
  expect(sound.filter(name => name === 'get_item1')).toHaveLength(2);

  clearFlag('GOT_HM04');
  print.mockClear();
  host.bag.items = getAllItemIds().filter(id => id !== 'GOLD_TEETH' && id !== 'HM04').slice(0, 20)
    .map(id => ({ id, count: 1 }));
  expect(host.bag.items).toHaveLength(20);
  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenThanksText');
  advanceUntilProgram(print, 'WardensHouseWardenHM04NoRoomText');
  finishPrompt(); finishDialogue();
  expect([hasFlag('GAVE_GOLD_TEETH'), hasFlag('GOT_HM04'), host.bag.getCount('HM04')]).toEqual([true, false, 0]);

  host.writeSave();
  await host.loadSavedGame();
  expect([hasFlag('GAVE_GOLD_TEETH'), hasFlag('GOT_HM04')]).toEqual([true, false]);
  expect(host.bag.items).toHaveLength(20);
  host.bag.removeAt(0, 1);
  print.mockClear();
  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenThanksText');
  advanceUntilProgram(print, 'WardensHouseWardenReceivedHM04Text');
  finishPrompt(); finishDialogue();
  expect([host.bag.getCount('HM04'), hasFlag('GOT_HM04')]).toEqual([1, true]);

  host.bag.removeAt(0, 1);
  expect(host.bag.add('GOLD_TEETH')).toBe(true);
  print.mockClear();
  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenHM04ExplanationText');
  finishAllDialogue();
  expect([host.bag.getCount('GOLD_TEETH'), host.bag.getCount('HM04'), hasFlag('GOT_HM04')]).toEqual([1, 1, true]);
});

it('gates boulder text and pushing on Strength, then traces tried, collision, one square, dust, CUT and a second push', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  const sound = vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  const show = vi.spyOn(host.textBox, 'show');

  host.player.direction = 'right';
  for (let frame = 0; frame < 10; frame++) tick(['right']);
  expect([boulder.mapStepX, boulder.mapStepY]).toEqual([8, 4]);
  host.player.setTilePosition(14, 8); host.player.direction = 'right';
  for (let frame = 0; frame < 16; frame++) tick();
  interact();
  waitFor(() => show.mock.calls.some(([, options]) => options?.program === 'BoulderText'), 'BoulderText did not print');
  finishPrompt(); finishDialogue();
  expect(boulder.mapStepX).toBe(8);

  sound.mockClear();
  setStrengthActive(true);
  const soundTrace: Array<{ frame: number; name: string; held: number; x: number; y: number;
    movementByte2: number; tried: boolean; dust: boolean }> = [];
  sound.mockImplementation(async name => {
    soundTrace.push({ frame: frameNow(), name, held: joyHeldAtRead(),
      x: boulder.mapStepX, y: boulder.mapStepY, movementByte2: boulder.movementByte2,
      tried: hasTriedPushingBoulder(), dust: isBoulderDustActive() });
  });
  let sawTried = false;
  let triedFrame = -1;
  const before = frameNow();
  for (let frame = 0; frame < 240 && host.state !== 'boulder_dust'; frame++) {
    tick(['right']);
    if (!sawTried && hasTriedPushingBoulder()) {
      sawTried = true;
      triedFrame = frameNow();
      expect(joyHeldAtRead() & PAD.right).toBe(PAD.right);
      expect(host.state).not.toBe('boulder_dust');
      expect([boulder.mapStepX, boulder.movementByte2]).toEqual([8, 0x10]);
    }
  }
  expect(sawTried).toBe(true);
  expect(host.state).toBe('boulder_dust');
  const pushFrame = frameNow() - before;
  expect(pushFrame).toBeGreaterThan(0);
  expect([host.player.mapStepX, host.player.mapStepY, boulder.movementByte2]).toEqual([7, 4, 0xff]);
  expect(isBoulderDustActive()).toBe(true);
  const pushCalls = sound.mock.calls.map(([name]) => name);
  expect(soundTrace.map(({ name }) => name)).toEqual(['collision', 'push_boulder']);
  expect(soundTrace.map(({ frame }) => frame)).toEqual([triedFrame, triedFrame + 2]);
  expect(soundTrace.map(({ held, x, y, movementByte2, tried, dust }) =>
    [held & PAD.right, x, y, movementByte2, tried, dust])).toEqual([
    [PAD.right, 8, 4, 0x10, true, false], [PAD.right, 8, 4, 0xff, true, false],
  ]);
  expect(pushCalls.indexOf('collision')).toBeGreaterThanOrEqual(0);
  expect(pushCalls.indexOf('collision')).toBeLessThan(pushCalls.indexOf('push_boulder'));

  const dustStart = frameNow();
  let dustFrames = 0;
  while (host.state === 'boulder_dust' && dustFrames < 36) {
    tick(dustFrames < 8 ? ['up'] : []);
    dustFrames++;
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([7, 4]);
  }
  expect(dustFrames).toBe(32);
  expect(frameNow() - dustStart).toBe(32);
  expect(host.state).toBe('overworld');
  expect([boulder.mapStepX, boulder.mapStepY, boulder.movementByte2]).toEqual([9, 4, 0x10]);
  expect([host.player.mapStepX, host.player.mapStepY, hasPushedBoulder(), isBoulderDustActive()])
    .toEqual([7, 4, true, false]);
  const afterDust = sound.mock.calls.map(([name]) => name);
  expect(afterDust.indexOf('push_boulder')).toBeLessThan(afterDust.indexOf('cut'));
  const cut = soundTrace.find(({ name }) => name === 'cut');
  expect(cut).toMatchObject({ frame: dustStart + 32, x: 9, y: 4, movementByte2: 0x10, tried: false, dust: false });

  await step('right'); // First post-dust input pass is accepted; the player steps up to x=8.
  expect([host.player.mapStepX, boulder.mapStepX]).toEqual([8, 9]);
  const pushesBeforeWall = sound.mock.calls.filter(([name]) => name === 'push_boulder').length;
  for (let frame = 0; frame < 48; frame++) tick(['right']);
  expect([host.state, host.player.mapStepX, boulder.mapStepX, boulder.movementByte2]).toEqual(['overworld', 8, 9, 0x10]);
  expect(sound.mock.calls.filter(([name]) => name === 'push_boulder')).toHaveLength(pushesBeforeWall);
});

it('waits one eligible pass before pushing even when the facing direction was already held', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  host.player.setTilePosition(14, 8);
  for (let frame = 0; frame < 16; frame++) tick();
  host.player.direction = 'right';
  setStrengthActive(true);
  setKey('right', true);
  readJoypad(); // Seed hJoyHeld as it would be at the first TryPushingBoulder call.
  try {
    expect(joyHeldAtRead() & PAD.right).toBe(PAD.right);
    tryPushingBoulder(host.overworldDeps());
    expect([boulder.mapStepX, boulder.movementByte2, hasTriedPushingBoulder(), isBoulderDustActive()])
      .toEqual([8, 0x10, true, false]);
  } finally {
    setKey('right', false);
    readJoypad();
  }
});

it('sets tried on the no-key pass, then pushes on the next held-direction pass in ASM sound order', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  host.player.setTilePosition(14, 8);
  host.player.direction = 'right';
  setStrengthActive(true);
  const sound = vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  setKey('right', false); readJoypad();
  tryPushingBoulder(host.overworldDeps()); // RunMapScript pass 1: no key, just set BIT_TRIED_PUSH_BOULDER.
  expect([boulder.mapStepX, hasTriedPushingBoulder(), sound.mock.calls]).toEqual([8, true, []]);

  setKey('right', true); readJoypad();
  tryPushingBoulder(host.overworldDeps()); // pass 2: collision check, then move and SFX_PUSH_BOULDER.
  expect([boulder.mapStepX, boulder.movementByte2, hasTriedPushingBoulder(), isBoulderDustActive()])
    .toEqual([8, 0xff, true, true]);
  expect(sound.mock.calls.map(([name]) => name)).toEqual(['push_boulder']);
  setKey('right', false); readJoypad();
});

it('stands facing the boulder with no key, then bumps on the first held pass and pushes on the next', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  host.player.direction = 'right';
  setStrengthActive(true);
  const played: Array<[string, number]> = [];
  vi.spyOn(audio, 'playSFX').mockImplementation(async name => { played.push([name, frameNow()]); });
  for (let frame = 0; frame < 40; frame++) tick();
  // The tried bit is set before the joypad check, so standing there is enough. Nothing moves or sounds.
  expect([hasTriedPushingBoulder(), boulder.mapStepX, played]).toEqual([true, 8, []]);
  for (let frame = 0; frame < 8 && played.length < 2; frame++) tick(['right']);
  // RunMapScript precedes Joypad: the first held pass reads the key and bumps; the next pass's hJoyHeld pushes.
  expect(played.map(([name]) => name)).toEqual(['collision', 'push_boulder']);
  expect(played[1]![1] - played[0]![1]).toBe(2);
});

it('draws the dust from main two squares ahead, behind the boulder, and only after the four load frames', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  await host.loadBoulderDustSmoke();
  setStrengthActive(true);
  waitForBoulderDust('right');
  const shot = (): Uint8ClampedArray => { host.renderBoulderDustScene(); return output.pixels.slice(); };
  /** Screen pixels the smoke changes, against the same scene without it. */
  const changed = (before: Uint8ClampedArray, after: Uint8ClampedArray): Array<[number, number]> => {
    const at: Array<[number, number]> = [];
    for (let i = 0; i < before.length; i += 4)
      if ([0, 1, 2].some(c => before[i + c] !== after[i + c])) at.push([i / 4 % 160, Math.floor(i / 4 / 160)]);
    return at;
  };
  const bare = shot();
  for (let frame = 0; frame < 3; frame++) { tick(); expect(changed(bare, shot())).toEqual([]); }
  // Which pixels the boulder covers: draw the scene without it.
  const boulder = getBoulder();
  boulder.hidden = true; const floor = shot(); boulder.hidden = false;
  const covered = new Set(changed(floor, bare).map(String));
  expect(covered.size).toBeGreaterThan(50);

  for (const [frames, step] of [[1, 1], [21, 8]] as const) {
    for (let frame = 0; frame < frames; frame++) tick();
    boulder.hidden = true; const smoke = changed(floor, shot()); boulder.hidden = false;
    // The player's step square is (64,60), so two squares right is x 96, less one pixel a step.
    const xs = smoke.map(([x]) => x), ys = smoke.map(([, y]) => y);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(96 - step);
    expect(Math.max(...xs)).toBeLessThan(112 - step);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(60);
    expect(Math.max(...ys)).toBeLessThan(76);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(12); // both tile rows, so 4 px off fails
    // Behind the boulder: no pixel the boulder covers changes, and some smoke still shows.
    const visible = changed(bare, shot());
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.filter(at => covered.has(String(at)))).toEqual([]);
    expect(smoke.some(at => covered.has(String(at)))).toBe(true);
  }
  while (host.state === 'boulder_dust') tick();
});

it('does not move a sprite whose movement byte 2 is not the boulder value', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  boulder.movementByte2 = 0x01;
  host.player.direction = 'right';
  setStrengthActive(true);
  for (let frame = 0; frame < 40; frame++) tick(['right']);
  expect([host.state, boulder.mapStepX, boulder.movementByte2]).toEqual(['overworld', 8, 0x01]);
});

it('collects the candy after a live push, then leaving resets the boulder but keeps the pickup hidden and clears Strength', async () => {
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  setStrengthActive(true);
  waitForBoulderDust('right');
  while (host.state === 'boulder_dust') tick();
  expect([host.player.mapStepX, boulder.mapStepX]).toEqual([7, 9]);
  await step('right');
  host.player.direction = 'up';
  const print = vi.spyOn(host.textBox, 'print');
  interact();
  waitForProgram(print, 'FoundItemText');
  waitFor(() => host.bag.getCount('RARE_CANDY') === 1, 'Rare Candy did not enter the bag');
  finishDialogue();
  waitFor(() => isObjectHidden('WardensHouse', 2), 'Rare Candy object did not hide');
  expect([isObjectHidden('WardensHouse', 2), isToggledOff(TOGGLE.WARDENS_HOUSE_ITEM)]).toEqual([true, true]);

  await steps('D3L4');
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['WardensHouse', 4, 7]);
  await step('down');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([27, 28]);
  expect(isStrengthActive()).toBe(false);
  await step('up');
  expect(host.gameMap.mapData?.name).toBe('WardensHouse');
  const returnedBoulder = getBoulder();
  expect([returnedBoulder.mapStepX, returnedBoulder.mapStepY, returnedBoulder.movementByte2]).toEqual([8, 4, 0x10]);
  expect([isObjectHidden('WardensHouse', 2), isToggledOff(TOGGLE.WARDENS_HOUSE_ITEM)]).toEqual([true, true]);
});

it('Pikachu is not a blocking map sprite at the destination, and cannot be mistaken for the boulder in front', async () => {
  enablePikachuFollowing();
  await world('WardensHouse', 7, 4, [mon()]);
  const boulder = getBoulder();
  // Pikachu occupies the push destination. CheckForBoulderCollisionWithSprites loops wNumSprites,
  // while the follower lives in slot 15 outside that count.
  host.pikachuFollower.spawn(8 * 16, 4 * 16, 'left'); // spawn() takes the player's position; Pikachu lands at x=9.
  host.pikachuFollower.visible = true;
  disablePikachuFollowing(); // Keep Pikachu on the tested square while preserving the live visible slot.
  expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([9, 4]);
  setStrengthActive(true);
  const sound = vi.spyOn(audio, 'playSFX').mockImplementation(async () => {});
  waitForBoulderDust('right');
  expect(sound.mock.calls.some(([name]) => name === 'push_boulder')).toBe(true);
  while (host.state === 'boulder_dust') tick();
  expect(boulder.mapStepX).toBe(9);

  // Move the ordinary boulder away from the front and put Pikachu directly in front.
  boulder.setSpritePosition1({ x: 9, y: 4 });
  host.player.setTilePosition(14, 8); host.player.direction = 'right';
  host.pikachuFollower.spawn(7 * 16, 4 * 16, 'left'); // Pikachu stands one step in front at x=8.
  host.pikachuFollower.visible = true;
  expect([host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([8, 4]);
  resetMiscFlags();
  const beforePushes = sound.mock.calls.filter(([name]) => name === 'push_boulder').length;
  for (let frame = 0; frame < 24; frame++) tick(['right']);
  expect(sound.mock.calls.filter(([name]) => name === 'push_boulder')).toHaveLength(beforePushes);
  expect(hasTriedPushingBoulder()).toBe(false);
});

it('runs GOLD TEETH through HM04 teaching, STRENGTH, the boulder, candy and the return warp', async () => {
  const machop = mon(66);
  await world('WardensHouse', 2, 4, [machop]);
  host.bag.items = [{ id: 'GOLD_TEETH', count: 1 }];
  const print = vi.spyOn(host.textBox, 'print');
  talkToWarden();
  waitForProgram(print, 'WardensHouseWardenGaveTheGoldTeethText');
  finishAllDialogue();
  expect([host.bag.getCount('GOLD_TEETH'), host.bag.getCount('HM04'), hasFlag('GOT_HM04')]).toEqual([0, 1, true]);

  setBattleAndStartSavedMenuItem(2);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tick(['a']);
  waitFor(() => host.state === 'item_menu', 'ITEM did not open');
  for (let frame = 0; frame < 16; frame++) tick();
  tick(['a']);
  for (let frame = 0; frame < 3; frame++) tick();
  tick(['a']);
  const machine = () => Reflect.get(host.bagMenu, 'machine') as { phase: string } | null;
  for (let frame = 0; frame < 2000 && machine()?.phase !== 'yesno'; frame++) {
    if (host.textBox.isWaitingForInput) pulse('a'); else tick();
  }
  expect(machine()?.phase).toBe('yesno');
  pulse('a');
  for (let frame = 0; frame < 2000 && machine()?.phase !== 'choice'; frame++) {
    if (host.textBox.isWaitingForInput) pulse('a'); else tick();
  }
  expect(machine()?.phase).toBe('choice');
  pulse('a');
  for (let frame = 0; frame < 3000 && (!machop.moves.some(move => move.id === 'STRENGTH') || machine()); frame++) {
    if (host.textBox.isWaitingForInput) pulse('a'); else tick();
    await Promise.resolve();
  }
  expect([machop.moves.some(move => move.id === 'STRENGTH'), host.bag.getCount('HM04')]).toEqual([true, 1]);
  expect(machine()).toBeNull();
  waitFor(() => Reflect.get(host.bagMenu, 'list') !== null, 'bag list did not return after teaching');
  for (let frame = 0; frame < 24; frame++) tick();
  pulse('b');
  waitFor(() => host.state === 'start_menu', 'bag did not return to START');

  setFlag('BADGE_4');
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu();
  for (let frame = 0; frame < 23; frame++) tick();
  tick(['a']);
  waitFor(() => host.state === 'party_menu', 'POKéMON did not open');
  for (let frame = 0; frame < 24; frame++) tick();
  tick(['a']);
  const partyMenu = Reflect.get(host, 'partyMenu');
  waitFor(() => Reflect.get(partyMenu, 'state') === 'submenu', 'Machop field menu did not open');
  for (let frame = 0; frame < 5; frame++) tick();
  tick(['a']);
  const fieldText = Reflect.get(partyMenu, 'openingTextBox') as typeof host.textBox;
  waitFor(() => fieldText.isWaitingForInput, 'CanMoveBouldersText did not prompt');
  pulse('a');
  waitFor(() => host.state === 'field_move_return', 'STRENGTH did not start its common return');
  for (let frame = 0; frame < 500 && host.state !== 'overworld'; frame++) tick();
  expect(isStrengthActive()).toBe(true);

  await steps('R5');
  const boulder = getBoulder();
  waitForBoulderDust('right');
  while (host.state === 'boulder_dust') tick();
  expect([boulder.mapStepX, boulder.movementByte2]).toEqual([9, 0x10]);
  await step('right');
  host.player.direction = 'up';
  interact();
  waitFor(() => host.bag.getCount('RARE_CANDY') === 1, 'Rare Candy was not collected');
  finishDialogue();
  await steps('D3L4');
  await step('down');
  expect(host.gameMap.mapData?.name).toBe('FuchsiaCity');
  await step('up');
  expect([host.gameMap.mapData?.name, getBoulder().mapStepX, isObjectHidden('WardensHouse', 2), isStrengthActive()])
    .toEqual(['WardensHouse', 8, true, false]);
});

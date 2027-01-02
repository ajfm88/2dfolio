vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { GameButton } from './core';
import * as audio from './audio';
import { getMapScript, hasFlag, resetMiscFlags, restoreStatusFlags1, setFlag, setStrengthActive } from './events';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { clearAlwaysOnBike, clearForcedWarp, setWalkBikeSurfState } from './overworld/bicycle';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { getActiveScript } from './script/script_controller';
import { speciesInternalId } from './battle/battle_trainer_party';
import { POKEDEX_ORDER } from './battle/battle_state';
import { WILD_BATTLE } from './battle/battle_state';
import { debugSwitches, frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, row, tick, until, world } from './test/main_battle_rig';
import { ARTICUNO, takeFoughtStandingPokemon } from './story/standing_pokemon';

const live = host as typeof host & { lastBlackoutWarp?: { destMap: string; destWarpId: number }; escapeRopePending: Promise<void> | null; warpTransition: { pending: Promise<void> | null } | null };

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  debugSwitches.noEncounters = true;
  restoreStatusFlags1(0); resetMiscFlags(); setJoyIgnore('none'); setStrengthActive(false);
  clearAlwaysOnBike(); clearForcedWarp(); disablePikachuFollowing();
});
afterEach(() => {
  debugSwitches.noEncounters = false;
  enablePikachuFollowing();
  setWalkBikeSurfState(0);
  host.reset();
  vi.restoreAllMocks();
});

const text = (): string => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const articunoNpc = () => host.overworldDeps().npcs.find(npc => npc.data.objectId === ARTICUNO.object);
const DEX_CRY = POKEDEX_ORDER.indexOf(144) + 1;

/** A Pikachu with SURF (the party's first member) at `level`, the Soul Badge, surfing at (6,2) facing ARTICUNO at (6,1). */
async function standBelowArticuno(level = 100): Promise<void> {
  await world('SeafoamIslandsB4F', 6, 2, [mon(25, level)]);
  host.playerParty[0]!.moves = [{ id: 'THUNDERSHOCK', pp: 30, maxPp: 30 }, { id: 'SURF', pp: 15, maxPp: 15 }];
  setFlag('BADGE_5');
  setWalkBikeSurfState(2); host.player.surfPlayerState = 1; host.player.syncBikeSprite();
  host.player.direction = 'up';
}

/** A held until the box or a script opens (main_seafoam.test.ts's pressA): the joypad reads the held button on a pass. */
function talk(): void {
  for (let frame = 0; frame < 32 && !host.textBox.active && !getActiveScript(); frame++) tick(['a']);
  tick();
}

/** Talks to ARTICUNO and closes the box, so the wild battle starts on the next pass. */
function talkAndClose(): void {
  talk();
  until(() => text().includes('Gyaoo'), () => []);
  until(() => !host.textBox.active, () => frameNow() % 8 < 4 ? ['a'] : [], 3000);
}

/** A wait that yields to the promise chains a transition uses (main_seafoam_current.test.ts's frame). */
async function waitFor(done: () => boolean, press: () => GameButton[] = () => [], limit = 30000): Promise<void> {
  for (let i = 0; i < limit && !done(); i++) {
    tick(press());
    await Promise.resolve(); await Promise.resolve();
    const pending = live.escapeRopePending ?? live.warpTransition?.pending ?? null; // a blackout runs on its ticks alone
    if (pending) await pending;
    await Promise.resolve(); await Promise.resolve();
  }
  if (!done()) throw new Error(`waitFor: not done after ${limit} frames; state ${host.state}, texts ${battleTexts()}`);
}

function battleTexts(): string {
  return (host.session?.textLog ?? []).slice(-6).map(entry => entry.label).join(' > ');
}

/** The battle menu's cursor: FIGHT is the top row's left cell; ITEM and RUN are the bottom row's. */
const cursorOnRun = (): boolean => { const bottom = row(16); return bottom.indexOf('RUN') >= 0 && bottom.indexOf('RUN') - bottom.indexOf('▶') <= 2; };

/** Fights with the first move (A at FIGHT, then A at the move list), or runs (down, right, A on RUN). */
function fightOrRun(run: boolean): GameButton[] {
  if (!run) return ['a'];
  if (cursorOnRun()) return ['a'];
  if (row(14).includes('▶')) return ['down'];
  return ['right'];
}

/** A presses only while a box is open, so nothing talks to ARTICUNO's square again. */
const textPress = (): GameButton[] => host.textBox.active && frameNow() % 8 < 4 ? ['a'] : [];

/** The battle's menu presses: the FIGHT or RUN choice whenever the menu is up, A through the text. ARTICUNO's HP is held
 *  at 1 for a win and at 200 for a loss, so no dice (a freeze, a miss) can turn the result. */
function battlePress(run: boolean, result: 'won' | 'lost' | null = null): () => GameButton[] {
  return () => {
    const state = host.session?.state;
    if (state && result === 'won' && state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
    if (state && result === 'lost' && state.wEnemyMonHP < 200) state.wEnemyMonHP = 200;
    if (frameNow() % 4) return [];
    if (row(14).includes('FIGHT') && !host.textBox.active) return fightOrRun(run);
    return ['a'];
  };
}

it('the talk: the text, the cry and the male trainer music while the box waits; A closes it; the wild battle is ARTICUNO at level 50', async () => {
  const cry = vi.spyOn(audio, 'playCry');
  const music = vi.spyOn(audio, 'playMusic');
  await standBelowArticuno();
  talk();
  until(() => text().includes('Gyaoo'), () => []);
  expect([host.state, host.session], 'the box is open (a script), no battle yet').toEqual(['script', null]);
  until(() => cry.mock.calls.length > 0, () => []);
  expect(cry).toHaveBeenCalledWith(DEX_CRY);
  expect(music).toHaveBeenLastCalledWith('meetmaletrainer');
  expect(host.session, 'no battle while the box waits').toBeNull();
  talkAndClose();
  until(() => host.state === 'battle', () => [], 600);
  expect(host.state).toBe('battle');
  expect([host.session?.state.wIsInBattle, host.session?.state.wCurOpponent, host.session?.state.wCurEnemyLevel])
    .toEqual([WILD_BATTLE, speciesInternalId('ARTICUNO'), ARTICUNO.level]);
});

it('a second A press while the box is open adds no text and no battle', async () => {
  const cry = vi.spyOn(audio, 'playCry');
  await standBelowArticuno();
  talk();
  // A while the box is still printing and sounding: the text and the callback have not run, so nothing extra happens.
  for (let frame = 0; frame < 6; frame++) tick(['a']);
  expect([host.state, host.session, cry.mock.calls.length], 'the box is still printing: no battle, no cry yet').toEqual(['script', null, 0]);
  until(() => text().includes('Gyaoo'), () => []);
  expect(text().split('Gyaoo').length - 1, 'one line of text').toBe(1);
  talkAndClose();
  await waitFor(() => host.state === 'battle', () => [], 600);
  expect([cry.mock.calls.length, host.session?.state.wCurEnemyLevel], 'one cry and one battle').toEqual([1, ARTICUNO.level]);
});

it('ARTICUNO cannot be walked through before the battle: UP from (6,2) does not move the player', async () => {
  await standBelowArticuno();
  for (let i = 0; i < 40; i++) tick(['up']);
  expect([host.state, host.player.mapStepX, host.player.mapStepY]).toEqual(['overworld', 6, 2]);
  expect(hasFlag('EVENT_BEAT_ARTICUNO')).toBe(false);
});

/** Saves here, then takes CONTINUE from the title screen (main_seafoam_current.test.ts's saveAndContinue). */
async function saveAndContinue(): Promise<void> {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
    removeItem: (key: string) => { saved.delete(key); },
  });
  host.writeSave();
  host.reset(); await world('PalletTown', 5, 6, []);
  host.state = 'main_menu';
  const choice = vi.spyOn(host.mainMenu, 'update').mockReturnValue('continue');
  for (let i = 0; i < 400 && !(host.state === 'overworld' && host.fade === 0); i++) {
    tick(); await new Promise(resolve => setTimeout(resolve, 0));
  }
  choice.mockRestore();
}

it('won: the event is set, ARTICUNO is hidden, and it is still gone after a map change and after CONTINUE', async () => {
  expect(hasFlag('EVENT_BEAT_ARTICUNO')).toBe(false);
  await standBelowArticuno();
  talkAndClose();
  await waitFor(() => host.state === 'battle', () => [], 600);
  await waitFor(() => host.state === 'overworld' && !host.textBox.active && getActiveScript() === null && getMapScript('SeafoamIslandsB4F') === 0, battlePress(false, 'won'));
  expect([hasFlag('EVENT_BEAT_ARTICUNO'), articunoNpc()?.hidden, getMapScript('SeafoamIslandsB4F')]).toEqual([true, true, 0]);
  expect(takeFoughtStandingPokemon('SeafoamIslandsB4F'), 'its battle is not remembered').toBeUndefined();
  await world('PalletTown', 5, 6, []);
  await world('SeafoamIslandsB4F', 6, 2, [mon(25, 45)]);
  expect(articunoNpc()?.hidden, 'gone after leaving and coming back').toBe(true);
  await saveAndContinue();
  expect([host.state, hasFlag('EVENT_BEAT_ARTICUNO'), articunoNpc()?.hidden], 'gone after CONTINUE').toEqual(['overworld', true, true]);
});

it('caught with a MASTER BALL: the event is set and ARTICUNO is gone', async () => {
  await standBelowArticuno();
  host.bag.items = [{ id: 'MASTER_BALL', count: 1 }];
  talkAndClose();
  await waitFor(() => host.state === 'battle', () => [], 600);
  const session = host.session!;
  await waitFor(() => session.textLog.some(entry => entry.label === 'ItemUseBallText05'), () => {
    if (frameNow() % 4) return [];
    if (row(14).includes('FIGHT') && !host.textBox.active) return row(16).includes('▶') ? ['a'] : ['down'];
    return ['a'];
  });
  await waitFor(() => host.state !== 'battle', battlePress(false));
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active && getMapScript('SeafoamIslandsB4F') === 0, textPress);
  expect([hasFlag('EVENT_BEAT_ARTICUNO'), articunoNpc()?.hidden, host.bag.items.find(item => item.id === 'MASTER_BALL')]).toEqual([true, true, undefined]);
  expect(host.playerParty.some(member => member.species.name.toUpperCase() === 'ARTICUNO'), 'ARTICUNO is caught into the party').toBe(true);
});

it('run away: the event is set and ARTICUNO is still gone after CONTINUE', async () => {
  await standBelowArticuno();
  talkAndClose();
  await waitFor(() => host.state === 'battle', () => [], 600);
  const session = host.session!;
  await waitFor(() => host.state !== 'battle', battlePress(true));
  expect(session.textLog.some(entry => entry.label === 'GotAwayText'), 'the battle ended by running').toBe(true);
  await waitFor(() => host.state === 'overworld' && getActiveScript() === null && !host.textBox.active && getMapScript('SeafoamIslandsB4F') === 0, textPress);
  expect(hasFlag('EVENT_BEAT_ARTICUNO'), 'the run (a wild escape) ends the same as a win').toBe(true);
  expect(articunoNpc()?.hidden).toBe(true);
  await saveAndContinue();
  expect([host.state, hasFlag('EVENT_BEAT_ARTICUNO'), articunoNpc()?.hidden], 'still gone after CONTINUE').toEqual(['overworld', true, true]);
});

it('lost: ARTICUNO is still there, the event is not set, and the B4F script is 0 when the blackout begins', async () => {
  await standBelowArticuno(45);
  host.playerParty[0]!.currentHp = 1;
  talkAndClose();
  await waitFor(() => host.state === 'battle', () => [], 600);
  await waitFor(() => host.state !== 'battle', battlePress(false, 'lost'));
  // The blackout's map-script pass (battleLost) writes the reset; its fade then runs on ticks, which this test does not wait for.
  await waitFor(() => host.state === 'transition' && getMapScript('SeafoamIslandsB4F') === 0, () => [], 4000);
  expect([hasFlag('EVENT_BEAT_ARTICUNO'), getMapScript('SeafoamIslandsB4F'), joyIgnore(), articunoNpc()?.hidden],
    'the lost result: no event, script 0, input back, still shown').toEqual([false, 0, 'none', false]);
  expect(takeFoughtStandingPokemon('SeafoamIslandsB4F'), 'its battle is not remembered').toBeUndefined();
  host.reset();
  await world('SeafoamIslandsB4F', 6, 2, [mon(25, 45)]);
  expect(articunoNpc()?.hidden, 'still there when the map loads again').toBe(false);
});

/** The frames from the tick the talk's box goes away to the first tick of the battle's entry, and the state on that tick. */
function closeToBattle(): { frames: number; state: string } {
  until(() => !host.textBox.active, () => frameNow() % 8 < 4 ? ['a'] : [], 3000);
  const closed = frameNow();
  until(() => host.state !== 'script' && host.state !== 'textbox' && host.state !== 'overworld', () => [], 60);
  return { frames: frameNow() - closed, state: host.state };
}

it('the battle starts as the box closes, on the same frame as a talked-to trainer\'s (.checkForOpponent follows DisplayTextID)', async () => {
  await world('SeafoamIslandsB4F', 6, 2, [mon(25, 100)]);
  host.player.direction = 'up';
  talk();
  until(() => text().includes('Gyaoo'), () => []);
  const articuno = closeToBattle();
  host.reset();
  // ROUTE3's first trainer, from below.
  await world('Route3', 10, 7, [mon(25, 100)]);
  const trainer = host.overworldDeps().npcs.find(npc => npc.data.trainerClass)!;
  await world('Route3', trainer.mapStepX, trainer.mapStepY + 1, [mon(25, 100)]);
  host.player.direction = 'up';
  for (let frame = 0; frame < 32 && !host.textBox.active; frame++) tick(['a']);
  until(() => host.textBox.isWaitingForInput, () => frameNow() % 8 < 4 ? ['a'] : [], 3000);
  const talked = closeToBattle();
  expect(articuno, 'ARTICUNO against a talked-to trainer').toEqual(talked);
});

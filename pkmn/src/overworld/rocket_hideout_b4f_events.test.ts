import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as audio from '../audio';
import { musicIdentity } from '../audio/sound_ids';
import { getTrainerClass } from '../battle';
import { trainerPictureFile } from '../battle/battle_pictures';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMapScript, hasFlag, setFlag } from '../events';
import { joyHeld } from '../input/input';
import { joyIgnore } from '../input/joy_ignore';
import { getMapMusic } from '../main';
import { getActiveScript, getScriptGbFade } from '../script';
import { TextBox } from '../text';
import { getTextProgramData } from '../text/program_data';
import { EMOTION_BUBBLE_FRAMES, EmotionBubble } from './emotion_bubble';
import type { OverworldAction } from './overworld_controller';
import * as toggles from './toggleable_objects';
import { isObjectHidden, TOGGLE } from './toggleable_objects';
import { chooseBattleTransition } from './battle_transition_choice';
import { spriteDrawOrder } from './sprites';
import { step } from '../test/route7_route8_test_helpers';

const live = host as typeof host & {
  handleOverworldAction(action: OverworldAction): void;
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  defeatedTrainers: Set<string>;
  blackout: unknown;
};

const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => values.clear(),
  };
});

beforeAll(() => loadMainBattleRig());
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); });
afterEach(() => vi.restoreAllMocks());

const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const npc = (id: string) => host.overworldDeps().npcs.find(n => n.data.id === id)!;
const printedPrograms = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.map(c => (c[0] as { program?: string }).program);
const visibleText = () => host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ');
const settled = () => host.state === 'overworld' && !getActiveScript();

async function enterTrigger(x: 24 | 25, party = [mon(25, 100)], staleOnLeft = false) {
  setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2');
  await world('RocketHideoutB4F', x, 15, party);
  // A stale ON_LEFT (left set by an earlier right-side visit) must be reset before the x test (RocketHideoutB4F.asm:87).
  if (staleOnLeft) setFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT');
  expect(host.gameMap.isWalkable(2 * x, 30), `trigger approach ${x},15`).toBe(true);
  await step('up');
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['RocketHideoutB4F', x, 14]);
}

async function waitForTextInput(max = 2000): Promise<void> {
  for (let i = 0; i < max && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
  expect(host.textBox.isWaitingForInput).toBe(true);
}

async function startJessieJamesBattle(x: 24 | 25, party = [mon(25, 100)], staleOnLeft = false) {
  const bubble = vi.spyOn(EmotionBubble.prototype, 'start');
  const music = vi.spyOn(audio, 'playMusic');
  const battleTrack = vi.spyOn(audio.getBattleAudioEngines().banks, 'playMusic');
  const printed = vi.spyOn(TextBox.prototype, 'print');
  await enterTrigger(x, party, staleOnLeft);
  // DisplayTextID starts on the standing pass; setting a different direction makes the text_asm's face-up visible.
  host.player.direction = 'down';
  for (let i = 0; i < 100 && printed.mock.calls.length === 0; i++) { tick(); await Promise.resolve(); }
  expect(printedPrograms(printed)).toContain('_RocketHideoutJessieJamesText1');
  expect(hasFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT')).toBe(x === 25);
  const text11Frame = frameNow();
  for (let i = 0; i < 1000 && !host.textBox.isComplete; i++) { tick(); await Promise.resolve(); }
  const text11 = visibleText();
  expect(text11).toContain('Not another step,');
  expect(text11).toContain('brat!');

  let faceUpFrame = -1;
  const showFrames: number[] = [];
  const shownOrder: string[] = [];
  const movedOrder: string[] = [];
  let lastJamesY = npc('james').mapStepY;
  let lastJessieY = npc('jessie').mapStepY;
  let lastShown = [isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)];
  for (let i = 0; i < 2000 && !host.textBox.isWaitingForInput; i++) {
    tick(); await Promise.resolve();
    if (faceUpFrame < 0 && (host.player.direction as string) === 'up') faceUpFrame = frameNow();
    const currentHidden = [isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)];
    if (currentHidden[0] !== lastShown[0]) { shownOrder.push('james'); showFrames.push(frameNow()); }
    if (currentHidden[1] !== lastShown[1]) { shownOrder.push('jessie'); showFrames.push(frameNow()); }
    lastShown = currentHidden;
    const jamesY = npc('james').mapStepY, jessieY = npc('jessie').mapStepY;
    if (jamesY !== lastJamesY && !movedOrder.includes('james')) movedOrder.push('james');
    if (jessieY !== lastJessieY && !movedOrder.includes('jessie')) movedOrder.push('jessie');
    lastJamesY = jamesY; lastJessieY = jessieY;
  }
  expect(host.textBox.isWaitingForInput).toBe(true); // text 12 waits; text 11 did not.
  expect(faceUpFrame).toBeGreaterThanOrEqual(text11Frame + 10);
  expect(shownOrder).toEqual(['james', 'jessie']);
  // Text 11's text_asm puts the "!" over sprite 0, the player (RocketHideoutB4F.asm:322-324).
  expect(bubble.mock.calls.map(c => c[0])).toEqual(['player']);
  expect(showFrames[0]).toBeGreaterThanOrEqual(text11Frame + 10 + EMOTION_BUBBLE_FRAMES + 20);
  expect(host.textBox.active).toBe(true);
  expect(printedPrograms(printed)).toContain('RocketHideoutB4FText12');
  expect(visibleText()).toContain('How dare you');
  expect(host.state).toBe('script');
  expect([isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)]).toEqual([false, false]);
  expect(movedOrder).toEqual(['james', 'jessie']);

  const expected = x === 24
    ? { james: [25, 14, 'left'], jessie: [24, 13, 'down'] }
    : { james: [25, 13, 'down'], jessie: [24, 14, 'right'] };
  expect([npc('james').mapStepX, npc('james').mapStepY, npc('james').direction]).toEqual(expected.james);
  expect([npc('jessie').mapStepX, npc('jessie').mapStepY, npc('jessie').direction]).toEqual(expected.jessie);

  expect(getTextProgramData().programs._RocketHideoutJessieJamesText2).toEqual([
    { op: 'text', text: "How dare you\nhumiliate us at\nMT.MOON!\fIt's payback time,\nyou brat!<DONE>" },
  ]);
  // The ordinary DisplayTextID owns a real button wait before the battle can begin.
  for (let i = 0; i < 2000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state).toBe('battle');
  expect(music.mock.calls.map(c => c[0])).toContain('meetjessiejames');
  expect(music.mock.calls.map(c => c[0])).not.toContain('meetmaletrainer');
  expect(battleTrack).toHaveBeenCalledWith(musicIdentity('trainerbattle'));
  const rocket = getTrainerClass('ROCKET')!;
  expect(host.session!.state.mem[W_TRAINER_NO]).toBe(0x2b);
  expect(host.session!.state.mem[0xd058]).toBe(rocket.id + 200);
  expect(rocket.parties[42].map(m => [m.species, m.level])).toEqual([
    ['KOFFING', 25], ['MEOWTH', 25], ['EKANS', 25],
  ]);
  expect(trainerPictureFile(rocket.id, 0x2b)).toBe('jessiejames.png');
  expect(rocket.displayName).toBe('ROCKET');
  return { music, printed };
}

async function startGiovanniBattle(x: 24 | 25 | 26, y: 2 | 3, direction: 'up' | 'down' | 'left' | 'right', party = [mon(25, 100)]) {
  const music = vi.spyOn(audio, 'playMusic');
  const battleMusic = vi.spyOn(audio, 'playBattleMusic');
  const battleTrack = vi.spyOn(audio.getBattleAudioEngines().banks, 'playMusic');
  const printed = vi.spyOn(TextBox.prototype, 'print');
  await world('RocketHideoutB4F', x, y, party);
  expect(host.gameMap.isWalkable(2 * x, 2 * y), `Giovanni talk square ${x},${y}`).toBe(true);
  host.player.direction = direction;
  for (let i = 0; i < 1000 && host.state !== 'script'; i++) { tick(['a']); await Promise.resolve(); }
  expect(host.state, JSON.stringify({ position: [host.player.mapStepX, host.player.mapStepY], direction,
    npc: { hidden: npc('giovanni').hidden, x: npc('giovanni').tileX, y: npc('giovanni').tileY },
    playerTile: [host.player.tileX, host.player.tileY], facing: host.player.getFacingTile(),
    interact: host.ow.interactedNpc?.data.id, busy: host.player.isBusy }))
    .toBe('script');
  expect(npc('giovanni').direction).toBe(direction === 'right' ? 'left' : direction === 'left' ? 'right' : 'up');

  for (let i = 0; i < 1500 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
  expect(host.textBox.isWaitingForInput).toBe(true); // the opening text's `cont` needs a button.
  expect(printedPrograms(printed)).toContain('RocketHideoutB4FGiovanniText.ImpressedYouGotHereText');
  expect(visibleText()).toContain('So! I must say, I');
  expect(visibleText()).toContain('am impressed you');
  expect(music.mock.calls.map(c => c[0])).not.toContain('meeteviltrainer');

  for (let i = 0; i < 2000 && !music.mock.calls.some(c => c[0] === 'meeteviltrainer'); i++) {
    tick(pulseA()); await Promise.resolve();
  }
  expect(music.mock.calls.map(c => c[0])).toContain('meeteviltrainer');
  expect(host.state).toBe('script');
  expect(host.textBox.isWaitingForInput).toBe(true); // music starts before DisplayTextID's outer button wait.
  expect(host.state).not.toBe('battle');
  for (let i = 0; i < 2000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state).toBe('battle');

  const giovanni = getTrainerClass('GIOVANNI')!;
  expect(host.session!.state.mem[W_TRAINER_NO]).toBe(1);
  expect(host.session!.state.mem[0xd058]).toBe(giovanni.id + 200);
  expect(giovanni.displayName).toBe('GIOVANNI');
  expect(giovanni.parties[0].map(m => [m.species, m.level])).toEqual([
    ['ONIX', 25], ['RHYHORN', 24], ['PERSIAN', 29],
  ]);
  expect(trainerPictureFile(giovanni.id, 1)).toBe('giovanni.png');
  expect(chooseBattleTransition({ opponentIsTrainer: true, enemyLevel: 29, leadLevel: 100, mapId: 0xca }).id).toBe(1);
  expect(battleMusic).toHaveBeenCalledWith(expect.objectContaining({ curOpponent: giovanni.id + 200, gymLeaderNo: 0 }));
  expect(battleTrack).toHaveBeenCalledWith(musicIdentity('trainerbattle'));
  return { music, battleMusic, printed };
}

async function finishJessieJamesWin(): Promise<void> {
  for (let i = 0; i < 25000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state).not.toBe('battle');
  for (let i = 0; i < 3000 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
  expect(printedPrograms(vi.spyOn(TextBox.prototype, 'print'))).toContain('_RocketHideoutJessieJamesText4');
  for (let i = 0; i < 2000 && host.textBox.isWaitingForInput; i++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.textBox.isWaitingForInput).toBe(false);
  for (let i = 0; i < 8000 && !(hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES') && settled()); i++) {
    tick(); await Promise.resolve();
  }
  expect(hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES')).toBe(true);
}

async function finishGiovanniWin(): Promise<{ fades: string[]; mutations: string[]; timeline: string[]; hopeWaitSeen: boolean; hopeTextSeen: boolean }> {
  const fades: string[] = [];
  const mutations: string[] = [];
  const timeline: string[] = [];
  const printed = vi.spyOn(TextBox.prototype, 'print');
  let hopeWaitSeen = false;
  let hopeTextSeen = false;
  let observedFade: 'out' | 'in' | null = null;
  const observeFade = () => {
    const fade = getScriptGbFade();
    if (fade && fade.direction !== observedFade) {
      fades.push(fade.direction);
      timeline.push(`fade:${fade.direction}`);
    }
    observedFade = fade?.direction ?? null;
  };
  const hide = toggles.hideObject, show = toggles.showObject;
  vi.spyOn(toggles, 'hideObject').mockImplementation(index => {
    if (index === TOGGLE.ROCKET_HIDEOUT_B4F_GIOVANNI) { mutations.push(`hide:${index}`); timeline.push('hide:giovanni'); }
    hide(index);
  });
  vi.spyOn(toggles, 'showObject').mockImplementation(index => {
    if (index === TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_4) { mutations.push(`show:${index}`); timeline.push('show:scope'); }
    show(index);
  });
  for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state).not.toBe('battle');
  for (let i = 0; i < 10000 && !(getMapScript('RocketHideoutB4F') === 0 && settled()); i++) {
    observeFade();
    tick(pulseA()); await Promise.resolve();
    if (printedPrograms(printed).includes('RocketHideoutB4FGiovanniHopeWeMeetAgainText') && host.textBox.isWaitingForInput) {
      hopeWaitSeen = true;
      if (visibleText().includes('I see that you')) hopeTextSeen = true;
    }
    observeFade();
  }
  return { fades, mutations, timeline, hopeWaitSeen, hopeTextSeen };
}

describe('D4 checkpoint-06b Rocket Hideout B4F events', () => {
  it('masks START and the D-pad from the trigger through text 11 on the live main loop', async () => {
    const samples: { frame: number; mask: string; active: boolean; state: string }[] = [];
    const originalGameTick = host.gameTick;
    vi.spyOn(host, 'gameTick').mockImplementation(function (this: typeof host) {
      originalGameTick.call(this);
      samples.push({ frame: frameNow(), mask: joyIgnore(), active: host.textBox.active, state: host.state });
    });
    const printed = vi.spyOn(TextBox.prototype, 'print');
    await enterTrigger(24);
    for (let i = 0; i < 10 && joyIgnore() !== 'controls'; i++) { tick(); await Promise.resolve(); }
    expect(joyIgnore()).toBe('controls');
    const triggerFrame = samples.find(sample => sample.mask === 'controls')?.frame ?? -1;
    expect(triggerFrame).toBeGreaterThanOrEqual(0);
    host.player.direction = 'down';

    for (let i = 0; i < 100 && !printedPrograms(printed).includes('_RocketHideoutJessieJamesText1'); i++) {
      tick(['start']); await Promise.resolve();
    }
    expect(printedPrograms(printed)).toContain('_RocketHideoutJessieJamesText1');
    expect(joyIgnore()).toBe('controls');
    const text11Frame = frameNow();
    const startPosition = [host.player.mapStepX, host.player.mapStepY];
    for (let i = 0; i < 4; i++) {
      tick(['start']); await Promise.resolve();
      expect(joyHeld()).toBe(0);
    }
    expect([host.player.mapStepX, host.player.mapStepY, host.state, host.textBox.active])
      .toEqual([...startPosition, 'script', true]);

    for (let i = 0; i < 60 && (host.player.direction as string) !== 'up'; i++) {
      tick(['down']); await Promise.resolve();
    }
    expect(host.player.direction).toBe('up'); // Text 11's own DelayFrames turns the player up.
    for (let i = 0; i < 4; i++) {
      tick(['down']); await Promise.resolve();
      expect(joyHeld()).toBe(0);
    }
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.state])
      .toEqual([...startPosition, 'up', 'script']);
    expect(host.textBox.active).toBe(true);

    for (let i = 0; i < 1000 && !samples.some(sample => sample.frame > text11Frame && sample.mask === 'all'); i++) {
      tick(); await Promise.resolve();
    }
    const allFrame = samples.find(sample => sample.frame > text11Frame && sample.mask === 'all')?.frame;
    expect(allFrame).toBeDefined(); // The mask changes only after text 11 returns.
    expect(samples.filter(sample => sample.frame >= triggerFrame && sample.frame < allFrame!)
      .every(sample => sample.mask === 'controls')).toBe(true);
    expect(samples.some(sample => sample.frame >= text11Frame && sample.frame < allFrame! && sample.active)).toBe(true);
    expect(host.state).not.toBe('start_menu');
  });

  it.each([24, 25] as const)('the Jessie & James event from x=%i shows and moves James before Jessie, then starts party $2b', async x => {
    await startJessieJamesBattle(x);
  });

  it('resets a stale ON_LEFT before the x test, so a left-side return walks the left-side table', async () => {
    await startJessieJamesBattle(24, [mon(25, 100)], true);
  });

  it('Giovanni can also be talked to from (26,3), facing left', async () => {
    await startGiovanniBattle(26, 3, 'left');
  });

  it('a Jessie & James win waits 64 frames, fades both away, restores music, leaves EVENT_6A0 set, and saves', async () => {
    const music = vi.spyOn(audio, 'playMusic');
    const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    const fades: string[] = [];
    await startJessieJamesBattle(25);
    const session = host.session!;
    for (let i = 0; i < 25000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).not.toBe('battle');
    for (let i = 0; i < 3000 && !printedPrograms(printed).includes('_RocketHideoutJessieJamesText4'); i++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed)).toContain('_RocketHideoutJessieJamesText4');
    for (let i = 0; i < 1000 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true); // the text's `cont` scrolls; no final outer wait follows it.
    expect(visibleText()).toContain("Looks like TEAM");
    expect(visibleText()).toContain("ROCKET's blasting");
    const contFrame = frameNow();
    for (let i = 0; i < 2000 && host.textBox.isWaitingForInput; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(false);
    let themeRestartFrame = -1;
    for (let i = 0; i < 8000 && !(hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES') && settled()); i++) {
      const fade = getScriptGbFade();
      if (fade && fades[fades.length - 1] !== fade.direction) fades.push(fade.direction);
      tick();
      const fadeAfterTick = getScriptGbFade();
      if (fadeAfterTick && fades[fades.length - 1] !== fadeAfterTick.direction) fades.push(fadeAfterTick.direction);
      if (music.mock.calls.filter(c => c[0] === 'meetjessiejames').length === 2 && themeRestartFrame < 0)
        themeRestartFrame = frameNow();
      await Promise.resolve();
    }
    expect(session.textLog.some(row => row.label === 'TrainerEndBattleText')).toBe(true);
    expect(printedPrograms(printed)).toContain('_RocketHideoutJessieJamesText4');
    expect(fades).toEqual(['out', 'in']);
    expect(getMapMusic('RocketHideoutB4F')).toBe('dungeon1');
    expect(defaultMusic).toHaveBeenLastCalledWith('dungeon1');
    expect(themeRestartFrame - contFrame).toBeGreaterThanOrEqual(64);
    expect([getMapScript('RocketHideoutB4F'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'), hasFlag('EVENT_6A0'),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)]).toEqual([0, true, true, true, true]);
    expect(music.mock.calls.filter(c => c[0] === 'meetjessiejames')).toHaveLength(2);
    expect(npc('james').direction).toBe('down');
    expect(npc('jessie').direction).toBe('down');
    // Script 10 starts a plain battle with no trainer NPC, so neither is recorded as a map trainer.
    expect([live.defeatedTrainers.has('RocketHideoutB4F:james'), live.defeatedTrainers.has('RocketHideoutB4F:jessie')])
      .toEqual([false, false]);
    live.writeSave();
    await live.loadSavedGame();
    expect([hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'), hasFlag('EVENT_6A0'),
      hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'), hasFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT'),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3),
      isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 8), host.bag.getCount('SILPH_SCOPE'),
      getMapScript('RocketHideoutB4F')]).toEqual([true, true, false, true, true, true, false, true, 0, 0]);
  });

  it('a Jessie & James loss clears EVENT_6A0, hides both, saves the reset, and re-arms the event', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    const music = vi.spyOn(audio, 'playMusic');
    const weak = mon(19, 2);
    weak.moves = [{ id: 'GROWL', pp: 40, maxPp: 40 }];
    weak.currentHp = 1;
    const faintedPikachu = mon(25, 20);
    faintedPikachu.currentHp = 0;
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    await startJessieJamesBattle(24, [weak, faintedPikachu]);
    for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    for (let i = 0; i < 3000 && !(host.state === 'overworld' && !live.blackout); i++) { tick(); await Promise.resolve(); }
    expect([getMapScript('RocketHideoutB4F'), hasFlag('EVENT_6A0'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3)])
      .toEqual([0, false, false, true, true]);
    live.writeSave();
    await live.loadSavedGame();
    expect([hasFlag('EVENT_6A0'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'),
      hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'), hasFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT'),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3),
      isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 8), host.bag.getCount('SILPH_SCOPE'),
      getMapScript('RocketHideoutB4F')]).toEqual([false, false, false, false, true, true, false, true, 0, 0]);
    await enterTrigger(25);
    await waitForTextInput();
    expect(music.mock.calls.filter(c => c[0] === 'meetjessiejames')).toHaveLength(2);
  });

  it('talking to a shown James runs the empty text 2 DisplayTextID and closes without printing text', async () => {
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES');
    toggles.showObject(TOGGLE.ROCKET_HIDEOUT_B4F_JAMES);
    await world('RocketHideoutB4F', 25, 11, [mon()]);
    expect(host.gameMap.isWalkable(50, 22)).toBe(true);
    expect(isObjectHidden('RocketHideoutB4F', 2)).toBe(false);
    host.player.direction = 'up';
    const show = vi.spyOn(TextBox.prototype, 'show');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    for (let i = 0; i < 500 && show.mock.calls.length === 0; i++) { tick(['a']); await Promise.resolve(); }
    expect(show, JSON.stringify({ state: host.state, player: [host.player.mapStepX, host.player.mapStepY],
      facing: host.player.getFacingTile(), interacted: host.ow.interactedNpc?.data.id,
      james: [npc('james').mapStepX, npc('james').mapStepY, npc('james').hidden],
      textId: npc('james').data.textId, busy: host.player.isBusy })).toHaveBeenCalled();
    expect(host.textBox.active).toBe(true);
    for (let i = 0; i < 1000 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true);
    for (let i = 0; i < 1000 && host.textBox.active; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.textBox.active).toBe(false);
    expect(printed).not.toHaveBeenCalled();
    expect(host.state).toBe('overworld');
  });

  it('Giovanni starts evil meet music between his opening print and button wait, then wins and gives the Scope', async () => {
    const { music, printed } = await startGiovanniBattle(24, 3, 'right');
    const session = host.session!;
    for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).not.toBe('battle');
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    const { fades, mutations, timeline, hopeWaitSeen, hopeTextSeen } = await finishGiovanniWin();
    expect(getTextProgramData().programs['RocketHideoutB4FGiovanniText.WhatCannotBeText']).toEqual([
      { op: 'far', program: '_RocketHideoutB4FGiovanniWhatCannotBeText' },
    ]);
    expect(getTextProgramData().programs._RocketHideoutB4FGiovanniWhatCannotBeText).toEqual([
      { op: 'text', text: 'WHAT!\nThis cannot be!<PROMPT>' },
    ]);
    expect(printedPrograms(printed)).toContain('RocketHideoutB4FGiovanniHopeWeMeetAgainText');
    expect([hopeWaitSeen, hopeTextSeen]).toEqual([true, true]);
    expect(fades).toEqual(['out', 'in']);
    expect(timeline).toEqual(['fade:out', 'hide:giovanni', 'show:scope', 'fade:in']);
    expect(mutations).toEqual([`hide:${TOGGLE.ROCKET_HIDEOUT_B4F_GIOVANNI}`,
      `show:${TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_4}`]);
    expect(music.mock.calls.map(c => c[0])).toContain('meeteviltrainer');
    expect([hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'), hasFlag('EVENT_6A0'),
      isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 8),
      getMapScript('RocketHideoutB4F'), live.defeatedTrainers.has('RocketHideoutB4F:giovanni')])
      .toEqual([true, false, true, false, 0, false]);

    await step('right'); // walk onto Giovanni's former tile, next to the visible Scope ball
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([25, 3]);
    host.player.direction = 'up';
    for (let i = 0; i < 3000 && host.bag.getCount('SILPH_SCOPE') === 0; i++) { tick(['a']); await Promise.resolve(); }
    expect([host.bag.getCount('SILPH_SCOPE'), isObjectHidden('RocketHideoutB4F', 8)], JSON.stringify({
      state: host.state, player: [host.player.mapStepX, host.player.mapStepY], playerTile: [host.player.tileX, host.player.tileY],
      facing: host.player.direction, facingTile: host.player.getFacingTile(), scope: [npc('silph_scope').tileX, npc('silph_scope').tileY,
        npc('silph_scope').hidden], interacted: host.ow.interactedNpc?.data.id, busy: host.player.isBusy,
      active: host.textBox.active, script: getMapScript('RocketHideoutB4F'),
    })).toEqual([1, true]);
    for (let i = 0; i < 3000 && !settled(); i++) { tick(pulseA()); await Promise.resolve(); }
    expect(settled()).toBe(true);
    live.writeSave();
    await live.loadSavedGame();
    expect([host.gameMap.mapData?.name, hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'), hasFlag('EVENT_6A0'),
      hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'), hasFlag('EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT'),
      isObjectHidden('RocketHideoutB4F', 1), isObjectHidden('RocketHideoutB4F', 2),
      isObjectHidden('RocketHideoutB4F', 3), isObjectHidden('RocketHideoutB4F', 8), host.bag.getCount('SILPH_SCOPE'),
      getMapScript('RocketHideoutB4F')]).toEqual(['RocketHideoutB4F', true, false, false, false, true, true, true, true, 1, 0]);
  });

  it('from behind, the Scope appears under the player and can be picked up from Giovanni\'s old tile', async () => {
    await startGiovanniBattle(25, 2, 'down');
    const { mutations, timeline } = await finishGiovanniWin();
    expect([host.player.mapStepX, host.player.mapStepY, isObjectHidden('RocketHideoutB4F', 1),
      isObjectHidden('RocketHideoutB4F', 8), npc('silph_scope').mapStepX, npc('silph_scope').mapStepY])
      .toEqual([25, 2, true, false, 25, 2]);
    expect(spriteDrawOrder(false)).toEqual(['npcs', 'pikachu', 'player']); // slot 0 (the player) is drawn over object slot 8.
    expect(mutations).toEqual([`hide:${TOGGLE.ROCKET_HIDEOUT_B4F_GIOVANNI}`,
      `show:${TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_4}`]);
    expect(timeline).toEqual(['fade:out', 'hide:giovanni', 'show:scope', 'fade:in']);
    await step('down');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([25, 3]);
    host.player.direction = 'up';
    for (let i = 0; i < 3000 && host.bag.getCount('SILPH_SCOPE') === 0; i++) { tick(['a']); await Promise.resolve(); }
    expect([host.bag.getCount('SILPH_SCOPE'), isObjectHidden('RocketHideoutB4F', 8)], JSON.stringify({
      state: host.state, player: [host.player.mapStepX, host.player.mapStepY], playerTile: [host.player.tileX, host.player.tileY],
      facing: host.player.direction, facingTile: host.player.getFacingTile(), scope: [npc('silph_scope').tileX, npc('silph_scope').tileY,
        npc('silph_scope').hidden], interacted: host.ow.interactedNpc?.data.id, busy: host.player.isBusy,
      active: host.textBox.active, script: getMapScript('RocketHideoutB4F'),
    })).toEqual([1, true]);
  });

  it('a Giovanni loss after Jessie & James clears EVENT_6A0, leaves him, and permits a second talk', async () => {
    await startJessieJamesBattle(25);
    await finishJessieJamesWin();
    expect(hasFlag('EVENT_6A0')).toBe(true);
    const weak = host.playerParty[0];
    weak.currentHp = 1;
    weak.moves = [{ id: 'GROWL', pp: 40, maxPp: 40 }];
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.lastBlackoutWarp = { destMap: 'CeladonCity', destWarpId: 0 };
    const firstTalk = await startGiovanniBattle(24, 3, 'right', []);
    for (let i = 0; i < 30000 && host.state === 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    for (let i = 0; i < 3000 && !(host.state === 'overworld' && !live.blackout); i++) { tick(); await Promise.resolve(); }
    expect([hasFlag('EVENT_6A0'), hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'),
      hasFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI'), isObjectHidden('RocketHideoutB4F', 1),
      isObjectHidden('RocketHideoutB4F', 2), isObjectHidden('RocketHideoutB4F', 3),
      live.defeatedTrainers.has('RocketHideoutB4F:giovanni')]).toEqual([false, true, false, false, true, true, false]);
    firstTalk.music.mockClear();
    firstTalk.printed.mockClear();
    await startGiovanniBattle(24, 3, 'right', []);
    expect(host.state).toBe('battle');
  });

  it('the staged beaten-Giovanni branch prints HopeWeMeetAgain and does not start a battle', async () => {
    setFlag('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI');
    const printed = vi.spyOn(TextBox.prototype, 'print');
    const music = vi.spyOn(audio, 'playMusic');
    await world('RocketHideoutB4F', 24, 3, [mon()]);
    host.player.direction = 'right';
    for (let i = 0; i < 1000 && host.state !== 'script'; i++) { tick(['a']); await Promise.resolve(); }
    for (let i = 0; i < 1200 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
    expect(printedPrograms(printed)).toContain('RocketHideoutB4FGiovanniHopeWeMeetAgainText');
    expect(visibleText()).toContain('I see that you');
    expect(host.state).toBe('script');
    expect(host.state).not.toBe('battle');
    expect(music.mock.calls.map(c => c[0])).not.toContain('meeteviltrainer');
  });
});


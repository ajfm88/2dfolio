import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
const saveStore = vi.hoisted(() => {
  const values = new Map<string, string>();
  const store = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
    clear: () => { values.clear(); },
  };
  Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: store });
  return store;
});
import * as audio from '../audio';
import { getTrainerClass } from '../battle';
import { isGhostBattle, POKEDEX_ORDER } from '../battle/battle_state';
import { trainerPictureFile } from '../battle/battle_pictures';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { clearFlag, getMapScript, hasFlag, setFlag } from '../events';
import { joyHeld } from '../input/input';
import { joyIgnore } from '../input/joy_ignore';
import { getMapMusic } from '../main';
import { getMapPalette } from '../renderer/palettes';
import { getActiveScript, getScriptGbFade } from '../script';
import { musicIdentity } from '../audio/sound_ids';
import { TextBox } from '../text';
import { RESCUED_MR_FUJI } from '../story/pokemon_tower_7f';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from '../test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from '../test/overworld_random_pin';
import { TOGGLE, getToggleableObjectCount, isObjectHidden, isToggledOff } from './toggleable_objects';
import { EMOTION_BUBBLE_FRAMES, EmotionBubble } from './emotion_bubble';
import type { Npc } from './npc';
import { step } from '../test/route7_route8_test_helpers';

const live = host as typeof host & {
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  finishFade(): Promise<void>;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  defeatedTrainers: Set<string>;
  blackout: unknown;
};
const BEAT_JESSIE_JAMES = 'EVENT_BEAT_POKEMONTOWER_7_JESSIE_JAMES';
const ON_LEFT = 'EVENT_POKEMONTOWER_7_JESSIE_JAMES_ON_LEFT';
const at = () => [host.player.mapStepX, host.player.mapStepY];
const npc = (id: string): Npc => host.overworldDeps().npcs.find(entry => entry.data.id === id)!;
const pulseA = () => frameNow() % 4 === 0 ? ['a' as const] : [];
const strong = () => {
  const pokemon = mon(25, 100);
  pokemon.moves = [{ id: 'SWIFT', pp: 20, maxPp: 20 }];
  return pokemon;
};
const printedPrograms = (spy: { mock: { calls: unknown[][] } }) =>
  spy.mock.calls.flatMap(call => {
    const source = call[0] as { program?: string };
    return source?.program ? [source.program] : [];
  });
const visibleText = () => host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ');
async function saveAndContinue(): Promise<void> {
  live.writeSave(); host.reset(); await live.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
}

function watchPrints(): { spy: ReturnType<typeof vi.spyOn>; frames: Map<string, number[]> } {
  const frames = new Map<string, number[]>();
  const original = TextBox.prototype.print;
  const spy = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['print']>) {
    const source = args[0] as { program?: string };
    if (source.program) frames.set(source.program, [...(frames.get(source.program) ?? []), frameNow()]);
    return original.apply(this, args);
  });
  return { spy, frames };
}

async function enterJessieJamesSide(x: 10 | 11, party = [mon(25, 100)], staleOnLeft = false): Promise<void> {
  await world('PokemonTower7F', x, 11, party);
  expect(host.gameMap.isWalkable(2 * x, 22), `trigger approach ${x},11`).toBe(true);
  if (staleOnLeft) setFlag(ON_LEFT);
  host.player.direction = 'down';
  const start = at().join();
  for (let frame = 0; frame < 100 && at().join() === start; frame++) { tick(['down']); await Promise.resolve(); }
  expect(at()).toEqual([x, 12]);
}

async function startJessieJamesBattle(x: 10 | 11, party = [mon(25, 100)], staleOnLeft = false, events?: string[]) {
  const printed = watchPrints();
  const text4FinishFrames: number[] = [];
  const finish = TextBox.prototype.finish;
  vi.spyOn(TextBox.prototype, 'finish').mockImplementation(function (this: TextBox,
    ...args: Parameters<TextBox['finish']>) {
    const programs = printedPrograms(printed.spy);
    if (args[0].outerWait === false && programs.includes('_PokemonTowerJessieJamesText1')
      && !programs.includes('PokemonTower7FText5')) text4FinishFrames.push(frameNow());
    return finish.apply(this, args);
  });
  const originalPlayMusic = audio.playMusic;
  const music = vi.spyOn(audio, 'playMusic');
  const themeFrames: number[] = [];
  music.mockImplementation(async name => {
    if (name === 'meetjessiejames') { themeFrames.push(frameNow()); events?.push('play'); }
    return originalPlayMusic(name);
  });
  const battleTrack = vi.spyOn(audio.getBattleAudioEngines().banks, 'playMusic');
  const bubble = vi.spyOn(EmotionBubble.prototype, 'start');
  const showOrder: string[] = [];
  const showFrames: number[] = [];
  const show = (await import('./toggleable_objects')).showObject;
  vi.spyOn(await import('./toggleable_objects'), 'showObject').mockImplementation(toggle => {
    if (toggle === TOGGLE.POKEMON_TOWER_7F_JESSIE) { showOrder.push('jessie'); showFrames.push(frameNow()); }
    if (toggle === TOGGLE.POKEMON_TOWER_7F_JAMES) { showOrder.push('james'); showFrames.push(frameNow()); }
    show(toggle);
  });

  await enterJessieJamesSide(x, party, staleOnLeft);
  for (let frame = 0; frame < 2000 && !printedPrograms(printed.spy).includes('_PokemonTowerJessieJamesText1'); frame++) {
    tick(); await Promise.resolve();
  }
  expect(printedPrograms(printed.spy)).toContain('_PokemonTowerJessieJamesText1');
  expect(hasFlag(ON_LEFT), JSON.stringify({ x, step: at(), script: getMapScript('PokemonTower7F') })).toBe(x === 11);
  expect(showOrder).toEqual(['jessie', 'james']);
  expect(showFrames[1]).toBeGreaterThanOrEqual(showFrames[0]! + 3);
  expect(showFrames[1]!).toBeLessThan(printed.frames.get('_PokemonTowerJessieJamesText1')![0]!);
  expect([isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2)]).toEqual([false, false]);

  const movedOrder: string[] = [];
  let lastJessie = [npc('jessie').mapStepX, npc('jessie').mapStepY].join();
  let lastJames = [npc('james').mapStepX, npc('james').mapStepY].join();
  let faceUpFrame = -1;
  let bubbleFrame = -1;
  let text4PrinterDoneFrame = -1;
  let approachStateFrame = -1;
  let waitedBeforeText5 = false;
  for (let frame = 0; frame < 5000 && !host.textBox.isWaitingForInput; frame++) {
    tick(); await Promise.resolve();
    const programs = printedPrograms(printed.spy);
    if (text4PrinterDoneFrame < 0 && programs.includes('_PokemonTowerJessieJamesText1') && host.textBox.isTextComplete)
      text4PrinterDoneFrame = frameNow();
    if (faceUpFrame < 0 && host.player.direction === 'up') faceUpFrame = frameNow();
    if (bubbleFrame < 0 && bubble.mock.calls.length > 0) bubbleFrame = frameNow();
    if (approachStateFrame < 0 && getMapScript('PokemonTower7F') === 1) approachStateFrame = frameNow();
    const jessie = [npc('jessie').mapStepX, npc('jessie').mapStepY].join();
    const james = [npc('james').mapStepX, npc('james').mapStepY].join();
    if (jessie !== lastJessie && !movedOrder.includes('jessie')) movedOrder.push('jessie');
    if (james !== lastJames && !movedOrder.includes('james')) movedOrder.push('james');
    lastJessie = jessie; lastJames = james;
    if (!printedPrograms(printed.spy).includes('PokemonTower7FText5') && host.textBox.isWaitingForInput)
      waitedBeforeText5 = true;
  }
  expect(printedPrograms(printed.spy)).toContain('PokemonTower7FText5');
  expect(waitedBeforeText5).toBe(false);
  expect(faceUpFrame).toBeGreaterThanOrEqual(printed.frames.get('_PokemonTowerJessieJamesText1')![0]! + 10);
  expect(bubble.mock.calls.map(call => call[0])).toEqual(['player']);
  expect(bubbleFrame).toBeGreaterThanOrEqual(printed.frames.get('_PokemonTowerJessieJamesText1')![0]! + 10);
  expect(printed.frames.get('PokemonTower7FText5')![0]!).toBeGreaterThanOrEqual(bubbleFrame + EMOTION_BUBBLE_FRAMES + 20);
  expect(movedOrder).toEqual(['jessie', 'james']);
  expect(host.textBox.isWaitingForInput).toBe(true); // Text 5's `done` waits before StartTrainerBattle.
  expect(visibleText()).toContain('Grampa here wanted to complain, so');

  const text5Pages = [visibleText()];
  for (let frame = 0; frame < 4000 && host.state !== 'battle'; frame++) {
    tick(pulseA()); await Promise.resolve();
    if (host.textBox.active && host.textBox.isWaitingForInput) {
      const page = visibleText();
      if (text5Pages[text5Pages.length - 1] !== page) text5Pages.push(page);
    }
  }
  expect(host.state).toBe('battle');
  expect(text5Pages[text5Pages.length - 1]).toContain('prepare to fight!'); // Text 5's `done` prompt is its last page.
  expect(joyIgnore()).toBe('none'); // Script 7 clears wJoyIgnore before starting trainer battle.
  const rocket = getTrainerClass('ROCKET')!;
  expect([host.session!.state.mem[W_TRAINER_NO], host.session!.state.wCurOpponent, trainerPictureFile(rocket.id, 0x2c)])
    .toEqual([0x2c, rocket.id + 200, 'jessiejames.png']);
  expect(rocket.parties[43]?.map(pokemon => [pokemon.species, pokemon.level])).toEqual([
    ['MEOWTH', 27], ['ARBOK', 27], ['WEEZING', 27],
  ]);
  expect(music.mock.calls.map(call => call[0])).toContain('meetjessiejames');
  expect(battleTrack).toHaveBeenCalledWith(musicIdentity('trainerbattle'));
  return { printed, music, themeFrames, bubble, battleTrack,
    timing: { printerDone: text4PrinterDoneFrame, faceUp: faceUpFrame, bubbleStart: bubbleFrame,
      text4Finish: text4FinishFrames[0] ?? -1, approachState: approachStateFrame } };
}

async function finishBattle(): Promise<void> {
  for (let frame = 0; frame < 40000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state, JSON.stringify({ foreground: host.session?.foreground, log: host.session?.textLog.slice(-8),
    hp: host.playerParty.map(pokemon => pokemon.currentHp), enemyHp: host.session?.state.wEnemyMonHP })).not.toBe('battle');
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => { vi.stubGlobal('localStorage', saveStore); saveStore.clear(); resetMainBattleRig(); pinOverworldRandom(255); });
afterEach(() => { vi.restoreAllMocks(); unpinOverworldRandom(); });

describe('D5 checkpoint-02 Pokémon Tower 7F map and random encounters', () => {
  it('loads the Tower music and can run a real wild encounter with and without the Scope', async () => {
    expect([getMapMusic('PokemonTower7F'), getMapPalette('PokemonTower7F'), getToggleableObjectCount()])
      .toEqual(['pokemontower', 'GRAYMON', 239]);
    for (const scoped of [false, true]) {
      resetMainBattleRig(); pinOverworldRandom(0);
      await world('PokemonTower7F', 10, 11, [mon()]);
      expect([isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2),
        isObjectHidden('PokemonTower7F', 3)]).toEqual([true, true, false]);
      expect(host.gameMap.isWalkable(20, 24)).toBe(true);
      if (scoped) host.bag.add('SILPH_SCOPE');
      host.player.direction = 'down';
      for (let frame = 0; frame < 10000 && host.state !== 'battle'; frame++) { tick(['down']); await Promise.resolve(); }
      expect(host.state).toBe('battle');
      expect([host.session!.state.wCurEnemyLevel, POKEDEX_ORDER[host.session!.state.wEnemyMonSpecies - 1],
        isGhostBattle(host.session!.state)]).toEqual([24, 92, !scoped]);
    }
  });
});

describe('D5 checkpoint-02 Jessie and James through the main overworld', () => {
  it('pins Text 4’s ten frames from printer completion and twenty from bubble end to DisplayTextID close', async () => {
    const { timing } = await startJessieJamesBattle(10);
    expect(timing.faceUp - timing.printerDone).toBe(10);
    expect(timing.text4Finish - (timing.bubbleStart + EMOTION_BUBBLE_FRAMES)).toBe(20);
    expect(timing.approachState).toBeGreaterThan(timing.text4Finish);
  });

  it.each([10, 11] as const)('plays the left/right side %i trigger, bubble, walk order and party $2c', async x => {
    await startJessieJamesBattle(x, [mon(25, 100)], x === 10);
    expect([npc('jessie').mapStepX, npc('jessie').mapStepY, npc('jessie').direction,
      npc('james').mapStepX, npc('james').mapStepY, npc('james').direction]).toEqual(x === 10
      ? [10, 11, 'down', 11, 12, 'left'] : [10, 12, 'right', 11, 11, 'down']);
  });

  it('wins, replays the theme after text 6, fades both away, and saves the result', async () => {
    const defaultMusic = vi.spyOn(audio, 'playDefaultMusic');
    const events: string[] = [];
    const stopFrames: number[] = [];
    const originalStop = audio.stopAllMusic;
    vi.spyOn(audio, 'stopAllMusic').mockImplementation(() => {
      stopFrames.push(frameNow());
      events.push('stop');
      return originalStop();
    });
    const { printed, music, themeFrames } = await startJessieJamesBattle(11, [strong()], false, events);
    const session = host.session!;
    await finishBattle();
    for (let frame = 0; frame < 3000 && !printedPrograms(printed.spy).includes('_PokemonTowerJessieJamesText4'); frame++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed.spy)).toContain('_PokemonTowerJessieJamesText4');
    for (let frame = 0; frame < 5000 && !host.textBox.isWaitingForInput; frame++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true); // `cont` waits to scroll; text_end has no outer wait.
    expect(visibleText()).toContain("ROCKET's blasting");
    const continueFrame = frameNow();
    for (let frame = 0; frame < 2000 && host.textBox.isWaitingForInput; frame++) { tick(['a']); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(false);
    const beforeRestore = defaultMusic.mock.calls.length;

    const fades: string[] = [];
    let lastFade: string | undefined;
    let sawFadeOut = false;
    let fadeOutBlackFrame = -1;
    let fadeInFrame = -1;
    let text6PrinterDoneFrame = -1;
    let jessieHideFrame = -1;
    let jamesHideFrame = -1;
    let lastHidden: [boolean, boolean] = [false, false];
    const frameStates: { frame: number; hidden: [boolean, boolean] }[] = [];
    for (let frame = 0; frame < 12000 && !(hasFlag(BEAT_JESSIE_JAMES) && getMapScript('PokemonTower7F') === 0
      && host.state === 'overworld' && !getActiveScript()); frame++) {
      const before = getScriptGbFade()?.direction;
      if (before && before !== lastFade) {
        fades.push(before); lastFade = before;
        if (before === 'out') { sawFadeOut = true; events.push('fade-out'); }
        if (before === 'in' && fadeInFrame < 0) fadeInFrame = frameNow();
      }
      tick(); await Promise.resolve();
      const after = getScriptGbFade()?.direction;
      if (after && after !== lastFade) {
        fades.push(after); lastFade = after;
        if (after === 'out') { sawFadeOut = true; events.push('fade-out'); }
        if (after === 'in' && fadeInFrame < 0) fadeInFrame = frameNow();
      }
      if (sawFadeOut && before === 'out' && !after && fadeOutBlackFrame < 0) fadeOutBlackFrame = frameNow();
      if (text6PrinterDoneFrame < 0 && printedPrograms(printed.spy).includes('_PokemonTowerJessieJamesText4')
        && host.textBox.isTextComplete) text6PrinterDoneFrame = frameNow();
      const hidden: [boolean, boolean] = [isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2)];
      if (!lastHidden[0] && hidden[0]) jessieHideFrame = frameNow();
      if (!lastHidden[1] && hidden[1]) jamesHideFrame = frameNow();
      lastHidden = hidden;
      frameStates.push({ frame: frameNow(), hidden });
    }
    expect([hasFlag(BEAT_JESSIE_JAMES), getMapScript('PokemonTower7F'), isObjectHidden('PokemonTower7F', 1),
      isObjectHidden('PokemonTower7F', 2), npc('jessie').direction, npc('james').direction, fades])
      .toEqual([true, 0, true, true, 'down', 'down', ['out', 'in']]);
    expect(session.textLog.some(entry => entry.label === 'TrainerEndBattleText')).toBe(true);
    expect(music.mock.calls.filter(call => call[0] === 'meetjessiejames')).toHaveLength(2);
    expect(defaultMusic.mock.calls.slice(beforeRestore).map(call => call[0])).toContain('pokemontower');
    const text6Frame = printed.frames.get('_PokemonTowerJessieJamesText4')![0]!;
    const replayFrame = themeFrames[1] ?? -1;
    expect(replayFrame - continueFrame).toBeGreaterThanOrEqual(64);
    expect(replayFrame).toBeGreaterThan(text6Frame + 64);
    expect(stopFrames).toHaveLength(2);
    expect(stopFrames[0]!).toBeLessThan(themeFrames[0]!); // EncounterJessieJamesScript stops before its first theme.
    expect(stopFrames[1]!).toBeGreaterThanOrEqual(text6PrinterDoneFrame + 64); // Script 8's native DelayFrames 64.
    expect(events).toEqual(['stop', 'play', 'stop', 'play', 'fade-out']);
    expect(themeFrames[1]!).toBeLessThan(fadeInFrame);
    expect(fadeOutBlackFrame).toBeGreaterThan(0);
    expect(jessieHideFrame).toBeGreaterThan(fadeOutBlackFrame);
    expect(jamesHideFrame).toBeGreaterThan(fadeOutBlackFrame);
    expect(frameStates.filter(sample => sample.frame <= fadeOutBlackFrame)
      .every(sample => sample.hidden.every(hidden => !hidden))).toBe(true);
    expect(fadeInFrame - Math.max(jessieHideFrame, jamesHideFrame)).toBeGreaterThanOrEqual(3);
    expect(frameStates.filter(sample => sample.frame >= Math.max(jessieHideFrame, jamesHideFrame)
      && sample.frame < fadeInFrame).every(sample => sample.hidden.every(Boolean))).toBe(true);
    expect([live.defeatedTrainers.has('PokemonTower7F:jessie'), live.defeatedTrainers.has('PokemonTower7F:james')])
      .toEqual([false, false]);

    await saveAndContinue();
    expect([hasFlag(BEAT_JESSIE_JAMES), isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2),
      host.gameMap.mapData?.name, getMapScript('PokemonTower7F')]).toEqual([true, true, true, 'PokemonTower7F', 0]);
  });

  it('loses without hiding the pair and can meet them again at their initial squares', async () => {
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.lastBlackoutWarp = { destMap: 'LavenderTown', destWarpId: 0 };
    const weak = mon(19, 2); weak.moves = [{ id: 'GROWL', pp: 40, maxPp: 40 }]; weak.currentHp = 1;
    const faintedPikachu = mon(25, 20); faintedPikachu.currentHp = 0;
    const firstEncounter = await startJessieJamesBattle(10, [weak, faintedPikachu], true);
    await finishBattle();
    for (let frame = 0; frame < 4000 && !(host.state === 'overworld' && !live.blackout); frame++) {
      tick(); await Promise.resolve();
    }
    expect([host.gameMap.mapData?.name, getMapScript('PokemonTower7F'), hasFlag(BEAT_JESSIE_JAMES), hasFlag('EVENT_6A0'),
      isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2)]).toEqual([
      'LavenderTown', 0, false, false, false, false,
    ]);

    await world('PokemonTower7F', 10, 11, [mon(25, 100)]);
    expect([npc('jessie').mapStepX, npc('jessie').mapStepY, npc('james').mapStepX, npc('james').mapStepY,
      isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2)])
      .toEqual([10, 8, 11, 8, false, false]);
    firstEncounter.printed.spy.mockClear();
    await enterJessieJamesSide(10, [mon(25, 100)], true);
    for (let frame = 0; frame < 2000 && !printedPrograms(firstEncounter.printed.spy).includes('_PokemonTowerJessieJamesText1'); frame++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(firstEncounter.printed.spy)).toContain('_PokemonTowerJessieJamesText1');
    expect([hasFlag(ON_LEFT), hasFlag(BEAT_JESSIE_JAMES), isObjectHidden('PokemonTower7F', 1), isObjectHidden('PokemonTower7F', 2)])
      .toEqual([false, false, false, false]);
  });
});

describe("D5 checkpoint-02 Mr. Fuji's rescue", () => {
  it('switches all four Lavender dialogues through main on the exact rescue flag', async () => {
    const printed = watchPrints();
    const dialogues = [
      { map: 'MrFujisHouse', x: 3, y: 6, direction: 'up', before: 'MrFujisHouseSuperNerdText.MrFujiIsntHereText',
        after: 'MrFujisHouseSuperNerdText.MrFujiHadBeenPrayingText' },
      { map: 'MrFujisHouse', x: 6, y: 4, direction: 'up', before: 'MrFujisHouseLittleGirlText.ThisIsMrFujisHouseText',
        after: 'MrFujisHouseLittleGirlText.PokemonAreNiceToHugText' },
      { map: 'LavenderMart', x: 6, y: 2, direction: 'right', before: 'LavenderMartCooltrainerMText.ReviveText',
        after: 'LavenderMartCooltrainerMText.NuggetText' },
      { map: 'LavenderCuboneHouse', x: 2, y: 5, direction: 'up', before: 'LavenderCuboneHouseBrunetteGirlText.PoorCubonesMotherText',
        after: 'LavenderCuboneHouseBrunetteGirlText.TheGhostIsGoneText' },
    ] as const;

    for (const dialogue of dialogues) {
      for (const rescued of [false, true]) {
        if (rescued) setFlag(RESCUED_MR_FUJI);
        else clearFlag(RESCUED_MR_FUJI);
        const expected = rescued ? dialogue.after : dialogue.before;
        printed.spy.mockClear();
        await world(dialogue.map, dialogue.x, dialogue.y, []);
        expect(host.gameMap.isWalkable(2 * dialogue.x, 2 * dialogue.y),
          `${dialogue.map} talk square ${dialogue.x},${dialogue.y}`).toBe(true);
        host.player.direction = dialogue.direction;
        for (let frame = 0; frame < 500 && !printedPrograms(printed.spy).includes(expected); frame++) {
          tick(['a']); await Promise.resolve();
        }
        expect(printedPrograms(printed.spy), `${dialogue.map} rescued=${rescued}`).toContain(expected);
        for (let frame = 0; frame < 2000 && host.textBox.active; frame++) {
          tick(pulseA()); await Promise.resolve();
        }
        expect(host.textBox.active, `${dialogue.map} text closes`).toBe(false);
        tick([]);
      }
    }
  });

  it('waits for rescue text, shows house Fuji, warps to the correct mat, and saves the flags and toggle', async () => {
    const printed = watchPrints();
    await world('PokemonTower7F', 10, 4, [mon()]);
    expect(host.gameMap.isWalkable(20, 8)).toBe(true);
    expect(isObjectHidden('PokemonTower7F', 3)).toBe(false);
    host.player.direction = 'up';
    for (let frame = 0; frame < 100 && !host.textBox.active; frame++) { tick(['a']); await Promise.resolve(); }
    expect(host.textBox.active).toBe(true);
    for (let frame = 0; frame < 2000 && !printedPrograms(printed.spy).includes('_PokemonTower7FMrFujiRescueText'); frame++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed.spy)).toContain('_PokemonTower7FMrFujiRescueText');
    for (let frame = 0; frame < 3000 && !host.textBox.isWaitingForInput; frame++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true);
    expect([hasFlag('RESCUED_MR_FUJI'), hasFlag('RESCUED_MR_FUJI_2')]).toEqual([false, false]);

    let sawWarpTransition = false;
    let sawRescueFlagsOnTower = false;
    for (let frame = 0; frame < 5000 && (host.gameMap.mapData?.name !== 'MrFujisHouse' || host.state !== 'overworld'); frame++) {
      tick(pulseA()); await Promise.resolve();
      if (host.gameMap.mapData?.name === 'PokemonTower7F' && hasFlag('RESCUED_MR_FUJI') && hasFlag('RESCUED_MR_FUJI_2'))
        sawRescueFlagsOnTower = true;
      if (host.state === 'transition') sawWarpTransition = true;
    }
    expect(host.gameMap.mapData?.name, JSON.stringify({ state: host.state, script: getMapScript('PokemonTower7F'),
      active: !!getActiveScript(), waiting: host.textBox.isWaitingForInput,
      text: host.textBox.active ? visibleText() : '<closed>', flags: [hasFlag('RESCUED_MR_FUJI'), hasFlag('RESCUED_MR_FUJI_2')] }))
      .toBe('MrFujisHouse');
    expect(sawWarpTransition).toBe(true);
    expect(sawRescueFlagsOnTower).toBe(true); // Text 3 writes both flags before the post-text warp script.
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, isObjectHidden('PokemonTower7F', 3),
      isObjectHidden('MrFujisHouse', 5), npc('mr_fuji').mapStepX, npc('mr_fuji').mapStepY,
      host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY, host.pikachuFollower.direction])
      .toEqual([3, 7, 'up', true, false, 3, 1, 3, 7, 'up']);
    expect([hasFlag('RESCUED_MR_FUJI'), hasFlag('RESCUED_MR_FUJI_2'), isObjectHidden('MrFujisHouse', 5),
      isToggledOff(0x18), isToggledOff(0x19)]).toEqual([true, true, false, true, false]);

    await saveAndContinue();
    expect([host.gameMap.mapData?.name, hasFlag('RESCUED_MR_FUJI'), hasFlag('RESCUED_MR_FUJI_2'),
      isObjectHidden('MrFujisHouse', 5), npc('mr_fuji').mapStepX, npc('mr_fuji').mapStepY])
      .toEqual(['MrFujisHouse', true, true, false, 3, 1]);

    await world('PokemonTower7F', 10, 4, []);
    expect([hasFlag('RESCUED_MR_FUJI'), hasFlag('RESCUED_MR_FUJI_2'), isObjectHidden('PokemonTower7F', 1),
      isObjectHidden('PokemonTower7F', 2), isObjectHidden('PokemonTower7F', 3), isObjectHidden('MrFujisHouse', 5)])
      .toEqual([true, true, true, true, true, false]);

    await world('MrFujisHouse', 3, 6, []);
    await step('down');
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['LavenderTown', 7, 10]);

    await world('MrFujisHouse', 3, 2, []);
    host.player.direction = 'up';
    const show = vi.spyOn(TextBox.prototype, 'show');
    for (let frame = 0; frame < 120; frame++) { tick(['a']); await Promise.resolve(); }
    expect([show.mock.calls.length, host.textBox.active, host.state]).toEqual([0, false, 'overworld']);
  });
});

describe('D5 checkpoint-02 Tower 7F joypad masks (Claude check)', () => {
  // scripts/PokemonTower7F.asm: PAD_SELECT | PAD_START | PAD_CTRL_PAD is 'controls';
  // PAD_BUTTONS | PAD_CTRL_PAD is 'all'; xor a is 'none'.
  const masks = (commands: { type: string; mask?: string }[]) =>
    commands.filter(command => command.type === 'joyIgnore').map(command => command.mask);

  it('the trigger ignores only SELECT, START and the pad until text 4, then every button', async () => {
    const story = await import('../story/pokemon_tower_7f');
    expect(masks(story.pokemonTower7FJessieJamesTrigger())).toEqual(['controls', 'all']);
  });

  it.each([false, true])('the walks ignore every button; text 5 runs with A and B live (onLeft=%s)', async onLeft => {
    const story = await import('../story/pokemon_tower_7f');
    // Scripts 1 and 4 set PAD_BUTTONS | PAD_CTRL_PAD, script 6 sets the narrower mask, script 7 clears it.
    expect(masks(story.pokemonTower7FJessieJamesApproach(onLeft))).toEqual(['all', 'all', 'controls', 'none']);
  });

  it('the win, the fade and the warp to Mr. Fuji ignore every button between passes', async () => {
    const story = await import('../story/pokemon_tower_7f');
    // Script 8: all, then the narrower mask for text 6, then all again after the theme. Script 9 and script 11: all.
    expect(masks(story.pokemonTower7FJessieJamesWon())).toEqual(['all', 'controls', 'all']);
    expect(masks(story.pokemonTower7FJessieJamesFadeOut())).toEqual(['all']);
    expect(masks(story.pokemonTower7FWarpToMrFujiHouse())).toEqual(['all']);
  });

  it('observes the encounter and rescue masks on live map-script passes, and filters held input on all passes', async () => {
    const frames: { frame: number; mask: string; state: string; map: string | undefined; mapScript: number;
      active: boolean; x: number; y: number; direction: string; jessie: string | null; james: string | null }[] = [];
    const passes: { frame: number; mask: string; mapScript: number }[] = [];
    const originalGameTick = host.gameTick;
    vi.spyOn(host, 'gameTick').mockImplementation(function (this: typeof host) {
      originalGameTick.call(this);
      const tower = host.gameMap.mapData?.name === 'PokemonTower7F';
      frames.push({ frame: frameNow(), mask: joyIgnore(), state: host.state, map: host.gameMap.mapData?.name,
        mapScript: getMapScript('PokemonTower7F'), active: !!getActiveScript(), x: host.player.mapStepX,
        y: host.player.mapStepY, direction: host.player.direction,
        jessie: tower ? `${npc('jessie').mapStepX},${npc('jessie').mapStepY}` : null,
        james: tower ? `${npc('james').mapStepX},${npc('james').mapStepY}` : null });
    });
    const story = await import('../story/pokemon_tower_7f');
    const originalMapScript = story.pokemonTower7FScript;
    vi.spyOn(story, 'pokemonTower7FScript').mockImplementation((...args: Parameters<typeof originalMapScript>) => {
      passes.push({ frame: frameNow(), mask: joyIgnore(), mapScript: getMapScript('PokemonTower7F') });
      return originalMapScript(...args);
    });
    const printed = watchPrints();
    const maskAt = (frame: number) => frames.find(sample => sample.frame === frame)?.mask;

    await enterJessieJamesSide(10, [strong()]);
    for (let i = 0; i < 2000 && !printedPrograms(printed.spy).includes('_PokemonTowerJessieJamesText1'); i++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed.spy)).toContain('_PokemonTowerJessieJamesText1');
    const text4Frame = printed.frames.get('_PokemonTowerJessieJamesText1')![0]!;
    expect(maskAt(text4Frame)).toBe('controls');
    for (let i = 0; i < 3000 && !(getMapScript('PokemonTower7F') === 1 && !getActiveScript()); i++) {
      tick(); await Promise.resolve();
    }
    expect([getMapScript('PokemonTower7F'), !!getActiveScript(), joyIgnore(), host.textBox.active])
      .toEqual([1, false, 'all', false]);

    const beforeA = [host.player.mapStepX, host.player.mapStepY, host.player.direction];
    for (let i = 0; i < 4; i++) {
      tick(['a']); await Promise.resolve();
      expect(joyHeld()).toBe(0);
    }
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.textBox.active, host.state])
      .toEqual([...beforeA, false, 'script']);
    expect(host.state).not.toBe('start_menu');
    expect(passes.some(pass => pass.mapScript === 1 && pass.mask === 'all')).toBe(true);
    tick([]); await Promise.resolve();

    for (let i = 0; i < 5000 && host.state !== 'battle'; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.state).toBe('battle');
    const text5Frame = printed.frames.get('PokemonTower7FText5')![0]!;
    expect(maskAt(text5Frame)).toBe('controls');
    const jessieFirstMove = frames.find(sample => sample.jessie === '10,9')?.frame;
    expect(jessieFirstMove).toBeDefined();
    const text5ControlsFrame = frames.find(sample => sample.frame >= jessieFirstMove! && sample.mask === 'controls')?.frame;
    expect(text5ControlsFrame).toBeDefined();
    expect(frames.filter(sample => sample.frame >= jessieFirstMove! && sample.frame < text5ControlsFrame!)
      .every(sample => sample.mask === 'all')).toBe(true); // Both walks and the pre-text Delay3 use PAD_BUTTONS | PAD_CTRL_PAD.
    const battleFrame = frames.find(sample => sample.state === 'battle')?.frame;
    expect(battleFrame).toBeDefined();
    expect(maskAt(battleFrame!)).toBe('none');

    await finishBattle();
    for (let i = 0; i < 3000 && !printedPrograms(printed.spy).includes('_PokemonTowerJessieJamesText4'); i++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed.spy)).toContain('_PokemonTowerJessieJamesText4');
    const text6Frame = printed.frames.get('_PokemonTowerJessieJamesText4')![0]!;
    expect(maskAt(text6Frame)).toBe('controls');
    for (let i = 0; i < 5000 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true);
    for (let i = 0; i < 2000 && host.textBox.isWaitingForInput; i++) { tick(pulseA()); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(false);
    for (let i = 0; i < 5000 && !(getMapScript('PokemonTower7F') === 3 && !getActiveScript()); i++) {
      tick(); await Promise.resolve();
    }
    expect([getMapScript('PokemonTower7F'), joyIgnore(), !!getActiveScript()]).toEqual([3, 'all', false]);
    const beforeDirection = [host.player.mapStepX, host.player.mapStepY, host.player.direction];
    for (let i = 0; i < 4; i++) {
      tick(['down', 'start']); await Promise.resolve();
      expect(joyHeld()).toBe(0);
    }
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.state])
      .toEqual([...beforeDirection, 'script']);
    expect(host.state).not.toBe('start_menu');
    expect(passes.some(pass => pass.mapScript === 3 && pass.mask === 'all')).toBe(true);

    for (let i = 0; i < 10000 && !(hasFlag(BEAT_JESSIE_JAMES) && getMapScript('PokemonTower7F') === 0
      && host.state === 'overworld' && !getActiveScript()); i++) { tick(); await Promise.resolve(); }
    expect([hasFlag(BEAT_JESSIE_JAMES), joyIgnore()]).toEqual([true, 'none']);
    expect(passes.some(pass => pass.mapScript === 4 && pass.mask === 'all')).toBe(true);
    expect(passes.some(pass => pass.mapScript === 0 && pass.mask === 'none')).toBe(true);

    await world('PokemonTower7F', 10, 4, []);
    host.player.direction = 'up';
    for (let i = 0; i < 100 && !host.textBox.active; i++) { tick(['a']); await Promise.resolve(); }
    expect(host.textBox.active).toBe(true);
    for (let i = 0; i < 2000 && !printedPrograms(printed.spy).includes('_PokemonTower7FMrFujiRescueText'); i++) {
      tick(); await Promise.resolve();
    }
    expect(printedPrograms(printed.spy)).toContain('_PokemonTower7FMrFujiRescueText');
    const rescueTextFrame = printed.frames.get('_PokemonTower7FMrFujiRescueText')![0]!;
    for (let i = 0; i < 3000 && !host.textBox.isWaitingForInput; i++) { tick(); await Promise.resolve(); }
    expect(host.textBox.isWaitingForInput).toBe(true);
    for (let i = 0; i < 5000 && host.gameMap.mapData?.name !== 'MrFujisHouse'; i++) {
      tick(pulseA()); await Promise.resolve();
    }
    expect(host.gameMap.mapData?.name).toBe('MrFujisHouse');
    const warpFrame = frameNow(); // The async warp load can finish between ticks, after the last sampled tower frame.
    const rescueAllFrame = frames.find(sample => sample.frame > rescueTextFrame && sample.mask === 'all')?.frame;
    expect(rescueAllFrame).toBeDefined();
    expect(passes.some(pass => pass.mapScript === 5)).toBe(true);
    expect(frames.filter(sample => sample.frame >= rescueAllFrame! && sample.frame < warpFrame)
      .every(sample => sample.mask === 'all')).toBe(true);
  });
});

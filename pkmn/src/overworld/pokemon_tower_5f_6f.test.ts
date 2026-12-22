// D2 checkpoint-04's scenes played through main.ts: 5F's purified zone and 6F's ghost Marowak (scripts/PokemonTower{5,6}F.asm).
import { createHash } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { A, isGhostBattle, POKEDEX_ORDER } from '../battle/battle_state';
import { createPokemon } from '../battle/data';
import { BattleAudio } from '../battle/battle_audio';
import { BattleMenuScreen } from '../battle/battle_menu_screen';
import { decodeBattleText } from '../battle/battle_text_codec';
import { renderBattleScreen } from '../battle/battle_screen_render';
import * as audio from '../audio';
import { getMapScript, hasFlag } from '../events';
import { joyIgnore } from '../input/joy_ignore';
import { isSeen } from '../pokedex_state';
import { getActiveScript } from '../script/script_controller';
import { debugSwitches, host, loadMainBattleRig, resetMainBattleRig, frameNow, mon, row, tick, until, world } from '../test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from '../test/overworld_random_pin';
import { getMapPaletteRegisters } from './map_palette';
import { noBattles } from './no_battles';
import { setRepelSteps } from './repel';
import type { Direction, GameButton } from '../core';
import type { TextBox } from '../text';

const live = host as typeof host & {
  renderScriptGbFade(): boolean;
  textBox: TextBox;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
};
const FLOOR5 = 'PokemonTower5F', FLOOR6 = 'PokemonTower6F';
const RESTLESS_SOUL = 0x91, MAROWAK_DEX = 105;
const pressA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const holdA = (): GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];
const at = () => [host.player.mapStepX, host.player.mapStepY];
const idle = () => host.state === 'overworld' && !getActiveScript() && !host.player.isBusy;
function regionHash(pixels: Uint8ClampedArray, x: number, y: number, width: number, height: number): string {
  const region = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++)
    region.set(pixels.subarray(((y + row) * 160 + x) * 4, ((y + row) * 160 + x + width) * 4), row * width * 4);
  return createHash('sha256').update(region).digest('hex').slice(0, 16);
}

/** Walk one square and let the pass after it run. Stops early if a battle or a script takes over. */
function step(dir: Direction): void {
  const from = at().join();
  for (let i = 0; i < 60 && at().join() === from && host.state === 'overworld'; i++) tick([dir]);
  expect(at().join(), `one step ${dir}`).not.toBe(from);
  for (let i = 0; i < 12 && (host.player.isBusy || i < 6); i++) tick();
}
function printed(): string[] {
  const programs: string[] = [];
  const print = live.textBox.print.bind(live.textBox);
  vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
    if ('program' in source) programs.push(source.program);
    print(source, options);
  });
  return programs;
}
async function saveAndContinue(): Promise<void> {
  const previous = globalThis.localStorage;
  let saved: string | null = null;
  globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
    removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
  try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
  await host.finishFade();
  host.state = 'overworld';
}
const atMenu = () => row(14).includes('FIGHT') && !host.session!.video.textBox.active;
function choose(option: 'fight' | 'item' | 'run'): void {
  until(atMenu, pressA, 10000);
  for (let i = 0; i < 12; i++) tick();
  const press = (button: GameButton) => { while (frameNow() % 4) tick(); tick([button]); for (let i = 0; i < 11; i++) tick(); };
  press('left'); press('up');
  if (option !== 'fight') press('down');
  if (option === 'run') press('right');
  press('a');
}
/** Walk onto the next square with every roll an encounter, but not the turn on the spot before it. */
function stepIntoBattle(dir: Direction): void {
  pinOverworldRandom(255);
  until(() => host.player.isMoving, () => [dir], 100);
  pinOverworldRandom(0);
  until(() => host.state === 'battle', () => [dir], 400);
}
/** Stand next to (10,16), step onto it, and fight on until the battle menu. */
async function meetMarowak(party = [mon(25, 60)], from: readonly [number, number, Direction] = [11, 16, 'left']): Promise<void> {
  pinOverworldRandom(255);
  await world(FLOOR6, from[0], from[1], party);
  expect(host.gameMap.isWalkable(2 * from[0], 2 * from[1]), `Tower 6F standing square ${from[0]},${from[1]}`).toBe(true);
  host.player.direction = from[2];
  until(() => at().join() === '10,16', () => [from[2]], 100);
  until(() => host.state === 'battle', pressA, 2000);
}
function finishBattle(press = pressA): void { until(() => host.state !== 'battle', press, 20000); }
function useOnlyItem(): void {
  choose('item');
  until(() => host.session!.state.mem[A.hJoy7] === 1, () => [], 1000);
  for (let i = 0; i < 24; i++) tick();
  tick(['a']); for (let i = 0; i < 4; i++) tick();
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => { resetMainBattleRig(); setRepelSteps(0); });
afterEach(() => { unpinOverworldRandom(); setRepelSteps(0); vi.restoreAllMocks(); });

describe("Pokémon Tower 5F's purified zone", () => {
  it('draws 24 frames out, 6 white and 24 in, with no other palette between, then opens text 7; the D-pad is dead until it closes', async () => {
    pinOverworldRandom(255);
    const texts = printed();
    await world(FLOOR5, 9, 8, [mon()]);
    host.player.direction = 'right';
    until(() => hasFlag('IN_PURIFIED_ZONE'), () => ['right'], 100);
    expect(at()).toEqual([10, 8]);
    const drawn: string[] = [];
    for (let i = 0; i < 100 && !live.textBox.active; i++) {
      tick(['right']);
      const owned = live.renderScriptGbFade(), registers = getMapPaletteRegisters();
      drawn.push(owned ? [registers.rBGP, registers.rOBP0, registers.rOBP1].map(v => v.toString(16)).join() : 'map');
      if (i < 54) expect(joyIgnore(), `frame ${i}`).toBe('dpad');
    }
    // home/fade.asm FadePal6, 7, 8; two Delay3; FadePal7, 6, 5 (the tick that opens the text draws the map again).
    const held = (palette: string, frames: number): string[] => Array(frames).fill(palette);
    expect(drawn.slice(0, 54)).toEqual([...held('90,80,90', 8), ...held('40,40,40', 8), ...held('0,0,0', 8 + 6),
      ...held('40,40,40', 8), ...held('90,80,90', 8), ...held('e4,d0,e0', 8)]);
    expect(drawn.slice(54).every(frame => frame === 'map')).toBe(true);
    expect(drawn.length - 54).toBeLessThanOrEqual(2);
    for (let i = 0; i < 40; i++) tick(['right']);
    expect(at()).toEqual([10, 8]);
    until(idle, holdA, 3000);
    expect([texts, joyIgnore()]).toEqual([['PokemonTower5FPurifiedZoneText'], 'none']);
  });

  it.each([['left', 9, 8, 'right'], ['right', 12, 9, 'left'], ['below', 10, 10, 'up']] as const)(
    'entered from the %s, heals HP, PP and status; a step inside does nothing; leaving and returning heals again', async (_side, x, y, dir) => {
      pinOverworldRandom(255);
      const texts = printed();
      const hurt = mon(); hurt.currentHp = 5; hurt.status = 'PAR'; hurt.moves[0]!.pp = 0;
      const full = () => [hurt.currentHp === hurt.maxHp, hurt.status, hurt.moves[0]!.pp === hurt.moves[0]!.maxPp];
      await world(FLOOR5, x, y, [hurt]);
      host.player.direction = dir;
      until(() => hasFlag('IN_PURIFIED_ZONE'), () => [dir], 100);
      until(idle, holdA, 3000);
      expect([full(), texts.length]).toEqual([[true, null, true], 1]);

      hurt.currentHp = 5;
      step(dir === 'up' ? 'up' : dir); // all three entries have a second zone square ahead
      for (let i = 0; i < 60; i++) tick();
      expect([hurt.currentHp, texts.length, hasFlag('IN_PURIFIED_ZONE'), noBattles()]).toEqual([5, 1, true, true]);

      const back: Direction = dir === 'up' ? 'down' : dir === 'left' ? 'right' : 'left';
      step(back); step(back);
      for (let i = 0; i < 20; i++) tick();
      expect([at(), hasFlag('IN_PURIFIED_ZONE'), noBattles()]).toEqual([[x, y], false, false]);
      until(() => hasFlag('IN_PURIFIED_ZONE'), () => [dir], 100);
      until(idle, holdA, 3000);
      expect([full(), texts.length]).toEqual([[true, null, true], 2]);
    });

  it('a save made inside continues inside without a second heal', async () => {
    pinOverworldRandom(255);
    const texts = printed();
    await world(FLOOR5, 10, 8, [mon()]);
    until(() => hasFlag('IN_PURIFIED_ZONE'), () => [], 100);
    until(idle, holdA, 3000);
    await saveAndContinue();
    host.playerParty[0]!.currentHp = 3;
    for (let i = 0; i < 120; i++) tick();
    expect([host.gameMap.mapData?.name, at(), host.playerParty[0]!.currentHp, texts.length, noBattles()])
      .toEqual([FLOOR5, [10, 8], 3, 1, true]);
  });

  it('meets nothing inside or on the first step out, and a ghost on the next step', async () => {
    pinOverworldRandom(255);
    await world(FLOOR5, 10, 8, [mon()]);
    until(() => hasFlag('IN_PURIFIED_ZONE'), () => [], 100);
    until(idle, holdA, 3000);
    pinOverworldRandom(0); // every roll is an encounter now
    step('right'); expect(host.state).toBe('overworld');
    step('left'); expect(host.state).toBe('overworld');
    step('left'); expect([host.state, at(), noBattles()]).toEqual(['overworld', [9, 8], false]);
    until(() => host.state === 'battle', () => ['left'], 400);
    expect(at()).toEqual([8, 8]);
  });

  it('a battle lost on the step in blacks out without running the zone script', async () => {
    const texts = printed();
    const weak = mon(); weak.currentHp = 1; weak.status = 'PSN';
    await world(FLOOR5, 9, 8, [weak]);
    stepIntoBattle('right');
    expect(at()).toEqual([10, 8]);
    choose('fight');
    finishBattle();
    expect([host.state, hasFlag('IN_PURIFIED_ZONE'), noBattles(), texts]).toEqual(['transition', false, false, []]);
  });

  it('a wild Cubone there is an unidentified ghost', async () => {
    await world(FLOOR5, 5, 9, [mon()]);
    host.startBattle(createPokemon('Cubone', 20)!);
    until(() => host.state === 'battle', () => [], 1000);
    until(atMenu, pressA, 10000);
    expect([isGhostBattle(host.session!.state), host.session!.state.frontPic]).toEqual([true, 'ghost']);
    choose('run');
    finishBattle();
    expect(isSeen(104)).toBe(true);
  });

  it('gives the hidden Elixer once, from (4,11) facing the wall at (4,12)', async () => {
    pinOverworldRandom(255);
    await world(FLOOR5, 4, 11, [mon()]);
    host.player.direction = 'down';
    for (let i = 0; i < 600 && host.bag.getCount('ELIXER') === 0; i++) tick(holdA());
    expect(host.bag.getCount('ELIXER')).toBe(1);
    for (let i = 0; i < 600; i++) tick(frameNow() % 8 < 4 ? ['b'] : []);
    await saveAndContinue();
    host.player.direction = 'down';
    for (let i = 0; i < 400; i++) tick(holdA());
    expect(host.bag.getCount('ELIXER')).toBe(1);
  });
});

describe("Pokémon Tower 6F's ghost Marowak", () => {
  it.each([['the right', 11, 16, 'left'], ['above', 10, 15, 'down']] as const)(
    'met from %s with Pikachu behind: RUN walks the player to (11,16), and stepping back meets it again', async (_side, x, y, dir) => {
      const texts = printed();
      const cries = vi.spyOn(BattleAudio.prototype, 'play');
      const lead = mon(25, 60); lead.status = 'PSN'; lead.currentHp = 50;
      await meetMarowak([lead], [x, y, dir]);
      expect(host.pikachuFollower.visible).toBe(true);
      const state = host.session!.state;
      until(atMenu, pressA, 10000);
      expect([state.wCurOpponent, state.wCurEnemyLevel, isGhostBattle(state), state.frontPic, texts])
        .toEqual([RESTLESS_SOUL, 30, true, 'ghost', ['PokemonTower6FBeGoneText']]);
      expect(POKEDEX_ORDER[state.wEnemyMonSpecies - 1]).toBe(MAROWAK_DEX);
      expect(cries.mock.calls.some(([sound]) => sound.id >= 0x14 && sound.id < 0x41)).toBe(false);
      choose('run');
      finishBattle();
      expect(isSeen(MAROWAK_DEX)).toBe(true);
      const hp = host.playerParty[0]!.currentHp, steps = host.ow.stepCounter;
      pinOverworldRandom(0); // the pushed step rolls nothing
      let pushed = false;
      for (let i = 0; i < 400 && !(pushed && idle()); i++) {
        tick(['left']); // a held D-pad changes nothing until the script is over
        if (at()[0] === 11) pushed = true;
        if (pushed && getMapScript(FLOOR6) === 0) break;
      }
      expect([at(), host.player.direction, host.state, getMapScript(FLOOR6), joyIgnore(), hasFlag('BEAT_GHOST_MAROWAK'),
        host.playerParty[0]!.currentHp, host.ow.stepCounter])
        .toEqual([[11, 16], 'right', 'overworld', 0, 'none', false, hp, steps]);
      pinOverworldRandom(255);
      until(() => host.state === 'battle', () => at()[0] === 10 ? pressA() : ['left'], 3000);
      expect(texts).toEqual(['PokemonTower6FBeGoneText', 'PokemonTower6FBeGoneText']);
    });

  it('comes whatever Repel, the encounter cooldown and the Encounters OFF switch say', async () => {
    debugSwitches.noEncounters = true;
    pinOverworldRandom(255);
    await world(FLOOR6, 11, 16, [mon(25, 100)]);
    setRepelSteps(100); host.ow.encounterCooldown = 3;
    host.player.direction = 'left';
    until(() => host.state === 'battle', () => at()[0] === 10 ? pressA() : ['left'], 2000);
    expect(host.session!.state.wCurOpponent).toBe(RESTLESS_SOUL);
  });

  it('with the Scope, starts from the walkable 6F square and shows GHOST, the unveiling, Marowak, and the battle sound', async () => {
    host.bag.add('SILPH_SCOPE');
    const names: [string, string][] = [];
    const samples: { hash: string; obp1: number; sprite: string | null; spriteX: number; spriteY: number; spriteAttributes: number }[] = [];
    let unveiling = false;
    const originalPrint = BattleMenuScreen.prototype.printText;
    vi.spyOn(BattleMenuScreen.prototype, 'printText').mockImplementation(function* (this: BattleMenuScreen, program, bindings, options) {
      const session = host.session;
      if (session?.video === this) names.push([program, decodeBattleText(session.state.mem, A.wEnemyMonNick)]);
      if (program === 'WildMonAppearedText') unveiling = false;
      yield* originalPrint.call(this, program, bindings, options);
      if (program === 'UnveiledGhostText') unveiling = true;
    });
    const sounds = vi.spyOn(BattleAudio.prototype, 'play');
    await meetMarowak([mon(25, 60)]);
    const session = host.session!;
    for (let frame = 0; frame < 10000 && !atMenu(); frame++) {
      tick(pressA());
      if (unveiling) {
        const pixels = renderBattleScreen(session.screen, session.renderTiles);
        const oam = Array.from({ length: 40 }, (_, slot) => session.screen.oam(slot))
          .map(entry => ({ ...entry, picture: session.screen.spriteSlot(entry.tile)?.picture ?? null }))
          .find(entry => entry.x >= 0x68 && entry.x < 0xa0 && entry.y >= 16 && entry.y < 0x80
            && (entry.picture === 'ghost' || entry.picture === 'front/105'));
        samples.push({ hash: regionHash(pixels, 96, 0, 64, 72), obp1: session.screen.obp1,
          sprite: oam?.picture ?? null, spriteX: oam?.x ?? 0, spriteY: oam?.y ?? 0,
          spriteAttributes: oam?.attributes ?? 0 });
      }
    }
    expect(atMenu()).toBe(true);
    expect(names.filter(([program]) => ['EnemyAppearedText', 'UnveiledGhostText', 'WildMonAppearedText'].includes(program)))
      .toEqual([['EnemyAppearedText', 'GHOST'], ['UnveiledGhostText', 'GHOST'], ['WildMonAppearedText', 'MAROWAK']]);
    expect(session.textLog.map(entry => entry.label)).toEqual(expect.arrayContaining([
      'EnemyAppearedText', 'UnveiledGhostText', 'WildMonAppearedText',
    ]));
    expect(samples.length).toBe(182);
    expect(new Set(samples.map(sample => sample.hash)).size).toBeGreaterThan(4);
    expect(samples.some(sample => sample.sprite === 'ghost')).toBe(true);
    expect(samples.some(sample => sample.sprite === 'front/105' && sample.obp1 === 0)).toBe(true);
    expect(samples.find(sample => sample.sprite === 'ghost')).toMatchObject({ spriteX: 0x70, spriteY: 24, spriteAttributes: 0x14 });
    expect(samples.find(sample => sample.sprite === 'front/105' && sample.obp1 === 0))
      .toMatchObject({ spriteX: 0x70, spriteY: 24, spriteAttributes: 0x14 });
    expect(sounds.mock.calls.map(([sound]) => sound.id)).toContain(0xe9);
    expect(sounds.mock.calls.some(([sound]) => sound.id >= 0x14 && sound.id < 0x41)).toBe(false);
  });

  it('with the Scope, a Master Ball shows the missed ghost result, is spent, and leaves Marowak in battle', async () => {
    host.bag.items = [{ id: 'MASTER_BALL', count: 1 }, { id: 'SILPH_SCOPE', count: 1 }];
    await meetMarowak();
    const session = host.session!;
    until(atMenu, pressA, 10000);
    expect([isGhostBattle(session.state), session.state.quantityInBag(0x48)]).toEqual([false, 1]);
    useOnlyItem();
    until(() => session.textLog.some(text => text.label === 'ItemUseBallText00'), pressA, 10000);
    until(atMenu, pressA, 10000);
    expect([session.state.quantityInBag(1), session.state.quantityInBag(0x48), host.playerParty.length,
      session.textLog.map(text => text.label).filter(label => label.startsWith('ItemUseBallText'))])
      .toEqual([0, 1, 1, ['ItemUseBallText00']]);
  });

  it('with the Scope, RUN exits from 6F to the square on the right without setting the win flag', async () => {
    host.bag.add('SILPH_SCOPE');
    await meetMarowak([mon(25, 100)]);
    const session = host.session!;
    until(atMenu, pressA, 10000);
    expect(isGhostBattle(session.state)).toBe(false);
    choose('run');
    finishBattle(pressA);
    until(() => at()[0] === 11 && idle(), pressA, 5000);
    expect([host.state, at(), host.player.direction, hasFlag('BEAT_GHOST_MAROWAK'), getMapScript(FLOOR6)])
      .toEqual(['overworld', [11, 16], 'right', false, 0]);
  });

  it('with the Scope, a win plays the departed cry, waits 30 frames, sets the flag, and survives CONTINUE', async () => {
    host.bag.add('SILPH_SCOPE');
    const printTimes: { program: string; at: number }[] = [];
    const print = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printTimes.push({ program: source.program, at: frameNow() });
      print(source, options);
    });
    let cryFinishedAt = -1, cried: number | null = null;
    const playCry = audio.playCry;
    vi.spyOn(audio, 'playCry').mockImplementation(species => {
      cried = species;
      return (function* () { yield* playCry(species); cryFinishedAt = frameNow(); })();
    });
    await meetMarowak([mon(25, 100)]);
    until(atMenu, pressA, 10000);
    choose('fight');
    finishBattle(pressA);
    until(() => printTimes.some(entry => entry.program === 'PokemonTower6FGhostWasCubonesMotherText'), pressA, 10000);
    until(() => cryFinishedAt >= 0, pressA, 10000);
    until(() => printTimes.some(entry => entry.program === 'PokemonTower6FSoulWasCalmedText'), pressA, 10000);
    const first = printTimes.find(entry => entry.program === 'PokemonTower6FGhostWasCubonesMotherText')!;
    const second = printTimes.find(entry => entry.program === 'PokemonTower6FSoulWasCalmedText')!;
    expect([cried, second.at - cryFinishedAt]).toEqual([RESTLESS_SOUL, 30]);
    expect([first.program, second.program]).toEqual([
      'PokemonTower6FGhostWasCubonesMotherText', 'PokemonTower6FSoulWasCalmedText',
    ]);
    until(idle, pressA, 5000);
    expect([host.state, at(), hasFlag('BEAT_GHOST_MAROWAK'), getMapScript(FLOOR6), joyIgnore()])
      .toEqual(['overworld', [10, 16], true, 0, 'none']);
    await saveAndContinue();
    expect([host.gameMap.mapData?.name, at(), host.state, hasFlag('BEAT_GHOST_MAROWAK')])
      .toEqual([FLOOR6, [10, 16], 'overworld', true]);
    step('right');
    expect([at(), host.state, hasFlag('BEAT_GHOST_MAROWAK')]).toEqual([[11, 16], 'overworld', true]);
  });

  it('with the Scope, a loss resets 6F and blacks out at the configured Pokémon Center', async () => {
    const weak = mon(); weak.currentHp = 1; weak.status = 'PSN';
    live.lastBlackoutWarp = { destMap: 'LavenderTown', destWarpId: 0 };
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    host.bag.add('SILPH_SCOPE');
    await meetMarowak([weak]);
    until(atMenu, pressA, 10000);
    choose('fight');
    finishBattle(pressA);
    expect([host.state, at(), getMapScript(FLOOR6), joyIgnore(), hasFlag('BEAT_GHOST_MAROWAK')])
      .toEqual(['transition', [10, 16], 0, 'none', false]);
    for (let frame = 0; frame < 3000 && host.state !== 'overworld'; frame++) {
      tick(pressA());
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    expect(host.state).toBe('overworld');
    expect([host.gameMap.mapData?.name, at(), host.playerParty[0]!.currentHp === host.playerParty[0]!.maxHp])
      .toEqual(['LavenderTown', [3, 6], true]);
  });

  it('dodges a ball and stays', async () => {
    await meetMarowak();
    host.bag.items = [];
    const session = host.session!;
    session.state.mem[A.wNumBagItems] = 1; session.state.mem[A.wNumBagItems + 1] = 1; // a MASTER BALL
    session.state.mem[A.wNumBagItems + 2] = 1; session.state.mem[A.wNumBagItems + 3] = 0xff;
    useOnlyItem();
    until(() => session.textLog.some(text => text.label === 'ItemUseBallText00'), pressA, 4000);
    until(atMenu, pressA, 4000);
    expect([host.state, host.playerParty.length, session.state.mem[A.wNumBagItems]]).toEqual(['battle', 1, 0]);
  });

  it('a POKé DOLL counts as beating it: both texts around its cry, and the trigger stays off after reload', async () => {
    const texts = printed();
    const events: string[] = [];
    const cry = audio.playCry;
    vi.spyOn(audio, 'playCry').mockImplementation(species => { events.push(`cry ${species} after ${texts.length}`); return cry(species); });
    host.bag.items = [{ id: 'POKE_DOLL', count: 1 }];
    await meetMarowak();
    until(atMenu, pressA, 10000);
    useOnlyItem();
    finishBattle();
    until(idle, holdA, 5000);
    expect(texts).toEqual(['PokemonTower6FBeGoneText', 'PokemonTower6FGhostWasCubonesMotherText', 'PokemonTower6FSoulWasCalmedText']);
    expect(events).toEqual([`cry ${RESTLESS_SOUL} after 2`]);
    expect([at(), hasFlag('BEAT_GHOST_MAROWAK'), getMapScript(FLOOR6), joyIgnore()]).toEqual([[10, 16], true, 0, 'none']);

    await saveAndContinue();
    for (let i = 0; i < 120; i++) tick();
    expect([hasFlag('BEAT_GHOST_MAROWAK'), host.state, at(), texts.length]).toEqual([true, 'overworld', [10, 16], 3]);
    step('right');
    expect([host.gameMap.mapData?.name, at(), host.state]).toEqual([FLOOR6, [11, 16], 'overworld']);
    step('left');
    expect([at(), host.state, hasFlag('BEAT_GHOST_MAROWAK')]).toEqual([[10, 16], 'overworld', true]);
  });

  it('a POKé DOLL after one of the party fainted does not count: wBattleResult is still 1', async () => {
    const texts = printed();
    const weak = mon(19, 20); weak.currentHp = 1; weak.status = 'PSN';
    host.bag.items = [{ id: 'POKE_DOLL', count: 1 }];
    await meetMarowak([weak, mon(25, 60)]);
    choose('fight');
    const session = host.session!;
    until(() => session.foreground === 'party', pressA, 10000);
    for (let i = 0; i < 24; i++) tick();
    tick(['down']); for (let i = 0; i < 11; i++) tick();
    until(() => session.state.wPlayerMonNumber === 1 && atMenu(), pressA, 10000);
    useOnlyItem();
    finishBattle();
    until(() => at()[0] === 11 && idle(), () => [], 2000);
    expect([host.bag.getCount('POKE_DOLL'), hasFlag('BEAT_GHOST_MAROWAK'), host.player.direction, getMapScript(FLOOR6), texts])
      .toEqual([0, false, 'right', 0, ['PokemonTower6FBeGoneText']]);
  });

  it('losing to poison blacks out with the script state and mask reset, nothing beaten and no push', async () => {
    const weak = mon(); weak.currentHp = 1; weak.status = 'PSN';
    pinOverworldRandom(255);
    const texts = printed();
    await world(FLOOR6, 10, 16, [weak]);
    until(() => host.state === 'battle', pressA, 2000);
    choose('fight');
    finishBattle();
    expect([host.state, getMapScript(FLOOR6), joyIgnore(), hasFlag('BEAT_GHOST_MAROWAK'), at(), texts])
      .toEqual(['transition', 0, 'none', false, [10, 16], ['PokemonTower6FBeGoneText']]);
    for (let i = 0; i < 3000 && host.state !== 'overworld'; i++) { tick(); await new Promise(resolve => setTimeout(resolve, 0)); }
    expect([host.state, host.gameMap.mapData?.name === FLOOR6, host.playerParty[0]!.currentHp === host.playerParty[0]!.maxHp])
      .toEqual(['overworld', false, true]);
    const from = at().join();
    for (let i = 0; i < 80 && at().join() === from; i++) tick(['down']);
    for (let i = 0; i < 80 && at().join() === from; i++) tick(['left']);
    expect(at().join()).not.toBe(from); // the player has control
  });

  it('a random battle lost on the step onto (10,16) does not start it', async () => {
    const texts = printed();
    const weak = mon(); weak.currentHp = 1; weak.status = 'PSN';
    await world(FLOOR6, 11, 16, [weak]);
    stepIntoBattle('left');
    expect([at(), host.session!.state.wCurOpponent === RESTLESS_SOUL]).toEqual([[10, 16], false]);
    choose('fight');
    finishBattle();
    expect([host.state, getMapScript(FLOOR6), texts]).toEqual(['transition', 0, []]);
  });
});

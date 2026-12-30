vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: {
  getItem: () => null, setItem() {}, removeItem() {},
} }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import * as input from './input';
import * as renderer from './renderer';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import type { Direction, GameButton } from './core';
import { getMapScript, hasFlag, restoreFlags } from './events';
import { getMapMusic } from './main';
import { getOwnedList, getSeenList, restorePokedex } from './pokedex_state';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript } from './script/script_controller';
import { TextBox } from './text/textbox';
import { MapDialogue } from './text/map_dialogue';
import { depositMon } from './pokemon_transfers';
import { canUseEscapeRope } from './overworld/escape_rope';
import { initializeToggleableObjectFlags, isObjectHidden, toggleableObjectIndex } from './overworld/toggleable_objects';
import { fightingDojoScript } from './overworld/fighting_dojo';
import { updateSprites } from './overworld/sprites';
import { joyIgnore, setJoyIgnore } from './input/joy_ignore';
import { EVENT_BEAT_KARATE_MASTER, EVENT_DEFEATED_FIGHTING_DOJO, EVENT_GOT_HITMONCHAN, EVENT_GOT_HITMONLEE,
  FIGHTING_DOJO, FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE } from './story/fighting_dojo';
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, frameNow, gameLoopFrame, world } from './test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from './test/overworld_random_pin';

const live = host as typeof host & { textBox: TextBox; defeatedTrainers: Set<string> };
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const activeCommand = () => getActiveScript()?.commands[getActiveScript()!.index];
const programOf = (source: unknown): string | undefined => source && typeof source === 'object'
  && 'program' in source && typeof source.program === 'string' ? source.program : undefined;
const programs = (spy: { mock: { calls: unknown[][] } }): string[] => spy.mock.calls.flatMap(([source]) => {
  const program = programOf(source); return program ? [program] : [];
});
const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];

const battlePulse = (): GameButton[] => {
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
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); pinOverworldRandom(255);
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
  initializeToggleableObjectFlags(); restorePokedex([25], [25]); live.defeatedTrainers.clear();
  setJoyIgnore('none'); host.startScript([]); tick(); host.state = 'overworld';
});
afterEach(() => { unpinOverworldRandom(); host.reset(); vi.restoreAllMocks(); });

function tap(button: GameButton): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick([button]); tick(); tick();
}

function pressA(): number {
  for (let attempt = 0; attempt < 64; attempt++) {
    tick(); const pressedAt = frameNow(); tick(['a']); tick(['a']);
    if (live.textBox.active || getActiveScript()) return pressedAt;
    tick();
  }
  throw new Error(`A did not start at ${at().join(',')} state=${host.state}`);
}

function finishText(limit = 12000): void {
  for (let frame = 0; frame < limit; frame++) {
    if (host.state === 'overworld' && !getActiveScript() && !live.textBox.active && joyIgnore() === 'none') return;
    if (live.textBox.active && live.textBox.isWaitingForInput) tap('a');
    else tick();
  }
  throw new Error(`text did not close at ${at().join(',')} state=${host.state} joy=${joyIgnore()}`);
}

function place(x: number, y: number, facing: Direction): void {
  host.player.setTilePosition(2 * x, 2 * y); host.player.direction = facing;
  host.ow.doorExitStep = false; host.ow.justWarped = false;
  updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
}

function markBlackbelt1Beaten(): void {
  live.defeatedTrainers.add('FightingDojo:blackbelt1');
  const first = host.overworldDeps().npcs.find(npc => npc.data.id === 'blackbelt1');
  if (first) first.data.defeated = true;
}

async function moveOne(direction: Direction, x: number, y: number): Promise<void> {
  for (let frame = 0; frame < 120 && (host.player.mapStepX !== x || host.player.mapStepY !== y); frame++) {
    tick([direction]); await Promise.resolve();
  }
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x, y]);
  for (let frame = 0; frame < 100 && host.player.isMoving; frame++) { tick(); await Promise.resolve(); }
  expect(host.player.isMoving).toBe(false);
}

async function waitForMap(mapName: string, direction: Direction): Promise<void> {
  for (let frame = 0; frame < 500 && host.gameMap.mapData?.name !== mapName; frame++) {
    tick([direction]); await Promise.resolve();
  }
  for (let frame = 0; frame < 500 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); frame++) {
    tick(); await Promise.resolve();
  }
  expect(host.gameMap.mapData?.name).toBe(mapName);
  expect(host.state).toBe('overworld');
}

function proveIdleAndStep(): void {
  expect([host.state, getActiveScript(), live.textBox.active, joyIgnore(), input.joyHeldAtRead()])
    .toEqual(['overworld', null, false, 'none', 0]);
  const x = host.player.mapStepX, y = host.player.mapStepY;
  const people = host.overworldDeps().npcs;
  const move = ([['up', x, y - 1], ['down', x, y + 1], ['left', x - 1, y], ['right', x + 1, y]] as const)
    .find(([, nx, ny]) => host.gameMap.isWalkable(nx * 2, ny * 2) && !host.gameMap.getWarpAt(nx * 2, ny * 2)
      && !people.some(npc => !npc.hidden && npc.mapStepX === nx && npc.mapStepY === ny));
  expect(move, `step from ${at().join(',')}`).toBeDefined();
  if (!move) return;
  for (let frame = 0; frame < 150 && host.player.mapStepX === x && host.player.mapStepY === y; frame++) tick([move[0]]);
  expect(at()).not.toEqual([host.gameMap.mapData?.name, x, y]);
  for (let frame = 0; frame < 4; frame++) tick();
  expect([host.state, getActiveScript(), joyIgnore(), input.joyHeldAtRead()]).toEqual(['overworld', null, 'none', 0]);
}

function proveControlReturned(): void {
  expect([host.state, getActiveScript(), live.textBox.active, joyIgnore(), input.joyHeldAtRead()])
    .toEqual(['overworld', null, false, 'none', 0]);
}

function freshDojo(mapStep: { x: number; y: number }, party = [mon()]): Promise<void> {
  host.playerParty.length = 0; host.boxes.forEach(box => box.splice(0)); host.currentPcBox = 0;
  return world(FIGHTING_DOJO, mapStep.x, mapStep.y, party);
}

function answerChoice(answer: 'yes' | 'no'): void {
  if (activeCommand()?.type !== 'yesNoChoice') throw new Error(`no question is active: ${activeCommand()?.type}`);
  if (answer === 'no') tap('down');
  tap('a');
  // The menu remains the active command for its 15-frame joypad delay after a press.
  // Let the script leave this question before a later conversation driver can answer again.
  for (let frame = 0; frame < 16; frame++) tick();
}

function converse(answers: ('yes' | 'no')[], typing: GameButton[] = ['a', 'a', 'a', 'start'], label = ''): void {
  let watched: unknown; let answered: unknown; let wait = 0; let naming = 0; let started = false;
  for (let frame = 0; frame < 30000; frame++) {
    const active = getActiveScript();
    const command = active?.commands[active.index] as { type?: string } | undefined;
    if (active) started = true;
    let pressed: GameButton[] = [];
    if (host.state === 'naming_screen') {
      const n = naming++; if (n % 4 === 0) pressed = [typing[Math.min(typing.length - 1, (n / 4) | 0)]!];
    } else if (command?.type === 'yesNoChoice') {
      if (command !== answered) {
        if (command !== watched) { watched = command; wait = 0; }
        wait++;
        if (wait > 8) {
          const choice = answers[0]; if (!choice) throw new Error(`unexpected Dojo yes/no for ${label} at ${at().join(',')} state=${host.state}`);
          if (choice === 'yes' && wait % 4 === 0) { pressed = ['a']; answered = command; answers.shift(); }
          if (choice === 'no') {
            if (wait % 8 === 1) pressed = ['down'];
            else if (wait % 8 === 5) { pressed = ['a']; answered = command; answers.shift(); }
          }
        }
      }
    } else pressed = frameNow() % 8 < 4 ? ['a'] : [];
    tick(pressed);
    if (started && host.state === 'overworld' && !getActiveScript()) { for (let i = 0; i < 8; i++) tick(); return; }
  }
  throw new Error(`Dojo conversation stopped at ${at().join(',')} state=${host.state} text=${live.textBox.active}`);
}

async function walkOne(direction: Direction, trace: string[]): Promise<void> {
  const [mapName, x, y] = at();
  const destination = { up: [x, y - 1], down: [x, y + 1], left: [x - 1, y], right: [x + 1, y] }[direction];
  for (let frame = 0; frame < 120 && (host.player.mapStepX !== destination[0] || host.player.mapStepY !== destination[1]); frame++) {
    tick([direction]); await Promise.resolve();
    if (host.player.mapStepX !== x || host.player.mapStepY !== y)
      trace.push(`${host.gameMap.mapData?.name} (${host.player.mapStepX},${host.player.mapStepY}) ${host.state}`);
  }
  expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY], trace.join('\n'))
    .toEqual([mapName, destination[0], destination[1]]);
  for (let frame = 0; frame < 100 && host.player.isMoving; frame++) { tick(); await Promise.resolve(); }
  trace.push(`${host.gameMap.mapData?.name} (${host.player.mapStepX},${host.player.mapStepY}) ${host.state}`);
  expect(host.player.isMoving, trace.join('\n')).toBe(false);
}

async function waitForBattle(limit = 12000): Promise<void> {
  for (let frame = 0; frame < limit && host.state !== 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
  expect(host.state).toBe('battle');
}

async function winBattle(): Promise<number> {
  let lastBattleFrame = frameNow();
  for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) {
    lastBattleFrame = frameNow(); tick(battlePulse()); await Promise.resolve();
  }
  for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) { tick(); await Promise.resolve(); }
  expect(host.state).toBe('overworld');
  return lastBattleFrame + 1; // W is the frame after the last battle VBlank
}

async function reachQuestionViaRenderedPage(drawSprite: ReturnType<typeof vi.spyOn>): Promise<number> {
  const counts: number[] = [];
  const pokedex = (host as typeof host & { pokedexMenu: { showData: (...args: unknown[]) => void } }).pokedexMenu;
  const show = vi.spyOn(pokedex, 'showData');
  show.mockClear();
  for (let frame = 0; frame < 1000 && !show.mock.calls.length; frame++) { gameLoopFrame(); await Promise.resolve(); }
  expect(show).toHaveBeenCalled(); expect(host.state).toBe('field_pokedex');
  // ShowPokedexData starts the species cry; the page ignores buttons until that cry ends.
  for (let frame = 0; frame < 120 && !audio.isSoundFinished(); frame++) { gameLoopFrame(); await Promise.resolve(); }
  for (let attempt = 0; attempt < 8 && host.state !== 'field_pokedex_return'; attempt++) {
    while (frameNow() % 4 !== 0) gameLoopFrame();
    drawSprite.mockClear(); gameLoopFrame(['a']);
    if (host.state === 'field_pokedex_return') counts.push(drawSprite.mock.calls.length);
    else for (let release = 0; release < 4; release++) gameLoopFrame();
  }
  expect(host.state).toBe('field_pokedex_return');
  for (let frame = 0; frame < 9; frame++) {
    drawSprite.mockClear(); gameLoopFrame(); counts.push(drawSprite.mock.calls.length);
  }
  expect(counts).toHaveLength(10);
  expect(counts).toEqual(Array(10).fill(0));
  drawSprite.mockClear(); gameLoopFrame();
  expect(drawSprite.mock.calls.length).toBeGreaterThan(0);
  for (let frame = 0; frame < 500 && activeCommand()?.type !== 'yesNoChoice'; frame++) {
    drawSprite.mockClear();
    const press = live.textBox.active && live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] as GameButton[] : [];
    gameLoopFrame(press); await Promise.resolve();
  }
  expect(activeCommand()?.type).toBe('yesNoChoice');
  expect(live.textBox.active).toBe(true);
  return drawSprite.mock.calls.length;
}

it('walks into and out of the Dojo by both mats with Pikachu and continues on both mats and at (5,4)', async () => {
  const saveData = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => saveData.set(key, value), removeItem: (key: string) => saveData.delete(key) });
  const sfx = vi.spyOn(audio, 'playSFX');
  await world('SaffronCity', 26, 4, [mon()]); host.player.direction = 'up'; sfx.mockClear();
  await waitForMap(FIGHTING_DOJO, 'up');
  expect([at(), getMapMusic(FIGHTING_DOJO), getMapPalette(FIGHTING_DOJO), host.pikachuFollower.visible])
    .toEqual([[FIGHTING_DOJO, 4, 11], 'cities1', 'SAFFRON', true]);
  expect(sfx).toHaveBeenCalledWith('go_inside'); proveIdleAndStep();
  for (const [x, destinationX] of [[4, 26], [5, 26]] as const) {
    await world(FIGHTING_DOJO, x, 10, [mon()]); host.player.direction = 'down'; sfx.mockClear();
    await waitForMap('SaffronCity', 'down');
    expect([host.player.mapStepX, host.player.mapStepY, getMapMusic('SaffronCity'), getMapPalette('SaffronCity'),
      host.pikachuFollower.visible]).toEqual([destinationX, 4, 'cities1', 'SAFFRON', true]);
    expect(sfx).toHaveBeenCalledWith('go_outside'); proveIdleAndStep();
  }
  for (const [x, y] of [[4, 11], [5, 4]] as const) {
    await freshDojo({ x, y });
    if (x === 5) markBlackbelt1Beaten();
    host.writeSave(); host.reset();
    await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
    for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); }
    expect([at(), getMapScript(FIGHTING_DOJO), getActiveScript(), joyIgnore()]).toEqual([[FIGHTING_DOJO, x, y], 0, null, 'none']);
    proveIdleAndStep();
  }
});

it.each([
  { x: 4, y: 3, route: 'left' as const, facing: 'up' as const }, { x: 5, y: 4, route: 'talk' as const, facing: 'up' as const },
  { x: 6, y: 3, route: 'talk' as const, facing: 'left' as const }, { x: 5, y: 2, route: 'talk' as const, facing: 'down' as const },
])('beats the Master from ($x,$y), pins the measured scene and marks all four Blackbelts', async ({ x, y, route, facing }) => {
  const party = [mon(25, 100)];
  let T: number;
  const master = () => host.overworldDeps().npcs.find(npc => npc.data.id === 'karate_master')!;
  const print = vi.spyOn(TextBox.prototype, 'print');
  const music: string[] = []; const musicFrames: number[] = []; const musicWithBox: boolean[] = [];
  vi.spyOn(audio, 'stopMusic').mockImplementation(() => { music.push('stop'); });
  vi.spyOn(audio, 'playMusic').mockImplementation(async (...args) => { music.push(args.join(' ')); musicFrames.push(frameNow()); musicWithBox.push(live.textBox.active); });
  if (route === 'left') {
    await freshDojo({ x: 4, y: 4 }, party); markBlackbelt1Beaten();
    await moveOne('up', 4, 3);
    T = frameNow();
  } else {
    await freshDojo({ x, y }, party); markBlackbelt1Beaten(); host.player.direction = facing;
    T = pressA() + 3;
  }
  let openFrame: number | undefined; let textFrame: number | undefined;
  for (let frame = 0; frame < 1200; frame++) {
    tick(); await Promise.resolve();
    if (openFrame === undefined && live.textBox.active) openFrame = frameNow();
    if (textFrame === undefined && programs(print).includes('FightingDojoKarateMasterText.Text')) textFrame = frameNow();
    if (music.length === 2 && live.textBox.isWaitingForInput) break;
    if (live.textBox.isWaitingForInput) tap('a');
  }
  expect(openFrame).toBeDefined(); expect(textFrame).toBeDefined();
  if (route === 'left') {
    expect(openFrame! - T).toBe(8); expect(master().direction).toBe('left');
    expect(host.player.direction).toBe('right');
    expect(textFrame! - T).toBe(28);
  } else {
    expect(openFrame! - T).toBe(0);
    expect(textFrame! - openFrame! + 1).toBe(20);
  }
  expect(music, JSON.stringify({ frame: frameNow(), state: host.state, mapScript: getMapScript(FIGHTING_DOJO),
    textPhase: live.textBox.phase, waiting: live.textBox.isWaitingForInput, active: getActiveScript()?.index,
    commands: getActiveScript()?.commands.map(command => command.type) })).toEqual(['stop', 'meetmaletrainer']);
  expect(musicFrames[0]).toBeDefined(); expect(musicWithBox).toEqual([true]);
  expect(getMapScript(FIGHTING_DOJO)).toBe(FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE);
  expect(live.textBox.isWaitingForInput).toBe(true);
  tap('a');
  const closeStart = frameNow() - 2;
  for (let frame = 0; frame < 80 && host.state !== 'battle_transition' && host.state !== 'battle'; frame++) tick();
  const transitionFrame = frameNow();
  expect(transitionFrame - closeStart).toBe(10);
  await waitForBattle();
  expect([host.session!.state.wCurOpponent, host.session!.state.mem[W_TRAINER_NO]])
    .toEqual([getTrainerClass('BLACKBELT')!.id + 200, 1]);
  const W = await winBattle();
  expect(frameNow() - W).toBe(36);
  tick();
  expect(frameNow() - W).toBe(37);
  if (route === 'left') expect([joyIgnore(), hasFlag(EVENT_BEAT_KARATE_MASTER), getMapScript(FIGHTING_DOJO), live.textBox.active])
    .toEqual(['none', false, FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE, false]);
  if (route === 'left') expect(master().direction).toBe('left');
  else expect(master().direction).not.toBe('left');
  const expectedTurn = route === 'left' ? 6 : 0;
  for (let frame = 0; frame < expectedTurn; frame++) tick();
  expect(frameNow() - W).toBe(route === 'left' ? 43 : 37);
  expect(joyIgnore()).toBe('dpad');
  expect([hasFlag(EVENT_BEAT_KARATE_MASTER), live.defeatedTrainers.has('FightingDojo:blackbelt1'),
    ...['blackbelt2', 'blackbelt3', 'blackbelt4'].map(id => live.defeatedTrainers.has(`FightingDojo:${id}`))])
    .toEqual([true, true, true, true, true]);
  expect(live.textBox.active).toBe(true);
  for (let frame = 0; frame < 80 && !programs(print).includes('FightingDojoKarateMasterText.IWillGiveYouAPokemonText'); frame++) tick();
  expect(programs(print), JSON.stringify({ programs: programs(print), state: host.state, mapScript: getMapScript(FIGHTING_DOJO),
    script: getActiveScript()?.commands.map(command => command.type), index: getActiveScript()?.index,
    joy: joyIgnore(), text: live.textBox.phase, waiting: live.textBox.isWaitingForInput, frame: frameNow() }))
    .toContain('FightingDojoKarateMasterText.IWillGiveYouAPokemonText');
  expect(live.textBox.active).toBe(true);
  let closing = 0;
  for (let frame = 0, waiting = false; frame < 3000 && !(host.state === 'overworld' && !getActiveScript()); frame++) {
    tick(waiting ? pulseA() : []);
    if (waiting && !live.textBox.isWaitingForInput) closing = frameNow();
    waiting = live.textBox.isWaitingForInput;
  }
  expect(frameNow() - closing).toBe(10);
  tick();
  expect([host.state, getMapScript(FIGHTING_DOJO), getActiveScript(), joyIgnore(), input.joyHeldAtRead()])
    .toEqual(['overworld', 0, null, 'none', 0]);
  proveIdleAndStep();
  if (route === 'left') {
    restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', 'FOLLOWED_OAK_INTO_LAB', 'BATTLED_RIVAL_IN_OAKS_LAB']);
    initializeToggleableObjectFlags(); live.defeatedTrainers.clear(); print.mockClear(); pinOverworldRandom(128);
    await freshDojo({ x: 4, y: 3 }, party);
    const priorityTrainer = host.overworldDeps().npcs.find(npc => npc.data.id === 'blackbelt1')!;
    priorityTrainer.data.defeated = false;
    priorityTrainer.setSpritePosition1({ x: 5, y: 3 }); priorityTrainer.setLiveFacing('left');
    updateSprites(host.overworldDeps().npcs, host.gameMap, host.player, host.pikachuFollower);
    const priorityAction = fightingDojoScript(host.player, host.overworldDeps().npcs, host.ow);
    expect([priorityAction?.type, host.ow.seenByTrainer, host.ow.engagedNpc?.data.id, getMapScript(FIGHTING_DOJO)])
      .toEqual(['trainerEngage', true, 'blackbelt1', 1]);
  }
});

it('walks from Saffron up the Dojo past all four Blackbelts and the Master, takes HITMONLEE and walks out', async () => {
  const trace: string[] = [];
  await world('SaffronCity', 25, 3, [mon(25, 100)]);
  await waitForMap(FIGHTING_DOJO, 'right');
  expect(at()).toEqual([FIGHTING_DOJO, 4, 11]);
  // Earlier tests leave `defeated` on the cached map data (notes/57); a new page starts without it.
  for (const npc of host.overworldDeps().npcs) npc.data.defeated = false;
  const fights: [number, number][] = [];
  const meets: Record<number, string> = { 7: 'blackbelt4', 6: 'blackbelt2', 5: 'blackbelt3', 4: 'blackbelt1', 3: 'karate_master' };
  for (let y = 10; y >= 3; y--) {
    await walkOne('up', trace);
    expect(at(), trace.join('\n')).toEqual([FIGHTING_DOJO, 4, y]);
    if (!meets[y]) { for (let frame = 0; frame < 30; frame++) tick(); expect(getActiveScript()).toBeNull(); continue; }
    await waitForBattle();
    fights.push([y, host.session!.state.mem[W_TRAINER_NO]!]);
    if (y > 3) expect(host.ow.engagedNpc?.data.id).toBe(meets[y]);
    await winBattle(); tick(); finishText(); // the Master's second text starts one frame after the map is back
    expect(at()).toEqual([FIGHTING_DOJO, 4, y]);
  }
  expect(fights).toEqual([[7, 5], [6, 3], [5, 4], [4, 2], [3, 1]]);
  expect([hasFlag(EVENT_BEAT_KARATE_MASTER), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO)]).toEqual([true, false]);
  await walkOne('up', trace);
  expect(at()).toEqual([FIGHTING_DOJO, 4, 2]);
  pressA();
  for (let frame = 0; frame < 2000 && activeCommand()?.type !== 'yesNoChoice'; frame++) { tick(pulseA()); await Promise.resolve(); }
  converse(['yes', 'no']);
  expect([host.playerParty.map(member => member.species.id), hasFlag(EVENT_GOT_HITMONLEE), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO),
    isObjectHidden(FIGHTING_DOJO, 6), isObjectHidden(FIGHTING_DOJO, 7)]).toEqual([[25, 106], true, true, true, false]);
  for (let y = 3; y <= 10; y++) await walkOne('down', trace);
  await waitForMap('SaffronCity', 'down');
  expect(at(), trace.join('\n')).toEqual(['SaffronCity', 26, 4]);
  proveIdleAndStep();
});

it('losing to the Master resets state 3, flags and the lock, then permits the scene to start again', async () => {
  // The blackout polls the music fade on the wall clock; without this the wait below depends on the machine's speed.
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  await freshDojo({ x: 5, y: 4 }, [mon(25, 2)]); markBlackbelt1Beaten();
  host.player.direction = 'up'; pressA(); await waitForBattle();
  for (let frame = 0; frame < 30000 && host.state === 'battle'; frame++) { tick(pulseA()); await Promise.resolve(); }
  const reset = () => [getMapScript(FIGHTING_DOJO), hasFlag(EVENT_BEAT_KARATE_MASTER), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO), joyIgnore()];
  expect([host.state, ...reset()]).toEqual(['transition', 0, false, false, 'none']);
  // The map's JSON arrives between frames.
  for (let frame = 0; frame < 1000 && host.state !== 'overworld'; frame++) { tick(); await new Promise(resolve => setImmediate(resolve)); }
  expect([host.state, host.gameMap.mapData?.name, ...reset()]).toEqual(['overworld', 'PalletTown', 0, false, false, 'none']);
  await world(FIGHTING_DOJO, 4, 4, []);
  await moveOne('up', 4, 3);
  const print = vi.spyOn(TextBox.prototype, 'print');
  for (let frame = 0; frame < 1200 && getMapScript(FIGHTING_DOJO) !== FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE; frame++) {
    tick(); if (live.textBox.isWaitingForInput) tap('a');
  }
  expect(programs(print)).toContain('FightingDojoKarateMasterText.Text');
  expect(getMapScript(FIGHTING_DOJO)).toBe(FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE);
});

it('engages each Blackbelt from its measured one-step square, stays quiet at its start square, and prints all three texts', async () => {
  const rows = [
    { id: 'blackbelt1', from: [8, 4] as const, far: [7, 4] as const, direction: 'left' as const, party: 1 },
    { id: 'blackbelt2', from: [8, 6] as const, far: [7, 6] as const, direction: 'left' as const, party: 2 },
    { id: 'blackbelt3', from: [1, 5] as const, far: [2, 5] as const, direction: 'right' as const, party: 3 },
    { id: 'blackbelt4', from: [1, 7] as const, far: [2, 7] as const, direction: 'right' as const, party: 4 },
  ];
  for (const row of rows) {
    await freshDojo({ x: row.from[0], y: row.from[1] }, [mon(25, 100)]);
    live.defeatedTrainers.clear();
    const npc = host.overworldDeps().npcs.find(person => person.data.id === row.id)!; npc.data.defeated = false;
    const dialogue = vi.spyOn(MapDialogue.prototype, 'show'); dialogue.mockClear();
    for (let frame = 0; frame < 90; frame++) tick();
    expect([host.state, host.ow.seenByTrainer, host.ow.engagedNpc]).toEqual(['overworld', false, null]);
    await moveOne(row.direction, row.far[0], row.far[1]);
    for (let frame = 0; frame < 300 && !host.ow.seenByTrainer; frame++) tick();
    expect([host.ow.seenByTrainer, host.ow.engagedNpc?.data.id]).toEqual([true, row.id]);
    await waitForBattle();
    expect([host.session!.state.wCurOpponent, host.session!.state.mem[W_TRAINER_NO]])
      .toEqual([getTrainerClass('BLACKBELT')!.id + 200, row.party + 1]);
    expect(dialogue.mock.calls.map(([text]) => text)).toEqual([npc.data.dialogue]);
    const { textLog } = host.session!;
    await winBattle(); finishText();
    expect(npc.data.endBattleTextLabels?.win).toBe(`FightingDojoBlackbelt${row.party}EndBattleText`);
    expect(textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(live.defeatedTrainers.has(`FightingDojo:${row.id}`)).toBe(true);
    place(npc.mapStepX + 1, npc.mapStepY, 'left'); dialogue.mockClear(); pressA(); finishText();
    expect(dialogue.mock.calls[0]?.[0]).toBe(npc.data.afterBattleText);
    proveControlReturned();
  }
});

it('renders both Pokédex pages through gameLoop, observes all gift outcomes, and keeps the taken ball hidden after Continue', async () => {
  const scenarios = [
    { species: 'lee' as const, answer: ['no'] as ('yes' | 'no')[], party: [mon()], box: false, nick: false, full: false },
    { species: 'lee' as const, answer: ['yes', 'no'] as ('yes' | 'no')[], party: [mon()], box: false, nick: false, full: false },
    { species: 'lee' as const, answer: ['yes', 'yes'] as ('yes' | 'no')[], party: [mon()], box: false, nick: true, full: false },
    { species: 'lee' as const, answer: ['yes', 'no'] as ('yes' | 'no')[], party: Array.from({ length: 6 }, () => mon()), box: true, nick: false, full: false },
    { species: 'lee' as const, answer: ['yes'] as ('yes' | 'no')[], party: Array.from({ length: 6 }, () => mon()), box: true, nick: false, full: true },
    { species: 'chan' as const, answer: ['no'] as ('yes' | 'no')[], party: [mon()], box: false, nick: false, full: false },
    { species: 'chan' as const, answer: ['yes', 'no'] as ('yes' | 'no')[], party: [mon()], box: false, nick: false, full: false },
    { species: 'chan' as const, answer: ['yes', 'yes'] as ('yes' | 'no')[], party: [mon()], box: false, nick: true, full: false },
    { species: 'chan' as const, answer: ['yes', 'no'] as ('yes' | 'no')[], party: Array.from({ length: 6 }, () => mon()), box: true, nick: false, full: false },
    { species: 'chan' as const, answer: ['yes'] as ('yes' | 'no')[], party: Array.from({ length: 6 }, () => mon()), box: true, nick: false, full: true },
  ];
  for (const scenario of scenarios) {
    restoreFlags(['GOT_STARTER', 'GOT_POKEDEX']); initializeToggleableObjectFlags(); restorePokedex([], []);
    await freshDojo({ x: scenario.species === 'lee' ? 4 : 5, y: 2 }, scenario.party);
    if (scenario.box) {
      host.boxes[0] = scenario.full ? Array.from({ length: 20 }, (_, index) => depositMon(mon(25, index + 2))) : [];
    }
    const national = scenario.species === 'lee' ? 106 : 107;
    const gotFlag = scenario.species === 'lee' ? EVENT_GOT_HITMONLEE : EVENT_GOT_HITMONCHAN;
    const otherFlag = scenario.species === 'lee' ? EVENT_GOT_HITMONCHAN : EVENT_GOT_HITMONLEE;
    const print = vi.spyOn(TextBox.prototype, 'print'); print.mockClear();
    place(scenario.species === 'lee' ? 4 : 5, 2, 'up'); pressA();
    const drawn = vi.spyOn(renderer, 'drawSprite');
    const actorDrawsAtQuestion = await reachQuestionViaRenderedPage(drawn);
    expect(actorDrawsAtQuestion).toBeGreaterThan(0);
    expect(hasFlag(gotFlag)).toBe(false); expect(isObjectHidden(FIGHTING_DOJO, scenario.species === 'lee' ? 6 : 7)).toBe(false);
    expect(getSeenList()).toContain(national); expect(getOwnedList()).not.toContain(national);
    const beforeAnswer = programs(print);
    expect(beforeAnswer.slice(0, 1)).toEqual([scenario.species === 'lee'
      ? 'FightingDojoHitmonleePokeBallText.Text' : 'FightingDojoHitmonchanPokeBallText.Text']);
    answerChoice(scenario.answer[0]!);
    if (scenario.answer[0] === 'yes' && scenario.answer.length > 1) {
      converse(scenario.answer.slice(1), ['a', 'a', 'a', 'start'], JSON.stringify(scenario));
      if (scenario.nick) expect(host.playerParty[host.playerParty.length - 1]?.nickname).not.toBe(scenario.species === 'lee' ? 'HITMONLEE' : 'HITMONCHAN');
    }
    else finishText();
    expect(hasFlag(otherFlag)).toBe(false);
    if (scenario.answer[0] === 'no' || scenario.full) {
      expect([hasFlag(gotFlag), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO), isObjectHidden(FIGHTING_DOJO, scenario.species === 'lee' ? 6 : 7),
        getSeenList().includes(national), getOwnedList().includes(national)]).toEqual([false, false, false, true, false]);
      expect(live.textBox.active).toBe(false);
    } else {
      expect([hasFlag(gotFlag), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO), isObjectHidden(FIGHTING_DOJO, scenario.species === 'lee' ? 6 : 7),
        getSeenList().includes(national), getOwnedList().includes(national)]).toEqual([true, true, true, true, true]);
      if (scenario.box && !scenario.full) expect(host.boxes[0]).toHaveLength(1);
      if (!scenario.box) expect(host.playerParty.some(pokemon => pokemon.species.id === national)).toBe(true);
      if (!scenario.box) expect(host.playerParty[host.playerParty.length - 1]?.level).toBe(30);
    }
    expect(joyIgnore()).toBe('none'); expect(getActiveScript()).toBeNull(); expect(input.joyHeldAtRead()).toBe(0);
    proveControlReturned();
  }
});

it('uses the greedy, post-Dojo, wall and quiet branches after taking Hitmonlee, including after Continue', async () => {
  // A player can only be here after the Master, so his event is set too: "Stay and train" has to win over it.
  restoreFlags(['GOT_STARTER', 'GOT_POKEDEX', EVENT_BEAT_KARATE_MASTER]); initializeToggleableObjectFlags(); restorePokedex([], []);
  await freshDojo({ x: 4, y: 2 }, [mon()]);
  const print = vi.spyOn(TextBox.prototype, 'print'); place(4, 2, 'up'); pressA();
  const draw = vi.spyOn(renderer, 'drawSprite'); await reachQuestionViaRenderedPage(draw); answerChoice('yes'); converse(['no']);
  expect([hasFlag(EVENT_GOT_HITMONLEE), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO), isObjectHidden(FIGHTING_DOJO, 6)]).toEqual([true, true, true]);

  const trainer = host.overworldDeps().npcs.find(npc => npc.data.id === 'blackbelt1')!;
  trainer.data.defeated = false; trainer.setLiveFacing('right');
  place(8, 4, 'left'); await moveOne('left', 7, 4);
  for (let frame = 0; frame < 90 && !host.ow.seenByTrainer; frame++) tick();
  expect([host.ow.seenByTrainer, host.ow.engagedNpc, getMapScript(FIGHTING_DOJO), getActiveScript()])
    .toEqual([false, null, 0, null]);

  place(5, 2, 'up'); print.mockClear(); pressA(); finishText();
  expect(programs(print)).toEqual(['FightingDojoBetterNotGetGreedyText']);
  place(5, 4, 'up'); print.mockClear(); pressA(); finishText();
  expect(programs(print)).toEqual(['FightingDojoKarateMasterText.StayAndTrainWithUsText']);
  place(4, 1, 'up'); print.mockClear(); pressA(); finishText();
  expect(programs(print)).toContain('EnemiesOnEverySideText');
  place(4, 3, 'left'); for (let frame = 0; frame < 90; frame++) tick();
  expect([getActiveScript(), live.textBox.active, getMapScript(FIGHTING_DOJO)]).toEqual([null, false, 0]);

  const saveData = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => saveData.get(key) ?? null,
    setItem: (key: string, value: string) => saveData.set(key, value), removeItem: (key: string) => saveData.delete(key) });
  place(4, 3, 'left'); host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state = 'overworld';
  for (let frame = 0; frame < 60; frame++) { tick(); await Promise.resolve(); }
  expect([at(), hasFlag(EVENT_DEFEATED_FIGHTING_DOJO), isObjectHidden(FIGHTING_DOJO, 6), getActiveScript()])
    .toEqual([[FIGHTING_DOJO, 4, 3], true, true, null]);
  place(5, 2, 'up'); print.mockClear(); pressA(); finishText(); expect(programs(print)).toEqual(['FightingDojoBetterNotGetGreedyText']);
  place(5, 4, 'up'); print.mockClear(); pressA(); finishText(); expect(programs(print)).toEqual(['FightingDojoKarateMasterText.StayAndTrainWithUsText']);
  place(4, 1, 'up'); print.mockClear(); pressA(); finishText(); expect(programs(print)).toContain('EnemiesOnEverySideText');
  place(4, 3, 'left'); for (let frame = 0; frame < 90; frame++) tick();
  expect([getActiveScript(), live.textBox.active, getMapScript(FIGHTING_DOJO), joyIgnore()]).toEqual([null, false, 0, 'none']);
});

it('prints both Dojo wall texts and reads each Fighting Dojo hidden event from three sides', async () => {
  await freshDojo({ x: 4, y: 2 }, []); const print = vi.spyOn(TextBox.prototype, 'print');
  for (const [x, facing, expected] of [[4, 'up', 'EnemiesOnEverySideText'], [5, 'up', 'WhatGoesAroundComesAroundText']] as const) {
    place(x, 1, facing); print.mockClear(); pressA(); finishText(); expect(programs(print)).toContain(expected); proveIdleAndStep();
  }
  for (const sides of [[[3, 10, 'up'], [2, 9, 'right'], [4, 9, 'left']],
    [[6, 10, 'up'], [5, 9, 'right'], [7, 9, 'left']]] as const) {
    for (const [px, py, facing] of sides) {
      place(px, py, facing); print.mockClear(); pressA(); finishText();
      expect(programs(print)).toContain('FightingDojoText'); proveIdleAndStep();
    }
  }
});

it('refuses Escape Rope and DIG on each new indoor tileset', async () => {
  for (const [mapName, tileset] of [['CopycatsHouse1F', 'REDS_HOUSE_1'], ['CopycatsHouse2F', 'REDS_HOUSE_2'], ['FightingDojo', 'DOJO']] as const) {
    expect(canUseEscapeRope({ mapName, tileset })).toBe(false);
    expect(canUseEscapeRope({ mapName, tileset, inBattle: true })).toBe(false);
  }
});

it('keeps the Fighting Dojo gift objects and map script clear after a fresh world scene', async () => {
  await freshDojo({ x: 3, y: 2 }, []);
  expect([toggleableObjectIndex(FIGHTING_DOJO, 6), toggleableObjectIndex(FIGHTING_DOJO, 7), getMapScript(FIGHTING_DOJO),
    isObjectHidden(FIGHTING_DOJO, 6), isObjectHidden(FIGHTING_DOJO, 7)]).toEqual([0x4a, 0x4b, 0, false, false]);
  proveIdleAndStep();
});

it('keeps all Fuchsia sign page return frames clear until frame 11 after the Pokédex page closes', async () => {
  await world('FuchsiaCity', 33, 8, [mon()]); host.player.direction = 'up';
  const show = vi.spyOn((host as typeof host & { pokedexMenu: { showData: (...args: unknown[]) => void } }).pokedexMenu, 'showData');
  const draw = vi.spyOn(renderer, 'drawSprite');
  while (frameNow() % 4 !== 0) gameLoopFrame();
  gameLoopFrame(['a']); gameLoopFrame(['a']); gameLoopFrame(); gameLoopFrame();
  for (let frame = 0; frame < 1500 && !show.mock.calls.length; frame++) {
    const press = live.textBox.active && live.textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] as GameButton[] : [];
    gameLoopFrame(press); await Promise.resolve();
  }
  expect(show).toHaveBeenCalledWith(113, expect.objectContaining({ owned: false }));
  expect(host.state).toBe('field_pokedex');
  for (let frame = 0; frame < 120 && !audio.isSoundFinished(); frame++) gameLoopFrame();
  let firstReturnDraws: number | undefined;
  for (let attempt = 0; attempt < 8 && host.state !== 'field_pokedex_return'; attempt++) {
    while (frameNow() % 4 !== 0) gameLoopFrame();
    draw.mockClear(); gameLoopFrame(['a']);
    if (host.state === 'field_pokedex_return') firstReturnDraws = draw.mock.calls.length;
    else for (let release = 0; release < 4; release++) gameLoopFrame();
  }
  expect(host.state).toBe('field_pokedex_return');
  const counts = [firstReturnDraws];
  for (let frame = 0; frame < 9; frame++) { draw.mockClear(); gameLoopFrame(); counts.push(draw.mock.calls.length); }
  expect(counts).toEqual(Array(10).fill(0));
  draw.mockClear(); gameLoopFrame();
  expect(draw.mock.calls.length).toBeGreaterThan(0);
});

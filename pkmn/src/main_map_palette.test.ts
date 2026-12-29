import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { frameNow, host, loadMainBattleRig, mon, output, resetMainBattleRig, row, tick, world } from './test/main_battle_rig';
import type { GameButton } from './core';
import type { BattlePokemon } from './battle';
import type { TransitionCapture } from './overworld/transition_screen_render';
import type { TransitionScreen } from './overworld/transition_screen';
import type { WalkingPoisonEvent } from './overworld/walking_poison';
import * as audio from './audio';
import { clear, drawSprite, loadSprite, withOverworldObjectPalette } from './renderer';
import { getPaletteColors } from './renderer/palettes';
import { FADE_TO_WHITE } from './overworld/gb_fade';
import { setBattleAndStartSavedMenuItem } from './list_state';
import { getTrainerClass } from './battle';
import { disablePikachuFollowing } from './pikachu/pikachu_following';
import { pikachuEmotionPhase, renderPikachuEmotionBox, startPikachuEmotion } from './pikachu/pikachu_emotion';

type Warp = {
  phase: 'fade' | 'loading' | 'dark' | 'instant-loading' | 'instant-landed';
  frame: number;
  capture: TransitionCapture | null;
  screen: TransitionScreen | null;
  pending: Promise<void> | null;
  instantPicture: HTMLCanvasElement | null;
  loadComplete: boolean;
  load(): Promise<void>;
};
const live = host as typeof host & {
  mapName: string;
  mapPalOffset: number;
  mapPaletteRegisters: { rBGP: number; rOBP0: number; rOBP1: number };
  loadMapPalette(): void;
  warpTransition: Warp | null;
  renderWarpTransition(): void;
  renderOverworldScene(x: number, y: number, invertBg?: boolean, playerOffsetY?: number,
    picture?: { drawActors?: boolean }): void;
  beginEscapeRope(): void;
  startWalkingPoison(first: WalkingPoisonEvent, steps: Generator<WalkingPoisonEvent, void, void>): void;
  walkingPoisonBgp: number | undefined;
  battleMapPalOffset: 0 | 6;
  startBattleReturn(resume: 'overworld' | 'script'): void;
  battleReturnBgp: number | null | undefined;
  renderBattleReturn(): void;
  renderOptionMenu(): void;
  renderBlackout(): void;
  handleBlackoutWarp(battle?: boolean): void;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
  renderWalkingPoison(): void;
  renderEscapeRopeScene(): void;
  readonly escapeRope: { phase: string } | null;
  readonly blackout: { screen: { bgp: number; obp0: number; obp1: number } | null; phase: string; frame: number } | null;
  captureCurrentUi(draw: () => void): () => void;
  stateBeforeMenu: 'main_menu' | 'start_menu';
  optionMenu: { show(): void; render(): void };
  openStartMenu(): void;
  partyMenu: { render(): void };
  textBox: { active: boolean; isWaitingForInput: boolean; render(): void;
    printStandalone(source: { text: string }, options?: { noDelay?: boolean }): void };
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  startNewGame(): Promise<void>;
  warpToMap(mapName: string, warpId: number): void;
  finishFade(): Promise<void>;
  battleEntry: { screen: { bgp: number; obp0: number; obp1: number; black: boolean } | null;
    choice: { id: number } | null } | null;
  startBattle(pokemon: BattlePokemon): void;
  startTrainerBattle(name: string, partyIndex: number, opts: { endBattleLabels: { win: string; lose: string } }): void;
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

async function drive(buttons: GameButton[] = []): Promise<void> {
  tick(buttons);
  await Promise.resolve();
  await Promise.resolve();
}

async function untilWarp(buttons: GameButton[], limit = 120): Promise<void> {
  for (let frame = 0; frame < limit && !live.warpTransition; frame++) await drive(buttons);
  expect(live.warpTransition).not.toBeNull();
}

it('enters Rock Tunnel after a 32-frame fade, then plays the Route 10 warp sound and reveals FadePal2', async () => {
  await world('Route10', 8, 18, []);
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('fade');
  expect(live.mapPalOffset).toBe(6);
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([]);
  live.renderWarpTransition(); // the entrance frame displays FadePal4, while the selector is already 6
  expect(live.warpTransition!.screen?.bgp).toBe(0xe4);
  for (let frame = 0; frame < 31; frame++) {
    await drive(); live.renderWarpTransition();
    expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([]);
  }
  await drive(); live.renderWarpTransition();
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([['go_outside']]);
  await transition.pending;
  expect(live.mapName).toBe('RockTunnel1F');
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xff, rOBP0: 0xff, rOBP1: 0xff });
  await drive(); live.renderWarpTransition();
  await drive();
  expect([live.warpTransition, host.state, live.mapPalOffset]).toEqual([null, 'overworld', 6]);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('starts a dark ladder load on tick 0, holds the captured old picture, then shows the new floor on tick 1', async () => {
  await world('RockTunnel1F', 5, 4, []);
  live.mapPalOffset = 6;
  live.loadMapPalette();
  const load = vi.spyOn(host.gameMap, 'load');
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('instant-loading');
  expect(transition.frame).toBe(0);
  for (let microtask = 0; microtask < 20 && load.mock.calls.length === 0; microtask++) await Promise.resolve();
  expect(load).toHaveBeenCalledWith('RockTunnelB1F'); // the load begins in the ladder's pass
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([['go_outside']]);
  await transition.pending;
  expect(live.mapName).toBe('RockTunnelB1F');
  const oldPicture = transition.instantPicture!.getContext('2d')!.getImageData(0, 0, 160, 144).data;
  live.renderWarpTransition();
  expect(output.pixels).toEqual(oldPicture); // tick 0 remains the exact RockTunnel1F scanout
  expect(live.mapPalOffset).toBe(6);
  await drive(); live.renderWarpTransition();
  expect(live.warpTransition?.phase).toBe('instant-landed');
  expect(live.mapName).toBe('RockTunnelB1F');
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
  await drive();
  expect([live.warpTransition, host.state, live.mapPalOffset]).toEqual([null, 'overworld', 6]);
});

it('holds the exact old dark picture while a ladder load promise is unresolved', async () => {
  await world('RockTunnel1F', 5, 4, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  const originalLoad = host.gameMap.load.bind(host.gameMap);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const load = vi.spyOn(host.gameMap, 'load').mockImplementation(async name => {
    await gate;
    await originalLoad(name);
  });
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  for (let microtask = 0; microtask < 20 && load.mock.calls.length === 0; microtask++) await Promise.resolve();
  expect(transition.phase).toBe('instant-loading');
  expect(load).toHaveBeenCalledWith('RockTunnelB1F');
  expect(live.mapName).toBe('RockTunnel1F');
  const picture = transition.instantPicture!.getContext('2d')!.getImageData(0, 0, 160, 144).data;
  live.renderWarpTransition();
  expect(output.pixels).toEqual(picture);
  release();
  await transition.pending;
  expect(live.mapName).toBe('RockTunnelB1F');
  await drive(); live.renderWarpTransition();
  expect(live.warpTransition?.phase).toBe('instant-landed');
});

it('enters Rock Tunnel through Route 10’s south door with the same delayed sound and darkness', async () => {
  await world('Route10', 8, 54, []);
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('fade');
  expect(live.mapPalOffset).toBe(6);
  for (let frame = 0; frame < 31; frame++) {
    await drive(); live.renderWarpTransition();
    expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([]);
  }
  await drive(); live.renderWarpTransition();
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toHaveLength(1);
  await transition.pending;
  expect(live.mapName).toBe('RockTunnel1F');
  await drive(); live.renderWarpTransition(); await drive();
  expect([live.warpTransition, host.state, live.mapPalOffset]).toEqual([null, 'overworld', 6]);
});

it('takes a dark ladder from B1F back to 1F with the same tick-0 load and retained selector', async () => {
  await world('RockTunnelB1F', 27, 4, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  const load = vi.spyOn(host.gameMap, 'load');
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('instant-loading');
  for (let microtask = 0; microtask < 20 && load.mock.calls.length === 0; microtask++) await Promise.resolve();
  expect(load).toHaveBeenCalledWith('RockTunnel1F');
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([['go_outside']]);
  await transition.pending;
  expect(live.mapName).toBe('RockTunnel1F');
  expect(live.mapPalOffset).toBe(6);
  await drive(); live.renderWarpTransition();
  expect(live.warpTransition?.phase).toBe('instant-landed');
});

it('clears the selector only after a dark exit loads, leaving Route 10 dark for tick 1', async () => {
  await world('RockTunnel1F', 15, 4, []);
  live.mapPalOffset = 6;
  live.loadMapPalette();
  await untilWarp(['up']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('instant-loading');
  await transition.pending;
  expect(live.mapName).toBe('Route10');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
  await drive(); live.renderWarpTransition();
  expect(live.mapPaletteRegisters.rBGP).toBe(0xfe); // tick 1 still scans the dark registers
  const routeColours = getPaletteColors('ROUTE');
  const tick1Colours = new Set<string>();
  for (let i = 0; i < output.pixels.length; i += 4) tick1Colours.add(output.pixels.subarray(i, i + 3).join(','));
  expect(tick1Colours.has(routeColours[0].join(','))).toBe(false);
  expect(tick1Colours.has(routeColours[1].join(','))).toBe(false);
  expect(tick1Colours.has(routeColours[2].join(','))).toBe(true);
  expect(tick1Colours.has(routeColours[3].join(','))).toBe(true);
  await drive();
  expect(live.warpTransition).toBeNull();
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xe0 }); // tick 2 LoadGBPal
});

it('leaves Rock Tunnel through its south Route 10 exit without a fade', async () => {
  await world('RockTunnel1F', 15, 32, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  const sound = vi.spyOn(audio, 'playSFX').mockResolvedValue();
  await untilWarp(['down']);
  const transition = live.warpTransition!;
  expect(transition.phase).toBe('instant-loading');
  await transition.pending;
  expect(live.mapName).toBe('Route10');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters.rBGP).toBe(0xfe);
  expect(sound.mock.calls.filter(([name]) => String(name).startsWith('go_'))).toEqual([['go_outside']]);
  await drive(); live.renderWarpTransition();
  expect(live.mapPaletteRegisters.rBGP).toBe(0xfe);
  await drive();
  expect(live.mapPaletteRegisters.rBGP).toBe(0xe4);
});

it('keeps the dark battle return dark after the ten white frames and skips the white fade', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.battleMapPalOffset = 6;
  live.startBattleReturn('overworld');
  for (let frame = 0; frame < 10; frame++) await drive();
  expect(live.battleReturnBgp).toBe(0xfe);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
  live.renderBattleReturn();
  expect(live.mapPalOffset).toBe(6);
});

it.each([
  ['wild, weaker', false, 20, 2, 4],
  ['wild, stronger', false, 1, 8, 6],
  ['trainer, weaker', true, -1, -1, 5],
  ['trainer, stronger', true, 1, -1, 7],
] as const)('keeps %s tunnel battle entry dark until BattleTransition_BlackScreen', async (_name, trainer, leadLevel, enemyLevel, expectedId) => {
  const trainerLastLevel = getTrainerClass('HIKER')!.parties[11][getTrainerClass('HIKER')!.parties[11].length - 1]!.level;
  const lead = trainer && leadLevel === -1 ? trainerLastLevel : leadLevel;
  await world('RockTunnel1F', 10, 16, [mon(25, lead)]);
  live.mapPalOffset = 6; live.loadMapPalette();
  if (trainer) live.startTrainerBattle('HIKER', 11, { endBattleLabels: {
    win: 'RockTunnel1FHiker1EndBattleText', lose: 'RockTunnel1FHiker1EndBattleText',
  } });
  else live.startBattle(mon(16, enemyLevel));

  let sampled: { bgp: number; obp0: number; obp1: number; black: boolean } | null = null;
  let choiceId: number | undefined;
  const palettes: [number, number, number, boolean][] = [];
  for (let frame = 0; frame < 1200 && host.state === 'battle_transition'; frame++) {
    await drive();
    const entry = live.battleEntry;
    if (entry?.screen) {
      sampled = entry.screen;
      choiceId = entry.choice?.id;
      palettes.push([sampled.bgp, sampled.obp0, sampled.obp1, sampled.black]);
    }
  }
  expect(choiceId).toBe(expectedId);
  expect(host.state).toBe('battle');
  expect(sampled).not.toBeNull();
  expect(palettes.some(([, , , black]) => black)).toBe(true);
  expect(palettes.filter(([, , , black]) => !black).every(([bgp, obp0, obp1]) =>
    bgp === 0xfe && obp0 === 0xfe && obp1 === 0xf8)).toBe(true);
  expect(palettes[palettes.length - 1]).toEqual([0xff, 0xff, 0xff, true]);
});

it.each(['wild', 'trainer'] as const)('%s battle victory returns directly to the dark tunnel palette', async kind => {
  const strong = mon(25, 100);
  await world('RockTunnel1F', 10, 16, [strong]);
  live.mapPalOffset = 6; live.loadMapPalette();
  if (kind === 'wild') live.startBattle(mon(16, 2));
  else live.startTrainerBattle('HIKER', 11, { endBattleLabels: {
    win: 'RockTunnel1FHiker1EndBattleText', lose: 'RockTunnel1FHiker1EndBattleText',
  } });
  for (let frame = 0; frame < 1200 && host.state !== 'battle'; frame++) await drive();
  expect(host.state).toBe('battle');
  for (let frame = 0; frame < 6000 && host.state === 'battle'; frame++) await drive(frame % 4 === 0 ? ['a'] : []);
  expect(host.state).toBe('battle_return');
  for (let frame = 0; frame < 10; frame++) await drive();
  expect(live.battleReturnBgp).toBe(0xfe);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
  for (let frame = 0; frame < 3 && host.state === 'battle_return'; frame++) await drive();
  expect(host.state).toBe('overworld');
  expect(live.mapPalOffset).toBe(6);
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const colours = new Set<string>();
  for (let i = 0; i < output.pixels.length; i += 4) colours.add(output.pixels.subarray(i, i + 3).join(','));
  const cave = getPaletteColors('CAVE');
  expect(colours.has(cave[0].join(','))).toBe(false);
  expect(colours.has(cave[1].join(','))).toBe(false);
});

it('returns to the dark cave immediately after a successful RUN', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.startBattle(mon(16, 2));
  for (let frame = 0; frame < 1200 && host.state !== 'battle'; frame++) await drive();
  const session = host.session!;
  session.state.wBattleMonSpeed = 255; session.state.wEnemyMonSpeed = 1;
  for (let frame = 0; frame < 6000 && host.state === 'battle'; frame++) {
    let buttons: GameButton[] = [];
    if (frameNow() % 4 === 0) {
      if (session.foreground === 'battle' && row(14).includes('FIGHT') && !session.video.textBox.active) {
        const arrowIsRight = session.screen.at(15, 14) === '▶' || session.screen.at(15, 16) === '▶';
        if (!arrowIsRight) buttons = ['right'];
        else if (!row(16).includes('▶')) buttons = ['down'];
        else buttons = ['a'];
      } else buttons = session.video.textBox.isWaitingForInput ? ['b'] : ['a'];
    }
    await drive(buttons);
  }
  expect(host.state).toBe('battle_return');
  for (let frame = 0; frame < 10; frame++) await drive();
  expect(live.battleReturnBgp).toBe(0xfe);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('returns to the dark cave immediately after a wild catch', async () => {
  await world('RockTunnel1F', 10, 16, Array.from({ length: 6 }, () => mon()));
  live.mapPalOffset = 6; live.loadMapPalette();
  host.bag.items = [{ id: 'MASTER_BALL', count: 1 }];
  live.startBattle(mon(19, 3));
  for (let frame = 0; frame < 1200 && host.state !== 'battle'; frame++) await drive();
  const session = host.session!;
  for (let frame = 0; frame < 6000 && host.state === 'battle'; frame++) {
    let buttons: GameButton[] = [];
    if (frameNow() % 4 === 0) {
      if (session.foreground === 'pokedex') buttons = ['b'];
      else if (row(8).includes('YES')) buttons = ['b'];
      else if (row(14).includes('FIGHT') && !session.video.textBox.active)
        buttons = row(16).includes('▶') ? ['a'] : ['down'];
      else buttons = ['a'];
    }
    await drive(buttons);
  }
  expect(host.state).toBe('battle_return');
  for (let frame = 0; frame < 10; frame++) await drive();
  expect(live.battleReturnBgp).toBe(0xfe);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('a dark tunnel battle loss still clears the selector through the ordinary field blackout', async () => {
  const weak = mon(19, 2); weak.currentHp = 1;
  await world('RockTunnel1F', 10, 16, [weak]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.startBattle(mon(19, 20));
  for (let frame = 0; frame < 1200 && host.state !== 'battle'; frame++) await drive();
  for (let frame = 0; frame < 6000 && host.state === 'battle'; frame++)
    await drive(frameNow() % 4 === 0 ? ['a'] : []);
  expect(host.state).toBe('transition');
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  await live.finishFade();
  expect([host.state, live.mapName, live.mapPalOffset]).toEqual(['overworld', 'PalletTown', 0]);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xe0 });
  expect(weak.currentHp).toBe(weak.maxHp);
});

it('inverts the current dark BGP to $01 for walking poison, then restores $FE', async () => {
  const poisoned = mon(); poisoned.status = 'PSN';
  await world('RockTunnel1F', 10, 16, [poisoned]);
  live.mapPalOffset = 6; live.loadMapPalette();
  const steps = (function* () { return; })();
  live.startWalkingPoison({ kind: 'done', poisonEffect: true, blackout: false }, steps);
  await drive();
  expect(live.walkingPoisonBgp).toBe(0x01);
  expect(live.mapPaletteRegisters.rBGP).toBe(0x01);
  for (let frame = 0; frame < 6; frame++) await drive();
  expect(live.walkingPoisonBgp).toBeUndefined(); // the five inverted frames have ended
  expect(live.mapPaletteRegisters.rBGP).toBe(0xfe);
});

it('keeps a faint text box dark before dark-cave poison flashes at $01', async () => {
  const fainted = mon(19, 20); fainted.currentHp = 1; fainted.status = 'PSN';
  await world('RockTunnel1F', 10, 16, [fainted, mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  const steps = (function* () { yield { kind: 'done' as const, poisonEffect: true, blackout: false }; })();
  live.startWalkingPoison({ kind: 'fainted', index: 0 }, steps);
  expect(live.textBox.active).toBe(true);
  clear(); live.renderWalkingPoison();
  live.captureCurrentUi(() => live.textBox.render())();
  const cave = getPaletteColors('CAVE'), textColours = new Set<string>();
  for (let i = 0; i < output.pixels.length; i += 4) textColours.add(output.pixels.subarray(i, i + 3).join(','));
  expect(textColours).toEqual(new Set([cave[2].join(','), cave[3].join(',')]));

  for (let frame = 0; frame < 1200 && live.walkingPoisonBgp !== 0x01; frame++) {
    if (live.textBox.active && live.textBox.isWaitingForInput) {
      await drive(['a']); await drive();
    } else await drive();
  }
  expect(live.walkingPoisonBgp).toBe(0x01);
  expect(live.mapPaletteRegisters).toMatchObject({ rBGP: 0x01, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('starts a field whiteout from FadePal4 even when the cave selector was dark', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
  live.handleBlackoutWarp();
  const fadePal4 = { bgp: 0xe4, obp0: 0xd0, obp1: 0xe0 };
  for (let frame = 0; frame < 8; frame++) {
    live.renderBlackout();
    expect(live.blackout?.screen).toMatchObject(fadePal4);
    if (frame < 7) await drive();
  }
  await drive(); live.renderBlackout();
  expect(live.blackout?.screen).toMatchObject({ bgp: 0xf9, obp0: 0xe4, obp1: 0xe4 });
});

it('clears only the selector during the Escape Rope spin, preserving the dark registers until fade-out', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.beginEscapeRope();
  expect(host.state).toBe('escape_rope');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('keeps the whole Escape Rope spin dark, starts its fade with lit registers, and lands lit', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.beginEscapeRope();
  let sawFadeOut = false;
  let fadeOutFrames = 0;
  for (let frame = 0; frame < 1200 && host.state !== 'overworld'; frame++) {
    if (live.escapeRope?.phase === 'fadeOut') {
      sawFadeOut = true;
      clear(); live.renderEscapeRopeScene();
      const elapsed = ++fadeOutFrames;
      const [rBGP, rOBP0, rOBP1] = FADE_TO_WHITE[Math.floor((elapsed - 1) / 8)]!;
      expect(live.mapPaletteRegisters).toEqual({ rBGP, rOBP0, rOBP1 });
      const cave = getPaletteColors('CAVE');
      const seen = new Set<string>();
      for (let i = 0; i < output.pixels.length; i += 4) seen.add(output.pixels.subarray(i, i + 3).join(','));
      const caveShades = [0, 1, 2, 3].filter(shade => seen.has(cave[shade]!.join(',')));
      expect(caveShades).toEqual(elapsed <= 8 ? [0, 1, 2] : elapsed <= 16 ? [0, 1] : [0]);
    } else if (live.escapeRope?.phase === 'exitSpin') {
      expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
    }
    await drive();
  }
  expect(sawFadeOut).toBe(true);
  expect([host.state, live.mapName, live.mapPalOffset]).toEqual(['overworld', 'PalletTown', 0]);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xe0 });
});

it('restores the dark selector and registers when the Escape Rope destination load fails', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.lastBlackoutWarp = { destMap: 'UnknownMap_82', destWarpId: 0 };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  live.beginEscapeRope();
  for (let frame = 0; frame < 1200 && host.state !== 'overworld'; frame++) await drive();
  expect([host.state, live.mapName, live.mapPalOffset]).toEqual(['overworld', 'RockTunnel1F', 6]);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('draws every overworld object as a cave-colour-3 silhouette under FadePal2', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  const hiker = host.overworldDeps().npcs.find(npc => npc.data.id === 'hiker2');
  expect(hiker).toBeDefined();
  hiker!.x = host.player.x + 16; hiker!.y = host.player.y;
  host.pikachuFollower.visible = true;
  host.pikachuFollower.spawnAtState(host.player.x + 32, host.player.y, host.player.direction, 0);
  const playerDraw = vi.spyOn(host.player, 'render');
  const npcDraw = vi.spyOn(hiker!, 'render');
  const pikachuDraw = vi.spyOn(host.pikachuFollower, 'render');
  const colors = getPaletteColors('CAVE');
  const rgb = (colour: readonly number[]) => colour.join(',');

  live.mapPalOffset = 0; live.loadMapPalette();
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const litScene = output.pixels.slice();
  live.mapPalOffset = 6; live.loadMapPalette();
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY(), false, 0, { drawActors: false });
  const background = output.pixels.slice();
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  const scene = output.pixels.slice();
  expect(playerDraw).toHaveBeenCalled(); expect(npcDraw).toHaveBeenCalled(); expect(pikachuDraw).toHaveBeenCalled();
  const visibleColours = new Set<string>();
  for (let offset = 0; offset < scene.length; offset += 4) {
    const colour = scene.subarray(offset, offset + 3).join(',');
    visibleColours.add(colour);
    if (scene[offset] !== background[offset] || scene[offset + 1] !== background[offset + 1] || scene[offset + 2] !== background[offset + 2]) {
      expect(colour).toBe(rgb(colors[3]));
    }
  }
  expect(visibleColours.has(rgb(colors[0]))).toBe(false);
  expect(visibleColours.has(rgb(colors[1]))).toBe(false);
  expect(visibleColours.has(rgb(colors[2]))).toBe(true);
  expect(visibleColours.has(rgb(colors[3]))).toBe(true);
  live.mapPalOffset = 0; live.loadMapPalette();
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  expect(output.pixels).toEqual(litScene);
});

it('loads an object sheet in the dark and draws it lit immediately after FLASH', async () => {
  await world('RockTunnel1F', 10, 16, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  const sheet = await loadSprite('/gfx/sprites/rocker.png');
  const cave = getPaletteColors('CAVE');
  clear(); withOverworldObjectPalette(0xfe, cave, () => drawSprite(sheet, 0, 0, 32, 32));
  const dark = output.pixels.slice();
  const darkColours = new Set<string>();
  for (let y = 32; y < 48; y++) for (let x = 32; x < 48; x++) {
    const i = (y * 160 + x) * 4;
    darkColours.add(dark.subarray(i, i + 3).join(','));
  }
  expect(darkColours).toEqual(new Set([cave[0].join(','), cave[3].join(',')]));

  live.mapPalOffset = 0; live.loadMapPalette(); // successful FLASH before its lit map return
  clear(); withOverworldObjectPalette(0xd0, cave, () => drawSprite(sheet, 0, 0, 32, 32));
  const lit = output.pixels.slice();
  expect(lit).not.toEqual(dark);
  const litColours = new Set<string>();
  for (let y = 32; y < 48; y++) for (let x = 32; x < 48; x++) {
    const i = (y * 160 + x) * 4;
    litColours.add(lit.subarray(i, i + 3).join(','));
  }
  expect(litColours.has(cave[1].join(','))).toBe(true);
  expect(litColours.has(cave[3].join(','))).toBe(true);
});

it('keeps cave text boxes within FadePal2 while preserving their visible glyph pixels', async () => {
  await world('RockTunnel1F', 10, 16, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.textBox.printStandalone({ text: 'TUNNEL SIGN<DONE>' }, { noDelay: true });
  expect(live.textBox.active).toBe(true);
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  live.captureCurrentUi(() => live.textBox.render())();
  const colors = getPaletteColors('CAVE'), seen = new Set<string>();
  for (let i = 0; i < output.pixels.length; i += 4)
    seen.add(output.pixels.subarray(i, i + 3).join(','));
  expect(seen).toEqual(new Set([colors[2].join(','), colors[3].join(',')]));
  expect([...output.pixels].some((_, i) => i % 4 === 3 && output.pixels[i] === 255)).toBe(true);
});

it('shades Pikachu’s actual portrait with PAL_PIKACHU_PORTRAIT while its box uses the cave palette', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  disablePikachuFollowing();
  startPikachuEmotion(host.playerParty, 'BillsHouse', 'down', { script: 0, metBill2: false });
  live.state = 'pikachu_emotion';
  for (let frame = 0; frame < 12 && pikachuEmotionPhase() !== 'portrait'; frame++) await drive();
  for (let microtask = 0; microtask < 12; microtask++) await Promise.resolve();
  expect(pikachuEmotionPhase()).toBe('portrait');
  clear(); live.renderOverworldScene(host.player.getCameraX(), host.player.getCameraY());
  live.captureCurrentUi(renderPikachuEmotionBox)();
  const portrait = getPaletteColors('PIKACHU_PORTRAIT');
  const seen = new Set<string>();
  for (let y = 48; y < 88; y++) for (let x = 56; x < 96; x++) {
    const pixel = output.context.getImageData(x, y, 1, 1).data;
    seen.add([...pixel.slice(0, 3)].join(','));
  }
  expect(seen).toEqual(new Set([portrait[2].join(','), portrait[3].join(',')]));
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });
});

it('darkens OPTION from START and leaves the same OPTION screen lit from the main menu', async () => {
  await world('RockTunnel1F', 10, 16, []);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.state = 'option_menu'; live.optionMenu.show();
  live.stateBeforeMenu = 'start_menu';
  clear(); live.renderOptionMenu();
  const darkStart = output.pixels.slice();
  const colors = getPaletteColors('CAVE');
  const darkColours = new Set<string>();
  for (let i = 0; i < darkStart.length; i += 4) if (darkStart[i + 3] !== 0)
    darkColours.add(darkStart.subarray(i, i + 3).join(','));
  expect(darkColours.has(colors[0].join(','))).toBe(false);
  expect(darkColours.has(colors[1].join(','))).toBe(false);
  expect(darkColours.has(colors[2].join(','))).toBe(true);
  expect(darkColours.has(colors[3].join(','))).toBe(true);

  live.stateBeforeMenu = 'main_menu'; live.optionMenu.show(); clear(); live.renderOptionMenu();
  const mainMenuOption = output.pixels.slice();
  live.mapPalOffset = 0; live.loadMapPalette(); live.optionMenu.show(); clear(); live.renderOptionMenu();
  expect(mainMenuOption).toEqual(output.pixels);
  expect(mainMenuOption).not.toEqual(darkStart);
});

it('returns to the lit party list from dark START while keeping the cave selector for the next pass', async () => {
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  setBattleAndStartSavedMenuItem(1);
  live.openStartMenu();
  for (let frame = 0; frame < 23; frame++) await drive();
  await drive(['a']);
  for (let frame = 0; frame < 24; frame++) await drive();
  expect(live.state).toBe('party_menu');
  expect(live.mapPalOffset).toBe(6);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xf8 });
  clear(); live.partyMenu.render();
  expect(output.pixels.some((value, index) => index % 4 === 3 && value !== 0)).toBe(true);
});

it('writes, continues, migrates an old save, and clears a dark map selector on NEW GAME', async () => {
  const savedLocal = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => savedLocal.get(key) ?? null,
    setItem: (key: string, value: string) => { savedLocal.set(key, value); },
  });
  await world('RockTunnel1F', 10, 16, [mon()]);
  live.mapPalOffset = 6; live.loadMapPalette();
  live.writeSave();
  const saved = [...savedLocal.values()][0]!;
  expect(JSON.parse(saved).mapPalOffset).toBe(6);
  live.mapPalOffset = 0; live.loadMapPalette();
  await live.loadSavedGame();
  expect(live.mapName).toBe('RockTunnel1F');
  expect(live.mapPalOffset).toBe(6);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xfe, rOBP0: 0xfe, rOBP1: 0xf8 });

  const old = JSON.parse(saved) as Record<string, unknown>;
  delete old.mapPalOffset;
  savedLocal.set([...savedLocal.keys()][0]!, JSON.stringify(old));
  await live.loadSavedGame();
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters.rBGP).toBe(0xe4);

  live.mapPalOffset = 6; live.loadMapPalette();
  await live.startNewGame();
  expect(live.mapName).toBe('RedsHouse2F');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters).toEqual({ rBGP: 0xe4, rOBP0: 0xd0, rOBP1: 0xe0 });
});

it('does not make other CAVERN maps dark just because they share Rock Tunnel’s tileset', async () => {
  await world('Route10', 8, 18, []);
  live.warpToMap('MtMoon1F', 0);
  await live.finishFade();
  expect(live.mapName).toBe('MtMoon1F');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters.rBGP).toBe(0xe4);

  live.warpToMap('DiglettsCave', 0);
  await live.finishFade();
  expect(live.mapName).toBe('DiglettsCave');
  expect(live.mapPalOffset).toBe(0);
  expect(live.mapPaletteRegisters.rBGP).toBe(0xe4);
});

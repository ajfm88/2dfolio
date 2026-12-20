import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { hasFlag } from './events';
import * as audio from './audio';
import * as input from './input';
import * as renderer from './renderer';
import { getActiveScript } from './script/script_controller';
import { getNoTextDelay } from './text/text_flags';
import * as overworldRandomModule from './overworld/overworld_random';
import { frameNow, host, loadMainBattleRig, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import type { OverworldDeps } from './overworld';
import type { SlotMachineScreen } from './menus/slot_machine';
import type { SlotMachineSession } from './menus/slot_machine_session';

type SlotHost = typeof host & {
  restOfPass(deps: OverworldDeps): void;
  drawUiLayer(): void;
  renderSlotMachineState(): void;
  gameLoop(now: number): void;
  writeSave(): void;
  loadSavedGame(): Promise<void>;
  coins: number;
  slotMachine: { stage: string; screen: SlotMachineScreen | null; session: SlotMachineSession | null } | null;
};
const slotHost = host as SlotHost;
type LiveText = typeof host.textBox & { saveScreen(): { buffer: string[] }; isWaitingForInput: boolean };
const textBox = host.textBox as LiveText;
const activeCommand = () => getActiveScript()?.commands[getActiveScript()!.index] ?? null;
const SLOT_SYMBOL = { seven: 0x02, bar: 0x06, cherry: 0x0a, fish: 0x0e, bird: 0x12, mouse: 0x16 } as const;

function writeRows(screen: SlotMachineScreen, rows: [number[], number[], number[]]): void {
  for (let wheel = 0; wheel < 3; wheel++) {
    const offset = screen.offsets[wheel as 0 | 1 | 2];
    for (let row = 0; row < 3; row++) screen.data.wheels[wheel]![offset + row * 2] = rows[wheel]![row]!;
  }
}

/** Called only after wheels 1/2 are held and wheel 3 is about to stop. */
function arrangeNoMatchAfterRerolls(screen: SlotMachineScreen): void {
  const wheel1 = [0, 1, 2].map(row => screen.data.wheels[0]![screen.offsets[0] + row * 2]!);
  const unusedSymbol = Object.values(SLOT_SYMBOL).find(symbol => !wheel1.includes(symbol))!;
  screen.flags = 0x40; screen.rerollCounter = 4;
  writeRows(screen, [[SLOT_SYMBOL.seven, SLOT_SYMBOL.bar, SLOT_SYMBOL.cherry],
    [SLOT_SYMBOL.fish, SLOT_SYMBOL.bird, SLOT_SYMBOL.mouse], [unusedSymbol, unusedSymbol, unusedSymbol]]);
  const firstOffset = screen.offsets[2];
  for (let reroll = 1; reroll <= 3; reroll++) {
    const offset = (firstOffset + reroll * 2) % 30;
    for (let row = 0; row < 3; row++) screen.data.wheels[2]![offset + row * 2] = unusedSymbol;
  }
}

function arrangeCherryWin(screen: SlotMachineScreen): void {
  screen.bet = 1; screen.flags = 0x80;
  const rows: [number[], number[], number[]] = [
    [SLOT_SYMBOL.seven, SLOT_SYMBOL.cherry, SLOT_SYMBOL.bar],
    [SLOT_SYMBOL.fish, SLOT_SYMBOL.cherry, SLOT_SYMBOL.bird],
    [SLOT_SYMBOL.mouse, SLOT_SYMBOL.cherry, SLOT_SYMBOL.seven],
  ];
  writeRows(screen, rows);
}

async function driveArrangedSpin(arrange: (screen: SlotMachineScreen) => void, target: string): Promise<void> {
  let nextPressReady = true;
  let arranged = false;
  for (let frame = 0; frame < 2000 && slotHost.slotMachine?.session?.phase !== target; frame++) {
    const runtime = slotHost.slotMachine;
    if (runtime?.session?.phase === 'spinInputDelay' && runtime.screen) {
      const screen = runtime.screen;
      const stopping = screen.stoppingWhichWheel;
      const canRequest = (stopping !== 1 && stopping !== 2) || screen.slipCounters[stopping - 1] === 0;
      const wheel3WillStop = (stopping >= 3 && (screen.offsets[2] & 1) === 1)
        || (stopping === 2 && canRequest && nextPressReady && (screen.offsets[2] & 1) === 1);
      if (!arranged && wheel3WillStop) { arrange(screen); arranged = true; }
      if (stopping < 3 && canRequest && nextPressReady) {
        tick(['a']); nextPressReady = false;
      } else {
        tick(); nextPressReady = true;
      }
    } else {
      tick(textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
    }
    await Promise.resolve();
  }
  if (!arranged) throw new Error('slot wheel stop was not arranged before it completed');
  if (slotHost.slotMachine?.session?.phase !== target)
    throw new Error('arranged slot spin timed out at ' + slotHost.slotMachine?.session?.phase);
}

async function approachWorkingMachine(coins = 50): Promise<void> {
  await world('GameCorner', 17, 15, []);
  slotHost.coins = coins;
  host.bag.add('COIN_CASE');
  host.player.direction = 'right';
  const read = input.isPassPressed.bind(input);
  const a = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a' || read(button));
  try {
    expect(host.player.checkInteraction(host.gameMap, host.overworldDeps().npcs, hasFlag, true))
      .toMatchObject({ scriptId: 'START_SLOT_MACHINE', eventIndex: 0, argument: 0xd0 });
    slotHost.restOfPass(host.overworldDeps()); // main.ts's ordinary prepared-pass dispatch.
  } finally { a.mockRestore(); }
  expect(host.state).toBe('script');
}

function waitForPrompt(): void {
  for (let i = 0; i < 5000 && activeCommand()?.type !== 'yesNoChoice'; i++) {
    tick(textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] : []);
  }
  if (activeCommand()?.type !== 'yesNoChoice') throw new Error(`slot prompt timed out: ${JSON.stringify(activeCommand())}`);
}

function choose(answer: 'yes' | 'no'): void {
  for (let i = 0; i < 5; i++) tick();
  if (answer === 'no') { tick(['down']); for (let i = 0; i < 3; i++) tick(); }
  tick(['a']);
  for (let i = 0; i < 20; i++) tick();
}

async function driveUntil(predicate: () => boolean, limit: number, textPrompts = false): Promise<void> {
  for (let i = 0; i < limit && !predicate(); i++) {
    const press = textPrompts && textBox.isWaitingForInput && frameNow() % 4 === 0 ? ['a'] as const : [];
    tick([...press]);
    await Promise.resolve();
  }
  if (!predicate()) throw new Error(`slot main drive timed out: state=${host.state}; phase=${slotHost.slotMachine?.session?.phase}; text=${textBox.active ? textBox.saveScreen().buffer.join('') : ''}`);
}

beforeAll(() => loadMainBattleRig());
beforeEach(async () => {
  resetMainBattleRig();
  await host.startNewGame();
});
afterEach(() => vi.restoreAllMocks());

describe('D4 checkpoint-03a full-screen main integration', () => {
  it('NO returns from the real side-facing machine interaction with map tiles and palette restored', async () => {
    await approachWorkingMachine();
    const block = host.gameMap.getBlock(8, 2);
    waitForPrompt(); choose('no');
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 1000, true);
    expect(host.mapName).toBe('GameCorner');
    expect(host.gameMap.getBlock(8, 2)).toBe(block);
    expect(renderer.getActivePalette()).toBe('CELADON');
    expect(host.textBox.active).toBe(false);
    expect(slotHost.slotMachine).toBeNull();
  });

  it('YES shows the happy bubble, draws the ROM screen and B restores the Game Corner', async () => {
    await approachWorkingMachine();
    const sound = vi.spyOn(audio, 'playSFX');
    waitForPrompt(); choose('yes');
    const happy = vi.spyOn(renderer, 'drawHappyBubble');
    // gameLoop runs the real renderer while the 61-frame script bubble is active.
    slotHost.gameLoop(1000 + frameNow() * 20);
    expect(happy).toHaveBeenCalled();
    await driveUntil(() => slotHost.slotMachine?.stage === 'playing' && slotHost.slotMachine.session?.phase === 'bet', 3000, true);
    // AutoBgMapTransfer keeps copying the text window while the bet menu is idle.
    for (let i = 0; i < 3; i++) tick();

    const runtime = slotHost.slotMachine!;
    expect(textBox.saveScreen().buffer.join('')).toContain('Bet how many');
    expect((textBox as unknown as { visible: string[] }).visible.join('')).toContain('Bet how many');
    expect(runtime.screen).toBeInstanceOf(Object);
    expect(runtime.screen!.tileAt(0, 0)).toBeGreaterThanOrEqual(0);
    expect(runtime.screen!.offsets).toEqual([0, 0, 0]);
    expect(runtime.session!.betCursor).toBe(0);
    slotHost.renderSlotMachineState();
    slotHost.drawUiLayer();
    expect([...output.pixels].some((pixel, index) => index % 4 !== 3 && pixel !== 255)).toBe(true);
    let betTextPixels = 0;
    for (let y = 108; y < 136; y++) for (let x = 12; x < 104; x++) {
      const at = (y * output.width + x) * 4;
      if (output.pixels[at]! < 40 && output.pixels[at + 1]! < 40 && output.pixels[at + 2]! < 40) betTextPixels++;
    }
    expect(betTextPixels).toBeGreaterThan(0);
    expect(getNoTextDelay()).toBe(true);

    const randomBefore = host.random.hRandomAdd;
    for (let i = 0; i < 3; i++) tick();
    expect(host.random.hRandomAdd).not.toBe(randomBefore); // main VBlank Random keeps running in the slot state.
    tick(['b']);
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 1000, true);
    expect(host.mapName).toBe('GameCorner');
    expect(renderer.getActivePalette()).toBe('CELADON');
    expect(host.textBox.active).toBe(false);
    expect(slotHost.slotMachine).toBeNull();
    expect(getNoTextDelay()).toBe(false);
    expect(sound).toHaveBeenCalledWith('press_ab');
  });

  it.each([1, 2])('rejects the ×3 bet with %i coin(s) and returns to the menu with coins intact', async coins => {
    await approachWorkingMachine(coins);
    waitForPrompt(); choose('yes');
    await driveUntil(() => slotHost.slotMachine?.stage === 'playing' && slotHost.slotMachine.session?.phase === 'bet', 3000, true);
    for (let i = 0; i < 3; i++) tick(); // HandleMenuInput's initial Delay3 before the first read.
    tick(['a']); // Default cursor is ×3.

    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'notEnoughText', 200, true);
    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'bet' &&
      textBox.saveScreen().buffer.join('').includes('Not enough'), 1000, true);

    expect(slotHost.coins).toBe(coins);
    expect(slotHost.slotMachine?.session?.betCursor).toBe(0);
    expect(textBox.saveScreen().buffer.join('')).toContain('Not enough');
  });

  it('pays an arranged cherry through main, shows each coin, and saves the new balance through CONTINUE', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    await approachWorkingMachine();
    const sounds = vi.spyOn(audio, 'playSFX');
    waitForPrompt(); choose('yes');
    await driveUntil(() => slotHost.slotMachine?.stage === 'playing' && slotHost.slotMachine.session?.phase === 'bet', 3000, true);
    for (let frame = 0; frame < 3; frame++) tick();
    tick(['down']);
    for (let frame = 0; frame < 3; frame++) tick();
    tick(['down']);
    for (let frame = 0; frame < 3; frame++) tick();
    tick(['a']); // ×1
    expect([slotHost.slotMachine?.screen?.bet, slotHost.coins]).toEqual([1, 49]);

    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'spinInputDelay', 2000, true);
    await driveArrangedSpin(arrangeCherryWin, 'linedUpWait');
    const runtime = slotHost.slotMachine!;
    const screen = runtime.screen!;
    expect([screen.winningSymbol, screen.payout, screen.bgpRegister]).toEqual([8, 8, 0xe4]);
    const buffer = textBox.saveScreen().buffer;
    const row14 = buffer.slice(2 * 20, 3 * 20);
    const row16 = buffer.slice(4 * 20, 5 * 20);
    expect(row14.slice(5, 15).join('')).toBe(' lined up!');
    expect(row16.slice(1, 16).join('')).toBe('Scored 8 coins!');
    expect(buffer[4 * 20 + 18]).toBe('▼');

    slotHost.renderSlotMachineState(); slotHost.drawUiLayer();
    const readRegion = (x: number, y: number, width: number, height: number) => {
      const result: number[] = [];
      for (let row = y; row < y + height; row++) {
        const start = (row * output.width + x) * 4;
        result.push(...output.pixels.slice(start, start + width * 4));
      }
      return result;
    };
    const creditBefore = readRegion(5 * 8, 8, 4 * 8, 8);
    const payoutBefore = readRegion(11 * 8, 8, 4 * 8, 8);
    const symbolPixels = screen.winningSymbolPixels()!;
    const renderedSymbol = new Uint8ClampedArray(16 * 16 * 4);
    for (let row = 0; row < 16; row++) {
      const source = ((13 * 8 + row) * output.width + 2 * 8) * 4; // top half on row 13, bottom on row 14
      renderedSymbol.set(output.pixels.slice(source, source + 16 * 4), row * 16 * 4);
    }
    expect(renderedSymbol).toEqual(symbolPixels);

    const callsBeforeContinue = sounds.mock.calls.length;
    tick(['a']); // lined-up WaitForTextScrollButtonPress continues without a press sound
    expect(sounds.mock.calls.slice(callsBeforeContinue).some(([name]) => name === 'press_ab')).toBe(false);
    expect(audio.getMuteAudioAndPauseMusic()).toBe(1);
    expect(audio.getBattleAudioEngines().music.audioControl?.getMute()).toBe(1);
    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'payoutDelay', 1000);
    expect([screen.coins, screen.payout]).toEqual([50, 7]);
    expect(sounds).toHaveBeenCalledWith('slots_reward');
    slotHost.renderSlotMachineState(); slotHost.drawUiLayer();
    expect(readRegion(5 * 8, 8, 4 * 8, 8)).not.toEqual(creditBefore);
    expect(readRegion(11 * 8, 8, 4 * 8, 8)).not.toEqual(payoutBefore);
    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'oneMoreMenu', 1000, true);
    expect([slotHost.coins, screen.payout, audio.getMuteAudioAndPauseMusic()]).toEqual([57, 0, 0]);
    expect(textBox.saveScreen().buffer.join('')).toContain('One more');

    for (let frame = 0; frame < 3; frame++) tick();
    tick(['b']); // NO at One more go?
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 1000, true);
    slotHost.writeSave();
    expect(JSON.parse(store.get('p151-s')!).playerCoins).toBe(57);
    host.reset();
    await slotHost.loadSavedGame();
    expect(slotHost.coins).toBe(57);
  });

  it('saves the post-round coin balance and restores it on CONTINUE', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    await approachWorkingMachine();
    waitForPrompt(); choose('yes');
    await driveUntil(() => slotHost.slotMachine?.stage === 'playing' && slotHost.slotMachine.session?.phase === 'bet', 3000, true);
    for (let i = 0; i < 3; i++) tick(); // HandleMenuInput's initial Delay3 before the first read.
    const randomSpy = vi.spyOn(overworldRandomModule, 'overworldRandom');
    tick(['a']); // default ×3 bet
    // SetFlags: `and a` clears carry before `call Random`.
    expect(randomSpy.mock.calls.length).toBeGreaterThan(0);
    expect(randomSpy.mock.calls.every(([carry]) => carry === 0)).toBe(true);
    randomSpy.mockRestore();

    await driveArrangedSpin(arrangeNoMatchAfterRerolls, 'notThisTimeText');
    await driveUntil(() => textBox.isWaitingForInput, 1000);
    expect(textBox.saveScreen().buffer.join('')).toContain('Not this time!');
    expect(slotHost.slotMachine?.screen?.winningSymbol).toBeNull();
    tick(['a']); // the source text's PROMPT continues without a line being scored
    await driveUntil(() => slotHost.slotMachine?.session?.phase === 'oneMoreMenu', 1000, true);
    expect(slotHost.slotMachine?.session?.phase).toBe('oneMoreMenu');
    expect(slotHost.coins).toBe(47);
    for (let i = 0; i < 3; i++) tick(); // DisplayTwoOptionMenu's initial Delay3.
    tick(['b']); // B selects NO at One more go?
    await driveUntil(() => host.state === 'overworld' && getActiveScript() === null, 1000, true);

    slotHost.writeSave();
    expect(JSON.parse(store.get('p151-s')!).playerCoins).toBe(47);
    host.reset();
    await slotHost.loadSavedGame();
    expect(slotHost.coins).toBe(47);
  });
});

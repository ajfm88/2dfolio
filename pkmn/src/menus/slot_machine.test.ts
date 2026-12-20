import { afterEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getNoTextDelay, setNoTextDelay } from '../text/text_flags';
import { TextBox } from '../text';
import type { TextBox as TextBoxType } from '../text';
import * as input from '../input';
import * as menuRender from './menu_render';
import { SFX_FILES, SFX_IDS, sfxNameForSound } from '../audio/sound_ids';
import { gbcPaletteFromBytes } from '../renderer/palettes';
import type { SlotMachineData } from '../rom/extractors/slot_machine';
import { SlotMachineScreen, drawSlotMachineUi, slotMatchLines } from './slot_machine';
import { SlotMachineSession } from './slot_machine_session';
import type { SlotMachineSound } from './slot_machine_session';

function fixture(): SlotMachineData {
  return JSON.parse(readFileSync(resolve(__dirname, '../../data/slot_machine.json'), 'utf8')) as SlotMachineData;
}

// The symbol byte values are the odd-offset bytes in the actual wheel tables
// (slot_machine.asm:533-535), not values borrowed from the screen implementation.
const SYMBOL_TILES = { seven: 0x02, bar: 0x06, cherry: 0x0a, fish: 0x0e, bird: 0x12, mouse: 0x16 } as const;
type Board = [number[], number[], number[]];

function setBoard(screen: SlotMachineScreen, board: Board): void {
  const safe: Board = [[SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry],
    [SYMBOL_TILES.fish, SYMBOL_TILES.bird, SYMBOL_TILES.mouse],
    [SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry]];
  for (let wheel = 0; wheel < 3; wheel++) {
    screen.offsets[wheel as 0 | 1 | 2] = 1;
    for (let row = 0; row < 3; row++) screen.data.wheels[wheel]![1 + row * 2] = safe[wheel]![row]!;
    for (let row = 0; row < 3; row++) {
      const value = board[wheel]![row];
      if (value !== undefined) screen.data.wheels[wheel]![1 + row * 2] = value;
    }
  }
}

class InstantText {
  isComplete = true;
  readonly prints: { program: string; noDelay?: boolean; bindings?: { stringBuffer?: string } }[] = [];
  readonly writes: { column: number; row: number; glyph: string }[] = [];
  cursor = { column: 1, row: 14 };
  pauses = 0;
  scrollWaits = 0;
  print(source: { program: string }, options: {
    noDelay?: boolean; bindings?: { stringBuffer?: string }; asmEntry?: { label: string; next: string };
    asm?: Record<string, (state: { label: string; column: number; row: number }) => string | void>;
  }): void {
    this.prints.push({ program: source.program, noDelay: options.noDelay, bindings: options.bindings });
    if (options.asmEntry) options.asm?.[options.asmEntry.label]?.({ label: options.asmEntry.label, ...this.cursor });
    this.isComplete = true;
  }
  update(): void {}
  pauseTextCommand(): void { this.pauses++; this.isComplete = true; }
  waitScrollButton(): void { this.scrollWaits++; this.isComplete = false; }
  setCursor(column: number, row: number): void { this.cursor = { column, row }; }
  writeAt(column: number, row: number, glyph: string): void { this.writes.push({ column, row, glyph }); }
}

function makeSession(coins = 10) {
  const screen = new SlotMachineScreen(fixture(), coins, 253);
  const text = new InstantText();
  const sounds: string[] = [];
  const muteValues: number[] = [];
  const randomCarries: (0 | 1)[] = [];
  let randomCalls = 0;
  let soundIsFinished = true;
  const ports = {
    random: (carry: 0 | 1) => { randomCarries.push(carry); randomCalls++; return 210; },
    playSfx: (name: SlotMachineSound) => sounds.push(name),
    soundFinished: () => soundIsFinished,
    readJoypad: vi.fn(),
    coinsChanged: vi.fn(),
    setMuteAudioAndPauseMusic: (value: number) => muteValues.push(value),
  };
  const session = new SlotMachineSession(screen, text as unknown as TextBoxType, ports);
  return { screen, text, sounds, muteValues, randomCarries, ports, session,
    randomCalls: () => randomCalls, setSoundFinished: (value: boolean) => { soundIsFinished = value; } };
}

function lastPrint(text: InstantText): { program: string; noDelay?: boolean } | undefined {
  return text.prints[text.prints.length - 1];
}

function boardWithLine(line: readonly [number, number, number], symbol: number): Board {
  const board: Board = [[SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry],
    [SYMBOL_TILES.fish, SYMBOL_TILES.bird, SYMBOL_TILES.mouse],
    [SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry]];
  for (let wheel = 0; wheel < 3; wheel++) board[wheel]![line[wheel]!] = symbol;
  return board;
}

function matchedSession(symbol: number, flags = 0x80, coins = 50, allowMatchesCounter = 3) {
  const sessionParts = makeSession(coins);
  const { screen, session } = sessionParts;
  screen.bet = 1;
  screen.flags = flags;
  screen.allowMatchesCounter = allowMatchesCounter;
  screen.rerollCounter = 4;
  screen.stoppingWhichWheel = 3;
  screen.slipCounters[0] = screen.slipCounters[1] = 0;
  setBoard(screen, boardWithLine([1, 1, 1], symbol));
  const state = session as unknown as { phase: string; frames: number };
  state.phase = 'spinInputDelay'; state.frames = 1;
  session.tick();
  return sessionParts;
}

afterEach(() => {
  vi.restoreAllMocks();
  setNoTextDelay(false);
  for (const button of ['a', 'b', 'up', 'down', 'left', 'right', 'start', 'select'] as const) input.setKey(button, false);
  input.updateInput(); input.syncJoypadRead();
});

describe('D4 checkpoint-03a slot screen', () => {
  it('keeps the 20×12 tilemap, draws the $1c OAM window, then spins from offset zero', () => {
    const data = fixture();
    const screen = new SlotMachineScreen(data, 50, 253);
    expect(screen.tilemap.slice(0, 240)).toEqual(data.tilemap);
    expect(screen.tileAt(19, 11)).toBe(data.tilemap[239]);
    expect(screen.offsets).toEqual([0, 0, 0]); // Load tiles draws at $1c before the 20-byte WRAM clear.
    expect(screen.oam.slice(0, 2)).toEqual([
      { y: 0x58, x: 0x30, tile: data.wheels[0]![0x1c]!, attributes: 0x80 },
      { y: 0x58, x: 0x38, tile: data.wheels[0]![0x1c]! + 1, attributes: 0x80 },
    ]);
    expect(screen.oam[12]).toEqual({ y: 0x58, x: 0x50, tile: data.wheels[1]![0x1c]!, attributes: 0x80 });
    expect(screen.oam[24]).toEqual({ y: 0x58, x: 0x70, tile: data.wheels[2]![0x1c]!, attributes: 0x80 });
    screen.animateAllWheels();
    expect(screen.offsets).toEqual([1, 1, 1]);
    expect(screen.oam.slice(0, 2)).toEqual([
      { y: 0x58, x: 0x30, tile: data.wheels[0]![0]!, attributes: 0x80 },
      { y: 0x58, x: 0x38, tile: data.wheels[0]![0]! + 1, attributes: 0x80 },
    ]);
  });

  it('keeps OBJ reels behind BG colours 1–3 and visible through colour 0', () => {
    const data = fixture();
    data.tilemap[9 * 20 + 5] = 1;
    data.bgTiles[16] = 0x80; // BG colour 1 at screen pixel (40,72).
    data.objTiles[16 * 1 + 1] = 0xff; // reel tile 1 uses OBJ colour 2 on its first row.
    for (const wheel of data.wheels) wheel.fill(1);
    const screen = new SlotMachineScreen(data, 50, 253);
    const pixels = screen.renderPixels();
    const pixel = (x: number, y: number) => Array.from(pixels.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 3));
    expect(screen.oam[0]?.attributes).toBe(0x80);
    const palette = gbcPaletteFromBytes(data.palettes[0]!);
    expect(pixel(40, 72)).toEqual(palette[1]); // BG colour 1 masks the reel.
    expect(pixel(41, 72)).toEqual(palette[2]); // BG colour 0 exposes OBJ colour 2.
  });

  it('maps BlkPacket_Slots: pal 1 frame, pal 2 rows 4-9, pal 3 rows 6-7, pal 0 reels and message box', () => {
    const screen = new SlotMachineScreen(fixture(), 50, 253);
    const pal = (x: number, y: number): number =>
      (screen as unknown as { backgroundPalette(x: number, y: number): number }).backgroundPalette(x, y);
    expect([pal(0, 0), pal(19, 3), pal(0, 10), pal(19, 11)]).toEqual([1, 1, 1, 1]);
    expect([pal(0, 4), pal(19, 5), pal(0, 8), pal(19, 9)]).toEqual([2, 2, 2, 2]);
    expect([pal(0, 6), pal(19, 7)]).toEqual([3, 3]);
    expect([pal(4, 4), pal(15, 9), pal(8, 6)]).toEqual([0, 0, 0]);
    expect([pal(3, 5), pal(16, 5)]).toEqual([2, 2]);
    expect([pal(0, 12), pal(19, 17)]).toEqual([0, 0]);
  });

  it('draws zero padded credit and payout plus the four-row bet cursor at cartridge coordinates', () => {
    const screen = new SlotMachineScreen(fixture(), 50, 253);
    const text = vi.spyOn(menuRender, 'drawText').mockImplementation(() => {});
    const box = vi.spyOn(menuRender, 'drawBox').mockImplementation(() => {});
    drawSlotMachineUi(screen, 1);
    const positionedText = text.mock.calls.map(([label, x, y]) => [label, x, y]);
    expect(positionedText).toContainEqual(['0050', 5 * 8, 8]);
    expect(positionedText).toContainEqual(['0000', 11 * 8, 8]);
    expect(box).toHaveBeenCalledWith(14 * 8, 11 * 8, 6 * 8, 7 * 8);
    expect(positionedText).toContainEqual(['\u00d73', 16 * 8, 12 * 8]);
    expect(positionedText).toContainEqual(['\u00d72', 16 * 8, 14 * 8]);
    expect(positionedText).toContainEqual(['\u00d71', 16 * 8, 16 * 8]);
    expect(positionedText).toContainEqual(['\u25b6', 15 * 8, 14 * 8]);
  });

  it.each([
    [1, [6]], [2, [4, 8, 6]], [3, [2, 10, 4, 8, 6]],
  ] as const)('lights the exact two-tile ball rows for a bet of %i', (bet, litRows) => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    screen.lightBalls(bet);
    for (const row of [2, 4, 6, 8, 10]) {
      const tile = (litRows as readonly number[]).includes(row) ? 0x14 : 0x23;
      expect([screen.tileAt(3, row), screen.tileAt(3, row + 1), screen.tileAt(16, row), screen.tileAt(16, row + 1)])
        .toEqual([tile, tile + 1, tile, tile + 1]);
    }
    screen.putOutLitBalls();
    for (const row of [2, 4, 6, 8, 10]) expect(screen.tileAt(3, row)).toBe(0x23);
  });

  it.each([
    [250, 0, 0, 0], [250, 210, 0, 0], [250, 211, 0, 0x40], [250, 250, 0, 0x40],
    [250, 251, 0, 0x80], [250, 253, 0, 0x80], [250, 254, 0, 0x80],
    [253, 251, 0, 0x40], [253, 253, 0, 0x40], [253, 254, 0, 0x80],
    // `set` keeps the other bit from a previous bet; only the low path writes 0.
    [250, 251, 0x40, 0xc0], [250, 211, 0x40, 0x40], [250, 210, 0x40, 0],
  ])('sets flags with mode chance %i and hRandomAdd %i over flags %i', (chance, random, initial, flags) => {
    const screen = new SlotMachineScreen(fixture(), 50, chance);
    screen.flags = initial;
    expect(screen.setFlags(random)).toBe(random);
    expect(screen.flags).toBe(flags);
  });

  it('does not call Random when bit 7 is set or matches are allowed; Random 0 grants the counter', () => {
    const screen = new SlotMachineScreen(fixture(), 50, 250);
    let draws = 0;
    screen.flags = 0x80;
    expect(screen.setFlags(() => { draws++; return 251; })).toBeNull();
    screen.flags = 0;
    screen.allowMatchesCounter = 2;
    expect(screen.setFlags(() => { draws++; return 251; })).toBeNull();
    expect(screen.flags).toBe(0x40);
    screen.allowMatchesCounter = 0;
    screen.flags = 0;
    expect(screen.setFlags(() => { draws++; return 0; })).toBe(0);
    expect([draws, screen.allowMatchesCounter, screen.flags]).toEqual([1, 60, 0]);
  });

  it.each([
    [1, [6]], [2, [4, 8, 6]], [3, [2, 10, 4, 8, 6]],
  ] as const)('places a %i-coin bet, subtracts coins and initializes slip and reroll counters', (bet, litRows) => {
    const screen = new SlotMachineScreen(fixture(), 8, 253);
    let randomCalls = 0;
    screen.placeBet(bet, () => { randomCalls++; return 210; });
    expect([screen.coins, screen.bet, screen.slipCounters, screen.rerollCounter, randomCalls]).toEqual([8 - bet, bet, [4, 4], 4, 1]);
    for (const row of [2, 4, 6, 8, 10]) {
      const tile = (litRows as readonly number[]).includes(row) ? 0x14 : 0x23;
      expect([screen.tileAt(3, row), screen.tileAt(3, row + 1), screen.tileAt(16, row), screen.tileAt(16, row + 1)])
        .toEqual([tile, tile + 1, tile, tile + 1]);
    }
  });
});

describe('D4 checkpoint-03b slot matches and rewards', () => {
  const linesByBet = {
    1: [[1, 1, 1]],
    2: [[2, 2, 2], [0, 0, 0], [1, 1, 1]],
    3: [[0, 1, 2], [2, 1, 0], [2, 2, 2], [0, 0, 0], [1, 1, 1]],
  } as const;
  const allLines = [[0, 1, 2], [2, 1, 0], [2, 2, 2], [0, 0, 0], [1, 1, 1]] as const;

  it('checks each bet line in cartridge order and ignores lines outside that bet', () => {
    for (const bet of [1, 2, 3] as const) {
      const allowed = linesByBet[bet];
      expect(slotMatchLines(bet)).toEqual(allowed);
      for (const line of allowed) {
        const screen = new SlotMachineScreen(fixture(), 50, 253);
        screen.bet = bet; screen.flags = 0x80;
        screen.rerollCounter = 4;
        setBoard(screen, boardWithLine(line, SYMBOL_TILES.cherry));
        expect(screen.checkForMatches()).toEqual({ kind: 'win', symbol: SYMBOL_TILES.cherry });
        expect(screen.winningSymbol).toBe(8);
      }
      for (const line of allLines.filter(candidate => !allowed.some(
        entry => entry.every((row, wheel) => row === candidate[wheel])))) {
        const screen = new SlotMachineScreen(fixture(), 50, 253);
        screen.bet = bet; screen.flags = 0x80;
        screen.rerollCounter = 4;
        setBoard(screen, boardWithLine(line, SYMBOL_TILES.cherry));
        expect(screen.checkForMatches()).toEqual({ kind: 'reroll' });
        expect([screen.winningSymbol, screen.rerollCounter]).toEqual([null, 3]);
      }
    }
  });

  it('rerolls matches with flags 0, refuses 7/BAR under bit 6, and accepts the other symbols', () => {
    const noFlags = matchedSession(SYMBOL_TILES.cherry, 0);
    expect(noFlags.session.phase).toBe('rerollHalfDelay');
    expect([noFlags.screen.winningSymbol, noFlags.screen.rerollCounter]).toEqual([null, 4]);

    for (const symbol of [SYMBOL_TILES.seven, SYMBOL_TILES.bar]) {
      const refused = matchedSession(symbol, 0x40);
      expect(refused.session.phase).toBe('rerollHalfDelay');
      expect([refused.screen.winningSymbol, refused.screen.rerollCounter]).toEqual([null, 4]);
      const allowed = matchedSession(symbol, 0x80);
      expect(allowed.screen.winningSymbol).toBe(symbol - 2);
    }
    for (const symbol of [SYMBOL_TILES.cherry, SYMBOL_TILES.fish, SYMBOL_TILES.bird, SYMBOL_TILES.mouse]) {
      const accepted = matchedSession(symbol, 0x40);
      expect(accepted.screen.winningSymbol).toBe(symbol - 2);
      expect(accepted.session.phase).toBe('flash');
    }
  });

  it('uses the first matching line: a top-row 7 rerolls before a bottom-row cherry is considered', () => {
    const screen = new SlotMachineScreen(fixture(), 50, 253);
    screen.bet = 3; screen.flags = 0x40; screen.rerollCounter = 4;
    setBoard(screen, [
      [SYMBOL_TILES.cherry, SYMBOL_TILES.bar, SYMBOL_TILES.seven],
      [SYMBOL_TILES.cherry, SYMBOL_TILES.fish, SYMBOL_TILES.seven],
      [SYMBOL_TILES.cherry, SYMBOL_TILES.bar, SYMBOL_TILES.seven],
    ]);
    expect(screen.checkForMatches()).toEqual({ kind: 'reroll' });
    expect([screen.winningSymbol, screen.rerollCounter]).toEqual([null, 4]);
  });

  it('decrements before deciding: bit-6 misses get exactly three two-frame wheel-3 re-rolls', () => {
    const parts = makeSession(10);
    const { screen, session, text } = parts;
    screen.bet = 1; screen.flags = 0x40; screen.rerollCounter = 4; screen.stoppingWhichWheel = 3;
    screen.slipCounters[0] = screen.slipCounters[1] = 0;
    setBoard(screen, [[SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry],
      [SYMBOL_TILES.fish, SYMBOL_TILES.bird, SYMBOL_TILES.mouse],
      [SYMBOL_TILES.seven, SYMBOL_TILES.bar, SYMBOL_TILES.cherry]]);
    const state = session as unknown as { phase: string; frames: number };
    state.phase = 'spinInputDelay'; state.frames = 1;
    session.tick();
    expect([screen.rerollCounter, session.phase, screen.offsets[2]]).toEqual([3, 'rerollHalfDelay', 2]);
    const halfView = screen.oam.slice(24, 26).map(sprite => sprite.tile);
    session.tick();
    expect([screen.offsets[2], session.phase]).toEqual([3, 'rerollAlignedDelay']);
    const alignedView = screen.oam.slice(24, 26).map(sprite => sprite.tile);
    expect(halfView).toEqual([screen.data.wheels[2]![1]!, screen.data.wheels[2]![1]! + 1]);
    expect(alignedView).toEqual([screen.data.wheels[2]![2]!, screen.data.wheels[2]![2]! + 1]);
    session.tick(); // the complete check rereads all three reels at their current offsets
    expect(screen.wheelSymbols.map(rows => [...rows])).toEqual([
      [screen.data.wheels[0]![1]!, screen.data.wheels[0]![3]!, screen.data.wheels[0]![5]!],
      [screen.data.wheels[1]![1]!, screen.data.wheels[1]![3]!, screen.data.wheels[1]![5]!],
      [screen.data.wheels[2]![3]!, screen.data.wheels[2]![5]!, screen.data.wheels[2]![7]!],
    ]);
    for (let tick = 0; tick < 8 && session.phase !== 'notThisTimeText'; tick++) session.tick();
    expect([screen.rerollCounter, screen.offsets[2], session.phase, lastPrint(text)?.program])
      .toEqual([0, 7, 'notThisTimeText', '_NotThisTimeText']);
  });

  it('wraps wheel 3 from offset 29 through its half-symbol and aligned frames', () => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    screen.offsets[2] = 29;
    screen.data.wheels[2]![29] = SYMBOL_TILES.fish;
    screen.animateWheel3();
    expect([screen.offsets[2], screen.oam[24]!.tile]).toEqual([0, SYMBOL_TILES.fish]);
    screen.animateWheel3();
    expect([screen.offsets[2], screen.oam[24]!.tile]).toEqual([1, screen.data.wheels[2]![0]]);
  });

  it.each([
    [SYMBOL_TILES.seven, 300, 20, 'get_item2'],
    [SYMBOL_TILES.bar, 100, 8, 'get_key_item'],
    [SYMBOL_TILES.cherry, 8, 2, undefined],
    [SYMBOL_TILES.fish, 15, 4, undefined],
    [SYMBOL_TILES.bird, 15, 4, undefined],
    [SYMBOL_TILES.mouse, 15, 4, undefined],
  ] as const)('pays symbol $0 as $1, flashes $2 steps, then prints the matching line', (symbol, payout, flashCount, rewardSound) => {
    const parts = matchedSession(symbol);
    const { screen, session, text, sounds } = parts;
    if (symbol === SYMBOL_TILES.seven) {
      expect(lastPrint(text)?.program).toBe('_YeahText');
      session.tick(); // TextCommand_PAUSE follows the returned YeahText program.
      expect(session.phase).toBe('yeahPause');
      session.tick();
      expect(text.pauses).toBe(1);
      expect(parts.randomCarries).toEqual([0]);
      expect(screen.allowMatchesCounter).toBe(0);
      expect(screen.flags).toBe(0);
    }
    if (rewardSound) expect(sounds).toContain(rewardSound);
    if (symbol === SYMBOL_TILES.bar) {
      expect(screen.flags).toBe(0);
      expect(screen.allowMatchesCounter).toBe(3);
    }
    if (symbol >= SYMBOL_TILES.cherry) expect(screen.allowMatchesCounter).toBe(2);
    expect(screen.bgpRegister).toBe(0xa4);
    for (let frame = 0; frame < flashCount * 5 - 1; frame++) session.tick();
    expect(session.phase).toBe('flash');
    expect(screen.bgpRegister).toBe((flashCount % 2) ? 0xa4 : 0xe4);
    session.tick();
    expect(session.phase).toBe('linedUpText');
    expect([screen.payout, screen.bgpRegister]).toEqual([payout, 0xe4]);
    expect(lastPrint(text)).toMatchObject({ program: '_LinedUpText', bindings: { stringBuffer: String(payout) } });
    expect(text.writes).toContainEqual({ column: 18, row: 16, glyph: '\u25bc' });
    expect(text.cursor).toEqual({ column: 5, row: 14 });
    expect(screen.winningSymbolVisible).toBe(true);
  });

  it('decrements a nonzero 8/15 allow counter, leaves zero alone, and waits for the final sound before payout', () => {
    for (const [symbol, counter] of [[SYMBOL_TILES.cherry, 0], [SYMBOL_TILES.fish, 2]] as const) {
      const parts = matchedSession(symbol, 0x40, 50, counter);
      parts.session.tick(); // one of the flash frames
      expect(parts.screen.allowMatchesCounter).toBe(counter === 0 ? 0 : 1);
    }

    const parts = matchedSession(SYMBOL_TILES.cherry);
    const { screen, session, text, sounds, muteValues } = parts;
    for (let i = 0; i < 10; i++) session.tick();
    session.tick(); // finish the 2-step flash and print lined up
    session.tick(); // install the scroll-button wait
    expect(session.phase).toBe('linedUpWait');
    text.isComplete = true; // a fresh A/B press completed the no-beep wait
    session.tick();
    expect([muteValues[muteValues.length - 1], session.phase, screen.coins, screen.payout]).toEqual([1, 'payoutSoundWait', 50, 8]);
    parts.setSoundFinished(false);
    session.tick();
    expect([session.phase, screen.coins, screen.payout]).toEqual(['payoutSoundWait', 50, 8]);
    parts.setSoundFinished(true);
    session.tick();
    expect([session.phase, screen.coins, screen.payout, sounds.filter(name => name === 'slots_reward').length])
      .toEqual(['payoutDelay', 51, 7, 1]);
  });

  it('keeps the 300 flag at $7f, clears it at $80, and always clears the allow counter', () => {
    for (const [randomByte, expectedFlags] of [[0x7f, 0x80], [0x80, 0]] as const) {
      const parts = matchedSession(SYMBOL_TILES.seven, 0x80);
      parts.ports.random = carry => { parts.randomCarries.push(carry); return randomByte; };
      parts.session.tick(); // YeahText's trailing text_pause
      parts.session.tick(); // get_item2, Random, then the 20-step flash
      expect([parts.screen.flags, parts.screen.allowMatchesCounter, parts.randomCarries]).toEqual([expectedFlags, 0, [0]]);
    }
  });

  it('resolves get_key_item, get_item2 and slots_reward through the Game Corner Audio-3 bank', () => {
    const entries = [SFX_IDS.get_key_item, SFX_IDS.get_item2, SFX_IDS.slots_reward];
    expect(entries).toEqual([0x94, 0x89, 0xbf]);
    expect(entries.map(id => sfxNameForSound(id, 0x1f))).toEqual(['get_key_item', 'get_item2', 'slots_reward']);
    expect(entries.map(id => SFX_FILES[0x1f][id])).toEqual(['get_key_item', 'get_item2', 'slots_reward']);
  });

  it('toggles the reel palette on payout passes five and ten', () => {
    const parts = matchedSession(SYMBOL_TILES.fish);
    const { screen, session, text, sounds } = parts;
    for (let i = 0; i < 20; i++) session.tick();
    session.tick(); session.tick();
    text.isComplete = true;
    session.tick(); session.tick(); // scroll wait then first payout pass
    expect([screen.payout, screen.obp0Register]).toEqual([14, 0xe4]);
    for (let pass = 2; pass <= 10; pass++) {
      for (let frame = 0; frame < 8; frame++) session.tick();
      expect(screen.obp0Register).toBe(pass === 5 || (pass >= 6 && pass < 10) ? 0xa4 : 0xe4);
      if (pass === 10) expect([screen.payout, sounds.filter(name => name === 'slots_reward').length]).toEqual([5, 10]);
    }
    expect(screen.obp0Register).toBe(0xe4);
  });

  it.each([[SYMBOL_TILES.seven, 4], [SYMBOL_TILES.bar, 4], [SYMBOL_TILES.cherry, 8], [SYMBOL_TILES.fish, 8]] as const)(
    'waits %i frames between payout coins for symbol $0', (symbol, frames) => {
      const parts = matchedSession(symbol);
      const { screen, session, text } = parts;
      if (symbol === SYMBOL_TILES.seven) { session.tick(); session.tick(); }
      for (let i = 0; i < (symbol === SYMBOL_TILES.seven ? 100 : symbol === SYMBOL_TILES.bar ? 40 : symbol === SYMBOL_TILES.cherry ? 10 : 20); i++)
        if (session.phase === 'flash') session.tick();
      if (session.phase === 'flash') session.tick();
      if (session.phase === 'linedUpText') session.tick();
      text.isComplete = true;
      session.tick(); // mute, then wait for sound
      session.tick(); // first coin
      const payoutAfterFirst = screen.payout;
      for (let i = 0; i < frames - 1; i++) session.tick();
      expect(screen.payout).toBe(payoutAfterFirst);
      session.tick();
      expect(screen.payout).toBe(payoutAfterFirst - 1);
    },
  );

  it('caps credits at 9999 while all eight cherry coins count down, then restores OBP0 and music', () => {
    const parts = matchedSession(SYMBOL_TILES.cherry);
    const { screen, session, text, sounds, muteValues } = parts;
    for (let i = 0; i < 10; i++) session.tick();
    session.tick(); session.tick();
    text.isComplete = true;
    session.tick(); parts.setSoundFinished(true); session.tick();
    screen.coins = 9999;
    for (let i = 0; i < 8 * 8 + 1; i++) session.tick();
    expect([screen.coins, screen.payout, screen.obp0Register, muteValues[muteValues.length - 1]]).toEqual([9999, 0, 0xe4, 0]);
    expect(sounds.filter(name => name === 'slots_reward')).toHaveLength(8);
  });
});

describe('D4 checkpoint-03b slot palette and text pause', () => {
  it('maps all four BG palettes and the winning symbol from shade 3 to shade 2, then restores them', () => {
    const data = fixture();
    const fillShade = (tile: number, shade: number) => {
      for (let row = 0; row < 8; row++) {
        data.bgTiles[tile * 16 + row * 2] = (shade & 1) ? 0xff : 0;
        data.bgTiles[tile * 16 + row * 2 + 1] = (shade & 2) ? 0xff : 0;
      }
    };
    const samples = [
      { palette: 1, tileX: 0, tileY: 0, tile: 1, x: 0, y: 0 },
      { palette: 2, tileX: 0, tileY: 4, tile: 2, x: 0, y: 32 },
      { palette: 3, tileX: 0, tileY: 6, tile: 3, x: 0, y: 48 },
      { palette: 0, tileX: 4, tileY: 4, tile: 4, x: 32, y: 32 },
    ] as const;
    for (const sample of samples) {
      data.tilemap[sample.tileY * 20 + sample.tileX] = sample.tile;
      fillShade(sample.tile, 3);
    }
    fillShade(0x27, 1); fillShade(0x28, 2); fillShade(0x25, 3); fillShade(0x26, 0);
    data.objTiles.fill(0);
    const screen = new SlotMachineScreen(data, 50, 253);
    screen.winningSymbol = 0;
    const colors = data.palettes.map(gbcPaletteFromBytes);
    const pixel = (pixels: Uint8ClampedArray, x: number, y: number) => Array.from(pixels.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 3));
    const normal = screen.renderPixels();
    for (const sample of samples) expect(pixel(normal, sample.x, sample.y)).toEqual(colors[sample.palette]![3]);
    const symbolPixel = (pixels: Uint8ClampedArray, x: number, y: number) => Array.from(pixels.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 3));
    const symbolNormal = screen.winningSymbolPixels()!;
    expect([symbolPixel(symbolNormal, 0, 0), symbolPixel(symbolNormal, 15, 0),
      symbolPixel(symbolNormal, 0, 15), symbolPixel(symbolNormal, 15, 15)])
      .toEqual([colors[0]![1], colors[0]![2], colors[0]![3], colors[0]![0]]);
    screen.toggleBGP();
    const flashed = screen.renderPixels();
    for (const sample of samples) expect(pixel(flashed, sample.x, sample.y)).toEqual(colors[sample.palette]![2]);
    const symbolFlash = screen.winningSymbolPixels()!;
    expect([symbolPixel(symbolFlash, 0, 0), symbolPixel(symbolFlash, 15, 0),
      symbolPixel(symbolFlash, 0, 15), symbolPixel(symbolFlash, 15, 15)])
      .toEqual([colors[0]![1], colors[0]![2], colors[0]![2], colors[0]![0]]);
    screen.toggleBGP();
    const restored = screen.renderPixels();
    for (const sample of samples) expect(pixel(restored, sample.x, sample.y)).toEqual(colors[sample.palette]![3]);
  });

  it('runs TextCommand_PAUSE for 30 frames unless A or B is held and never beeps', () => {
    for (const [button, waitFrames] of [[null, 30], ['a', 0], ['b', 0]] as const) {
      for (const key of ['a', 'b', 'up', 'down', 'left', 'right', 'start', 'select'] as const) input.setKey(key, false);
      input.updateInput();
      if (button) { input.setKey(button, true); input.updateInput(); }
      const beep = vi.fn();
      const box = new TextBox({ closeFrames: () => 0, updateSprites: () => {}, sound: {
        play: vi.fn(), finished: () => true, beep,
      } });
      box.open({ spriteUpdate: false });
      box.pauseTextCommand();
      if (waitFrames === 0) expect(box.isComplete).toBe(true);
      else {
        for (let frame = 0; frame < waitFrames - 1; frame++) {
          box.update();
          expect(box.isComplete).toBe(false);
        }
        box.update();
        expect(box.isComplete).toBe(true);
      }
      expect(beep).not.toHaveBeenCalled();
      box.dismiss();
    }
  });
});

describe('D4 checkpoint-03a slot wheel stop logic', () => {
  it('only accepts a stop at an odd byte offset and ignores A while that wheel is slipping', () => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    const first = screen.spinPass(true);
    expect(first).toMatchObject({ acceptedA: true, stopSound: true });
    expect(screen.stoppingWhichWheel).toBe(1);
    screen.slipCounters[0] = 4;
    const ignored = screen.spinPass(true);
    expect(ignored).toMatchObject({ acceptedA: false, stopSound: false });
    expect(screen.stoppingWhichWheel).toBe(1);

    screen.offsets[0] = 2;
    screen.stoppingWhichWheel = 1;
    screen.slipCounters[0] = 0;
    expect(screen.stopEligible(0)).toBe(false);
    screen.spinPass(false);
    expect(screen.offsets[0]).toBe(3); // even 2 advances; it cannot stop here.
    expect(screen.stopEligible(0)).toBe(true);
  });

  it('uses wheel 1 middle-cherry slip rule and retains the bit-7 seven-loop bug', () => {
    const data = fixture();
    const ordinary = new SlotMachineScreen(data, 10, 253);
    data.wheels[0]![1] = 2; data.wheels[0]![3] = 10; data.wheels[0]![5] = 6;
    ordinary.offsets[0] = 1; ordinary.stoppingWhichWheel = 1; ordinary.slipCounters[0] = 4;
    ordinary.spinPass(false);
    expect([ordinary.offsets[0], ordinary.slipCounters[0]]).toEqual([2, 3]); // cherry keeps spinning.

    const seven = new SlotMachineScreen(fixture(), 10, 253);
    seven.data.wheels[0]![1] = 2; seven.data.wheels[0]![3] = 2; seven.data.wheels[0]![5] = 2;
    seven.flags = 0x80; seven.offsets[0] = 1; seven.stoppingWhichWheel = 1; seven.slipCounters[0] = 4;
    seven.spinPass(false);
    expect([seven.offsets[0], seven.slipCounters[0]]).toEqual([2, 3]); // 7 does not terminate the cartridge's CP/jr-c loop.
  });

  it.each([
    [[2, 6, 10], [2, 13, 14]], // bottom 1 ↔ bottom 2
    [[2, 6, 10], [13, 2, 14]], // bottom 1 ↔ middle 2
    [[2, 6, 10], [13, 6, 14]], // middle 1 ↔ middle 2
    [[2, 6, 10], [13, 10, 14]], // top 1 ↔ middle 2
    [[2, 6, 10], [13, 14, 10]], // top 1 ↔ top 2
  ] as const)('stops wheel 2 when its ordered five-pair search finds a line in %j and %j', (wheel1, wheel2) => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    screen.wheelSymbols[0].splice(0, 3, ...wheel1);
    screen.data.wheels[1]![1] = wheel2[0]; screen.data.wheels[1]![3] = wheel2[1]; screen.data.wheels[1]![5] = wheel2[2];
    screen.offsets[1] = 1; screen.stoppingWhichWheel = 2; screen.slipCounters[1] = 4;
    screen.spinPass(false);
    expect([screen.offsets[1], screen.slipCounters[1]]).toEqual([1, 0]); // Z -> .stopWheel; StopOrAnimWheel2 ret z.
  });

  it('keeps wheel 2 slipping on a nonmatching line and stops wheel 3 immediately on an odd offset', () => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    screen.wheelSymbols[0].splice(0, 3, 2, 6, 10);
    screen.data.wheels[1]![1] = 13; screen.data.wheels[1]![3] = 14; screen.data.wheels[1]![5] = 15;
    screen.offsets[1] = 1; screen.stoppingWhichWheel = 2; screen.slipCounters[1] = 4;
    screen.spinPass(false);
    expect([screen.offsets[1], screen.slipCounters[1]]).toEqual([2, 3]); // NZ animates the wheel.

    screen.offsets[2] = 1; screen.stoppingWhichWheel = 3;
    expect(screen.spinPass(false)).toMatchObject({ done: true });
    expect(screen.offsets[2]).toBe(1);
  });

  it.each([
    { label: 'a matched seven', wheel1: [2, 6, 10], wheel2: [14, 2, 18], expected: [1, 0] },
    { label: 'a matched cherry', wheel1: [2, 10, 14], wheel2: [18, 10, 22], expected: [2, 3] },
    { label: 'the bottom seven with no match', wheel1: [2, 6, 10], wheel2: [6, 14, 18], expected: [1, 0] },
    { label: 'a nonmatching bottom mouse', wheel1: [2, 6, 10], wheel2: [14, 18, 22], expected: [2, 3] },
  ])('applies wheel 2 bit-7 stop rule for $label', ({ wheel1, wheel2, expected }) => {
    const screen = new SlotMachineScreen(fixture(), 10, 253);
    screen.flags = 0x80;
    screen.wheelSymbols[0].splice(0, 3, ...wheel1);
    screen.offsets[0] = 1;
    screen.slipCounters[0] = 0; // Preserve the already-read first-wheel symbol rows.
    screen.data.wheels[1]![1] = wheel2[0]!;
    screen.data.wheels[1]![3] = wheel2[1]!;
    screen.data.wheels[1]![5] = wheel2[2]!;
    screen.offsets[1] = 1;
    screen.stoppingWhichWheel = 2;
    screen.slipCounters[1] = 4;
    screen.spinPass(false);
    expect([screen.offsets[1], screen.slipCounters[1]]).toEqual(expected);
  });
});

describe('D4 checkpoint-03a slot session timing and sound requests', () => {
  it('prints the bet prompt, plays new-spin before Start, runs 20 open passes, then reads once every three frames', () => {
    setNoTextDelay(true); // PromptUserToPlaySlots sets it before MainSlotMachineLoop prints.
    const { screen, text, sounds, ports, session } = makeSession();
    let pressed = false;
    const passPressed = vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a' && pressed);
    expect(session.phase).toBe('betText');
    expect(text.prints[0]).toEqual({ program: '_BetHowManySlotMachineText', noDelay: true });
    session.tick(); // enter the three-item bet menu
    for (let i = 0; i < 3; i++) session.tick();
    pressed = true; session.tick(); pressed = false;
    expect(session.phase).toBe('waitSpinSound');
    expect(screen.coins).toBe(7);
    session.tick();
    expect(sounds.slice(-1)).toEqual(['slots_new_spin']);
    expect(lastPrint(text)).toEqual({ program: '_StartSlotMachineText', noDelay: true });
    const animate = vi.spyOn(screen, 'animateAllWheels');
    session.tick(); // Start text terminates, then the first wheel pass runs immediately.
    while (session.phase === 'openingSpin') session.tick();
    expect(animate).toHaveBeenCalledTimes(20);
    expect(session.phase).toBe('spinInputDelay');
    passPressed.mockRestore();
    for (const button of ['a', 'b', 'up', 'down', 'left', 'right', 'start', 'select'] as const) input.setKey(button, false);
    input.updateInput(); input.syncJoypadRead();
    ports.readJoypad.mockImplementation(input.readJoypad);
    const readsBeforeSpin = ports.readJoypad.mock.calls.length;
    input.setKey('a', true); input.updateInput(); session.tick();
    const firstRead = ports.readJoypad.mock.calls.length;
    expect(firstRead).toBe(readsBeforeSpin + 1);
    expect(sounds).toContain('slots_stop_wheel');
    let ticksToNextRead = 0;
    while (ports.readJoypad.mock.calls.length === firstRead && ticksToNextRead < 4) {
      input.updateInput(); session.tick(); ticksToNextRead++;
    }
    expect(ticksToNextRead).toBe(3);
    expect(ports.readJoypad.mock.calls.length).toBe(readsBeforeSpin + 2);
    expect(screen.stoppingWhichWheel).toBe(1); // hJoy7 is 0 here: a held A is not a second press.
    expect(SFX_IDS.slots_new_spin).toBe(0xc0);
    expect(SFX_IDS.slots_stop_wheel).toBe(0xbe);
    expect(SFX_IDS.press_ab).toBe(0x90);
  });

  it('requests one stop sound for each accepted A stop, and none while slipping', () => {
    const { screen, sounds, session } = makeSession();
    const apply = (session as unknown as { applySpinPass(pressed: boolean): void }).applySpinPass.bind(session);
    apply(true); // start stopping wheel 1
    screen.slipCounters[0] = 4;
    apply(true); // ignored until wheel 1 has stopped slipping
    screen.slipCounters[0] = 0;
    apply(true); // start stopping wheel 2
    screen.slipCounters[1] = 4;
    apply(true); // ignored until wheel 2 has stopped slipping
    screen.slipCounters[1] = 0;
    apply(true); // start stopping wheel 3
    expect(sounds.filter(name => name === 'slots_stop_wheel')).toHaveLength(3);
    screen.slipCounters[0] = screen.slipCounters[1] = 4; // only values 1 and 2 read a slip counter
    screen.offsets[2] = 0; // wheel 3 cannot stop on this even offset
    apply(true); // HandleInputWhileWheelsSpin: 3 -> 4 with another stop sound
    expect([screen.stoppingWhichWheel, sounds.filter(name => name === 'slots_stop_wheel').length]).toEqual([4, 4]);
    expect(SFX_IDS.slots_stop_wheel).toBe(0xbe);
  });

  it('shows Not this time, waits 60 frames at zero coins, and clears no-text-delay for another go', () => {
    const empty = makeSession(0);
    (empty.session as unknown as { phase: string }).phase = 'notThisTimeText';
    empty.session.tick();
    expect(lastPrint(empty.text)?.program).toBe('_OutOfCoinsSlotMachineText');
    empty.session.tick();
    for (let i = 0; i < 59; i++) empty.session.tick();
    expect(empty.session.done).toBe(false);
    empty.session.tick();
    expect(empty.session.done).toBe(true);

    const another = makeSession(1);
    setNoTextDelay(true);
    (another.session as unknown as { phase: string }).phase = 'notThisTimeText';
    another.session.tick();
    expect(lastPrint(another.text)?.program).toBe('_OneMoreGoSlotMachineText');
    another.session.tick(); // DisplayTwoOptionMenu clears BIT_NO_TEXT_DELAY.
    expect(another.session.moreGoVisible).toBe(true);
    expect(getNoTextDelay()).toBe(false);
  });

  it('B leaves the bet loop and the one-more-go YES puts out the lit balls before the next prompt', () => {
    const { screen, text, session } = makeSession(5);
    let pressed = false;
    vi.spyOn(input, 'isPassPressed').mockImplementation(button => button === 'a' && pressed);
    (session as unknown as { phase: string }).phase = 'notThisTimeText';
    session.tick(); session.tick(); // show One more go?
    for (let i = 0; i < 3; i++) session.tick();
    pressed = true; session.tick(); pressed = false;
    for (let i = 0; i < 15; i++) session.tick();
    expect(lastPrint(text)?.program).toBe('_BetHowManySlotMachineText');
    expect(lastPrint(text)?.noDelay).toBe(false);
    expect(session.phase).toBe('betText');
    expect(screen.tileAt(3, 6)).toBe(0x23);
    expect(getNoTextDelay()).toBe(false);

    const b = makeSession(5);
    (b.session as unknown as { phase: string }).phase = 'bet';
    (b.session as unknown as { betMenu: unknown }).betMenu = {
      item: 0,
      update: () => ['b'],
    };
    b.session.tick();
    expect(b.session.done).toBe(true);
  });
});

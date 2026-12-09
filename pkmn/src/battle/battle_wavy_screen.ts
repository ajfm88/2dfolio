// pret engine/battle/animations.asm:1959-2018; home/copy2.asm:226-239; home/tilemap.asm:9-28.
import type { BattleState } from './battle_state';
import type { BattleScreen } from './battle_screen';
import { delayFrames, type Program } from './battle_menu_context';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../menus/screen_tiles';
import { textBgTransfer } from '../text/bg_transfer';

export const WAVY_SCREEN = {
  hSCX: 0xffae, hWY: 0xffb0, hAutoBGTransferEnabled: 0xffba,
  hAutoBGTransferDest: 0xffbc, wDisableVBlankWYUpdate: 0xd09f,
  tableTerminator: 0x80, vBGMap0: 0x9800, vBGMap1: 0x9c00,
  visibleFrames: 127, hiddenScans: 1,
} as const;

function setDestination(state: BattleState, screen: BattleScreen, destination: 0x9800 | 0x9c00): void {
  state.mem[WAVY_SCREEN.hAutoBGTransferDest] = destination & 0xff;
  state.mem[WAVY_SCREEN.hAutoBGTransferDest + 1] = destination >> 8;
  screen.transferDestination = destination === WAVY_SCREEN.vBGMap0 ? 0x98 : 0x9c;
}

function setTransfer(state: BattleState, enabled: boolean): void {
  state.mem[WAVY_SCREEN.hAutoBGTransferEnabled] = Number(enabled);
  textBgTransfer.enabled = enabled;
}

/** WavyScreen_SetSCX: consume one table byte and wrap before the next call when the next byte is $80. */
function writeOffset(offsets: readonly number[], cursor: number): { value: number; next: number } {
  const value = offsets[cursor];
  if (value === undefined || value === WAVY_SCREEN.tableTerminator)
    throw new Error('WavyScreenLineOffsets ended before its $80 terminator');
  const nextValue = offsets[cursor + 1];
  if (nextValue === undefined) throw new Error('WavyScreenLineOffsets has no $80 terminator');
  return { value, next: nextValue === WAVY_SCREEN.tableTerminator ? 0 : cursor + 1 };
}

/** WavyScreen's pushed HL is restored at each outer pass, then advanced once per exit (animations.asm:1977-1987). */
function lineScroll(offsets: readonly number[], start: number, hSCX: number): { lines: number[]; nextStart: number } {
  const lines = Array<number>(144);
  lines[0] = hSCX;
  let cursor = start;
  for (let line = 1; line < 144; line++) {
    cursor = writeOffset(offsets, cursor).next; // first write in this H-blank
    const second = writeOffset(offsets, cursor);
    lines[line] = second.value; // the second H-blank write is visible on the following line
    cursor = second.next;
  }
  // Two exits each pop the frame-start HL and increment it; the inner-loop pointer is discarded.
  const frameStart = writeOffset(offsets, start);
  const secondExit = writeOffset(offsets, frameStart.next);
  return { lines, nextStart: secondExit.next };
}

/** AnimationWavyScreen, represented at serviced VBlank boundaries; scanline samples use the derived 35 M-cycle race. */
export function* animationWavyScreen(state: BattleState, screen: BattleScreen, offsets: readonly number[]): Program {
  screen.bindAutoBGTransferRegister(enabled => {
    state.mem[WAVY_SCREEN.hAutoBGTransferEnabled] = Number(enabled);
  });
  screen.bindWindowRegisters({
    get wy() { return state.mem[WAVY_SCREEN.hWY]; },
    get disabled() { return state.mem[WAVY_SCREEN.wDisableVBlankWYUpdate]; },
    get scx() { return state.mem[WAVY_SCREEN.hSCX]; },
  });
  screen.scxLines = null;
  // BattleScreen's shared transfer owner is authoritative before this routine's first RAM write.
  state.mem[WAVY_SCREEN.hAutoBGTransferEnabled] = Number(textBgTransfer.enabled);
  setDestination(state, screen, WAVY_SCREEN.vBGMap0);
  yield* delayFrames(3); // BattleAnimCopyTileMapToVRAM(vBGMap0)
  yield* delayFrames(3); // AnimationWavyScreen's explicit Delay3

  setTransfer(state, false);
  // The hidden scan runs during scanout 6; it advances the saved table pointer only.
  let p = 0;
  for (let scan = 0; scan < WAVY_SCREEN.hiddenScans; scan++)
    p = lineScroll(offsets, p, state.mem[WAVY_SCREEN.hSCX]).nextStart;
  state.mem[WAVY_SCREEN.hWY] = 144;
  for (let scan = 0; scan < WAVY_SCREEN.visibleFrames; scan++) {
    const visible = lineScroll(offsets, p, state.mem[WAVY_SCREEN.hSCX]);
    p = visible.nextStart;
    screen.scxLines = visible.lines;
    yield* delayFrames(1);
  }

  state.mem[WAVY_SCREEN.hWY] = 0;
  screen.scxLines = null;
  screen.saveScreenTilesToBuffer2(); // SaveScreenTilesToBuffer2
  for (let y = 0; y < SCREEN_HEIGHT; y++) for (let x = 0; x < SCREEN_WIDTH; x++) screen.put(x, y, ' ');
  yield* delayFrames(1); // VBlank 134 is serviced during SaveScreenTilesToBuffer2 and waited on by no one.
  yield* delayFrames(3); // ClearScreen's Delay3, with transfer disabled
  setTransfer(state, true);
  yield* delayFrames(3); // blank wTileMap copied into BG0
  screen.loadScreenTilesFromBuffer2(); // LoadScreenTilesFromBuffer2 restores wTileMap and transfer
  setDestination(state, screen, WAVY_SCREEN.vBGMap1);
  yield* delayFrames(3); // BattleAnimCopyTileMapToVRAM(vBGMap1)
}

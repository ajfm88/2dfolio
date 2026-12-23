export interface FieldPokeFluteState {
  mapName: string;
  playerX: number;
  playerY: number;
  beatRoute12Snorlax: boolean;
  beatRoute16Snorlax: boolean;
  followingDisabled: boolean;
  pikachuX: number;
  pikachuY: number;
}

export type FieldPokeFluteOutcome =
  | { kind: 'none' }
  | { kind: 'route12_snorlax' }
  | { kind: 'route16_snorlax' }
  | { kind: 'pewter_pikachu' };

const ROUTE_12_SNORLAX_FLUTE_SQUARES = new Set(['9,62', '10,61', '10,63', '11,62']);
const ROUTE_16_SNORLAX_FLUTE_SQUARES = new Set(['27,10', '25,10']);

function onSquareSet(x: number, y: number, squares: ReadonlySet<string>): boolean {
  return squares.has(`${x},${y}`);
}

/** IsPikachuRightNextToPlayer: same row and x delta -1/0/+1, or one row away at the same x. */
export function isPikachuNextToPlayer(playerX: number, playerY: number, pikachuX: number, pikachuY: number): boolean {
  const dx = Math.abs(playerX - pikachuX);
  const dy = Math.abs(playerY - pikachuY);
  return (dy === 0 && dx <= 1) || (dx === 0 && dy === 1);
}

/** ItemUsePokeFlute's field branch order and exact map squares (item_effects.asm:1848-1898). */
export function decideFieldPokeFlute(state: FieldPokeFluteState): FieldPokeFluteOutcome {
  if (state.mapName === 'Route12') {
    return !state.beatRoute12Snorlax && onSquareSet(state.playerX, state.playerY, ROUTE_12_SNORLAX_FLUTE_SQUARES)
      ? { kind: 'route12_snorlax' } : { kind: 'none' };
  }
  if (state.mapName === 'Route16') {
    return !state.beatRoute16Snorlax && onSquareSet(state.playerX, state.playerY, ROUTE_16_SNORLAX_FLUTE_SQUARES)
      ? { kind: 'route16_snorlax' } : { kind: 'none' };
  }
  if (state.mapName === 'PewterPokecenter' && state.followingDisabled
    && isPikachuNextToPlayer(state.playerX, state.playerY, state.pikachuX, state.pikachuY)) {
    return { kind: 'pewter_pikachu' };
  }
  return { kind: 'none' };
}

export interface FieldPokeFlutePort {
  getState(): FieldPokeFluteState;
  reloadMapData(): void;
  setFlag(flag: string): void;
  stopAllMusic(): void;
  playFlute(): void;
  isChannelActive(channel: number): boolean;
  playDefaultMusic(): void;
}

/** Runs the field-only audio and side effects after the text program's prompt. */
export function finishFieldPokeFlute(outcome: Exclude<FieldPokeFluteOutcome, { kind: 'none' }>, port: FieldPokeFlutePort): void {
  if (outcome.kind === 'route12_snorlax') port.setFlag('EVENT_FIGHT_ROUTE12_SNORLAX');
  else if (outcome.kind === 'route16_snorlax') port.setFlag('EVENT_FIGHT_ROUTE16_SNORLAX');
  else port.reloadMapData();
}

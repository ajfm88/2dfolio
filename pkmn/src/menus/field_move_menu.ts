import type { BattlePokemon } from '../battle/types';
import { getMove } from '../battle/data';
import type { FieldMoveData, FieldMoveDisplayRow } from '../rom/extractors/field_moves';

export interface FieldMoveEntry extends FieldMoveDisplayRow {
  name: string;
  moveName: string;
}

export interface FieldMoveMenuLayout {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  textX: number;
  cursorX: number;
  moveRows: number[];
  menuRows: [number, number, number];
  topCursorY: number;
  maxItem: number;
}

/** Match GetMonFieldMoves: scan nonempty move slots, then find each in table order. */
export function fieldMovesFor(pokemon: Pick<BattlePokemon, 'moves'>, data: FieldMoveData): FieldMoveEntry[] {
  const entries: FieldMoveEntry[] = [];
  for (const move of pokemon.moves ?? []) {
    if (!move.id) break;
    const moveData = getMove(move.id);
    if (!moveData) continue;
    const row = data.moves.find(candidate => candidate.move === moveData.id);
    if (!row) continue;
    const name = data.names[row.nameIndex - 1];
    if (name === undefined) throw new Error(`Field move name ${row.nameIndex} is missing`);
    entries.push({ ...row, name, moveName: move.id });
  }
  return entries;
}

/** Cartridge geometry for DisplayFieldMoveMonMenu and its appended three choices. */
export function fieldMoveMenuLayout(entries: readonly FieldMoveEntry[]): FieldMoveMenuLayout {
  const count = entries.length;
  const leftmost = count ? Math.min(12, ...entries.map(entry => entry.leftmostX)) : 12;
  const boxX = count ? leftmost - 1 : 11;
  const boxY = count ? 10 - 2 * count : 11;
  const topCursorY = count ? 12 - 2 * count : 12;
  return {
    boxX, boxY,
    boxWidth: 20 - boxX,
    boxHeight: 18 - boxY,
    textX: count ? leftmost + 1 : 13,
    cursorX: count ? leftmost : 12,
    moveRows: entries.map((_, i) => topCursorY + 2 * i),
    menuRows: [12, 14, 16],
    topCursorY,
    maxItem: count + 2,
  };
}

/** UsedCut's untouched-tile predicate. Checkpoint-02 supplies the animation and block swap. */
export function canCutTile(tileset: string, tile: number): boolean {
  return (tileset === 'OVERWORLD' && (tile === 0x3d || tile === 0x52))
    || (tileset === 'GYM' && tile === 0x50);
}

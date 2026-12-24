import type { GameMap } from './map';
import type { CutData } from '../rom/extractors/cut_tree_blocks';

let cutData: CutData | null = null;

export async function loadCutData(): Promise<void> {
  const response = await fetch('cut_tree_blocks.json');
  if (!response.ok) throw new Error(`cut blocks: HTTP ${response.status}`);
  cutData = await response.json() as CutData;
}

export function getCutData(): CutData {
  if (!cutData) throw new Error('cut block data has not been loaded');
  return cutData;
}

/** GetTileAndCoordsInFrontOfPlayer samples the lower tile of every faced square. */
export function getTileInFrontOfPlayer(map: GameMap, facing: { tx: number; ty: number }): number {
  return map.getTileAt(facing.tx, facing.ty + 1);
}

/** CUT's existing public name; the same tile is used by fishing and future SURF. */
export const getCutTileInFront = getTileInFrontOfPlayer;

/** ReplaceTreeTileBlock reads the block containing the faced tile, even across a connection. */
export function replaceFacedCutBlock(map: GameMap, facedTx: number, facedTy: number, data: CutData = getCutData()): boolean {
  const bx = Math.floor(facedTx / 4), by = Math.floor(facedTy / 4);
  const block = map.getBlock(bx, by);
  const replacement = data.swaps.find(row => row.from === block);
  if (!replacement) return false;
  map.replaceBlock(bx, by, replacement.to);
  return true;
}

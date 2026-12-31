// Dungeon warps: stepping onto a hole (IsPlayerOnDungeonWarp, engine/overworld/dungeon_warps.asm) sends the player to
// another floor. H1 checkpoint-02b (notes/414 §14). The table is data/maps/special_warps.asm's DungeonWarpList and
// DungeonWarpData, shared by the Seafoam Islands now and by Pokemon Mansion and Victory Road later.

/** One row: the destination map, the hole's index in the map it was used from (wWhichDungeonWarp, 1-based), and the
 *  square the player lands on, in steps. */
export interface DungeonWarpRow { destMap: string; which: number; x: number; y: number }

/** The twelve rows in the ASM's order. The table is keyed on the destination map and the index, not on the map the
 *  hole is on: B1F 1 is the one from 1F, and B2F 1 the one from B1F. */
export const DUNGEON_WARPS: readonly DungeonWarpRow[] = [
  { destMap: 'SeafoamIslandsB1F', which: 1, x: 18, y: 7 },
  { destMap: 'SeafoamIslandsB1F', which: 2, x: 23, y: 7 },
  { destMap: 'SeafoamIslandsB2F', which: 1, x: 19, y: 7 },
  { destMap: 'SeafoamIslandsB2F', which: 2, x: 22, y: 7 },
  { destMap: 'SeafoamIslandsB3F', which: 1, x: 18, y: 7 },
  { destMap: 'SeafoamIslandsB3F', which: 2, x: 19, y: 7 },
  { destMap: 'SeafoamIslandsB4F', which: 1, x: 4, y: 14 },
  { destMap: 'SeafoamIslandsB4F', which: 2, x: 5, y: 14 },
  { destMap: 'VictoryRoad2F', which: 2, x: 22, y: 16 },
  { destMap: 'PokemonMansion1F', which: 1, x: 16, y: 14 },
  { destMap: 'PokemonMansion1F', which: 2, x: 16, y: 14 },
  { destMap: 'PokemonMansion2F', which: 3, x: 18, y: 14 },
];

/** The landing square for a destination map and index, in steps. Throws for a pair that is not in the table. */
export function dungeonWarpSquare(destMap: string, which: number): { x: number; y: number } {
  const row = DUNGEON_WARPS.find(candidate => candidate.destMap === destMap && candidate.which === which);
  if (!row) throw new Error(`no dungeon warp to ${destMap} ${which}`);
  return { x: row.x, y: row.y };
}

/** IsPlayerOnDungeonWarp's coordinate check: the one-based index of the hole the player stands on, or 0. */
export function playerOnDungeonWarp(holes: readonly (readonly [number, number])[], x: number, y: number): number {
  return holes.findIndex(([holeX, holeY]) => holeX === x && holeY === y) + 1;
}

/** A map script's answer on a hole's pass: the destination map and the hole's index (wDungeonWarpDestinationMap and
 *  wWhichDungeonWarp). overworld_controller's runMapScript returns it; main.ts starts the fall. */
export interface DungeonWarpAction { type: 'dungeonWarp'; destMap: string; which: number }

/** After a failed load the player is still on the hole. Its pass must not start the fall again: the hold lasts until
 *  the player stands on another square (no destination fails in this checkpoint; H2's and I1's maps will be the first). */
let heldHole: string | null = null;
export function holdDungeonWarpUntilSteppedOff(mapName: string, x: number, y: number): void {
  heldHole = `${mapName}:${x},${y}`;
}
/** True while the player is still on the held hole. Any other square releases the hold. */
export function dungeonWarpHeld(mapName: string, x: number, y: number): boolean {
  if (heldHole === null) return false;
  if (heldHole === `${mapName}:${x},${y}`) return true;
  heldHole = null;
  return false;
}

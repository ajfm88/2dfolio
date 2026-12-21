// D4 checkpoint-05: the Rocket Hideout spinner coordinate lists and VRAM tables.
import { BinaryReader } from '../binary_reader';
import {
  FACILITY_SPINNER_ARROWS, GYM_SPINNER_ARROWS, ROCKET_HIDEOUT_B2F_SPINNER_ROWS,
  ROCKET_HIDEOUT_B3F_SPINNER_ROWS, SPINNER_ARROW_ANIM_TILES,
  SPINNER_PLAYER_FACING_DIRECTIONS,
} from '../rom_offsets';

const SCRIPT_BANK = 0x11;
const MAP_ROWS = { RocketHideoutB2F: 43, RocketHideoutB3F: 16 } as const;
const SPINNER_TILE_COUNT = 4;
const SPINNER_TRANSFER_COUNT = 8;
const ANIMATED_TILES_BYTES = SPINNER_TILE_COUNT * 16;

export interface SpinnerArrowRow {
  /** Player map-step coordinates. dbmapcoord stores y before x. */
  x: number;
  y: number;
  /** CPU address of the shared RLE list in bank $11. */
  movementPointer: number;
}

export interface SpinnerMapData {
  arrows: SpinnerArrowRow[];
  /** Raw direction,count pairs followed by $ff, keyed by the source pointer in hex. */
  movementLists: Record<string, number[]>;
}

export interface SpinnerTileTransfer {
  sourceAddress: number;
  count: number;
  sourceBank: number;
  destinationAddress: number;
  /** $8000-based tile index written by the VRAM destination. */
  destinationTile: number;
  /** Tile index in SpinnerArrowAnimTiles, or null for a tileset source. */
  animatedTile: number | null;
}

export interface SpinnerData {
  maps: Record<keyof typeof MAP_ROWS, SpinnerMapData>;
  facility: SpinnerTileTransfer[];
  gym: SpinnerTileTransfer[];
  facingDirections: number[];
}

function readMovementList(rom: BinaryReader, pointer: number): number[] {
  const list: number[] = [];
  let offset = rom.resolvePointer(SCRIPT_BANK, pointer);
  for (let pair = 0; pair < 128; pair++) {
    const direction = rom.readByte(offset++);
    if (direction === 0xff) return [...list, 0xff];
    const count = rom.readByte(offset++);
    if (count === 0) throw new Error(`spinner movement $${pointer.toString(16)} has a zero count`);
    list.push(direction, count);
  }
  throw new Error(`spinner movement $${pointer.toString(16)} has no $ff sentinel`);
}

function readMapSpinnerData(
  rom: BinaryReader, map: keyof typeof MAP_ROWS, tableOffset: number,
): SpinnerMapData {
  const arrows: SpinnerArrowRow[] = [];
  const movementLists: Record<string, number[]> = {};
  let offset = tableOffset;
  for (let row = 0; row <= MAP_ROWS[map]; row++) {
    const y = rom.readByte(offset++);
    if (y === 0xff) {
      if (arrows.length !== MAP_ROWS[map])
        throw new Error(`${map}: expected ${MAP_ROWS[map]} spinner rows, got ${arrows.length}`);
      return { arrows, movementLists };
    }
    const x = rom.readByte(offset++);
    const movementPointer = rom.readWord(offset);
    offset += 2;
    arrows.push({ x, y, movementPointer });
    const key = movementPointer.toString(16).toUpperCase().padStart(4, '0');
    movementLists[key] ??= readMovementList(rom, movementPointer);
  }
  throw new Error(`${map}: spinner coordinate table has no $ff sentinel`);
}

function readTransferTable(rom: BinaryReader, offset: number): SpinnerTileTransfer[] {
  return Array.from({ length: SPINNER_TRANSFER_COUNT }, (_, index) => {
    const at = offset + index * 6;
    const sourceAddress = rom.readWord(at);
    const count = rom.readByte(at + 2);
    const sourceBank = rom.readByte(at + 3);
    const destinationAddress = rom.readWord(at + 4);
    if (count !== 1) throw new Error(`spinner transfer ${index}: expected one tile, got ${count}`);
    if (destinationAddress < 0x9000 || (destinationAddress - 0x9000) % 16 !== 0)
      throw new Error(`spinner transfer ${index}: invalid VRAM address $${destinationAddress.toString(16)}`);
    const animatedOffset = sourceAddress - (0x5127);
    const animatedTile = sourceBank === SCRIPT_BANK && animatedOffset >= 0 && animatedOffset < ANIMATED_TILES_BYTES && animatedOffset % 16 === 0
      ? animatedOffset / 16 : null;
    return { sourceAddress, count, sourceBank, destinationAddress,
      destinationTile: (destinationAddress - 0x9000) / 16, animatedTile };
  });
}

export function extractSpinnerArrowTileBytes(rom: BinaryReader): Uint8Array {
  return rom.readBytes(SPINNER_ARROW_ANIM_TILES, ANIMATED_TILES_BYTES);
}

export function extractSpinnerData(rom: BinaryReader): SpinnerData {
  return {
    maps: {
      RocketHideoutB2F: readMapSpinnerData(rom, 'RocketHideoutB2F', ROCKET_HIDEOUT_B2F_SPINNER_ROWS),
      RocketHideoutB3F: readMapSpinnerData(rom, 'RocketHideoutB3F', ROCKET_HIDEOUT_B3F_SPINNER_ROWS),
    },
    facility: readTransferTable(rom, FACILITY_SPINNER_ARROWS),
    gym: readTransferTable(rom, GYM_SPINNER_ARROWS),
    facingDirections: Array.from({ length: 4 }, (_, index) => rom.readByte(SPINNER_PLAYER_FACING_DIRECTIONS + index)),
  };
}

// D4 checkpoint-03a: the portions of engine/slots/slot_machine.asm used by
// the screen, bet and spin. The two 0x1c-tile copies intentionally include the
// four tiles beyond SlotMachineTiles2End.
import { BinaryReader } from '../binary_reader';
import { SLOT_MACHINE_MAP, SLOT_MACHINE_PALETTES, SLOT_MACHINE_TILES_1, SLOT_MACHINE_TILES_2, SLOT_MACHINE_WHEELS } from '../rom_offsets';

export interface SlotMachineData {
  /** VRAM BG tiles $00-$40 after both source copies, in byte order. */
  bgTiles: number[];
  /** VRAM OBJ tiles $00-$1b, including the $1e:4d97 over-read. */
  objTiles: number[];
  tilemap: number[];
  /** Each row is the original little-endian 18-word wheel table (36 bytes). */
  wheels: number[][];
  /** Four CGBBasePalettes rows, each eight raw RGB555 bytes. */
  palettes: number[][];
}

/** Extract LoadSlotMachineTiles' exact VRAM writes plus its OAM and palette inputs. */
export function extractSlotMachine(rom: BinaryReader): SlotMachineData {
  // SlotMachineTiles1End - SlotMachineTiles1 is $250 bytes: 37 tiles, ending exactly at BG $25.
  const tiles1 = rom.readBytes(SLOT_MACHINE_TILES_1, 0x25 * 16);
  const tiles2 = rom.readBytes(SLOT_MACHINE_TILES_2, 0x1c * 16);
  const bgTiles = new Uint8Array(0x41 * 16);
  bgTiles.set(tiles1, 0);
  bgTiles.set(tiles2, 0x25 * 16);

  const wheels = Array.from({ length: 3 }, (_, index) => Array.from(
    rom.readBytes(SLOT_MACHINE_WHEELS + index * 18 * 2, 18 * 2),
  ));
  const palettes = Array.from({ length: 4 }, (_, index) => Array.from(
    rom.readBytes(SLOT_MACHINE_PALETTES + index * 8, 8),
  ));
  return {
    bgTiles: Array.from(bgTiles),
    objTiles: Array.from(tiles2),
    tilemap: Array.from(rom.readBytes(SLOT_MACHINE_MAP, 20 * 12)),
    wheels,
    palettes,
  };
}

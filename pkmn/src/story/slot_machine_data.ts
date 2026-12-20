import type { SlotMachineData } from '../rom/extractors/slot_machine';

let data: SlotMachineData | null = null;

export async function loadSlotMachineData(
  request: (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }> = url => fetch(url),
): Promise<void> {
  const response = await request('slot_machine.json');
  if (!response.ok) throw new Error('Slot Machine data: HTTP error');
  const value = await response.json() as SlotMachineData;
  if (value.bgTiles.length !== 0x41 * 16 || value.objTiles.length !== 0x1c * 16
    || value.tilemap.length !== 20 * 12 || value.wheels.length !== 3
    || value.wheels.some(wheel => wheel.length !== 36)
    || value.palettes.length !== 4 || value.palettes.some(palette => palette.length !== 8)) {
    throw new Error('Slot Machine ROM data has invalid lengths');
  }
  data = value;
}

export function getSlotMachineData(): SlotMachineData {
  if (!data) throw new Error('Slot Machine ROM data has not been loaded');
  return data;
}

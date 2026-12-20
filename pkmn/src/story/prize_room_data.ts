import type { PrizeRoomData } from '../rom/extractors/prize_room';

let data: PrizeRoomData | null = null;

export async function loadPrizeRoomData(): Promise<void> {
  const response = await fetch('prize_room.json');
  if (!response.ok) throw new Error(`Prize Room data: HTTP ${response.status}`);
  data = await response.json() as PrizeRoomData;
}

export function getPrizeRoomData(): PrizeRoomData {
  if (!data) throw new Error('Prize Room ROM data has not been loaded');
  return data;
}

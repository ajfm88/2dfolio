// Tile geometry from engine/events/prize_menu.asm: PrintPrizePrice and GetPrizeMenuId.
import type { MenuBoxLayout } from '../script/types';
import { writeBcd } from './tile_surface';

export interface PrizeLabel { name: string; price: number }

export function prizeRoomWindowLayout(prizes: readonly PrizeLabel[]): MenuBoxLayout {
  if (prizes.length !== 3) throw new Error(`Prize Room needs three entries, got ${prizes.length}`);
  const labels: MenuBoxLayout['labels'] = [
    ...prizes.map((prize, index) => ({ x: 2, y: 4 + index * 2, text: prize.name })),
    { x: 2, y: 10, text: 'NO THANKS' },
  ];
  const surface = { at: () => ' ', put: (x: number, y: number, value: string | number | null) => {
    if (typeof value === 'string' && value !== ' ') labels.push({ x, y, text: value });
  } };
  prizes.forEach((prize, index) => writeBcd(surface, 13, 5 + index * 2, prize.price,
    { bytes: 2, suppressZero: true, leftAlign: false, moneySign: false }));
  return { x: 0, y: 2, width: 18, height: 10, labels };
}

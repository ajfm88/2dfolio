// TradeMons, pret data/events/trades.asm: ten fixed-width indexed rows.
import type { BinaryReader } from '../binary_reader';
import { decodeText } from './text';
export interface TradeRow { giveSpecies: number; receiveSpecies: number; dialogueSet: number; nickname: string }
export const TRADE_MONS = 0x1c * 0x4000 + (0x5c1d & 0x3fff);
export function extractTrades(rom: BinaryReader): TradeRow[] {
  if (rom.readBytes(TRADE_MONS, 140).length !== 140) throw new Error('TradeMons: truncated table');
  return Array.from({ length: 10 }, (_, i) => {
    const offset = TRADE_MONS + i * 14;
    const giveSpecies = rom.readByte(offset), receiveSpecies = rom.readByte(offset + 1);
    const dialogueSet = rom.readByte(offset + 2);
    if (!giveSpecies || !receiveSpecies || dialogueSet > 2 || !rom.readBytes(offset + 3, 11).includes(0x50))
      throw new Error('TradeMons: invalid row');
    return { giveSpecies, receiveSpecies, dialogueSet, nickname: decodeText(rom, offset + 3, 11) };
  });
}

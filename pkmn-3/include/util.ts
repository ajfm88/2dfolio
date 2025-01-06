/**
 * include/util.ts — 1:1 mirror of `decomp/include/util.h`.
 * (HW-coupled ones to add when ported: CreateInvisibleSpriteWithCallback,
 *  DoBgAffineSet, CopySpriteTiles, BlendPalette.)
 */
export {
  gBitTable,
  StoreWordInTwoHalfwords, LoadWordFromTwoHalfwords,
  CountTrailingZeroBits, CalcCRC16, CalcCRC16WithTable, CalcByteArraySum,
} from '../src/util';

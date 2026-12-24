import type { Direction } from '../core';
import type { FishingData, FishingEncounter } from '../rom/extractors/fishing';

export type { FishingData, FishingEncounter } from '../rom/extractors/fishing';

const WATER_TILESETS = new Set(['OVERWORLD', 'FOREST', 'DOJO', 'GYM', 'SHIP', 'SHIP_PORT', 'CAVERN', 'FACILITY', 'PLATEAU']);
const WATER_TILES = new Set([0x14]);
const SHORE_TILES = new Set([0x48, 0x32]);
const WATER_ONLY_TILESETS = new Set(['SHIP_PORT', 'GYM', 'DOJO']);

/** IsNextTileShoreOrWater: a pure tileset/tile predicate shared with future SURF use. */
export function isNextTileShoreOrWater(tileset: string, tile: number): boolean {
  if (!WATER_TILESETS.has(tileset)) return false;
  return WATER_TILES.has(tile) || (!WATER_ONLY_TILESETS.has(tileset) && SHORE_TILES.has(tile));
}

export type FishingRod = 'OLD_ROD' | 'GOOD_ROD' | 'SUPER_ROD';
export type FishingResponse = 0 | 1 | 2;

export interface FishingRoll {
  response: FishingResponse;
  encounter: FishingEncounter | null;
  randomBytes: number[];
}

export type FishingRandom = (carryIn: 0 | 1) => number;

function rollGoodRod(data: FishingData, random: FishingRandom, randomBytes: number[]): FishingRoll {
  while (true) {
    const byte = random(0) & 0xff;
    randomBytes.push(byte);
    // Random; srl a. Carry set branches to RodResponse with response 0.
    if (byte & 1) return { response: 0, encounter: null, randomBytes };
    const slot = (byte >> 1) & 3;
    if (slot >= 2) continue; // cp 2 / jr nc; carry is clear at the next Random.
    // The accepted table path executes `and a`, clearing carry before .SetBite.
    const encounter = data.goodRod[slot];
    if (!encounter) throw new Error(`GoodRodMons is missing slot ${slot}`);
    return { response: 1, encounter, randomBytes };
  }
}

function superRodSlot(byte: number): number {
  const thresholds = [40, 70, 90].map(percent => Math.floor(0xff * percent / 100));
  return byte < thresholds[0]! ? 0 : byte < thresholds[1]! ? 1 : byte < thresholds[2]! ? 2 : 3;
}

/** ItemUseOldRod/GoodRod/SuperRod and ReadSuperRodData, including each ADC carry input. */
export function rollFishingEncounter(
  rod: FishingRod,
  mapName: string,
  data: FishingData,
  random: FishingRandom,
): FishingRoll {
  if (rod === 'OLD_ROD') return { response: 1, encounter: { level: 5, pokemon: 'MAGIKARP' }, randomBytes: [] };
  if (rod === 'GOOD_ROD') return rollGoodRod(data, random, []);

  const row = data.superRod.find(candidate => candidate.mapName === mapName);
  if (!row) return { response: 2, encounter: null, randomBytes: [] };
  const slotByte = random(0) & 0xff; // ReadSuperRodData enters GenerateRandomFishingEncounter with carry clear.
  const slot = row.slots[superRodSlot(slotByte)];
  if (!slot) throw new Error(`SuperRodFishingSlots ${mapName} is missing slot ${superRodSlot(slotByte)}`);
  const biteByte = random(0) & 0xff; // caller's `and a` clears carry before the second Random.
  return biteByte & 1
    ? { response: 1, encounter: slot, randomBytes: [slotByte, biteByte] }
    : { response: 0, encounter: null, randomBytes: [slotByte, biteByte] };
}

/** FishingRodOAM's `dbsprite` rows as raw OAM bytes. `dbsprite x tile, y tile, x px, y px, tile, attr`
 *  emits Y (= y tile * 8 + y px) first, then X (macros/gfx.asm:19-21). */
export interface FishingRodOam {
  y: number;
  x: number;
  tile: 0xfd | 0xfe;
  flipX: boolean;
}

export function fishingRodOam(facing: Direction): FishingRodOam {
  switch (facing) {
    case 'down': return { y: 11 * 8 + 3, x: 9 * 8 + 4, tile: 0xfd, flipX: false };  // dbsprite  9, 11, 4, 3, $fd, 0
    case 'up': return { y: 8 * 8 + 4, x: 9 * 8 + 4, tile: 0xfd, flipX: false };     // dbsprite  9,  8, 4, 4, $fd, 0
    case 'left': return { y: 10 * 8, x: 8 * 8, tile: 0xfe, flipX: false };          // dbsprite  8, 10, 0, 0, $fe, 0
    case 'right': return { y: 10 * 8, x: 11 * 8, tile: 0xfe, flipX: true };         // dbsprite 11, 10, 0, 0, $fe, OAM_XFLIP
  }
}

export interface FishingAnimationView {
  facing: Direction;
  phase: 'cast' | 'shake' | 'bubble' | 'text';
  ledgeOrFishingBit: boolean;
  rodY: number;
  playerYOffset: 0 | 1;
  bubble: boolean;
}

export type FishingAnimationEvent = { type: 'cast-start' } | { type: 'text'; program: 'NoNibbleText' | 'NothingHereText' | 'ItsABiteText' };

/** FishingAnim's 10/100-frame waits, ten Delay3 shakes and 61-frame EmotionBubble. */
export class FishingAnimation {
  private phase: 'delay' | 'cast' | 'shake' | 'bubble' | 'text' | 'done' = 'delay';
  private remaining = 10;
  private shakeFrame = 0;
  private shakeOn = false;
  private bubble = false;
  private rodY: number;
  private playerYOffset: 0 | 1 = 0;
  private readonly oam: FishingRodOam;

  constructor(readonly facing: Direction, readonly response: FishingResponse) {
    this.oam = fishingRodOam(facing);
    this.rodY = this.oam.y;
  }

  get view(): FishingAnimationView | null {
    if (this.phase === 'delay' || this.phase === 'done') return null;
    return {
      facing: this.facing,
      phase: this.phase,
      ledgeOrFishingBit: true,
      rodY: this.rodY,
      playerYOffset: this.playerYOffset,
      bubble: this.bubble,
    };
  }

  /** One cartridge frame; returns an event on the frame Cast sprites or PrintText begin. */
  frame(): FishingAnimationEvent | null {
    if (this.phase === 'delay') {
      if (--this.remaining > 0) return null;
      this.phase = 'cast';
      this.remaining = 100;
      return { type: 'cast-start' };
    }
    if (this.phase === 'cast') {
      if (--this.remaining > 0) return null;
      if (this.response === 0) return this.beginText('NoNibbleText');
      if (this.response === 2) return this.beginText('NothingHereText');
      this.phase = 'shake';
      this.shakeFrame = 0;
      this.toggleShake(); // first loop iteration writes the flipped Y bytes before Delay3.
      return null;
    }
    if (this.phase === 'shake') {
      this.shakeFrame++;
      if (this.shakeFrame % 3 === 0 && this.shakeFrame < 30) this.toggleShake();
      if (this.shakeFrame < 30) return null;
      this.phase = 'bubble';
      this.remaining = 61;
      this.bubble = true;
      if (this.facing === 'up') this.rodY = 144 + 16;
      return null;
    }
    if (this.phase === 'bubble') {
      if (--this.remaining > 0) return null;
      this.bubble = false;
      if (this.facing === 'up') this.rodY = 0x44;
      return this.beginText('ItsABiteText');
    }
    return null;
  }

  finishText(): void {
    if (this.phase !== 'text') throw new Error('FishingAnim text has not completed');
    this.phase = 'done';
  }

  private beginText(program: 'NoNibbleText' | 'NothingHereText' | 'ItsABiteText'): FishingAnimationEvent {
    this.phase = 'text';
    return { type: 'text', program };
  }

  private toggleShake(): void {
    this.shakeOn = !this.shakeOn;
    this.playerYOffset = this.shakeOn ? 1 : 0;
    this.rodY ^= 1;
  }
}

let fishingData: FishingData | null = null;

export async function loadFishingData(
  fetcher: (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }> = url => fetch(url),
): Promise<void> {
  const response = await fetcher('fishing.json');
  if (!response.ok) throw new Error(`fishing: HTTP ${response.status}`);
  fishingData = await response.json() as FishingData;
}

export function getFishingData(): FishingData {
  if (!fishingData) throw new Error('fishing data has not been loaded');
  return fishingData;
}

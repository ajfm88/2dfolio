import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearFlag, EVENT, getFirstLockTrashCanIndex, getSecondLockTrashCanPair, hasFlag,
  restoreSecondLockTrashCanPair, setFirstLockTrashCanIndex, setFlag } from '../events';
import { sampleSecondTrashCanPair } from '../overworld/gym_trash_cans';
import type { ScriptCommand } from '../script/types';
import { Bag } from '../items';
import type { TextHandlerContext } from './text_handlers';
import { vermilionGymTrashCanText } from './vermilion_gym_trash';

const bytes = (JSON.parse(readFileSync('data/gym_trash_cans.json', 'utf8')) as { bytes: number[] }).bytes;

function ctx(onMapLoaded2 = vi.fn()): TextHandlerContext {
  return { hasFlag, bag: new Bag(), ownedCount: 0, facing: 'up', step: { x: 0, y: 0 }, party: [], onMapLoaded2 };
}

function printed(commands: ScriptCommand[]): string | undefined {
  const command = commands.find(command => command.type === 'printText' && command.program);
  return command?.type === 'printText' ? command.program : undefined;
}

function sound(commands: ScriptCommand[]): ScriptCommand | undefined {
  return commands.find(command => command.type === 'sound');
}

/** Independent transcription of TrashCanRandom and the following HL += 2*E from the ASM. */
function asmSampler(canIndex: number, randomByte: number): [number, number] {
  const row = canIndex * 9;
  const count = bytes[row];
  let e: number;
  if (count === 4) e = randomByte & 3;
  else {
    const a = ((randomByte << 4) | (randomByte >>> 4)) & 0xff;
    // The ROM writes these thresholds to B, while LD E,A below uses the unmodified A.
    const intendedB = a < 0x55 ? 0 : a < 0xaa ? 1 : 2;
    expect(intendedB).toBeGreaterThanOrEqual(0);
    e = a;
  }
  const pair = row + 1 + 2 * e;
  return [bytes[pair], bytes[pair + 1]];
}

afterEach(() => {
  clearFlag(EVENT.EVENT_1ST_LOCK_OPENED);
  clearFlag(EVENT.EVENT_2ND_LOCK_OPENED);
  setFirstLockTrashCanIndex(0);
  restoreSecondLockTrashCanPair([0, 0]);
});

describe('Vermilion Gym trash cans', () => {
  it('samples every even first can and every reachable E from the ROM algorithm', () => {
    const firstCans = [0, 2, 4, 6, 8, 10, 12, 14];
    expect(firstCans.map(can => bytes[can * 9])).toEqual([4, 4, 4, 3, 3, 4, 4, 4]);
    for (const canIndex of firstCans) {
      const count = bytes[canIndex * 9];
      for (let randomByte = 0; randomByte <= 0xff; randomByte++) {
        const carries: (0 | 1)[] = [];
        const actual = sampleSecondTrashCanPair(canIndex, bytes, carry => { carries.push(carry); return randomByte; });
        expect(actual, `can ${canIndex}, Random=${randomByte}`).toEqual(asmSampler(canIndex, randomByte));
        expect(carries).toEqual([0]);
      }
      if (count === 4) {
        const choices = new Set(Array.from({ length: 256 }, (_, randomByte) => sampleSecondTrashCanPair(canIndex, bytes, () => randomByte).join(',')));
        expect(choices.size).toBeLessThanOrEqual(4);
      }
    }
    // These rows' random E can address the following ROM bytes, outside the 135-byte logical table.
    expect(sampleSecondTrashCanPair(6, bytes, () => 0xff)).toEqual(asmSampler(6, 0xff));
    expect(sampleSecondTrashCanPair(8, bytes, () => 0xff)).toEqual(asmSampler(8, 0xff));
  });

  it('keeps an incorrect can quiet, then opens lock one and records its sampled pair', () => {
    setFirstLockTrashCanIndex(4);
    const random = vi.fn((carry: 0 | 1) => { expect(carry).toBe(0); return 0xe3; });
    expect(printed(vermilionGymTrashCanText(ctx(), 6, bytes, random))).toBe('VermilionGymTrashText');
    expect(random).not.toHaveBeenCalled();

    const commands = vermilionGymTrashCanText(ctx(), 4, bytes, random);
    expect(hasFlag(EVENT.EVENT_1ST_LOCK_OPENED)).toBe(true);
    expect(getSecondLockTrashCanPair()).toEqual(asmSampler(4, 0xe3));
    expect(printed(commands)).toBe('VermilionGymTrashSuccessText1');
    expect(sound(commands)).toEqual({ type: 'sound', name: 'switch', waitForCurrent: true });
  });

  it.each([2, 7])('opens lock two when can %i matches either saved byte and sets the loaded bit before text', canIndex => {
    const onMapLoaded2 = vi.fn();
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    restoreSecondLockTrashCanPair([2, 7]);
    const commands = vermilionGymTrashCanText(ctx(onMapLoaded2), canIndex, bytes, vi.fn());
    expect(hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)).toBe(true);
    expect(onMapLoaded2).toHaveBeenCalledTimes(1);
    expect(printed(commands)).toBe('VermilionGymTrashSuccessText3');
    expect(sound(commands)).toEqual({ type: 'sound', name: 'go_inside', waitForCurrent: true });
  });

  it('clears lock one on a miss and passes the second compare carry to Random', () => {
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    restoreSecondLockTrashCanPair([9, 2]);
    const random = vi.fn((carry: 0 | 1) => { expect(carry).toBe(1); return 0xa3; });
    const commands = vermilionGymTrashCanText(ctx(), 4, bytes, random);
    expect(hasFlag(EVENT.EVENT_1ST_LOCK_OPENED)).toBe(false);
    expect(hasFlag(EVENT.EVENT_2ND_LOCK_OPENED)).toBe(false);
    expect(getFirstLockTrashCanIndex()).toBe(0x02);
    expect(random).toHaveBeenCalledTimes(1);
    expect(printed(commands)).toBe('VermilionGymTrashFailText');
    expect(sound(commands)).toEqual({ type: 'sound', name: 'denied', waitForCurrent: true });
  });

  it('uses carry zero when the saved second byte is not below the can, and neither $FF matches', () => {
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    restoreSecondLockTrashCanPair([255, 255]);
    const random = vi.fn((carry: 0 | 1) => { expect(carry).toBe(0); return 0x76; });
    const commands = vermilionGymTrashCanText(ctx(), 12, bytes, random);
    expect(hasFlag(EVENT.EVENT_1ST_LOCK_OPENED)).toBe(false);
    expect(getFirstLockTrashCanIndex()).toBe(0x06);
    expect(printed(commands)).toBe('VermilionGymTrashFailText');
  });

  it('always returns plain trash once lock two is open', () => {
    setFlag(EVENT.EVENT_1ST_LOCK_OPENED);
    setFlag(EVENT.EVENT_2ND_LOCK_OPENED);
    const random = vi.fn(() => 0);
    expect(printed(vermilionGymTrashCanText(ctx(), 4, bytes, random))).toBe('VermilionGymTrashText');
    expect(random).not.toHaveBeenCalled();
  });
});

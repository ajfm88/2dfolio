import { afterEach, describe, expect, it, vi } from 'vitest';
import { Player } from './player';
import { rotateSpinnerFacing } from './spinners';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';

vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));

afterEach(() => {
  setJoyIgnore('none');
  vi.restoreAllMocks();
});

describe('Rocket Hideout spinner input and facing', () => {
  it('expands a list with count minus one and consumes the expanded path backwards', () => {
    const player = new Player();
    player.startSpinner([0x40, 4, 0x10, 4, 0xff]); // UP x4, then RIGHT x4 in stored order.
    expect(player.spinnerIndex).toBe(8);
    expect(joyIgnore()).toBe('all');

    const inputs = Array.from({ length: 8 }, () => player.nextSpinnerInput());
    expect(inputs.map(input => input?.entry)).toEqual([
      'right', 'right', 'right', 'right', 'up', 'up', 'up', 'up',
    ]);
    expect(inputs.map(input => input?.collide)).toEqual([false, false, false, false, false, false, false, true]);
    expect(player.spinnerDone).toBe(true);
  });

  it('rotates the four image-index directions through the ROM table', () => {
    const table = [8, 12, 4, 0]; // SpinnerPlayerFacingDirections in engine/overworld/spinners.asm.
    expect(['down', 'up', 'left', 'right'].map(direction =>
      rotateSpinnerFacing(direction as 'down' | 'up' | 'left' | 'right', table))).toEqual([
      'left', 'right', 'up', 'down',
    ]);
  });

  it('clears spinning in script 3 before the empty pass updates sprites', () => {
    const player = new Player();
    player.startSpinner([0x20, 1, 0xff]);
    expect(player.nextSpinnerInput()).toEqual({ entry: 'left', collide: true });
    player.beginSpinnerCompletionPass();
    expect(player.isSpinning).toBe(true);
    expect(player.isSpinnerFlagSet).toBe(true);
    expect(player.isSpinnerCompletionPass).toBe(true);
    expect(player.simulating).toBe(true);
    player.finishSpinner();
    expect(player.isSpinnerFlagSet).toBe(false);
    expect(player.isSpinning).toBe(false);
    const updateStates: boolean[] = [];
    player.runSpinnerCompletionPass(() => updateStates.push(player.isSpinnerFlagSet));
    expect(updateStates).toEqual([false]);
    expect(player.isSpinnerCompletionPass).toBe(false);
    expect(player.simulating).toBe(false);
  });
});

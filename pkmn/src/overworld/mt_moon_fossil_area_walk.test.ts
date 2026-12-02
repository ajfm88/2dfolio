import { host, loadMainBattleRig, resetMainBattleRig, tick, world, mon } from '../test/main_battle_rig';
// B1 checkpoint-05c: pins 05b review mutation e1 (notes/151-b1-plan.md §31, §34 (iv)). The fossil area's BIT_NO_BATTLES
// must reach NewBattle through checkEncounter's call site in the real overworld walk, not only encounter.ts's gate.
// The rig's world() leaves wild data unloaded, so each test loads B2F's, or every walk would be vacuous.
// Its own file, so no other test's vi.unstubAllGlobals() removes the rig's document and window stubs.
//
// The walk stays on x 11-14. OverworldLoop runs RunMapScript before the step and NewBattle when the step ends, so the
// step from (15,7) back onto (14,7) rolls with the flag the tail cleared at (15,7). That first tile is open on the
// cartridge too, so a walk that leaves the area is not a test of the gate.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadWildEncounters } from '../battle/encounter';
import { setFlag } from '../events';
import { noBattles } from './no_battles';

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

/** Pace (11,7) ↔ (14,7), never leaving MtMoonB2FFossilAreaCoords, for up to `frames` frames; true once a battle starts. */
function paceRow7(frames: number): boolean {
  let dir: 'left' | 'right' = 'right';
  for (let i = 0; i < frames; i++) {
    const x = host.player.mapStepX;
    if (x >= 14) dir = 'left';
    else if (x <= 11) dir = 'right';
    tick([dir]);
    expect(host.player.mapStepX).toBeGreaterThanOrEqual(11);
    expect(host.player.mapStepX).toBeLessThanOrEqual(14);
    expect(host.player.mapStepY).toBe(7);
    if (host.state !== 'overworld') return true;
  }
  return false;
}

describe('B1 Mt. Moon B2F: the fossil area through the real overworld walk, with wild data loaded', () => {
  it('control: with the Super Nerd unbeaten the area is not gated, and pacing it meets a wild battle', async () => {
    await loadWildEncounters('MtMoonB2F');
    await world('MtMoonB2F', 11, 7, [mon(6, 5)]);
    expect(paceRow7(8000)).toBe(true);
    expect(host.state).toBe('battle_transition');
    expect(noBattles()).toBe(false);
  });

  it('once he is beaten, pacing inside the area for the same frames meets no wild battle', async () => {
    setFlag('BEAT_MT_MOON_EXIT_SUPER_NERD');
    await loadWildEncounters('MtMoonB2F');
    await world('MtMoonB2F', 11, 7, [mon(6, 5)]);
    expect(paceRow7(8000)).toBe(false);
    expect(noBattles()).toBe(true);
  });
});

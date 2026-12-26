import { afterEach, describe, expect, it } from 'vitest';
import { EVENT_IN_SAFARI_ZONE, EVENT_SAFARI_GAME_OVER, getMapScript, getNextSafariZoneGateScript,
  getNumSafariBalls, getSafariSteps, getSafariZoneGameOver, hasFlag, restoreFlags, restoreMapScripts,
  restoreSafariState, setFlag, setMapScript, setNextSafariZoneGateScript, setNumSafariBalls,
  setSafariSteps } from '../events';
import { resetSafariForFieldWarp, safariZoneBlackoutReset, safariZoneCheckStep,
  SAFARI_ZONE_GATE_SCRIPT, safariZoneLowCostBallCount } from './safari_zone';

afterEach(() => { restoreFlags([]); restoreMapScripts({}); restoreSafariState(0, 0, 0); });

describe('SafariZoneCheckSteps and reset edges', () => {
  it('increments the low-cost quotient and caps the admission at 29 balls', () => {
    expect([safariZoneLowCostBallCount(28), safariZoneLowCostBallCount(29), safariZoneLowCostBallCount(30)])
      .toEqual([29, 29, 29]);
    expect(safariZoneLowCostBallCount(Math.floor(499 / 23))).toBe(22); // No admission reaches the 29-ball cap.
  });

  it('decrements 502 through zero, and only the following completed step ends the game', () => {
    setFlag(EVENT_IN_SAFARI_ZONE);
    setNumSafariBalls(30);
    setSafariSteps(502);
    for (let step = 1; step <= 502; step++) {
      expect(safariZoneCheckStep(), `completed step ${step}`).toBe(false);
      expect(getSafariSteps()).toBe(502 - step);
    }
    expect(safariZoneCheckStep()).toBe(true); // completed step 503 observes zero before decrement
    expect(getSafariSteps()).toBe(0);
  });

  it('uses the high byte for free-admission refusals and preserves the stale low byte', () => {
    setSafariSteps(0x012c);
    setFlag(EVENT_IN_SAFARI_ZONE);
    expect(safariZoneCheckStep()).toBe(false);
    expect(getSafariSteps()).toBe(0x012b);
    // A refusal increments the first byte only; the no-money gate handler owns that write.
    expect(getSafariSteps() >>> 8).toBe(1);
    expect(getSafariSteps() & 0xff).toBe(0x2b);
  });

  it('blackout clears both event bits and Safari save fields but does not write wSafariZoneGameOver', () => {
    restoreSafariState(0x02f4, 12, 1);
    setFlag(EVENT_IN_SAFARI_ZONE); setFlag(EVENT_SAFARI_GAME_OVER);
    setMapScript('SafariZoneGate', SAFARI_ZONE_GATE_SCRIPT.LEAVING);
    setNextSafariZoneGateScript(SAFARI_ZONE_GATE_SCRIPT.JOIN);
    safariZoneBlackoutReset();
    expect([getNumSafariBalls(), getSafariSteps(), getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()])
      .toEqual([0, 0, 0, 0]);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER), getSafariZoneGameOver()])
      .toEqual([false, false, 1]);
  });

  it('Escape Rope and DIG reset balls, the event and current gate script, keeping steps and game-over state', () => {
    restoreSafariState(0x0234, 17, 1);
    setFlag(EVENT_IN_SAFARI_ZONE); setFlag(EVENT_SAFARI_GAME_OVER);
    setMapScript('SafariZoneGate', SAFARI_ZONE_GATE_SCRIPT.LEAVING);
    setNextSafariZoneGateScript(SAFARI_ZONE_GATE_SCRIPT.JOIN);
    resetSafariForFieldWarp();
    expect([getNumSafariBalls(), getSafariSteps(), getMapScript('SafariZoneGate'), getNextSafariZoneGateScript()])
      .toEqual([0, 0x0234, 0, SAFARI_ZONE_GATE_SCRIPT.JOIN]);
    expect([hasFlag(EVENT_IN_SAFARI_ZONE), hasFlag(EVENT_SAFARI_GAME_OVER), getSafariZoneGameOver()])
      .toEqual([false, true, 1]);
  });
});

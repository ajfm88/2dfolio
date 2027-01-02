// I2 checkpoint-02: Lance's room (scripts/LancesRoom.asm) as focused unit tests. The main.ts tests drive the same code
// through the real game loop; these pin each branch on its own with fake player, map and NPC objects.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import * as audio from '../audio';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import { resetEliteFourChallenge } from './elite_four';
import {
  LANCES_ROOM, LANCE_BEAT_EVENT, LANCE_LOCK_EVENT, LANCE_RESET_FLAGS, LANCE_TRAINER_EVENT, LANCE_TRAINER_KEY,
  LANCES_ROOM_DEFAULT, LANCES_ROOM_PLAYER_IS_MOVING, lancesRoomBlockCallback, lancesRoomScript,
} from './lances_room';
import { createOverworldState, type OverworldDeps } from './overworld_controller';
import type { ScriptCommand } from '../script/types';

const WALK_TO_LANCE = [0x40, 13, 0x20, 12, 0x80, 7, 0x20, 6, 0xff];
const END_BATTLE = 2;
const BEAT_CHAMPION_RIVAL = 'EVENT_BEAT_CHAMPION_RIVAL';

function fixture(stepX = 24, stepY = 16) {
  const player = { mapStepX: stepX, mapStepY: stepY, simulatedWalkIndex: 0, startSimulatedWalk: vi.fn(), addFrameDelay: vi.fn() };
  const replaceBlock = vi.fn();
  const lance = { data: { id: 'lance' }, movement: { scripted: false } };
  const deps = { player, gameMap: { width: 13, replaceBlock }, npcs: [lance] } as unknown as OverworldDeps;
  return { deps, ow: createOverworldState(), player, replaceBlock, lance };
}

/** The far corner of the room is off the redraw window, so ReplaceTileBlock writes land at once. */
const FAR = [24, 16] as const;

beforeEach(() => {
  for (const flag of [...LANCE_RESET_FLAGS, BEAT_CHAMPION_RIVAL]) clearFlag(flag);
  setMapScript(LANCES_ROOM, LANCES_ROOM_DEFAULT);
  setJoyIgnore('none');
});

// A failed assertion skips the mockRestore at the end of a test; this keeps its spy from leaking into the next case.
afterEach(() => {
  vi.restoreAllMocks();
});

describe('LanceShowOrHideEntranceBlocks (the entrance, every pass)', () => {
  it('writes the open entrance on a load: (2,6) then (3,6), $31 and $32, with no redraw far from the player', () => {
    const { deps, ow, replaceBlock } = fixture(...FAR);
    expect(lancesRoomBlockCallback(deps, ow, false)).toBeNull();
    expect(replaceBlock.mock.calls).toEqual([[2, 6, 0x31], [3, 6, 0x32]]);
    expect(ow.curMapLoaded1).toBe(false);
  });

  it('writes the locked entrance on a load once EVENT_LANCES_ROOM_LOCK_DOOR is set: $72 then $73', () => {
    setFlag(LANCE_LOCK_EVENT);
    const { deps, ow, replaceBlock } = fixture(...FAR);
    lancesRoomBlockCallback(deps, ow, false);
    expect(replaceBlock.mock.calls).toEqual([[2, 6, 0x72], [3, 6, 0x73]]);
  });

  it('writes a lost battle’s queued entrance straight through, and leaves the queue empty', () => {
    const { deps, ow, replaceBlock } = fixture(...FAR);
    lancesRoomBlockCallback(deps, ow, true);
    expect(replaceBlock.mock.calls).toEqual([[2, 6, 0x31], [3, 6, 0x32]]);
    expect(ow.lancesRoomBlockWrites).toEqual([]);
  });

  it('does nothing on a pass that is not a load, and EVENT_BEAT_LANCE does not stop the entrance', () => {
    const { deps, ow, replaceBlock } = fixture(...FAR);
    ow.curMapLoaded1 = false;
    expect(lancesRoomBlockCallback(deps, ow, false)).toBeNull();
    expect(replaceBlock).not.toHaveBeenCalled();
  });
});

describe('the WalkToLance and lock triggers (LancesRoomDefaultScript)', () => {
  it.each([[5, 11], [6, 11]] as const)('(%i,%i) plays go_inside once, sets the lock, and queues the locked pair', (x, y) => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    const { deps, ow } = fixture(x, y); // trigger coordinates are the player's map step values, as in the ASM
    const first = lancesRoomScript(deps, ow, false);
    expect(first).toEqual({ type: 'mapBlockRedraw', x: 2, y: 6, block: 0x72, resume: 'mapScript' });
    expect(ow.lancesRoomBlockWrites).toEqual([{ x: 3, y: 6, block: 0x73 }]);
    expect(hasFlag(LANCE_LOCK_EVENT)).toBe(true);
    expect(sfx.mock.calls).toEqual([['go_inside']]);
    // The second write is drained by the entrance call on the next pass, before the script table runs again.
    expect(lancesRoomBlockCallback(deps, ow, false)).toEqual({ type: 'mapBlockRedraw', x: 3, y: 6, block: 0x73, resume: 'mapScript' });
    expect(lancesRoomScript(deps, ow, false)).toBeNull();
    expect(sfx).toHaveBeenCalledTimes(1);
    sfx.mockRestore();
  });

  it.each([[5, 1], [6, 2]] as const)('(%i,%i) is TalkToTrainer: Lance’s before text and battle, with no sound or walk', (x, y) => {
    const sfx = vi.spyOn(audio, 'playSFX').mockResolvedValue(undefined);
    const { deps, ow, player, lance } = fixture(x, y);
    expect(lancesRoomScript(deps, ow, false)).toEqual({ type: 'talkToTrainer', npc: lance });
    expect(player.startSimulatedWalk).not.toHaveBeenCalled();
    expect(hasFlag(LANCE_LOCK_EVENT)).toBe(false);
    expect(sfx).not.toHaveBeenCalled();
    sfx.mockRestore();
  });

  it('(24,16) starts WalkToLance: the ASM presses, all input masked, and script 3', () => {
    const { deps, ow, player } = fixture(24, 16);
    expect(lancesRoomScript(deps, ow, false)).toBeNull();
    expect(player.startSimulatedWalk).toHaveBeenCalledWith(WALK_TO_LANCE);
    expect(joyIgnore()).toBe('all');
    expect(getMapScript(LANCES_ROOM)).toBe(LANCES_ROOM_PLAYER_IS_MOVING);
  });

  it('script 3 waits while the presses run, then Delay3, input back and script 0', () => {
    const { deps, ow, player } = fixture(24, 16);
    lancesRoomScript(deps, ow, false);
    player.simulatedWalkIndex = 3;
    expect(lancesRoomScript(deps, ow, false)).toBeNull();
    expect([getMapScript(LANCES_ROOM), player.addFrameDelay.mock.calls.length]).toEqual([3, 0]);
    player.simulatedWalkIndex = 0;
    lancesRoomScript(deps, ow, false);
    expect(player.addFrameDelay).toHaveBeenCalledWith(3);
    expect([joyIgnore(), getMapScript(LANCES_ROOM)]).toEqual(['none', 0]);
  });

  it('EVENT_BEAT_LANCE ends the whole default script: no trigger, no talk, no walk', () => {
    setFlag(LANCE_BEAT_EVENT);
    const { deps, ow, player } = fixture(6, 2);
    expect(lancesRoomScript(deps, ow, false)).toBeNull();
    expect(player.startSimulatedWalk).not.toHaveBeenCalled();
  });
});

describe('Lance’s battle end (LancesRoomLanceEndBattleScript)', () => {
  it('a win sets the trainer event, then shows the after text with EVENT_BEAT_LANCE inside the box, before the close', () => {
    setMapScript(LANCES_ROOM, END_BATTLE);
    const { deps, ow } = fixture(6, 2);
    const action = lancesRoomScript(deps, ow, false);
    expect(action?.type).toBe('script');
    expect(hasFlag(LANCE_TRAINER_EVENT)).toBe(true);
    expect(hasFlag(LANCE_BEAT_EVENT)).toBe(false);
    const commands = (action as { commands: ScriptCommand[] }).commands;
    const printAt = commands.findIndex(c => c.type === 'printText' && c.program === 'LancesRoomLanceAfterBattleText');
    const eventAt = commands.findIndex(c => c.type === 'callback');
    const closeAt = commands.findIndex(c => c.type === 'overworldLoop');
    expect([printAt, eventAt, closeAt].every(at => at >= 0)).toBe(true);
    expect(printAt).toBeLessThan(eventAt);
    expect(eventAt).toBeLessThan(closeAt);
    (commands[eventAt] as { fn: () => void }).fn();
    expect(hasFlag(LANCE_BEAT_EVENT)).toBe(true);
  });

  it('a loss sets neither event and returns the room to script 0', () => {
    setMapScript(LANCES_ROOM, END_BATTLE);
    const { deps, ow } = fixture(6, 2);
    lancesRoomScript(deps, ow, true);
    expect([hasFlag(LANCE_TRAINER_EVENT), hasFlag(LANCE_BEAT_EVENT), getMapScript(LANCES_ROOM)]).toEqual([false, false, 0]);
  });
});

describe('the Indigo Plateau challenge reset for Lance', () => {
  it('clears the three Lance flags and the ordinary trainer key, and leaves EVENT_BEAT_CHAMPION_RIVAL alone', () => {
    for (const flag of [...LANCE_RESET_FLAGS, BEAT_CHAMPION_RIVAL]) setFlag(flag);
    const defeated = new Set([LANCE_TRAINER_KEY, 'Route22:rival1']);
    resetEliteFourChallenge(defeated);
    expect(LANCE_RESET_FLAGS.map(flag => hasFlag(flag))).toEqual([false, false, false]);
    expect(hasFlag(BEAT_CHAMPION_RIVAL)).toBe(true);
    expect([...defeated]).toEqual(['Route22:rival1']);
  });
});

describe('the constants that other files rely on', () => {
  it('names the trainer key the way the ordinary trainer tables do, and resets the lock with the challenge', () => {
    expect(LANCE_TRAINER_KEY).toBe('LancesRoom:lance');
    expect(LANCE_RESET_FLAGS).toEqual(['EVENT_BEAT_LANCES_ROOM_TRAINER_0', 'EVENT_BEAT_LANCE', 'EVENT_LANCES_ROOM_LOCK_DOOR']);
  });
});

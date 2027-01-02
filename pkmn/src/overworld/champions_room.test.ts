// I2 checkpoint-02: the Champion's room (scripts/ChampionsRoom.asm) as focused unit tests with fake deps. The main.ts tests
// run the same states through the real game loop; these pin each state's commands, masks, directions and requests.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import * as audio from '../audio';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { setRivalName, setRivalStarter } from '../core/player_state';
import { joyIgnore, setJoyIgnore } from '../input/joy_ignore';
import * as battleData from '../battle/data';
import { BEAT_CHAMPION_RIVAL_EVENT, championsRivalText } from '../story/champions_room';
import { CHAMPIONS_ROOM, CHAMPIONS_ROOM_DEFAULT, championsRoomScript } from './champions_room';
import type { OverworldDeps } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import { TOGGLE } from './toggleable_objects';

const PLAYER_ENTERS = 1, RIVAL_READY = 2, RIVAL_DEFEATED = 3, OAK_ARRIVES = 4, OAK_CONGRATULATES = 5;
const OAK_DISAPPOINTED = 6, OAK_COME_WITH_ME = 7, OAK_EXITS = 8, PLAYER_FOLLOWS_OAK = 9, CLEANUP = 10;
const PIKACHU = 25;

type Cmd = ScriptCommand & Record<string, unknown>;
const script = (action: unknown): Cmd[] => (action as { type: string; commands: Cmd[] }).commands;
const types = (commands: Cmd[]): string[] => commands.map(command => command.type);
const runCallbacks = (commands: Cmd[]): void => { for (const c of commands) if (c.type === 'callback') (c.fn as () => void)(); };

function fixture() {
  const player = { simulatedWalkIndex: 0, startSimulatedWalk: vi.fn() };
  const rival = { data: { id: 'rival' }, movement: { scripted: false }, setMovementBytesToFF: vi.fn() };
  const oak = { data: { id: 'oak' }, movement: { scripted: false } };
  const setBattleAnimationOn = vi.fn();
  const deps = { player, npcs: [rival, oak], setBattleAnimationOn } as unknown as OverworldDeps;
  return { deps, player, rival, oak, setBattleAnimationOn };
}

const at = (state: number) => setMapScript(CHAMPIONS_ROOM, state);

beforeEach(() => {
  clearFlag(BEAT_CHAMPION_RIVAL_EVENT);
  setRivalName('GARY');
  setRivalStarter(undefined);
  at(CHAMPIONS_ROOM_DEFAULT);
  setJoyIgnore('none');
});

// A failed assertion skips the mockRestore at the end of a test; this keeps its spy from leaking into the next case.
afterEach(() => {
  vi.restoreAllMocks();
});

describe('PlayerEntersScript and the rival’s battle (states 1 and 2)', () => {
  it('state 1 masks everything and walks UP 1, RIGHT 1, UP 3 from the ASM, then waits in state 2', () => {
    const { deps, player } = fixture();
    at(PLAYER_ENTERS);
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(player.startSimulatedWalk).toHaveBeenCalledWith([0x40, 1, 0x10, 1, 0x40, 3, 0xff]);
    expect([joyIgnore(), getMapScript(CHAMPIONS_ROOM)]).toEqual(['all', RIVAL_READY]);
  });

  it('state 2 does nothing while the presses run', () => {
    const { deps, player } = fixture();
    at(RIVAL_READY);
    player.simulatedWalkIndex = 2;
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(getMapScript(CHAMPIONS_ROOM)).toBe(RIVAL_READY);
  });

  it.each([
    [undefined, 1],
    [1, 0],
    [2, 1],
    [3, 2],
  ] as const)('the starter %s gives the rival battle party index %i (the trainer number is the starter, FLAREON when absent)', (starter, partyIndex) => {
    const { deps } = fixture();
    setRivalStarter(starter);
    at(RIVAL_READY);
    const commands = script(championsRoomScript(deps, false));
    const battle = commands.find(c => c.type === 'startBattle')!;
    expect(battle).toMatchObject({ trainerClass: 'RIVAL3', partyIndex, trainerName: 'GARY',
      endBattleLabels: { win: 'RivalDefeatedText', lose: 'RivalVictoryText' } });
    expect(battle).toBe(commands[commands.length - 1]); // startBattle is the last command
  });

  it('state 2 masks input off, turns the animations on, shows the intro, and sets state 3 before the battle', () => {
    const { deps, setBattleAnimationOn } = fixture();
    at(RIVAL_READY);
    const commands = script(championsRoomScript(deps, false));
    expect(types(commands).slice(0, 3)).toEqual(['wait', 'joyIgnore', 'callback']);
    expect(types(commands)).toContain('printText');
    runCallbacks(commands);
    expect(setBattleAnimationOn).toHaveBeenCalledTimes(1);
    expect(commands.find(c => c.type === 'printText')!.program).toBe('ChampionsRoomRivalText.IntroText');
    const setState = commands.find(c => c.type === 'setMapScript')!;
    expect(setState).toMatchObject({ map: CHAMPIONS_ROOM, state: RIVAL_DEFEATED });
    expect(commands.indexOf(setState)).toBeLessThan(commands.indexOf(commands.find(c => c.type === 'startBattle')!));
  });

  it('a rematch after the win shows the after-battle line instead of the intro', () => {
    const { deps } = fixture();
    setFlag(BEAT_CHAMPION_RIVAL_EVENT);
    at(RIVAL_READY);
    const printed = script(championsRoomScript(deps, false)).find(c => c.type === 'printText');
    expect(printed!.program).toBe('ChampionsRoomRivalAfterBattleText');
  });
});

describe('the rival’s defeat (state 3)', () => {
  it('a win sets the event, shows the after text inside the pad mask, stops the rival, and moves to OAK_ARRIVES', () => {
    const { deps, rival } = fixture();
    at(RIVAL_DEFEATED);
    const commands = script(championsRoomScript(deps, false));
    expect(hasFlag(BEAT_CHAMPION_RIVAL_EVENT)).toBe(false);
    runCallbacks(commands.slice(0, 1));
    expect(hasFlag(BEAT_CHAMPION_RIVAL_EVENT)).toBe(true);
    expect(commands.find(c => c.type === 'printText')!.program).toBe('ChampionsRoomRivalAfterBattleText');
    expect(commands.filter(c => c.type === 'joyIgnore').map(c => c.mask)).toEqual(['dpad', 'all']);
    runCallbacks(commands);
    expect(rival.setMovementBytesToFF).toHaveBeenCalledTimes(1);
    expect(commands[commands.length - 1]).toMatchObject({ type: 'setMapScript', state: OAK_ARRIVES });
  });

  it('a loss resets the room to script 0 with input back, and never sets the event (ResetRivalScript)', () => {
    const { deps } = fixture();
    at(RIVAL_DEFEATED);
    expect(championsRoomScript(deps, true)).toBeNull();
    expect([getMapScript(CHAMPIONS_ROOM), joyIgnore(), hasFlag(BEAT_CHAMPION_RIVAL_EVENT)]).toEqual([0, 'none', false]);
  });

  it('a loss at state 2 (the rival battle’s own state) changes nothing', () => {
    const { deps } = fixture();
    at(RIVAL_READY);
    expect(championsRoomScript(deps, true)).toBeNull();
    expect(getMapScript(CHAMPIONS_ROOM)).toBe(RIVAL_READY);
  });
});

describe('OAK’s scene (states 4 to 8)', () => {
  it('state 4 fades out, waits 100 frames, plays cities1 with the alternate tempo, then OAK walks before he is shown', () => {
    const fade = vi.spyOn(audio, 'fadeOutAndStopMusic').mockImplementation(() => undefined);
    const play = vi.spyOn(audio, 'playMusic').mockImplementation(() => Promise.resolve());
    const { deps } = fixture();
    at(OAK_ARRIVES);
    const commands = script(championsRoomScript(deps, false));
    const fadeAt = commands.findIndex(c => c.type === 'callback');
    const waitAt = commands.findIndex(c => c.type === 'wait' && c.frames === 100);
    const playAt = commands.findIndex((c, i) => i > waitAt && c.type === 'callback');
    const moveAt = commands.findIndex(c => c.type === 'moveNpc');
    const showAt = commands.findIndex(c => c.type === 'showObject');
    expect([fadeAt, waitAt, playAt, moveAt, showAt].every((at, i, all) => i === 0 || at > all[i - 1]!)).toBe(true);
    (commands[fadeAt]!.fn as () => void)();
    expect(fade.mock.calls).toEqual([[10]]);
    (commands[playAt]!.fn as () => void)();
    expect(play.mock.calls).toEqual([['cities1', 'cities1AlternateTempo']]);
    expect(commands[moveAt]).toMatchObject({ npcId: 'oak', path: ['up', 'up', 'up', 'up', 'up'], waitForMovement: false,
      options: { bytesToFF: true } });
    expect(commands[showAt]).toMatchObject({ type: 'showObject', toggle: TOGGLE.CHAMPIONS_ROOM_OAK });
    expect(commands[commands.length - 1]).toMatchObject({ type: 'setMapScript', state: OAK_CONGRATULATES });
    fade.mockRestore(); play.mockRestore();
  });

  it('state 5 waits while OAK walks, then turns the player LEFT, the rival LEFT and OAK DOWN, then shows text 3 with PIKACHU', () => {
    // The species name table is loaded by main.ts in the game, not by this unit test: the name is supplied here.
    const name = vi.spyOn(battleData, 'speciesDisplayName').mockReturnValue('PIKACHU');
    const { deps, oak } = fixture();
    at(OAK_CONGRATULATES);
    oak.movement.scripted = true;
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(getMapScript(CHAMPIONS_ROOM)).toBe(OAK_CONGRATULATES);
    oak.movement.scripted = false;
    const commands = script(championsRoomScript(deps, false));
    expect(name).toHaveBeenCalledWith({ id: PIKACHU });
    name.mockRestore();
    expect(commands.find(c => c.type === 'facePlayer')).toMatchObject({ direction: 'left' });
    // SetSpriteFacingDirection writes the facing byte, which is both the walk facing and the image: the default faceNpc write.
    expect(commands.filter(c => c.type === 'faceNpc').map(c => [c.npcId, c.direction, c.write])).toEqual([['rival', 'left', undefined], ['oak', 'down', undefined]]);
    // SetSpriteFacingDirectionAndDelay (refs/pokeyellow/home/map_objects.asm:130–133): each turn is followed by six frames.
    expect(commands.map((c, i) => (c.type === 'faceNpc' ? commands[i + 1] : undefined)).filter(Boolean),
      'each turn is followed by six frames').toEqual([{ type: 'wait', frames: 6, native: true }, { type: 'wait', frames: 6, native: true }]);
    const text = commands.find(c => c.type === 'printText')!;
    expect(text.program).toBe('ChampionsRoomOakCongratulatesPlayerText.Text');
    expect((text.bindings as { nameBuffer: string }).nameBuffer).toBe('PIKACHU');
    expect(commands[commands.length - 1]).toMatchObject({ state: OAK_DISAPPOINTED });
  });

  it('state 6 turns OAK RIGHT and shows text 4; state 7 turns him DOWN, shows text 5, and walks him UP twice without bytesToFF', () => {
    const { deps } = fixture();
    at(OAK_DISAPPOINTED);
    const six = script(championsRoomScript(deps, false));
    expect(six.filter(c => c.type === 'faceNpc').map(c => [c.npcId, c.direction])).toEqual([['oak', 'right']]);
    expect(six.find(c => c.type === 'printText')!.program).toBe('ChampionsRoomOakDisappointedWithRivalText');
    at(OAK_COME_WITH_ME);
    const seven = script(championsRoomScript(deps, false));
    expect(seven.filter(c => c.type === 'faceNpc').map(c => [c.npcId, c.direction])).toEqual([['oak', 'down']]);
    expect(seven.find(c => c.type === 'printText')!.program).toBe('ChampionsRoomOakComeWithMeText');
    const walk = seven.find(c => c.type === 'moveNpc')!;
    expect(walk).toMatchObject({ npcId: 'oak', path: ['up', 'up'] });
    expect(walk.options).toBeUndefined();
  });

  it('state 8 hides OAK only after his walk ends, then state 9 starts the player’s walk', () => {
    const { deps, oak } = fixture();
    at(OAK_EXITS);
    oak.movement.scripted = true;
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(getMapScript(CHAMPIONS_ROOM)).toBe(OAK_EXITS);
    oak.movement.scripted = false;
    const commands = script(championsRoomScript(deps, false));
    expect(commands[0]).toMatchObject({ type: 'hideObject', toggle: TOGGLE.CHAMPIONS_ROOM_OAK });
    expect(commands[1]).toMatchObject({ state: PLAYER_FOLLOWS_OAK });
  });

  it('the hidden → moving → shown order: OAK’s walk is issued before he is shown, and his exit is the reverse', () => {
    const { deps } = fixture();
    at(OAK_ARRIVES);
    const entry = script(championsRoomScript(deps, false));
    const moving = entry.findIndex(c => c.type === 'moveNpc');
    const shown = entry.findIndex(c => c.type === 'showObject');
    expect(moving).toBeLessThan(shown);
  });
});

describe('the player follows OAK out (states 9 and 10)', () => {
  it('state 9 masks everything and walks UP 4 then LEFT 1, the fourth UP meeting the (3,0) mat', () => {
    const { deps, player } = fixture();
    at(PLAYER_FOLLOWS_OAK);
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(player.startSimulatedWalk).toHaveBeenCalledWith([0x40, 4, 0x20, 1, 0xff]);
    expect([joyIgnore(), getMapScript(CHAMPIONS_ROOM)]).toEqual(['all', CLEANUP]);
  });

  it('state 10 waits for the presses to run out, then returns the input and the room to script 0', () => {
    const { deps, player } = fixture();
    at(CLEANUP);
    player.simulatedWalkIndex = 2;
    expect(championsRoomScript(deps, false)).toBeNull();
    expect(getMapScript(CHAMPIONS_ROOM)).toBe(CLEANUP);
    player.simulatedWalkIndex = 0;
    championsRoomScript(deps, false);
    expect([joyIgnore(), getMapScript(CHAMPIONS_ROOM)]).toEqual(['none', CHAMPIONS_ROOM_DEFAULT]);
  });
});

describe('the text that the room shows', () => {
  it('text 1 is the intro before the defeat and the after-battle line after it', () => {
    const printed = (beaten: boolean) => championsRivalText(beaten).find(c => c.type === 'printText');
    expect(printed(false)).toMatchObject({ type: 'printText', program: 'ChampionsRoomRivalText.IntroText' });
    expect(printed(true)).toMatchObject({ type: 'printText', program: 'ChampionsRoomRivalAfterBattleText' });
  });
});

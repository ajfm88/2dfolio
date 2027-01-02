// scripts/IndigoPlateauLobby.asm and scripts/{LoreleisRoom,BrunosRoom,AgathasRoom}.asm.
import { discardButtonPresses } from '../input';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { displayTextID } from '../story/text_handlers';
import type { OverworldAction, OverworldDeps, OverworldState } from './overworld_controller';
import { isReplaceTileBlockInRedrawRange } from './map_block_redraw';
import { TRAINER_SCRIPT, trainerMapScript } from './map_trainers';
import { setJoyIgnore } from '../input/joy_ignore';
import { LANCE_RESET_FLAGS, LANCE_TRAINER_KEY } from './lances_room';

export const STARTED_ELITE_4 = 'STARTED_ELITE_4';

export interface EliteFourRoom {
  map: 'LoreleisRoom' | 'BrunosRoom' | 'AgathasRoom';
  npc: string;
  beatenEvent: string;
  walkedEvent: string;
  voiceProgram: string;
  afterBattleProgram: string;
  openBlock: number;
  shutBlock: number;
}

/** One source row per room: the common script differs only in its trainer, events, text, and door tiles. */
export const ELITE_FOUR_ROOMS: readonly EliteFourRoom[] = [
  { map: 'LoreleisRoom', npc: 'lorelei', beatenEvent: 'EVENT_BEAT_LORELEIS_ROOM_TRAINER_0',
    walkedEvent: 'EVENT_AUTOWALKED_INTO_LORELEIS_ROOM', voiceProgram: 'LoreleisRoomLoreleiDontRunAwayText',
    afterBattleProgram: 'LoreleisRoomLoreleiAfterBattleText', openBlock: 0x05, shutBlock: 0x24 },
  { map: 'BrunosRoom', npc: 'bruno', beatenEvent: 'EVENT_BEAT_BRUNOS_ROOM_TRAINER_0',
    walkedEvent: 'EVENT_AUTOWALKED_INTO_BRUNOS_ROOM', voiceProgram: 'BrunosRoomBrunoDontRunAwayText',
    afterBattleProgram: 'BrunoAfterBattleText', openBlock: 0x05, shutBlock: 0x24 },
  { map: 'AgathasRoom', npc: 'agatha', beatenEvent: 'EVENT_BEAT_AGATHAS_ROOM_TRAINER_0',
    walkedEvent: 'EVENT_AUTOWALKED_INTO_AGATHAS_ROOM', voiceProgram: 'AgathasRoomAgathaDontRunAwayText',
    afterBattleProgram: 'AgathaAfterBattleText', openBlock: 0x0e, shutBlock: 0x3b },
];

const PAD_UP = 0x40;
const VICTORY_ROAD_1_SWITCH = 'EVENT_VICTORY_ROAD_1_BOULDER_ON_SWITCH';
const ENTRANCE_COORDS: readonly (readonly [number, number])[] = [[4, 10], [5, 10], [4, 11], [5, 11]];

/**
 * Reset the three implemented rooms, then Lance's room: its trainer event, EVENT_BEAT_LANCE, the lock and the trainer key, so
 * the next challenge can fight him again. EVENT_BEAT_CHAMPION_RIVAL and the Champion's script are not part of the reset.
 */
export function resetEliteFourChallenge(defeatedTrainers?: Set<string>): void {
  clearFlag(STARTED_ELITE_4);
  for (const room of ELITE_FOUR_ROOMS) {
    clearFlag(room.beatenEvent);
    clearFlag(room.walkedEvent);
    defeatedTrainers?.delete(`${room.map}:${room.npc}`);
  }
  for (const flag of LANCE_RESET_FLAGS) clearFlag(flag);
  defeatedTrainers?.delete(LANCE_TRAINER_KEY);
}

/** IndigoPlateauLobby_Script: always clear Victory Road's 1F switch, and clear the challenge only after it started. */
export function indigoPlateauLobbyReset(ow: OverworldState, defeatedTrainers?: Set<string>): void {
  if (!ow.curMapLoaded2) return;
  ow.curMapLoaded2 = false;
  clearFlag(VICTORY_ROAD_1_SWITCH);
  if (hasFlag(STARTED_ELITE_4)) resetEliteFourChallenge(defeatedTrainers);
}

/** The room's loaded-map door callback runs before the room's script number, as in the ASM. */
export function eliteFourDoorCallback(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const room = ELITE_FOUR_ROOMS.find(row => row.map === deps.currentMapName);
  if (!room || !ow.curMapLoaded1) return null;
  ow.curMapLoaded1 = false;
  if (room.map === 'LoreleisRoom') setFlag(STARTED_ELITE_4);
  const block = hasFlag(room.beatenEvent) ? room.openBlock : room.shutBlock;
  if (battleLost || !isReplaceTileBlockInRedrawRange(deps.player.mapStepX, deps.player.mapStepY,
    deps.gameMap.width, 2, 0)) {
    deps.gameMap.replaceBlock(2, 0, block);
    return null;
  }
  return { type: 'mapBlockRedraw', x: 2, y: 0, block, resume: 'mapScript' };
}

/** Text 2 is a plain text_far entry: PrintText_NoCreatingTextBox, with no Delay3. The simulated UP is read in the same pass
 *  (JoypadOverworld calls RunMapScript before Joypad). */
function showVoice(room: EliteFourRoom, player: OverworldDeps['player']): OverworldAction {
  return { type: 'script', commands: [
    ...displayTextID([{ type: 'printText', program: room.voiceProgram, box: 'keep' }], { textId: 2 }),
    { type: 'callback', fn: () => {
      player.startSimulatedWalk([PAD_UP, 1, 0xff]);
      setMapScript(room.map, 3);
    } },
    { type: 'overworldLoop', resumeInput: true },
  ] };
}

/** Default, moving, and no-op phases are unique to each room; battle phases use map_trainers.ts. */
export function eliteFourScript(deps: OverworldDeps, ow: OverworldState, battleLost: boolean): OverworldAction | null {
  const room = ELITE_FOUR_ROOMS.find(row => row.map === deps.currentMapName);
  if (!room) return null;
  const script = getMapScript(room.map);
  if (script === 0) {
    const entrance = ENTRANCE_COORDS.findIndex(([x, y]) => x === deps.player.mapStepX && y === deps.player.mapStepY);
    if (entrance < 0) return trainerMapScript(room.map, deps.player, deps.npcs, ow);
    discardButtonPresses();
    deps.player.endSimulatedWalk();
    if (entrance >= 2 && !hasFlag(room.walkedEvent)) {
      setFlag(room.walkedEvent);
      deps.player.startSimulatedWalk([PAD_UP, 6, 0xff]);
      setMapScript(room.map, 3);
      return null;
    }
    return showVoice(room, deps.player);
  }
  if (script === TRAINER_SCRIPT.START_BATTLE) return trainerMapScript(room.map, deps.player, deps.npcs, ow);
  if (script === TRAINER_SCRIPT.END_BATTLE) {
    const action = trainerMapScript(room.map, deps.player, deps.npcs, ow);
    if (battleLost) return action;
    setFlag(room.beatenEvent);
    // Text 1 is text_asm: TalkToTrainer prints it with PrintText, which draws the box again and waits Delay3.
    const commands = displayTextID([{ type: 'printText', program: room.afterBattleProgram }], { textId: 1 });
    if (room.map === 'AgathasRoom') commands.push({ type: 'callback', fn: () => setMapScript('ChampionsRoom', 1) });
    commands.push({ type: 'overworldLoop', resumeInput: true });
    return { type: 'script', commands };
  }
  if (script === 3) {
    if (deps.player.simulatedWalkIndex !== 0) return null;
    deps.player.addFrameDelay(3);
    setJoyIgnore('none');
    setMapScript(room.map, 0);
    return null;
  }
  return null;
}

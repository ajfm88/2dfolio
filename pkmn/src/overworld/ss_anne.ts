import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import { getMapScript, hasFlag, setFlag, setMapScript, setNoNpcFacePlayer } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { playMusic, stopAllMusic } from '../audio';
import { setSpritesUpdateEnabled } from './sprites';
import type { GameMap } from './map';
import { TOGGLE } from './toggleable_objects';
import { displayTextID } from '../story/text_handlers';
import { captureSpriteDraws } from '../renderer/renderer';
import { beginDockDeparture } from './dock_departure_overlay';
import type { PikachuFollower } from '../pikachu/pikachu_follower';

/** VermilionDock_Script's HM01 guard (scripts/VermilionDock.asm). */
export function canRunVermilionDockMapScript(hasHm01: boolean): boolean {
  return hasHm01;
}

/** scripts/VermilionDock.asm: departure and its simulated walk to the city gangplank. */
export function vermilionDockMapScript(
  player: Player,
  gameMap: GameMap,
  destinationWarpId: number,
  pikachuFollower?: PikachuFollower,
): OverworldAction | null {
  if (hasFlag('STARTED_WALKING_OUT_OF_DOCK')) {
    if (!hasFlag('WALKED_OUT_OF_DOCK')) {
      // The city callback replaces the pending Dock presses. On a later Dock visit the
      // simulated index is zero, so .walking_out_of_dock clears JoyIgnore and sets this bit.
      setJoyIgnore('none');
      setFlag('WALKED_OUT_OF_DOCK');
    }
    return null;
  }
  if (destinationWarpId !== 1) return null;
  if (hasFlag('SS_ANNE_LEFT')) {
    setFlag('STARTED_WALKING_OUT_OF_DOCK');
    return action([
      { type: 'wait', frames: 3, native: true },
      { type: 'joyIgnore', mask: 'all' },
      { type: 'pushPlayer', direction: 'up' },
      { type: 'pushPlayer', direction: 'up' },
      { type: 'pushPlayer', direction: 'up' },
    ]);
  }

  // These writes precede PlayMusic and the four VBlank smoke-copy calls in the ASM.
  setFlag('SS_ANNE_LEFT');
  setJoyIgnore('all');
  stopAllMusic();
  void playMusic('surfing');
  const overlay = beginDockDeparture(gameMap, player.getCameraX(), player.getCameraY());

  return action([
    { type: 'wait', frames: 4, native: true }, // LoadSmokeTileFourTimes: four VBlanks
    { type: 'callback', fn: () => { player.imageIndexOverride = 0; overlay.imageIndex = 0; } },
    { type: 'wait', frames: 120, native: true },
    { type: 'wait', frames: 3, native: true, onFrame: elapsed => overlay.copyScreenThird(elapsed) }, // CopyScreenTileBufferToVRAM
    { type: 'callback', fn: () => overlay.fillWaterScreenRows() },
    { type: 'wait', frames: 3, native: true, onFrame: elapsed => overlay.transferScreenThird(elapsed) }, // AutoBgMapTransfer while water rows are filled
    { type: 'callback', fn: () => { overlay.obp1 = 0; } },
    { type: 'sound', name: 'ss_anne_horn', waitForCurrent: true, waitForFinish: false },
    { type: 'callback', fn: () => {
      const cameraX = player.getCameraX(), cameraY = player.getCameraY();
      const frozenPlayer = captureSpriteDraws(() => player.render(cameraX, cameraY));
      const frozenPikachu = pikachuFollower
        ? captureSpriteDraws(() => pikachuFollower.render(cameraX, cameraY)) : [];
      overlay.freezeActors(frozenPlayer, frozenPikachu);
      overlay.beginScroll();
      setSpritesUpdateEnabled(false);
    } },
    { type: 'wait', frames: 1024, native: true, onFrame: elapsed => overlay.advanceScrollFrame(elapsed) }, // 8 columns × 16 drifts × 8 SyncScrollWithLY frames
    { type: 'callback', fn: () => { overlay.finishScroll(); overlay.beginErase(); } },
    { type: 'wait', frames: 2, native: true, onFrame: elapsed => overlay.eraseFrame(elapsed) }, // erase ship tiles across two VBlanks
    { type: 'sound', name: 'ss_anne_horn', waitForFinish: false },
    { type: 'wait', frames: 120, native: true, onFrame: elapsed => overlay.advanceWindowHold(elapsed) },
    { type: 'callback', fn: () => {
      overlay.finishDeparture();
      player.imageIndexOverride = null;
      setSpritesUpdateEnabled(true);
      gameMap.decrementWarpCount();
      player.syncBikeSprite(); // LoadPlayerSpriteGraphics; 05b owns drawing the standing image.
      setFlag('STARTED_WALKING_OUT_OF_DOCK');
    } },
    { type: 'wait', frames: 3, native: true },
    { type: 'pushPlayer', direction: 'up' },
    { type: 'pushPlayer', direction: 'up' },
    { type: 'pushPlayer', direction: 'up' },
  ]);
}

export const SS_ANNE_2F = 'SSAnne2F';
export const SS_ANNE_2F_DEFAULT = 0;
export const SS_ANNE_2F_RIVAL_START_BATTLE = 1;
export const SS_ANNE_2F_RIVAL_AFTER_BATTLE = 2;
export const SS_ANNE_2F_RIVAL_EXIT = 3;
export const SS_ANNE_2F_NOOP = 4;

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const at = (player: Player, x: number, y: number) => player.mapStepX === x && player.mapStepY === y;
const rivalMoving = (npcs: readonly Npc[]) => !!npcs.find(npc => npc.data.id === 'rival')?.movement.scripted;

/** scripts/SSAnne2F.asm, the map's four encounter states and terminal no-op. */
export function ssAnne2FScript(player: Player, npcs: readonly Npc[], battleLost = false): OverworldAction | null {
  const state = getMapScript(SS_ANNE_2F);
  if (battleLost) {
    if (state === SS_ANNE_2F_RIVAL_AFTER_BATTLE) {
      // RIVAL2 losses go straight to the ordinary blackout text; keep the rival object visible.
      setJoyIgnore('none');
      setMapScript(SS_ANNE_2F, SS_ANNE_2F_DEFAULT);
    }
    return null;
  }
  switch (state) {
    case SS_ANNE_2F_DEFAULT: {
      if (!(at(player, 36, 8) || at(player, 37, 8))) return null;
      const playerAt37 = player.mapStepX === 37;
      return action([
        { type: 'callback', fn: () => { stopAllMusic(); void playMusic('meetrival'); } },
        { type: 'showObject', toggle: TOGGLE.SS_ANNE_2F_RIVAL },
        { type: 'wait', frames: 3 },
        { type: 'callback', fn: () => {
          const rival = npcs.find(npc => npc.data.id === 'rival');
          rival?.setMovementBytesToFF();
          setJoyIgnore('dpad');
          rival?.startScriptedMove(Array.from({ length: playerAt37 ? 4 : 3 }, () => 'down'));
          setMapScript(SS_ANNE_2F, SS_ANNE_2F_RIVAL_START_BATTLE);
        } },
      ]);
    }
    case SS_ANNE_2F_RIVAL_START_BATTLE:
      if (rivalMoving(npcs)) return null;
      return action([
        { type: 'callback', fn: () => { if (player.mapStepX === 37) player.direction = 'left'; } },
        { type: 'faceNpc', npcId: 'rival', direction: player.mapStepX === 37 ? 'right' : 'down', write: 'live' },
        { type: 'wait', frames: 6 },
        { type: 'joyIgnore', mask: 'none' },
        ...displayTextID([{ type: 'printText', program: 'SSAnne2FRivalText.Text' }], { textId: 2 }),
        { type: 'wait', frames: 3 },
        { type: 'callback', fn: () => { if (player.mapStepX === 37) player.direction = 'left'; } },
        { type: 'faceNpc', npcId: 'rival', direction: player.mapStepX === 37 ? 'right' : 'down', write: 'live' },
        { type: 'wait', frames: 6 }, // SetSpriteFacingDirectionAndDelay
        { type: 'setMapScript', map: SS_ANNE_2F, state: SS_ANNE_2F_RIVAL_AFTER_BATTLE },
        { type: 'startBattle', trainerClass: 'RIVAL2', partyIndex: 0, endBattleLabels: {
          win: 'SSAnne2FRivalDefeatedText', lose: 'SSAnne2FRivalVictoryText',
        } },
      ]);
    case SS_ANNE_2F_RIVAL_AFTER_BATTLE:
      if (rivalMoving(npcs)) return null;
      return action([
        // SSAnne2FSetFacingDirectionScript: the player faces left at x=37 here too.
        { type: 'callback', fn: () => { if (player.mapStepX === 37) player.direction = 'left'; } },
        { type: 'faceNpc', npcId: 'rival', direction: player.mapStepX === 37 ? 'right' : 'down', write: 'live' },
        { type: 'wait', frames: 6 }, // SetSpriteFacingDirectionAndDelay
        { type: 'joyIgnore', mask: 'dpad' },
        ...displayTextID([{ type: 'printText', program: 'SSAnne2FRivalCutMasterText' }], { textId: 3 }),
        { type: 'callback', fn: () => {
          const rival = npcs.find(npc => npc.data.id === 'rival');
          rival?.setMovementBytesToFF();
          rival?.startScriptedMove(player.mapStepX === 37
            ? ['down', 'down', 'down', 'down'] : ['right', 'down', 'down', 'down', 'down', 'down']);
          stopAllMusic();
          void playMusic('meetrival', 'rivalAlternate');
          setMapScript(SS_ANNE_2F, SS_ANNE_2F_RIVAL_EXIT);
        } },
      ]);
    case SS_ANNE_2F_RIVAL_EXIT:
      if (rivalMoving(npcs)) return null;
      return action([
        { type: 'joyIgnore', mask: 'none' },
        { type: 'hideObject', toggle: TOGGLE.SS_ANNE_2F_RIVAL },
        { type: 'restoreMapMusic' },
        { type: 'setMapScript', map: SS_ANNE_2F, state: SS_ANNE_2F_NOOP },
      ]);
    default:
      return null;
  }
}

/** SSAnneCaptainsRoomEventScript sets this shared status bit on each map-script pass until HM01. */
export function ssAnneCaptainRoomMapScript(hasHm01: boolean): null {
  setNoNpcFacePlayer(!hasHm01);
  return null;
}

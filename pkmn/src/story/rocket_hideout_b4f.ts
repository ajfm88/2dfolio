// D4 checkpoints-06a/06b: the elevator panel and Giovanni use live B4F text handlers.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { Direction } from '../core';
import type { NpcWalkMode } from '../overworld/walk_pace';
import { clearFlag, hasFlag, setMapScript } from '../events';
import { playMusic, stopMusic } from '../audio';
import { setJoyIgnore } from '../input/joy_ignore';
import { TRAINER_SCRIPT } from '../overworld/map_trainers';
import { TOGGLE, hideObject } from '../overworld/toggleable_objects';

const print = (program: string, noDelay = false): ScriptCommand =>
  ({ type: 'printText', program, ...(noDelay ? { noDelay: true } : {}) });

export function rocketHideoutElevatorText(): ScriptCommand[] {
  return displayTextID([
    { type: 'ifHasItem', itemId: 'LIFT_KEY',
      no: [print('RocketHideoutElevatorText.AppearsToNeedKeyText')],
      yes: [print('_WhichFloorText', true), { type: 'elevatorPanel' }],
    },
  ], { textId: 1, outerWait: false });
}

registerTextHandler('RocketHideoutElevator', 1, rocketHideoutElevatorText);

const B4F = 'RocketHideoutB4F';
const BEAT_JESSIE_JAMES = 'EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES';
const ON_LEFT = 'EVENT_ROCKET_HIDEOUT_4_JESSIE_JAMES_ON_LEFT';
const EVENT_6A0 = 'EVENT_6A0';
const JAMES_SPRITE = 2;
const JESSIE_SPRITE = 3;
const TEXT_11 = 11;
const TEXT_12 = 12;
const TEXT_13 = 13;
const TEXT_GIOVANNI = 1;
const TEXT_GIOVANNI_AFTER = 10;
const JESSIE_JAMES_PARTY_INDEX = 42; // $2b in wTrainerNo; zero-based in the port.
const JESSIE_JAMES_END_TEXT = 'RocketHideoutB4FJessieJamesEndBattleText';
const GIOVANNI_BEAT = 'EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI';
const GIOVANNI_END_TEXT = 'RocketHideoutB4FGiovanniText.WhatCannotBeText';

const ignore = (mask: 'all' | 'controls' | 'none'): ScriptCommand => ({ type: 'joyIgnore', mask });
const setState = (state: number): ScriptCommand => ({ type: 'setMapScript', map: B4F, state });
const rest = (npcId: 'james' | 'jessie', facing: Direction): ScriptCommand => ({ type: 'restNpc', npcId, facing });
const fastWalk = (npcId: 'james' | 'jessie', spriteIndex: number, direction: Direction, steps: number): ScriptCommand => ({
  type: 'moveNpc', npcId, spriteIndex, path: Array<Direction>(steps).fill(direction),
  modes: Array<NpcWalkMode>(steps).fill('fast'), options: { keepStatus: true, bytesToFF: true },
});

/** The dispatcher resets ON_LEFT before its x test; the inverted flag is set here only at x=25. */
export function rocketHideoutB4FJessieJamesTrigger(playerX: number): ScriptCommand[] {
  const onRight = playerX === 25;
  return [
    ...(onRight ? [{ type: 'setFlag', flag: ON_LEFT } as const] : []),
    ignore('controls'), // RocketHideoutB4F.asm:96-99 sets wJoyIgnore before StopAllMusic.
    { type: 'stopAllMusic' },
    { type: 'callback', fn: () => { void playMusic('meetjessiejames'); } },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    ...displayTextID([
      { type: 'printText', program: '_RocketHideoutJessieJamesText1' },
      { type: 'wait', frames: 10 },
      { type: 'facePlayer', direction: 'up' },
      { type: 'emotionBubble', target: 'player' },
      { type: 'wait', frames: 20 },
    ], { outerWait: false, textId: TEXT_11 }),
    ignore('all'),
    { type: 'showObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_JAMES },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    { type: 'showObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_JESSIE },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    setState(4),
    ...rocketHideoutB4FJessieJamesFrom(onRight),
  ];
}

/** RocketHideoutB4F scripts 4–10, in cartridge fall-through order. */
export function rocketHideoutB4FJessieJamesFrom(onRight: boolean): ScriptCommand[] {
  const jamesSteps = onRight ? 3 : 4;
  const jessieSteps = onRight ? 4 : 3;
  const jamesFacing: Direction = onRight ? 'down' : 'left';
  const jessieFacing: Direction = onRight ? 'right' : 'down';
  return [
    setState(5),
    fastWalk('james', JAMES_SPRITE, 'down', jamesSteps),
    ignore('all'),
    rest('james', jamesFacing),
    { type: 'wait', frames: 3 },
    ignore('controls'),
    setState(8),
    fastWalk('jessie', JESSIE_SPRITE, 'down', jessieSteps),
    ignore('all'),
    rest('jessie', jessieFacing),
    { type: 'wait', frames: 3 },
    ignore('controls'),
    ...displayTextID([{ type: 'printText', program: 'RocketHideoutB4FText12' }], { textId: TEXT_12 }),
    { type: 'setFlag', flag: EVENT_6A0 },
    setState(11),
    ignore('none'),
    { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: JESSIE_JAMES_PARTY_INDEX,
      endBattleLabels: { win: JESSIE_JAMES_END_TEXT, lose: JESSIE_JAMES_END_TEXT } },
  ];
}

/** RocketHideoutB4FResetScripts: the blackout pass runs this synchronously after a lost battle. */
export function rocketHideoutB4FResetScripts(): void {
  const hide = hasFlag(EVENT_6A0);
  clearFlag(EVENT_6A0);
  if (hide) {
    hideObject(TOGGLE.ROCKET_HIDEOUT_B4F_JAMES);
    hideObject(TOGGLE.ROCKET_HIDEOUT_B4F_JESSIE);
  }
  setJoyIgnore('none');
  setMapScript(B4F, TRAINER_SCRIPT.DEFAULT);
}

/** Script 11's win branch: text 13 and its 64 frames, then the Jessie & James theme. */
export function rocketHideoutB4FJessieJamesWon(): ScriptCommand[] {
  return [
    ignore('all'),
    rest('james', 'down'),
    rest('jessie', 'down'),
    ignore('controls'),
    ...displayTextID([
      { type: 'printText', program: '_RocketHideoutJessieJamesText4' },
      { type: 'wait', frames: 64 },
    ], { outerWait: false, textId: TEXT_13 }),
    { type: 'callback', fn: () => { void playMusic('meetjessiejames'); } },
    ignore('all'),
    setState(12),
  ];
}

/** Script 12: fade out, hide James then Jessie, update, Delay3, fade in. */
export function rocketHideoutB4FJessieJamesFadeOut(): ScriptCommand[] {
  return [
    ignore('all'),
    { type: 'gbFade', direction: 'out' },
    { type: 'hideObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_JAMES }, { type: 'updateSprites' },
    { type: 'hideObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_JESSIE }, { type: 'updateSprites' },
    { type: 'updateSprites' },
    { type: 'wait', frames: 3 },
    { type: 'gbFade', direction: 'in' },
    setState(13),
  ];
}

/** Script 13: PlayDefaultMusic and mark the pair beaten. EVENT_6A0 intentionally stays set. */
export function rocketHideoutB4FJessieJamesFinish(): ScriptCommand[] {
  return [
    { type: 'restoreMapMusic' },
    ignore('none'),
    { type: 'setFlag', flag: BEAT_JESSIE_JAMES },
    setState(TRAINER_SCRIPT.DEFAULT),
  ];
}

/** RocketHideoutB4FGiovanniText: the meet cue runs after the opening text prints, before its button wait. */
export function rocketHideoutB4FGiovanniText(): ScriptCommand[] {
  if (hasFlag(GIOVANNI_BEAT)) {
    return displayTextID([
      { type: 'printText', program: 'RocketHideoutB4FGiovanniHopeWeMeetAgainText' },
    ], { textId: TEXT_GIOVANNI });
  }

  const opener = displayTextID([
    { type: 'printText', program: 'RocketHideoutB4FGiovanniText.ImpressedYouGotHereText' },
    { type: 'callback', fn: () => {
      stopMusic();
      void playMusic('meeteviltrainer');
      setMapScript(B4F, 3);
    } },
  ], { textId: TEXT_GIOVANNI });
  return [
    ...opener,
    { type: 'startBattle', trainerClass: 'GIOVANNI', partyIndex: 0,
      endBattleLabels: { win: GIOVANNI_END_TEXT, lose: GIOVANNI_END_TEXT } },
  ];
}

/** Script 3 after Giovanni wins; the ball is shown after Giovanni is hidden during the fade. */
export function rocketHideoutB4FGiovanniWon(onMapLoaded1: () => void): ScriptCommand[] {
  return [
    ignore('controls'),
    { type: 'setFlag', flag: GIOVANNI_BEAT },
    ...displayTextID([
      { type: 'printText', program: 'RocketHideoutB4FGiovanniHopeWeMeetAgainText' },
    ], { textId: TEXT_GIOVANNI_AFTER }),
    { type: 'gbFade', direction: 'out' },
    { type: 'hideObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_GIOVANNI },
    { type: 'updateSprites' },
    { type: 'showObject', toggle: TOGGLE.ROCKET_HIDEOUT_B4F_ITEM_4 },
    { type: 'updateSprites' },
    { type: 'gbFade', direction: 'in' },
    ignore('none'),
    { type: 'callback', fn: onMapLoaded1 },
    setState(TRAINER_SCRIPT.DEFAULT),
  ];
}

registerTextHandler(B4F, TEXT_GIOVANNI, rocketHideoutB4FGiovanniText);

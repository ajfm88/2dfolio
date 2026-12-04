// scripts/CeruleanCity.asm and CeruleanCity_2.asm: text-started battles and the two exits.
import type { Direction } from '../core';
import type { Npc } from '../overworld/npc';
import { getRivalName } from '../core/player_state';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { playMusic, stopAllMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';
import { clearFlag, hasFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { hideObject, showObject, TOGGLE } from '../overworld/toggleable_objects';

export const CERULEAN_CITY = 'CeruleanCity';
export const BEAT_CERULEAN_RIVAL = 'BEAT_CERULEAN_RIVAL';
export const BEAT_CERULEAN_ROCKET_THIEF = 'BEAT_CERULEAN_ROCKET_THIEF';
export const RIVAL_BATTLE = 1;
export const RIVAL_DEFEATED = 2;
export const RIVAL_CLEANUP = 3;
export const ROCKET_DEFEATED = 4;

const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const rivalFace: ScriptCommand = { type: 'faceNpc', npcId: 'rival', direction: 'down', write: 'live' };

/** ClearScripts is synchronous so the blackout pass can run it without starting a script. */
export function ceruleanClearScripts(npcs?: readonly Npc[]): void {
  setJoyIgnore('none');
  setMapScript(CERULEAN_CITY, 0);
  hideObject(TOGGLE.CERULEAN_RIVAL);
  const rival = npcs?.find(n => n.data.id === 'rival');
  if (rival) rival.hidden = true;
}

const rivalText = (beaten: boolean): ScriptCommand[] => displayTextID([print(beaten
  ? 'CeruleanCityRivalIWentToBillsText' : 'CeruleanCityRivalText.PreBattleText')], { textId: 1 });

export function ceruleanRivalText(ctx: TextHandlerContext): ScriptCommand[] {
  return rivalText(ctx.hasFlag(BEAT_CERULEAN_RIVAL));
}

/** The same handler runs from a talk, either coordinate trigger, and state 4. */
export function ceruleanRocketText(ctx: TextHandlerContext): ScriptCommand[] {
  if (!ctx.hasFlag(BEAT_CERULEAN_ROCKET_THIEF)) {
    const music = meetMusicFor('ROCKET');
    return [
      ...displayTextID([
        print('CeruleanCityRocketText.Text'),
        { type: 'callback', fn: () => { stopMusic(); if (music) void playMusic(music); } },
        { type: 'setMapScript', map: CERULEAN_CITY, state: ROCKET_DEFEATED },
      ], { textId: 2 }),
      { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 4,
        endBattleLabels: { win: 'CeruleanCityRocketText.IGiveUpText', lose: 'CeruleanCityRocketText.IGiveUpText' } },
    ];
  }
  const [open] = displayTextID([], { textId: 2 });
  return [
    open,
    print('CeruleanCityRocketText.IllReturnTheTMText'),
    { type: 'giveItem', itemId: 'TM28', count: 1,
      successCommands: [
        print('CeruleanCityRocketText.ReceivedTM28Text'),
        { type: 'gbFade', direction: 'out' },
        { type: 'showObject', toggle: TOGGLE.CERULEAN_GUARD_1 },
        { type: 'hideObject', toggle: TOGGLE.CERULEAN_GUARD_2 },
        { type: 'hideObject', toggle: TOGGLE.CERULEAN_ROCKET },
        { type: 'updateSprites' },
        { type: 'gbFade', direction: 'in' },
        { type: 'displayClose', outerWait: false },
      ],
      failCommands: [print('CeruleanCityRocketText.TM28NoRoomText'), { type: 'displayClose', outerWait: true }],
    },
  ];
}

/** wXCoord 20 takes Movement4 (RIGHT); x 21 takes Movement3 (LEFT). */
export function ceruleanRivalExit(playerX: number): ScriptCommand[] {
  const horizontal: Direction = playerX === 20 ? 'right' : 'left';
  return [
    rivalFace,
    { type: 'wait', frames: 6 }, // SetSpriteFacingDirectionAndDelay
    { type: 'joyIgnore', mask: 'dpad' }, // PAD_CTRL_PAD
    { type: 'setFlag', flag: BEAT_CERULEAN_RIVAL },
    // DisplayTextID text 1 reads the event when it runs: set just above, so it prints IWentToBillsText.
    { type: 'expand', build: () => rivalText(hasFlag(BEAT_CERULEAN_RIVAL)) },
    { type: 'callback', fn: () => { stopAllMusic(); void playMusic('meetrival', 'rivalAlternate'); } },
    { type: 'setMapScript', map: CERULEAN_CITY, state: RIVAL_CLEANUP },
    { type: 'moveNpc', npcId: 'rival', spriteIndex: 1,
      path: [horizontal, 'down', 'down', 'down', 'down', 'down', 'down'], options: { keepStatus: true, bytesToFF: true } },
  ];
}

export function ceruleanRivalBattle(): ScriptCommand[] {
  return [
    { type: 'joyIgnore', mask: 'none' },
    ...displayTextID([print('CeruleanCityRivalText.PreBattleText')], { textId: 1 }),
    rivalFace,
    { type: 'wait', frames: 6 },
    { type: 'setMapScript', map: CERULEAN_CITY, state: RIVAL_DEFEATED },
    { type: 'startBattle', trainerClass: 'RIVAL1', partyIndex: 2, trainerName: getRivalName(),
      endBattleLabels: { win: 'CeruleanCityRivalDefeatedText', lose: 'CeruleanCityRivalVictoryText' } },
  ];
}

export function ceruleanRivalCleanup(): ScriptCommand[] {
  return [
    { type: 'hideObject', toggle: TOGGLE.CERULEAN_RIVAL },
    { type: 'joyIgnore', mask: 'none' },
    { type: 'restoreMapMusic' },
    { type: 'setMapScript', map: CERULEAN_CITY, state: 0 },
  ];
}

export function resetCeruleanEncounter(): void {
  clearFlag(BEAT_CERULEAN_RIVAL);
  clearFlag(BEAT_CERULEAN_ROCKET_THIEF);
  ceruleanClearScripts();
  showObject(TOGGLE.CERULEAN_ROCKET);
  hideObject(TOGGLE.CERULEAN_GUARD_1);
  showObject(TOGGLE.CERULEAN_GUARD_2);
}

registerTextHandler(CERULEAN_CITY, 1, ceruleanRivalText);
registerTextHandler(CERULEAN_CITY, 2, ceruleanRocketText);

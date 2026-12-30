// scripts/FightingDojo.asm: the Karate Master, the two prize balls and their text programs.
import type { Direction } from '../core';
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { playMusic, stopMusic } from '../audio';
import { setMapScript } from '../events';
import { TOGGLE } from '../overworld/toggleable_objects';

export const FIGHTING_DOJO = 'FightingDojo';
export const FIGHTING_DOJO_DEFAULT = 0;
export const FIGHTING_DOJO_START_BATTLE = 1;
export const FIGHTING_DOJO_END_BATTLE = 2;
export const FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE = 3;
export const EVENT_DEFEATED_FIGHTING_DOJO = 'EVENT_DEFEATED_FIGHTING_DOJO';
export const EVENT_BEAT_KARATE_MASTER = 'EVENT_BEAT_KARATE_MASTER';
export const EVENT_GOT_HITMONLEE = 'EVENT_GOT_HITMONLEE';
export const EVENT_GOT_HITMONCHAN = 'EVENT_GOT_HITMONCHAN';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const setState = (state: number): void => setMapScript(FIGHTING_DOJO, state);

/** The pre-battle body shared by the map-script trigger and text 1. */
export function fightingDojoChallengeCommands(playerFacing: Direction): ScriptCommand[] {
  return [
    ...displayTextID([
      print('FightingDojoKarateMasterText.Text'),
      { type: 'callback', fn: () => {
        stopMusic();
        void playMusic('meetmaletrainer');
        setState(FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE);
      } },
    ], { textId: 1, playerFacing }),
    { type: 'startBattle', trainerClass: 'BLACKBELT', partyIndex: 0,
      endBattleLabels: {
        win: 'FightingDojoKarateMasterText.DefeatedText',
        lose: 'FightingDojoKarateMasterText.DefeatedText',
      } },
  ];
}

/** Text 1. The optional facing is used only by the map-script scene's opening display. */
export function fightingDojoMasterText(ctx: TextHandlerContext, playerFacing: Direction = ctx.facing): ScriptCommand[] {
  if (ctx.hasFlag(EVENT_DEFEATED_FIGHTING_DOJO))
    return displayTextID([print('FightingDojoKarateMasterText.StayAndTrainWithUsText')],
      { textId: 1, playerFacing });
  if (ctx.hasFlag(EVENT_BEAT_KARATE_MASTER))
    return displayTextID([print('FightingDojoKarateMasterText.IWillGiveYouAPokemonText')],
      { textId: 1, playerFacing });

  return fightingDojoChallengeCommands(playerFacing);
}

function fightingDojoGiftText(ctx: TextHandlerContext, lee: boolean): ScriptCommand[] {
  const textId = lee ? 6 : 7;
  const species = lee ? 0x2b : 0x2c;
  const flag = lee ? EVENT_GOT_HITMONLEE : EVENT_GOT_HITMONCHAN;
  const otherFlag = lee ? EVENT_GOT_HITMONCHAN : EVENT_GOT_HITMONLEE;
  const ballText = lee ? 'FightingDojoHitmonleePokeBallText.Text' : 'FightingDojoHitmonchanPokeBallText.Text';
  const toggle = lee ? TOGGLE.FIGHTING_DOJO_GIFT_1 : TOGGLE.FIGHTING_DOJO_GIFT_2;

  if (ctx.hasFlag(flag) || ctx.hasFlag(otherFlag))
    return displayTextID([print('FightingDojoBetterNotGetGreedyText')], { textId });

  const [open] = displayTextID([], { textId, outerWait: false });
  return [
    open,
    { type: 'displayHide' },
    { type: 'displayPokedex', species },
    print(ballText),
    { type: 'yesNoChoice',
      no: [{ type: 'displayClose', outerWait: false }],
      yes: [{ type: 'givePokemon', species, level: 30, then: ({ carry, addedToParty }): ScriptCommand[] => {
        const rewards: ScriptCommand[] = carry ? (lee ? [
          { type: 'hideObject', toggle },
          { type: 'setFlag', flag },
          { type: 'setFlag', flag: EVENT_DEFEATED_FIGHTING_DOJO },
        ] : [
          { type: 'setFlag', flag },
          { type: 'setFlag', flag: EVENT_DEFEATED_FIGHTING_DOJO },
          { type: 'hideObject', toggle },
        ]) : [];
        return [...rewards, { type: 'displayClose', outerWait: !addedToParty }];
      } }],
    },
  ];
}

export function fightingDojoHitmonleeText(ctx: TextHandlerContext): ScriptCommand[] {
  return fightingDojoGiftText(ctx, true);
}

export function fightingDojoHitmonchanText(ctx: TextHandlerContext): ScriptCommand[] {
  return fightingDojoGiftText(ctx, false);
}

registerTextHandler(FIGHTING_DOJO, 1, fightingDojoMasterText);
registerTextHandler(FIGHTING_DOJO, 6, fightingDojoHitmonleeText);
registerTextHandler(FIGHTING_DOJO, 7, fightingDojoHitmonchanText);

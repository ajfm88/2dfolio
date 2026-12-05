// scripts/Route24.asm: Nugget Bridge Rocket and Damian's Charmander.
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';
import { getItemName } from '../items';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';

export const ROUTE_24 = 'Route24';
export const ROUTE24_AFTER_ROCKET = 3;
export const ROUTE24_PLAYER_MOVING = 4;
const defeated = 'Route24CooltrainerM1Text.DefeatedText';
const print = (program: string): ScriptCommand => ({ type: 'printText', program });

/** Text 1 serves a talk, the coordinate trigger, and the post-battle state. */
export function route24RocketText(ctx: TextHandlerContext): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 1 });
  if (ctx.hasFlag('GOT_NUGGET')) return [open, { type: 'clearFlag', flag: 'NUGGET_REWARD_AVAILABLE' },
    print('Route24CooltrainerM1Text.YouCouldBecomeATopLeaderText'), close];
  const meet = meetMusicFor('ROCKET');
  return [open, { type: 'clearFlag', flag: 'NUGGET_REWARD_AVAILABLE' },
    print('Route24CooltrainerM1Text.YouBeatOurContestText'),
    { type: 'giveItem', itemId: 'NUGGET', count: 1,
      failCommands: [print('Route24CooltrainerM1Text.NoRoomText'),
        { type: 'setFlag', flag: 'NUGGET_REWARD_AVAILABLE' }, close,
        ...(ctx.step.x === 10 && ctx.step.y === 15 ? [
          { type: 'clearFlag', flag: 'NUGGET_REWARD_AVAILABLE' } as ScriptCommand,
          { type: 'setMapScript', map: ROUTE_24, state: ROUTE24_PLAYER_MOVING } as ScriptCommand,
          { type: 'pushPlayer', direction: 'down' } as ScriptCommand,
          { type: 'wait', frames: 3 } as ScriptCommand, // Route24PlayerMovingScript's Delay3
          { type: 'setMapScript', map: ROUTE_24, state: 0 } as ScriptCommand,
        ] : [])],
      successCommands: [
        { type: 'setFlag', flag: 'GOT_NUGGET' },
        { type: 'printText', program: 'Route24CooltrainerM1Text.ReceivedNuggetText',
          bindings: { stringBuffer: getItemName('NUGGET') } },
        print('Route24CooltrainerM1Text.JoinTeamRocketText'),
        { type: 'callback', fn: () => { stopMusic(); if (meet) void playMusic(meet); } },
        { type: 'setMapScript', map: ROUTE_24, state: ROUTE24_AFTER_ROCKET }, close,
        { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 5,
          endBattleLabels: { win: defeated, lose: defeated } },
      ] },
  ];
}

/** State 3: the Nugget remains owned on a loss, while a win prints text 1 again. */
export function route24RocketWon(ctx: TextHandlerContext): ScriptCommand[] {
  return [{ type: 'updateSprites' }, { type: 'joyIgnore', mask: 'dpad' },
    { type: 'setFlag', flag: 'BEAT_ROUTE24_ROCKET' },
    { type: 'expand', build: () => route24RocketText(ctx) },
    { type: 'joyIgnore', mask: 'none' }, { type: 'setMapScript', map: ROUTE_24, state: 0 },
    { type: 'overworldLoop', resumeInput: true }];
}

/** Damian does not set wDoNotWait before his first text. */
export function route24DamianText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_CHARMANDER_ON_ROUTE_24')) return displayTextID([print('Route24DamianText4')], { textId: 9 });
  const [open] = displayTextID([], { textId: 9 });
  const close = (outerWait: boolean): ScriptCommand => ({ type: 'displayClose', outerWait });
  return [open, print('Route24DamianText1'), { type: 'yesNoChoice',
    no: [print('Route24DamianText3'), close(true)],
    yes: [{ type: 'givePokemon', species: 0xb0, level: 10, then: ({ carry, addedToParty }) => carry
      ? [...(addedToParty ? [] : [{ type: 'textButtonWait' } as ScriptCommand]),
        print('Route24DamianText2'), { type: 'setFlag', flag: 'GOT_CHARMANDER_ON_ROUTE_24' }, close(false)]
      : [close(true)] }],
  }];
}

registerTextHandler(ROUTE_24, 1, route24RocketText);
registerTextHandler(ROUTE_24, 9, route24DamianText);

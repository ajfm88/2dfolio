// D4 checkpoint-01: scripts/GameCorner.asm, engine/slots/game_corner_slots{,2}.asm,
// and engine/events/hidden_items.asm.
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { playMusic, stopMusic } from '../audio';
import { meetMusicFor } from '../battle/trainer_flow';

export const GAME_CORNER_ROCKET_BATTLE = 1;
export const GAME_CORNER_ROCKET_EXIT = 2;

/** PrintPredefTextID's text: DisplayTextID's own box, no MESSAGE_BOX redraw (hidden coins, slot refusals). */
const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, box: 'keep', ...(bindings ? { bindings } : {}) });
/** A text_asm handler's `call PrintText` (home/window.asm): MESSAGE_BOX redrawn and cleared, UpdateSprites, Delay3. */
const printText = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'new' });

/** GameCornerSelectLuckySlotMachine: cp $07; below 7 becomes 8; then three SRLs. */
export function selectLuckySlotHiddenEventIndex(randomAdd: number): number {
  let value = randomAdd & 0xff;
  if (value < 7) value = 8;
  return value >>> 3;
}

export type SlotMachineAccess = 'broken' | 'wrong-facing' | 'coin-case' | 'no-coins' | 'play';

/** StartSlotMachine's pre-play guards. */
export function slotMachineAccess(ctx: TextHandlerContext, argument?: number): SlotMachineAccess {
  if (argument === 0xfd || argument === 0xfe || argument === 0xff) return 'broken';
  if (ctx.facing !== 'left' && ctx.facing !== 'right') return 'wrong-facing';
  if (!ctx.bag.getCount('COIN_CASE')) return 'coin-case';
  if ((ctx.playerCoins ?? 0) === 0) return 'no-coins';
  return 'play';
}

function gameCornerClerkText(): ScriptCommand[] {
  const [open, close] = displayTextID([]);
  return [open, { type: 'coinBox' }, printText('GameCornerClerkText.DoYouNeedSomeGameCoins'),
    { type: 'yesNoChoice',
      no: [printText('GameCornerClerkText.PleaseComePlaySometime'), close],
      yes: [{ type: 'ifHasItem', itemId: 'COIN_CASE',
        no: [printText('GameCornerClerkText.DontHaveCoinCase'), close],
        yes: [{ type: 'ifCoins', relation: 'atLeast', amount: 9990,
          yes: [printText('GameCornerClerkText.CoinCaseIsFull'), close],
          no: [{ type: 'ifEnoughMoney', amount: 1000,
            no: [printText('GameCornerClerkText.CantAffordTheCoins'), close],
            yes: [{ type: 'subtractMoney', amount: 1000 }, { type: 'addCoins', amount: 50 },
              { type: 'coinBox' }, printText('GameCornerClerkText.ThanksHereAre50Coins'), close],
          }],
        }],
      }],
    }];
}

interface CoinGift {
  flag: string;
  amount: number;
  question: string;
  received: string;
  noCase: string;
  cap: string;
  already: string;
  capCheck: 'atLeast' | 'equal';
  rewardCloseWithoutWait?: boolean;
}

function coinGiftText(ctx: TextHandlerContext, gift: CoinGift): ScriptCommand[] {
  if (ctx.hasFlag(gift.flag)) return displayTextID([printText(gift.already)]);
  const [open, close] = displayTextID([]);
  const rewardClose = gift.rewardCloseWithoutWait ? { ...close, outerWait: false } : close;
  return [open, printText(gift.question),
    { type: 'ifHasItem', itemId: 'COIN_CASE',
      no: [printText(gift.noCase), close],
      yes: [{ type: 'ifCoins', relation: gift.capCheck, amount: 9990,
        yes: [printText(gift.cap), close],
        no: [{ type: 'addCoins', amount: gift.amount }, { type: 'setFlag', flag: gift.flag },
          printText(gift.received), rewardClose],
      }],
    }];
}

function fishingGuru1Text(ctx: TextHandlerContext): ScriptCommand[] {
  return coinGiftText(ctx, {
    flag: 'GOT_10_COINS', amount: 10,
    question: 'GameCornerFishingGuru1Text.WantToPlayText',
    received: 'GameCornerFishingGuru1Text.Received10CoinsText',
    noCase: '_GameCornerOopsForgotCoinCaseText',
    cap: '_GameCornerFishingGuru1DontNeedMyCoinsText',
    already: '_GameCornerFishingGuru1WinsComeAndGoText',
    capCheck: 'atLeast', rewardCloseWithoutWait: true,
  });
}

function middleAgedMan2Text(ctx: TextHandlerContext): ScriptCommand[] {
  return coinGiftText(ctx, {
    flag: 'GOT_20_COINS_2', amount: 20,
    question: 'GameCornerMiddleAgedMan2Text.WantSomeCoinsText',
    received: 'GameCornerMiddleAgedMan2Text.Received20CoinsText',
    noCase: '_GameCornerOopsForgotCoinCaseText',
    cap: 'GameCornerMiddleAgedMan2Text.YouHaveLotsOfCoinsText',
    already: 'GameCornerMiddleAgedMan2Text.INeedMoreCoinsText',
    capCheck: 'atLeast',
  });
}

function fishingGuru2Text(ctx: TextHandlerContext): ScriptCommand[] {
  return coinGiftText(ctx, {
    flag: 'GOT_20_COINS', amount: 20,
    question: 'GameCornerFishingGuru2Text.ThrowingMeOffText',
    received: 'GameCornerFishingGuru2Text.Received20CoinsText',
    noCase: '_GameCornerOopsForgotCoinCaseText',
    cap: 'GameCornerFishingGuru2Text.YouGotYourOwnCoinsText',
    already: 'GameCornerFishingGuru2Text.CloselyWatchTheReelsText',
    capCheck: 'equal',
  });
}

function gymGuideText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([printText(ctx.hasFlag('BEAT_ERIKA')
    ? '_GameCornerGymGuideTheyOfferRarePokemonText'
    : '_GameCornerGymGuideChampInMakingText')]);
}

function gameCornerRocketText(): ScriptCommand[] {
  const [open, close] = displayTextID([], { textId: 11 });
  const music = meetMusicFor('ROCKET');
  return [open, printText('_GameCornerRocketImGuardingThisPosterText'), close,
    { type: 'callback', fn: () => { stopMusic(); if (music) void playMusic(music); } },
    { type: 'setMapScript', map: 'GameCorner', state: GAME_CORNER_ROCKET_BATTLE },
    { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 6,
      endBattleLabels: { win: 'GameCornerRocketText.BattleEndText', lose: 'GameCornerRocketText.BattleEndText' } },
  ];
}

function gameCornerPosterText(): ScriptCommand[] {
  const commands = displayTextID([], { textId: 12, outerWait: false });
  const open = commands[0];
  const close = commands[commands.length - 1];
  if (!open || open.type !== 'displayOpen' || !close || close.type !== 'displayClose') {
    throw new Error('Game Corner poster text needs a DisplayTextID open/close pair');
  }
  return [open, printText('_GameCornerPosterSwitchBehindPosterText'),
    { type: 'sound', name: 'switch', waitForFinish: true },
    { type: 'sound', name: 'go_inside', waitForFinish: true },
    { type: 'setFlag', flag: 'EVENT_FOUND_ROCKET_HIDEOUT' },
    { type: 'redrawBlock', x: 8, y: 2, block: 0x43 },
    close,
  ];
}

/** GameCornerRocketExitScript, after the battle's text has returned. */
export function gameCornerRocketWonScript(mapStepX: number, mapStepY: number): ScriptCommand[] {
  const direct = mapStepY === 6 || mapStepX === 8;
  const path = direct
    ? Array.from({ length: 5 }, () => 'right' as const)
    : ['down', 'right', 'right', 'right', 'up', 'right', 'right', 'right'] as const;
  const [open, close] = displayTextID([], { textId: 13 });
  return [{ type: 'joyIgnore', mask: 'dpad' }, open,
    printText('GameCornerRocketAfterBattleText'), close,
    ...(direct ? [] : [{ type: 'tryPikachuMovement', caller: 'gameCornerRocketExit' } as ScriptCommand]),
    { type: 'moveNpc', npcId: 'rocket', path: [...path], waitForMovement: false },
    { type: 'setMapScript', map: 'GameCorner', state: GAME_CORNER_ROCKET_EXIT },
  ];
}

/** GameCornerPosterText's text_asm owns the PrintText and sound sequence. */
export function gameCornerPosterScript(): ScriptCommand[] { return gameCornerPosterText(); }

export function gameCornerHiddenEventScript(
  scriptId: string,
  ctx?: TextHandlerContext,
  argument?: number,
): ScriptCommand[] | null {
  if (!ctx) return null;
  if (scriptId === 'HIDDEN_COINS') {
    if (ctx.eventIndex === undefined || ctx.eventIndex < 36 || ctx.eventIndex >= 48 || argument === undefined) return null;
    const encodedAmount = argument - 0x3b; // COIN is $3b in constants/item_constants.asm.
    const amount = encodedAmount === 40 ? 20 : encodedAmount; // HiddenCoins routes cp 40 to .bcd20.
    if (![10, 20, 40, 100].includes(encodedAmount)) throw new Error(`invalid Game Corner hidden coin argument $${argument.toString(16)}`);
    const flag = `HIDDEN_COINS_${ctx.eventIndex - 36}`;
    return [
      { type: 'addCoins', amount }, { type: 'setFlag', flag }, { type: 'displayOpen' },
      { type: 'ifCoins', relation: 'equal', amount: 9999,
        yes: [print('DroppedHiddenCoinsText', { coins: amount })],
        no: [print('FoundHiddenCoinsText', { coins: amount })],
      },
      { type: 'displayClose', outerWait: true },
    ];
  }

  if (scriptId === 'START_SLOT_MACHINE') {
    const broken: Record<number, string> = {
      0xfd: '_GameCornerOutOfOrderText',
      0xfe: '_GameCornerOutToLunchText',
      0xff: '_GameCornerSomeonesKeysText',
    };
    const access = slotMachineAccess(ctx, argument);
    const brokenText = argument === undefined ? undefined : broken[argument];
    if (access === 'broken' && brokenText) return displayTextID([print(brokenText)]);
    if (access === 'coin-case') return displayTextID([print('_GameCornerCoinCaseText')]);
    if (access === 'no-coins') return displayTextID([print('_GameCornerNoCoinsText')]);
    if (access === 'wrong-facing') return null;
    const chance = ctx.eventIndex !== undefined
      && ctx.luckySlotHiddenEventIndex === ctx.eventIndex + 1 ? 250 : 253;
    return [
      { type: 'displayOpen', autoBox: false },
      { type: 'printText', program: '_PlaySlotMachineText', box: 'new' },
      { type: 'yesNoChoice',
        no: [],
        yes: [
          { type: 'setSpriteUpdates', enabled: false },
          { type: 'emotionBubble', target: 'player', kind: 'happy' },
          { type: 'slotMachine', chance },
        ],
      },
      { type: 'displayClose', outerWait: true },
    ];
  }
  return null;
}

registerTextHandler('GameCorner', 2, gameCornerClerkText);
registerTextHandler('GameCorner', 5, fishingGuru1Text);
registerTextHandler('GameCorner', 7, gymGuideText);
registerTextHandler('GameCorner', 9, middleAgedMan2Text);
registerTextHandler('GameCorner', 10, fishingGuru2Text);
registerTextHandler('GameCorner', 11, gameCornerRocketText);
registerTextHandler('GameCorner', 12, gameCornerPosterText);

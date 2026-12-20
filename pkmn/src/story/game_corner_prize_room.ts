// CeladonPrizeMenu (engine/events/prize_menu.asm) and its three Game Corner bg events.
import type { ScriptCommand } from '../script/types';
import type { PrizePokemon, PrizeRoomData, PrizeTm } from '../rom/extractors/prize_room';
import { prizeRoomWindowLayout } from '../menus/prize_room';
import { getPrizeRoomData } from './prize_room_data';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextScript } from './text_handlers';

// Every prize-menu text is `call PrintText` / `jp PrintText`: MESSAGE_BOX redrawn and cleared, then Delay3.
const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings'], noDelay = false): ScriptCommand =>
  ({ type: 'printText', program, box: 'new', ...(bindings ? { bindings } : {}), ...(noDelay ? { noDelay: true } : {}) });

function prizeMenu(data: PrizeRoomData, textId: number): PrizeRoomData['windows'][number] {
  const index = textId - 3;
  const window = data.windows[index];
  if (!Number.isInteger(index) || index < 0 || !window) throw new Error(`Prize Room vendor text ID ${textId} is outside 3–5`);
  return window;
}

function buildPurchase(prize: PrizePokemon | PrizeTm): ScriptCommand[] {
  if (prize.kind === 'tm') {
    return [{ type: 'giveItem', itemId: prize.itemId, count: 1,
      failCommands: [print('PrizeRoomBagIsFullText')],
      successCommands: [
        { type: 'subtractCoins', amount: prize.price },
        { type: 'prizeCoinBox', redraw: true },
      ],
    }];
  }
  return [{ type: 'givePokemon', species: prize.id, level: prize.level, then: result => [
    ...(result.addedToParty ? [] : [{ type: 'textButtonWait' as const }]),
    ...(result.carry ? [
      { type: 'subtractCoins' as const, amount: prize.price },
      { type: 'prizeCoinBox' as const, redraw: true },
    ] : []),
  ] }];
}

/** $F7 script_prize_vendor (home/text_script.asm): B and NO THANKS both return without selecting. */
export function gameCornerPrizeVendorText(ctx: TextHandlerContext): ScriptCommand[] {
  const textId = ctx.textId ?? 3;
  const [open, close] = displayTextID([], { textId, outerWait: false });
  if (!ctx.bag.getCount('COIN_CASE')) return [open, print('RequireCoinCaseText'), close];

  const selectedWindow = prizeMenu(getPrizeRoomData(), textId);
  const layout = prizeRoomWindowLayout(selectedWindow.prizes.map(prize => ({ name: prize.name, price: prize.price })));
  return [
    open,
    print('ExchangeCoinsForPrizesText', undefined, true),
    { type: 'prizeCoinBox' },
    { type: 'menuBox', layout, overlay: true },
    print('WhichPrizeText', undefined, true),
    { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 3, topX: 1, topY: 4, rowStep: 2 },
      then: (keys, item) => {
        if (keys.includes('b')) return [];
        const prize = item === 3 ? undefined : selectedWindow.prizes[item];
        if (!prize) return [];
        return [
          print('SoYouWantPrizeText', { nameBuffer: prize.name }, true),
          { type: 'yesNoChoice',
            no: [print('OhFineThenText')],
            yes: [{ type: 'ifCoins', relation: 'atLeast', amount: prize.price,
              no: [print('SorryNeedMoreCoinsText')],
              yes: buildPurchase(prize),
            }],
          },
        ];
      },
    },
    close,
  ];
}

registerTextScript('prizeVendor', gameCornerPrizeVendorText);

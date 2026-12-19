// scripts/CeladonMart3F.asm, scripts/CeladonMartRoof.asm and engine/events/vending_machine.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler, registerTextScript } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings'], noDelay?: boolean): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}), ...(noDelay ? { noDelay } : {}) });

/** CeladonMart3FPrintClerkText (scripts/CeladonMart3F_2.asm): the flag, then one text; the explanation is for later talks. */
export function celadonTm18Text(ctx: TextHandlerContext): ScriptCommand[] {
  const tm = 'TM18';
  if (ctx.hasFlag('GOT_TM18'))
    return displayTextID([print('CeladonMart3FPrintClerkText.TM18ExplanationText')], { textId: 1 });

  return displayTextID([
    print('CeladonMart3FPrintClerkText.TM18PreReceiveText'),
    { type: 'giveItem', itemId: tm,
      successCommands: [
        { type: 'setFlag', flag: 'GOT_TM18' },
        print('CeladonMart3FPrintClerkText.ReceivedTM18Text', { stringBuffer: getItemName(tm) }),
      ],
      failCommands: [print('CeladonMart3FPrintClerkText.TM18NoRoomText')],
    },
  ], { textId: 1 });
}

const GIRL_DRINKS = [
  { drink: 'FRESH_WATER', tm: 'TM13', flag: 'GOT_TM13', yay: 'CeladonMartRoofLittleGirlYayFreshWaterText', received: 'CeladonMartRoofLittleGirlReceivedTM13Text' },
  { drink: 'SODA_POP', tm: 'TM48', flag: 'GOT_TM48', yay: 'CeladonMartRoofLittleGirlYaySodaPopText', received: 'CeladonMartRoofLittleGirlReceivedTM48Text' },
  { drink: 'LEMONADE', tm: 'TM49', flag: 'GOT_TM49', yay: 'CeladonMartRoofLittleGirlYayLemonadeText', received: 'CeladonMartRoofLittleGirlReceivedTM49Text' },
] as const;

/** CeladonMartRoofLittleGirlText: show only drinks in the bag, consume before the TM bag check. */
export function celadonRoofGirlText(ctx: TextHandlerContext): ScriptCommand[] {
  const available = GIRL_DRINKS.filter(row => ctx.bag.getCount(row.drink) > 0);
  if (available.length === 0)
    return displayTextID([print('CeladonMartRoofLittleGirlText.ImThirstyText')], { textId: 2, outerWait: true });

  const listLayout = {
    x: 0, y: 0, width: 14, height: 2 * available.length + 2,
    labels: available.map((row, index) => ({ x: 2, y: 2 + 2 * index, text: getItemName(row.drink) })),
  };

  return displayTextID([
    print('CeladonMartRoofLittleGirlText.GiveHerADrinkText'),
    { type: 'yesNoChoice',
      no: [],
      yes: [
        print('CeladonMartRoofLittleGirlGiveHerWhichDrinkText', undefined, true),
        { type: 'menuBox', layout: listLayout },
        { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: available.length - 1, topX: 1, topY: 2, rowStep: 2 },
          then: (keys, item) => {
            if (keys.includes('b')) return [];
            const selected = available[item];
            if (!selected) return [];
            if (ctx.hasFlag(selected.flag))
              return [print('CeladonMartRoofLittleGirlImNotThirstyText')];

            const tmBinding = { stringBuffer: getItemName(selected.tm) };
            return [
              print(selected.yay),
              { type: 'removeItem', itemId: selected.drink },
              { type: 'giveItem', itemId: selected.tm,
                successCommands: [
                  print(selected.received, tmBinding),
                  { type: 'setFlag', flag: selected.flag },
                ],
                failCommands: [print('CeladonMartRoofLittleGirlNoRoomText')],
              },
            ];
          },
        },
      ],
    },
  ], { textId: 2, outerWait: false });
}

const VENDING_DRINKS = [
  { item: 'FRESH_WATER', price: 200 },
  { item: 'SODA_POP', price: 300 },
  { item: 'LEMONADE', price: 350 },
] as const;
const VENDING_MONEY_CHECK = 200; // engine/events/vending_machine.asm hard-codes hMoney = ¥200 for every choice.

/** VendingMachineMenu (engine/events/vending_machine.asm); TextPointers IDs 3–5 call this script. */
export function vendingMachineText(): ScriptCommand[] {
  const layout = {
    x: 0, y: 3, width: 14, height: 10,
    labels: [
      ...VENDING_DRINKS.map((row, index) => ({ x: 2, y: 5 + 2 * index, text: getItemName(row.item) })),
      { x: 2, y: 11, text: 'CANCEL' },
      ...VENDING_DRINKS.map((row, index) => ({ x: 9, y: 6 + 2 * index, text: `¥${row.price}` })),
    ],
  };
  return displayTextID([
    print('VendingMachineText1'),
    { type: 'moneyBox' },
    { type: 'menuBox', layout, overlay: true },
    { type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 3, topX: 1, topY: 5, rowStep: 2 },
      then: (keys, item) => {
        if (keys.includes('b') || item === 3) return [print('VendingMachineText7')];
        const selected = VENDING_DRINKS[item];
        if (!selected) return [print('VendingMachineText7')];
        return [{ type: 'ifEnoughMoney', amount: VENDING_MONEY_CHECK,
          no: [print('VendingMachineText4')],
          yes: [{ type: 'giveItem', itemId: selected.item,
            failCommands: [print('VendingMachineText6')],
            successCommands: [
              ...Array.from({ length: 60 }, () => [
                { type: 'wait', frames: 2 } as const,
                { type: 'sound', name: 'push_boulder', waitForCurrent: false, waitForFinish: false } as const,
              ]).flat(),
              print('VendingMachineText5', { stringBuffer: getItemName(selected.item) }),
              { type: 'subtractMoney', amount: selected.price, stopAtZero: true },
              { type: 'moneyBox' },
            ],
          }],
        }];
      },
    },
  ], { outerWait: true });
}

/** CeladonMartElevatorText: WhichFloorText, DisplayElevatorFloorMenu and then CloseTextDisplay. */
export function celadonMartElevatorText(): ScriptCommand[] {
  return displayTextID([
    print('_WhichFloorText', undefined, true),
    { type: 'elevatorPanel' },
  ], { textId: 1, outerWait: false });
}

registerTextHandler('CeladonMart3F', 1, celadonTm18Text);
registerTextHandler('CeladonMartElevator', 1, celadonMartElevatorText);
registerTextHandler('CeladonMartRoof', 2, celadonRoofGirlText);
registerTextScript('vendingMachine', () => vendingMachineText());

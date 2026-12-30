// scripts/CopycatsHouse1F.asm and CopycatsHouse2F.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

/** CopycatsHouse1FChanseyText: a bare text_far, so it prints into the box DisplayTextID already opened. */
export function copycatsHouseChanseyText(): ScriptCommand[] {
  return displayTextID([
    { type: 'printText', program: '_CopycatsHouse1FChanseyText', box: 'keep' },
    { type: 'playCry', species: 0x28 },
  ], { textId: 3 });
}

/** CopycatsHouse2FCopycatText. GiveItem runs before RemoveItemByID, even when the doll would free a bag slot. */
export function copycatText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM31'))
    return displayTextID([print('CopycatsHouse2FCopycatText.TM31Explanation2Text')], { textId: 1 });

  const [open, close] = displayTextID([], { textId: 1, outerWait: false });
  const body: ScriptCommand[] = [open, print('CopycatsHouse2FCopycatText.DoYouLikePokemonText')];
  if (!ctx.bag.getCount('POKE_DOLL')) return [...body, close];

  return [
    ...body,
    print('CopycatsHouse2FCopycatText.TM31PreReceiveText'),
    { type: 'giveItem', itemId: 'TM31', count: 1,
      successCommands: [
        print('CopycatsHouse2FCopycatText.ReceivedTM31Text', { stringBuffer: getItemName('TM31') }),
        { type: 'removeItem', itemId: 'POKE_DOLL', count: 1 },
        { type: 'setFlag', flag: 'GOT_TM31' },
      ],
      failCommands: [print('CopycatsHouse2FCopycatText.TM31NoRoomText')],
    },
    close,
  ];
}

/** The PC's second branch cannot be reached from a walkable tile, but its facing check remains live. */
export function copycatsHousePCText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.facing === 'up'
    ? 'CopycatsHouse2FPCText.MySecretsText' : 'CopycatsHouse2FPCText.CantSeeText')], { textId: 7 });
}

registerTextHandler('CopycatsHouse1F', 3, copycatsHouseChanseyText);
registerTextHandler('CopycatsHouse2F', 1, copycatText);
registerTextHandler('CopycatsHouse2F', 7, copycatsHousePCText);

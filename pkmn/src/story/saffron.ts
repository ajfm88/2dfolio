// scripts/SaffronCity.asm, SaffronPidgeyHouse.asm and MrPsychicsHouse.asm (G1 checkpoint-01).
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

function pokemonText(program: string, species: number, textId: number): ScriptCommand[] {
  return displayTextID([
    { type: 'printText', program, box: 'keep' },
    { type: 'playCry', species },
  ], { textId });
}

function mrPsychicText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TM29'))
    return displayTextID([print('MrPsychicsHouseMrPsychicText.TM29ExplanationText')], { textId: 1 });

  return displayTextID([
    print('MrPsychicsHouseMrPsychicText.YouWantedThisText'),
    {
      type: 'giveItem', itemId: 'TM29', count: 1,
      successCommands: [
        print('MrPsychicsHouseMrPsychicText.ReceivedTM29Text', { stringBuffer: getItemName('TM29') }),
        { type: 'setFlag', flag: 'GOT_TM29' },
      ],
      failCommands: [print('MrPsychicsHouseMrPsychicText.TM29NoRoomText')],
    },
  ], { textId: 1 });
}

registerTextHandler('SaffronCity', 12, () => pokemonText('_SaffronCityPidgeotText', 0x97, 12));
registerTextHandler('SaffronPidgeyHouse', 2, () => pokemonText('_SaffronPidgeyHousePidgeyText', 0x24, 2));
registerTextHandler('MrPsychicsHouse', 1, mrPsychicText);

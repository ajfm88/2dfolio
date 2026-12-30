import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';

// scripts/SummerBeachHouse.asm, the branch for a player without a surfing PIKACHU. The other one, with the
// surfing minigame, is J2's (DECISIONS #226).
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const HOUSE = 'SummerBeachHouse';

registerTextHandler(HOUSE, 1, () => displayTextID([
  print('SummerBeachHouseSurfinDudeText.SurfinDudeText4'),
], { textId: 1 }));

registerTextHandler(HOUSE, 2, () => displayTextID([
  { type: 'printText', program: 'SummerBeachHousePikachuText.SummerBeachHousePikachuText', box: 'keep' },
  { type: 'playCry', species: 0x54 },
], { textId: 2 }));

registerTextHandler(HOUSE, 3, () => displayTextID([
  print('SummerBeachHousePoster1Text.SummerBeachHousePoster1Text2'),
], { textId: 3 }));

registerTextHandler(HOUSE, 4, () => displayTextID([
  print('SummerBeachHousePoster2Text.SummerBeachHousePoster2Text2'),
], { textId: 4 }));

registerTextHandler(HOUSE, 5, () => displayTextID([
  print('SummerBeachHousePoster3Text.SummerBeachHousePoster3Text2'),
], { textId: 5 }));

// The text ends in its own text_waitbutton, and the script switches the ordinary wait off.
registerTextHandler(HOUSE, 6, () => displayTextID([
  print('SummerBeachHousePrinterText.SummerBeachHousePrinterText1'),
], { outerWait: false, textId: 6 }));

import { getMonsterNames } from '../battle/data';
import { getFossilMon, setFossilMon } from '../events';
import { getItemName } from '../items';
import type { ScriptCommand } from '../script/types';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });

const FOSSILS = [
  { item: 'DOME_FOSSIL', species: 0x5a },
  { item: 'HELIX_FOSSIL', species: 0x62 },
  { item: 'OLD_AMBER', species: 0xab },
] as const;

/*
 * No text here needs its own button wait. The ones that end in `prompt` wait by themselves; the ones that end in `done`
 * go straight on, to YES/NO for instance; and the display's own closing wait is the last press (TextScriptEnd).
 */

/** CinnabarLabMetronomeRoomScientist1Text (scripts/CinnabarLabMetronomeRoom.asm). */
export function cinnabarLabTM35Text(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('EVENT_GOT_TM35'))
    return displayTextID([print('CinnabarLabMetronomeRoomScientist1Text.TM35ExplanationText')], { textId: 1 });

  return displayTextID([
    print('CinnabarLabMetronomeRoomScientist1Text.Text'),
    { type: 'giveItem', itemId: 'TM35', count: 1,
      successCommands: [
        print('CinnabarLabMetronomeRoomScientist1Text.ReceivedTM35Text', { stringBuffer: getItemName('TM35') }),
        { type: 'setFlag', flag: 'EVENT_GOT_TM35' },
      ],
      failCommands: [print('CinnabarLabMetronomeRoomScientist1Text.TM35NoRoomText')],
    },
  ], { textId: 1 });
}

function speciesName(species: number): string {
  const name = getMonsterNames()[species];
  if (typeof name !== 'string') throw new Error(`Cinnabar Lab fossil species ${species} has no MonsterNames entry`);
  return name;
}

/** GiveFossilToCinnabarLab (engine/events/cinnabar_lab.asm) from `.fossilSelected` on. */
function handOverFossil({ item, species }: typeof FOSSILS[number]): ScriptCommand[] {
  // ASM reloads wFossilItem into wNameBuffer before the revival text, but that text reads only wStringBuffer.
  // Saving the species byte is enough for the visible result, so the save leaves wFossilItem out as note 428 §9.5 directs.
  setFossilMon(species);
  const names = { nameBuffer: getItemName(item), stringBuffer: speciesName(species) };
  return [
    print('GiveFossilToCinnabarLab.ScientistSeesFossilText', names),
    { type: 'yesNoChoice',
      no: [print('GiveFossilToCinnabarLab.ComeAgainText')],
      yes: [
        print('GiveFossilToCinnabarLab.ScientistTakesFossilText', names),
        { type: 'removeItem', itemId: item, count: 1 },
        print('GiveFossilToCinnabarLab.GoForAWalkText'),
        { type: 'setFlag', flag: 'EVENT_GAVE_FOSSIL_TO_LAB' },
        { type: 'setFlag', flag: 'EVENT_LAB_STILL_REVIVING_FOSSIL' },
      ],
    },
  ];
}

/** GiveFossilToCinnabarLab's list: a small box of its own at the top left, always in FossilsList's order. */
function chooseFossil(available: readonly typeof FOSSILS[number][]): ScriptCommand[] {
  return [
    { type: 'menuBox', layout: {
      x: 0, y: 0, width: 15, height: 2 * available.length + 2,
      labels: available.map(({ item }, index) => ({ x: 2, y: 2 + 2 * index, text: getItemName(item) })),
    } },
    { type: 'menuInput',
      menu: { watched: ['a', 'b'], maxItem: available.length - 1, topX: 1, topY: 2, rowStep: 2 },
      then: (keys, index) => keys.includes('b')
        ? [print('GiveFossilToCinnabarLab.ComeAgainText')]
        : handOverFossil(available[index]!),
    },
  ];
}

/** CinnabarLabFossilRoomScientist1Text (scripts/CinnabarLabFossilRoom.asm). */
export function cinnabarLabFossilScientistText(ctx: TextHandlerContext): ScriptCommand[] {
  if (!ctx.hasFlag('EVENT_GAVE_FOSSIL_TO_LAB')) {
    const available = FOSSILS.filter(({ item }) => ctx.bag.getCount(item) > 0);
    return displayTextID([
      print('CinnabarLabFossilRoomScientist1Text.Text'),
      ...(available.length ? chooseFossil(available) : [print('CinnabarLabFossilRoomScientist1Text.NoFossilsText')]),
    ], { textId: 1 });
  }

  if (ctx.hasFlag('EVENT_LAB_STILL_REVIVING_FOSSIL'))
    return displayTextID([print('CinnabarLabFossilRoomScientist1Text.GoForAWalkText')], { textId: 1 });

  const species = getFossilMon();
  const [open] = displayTextID([], { textId: 1 });
  return [open,
    print('CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText', { stringBuffer: speciesName(species) }),
    { type: 'setFlag', flag: 'EVENT_LAB_HANDING_OVER_FOSSIL_MON' },
    { type: 'givePokemon', species, level: 30,
      then: ({ carry, addedToParty }) => [
        ...(carry ? [
          { type: 'clearFlag', flag: 'EVENT_GAVE_FOSSIL_TO_LAB' } as const,
          { type: 'clearFlag', flag: 'EVENT_LAB_STILL_REVIVING_FOSSIL' } as const,
          { type: 'clearFlag', flag: 'EVENT_LAB_HANDING_OVER_FOSSIL_MON' } as const,
        ] : []),
        { type: 'displayClose', outerWait: !addedToParty },
      ],
    },
  ];
}

registerTextHandler('CinnabarLabMetronomeRoom', 1, cinnabarLabTM35Text);
registerTextHandler('CinnabarLabFossilRoom', 1, cinnabarLabFossilScientistText);

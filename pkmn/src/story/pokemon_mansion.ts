// Mansion{1,2,3,4}Script_Switches and the switch texts (scripts/PokemonMansion1F.asm, 2F.asm, 3F.asm, B1F.asm).
// The hidden events are facing-up only (data/events/hidden_events.asm; the row's facing is checked in checkInteraction).
// 1F has its own text program; 2F, 3F and B1F print 2F's, whose refusal is named `.NotPressed` rather than `.NotPressedText`.
import type { ScriptCommand } from '../script/types';
import { displayTextID } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

interface MansionSwitchPrograms { text: string; pressed: string; notPressed: string }
interface MansionSwitch extends MansionSwitchPrograms { textId: number }

const SWITCH_1F: MansionSwitchPrograms = {
  text: 'PokemonMansion1FSwitchText.Text',
  pressed: 'PokemonMansion1FSwitchText.PressedText',
  notPressed: 'PokemonMansion1FSwitchText.NotPressedText',
};
const SWITCH_2F: MansionSwitchPrograms = {
  text: 'PokemonMansion2FSwitchText.Text',
  pressed: 'PokemonMansion2FSwitchText.PressedText',
  notPressed: 'PokemonMansion2FSwitchText.NotPressed',
};

/** The switch's text ID (TEXT_POKEMONMANSION*_SWITCH, constants in the object files) is the sprite index DisplayTextID shows. */
export const MANSION_SWITCHES: ReadonlyMap<string, MansionSwitch> = new Map<string, MansionSwitch>([
  ['MANSION_1F_SWITCH', { textId: 4, ...SWITCH_1F }],
  ['MANSION_2F_SWITCH', { textId: 5, ...SWITCH_2F }],
  ['MANSION_3F_SWITCH', { textId: 6, ...SWITCH_2F }],
  ['MANSION_B1F_SWITCH', { textId: 9, ...SWITCH_2F }],
]);

/**
 * Mansion4Script_Switches' DisplayTextID, the switch text_asm: "A secret switch! Press it?" and YES/NO.
 * YES sets BIT_CUR_MAP_LOADED_1 (the doors are written on the next map-script pass, after the box is gone),
 * prints "Who wouldn't?" (its prompt waits once; the box then closes with no second press), plays go_inside
 * without waiting, flips EVENT_MANSION_SWITCH_ON and closes with no outer wait. NO or B prints the refusal,
 * which waits for a press at the display's close.
 */
export function mansionSwitchScript(scriptId: string, ctx: TextHandlerContext): ScriptCommand[] {
  const sw = MANSION_SWITCHES.get(scriptId);
  if (!sw) throw new Error(`no Pokémon Mansion switch for ${scriptId}`);
  const [open, close] = displayTextID([], { textId: sw.textId });
  const print = (program: string): ScriptCommand => ({ type: 'printText', program, box: 'new' });
  return [open, print(sw.text), { type: 'yesNoChoice',
    yes: [
      { type: 'callback', fn: () => ctx.onMapLoaded1?.() },
      print(sw.pressed),
      { type: 'sound', name: 'go_inside', waitForFinish: false },
      // CheckAndSetEvent / ResetEventReuseHL: flip whatever the event is when the press lands.
      { type: 'expand', build: () => [ctx.hasFlag('EVENT_MANSION_SWITCH_ON')
        ? { type: 'clearFlag', flag: 'EVENT_MANSION_SWITCH_ON' } as const
        : { type: 'setFlag', flag: 'EVENT_MANSION_SWITCH_ON' } as const] },
      { type: 'displayClose', outerWait: false },
    ],
    no: [print(sw.notPressed), close],
  }];
}

// scripts/PokemonFanClub.asm: map script, text_asm handlers, and the printer-free photo choice.
import type { ScriptCommand } from '../script/types';
import { clearFlag, getMapScript, isPikachuMapScriptActive, setFlag, setPikachuMapScriptActive } from '../events';
import { disablePikachuFollowing } from '../pikachu/pikachu_following';
import { getItemName } from '../items';
import { overworldRandom } from '../overworld/overworld_random';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID, registerTextHandler } from './text_handlers';

export const POKEMON_FAN_CLUB = 'PokemonFanClub';
export const POKEMON_FAN_CLUB_DEFAULT = 0;
export const POKEMON_FAN_CLUB_PLAYER_MOVING = 1;
/** The assembler's `10 percent` macro evaluates to floor(10 * $ff / 100) = 25. */
export const POKEMON_FAN_CLUB_RANDOM_THRESHOLD = 25;

const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const display = (body: ScriptCommand[], textId: number): ScriptCommand[] => [
  ...displayTextID(body, { textId }),
];

export interface PokemonFanClubMapScriptContext {
  starterSpawned: boolean;
  starterHasStatus: boolean;
  /** Tests only: stands in for script 1's Random. Production leaves it out and the script calls Random itself. */
  randomAdd?: number;
}

/** PokemonFanClub_Script0/1 and PokemonFanClubPikachuRunsToClefairyScript. */
export function pokemonFanClubMapScript(ctx: PokemonFanClubMapScriptContext): ScriptCommand[] | null {
  if (isPikachuMapScriptActive()) return null;
  const state = getMapScript(POKEMON_FAN_CLUB);
  if (state !== POKEMON_FAN_CLUB_DEFAULT && state !== POKEMON_FAN_CLUB_PLAYER_MOVING)
    throw new Error(`PokemonFanClub script ${state}`);

  // Script1's .maybe_run_to_clefairy: Random runs only here, after the bit-7 check. Carry enters as 0
  // (EnableAutoTextBoxDrawing's `xor a`); the roll compares hRandomAdd, which Random returns.
  const rollPasses = state === POKEMON_FAN_CLUB_DEFAULT ||
    (ctx.randomAdd ?? overworldRandom(0)) < POKEMON_FAN_CLUB_RANDOM_THRESHOLD;
  if (!rollPasses || !ctx.starterSpawned || ctx.starterHasStatus) {
    setPikachuMapScriptActive(true);
    return null;
  }

  return [
    { type: 'setMapScript', map: POKEMON_FAN_CLUB, state: POKEMON_FAN_CLUB_PLAYER_MOVING },
    { type: 'stopPlayer' },
    { type: 'updateSprites', fontLoaded: false }, { type: 'updateSprites', fontLoaded: false },
    { type: 'emotionBubble', target: 'pikachu', kind: 'exclamation' },
    { type: 'applyPikachuMovement', program: 'pokemonFanClubPikachuRunsToClefairy' },
    { type: 'restNpc', npcId: 'clefairy', facing: 'down' },
    { type: 'pikachuEmotion' },
    { type: 'callback', fn: disablePikachuFollowing },
    { type: 'callback', fn: () => setPikachuMapScriptActive(true) },
  ];
}

/** The two fan flags intentionally cross-wire to the other Pokémon's boast. */
export function pokemonFanClubClefairyFanText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER'))
    return display([print('PokemonFanClubClefairyFanText.yellowtext')], 1);
  if (ctx.hasFlag('PIKACHU_FAN_BOAST')) {
    clearFlag('PIKACHU_FAN_BOAST');
    return display([print('PokemonFanClubClefairyFanText.bettertext')], 1);
  }
  setFlag('SEEL_FAN_BOAST');
  return display([print('PokemonFanClubClefairyFanText.normaltext')], 1);
}

export function pokemonFanClubSeelFanText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER'))
    return display([print('PokemonFanClubSeelFanText.yellowtext')], 2);
  if (ctx.hasFlag('SEEL_FAN_BOAST')) {
    clearFlag('SEEL_FAN_BOAST');
    return display([print('PokemonFanClubSeelFanText.bettertext')], 2);
  }
  setFlag('PIKACHU_FAN_BOAST');
  return display([print('PokemonFanClubSeelFanText.normaltext')], 2);
}

const CLEFAIRY = 0x04; // constants/pokemon_constants.asm
const SEEL = 0x3a;
export function pokemonFanClubClefairyText(): ScriptCommand[] {
  return display([print('PokemonFanClubClefairyText.Text'), { type: 'playCry', species: CLEFAIRY }], 3);
}
export function pokemonFanClubSeelText(): ScriptCommand[] {
  return display([print('PokemonFanClubSeelText.Text'), { type: 'playCry', species: SEEL }], 4);
}

function photoOffer(ctx: TextHandlerContext): ScriptCommand[] {
  return display([
    print('PokemonFanClubChairmanText.PrintText1'),
    { type: 'yesNoChoice',
      no: [{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.PrintText2')],
      yes: [
        { type: 'saveTradeScreen' },
        { type: 'fieldPartyChoice', party: ctx.party, then: (slot: number | null) => slot === null
          ? [{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.PrintText2')]
          // .print ends through .gbpals_print_text too: LoadGBPal, then PrintText4 (no printer, so B-cancel).
          : [{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.PrintText4')] },
      ],
    },
  ], 5);
}

/** PokemonFanClubChairmanText: the source sets GOT_BIKE_VOUCHER after BikeVoucherText. */
export function pokemonFanClubChairmanText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER')) return photoOffer(ctx);
  if (ctx.hasFlag('GOT_BIKE_VOUCHER'))
    return display([{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.FinalText')], 5);

  return display([
    print('PokemonFanClubChairmanText.IntroText'),
    { type: 'yesNoChoice',
      no: [{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.NoStoryText')],
      yes: [
        print('PokemonFanClubChairmanText.StoryText'),
        { type: 'giveItem', itemId: 'BIKE_VOUCHER', count: 1,
          // GiveItem leaves the item's name in wStringBuffer for "<PLAYER> received a @ text_ram wStringBuffer".
          successCommands: [{ type: 'printText', program: 'PokemonFanClubChairmanText.BikeVoucherText',
              bindings: { stringBuffer: getItemName('BIKE_VOUCHER') } },
            { type: 'setFlag', flag: 'GOT_BIKE_VOUCHER' }],
          failCommands: [{ type: 'loadGBPal' }, print('PokemonFanClubChairmanText.BagFullText')],
        },
      ],
    },
  ], 5);
}

registerTextHandler(POKEMON_FAN_CLUB, 1, pokemonFanClubClefairyFanText);
registerTextHandler(POKEMON_FAN_CLUB, 2, pokemonFanClubSeelFanText);
registerTextHandler(POKEMON_FAN_CLUB, 3, pokemonFanClubClefairyText);
registerTextHandler(POKEMON_FAN_CLUB, 4, pokemonFanClubSeelText);
registerTextHandler(POKEMON_FAN_CLUB, 5, pokemonFanClubChairmanText);


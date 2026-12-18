// scripts/CeladonMansion*.asm (D3 checkpoint-03).
import type { ScriptCommand } from '../script/types';
import { getPikachuHappiness } from '../pikachu/pikachu_happiness';
import { isFieldStatusStarter } from '../pokemon_storage';
import { TOGGLE } from '../overworld/toggleable_objects';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';

const print = (program: string): ScriptCommand => ({ type: 'printText', program });

const HAPPINESS_TEXTS = [
  { below: 51, text: 'CeladonMansion1Text7' },
  { below: 101, text: 'CeladonMansion1Text8' },
  { below: 131, text: 'CeladonMansion1Text9' },
  { below: 161, text: 'CeladonMansion1Text10' },
  { below: 201, text: 'CeladonMansion1Text11' },
  { below: 256, text: 'CeladonMansion1Text12' },
] as const;

function happinessText(happiness: number): string {
  return HAPPINESS_TEXTS.find(row => happiness < row.below)!.text;
}

/** CeladonMansion1FGrannyText: Text2 always runs; the living player-owned starter gates the prompt and outer wait.
 *  The caller checks happiness after that handler even if the starter is fainted or boxed. */
export function celadonMansionGrannyText(ctx: TextHandlerContext): ScriptCommand[] {
  const hasLivingStarter = ctx.party.some(mon => isFieldStatusStarter(mon) && mon.currentHp > 0);
  const happiness = getPikachuHappiness();
  const [open, close] = displayTextID([], { textId: 2, outerWait: hasLivingStarter });
  return [
    open,
    print('CeladonMansion1Text2'),
    ...(hasLivingStarter ? [print('CeladonMansion1Text6'), print(happinessText(happiness))] : []),
    ...(happiness >= 251 ? [{ type: 'wait', frames: 50 } as const, { type: 'playPikachuClip', number: 23 } as const] : []),
    close,
  ];
}

function mansionPokemonCry(program: string, species: number, textId: number): ScriptCommand[] {
  return displayTextID([
    { type: 'printText', program, box: 'keep' },
    { type: 'playCry', species },
  ], { textId });
}

function mansion3FProgrammer(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.ownedCount >= 150
    ? 'CeladonMansion3FProgrammerText2' : 'CeladonMansion3FProgrammerText1')], { textId: 1 });
}

function mansion3FGraphicArtist(): ScriptCommand[] {
  // The completed-Dex diploma flow is a J2 item; keep the first text as scoped here.
  return displayTextID([print('CeladonMansion3FGraphicArtistText.Text1')], { textId: 2 });
}

function mansion3FWriter(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(ctx.ownedCount >= 150
    ? 'CeladonMansion3FWriterText.Text2' : 'CeladonMansion3FWriterText.Text1')], { textId: 3 });
}

function mansion3FGameDesigner(): ScriptCommand[] {
  // The completed-Dex diploma flow is a J2 item; keep the ordinary development-room text.
  return displayTextID([print('CeladonMansion3FGameDesignerText.Text')], { textId: 4 });
}

registerTextHandler('CeladonMansion1F', 1, () => mansionPokemonCry('CeladonMansion1FMeowthText', 0x4d, 1));
registerTextHandler('CeladonMansion1F', 2, celadonMansionGrannyText);
registerTextHandler('CeladonMansion1F', 3, () => mansionPokemonCry('CeladonMansion1FClefairyText', 0x04, 3));
registerTextHandler('CeladonMansion1F', 4, () => mansionPokemonCry('CeladonMansion1FNidoranFText', 0x0f, 4));
registerTextHandler('CeladonMansion3F', 1, mansion3FProgrammer);
registerTextHandler('CeladonMansion3F', 2, mansion3FGraphicArtist);
registerTextHandler('CeladonMansion3F', 3, mansion3FWriter);
registerTextHandler('CeladonMansion3F', 4, mansion3FGameDesigner);
registerTextHandler('CeladonMansion3F', 5, () => displayTextID([print('CeladonMansion3FPrintGameProgramPCText.text')], { textId: 5 }));
registerTextHandler('CeladonMansion3F', 6, () => displayTextID([print('CeladonMansion3FPrintPlayingGamePCText.text')], { textId: 6 }));
registerTextHandler('CeladonMansion3F', 7, () => displayTextID([print('CeladonMansion3FPrintGameScriptPCText.text')], { textId: 7 }));
registerTextHandler('CeladonMansion3F', 8, () => displayTextID([print('CeladonMansion3FPrintDevRoomSignText.text')], { textId: 8 }));

/** The Eevee object uses internal species id $66, then hides on GivePokemon carry only. */
export function celadonMansionEeveeText(): ScriptCommand[] {
  const [open] = displayTextID([], { textId: 2 });
  return [open, {
    type: 'givePokemon', species: 0x66, level: 25,
    then: ({ carry, addedToParty }) => [
      ...(carry ? [{ type: 'hideObject', toggle: TOGGLE.CELADON_MANSION_EEVEE_GIFT } as ScriptCommand] : []),
      { type: 'displayClose', outerWait: !addedToParty },
    ],
  }];
}

registerTextHandler('CeladonMansionRoofHouse', 2, celadonMansionEeveeText);

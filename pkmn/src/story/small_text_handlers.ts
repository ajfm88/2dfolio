// scripts/RedsHouse1F_2.asm, BluesHouse.asm, Route1_2.asm, ViridianCity_2.asm.
import type { ScriptCommand } from '../script/types';
import { getItemName } from '../items';
import { displayTextID, registerTextHandler } from './text_handlers';
import type { TextHandlerContext } from './text_handlers';
import { potionSampleScript } from '../overworld/item_pickup';
import { buildSleepingOldManScript, buildOldMan1Script, buildOldMan2Script } from './viridian_city';
import { shouldPikachuFollow } from '../pikachu/pikachu_follower';
import { getPikachuHappiness } from '../pikachu/pikachu_happiness';
import { tradeDialogue } from './trade_dialogue';
import { TOGGLE } from '../overworld/toggleable_objects';
import { currentOverworldRandom } from '../overworld/overworld_random';
import { setCurrentMenuItem, setListScrollOffset } from '../list_state';
import { nameRaterText } from './name_rater';
import { daycareGentlemanText } from './daycare';
import './route11_gate';
import './route18_gate';

const print = (program: string, bindings?: Extract<ScriptCommand, { type: 'printText' }>['bindings']): ScriptCommand =>
  ({ type: 'printText', program, ...(bindings ? { bindings } : {}) });
const monText = (program: string, species: number, box: 'new' | 'keep' = 'new') => () =>
  displayTextID([{ type: 'printText', program, box }, { type: 'playCry', species }]);
registerTextHandler('PewterNidoranHouse', 1, monText('_PewterNidoranHouseNidoranText', 0x03, 'keep'));
registerTextHandler('ViridianNicknameHouse', 3, monText('ViridianNicknameHouseSpearowText.Text', 0x05));
registerTextHandler('ViridianPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('PewterPokecenter', 6, monText('NurseChanseyText', 0x28));
registerTextHandler('MtMoonPokecenter', 7, monText('NurseChanseyText', 0x28));
registerTextHandler('CeruleanPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('VermilionPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('RockTunnelPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('LavenderPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('CeladonPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('FuchsiaPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('CinnabarPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('SaffronPokecenter', 5, monText('NurseChanseyText', 0x28));
registerTextHandler('IndigoPlateauLobby', 6, monText('NurseChanseyText', 0x28));
registerTextHandler('MrFujisHouse', 1, ctx => displayTextID([print(
  `MrFujisHouseSuperNerdText.${ctx.hasFlag('RESCUED_MR_FUJI') ? 'MrFujiHadBeenPrayingText' : 'MrFujiIsntHereText'}`)]));
registerTextHandler('MrFujisHouse', 2, ctx => displayTextID([print(
  `MrFujisHouseLittleGirlText.${ctx.hasFlag('RESCUED_MR_FUJI') ? 'PokemonAreNiceToHugText' : 'ThisIsMrFujisHouseText'}`)]));
registerTextHandler('MrFujisHouse', 3, monText('_MrFujisHousePsyduckText', 0x2f, 'keep'));
registerTextHandler('MrFujisHouse', 4, monText('_MrFujisHouseNidorinoText', 0xa7, 'keep'));
registerTextHandler('MrFujisHouse', 5, mrFujiPokeFluteText);
registerTextHandler('MrFujisHouse', 6, () => displayTextID([print('MrFujisHouseMrFujiPokedexText')]));
registerTextHandler('LavenderMart', 3, ctx => displayTextID([print(
  `LavenderMartCooltrainerMText.${ctx.hasFlag('RESCUED_MR_FUJI') ? 'NuggetText' : 'ReviveText'}`)]));
registerTextHandler('LavenderCuboneHouse', 1, monText('_LavenderCuboneHouseCuboneText', 0x11, 'keep'));
registerTextHandler('LavenderCuboneHouse', 2, ctx => displayTextID([print(
  `LavenderCuboneHouseBrunetteGirlText.${ctx.hasFlag('RESCUED_MR_FUJI') ? 'TheGhostIsGoneText' : 'PoorCubonesMotherText'}`)]));
registerTextHandler('NameRatersHouse', 1, nameRaterText);
registerTextHandler('SSAnne1FRooms', 8, monText('_SSAnne1FRoomsWigglytuffText', 0x65, 'keep'));
registerTextHandler('SSAnne2FRooms', 5, () => displayTextID([
  print('_SSAnne2FRoomsGentleman3Text'),
  { type: 'displayHide' },
  { type: 'displayPokedex', species: 0x84 }, // SNORLAX; DisplayPokedex sets its seen flag after returning.
]));
registerTextHandler('SSAnneB1FRooms', 8, monText('_SSAnneB1FRoomsMachokeText', 0x29, 'keep'));
/** The two Cerulean handlers read hRandomAdd; neither calls Random. */
export function ceruleanCooltrainerF1Text(): ScriptCommand[] {
  const value = currentOverworldRandom().hRandomAdd;
  const line = value >= 180 ? 'ElectrodeUseSonicboomText'
    : value >= 100 ? 'ElectrodePunchText' : 'ElectrodeWithdrawText';
  return displayTextID([print(`CeruleanCityCooltrainerF1Text.${line}`)]);
}
export function ceruleanElectrodeText(): ScriptCommand[] {
  const value = currentOverworldRandom().hRandomAdd;
  const line = value >= 180 ? 'TookASnoozeText' : value >= 120 ? 'IsLoafingAroundText'
    : value >= 60 ? 'TurnedAwayText' : 'IgnoredOrdersText';
  return displayTextID([print(`CeruleanCityElectrodeText.${line}`)]);
}
registerTextHandler('CeruleanCity', 7, ceruleanCooltrainerF1Text);
registerTextHandler('CeruleanCity', 8, ceruleanElectrodeText);
registerTextHandler('CeruleanTrashedHouse', 1, ctx => displayTextID([
  print(`CeruleanTrashedHouseFishingGuruText.${ctx.bag.getCount('TM28') > 0 ? 'WhatsLostIsLostText' : 'TheyStoleATMText'}`),
]));
registerTextHandler('CeruleanBadgeHouse', 1, () => {
  setCurrentMenuItem(0);
  setListScrollOffset(0);
  return displayTextID([
    print('CeruleanBadgeHouseMiddleAgedManText.Text'),
    print('CeruleanBadgeHouseMiddleAgedManText.WhichBadgeText'),
    { type: 'badgeList' },
  ]);
});
export function momText(ctx: TextHandlerContext): ScriptCommand[] {
  if (!ctx.hasFlag('GOT_STARTER')) return displayTextID([print('RedsHouse1FPrintMomText.WakeUpText')]);
  return displayTextID([print('RedsHouse1FMomYouShouldRestText'), { type: 'fadeOut' },
    { type: 'healParty' },
    { type: 'healJingle' }, { type: 'fadeIn' }, print('RedsHouse1FMomLookingGreatText')]);
}
export function tvText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(`RedsHouse1FPrintTVText.${ctx.facing === 'up' ? 'StandByMeMovieText' : 'WrongSideText'}`)]);
}
export function daisyText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('GOT_TOWN_MAP')) return displayTextID([print('BluesHouseDaisyUseMapText')]);
  if (!ctx.hasFlag('GOT_POKEDEX')) return displayTextID([print('BluesHouseDaisyRivalAtLabText')]);
  return displayTextID([print('BluesHouseDaisyOfferMapText'), { type: 'giveItem', itemId: 'TOWN_MAP',
    successCommands: [{ type: 'hideObject', toggle: TOGGLE.TOWN_MAP },
      { type: 'printText', program: 'GotMapText', bindings: { stringBuffer: getItemName('TOWN_MAP') } },
      { type: 'setFlag', flag: 'GOT_TOWN_MAP' }],
    failCommands: [print('BluesHouseDaisyBagFullText')] }]);
}

/** MrFujisHouseMrFujiText: GiveItem succeeds before its two-part text, and the event follows the explanation. */
export function mrFujiPokeFluteText(ctx: TextHandlerContext): ScriptCommand[] {
  if (ctx.hasFlag('EVENT_GOT_POKE_FLUTE'))
    return displayTextID([print('MrFujisHouseMrFujiText.HasMyFluteHelpedYouText')], { textId: 5 });

  return displayTextID([
    print('MrFujisHouseMrFujiText.IThinkThisMayHelpYourQuestText'),
    { type: 'giveItem', itemId: 'POKE_FLUTE', count: 1,
      successCommands: [
        // One PrintText (MrFujisHouse.asm:96-101): the received line stays up through
        // sound_get_key_item and the explanation's opening <PARA> button.
        print('MrFujisHouseMrFujiText.ReceivedPokeFluteText', { stringBuffer: getItemName('POKE_FLUTE') }),
        { type: 'setFlag', flag: 'EVENT_GOT_POKE_FLUTE' },
      ],
      failCommands: [print('MrFujisHouseMrFujiText.PokeFluteNoRoomText')],
    },
  ], { textId: 5 });
}

export function gamblerText(ctx: TextHandlerContext): ScriptCommand[] {
  // cp ~EARTHBADGE is exactly $7f, not an "at least seven" condition.
  const seven = Array.from({ length: 8 }, (_, i) => ctx.hasFlag(`BADGE_${i + 1}`)).every((got, i) => got === (i < 7));
  return displayTextID([print(`ViridianCityPrintGambler1Text.${seven || ctx.hasFlag('BEAT_VIRIDIAN_GYM_GIOVANNI')
    ? 'GymLeaderReturnedText' : 'GymAlwaysClosedText'}`)]);
}
export function caterpillarText(): ScriptCommand[] {
  return displayTextID([print('ViridianCityPrintYoungster2Text.YouWantToKnowAboutText'),
    { type: 'yesNoChoice', yes: [print('ViridianCityPrintYoungster2Text.CaterpieAndWeedleDescriptionText')],
      no: [print('ViridianCityPrintYoungster2Text.OkThenText')] }]);
}
/** PewterCitySuperNerd2Text: cp $0 after YesNoChoice, so YES (item 0) is the "That's right!" branch. */
export function pewterSuperNerdText(): ScriptCommand[] {
  return displayTextID([print('PewterCitySuperNerd2Text.DoYouKnowWhatImDoingText'),
    { type: 'yesNoChoice', yes: [print('PewterCitySuperNerd2Text.ThatsRightText')],
      no: [print('PewterCitySuperNerd2Text.ImSprayingRepelText')] }]);
}
/** LavenderTownLittleGirlText: YesNoChoice stores YES as item 0; the cartridge's NO branch has two text paragraphs. */
export function lavenderTownLittleGirlText(): ScriptCommand[] {
  return displayTextID([print('_LavenderTownLittleGirlDoYouBelieveInGhostsText'),
    { type: 'yesNoChoice',
      yes: [print('_LavenderTownLittleGirlSoThereAreBelieversText')],
      no: [print('_LavenderTownLittleGirlHaHaGuessNotText')] }]);
}
/** Museum2FHikerText: BIT_PIKACHU_SPAWN_STARTER (the starter alive in the party; refreshed every overworld pass), then cp 101. */
export function museum2FHikerText(ctx: TextHandlerContext): ScriptCommand[] {
  const line = !shouldPikachuFollow(ctx.party) ? 1 : getPikachuHappiness() < 101 ? 2 : 3;
  return displayTextID([print(`Museum2FHikerText${line}`)]);
}
export function girlText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([print(`ViridianCityPrintGirlText.${ctx.hasFlag('GOT_POKEDEX') ? 'WhenIGoShopText' : 'HasntHadHisCoffeeYetText'}`)]);
}

registerTextHandler('Route2TradeHouse', 2, ctx => tradeDialogue(1, ctx.party));
registerTextHandler('Daycare', 1, daycareGentlemanText);
// C1 checkpoint-01: the little girl's RICKY trade (trades.asm, index 9). Its source handler ends with a bare text_end.
registerTextHandler('UndergroundPathRoute5', 1, ctx => tradeDialogue(9, ctx.party));
registerTextHandler('CinnabarLabTradeRoom', 2, ctx => tradeDialogue(7, ctx.party));
registerTextHandler('CinnabarLabTradeRoom', 3, ctx => tradeDialogue(8, ctx.party));
registerTextHandler('CinnabarLabFossilRoom', 2, ctx => tradeDialogue(3, ctx.party));
registerTextHandler('RedsHouse1F', 1, momText);
registerTextHandler('RedsHouse1F', 2, tvText);
registerTextHandler('BluesHouse', 1, daisyText);
registerTextHandler('Route1', 1, ctx => potionSampleScript(ctx.hasFlag('GOT_POTION_SAMPLE')));
registerTextHandler('ViridianCity', 2, gamblerText);
registerTextHandler('ViridianCity', 3, caterpillarText);
registerTextHandler('ViridianCity', 4, girlText);
registerTextHandler('PewterCity', 4, pewterSuperNerdText);
registerTextHandler('LavenderTown', 1, lavenderTownLittleGirlText);
registerTextHandler('Museum2F', 5, museum2FHikerText);
registerTextHandler('ViridianCity', 5, () => buildSleepingOldManScript());
registerTextHandler('ViridianCity', 7, buildOldMan1Script);
registerTextHandler('ViridianCity', 8, ctx => ctx.hasFlag('COMPLETED_CATCH_TRAINING')
  ? displayTextID([print('ViridianCityOldMan2Text.LosingMyTouchText')]) : buildOldMan2Script(false, ctx.step));

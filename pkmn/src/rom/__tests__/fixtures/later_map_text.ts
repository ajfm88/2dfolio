// Map text added after the frozen text baselines (A5b and the later map checkpoints). Those tests
// prove their own checkpoint's additions and that nothing else changed; later maps' programs and TextPointers tables
// are listed here once, each with its slice, so the old proofs keep their scope. Every label is checked against
// pret's symbols in battle_text_data.test.ts.

/** V3 checkpoint-01 (notes/88-v3-plan.md §7): Museum 1F, Museum 2F and Pewter Gym. */
import { TEXT_PROGRAM_SYMBOLS } from '../../text_program_symbols';

export const LATER_MAP_PROGRAMS: readonly string[] = [
  // E2 checkpoint-03: the Daycare gentleman's far wrapper and 15 text programs.
  'DaycareGentlemanAllRightThenText', '_DaycareGentlemanIntroText', '_DaycareGentlemanWhichMonText',
  '_DaycareGentlemanWillLookAfterMonText', '_DaycareGentlemanComeSeeMeInAWhileText',
  '_DaycareGentlemanMonHasGrownText', '_DaycareGentlemanOweMoneyText', '_DaycareGentlemanGotMonBackText',
  '_DaycareGentlemanMonNeedsMoreTimeText', '_DaycareGentlemanAllRightThenText',
  '_DaycareGentlemanComeAgainText', '_DaycareGentlemanNoRoomForMonText', '_DaycareGentlemanOnlyHaveOneMonText',
  '_DaycareGentlemanCantAcceptMonWithHMText', '_DaycareGentlemanHeresYourMonText',
  '_DaycareGentlemanNotEnoughMoneyText',
  // C1 checkpoint-01: Route 5's and the Underground Path's signs, and the Saffron gate guard's three talks with their children.
  'Route5UndergroundPathSignText', '_Route5UndergroundPathSignText',
  'SaffronGateGuardGeeImThirstyText', '_SaffronGateGuardGeeImThirstyText', '_SaffronGateGuardImParchedText',
  'SaffronGateGuardGiveDrinkText', 'SaffronGateGuardThanksForTheDrinkText', '_SaffronGateGuardThanksForTheDrinkText',
  '_SaffronGateGuardYouCanGoOnThroughText',
  // C1 checkpoint-02: Route 6's sign, its six trainers' three texts each (Route6Gate's talks are the Saffron guard's, above),
  // and the Underground Path girl. Each root and its far child.
  'Route6UndergroundPathSignText', '_Route6UndergroundPathSignText',
  ...['CooltrainerM1', 'CooltrainerF1', 'Youngster1', 'CooltrainerM2', 'CooltrainerF2', 'Youngster2'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(text => [`Route6${who}${text}`, `_Route6${who}${text}`])),
  'UndergroundPathRoute6GirlText', '_UndergroundPathRoute6GirlText',
  // Note 249 (Pallet's south edge): Route 21's nine trainers, three texts each (each root and its far child).
  ...['Fisher1', 'Fisher2', 'Swimmer1', 'Swimmer2', 'Swimmer3', 'Swimmer4', 'Swimmer5', 'Fisher3', 'Fisher4'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(text => [`Route21${who}${text}`, `_Route21${who}${text}`])),
  // H1 checkpoint-01: every Route19, Route20 and SummerBeachHouse symbol root and far child.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:Route19|Route20|SummerBeachHouse)/.test(label)).map(([label]) => label),
  // H2 checkpoint-01: the island and its two buildings; checkpoint-02: the Lab, its rooms and fossil routine; checkpoint-03a: the Mansion's roots and far children; checkpoint-04: the Gym and its quiz.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:CinnabarIsland|CinnabarPokecenter|CinnabarMart|CinnabarLab|GiveFossilToCinnabarLab|PokemonMansion|CinnabarGym|CinnabarQuiz|ViridianGym)/.test(label)).map(([label]) => label),
  // I1 checkpoint-03: Route 22 Gate, Route 23 and Plateau HQ; the statue labels predate this slice.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:Route22Gate|Route23|IndigoPlateauHQ)/.test(label)).map(([label]) => label),
  // I1 checkpoint-04a: Victory Road's 34 trainer texts, each root and far child (the items use PickUpItemText, the boulders BoulderText).
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?VictoryRoad[123]F.*BattleText$/.test(label)).map(([label]) => label),
  // I2 checkpoint-01: lobby and Elite Four map text; roots and far children are taken from the symbol table.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:IndigoPlateauLobby|LoreleisRoom|BrunosRoom|AgathasRoom|Bruno|Agatha)/.test(label)).map(([label]) => label),
  // I2 checkpoint-02: Lance's room and the Champion's room (their texts, the two rival texts they share, and each root and far child).
  'ChampionsRoomOakComeWithMeText', '_ChampionsRoomOakComeWithMeText',
  'ChampionsRoomOakCongratulatesPlayerText.Text', '_ChampionsRoomOakCongratulatesPlayerText',
  'ChampionsRoomOakDisappointedWithRivalText', '_ChampionsRoomOakDisappointedWithRivalText',
  'ChampionsRoomOakText', '_ChampionsRoomOakText',
  'ChampionsRoomRivalAfterBattleText', '_ChampionsRoomRivalAfterBattleText',
  'ChampionsRoomRivalText.IntroText', '_ChampionsRoomRivalIntroText',
  'LancesRoomLanceAfterBattleText', '_LancesRoomLanceAfterBattleText',
  'LancesRoomLanceBeforeBattleText', '_LancesRoomLanceBeforeBattleText',
  'LancesRoomLanceEndBattleText', '_LancesRoomLanceEndBattleText',
  'RivalDefeatedText', '_RivalDefeatedText',
  'RivalVictoryText', '_RivalVictoryText',
  // H1 checkpoint-02a: B4F's ARTICUNO battle text and its two signs, each root and far child. The floors' boulder texts are BOULDER_TEXT_PROGRAMS.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?SeafoamIslandsB4F/.test(label)).map(([label]) => label),
  // C1 checkpoint-03: Vermilion City's Beauty, Gamblers, Sailors and Machop texts (text_far roots and their children), the
  // five farcall signs' printers' `.text` roots, Officer Jenny's five texts, the Pokecenter's fishing guru, sailor and bench guy,
  // and the Mart's two plain NPCs. Each root and its far child.
  'VermilionCityBeautyText', '_VermilionCityBeautyText', 'VermilionCityGambler1Text.DidYouSeeText',
  '_VermilionCityGambler1DidYouSeeText', 'VermilionCityGambler1Text.SSAnneDepartedText',
  '_VermilionCityGambler1SSAnneDepartedText', 'VermilionCitySailor1Text.WelcomeToSSAnneText',
  '_VermilionCitySailor1WelcomeToSSAnneText', 'VermilionCitySailor1Text.DoYouHaveATicketText',
  '_VermilionCitySailor1DoYouHaveATicketText', 'VermilionCitySailor1Text.FlashedTicketText',
  '_VermilionCitySailor1FlashedTicketText', 'VermilionCitySailor1Text.YouNeedATicketText',
  '_VermilionCitySailor1YouNeedATicketText', 'VermilionCitySailor1Text.ShipSetSailText',
  '_VermilionCitySailor1ShipSetSailText', 'VermilionCityGambler2Text', '_VermilionCityGambler2Text',
  'VermilionCityMachopText', '_VermilionCityMachopText', 'VermilionCityMachopText.StompingTheLandFlatText',
  '_VermilionCityMachopStompingTheLandFlatText', 'VermilionCitySailor2Text', '_VermilionCitySailor2Text',
  'VermilionCityPrintSignText.text', '_VermilionCitySignText', 'VermilionCityPrintNoticeSignText.text',
  '_VermilionCityNoticeSignText', 'VermilionCityPrintPokemonFanClubSignText.text',
  '_VermilionCityPokemonFanClubSignText', 'VermilionCityPrintGymSignText.text', '_VermilionCityGymSignText',
  'VermilionCityPrintHarborSignText.text', '_VermilionCityHarborSignText', 'OfficerJennyText1',
  '_OfficerJennyText1', 'OfficerJennyText2', '_OfficerJennyText2', 'OfficerJennyText3', '_OfficerJennyText3',
  'OfficerJennyText4', '_OfficerJennyText4', 'OfficerJennyText5', '_OfficerJennyText5',
  'VermilionPokecenterFishingGuruText', '_VermilionPokecenterFishingGuruText', 'VermilionPokecenterSailorText',
  '_VermilionPokecenterSailorText', 'VermilionCityPokecenterBenchGuyText', '_VermilionPokecenterGuyText',
  'VermilionMartCooltrainerMText', '_VermilionMartCooltrainerMText', 'VermilionMartCooltrainerFText',
  '_VermilionMartCooltrainerFText',
  // C1 checkpoint-04: the three small Vermilion houses. The Pidgey house's three texts and the Old Rod guru's six
  // (its TakeThis far child and the FishingIsAWay child sit in one stub), and the gentleman's shared TeachingHMsText.
  'VermilionPidgeyHouseYoungsterText', '_VermilionPidgeyHouseYoungsterText', 'VermilionPidgeyHousePidgeyText',
  '_VermilionPidgeyHousePidgeyText', 'VermilionPidgeyHouseLetterText', '_VermilionPidgeyHouseLetterText',
  'VermilionOldRodHouseFishingGuruText.DoYouLikeToFishText', '_VermilionOldRodHouseFishingGuruDoYouLikeToFishText',
  'VermilionOldRodHouseFishingGuruText.TakeThisText', '_VermilionOldRodHouseFishingGuruTakeThisText',
  '_VermilionOldRodHouseFishingGuruFishingIsAWayOfLifeText',
  'VermilionOldRodHouseFishingGuruText.ThatsSoDisappointingText', '_VermilionOldRodHouseFishingGuruThatsSoDisappointingText',
  'VermilionOldRodHouseFishingGuruText.HowAreTheFishBitingText', '_VermilionOldRodHouseFishingGuruHowAreTheFishBitingText',
  'VermilionOldRodHouseFishingGuruText.NoRoomText', '_VermilionOldRodHouseFishingGuruNoRoomText',
  'VermilionTradeHouseGentlemanText', 'TeachingHMsText',
  // C2 checkpoint-02: the cabin trainers and ordinary NPCs, including both text_far / cry handlers.
  ...['Gentleman1', 'Gentleman2', 'Youngster', 'CooltrainerF'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`SSAnne1FRooms${who}${kind}`, `_SSAnne1FRooms${who}${kind}`])),
  ...['Girl1', 'MiddleAgedMan', 'LittleGirl', 'Girl2', 'Gentleman3', 'Wigglytuff']
    .flatMap(who => [`SSAnne1FRooms${who}Text`, `_SSAnne1FRooms${who}Text`]),
  ...['Sailor1', 'Sailor2', 'Sailor3', 'Sailor4', 'Sailor5', 'Fisher'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`SSAnneB1FRooms${who}${kind}`, `_SSAnneB1FRooms${who}${kind}`])),
  ...['SuperNerd', 'Machoke'].flatMap(who => [`SSAnneB1FRooms${who}Text`, `_SSAnneB1FRooms${who}Text`]),
  // C2 checkpoint-03: upper-deck talks, four cabin trainers and their shared printer roots.
  'SSAnne2FRivalCutMasterText', '_SSAnne2FRivalCutMasterText', 'SSAnne2FRivalText.Text', '_SSAnne2FRivalText',
  'SSAnne2FRivalDefeatedText', '_SSAnne2FRivalDefeatedText', 'SSAnne2FRivalVictoryText', '_SSAnne2FRivalVictoryText',
  'SSAnneCaptainsRoomRubCaptainsBackText', '_SSAnneCaptainsRoomRubCaptainsBackText',
  'SSAnneCaptainsRoomCaptainIFeelMuchBetterText', '_SSAnneCaptainsRoomCaptainIFeelMuchBetterText',
  'SSAnneCaptainsRoomCaptainReceivedHM01Text', '_SSAnneCaptainsRoomCaptainReceivedHM01Text',
  'SSAnneCaptainsRoomCaptainNotSickAnymoreText', '_SSAnneCaptainsRoomCaptainNotSickAnymoreText',
  'SSAnneCaptainsRoomCaptainHM01NoRoomText', '_SSAnneCaptainsRoomCaptainHM01NoRoomText',
  'SSAnneCaptainsRoomTrashText', '_SSAnneCaptainsRoomTrashText',
  'SSAnneCaptainsRoomSeasickBookText', '_SSAnneCaptainsRoomSeasickBookText',
  ...['Gentleman1', 'Gentleman2', 'Fisher', 'CooltrainerF'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`SSAnne2FRooms${who}${kind}`, `_SSAnne2FRooms${who}${kind}`])),
  'SSAnne2FRoomsGentleman4Text.Text', '_SSAnne2FRoomsGentleman4Text',
  'SSAnne2FRoomsGrampsText.Text', '_SSAnne2FRoomsGrampsText',
  'SSAnne2FRoomsPrintBeautyText.text', '_SSAnne2FRoomsBeautyText',
  'SSAnne2FRoomsPrintBrunetteGirlText.text', '_SSAnne2FRoomsBrunetteGirlText',
  'SSAnne2FRoomsPrintGentleman5Text.text', '_SSAnne2FRoomsGentleman5Text',
  'SSAnne2FRoomsPrintLittleBoyText.text', '_SSAnne2FRoomsLittleBoyText',
  '_SSAnne2FRoomsGentleman3Text',
  'SSAnne2FWaiterText', '_SSAnne2FWaiterText', 'SSAnne3FSailorText', '_SSAnne3FSailorText',
  ...['SSAnneBowCooltrainerMText', 'SSAnneBowSailor1Text', 'SSAnneBowSuperNerdText'].flatMap(label => [label, `_${label}`]),
  ...['Sailor2', 'Sailor3'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`SSAnneBow${who}${kind}`, `_SSAnneBow${who}${kind}`])),
  // C1 checkpoint-05: Pokemon Fan Club handler roots, their bank-$2B bodies and hidden-event photo text.
  ...[
    'PokemonFanClubClefairyFanText.normaltext', '_PokemonFanClubClefairyFanNormalText',
    'PokemonFanClubClefairyFanText.bettertext', '_PokemonFanClubClefairyFanBetterText',
    'PokemonFanClubClefairyFanText.yellowtext', '_PokemonFanClubClefairyFanText',
    'PokemonFanClubSeelFanText.normaltext', '_PokemonFanClubSeelFanNormalText',
    'PokemonFanClubSeelFanText.bettertext', '_PokemonFanClubSeelFanBetterText',
    'PokemonFanClubSeelFanText.yellowtext', '_PokemonFanClubSeelFanText',
    'PokemonFanClubClefairyText.Text', '_PokemonFanClubClefairyText',
    'PokemonFanClubSeelText.Text', '_PokemonFanClubSeelText',
    'PokemonFanClubChairmanText.IntroText', '_PokemonFanClubChairmanIntroText',
    'PokemonFanClubChairmanText.StoryText', '_PokemonFanClubChairmanStoryText',
    'PokemonFanClubChairmanText.BikeVoucherText', '_PokemonFanClubReceivedBikeVoucherText',
    '_PokemonFanClubExplainBikeVoucherText', 'PokemonFanClubChairmanText.NoStoryText',
    '_PokemonFanClubNoStoryText', 'PokemonFanClubChairmanText.FinalText', '_PokemonFanClubChairFinalText',
    'PokemonFanClubChairmanText.BagFullText', '_PokemonFanClubBagFullText',
    'PokemonFanClubChairmanText.PrintText1', 'FanClubChairPrintText1',
    'PokemonFanClubChairmanText.PrintText2', 'FanClubChairPrintText2',
    'PokemonFanClubChairmanText.PrintText3', 'FanClubChairPrintText3',
    'PokemonFanClubChairmanText.PrintText4', 'FanClubChairPrintText4',
    'PokemonFanClubReceptionistText', '_PokemonFanClubReceptionistText',
    'FanClubPicture1Text', '_FanClubPicture1Text', 'FanClubPicture2Text', '_FanClubPicture2Text',
  ],
  // B2 checkpoint-06: Route 25's nine trainer headers, sign, and Bill's house programs.
  ...['Youngster1', 'Youngster2', 'CooltrainerM', 'CooltrainerF1', 'Youngster3',
    'CooltrainerF2', 'Hiker1', 'Hiker2', 'Hiker3'].flatMap(who =>
    ['Battle', 'EndBattle', 'AfterBattle'].flatMap(kind =>
      [`Route25${who}${kind}Text`, `_Route25${who}${kind}Text`])),
  'Route25BillSignText', '_Route25BillSignText',
  'BillsHouseBillDontLeaveText', '_BillsHouseBillDontLeaveText',
  ...['ImNotAPokemonText', 'UseSeparationSystemText', 'NoYouGottaHelpText']
    .map(name => `BillsHousePrintBillPokemonText.${name}`),
  ...['ThankYouText', 'SSTicketReceivedText', 'SSTicketNoRoomText', 'WhyDontYouGoInsteadOfMeText']
    .map(name => `BillsHousePrintBillSSTicketText.${name}`),
  'BillsHousePrintBillCheckOutMyRarePokemonText.text',
  ...['BillsHouseMonitorText', 'BillsHouseInitiatedText', 'BillsHousePokemonListText1',
    'BillsHousePokemonListText2'].flatMap(name => [name, `_${name}`]),
  ...['BillsHouseBillImNotAPokemonText', 'BillsHouseBillUseSeparationSystemText',
    'BillsHouseBillNoYouGottaHelpText', 'BillsHouseBillThankYouText',
    'SSTicketReceivedText', 'SSTicketNoRoomText',
    'BillsHouseBillWhyDontYouGoInsteadOfMeText', 'BillsHouseBillCheckOutMyRarePokemonText']
    .map(name => `_${name}`),
  // B2 checkpoint-05: Rocket's six subtexts, six trainer headers and Damian's four texts.
  ...['YouBeatOurContestText', 'ReceivedNuggetText', 'NoRoomText', 'JoinTeamRocketText',
    'DefeatedText', 'YouCouldBecomeATopLeaderText'].map(name => `Route24CooltrainerM1Text.${name}`),
  ...['YouBeatOurContestText', 'YouJustEarnedAPrizeText', 'ReceivedNuggetText', 'NoRoomText',
    'JoinTeamRocketText', 'DefeatedText', 'YouCouldBecomeATopLeaderText'].map(name => `_Route24CooltrainerM1${name}`),
  ...['CooltrainerM2', 'CooltrainerM3', 'CooltrainerF1', 'Youngster1', 'CooltrainerF2', 'Youngster2']
    .flatMap(who => ['Battle', 'EndBattle', 'AfterBattle']
      .flatMap(kind => [`Route24${who}${kind}Text`, `_Route24${who}${kind}Text`])),
  ...[1, 2, 3, 4].flatMap(n => [`Route24DamianText${n}`, `_Route24DamianText${n}`]),
  // B2 checkpoint-04: Misty, both trainer headers, and the guide.
  'CeruleanGymMistyText.PreBattleText', '_CeruleanGymMistyPreBattleText',
  'CeruleanGymMistyText.TM11ExplanationText', '_CeruleanGymMistyTM11ExplanationText',
  ...['CascadeBadgeInfoText', 'ReceivedTM11Text', 'TM11NoRoomText', 'ReceivedCascadeBadgeText']
    .flatMap(name => [`CeruleanGymMisty${name}`, `_CeruleanGymMisty${name}`]),
  ...[1, 2].flatMap(n => ['Battle', 'EndBattle', 'AfterBattle']
    .flatMap(kind => [`CeruleanGym${kind}Text${n}`, `_CeruleanGym${kind}Text${n}`])),
  'CeruleanGymGymGuideText.ChampInMakingText', '_CeruleanGymGymGuideChampInMakingText',
  'CeruleanGymGymGuideText.BeatMistyText', '_CeruleanGymGymGuideBeatMistyText',
  // B2 checkpoint-03: the rival and the Rocket thief (the received TM has two far children).
  'CeruleanCityRivalText.PreBattleText', '_CeruleanCityRivalPreBattleText',
  'CeruleanCityRivalDefeatedText', '_CeruleanCityRivalDefeatedText',
  'CeruleanCityRivalVictoryText', '_CeruleanCityRivalVictoryText',
  'CeruleanCityRivalIWentToBillsText', '_CeruleanCityRivalIWentToBillsText',
  'CeruleanCityRocketText.Text', '_CeruleanCityRocketText',
  'CeruleanCityRocketText.ReceivedTM28Text', '_CeruleanCityRocketReceivedTM28Text',
  '_CeruleanCityRocketIBetterGetMovingText',
  'CeruleanCityRocketText.TM28NoRoomText', '_CeruleanCityRocketTM28NoRoomText',
  'CeruleanCityRocketText.IGiveUpText', '_CeruleanCityRocketIGiveUpText',
  'CeruleanCityRocketText.IllReturnTheTMText', '_CeruleanCityRocketIllReturnTheTMText',
  // B2 checkpoint-02b: Melanie, the Bike Shop and the hidden display.
  ...[1, 2, 3, 4, 5].flatMap(n => [`MelanieText${n}`, `_MelanieText${n}`]),
  ...['Bulbasaur', 'Oddish', 'Sandshrew'].flatMap(mon =>
    [`CeruleanMelaniesHouse${mon}Text`, `_CeruleanMelaniesHouse${mon}Text`]),
  ...['Welcome', 'DoYouLikeIt', 'OhThatsAVoucher', 'HowDoYouLikeYourBicycle'].flatMap(name =>
    [`BikeShopClerk${name}Text`, `_BikeShopClerk${name}Text`]),
  ...['CantAfford', 'ExchangedVoucher', 'ComeAgain', 'BagFull'].flatMap(name =>
    [`BikeShop${name}Text`, `_BikeShop${name}Text`]),
  'BikeShopMiddleAgedWomanText.Text', '_BikeShopMiddleAgedWomanText',
  'BikeShopYoungsterText.TheseBikesAreExpensiveText', '_BikeShopYoungsterTheseBikesAreExpensiveText',
  'BikeShopYoungsterText.CoolBikeText', '_BikeShopYoungsterCoolBikeText',
  'NewBicycleText', '_NewBicycleText',
  // B2 checkpoint-02a: the two Cerulean houses and all eight badge texts.
  ...['TheyStoleATMText', 'WhatsLostIsLostText'].map(name => `CeruleanTrashedHouseFishingGuruText.${name}`),
  ...['TheyStoleATMText', 'WhatsLostIsLostText'].map(name => `_CeruleanTrashedHouseFishingGuru${name}`),
  ...['GirlText', 'WallHoleText'].flatMap(name => [`CeruleanTrashedHouse${name}`, `_CeruleanTrashedHouse${name}`]),
  ...['Text', 'WhichBadgeText', 'VisitAnyTimeText'].map(name => `CeruleanBadgeHouseMiddleAgedManText.${name}`),
  ...['Text', 'WhichBadgeText', 'VisitAnyTimeText'].map(name => `_CeruleanBadgeHouseMiddleAgedMan${name}`),
  ...['Boulder', 'Cascade', 'Thunder', 'Rainbow', 'Soul', 'Marsh', 'Volcano', 'Earth']
    .flatMap(name => [`CeruleanBadgeHouse${name}BadgeText`, `_CeruleanBadgeHouse${name}BadgeText`]),
  // B2 checkpoint-01: ordinary Cerulean talk/signs, seven random-picker branches, and two indoor maps.
  ...['CooltrainerMText', 'SuperNerd1Text', 'SuperNerd2Text', 'GuardText', 'CooltrainerF2Text',
    'SuperNerd3Text', 'SignText', 'TrainerTipsText', 'BikeShopSign', 'GymSign']
    .flatMap(name => [`CeruleanCity${name}`, `_CeruleanCity${name}`]),
  ...['ElectrodeUseSonicboomText', 'ElectrodePunchText', 'ElectrodeWithdrawText']
    .flatMap(name => [`CeruleanCityCooltrainerF1Text.${name}`, `_CeruleanCityCooltrainerF1${name}`]),
  ...['TookASnoozeText', 'IsLoafingAroundText', 'TurnedAwayText', 'IgnoredOrdersText']
    .flatMap(name => [`CeruleanCityElectrodeText.${name}`, `_CeruleanCityElectrode${name}`]),
  ...['SuperNerdText', 'GentlemanText'].flatMap(name => [`CeruleanPokecenter${name}`, `_CeruleanPokecenter${name}`]),
  ...['CooltrainerMText', 'CooltrainerFText'].flatMap(name => [`CeruleanMart${name}`, `_CeruleanMart${name}`]),
  'CeruleanCityPokecenterBenchGuyText', '_CeruleanPokecenterGuyText',
  // B1 checkpoint-04: B2F Rocket header texts and deferred story display texts.
  'MtMoonB2FJessieJamesText', 'MtMoonB2FText12', 'MtMoonB2FText13', 'MtMoonB2FText14',
  'MtMoonB2FSuperNerdThenThisIsMineText', '_MtMoonB2FSuperNerdThenThisIsMineText',
  ...[2, 3, 4].flatMap(trainer => ['Battle', 'EndBattle', 'AfterBattle']
    .flatMap(kind => [`MtMoonB2FRocket${trainer}${kind}Text`, `_MtMoonB2FRocket${trainer}${kind}Text`])),
  '_MtMoonJessieJamesText1', '_MtMoonJessieJamesText2', '_MtMoonJessieJamesText4',
  // B1 checkpoint-05a: the Super Nerd and fossil texts (roots and far children), after the frozen A5b baseline.
  'MtMoonB2FDomeFossilText.YouWantText', '_MtMoonB2FDomeFossilYouWantText',
  'MtMoonB2FHelixFossilText.YouWantText', '_MtMoonB2FHelixFossilYouWantText',
  'MtMoonB2FReceivedFossilText.Text', '_MtMoonB2FReceivedFossilText',
  'MtMoonB2FYouHaveNoRoomText.Text', '_MtMoonB2FYouHaveNoRoomText',
  'MtMoonB2FSuperNerdTheyreBothMineText', '_MtMoonB2FSuperNerdTheyreBothMineText',
  'MtMoonB2FSuperNerdOkIllShareText', '_MtMoonB2FSuperNerdOkIllShareText',
  'MtMoonB2fSuperNerdEachTakeOneText', '_MtMoonB2fSuperNerdEachTakeOneText',
  'MtMoonB2FSuperNerdTheresAPokemonLabText', '_MtMoonB2FSuperNerdTheresAPokemonLabText',
  // B1 checkpoint-06a: Jessie & James's end-battle text (root and far child).
  'MtMoonB2FJessieJamesEndBattleText', '_MtMoonJessieJamesText3',
  // B1 checkpoint-03: 1F trainer header texts, Zubat sign, and unused B1F text.
  ...['Hiker', 'Youngster1', 'CooltrainerF1', 'SuperNerd', 'CooltrainerF2', 'Youngster2', 'Youngster3']
    .flatMap(trainer => ['Battle', 'EndBattle', 'AfterBattle']
      .flatMap(kind => [`MtMoon1F${trainer}${kind}Text`, `_MtMoon1F${trainer}${kind}Text`])),
  'MtMoon1FBewareZubatSign', '_MtMoon1FBewareZubatSign',
  'MtMoonB1FUnusedText', '_MtMoonB1FUnusedText',
  // B1 checkpoint-02a: salesman and GivePokemon programs, after the frozen A5b baseline.
  ...['IGotADeal', 'No', 'NoMoney', 'NoRefunds'].flatMap(name =>
    [`MagikarpSalesman.${name}Text`, `_MtMoonPokecenterMagikarpSalesman${name}Text`]),
  'AddedPartyMonDummyText',
  ...['GotMonText', 'SentToBoxText', 'BoxIsFullText'].flatMap(name => [name, `_${name}`]),
  // Opening checkpoint-07a (notes/116-opening-checkpoint-07-plan.md): DoClearSaveDialogue's text. Not map text, but
  // added after the same frozen baselines, so it is listed here for the same reason.
  'ClearSaveDataText', '_ClearSaveDataText',
  // V4 checkpoint-01: Diglett's Cave Route 11 entrance.
  'DiglettsCaveRoute11GamblerText', '_DiglettsCaveRoute11GamblerText',
  // V3 checkpoint-04: Route 3.
  'Route3SuperNerdText',
  '_Route3Text1',
  'Route3Youngster1BattleText',
  '_Route3Youngster1BattleText',
  'Route3Youngster1EndBattleText',
  '_Route3Youngster1EndBattleText',
  'Route3Youngster1AfterBattleText',
  '_Route3Youngster1AfterBattleText',
  'Route3Youngster2BattleText',
  '_Route3Youngster2BattleText',
  'Route3Youngster2EndBattleText',
  '_Route3Youngster2EndBattleText',
  'Route3Youngster2AfterBattleText',
  '_Route3Youngster2AfterBattleText',
  'Route3CooltrainerF1BattleText',
  '_Route3CooltrainerF1BattleText',
  'Route3CooltrainerF1EndBattleText',
  '_Route3CooltrainerF1EndBattleText',
  'Route3CooltrainerF1AfterBattleText',
  '_Route3CooltrainerF1AfterBattleText',
  'Route3Youngster3BattleText',
  '_Route3Youngster3BattleText',
  'Route3Youngster3EndBattleText',
  '_Route3Youngster3EndBattleText',
  'Route3Youngster3AfterBattleText',
  '_Route3Youngster3AfterBattleText',
  'Route3CooltrainerF2BattleText',
  '_Route3CooltrainerF2BattleText',
  'Route3CooltrainerF2EndBattleText',
  '_Route3CooltrainerF2EndBattleText',
  'Route3CooltrainerF2AfterBattleText',
  '_Route3CooltrainerF2AfterBattleText',
  'Route3Youngster4BattleText',
  '_Route3Youngster4BattleText',
  'Route3Youngster4EndBattleText',
  '_Route3Youngster4EndBattleText',
  'Route3Youngster4AfterBattleText',
  '_Route3Youngster4AfterBattleText',
  'Route3Youngster5BattleText',
  '_Route3Youngster5BattleText',
  'Route3Youngster5EndBattleText',
  '_Route3Youngster5EndBattleText',
  'Route3Youngster5AfterBattleText',
  '_Route3Youngster5AfterBattleText',
  'Route3CooltrainerF3BattleText',
  '_Route3CooltrainerF3BattleText',
  'Route3CooltrainerF3EndBattleText',
  '_Route3CooltrainerF3EndBattleText',
  'Route3CooltrainerF3AfterBattleText',
  '_Route3CooltrainerF3AfterBattleText',
  'Route3SignText',
  '_Route3SignText',
  // B1 checkpoint-01: Route 4 and Mt. Moon Pokécenter.
  ...['Route4CooltrainerF1', 'Route4CooltrainerF2Battle', 'Route4CooltrainerF2EndBattle',
    'Route4CooltrainerF2AfterBattle', 'Route4MtMoonSign', 'Route4Sign',
    'MtMoonPokecenterYoungster', 'MtMoonPokecenterGentleman', 'MtMoonPokecenterClipboard',
    'MtMoonPokecenterBenchGuy'].flatMap(name => [`${name}Text`, `_${name}Text`]),

  'PewterGymBrockWaitTakeThisText', '_PewterGymBrockWaitTakeThisText', 'PewterGymReceivedTM34Text',
  '_PewterGymReceivedTM34Text', '_TM34ExplanationText', 'PewterGymTM34NoRoomText', '_PewterGymTM34NoRoomText',
  'Museum1FPrintGamblerText.Text', '_Museum1FGamblerText', 'Museum1FPrintScientist3Text.Text', '_Museum1FScientist3Text',
  'Museum1FPrintOldAmberText.Text', '_Museum1FOldAmberText',
  'Museum2FYoungsterText', '_Museum2FYoungsterText', 'Museum2FGrampsText', '_Museum2FGrampsText',
  'Museum2FScientistText', '_Museum2FScientistText', 'Museum2FBrunetteGirlText', '_Museum2FBrunetteGirlText',
  'Museum2FSpaceShuttleSignText', '_Museum2FSpaceShuttleSignText', 'Museum2FMoonStoneSignText', '_Museum2FMoonStoneSignText',
  // V3 checkpoint-02a (§16): the ticket scientist's nine texts.
  ...['ComeAgain', 'WouldYouLikeToComeIn', 'ThankYou', 'DontHaveEnoughMoney', 'DoYouKnowWhatAmberIs', 'TheresALabSomewhere',
    'AmberIsFossilizedTreeSap', 'GoToOtherSide', 'TakePlentyOfTime'].flatMap(name =>
    [`Museum1FPrintScientist1Text.${name}Text`, `_Museum1FScientist1${name}Text`]),
  // V3 checkpoint-03b: Brock.
  'PewterGymBrockText.PreBattleText', '_PewterGymBrockPreBattleText', 'PewterGymBrockText.PostBattleAdviceText',
  '_PewterGymBrockPostBattleAdviceText', 'PewterGymBrockReceivedBoulderBadgeText',
  '_PewterGymBrockReceivedBoulderBadgeText', '_PewterGymBrockBoulderBadgeInfoText',
  // V3 checkpoint-03a: the Jr. Trainer, the guide and the statues.
  ...['CooltrainerMBattle', 'CooltrainerMEndBattle', 'CooltrainerMAfterBattle', 'GuidePreAdvice', 'GuideBeginAdvice', 'GuideAdvice',
    'GuideFreeService', 'GuidePostBattle', 'GuyPikachu'].flatMap(name => [`PewterGym${name}Text`, `_PewterGym${name}Text`]),
  ...['GymStatueText1', '_GymStatueText1', 'GymStatueText2', '_GymStatueText2'],
  // V3 checkpoint-02c: the fossils.
  ...['Aerodactyl', 'Kabutops'].flatMap(name => [`${name}FossilText`, `_${name}FossilText`]),
  // Cries checkpoint-04: both Pokecenter Chansey handlers share this text.
  'NurseChanseyText', '_NurseChanseyText',
  // V3 checkpoint-02b (§24): the Old Amber scientist and the 2F hiker.
  ...['TakeThisToAPokemonLab', 'ReceivedOldAmber', 'GetTheOldAmberCheck', 'YouDontHaveSpace'].flatMap(name =>
    [`Museum1FPrintScientist2Text.${name}Text`, `_Museum1FScientist2${name}Text`]),
  ...[1, 2, 3].flatMap(n => [`Museum2FHikerText${n}`, `_Museum2FHikerText${n}`]),
  // C2 checkpoint-01: Dock and ship NPC text roots, Cook7's three conditional meals, and the shared gym trash text.
  'VermilionDockUnusedText', '_VermilionDockUnusedText',
  'SSAnne1FWaiterText', '_SSAnne1FWaiterText', 'SSAnne1FSailorText', '_SSAnne1FSailorText',
  'SSAnneKitchenCook1Text', '_SSAnneKitchenCook1Text', 'SSAnneKitchenCook2Text', '_SSAnneKitchenCook2Text',
  'SSAnneKitchenCook3Text', '_SSAnneKitchenCook3Text', 'SSAnneKitchenCook4Text', '_SSAnneKitchenCook4Text',
  'SSAnneKitchenCook5Text', '_SSAnneKitchenCook5Text', 'SSAnneKitchenCook6Text', '_SSAnneKitchenCook6Text',
  'SSAnneKitchenCook7Text', 'SSAnneKitchenCook7Text.MainCourseIsText', '_SSAnneKitchenCook7MainCourseIsText',
  'SSAnneKitchenCook7SalmonDuSaladText', 'SSAnneKitchenCook7EelsAuBarbecueText', 'SSAnneKitchenCook7PrimeBeefSteakText',
  'VermilionGymTrashText', '_VermilionGymTrashText',
  'VermilionGymTrashSuccessText1', '_VermilionGymTrashSuccessText1',
  'VermilionGymTrashFailText', '_VermilionGymTrashFailText',
  'VermilionGymTrashSuccessText3', '_VermilionGymTrashSuccessText3',
  // C3 checkpoint-04/05: the Gym trainers, Guide, Surge story texts and pointers needed for the full table.
  'VermilionGymLTSurgeText.PreBattleText', '_VermilionGymLTSurgePreBattleText',
  'VermilionGymLTSurgeText.PostBattleAdviceText', '_VermilionGymLTSurgePostBattleAdviceText',
  'VermilionGymLTSurgeReceivedThunderBadgeText', '_VermilionGymLTSurgeReceivedThunderBadgeText',
  'VermilionGymLTSurgeThunderBadgeInfoText', '_VermilionGymLTSurgeThunderBadgeInfoText',
  'VermilionGymLTSurgeReceivedTM24Text', '_VermilionGymLTSurgeReceivedTM24Text', '_TM24ExplanationText',
  'VermilionGymLTSurgeTM24NoRoomText', '_VermilionGymLTSurgeTM24NoRoomText',
  'VermilionGymGentlemanEndBattleText', '_VermilionGymGentlemanEndBattleText',
  'VermilionGymSuperNerdEndBattleText', '_VermilionGymSuperNerdEndBattleText',
  'VermilionGymSailorEndBattleText', '_VermilionGymSailorEndBattleText',
  'VermilionGymGymGuideText.ChampInMakingText', '_VermilionGymGymGuideChampInMakingText',
  'VermilionGymGymGuideText.BeatLTSurgeText', '_VermilionGymGymGuideBeatLTSurgeText',
  // D1 checkpoint-01: Route 9 and Route 10 trainer headers/signs and Rock Tunnel Pokecenter talks.
  ...['CooltrainerF1', 'AJ', 'CooltrainerM2', 'CooltrainerF2', 'Hiker1', 'Hiker2', 'Youngster1', 'Hiker3', 'Youngster2']
    .flatMap(who => ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`Route9${who}${kind}`, `_Route9${who}${kind}`])),
  'Route9SignText', '_Route9SignText',
  ...['SuperNerd1', 'Hiker1', 'SuperNerd2', 'CooltrainerF1', 'Hiker2', 'CooltrainerF2']
    .flatMap(who => ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`Route10${who}${kind}`, `_Route10${who}${kind}`])),
  'Route10RockTunnelSignText', '_Route10RockTunnelSignText',
  'Route10PowerPlantSignText', '_Route10PowerPlantSignText',
  'RockTunnelPokecenterGentlemanText', '_RockTunnelPokecenterGentlemanText',
  'RockTunnelPokecenterFisherText', '_RockTunnelPokecenterFisherText',
  'RockTunnelPokecenterBenchGuyText', '_RockTunnelPokecenterGuyText',
  // D1 checkpoint-02: Lavender Town's talks/signs and both Rock Tunnel floors' signs and trainer text.
  ...['Hiker1', 'Hiker2', 'Hiker3', 'SuperNerd', 'CooltrainerF1', 'CooltrainerF2', 'CooltrainerF3']
    .flatMap(who => ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`RockTunnel1F${who}${kind}`, `_RockTunnel1F${who}${kind}`])),
  ...['CooltrainerF1', 'Hiker1', 'SuperNerd1', 'SuperNerd2', 'Hiker2', 'CooltrainerF2', 'Hiker3', 'SuperNerd3']
    .flatMap(who => ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`RockTunnelB1F${who}${kind}`, `_RockTunnelB1F${who}${kind}`])),
  'RockTunnel1FSignText', '_RockTunnel1FSignText',
  'LavenderTownCooltrainerMText', '_LavenderTownCooltrainerMText',
  'LavenderTownSuperNerdText', '_LavenderTownSuperNerdText',
  'LavenderTownLittleGirlText.DoYouBelieveInGhostsText', '_LavenderTownLittleGirlDoYouBelieveInGhostsText',
  'LavenderTownLittleGirlText.SoThereAreBelieversText', '_LavenderTownLittleGirlSoThereAreBelieversText',
  'LavenderTownLittleGirlText.HaHaGuessNotText', '_LavenderTownLittleGirlHaHaGuessNotText',
  ...['Sign', 'SilphScopeSign', 'PokemonHouseSign', 'PokemonTowerSign'].flatMap(name =>
    [`LavenderTown${name}Text`, `_LavenderTown${name}Text`]),
  // D2 checkpoint-01: five Lavender buildings, including the hidden shelves and Name Rater.
  'LavenderPokecenterGentlemanText', '_LavenderPokecenterGentlemanText',
  'LavenderPokecenterLittleGirlText', '_LavenderPokecenterLittleGirlText',
  'LavenderMartBaldingGuyText', '_LavenderMartBaldingGuyText',
  'LavenderMartCooltrainerMText.ReviveText', '_LavenderMartCooltrainerMReviveText',
  'LavenderMartCooltrainerMText.NuggetText', '_LavenderMartCooltrainerMNuggetText',
  'MrFujisHouseSuperNerdText.MrFujiIsntHereText', '_MrFujisHouseSuperNerdMrFujiIsntHereText',
  'MrFujisHouseSuperNerdText.MrFujiHadBeenPrayingText', '_MrFujisHouseSuperNerdMrFujiHadBeenPrayingText',
  'MrFujisHouseLittleGirlText.ThisIsMrFujisHouseText', '_MrFujisHouseLittleGirlThisIsMrFujisHouseText',
  'MrFujisHouseLittleGirlText.PokemonAreNiceToHugText', '_MrFujisHouseLittleGirlPokemonAreNiceToHugText',
  'MrFujisHousePsyduckText', '_MrFujisHousePsyduckText',
  'MrFujisHouseNidorinoText', '_MrFujisHouseNidorinoText',
  'MrFujisHouseMrFujiText.IThinkThisMayHelpYourQuestText', '_MrFujisHouseMrFujiIThinkThisMayHelpYourQuestText',
  'MrFujisHouseMrFujiText.ReceivedPokeFluteText', '_MrFujisHouseMrFujiReceivedPokeFluteText',
  '_MrFujisHouseMrFujiPokeFluteExplanationText',
  'MrFujisHouseMrFujiText.PokeFluteNoRoomText', '_MrFujisHouseMrFujiPokeFluteNoRoomText',
  'MrFujisHouseMrFujiText.HasMyFluteHelpedYouText', '_MrFujisHouseMrFujiHasMyFluteHelpedYouText',
  'MrFujisHouseMrFujiPokedexText', '_MrFujisHouseMrFujiPokedexText',
  'LavenderCuboneHouseCuboneText', '_LavenderCuboneHouseCuboneText',
  'LavenderCuboneHouseBrunetteGirlText.PoorCubonesMotherText', '_LavenderCuboneHouseBrunetteGirlPoorCubonesMotherText',
  'LavenderCuboneHouseBrunetteGirlText.TheGhostIsGoneText', '_LavenderCuboneHouseBrunetteGirlGhostIsGoneText',
  'NameRatersHouseNameRaterText.WantMeToRateText', '_NameRatersHouseNameRaterWantMeToRateText',
  'NameRatersHouseNameRaterText.WhichPokemonText', '_NameRatersHouseNameRaterWhichPokemonText',
  'NameRatersHouseNameRaterText.GiveItANiceNameText', '_NameRatersHouseNameRaterGiveItANiceNameText',
  'NameRatersHouseNameRaterText.WhatShouldWeNameItText', '_NameRatersHouseNameRaterWhatShouldWeNameItText',
  'NameRatersHouseNameRaterText.PokemonHasBeenRenamedText', '_NameRatersHouseNameRaterPokemonHasBeenRenamedText',
  'NameRatersHouseNameRaterText.ComeAnyTimeYouLikeText', '_NameRatersHouseNameRaterComeAnyTimeYouLikeText',
  'NameRatersHouseNameRaterText.ATrulyImpeccableNameText', '_NameRatersHouseNameRaterATrulyImpeccableNameText',
  'LavenderCityPokecenterBenchGuyText', '_LavenderPokecenterGuyText', 'MagazinesText', '_MagazinesText',
  // D2 checkpoint-02: the two Tower floor tables, ordinary texts and all four inner rival texts.
  ...['Receptionist', 'MiddleAgedWoman', 'BaldingGuy', 'Girl', 'Channeler'].flatMap(who =>
    [`PokemonTower1F${who}Text`, `_PokemonTower1F${who}Text`]),
  'PokemonTower2FChannelerText', '_PokemonTower2FChannelerText',
  ...['WhatBringsYouHere', 'Defeated', 'Victory', 'HowsYourDex'].flatMap(name =>
    [`PokemonTower2FRivalText.${name}Text`, `_PokemonTower2FRival${name}Text`]),
  // D2 checkpoint-03: the six Channelers' battle, end and after-battle programs (each root and far child).
  ...['PokemonTower3F', 'PokemonTower4F'].flatMap(floor =>
    [1, 2, 3].flatMap(index => ['Battle', 'EndBattle', 'AfterBattle'].flatMap(kind =>
      [`${floor}Channeler${index}${kind}Text`, `_${floor}Channeler${index}${kind}Text`]))),
  // D2 checkpoint-04: 5F's direct text and four trainers, plus 6F's seven pointers and Marowak return texts.
  'PokemonTower5FChanneler1Text', '_PokemonTower5FChanneler1Text',
  ...[2, 3, 4, 5].flatMap(index => ['Battle', 'EndBattle', 'AfterBattle'].flatMap(kind =>
    [`PokemonTower5FChanneler${index}${kind}Text`, `_PokemonTower5FChanneler${index}${kind}Text`])),
  'PokemonTower5FPurifiedZoneText', '_PokemonTower5FPurifiedZoneText',
  ...[1, 2, 3].flatMap(index => ['Battle', 'EndBattle', 'AfterBattle'].flatMap(kind =>
    [`PokemonTower6FChanneler${index}${kind}Text`, `_PokemonTower6FChanneler${index}${kind}Text`])),
  'PokemonTower6FBeGoneText', '_PokemonTower6FBeGoneText',
  'PokemonTower6FGhostWasCubonesMotherText', '_PokemonTower6FGhostWasCubonesMotherText',
  'PokemonTower6FSoulWasCalmedText', '_PokemonTower6FSoulWasCalmedText',
  // D5 checkpoint-02: 7F's six text roots and five printed strings.
  'PokemonTower7FJessieJamesEndBattleText', 'PokemonTower7FJessieJamesText', 'PokemonTower7FMrFujiText',
  'PokemonTower7FText4', 'PokemonTower7FText5', 'PokemonTower7FText6',
  '_PokemonTower7FMrFujiRescueText', '_PokemonTowerJessieJamesText1', '_PokemonTowerJessieJamesText2',
  '_PokemonTowerJessieJamesText3', '_PokemonTowerJessieJamesText4',
  // D3 checkpoint-01: Route 7's sign, Route 8's nine trainers and sign, and both tunnel-building NPCs.
  'Route7UndergroundPathSignText', '_Route7UndergroundPathSignText',
  ...['CooltrainerF1', 'CooltrainerF2', 'CooltrainerF3', 'CooltrainerF4', 'Gambler1', 'Gambler2',
    'SuperNerd1', 'SuperNerd2', 'SuperNerd3'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(kind =>
      [`Route8${who}${kind}`, `_Route8${who}${kind}`])),
  'Route8UndergroundSignText', '_Route8UndergroundSignText',
  'UndergroundPathRoute7MiddleAgedManText', '_UndergroundPathRoute7MiddleAgedManText',
  'UndergroundPathRoute8GirlText', '_UndergroundPathRoute8GirlText',
  // D3 checkpoint-02: six Celadon/Route 16 tables, signs, people, trainers and item scripts.
  'CeladonChiefHouseChiefText', 'CeladonChiefHouseRocketText', 'CeladonChiefHouseSailorText',
  'CeladonCityDeptStoreSignText', 'CeladonCityFisherText', 'CeladonCityGameCornerSignText', 'CeladonCityGirlText',
  'CeladonCityGramps1Text', 'CeladonCityGramps2Text', 'CeladonCityGramps3Text.ReceivedTM41Text',
  'CeladonCityGramps3Text.TM41ExplanationText', 'CeladonCityGramps3Text.TM41NoRoomText', 'CeladonCityGramps3Text.Text',
  'CeladonCityGymSignText', 'CeladonCityHotelText', 'CeladonCityLittleGirlText', 'CeladonCityMansionSignText',
  'CeladonCityPokecenterBenchGuyText', 'CeladonCityPoliwrathText', 'CeladonCityPrintTrainerTips1Text.text',
  'CeladonCityPrizeExchangeSignText', 'CeladonCityRocket1Text', 'CeladonCityRocket2Text', 'CeladonCitySignText',
  'CeladonCityTrainerTips2Text', 'CeladonDinerCookText', 'CeladonDinerFisherText', 'CeladonDinerMiddleAgedManText',
  'CeladonDinerMiddleAgedWomanText', 'CeladonDinerPrintGymGuideText.CoinCaseNoRoomText',
  'CeladonDinerPrintGymGuideText.ImFlatOutBustedText', 'CeladonDinerPrintGymGuideText.ReceivedCoinCaseText',
  'CeladonDinerPrintGymGuideText.WinItBackText', 'CeladonHotelBeautyText', 'CeladonHotelGrannyText',
  'CeladonHotelSuperNerdText', 'CeladonPokecenterBeautyText', 'CeladonPokecenterGentlemanText',
  'Route16Biker1AfterBattleText', 'Route16Biker1BattleText', 'Route16Biker1EndBattleText',
  'Route16Biker2AfterBattleText', 'Route16Biker2BattleText', 'Route16Biker2EndBattleText',
  'Route16Biker3AfterBattleText', 'Route16Biker3BattleText', 'Route16Biker3EndBattleText',
  'Route16Biker4AfterBattleText', 'Route16Biker4EndBattleText', 'Route16Biker5AfterBattleText',
  'Route16Biker5BattleText', 'Route16Biker5EndBattleText', 'Route16Biker6AfterBattleText',
  'Route16Biker6BattleText', 'Route16Biker6EndBattleText', 'Route16CyclingRoadSignText', 'Route16SignText',
  'Route16SnorlaxReturnedToMountainsText', 'Route16SnorlaxText', 'Route16SnorlaxWokeUpText', 'Route16biker4BattleText',
  // E1 checkpoint-02: both gate floors' pointer roots and far children.
  'Route16Gate1FGamblerText', 'Route16Gate1FGuardText', 'Route16Gate1FGuardWaitUpText',
  '_Route16Gate1FGuardNoPedestriansAllowedText', '_Route16Gate1FGuardCyclingRoadExplanationText',
  '_Route16Gate1FGuardWaitUpText', '_Route16Gate1FGamblerText',
  'Route16Gate2FLeftBinocularsText', 'Route16Gate2FLeftBinocularsText.Text',
  '_Route16Gate2FLeftBinocularsText', 'Route16Gate2FLittleBoyText', 'Route16Gate2FLittleBoyText.Text',
  '_Route16Gate2FLittleBoyText', 'Route16Gate2FLittleGirlText', 'Route16Gate2FLittleGirlText.Text',
  '_Route16Gate2FLittleGirlText', 'Route16Gate2FRightBinocularsText', 'Route16Gate2FRightBinocularsText.Text',
  '_Route16Gate2FRightBinocularsText',
  // E1 checkpoint-03: Route 12, its two gate floors and their text children.
  ...['Fisher1', 'Fisher2', 'Fisher3', 'Fisher4', 'Fisher5', 'CooltrainerM', 'SuperNerd'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText']
      .flatMap(kind => [`Route12${who}${kind}`, `_Route12${who}${kind}`])),
  'Route12SnorlaxText', '_Route12SnorlaxText', 'Route12SnorlaxWokeUpText', '_Route12SnorlaxWokeUpText',
  'Route12SnorlaxCalmedDownText', '_Route12SnorlaxCalmedDownText',
  'Route12SignText', '_Route12SignText', 'Route12SportFishingSignText', '_Route12SportFishingSignText',
  'Route12Gate1FGuardText', '_Route12Gate1FGuardText',
  'Route12Gate2FBrunetteGirlText.YouCanHaveThisText', '_Route12Gate2FBrunetteGirlYouCanHaveThisText',
  'Route12Gate2FBrunetteGirlText.ReceivedTM39Text', '_Route12Gate2FBrunetteGirlReceivedTM39Text',
  'Route12Gate2FBrunetteGirlText.TM39ExplanationText', '_Route12Gate2FBrunetteGirlTM39ExplanationText',
  'Route12Gate2FBrunetteGirlText.TM39NoRoomText', '_Route12Gate2FBrunetteGirlTM39NoRoomText',
  'Route12Gate2FLeftBinocularsText.Text', '_Route12Gate2FLeftBinocularsText',
  'Route12Gate2FRightBinocularsText.Text', '_Route12Gate2FRightBinocularsText',
  '_CeladonChiefHouseChiefText', '_CeladonChiefHouseRocketText', '_CeladonChiefHouseSailorText',
  '_CeladonCityDeptStoreSignText', '_CeladonCityFisherText', '_CeladonCityGameCornerSignText', '_CeladonCityGirlText',
  '_CeladonCityGramps1Text', '_CeladonCityGramps2Text', '_CeladonCityGramps3ReceivedTM41Text',
  '_CeladonCityGramps3TM41ExplanationText', '_CeladonCityGramps3TM41NoRoomText', '_CeladonCityGramps3Text',
  '_CeladonCityGymSignText', '_CeladonCityHotelText', '_CeladonCityLittleGirlText', '_CeladonCityMansionSignText',
  '_CeladonCityPokecenterGuyText', '_CeladonCityPoliwrathText', '_CeladonCityPrizeExchangeSignText',
  '_CeladonCityRocket1Text', '_CeladonCityRocket2Text', '_CeladonCitySignText', '_CeladonCityTrainerTips1Text',
  '_CeladonCityTrainerTips2Text', '_CeladonDinerCookText', '_CeladonDinerFisherText',
  '_CeladonDinerGymGuideCoinCaseNoRoomText', '_CeladonDinerGymGuideImFlatOutBustedText',
  '_CeladonDinerGymGuideReceivedCoinCaseText', '_CeladonDinerGymGuideWinItBackText',
  '_CeladonDinerMiddleAgedManText', '_CeladonDinerMiddleAgedWomanText', '_CeladonHotelBeautyText',
  '_CeladonHotelGrannyText', '_CeladonHotelSuperNerdText', '_CeladonPokecenterBeautyText',
  '_CeladonPokecenterGentlemanText', '_Route16Biker1AfterBattleText', '_Route16Biker1BattleText',
  '_Route16Biker1EndBattleText', '_Route16Biker2AfterBattleText', '_Route16Biker2BattleText',
  '_Route16Biker2EndBattleText', '_Route16Biker3AfterBattleText', '_Route16Biker3BattleText',
  '_Route16Biker3EndBattleText', '_Route16Biker4AfterBattleText', '_Route16Biker5AfterBattleText',
  '_Route16Biker4EndBattleText', '_Route16Biker5BattleText', '_Route16Biker5EndBattleText', '_Route16Biker6AfterBattleText',
  '_Route16Biker6BattleText', '_Route16Biker6EndBattleText', '_Route16CyclingRoadSignText', '_Route16SignText',
  '_Route16SnorlaxReturnedToMountainsText', '_Route16SnorlaxWokeUpText', '_Route16Text7', '_Route16biker4BattleText',
  // D3 checkpoint-03: the five Mansion maps' 50 map programs.
  'CeladonMansion1FClefairyText',
  'CeladonMansion1FManagersSuiteSignText',
  'CeladonMansion1FMeowthText',
  'CeladonMansion1FNidoranFText',
  'CeladonMansion1Text10',
  'CeladonMansion1Text11',
  'CeladonMansion1Text12',
  'CeladonMansion1Text2',
  'CeladonMansion1Text6',
  'CeladonMansion1Text7',
  'CeladonMansion1Text8',
  'CeladonMansion1Text9',
  'CeladonMansion2FMeetingRoomSignText',
  'CeladonMansion3FGameDesignerText.Text',
  'CeladonMansion3FGraphicArtistText.Text1',
  'CeladonMansion3FPrintDevRoomSignText.text',
  'CeladonMansion3FPrintGameProgramPCText.text',
  'CeladonMansion3FPrintGameScriptPCText.text',
  'CeladonMansion3FPrintPlayingGamePCText.text',
  'CeladonMansion3FProgrammerText1',
  'CeladonMansion3FProgrammerText2',
  'CeladonMansion3FWriterText.Text1',
  'CeladonMansion3FWriterText.Text2',
  'CeladonMansionRoofHouseHikerText',
  'CeladonMansionRoofHouseSignText',
  '_CeladonMansion1FClefairyText',
  '_CeladonMansion1FManagersSuiteSignText',
  '_CeladonMansion1FMeowthText',
  '_CeladonMansion1FNidoranFText',
  '_CeladonMansion1Text10',
  '_CeladonMansion1Text11',
  '_CeladonMansion1Text12',
  '_CeladonMansion1Text2',
  '_CeladonMansion1Text6',
  '_CeladonMansion1Text7',
  '_CeladonMansion1Text8',
  '_CeladonMansion1Text9',
  '_CeladonMansion2FMeetingRoomSignText',
  '_CeladonMansion3FDevRoomSignText',
  '_CeladonMansion3FGameDesignerText',
  '_CeladonMansion3FGameProgramPCText',
  '_CeladonMansion3FGameScriptPCText',
  '_CeladonMansion3FGraphicArtistText',
  '_CeladonMansion3FPlayingGamePCText',
  '_CeladonMansion3FProgrammerText',
  '_CeladonMansion3FProgrammerText2',
  '_CeladonMansion3FWriterText',
  '_CeladonMansion3FWriterText2',
  '_CeladonMansionRoofHouseHikerText',
  '_CeladonMansionRoofHouseSignText',
  // D3 checkpoint-04: the six Dept Store maps' 93 programs, including their pointer children.
  '_CeladonMart1FCurrentFloorSignText', '_CeladonMart1FDirectorySignText', '_CeladonMart1FReceptionistText',
  '_CeladonMart2FCurrentFloorSignText', '_CeladonMart2FGirlText', '_CeladonMart2FMiddleAgedManText',
  '_CeladonMart3FClerkReceivedTM18Text', '_CeladonMart3FClerkTM18ExplanationText', '_CeladonMart3FClerkTM18NoRoomText',
  '_CeladonMart3FClerkTM18PreReceiveText', '_CeladonMart3FCurrentFloorSignText', '_CeladonMart3FFightingGameText',
  '_CeladonMart3FGameBoyKid1Text', '_CeladonMart3FGameBoyKid2Text', '_CeladonMart3FGameBoyKid3Text',
  '_CeladonMart3FLittleBoyText', '_CeladonMart3FPokemonPosterText', '_CeladonMart3FPuzzleGameText',
  '_CeladonMart3FRPGText', '_CeladonMart3FSNESText', '_CeladonMart3FSportsGameText',
  '_CeladonMart4FCurrentFloorSignText', '_CeladonMart4FSuperNerdText', '_CeladonMart4FYoungsterText',
  '_CeladonMart5FCurrentFloorSignText', '_CeladonMart5FGentlemanText', '_CeladonMart5FSailorText',
  '_CeladonMartRoofCurrentFloorSignText', '_CeladonMartRoofLittleGirlGiveHerADrinkText',
  '_CeladonMartRoofLittleGirlGiveHerWhichDrinkText', '_CeladonMartRoofLittleGirlImNotThirstyText',
  '_CeladonMartRoofLittleGirlImThirstyText', '_CeladonMartRoofLittleGirlNoRoomText',
  '_CeladonMartRoofLittleGirlReceivedTM13Text', '_CeladonMartRoofLittleGirlReceivedTM48Text',
  '_CeladonMartRoofLittleGirlReceivedTM49Text', '_CeladonMartRoofLittleGirlTM13ExplanationText',
  '_CeladonMartRoofLittleGirlTM48ExplanationText', '_CeladonMartRoofLittleGirlTM49ExplanationText',
  '_CeladonMartRoofLittleGirlYayFreshWaterText', '_CeladonMartRoofLittleGirlYayLemonadeText',
  '_CeladonMartRoofLittleGirlYaySodaPopText', '_CeladonMartRoofSuperNerdText',
  '_VendingMachineText1', '_VendingMachineText4', '_VendingMachineText5', '_VendingMachineText6', '_VendingMachineText7',
  'CeladonMart1FCurrentFloorSignText', 'CeladonMart1FDirectorySignText', 'CeladonMart1FReceptionistText',
  'CeladonMart2FCurrentFloorSignText', 'CeladonMart2FGirlText', 'CeladonMart2FMiddleAgedManText',
  'CeladonMart3FCurrentFloorSignText', 'CeladonMart3FFightingGameText', 'CeladonMart3FGameBoyKid1Text',
  'CeladonMart3FGameBoyKid2Text', 'CeladonMart3FGameBoyKid3Text', 'CeladonMart3FLittleBoyText',
  'CeladonMart3FPokemonPosterText', 'CeladonMart3FPrintClerkText.ReceivedTM18Text',
  'CeladonMart3FPrintClerkText.TM18ExplanationText', 'CeladonMart3FPrintClerkText.TM18NoRoomText',
  'CeladonMart3FPrintClerkText.TM18PreReceiveText', 'CeladonMart3FPuzzleGameText', 'CeladonMart3FRPGText',
  'CeladonMart3FSNESText', 'CeladonMart3FSportsGameText', 'CeladonMart4FCurrentFloorSignText',
  'CeladonMart4FSuperNerdText', 'CeladonMart4FYoungsterText', 'CeladonMart5FCurrentFloorSignText',
  'CeladonMart5FGentlemanText', 'CeladonMart5FSailorText', 'CeladonMartRoofCurrentFloorSignText',
  'CeladonMartRoofLittleGirlGiveHerWhichDrinkText', 'CeladonMartRoofLittleGirlImNotThirstyText',
  'CeladonMartRoofLittleGirlNoRoomText', 'CeladonMartRoofLittleGirlReceivedTM13Text',
  'CeladonMartRoofLittleGirlReceivedTM48Text', 'CeladonMartRoofLittleGirlReceivedTM49Text',
  'CeladonMartRoofLittleGirlText.GiveHerADrinkText', 'CeladonMartRoofLittleGirlText.ImThirstyText',
  'CeladonMartRoofLittleGirlYayFreshWaterText', 'CeladonMartRoofLittleGirlYayLemonadeText',
  'CeladonMartRoofLittleGirlYaySodaPopText', 'CeladonMartRoofSuperNerdText', 'VendingMachineText1',
  'VendingMachineText4', 'VendingMachineText5', 'VendingMachineText6', 'VendingMachineText7',
  // D3 checkpoint-05: the elevator floor prompt.
  '_WhichFloorText',
  // D3 checkpoint-06: Erika, seven trainers, and her reward text.
  'CeladonGymErikaText.PreBattleText', '_CeladonGymErikaPreBattleText',
  'CeladonGymErikaReceivedRainbowBadgeText', '_CeladonGymErikaReceivedRainbowBadgeText',
  'CeladonGymErikaPostBattleAdviceText', '_CeladonGymErikaPostBattleAdviceText',
  'CeladonGymRainbowBadgeInfoText', '_CeladonGymRainbowBadgeInfoText',
  'CeladonGymReceivedTM21Text', '_CeladonGymReceivedTM21Text', '_TM21ExplanationText',
  'CeladonGymTM21NoRoomText', '_CeladonGymTM21NoRoomText',
  ...[2, 3, 4, 5, 6, 7, 8].flatMap(n => ['Battle', 'EndBattle', 'AfterBattle']
    .flatMap(kind => [`CeladonGym${kind}Text${n}`, `_CeladonGym${kind}Text${n}`])),
  // D4 checkpoint-01: the Game Corner's map and refusal texts (63 programs).
  'GameCornerBeauty1Text', 'GameCornerBeauty2Text',
  'GameCornerClerkText', 'GameCornerClerkText.CantAffordTheCoins', 'GameCornerClerkText.CoinCaseIsFull',
  'GameCornerClerkText.DoYouNeedSomeGameCoins', 'GameCornerClerkText.DontHaveCoinCase',
  'GameCornerClerkText.PleaseComePlaySometime', 'GameCornerClerkText.ThanksHereAre50Coins',
  'GameCornerFishingGuru1Text', 'GameCornerFishingGuru1Text.DontNeedMyCoinsText',
  'GameCornerFishingGuru1Text.Received10CoinsText', 'GameCornerFishingGuru1Text.WantToPlayText',
  'GameCornerFishingGuru1Text.WinsComeAndGoText',
  'GameCornerFishingGuru2Text', 'GameCornerFishingGuru2Text.CloselyWatchTheReelsText',
  'GameCornerFishingGuru2Text.Received20CoinsText', 'GameCornerFishingGuru2Text.ThrowingMeOffText',
  'GameCornerFishingGuru2Text.YouGotYourOwnCoinsText', 'GameCornerGamblerText', 'GameCornerGymGuideText',
  'GameCornerMiddleAgedMan1Text', 'GameCornerMiddleAgedMan2Text',
  'GameCornerMiddleAgedMan2Text.INeedMoreCoinsText', 'GameCornerMiddleAgedMan2Text.Received20CoinsText',
  'GameCornerMiddleAgedMan2Text.WantSomeCoinsText', 'GameCornerMiddleAgedMan2Text.YouHaveLotsOfCoinsText',
  'GameCornerMiddleAgedWomanText', 'GameCornerPosterText', 'GameCornerRocketAfterBattleText', 'GameCornerRocketText',
  '_GameCornerBeauty1Text', '_GameCornerBeauty2Text', '_GameCornerClerkCantAffordTheCoinsText',
  '_GameCornerClerkCoinCaseIsFullText', '_GameCornerClerkDoYouNeedSomeGameCoinsText',
  '_GameCornerClerkDontHaveCoinCaseText', '_GameCornerClerkPleaseComePlaySometimeText',
  '_GameCornerClerkThanksHereAre50CoinsText', '_GameCornerCoinCaseText',
  '_GameCornerFishingGuru1DontNeedMyCoinsText', '_GameCornerFishingGuru1Received10CoinsText',
  '_GameCornerFishingGuru1WantToPlayText', '_GameCornerFishingGuru1WinsComeAndGoText',
  '_GameCornerFishingGuru2CloselyWatchTheReelsText', '_GameCornerFishingGuru2Received20CoinsText',
  '_GameCornerFishingGuru2ThrowingMeOffText', '_GameCornerFishingGuru2YouGotYourOwnCoinsText',
  '_GameCornerGamblerText', '_GameCornerGymGuideChampInMakingText', '_GameCornerGymGuideTheyOfferRarePokemonText',
  '_GameCornerMiddleAgedMan1Text', '_GameCornerMiddleAgedMan2INeedMoreCoinsText',
  '_GameCornerMiddleAgedMan2Received20CoinsText', '_GameCornerMiddleAgedMan2WantSomeCoinsText',
  '_GameCornerMiddleAgedMan2YouHaveLotsOfCoinsText', '_GameCornerMiddleAgedWomanText',
  '_GameCornerNoCoinsText', '_GameCornerOopsForgotCoinCaseText', '_GameCornerOutOfOrderText',
  '_GameCornerOutToLunchText', '_GameCornerRocketAfterBattleText', '_GameCornerSomeonesKeysText',
  'GameCornerPosterText.SwitchBehindPosterText', '_GameCornerPosterSwitchBehindPosterText',
  'GameCornerRocketText.BattleEndText', '_GameCornerRocketBattleEndText',
  'GameCornerRocketText.ImGuardingThisPosterText', '_GameCornerRocketImGuardingThisPosterText',
  // D4 checkpoint-02: the Prize Room's two NPC text roots and the exchange flow's shared dialogue (18 programs).
  'ExchangeCoinsForPrizesText', '_ExchangeCoinsForPrizesText',
  'GameCornerPrizeRoomBaldingGuyText', '_GameCornerPrizeRoomBaldingGuyText',
  'GameCornerPrizeRoomGamblerText', '_GameCornerPrizeRoomGamblerText',
  'OhFineThenText', '_OhFineThenText', 'PrizeRoomBagIsFullText', '_OopsYouDontHaveEnoughRoomText',
  'RequireCoinCaseText', '_RequireCoinCaseText', 'SoYouWantPrizeText', '_SoYouWantPrizeText',
  'SorryNeedMoreCoinsText', '_SorryNeedMoreCoinsText', 'WhichPrizeText', '_WhichPrizeText',
  // D4 checkpoint-04: five Hideout B1F Rockets' talk and trainer text roots, children, and Rocket 5's prompt child.
  ...Array.from({ length: 5 }, (_, i) => {
    const rocket = `RocketHideoutB1FRocket${i + 1}`;
    return [
      `${rocket}Text`,
      ...['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(kind => [`${rocket}${kind}`, `_${rocket}${kind}`]),
      ...(i === 4 ? [`${rocket}EndBattleText.prompt_end`] : []),
    ];
  }).flat(),
  // D4 checkpoint-05: B2F's Rocket and both B3F Rockets use generic trainer text.
  ...['RocketHideoutB2FRocket', 'RocketHideoutB3FRocket1'].flatMap(rocket => [
    `${rocket}Text`,
    ...['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(kind => [`${rocket}${kind}`, `_${rocket}${kind}`]),
  ]),
  'RocketHideoutB3FRocket2Text',
  'RocketHideoutB3FRocket2BattleText', '_RocketHideout3BattleText',
  'RocketHideoutB3FRocket2EndBattleText', '_RocketHideout3EndBattleText3',
  'RocketHideoutB3FRocket2AfterBattleText', '_RocketHide3AfterBattleText3',
  // D4 checkpoint-06a: B4F's 13 pointer targets and their far children, plus the elevator key prompt.
  ...[
    'RocketHideoutB4FGiovanniText', 'RocketHideoutB4FGiovanniText.ImpressedYouGotHereText',
    'RocketHideoutB4FGiovanniText.WhatCannotBeText', 'RocketHideoutB4FGiovanniHopeWeMeetAgainText',
    'RocketHideoutB4FJessieJamesText', 'RocketHideoutB4FText11', 'RocketHideoutB4FText12',
    'RocketHideoutB4FJessieJamesEndBattleText', 'RocketHideoutB4FText13', 'RocketHideoutB4FRocketText',
    'RocketHideoutB4FRocketBattleText', 'RocketHideoutB4FRocketEndBattleText',
    'RocketHideoutB4FRocketAfterBattleText',
    'RocketHideoutB4FRocketAfterBattleText.Text', '_RocketHideoutB4FGiovanniImpressedYouGotHereText',
    '_RocketHideoutB4FGiovanniWhatCannotBeText', '_RocketHideoutB4FGiovanniHopeWeMeetAgainText',
    '_RocketHideoutJessieJamesText1', '_RocketHideoutJessieJamesText2', '_RocketHideoutJessieJamesText3',
    '_RocketHideoutJessieJamesText4', '_RocketHideoutB4FRocketBattleText',
    '_RocketHideoutB4FRocketEndBattleText', '_RocketHideoutB4FRocketAfterBattleText',
    'RocketHideoutElevatorText', 'RocketHideoutElevatorText.AppearsToNeedKeyText',
    '_RocketHideoutElevatorAppearsToNeedKeyText',
  ],
  // F1 checkpoint-01: Route 11's ten trainer rows, sign, gate guard, aide/binoculars, and field Itemfinder texts.
  ...['Gambler1', 'Gambler2', 'Youngster1', 'SuperNerd1', 'Youngster2', 'Gambler3', 'Gambler4',
    'Youngster3', 'SuperNerd2', 'Youngster4'].flatMap(who =>
    ['BattleText', 'EndBattleText', 'AfterBattleText'].flatMap(kind =>
      [`Route11${who}${kind}`, who === 'Youngster2' && kind === 'AfterBattleText'
        ? '_Route11Youngster2AfterBattleText5'
        : `_Route11${who}${kind}`])),
  'Route11DiglettsCaveSignText', '_Route11DiglettsCaveSignText',
  'Route11Gate1FGuardText', '_Route11Gate1FGuardText',
  'Route11Gate2FOaksAideText.ItemfinderDescriptionText', '_Route11Gate2FOaksAideItemfinderDescriptionText',
  'Route11Gate2FLeftBinocularsText.SnorlaxText', '_Route11Gate2FLeftBinocularsSnorlaxText',
  'Route11Gate2FLeftBinocularsText.NoSnorlaxText', '_Route11Gate2FLeftBinocularsNoSnorlaxText',
  'Route11Gate2FRightBinocularsText.Text', '_Route11Gate2FRightBinocularsText',
  'ItemfinderFoundItemText', '_ItemfinderFoundItemText',
  'ItemfinderFoundNothingText', '_ItemfinderFoundNothingText',
  // F1 checkpoint-02: all new Route13-15, gate and binocular text symbols are later map programs.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?Route(?:13|14|15)/.test(label)).map(([label]) => label),
  // F1 checkpoint-03: Fuchsia City and its five in-scope buildings add map text roots and their far children.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?Fuchsia/.test(label)).map(([label]) => label),
  // F1 checkpoint-04a: Route17 adds ten trainer headers and six sign text roots with their far children.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?Route17/.test(label)).map(([label]) => label),
  // F1 checkpoint-04b: Route18 and its two gate floors add trainer, sign, guard, trade and binocular text.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?Route18/.test(label)).map(([label]) => label),
  // F2 checkpoint-01: Gate and Center text, including Safari timing and game-over messages.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:SafariZone(?:Gate|Center|East|North|West|SecretHouse|LowCost|EntranceGiveOneBall)|TimesUpText|GameOverText)/.test(label)).map(([label]) => label),
  // F2 checkpoint-03: WardensHouse programs only.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?WardensHouse/.test(label)).map(([label]) => label),
  // F2 checkpoint-05: Route 16 Fly House's five pointer targets and their far children.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?Route16FlyHouse/.test(label)).map(([label]) => label),
  // G1 checkpoint-01: all five Saffron maps' text_far roots and children, including the bench and TM29 texts.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:SaffronCity|SaffronPokecenter|SaffronMart|SaffronPidgeyHouse|MrPsychicsHouse)/.test(label))
    .map(([label]) => label),
  // G2 checkpoint-02: Sabrina's Gym, all seven trainer triples, the guide and the TM46 explanation child.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?SaffronGym/.test(label)).map(([label]) => label),
  '_TM46ExplanationText',
  // G1 checkpoint-03/04: exact Silph floor prefixes plus CardKey and 11F roots with their FAR children.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?SilphCo(?:[1-9]|10|11)F/.test(label)
    || /^_?CardKey(?:SuccessText\d*|FailText)$/.test(label)).map(([label]) => label),
  // 11F's scripted pair text roots and children omit the floor number in the cartridge labels.
  'SilphCoJessieJamesText2', '_SilphCoJessieJamesText1', '_SilphCoJessieJamesText2',
  'SilphCoJessieJamesText3', '_SilphCoJessieJamesText3', 'SilphCoJessieJamesText4', '_SilphCoJessieJamesText4',
  // G2 checkpoint-01: both Copycat house floors and the Fighting Dojo text roots and children.
  ...TEXT_PROGRAM_SYMBOLS.filter(([label]) => /^_?(?:CopycatsHouse|FightingDojo)/.test(label)).map(([label]) => label),
  'EnemiesOnEverySideText', '_EnemiesOnEverySideText',
  'WhatGoesAroundComesAroundText', '_WhatGoesAroundComesAroundText',
];

export const WARDEN_STRENGTH_PROGRAMS: readonly string[] = [
  '_UsedStrengthText', '_CanMoveBouldersText',
];

/** Shared field collision text used by the WardensHouse boulder. */
export const BOULDER_TEXT_PROGRAMS: readonly string[] = ['BoulderText', '_BoulderText'];

/** The same slice's TextPointers tables. */
export const LATER_MAP_TABLES: readonly string[] = ['DiglettsCave_TextPointers', 'DiglettsCaveRoute11_TextPointers', 'Route3_TextPointers',
  'Route4_TextPointers', 'Route24_TextPointers', 'Route25_TextPointers', 'BillsHouse_TextPointers', 'MtMoon1F_TextPointers', 'MtMoonB1F_TextPointers', 'MtMoonB2F_TextPointers', 'MtMoonPokecenter_TextPointers',
  'Museum1F_TextPointers', 'Museum2F_TextPointers', 'PewterGym_TextPointers', 'CeruleanGym_TextPointers',
  'CeruleanCity_TextPointers', 'CeruleanPokecenter_TextPointers', 'CeruleanMart_TextPointers',
  'CeruleanTrashedHouse_TextPointers', 'CeruleanBadgeHouse_TextPointers',
  'CeruleanMelaniesHouse_TextPointers', 'BikeShop_TextPointers',
  'Route5_TextPointers', 'Daycare_TextPointers', 'Route5Gate_TextPointers', 'UndergroundPathRoute5_TextPointers',
  'Route6_TextPointers', 'Route6Gate_TextPointers', 'UndergroundPathRoute6_TextPointers', 'Route21_TextPointers',
  'Route19_TextPointers', 'Route20_TextPointers', 'SummerBeachHouse_TextPointers',
  'CinnabarIsland_TextPointers', 'CinnabarPokecenter_TextPointers', 'CinnabarMart_TextPointers',
  'CinnabarLab_TextPointers', 'CinnabarLabTradeRoom_TextPointers', 'CinnabarLabMetronomeRoom_TextPointers', 'CinnabarLabFossilRoom_TextPointers',
  // H2 checkpoint-04: Blaine's Gym.
  'CinnabarGym_TextPointers', 'ViridianGym_TextPointers',
  // H2 checkpoint-03a: the four Mansion floors' tables.
  'PokemonMansion1F_TextPointers', 'PokemonMansion2F_TextPointers', 'PokemonMansion3F_TextPointers', 'PokemonMansionB1F_TextPointers',
  'VermilionCity_TextPointers', 'VermilionGym_TextPointers', 'VermilionPokecenter_TextPointers', 'VermilionMart_TextPointers',
  'VermilionDock_TextPointers', 'SSAnne1F_TextPointers', 'SSAnne1FRooms_TextPointers', 'SSAnneB1F_TextPointers',
  'SSAnneB1FRooms_TextPointers', 'SSAnneKitchen_TextPointers', 'SSAnne2F_TextPointers', 'SSAnne2FRooms_TextPointers',
  'SSAnne3F_TextPointers', 'SSAnneBow_TextPointers', 'SSAnneCaptainsRoom_TextPointers',
  'VermilionPidgeyHouse_TextPointers', 'VermilionOldRodHouse_TextPointers', 'VermilionTradeHouse_TextPointers',
  'PokemonFanClub_TextPointers', 'Route9_TextPointers', 'Route10_TextPointers', 'RockTunnelPokecenter_TextPointers',
  'LavenderTown_TextPointers', 'RockTunnel1F_TextPointers', 'RockTunnelB1F_TextPointers',
  'LavenderPokecenter_TextPointers', 'LavenderMart_TextPointers', 'MrFujisHouse_TextPointers',
  'LavenderCuboneHouse_TextPointers', 'NameRatersHouse_TextPointers',
  'PokemonTower1F_TextPointers', 'PokemonTower2F_TextPointers', 'PokemonTower3F_TextPointers', 'PokemonTower4F_TextPointers',
  'PokemonTower5F_TextPointers', 'PokemonTower6F_TextPointers', 'PokemonTower7F_TextPointers',
  'Route7_TextPointers', 'Route8_TextPointers', 'Route7Gate_TextPointers', 'Route8Gate_TextPointers',
  'UndergroundPathRoute7_TextPointers', 'UndergroundPathRoute8_TextPointers',
  'CeladonCity_TextPointers', 'CeladonPokecenter_TextPointers', 'CeladonDiner_TextPointers',
  'CeladonChiefHouse_TextPointers', 'CeladonHotel_TextPointers', 'Route16_TextPointers',
  'Route16Gate1F_TextPointers', 'Route16Gate2F_TextPointers', 'Route12_TextPointers',
  'Route12Gate1F_TextPointers', 'Route12Gate2F_TextPointers',
  'CeladonMansion1F_TextPointers', 'CeladonMansion2F_TextPointers', 'CeladonMansion3F_TextPointers',
  'CeladonMansionRoof_TextPointers', 'CeladonMansionRoofHouse_TextPointers',
  'CeladonMart1F_TextPointers', 'CeladonMart2F_TextPointers', 'CeladonMart3F_TextPointers',
  'CeladonMart4F_TextPointers', 'CeladonMart5F_TextPointers', 'CeladonMartRoof_TextPointers', 'CeladonMartElevator_TextPointers',
  'CeladonGym_TextPointers', 'FuchsiaGym_TextPointers', 'GameCorner_TextPointers', 'GameCornerPrizeRoom_TextPointers', 'RocketHideoutB1F_TextPointers',
  'RocketHideoutB2F_TextPointers', 'RocketHideoutB3F_TextPointers',
  'RocketHideoutB4F_TextPointers', 'RocketHideoutElevator_TextPointers',
  'Route11_TextPointers', 'Route11Gate1F_TextPointers', 'Route11Gate2F_TextPointers',
  'Route13_TextPointers', 'Route14_TextPointers', 'Route15_TextPointers',
  'Route15Gate1F_TextPointers', 'Route15Gate2F_TextPointers',
  'FuchsiaCity_TextPointers', 'FuchsiaMart_TextPointers', 'FuchsiaBillsGrandpasHouse_TextPointers',
  'FuchsiaPokecenter_TextPointers', 'FuchsiaMeetingRoom_TextPointers', 'FuchsiaGoodRodHouse_TextPointers', 'Route17_TextPointers',
  'Route18_TextPointers', 'Route18Gate1F_TextPointers', 'Route18Gate2F_TextPointers',
  'SafariZoneGate_TextPointers', 'SafariZoneCenter_TextPointers', 'SafariZoneEast_TextPointers',
  'SafariZoneNorth_TextPointers', 'SafariZoneWest_TextPointers', 'SafariZoneCenterRestHouse_TextPointers',
  'SafariZoneSecretHouse_TextPointers', 'SafariZoneWestRestHouse_TextPointers', 'SafariZoneEastRestHouse_TextPointers',
  'SafariZoneNorthRestHouse_TextPointers', 'WardensHouse_TextPointers', 'Route16FlyHouse_TextPointers',
  'SaffronCity_TextPointers', 'SaffronPokecenter_TextPointers', 'SaffronMart_TextPointers',
  'SaffronPidgeyHouse_TextPointers', 'MrPsychicsHouse_TextPointers',
  'SilphCo1F_TextPointers', 'SilphCo2F_TextPointers', 'SilphCo3F_TextPointers', 'SilphCo4F_TextPointers', 'SilphCo5F_TextPointers',
  'SilphCo6F_TextPointers', 'SilphCo7F_TextPointers', 'SilphCo8F_TextPointers', 'SilphCo9F_TextPointers', 'SilphCo10F_TextPointers',
  'SilphCo11F_TextPointers',
  'SilphCoElevator_TextPointers', 'CopycatsHouse1F_TextPointers', 'CopycatsHouse2F_TextPointers', 'FightingDojo_TextPointers', 'SaffronGym_TextPointers',
  // H1 checkpoint-02a: the five Seafoam floors' tables (the floors' BoulderText calls are the shared field text).
  'SeafoamIslands1F_TextPointers', 'SeafoamIslandsB1F_TextPointers', 'SeafoamIslandsB2F_TextPointers',
  'SeafoamIslandsB3F_TextPointers', 'SeafoamIslandsB4F_TextPointers',
  'Route22Gate_TextPointers', 'Route23_TextPointers',
  // I1 checkpoint-04a: Victory Road's three floors; I2 checkpoint-01: the lobby and first three Elite Four rooms.
  'VictoryRoad1F_TextPointers', 'VictoryRoad2F_TextPointers', 'VictoryRoad3F_TextPointers',
  'IndigoPlateauLobby_TextPointers', 'LoreleisRoom_TextPointers', 'BrunosRoom_TextPointers', 'AgathasRoom_TextPointers',
  // I2 checkpoint-02: Lance's room and the Champion's room.
  'LancesRoom_TextPointers', 'ChampionsRoom_TextPointers'];

/** A copy of `record` without the keys in `keys`. */
export function without<T>(record: Record<string, T>, keys: readonly string[]): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));
}

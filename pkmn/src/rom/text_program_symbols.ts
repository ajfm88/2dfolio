// Text programs extracted for A5b (notes/23-a5b-plan.md §4.1, DECISIONS #45).
// Transcribed from pret's pokeyellow.sym (`git -C refs/pokeyellow show origin/symbols:pokeyellow.sym`)
// by a dev-time audit of the in-scope callers' ASM: every program they print (their own
// text labels, plus `ld hl, Label` references), and every `text_far` child reachable from them.
// Programs that open with `text_asm` are TypeScript handlers and aren't listed.
// [label, bank, address, root]. A root is printed by a caller from the first text row; the
// rest are only reached through `text_far`. The extractor reads each from the ROM; a FAR
// pointer to an address not listed here fails extraction.
// Added by hand from the same sym file: the home-bank map signs (home/overworld_text.asm, for the
// TextPointers call table), and the Mart greeting, party menu messages and item field/toss texts
// that the current menus show (home/text_script.asm, engine/menus/party_menu.asm,
// engine/items/item_effects.asm), and the medicine results in PartyMenuItemUseMessagePointers
// (party_menu.asm; RareCandyText waits for its item, A5b1 review R-1).

const ROCK_TUNNEL_TRAINER_TEXTS = [
  ['RockTunnel1FHiker1BattleText', 0x4629, 0x28, 0x563f],
  ['RockTunnel1FHiker1EndBattleText', 0x462e, 0x28, 0x5662],
  ['RockTunnel1FHiker1AfterBattleText', 0x4633, 0x28, 0x5671],
  ['RockTunnel1FHiker2BattleText', 0x4638, 0x28, 0x56a1],
  ['RockTunnel1FHiker2EndBattleText', 0x463d, 0x28, 0x56c0],
  ['RockTunnel1FHiker2AfterBattleText', 0x4642, 0x28, 0x56ed],
  ['RockTunnel1FHiker3BattleText', 0x4647, 0x28, 0x572c],
  ['RockTunnel1FHiker3EndBattleText', 0x464c, 0x28, 0x575e],
  ['RockTunnel1FHiker3AfterBattleText', 0x4651, 0x28, 0x5767],
  ['RockTunnel1FSuperNerdBattleText', 0x4656, 0x28, 0x5787],
  ['RockTunnel1FSuperNerdEndBattleText', 0x465b, 0x28, 0x579f],
  ['RockTunnel1FSuperNerdAfterBattleText', 0x4660, 0x28, 0x57ab],
  ['RockTunnel1FCooltrainerF1BattleText', 0x4665, 0x28, 0x57ce],
  ['RockTunnel1FCooltrainerF1EndBattleText', 0x466a, 0x28, 0x57f9],
  ['RockTunnel1FCooltrainerF1AfterBattleText', 0x466f, 0x28, 0x580b],
  ['RockTunnel1FCooltrainerF2BattleText', 0x4674, 0x28, 0x582b],
  ['RockTunnel1FCooltrainerF2EndBattleText', 0x4679, 0x28, 0x5846],
  ['RockTunnel1FCooltrainerF2AfterBattleText', 0x467e, 0x28, 0x5857],
  ['RockTunnel1FCooltrainerF3BattleText', 0x4683, 0x28, 0x5876],
  ['RockTunnel1FCooltrainerF3EndBattleText', 0x4688, 0x28, 0x5892],
  ['RockTunnel1FCooltrainerF3AfterBattleText', 0x468d, 0x28, 0x58a2],
  ['RockTunnelB1FCooltrainerF1BattleText', 0x6334, 0x27, 0x5b19],
  ['RockTunnelB1FCooltrainerF1EndBattleText', 0x6339, 0x27, 0x5b3f],
  ['RockTunnelB1FCooltrainerF1AfterBattleText', 0x633e, 0x27, 0x5b55],
  ['RockTunnelB1FHiker1BattleText', 0x6343, 0x27, 0x5b6a],
  ['RockTunnelB1FHiker1EndBattleText', 0x6348, 0x27, 0x5b8a],
  ['RockTunnelB1FHiker1AfterBattleText', 0x634d, 0x27, 0x5b9e],
  ['RockTunnelB1FSuperNerd1BattleText', 0x6352, 0x27, 0x5bc7],
  ['RockTunnelB1FSuperNerd1EndBattleText', 0x6357, 0x27, 0x5be9],
  ['RockTunnelB1FSuperNerd1AfterBattleText', 0x635c, 0x27, 0x5c00],
  ['RockTunnelB1FSuperNerd2BattleText', 0x6361, 0x27, 0x5c2b],
  ['RockTunnelB1FSuperNerd2EndBattleText', 0x6366, 0x27, 0x5c4f],
  ['RockTunnelB1FSuperNerd2AfterBattleText', 0x636b, 0x27, 0x5c62],
  ['RockTunnelB1FHiker2BattleText', 0x6370, 0x27, 0x5c8d],
  ['RockTunnelB1FHiker2EndBattleText', 0x6375, 0x27, 0x5cb8],
  ['RockTunnelB1FHiker2AfterBattleText', 0x637a, 0x27, 0x5cdc],
  ['RockTunnelB1FCooltrainerF2BattleText', 0x637f, 0x27, 0x5d0c],
  ['RockTunnelB1FCooltrainerF2EndBattleText', 0x6384, 0x27, 0x5d3b],
  ['RockTunnelB1FCooltrainerF2AfterBattleText', 0x6389, 0x27, 0x5d48],
  ['RockTunnelB1FHiker3BattleText', 0x638e, 0x27, 0x5d73],
  ['RockTunnelB1FHiker3EndBattleText', 0x6393, 0x27, 0x5d90],
  ['RockTunnelB1FHiker3AfterBattleText', 0x6398, 0x27, 0x5d9d],
  ['RockTunnelB1FSuperNerd3BattleText', 0x639d, 0x27, 0x5dc4],
  ['RockTunnelB1FSuperNerd3EndBattleText', 0x63a2, 0x27, 0x5ddf],
  ['RockTunnelB1FSuperNerd3AfterBattleText', 0x63a7, 0x27, 0x5df4],
] as const;


export const TEXT_PROGRAM_SYMBOLS: readonly (readonly [string, number, number, boolean])[] = [
  // E2 checkpoint-03: every direct PrintText target in DaycareGentlemanText and its far strings.
  ["DaycareGentlemanAllRightThenText", 0x15, 0x6469, true], // both text_far calls in one PrintText box
  ["_DaycareGentlemanIntroText", 0x28, 0x51a1, true],
  ["_DaycareGentlemanWhichMonText", 0x28, 0x51e0, true],
  ["_DaycareGentlemanWillLookAfterMonText", 0x28, 0x51fc, true],
  ["_DaycareGentlemanComeSeeMeInAWhileText", 0x28, 0x5225, true],
  ["_DaycareGentlemanMonHasGrownText", 0x28, 0x523e, true],
  ["_DaycareGentlemanOweMoneyText", 0x28, 0x5289, true],
  ["_DaycareGentlemanGotMonBackText", 0x28, 0x52ba, true],
  ["_DaycareGentlemanMonNeedsMoreTimeText", 0x28, 0x52cd, true],
  ["_DaycareGentlemanAllRightThenText", 0x28, 0x5305, true],
  ["_DaycareGentlemanComeAgainText", 0x28, 0x5318, true],
  ["_DaycareGentlemanNoRoomForMonText", 0x28, 0x5325, true],
  ["_DaycareGentlemanOnlyHaveOneMonText", 0x28, 0x5346, true],
  ["_DaycareGentlemanCantAcceptMonWithHMText", 0x28, 0x5368, true],
  ["_DaycareGentlemanHeresYourMonText", 0x28, 0x5395, true],
  ["_DaycareGentlemanNotEnoughMoneyText", 0x28, 0x53b2, true],
  // D4 checkpoint-03a: slot play, bet and spin texts; 03b's match/reward texts are extracted now too.
  ["_PlaySlotMachineText", 0x27, 0x5f58, true], ["_OutOfCoinsSlotMachineText", 0x27, 0x5f77, true],
  ["_BetHowManySlotMachineText", 0x27, 0x5f90, true], ["_StartSlotMachineText", 0x27, 0x5fa5, true],
  ["_NotEnoughCoinsSlotMachineText", 0x27, 0x5fad, true], ["_OneMoreGoSlotMachineText", 0x27, 0x5fc0, true],
  ["_LinedUpText", 0x27, 0x5fcf, true], ["_NotThisTimeText", 0x27, 0x5fef, true], ["_YeahText", 0x27, 0x5fff, true],
  // D1 checkpoint-01: Route 9, Route 10 and Rock Tunnel Pokecenter (notes/287 section 3).
  ["Route9CooltrainerF1BattleText", 0x15, 0x57A6, true], ["Route9CooltrainerF1EndBattleText", 0x15, 0x57AB, true], ["Route9CooltrainerF1AfterBattleText", 0x15, 0x57B0, true],
  ["Route9AJBattleText", 0x15, 0x57B5, true], ["Route9AJEndBattleText", 0x15, 0x57BA, true], ["Route9AJAfterBattleText", 0x15, 0x57BF, true],
  ["Route9CooltrainerM2BattleText", 0x15, 0x57C4, true], ["Route9CooltrainerM2EndBattleText", 0x15, 0x57C9, true], ["Route9CooltrainerM2AfterBattleText", 0x15, 0x57CE, true],
  ["Route9CooltrainerF2BattleText", 0x15, 0x57D3, true], ["Route9CooltrainerF2EndBattleText", 0x15, 0x57D8, true], ["Route9CooltrainerF2AfterBattleText", 0x15, 0x57DD, true],
  ["Route9Hiker1BattleText", 0x15, 0x57E2, true], ["Route9Hiker1EndBattleText", 0x15, 0x57E7, true], ["Route9Hiker1AfterBattleText", 0x15, 0x57EC, true],
  ["Route9Hiker2BattleText", 0x15, 0x57F1, true], ["Route9Hiker2EndBattleText", 0x15, 0x57F6, true], ["Route9Hiker2AfterBattleText", 0x15, 0x57FB, true],
  ["Route9Youngster1BattleText", 0x15, 0x5800, true], ["Route9Youngster1EndBattleText", 0x15, 0x5805, true], ["Route9Youngster1AfterBattleText", 0x15, 0x580A, true],
  ["Route9Hiker3BattleText", 0x15, 0x580F, true], ["Route9Hiker3EndBattleText", 0x15, 0x5814, true], ["Route9Hiker3AfterBattleText", 0x15, 0x5819, true],
  ["Route9Youngster2BattleText", 0x15, 0x581E, true], ["Route9Youngster2EndBattleText", 0x15, 0x5823, true], ["Route9Youngster2AfterBattleText", 0x15, 0x5828, true],
  ["Route9SignText", 0x15, 0x582D, true],
  ["_Route9CooltrainerF1BattleText", 0x28, 0x78F0, false], ["_Route9CooltrainerF1EndBattleText", 0x28, 0x7915, false], ["_Route9CooltrainerF1AfterBattleText", 0x28, 0x7927, false],
  ["_Route9AJBattleText", 0x28, 0x795E, false], ["_Route9AJEndBattleText", 0x28, 0x7981, false], ["_Route9AJAfterBattleText", 0x28, 0x7995, false],
  ["_Route9CooltrainerM2BattleText", 0x28, 0x79C4, false], ["_Route9CooltrainerM2EndBattleText", 0x28, 0x79F0, false], ["_Route9CooltrainerM2AfterBattleText", 0x28, 0x7A02, false],
  ["_Route9CooltrainerF2BattleText", 0x28, 0x7A23, false], ["_Route9CooltrainerF2EndBattleText", 0x28, 0x7A41, false], ["_Route9CooltrainerF2AfterBattleText", 0x28, 0x7A56, false],
  ["_Route9Hiker1BattleText", 0x28, 0x7A83, false], ["_Route9Hiker1EndBattleText", 0x28, 0x7AA5, false], ["_Route9Hiker1AfterBattleText", 0x28, 0x7AD3, false],
  ["_Route9Hiker2BattleText", 0x28, 0x7B03, false], ["_Route9Hiker2EndBattleText", 0x28, 0x7B28, false], ["_Route9Hiker2AfterBattleText", 0x28, 0x7B35, false],
  ["_Route9Youngster1BattleText", 0x28, 0x7B54, false], ["_Route9Youngster1EndBattleText", 0x28, 0x7B8D, false], ["_Route9Youngster1AfterBattleText", 0x28, 0x7BB0, false],
  ["_Route9Hiker3BattleText", 0x28, 0x7BE5, false], ["_Route9Hiker3EndBattleText", 0x28, 0x7BFF, false], ["_Route9Hiker3AfterBattleText", 0x28, 0x7C1C, false],
  ["_Route9Youngster2BattleText", 0x29, 0x4000, false], ["_Route9Youngster2EndBattleText", 0x29, 0x4018, false], ["_Route9Youngster2AfterBattleText", 0x29, 0x4024, false],
  ["_Route9SignText", 0x29, 0x404C, false],
  ["Route10SuperNerd1BattleText", 0x16, 0x5252, true], ["Route10SuperNerd1EndBattleText", 0x16, 0x5257, true], ["Route10SuperNerd1AfterBattleText", 0x16, 0x525C, true],
  ["Route10Hiker1BattleText", 0x16, 0x526B, true], ["Route10Hiker1EndBattleText", 0x16, 0x5270, true], ["Route10Hiker1AfterBattleText", 0x16, 0x5275, true],
  ["Route10SuperNerd2BattleText", 0x16, 0x5284, true], ["Route10SuperNerd2EndBattleText", 0x16, 0x5289, true], ["Route10SuperNerd2AfterBattleText", 0x16, 0x528E, true],
  ["Route10CooltrainerF1BattleText", 0x16, 0x529D, true], ["Route10CooltrainerF1EndBattleText", 0x16, 0x52A2, true], ["Route10CooltrainerF1AfterBattleText", 0x16, 0x52A7, true],
  ["Route10Hiker2BattleText", 0x16, 0x52B6, true], ["Route10Hiker2EndBattleText", 0x16, 0x52BB, true], ["Route10Hiker2AfterBattleText", 0x16, 0x52C0, true],
  ["Route10CooltrainerF2BattleText", 0x16, 0x52CF, true], ["Route10CooltrainerF2EndBattleText", 0x16, 0x52D4, true], ["Route10CooltrainerF2AfterBattleText", 0x16, 0x52D9, true],
  ["Route10RockTunnelSignText", 0x16, 0x52DE, true], ["Route10PowerPlantSignText", 0x16, 0x52E3, true],
  ["_Route10SuperNerd1BattleText", 0x29, 0x4070, false], ["_Route10SuperNerd1EndBattleText", 0x29, 0x40A8, false], ["_Route10SuperNerd1AfterBattleText", 0x29, 0x40BE, false],
  ["_Route10Hiker1BattleText", 0x29, 0x40DE, false], ["_Route10Hiker1EndBattleText", 0x29, 0x40EF, false], ["_Route10Hiker1AfterBattleText", 0x29, 0x4123, false],
  ["_Route10SuperNerd2BattleText", 0x29, 0x414A, false], ["_Route10SuperNerd2EndBattleText", 0x29, 0x4169, false], ["_Route10SuperNerd2AfterBattleText", 0x29, 0x417A, false],
  ["_Route10CooltrainerF1BattleText", 0x29, 0x419B, false], ["_Route10CooltrainerF1EndBattleText", 0x29, 0x41D7, false], ["_Route10CooltrainerF1AfterBattleText", 0x29, 0x41EC, false],
  ["_Route10Hiker2BattleText", 0x29, 0x4216, false], ["_Route10Hiker2EndBattleText", 0x29, 0x423B, false], ["_Route10Hiker2AfterBattleText", 0x29, 0x4252, false],
  ["_Route10CooltrainerF2BattleText", 0x29, 0x4273, false], ["_Route10CooltrainerF2EndBattleText", 0x29, 0x42A1, false], ["_Route10CooltrainerF2AfterBattleText", 0x29, 0x42B3, false],
  ["_Route10RockTunnelSignText", 0x29, 0x4303, false], ["_Route10PowerPlantSignText", 0x29, 0x4310, false],
  ["RockTunnelPokecenterGentlemanText", 0x12, 0x534D, true], ["RockTunnelPokecenterFisherText", 0x12, 0x5352, true],
  ["_RockTunnelPokecenterGentlemanText", 0x28, 0x55C5, false], ["_RockTunnelPokecenterFisherText", 0x28, 0x561B, false],
  ["RockTunnelPokecenterBenchGuyText", 0x18, 0x6694, true], ["_RockTunnelPokecenterGuyText", 0x27, 0x61C5, false],
  // Route 25 trainer header texts and their far bodies.
  ["Route25Youngster1BattleText", 0x14, 0x5740, true],
  ["Route25Youngster1EndBattleText", 0x14, 0x5745, true],
  ["Route25Youngster1AfterBattleText", 0x14, 0x574a, true],
  ["Route25Youngster2BattleText", 0x14, 0x574f, true],
  ["Route25Youngster2EndBattleText", 0x14, 0x5754, true],
  ["Route25Youngster2AfterBattleText", 0x14, 0x5759, true],
  ["Route25CooltrainerMBattleText", 0x14, 0x575e, true],
  ["Route25CooltrainerMEndBattleText", 0x14, 0x5763, true],
  ["Route25CooltrainerMAfterBattleText", 0x14, 0x5768, true],
  ["Route25CooltrainerF1BattleText", 0x14, 0x576d, true],
  ["Route25CooltrainerF1EndBattleText", 0x14, 0x5772, true],
  ["Route25CooltrainerF1AfterBattleText", 0x14, 0x5777, true],
  ["Route25Youngster3BattleText", 0x14, 0x577c, true],
  ["Route25Youngster3EndBattleText", 0x14, 0x5781, true],
  ["Route25Youngster3AfterBattleText", 0x14, 0x5786, true],
  ["Route25CooltrainerF2BattleText", 0x14, 0x578b, true],
  ["Route25CooltrainerF2EndBattleText", 0x14, 0x5790, true],
  ["Route25CooltrainerF2AfterBattleText", 0x14, 0x5795, true],
  ["Route25Hiker1BattleText", 0x14, 0x579a, true],
  ["Route25Hiker1EndBattleText", 0x14, 0x579f, true],
  ["Route25Hiker1AfterBattleText", 0x14, 0x57a4, true],
  ["Route25Hiker2BattleText", 0x14, 0x57a9, true],
  ["Route25Hiker2EndBattleText", 0x14, 0x57ae, true],
  ["Route25Hiker2AfterBattleText", 0x14, 0x57b3, true],
  ["Route25Hiker3BattleText", 0x14, 0x57b8, true],
  ["Route25Hiker3EndBattleText", 0x14, 0x57bd, true],
  ["Route25Hiker3AfterBattleText", 0x14, 0x57c2, true],
  ["_Route25Youngster1BattleText", 0x29, 0x7249, false],
  ["_Route25Youngster1EndBattleText", 0x29, 0x7270, false],
  ["_Route25Youngster1AfterBattleText", 0x29, 0x727f, false],
  ["_Route25Youngster2BattleText", 0x29, 0x72bd, false],
  ["_Route25Youngster2EndBattleText", 0x29, 0x72fa, false],
  ["_Route25Youngster2AfterBattleText", 0x29, 0x7307, false],
  ["_Route25CooltrainerMBattleText", 0x29, 0x733b, false],
  ["_Route25CooltrainerMEndBattleText", 0x29, 0x7362, false],
  ["_Route25CooltrainerMAfterBattleText", 0x29, 0x7370, false],
  ["_Route25CooltrainerF1BattleText", 0x29, 0x7394, false],
  ["_Route25CooltrainerF1EndBattleText", 0x29, 0x73b0, false],
  ["_Route25CooltrainerF1AfterBattleText", 0x29, 0x73c0, false],
  ["_Route25Youngster3BattleText", 0x29, 0x73e3, false],
  ["_Route25Youngster3EndBattleText", 0x29, 0x73ff, false],
  ["_Route25Youngster3AfterBattleText", 0x29, 0x7414, false],
  ["_Route25CooltrainerF2BattleText", 0x29, 0x744c, false],
  ["_Route25CooltrainerF2EndBattleText", 0x29, 0x7477, false],
  ["_Route25CooltrainerF2AfterBattleText", 0x29, 0x748b, false],
  ["_Route25Hiker1BattleText", 0x29, 0x74bb, false],
  ["_Route25Hiker1EndBattleText", 0x29, 0x74e8, false],
  ["_Route25Hiker1AfterBattleText", 0x29, 0x74fa, false],
  ["_Route25Hiker2BattleText", 0x29, 0x751f, false],
  ["_Route25Hiker2EndBattleText", 0x29, 0x754c, false],
  ["_Route25Hiker2AfterBattleText", 0x29, 0x7559, false],
  ["_Route25Hiker3BattleText", 0x29, 0x7585, false],
  ["_Route25Hiker3EndBattleText", 0x29, 0x75b2, false],
  ["_Route25Hiker3AfterBattleText", 0x29, 0x75c4, false],
  ["Route25BillSignText", 0x14, 0x57c7, true],
  ["_Route25BillSignText", 0x29, 0x75f5, false],
  ["BillsHouseBillDontLeaveText", 0x07, 0x624f, true],
  ["BillsHousePrintBillPokemonText.ImNotAPokemonText", 0x3c, 0x643b, true],
  ["BillsHousePrintBillPokemonText.UseSeparationSystemText", 0x3c, 0x6440, true],
  ["BillsHousePrintBillPokemonText.NoYouGottaHelpText", 0x3c, 0x6445, true],
  ["BillsHousePrintBillSSTicketText.ThankYouText", 0x3c, 0x648c, true],
  ["BillsHousePrintBillSSTicketText.SSTicketReceivedText", 0x3c, 0x6491, true],
  ["BillsHousePrintBillSSTicketText.SSTicketNoRoomText", 0x3c, 0x6498, true],
  ["BillsHousePrintBillSSTicketText.WhyDontYouGoInsteadOfMeText", 0x3c, 0x649d, true],
  ["BillsHousePrintBillCheckOutMyRarePokemonText.text", 0x3c, 0x64a9, true],
  ["BillsHouseMonitorText", 0x07, 0x65b8, true],
  ["BillsHouseInitiatedText", 0x07, 0x65bd, true],
  ["BillsHousePokemonListText1", 0x07, 0x6654, true],
  ["BillsHousePokemonListText2", 0x07, 0x667f, true],
  ["_BillsHouseMonitorText", 0x27, 0x6880, false],
  ["_BillsHouseInitiatedText", 0x27, 0x68ac, false],
  ["_BillsHousePokemonListText1", 0x27, 0x68d6, false],
  ["_BillsHousePokemonListText2", 0x27, 0x68f1, false],
  ["_BillsHouseBillDontLeaveText", 0x28, 0x685a, false],
  ["_BillsHouseBillImNotAPokemonText", 0x28, 0x6879, false],
  ["_BillsHouseBillUseSeparationSystemText", 0x28, 0x6957, false],
  ["_BillsHouseBillNoYouGottaHelpText", 0x28, 0x69a3, false],
  ["_BillsHouseBillThankYouText", 0x28, 0x6a07, false],
  ["_SSTicketReceivedText", 0x28, 0x6aab, false],
  ["_SSTicketNoRoomText", 0x28, 0x6ac2, false],
  ["_BillsHouseBillWhyDontYouGoInsteadOfMeText", 0x28, 0x6ae2, false],
  ["_BillsHouseBillCheckOutMyRarePokemonText", 0x28, 0x6b91, false],
  // C1 checkpoint-01: Route 5's sign (text/Route5.asm) and the Saffron guard's texts (text/SaffronGates.asm).
  // The guard's text_asm handler prints the three roots below; the drink texts are its three outcomes.
  ["Route5UndergroundPathSignText", 0x15, 0x56cb, true],
  ["_Route5UndergroundPathSignText", 0x28, 0x721a, false],
  ["SaffronGateGuardGeeImThirstyText", 0x07, 0x58f1, true],
  ["_SaffronGateGuardGeeImThirstyText", 0x28, 0x5066, false],
  ["SaffronGateGuardGiveDrinkText", 0x07, 0x58f6, true],
  ["_SaffronGateGuardImParchedText", 0x28, 0x50b4, false],
  ["_SaffronGateGuardYouCanGoOnThroughText", 0x28, 0x50fa, false],
  ["SaffronGateGuardThanksForTheDrinkText", 0x07, 0x5900, true],
  ["_SaffronGateGuardThanksForTheDrinkText", 0x28, 0x5180, false],
  // C1 checkpoint-02: Route 6's sign (text/Route6.asm), its six trainers' before-battle, won and after-battle texts
  // (scripts/Route6.asm; the header's won and lost pointers are both the EndBattleText root) and the Underground Path
  // girl (text/UndergroundPathRoute6.asm). Route6Gate's texts are the Saffron guard's, listed above.
  ["Route6UndergroundPathSignText", 0x16, 0x504d, true],
  ["_Route6UndergroundPathSignText", 0x28, 0x74a7, false],
  ["Route6CooltrainerM1BattleText", 0x16, 0x4fc1, true],
  ["Route6CooltrainerM1EndBattleText", 0x16, 0x4fc6, true],
  ["Route6CooltrainerM1AfterBattleText", 0x16, 0x4fcb, true],
  ["_Route6CooltrainerM1BattleText", 0x28, 0x724b, false],
  ["_Route6CooltrainerM1EndBattleText", 0x28, 0x7277, false],
  ["_Route6CooltrainerM1AfterBattleText", 0x28, 0x728c, false],
  ["Route6CooltrainerF1BattleText", 0x16, 0x4fda, true],
  ["Route6CooltrainerF1EndBattleText", 0x16, 0x4fdf, true],
  ["Route6CooltrainerF1AfterBattleText", 0x16, 0x4fe4, true],
  ["_Route6CooltrainerF1BattleText", 0x28, 0x72af, false],
  ["_Route6CooltrainerF1EndBattleText", 0x28, 0x72d9, false],
  ["_Route6CooltrainerF1AfterBattleText", 0x28, 0x72ef, false],
  ["Route6Youngster1BattleText", 0x16, 0x4ff3, true],
  ["Route6Youngster1EndBattleText", 0x16, 0x4ff8, true],
  ["Route6Youngster1AfterBattleText", 0x16, 0x4ffd, true],
  ["_Route6Youngster1BattleText", 0x28, 0x7326, false],
  ["_Route6Youngster1EndBattleText", 0x28, 0x7347, false],
  ["_Route6Youngster1AfterBattleText", 0x28, 0x735b, false],
  ["Route6CooltrainerM2BattleText", 0x16, 0x500c, true],
  ["Route6CooltrainerM2EndBattleText", 0x16, 0x5011, true],
  ["Route6CooltrainerM2AfterBattleText", 0x16, 0x5016, true],
  ["_Route6CooltrainerM2BattleText", 0x28, 0x738e, false],
  ["_Route6CooltrainerM2EndBattleText", 0x28, 0x73ac, false],
  ["_Route6CooltrainerM2AfterBattleText", 0x28, 0x73bf, false],
  ["Route6CooltrainerF2BattleText", 0x16, 0x5025, true],
  ["Route6CooltrainerF2EndBattleText", 0x16, 0x502a, true],
  ["Route6CooltrainerF2AfterBattleText", 0x16, 0x502f, true],
  ["_Route6CooltrainerF2BattleText", 0x28, 0x73ed, false],
  ["_Route6CooltrainerF2EndBattleText", 0x28, 0x7406, false],
  ["_Route6CooltrainerF2AfterBattleText", 0x28, 0x7418, false],
  ["Route6Youngster2BattleText", 0x16, 0x503e, true],
  ["Route6Youngster2EndBattleText", 0x16, 0x5043, true],
  ["Route6Youngster2AfterBattleText", 0x16, 0x5048, true],
  ["_Route6Youngster2BattleText", 0x28, 0x7444, false],
  ["_Route6Youngster2EndBattleText", 0x28, 0x746e, false],
  ["_Route6Youngster2AfterBattleText", 0x28, 0x7481, false],
  ["UndergroundPathRoute6GirlText", 0x17, 0x5604, true],
  ["_UndergroundPathRoute6GirlText", 0x28, 0x53d0, false],
  // D3 checkpoint-01: Routes 7–8, the two entrance texts and Route 8's nine trainer headers.
  ["Route7UndergroundPathSignText", 0x12, 0x40f1, true],
  ["_Route7UndergroundPathSignText", 0x28, 0x74d8, false],
  ["Route8SuperNerd1BattleText", 0x16, 0x50f6, true],
  ["Route8SuperNerd1EndBattleText", 0x16, 0x50fb, true],
  ["Route8SuperNerd1AfterBattleText", 0x16, 0x5100, true],
  ["_Route8SuperNerd1BattleText", 0x28, 0x7507, false],
  ["_Route8SuperNerd1EndBattleText", 0x28, 0x7533, false],
  ["_Route8SuperNerd1AfterBattleText", 0x28, 0x7542, false],
  ["Route8Gambler1BattleText", 0x16, 0x510f, true],
  ["Route8Gambler1EndBattleText", 0x16, 0x5114, true],
  ["Route8Gambler1AfterBattleText", 0x16, 0x5119, true],
  ["_Route8Gambler1BattleText", 0x28, 0x7564, false],
  ["_Route8Gambler1EndBattleText", 0x28, 0x7584, false],
  ["_Route8Gambler1AfterBattleText", 0x28, 0x759a, false],
  ["Route8SuperNerd2BattleText", 0x16, 0x5128, true],
  ["Route8SuperNerd2EndBattleText", 0x16, 0x512d, true],
  ["Route8SuperNerd2AfterBattleText", 0x16, 0x5132, true],
  ["_Route8SuperNerd2BattleText", 0x28, 0x75b9, false],
  ["_Route8SuperNerd2EndBattleText", 0x28, 0x75dc, false],
  ["_Route8SuperNerd2AfterBattleText", 0x28, 0x75ee, false],
  ["Route8CooltrainerF1BattleText", 0x16, 0x5141, true],
  ["Route8CooltrainerF1EndBattleText", 0x16, 0x5146, true],
  ["Route8CooltrainerF1AfterBattleText", 0x16, 0x514b, true],
  ["_Route8CooltrainerF1BattleText", 0x28, 0x761e, false],
  ["_Route8CooltrainerF1EndBattleText", 0x28, 0x7642, false],
  ["_Route8CooltrainerF1AfterBattleText", 0x28, 0x764e, false],
  ["Route8SuperNerd3BattleText", 0x16, 0x515a, true],
  ["Route8SuperNerd3EndBattleText", 0x16, 0x515f, true],
  ["Route8SuperNerd3AfterBattleText", 0x16, 0x5164, true],
  ["_Route8SuperNerd3BattleText", 0x28, 0x7686, false],
  ["_Route8SuperNerd3EndBattleText", 0x28, 0x76a7, false],
  ["_Route8SuperNerd3AfterBattleText", 0x28, 0x76be, false],
  ["Route8CooltrainerF2BattleText", 0x16, 0x5173, true],
  ["Route8CooltrainerF2EndBattleText", 0x16, 0x5178, true],
  ["Route8CooltrainerF2AfterBattleText", 0x16, 0x517d, true],
  ["_Route8CooltrainerF2BattleText", 0x28, 0x76f0, false],
  ["_Route8CooltrainerF2EndBattleText", 0x28, 0x7716, false],
  ["_Route8CooltrainerF2AfterBattleText", 0x28, 0x771d, false],
  ["Route8CooltrainerF3BattleText", 0x16, 0x518c, true],
  ["Route8CooltrainerF3EndBattleText", 0x16, 0x5191, true],
  ["Route8CooltrainerF3AfterBattleText", 0x16, 0x5196, true],
  ["_Route8CooltrainerF3BattleText", 0x28, 0x7747, false],
  ["_Route8CooltrainerF3EndBattleText", 0x28, 0x7774, false],
  ["_Route8CooltrainerF3AfterBattleText", 0x28, 0x7788, false],
  ["Route8Gambler2BattleText", 0x16, 0x51a5, true],
  ["Route8Gambler2EndBattleText", 0x16, 0x51aa, true],
  ["Route8Gambler2AfterBattleText", 0x16, 0x51af, true],
  ["_Route8Gambler2BattleText", 0x28, 0x77c1, false],
  ["_Route8Gambler2EndBattleText", 0x28, 0x77e0, false],
  ["_Route8Gambler2AfterBattleText", 0x28, 0x77f7, false],
  ["Route8CooltrainerF4BattleText", 0x16, 0x51be, true],
  ["Route8CooltrainerF4EndBattleText", 0x16, 0x51c3, true],
  ["Route8CooltrainerF4AfterBattleText", 0x16, 0x51c8, true],
  ["_Route8CooltrainerF4BattleText", 0x28, 0x7833, false],
  ["_Route8CooltrainerF4EndBattleText", 0x28, 0x7859, false],
  ["_Route8CooltrainerF4AfterBattleText", 0x28, 0x7880, false],
  ["Route8UndergroundSignText", 0x16, 0x51cd, true],
  ["_Route8UndergroundSignText", 0x28, 0x78c1, false],
  ["UndergroundPathRoute7MiddleAgedManText", 0x17, 0x5641, true],
  ["_UndergroundPathRoute7MiddleAgedManText", 0x28, 0x5404, false],
  ["UndergroundPathRoute8GirlText", 0x07, 0x5b9d, true],
  ["_UndergroundPathRoute8GirlText", 0x28, 0x5592, false],
  // Note 249 (Pallet's south edge): Route 21's nine trainer headers (scripts/Route21.asm). Each header's before-battle,
  // won and after-battle texts is a text_far root in bank $15 whose body is in bank $29 (text/Route21.asm). The lost
  // pointer is the won root, so the won root is the only EndBattleText label readTrainerHeader needs.
  ["Route21Fisher1BattleText", 0x15, 0x5fcd, true],
  ["Route21Fisher1EndBattleText", 0x15, 0x5fd2, true],
  ["Route21Fisher1AfterBattleText", 0x15, 0x5fd7, true],
  ["_Route21Fisher1BattleText", 0x29, 0x65f2, false],
  ["_Route21Fisher1EndBattleText", 0x29, 0x661c, false],
  ["_Route21Fisher1AfterBattleText", 0x29, 0x6623, false],
  ["Route21Fisher2BattleText", 0x15, 0x5fdc, true],
  ["Route21Fisher2EndBattleText", 0x15, 0x5fe1, true],
  ["Route21Fisher2AfterBattleText", 0x15, 0x5fe6, true],
  ["_Route21Fisher2BattleText", 0x29, 0x6640, false],
  ["_Route21Fisher2EndBattleText", 0x29, 0x6664, false],
  ["_Route21Fisher2AfterBattleText", 0x29, 0x6674, false],
  ["Route21Swimmer1BattleText", 0x15, 0x5feb, true],
  ["Route21Swimmer1EndBattleText", 0x15, 0x5ff0, true],
  ["Route21Swimmer1AfterBattleText", 0x15, 0x5ff5, true],
  ["_Route21Swimmer1BattleText", 0x29, 0x6694, false],
  ["_Route21Swimmer1EndBattleText", 0x29, 0x66b8, false],
  ["_Route21Swimmer1AfterBattleText", 0x29, 0x66bf, false],
  ["Route21Swimmer2BattleText", 0x15, 0x5ffa, true],
  ["Route21Swimmer2EndBattleText", 0x15, 0x5fff, true],
  ["Route21Swimmer2AfterBattleText", 0x15, 0x6004, true],
  ["_Route21Swimmer2BattleText", 0x29, 0x66da, false],
  ["_Route21Swimmer2EndBattleText", 0x29, 0x66f9, false],
  ["_Route21Swimmer2AfterBattleText", 0x29, 0x6706, false],
  ["Route21Swimmer3BattleText", 0x15, 0x6009, true],
  ["Route21Swimmer3EndBattleText", 0x15, 0x600e, true],
  ["Route21Swimmer3AfterBattleText", 0x15, 0x6013, true],
  ["_Route21Swimmer3BattleText", 0x29, 0x6739, false],
  ["_Route21Swimmer3EndBattleText", 0x29, 0x6757, false],
  ["_Route21Swimmer3AfterBattleText", 0x29, 0x6767, false],
  ["Route21Swimmer4BattleText", 0x15, 0x6018, true],
  ["Route21Swimmer4EndBattleText", 0x15, 0x601d, true],
  ["Route21Swimmer4AfterBattleText", 0x15, 0x6022, true],
  ["_Route21Swimmer4BattleText", 0x29, 0x6784, false],
  ["_Route21Swimmer4EndBattleText", 0x29, 0x67a8, false],
  ["_Route21Swimmer4AfterBattleText", 0x29, 0x67c0, false],
  ["Route21Swimmer5BattleText", 0x15, 0x6027, true],
  ["Route21Swimmer5EndBattleText", 0x15, 0x602c, true],
  ["Route21Swimmer5AfterBattleText", 0x15, 0x6031, true],
  ["_Route21Swimmer5BattleText", 0x29, 0x67fd, false],
  ["_Route21Swimmer5EndBattleText", 0x29, 0x681e, false],
  ["_Route21Swimmer5AfterBattleText", 0x29, 0x682c, false],
  ["Route21Fisher3BattleText", 0x15, 0x6036, true],
  ["Route21Fisher3EndBattleText", 0x15, 0x603b, true],
  ["Route21Fisher3AfterBattleText", 0x15, 0x6040, true],
  ["_Route21Fisher3BattleText", 0x29, 0x6845, false],
  ["_Route21Fisher3EndBattleText", 0x29, 0x6865, false],
  ["_Route21Fisher3AfterBattleText", 0x29, 0x687e, false],
  ["Route21Fisher4BattleText", 0x15, 0x6045, true],
  ["Route21Fisher4EndBattleText", 0x15, 0x604a, true],
  ["Route21Fisher4AfterBattleText", 0x15, 0x604f, true],
  ["_Route21Fisher4BattleText", 0x29, 0x68af, false],
  ["_Route21Fisher4EndBattleText", 0x29, 0x68d1, false],
  ["_Route21Fisher4AfterBattleText", 0x29, 0x68e9, false],
  // Route 24: Rocket reward, six trainer headers and Damian (scripts/Route24.asm).
  ["Route24CooltrainerM1Text.YouBeatOurContestText", 0x14, 0x54cb, true],
  ["Route24CooltrainerM1Text.ReceivedNuggetText", 0x14, 0x54d5, true],
  ["Route24CooltrainerM1Text.NoRoomText", 0x14, 0x54dc, true],
  ["Route24CooltrainerM1Text.JoinTeamRocketText", 0x14, 0x54e1, true],
  ["Route24CooltrainerM1Text.DefeatedText", 0x14, 0x54e6, true],
  ["Route24CooltrainerM1Text.YouCouldBecomeATopLeaderText", 0x14, 0x54eb, true],
  ["Route24CooltrainerM2BattleText", 0x14, 0x552c, true],
  ["Route24CooltrainerM2EndBattleText", 0x14, 0x5531, true],
  ["Route24CooltrainerM2AfterBattleText", 0x14, 0x5536, true],
  ["Route24CooltrainerM3BattleText", 0x14, 0x553b, true],
  ["Route24CooltrainerM3EndBattleText", 0x14, 0x5540, true],
  ["Route24CooltrainerM3AfterBattleText", 0x14, 0x5545, true],
  ["Route24CooltrainerF1BattleText", 0x14, 0x554a, true],
  ["Route24CooltrainerF1EndBattleText", 0x14, 0x554f, true],
  ["Route24CooltrainerF1AfterBattleText", 0x14, 0x5554, true],
  ["Route24Youngster1BattleText", 0x14, 0x5559, true],
  ["Route24Youngster1EndBattleText", 0x14, 0x555e, true],
  ["Route24Youngster1AfterBattleText", 0x14, 0x5563, true],
  ["Route24CooltrainerF2BattleText", 0x14, 0x5568, true],
  ["Route24CooltrainerF2EndBattleText", 0x14, 0x556d, true],
  ["Route24CooltrainerF2AfterBattleText", 0x14, 0x5572, true],
  ["Route24Youngster2BattleText", 0x14, 0x5577, true],
  ["Route24Youngster2EndBattleText", 0x14, 0x557c, true],
  ["Route24Youngster2AfterBattleText", 0x14, 0x5581, true],
  ["Route24DamianText1", 0x14, 0x55de, true],
  ["Route24DamianText2", 0x14, 0x55e3, true],
  ["Route24DamianText3", 0x14, 0x55e9, true],
  ["Route24DamianText4", 0x14, 0x55ee, true],
  ["_Route24CooltrainerM1YouBeatOurContestText", 0x29, 0x6d5c, false],
  ["_Route24CooltrainerM1YouJustEarnedAPrizeText", 0x29, 0x6d90, false],
  ["_Route24CooltrainerM1ReceivedNuggetText", 0x29, 0x6db4, false],
  ["_Route24CooltrainerM1NoRoomText", 0x29, 0x6dca, false],
  ["_Route24CooltrainerM1JoinTeamRocketText", 0x29, 0x6de3, false],
  ["_Route24CooltrainerM1DefeatedText", 0x29, 0x6ec5, false],
  ["_Route24CooltrainerM1YouCouldBecomeATopLeaderText", 0x29, 0x6edb, false],
  ["_Route24CooltrainerM2BattleText", 0x29, 0x6f1d, false],
  ["_Route24CooltrainerM2EndBattleText", 0x29, 0x6f3e, false],
  ["_Route24CooltrainerM2AfterBattleText", 0x29, 0x6f4e, false],
  ["_Route24CooltrainerM3BattleText", 0x29, 0x6f81, false],
  ["_Route24CooltrainerM3EndBattleText", 0x29, 0x6f9f, false],
  ["_Route24CooltrainerM3AfterBattleText", 0x29, 0x6fb0, false],
  ["_Route24CooltrainerF1BattleText", 0x29, 0x6fd3, false],
  ["_Route24CooltrainerF1EndBattleText", 0x29, 0x6fed, false],
  ["_Route24CooltrainerF1AfterBattleText", 0x29, 0x6ffa, false],
  ["_Route24Youngster1BattleText", 0x29, 0x701d, false],
  ["_Route24Youngster1EndBattleText", 0x29, 0x703b, false],
  ["_Route24Youngster1AfterBattleText", 0x29, 0x704e, false],
  ["_Route24CooltrainerF2BattleText", 0x29, 0x7071, false],
  ["_Route24CooltrainerF2EndBattleText", 0x29, 0x708e, false],
  ["_Route24CooltrainerF2AfterBattleText", 0x29, 0x70a1, false],
  ["_Route24Youngster2BattleText", 0x29, 0x70c4, false],
  ["_Route24Youngster2EndBattleText", 0x29, 0x7126, false],
  ["_Route24Youngster2AfterBattleText", 0x29, 0x7139, false],
  ["_Route24DamianText1", 0x29, 0x715c, false],
  ["_Route24DamianText2", 0x29, 0x71ec, false],
  ["_Route24DamianText3", 0x29, 0x720f, false],
  ["_Route24DamianText4", 0x29, 0x7231, false],
  ["MelanieText1", 0x07, 0x4fc8, true],
  ["MelanieText2", 0x07, 0x4fce, true],
  ["MelanieText3", 0x07, 0x4fd3, true],
  ["MelanieText4", 0x07, 0x4fd9, true],
  ["MelanieText5", 0x07, 0x4fdf, true],
  ["CeruleanMelaniesHouseBulbasaurText", 0x07, 0x4fe5, true],
  ["CeruleanMelaniesHouseOddishText", 0x07, 0x4ff2, true],
  ["CeruleanMelaniesHouseSandshrewText", 0x07, 0x4fff, true],
  ["_MelanieText1", 0x2a, 0x6ff3, false],
  ["_MelanieText2", 0x2a, 0x706a, false],
  ["_MelanieText3", 0x2a, 0x709a, false],
  ["_MelanieText4", 0x2a, 0x70bb, false],
  ["_MelanieText5", 0x2a, 0x70d6, false],
  ["_CeruleanMelaniesHouseBulbasaurText", 0x2a, 0x70ef, false],
  ["_CeruleanMelaniesHouseOddishText", 0x2a, 0x7109, false],
  ["_CeruleanMelaniesHouseSandshrewText", 0x2a, 0x711d, false],
  ["BikeShopClerkWelcomeText", 0x07, 0x5118, true],
  ["BikeShopClerkDoYouLikeItText", 0x07, 0x511d, true],
  ["BikeShopCantAffordText", 0x07, 0x5122, true],
  ["BikeShopClerkOhThatsAVoucherText", 0x07, 0x5127, true],
  ["BikeShopExchangedVoucherText", 0x07, 0x512c, true],
  ["BikeShopComeAgainText", 0x07, 0x5132, true],
  ["BikeShopClerkHowDoYouLikeYourBicycleText", 0x07, 0x5137, true],
  ["BikeShopBagFullText", 0x07, 0x513c, true],
  ["BikeShopMiddleAgedWomanText.Text", 0x07, 0x514b, true],
  ["BikeShopYoungsterText.TheseBikesAreExpensiveText", 0x07, 0x5164, true],
  ["BikeShopYoungsterText.CoolBikeText", 0x07, 0x5169, true],
  ["NewBicycleText", 0x07, 0x62ec, true],
  ["_NewBicycleText", 0x27, 0x64af, false],
  ["_BikeShopClerkWelcomeText", 0x2a, 0x765e, false],
  ["_BikeShopClerkDoYouLikeItText", 0x2a, 0x76a0, false],
  ["_BikeShopCantAffordText", 0x2a, 0x76c2, false],
  ["_BikeShopClerkOhThatsAVoucherText", 0x2a, 0x76de, false],
  ["_BikeShopExchangedVoucherText", 0x2a, 0x770d, false],
  ["_BikeShopComeAgainText", 0x2a, 0x773b, false],
  ["_BikeShopClerkHowDoYouLikeYourBicycleText", 0x2a, 0x7756, false],
  ["_BikeShopBagFullText", 0x2a, 0x77a7, false],
  ["_BikeShopMiddleAgedWomanText", 0x2a, 0x77c7, false],
  ["_BikeShopYoungsterTheseBikesAreExpensiveText", 0x2a, 0x781b, false],
  ["_BikeShopYoungsterCoolBikeText", 0x2a, 0x784c, false],
  ["CeruleanTrashedHouseFishingGuruText.TheyStoleATMText", 0x07, 0x4ef5, true],
  ["CeruleanTrashedHouseFishingGuruText.WhatsLostIsLostText", 0x07, 0x4efa, true],
  ["CeruleanTrashedHouseGirlText", 0x07, 0x4eff, true],
  ["CeruleanTrashedHouseWallHoleText", 0x07, 0x4f04, true],
  ["_CeruleanTrashedHouseFishingGuruTheyStoleATMText", 0x2a, 0x6ec3, false],
  ["_CeruleanTrashedHouseFishingGuruWhatsLostIsLostText", 0x2a, 0x6f49, false],
  ["_CeruleanTrashedHouseGirlText", 0x2a, 0x6f9b, false],
  ["_CeruleanTrashedHouseWallHoleText", 0x2a, 0x6fd6, false],
  ["CeruleanBadgeHouseMiddleAgedManText.Text", 0x1d, 0x46bd, true],
  ["CeruleanBadgeHouseMiddleAgedManText.WhichBadgeText", 0x1d, 0x46c2, true],
  ["CeruleanBadgeHouseMiddleAgedManText.VisitAnyTimeText", 0x1d, 0x46c7, true],
  ["_CeruleanBadgeHouseMiddleAgedManText", 0x2a, 0x7923, false],
  ["_CeruleanBadgeHouseMiddleAgedManWhichBadgeText", 0x2a, 0x7994, false],
  ["_CeruleanBadgeHouseMiddleAgedManVisitAnyTimeText", 0x2a, 0x79ca, false],
  ["CeruleanBadgeHouseBoulderBadgeText", 0x1d, 0x46dc, true],
  ["CeruleanBadgeHouseCascadeBadgeText", 0x1d, 0x46e1, true],
  ["CeruleanBadgeHouseThunderBadgeText", 0x1d, 0x46e6, true],
  ["CeruleanBadgeHouseRainbowBadgeText", 0x1d, 0x46eb, true],
  ["CeruleanBadgeHouseSoulBadgeText", 0x1d, 0x46f0, true],
  ["CeruleanBadgeHouseMarshBadgeText", 0x1d, 0x46f5, true],
  ["CeruleanBadgeHouseVolcanoBadgeText", 0x1d, 0x46fa, true],
  ["CeruleanBadgeHouseEarthBadgeText", 0x1d, 0x46ff, true],
  ["_CeruleanBadgeHouseBoulderBadgeText", 0x2a, 0x79ed, false],
  ["_CeruleanBadgeHouseCascadeBadgeText", 0x2a, 0x7a4e, false],
  ["_CeruleanBadgeHouseThunderBadgeText", 0x2a, 0x7ab9, false],
  ["_CeruleanBadgeHouseRainbowBadgeText", 0x2a, 0x7b14, false],
  ["_CeruleanBadgeHouseSoulBadgeText", 0x2b, 0x4000, false],
  ["_CeruleanBadgeHouseMarshBadgeText", 0x2b, 0x405e, false],
  ["_CeruleanBadgeHouseVolcanoBadgeText", 0x2b, 0x409d, false],
  ["_CeruleanBadgeHouseEarthBadgeText", 0x2b, 0x40cb, false],
  // B2 checkpoint-03: Cerulean rival and Rocket text_asm branches and their printed programs.
  ["CeruleanCityRivalText.PreBattleText", 0x06, 0x5708, true],
  ["CeruleanCityRivalDefeatedText", 0x06, 0x570d, true],
  ["CeruleanCityRivalVictoryText", 0x06, 0x5712, true],
  ["CeruleanCityRivalIWentToBillsText", 0x06, 0x5717, true],
  ["CeruleanCityRocketText.Text", 0x06, 0x5779, true],
  ["CeruleanCityRocketText.ReceivedTM28Text", 0x06, 0x577e, true],
  ["CeruleanCityRocketText.TM28NoRoomText", 0x06, 0x5789, true],
  ["CeruleanCityRocketText.IGiveUpText", 0x06, 0x578e, true],
  ["CeruleanCityRocketText.IllReturnTheTMText", 0x06, 0x5793, true],
  ["_CeruleanCityRivalPreBattleText", 0x2d, 0x4e62, false],
  ["_CeruleanCityRivalDefeatedText", 0x2d, 0x4ef5, false],
  ["_CeruleanCityRivalVictoryText", 0x2d, 0x4f1a, false],
  ["_CeruleanCityRivalIWentToBillsText", 0x2d, 0x4f3e, false],
  ["_CeruleanCityRocketText", 0x2d, 0x505e, false],
  ["_CeruleanCityRocketReceivedTM28Text", 0x2d, 0x50b9, false],
  ["_CeruleanCityRocketIBetterGetMovingText", 0x2d, 0x50cd, false],
  ["_CeruleanCityRocketTM28NoRoomText", 0x2d, 0x50ea, false],
  ["_CeruleanCityRocketIGiveUpText", 0x2d, 0x5122, false],
  ["_CeruleanCityRocketIllReturnTheTMText", 0x2d, 0x5147, false],
  ["CeruleanCityCooltrainerMText", 0x06, 0x5798, true],
  ["_CeruleanCityCooltrainerMText", 0x2d, 0x5167, false],
  ["CeruleanCitySuperNerd1Text", 0x06, 0x579d, true],
  ["_CeruleanCitySuperNerd1Text", 0x2d, 0x51a5, false],
  ["CeruleanCitySuperNerd2Text", 0x06, 0x57a2, true],
  ["_CeruleanCitySuperNerd2Text", 0x2d, 0x51f1, false],
  ["CeruleanCityGuardText", 0x06, 0x57a7, true],
  ["_CeruleanCityGuardText", 0x2d, 0x522d, false],
  ["CeruleanCityCooltrainerF1Text.ElectrodeUseSonicboomText", 0x06, 0x57d0, true],
  ["_CeruleanCityCooltrainerF1ElectrodeUseSonicboomText", 0x2d, 0x52c3, false],
  ["CeruleanCityCooltrainerF1Text.ElectrodePunchText", 0x06, 0x57d5, true],
  ["_CeruleanCityCooltrainerF1ElectrodePunchText", 0x2d, 0x5303, false],
  ["CeruleanCityCooltrainerF1Text.ElectrodeWithdrawText", 0x06, 0x57da, true],
  ["_CeruleanCityCooltrainerF1ElectrodeWithdrawText", 0x2d, 0x532e, false],
  ["CeruleanCityElectrodeText.TookASnoozeText", 0x06, 0x580f, true],
  ["_CeruleanCityElectrodeTookASnoozeText", 0x2d, 0x53ab, false],
  ["CeruleanCityElectrodeText.IsLoafingAroundText", 0x06, 0x5814, true],
  ["_CeruleanCityElectrodeIsLoafingAroundText", 0x2d, 0x53c7, false],
  ["CeruleanCityElectrodeText.TurnedAwayText", 0x06, 0x5819, true],
  ["_CeruleanCityElectrodeTurnedAwayText", 0x2d, 0x53e7, false],
  ["CeruleanCityElectrodeText.IgnoredOrdersText", 0x06, 0x581e, true],
  ["_CeruleanCityElectrodeIgnoredOrdersText", 0x2d, 0x5401, false],
  ["CeruleanCityCooltrainerF2Text", 0x06, 0x5823, true],
  ["_CeruleanCityCooltrainerF2Text", 0x2d, 0x541e, false],
  ["CeruleanCitySuperNerd3Text", 0x06, 0x5828, true],
  ["_CeruleanCitySuperNerd3Text", 0x2d, 0x5467, false],
  ["CeruleanCitySignText", 0x06, 0x582d, true],
  ["_CeruleanCitySignText", 0x2d, 0x54e2, false],
  ["CeruleanCityTrainerTipsText", 0x06, 0x5832, true],
  ["_CeruleanCityTrainerTipsText", 0x2d, 0x5516, false],
  ["CeruleanCityBikeShopSign", 0x06, 0x5837, true],
  ["_CeruleanCityBikeShopSign", 0x2d, 0x5562, false],
  ["CeruleanCityGymSign", 0x06, 0x583c, true],
  ["_CeruleanCityGymSign", 0x2d, 0x558d, false],
  ["CeruleanPokecenterSuperNerdText", 0x17, 0x4513, true],
  ["_CeruleanPokecenterSuperNerdText", 0x2a, 0x7131, false],
  ["CeruleanPokecenterGentlemanText", 0x17, 0x4518, true],
  ["_CeruleanPokecenterGentlemanText", 0x2a, 0x7176, false],
  ["CeruleanMartCooltrainerMText", 0x17, 0x476c, true],
  ["_CeruleanMartCooltrainerMText", 0x2a, 0x786c, false],
  ["CeruleanMartCooltrainerFText", 0x17, 0x4771, true],
  ["_CeruleanMartCooltrainerFText", 0x2a, 0x78d9, false],
  ["CeruleanCityPokecenterBenchGuyText", 0x18, 0x6685, true],
  ["_CeruleanPokecenterGuyText", 0x27, 0x611c, false],
  // B1 checkpoint-04: B2F's three trainer headers and four deferred script texts.
  ["MtMoonB2FJessieJamesText", 0x12, 0x5FDD, true],
  ["MtMoonB2FText12", 0x12, 0x5FDE, true],
  ["MtMoonB2FText13", 0x12, 0x6004, true],
  ["MtMoonB2FText14", 0x12, 0x600E, true],
  ["MtMoonB2FSuperNerdThenThisIsMineText", 0x12, 0x6120, true],
  ["MtMoonB2FRocket2BattleText", 0x12, 0x6126, true],
  ["MtMoonB2FRocket2EndBattleText", 0x12, 0x612B, true],
  ["MtMoonB2FRocket2AfterBattleText", 0x12, 0x6130, true],
  ["MtMoonB2FRocket3BattleText", 0x12, 0x6135, true],
  ["MtMoonB2FRocket3EndBattleText", 0x12, 0x613A, true],
  ["MtMoonB2FRocket3AfterBattleText", 0x12, 0x613F, true],
  ["MtMoonB2FRocket4BattleText", 0x12, 0x6144, true],
  ["MtMoonB2FRocket4EndBattleText", 0x12, 0x6149, true],
  ["MtMoonB2FRocket4AfterBattleText", 0x12, 0x614E, true],
  ["_MtMoonJessieJamesText1", 0x26, 0x4A4D, false],
  ["_MtMoonJessieJamesText2", 0x26, 0x4A61, false],
  ["_MtMoonJessieJamesText4", 0x26, 0x4AB5, false],
  ["_MtMoonB2FSuperNerdThenThisIsMineText", 0x26, 0x4C1A, false],
  ["_MtMoonB2FRocket2BattleText", 0x26, 0x4C3A, false],
  ["_MtMoonB2FRocket2EndBattleText", 0x26, 0x4C60, false],
  ["_MtMoonB2FRocket2AfterBattleText", 0x26, 0x4C6C, false],
  ["_MtMoonB2FRocket3BattleText", 0x26, 0x4C9D, false],
  ["_MtMoonB2FRocket3EndBattleText", 0x26, 0x4CCA, false],
  ["_MtMoonB2FRocket3AfterBattleText", 0x26, 0x4CDD, false],
  ["_MtMoonB2FRocket4BattleText", 0x26, 0x4D0D, false],
  ["_MtMoonB2FRocket4EndBattleText", 0x26, 0x4D38, false],
  ["_MtMoonB2FRocket4AfterBattleText", 0x26, 0x4D45, false],
  // B1 checkpoint-05a: the Super Nerd and fossil texts (pret scripts/MtMoonB2F.asm:525-628). A root is a
  // TextPointers entry's .YouWantText/.Text label; a child is its text_far target. Nothing prints them yet.
  ["MtMoonB2FDomeFossilText.YouWantText", 0x12, 0x60AE, true],
  ["_MtMoonB2FDomeFossilYouWantText", 0x26, 0x4AE5, false],
  ["MtMoonB2FHelixFossilText.YouWantText", 0x12, 0x60EB, true],
  ["_MtMoonB2FHelixFossilYouWantText", 0x26, 0x4B00, false],
  ["MtMoonB2FReceivedFossilText.Text", 0x12, 0x60F6, true],
  ["_MtMoonB2FReceivedFossilText", 0x26, 0x4B1C, false],
  ["MtMoonB2FYouHaveNoRoomText.Text", 0x12, 0x6106, true],
  ["_MtMoonB2FYouHaveNoRoomText", 0x26, 0x4B2F, false],
  ["MtMoonB2FSuperNerdTheyreBothMineText", 0x12, 0x610C, true],
  ["_MtMoonB2FSuperNerdTheyreBothMineText", 0x26, 0x4B53, false],
  ["MtMoonB2FSuperNerdOkIllShareText", 0x12, 0x6111, true],
  ["_MtMoonB2FSuperNerdOkIllShareText", 0x26, 0x4B88, false],
  ["MtMoonB2fSuperNerdEachTakeOneText", 0x12, 0x6116, true],
  ["_MtMoonB2fSuperNerdEachTakeOneText", 0x26, 0x4B98, false],
  ["MtMoonB2FSuperNerdTheresAPokemonLabText", 0x12, 0x611B, true],
  ["_MtMoonB2FSuperNerdTheresAPokemonLabText", 0x26, 0x4BBE, false],
  // B1 checkpoint-06a: Jessie & James's end-battle text (pret scripts/MtMoonB2F.asm:466-468, text/MtMoonB2F.asm:13-16).
  ["MtMoonB2FJessieJamesEndBattleText", 0x12, 0x6009, true],
  ["_MtMoonJessieJamesText3", 0x26, 0x4AA4, false],
  // B1 checkpoint-03: Mt. Moon trainer header texts, sign, and unused B1F pointer.
  ["MtMoon1FHikerBattleText", 0x12, 0x5A17, true],
  ["MtMoon1FHikerEndBattleText", 0x12, 0x5A1C, true],
  ["MtMoon1FHikerAfterBattleText", 0x12, 0x5A21, true],
  ["MtMoon1FYoungster1BattleText", 0x12, 0x5A26, true],
  ["MtMoon1FYoungster1EndBattleText", 0x12, 0x5A2B, true],
  ["MtMoon1FYoungster1AfterBattleText", 0x12, 0x5A30, true],
  ["MtMoon1FCooltrainerF1BattleText", 0x12, 0x5A35, true],
  ["MtMoon1FCooltrainerF1EndBattleText", 0x12, 0x5A3A, true],
  ["MtMoon1FCooltrainerF1AfterBattleText", 0x12, 0x5A3F, true],
  ["MtMoon1FSuperNerdBattleText", 0x12, 0x5A44, true],
  ["MtMoon1FSuperNerdEndBattleText", 0x12, 0x5A49, true],
  ["MtMoon1FSuperNerdAfterBattleText", 0x12, 0x5A4E, true],
  ["MtMoon1FCooltrainerF2BattleText", 0x12, 0x5A53, true],
  ["MtMoon1FCooltrainerF2EndBattleText", 0x12, 0x5A58, true],
  ["MtMoon1FCooltrainerF2AfterBattleText", 0x12, 0x5A5D, true],
  ["MtMoon1FYoungster2BattleText", 0x12, 0x5A62, true],
  ["MtMoon1FYoungster2EndBattleText", 0x12, 0x5A67, true],
  ["MtMoon1FYoungster2AfterBattleText", 0x12, 0x5A6C, true],
  ["MtMoon1FYoungster3BattleText", 0x12, 0x5A71, true],
  ["MtMoon1FYoungster3EndBattleText", 0x12, 0x5A76, true],
  ["MtMoon1FYoungster3AfterBattleText", 0x12, 0x5A7B, true],
  ["MtMoon1FBewareZubatSign", 0x12, 0x5A80, true],
  ["MtMoonB1FUnusedText", 0x14, 0x5A8A, true],
  ["_MtMoon1FHikerBattleText", 0x26, 0x4782, false],
  ["_MtMoon1FHikerEndBattleText", 0x26, 0x47AF, false],
  ["_MtMoon1FHikerAfterBattleText", 0x26, 0x47C4, false],
  ["_MtMoon1FYoungster1BattleText", 0x26, 0x47E5, false],
  ["_MtMoon1FYoungster1EndBattleText", 0x26, 0x4803, false],
  ["_MtMoon1FYoungster1AfterBattleText", 0x26, 0x4813, false],
  ["_MtMoon1FCooltrainerF1BattleText", 0x26, 0x483B, false],
  ["_MtMoon1FCooltrainerF1EndBattleText", 0x26, 0x4868, false],
  ["_MtMoon1FCooltrainerF1AfterBattleText", 0x26, 0x4878, false],
  ["_MtMoon1FSuperNerdBattleText", 0x26, 0x4895, false],
  ["_MtMoon1FSuperNerdEndBattleText", 0x26, 0x48B1, false],
  ["_MtMoon1FSuperNerdAfterBattleText", 0x26, 0x48C3, false],
  ["_MtMoon1FCooltrainerF2BattleText", 0x26, 0x48E2, false],
  ["_MtMoon1FCooltrainerF2EndBattleText", 0x26, 0x4914, false],
  ["_MtMoon1FCooltrainerF2AfterBattleText", 0x26, 0x491D, false],
  ["_MtMoon1FYoungster2BattleText", 0x26, 0x494D, false],
  ["_MtMoon1FYoungster2EndBattleText", 0x26, 0x497E, false],
  ["_MtMoon1FYoungster2AfterBattleText", 0x26, 0x498B, false],
  ["_MtMoon1FYoungster3BattleText", 0x26, 0x49B9, false],
  ["_MtMoon1FYoungster3EndBattleText", 0x26, 0x49E8, false],
  ["_MtMoon1FYoungster3AfterBattleText", 0x26, 0x49F1, false],
  ["_MtMoon1FBewareZubatSign", 0x26, 0x4A2A, false],
  ["_MtMoonB1FUnusedText", 0x26, 0x4A4B, false],
  // B1 checkpoint-02a: Mt. Moon salesman and GivePokemon text (no live handler yet).
  ["MagikarpSalesman.IGotADealText", 0x3C, 0x61FA, true],
  ["_MtMoonPokecenterMagikarpSalesmanIGotADealText", 0x28, 0x4F82, false],
  ["MagikarpSalesman.NoText", 0x3C, 0x61FF, true],
  ["_MtMoonPokecenterMagikarpSalesmanNoText", 0x28, 0x4FF8, false],
  ["MagikarpSalesman.NoMoneyText", 0x3C, 0x6204, true],
  ["_MtMoonPokecenterMagikarpSalesmanNoMoneyText", 0x28, 0x5023, false],
  ["MagikarpSalesman.NoRefundsText", 0x3C, 0x6209, true],
  ["_MtMoonPokecenterMagikarpSalesmanNoRefundsText", 0x28, 0x5045, false],
  ["AddedPartyMonDummyText", 0x3D, 0x6794, true],
  ["GotMonText", 0x3D, 0x6795, true],
  ["_GotMonText", 0x2D, 0x41EB, false],
  ["SentToBoxText", 0x3D, 0x679B, true],
  ["_SentToBoxText", 0x2D, 0x41FA, false],
  ["BoxIsFullText", 0x3D, 0x67A0, true],
  ["_BoxIsFullText", 0x2D, 0x4241, false],
  // Internal trade movie and far text children.
  ["TradeWentToText", 0x10, 0x5921, true],
  ["_TradeWentToText", 0x27, 0x5EB8, false],
  ["TradeForText", 0x10, 0x5938, true],
  ["_TradeForText", 0x27, 0x5ECC, false],
  ["TradeSendsText", 0x10, 0x593D, true],
  ["_TradeSendsText", 0x27, 0x5EDB, false],
  ["TradeWavesFarewellText", 0x10, 0x5957, true],
  ["_TradeWavesFarewellText", 0x27, 0x5EED, false],
  ["TradeTransferredText", 0x10, 0x595C, true],
  ["_TradeTransferredText", 0x27, 0x5F04, false],
  ["TradeTakeCareText", 0x10, 0x596A, true],
  ["_TradeTakeCareText", 0x27, 0x5F19, false],
  // A4 checkpoint-01: in_game_trades.asm and data/text/text_9.asm.
  ["ConnectCableText", 0x1C, 0x5E5C, true],
  ["_ConnectCableText", 0x2D, 0x6F08, false],
  ["TradedForText", 0x1C, 0x5E61, true],
  ["_TradedForText", 0x2D, 0x6F2A, false],
  ["WannaTrade1Text", 0x1C, 0x5E68, true],
  ["_WannaTrade1Text", 0x2D, 0x6F46, false],
  ["NoTrade1Text", 0x1C, 0x5E6D, true],
  ["_NoTrade1Text", 0x2D, 0x6F79, false],
  ["WrongMon1Text", 0x1C, 0x5E72, true],
  ["_WrongMon1Text", 0x2D, 0x6F8B, false],
  ["Thanks1Text", 0x1C, 0x5E77, true],
  ["_Thanks1Text", 0x2D, 0x6FC3, false],
  ["AfterTrade1Text", 0x1C, 0x5E7C, true],
  ["_AfterTrade1Text", 0x2D, 0x6FD0, false],
  ["WannaTrade2Text", 0x1C, 0x5E81, true],
  ["_WannaTrade2Text", 0x2D, 0x6FEA, false],
  ["NoTrade2Text", 0x1C, 0x5E86, true],
  ["_NoTrade2Text", 0x2D, 0x7023, false],
  ["WrongMon2Text", 0x1C, 0x5E8B, true],
  ["_WrongMon2Text", 0x2D, 0x7041, false],
  ["Thanks2Text", 0x1C, 0x5E90, true],
  ["_Thanks2Text", 0x2D, 0x7077, false],
  ["AfterTrade2Text", 0x1C, 0x5E95, true],
  ["_AfterTrade2Text", 0x2D, 0x7080, false],
  ["WannaTrade3Text", 0x1C, 0x5E9A, true],
  ["_WannaTrade3Text", 0x2D, 0x70AD, false],
  ["NoTrade3Text", 0x1C, 0x5E9F, true],
  ["_NoTrade3Text", 0x2D, 0x70E1, false],
  ["WrongMon3Text", 0x1C, 0x5EA4, true],
  ["_WrongMon3Text", 0x2D, 0x70F1, false],
  ["Thanks3Text", 0x1C, 0x5EA9, true],
  ["_Thanks3Text", 0x2D, 0x7129, false],
  ["AfterTrade3Text", 0x1C, 0x5EAE, true],
  ["_AfterTrade3Text", 0x2D, 0x7137, false],
  ["RepelWoreOffText", 0x00, 0x29C1, true],
  ["_RepelWoreOffText", 0x2C, 0x74F4, false],
  // A3 checkpoint-02: home/text_script.asm and data/text/text_7.asm.
  ["PokemonFaintedText", 0x00, 0x2983, true],
  ["_PokemonFaintedText", 0x2C, 0x74BC, false],
  ["PlayerBlackedOutText", 0x00, 0x29B3, true],
  ["_PlayerBlackedOutText", 0x2C, 0x74CA, false],
  // Opening checkpoint-07a; engine/movie/oak_speech/clear_save.asm (DoClearSaveDialogue) and data/text/text_3.asm.
  ["ClearSaveDataText", 0x07, 0x425F, true],
  ["_ClearSaveDataText", 0x28, 0x40E9, false],
  // V4 checkpoint-01; scripts/DiglettsCaveRoute11.asm and text/DiglettsCaveRoute11.asm.
  ["DiglettsCaveRoute11GamblerText", 0x07, 0x5ECF, true],
  ["_DiglettsCaveRoute11GamblerText", 0x28, 0x5AFE, false],
  // A5c3e checkpoint-02; naming_screen.asm AskName and item_effects.asm's catch/empty-party paths.
  ["DoYouWantToNicknameText", 0x01, 0x62C8, true],
  ["_DoYouWantToNicknameText", 0x28, 0x499A, false],
  ["DontHavePokemonText", 0x03, 0x6527, true],
  ["_DontHavePokemonText", 0x2D, 0x6E56, false],
  // A5c3d checkpoint-03; home/trainers.asm:374-379, data/text/text_1.asm:16-19.
  ["TrainerEndBattleText", 0x00, 0x336B, true],
  ["_TrainerNameText", 0x26, 0x4045, false],
  ["AccessedOaksPCText", 0x07, 0x62DF, true],
  ["GetDexRatedText", 0x07, 0x62D4, true],
  ["ClosedOaksPCText", 0x07, 0x62D9, true],
  ["_AccessedOaksPCText", 0x28, 0x4741, false],
  ["_GetDexRatedText", 0x28, 0x4704, false],
  ["_ClosedOaksPCText", 0x28, 0x4722, false],
  ["AccessedBillsPCText", 0x05, 0x7DAC, true], // engine/menus/pc.asm
  ["AccessedMyPCText", 0x05, 0x7DB6, true], // engine/menus/pc.asm
  ["AccessedSomeonesPCText", 0x05, 0x7DB1, true], // engine/menus/pc.asm
  ["AntidoteText", 0x04, 0x5A56, true], // engine/menus/party_menu.asm
  ["AwakeningText", 0x04, 0x5A6A, true], // engine/menus/party_menu.asm
  ["BluesHouseDaisyBagFullText", 0x06, 0x5CB8, true], // scripts/BluesHouse.asm
  ["BluesHouseDaisyOfferMapText", 0x06, 0x5CAD, true], // scripts/BluesHouse.asm
  ["BluesHouseDaisyRivalAtLabText", 0x06, 0x5CA8, true], // scripts/BluesHouse.asm
  ["BluesHouseDaisyUseMapText", 0x06, 0x5CBD, true], // scripts/BluesHouse.asm
  ["BluesHouseDaisyWalkingText", 0x06, 0x5CC2, true], // scripts/BluesHouse.asm
  ["BluesHouseTownMapText", 0x06, 0x5CC7, true], // scripts/BluesHouse.asm
  ["BoxFullText", 0x08, 0x583F, true], // engine/pokemon/bills_pc.asm
  ["BurnHealText", 0x04, 0x5A60, true], // engine/menus/party_menu.asm
  ["CannotGetOffHereText", 0x04, 0x5FD9, true], // engine/menus/start_sub_menus.asm
  ["CannotUseItemsHereText", 0x04, 0x5FD4, true], // engine/menus/start_sub_menus.asm
  ["CantCarryMoreText", 0x01, 0x7A00, true], // engine/menus/players_pc.asm
  ["CantDepositLastMonText", 0x08, 0x583A, true], // engine/pokemon/bills_pc.asm
  ["CantTakeMonText", 0x08, 0x584E, true], // engine/pokemon/bills_pc.asm
  ["ChooseABoxText", 0x1C, 0x7D10, true], // engine/menus/save.asm
  ["DepositHowManyText", 0x01, 0x79D8, true], // engine/menus/players_pc.asm
  ["DepositWhichMonText", 0x08, 0x5830, true], // engine/pokemon/bills_pc.asm
  ["DiglettsCaveRoute2FishingGuruText", 0x07, 0x57C4, true], // scripts/DiglettsCaveRoute2.asm
  ["DroppedHiddenCoinsText", 0x1D, 0x6149, true], // engine/events/hidden_items.asm
  ["FileDataDestroyedText", 0x1C, 0x798F, true], // engine/menus/save.asm
  ["FoundHiddenCoinsText", 0x1D, 0x6143, true], // engine/events/hidden_items.asm
  ["FoundHiddenItemText", 0x1D, 0x6050, true], // engine/events/hidden_items.asm
  ["FoundItemText", 0x01, 0x4D9A, true], // engine/events/pick_up_item.asm
  ["FullHealText", 0x04, 0x5A6F, true], // engine/menus/party_menu.asm
  ["GameSavedText", 0x1C, 0x7ADB, true], // engine/menus/save.asm
  ["GotOffBicycleText", 0x03, 0x6540, true], // engine/items/item_effects.asm
  ["GotOnBicycleText", 0x03, 0x6536, true], // engine/items/item_effects.asm
  ["GotMapText", 0x06, 0x5CB2, true], // scripts/BluesHouse.asm
  ["HiddenItemBagFullText", 0x1D, 0x6089, true], // engine/events/hidden_items.asm
  ["HisNameIsText", 0x01, 0x6765, true], // engine/movie/oak_speech/oak_speech2.asm
  ["IceHealText", 0x04, 0x5A65, true], // engine/menus/party_menu.asm
  ["IntroducePlayerText", 0x01, 0x5FC8, true], // engine/movie/oak_speech/oak_speech.asm
  ["IntroduceRivalText", 0x01, 0x5FCD, true], // engine/movie/oak_speech/oak_speech.asm
  ["IsItOKToTossItemText", 0x03, 0x669E, true], // engine/items/item_effects.asm
  ["ItemUseNoEffectText", 0x03, 0x6509, true], // engine/items/item_effects.asm
  ["ItemUseNotTimeText", 0x03, 0x64FF, true], // engine/items/item_effects.asm
  ["ItemUseNotYoursToUseText", 0x03, 0x6504, true], // engine/items/item_effects.asm
  ["ItemWasStoredText", 0x01, 0x79DD, true], // engine/menus/players_pc.asm
  ["JustAMomentText", 0x08, 0x58A7, true], // engine/pokemon/bills_pc.asm
  ["LinkCableHelpText1", 0x17, 0x5D02, true], // engine/events/hidden_events/school_blackboard.asm
  ["LinkCableHelpText2", 0x17, 0x5D07, true], // engine/events/hidden_events/school_blackboard.asm
  ["LinkCableInfoText1", 0x17, 0x5D42, true], // engine/events/hidden_events/school_blackboard.asm
  ["LinkCableInfoText2", 0x17, 0x5D47, true], // engine/events/hidden_events/school_blackboard.asm
  ["LinkCableInfoText3", 0x17, 0x5D4C, true], // engine/events/hidden_events/school_blackboard.asm
  ["LinkMenuEmptyText", 0x01, 0x68A5, true], // engine/movie/oak_speech/oak_speech2.asm
  ["LooksContentText", 0x01, 0x6EEB, true], // engine/events/pokecenter.asm
  ["MartSignText", 0x00, 0x23E5, true], // home/overworld_text.asm
  ["MonIsTakenOutText", 0x08, 0x5844, true], // engine/pokemon/bills_pc.asm
  ["MonWasReleasedText", 0x08, 0x5862, true], // engine/pokemon/bills_pc.asm
  ["MonWasStoredText", 0x08, 0x5835, true], // engine/pokemon/bills_pc.asm
  ["NeedYourPokemonText", 0x01, 0x6EDB, true], // engine/events/pokecenter.asm
  ["NoCyclingAllowedHereText", 0x03, 0x6518, true], // engine/items/item_effects.asm
  ["CoinCaseNumCoinsText", 0x03, 0x60F4, true], // engine/items/item_effects.asm
  ["NoMonText", 0x08, 0x5849, true], // engine/pokemon/bills_pc.asm
  ["NoPokemonText", 0x3A, 0x4E1F, true], // engine/printer/printer.asm (A5b7e CP1)
  ["NoMoreRoomForItemText", 0x01, 0x4DA0, true], // engine/events/pick_up_item.asm
  ["NoRoomToStoreText", 0x01, 0x79E7, true], // engine/menus/players_pc.asm
  ["NothingStoredText", 0x01, 0x79FB, true], // engine/menus/players_pc.asm
  ["NothingToDepositText", 0x01, 0x79E2, true], // engine/menus/players_pc.asm
  ["OakSpeechText1", 0x01, 0x5FB9, true], // engine/movie/oak_speech/oak_speech.asm
  ["OakSpeechText2", 0x01, 0x5FBE, true], // engine/movie/oak_speech/oak_speech.asm
  ["OakSpeechText3", 0x01, 0x5FD2, true], // engine/movie/oak_speech/oak_speech.asm
  ["OaksLabEeveePokeBallText.Text", 0x07, 0x49A7, true], // scripts/OaksLab.asm
  ["OaksLabGirlText.Text", 0x07, 0x4AC2, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.ComeSeeMeSometimesText", 0x07, 0x4A9A, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.DeliverParcelText", 0x07, 0x4A81, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.GivePokeballsText", 0x07, 0x4A90, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.GoAheadItsYours", 0x07, 0x4A72, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.HowIsYourPokedexComingText", 0x07, 0x4A9F, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.PokemonAroundTheWorldText", 0x07, 0x4A8B, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.YouShouldTalkToIt", 0x07, 0x4A7C, true], // scripts/OaksLab.asm
  ["OaksLabOak1Text.YourPokemonCanFightText", 0x07, 0x4A77, true], // scripts/OaksLab.asm
  ["OaksLabOak2Text", 0x07, 0x4AB3, true], // scripts/OaksLab.asm
  ["OaksLabOakBePatientText.Text", 0x07, 0x4AFE, true], // scripts/OaksLab.asm
  ["OaksLabOakChooseMonText.Text", 0x07, 0x4AE0, true], // scripts/OaksLab.asm
  ["OaksLabOakDontGoAwayYetText.Text", 0x07, 0x4B9A, true], // scripts/OaksLab.asm
  ["OaksLabOakGivesText", 0x07, 0x4B85, true], // scripts/OaksLab.asm
  ["OaksLabOakGotPokedexText", 0x07, 0x4C03, true], // scripts/OaksLab.asm
  ["OaksLabOakIHaveARequestText", 0x07, 0x4BF9, true], // scripts/OaksLab.asm
  ["OaksLabOakMyInventionPokedexText", 0x07, 0x4BFE, true], // scripts/OaksLab.asm
  ["OaksLabOakThatWasMyDreamText", 0x07, 0x4C09, true], // scripts/OaksLab.asm
  ["OaksLabPikachuDislikesPokeballsText1.Text", 0x07, 0x4BDB, true], // scripts/OaksLab.asm
  ["OaksLabPikachuDislikesPokeballsText2.Text", 0x07, 0x4BEA, true], // scripts/OaksLab.asm
  ["OaksLabPokedexText.Text", 0x07, 0x4AAE, true], // scripts/OaksLab.asm
  ["OaksLabReceivedText", 0x07, 0x4B8A, true], // scripts/OaksLab.asm
  ["OaksLabRivalAmIGreatOrWhatText", 0x07, 0x4BB3, true], // scripts/OaksLab.asm
  ["OaksLabRivalFedUpWithWaitingText.Text", 0x07, 0x4AD1, true], // scripts/OaksLab.asm
  ["OaksLabRivalGrampsText", 0x07, 0x4BEF, true], // scripts/OaksLab.asm
  ["OaksLabRivalIPickedTheWrongPokemonText", 0x07, 0x4BAE, true], // scripts/OaksLab.asm
  ["OaksLabRivalIllTakeYouOnText.Text", 0x07, 0x4BA9, true], // scripts/OaksLab.asm
  ["OaksLabRivalLeaveItAllToMeText", 0x07, 0x4C0E, true], // scripts/OaksLab.asm
  ["OaksLabRivalMyPokemonHasGrownStrongerText", 0x07, 0x4BF4, true], // scripts/OaksLab.asm
  ["OaksLabRivalSmellYouLaterText.Text", 0x07, 0x4BC2, true], // scripts/OaksLab.asm
  ["OaksLabRivalTakesText1", 0x07, 0x4B25, true], // scripts/OaksLab.asm
  ["OaksLabRivalTakesText2", 0x07, 0x4B2A, true], // scripts/OaksLab.asm
  ["OaksLabRivalTakesText3", 0x07, 0x4B30, true], // scripts/OaksLab.asm
  ["OaksLabRivalTakesText4", 0x07, 0x4B35, true], // scripts/OaksLab.asm
  ["OaksLabRivalTakesText5", 0x07, 0x4B3A, true], // scripts/OaksLab.asm
  ["OaksLabRivalText.GrampsIsntAroundText", 0x07, 0x497D, true], // scripts/OaksLab.asm
  ["OaksLabRivalText.IllGetABetterPokemonThanYou", 0x07, 0x4982, true], // scripts/OaksLab.asm
  ["OaksLabRivalText.MyPokemonLooksStrongerText", 0x07, 0x4987, true], // scripts/OaksLab.asm
  ["OaksLabRivalWhatAboutMeText.Text", 0x07, 0x4AEF, true], // scripts/OaksLab.asm
  ["OaksLabScientistText.Text", 0x07, 0x4C1D, true], // scripts/OaksLab.asm
  ["OlderFileWillBeErasedText", 0x1C, 0x7AE0, true], // engine/menus/save.asm
  ["OnceReleasedText", 0x08, 0x585D, true], // engine/pokemon/bills_pc.asm
  ["PalletTownFisherText", 0x06, 0x5011, true], // scripts/PalletTown.asm
  ["PalletTownGirlText", 0x06, 0x500C, true], // scripts/PalletTown.asm
  ["PalletTownOakComeWithMe", 0x06, 0x5007, true], // scripts/PalletTown.asm
  ["PalletTownOakText.HeyWaitDontGoOutText", 0x06, 0x4FDC, true], // scripts/PalletTown.asm
  ["PalletTownOakText.ThatWasCloseText", 0x06, 0x4FFD, true], // scripts/PalletTown.asm
  ["PalletTownOakText.WhewText", 0x06, 0x5002, true], // scripts/PalletTown.asm
  ["PalletTownOaksLabSignText", 0x06, 0x5016, true], // scripts/PalletTown.asm
  ["PalletTownPlayersHouseSignText", 0x06, 0x5020, true], // scripts/PalletTown.asm
  ["PalletTownRivalsHouseSignText", 0x06, 0x5025, true], // scripts/PalletTown.asm
  ["PalletTownSignText", 0x06, 0x501B, true], // scripts/PalletTown.asm
  ["ParlyzHealText", 0x04, 0x5A5B, true], // engine/menus/party_menu.asm
  ["PartyMenuBattleText", 0x04, 0x5A42, true], // engine/menus/party_menu.asm
  ["PartyMenuItemUseText", 0x04, 0x5A3D, true], // engine/menus/party_menu.asm
  ["PartyMenuNormalText", 0x04, 0x5A38, true], // engine/menus/party_menu.asm
  ["PartyMenuSwapMonText", 0x04, 0x5A4C, true], // engine/menus/party_menu.asm
  ["SleepingPikachuText1", 0x00, 0x12cc, true], // home/pokemon.asm — sleeping Pikachu selection (V2c CP2)
  ["PikachuUnhappyText", 0x08, 0x5853, true], // engine/pokemon/bills_pc.asm
  ["PokeCenterSignText", 0x00, 0x23EA, true], // home/overworld_text.asm
  ["PokemartAnythingElseText", 0x01, 0x6BC3, true], // engine/events/pokemart.asm
  ["PokemartBoughtItemText", 0x01, 0x6B9B, true], // engine/events/pokemart.asm
  ["PokemartBuyingGreetingText", 0x01, 0x6B91, true], // engine/events/pokemart.asm
  ["PokemartGreetingText", 0x00, 0x2938, true], // home/text_script.asm
  ["PokemartItemBagEmptyText", 0x01, 0x6BB4, true], // engine/events/pokemart.asm
  ["PokemartItemBagFullText", 0x01, 0x6BA5, true], // engine/events/pokemart.asm
  ["PokemartNotEnoughMoneyText", 0x01, 0x6BA0, true], // engine/events/pokemart.asm
  ["PokemartTellBuyPriceText", 0x01, 0x6B96, true], // engine/events/pokemart.asm
  ["PokemartTellSellPriceText", 0x01, 0x6BAF, true], // engine/events/pokemart.asm
  ["PokemartThankYouText", 0x01, 0x6BBE, true], // engine/events/pokemart.asm
  ["PokemartUnsellableItemText", 0x01, 0x6BB9, true], // engine/events/pokemart.asm
  ["PokemonCenterFarewellText", 0x01, 0x6EE5, true], // engine/events/pokecenter.asm
  ["PokemonCenterWelcomeText", 0x01, 0x6ED0, true], // engine/events/pokecenter.asm
  ["PokemonFightingFitText", 0x01, 0x6EE0, true], // engine/events/pokecenter.asm
  ["PokemonSellingGreetingText", 0x01, 0x6BAA, true], // engine/events/pokemart.asm
  ["PotionText", 0x04, 0x5A51, true], // engine/menus/party_menu.asm
  ["RedsHouse1FMomLookingGreatText", 0x3C, 0x5BBF, true], // scripts/RedsHouse1F_2.asm
  ["RedsHouse1FMomYouShouldRestText", 0x3C, 0x5BBA, true], // scripts/RedsHouse1F_2.asm
  ["RedsHouse1FPrintMomText.WakeUpText", 0x3C, 0x5B82, true], // scripts/RedsHouse1F_2.asm
  ["RedsHouse1FPrintTVText.StandByMeMovieText", 0x3C, 0x5BD6, true], // scripts/RedsHouse1F_2.asm
  ["RedsHouse1FPrintTVText.WrongSideText", 0x3C, 0x5BDB, true], // scripts/RedsHouse1F_2.asm
  ["ReleaseWhichMonText", 0x08, 0x5858, true], // engine/pokemon/bills_pc.asm
  ["ReviveText", 0x04, 0x5A74, true], // engine/menus/party_menu.asm
  ["Route1PrintSignText.text", 0x3C, 0x5B22, true], // scripts/Route1_2.asm
  ["Route1PrintYoungster1Text.AlsoGotPokeballsText", 0x3C, 0x5B05, true], // scripts/Route1_2.asm
  ["Route1PrintYoungster1Text.GotPotionText", 0x3C, 0x5AFF, true], // scripts/Route1_2.asm
  ["Route1PrintYoungster1Text.MartSampleText", 0x3C, 0x5AFA, true], // scripts/Route1_2.asm
  ["Route1PrintYoungster1Text.NoRoomText", 0x3C, 0x5B0A, true], // scripts/Route1_2.asm
  ["Route1PrintYoungster2Text.text", 0x3C, 0x5B16, true], // scripts/Route1_2.asm
  ["Route22PrintPokemonLeagueSignText.text", 0x3C, 0x5B6E, true], // scripts/Route22_2.asm
  ["Route22Rival1DefeatedText", 0x14, 0x4FAB, true], // scripts/Route22.asm
  ["Route22Rival1VictoryText", 0x14, 0x4FB0, true], // scripts/Route22.asm
  ["Route22Rival2DefeatedText", 0x14, 0x50CE, true], // scripts/Route22.asm
  ["Route22Rival2VictoryText", 0x14, 0x50D3, true], // scripts/Route22.asm
  ["Route22RivalAfterBattleText1", 0x3C, 0x5B42, true], // scripts/Route22_2.asm
  ["Route22RivalAfterBattleText2", 0x3C, 0x5B62, true], // scripts/Route22_2.asm
  ["Route22RivalBeforeBattleText1", 0x3C, 0x5B3D, true], // scripts/Route22_2.asm
  ["Route22RivalBeforeBattleText2", 0x3C, 0x5B5D, true], // scripts/Route22_2.asm
  ["Route2DiglettsCaveSignText", 0x15, 0x5507, true], // scripts/Route2.asm
  ["Route2GateOaksAideText.FlashExplanationText", 0x17, 0x5520, true], // scripts/Route2Gate.asm
  ["OaksAideHiText", 0x16, 0x4F28, true], // engine/events/oaks_aide.asm
  ["OaksAideUhOhText", 0x16, 0x4F2D, true],
  ["OaksAideComeBackText", 0x16, 0x4F32, true],
  ["OaksAideHereYouGoText", 0x16, 0x4F37, true],
  ["OaksAideGotItemText", 0x16, 0x4F3C, true],
  ["OaksAideNoRoomText", 0x16, 0x4F42, true],
  ["Route2GateYoungsterText", 0x17, 0x5525, true], // scripts/Route2Gate.asm
  ["Route2SignText", 0x15, 0x5502, true], // scripts/Route2.asm
  ["Route2TradeHouseScientistText", 0x07, 0x57FE, true], // scripts/Route2TradeHouse.asm
  ["SavingText", 0x1C, 0x7AD6, true], // engine/menus/save.asm
  ["ShallWeHealYourPokemonText", 0x01, 0x6ED5, true], // engine/events/pokecenter.asm
  ["SleepingPikachuText2", 0x08, 0x560E, true], // engine/pokemon/bills_pc.asm
  ["StartMenu_Pokemon.cannotFlyHereText", 0x04, 0x5E30, true], // engine/menus/start_sub_menus.asm
  ["StartMenu_Pokemon.cannotUseTeleportNowText", 0x04, 0x5E2B, true], // engine/menus/start_sub_menus.asm
  ["StartMenu_Pokemon.flashLightsAreaText", 0x04, 0x5DD0, true], // engine/menus/start_sub_menus.asm
  ["StartMenu_Pokemon.newBadgeRequiredText", 0x04, 0x5E93, true], // engine/menus/start_sub_menus.asm
  ["StartMenu_Pokemon.notHealthyEnoughText", 0x04, 0x5E7F, true], // engine/menus/start_sub_menus.asm
  ["StartMenu_Pokemon.warpToLastPokemonCenterText", 0x04, 0x5E26, true], // engine/menus/start_sub_menus.asm
  ["UsedCutText", 0x03, 0x6E6F, true], // engine/overworld/cut.asm
  ["UsedCut.NothingToCutText", 0x03, 0x6DFA, true], // engine/overworld/cut.asm
  ["SwitchOnText", 0x08, 0x5826, true], // engine/pokemon/bills_pc.asm
  ["TMNotebook", 0x14, 0x6904, true], // engine/events/hidden_events/school_notebooks.asm
  ["TMNotebookText", 0x27, 0x6AAE, false], // data/text/text_2.asm
  ["ThrewAwayItemText", 0x03, 0x6699, true], // engine/items/item_effects.asm
  ["TooImportantToTossText", 0x03, 0x66A3, true], // engine/items/item_effects.asm
  ["TossHowManyText", 0x01, 0x7A0A, true], // engine/menus/players_pc.asm
  ["TownMapText", 0x03, 0x7AA0, true], // engine/events/hidden_events/town_map.asm
  ["TurnPageText", 0x14, 0x6949, true], // engine/events/hidden_events/school_notebooks.asm
  ["TurnedOnPC1Text", 0x05, 0x7DA7, true], // engine/menus/pc.asm
  ["TurnedOnPC2Text", 0x01, 0x79C9, true], // engine/menus/players_pc.asm
  ["ViridianBlackboardBurnText", 0x17, 0x5E49, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianBlackboardFrozenText", 0x17, 0x5E4E, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianBlackboardPoisonText", 0x17, 0x5E3F, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianBlackboardPrlzText", 0x17, 0x5E44, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianBlackboardSleepText", 0x17, 0x5E3A, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianCityFisherYouCanHaveThisText", 0x2D, 0x47DC, false], // text/ViridianCity.asm
  ["ViridianCityOldMan2Text.HadMyCoffeeNowText", 0x06, 0x52AF, true], // scripts/ViridianCity.asm
  ["ViridianCityOldMan2Text.LosingMyTouchText", 0x06, 0x52B4, true], // scripts/ViridianCity.asm
  ["ViridianCityOldManYouNeedToWeakenTheTargetText", 0x06, 0x5287, true], // scripts/ViridianCity.asm
  ["ViridianCityPrintFisherText.ReceivedTM42Text", 0x3C, 0x597E, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintFisherText.TM42ExplanationText", 0x3C, 0x5984, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintFisherText.TM42NoRoomText", 0x3C, 0x5989, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintFisherText.YouCanHaveThisText", 0x3C, 0x5979, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGambler1Text.GymAlwaysClosedText", 0x3C, 0x58DF, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGambler1Text.GymLeaderReturnedText", 0x3C, 0x58E4, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGirlText.HasntHadHisCoffeeYetText", 0x3C, 0x5922, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGirlText.WhenIGoShopText", 0x3C, 0x5927, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGymLockedText.text", 0x3C, 0x59FC, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintGymSignText.text", 0x3C, 0x59F0, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintOldManSleepyText.PrivatePropertyText", 0x3C, 0x5945, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintOldManText.NotGoodEnoughForYouText", 0x3C, 0x59C0, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintOldManText.WantMeToShowYouAgainText", 0x3C, 0x59B6, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintOldManText.WatchCloselyText", 0x3C, 0x59BB, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintSignText.text", 0x3C, 0x59CC, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintTrainerTips1Text.text", 0x3C, 0x59D8, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintTrainerTips2Text.text", 0x3C, 0x59E4, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintYoungster1Text.text", 0x3C, 0x58C2, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintYoungster2Text.CaterpieAndWeedleDescriptionText", 0x3C, 0x590C, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintYoungster2Text.OkThenText", 0x3C, 0x5907, true], // scripts/ViridianCity_2.asm
  ["ViridianCityPrintYoungster2Text.YouWantToKnowAboutText", 0x3C, 0x5902, true], // scripts/ViridianCity_2.asm
  ["ViridianCityYoungster2CaterpieAndWeedleDescriptionText", 0x2D, 0x46CD, false], // text/ViridianCity.asm
  ["ViridianCityYoungster2OkThenText", 0x2D, 0x46BF, false], // text/ViridianCity.asm
  ["ViridianForestCooltrainerFAfterBattleText", 0x18, 0x51CD, true], // scripts/ViridianForest.asm
  ["ViridianForestCooltrainerFBattleText", 0x18, 0x51C3, true], // scripts/ViridianForest.asm
  ["ViridianForestCooltrainerFEndBattleText", 0x18, 0x51C8, true], // scripts/ViridianForest.asm
  ["ViridianForestNorthGateGrampsText", 0x17, 0x549D, true], // scripts/ViridianForestNorthGate.asm
  ["ViridianForestNorthGateSuperNerdText", 0x17, 0x5498, true], // scripts/ViridianForestNorthGate.asm
  ["ViridianForestPrintLeavingSignText.text", 0x3C, 0x656B, true], // scripts/ViridianForest_2.asm
  ["ViridianForestPrintTrainerTips1Text.text", 0x3C, 0x652F, true], // scripts/ViridianForest_2.asm
  ["ViridianForestPrintTrainerTips2Text.text", 0x3C, 0x6547, true], // scripts/ViridianForest_2.asm
  ["ViridianForestPrintTrainerTips3Text.text", 0x3C, 0x6553, true], // scripts/ViridianForest_2.asm
  ["ViridianForestPrintTrainerTips4Text.text", 0x3C, 0x655F, true], // scripts/ViridianForest_2.asm
  ["ViridianForestPrintUseAntidoteSignText.text", 0x3C, 0x653B, true], // scripts/ViridianForest_2.asm
  ["ViridianForestSouthGateGirlText", 0x17, 0x556E, true], // scripts/ViridianForestSouthGate.asm
  ["ViridianForestSouthGateLittleGirlText", 0x17, 0x5573, true], // scripts/ViridianForestSouthGate.asm
  ["ViridianForestYoungster1Text", 0x18, 0x516F, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster2AfterBattleText", 0x18, 0x51A0, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster2BattleText", 0x18, 0x5196, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster2EndBattleText", 0x18, 0x519B, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster3AfterBattleText", 0x18, 0x51AF, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster3BattleText", 0x18, 0x51A5, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster3EndBattleText", 0x18, 0x51AA, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster4AfterBattleText", 0x18, 0x51BE, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster4BattleText", 0x18, 0x51B4, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster4EndBattleText", 0x18, 0x51B9, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster5AfterBattleText", 0x18, 0x51DC, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster5BattleText", 0x18, 0x51D2, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster5EndBattleText", 0x18, 0x51D7, true], // scripts/ViridianForest.asm
  ["ViridianForestYoungster6Text", 0x18, 0x51E1, true], // scripts/ViridianForest.asm
  ["ViridianMartClerkParcelQuestText", 0x07, 0x4D27, true], // scripts/ViridianMart.asm
  ["ViridianMartClerkSayHiToOakText", 0x07, 0x4D1D, true], // scripts/ViridianMart.asm
  ["ViridianMartClerkYouCameFromPalletTownText", 0x07, 0x4D22, true], // scripts/ViridianMart.asm
  ["ViridianMartCooltrainerMText", 0x07, 0x4D32, true], // scripts/ViridianMart.asm
  ["ViridianMartYoungsterText", 0x07, 0x4D2D, true], // scripts/ViridianMart.asm
  ["ViridianNicknameHouseBaldingGuyText", 0x07, 0x4DDE, true], // scripts/ViridianNicknameHouse.asm
  ["ViridianNicknameHouseLittleGirlText", 0x07, 0x4DE3, true], // scripts/ViridianNicknameHouse.asm
  ["ViridianNicknameHouseSpearowText.Text", 0x07, 0x4DFA, true], // scripts/ViridianNicknameHouse.asm
  ["ViridianNicknameHouseSpearySignText", 0x07, 0x4DFF, true], // scripts/ViridianNicknameHouse.asm
  ["ViridianPokecenterCooltrainerMText", 0x11, 0x4273, true], // scripts/ViridianPokecenter.asm
  ["ViridianPokecenterGentlemanText", 0x11, 0x426E, true], // scripts/ViridianPokecenter.asm
  ["ViridianSchoolBlackboardText1", 0x17, 0x5E06, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianSchoolBlackboardText2", 0x17, 0x5E0B, true], // engine/events/hidden_events/school_blackboard.asm
  ["ViridianSchoolHouseBrunetteGirlText", 0x07, 0x4D83, true], // scripts/ViridianSchoolHouse.asm
  ["ViridianSchoolHousePrintCooltrainerFText.text", 0x3C, 0x5C16, true], // scripts/ViridianSchoolHouse_2.asm
  ["ViridianSchoolHousePrintLittleGirlText.text", 0x3C, 0x5C0A, true], // scripts/ViridianSchoolHouse_2.asm
  ["ViridianSchoolNotebookText1", 0x14, 0x6954, true], // engine/events/hidden_events/school_notebooks.asm
  ["ViridianSchoolNotebookText2", 0x14, 0x6959, true], // engine/events/hidden_events/school_notebooks.asm
  ["ViridianSchoolNotebookText3", 0x14, 0x695E, true], // engine/events/hidden_events/school_notebooks.asm
  ["ViridianSchoolNotebookText4", 0x14, 0x6963, true], // engine/events/hidden_events/school_notebooks.asm
  ["ViridianSchoolNotebookText5", 0x14, 0x694E, true], // engine/events/hidden_events/school_notebooks.asm
  ["WhatDoYouWantText", 0x01, 0x79CE, true], // engine/menus/players_pc.asm
  ["WhatText", 0x08, 0x582B, true], // engine/pokemon/bills_pc.asm
  ["WhatToDepositText", 0x01, 0x79D3, true], // engine/menus/players_pc.asm
  ["WhatToTossText", 0x01, 0x7A05, true], // engine/menus/players_pc.asm
  ["WhatToWithdrawText", 0x01, 0x79EC, true], // engine/menus/players_pc.asm
  ["WhenYouChangeBoxText", 0x1C, 0x7C52, true], // engine/menus/save.asm
  ["WithdrawHowManyText", 0x01, 0x79F1, true], // engine/menus/players_pc.asm
  ["WithdrewItemText", 0x01, 0x79F6, true], // engine/menus/players_pc.asm
  ["WouldYouLikeToSaveText", 0x1C, 0x7AD1, true], // engine/menus/save.asm
  ["YourNameIsText", 0x01, 0x671D, true], // engine/movie/oak_speech/oak_speech2.asm
  ["_AccessedBillsPCText", 0x28, 0x4281, false], // data/text/text_3.asm
  ["_AccessedMyPCText", 0x28, 0x42E8, false], // data/text/text_3.asm
  ["_AccessedSomeonesPCText", 0x28, 0x42B3, false], // data/text/text_3.asm
  ["_AntidoteText", 0x28, 0x41B9, false], // data/text/text_3.asm
  ["_AwakeningText", 0x28, 0x4216, false], // data/text/text_3.asm
  ["_BluesHouseDaisyBagFullText", 0x2A, 0x45E0, false], // text/BluesHouse.asm
  ["_BluesHouseDaisyOfferMapText", 0x2A, 0x4590, false], // text/BluesHouse.asm
  ["_BluesHouseDaisyRivalAtLabText", 0x2A, 0x456F, false], // text/BluesHouse.asm
  ["_BluesHouseDaisyUseMapText", 0x2A, 0x4603, false], // text/BluesHouse.asm
  ["_BluesHouseDaisyWalkingText", 0x2A, 0x4630, false], // text/BluesHouse.asm
  ["_BluesHouseTownMapText", 0x2A, 0x466F, false], // text/BluesHouse.asm
  ["_BoxFullText", 0x28, 0x4522, false], // data/text/text_3.asm
  ["_BurnHealText", 0x28, 0x41EB, false], // data/text/text_3.asm
  ["_CannotFlyHereText", 0x2D, 0x4105, false], // data/text/text_8.asm
  ["_CannotGetOffHereText", 0x2D, 0x4166, false], // data/text/text_8.asm
  ["_CannotUseItemsHereText", 0x2D, 0x414C, false], // data/text/text_8.asm
  ["_CannotUseTeleportNowText", 0x2D, 0x40E9, false], // data/text/text_8.asm
  ["_CantCarryMoreText", 0x28, 0x4417, false], // data/text/text_3.asm
  ["_CantDepositLastMonText", 0x28, 0x4501, false], // data/text/text_3.asm
  ["_CantTakeMonText", 0x28, 0x4580, false], // data/text/text_3.asm
  ["_ChooseABoxText", 0x29, 0x76DD, false], // data/text/text_4.asm
  ["_DepositHowManyText", 0x28, 0x4363, false], // data/text/text_3.asm
  ["_DepositWhichMonText", 0x28, 0x44CE, false], // data/text/text_3.asm
  ["_DiglettsCaveRoute2FishingGuruText", 0x28, 0x4C90, false], // text/DiglettsCaveRoute2.asm
  ["_DroppedHiddenCoinsText", 0x27, 0x7413, false], // data/text/text_2.asm
  ["_FileDataDestroyedText", 0x29, 0x7613, false], // data/text/text_4.asm
  ["_FlashLightsAreaText", 0x2D, 0x40A7, false], // data/text/text_8.asm
  ["_FoundHiddenCoins2Text", 0x27, 0x73FB, false], // data/text/text_2.asm
  ["_FoundHiddenCoinsText", 0x27, 0x73E3, false], // data/text/text_2.asm
  ["_FoundHiddenItemText", 0x27, 0x73A8, false], // data/text/text_2.asm
  ["_FoundItemText", 0x26, 0x4119, false], // data/text/text_1.asm
  ["_FullHealText", 0x28, 0x4224, false], // data/text/text_3.asm
  ["_GameSavedText", 0x29, 0x765D, false], // data/text/text_4.asm
  ["_GotOffBicycleText1", 0x2D, 0x6E92, false], // data/text/text_9.asm
  ["_GotOffBicycleText2", 0x2D, 0x6E9E, false], // data/text/text_9.asm
  ["_GotOnBicycleText1", 0x2D, 0x6E7D, false], // data/text/text_9.asm
  ["_GotOnBicycleText2", 0x2D, 0x6E8C, false], // data/text/text_9.asm
  ["_GotMapText", 0x2A, 0x45CF, false], // text/BluesHouse.asm
  ["_HiddenItemBagFullText", 0x27, 0x73B9, false], // data/text/text_2.asm
  ["_HisNameIsText", 0x28, 0x49DF, false], // data/text/text_3.asm
  ["_IceHealText", 0x28, 0x4202, false], // data/text/text_3.asm
  ["_IntroducePlayerText", 0x28, 0x48AE, false], // data/text/text_3.asm
  ["_IntroduceRivalText", 0x28, 0x48C9, false], // data/text/text_3.asm
  ["_IsItOKToTossItemText", 0x2D, 0x6EBD, false], // data/text/text_9.asm
  ["_ItemUseNoEffectText", 0x2D, 0x6DAB, false], // data/text/text_9.asm
  ["_ItemUseNotTimeText", 0x2D, 0x6D68, false], // data/text/text_9.asm
  ["_ItemUseNotYoursToUseText", 0x2D, 0x6D92, false], // data/text/text_9.asm
  ["_ItemWasStoredText", 0x28, 0x436E, false], // data/text/text_3.asm
  ["_JustAMomentText", 0x27, 0x6A9E, false], // data/text/text_2.asm
  ["_LinkCableHelpText1", 0x27, 0x6ED9, false], // data/text/text_2.asm
  ["_LinkCableHelpText2", 0x27, 0x6EFF, false], // data/text/text_2.asm
  ["_LinkCableInfoText1", 0x27, 0x6F23, false], // data/text/text_2.asm
  ["_LinkCableInfoText2", 0x27, 0x6F95, false], // data/text/text_2.asm
  ["_LinkCableInfoText3", 0x27, 0x6FC0, false], // data/text/text_2.asm
  ["_LooksContentText", 0x2C, 0x7830, false], // data/text/text_7.asm
  ["_MartSignText", 0x26, 0x40D2, false], // data/text/text_1.asm
  ["_MonIsTakenOutText", 0x28, 0x4543, false], // data/text/text_3.asm
  ["_MonWasReleasedText", 0x28, 0x460F, false], // data/text/text_3.asm
  ["_MonWasStoredText", 0x28, 0x44E3, false], // data/text/text_3.asm
  ["_NeedYourPokemonText", 0x2C, 0x77D3, false], // data/text/text_7.asm
  ["_NewBadgeRequiredText", 0x2D, 0x412E, false], // data/text/text_8.asm
  ["_UsedCutText", 0x2D, 0x7183, false], // data/text/text_9.asm
  ["_NothingToCutText", 0x2D, 0x7166, false], // data/text/text_9.asm
  ["_NoCyclingAllowedHereText", 0x2D, 0x6DF6, false], // data/text/text_9.asm
  ["_CoinCaseNumCoinsText", 0x2D, 0x6C02, false], // data/text/text_9.asm
  ["_NoMonText", 0x28, 0x4561, false], // data/text/text_3.asm
  ["_NoPokemonText", 0x28, 0x4C77, false], // data/text/text_3.asm (A5b7e CP1)
  ["_NoMoreRoomForItemText", 0x26, 0x412A, false], // data/text/text_1.asm
  ["_NoRoomToStoreText", 0x28, 0x43A4, false], // data/text/text_3.asm
  ["_NotHealthyEnoughText", 0x2D, 0x4119, false], // data/text/text_8.asm
  ["_NothingStoredText", 0x28, 0x43FD, false], // data/text/text_3.asm
  ["_NothingToDepositText", 0x28, 0x4386, false], // data/text/text_3.asm
  ["_OakSpeechText1", 0x28, 0x47BA, false], // data/text/text_3.asm
  ["_OakSpeechText2A", 0x28, 0x4814, false], // data/text/text_3.asm
  ["_OakSpeechText2B", 0x28, 0x4848, false], // data/text/text_3.asm
  ["_OakSpeechText3", 0x28, 0x492C, false], // data/text/text_3.asm
  ["_OaksLabGirlText", 0x2A, 0x4B4A, false], // text/OaksLab.asm
  ["_OaksLabGivePokeballsExplanationText", 0x2A, 0x49BE, false], // text/OaksLab.asm
  ["_OaksLabOak1ComeSeeMeSometimesText", 0x2A, 0x4A7D, false], // text/OaksLab.asm
  ["_OaksLabOak1DeliverParcelText", 0x2A, 0x4802, false], // text/OaksLab.asm
  ["_OaksLabOak1GoAheadItsYours", 0x2A, 0x4754, false], // text/OaksLab.asm
  ["_OaksLabOak1HowIsYourPokedexComingText", 0x2A, 0x4AC8, false], // text/OaksLab.asm
  ["_OaksLabOak1ParcelThanksText", 0x2A, 0x48A8, false], // text/OaksLab.asm
  ["_OaksLabOak1PokemonAroundTheWorldText", 0x2A, 0x4911, false], // text/OaksLab.asm
  ["_OaksLabOak1ReceivedPokeballsText", 0x2A, 0x4939, false], // text/OaksLab.asm
  ["_OaksLabOak1YouShouldTalkToIt", 0x2A, 0x47D0, false], // text/OaksLab.asm
  ["_OaksLabOak1YourPokemonCanFightText", 0x2A, 0x476F, false], // text/OaksLab.asm
  ["_OaksLabOak2Text", 0x2A, 0x4B47, false], // text/OaksLab.asm
  ["_OaksLabOakBePatientText", 0x2A, 0x4CC2, false], // text/OaksLab.asm
  ["_OaksLabOakChooseMonText", 0x2A, 0x4BBE, false], // text/OaksLab.asm
  ["_OaksLabOakDontGoAwayYetText", 0x2A, 0x4E53, false], // text/OaksLab.asm
  ["_OaksLabOakGivesText", 0x2A, 0x4DD2, false], // text/OaksLab.asm
  ["_OaksLabOakGotPokedexText", 0x2A, 0x5132, false], // text/OaksLab.asm
  ["_OaksLabOakIHaveARequestText", 0x2A, 0x5062, false], // text/OaksLab.asm
  ["_OaksLabOakMyInventionPokedexText", 0x2A, 0x50B0, false], // text/OaksLab.asm
  ["_OaksLabOakThatWasMyDreamText", 0x2A, 0x516C, false], // text/OaksLab.asm
  ["_OaksLabPikachuDislikesPokeballsText1", 0x2A, 0x4F4A, false], // text/OaksLab.asm
  ["_OaksLabPikachuDislikesPokeballsText2", 0x2A, 0x4F56, false], // text/OaksLab.asm
  ["_OaksLabPokedexText", 0x2A, 0x4B15, false], // text/OaksLab.asm
  ["_OaksLabReceivedText", 0x2A, 0x4E3D, false], // text/OaksLab.asm
  ["_OaksLabRivalAmIGreatOrWhatText", 0x2A, 0x4EDD, false], // text/OaksLab.asm
  ["_OaksLabRivalFedUpWithWaitingText", 0x2A, 0x4B9A, false], // text/OaksLab.asm
  ["_OaksLabRivalGrampsIsntAroundText", 0x2A, 0x468F, false], // text/OaksLab.asm
  ["_OaksLabRivalGrampsText", 0x2A, 0x5020, false], // text/OaksLab.asm
  ["_OaksLabRivalIPickedTheWrongPokemonText", 0x2A, 0x4EAF, false], // text/OaksLab.asm
  ["_OaksLabRivalIllGetABetterPokemonThanYou", 0x2A, 0x46DB, false], // text/OaksLab.asm
  ["_OaksLabRivalIllTakeYouOnText", 0x2A, 0x4E70, false], // text/OaksLab.asm
  ["_OaksLabRivalLeaveItAllToMeText", 0x2A, 0x5249, false], // text/OaksLab.asm
  ["_OaksLabRivalMyPokemonHasGrownStrongerText", 0x2A, 0x502C, false], // text/OaksLab.asm
  ["_OaksLabRivalMyPokemonLooksStrongerText", 0x2A, 0x4706, false], // text/OaksLab.asm
  ["_OaksLabRivalSmellYouLaterText", 0x2A, 0x4EFB, false], // text/OaksLab.asm
  ["_OaksLabRivalTakesText1", 0x2A, 0x4CEF, false], // text/OaksLab.asm
  ["_OaksLabRivalTakesText2", 0x2A, 0x4D10, false], // text/OaksLab.asm
  ["_OaksLabRivalTakesText3", 0x2A, 0x4D27, false], // text/OaksLab.asm
  ["_OaksLabRivalTakesText4", 0x2A, 0x4D44, false], // text/OaksLab.asm
  ["_OaksLabRivalTakesText5", 0x2A, 0x4D61, false], // text/OaksLab.asm
  ["_OaksLabRivalWhatAboutMeText", 0x2A, 0x4CA2, false], // text/OaksLab.asm
  ["_OaksLabScientistText", 0x2A, 0x52F3, false], // text/OaksLab.asm
  ["_OaksLabThatsAPokeball", 0x2A, 0x472D, false], // text/OaksLab.asm
  ["_OlderFileWillBeErasedText", 0x29, 0x7670, false], // data/text/text_4.asm
  ["_OnceReleasedText", 0x28, 0x45E4, false], // data/text/text_3.asm
  ["_PalletTownFisherText", 0x2D, 0x43C9, false], // text/PalletTown.asm
  ["_PalletTownGirlText", 0x2D, 0x4388, false], // text/PalletTown.asm
  ["_PalletTownOakComeWithMe", 0x2D, 0x4311, false], // text/PalletTown.asm
  ["_PalletTownOakHeyWaitDontGoOutText", 0x2D, 0x42B0, false], // text/PalletTown.asm
  ["_PalletTownOakThatWasCloseText", 0x2D, 0x42CF, false], // text/PalletTown.asm
  ["_PalletTownOakWhewText", 0x2D, 0x4303, false], // text/PalletTown.asm
  ["_PalletTownOaksLabSignText", 0x2D, 0x4420, false], // text/PalletTown.asm
  ["_PalletTownPlayersHouseSignText", 0x2D, 0x4462, false], // text/PalletTown.asm
  ["_PalletTownRivalsHouseSignText", 0x2D, 0x446D, false], // text/PalletTown.asm
  ["_PalletTownSignText", 0x2D, 0x4437, false], // text/PalletTown.asm
  ["_ParlyzHealText", 0x28, 0x41D3, false], // data/text/text_3.asm
  ["_PartyMenuBattleText", 0x28, 0x4160, false], // data/text/text_3.asm
  ["_PartyMenuItemUseText", 0x28, 0x4147, false], // data/text/text_3.asm
  ["_PartyMenuNormalText", 0x28, 0x4137, false], // data/text/text_3.asm
  ["_PartyMenuSwapMonText", 0x28, 0x418D, false], // data/text/text_3.asm
  ["_PikachuUnhappyText", 0x28, 0x45B2, false], // data/text/text_3.asm
  ["_PokeCenterSignText", 0x26, 0x40FC, false], // data/text/text_1.asm
  ["_PokemartAnythingElseText", 0x2C, 0x761E, false], // data/text/text_7.asm
  ["_PokemartBoughtItemText", 0x2C, 0x753E, false], // data/text/text_7.asm
  ["_PokemartBuyingGreetingText", 0x2C, 0x750D, false], // data/text/text_7.asm
  ["_PokemartGreetingText", 0x2C, 0x74A1, false], // data/text/text_7.asm
  ["_PokemartItemBagEmptyText", 0x2C, 0x75D4, false], // data/text/text_7.asm
  ["_PokemartItemBagFullText", 0x2C, 0x7575, false], // data/text/text_7.asm
  ["_PokemartNotEnoughMoneyText", 0x2C, 0x7558, false], // data/text/text_7.asm
  ["_PokemartTellBuyPriceText", 0x2C, 0x751E, false], // data/text/text_7.asm
  ["_PokemartTellSellPriceText", 0x2C, 0x75B3, false], // data/text/text_7.asm
  ["_PokemartThankYouText", 0x2C, 0x7612, false], // data/text/text_7.asm
  ["_PokemartUnsellableItemText", 0x2C, 0x75F5, false], // data/text/text_7.asm
  ["_PokemonCenterFarewellText", 0x2C, 0x7815, false], // data/text/text_7.asm
  ["_PokemonCenterWelcomeText", 0x2C, 0x7772, false], // data/text/text_7.asm
  ["_PokemonFightingFitText", 0x2C, 0x77ED, false], // data/text/text_7.asm
  ["_PokemonSellingGreetingText", 0x2C, 0x7595, false], // data/text/text_7.asm
  ["_PotionText", 0x28, 0x419F, false], // data/text/text_3.asm
  ["_RedsHouse1FMomLookingGreatText", 0x2A, 0x44C7, false], // text/RedsHouse1F.asm
  ["_RedsHouse1FMomWakeUpText", 0x2A, 0x440C, false], // text/RedsHouse1F.asm
  ["_RedsHouse1FMomYouShouldRestText", 0x2A, 0x4471, false], // text/RedsHouse1F.asm
  ["_RedsHouse1FTVStandByMeMovieText", 0x2A, 0x450A, false], // text/RedsHouse1F.asm
  ["_RedsHouse1FTVWrongSideText", 0x2A, 0x455C, false], // text/RedsHouse1F.asm
  ["_ReleaseWhichMonText", 0x28, 0x45CF, false], // data/text/text_3.asm
  ["_ReviveText", 0x28, 0x423B, false], // data/text/text_3.asm
  ["_Route1SignText", 0x28, 0x6D32, false], // text/Route1.asm
  ["_Route1Youngster1AlsoGotPokeballsText", 0x28, 0x6C64, false], // text/Route1.asm
  ["_Route1Youngster1GotPotionText", 0x28, 0x6C55, false], // text/Route1.asm
  ["_Route1Youngster1MartSampleText", 0x28, 0x6BD1, false], // text/Route1.asm
  ["_Route1Youngster1NoRoomText", 0x28, 0x6C8E, false], // text/Route1.asm
  ["_Route1Youngster2Text", 0x28, 0x6CB1, false], // text/Route1.asm
  ["_Route22PokemonLeagueSignText", 0x29, 0x6C41, false], // text/Route22.asm
  ["_Route22Rival1DefeatedText", 0x29, 0x6907, false], // text/Route22.asm
  ["_Route22Rival1VictoryText", 0x29, 0x6923, false], // text/Route22.asm
  ["_Route22Rival2DefeatedText", 0x29, 0x6963, false], // text/Route22.asm
  ["_Route22Rival2VictoryText", 0x29, 0x6980, false], // text/Route22.asm
  ["_Route22RivalAfterBattleText1", 0x29, 0x6A88, false], // text/Route22.asm
  ["_Route22RivalAfterBattleText2", 0x29, 0x6BC4, false], // text/Route22.asm
  ["_Route22RivalBeforeBattleText1", 0x29, 0x69E6, false], // text/Route22.asm
  ["_Route22RivalBeforeBattleText2", 0x29, 0x6B0D, false], // text/Route22.asm
  ["_Route2DiglettsCaveSignText", 0x28, 0x6D7C, false], // text/Route2.asm
  ["_Route2GateOaksAideFlashExplanationText", 0x28, 0x4DE5, false], // text/Route2Gate.asm
  ["_OaksAideHiText", 0x26, 0x4143, false], // data/text/text_1.asm
  ["_OaksAideUhOhText", 0x26, 0x41E4, false],
  ["_OaksAideComeBackText", 0x26, 0x4250, false],
  ["_OaksAideHereYouGoText", 0x26, 0x428C, false],
  ["_OaksAideGotItemText", 0x26, 0x42D9, false],
  ["_OaksAideNoRoomText", 0x26, 0x42EC, false],
  ["_Route2GateYoungsterText", 0x28, 0x4E15, false], // text/Route2Gate.asm
  ["_Route2SignText", 0x28, 0x6D57, false], // text/Route2.asm
  ["_Route2TradeHouseScientistText", 0x28, 0x4DA1, false], // text/Route2TradeHouse.asm
  ["_SavingText", 0x29, 0x7652, false], // data/text/text_4.asm
  ["_ShallWeHealYourPokemonText", 0x2C, 0x77B9, false], // data/text/text_7.asm
  ["_SleepingPikachuText1", 0x28, 0x411b, false], // data/text/text_3.asm (V2c CP2)
  ["_SleepingPikachuText2", 0x28, 0x449F, false], // data/text/text_3.asm
  ["_SwitchOnText", 0x28, 0x44BB, false], // data/text/text_3.asm
  ["_ThrewAwayItemText", 0x2D, 0x6EAA, false], // data/text/text_9.asm
  ["_TooImportantToTossText", 0x2D, 0x6ED6, false], // data/text/text_9.asm
  ["_TossHowManyText", 0x28, 0x4457, false], // data/text/text_3.asm
  ["_TownMapText", 0x27, 0x74E9, false], // data/text/text_2.asm
  ["_TurnPageText", 0x27, 0x6B20, false], // data/text/text_2.asm
  ["_TurnedOnPC1Text", 0x28, 0x426C, false], // data/text/text_3.asm
  ["_TurnedOnPC2Text", 0x28, 0x4317, false], // data/text/text_3.asm
  ["_ViridianBlackboardBurnText", 0x27, 0x718D, false], // data/text/text_2.asm
  ["_ViridianBlackboardFrozenText", 0x27, 0x7207, false], // data/text/text_2.asm
  ["_ViridianBlackboardPoisonText", 0x27, 0x70B6, false], // data/text/text_2.asm
  ["_ViridianBlackboardPrlzText", 0x27, 0x7123, false], // data/text/text_2.asm
  ["_ViridianBlackboardSleepText", 0x27, 0x704A, false], // data/text/text_2.asm
  ["_ViridianCityFisherReceivedTM42Text", 0x2D, 0x488C, false], // text/ViridianCity.asm
  ["_ViridianCityFisherTM42ExplanationText", 0x2D, 0x489F, false], // text/ViridianCity.asm
  ["_ViridianCityFisherTM42NoRoomText", 0x2D, 0x48C9, false], // text/ViridianCity.asm
  ["_ViridianCityGambler1GymAlwaysClosedText", 0x2D, 0x4629, false], // text/ViridianCity.asm
  ["_ViridianCityGambler1GymLeaderReturnedText", 0x2D, 0x4666, false], // text/ViridianCity.asm
  ["_ViridianCityGirlHasntHadHisCoffeeYetText", 0x2D, 0x4717, false], // text/ViridianCity.asm
  ["_ViridianCityGirlWhenIGoShopText", 0x2D, 0x4752, false], // text/ViridianCity.asm
  ["_ViridianCityGymLockedText", 0x2D, 0x4A98, false], // text/ViridianCity.asm
  ["_ViridianCityGymSignText", 0x2D, 0x4A80, false], // text/ViridianCity.asm
  ["_ViridianCityOldManHadMyCoffeeNowText", 0x2D, 0x44A4, false], // text/ViridianCity.asm
  ["_ViridianCityOldManLosingMyTouchText", 0x2D, 0x4553, false], // text/ViridianCity.asm
  ["_ViridianCityOldManNotGoodEnoughForYouText", 0x2D, 0x4947, false], // text/ViridianCity.asm
  ["_ViridianCityOldManSleepyPrivatePropertyText", 0x2D, 0x47A7, false], // text/ViridianCity.asm
  ["_ViridianCityOldManWantMeToShowYouAgainText", 0x2D, 0x48EB, false], // text/ViridianCity.asm
  ["_ViridianCityOldManWatchCloselyText", 0x2D, 0x4922, false], // text/ViridianCity.asm
  ["_ViridianCityOldManYouNeedToWeakenTheTargetText", 0x2D, 0x4478, false], // text/ViridianCity.asm
  ["_ViridianCitySignText", 0x2D, 0x496A, false], // text/ViridianCity.asm
  ["_ViridianCityTrainerTips1Text", 0x2D, 0x4997, false], // text/ViridianCity.asm
  ["_ViridianCityTrainerTips2Text", 0x2D, 0x49FA, false], // text/ViridianCity.asm
  ["_ViridianCityYoungster1Text", 0x2D, 0x45BD, false], // text/ViridianCity.asm
  ["_ViridianCityYoungster2YouWantToKnowAboutText", 0x2D, 0x4686, false], // text/ViridianCity.asm
  ["_ViridianForestCooltrainerFAfterBattleText", 0x26, 0x450A, false], // text/ViridianForest.asm
  ["_ViridianForestCooltrainerFBattleText", 0x26, 0x44DE, false], // text/ViridianForest.asm
  ["_ViridianForestCooltrainerFEndBattleText", 0x26, 0x44FA, false], // text/ViridianForest.asm
  ["_ViridianForestLeavingSignText", 0x26, 0x4757, false], // text/ViridianForest.asm
  ["_ViridianForestNorthGateGrampsText", 0x28, 0x4D46, false], // text/ViridianForestNorthGate.asm
  ["_ViridianForestNorthGateSuperNerdText", 0x28, 0x4CE6, false], // text/ViridianForestNorthGate.asm
  ["_ViridianForestSouthGateGirlText", 0x28, 0x4E51, false], // text/ViridianForestSouthGate.asm
  ["_ViridianForestSouthGateLittleGirlText", 0x28, 0x4E94, false], // text/ViridianForestSouthGate.asm
  ["_ViridianForestTrainerTips1Text", 0x26, 0x45FA, false], // text/ViridianForest.asm
  ["_ViridianForestTrainerTips2Text", 0x26, 0x4674, false], // text/ViridianForest.asm
  ["_ViridianForestTrainerTips3Text", 0x26, 0x46B6, false], // text/ViridianForest.asm
  ["_ViridianForestTrainerTips4Text", 0x26, 0x4703, false], // text/ViridianForest.asm
  ["_ViridianForestUseAntidoteSignText", 0x26, 0x4643, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster1Text", 0x26, 0x4333, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster2AfterBattleText", 0x26, 0x43B9, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster2BattleText", 0x26, 0x436F, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster2EndBattleText", 0x26, 0x439E, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster3AfterBattleText", 0x26, 0x4422, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster3BattleText", 0x26, 0x43DA, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster3EndBattleText", 0x26, 0x4409, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster4AfterBattleText", 0x26, 0x448C, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster4BattleText", 0x26, 0x444F, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster4EndBattleText", 0x26, 0x446F, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster5AfterBattleText", 0x26, 0x4581, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster5BattleText", 0x26, 0x453F, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster5EndBattleText", 0x26, 0x456D, false], // text/ViridianForest.asm
  ["_ViridianForestYoungster6Text", 0x26, 0x45B7, false], // text/ViridianForest.asm
  ["_ViridianMartClerkParcelQuestText", 0x2A, 0x5781, false], // text/ViridianMart.asm
  ["_ViridianMartClerkSayHiToOakText", 0x2A, 0x573E, false], // text/ViridianMart.asm
  ["_ViridianMartClerkYouCameFromPalletTownText", 0x2A, 0x5760, false], // text/ViridianMart.asm
  ["_ViridianMartCooltrainerMText", 0x2A, 0x5805, false], // text/ViridianMart.asm
  ["_ViridianMartYoungsterText", 0x2A, 0x57DD, false], // text/ViridianMart.asm
  ["_ViridianNicknameHouseBaldingGuyText", 0x2A, 0x58C8, false], // text/ViridianNicknameHouse.asm
  ["_ViridianNicknameHouseLittleGirlText", 0x2A, 0x591E, false], // text/ViridianNicknameHouse.asm
  ["_ViridianNicknameHouseSpearowText", 0x2A, 0x5938, false], // text/ViridianNicknameHouse.asm
  ["NurseChanseyText", 0x3C, 0x4F21, true], // engine/events/pokecenter_chansey.asm
  ["_NurseChanseyText", 0x26, 0x431D, false], // data/text/text_1.asm
  ["_ViridianNicknameHouseSpearySignText", 0x2A, 0x594A, false], // text/ViridianNicknameHouse.asm
  ["_ViridianPokecenterCooltrainerMText", 0x2A, 0x56F0, false], // text/ViridianPokecenter.asm
  ["_ViridianPokecenterGentlemanText", 0x2A, 0x56A9, false], // text/ViridianPokecenter.asm
  ["_ViridianSchoolBlackboardText1", 0x27, 0x6FE8, false], // data/text/text_2.asm
  ["_ViridianSchoolBlackboardText2", 0x27, 0x7026, false], // data/text/text_2.asm
  ["_ViridianSchoolHouseBrunetteGirlText", 0x2A, 0x5832, false], // text/ViridianSchoolHouse.asm
  ["_ViridianSchoolHouseCooltrainerFText", 0x2A, 0x5897, false], // text/ViridianSchoolHouse.asm
  ["_ViridianSchoolHouseLittleGirlText", 0x2A, 0x585D, false], // text/ViridianSchoolHouse.asm
  ["_ViridianSchoolNotebookText1", 0x27, 0x6B54, false], // data/text/text_2.asm
  ["_ViridianSchoolNotebookText2", 0x27, 0x6BF7, false], // data/text/text_2.asm
  ["_ViridianSchoolNotebookText3", 0x27, 0x6C6E, false], // data/text/text_2.asm
  ["_ViridianSchoolNotebookText4", 0x27, 0x6CDD, false], // data/text/text_2.asm
  ["_ViridianSchoolNotebookText5", 0x27, 0x6B30, false], // data/text/text_2.asm
  ["_WarpToLastPokemonCenterText", 0x2D, 0x40CA, false], // data/text/text_8.asm
  ["_WhatDoYouWantText", 0x28, 0x432C, false], // data/text/text_3.asm
  ["_WhatText", 0x28, 0x44C7, false], // data/text/text_3.asm
  ["_WhatToDepositText", 0x28, 0x4345, false], // data/text/text_3.asm
  ["_WhatToTossText", 0x28, 0x4437, false], // data/text/text_3.asm
  ["_WhatToWithdrawText", 0x28, 0x43C2, false], // data/text/text_3.asm
  ["_WhenYouChangeBoxText", 0x29, 0x769E, false], // data/text/text_4.asm
  ["_WithdrawHowManyText", 0x28, 0x43E1, false], // data/text/text_3.asm
  ["_WithdrewItemText", 0x28, 0x43EC, false], // data/text/text_3.asm
  ["_WouldYouLikeToSaveText", 0x29, 0x7630, false], // data/text/text_4.asm
  ["_YourNameIsText", 0x28, 0x49C4, false], // data/text/text_3.asm
  // A5b7g2 CP1 (notes/54-a5b7g-plan.md §5.2): hidden-event and bookshelf texts. Roots are
  // TextPredefs entries (data/text_predef_pointers.asm, checked against 00:3f67 in the ROM)
  // and the `ld hl` operands of the two text_asm bookshelf routines, which aren't listed.
  ["PushStartText", 0x07, 0x62F9, true], // engine/events/hidden_events/oaks_lab_posters.asm
  ["SaveOptionText", 0x07, 0x6317, true], // engine/events/hidden_events/oaks_lab_posters.asm
  ["StrengthsAndWeaknessesText", 0x07, 0x631C, true], // engine/events/hidden_events/oaks_lab_posters.asm
  ["OakLabEmailText", 0x07, 0x6693, true], // engine/events/hidden_events/oaks_lab_email.asm
  ["RedBedroomSNESText", 0x17, 0x5BB6, true], // engine/events/hidden_events/reds_room.asm
  ["ViridianCityPokecenterBenchGuyText", 0x18, 0x667B, true], // engine/events/hidden_events/bench_guys.asm
  ["BookcaseText", 0x18, 0x66E9, true], // engine/events/hidden_events/blues_room.asm
  ["IndigoPlateauStatuesText1", 0x03, 0x7A67, true], // engine/events/hidden_events/indigo_plateau_statues.asm
  ["IndigoPlateauStatuesText2", 0x03, 0x7A6C, true], // engine/events/hidden_events/indigo_plateau_statues.asm
  ["IndigoPlateauStatuesText3", 0x03, 0x7A71, true], // engine/events/hidden_events/indigo_plateau_statues.asm
  ["PokemonBooksText", 0x03, 0x7A91, true], // engine/events/hidden_events/book_or_sculpture.asm
  ["DiglettSculptureText", 0x03, 0x7A96, true], // engine/events/hidden_events/book_or_sculpture.asm
  ["ElevatorText", 0x03, 0x7A9B, true], // engine/events/hidden_events/elevator.asm
  ["PokemonStuffText", 0x03, 0x7AD3, true], // engine/events/hidden_events/pokemon_stuff.asm
  ["_ViridianCityPokecenterGuyText", 0x27, 0x60A0, false], // data/text/text_2.asm
  ["_BookcaseText", 0x27, 0x6492, false], // data/text/text_2.asm
  ["_PushStartText", 0x27, 0x64C5, false], // data/text/text_2.asm
  ["_SaveOptionText", 0x27, 0x64E3, false], // data/text/text_2.asm
  ["_StrengthsAndWeaknessesText", 0x27, 0x650B, false], // data/text/text_2.asm
  ["_OakLabEmailText", 0x27, 0x6911, false], // data/text/text_2.asm
  ["_RedBedroomSNESText", 0x27, 0x6DD8, false], // data/text/text_2.asm
  ["_IndigoPlateauStatuesText1", 0x27, 0x742F, false], // data/text/text_2.asm
  ["_IndigoPlateauStatuesText2", 0x27, 0x743F, false], // data/text/text_2.asm
  ["_IndigoPlateauStatuesText3", 0x27, 0x746E, false], // data/text/text_2.asm
  ["_PokemonBooksText", 0x27, 0x7499, false], // data/text/text_2.asm
  ["_DiglettSculptureText", 0x27, 0x74B6, false], // data/text/text_2.asm
  ["_ElevatorText", 0x27, 0x74D3, false], // data/text/text_2.asm
  ["_PokemonStuffText", 0x27, 0x74F7, false], // data/text/text_2.asm
  // V2 Pewter programs and FAR children; pret symbols, note 60 §13.1.
  ["PewterCityCooltrainerFText", 0x06, 0x5464, true],
  ["_PewterCityCooltrainerFText", 0x2D, 0x4AB6, false],
  ["PewterCityCooltrainerMText", 0x06, 0x5469, true],
  ["_PewterCityCooltrainerMText", 0x2D, 0x4B17, false],
  ["PewterCitySuperNerd1Text.DidYouCheckOutMuseumText", 0x06, 0x54AE, true],
  ["_PewterCitySuperNerd1DidYouCheckOutMuseumText", 0x2D, 0x4B8D, false],
  ["PewterCitySuperNerd1Text.WerentThoseFossilsAmazingText", 0x06, 0x54B3, true],
  ["_PewterCitySuperNerd1WerentThoseFossilsAmazingText", 0x2D, 0x4BAC, false],
  ["PewterCitySuperNerd1Text.YouHaveToGoText", 0x06, 0x54B8, true],
  ["_PewterCitySuperNerd1YouHaveToGoText", 0x2D, 0x4BD9, false],
  ["PewterCitySuperNerd1ItsRightHereText", 0x06, 0x54BD, true],
  ["_PewterCitySuperNerd1ItsRightHereText", 0x2D, 0x4BFD, false],
  ["PewterCitySuperNerd2Text.DoYouKnowWhatImDoingText", 0x06, 0x54E4, true],
  ["_PewterCitySuperNerd2DoYouKnowWhatImDoingText", 0x2D, 0x4C4B, false],
  ["PewterCitySuperNerd2Text.ThatsRightText", 0x06, 0x54E9, true],
  ["_PewterCitySuperNerd2ThatsRightText", 0x2D, 0x4C6F, false],
  ["PewterCitySuperNerd2Text.ImSprayingRepelText", 0x06, 0x54EE, true],
  ["_PewterCitySuperNerd2ImSprayingRepelText", 0x2D, 0x4C8C, false],
  ["PewterCityYoungsterText.YoureATrainerFollowMeText", 0x06, 0x551A, true],
  ["_PewterCityYoungsterYoureATrainerFollowMeText", 0x2D, 0x4CBE, false],
  ["PewterCityYoungsterGoTakeOnBrockText", 0x06, 0x551F, true],
  ["_PewterCityYoungsterGoTakeOnBrockText", 0x2D, 0x4D05, false],
  ["PewterCityTrainerTipsText", 0x06, 0x5524, true],
  ["_PewterCityTrainerTipsText", 0x2D, 0x4D35, false],
  ["PewterCityPoliceNoticeSignText", 0x06, 0x5529, true],
  ["_PewterCityPoliceNoticeSignText", 0x2D, 0x4D81, false],
  ["PewterCityMuseumSignText", 0x06, 0x552E, true],
  ["_PewterCityMuseumSignText", 0x2D, 0x4DE8, false],
  ["PewterCityGymSignText", 0x06, 0x5533, true],
  ["_PewterCityGymSignText", 0x2D, 0x4E02, false],
  ["PewterCitySignText", 0x06, 0x5538, true],
  ["_PewterCitySignText", 0x2D, 0x4E43, false],
  ["PewterMartYoungsterText.Text", 0x1D, 0x4503, true],
  ["_PewterMartYoungsterText", 0x2A, 0x6C9D, false],
  ["PewterMartSuperNerdText.Text", 0x1D, 0x4512, true],
  ["_PewterMartSuperNerdText", 0x2A, 0x6CFC, false],
  ["PewterPokecenterGentlemanText", 0x17, 0x4493, true],
  ["_PewterPokecenterGentlemanText", 0x2A, 0x6DF4, false],
  ["PewterPokecenterPrintCooltrainerFText.text", 0x3C, 0x5D9F, true],
  ["_PewterPokecenterText3", 0x2A, 0x6E34, false],
  ["PewterJigglypuff.Text", 0x3C, 0x5E19, true],
  ["_PewterPokecenterJigglypuffText", 0x2A, 0x6EAB, false],
  ["PewterNidoranHouseNidoranText", 0x07, 0x4E46, true],
  ["_PewterNidoranHouseNidoranText", 0x2A, 0x6BBF, false],
  ["PewterNidoranHouseLittleBoyText", 0x07, 0x4E56, true],
  ["_PewterNidoranHouseLittleBoyText", 0x2A, 0x6BD2, false],
  ["PewterNidoranHouseMiddleAgedManText", 0x07, 0x4E5B, true],
  ["_PewterNidoranHouseMiddleAgedManText", 0x2A, 0x6BE0, false],
  ["PewterSpeechHouseGamblerText", 0x07, 0x4E99, true],
  ["_PewterSpeechHouseGamblerText", 0x2A, 0x6D46, false],
  ["PewterSpeechHouseYoungsterText", 0x07, 0x4E9E, true],
  ["_PewterSpeechHouseYoungsterText", 0x2A, 0x6D9E, false],
  // V3 checkpoint-01 (note 88): Museum 2F's plain texts and signs (scripts/Museum2F.asm, text/Museum2F.asm).
  // Museum 1F's three farcalled PrintText bodies (scripts/Museum1F_2.asm); the other two texts are handlers (checkpoint-02).
  // V3 checkpoint-02a: Museum1FPrintScientist1Text's nine texts (scripts/Museum1F_2.asm, text/Museum1F.asm).
  ["Museum1FPrintScientist1Text.ComeAgainText", 0x3C, 0x5CFD, true],
  ["_Museum1FScientist1ComeAgainText", 0x2A, 0x6083, false],
  ["Museum1FPrintScientist1Text.WouldYouLikeToComeInText", 0x3C, 0x5D02, true],
  ["_Museum1FScientist1WouldYouLikeToComeInText", 0x2A, 0x6090, false],
  ["Museum1FPrintScientist1Text.ThankYouText", 0x3C, 0x5D07, true],
  ["_Museum1FScientist1ThankYouText", 0x2A, 0x60C9, false],
  ["Museum1FPrintScientist1Text.DontHaveEnoughMoneyText", 0x3C, 0x5D0C, true],
  ["_Museum1FScientist1DontHaveEnoughMoneyText", 0x2A, 0x60E1, false],
  ["Museum1FPrintScientist1Text.DoYouKnowWhatAmberIsText", 0x3C, 0x5D11, true],
  ["_Museum1FScientist1DoYouKnowWhatAmberIsText", 0x2A, 0x60FE, false],
  ["Museum1FPrintScientist1Text.TheresALabSomewhereText", 0x3C, 0x5D16, true],
  ["_Museum1FScientist1TheresALabSomewhereText", 0x2A, 0x6148, false],
  ["Museum1FPrintScientist1Text.AmberIsFossilizedTreeSapText", 0x3C, 0x5D1B, true],
  ["_Museum1FScientist1AmberIsFossilizedTreeSapText", 0x2A, 0x618D, false],
  ["Museum1FPrintScientist1Text.GoToOtherSideText", 0x3C, 0x5D20, true],
  ["_Museum1FScientist1GoToOtherSideText", 0x2A, 0x61AE, false],
  ["Museum1FPrintScientist1Text.TakePlentyOfTimeText", 0x3C, 0x5D25, true],
  ["_Museum1FScientist1TakePlentyOfTimeText", 0x2A, 0x61CC, false],
  // V3 checkpoint-04: Route 3, parents and text_far children from pret symbols.
  ["Route3SuperNerdText", 0x15, 0x559A, true],
  ["_Route3Text1", 0x28, 0x6D8B, false],
  ["Route3Youngster1BattleText", 0x15, 0x55A9, true],
  ["_Route3Youngster1BattleText", 0x28, 0x6DE7, false],
  ["Route3Youngster1EndBattleText", 0x15, 0x55AE, true],
  ["_Route3Youngster1EndBattleText", 0x28, 0x6E0B, false],
  ["Route3Youngster1AfterBattleText", 0x15, 0x55B3, true],
  ["_Route3Youngster1AfterBattleText", 0x28, 0x6E1F, false],
  ["Route3Youngster2BattleText", 0x15, 0x55C2, true],
  ["_Route3Youngster2BattleText", 0x28, 0x6E5E, false],
  ["Route3Youngster2EndBattleText", 0x15, 0x55C7, true],
  ["_Route3Youngster2EndBattleText", 0x28, 0x6E91, false],
  ["Route3Youngster2AfterBattleText", 0x15, 0x55CC, true],
  ["_Route3Youngster2AfterBattleText", 0x28, 0x6EA5, false],
  ["Route3CooltrainerF1BattleText", 0x15, 0x55DB, true],
  ["_Route3CooltrainerF1BattleText", 0x28, 0x6EE2, false],
  ["Route3CooltrainerF1EndBattleText", 0x15, 0x55E0, true],
  ["_Route3CooltrainerF1EndBattleText", 0x28, 0x6F00, false],
  ["Route3CooltrainerF1AfterBattleText", 0x15, 0x55E5, true],
  ["_Route3CooltrainerF1AfterBattleText", 0x28, 0x6F0D, false],
  ["Route3Youngster3BattleText", 0x15, 0x55F4, true],
  ["_Route3Youngster3BattleText", 0x28, 0x6F36, false],
  ["Route3Youngster3EndBattleText", 0x15, 0x55F9, true],
  ["_Route3Youngster3EndBattleText", 0x28, 0x6F56, false],
  ["Route3Youngster3AfterBattleText", 0x15, 0x55FE, true],
  ["_Route3Youngster3AfterBattleText", 0x28, 0x6F79, false],
  ["Route3CooltrainerF2BattleText", 0x15, 0x560D, true],
  ["_Route3CooltrainerF2BattleText", 0x28, 0x6FB9, false],
  ["Route3CooltrainerF2EndBattleText", 0x15, 0x5612, true],
  ["_Route3CooltrainerF2EndBattleText", 0x28, 0x6FE4, false],
  ["Route3CooltrainerF2AfterBattleText", 0x15, 0x5617, true],
  ["_Route3CooltrainerF2AfterBattleText", 0x28, 0x6FEE, false],
  ["Route3Youngster4BattleText", 0x15, 0x5626, true],
  ["_Route3Youngster4BattleText", 0x28, 0x701B, false],
  ["Route3Youngster4EndBattleText", 0x15, 0x562B, true],
  ["_Route3Youngster4EndBattleText", 0x28, 0x703B, false],
  ["Route3Youngster4AfterBattleText", 0x15, 0x5630, true],
  ["_Route3Youngster4AfterBattleText", 0x28, 0x704E, false],
  ["Route3Youngster5BattleText", 0x15, 0x563F, true],
  ["_Route3Youngster5BattleText", 0x28, 0x7075, false],
  ["Route3Youngster5EndBattleText", 0x15, 0x5644, true],
  ["_Route3Youngster5EndBattleText", 0x28, 0x7091, false],
  ["Route3Youngster5AfterBattleText", 0x15, 0x5649, true],
  ["_Route3Youngster5AfterBattleText", 0x28, 0x70A4, false],
  ["Route3CooltrainerF3BattleText", 0x15, 0x5658, true],
  ["_Route3CooltrainerF3BattleText", 0x28, 0x70D3, false],
  ["Route3CooltrainerF3EndBattleText", 0x15, 0x565D, true],
  ["_Route3CooltrainerF3EndBattleText", 0x28, 0x70EB, false],
  ["Route3CooltrainerF3AfterBattleText", 0x15, 0x5662, true],
  ["_Route3CooltrainerF3AfterBattleText", 0x28, 0x70F6, false],
  ["Route3SignText", 0x15, 0x5667, true],
  ["_Route3SignText", 0x28, 0x711A, false],
  // B1 checkpoint-01: Route 4 and the Mt. Moon Pokécenter.
  ["Route4CooltrainerF1Text", 0x15, 0x569E, true],
  ["_Route4CooltrainerF1Text", 0x28, 0x7131, false],
  ["Route4CooltrainerF2BattleText", 0x15, 0x56AD, true],
  ["_Route4CooltrainerF2BattleText", 0x28, 0x715E, false],
  ["Route4CooltrainerF2EndBattleText", 0x15, 0x56B2, true],
  ["_Route4CooltrainerF2EndBattleText", 0x28, 0x717F, false],
  ["Route4CooltrainerF2AfterBattleText", 0x15, 0x56B7, true],
  ["_Route4CooltrainerF2AfterBattleText", 0x28, 0x719B, false],
  ["Route4MtMoonSignText", 0x15, 0x56BC, true],
  ["_Route4MtMoonSignText", 0x28, 0x71E0, false],
  ["Route4SignText", 0x15, 0x56C1, true],
  ["_Route4SignText", 0x28, 0x71F9, false],
  ["MtMoonPokecenterYoungsterText", 0x12, 0x52CA, true],
  ["_MtMoonPokecenterYoungsterText", 0x28, 0x4EF5, false],
  ["MtMoonPokecenterGentlemanText", 0x12, 0x52CF, true],
  ["_MtMoonPokecenterGentlemanText", 0x28, 0x4F33, false],
  ["MtMoonPokecenterClipboardText", 0x12, 0x52E0, true],
  ["_MtMoonPokecenterClipboardText", 0x28, 0x4F80, false],
  ["MtMoonPokecenterBenchGuyText", 0x18, 0x668F, true],
  ["_MtMoonPokecenterBenchGuyText", 0x27, 0x618B, false],
  // V3 checkpoint-03b: Brock's pre-battle text and his end-of-battle text (scripts/PewterGym.asm).
  ["PewterGymBrockText.PreBattleText", 0x17, 0x437B, true],
  ["_PewterGymBrockPreBattleText", 0x2A, 0x6551, false],
  ["PewterGymBrockText.PostBattleAdviceText", 0x17, 0x4380, true],
  ["_PewterGymBrockPostBattleAdviceText", 0x2A, 0x660F, false],
  ["PewterGymBrockReceivedBoulderBadgeText", 0x17, 0x4399, true],
  ["_PewterGymBrockReceivedBoulderBadgeText", 0x2A, 0x6831, false],
  ["_PewterGymBrockBoulderBadgeInfoText", 0x2A, 0x689A, false],
  // V3 checkpoint-03a: the Jr. Trainer, the gym guide and the statues (scripts/PewterGym.asm, gym_statues.asm).
  ["PewterGymCooltrainerMBattleText", 0x17, 0x43AD, true],
  ["_PewterGymCooltrainerMBattleText", 0x2A, 0x6915, false],
  ["PewterGymCooltrainerMEndBattleText", 0x17, 0x43B2, true],
  ["_PewterGymCooltrainerMEndBattleText", 0x2A, 0x6958, false],
  ["PewterGymCooltrainerMAfterBattleText", 0x17, 0x43B7, true],
  ["_PewterGymCooltrainerMAfterBattleText", 0x2A, 0x698C, false],
  ["PewterGymGuidePreAdviceText", 0x17, 0x4403, true],
  ["_PewterGymGuidePreAdviceText", 0x2A, 0x69B8, false],
  ["PewterGymGuideBeginAdviceText", 0x17, 0x4408, true],
  ["_PewterGymGuideBeginAdviceText", 0x2A, 0x6A43, false],
  ["PewterGymGuideAdviceText", 0x17, 0x440D, true],
  ["_PewterGymGuideAdviceText", 0x2A, 0x6A63, false],
  ["PewterGymGuideFreeServiceText", 0x17, 0x4412, true],
  ["_PewterGymGuideFreeServiceText", 0x2A, 0x6ADD, false],
  ["PewterGymGuidePostBattleText", 0x17, 0x4417, true],
  ["_PewterGymGuidePostBattleText", 0x2A, 0x6B06, false],
  ["PewterGymGuyPikachuText", 0x17, 0x441C, true],
  ["_PewterGymGuyPikachuText", 0x2A, 0x6B35, false],
  ["GymStatueText1", 0x18, 0x6622, true],
  ["_GymStatueText1", 0x27, 0x603E, false],
  ["GymStatueText2", 0x18, 0x6627, true],
  ["_GymStatueText2", 0x27, 0x606E, false],
  // V3 checkpoint-02c: the two fossil predefs (engine/events/hidden_events/museum_fossils.asm).
  ["AerodactylFossilText", 0x17, 0x5BF7, true],
  ["_AerodactylFossilText", 0x27, 0x6E58, false],
  ["KabutopsFossilText", 0x17, 0x5C0D, true],
  ["_KabutopsFossilText", 0x27, 0x6E86, false],
  // V3 checkpoint-02b: the Old Amber scientist's four texts and the 2F hiker's three (scripts/Museum1F_2.asm, scripts/Museum2F.asm).
  ["Museum1FPrintScientist2Text.TakeThisToAPokemonLabText", 0x3C, 0x5D6B, true],
  ["_Museum1FScientist2TakeThisToAPokemonLabText", 0x2A, 0x620B, false],
  ["Museum1FPrintScientist2Text.ReceivedOldAmberText", 0x3C, 0x5D70, true],
  ["_Museum1FScientist2ReceivedOldAmberText", 0x2A, 0x62E8, false],
  ["Museum1FPrintScientist2Text.GetTheOldAmberCheckText", 0x3C, 0x5D76, true],
  ["_Museum1FScientist2GetTheOldAmberCheckText", 0x2A, 0x6300, false],
  ["Museum1FPrintScientist2Text.YouDontHaveSpaceText", 0x3C, 0x5D7B, true],
  ["_Museum1FScientist2YouDontHaveSpaceText", 0x2A, 0x6321, false],
  ["Museum2FHikerText1", 0x17, 0x420E, true],
  ["_Museum2FHikerText1", 0x2A, 0x6469, false],
  ["Museum2FHikerText2", 0x17, 0x4213, true],
  ["_Museum2FHikerText2", 0x2A, 0x648B, false],
  ["Museum2FHikerText3", 0x17, 0x4218, true],
  ["_Museum2FHikerText3", 0x2A, 0x64C7, false],
  ["Museum1FPrintGamblerText.Text", 0x3C, 0x5D31, true],
  ["_Museum1FGamblerText", 0x2A, 0x61EA, false],
  ["Museum1FPrintScientist3Text.Text", 0x3C, 0x5D87, true],
  ["_Museum1FScientist3Text", 0x2A, 0x6340, false],
  ["Museum1FPrintOldAmberText.Text", 0x3C, 0x5D93, true],
  ["_Museum1FOldAmberText", 0x2A, 0x637B, false],
  // Pewter Gym's three DisplayTextID texts for PewterGymBrockPostBattle (scripts/PewterGym.asm); the rest are handlers.
  ["PewterGymBrockWaitTakeThisText", 0x17, 0x4385, true],
  // B2 checkpoint-04: Cerulean Gym's seven pointers and their far text bodies.
  ["CeruleanGymMistyText.PreBattleText", 0x17, 0x468e, true],
  ["CeruleanGymMistyText.TM11ExplanationText", 0x17, 0x4693, true],
  ["CeruleanGymMistyCascadeBadgeInfoText", 0x17, 0x4698, true],
  ["CeruleanGymMistyReceivedTM11Text", 0x17, 0x469d, true],
  ["CeruleanGymMistyTM11NoRoomText", 0x17, 0x46a3, true],
  ["CeruleanGymMistyReceivedCascadeBadgeText", 0x17, 0x46a8, true],
  ["CeruleanGymBattleText1", 0x17, 0x46b7, true],
  ["CeruleanGymEndBattleText1", 0x17, 0x46bc, true],
  ["CeruleanGymAfterBattleText1", 0x17, 0x46c1, true],
  ["CeruleanGymBattleText2", 0x17, 0x46d0, true],
  ["CeruleanGymEndBattleText2", 0x17, 0x46d5, true],
  ["CeruleanGymAfterBattleText2", 0x17, 0x46da, true],
  ["CeruleanGymGymGuideText.ChampInMakingText", 0x17, 0x46f8, true],
  ["CeruleanGymGymGuideText.BeatMistyText", 0x17, 0x46fd, true],
  ["_CeruleanGymMistyPreBattleText", 0x2a, 0x720d, false],
  ["_CeruleanGymMistyTM11ExplanationText", 0x2a, 0x72d5, false],
  ["_CeruleanGymMistyCascadeBadgeInfoText", 0x2a, 0x730a, false],
  ["_CeruleanGymMistyReceivedTM11Text", 0x2a, 0x73d6, false],
  ["_CeruleanGymMistyTM11NoRoomText", 0x2a, 0x73e9, false],
  ["_CeruleanGymMistyReceivedCascadeBadgeText", 0x2a, 0x7409, false],
  ["_CeruleanGymBattleText1", 0x2a, 0x745f, false],
  ["_CeruleanGymEndBattleText1", 0x2a, 0x7492, false],
  ["_CeruleanGymAfterBattleText1", 0x2a, 0x74a7, false],
  ["_CeruleanGymBattleText2", 0x2a, 0x74ed, false],
  ["_CeruleanGymEndBattleText2", 0x2a, 0x750f, false],
  ["_CeruleanGymAfterBattleText2", 0x2a, 0x751e, false],
  ["_CeruleanGymGymGuideChampInMakingText", 0x2a, 0x7564, false],
  ["_CeruleanGymGymGuideBeatMistyText", 0x2a, 0x760a, false],
  // C3 checkpoint-04: Vermilion Gym trainer win texts and Guide branches (scripts/VermilionGym.asm).
  // The table also names Lt. Surge's inert text pointers; extract their call targets without registering a handler.
  ["VermilionGymLTSurgeThunderBadgeInfoText", 0x17, 0x4a6d, true],
  ["_VermilionGymLTSurgeThunderBadgeInfoText", 0x2b, 0x5970, false],
  ["VermilionGymLTSurgeText.PreBattleText", 0x17, 0x4a63, true],
  ["_VermilionGymLTSurgePreBattleText", 0x2b, 0x581c, false],
  ["VermilionGymLTSurgeText.PostBattleAdviceText", 0x17, 0x4a68, true],
  ["_VermilionGymLTSurgePostBattleAdviceText", 0x2b, 0x5907, false],
  ["VermilionGymLTSurgeReceivedTM24Text", 0x17, 0x4a72, true],
  ["_VermilionGymLTSurgeReceivedTM24Text", 0x2b, 0x59e8, false],
  ["_TM24ExplanationText", 0x2b, 0x59fd, false],
  ["VermilionGymLTSurgeTM24NoRoomText", 0x17, 0x4a7c, true],
  ["_VermilionGymLTSurgeTM24NoRoomText", 0x2b, 0x5a38, false],
  ["VermilionGymLTSurgeReceivedThunderBadgeText", 0x17, 0x4a81, true],
  ["_VermilionGymLTSurgeReceivedThunderBadgeText", 0x2b, 0x5a59, false],
  ["VermilionGymGentlemanEndBattleText", 0x17, 0x4a95, true],
  ["_VermilionGymGentlemanEndBattleText", 0x2b, 0x5ad0, false],
  ["VermilionGymSuperNerdEndBattleText", 0x17, 0x4aae, true],
  ["_VermilionGymSuperNerdEndBattleText", 0x2b, 0x5b4c, false],
  ["VermilionGymSailorEndBattleText", 0x17, 0x4ac7, true],
  ["_VermilionGymSailorEndBattleText", 0x2b, 0x5bb4, false],
  ["VermilionGymGymGuideText.ChampInMakingText", 0x17, 0x4aea, true],
  ["_VermilionGymGymGuideChampInMakingText", 0x2b, 0x5c33, false],
  ["VermilionGymGymGuideText.BeatLTSurgeText", 0x17, 0x4aef, true],
  ["_VermilionGymGymGuideBeatLTSurgeText", 0x2b, 0x5d31, false],
  ["_PewterGymBrockWaitTakeThisText", 0x2A, 0x66FA, false],
  ["PewterGymReceivedTM34Text", 0x17, 0x438A, true],
  ["_PewterGymReceivedTM34Text", 0x2A, 0x6715, false],
  ["_TM34ExplanationText", 0x2A, 0x6728, false],
  ["PewterGymTM34NoRoomText", 0x17, 0x4394, true],
  ["_PewterGymTM34NoRoomText", 0x2A, 0x6813, false],
  // D3 checkpoint-06 (scripts/CeladonGym.asm, text/CeladonGym.asm).
  ["CeladonGymErikaText.PreBattleText", 0x12, 0x4a75, true],
  ["_CeladonGymErikaPreBattleText", 0x2b, 0x6eaf, false],
  ["CeladonGymErikaReceivedRainbowBadgeText", 0x12, 0x4a7a, true],
  ["_CeladonGymErikaReceivedRainbowBadgeText", 0x2b, 0x6fe2, false],
  ["CeladonGymErikaPostBattleAdviceText", 0x12, 0x4a7f, true],
  ["_CeladonGymErikaPostBattleAdviceText", 0x2b, 0x7038, false],
  ["CeladonGymRainbowBadgeInfoText", 0x12, 0x4a84, true],
  ["_CeladonGymRainbowBadgeInfoText", 0x2b, 0x70a1, false],
  ["CeladonGymReceivedTM21Text", 0x12, 0x4a89, true],
  ["_CeladonGymReceivedTM21Text", 0x2b, 0x712c, false],
  ["_TM21ExplanationText", 0x2b, 0x7140, false],
  ["CeladonGymTM21NoRoomText", 0x12, 0x4a93, true],
  ["_CeladonGymTM21NoRoomText", 0x2b, 0x7196, false],
  ["CeladonGymBattleText2", 0x12, 0x4aa2, true],
  ["_CeladonGymBattleText2", 0x2b, 0x71b6, false],
  ["CeladonGymEndBattleText2", 0x12, 0x4aa7, true],
  ["_CeladonGymEndBattleText2", 0x2b, 0x71d9, false],
  ["CeladonGymAfterBattleText2", 0x12, 0x4aac, true],
  ["_CeladonGymAfterBattleText2", 0x2b, 0x71eb, false],
  ["CeladonGymBattleText3", 0x12, 0x4abb, true],
  ["_CeladonGymBattleText3", 0x2b, 0x7210, false],
  ["CeladonGymEndBattleText3", 0x12, 0x4ac0, true],
  ["_CeladonGymEndBattleText3", 0x2b, 0x7226, false],
  ["CeladonGymAfterBattleText3", 0x12, 0x4ac5, true],
  ["_CeladonGymAfterBattleText3", 0x2b, 0x7232, false],
  ["CeladonGymBattleText4", 0x12, 0x4ad4, true],
  ["_CeladonGymBattleText4", 0x2b, 0x7295, false],
  ["CeladonGymEndBattleText4", 0x12, 0x4ad9, true],
  ["_CeladonGymEndBattleText4", 0x2b, 0x72b1, false],
  ["CeladonGymAfterBattleText4", 0x12, 0x4ade, true],
  ["_CeladonGymAfterBattleText4", 0x2b, 0x72bf, false],
  ["CeladonGymBattleText5", 0x12, 0x4aed, true],
  ["_CeladonGymBattleText5", 0x2b, 0x72f1, false],
  ["CeladonGymEndBattleText5", 0x12, 0x4af2, true],
  ["_CeladonGymEndBattleText5", 0x2b, 0x7322, false],
  ["CeladonGymAfterBattleText5", 0x12, 0x4af7, true],
  ["_CeladonGymAfterBattleText5", 0x2b, 0x7327, false],
  ["CeladonGymBattleText6", 0x12, 0x4b06, true],
  ["_CeladonGymBattleText6", 0x2b, 0x7382, false],
  ["CeladonGymEndBattleText6", 0x12, 0x4b0b, true],
  ["_CeladonGymEndBattleText6", 0x2b, 0x73ad, false],
  ["CeladonGymAfterBattleText6", 0x12, 0x4b10, true],
  ["_CeladonGymAfterBattleText6", 0x2b, 0x73b7, false],
  ["CeladonGymBattleText7", 0x12, 0x4b1f, true],
  ["_CeladonGymBattleText7", 0x2b, 0x73f7, false],
  ["CeladonGymEndBattleText7", 0x12, 0x4b24, true],
  ["_CeladonGymEndBattleText7", 0x2b, 0x7428, false],
  ["CeladonGymAfterBattleText7", 0x12, 0x4b29, true],
  ["_CeladonGymAfterBattleText7", 0x2b, 0x7437, false],
  ["CeladonGymBattleText8", 0x12, 0x4b38, true],
  ["_CeladonGymBattleText8", 0x2b, 0x7475, false],
  ["CeladonGymEndBattleText8", 0x12, 0x4b3d, true],
  ["_CeladonGymEndBattleText8", 0x2b, 0x74b7, false],
  ["CeladonGymAfterBattleText8", 0x12, 0x4b42, true],
  ["_CeladonGymAfterBattleText8", 0x2b, 0x74c4, false],
  // F1 checkpoint-05 (scripts/FuchsiaGym.asm, text/FuchsiaGym.asm).
  ["FuchsiaGymKogaText.BeforeBattleText", 0x1d, 0x4d29, true],
  ["_FuchsiaGymKogaBeforeBattleText", 0x2c, 0x4cf1, false],
  ["FuchsiaGymKogaText.ReceivedSoulBadgeText", 0x1d, 0x4d2e, true],
  ["_FuchsiaGymKogaReceivedSoulBadgeText", 0x2c, 0x4da6, false],
  ["FuchsiaGymKogaText.PostBattleAdviceText", 0x1d, 0x4d33, true],
  ["_FuchsiaGymKogaPostBattleAdviceText", 0x2c, 0x4de4, false],
  ["FuchsiaGymKogaSoulBadgeInfoText", 0x1d, 0x4d38, true],
  ["_FuchsiaGymKogaSoulBadgeInfoText", 0x2c, 0x4e4d, false],
  ["FuchsiaGymKogaReceivedTM06Text", 0x1d, 0x4d3d, true],
  ["_FuchsiaGymKogaReceivedTM06Text", 0x2c, 0x4ecf, false],
  ["_FuchsiaGymKogaTM06ExplanationText", 0x2c, 0x4ee3, false],
  ["FuchsiaGymKogaTM06NoRoomText", 0x1d, 0x4d47, true],
  ["_FuchsiaGymKogaTM06NoRoomText", 0x2c, 0x4f27, false],
  ["FuchsiaGymRocker1BattleText", 0x1d, 0x4d56, true],
  ["_FuchsiaGymRocker1BattleText", 0x2c, 0x4f44, false],
  ["FuchsiaGymRocker1EndBattleText", 0x1d, 0x4d5b, true],
  ["_FuchsiaGymRocker1EndBattleText", 0x2c, 0x4fa6, false],
  ["FuchsiaGymRocker1AfterBattleText", 0x1d, 0x4d60, true],
  ["_FuchsiaGymRocker1AfterBattleText", 0x2c, 0x4fbc, false],
  ["FuchsiaGymRocker2BattleText", 0x1d, 0x4d6f, true],
  ["_FuchsiaGymRocker2BattleText", 0x2c, 0x4feb, false],
  ["FuchsiaGymRocker2EndBattleText", 0x1d, 0x4d74, true],
  ["_FuchsiaGymRocker2EndBattleText", 0x2c, 0x501e, false],
  ["FuchsiaGymRocker2AfterBattleText", 0x1d, 0x4d79, true],
  ["_FuchsiaGymRocker2AfterBattleText", 0x2c, 0x502c, false],
  ["FuchsiaGymRocker3BattleText", 0x1d, 0x4d88, true],
  ["_FuchsiaGymRocker3BattleText", 0x2c, 0x5062, false],
  ["FuchsiaGymRocker3EndBattleText", 0x1d, 0x4d8d, true],
  ["_FuchsiaGymRocker3EndBattleText", 0x2c, 0x508c, false],
  ["FuchsiaGymRocker3AfterBattleText", 0x1d, 0x4d92, true],
  ["_FuchsiaGymRocker3AfterBattleText", 0x2c, 0x50a0, false],
  ["FuchsiaGymRocker4BattleText", 0x1d, 0x4da1, true],
  ["_FuchsiaGymRocker4BattleText", 0x2c, 0x50e2, false],
  ["FuchsiaGymRocker4EndBattleText", 0x1d, 0x4da6, true],
  ["_FuchsiaGymRocker4EndBattleText", 0x2c, 0x511e, false],
  ["FuchsiaGymRocker4AfterBattleText", 0x1d, 0x4dab, true],
  ["_FuchsiaGymRocker4AfterBattleText", 0x2c, 0x5131, false],
  ["FuchsiaGymRocker5BattleText", 0x1d, 0x4dba, true],
  ["_FuchsiaGymRocker5BattleText", 0x2c, 0x5185, false],
  ["FuchsiaGymRocker5EndBattleText", 0x1d, 0x4dbf, true],
  ["_FuchsiaGymRocker5EndBattleText", 0x2c, 0x51e6, false],
  ["FuchsiaGymRocker5AfterBattleText", 0x1d, 0x4dc4, true],
  ["_FuchsiaGymRocker5AfterBattleText", 0x2c, 0x51ed, false],
  ["FuchsiaGymRocker6BattleText", 0x1d, 0x4dd3, true],
  ["_FuchsiaGymRocker6BattleText", 0x2c, 0x520a, false],
  ["FuchsiaGymRocker6EndBattleText", 0x1d, 0x4dd8, true],
  ["_FuchsiaGymRocker6EndBattleText", 0x2c, 0x5254, false],
  ["FuchsiaGymRocker6AfterBattleText", 0x1d, 0x4ddd, true],
  ["_FuchsiaGymRocker6AfterBattleText", 0x2c, 0x5267, false],
  ["FuchsiaGymGymGuideText.ChampInMakingText", 0x1d, 0x4df6, true],
  ["_FuchsiaGymGymGuideChampInMakingText", 0x2c, 0x52b6, false],
  ["FuchsiaGymGymGuideText.BeatKogaText", 0x1d, 0x4dfb, true],
  ["_FuchsiaGymGymGuideBeatKogaText", 0x2c, 0x5358, false],
  // G2 checkpoint-02 (scripts/SaffronGym.asm, text/SaffronGym.asm).
  ["SaffronGymSabrinaText.Text", 0x17, 0x5058, true], ["_SaffronGymSabrinaText", 0x2c, 0x6abd, false],
  ["SaffronGymSabrinaText.ReceivedMarshBadgeText", 0x17, 0x505d, true], ["_SaffronGymSabrinaReceivedMarshBadgeText", 0x2c, 0x6b7c, false],
  ["SaffronGymSabrinaText.PostBattleAdviceText", 0x17, 0x5064, true], ["_SaffronGymSabrinaPostBattleAdviceText", 0x2c, 0x6be5, false],
  ["SaffronGymSabrinaMarshBadgeInfoText", 0x17, 0x5069, true], ["_SaffronGymSabrinaMarshBadgeInfoText", 0x2c, 0x6c1f, false],
  ["SaffronGymSabrinaReceivedTM46Text", 0x17, 0x506e, true], ["_SaffronGymSabrinaReceivedTM46Text", 0x2c, 0x6cd6, false],
  ["_TM46ExplanationText", 0x2c, 0x6ce9, false],
  ["SaffronGymSabrinaTM46NoRoomText", 0x17, 0x5078, true], ["_SaffronGymSabrinaTM46NoRoomText", 0x2c, 0x6d2e, false],
  ["SaffronGymGymGuideText.ChampInMakingText", 0x17, 0x50dc, true], ["_SaffronGymGuideChampInMakingText", 0x2c, 0x6d51, false],
  ["SaffronGymGymGuideText.BeatSabrinaText", 0x17, 0x50e1, true], ["_SaffronGymGuideBeatSabrinaText", 0x2c, 0x6df9, false],
  ["SaffronGymChanneler1BattleText", 0x17, 0x50e6, true], ["_SaffronGymChanneler1BattleText", 0x2c, 0x6e3c, false],
  ["SaffronGymChanneler1EndBattleText", 0x17, 0x50eb, true], ["_SaffronGymChanneler1EndBattleText", 0x2c, 0x6e6b, false],
  ["SaffronGymChanneler1AfterBattleText", 0x17, 0x50f0, true], ["_SaffronGymChanneler1AfterBattleText", 0x2c, 0x6e7d, false],
  ["SaffronGymYoungster1BattleText", 0x17, 0x50f5, true], ["_SaffronGymYoungster1BattleText", 0x2c, 0x6ee9, false],
  ["SaffronGymYoungster1EndBattleText", 0x17, 0x50fa, true], ["_SaffronGymYoungster1EndBattleText", 0x2c, 0x6f0b, false],
  ["SaffronGymYoungster1AfterBattleText", 0x17, 0x50ff, true], ["_SaffronGymYoungster1AfterBattleText", 0x2c, 0x6f22, false],
  ["SaffronGymChanneler2BattleText", 0x17, 0x5104, true], ["_SaffronGymChanneler2BattleText", 0x2c, 0x6f40, false],
  ["SaffronGymChanneler2EndBattleText", 0x17, 0x5109, true], ["_SaffronGymChanneler2EndBattleText", 0x2c, 0x6f8f, false],
  ["SaffronGymChanneler2AfterBattleText", 0x17, 0x510e, true], ["_SaffronGymChanneler2AfterBattleText", 0x2c, 0x6f9b, false],
  ["SaffronGymYoungster2BattleText", 0x17, 0x5113, true], ["_SaffronGymYoungster2BattleText", 0x2c, 0x6fc7, false],
  ["SaffronGymYoungster2EndBattleText", 0x17, 0x5118, true], ["_SaffronGymYoungster2EndBattleText", 0x2c, 0x6fef, false],
  ["SaffronGymYoungster2AfterBattleText", 0x17, 0x511d, true], ["_SaffronGymYoungster2AfterBattleText", 0x2c, 0x7005, false],
  ["SaffronGymChanneler3BattleText", 0x17, 0x5122, true], ["_SaffronGymChanneler3BattleText", 0x2c, 0x703a, false],
  ["SaffronGymChanneler3EndBattleText", 0x17, 0x5127, true], ["_SaffronGymChanneler3EndBattleText", 0x2c, 0x705c, false],
  ["SaffronGymChanneler3AfterBattleText", 0x17, 0x512c, true], ["_SaffronGymChanneler3AfterBattleText", 0x2c, 0x706f, false],
  ["SaffronGymYoungster3BattleText", 0x17, 0x5131, true], ["_SaffronGymYoungster3BattleText", 0x2c, 0x709a, false],
  ["SaffronGymYoungster3EndBattleText", 0x17, 0x5136, true], ["_SaffronGymYoungster3EndBattleText", 0x2c, 0x70e2, false],
  ["SaffronGymYoungster3AfterBattleText", 0x17, 0x513b, true], ["_SaffronGymYoungster3AfterBattleText", 0x2c, 0x70fc, false],
  ["SaffronGymYoungster4BattleText", 0x17, 0x5140, true], ["_SaffronGymYoungster4BattleText", 0x2c, 0x7175, false],
  ["SaffronGymYoungster4EndBattleText", 0x17, 0x5145, true], ["_SaffronGymYoungster4EndBattleText", 0x2c, 0x71c8, false],
  ["SaffronGymYoungster4AfterBattleText", 0x17, 0x514a, true], ["_SaffronGymYoungster4AfterBattleText", 0x2c, 0x71d1, false],
  ["Museum2FYoungsterText", 0x17, 0x41D2, true],
  ["_Museum2FYoungsterText", 0x2A, 0x6399, false],
  ["Museum2FGrampsText", 0x17, 0x41D7, true],
  ["_Museum2FGrampsText", 0x2A, 0x63C1, false],
  ["Museum2FScientistText", 0x17, 0x41DC, true],
  ["_Museum2FScientistText", 0x2A, 0x6409, false],
  ["Museum2FBrunetteGirlText", 0x17, 0x41E1, true],
  ["_Museum2FBrunetteGirlText", 0x2A, 0x6427, false],
  ["Museum2FSpaceShuttleSignText", 0x17, 0x421D, true],
  ["_Museum2FSpaceShuttleSignText", 0x2A, 0x650A, false],
  ["Museum2FMoonStoneSignText", 0x17, 0x4222, true],
  ["_Museum2FMoonStoneSignText", 0x2A, 0x6522, false],
  ["PewterCityPokecenterBenchGuyText", 0x18, 0x6680, true],
  ["_PewterCityPokecenterGuyText", 0x27, 0x60D5, false],
  // A5c1 CP2: battle entries and FAR children (note 66 §10.2).
  ["_AIBattleWithdrawText", 0x27, 0x5E5B, false], // data/text/text_2.asm
  ["_AIBattleUseItemText", 0x27, 0x5E72, false], // data/text/text_2.asm
  ["_OutOfSafariBallsText", 0x27, 0x7511, false], // data/text/text_2.asm
  ["_WildRanText", 0x27, 0x753E, false], // data/text/text_2.asm
  ["_EnemyRanText", 0x27, 0x754F, false], // data/text/text_2.asm
  ["_HurtByPoisonText", 0x27, 0x7561, false], // data/text/text_2.asm
  ["_HurtByBurnText", 0x27, 0x7575, false], // data/text/text_2.asm
  ["_HurtByLeechSeedText", 0x27, 0x758B, false], // data/text/text_2.asm
  ["_EnemyMonFaintedText", 0x27, 0x759F, false], // data/text/text_2.asm
  ["_MoneyForWinningText", 0x27, 0x75B5, false], // data/text/text_2.asm
  ["_TrainerDefeatedText", 0x27, 0x75D1, false], // data/text/text_2.asm
  ["_PlayerMonFaintedText", 0x27, 0x75E4, false], // data/text/text_2.asm
  ["_UseNextMonText", 0x27, 0x75F2, false], // data/text/text_2.asm
  ["_Rival1WinText", 0x27, 0x7602, false], // data/text/text_2.asm
  ["_PlayerBlackedOutText2", 0x27, 0x7620, false], // data/text/text_2.asm
  ["_TrainerAboutToUseText", 0x27, 0x765C, false], // data/text/text_2.asm
  ["_TrainerSentOutText", 0x27, 0x768C, false], // data/text/text_2.asm
  ["_NoWillText", 0x27, 0x76A1, false], // data/text/text_2.asm
  ["_CantEscapeText", 0x27, 0x76BB, false], // data/text/text_2.asm
  ["_NoRunningText", 0x27, 0x76C9, false], // data/text/text_2.asm
  ["_GotAwayText", 0x27, 0x76F7, false], // data/text/text_2.asm
  ["_RunAwayText", 0x27, 0x7709, false], // data/text/text_2.asm
  ["_ItemsCantBeUsedHereText", 0x27, 0x771B, false], // data/text/text_2.asm
  ["_AlreadyOutText", 0x27, 0x7735, false], // data/text/text_2.asm
  ["_MoveNoPPText", 0x27, 0x774A, false], // data/text/text_2.asm
  ["_MoveDisabledText", 0x27, 0x7765, false], // data/text/text_2.asm
  ["_NoMovesLeftText", 0x27, 0x777C, false], // data/text/text_2.asm
  ["_MultiHitText", 0x27, 0x7794, false], // data/text/text_2.asm
  ["_ScaredText", 0x27, 0x77B1, false], // data/text/text_2.asm
  ["_GetOutText", 0x27, 0x77CD, false], // data/text/text_2.asm
  ["_FastAsleepText", 0x27, 0x77EB, false], // data/text/text_2.asm
  ["_WokeUpText", 0x27, 0x77FE, false], // data/text/text_2.asm
  ["_IsFrozenText", 0x27, 0x780A, false], // data/text/text_2.asm
  ["_FullyParalyzedText", 0x27, 0x781E, false], // data/text/text_2.asm
  ["_FlinchedText", 0x27, 0x7833, false], // data/text/text_2.asm
  ["_MustRechargeText", 0x27, 0x7840, false], // data/text/text_2.asm
  ["_DisabledNoMoreText", 0x27, 0x7852, false], // data/text/text_2.asm
  ["_IsConfusedText", 0x27, 0x7868, false], // data/text/text_2.asm
  ["_HurtItselfText", 0x27, 0x7878, false], // data/text/text_2.asm
  ["_ConfusedNoMoreText", 0x27, 0x789A, false], // data/text/text_2.asm
  ["_SavingEnergyText", 0x27, 0x78B0, false], // data/text/text_2.asm
  ["_UnleashedEnergyText", 0x27, 0x78C5, false], // data/text/text_2.asm
  ["_ThrashingAboutText", 0x27, 0x78DA, false], // data/text/text_2.asm
  ["_AttackContinuesText", 0x27, 0x78EF, false], // data/text/text_2.asm
  ["_CantMoveText", 0x27, 0x7905, false], // data/text/text_2.asm
  ["_MoveIsDisabledText", 0x27, 0x7913, false], // data/text/text_2.asm
  ["_ActorNameText", 0x27, 0x792A, false], // data/text/text_2.asm
  ["_UsedMove1Text", 0x27, 0x792E, false], // data/text/text_2.asm
  ["_UsedMove2Text", 0x27, 0x7937, false], // data/text/text_2.asm
  ["_UsedInsteadText", 0x27, 0x7940, false], // data/text/text_2.asm
  ["_MoveNameText", 0x27, 0x794C, false], // data/text/text_2.asm
  ["_EndUsedMove1Text", 0x27, 0x7951, false], // data/text/text_2.asm
  ["_EndUsedMove2Text", 0x27, 0x7954, false], // data/text/text_2.asm
  ["_EndUsedMove3Text", 0x27, 0x7957, false], // data/text/text_2.asm
  ["_EndUsedMove4Text", 0x27, 0x795A, false], // data/text/text_2.asm
  ["_EndUsedMove5Text", 0x27, 0x795D, false], // data/text/text_2.asm
  ["_AttackMissedText", 0x27, 0x7960, false], // data/text/text_2.asm
  ["_KeptGoingAndCrashedText", 0x27, 0x7973, false], // data/text/text_2.asm
  ["_UnaffectedText", 0x27, 0x798E, false], // data/text/text_2.asm
  ["_DoesntAffectMonText", 0x27, 0x799E, false], // data/text/text_2.asm
  ["_CriticalHitText", 0x27, 0x79B3, false], // data/text/text_2.asm
  ["_OHKOText", 0x27, 0x79C2, false], // data/text/text_2.asm
  ["_LoafingAroundText", 0x27, 0x79CF, false], // data/text/text_2.asm
  ["_BeganToNapText", 0x27, 0x79E7, false], // data/text/text_2.asm
  ["_WontObeyText", 0x27, 0x79FA, false], // data/text/text_2.asm
  ["_TurnedAwayText", 0x27, 0x7A0A, false], // data/text/text_2.asm
  ["_IgnoredOrdersText", 0x27, 0x7A1C, false], // data/text/text_2.asm
  ["_SubstituteTookDamageText", 0x27, 0x7A31, false], // data/text/text_2.asm
  ["_SubstituteBrokeText", 0x27, 0x7A54, false], // data/text/text_2.asm
  ["_BuildingRageText", 0x27, 0x7A6A, false], // data/text/text_2.asm
  ["_MirrorMoveFailedText", 0x27, 0x7A80, false], // data/text/text_2.asm
  ["_HitXTimesText", 0x27, 0x7A99, false], // data/text/text_2.asm
  ["_GainedText", 0x27, 0x7AAC, false], // data/text/text_2.asm
  ["_WithExpAllText", 0x27, 0x7ABA, false], // data/text/text_2.asm
  ["_BoostedText", 0x27, 0x7ACB, false], // data/text/text_2.asm
  ["_ExpPointsText", 0x27, 0x7AD8, false], // data/text/text_2.asm
  ["_GrewLevelText", 0x27, 0x7AEB, false], // data/text/text_2.asm
  ["_SuperEffectiveText", 0x27, 0x7B07, false], // data/text/text_2.asm
  ["_NotVeryEffectiveText", 0x27, 0x7B1D, false], // data/text/text_2.asm
  ["_SafariZoneEatingText", 0x27, 0x7B38, false], // data/text/text_2.asm
  ["_SafariZoneAngryText", 0x27, 0x7B4F, false], // data/text/text_2.asm
  ["_WildMonAppearedText", 0x27, 0x7B65, false], // data/text/text_2.asm
  ["_HookedMonAttackedText", 0x27, 0x7B7B, false], // data/text/text_2.asm
  ["_EnemyAppearedText", 0x28, 0x4000, false], // data/text/text_3.asm
  ["_TrainerWantsToFightText", 0x28, 0x400F, false], // data/text/text_3.asm
  ["_UnveiledGhostText", 0x28, 0x4024, false], // data/text/text_3.asm
  ["_GhostCantBeIDdText", 0x28, 0x404F, false], // data/text/text_3.asm
  ["_GoText", 0x28, 0x406D, false], // data/text/text_3.asm
  ["_DoItText", 0x28, 0x4074, false], // data/text/text_3.asm
  ["_GetmText", 0x28, 0x407E, false], // data/text/text_3.asm
  ["_EnemysWeakText", 0x28, 0x4087, false], // data/text/text_3.asm
  ["_PlayerMon1Text", 0x28, 0x40A1, false], // data/text/text_3.asm
  ["_PlayerMon2Text", 0x28, 0x40A7, false], // data/text/text_3.asm
  ["_EnoughText", 0x28, 0x40AE, false], // data/text/text_3.asm
  ["_OKExclamationText", 0x28, 0x40B8, false], // data/text/text_3.asm
  ["_GoodText", 0x28, 0x40BE, false], // data/text/text_3.asm
  ["_ComeBackText", 0x28, 0x40C6, false], // data/text/text_3.asm
  ["_PickUpPayDayMoneyText", 0x28, 0x40D3, false], // data/text/text_3.asm
  ["_FellAsleepText", 0x2A, 0x401A, false], // data/text/text_5.asm
  ["_AlreadyAsleepText", 0x2A, 0x402A, false], // data/text/text_5.asm
  ["_PoisonedText", 0x2A, 0x403E, false], // data/text/text_5.asm
  ["_BadlyPoisonedText", 0x2A, 0x404F, false], // data/text/text_5.asm
  ["_BurnedText", 0x2A, 0x4063, false], // data/text/text_5.asm
  ["_FrozenText", 0x2A, 0x4072, false], // data/text/text_5.asm
  ["_FireDefrostedText", 0x2A, 0x4087, false], // data/text/text_5.asm
  ["_MonsStatsRoseText", 0x2A, 0x409A, false], // data/text/text_5.asm
  ["_GreatlyRoseText", 0x2A, 0x40A5, false], // data/text/text_5.asm
  ["_RoseText", 0x2A, 0x40B0, false], // data/text/text_5.asm
  ["_MonsStatsFellText", 0x2A, 0x40B8, false], // data/text/text_5.asm
  ["_GreatlyFellText", 0x2A, 0x40C3, false], // data/text/text_5.asm
  ["_FellText", 0x2A, 0x40CE, false], // data/text/text_5.asm
  ["_RanFromBattleText", 0x2A, 0x40D6, false], // data/text/text_5.asm
  ["_RanAwayScaredText", 0x2A, 0x40EA, false], // data/text/text_5.asm
  ["_WasBlownAwayText", 0x2A, 0x40FE, false], // data/text/text_5.asm
  ["_ChargeMoveEffectText", 0x2A, 0x4111, false], // data/text/text_5.asm
  ["_MadeWhirlwindText", 0x2A, 0x4115, false], // data/text/text_5.asm
  ["_TookInSunlightText", 0x2A, 0x4129, false], // data/text/text_5.asm
  ["_LoweredItsHeadText", 0x2A, 0x413D, false], // data/text/text_5.asm
  ["_SkyAttackGlowingText", 0x2A, 0x4151, false], // data/text/text_5.asm
  ["_FlewUpHighText", 0x2A, 0x415F, false], // data/text/text_5.asm
  ["_DugAHoleText", 0x2A, 0x416F, false], // data/text/text_5.asm
  ["_BecameConfusedText", 0x2A, 0x417D, false], // data/text/text_5.asm
  ["_MimicLearnedMoveText", 0x2A, 0x4191, false], // data/text/text_5.asm
  ["_MoveWasDisabledText", 0x2A, 0x41A3, false], // data/text/text_5.asm
  ["_NothingHappenedText", 0x2A, 0x41BB, false], // data/text/text_5.asm
  ["_NoEffectText", 0x2A, 0x41CE, false], // data/text/text_5.asm
  ["_ButItFailedText", 0x2A, 0x41DA, false], // data/text/text_5.asm
  ["_DidntAffectText", 0x2A, 0x41EC, false], // data/text/text_5.asm
  ["_IsUnaffectedText", 0x2A, 0x4200, false], // data/text/text_5.asm
  ["_ParalyzedMayNotAttackText", 0x2A, 0x4212, false], // data/text/text_5.asm
  ["_SubstituteText", 0x2A, 0x4234, false], // data/text/text_5.asm
  ["_HasSubstituteText", 0x2A, 0x424E, false], // data/text/text_5.asm
  ["_TooWeakSubstituteText", 0x2A, 0x4263, false], // data/text/text_5.asm
  ["_WasSeededText", 0x2A, 0x4283, false], // data/text/text_5.asm
  ["_EvadedAttackText", 0x2A, 0x4292, false], // data/text/text_5.asm
  ["_HitWithRecoilText", 0x2A, 0x42A4, false], // data/text/text_5.asm
  ["_ConvertedTypeText", 0x2A, 0x42B9, false], // data/text/text_5.asm
  ["_StatusChangesEliminatedText", 0x2A, 0x42D0, false], // data/text/text_5.asm
  ["_GettingPumpedText", 0x2A, 0x42F4, false], // data/text/text_5.asm
  ["_StartedSleepingEffect", 0x2A, 0x4308, false], // data/text/text_5.asm
  ["_FellAsleepBecameHealthyText", 0x2A, 0x431D, false], // data/text/text_5.asm
  ["_RegainedHealthText", 0x2A, 0x4340, false], // data/text/text_5.asm
  ["_TransformedText", 0x2A, 0x4354, false], // data/text/text_5.asm
  ["_LightScreenProtectedText", 0x2A, 0x436F, false], // data/text/text_5.asm
  ["_ReflectGainedArmorText", 0x2A, 0x4396, false], // data/text/text_5.asm
  ["_ShroudedInMistText", 0x2A, 0x43A7, false], // data/text/text_5.asm
  ["_CoinsScatteredText", 0x2A, 0x43BD, false], // data/text/text_5.asm
  ["_SuckedHealthText", 0x2A, 0x43DA, false], // data/text/text_5.asm
  ["_DreamWasEatenText", 0x2A, 0x43F1, false], // data/text/text_5.asm
  ["_LearnedMove1Text", 0x2C, 0x7640, false], // data/text/text_7.asm
  ["_WhichMoveToForgetText", 0x2C, 0x7655, false], // data/text/text_7.asm
  ["_AbandonLearningText", 0x2C, 0x7676, false], // data/text/text_7.asm
  ["_DidNotLearnText", 0x2C, 0x768F, false], // data/text/text_7.asm
  ["_TryingToLearnText", 0x2C, 0x76A9, false], // data/text/text_7.asm
  ["_OneTwoAndText", 0x2C, 0x771E, false], // data/text/text_7.asm
  ["_PoofText", 0x2C, 0x772C, false], // data/text/text_7.asm
  ["_ForgotAndText", 0x2C, 0x7735, false], // data/text/text_7.asm
  ["_HMCantDeleteText", 0x2C, 0x7752, false], // data/text/text_7.asm
  ["_ItemUseBallText00", 0x2D, 0x69D9, false], // data/text/text_9.asm
  ["_ItemUseBallText01", 0x2D, 0x6A0F, false], // data/text/text_9.asm
  ["_ItemUseBallText02", 0x2D, 0x6A25, false], // data/text/text_9.asm
  ["_ItemUseBallText03", 0x2D, 0x6A41, false], // data/text/text_9.asm
  ["_ItemUseBallText04", 0x2D, 0x6A62, false], // data/text/text_9.asm
  ["_ItemUseBallText05", 0x2D, 0x6A7F, false], // data/text/text_9.asm
  ["_ItemUseBallText07", 0x2D, 0x6A9E, false], // data/text/text_9.asm
  ["_ItemUseBallText08", 0x2D, 0x6AC0, false], // data/text/text_9.asm
  ["_ItemUseBallText06", 0x2D, 0x6AE5, false], // data/text/text_9.asm
  ["_ThrewBaitText", 0x2D, 0x6B7A, false], // data/text/text_9.asm
  ["_ThrewRockText", 0x2D, 0x6B8E, false], // data/text/text_9.asm
  ["_PlayedFluteNoEffectText", 0x2D, 0x6B9F, false], // data/text/text_9.asm
  ["_FluteWokeUpText", 0x2D, 0x6BCE, false], // data/text/text_9.asm
  ["_PlayedFluteHadEffectText", 0x2D, 0x6BEA, false], // data/text/text_9.asm
  ["_RaisePPWhichTechniqueText", 0x2D, 0x6C66, false], // data/text/text_9.asm
  ["_RestorePPWhichTechniqueText", 0x2D, 0x6C84, false], // data/text/text_9.asm
  ["_PPMaxedOutText", 0x2D, 0x6CA4, false], // data/text/text_9.asm
  ["_PPIncreasedText", 0x2D, 0x6CBB, false], // data/text/text_9.asm
  ["_PPRestoredText", 0x2D, 0x6CCF, false], // data/text/text_9.asm
  ["_ThrowBallAtTrainerMonText1", 0x2D, 0x6DC5, false], // data/text/text_9.asm
  ["_ThrowBallAtTrainerMonText2", 0x2D, 0x6DE4, false], // data/text/text_9.asm
  ["_BoxFullCannotThrowBallText", 0x2D, 0x6E2B, false], // data/text/text_9.asm
  ["_ItemUseText001", 0x2D, 0x6E6E, false], // data/text/text_9.asm
  ["_ItemUseText002", 0x2D, 0x6E77, false], // data/text/text_9.asm
  ["WildMonAppearedText", 0x3D, 0x40C7, true], // engine/battle/common_text.asm
  ["HookedMonAttackedText", 0x3D, 0x40CC, true], // engine/battle/common_text.asm
  ["EnemyAppearedText", 0x3D, 0x40D1, true], // engine/battle/common_text.asm
  ["TrainerWantsToFightText", 0x3D, 0x40D6, true], // engine/battle/common_text.asm
  ["UnveiledGhostText", 0x3D, 0x40DB, true], // engine/battle/common_text.asm
  ["GhostCantBeIDdText", 0x3D, 0x40E0, true], // engine/battle/common_text.asm
  ["GoText", 0x3D, 0x413A, true], // engine/battle/common_text.asm
  ["DoItText", 0x3D, 0x4141, true], // engine/battle/common_text.asm
  ["GetmText", 0x3D, 0x4148, true], // engine/battle/common_text.asm
  ["EnemysWeakText", 0x3D, 0x414F, true], // engine/battle/common_text.asm
  ["PlayerMon1Text", 0x3D, 0x4158, true], // engine/battle/common_text.asm
  ["PlayerMon2Text", 0x3D, 0x4163, true], // engine/battle/common_text.asm
  ["EnoughText", 0x3D, 0x41B1, true], // engine/battle/common_text.asm
  ["OKExclamationText", 0x3D, 0x41B8, true], // engine/battle/common_text.asm
  ["GoodText", 0x3D, 0x41BF, true], // engine/battle/common_text.asm
  ["ComeBackText", 0x3D, 0x41CA, true], // engine/battle/common_text.asm
  ["StartBattle.outOfSafariBallsText", 0x0F, 0x41BE, true], // engine/battle/core.asm
  ["WildRanText", 0x0F, 0x423F, true], // engine/battle/core.asm
  ["EnemyRanText", 0x0F, 0x4244, true], // engine/battle/core.asm
  ["HurtByPoisonText", 0x0F, 0x4444, true], // engine/battle/core.asm
  ["HurtByBurnText", 0x0F, 0x4449, true], // engine/battle/core.asm
  ["HurtByLeechSeedText", 0x0F, 0x444E, true], // engine/battle/core.asm
  ["EnemyMonFaintedText", 0x0F, 0x4654, true], // engine/battle/core.asm
  ["MoneyForWinningText", 0x0F, 0x4706, true], // engine/battle/core.asm
  ["TrainerDefeatedText", 0x0F, 0x470B, true], // engine/battle/core.asm
  ["PlayerMonFaintedText", 0x0F, 0x47FA, true], // engine/battle/core.asm
  ["UseNextMonText", 0x0F, 0x4837, true], // engine/battle/core.asm
  ["Rival1WinText", 0x0F, 0x48E9, true], // engine/battle/core.asm
  ["PlayerBlackedOutText2", 0x0F, 0x48EE, true], // engine/battle/core.asm
  ["TrainerAboutToUseText", 0x0F, 0x4ADE, true], // engine/battle/core.asm
  ["TrainerSentOutText", 0x0F, 0x4AE3, true], // engine/battle/core.asm
  ["NoWillText", 0x0F, 0x4B19, true], // engine/battle/core.asm
  ["CantEscapeText", 0x0F, 0x4C01, true], // engine/battle/core.asm
  ["NoRunningText", 0x0F, 0x4C06, true], // engine/battle/core.asm
  ["GotAwayText", 0x0F, 0x4C0B, true], // engine/battle/core.asm
  ["DisplayBattleMenu.RunAwayText", 0x0F, 0x50DF, true], // engine/battle/core.asm
  ["ItemsCantBeUsedHereText", 0x0F, 0x51C8, true], // engine/battle/core.asm
  ["AlreadyOutText", 0x0F, 0x52FC, true], // engine/battle/core.asm
  ["MoveNoPPText", 0x0F, 0x54AE, true], // engine/battle/core.asm
  ["MoveDisabledText", 0x0F, 0x54B3, true], // engine/battle/core.asm
  ["NoMovesLeftText", 0x0F, 0x559B, true], // engine/battle/core.asm
  ["MultiHitText", 0x0F, 0x5977, true], // engine/battle/core.asm
  ["ScaredText", 0x0F, 0x59A2, true], // engine/battle/core.asm
  ["GetOutText", 0x0F, 0x59A7, true], // engine/battle/core.asm
  ["FastAsleepText", 0x0F, 0x5BAF, true], // engine/battle/core.asm
  ["WokeUpText", 0x0F, 0x5BB4, true], // engine/battle/core.asm
  ["IsFrozenText", 0x0F, 0x5BB9, true], // engine/battle/core.asm
  ["FullyParalyzedText", 0x0F, 0x5BBE, true], // engine/battle/core.asm
  ["FlinchedText", 0x0F, 0x5BC3, true], // engine/battle/core.asm
  ["MustRechargeText", 0x0F, 0x5BC8, true], // engine/battle/core.asm
  ["DisabledNoMoreText", 0x0F, 0x5BCD, true], // engine/battle/core.asm
  ["IsConfusedText", 0x0F, 0x5BD2, true], // engine/battle/core.asm
  ["HurtItselfText", 0x0F, 0x5BD7, true], // engine/battle/core.asm
  ["ConfusedNoMoreText", 0x0F, 0x5BDC, true], // engine/battle/core.asm
  ["SavingEnergyText", 0x0F, 0x5BE1, true], // engine/battle/core.asm
  ["UnleashedEnergyText", 0x0F, 0x5BE6, true], // engine/battle/core.asm
  ["ThrashingAboutText", 0x0F, 0x5BEB, true], // engine/battle/core.asm
  ["AttackContinuesText", 0x0F, 0x5BF0, true], // engine/battle/core.asm
  ["CantMoveText", 0x0F, 0x5BF5, true], // engine/battle/core.asm
  ["MoveIsDisabledText", 0x0F, 0x5C1A, true], // engine/battle/core.asm
  ["AttackMissedText", 0x0F, 0x5DB4, true], // engine/battle/core.asm
  ["KeptGoingAndCrashedText", 0x0F, 0x5DB9, true], // engine/battle/core.asm
  ["UnaffectedText", 0x0F, 0x5DBE, true], // engine/battle/core.asm
  ["DoesntAffectMonText", 0x0F, 0x5DC9, true], // engine/battle/core.asm
  ["CriticalHitText", 0x0F, 0x5DF0, true], // engine/battle/core.asm
  ["OHKOText", 0x0F, 0x5DF5, true], // engine/battle/core.asm
  ["LoafingAroundText", 0x0F, 0x5F28, true], // engine/battle/core.asm
  ["BeganToNapText", 0x0F, 0x5F2D, true], // engine/battle/core.asm
  ["WontObeyText", 0x0F, 0x5F32, true], // engine/battle/core.asm
  ["TurnedAwayText", 0x0F, 0x5F37, true], // engine/battle/core.asm
  ["IgnoredOrdersText", 0x0F, 0x5F3C, true], // engine/battle/core.asm
  ["SubstituteTookDamageText", 0x0F, 0x641E, true], // engine/battle/core.asm
  ["SubstituteBrokeText", 0x0F, 0x6423, true], // engine/battle/core.asm
  ["BuildingRageText", 0x0F, 0x646A, true], // engine/battle/core.asm
  ["MirrorMoveFailedText", 0x0F, 0x6496, true], // engine/battle/core.asm
  ["HitXTimesText", 0x0F, 0x6A0D, true], // engine/battle/core.asm
  ["PrintEmptyString.emptyString", 0x0F, 0x7026, true], // engine/battle/core.asm
  ["SuperEffectiveText", 0x0B, 0x7D38, true], // engine/battle/display_effectiveness.asm
  ["NotVeryEffectiveText", 0x0B, 0x7D3D, true], // engine/battle/display_effectiveness.asm
  ["FellAsleepText", 0x0F, 0x71C8, true], // engine/battle/effects.asm
  ["AlreadyAsleepText", 0x0F, 0x71CD, true], // engine/battle/effects.asm
  ["PoisonedText", 0x0F, 0x7262, true], // engine/battle/effects.asm
  ["BadlyPoisonedText", 0x0F, 0x7267, true], // engine/battle/effects.asm
  ["BurnedText", 0x0F, 0x738E, true], // engine/battle/effects.asm
  ["FrozenText", 0x0F, 0x7393, true], // engine/battle/effects.asm
  ["FireDefrostedText", 0x0F, 0x73D9, true], // engine/battle/effects.asm
  ["MonsStatsRoseText", 0x0F, 0x74DE, true], // engine/battle/effects.asm
  ["GreatlyRoseText", 0x0F, 0x74F8, true], // engine/battle/effects.asm
  ["RoseText", 0x0F, 0x74FD, true], // engine/battle/effects.asm
  ["MonsStatsFellText", 0x0F, 0x7617, true], // engine/battle/effects.asm
  ["GreatlyFellText", 0x0F, 0x7634, true], // engine/battle/effects.asm
  ["FellText", 0x0F, 0x7639, true], // engine/battle/effects.asm
  ["RanFromBattleText", 0x0F, 0x77B8, true], // engine/battle/effects.asm
  ["RanAwayScaredText", 0x0F, 0x77BD, true], // engine/battle/effects.asm
  ["WasBlownAwayText", 0x0F, 0x77C2, true], // engine/battle/effects.asm
  ["ChargeMoveEffectText", 0x0F, 0x78A3, true], // engine/battle/effects.asm
  ["MadeWhirlwindText", 0x0F, 0x78D4, true], // engine/battle/effects.asm
  ["TookInSunlightText", 0x0F, 0x78D9, true], // engine/battle/effects.asm
  ["LoweredItsHeadText", 0x0F, 0x78DE, true], // engine/battle/effects.asm
  ["SkyAttackGlowingText", 0x0F, 0x78E3, true], // engine/battle/effects.asm
  ["FlewUpHighText", 0x0F, 0x78E8, true], // engine/battle/effects.asm
  ["DugAHoleText", 0x0F, 0x78ED, true], // engine/battle/effects.asm
  ["BecameConfusedText", 0x0F, 0x797C, true], // engine/battle/effects.asm
  ["MimicLearnedMoveText", 0x0F, 0x7A52, true], // engine/battle/effects.asm
  ["MoveWasDisabledText", 0x0F, 0x7AE4, true], // engine/battle/effects.asm
  ["NothingHappenedText", 0x0F, 0x7B19, true], // engine/battle/effects.asm
  ["NoEffectText", 0x0F, 0x7B24, true], // engine/battle/effects.asm
  ["ButItFailedText", 0x0F, 0x7B34, true], // engine/battle/effects.asm
  ["DidntAffectText", 0x0F, 0x7B3F, true], // engine/battle/effects.asm
  ["IsUnaffectedText", 0x0F, 0x7B44, true], // engine/battle/effects.asm
  ["ParalyzedMayNotAttackText", 0x0F, 0x7B4F, true], // engine/battle/effects.asm
  ["PickUpPayDayMoneyText", 0x04, 0x7835, true], // engine/battle/end_of_battle.asm
  ["GainedText", 0x15, 0x54C6, true], // engine/battle/experience.asm
  ["WithExpAllText", 0x15, 0x54DF, true], // engine/battle/experience.asm
  ["BoostedText", 0x15, 0x54E8, true], // engine/battle/experience.asm
  ["ExpPointsText", 0x15, 0x54EC, true], // engine/battle/experience.asm
  ["GrewLevelText", 0x15, 0x54F1, true], // engine/battle/experience.asm
  ["_InitBattleCommon.emptyString", 0x3D, 0x6159, true], // engine/battle/init_battle.asm
  ["ConvertedTypeText", 0x04, 0x7997, true], // engine/battle/move_effects/conversion.asm
  ["SuckedHealthText", 0x01, 0x7784, true], // engine/battle/move_effects/drain_hp.asm
  ["DreamWasEatenText", 0x01, 0x7789, true], // engine/battle/move_effects/drain_hp.asm
  ["GettingPumpedText", 0x3D, 0x62B4, true], // engine/battle/move_effects/focus_energy.asm
  ["StatusChangesEliminatedText", 0x04, 0x7A1D, true], // engine/battle/move_effects/haze.asm
  ["StartedSleepingEffect", 0x3D, 0x6370, true], // engine/battle/move_effects/heal.asm
  ["FellAsleepBecameHealthyText", 0x3D, 0x6375, true], // engine/battle/move_effects/heal.asm
  ["RegainedHealthText", 0x3D, 0x637A, true], // engine/battle/move_effects/heal.asm
  ["WasSeededText", 0x0A, 0x7E03, true], // engine/battle/move_effects/leech_seed.asm
  ["EvadedAttackText", 0x0A, 0x7E08, true], // engine/battle/move_effects/leech_seed.asm
  ["ShroudedInMistText", 0x3D, 0x64D3, true], // engine/battle/move_effects/mist.asm
  ["CoinsScatteredText", 0x3D, 0x655D, true], // engine/battle/move_effects/pay_day.asm
  ["HitWithRecoilText", 0x04, 0x7968, true], // engine/battle/move_effects/recoil.asm
  ["LightScreenProtectedText", 0x3D, 0x649D, true], // engine/battle/move_effects/reflect_light_screen.asm
  ["ReflectGainedArmorText", 0x3D, 0x64A2, true], // engine/battle/move_effects/reflect_light_screen.asm
  ["SubstituteText", 0x05, 0x7CA1, true], // engine/battle/move_effects/substitute.asm
  ["HasSubstituteText", 0x05, 0x7CA6, true], // engine/battle/move_effects/substitute.asm
  ["TooWeakSubstituteText", 0x05, 0x7CAB, true], // engine/battle/move_effects/substitute.asm
  ["TransformedText", 0x3D, 0x6458, true], // engine/battle/move_effects/transform.asm
  ["SafariZoneEatingText", 0x01, 0x4141, true], // engine/battle/safari_zone.asm
  ["SafariZoneAngryText", 0x01, 0x4146, true], // engine/battle/safari_zone.asm
  ["AIBattleWithdrawText", 0x0E, 0x6817, true], // engine/battle/trainer_ai.asm
  ["AIBattleUseItemText", 0x0E, 0x68DA, true], // engine/battle/trainer_ai.asm
  ["UsedMoveText", 0x0F, 0x5C6D, true], // engine/battle/used_move_text.asm
  ["UsedMove1Text", 0x0F, 0x5C9F, true], // engine/battle/used_move_text.asm
  ["UsedMove2Text", 0x0F, 0x5CA6, true], // engine/battle/used_move_text.asm
  ["UsedMoveText_CheckObedience.UsedInsteadText", 0x0F, 0x5CB5, true], // engine/battle/used_move_text.asm
  ["MoveNameText", 0x0F, 0x5CBE, true], // engine/battle/used_move_text.asm
  ["EndUsedMove1Text", 0x0F, 0x5CDE, true], // engine/battle/used_move_text.asm
  ["EndUsedMove2Text", 0x0F, 0x5CE3, true], // engine/battle/used_move_text.asm
  ["EndUsedMove3Text", 0x0F, 0x5CE8, true], // engine/battle/used_move_text.asm
  ["EndUsedMove4Text", 0x0F, 0x5CED, true], // engine/battle/used_move_text.asm
  ["EndUsedMove5Text", 0x0F, 0x5CF2, true], // engine/battle/used_move_text.asm
  ["ItemUseBall.emptyString", 0x03, 0x5696, true], // engine/items/item_effects.asm
  ["ItemUseBallText00", 0x03, 0x5697, true], // engine/items/item_effects.asm
  ["ItemUseBallText01", 0x03, 0x569C, true], // engine/items/item_effects.asm
  ["ItemUseBallText02", 0x03, 0x56A1, true], // engine/items/item_effects.asm
  ["ItemUseBallText03", 0x03, 0x56A6, true], // engine/items/item_effects.asm
  ["ItemUseBallText04", 0x03, 0x56AB, true], // engine/items/item_effects.asm
  ["ItemUseBallText05", 0x03, 0x56B0, true], // engine/items/item_effects.asm
  ["ItemUseBallText07", 0x03, 0x56B7, true], // engine/items/item_effects.asm
  ["ItemUseBallText08", 0x03, 0x56BC, true], // engine/items/item_effects.asm
  ["ItemUseBallText06", 0x03, 0x56C1, true], // engine/items/item_effects.asm
  ["ThrewBaitText", 0x03, 0x5DC5, true], // engine/items/item_effects.asm
  ["ThrewRockText", 0x03, 0x5DCA, true], // engine/items/item_effects.asm
  ["PlayedFluteNoEffectText", 0x03, 0x60BA, true], // engine/items/item_effects.asm
  ["FluteWokeUpText", 0x03, 0x60BF, true], // engine/items/item_effects.asm
  ["PlayedFluteHadEffectText", 0x03, 0x60C4, true], // engine/items/item_effects.asm
  ["RaisePPWhichTechniqueText", 0x03, 0x6358, true], // engine/items/item_effects.asm
  ["RestorePPWhichTechniqueText", 0x03, 0x635D, true], // engine/items/item_effects.asm
  ["RefusingText", 0x03, 0x58A2, true], // engine/items/item_effects.asm
  ["_RefusingText", 0x2D, 0x6B3C, false], // data/text/text_9.asm
  ["VitaminStatRoseText", 0x03, 0x5D44, true], // engine/items/item_effects.asm
  ["VitaminNoEffectText", 0x03, 0x5D49, true], // engine/items/item_effects.asm
  ["_VitaminStatRoseText", 0x2D, 0x6B4E, false], // data/text/text_9.asm
  ["_VitaminNoEffectText", 0x2D, 0x6B60, false], // data/text/text_9.asm
  ["PPMaxedOutText", 0x03, 0x6362, true], // engine/items/item_effects.asm
  ["PPIncreasedText", 0x03, 0x6367, true], // engine/items/item_effects.asm
  ["PPRestoredText", 0x03, 0x636C, true], // engine/items/item_effects.asm
  ["ThrowBallAtTrainerMonText1", 0x03, 0x650E, true], // engine/items/item_effects.asm
  ["ThrowBallAtTrainerMonText2", 0x03, 0x6513, true], // engine/items/item_effects.asm
  ["BoxFullCannotThrowBallText", 0x03, 0x6522, true], // engine/items/item_effects.asm
  ["ItemUseText00", 0x03, 0x652C, true], // engine/items/item_effects.asm
  ["LearnedMove1Text", 0x01, 0x6D31, true], // engine/pokemon/learn_move.asm
  ["WhichMoveToForgetText", 0x01, 0x6D38, true], // engine/pokemon/learn_move.asm
  ["AbandonLearningText", 0x01, 0x6D3D, true], // engine/pokemon/learn_move.asm
  ["DidNotLearnText", 0x01, 0x6D42, true], // engine/pokemon/learn_move.asm
  ["TryingToLearnText", 0x01, 0x6D47, true], // engine/pokemon/learn_move.asm
  ["OneTwoAndText", 0x01, 0x6D4C, true], // engine/pokemon/learn_move.asm
  ["PoofText", 0x01, 0x6D88, true], // engine/pokemon/learn_move.asm
  ["ForgotAndText", 0x01, 0x6D8D, true], // engine/pokemon/learn_move.asm
  ["HMCantDeleteText", 0x01, 0x6D92, true], // engine/pokemon/learn_move.asm
  // A2 checkpoint-04a: machine teaching roots and far targets (pret symbols).
  ["BootedUpTMText", 0x03, 0x6483, true],
  ["BootedUpHMText", 0x03, 0x6488, true],
  ["TeachMachineMoveText", 0x03, 0x648d, true],
  ["MonCannotLearnMachineMoveText", 0x03, 0x6492, true],
  ["AlreadyKnowsText", 0x0b, 0x7d65, true],
  ["_BootedUpTMText", 0x2d, 0x6ce1, false],
  ["_BootedUpHMText", 0x2d, 0x6cf2, false],
  ["_TeachMachineMoveText", 0x2d, 0x6d04, false],
  ["_MonCannotLearnMachineMoveText", 0x2d, 0x6d30, false],
  ["_AlreadyKnowsText", 0x2d, 0x6ef6, false],
  ["PartyMenuUseTMText", 0x04, 0x5a47, true],
  ["_PartyMenuUseTMText", 0x28, 0x4177, false],
  // C1 checkpoint-03: Vermilion City's text_far roots and their children (text/VermilionCity.asm, bank 2D bodies);
  // the five farcall signs' printers' `.text` roots (scripts/VermilionCity_2.asm, bank 3C); Officer Jenny's five
  // texts; the Pokecenter's fishing guru and sailor; the Mart's two plain NPCs; the bench guy's text.
  ["VermilionCityBeautyText", 0x06, 0x5947, true],
  ["_VermilionCityBeautyText", 0x2d, 0x57b0, false],
  ["VermilionCityGambler1Text.DidYouSeeText", 0x06, 0x5965, true],
  ["_VermilionCityGambler1DidYouSeeText", 0x2d, 0x57fd, false],
  ["VermilionCityGambler1Text.SSAnneDepartedText", 0x06, 0x596a, true],
  ["_VermilionCityGambler1SSAnneDepartedText", 0x2d, 0x582a, false],
  ["VermilionCitySailor1Text.WelcomeToSSAnneText", 0x06, 0x59c2, true],
  ["_VermilionCitySailor1WelcomeToSSAnneText", 0x2d, 0x5865, false],
  ["VermilionCitySailor1Text.DoYouHaveATicketText", 0x06, 0x59c7, true],
  ["_VermilionCitySailor1DoYouHaveATicketText", 0x2d, 0x587c, false],
  ["VermilionCitySailor1Text.FlashedTicketText", 0x06, 0x59cc, true],
  ["_VermilionCitySailor1FlashedTicketText", 0x2d, 0x58b4, false],
  ["VermilionCitySailor1Text.YouNeedATicketText", 0x06, 0x59d1, true],
  ["_VermilionCitySailor1YouNeedATicketText", 0x2d, 0x58eb, false],
  ["VermilionCitySailor1Text.ShipSetSailText", 0x06, 0x59d6, true],
  ["_VermilionCitySailor1ShipSetSailText", 0x2d, 0x5939, false],
  ["VermilionCityGambler2Text", 0x06, 0x59db, true],
  ["_VermilionCityGambler2Text", 0x2d, 0x594d, false],
  ["VermilionCityMachopText", 0x06, 0x59e0, true],
  ["_VermilionCityMachopText", 0x2d, 0x599a, false],
  ["VermilionCityMachopText.StompingTheLandFlatText", 0x06, 0x59f1, true],
  ["_VermilionCityMachopStompingTheLandFlatText", 0x2d, 0x59b3, false],
  ["VermilionCitySailor2Text", 0x06, 0x59f6, true],
  ["_VermilionCitySailor2Text", 0x2d, 0x59d9, false],
  ["VermilionCityPrintSignText.text", 0x3c, 0x5a91, true],
  ["_VermilionCitySignText", 0x2d, 0x5b88, false],
  ["VermilionCityPrintNoticeSignText.text", 0x3c, 0x5a9d, true],
  ["_VermilionCityNoticeSignText", 0x2d, 0x5bb6, false],
  ["VermilionCityPrintPokemonFanClubSignText.text", 0x3c, 0x5aa9, true],
  ["_VermilionCityPokemonFanClubSignText", 0x2d, 0x5c2d, false],
  ["VermilionCityPrintGymSignText.text", 0x3c, 0x5ab5, true],
  ["_VermilionCityGymSignText", 0x2d, 0x5c53, false],
  ["VermilionCityPrintHarborSignText.text", 0x3c, 0x5ac1, true],
  ["_VermilionCityHarborSignText", 0x2d, 0x5c96, false],
  ["OfficerJennyText1", 0x3c, 0x5a70, true],
  ["_OfficerJennyText1", 0x2d, 0x5a23, false],
  ["OfficerJennyText2", 0x3c, 0x5a75, true],
  ["_OfficerJennyText2", 0x2d, 0x5a98, false],
  ["OfficerJennyText3", 0x3c, 0x5a7a, true],
  ["_OfficerJennyText3", 0x2d, 0x5b31, false],
  ["OfficerJennyText4", 0x3c, 0x5a80, true],
  ["_OfficerJennyText4", 0x2d, 0x5b54, false],
  ["OfficerJennyText5", 0x3c, 0x5a85, true],
  ["_OfficerJennyText5", 0x2d, 0x5b70, false],
  ["VermilionPokecenterFishingGuruText", 0x17, 0x4882, true],
  ["_VermilionPokecenterFishingGuruText", 0x2b, 0x50f8, false],
  ["VermilionPokecenterSailorText", 0x17, 0x4887, true],
  ["_VermilionPokecenterSailorText", 0x2b, 0x517f, false],
  ["VermilionCityPokecenterBenchGuyText", 0x18, 0x66a8, true],
  ["_VermilionPokecenterGuyText", 0x27, 0x6257, false],
  // C2 checkpoint-01: Dock, S.S. Anne 1F and Kitchen map text plus the shared hidden-trash handler.
  ["VermilionDockUnusedText", 0x07, 0x55c9, true],
  ["_VermilionDockUnusedText", 0x2b, 0x5e16, false],
  ["SSAnne1FWaiterText", 0x18, 0x52b8, true],
  ["_SSAnne1FWaiterText", 0x26, 0x4d6f, false],
  ["SSAnne1FSailorText", 0x18, 0x52bd, true],
  ["_SSAnne1FSailorText", 0x26, 0x4de5, false],
  ["SSAnneKitchenCook1Text", 0x18, 0x57f3, true],
  ["_SSAnneKitchenCook1Text", 0x26, 0x51e4, false],
  ["SSAnneKitchenCook2Text", 0x18, 0x57f8, true],
  ["_SSAnneKitchenCook2Text", 0x26, 0x5215, false],
  ["SSAnneKitchenCook3Text", 0x18, 0x57fd, true],
  ["_SSAnneKitchenCook3Text", 0x26, 0x5236, false],
  ["SSAnneKitchenCook4Text", 0x18, 0x5802, true],
  ["_SSAnneKitchenCook4Text", 0x26, 0x5254, false],
  ["SSAnneKitchenCook5Text", 0x18, 0x5807, true],
  ["_SSAnneKitchenCook5Text", 0x26, 0x528d, false],
  ["SSAnneKitchenCook6Text", 0x18, 0x580c, true],
  ["_SSAnneKitchenCook6Text", 0x26, 0x52c8, false],
  ["SSAnneKitchenCook7Text", 0x18, 0x5811, true],
  ["SSAnneKitchenCook7Text.MainCourseIsText", 0x18, 0x5835, true],
  ["_SSAnneKitchenCook7MainCourseIsText", 0x26, 0x5302, false],
  ["SSAnneKitchenCook7SalmonDuSaladText", 0x26, 0x5332, true],
  ["SSAnneKitchenCook7EelsAuBarbecueText", 0x26, 0x5373, true],
  ["SSAnneKitchenCook7PrimeBeefSteakText", 0x26, 0x53a6, true],
  ["VermilionGymTrashText", 0x17, 0x5e5b, true],
  ["_VermilionGymTrashText", 0x27, 0x727f, false],
  ["VermilionGymTrashSuccessText1", 0x17, 0x5f13, true],
  ["_VermilionGymTrashSuccessText1", 0x27, 0x729e, false],
  ["VermilionGymTrashSuccessText3", 0x17, 0x5f3a, true],
  ["_VermilionGymTrashSuccessText3", 0x27, 0x7329, false],
  ["VermilionGymTrashFailText", 0x17, 0x5f4d, true],
  ["_VermilionGymTrashFailText", 0x27, 0x7364, false],
  // C2 checkpoint-02: the 1F cabins' four trainer sets, five ordinary NPCs and Wigglytuff, plus the B1F cabins' six
  // trainer sets, Super Nerd and Machoke. Map-bank text_far stubs point to bodies in bank $26.
  ["SSAnne1FRoomsWigglytuffText", 0x18, 0x5a27, true],
  ["_SSAnne1FRoomsWigglytuffText", 0x26, 0x55d5, false],
  ["SSAnne1FRoomsGentleman1BattleText", 0x18, 0x5a34, true],
  ["_SSAnne1FRoomsGentleman1BattleText", 0x26, 0x55ef, false],
  ["SSAnne1FRoomsGentleman1EndBattleText", 0x18, 0x5a39, true],
  ["_SSAnne1FRoomsGentleman1EndBattleText", 0x26, 0x562c, false],
  ["SSAnne1FRoomsGentleman1AfterBattleText", 0x18, 0x5a3e, true],
  ["_SSAnne1FRoomsGentleman1AfterBattleText", 0x26, 0x563f, false],
  ["SSAnne1FRoomsGentleman2BattleText", 0x18, 0x5a43, true],
  ["_SSAnne1FRoomsGentleman2BattleText", 0x26, 0x565f, false],
  ["SSAnne1FRoomsGentleman2EndBattleText", 0x18, 0x5a48, true],
  ["_SSAnne1FRoomsGentleman2EndBattleText", 0x26, 0x5680, false],
  ["SSAnne1FRoomsGentleman2AfterBattleText", 0x18, 0x5a4d, true],
  ["_SSAnne1FRoomsGentleman2AfterBattleText", 0x26, 0x5698, false],
  ["SSAnne1FRoomsYoungsterBattleText", 0x18, 0x5a52, true],
  ["_SSAnne1FRoomsYoungsterBattleText", 0x26, 0x56bb, false],
  ["SSAnne1FRoomsYoungsterEndBattleText", 0x18, 0x5a57, true],
  ["_SSAnne1FRoomsYoungsterEndBattleText", 0x26, 0x56d1, false],
  ["SSAnne1FRoomsYoungsterAfterBattleText", 0x18, 0x5a5c, true],
  ["_SSAnne1FRoomsYoungsterAfterBattleText", 0x26, 0x56e5, false],
  ["SSAnne1FRoomsCooltrainerFBattleText", 0x18, 0x5a61, true],
  ["_SSAnne1FRoomsCooltrainerFBattleText", 0x26, 0x5719, false],
  ["SSAnne1FRoomsCooltrainerFEndBattleText", 0x18, 0x5a66, true],
  ["_SSAnne1FRoomsCooltrainerFEndBattleText", 0x26, 0x574c, false],
  ["SSAnne1FRoomsCooltrainerFAfterBattleText", 0x18, 0x5a6b, true],
  ["_SSAnne1FRoomsCooltrainerFAfterBattleText", 0x26, 0x5777, false],
  ["SSAnne1FRoomsGirl1Text", 0x18, 0x5a70, true],
  ["_SSAnne1FRoomsGirl1Text", 0x26, 0x57c5, false],
  ["SSAnne1FRoomsMiddleAgedManText", 0x18, 0x5a75, true],
  ["_SSAnne1FRoomsMiddleAgedManText", 0x26, 0x57f0, false],
  ["SSAnne1FRoomsLittleGirlText", 0x18, 0x5a7a, true],
  ["_SSAnne1FRoomsLittleGirlText", 0x26, 0x5812, false],
  ["SSAnne1FRoomsGirl2Text", 0x18, 0x5a7f, true],
  ["_SSAnne1FRoomsGirl2Text", 0x26, 0x5834, false],
  ["SSAnne1FRoomsGentleman3Text", 0x18, 0x5a84, true],
  ["_SSAnne1FRoomsGentleman3Text", 0x26, 0x5857, false],
  ["SSAnneB1FRoomsMachokeText", 0x18, 0x5e20, true],
  ["_SSAnneB1FRoomsMachokeText", 0x26, 0x5ba9, false],
  ["SSAnneB1FRoomsSailor1BattleText", 0x18, 0x5e2d, true],
  ["_SSAnneB1FRoomsSailor1BattleText", 0x26, 0x5bc2, false],
  ["SSAnneB1FRoomsSailor1EndBattleText", 0x18, 0x5e32, true],
  ["_SSAnneB1FRoomsSailor1EndBattleText", 0x26, 0x5bf6, false],
  ["SSAnneB1FRoomsSailor1AfterBattleText", 0x18, 0x5e37, true],
  ["_SSAnneB1FRoomsSailor1AfterBattleText", 0x26, 0x5c10, false],
  ["SSAnneB1FRoomsSailor2BattleText", 0x18, 0x5e3c, true],
  ["_SSAnneB1FRoomsSailor2BattleText", 0x26, 0x5c32, false],
  ["SSAnneB1FRoomsSailor2EndBattleText", 0x18, 0x5e41, true],
  ["_SSAnneB1FRoomsSailor2EndBattleText", 0x26, 0x5c51, false],
  ["SSAnneB1FRoomsSailor2AfterBattleText", 0x18, 0x5e46, true],
  ["_SSAnneB1FRoomsSailor2AfterBattleText", 0x26, 0x5c67, false],
  ["SSAnneB1FRoomsSailor3BattleText", 0x18, 0x5e4b, true],
  ["_SSAnneB1FRoomsSailor3BattleText", 0x26, 0x5c98, false],
  ["SSAnneB1FRoomsSailor3EndBattleText", 0x18, 0x5e50, true],
  ["_SSAnneB1FRoomsSailor3EndBattleText", 0x26, 0x5cb3, false],
  ["SSAnneB1FRoomsSailor3AfterBattleText", 0x18, 0x5e55, true],
  ["_SSAnneB1FRoomsSailor3AfterBattleText", 0x26, 0x5cc8, false],
  ["SSAnneB1FRoomsSailor4BattleText", 0x18, 0x5e5a, true],
  ["_SSAnneB1FRoomsSailor4BattleText", 0x26, 0x5cf2, false],
  ["SSAnneB1FRoomsSailor4EndBattleText", 0x18, 0x5e5f, true],
  ["_SSAnneB1FRoomsSailor4EndBattleText", 0x26, 0x5d11, false],
  ["SSAnneB1FRoomsSailor4AfterBattleText", 0x18, 0x5e64, true],
  ["_SSAnneB1FRoomsSailor4AfterBattleText", 0x26, 0x5d21, false],
  ["SSAnneB1FRoomsSailor5BattleText", 0x18, 0x5e69, true],
  ["_SSAnneB1FRoomsSailor5BattleText", 0x26, 0x5d51, false],
  ["SSAnneB1FRoomsSailor5EndBattleText", 0x18, 0x5e6e, true],
  ["_SSAnneB1FRoomsSailor5EndBattleText", 0x26, 0x5d7e, false],
  ["SSAnneB1FRoomsSailor5AfterBattleText", 0x18, 0x5e73, true],
  ["_SSAnneB1FRoomsSailor5AfterBattleText", 0x26, 0x5d96, false],
  ["SSAnneB1FRoomsFisherBattleText", 0x18, 0x5e78, true],
  ["_SSAnneB1FRoomsFisherBattleText", 0x26, 0x5dc2, false],
  ["SSAnneB1FRoomsFisherEndBattleText", 0x18, 0x5e7d, true],
  ["_SSAnneB1FRoomsFisherEndBattleText", 0x26, 0x5e00, false],
  ["SSAnneB1FRoomsFisherAfterBattleText", 0x18, 0x5e82, true],
  ["_SSAnneB1FRoomsFisherAfterBattleText", 0x26, 0x5e20, false],
  ["SSAnneB1FRoomsSuperNerdText", 0x18, 0x5e87, true],
  ["_SSAnneB1FRoomsSuperNerdText", 0x26, 0x5e4b, false],
  // C2 checkpoint-03: upper S.S. Anne decks, including the Bow's trainer headers.
  ["SSAnne2FWaiterText", 0x18, 0x550f, true],
  ["_SSAnne2FWaiterText", 0x26, 0x4e33, false],
  ["SSAnne2FRivalCutMasterText", 0x18, 0x553d, true],
  ["_SSAnne2FRivalCutMasterText", 0x26, 0x4fb5, false],
  ["SSAnne2FRivalText.Text", 0x18, 0x552e, true],
  ["_SSAnne2FRivalText", 0x26, 0x4e99, false],
  ["SSAnne2FRivalDefeatedText", 0x18, 0x5533, true],
  ["_SSAnne2FRivalDefeatedText", 0x26, 0x4f56, false],
  ["SSAnne2FRivalVictoryText", 0x18, 0x5538, true],
  ["_SSAnne2FRivalVictoryText", 0x26, 0x4f80, false],
  // C2 checkpoint-04: Captain-room text_far roots and children; the two signs are bank-$26 bodies.
  ["SSAnneCaptainsRoomRubCaptainsBackText", 0x18, 0x591a, true],
  ["_SSAnneCaptainsRoomRubCaptainsBackText", 0x26, 0x53dd, false],
  ["SSAnneCaptainsRoomCaptainIFeelMuchBetterText", 0x18, 0x5950, true],
  ["_SSAnneCaptainsRoomCaptainIFeelMuchBetterText", 0x26, 0x5447, false],
  ["SSAnneCaptainsRoomCaptainReceivedHM01Text", 0x18, 0x5955, true],
  ["_SSAnneCaptainsRoomCaptainReceivedHM01Text", 0x26, 0x550c, false],
  ["SSAnneCaptainsRoomCaptainNotSickAnymoreText", 0x18, 0x595b, true],
  ["_SSAnneCaptainsRoomCaptainNotSickAnymoreText", 0x26, 0x551b, false],
  ["SSAnneCaptainsRoomCaptainHM01NoRoomText", 0x18, 0x5960, true],
  ["_SSAnneCaptainsRoomCaptainHM01NoRoomText", 0x26, 0x555b, false],
  ["SSAnneCaptainsRoomTrashText", 0x18, 0x5965, true],
  ["_SSAnneCaptainsRoomTrashText", 0x26, 0x557e, false],
  ["SSAnneCaptainsRoomSeasickBookText", 0x18, 0x596a, true],
  ["_SSAnneCaptainsRoomSeasickBookText", 0x26, 0x559b, false],
  ["SSAnne2FRoomsGentleman1BattleText", 0x18, 0x5c68, true],
  ["_SSAnne2FRoomsGentleman1BattleText", 0x26, 0x5953, false],
  ["SSAnne2FRoomsGentleman1EndBattleText", 0x18, 0x5c6d, true],
  ["_SSAnne2FRoomsGentleman1EndBattleText", 0x26, 0x5983, false],
  ["SSAnne2FRoomsGentleman1AfterBattleText", 0x18, 0x5c72, true],
  ["_SSAnne2FRoomsGentleman1AfterBattleText", 0x26, 0x59a8, false],
  ["SSAnne2FRoomsFisherBattleText", 0x18, 0x5c77, true],
  ["_SSAnne2FRoomsFisherBattleText", 0x26, 0x59c9, false],
  ["SSAnne2FRoomsFisherEndBattleText", 0x18, 0x5c7c, true],
  ["_SSAnne2FRoomsFisherEndBattleText", 0x26, 0x59e6, false],
  ["SSAnne2FRoomsFisherAfterBattleText", 0x18, 0x5c81, true],
  ["_SSAnne2FRoomsFisherAfterBattleText", 0x26, 0x59f3, false],
  ["SSAnne2FRoomsGentleman2BattleText", 0x18, 0x5c86, true],
  ["_SSAnne2FRoomsGentleman2BattleText", 0x26, 0x5a29, false],
  ["SSAnne2FRoomsGentleman2EndBattleText", 0x18, 0x5c8b, true],
  ["_SSAnne2FRoomsGentleman2EndBattleText", 0x26, 0x5a56, false],
  ["SSAnne2FRoomsGentleman2AfterBattleText", 0x18, 0x5c90, true],
  ["_SSAnne2FRoomsGentleman2AfterBattleText", 0x26, 0x5a6a, false],
  ["SSAnne2FRoomsCooltrainerFBattleText", 0x18, 0x5c95, true],
  ["_SSAnne2FRoomsCooltrainerFBattleText", 0x26, 0x5a8a, false],
  ["SSAnne2FRoomsCooltrainerFEndBattleText", 0x18, 0x5c9a, true],
  ["_SSAnne2FRoomsCooltrainerFEndBattleText", 0x26, 0x5aa9, false],
  ["SSAnne2FRoomsCooltrainerFAfterBattleText", 0x18, 0x5c9f, true],
  ["_SSAnne2FRoomsCooltrainerFAfterBattleText", 0x26, 0x5ab8, false],
  ["_SSAnne2FRoomsGentleman3Text", 0x26, 0x5897, true],
  ["SSAnne2FRoomsGentleman4Text.Text", 0x18, 0x5c24, true],
  ["_SSAnne2FRoomsGentleman4Text", 0x26, 0x58f4, false],
  ["SSAnne2FRoomsGrampsText.Text", 0x18, 0x5c33, true],
  ["_SSAnne2FRoomsGrampsText", 0x26, 0x5932, false],
  ["SSAnne2FRoomsPrintGentleman5Text.text", 0x3c, 0x6577, true],
  ["_SSAnne2FRoomsGentleman5Text", 0x26, 0x5ad7, false],
  ["SSAnne2FRoomsPrintLittleBoyText.text", 0x3c, 0x6583, true],
  ["_SSAnne2FRoomsLittleBoyText", 0x26, 0x5b2b, false],
  ["SSAnne2FRoomsPrintBrunetteGirlText.text", 0x3c, 0x658f, true],
  ["_SSAnne2FRoomsBrunetteGirlText", 0x26, 0x5b5e, false],
  ["SSAnne2FRoomsPrintBeautyText.text", 0x3c, 0x659b, true],
  ["_SSAnne2FRoomsBeautyText", 0x26, 0x5b88, false],
  ["SSAnne3FSailorText", 0x11, 0x49d0, true],
  ["_SSAnne3FSailorText", 0x26, 0x504a, false],
  ["SSAnneBowSuperNerdText", 0x18, 0x5718, true],
  ["_SSAnneBowSuperNerdText", 0x26, 0x5087, false],
  ["SSAnneBowSailor1Text", 0x18, 0x571d, true],
  ["_SSAnneBowSailor1Text", 0x26, 0x50ba, false],
  ["SSAnneBowCooltrainerMText", 0x18, 0x5722, true],
  ["_SSAnneBowCooltrainerMText", 0x26, 0x50d9, false],
  ["SSAnneBowSailor2BattleText", 0x18, 0x5731, true],
  ["_SSAnneBowSailor2BattleText", 0x26, 0x510a, false],
  ["SSAnneBowSailor2EndBattleText", 0x18, 0x5736, true],
  ["_SSAnneBowSailor2EndBattleText", 0x26, 0x512c, false],
  ["SSAnneBowSailor2AfterBattleText", 0x18, 0x573b, true],
  ["_SSAnneBowSailor2AfterBattleText", 0x26, 0x513f, false],
  ["SSAnneBowSailor3BattleText", 0x18, 0x574a, true],
  ["_SSAnneBowSailor3BattleText", 0x26, 0x516f, false],
  ["SSAnneBowSailor3EndBattleText", 0x18, 0x574f, true],
  ["_SSAnneBowSailor3EndBattleText", 0x26, 0x518d, false],
  ["SSAnneBowSailor3AfterBattleText", 0x18, 0x5754, true],
  ["_SSAnneBowSailor3AfterBattleText", 0x26, 0x51a3, false],
  ["VermilionMartCooltrainerMText", 0x17, 0x48e0, true],
  ["_VermilionMartCooltrainerMText", 0x2b, 0x5738, false],
  ["VermilionMartCooltrainerFText", 0x17, 0x48e5, true],
  ["_VermilionMartCooltrainerFText", 0x2b, 0x57de, false],
  // C1 checkpoint-04: the three small Vermilion houses. Each root is a text_far stub in the map's bank; its child
  // body is in bank $2B (text/text_*.asm). The guru's TakeThis stub is text_far, sound_get_item_1, text_far, text_end.
  ["VermilionPidgeyHouseYoungsterText", 0x07, 0x540e, true],
  ["_VermilionPidgeyHouseYoungsterText", 0x2b, 0x5d51, false],
  ["VermilionPidgeyHousePidgeyText", 0x07, 0x5413, true],
  ["_VermilionPidgeyHousePidgeyText", 0x2b, 0x5d90, false],
  ["VermilionPidgeyHouseLetterText", 0x07, 0x5423, true],
  ["_VermilionPidgeyHouseLetterText", 0x2b, 0x5da4, false],
  ["VermilionOldRodHouseFishingGuruText.DoYouLikeToFishText", 0x15, 0x60a1, true],
  ["_VermilionOldRodHouseFishingGuruDoYouLikeToFishText", 0x2b, 0x5e87, false],
  ["VermilionOldRodHouseFishingGuruText.TakeThisText", 0x15, 0x60a6, true],
  ["_VermilionOldRodHouseFishingGuruTakeThisText", 0x2b, 0x5ecb, false],
  ["_VermilionOldRodHouseFishingGuruFishingIsAWayOfLifeText", 0x2b, 0x5f1b, false],
  ["VermilionOldRodHouseFishingGuruText.ThatsSoDisappointingText", 0x15, 0x60b0, true],
  ["_VermilionOldRodHouseFishingGuruThatsSoDisappointingText", 0x2b, 0x5f78, false],
  ["VermilionOldRodHouseFishingGuruText.HowAreTheFishBitingText", 0x15, 0x60b5, true],
  ["_VermilionOldRodHouseFishingGuruHowAreTheFishBitingText", 0x2b, 0x5f99, false],
  ["VermilionOldRodHouseFishingGuruText.NoRoomText", 0x15, 0x60ba, true],
  ["_VermilionOldRodHouseFishingGuruNoRoomText", 0x2b, 0x5fc3, false],
  // E1 checkpoint-04 (scripts/Route12SuperRodHouse.asm): the handler's five PrintText labels are in bank $15,
  // and their far-string bodies are in bank $28. ReceivedSuperRodText includes the item sound between two far strings.
  ["Route12SuperRodHouseFishingGuruText.DoYouLikeToFishText", 0x15, 0x64f2, true],
  ["_Route12SuperRodHouseFishingGuruDoYouLikeToFishText", 0x28, 0x5cb7, false],
  ["Route12SuperRodHouseFishingGuruText.ReceivedSuperRodText", 0x15, 0x64f7, true],
  ["_Route12SuperRodHouseFishingGuruReceivedSuperRodText", 0x28, 0x5d04, false],
  ["_Route12SuperRodHouseFishingGuruFishingWayOfLifeText", 0x28, 0x5d53, false],
  ["Route12SuperRodHouseFishingGuruText.ThatsDisappointingText", 0x15, 0x6501, true],
  ["_Route12SuperRodHouseFishingGuruThatsDisappointingText", 0x28, 0x5da5, false],
  ["Route12SuperRodHouseFishingGuruText.TryFishingText", 0x15, 0x6506, true],
  ["_Route12SuperRodHouseFishingGuruTryFishingText", 0x28, 0x5dc6, false],
  ["Route12SuperRodHouseFishingGuruText.NoRoomText", 0x15, 0x650b, true],
  ["_Route12SuperRodHouseFishingGuruNoRoomText", 0x28, 0x5e3c, false],
  ["VermilionTradeHouseGentlemanText", 0x06, 0x5d16, true],
  ["TeachingHMsText", 0x2b, 0x5e18, false],
  // C1 checkpoint-05: Fan Club PrintText stubs and their bank-$2B bodies.
  ["PokemonFanClubClefairyFanText.normaltext", 0x16, 0x5ac8, true],
  ["_PokemonFanClubClefairyFanNormalText", 0x2b, 0x51b8, false],
  ["PokemonFanClubClefairyFanText.bettertext", 0x16, 0x5acd, true],
  ["_PokemonFanClubClefairyFanBetterText", 0x2b, 0x51e5, false],
  ["PokemonFanClubClefairyFanText.yellowtext", 0x16, 0x5ad2, true],
  ["_PokemonFanClubClefairyFanText", 0x2b, 0x5217, false],
  ["PokemonFanClubSeelFanText.normaltext", 0x16, 0x5b00, true],
  ["_PokemonFanClubSeelFanNormalText", 0x2b, 0x5274, false],
  ["PokemonFanClubSeelFanText.bettertext", 0x16, 0x5b05, true],
  ["_PokemonFanClubSeelFanBetterText", 0x2b, 0x52a4, false],
  ["PokemonFanClubSeelFanText.yellowtext", 0x16, 0x5b0a, true],
  ["_PokemonFanClubSeelFanText", 0x2b, 0x52ce, false],
  ["PokemonFanClubClefairyText.Text", 0x16, 0x5b21, true],
  ["_PokemonFanClubClefairyText", 0x2b, 0x530e, false],
  ["PokemonFanClubSeelText.Text", 0x16, 0x5b38, true],
  ["_PokemonFanClubSeelText", 0x2b, 0x5321, false],
  ["PokemonFanClubChairmanText.IntroText", 0x16, 0x5bfc, true],
  ["_PokemonFanClubChairmanIntroText", 0x2b, 0x532f, false],
  ["PokemonFanClubChairmanText.StoryText", 0x16, 0x5c01, true],
  ["_PokemonFanClubChairmanStoryText", 0x2b, 0x53ce, false],
  ["PokemonFanClubChairmanText.BikeVoucherText", 0x16, 0x5c06, true],
  ["_PokemonFanClubReceivedBikeVoucherText", 0x2b, 0x551c, false],
  ["_PokemonFanClubExplainBikeVoucherText", 0x2b, 0x5532, false],
  ["PokemonFanClubChairmanText.NoStoryText", 0x16, 0x5c10, true],
  ["_PokemonFanClubNoStoryText", 0x2b, 0x55b1, false],
  ["PokemonFanClubChairmanText.FinalText", 0x16, 0x5c15, true],
  ["_PokemonFanClubChairFinalText", 0x2b, 0x55e0, false],
  ["PokemonFanClubChairmanText.BagFullText", 0x16, 0x5c1a, true],
  ["_PokemonFanClubBagFullText", 0x2b, 0x5621, false],
  ["PokemonFanClubChairmanText.PrintText1", 0x16, 0x5c1f, true],
  ["FanClubChairPrintText1", 0x2b, 0x5636, false],
  ["PokemonFanClubChairmanText.PrintText2", 0x16, 0x5c24, true],
  ["FanClubChairPrintText2", 0x2b, 0x56c2, false],
  ["PokemonFanClubChairmanText.PrintText3", 0x16, 0x5c29, true],
  ["FanClubChairPrintText3", 0x2b, 0x56e3, false],
  ["PokemonFanClubChairmanText.PrintText4", 0x16, 0x5c2e, true],
  ["FanClubChairPrintText4", 0x2b, 0x56f1, false],
  ["PokemonFanClubReceptionistText", 0x16, 0x5c33, true],
  ["_PokemonFanClubReceptionistText", 0x2b, 0x5710, false],
  ["FanClubPicture1Text", 0x17, 0x5c23, true],
  ["_FanClubPicture1Text", 0x27, 0x6eb2, false],
  ["FanClubPicture2Text", 0x17, 0x5c39, true],
  ["_FanClubPicture2Text", 0x27, 0x6ec5, false],
  // D1 checkpoint-02: the ROM script wrappers and text_far bodies for both tunnel floors.
  ...ROCK_TUNNEL_TRAINER_TEXTS.flatMap(([label, address, bank, farAddress]) => [
    [label, 0x11, address, true] as const,
    [`_${label}`, bank, farAddress, false] as const,
  ]),
  ["RockTunnel1FSignText", 0x11, 0x4692, true], ["_RockTunnel1FSignText", 0x28, 0x58bc, false],
  // D2 checkpoint-02: the four text_far children of PokemonTower2F's text_asm rival handler.
  ["PokemonTower1FReceptionistText", 0x18, 0x443a, true], ["_PokemonTower1FReceptionistText", 0x2b, 0x4155, false],
  ["PokemonTower1FMiddleAgedWomanText", 0x18, 0x443f, true], ["_PokemonTower1FMiddleAgedWomanText", 0x2b, 0x4192, false],
  ["PokemonTower1FBaldingGuyText", 0x18, 0x4444, true], ["_PokemonTower1FBaldingGuyText", 0x2b, 0x41bc, false],
  ["PokemonTower1FGirlText", 0x18, 0x4449, true], ["_PokemonTower1FGirlText", 0x2b, 0x41fa, false],
  ["PokemonTower1FChannelerText", 0x18, 0x444e, true], ["_PokemonTower1FChannelerText", 0x2b, 0x421c, false],
  ["PokemonTower2FChannelerText", 0x18, 0x4630, true], ["_PokemonTower2FChannelerText", 0x2b, 0x43f0, false],
  ["PokemonTower2FRivalText.WhatBringsYouHereText", 0x18, 0x461c, true],
  ["_PokemonTower2FRivalWhatBringsYouHereText", 0x2b, 0x4251, false],
  ["PokemonTower2FRivalText.DefeatedText", 0x18, 0x4621, true],
  ["_PokemonTower2FRivalDefeatedText", 0x2b, 0x42bb, false],
  ["PokemonTower2FRivalText.VictoryText", 0x18, 0x4626, true],
  ["_PokemonTower2FRivalVictoryText", 0x2b, 0x42ea, false],
  ["PokemonTower2FRivalText.HowsYourDexText", 0x18, 0x462b, true],
  ["_PokemonTower2FRivalHowsYourDexText", 0x2b, 0x432d, false],
  // D2 checkpoint-03: standard trainer text roots for both upper floors.
  ["PokemonTower3FChanneler1BattleText", 0x18, 0x471f, true], ["_PokemonTower3FChanneler1BattleText", 0x2b, 0x444c, false],
  ["PokemonTower3FChanneler1EndBattleText", 0x18, 0x4724, true], ["_PokemonTower3FChanneler1EndBattleText", 0x2b, 0x446a, false],
  ["PokemonTower3FChanneler1AfterBattleText", 0x18, 0x4729, true], ["_PokemonTower3FChanneler1AfterBattleText", 0x2b, 0x447a, false],
  ["PokemonTower3FChanneler2BattleText", 0x18, 0x472e, true], ["_PokemonTower3FChanneler2BattleText", 0x2b, 0x44ac, false],
  ["PokemonTower3FChanneler2EndBattleText", 0x18, 0x4733, true], ["_PokemonTower3FChanneler2EndBattleText", 0x2b, 0x44c0, false],
  ["PokemonTower3FChanneler2AfterBattleText", 0x18, 0x4738, true], ["_PokemonTower3FChanneler2AfterBattleText", 0x2b, 0x44d7, false],
  ["PokemonTower3FChanneler3BattleText", 0x18, 0x473d, true], ["_PokemonTower3FChanneler3BattleText", 0x2b, 0x44f0, false],
  ["PokemonTower3FChanneler3EndBattleText", 0x18, 0x4742, true], ["_PokemonTower3FChanneler3EndBattleText", 0x2b, 0x4507, false],
  ["PokemonTower3FChanneler3AfterBattleText", 0x18, 0x4747, true], ["_PokemonTower3FChanneler3AfterBattleText", 0x2b, 0x451f, false],
  ["PokemonTower4FChanneler1BattleText", 0x18, 0x484d, true], ["_PokemonTower4FChanneler1BattleText", 0x2b, 0x453f, false],
  ["PokemonTower4FChanneler1EndBattleText", 0x18, 0x4852, true], ["_PokemonTower4FChanneler1EndBattleText", 0x2b, 0x4553, false],
  ["PokemonTower4FChanneler1AfterBattleText", 0x18, 0x4857, true], ["_PokemonTower4FChanneler1AfterBattleText", 0x2b, 0x4568, false],
  ["PokemonTower4FChanneler2BattleText", 0x18, 0x485c, true], ["_PokemonTower4FChanneler2BattleText", 0x2b, 0x4586, false],
  ["PokemonTower4FChanneler2EndBattleText", 0x18, 0x4861, true], ["_PokemonTower4FChanneler2EndBattleText", 0x2b, 0x45a2, false],
  ["PokemonTower4FChanneler2AfterBattleText", 0x18, 0x4866, true], ["_PokemonTower4FChanneler2AfterBattleText", 0x2b, 0x45a9, false],
  ["PokemonTower4FChanneler3BattleText", 0x18, 0x486b, true], ["_PokemonTower4FChanneler3BattleText", 0x2b, 0x45d4, false],
  ["PokemonTower4FChanneler3EndBattleText", 0x18, 0x4870, true], ["_PokemonTower4FChanneler3EndBattleText", 0x2b, 0x45ec, false],
  ["PokemonTower4FChanneler3AfterBattleText", 0x18, 0x4875, true], ["_PokemonTower4FChanneler3AfterBattleText", 0x2b, 0x45fd, false],
  // D2 checkpoint-04: 5F's plain Channeler and purified-zone texts, plus trainer texts.
  ["PokemonTower5FChanneler1Text", 0x18, 0x49c9, true], ["_PokemonTower5FChanneler1Text", 0x2b, 0x462e, false],
  ["PokemonTower5FChanneler2BattleText", 0x18, 0x49d8, true], ["_PokemonTower5FChanneler2BattleText", 0x2b, 0x4675, false],
  ["PokemonTower5FChanneler2EndBattleText", 0x18, 0x49dd, true], ["_PokemonTower5FChanneler2EndBattleText", 0x2b, 0x4692, false],
  ["PokemonTower5FChanneler2AfterBattleText", 0x18, 0x49e2, true], ["_PokemonTower5FChanneler2AfterBattleText", 0x2b, 0x4699, false],
  ["PokemonTower5FChanneler3BattleText", 0x18, 0x49f1, true], ["_PokemonTower5FChanneler3BattleText", 0x2b, 0x46b2, false],
  ["PokemonTower5FChanneler3EndBattleText", 0x18, 0x49f6, true], ["_PokemonTower5FChanneler3EndBattleText", 0x2b, 0x46cf, false],
  ["PokemonTower5FChanneler3AfterBattleText", 0x18, 0x49fb, true], ["_PokemonTower5FChanneler3AfterBattleText", 0x2b, 0x46e2, false],
  ["PokemonTower5FChanneler4BattleText", 0x18, 0x4a0a, true], ["_PokemonTower5FChanneler4BattleText", 0x2b, 0x46f4, false],
  ["PokemonTower5FChanneler4EndBattleText", 0x18, 0x4a0f, true], ["_PokemonTower5FChanneler4EndBattleText", 0x2b, 0x46fe, false],
  ["PokemonTower5FChanneler4AfterBattleText", 0x18, 0x4a14, true], ["_PokemonTower5FChanneler4AfterBattleText", 0x2b, 0x4703, false],
  ["PokemonTower5FChanneler5BattleText", 0x18, 0x4a23, true], ["_PokemonTower5FChanneler5BattleText", 0x2b, 0x471a, false],
  ["PokemonTower5FChanneler5EndBattleText", 0x18, 0x4a28, true], ["_PokemonTower5FChanneler5EndBattleText", 0x2b, 0x472d, false],
  ["PokemonTower5FChanneler5AfterBattleText", 0x18, 0x4a2d, true], ["_PokemonTower5FChanneler5AfterBattleText", 0x2b, 0x4734, false],
  ["PokemonTower5FPurifiedZoneText", 0x18, 0x4a32, true], ["_PokemonTower5FPurifiedZoneText", 0x2b, 0x4761, false],
  // The six trainer texts and the three direct PrintText calls in the 6F Marowak handler.
  ["PokemonTower6FChanneler1BattleText", 0x18, 0x4c18, true], ["_PokemonTower6FChanneler1BattleText", 0x2b, 0x480e, false],
  ["PokemonTower6FChanneler1EndBattleText", 0x18, 0x4c1d, true], ["_PokemonTower6FChanneler1EndBattleText", 0x2b, 0x4825, false],
  ["PokemonTower6FChanneler1AfterBattleText", 0x18, 0x4c22, true], ["_PokemonTower6FChanneler1AfterBattleText", 0x2b, 0x482d, false],
  ["PokemonTower6FChanneler2BattleText", 0x18, 0x4c27, true], ["_PokemonTower6FChanneler2BattleText", 0x2b, 0x4848, false],
  ["PokemonTower6FChanneler2EndBattleText", 0x18, 0x4c2c, true], ["_PokemonTower6FChanneler2EndBattleText", 0x2b, 0x4858, false],
  ["PokemonTower6FChanneler2AfterBattleText", 0x18, 0x4c31, true], ["_PokemonTower6FChanneler2AfterBattleText", 0x2b, 0x486f, false],
  ["PokemonTower6FChanneler3BattleText", 0x18, 0x4c36, true], ["_PokemonTower6FChanneler3BattleText", 0x2b, 0x489c, false],
  ["PokemonTower6FChanneler3EndBattleText", 0x18, 0x4c3b, true], ["_PokemonTower6FChanneler3EndBattleText", 0x2b, 0x48ba, false],
  ["PokemonTower6FChanneler3AfterBattleText", 0x18, 0x4c40, true], ["_PokemonTower6FChanneler3AfterBattleText", 0x2b, 0x48c1, false],
  ["PokemonTower6FBeGoneText", 0x18, 0x4c45, true], ["_PokemonTower6FBeGoneText", 0x2b, 0x48d7, false],
  ["PokemonTower6FGhostWasCubonesMotherText", 0x18, 0x4c0e, true], ["_PokemonTower6FGhostWasCubonesMotherText", 0x2b, 0x479e, false],
  ["PokemonTower6FSoulWasCalmedText", 0x18, 0x4c13, true], ["_PokemonTower6FSoulWasCalmedText", 0x2b, 0x47d2, false],
  // D5 checkpoint-02: Tower 7F and Mr. Fuji's rescue text.
  ["PokemonTower7FJessieJamesText", 0x18, 0x4f00, true],
  ["PokemonTower7FText4", 0x18, 0x4f01, true], ["_PokemonTowerJessieJamesText1", 0x2b, 0x48f0, false],
  ["PokemonTower7FText5", 0x18, 0x4f27, true], ["_PokemonTowerJessieJamesText2", 0x2b, 0x4904, false],
  ["PokemonTower7FJessieJamesEndBattleText", 0x18, 0x4f2c, true], ["_PokemonTowerJessieJamesText3", 0x2b, 0x4976, false],
  ["PokemonTower7FText6", 0x18, 0x4f31, true], ["_PokemonTowerJessieJamesText4", 0x2b, 0x498d, false],
  ["PokemonTower7FMrFujiText", 0x18, 0x4f3e, true], ["_PokemonTower7FMrFujiRescueText", 0x2b, 0x49bb, true],
  // LavenderTownLittleGirlText is text_asm; these are its three ROM text_far helpers.
  ["LavenderTownLittleGirlText.DoYouBelieveInGhostsText", 0x11, 0x413c, true],
  ["_LavenderTownLittleGirlDoYouBelieveInGhostsText", 0x2d, 0x55ca, false],
  ["LavenderTownLittleGirlText.SoThereAreBelieversText", 0x11, 0x4141, true],
  ["_LavenderTownLittleGirlSoThereAreBelieversText", 0x2d, 0x55e5, false],
  ["LavenderTownLittleGirlText.HaHaGuessNotText", 0x11, 0x4146, true],
  ["_LavenderTownLittleGirlHaHaGuessNotText", 0x2d, 0x5608, false],
  ["LavenderTownCooltrainerMText", 0x11, 0x414b, true], ["_LavenderTownCooltrainerMText", 0x2d, 0x564e, false],
  ["LavenderTownSuperNerdText", 0x11, 0x4150, true], ["_LavenderTownSuperNerdText", 0x2d, 0x56a7, false],
  ["LavenderTownSignText", 0x11, 0x4155, true], ["_LavenderTownSignText", 0x2d, 0x5703, false],
  ["LavenderTownSilphScopeSignText", 0x11, 0x415a, true], ["_LavenderTownSilphScopeSignText", 0x2d, 0x5728, false],
  ["LavenderTownPokemonHouseSignText", 0x11, 0x415f, true], ["_LavenderTownPokemonHouseSignText", 0x2d, 0x5765, false],
  ["LavenderTownPokemonTowerSignText", 0x11, 0x4164, true], ["_LavenderTownPokemonTowerSignText", 0x2d, 0x5784, false],
  // D2 checkpoint-01: Lavender buildings, hidden events, and Name Rater text_far streams.
  ["LavenderPokecenterGentlemanText", 0x17, 0x47ba, true], ["_LavenderPokecenterGentlemanText", 0x2b, 0x40e4, false],
  ["LavenderPokecenterLittleGirlText", 0x17, 0x47bf, true], ["_LavenderPokecenterLittleGirlText", 0x2b, 0x4118, false],
  ["LavenderMartBaldingGuyText", 0x17, 0x4817, true], ["_LavenderMartBaldingGuyText", 0x2b, 0x4d49, false],
  ["LavenderMartCooltrainerMText.ReviveText", 0x17, 0x4835, true], ["_LavenderMartCooltrainerMReviveText", 0x2b, 0x4df9, false],
  ["LavenderMartCooltrainerMText.NuggetText", 0x17, 0x483a, true], ["_LavenderMartCooltrainerMNuggetText", 0x2b, 0x4e28, false],
  ["MrFujisHouseSuperNerdText.MrFujiIsntHereText", 0x07, 0x51d9, true], ["_MrFujisHouseSuperNerdMrFujiIsntHereText", 0x2b, 0x4ad2, false],
  ["MrFujisHouseSuperNerdText.MrFujiHadBeenPrayingText", 0x07, 0x51de, true], ["_MrFujisHouseSuperNerdMrFujiHadBeenPrayingText", 0x2b, 0x4aff, false],
  ["MrFujisHouseLittleGirlText.ThisIsMrFujisHouseText", 0x07, 0x51fc, true], ["_MrFujisHouseLittleGirlThisIsMrFujisHouseText", 0x2b, 0x4b33, false],
  ["MrFujisHouseLittleGirlText.PokemonAreNiceToHugText", 0x07, 0x5201, true], ["_MrFujisHouseLittleGirlPokemonAreNiceToHugText", 0x2b, 0x4b90, false],
  ["MrFujisHousePsyduckText", 0x07, 0x5206, true], ["_MrFujisHousePsyduckText", 0x2b, 0x4bb7, false],
  ["MrFujisHouseNidorinoText", 0x07, 0x5213, true], ["_MrFujisHouseNidorinoText", 0x2b, 0x4bca, false],
  ["MrFujisHouseMrFujiText.IThinkThisMayHelpYourQuestText", 0x07, 0x5254, true], ["_MrFujisHouseMrFujiIThinkThisMayHelpYourQuestText", 0x2b, 0x4bdc, false],
  ["MrFujisHouseMrFujiText.ReceivedPokeFluteText", 0x07, 0x5259, true], ["_MrFujisHouseMrFujiReceivedPokeFluteText", 0x2b, 0x4c40, false],
  ["_MrFujisHouseMrFujiPokeFluteExplanationText", 0x2b, 0x4c56, false],
  ["MrFujisHouseMrFujiText.PokeFluteNoRoomText", 0x07, 0x5263, true], ["_MrFujisHouseMrFujiPokeFluteNoRoomText", 0x2b, 0x4cae, false],
  ["MrFujisHouseMrFujiText.HasMyFluteHelpedYouText", 0x07, 0x5268, true], ["_MrFujisHouseMrFujiHasMyFluteHelpedYouText", 0x2b, 0x4ccc, false],
  ["MrFujisHouseMrFujiPokedexText", 0x07, 0x526d, true], ["_MrFujisHouseMrFujiPokedexText", 0x2b, 0x4cef, false],
  ["LavenderCuboneHouseCuboneText", 0x07, 0x52be, true], ["_LavenderCuboneHouseCuboneText", 0x2b, 0x4e7d, false],
  ["LavenderCuboneHouseBrunetteGirlText.PoorCubonesMotherText", 0x07, 0x52e4, true], ["_LavenderCuboneHouseBrunetteGirlPoorCubonesMotherText", 0x2b, 0x4e91, false],
  ["LavenderCuboneHouseBrunetteGirlText.TheGhostIsGoneText", 0x07, 0x52e9, true], ["_LavenderCuboneHouseBrunetteGirlGhostIsGoneText", 0x2b, 0x4efe, false],
  ["NameRatersHouseNameRaterText.WantMeToRateText", 0x07, 0x53bb, true], ["_NameRatersHouseNameRaterWantMeToRateText", 0x2b, 0x4f4d, false],
  ["NameRatersHouseNameRaterText.WhichPokemonText", 0x07, 0x53c0, true], ["_NameRatersHouseNameRaterWhichPokemonText", 0x2b, 0x4fa6, false],
  ["NameRatersHouseNameRaterText.GiveItANiceNameText", 0x07, 0x53c5, true], ["_NameRatersHouseNameRaterGiveItANiceNameText", 0x2b, 0x4fc4, false],
  ["NameRatersHouseNameRaterText.WhatShouldWeNameItText", 0x07, 0x53ca, true], ["_NameRatersHouseNameRaterWhatShouldWeNameItText", 0x2b, 0x502a, false],
  ["NameRatersHouseNameRaterText.PokemonHasBeenRenamedText", 0x07, 0x53cf, true], ["_NameRatersHouseNameRaterPokemonHasBeenRenamedText", 0x2b, 0x5049, false],
  ["NameRatersHouseNameRaterText.ComeAnyTimeYouLikeText", 0x07, 0x53d4, true], ["_NameRatersHouseNameRaterComeAnyTimeYouLikeText", 0x2b, 0x5091, false],
  ["NameRatersHouseNameRaterText.ATrulyImpeccableNameText", 0x07, 0x53d9, true], ["_NameRatersHouseNameRaterATrulyImpeccableNameText", 0x2b, 0x50b1, false],
  ["LavenderCityPokecenterBenchGuyText", 0x18, 0x668a, true], ["_LavenderPokecenterGuyText", 0x27, 0x614f, false],
  ["MagazinesText", 0x07, 0x6544, true], ["_MagazinesText", 0x27, 0x6852, false],
  // D3 checkpoint-02 (scripts/CeladonCity.asm, CeladonDiner_2.asm, Route16.asm).
  ["CeladonCityLittleGirlText", 0x06, 0x5a83, true], ["_CeladonCityLittleGirlText", 0x2d, 0x5ca8, false],
  ["CeladonCityGramps1Text", 0x06, 0x5a88, true], ["_CeladonCityGramps1Text", 0x2d, 0x5cfb, false],
  ["CeladonCityGirlText", 0x06, 0x5a8d, true], ["_CeladonCityGirlText", 0x2d, 0x5d29, false],
  ["CeladonCityGramps2Text", 0x06, 0x5a92, true], ["_CeladonCityGramps2Text", 0x2d, 0x5d56, false],
  ["CeladonCityGramps3Text.Text", 0x06, 0x5acb, true], ["_CeladonCityGramps3Text", 0x2d, 0x5dad, false],
  ["CeladonCityGramps3Text.ReceivedTM41Text", 0x06, 0x5ad0, true], ["_CeladonCityGramps3ReceivedTM41Text", 0x2d, 0x5e0a, false],
  ["CeladonCityGramps3Text.TM41ExplanationText", 0x06, 0x5ad6, true], ["_CeladonCityGramps3TM41ExplanationText", 0x2d, 0x5e1e, false],
  ["CeladonCityGramps3Text.TM41NoRoomText", 0x06, 0x5adb, true], ["_CeladonCityGramps3TM41NoRoomText", 0x2d, 0x5e68, false],
  ["CeladonCityFisherText", 0x06, 0x5ae0, true], ["_CeladonCityFisherText", 0x2d, 0x5e89, false],
  ["CeladonCityPoliwrathText", 0x06, 0x5ae5, true], ["_CeladonCityPoliwrathText", 0x2d, 0x5ee0, false],
  ["CeladonCityRocket1Text", 0x06, 0x5af2, true], ["_CeladonCityRocket1Text", 0x2d, 0x5ef9, false],
  ["CeladonCityRocket2Text", 0x06, 0x5af7, true], ["_CeladonCityRocket2Text", 0x2d, 0x5f13, false],
  ["CeladonCitySignText", 0x06, 0x5b08, true], ["_CeladonCitySignText", 0x2d, 0x5f32, false],
  ["CeladonCityGymSignText", 0x06, 0x5b0d, true], ["_CeladonCityGymSignText", 0x2d, 0x5f5b, false],
  ["CeladonCityMansionSignText", 0x06, 0x5b12, true], ["_CeladonCityMansionSignText", 0x2d, 0x5f9c, false],
  ["CeladonCityDeptStoreSignText", 0x06, 0x5b17, true], ["_CeladonCityDeptStoreSignText", 0x2d, 0x5fad, false],
  ["CeladonCityTrainerTips2Text", 0x06, 0x5b1c, true], ["_CeladonCityTrainerTips2Text", 0x2d, 0x5fd9, false],
  ["CeladonCityPrizeExchangeSignText", 0x06, 0x5b21, true], ["_CeladonCityPrizeExchangeSignText", 0x2d, 0x6058, false],
  ["CeladonCityGameCornerSignText", 0x06, 0x5b26, true], ["_CeladonCityGameCornerSignText", 0x2d, 0x6084, false],
  ["CeladonCityPrintTrainerTips1Text.text", 0x3c, 0x5acd, true], ["_CeladonCityTrainerTips1Text", 0x2d, 0x60b5, false],
  ["CeladonPokecenterGentlemanText", 0x12, 0x48cd, true], ["_CeladonPokecenterGentlemanText", 0x2b, 0x6e46, false],
  ["CeladonPokecenterBeautyText", 0x12, 0x48d2, true], ["_CeladonPokecenterBeautyText", 0x2b, 0x6e82, false],
  ["CeladonCityPokecenterBenchGuyText", 0x18, 0x66ad, true], ["_CeladonCityPokecenterGuyText", 0x27, 0x62fa, false],
  ["CeladonCityHotelText", 0x18, 0x66da, true], ["_CeladonCityHotelText", 0x27, 0x646d, false],
  ["CeladonDinerCookText", 0x12, 0x5182, true], ["_CeladonDinerCookText", 0x2c, 0x415d, false],
  ["CeladonDinerMiddleAgedWomanText", 0x12, 0x5187, true], ["_CeladonDinerMiddleAgedWomanText", 0x2c, 0x417b, false],
  ["CeladonDinerMiddleAgedManText", 0x12, 0x518c, true], ["_CeladonDinerMiddleAgedManText", 0x2c, 0x41b7, false],
  ["CeladonDinerFisherText", 0x12, 0x5191, true], ["_CeladonDinerFisherText", 0x2c, 0x41e7, false],
  ["CeladonDinerPrintGymGuideText.ImFlatOutBustedText", 0x3c, 0x5f62, true], ["_CeladonDinerGymGuideImFlatOutBustedText", 0x2c, 0x4221, false],
  ["CeladonDinerPrintGymGuideText.ReceivedCoinCaseText", 0x3c, 0x5f67, true], ["_CeladonDinerGymGuideReceivedCoinCaseText", 0x2c, 0x4298, false],
  ["CeladonDinerPrintGymGuideText.CoinCaseNoRoomText", 0x3c, 0x5f6d, true], ["_CeladonDinerGymGuideCoinCaseNoRoomText", 0x2c, 0x42ae, false],
  ["CeladonDinerPrintGymGuideText.WinItBackText", 0x3c, 0x5f72, true], ["_CeladonDinerGymGuideWinItBackText", 0x2c, 0x42c3, false],
  ["CeladonChiefHouseChiefText", 0x12, 0x51fe, true], ["_CeladonChiefHouseChiefText", 0x2c, 0x42f3, false],
  ["CeladonChiefHouseRocketText", 0x12, 0x5203, true], ["_CeladonChiefHouseRocketText", 0x2c, 0x4328, false],
  ["CeladonChiefHouseSailorText", 0x12, 0x5208, true], ["_CeladonChiefHouseSailorText", 0x2c, 0x435a, false],
  ["CeladonHotelGrannyText", 0x12, 0x5258, true], ["_CeladonHotelGrannyText", 0x2c, 0x43a8, false],
  ["CeladonHotelBeautyText", 0x12, 0x525d, true], ["_CeladonHotelBeautyText", 0x2c, 0x43dd, false],
  ["CeladonHotelSuperNerdText", 0x12, 0x5262, true], ["_CeladonHotelSuperNerdText", 0x2c, 0x442c, false],
  ["Route16Biker1BattleText", 0x16, 0x58be, true], ["Route16Biker1EndBattleText", 0x16, 0x58c3, true], ["Route16Biker1AfterBattleText", 0x16, 0x58c8, true],
  ["Route16Biker2BattleText", 0x16, 0x58d7, true], ["Route16Biker2EndBattleText", 0x16, 0x58dc, true], ["Route16Biker2AfterBattleText", 0x16, 0x58e1, true],
  ["Route16Biker3BattleText", 0x16, 0x58f0, true], ["Route16Biker3EndBattleText", 0x16, 0x58f5, true], ["Route16Biker3AfterBattleText", 0x16, 0x58fa, true],
  ["Route16biker4BattleText", 0x16, 0x5909, true], ["Route16Biker4EndBattleText", 0x16, 0x590e, true], ["Route16Biker4AfterBattleText", 0x16, 0x5913, true],
  ["Route16Biker5BattleText", 0x16, 0x5922, true], ["Route16Biker5EndBattleText", 0x16, 0x5927, true], ["Route16Biker5AfterBattleText", 0x16, 0x592c, true],
  ["Route16Biker6BattleText", 0x16, 0x593b, true], ["Route16Biker6EndBattleText", 0x16, 0x5940, true], ["Route16Biker6AfterBattleText", 0x16, 0x5945, true],
  ["Route16SnorlaxText", 0x16, 0x594a, true], ["_Route16Text7", 0x29, 0x58c0, false],
  ["Route16SnorlaxWokeUpText", 0x16, 0x594f, true], ["_Route16SnorlaxWokeUpText", 0x29, 0x58e1, false],
  ["Route16SnorlaxReturnedToMountainsText", 0x16, 0x5954, true], ["_Route16SnorlaxReturnedToMountainsText", 0x29, 0x5911, false],
  ["Route16CyclingRoadSignText", 0x16, 0x5959, true], ["_Route16CyclingRoadSignText", 0x29, 0x5946, false],
  ["Route16SignText", 0x16, 0x595e, true], ["_Route16SignText", 0x29, 0x5965, false],
  // F1 checkpoint-04a (scripts/Route17.asm).
  ["Route17Biker1BattleText", 0x15, 0x5c4a, true], ["Route17Biker1EndBattleText", 0x15, 0x5c4f, true], ["Route17Biker1AfterBattleText", 0x15, 0x5c54, true],
  ["Route17Biker2BattleText", 0x15, 0x5c63, true], ["Route17Biker2EndBattleText", 0x15, 0x5c68, true], ["Route17Biker2AfterBattleText", 0x15, 0x5c6d, true],
  ["Route17Biker3BattleText", 0x15, 0x5c7c, true], ["Route17Biker3EndBattleText", 0x15, 0x5c81, true], ["Route17Biker3AfterBattleText", 0x15, 0x5c86, true],
  ["Route17Biker4BattleText", 0x15, 0x5c95, true], ["Route17Biker4EndBattleText", 0x15, 0x5c9a, true], ["Route17Biker4AfterBattleText", 0x15, 0x5c9f, true],
  ["Route17Biker5BattleText", 0x15, 0x5cae, true], ["Route17Biker5EndBattleText", 0x15, 0x5cb3, true], ["Route17Biker5AfterBattleText", 0x15, 0x5cb8, true],
  ["Route17Biker6BattleText", 0x15, 0x5cc7, true], ["Route17Biker6EndBattleText", 0x15, 0x5ccc, true], ["Route17Biker6AfterBattleText", 0x15, 0x5cd1, true],
  ["Route17Biker7BattleText", 0x15, 0x5ce0, true], ["Route17Biker7EndBattleText", 0x15, 0x5ce5, true], ["Route17Biker7AfterBattleText", 0x15, 0x5cea, true],
  ["Route17Biker8BattleText", 0x15, 0x5cf9, true], ["Route17Biker8EndBattleText", 0x15, 0x5cfe, true], ["Route17Biker8AfterBattleText", 0x15, 0x5d03, true],
  ["Route17Biker9BattleText", 0x15, 0x5d12, true], ["Route17Biker9EndBattleText", 0x15, 0x5d17, true], ["Route17Biker9AfterBattleText", 0x15, 0x5d1c, true],
  ["Route17Biker10BattleText", 0x15, 0x5d2b, true], ["Route17Biker10EndBattleText", 0x15, 0x5d30, true], ["Route17Biker10AfterBattleText", 0x15, 0x5d35, true],
  ["Route17NoticeSign1Text", 0x15, 0x5d3a, true], ["_Route17NoticeSign1Text", 0x29, 0x5c83, false],
  ["Route17TrainerTips1Text", 0x15, 0x5d3f, true], ["_Route17TrainerTips1Text", 0x29, 0x5cb1, false],
  ["Route17TrainerTips2Text", 0x15, 0x5d44, true], ["_Route17TrainerTips2Text", 0x29, 0x5d12, false],
  ["Route17SignText", 0x15, 0x5d49, true], ["_Route17SignText", 0x29, 0x5d5b, false],
  ["Route17NoticeSign2Text", 0x15, 0x5d4e, true], ["_Route17NoticeSign2Text", 0x29, 0x5d81, false],
  ["Route17CyclingRoadEndsSignText", 0x15, 0x5d53, true], ["_Route17CyclingRoadEndsSignText", 0x29, 0x5dbc, false],
  ["_Route17Biker1BattleText", 0x29, 0x598b, false], ["_Route17Biker1EndBattleText", 0x29, 0x59ae, false], ["_Route17Biker1AfterBattleText", 0x29, 0x59bb, false],
  ["_Route17Biker2BattleText", 0x29, 0x59e8, false], ["_Route17Biker2EndBattleText", 0x29, 0x5a02, false], ["_Route17Biker2AfterBattleText", 0x29, 0x5a09, false],
  ["_Route17Biker3BattleText", 0x29, 0x5a2e, false], ["_Route17Biker3EndBattleText", 0x29, 0x5a47, false], ["_Route17Biker3AfterBattleText", 0x29, 0x5a58, false],
  ["_Route17Biker4BattleText", 0x29, 0x5a71, false], ["_Route17Biker4EndBattleText", 0x29, 0x5a8e, false], ["_Route17Biker4AfterBattleText", 0x29, 0x5a97, false],
  ["_Route17Biker5BattleText", 0x29, 0x5ab7, false], ["_Route17Biker5EndBattleText", 0x29, 0x5ad3, false], ["_Route17Biker5AfterBattleText", 0x29, 0x5ae2, false],
  ["_Route17Biker6BattleText", 0x29, 0x5b12, false], ["_Route17Biker6EndBattleText", 0x29, 0x5b2d, false], ["_Route17Biker6AfterBattleText", 0x29, 0x5b38, false],
  ["_Route17Biker7BattleText", 0x29, 0x5b68, false], ["_Route17Biker7EndBattleText", 0x29, 0x5b83, false], ["_Route17Biker7AfterBattleText", 0x29, 0x5b98, false],
  ["_Route17Biker8BattleText", 0x29, 0x5bb6, false], ["_Route17Biker8EndBattleText", 0x29, 0x5bc3, false], ["_Route17Biker8AfterBattleText", 0x29, 0x5bcd, false],
  ["_Route17Biker9BattleText", 0x29, 0x5bf2, false], ["_Route17Biker9EndBattleText", 0x29, 0x5c0e, false], ["_Route17Biker9AfterBattleText", 0x29, 0x5c16, false],
  ["_Route17Biker10BattleText", 0x29, 0x5c39, false], ["_Route17Biker10EndBattleText", 0x29, 0x5c54, false], ["_Route17Biker10AfterBattleText", 0x29, 0x5c68, false],
  ["_Route16Biker1BattleText", 0x29, 0x56b9, false], ["_Route16Biker1EndBattleText", 0x29, 0x56cc, false], ["_Route16Biker1AfterBattleText", 0x29, 0x56e2, false],
  ["_Route16Biker2BattleText", 0x29, 0x570f, false], ["_Route16Biker2EndBattleText", 0x29, 0x5729, false], ["_Route16Biker2AfterBattleText", 0x29, 0x5736, false],
  ["_Route16Biker3BattleText", 0x29, 0x5757, false], ["_Route16Biker3EndBattleText", 0x29, 0x5779, false], ["_Route16Biker3AfterBattleText", 0x29, 0x578a, false],
  ["_Route16biker4BattleText", 0x29, 0x57ac, false], ["_Route16Biker4EndBattleText", 0x29, 0x57c6, false], ["_Route16Biker4AfterBattleText", 0x29, 0x57cf, false],
  ["_Route16Biker5BattleText", 0x29, 0x5811, false], ["_Route16Biker5EndBattleText", 0x29, 0x582e, false], ["_Route16Biker5AfterBattleText", 0x29, 0x583e, false],
  ["_Route16Biker6BattleText", 0x29, 0x586f, false], ["_Route16Biker6EndBattleText", 0x29, 0x587e, false], ["_Route16Biker6AfterBattleText", 0x29, 0x5891, false],
  // F1 checkpoint-04b: Route 18 trainer headers and the two roadside signs.
  ["Route18CooltrainerM1BattleText", 0x16, 0x59b5, true], ["Route18CooltrainerM1EndBattleText", 0x16, 0x59ba, true], ["Route18CooltrainerM1AfterBattleText", 0x16, 0x59bf, true],
  ["Route18CooltrainerM2BattleText", 0x16, 0x59ce, true], ["Route18CooltrainerM2EndBattleText", 0x16, 0x59d3, true], ["Route18CooltrainerM2AfterBattleText", 0x16, 0x59d8, true],
  ["Route18CooltrainerM3BattleText", 0x16, 0x59e7, true], ["Route18CooltrainerM3EndBattleText", 0x16, 0x59ec, true], ["Route18CooltrainerM3AfterBattleText", 0x16, 0x59f1, true],
  ["_Route18CooltrainerM1BattleText", 0x29, 0x5ddb, false], ["_Route18CooltrainerM1EndBattleText", 0x29, 0x5e0b, false], ["_Route18CooltrainerM1AfterBattleText", 0x29, 0x5e11, false],
  ["_Route18CooltrainerM2BattleText", 0x29, 0x5e27, false], ["_Route18CooltrainerM2EndBattleText", 0x29, 0x5e50, false], ["_Route18CooltrainerM2AfterBattleText", 0x29, 0x5e63, false],
  ["_Route18CooltrainerM3BattleText", 0x29, 0x5e89, false], ["_Route18CooltrainerM3EndBattleText", 0x29, 0x5eac, false], ["_Route18CooltrainerM3AfterBattleText", 0x29, 0x5eb3, false],
  ["Route18SignText", 0x16, 0x59f6, true], ["_Route18SignText", 0x29, 0x5ed7, false],
  ["Route18CyclingRoadSignText", 0x16, 0x59fb, true], ["_Route18CyclingRoadSignText", 0x29, 0x5efd, false],
  // E1 checkpoint-02 (scripts/Route16Gate1F.asm and Route16Gate2F.asm).
  ["Route16Gate1FGuardText", 0x12, 0x56f7, true], ["Route16Gate1FGuardWaitUpText", 0x12, 0x5718, true],
  ["Route16Gate1FGamblerText", 0x12, 0x571d, true],
  ["_Route16Gate1FGuardNoPedestriansAllowedText", 0x28, 0x5fa4, true],
  ["_Route16Gate1FGuardCyclingRoadExplanationText", 0x28, 0x5fd1, true],
  ["_Route16Gate1FGuardWaitUpText", 0x28, 0x6012, true], ["_Route16Gate1FGamblerText", 0x28, 0x602e, true],
  ["Route16Gate2FLittleBoyText", 0x12, 0x57ad, true], ["Route16Gate2FLittleBoyText.Text", 0x12, 0x57b7, true],
  ["_Route16Gate2FLittleBoyText", 0x28, 0x604d, false],
  ["Route16Gate2FLittleGirlText", 0x12, 0x57bc, true], ["Route16Gate2FLittleGirlText.Text", 0x12, 0x57c6, true],
  ["_Route16Gate2FLittleGirlText", 0x28, 0x6077, false],
  ["Route16Gate2FLeftBinocularsText", 0x12, 0x57cb, true], ["Route16Gate2FLeftBinocularsText.Text", 0x12, 0x57d2, true],
  ["_Route16Gate2FLeftBinocularsText", 0x28, 0x6094, false],
  ["Route16Gate2FRightBinocularsText", 0x12, 0x57d7, true], ["Route16Gate2FRightBinocularsText.Text", 0x12, 0x57de, true],
  ["_Route16Gate2FRightBinocularsText", 0x28, 0x60ca, false],
  // F1 checkpoint-04b (scripts/Route18Gate{1,2}F.asm).
  ["Route18Gate1FGuardText", 0x12, 0x58a8, true], ["Route18Gate1FGuardExcuseMeText", 0x12, 0x58c9, true],
  ["Route18Gate2FCookText", 0x12, 0x5915, true], ["Route18Gate2FLeftBinocularsText", 0x12, 0x5923, true],
  ["Route18Gate2FRightBinocularsText", 0x12, 0x592f, true],
  ["_Route18Gate1FGuardYouNeedABicycleText", 0x28, 0x61f5, true],
  ["_Route18Gate1FGuardCyclingRoadUphillText", 0x28, 0x621b, true],
  ["_Route18Gate1FGuardExcuseMeText", 0x28, 0x6242, false],
  ["Route18Gate2FLeftBinocularsText.Text", 0x12, 0x592a, true],
  ["_Route18Gate2FLeftBinocularsText", 0x28, 0x624e, false],
  ["Route18Gate2FRightBinocularsText.Text", 0x12, 0x5936, true],
  ["_Route18Gate2FRightBinocularsText", 0x28, 0x6287, false],
  // E1 checkpoint-03 (scripts/Route12.asm, Route12Gate1F.asm and Route12Gate2F.asm).
  ["Route12SnorlaxText", 0x16, 0x5582, true], ["_Route12SnorlaxText", 0x29, 0x46d6, false],
  ["Route12SnorlaxWokeUpText", 0x16, 0x5587, true], ["_Route12SnorlaxWokeUpText", 0x29, 0x46f7, false],
  ["Route12SnorlaxCalmedDownText", 0x16, 0x558c, true], ["_Route12SnorlaxCalmedDownText", 0x29, 0x4727, false],
  ["Route12Fisher1BattleText", 0x16, 0x559b, true], ["_Route12Fisher1BattleText", 0x29, 0x476c, false],
  ["Route12Fisher1EndBattleText", 0x16, 0x55a0, true], ["_Route12Fisher1EndBattleText", 0x29, 0x4787, false],
  ["Route12Fisher1AfterBattleText", 0x16, 0x55a5, true], ["_Route12Fisher1AfterBattleText", 0x29, 0x479f, false],
  ["Route12Fisher2BattleText", 0x16, 0x55b4, true], ["_Route12Fisher2BattleText", 0x29, 0x47bb, false],
  ["Route12Fisher2EndBattleText", 0x16, 0x55b9, true], ["_Route12Fisher2EndBattleText", 0x29, 0x47e3, false],
  ["Route12Fisher2AfterBattleText", 0x16, 0x55be, true], ["_Route12Fisher2AfterBattleText", 0x29, 0x47f7, false],
  ["Route12CooltrainerMBattleText", 0x16, 0x55cd, true], ["_Route12CooltrainerMBattleText", 0x29, 0x4826, false],
  ["Route12CooltrainerMEndBattleText", 0x16, 0x55d2, true], ["_Route12CooltrainerMEndBattleText", 0x29, 0x4844, false],
  ["Route12CooltrainerMAfterBattleText", 0x16, 0x55d7, true], ["_Route12CooltrainerMAfterBattleText", 0x29, 0x484a, false],
  ["Route12SuperNerdBattleText", 0x16, 0x55e6, true], ["_Route12SuperNerdBattleText", 0x29, 0x487d, false],
  ["Route12SuperNerdEndBattleText", 0x16, 0x55eb, true], ["_Route12SuperNerdEndBattleText", 0x29, 0x489b, false],
  ["Route12SuperNerdAfterBattleText", 0x16, 0x55f0, true], ["_Route12SuperNerdAfterBattleText", 0x29, 0x48a7, false],
  ["Route12Fisher3BattleText", 0x16, 0x55ff, true], ["_Route12Fisher3BattleText", 0x29, 0x48e0, false],
  ["Route12Fisher3EndBattleText", 0x16, 0x5604, true], ["_Route12Fisher3EndBattleText", 0x29, 0x4900, false],
  ["Route12Fisher3AfterBattleText", 0x16, 0x5609, true], ["_Route12Fisher3AfterBattleText", 0x29, 0x490b, false],
  ["Route12Fisher4BattleText", 0x16, 0x5618, true], ["_Route12Fisher4BattleText", 0x29, 0x4939, false],
  ["Route12Fisher4EndBattleText", 0x16, 0x561d, true], ["_Route12Fisher4EndBattleText", 0x29, 0x4950, false],
  ["Route12Fisher4AfterBattleText", 0x16, 0x5622, true], ["_Route12Fisher4AfterBattleText", 0x29, 0x4961, false],
  ["Route12Fisher5BattleText", 0x16, 0x5631, true], ["_Route12Fisher5BattleText", 0x29, 0x498f, false],
  ["Route12Fisher5EndBattleText", 0x16, 0x5636, true], ["_Route12Fisher5EndBattleText", 0x29, 0x49b5, false],
  ["Route12Fisher5AfterBattleText", 0x16, 0x563b, true], ["_Route12Fisher5AfterBattleText", 0x29, 0x49bf, false],
  ["Route12SignText", 0x16, 0x5640, true], ["_Route12SignText", 0x29, 0x49f3, false],
  ["Route12SportFishingSignText", 0x16, 0x5645, true], ["_Route12SportFishingSignText", 0x29, 0x4a10, false],
  ["Route12Gate1FGuardText", 0x12, 0x54a0, true], ["_Route12Gate1FGuardText", 0x28, 0x5b4f, false],
  ["Route12Gate2FBrunetteGirlText.YouCanHaveThisText", 0x12, 0x5533, true], ["_Route12Gate2FBrunetteGirlYouCanHaveThisText", 0x28, 0x5b70, false],
  ["Route12Gate2FBrunetteGirlText.ReceivedTM39Text", 0x12, 0x5538, true], ["_Route12Gate2FBrunetteGirlReceivedTM39Text", 0x28, 0x5bca, false],
  ["Route12Gate2FBrunetteGirlText.TM39ExplanationText", 0x12, 0x553e, true], ["_Route12Gate2FBrunetteGirlTM39ExplanationText", 0x28, 0x5bdd, false],
  ["Route12Gate2FBrunetteGirlText.TM39NoRoomText", 0x12, 0x5543, true], ["_Route12Gate2FBrunetteGirlTM39NoRoomText", 0x28, 0x5c40, false],
  ["Route12Gate2FLeftBinocularsText.Text", 0x12, 0x554f, true], ["_Route12Gate2FLeftBinocularsText", 0x28, 0x5c5e, false],
  ["Route12Gate2FRightBinocularsText.Text", 0x12, 0x555b, true], ["_Route12Gate2FRightBinocularsText", 0x28, 0x5c8a, false],
  // F1 checkpoint-02 (scripts/Route13.asm through Route15Gate2F.asm, plus hidden binoculars).
  ["Route13Beauty1AfterBattleText", 0x15, 0x5988, true],
  ["Route13Beauty1BattleText", 0x15, 0x597e, true],
  ["Route13Beauty1EndBattleText", 0x15, 0x5983, true],
  ["Route13Beauty2AfterBattleText", 0x15, 0x59a1, true],
  ["Route13Beauty2BattleText", 0x15, 0x5997, true],
  ["Route13Beauty2EndBattleText", 0x15, 0x599c, true],
  ["Route13BikerAfterBattleText", 0x15, 0x59ba, true],
  ["Route13BikerBattleText", 0x15, 0x59b0, true],
  ["Route13BikerEndBattleText", 0x15, 0x59b5, true],
  ["Route13CooltrainerF1AfterBattleText", 0x15, 0x590b, true],
  ["Route13CooltrainerF1BattleText", 0x15, 0x5901, true],
  ["Route13CooltrainerF1EndBattleText", 0x15, 0x5906, true],
  ["Route13CooltrainerF2AfterBattleText", 0x15, 0x5924, true],
  ["Route13CooltrainerF2BattleText", 0x15, 0x591a, true],
  ["Route13CooltrainerF2EndBattleText", 0x15, 0x591f, true],
  ["Route13CooltrainerF3AfterBattleText", 0x15, 0x593d, true],
  ["Route13CooltrainerF3BattleText", 0x15, 0x5933, true],
  ["Route13CooltrainerF3EndBattleText", 0x15, 0x5938, true],
  ["Route13CooltrainerF4AfterBattleText", 0x15, 0x5956, true],
  ["Route13CooltrainerF4BattleText", 0x15, 0x594c, true],
  ["Route13CooltrainerF4EndBattleText", 0x15, 0x5951, true],
  ["Route13CooltrainerM1AfterBattleText", 0x15, 0x58f2, true],
  ["Route13CooltrainerM1BattleText", 0x15, 0x58e8, true],
  ["Route13CooltrainerM1EndBattleText", 0x15, 0x58ed, true],
  ["Route13CooltrainerM2AfterBattleText", 0x15, 0x596f, true],
  ["Route13CooltrainerM2BattleText", 0x15, 0x5965, true],
  ["Route13CooltrainerM2EndBattleText", 0x15, 0x596a, true],
  ["Route13CooltrainerM3AfterBattleText", 0x15, 0x59d3, true],
  ["Route13CooltrainerM3BattleText", 0x15, 0x59c9, true],
  ["Route13CooltrainerM3EndBattleText", 0x15, 0x59ce, true],
  ["Route13SignText", 0x15, 0x59e2, true],
  ["Route13TrainerTips1Text", 0x15, 0x59d8, true],
  ["Route13TrainerTips2Text", 0x15, 0x59dd, true],
  ["Route14Biker1AfterBattleText", 0x15, 0x5b39, true],
  ["Route14Biker1BattleText", 0x15, 0x5b2f, true],
  ["Route14Biker1EndBattleText", 0x15, 0x5b34, true],
  ["Route14Biker2AfterBattleText", 0x15, 0x5b52, true],
  ["Route14Biker2BattleText", 0x15, 0x5b48, true],
  ["Route14Biker2EndBattleText", 0x15, 0x5b4d, true],
  ["Route14Biker3AfterBattleText", 0x15, 0x5b6b, true],
  ["Route14Biker3BattleText", 0x15, 0x5b61, true],
  ["Route14Biker3EndBattleText", 0x15, 0x5b66, true],
  ["Route14Biker4AfterBattleText", 0x15, 0x5b84, true],
  ["Route14Biker4BattleText", 0x15, 0x5b7a, true],
  ["Route14Biker4EndBattleText", 0x15, 0x5b7f, true],
  ["Route14CooltrainerM1AfterBattleText", 0x15, 0x5aa3, true],
  ["Route14CooltrainerM1BattleText", 0x15, 0x5a99, true],
  ["Route14CooltrainerM1EndBattleText", 0x15, 0x5a9e, true],
  ["Route14CooltrainerM2AfterBattleText", 0x15, 0x5abc, true],
  ["Route14CooltrainerM2BattleText", 0x15, 0x5ab2, true],
  ["Route14CooltrainerM2EndBattleText", 0x15, 0x5ab7, true],
  ["Route14CooltrainerM3AfterBattleText", 0x15, 0x5ad5, true],
  ["Route14CooltrainerM3BattleText", 0x15, 0x5acb, true],
  ["Route14CooltrainerM3EndBattleText", 0x15, 0x5ad0, true],
  ["Route14CooltrainerM4AfterBattleText", 0x15, 0x5aee, true],
  ["Route14CooltrainerM4BattleText", 0x15, 0x5ae4, true],
  ["Route14CooltrainerM4EndBattleText", 0x15, 0x5ae9, true],
  ["Route14CooltrainerM5AfterBattleText", 0x15, 0x5b07, true],
  ["Route14CooltrainerM5BattleText", 0x15, 0x5afd, true],
  ["Route14CooltrainerM5EndBattleText", 0x15, 0x5b02, true],
  ["Route14CooltrainerM6AfterBattleText", 0x15, 0x5b20, true],
  ["Route14CooltrainerM6BattleText", 0x15, 0x5b16, true],
  ["Route14CooltrainerM6EndBattleText", 0x15, 0x5b1b, true],
  ["Route14SignText", 0x15, 0x5b89, true],
  ["Route15Beauty1AfterBattleText", 0x16, 0x577a, true],
  ["Route15Beauty1BattleText", 0x16, 0x5770, true],
  ["Route15Beauty1EndBattleText", 0x16, 0x5775, true],
  ["Route15Beauty2AfterBattleText", 0x16, 0x5789, true],
  ["Route15Beauty2BattleText", 0x16, 0x577f, true],
  ["Route15Beauty2EndBattleText", 0x16, 0x5784, true],
  ["Route15Biker1AfterBattleText", 0x16, 0x5798, true],
  ["Route15Biker1BattleText", 0x16, 0x578e, true],
  ["Route15Biker1EndBattleText", 0x16, 0x5793, true],
  ["Route15Biker2AfterBattleText", 0x16, 0x57a7, true],
  ["Route15Biker2BattleText", 0x16, 0x579d, true],
  ["Route15Biker2EndBattleText", 0x16, 0x57a2, true],
  ["Route15CooltrainerF1AfterBattleText", 0x16, 0x573e, true],
  ["Route15CooltrainerF1BattleText", 0x16, 0x5734, true],
  ["Route15CooltrainerF1EndBattleText", 0x16, 0x5739, true],
  ["Route15CooltrainerF2AfterBattleText", 0x16, 0x574d, true],
  ["Route15CooltrainerF2BattleText", 0x16, 0x5743, true],
  ["Route15CooltrainerF2EndBattleText", 0x16, 0x5748, true],
  ["Route15CooltrainerF3AfterBattleText", 0x16, 0x57b6, true],
  ["Route15CooltrainerF3BattleText", 0x16, 0x57ac, true],
  ["Route15CooltrainerF3EndBattleText", 0x16, 0x57b1, true],
  ["Route15CooltrainerF4AfterBattleText", 0x16, 0x57c5, true],
  ["Route15CooltrainerF4BattleText", 0x16, 0x57bb, true],
  ["Route15CooltrainerF4EndBattleText", 0x16, 0x57c0, true],
  ["Route15CooltrainerM1AfterBattleText", 0x16, 0x575c, true],
  ["Route15CooltrainerM1BattleText", 0x16, 0x5752, true],
  ["Route15CooltrainerM1EndBattleText", 0x16, 0x5757, true],
  ["Route15CooltrainerM2AfterBattleText", 0x16, 0x576b, true],
  ["Route15CooltrainerM2BattleText", 0x16, 0x5761, true],
  ["Route15CooltrainerM2EndBattleText", 0x16, 0x5766, true],
  ["Route15Gate1FGuardText", 0x12, 0x559e, true],
  ["Route15Gate2FBinocularsText.Text", 0x12, 0x562f, true],
  ["Route15Gate2FOaksAideText.ExpAllText", 0x12, 0x5623, true],
  ["Route15SignText", 0x16, 0x57ca, true],
  ["Route15UpstairsBinocularsText", 0x17, 0x5be1, true],
  ["_Route13Beauty1AfterBattleText", 0x29, 0x4c85, false],
  ["_Route13Beauty1BattleText", 0x29, 0x4c54, false],
  ["_Route13Beauty1EndBattleText", 0x29, 0x4c6e, false],
  ["_Route13Beauty2AfterBattleText", 0x29, 0x4ce8, false],
  ["_Route13Beauty2BattleText", 0x29, 0x4cb7, false],
  ["_Route13Beauty2EndBattleText", 0x29, 0x4cd5, false],
  ["_Route13BikerAfterBattleText", 0x29, 0x4d50, false],
  ["_Route13BikerBattleText", 0x29, 0x4d21, false],
  ["_Route13BikerEndBattleText", 0x29, 0x4d39, false],
  ["_Route13CooltrainerF1AfterBattleText", 0x29, 0x4aab, false],
  ["_Route13CooltrainerF1BattleText", 0x29, 0x4a81, false],
  ["_Route13CooltrainerF1EndBattleText", 0x29, 0x4a9d, false],
  ["_Route13CooltrainerF2AfterBattleText", 0x29, 0x4b0a, false],
  ["_Route13CooltrainerF2BattleText", 0x29, 0x4add, false],
  ["_Route13CooltrainerF2EndBattleText", 0x29, 0x4afd, false],
  ["_Route13CooltrainerF3AfterBattleText", 0x29, 0x4b7f, false],
  ["_Route13CooltrainerF3BattleText", 0x29, 0x4b3a, false],
  ["_Route13CooltrainerF3EndBattleText", 0x29, 0x4b68, false],
  ["_Route13CooltrainerF4AfterBattleText", 0x29, 0x4be1, false],
  ["_Route13CooltrainerF4BattleText", 0x29, 0x4bb0, false],
  ["_Route13CooltrainerF4EndBattleText", 0x29, 0x4bd0, false],
  ["_Route13CooltrainerM1AfterBattleText", 0x29, 0x4a56, false],
  ["_Route13CooltrainerM1BattleText", 0x29, 0x4a24, false],
  ["_Route13CooltrainerM1EndBattleText", 0x29, 0x4a41, false],
  ["_Route13CooltrainerM2AfterBattleText", 0x29, 0x4c34, false],
  ["_Route13CooltrainerM2BattleText", 0x29, 0x4c07, false],
  ["_Route13CooltrainerM2EndBattleText", 0x29, 0x4c22, false],
  ["_Route13CooltrainerM3AfterBattleText", 0x29, 0x4d87, false],
  ["_Route13CooltrainerM3BattleText", 0x29, 0x4d5b, false],
  ["_Route13CooltrainerM3EndBattleText", 0x29, 0x4d78, false],
  ["_Route13SignText", 0x29, 0x4e22, false],
  ["_Route13TrainerTips1Text", 0x29, 0x4db8, false],
  ["_Route13TrainerTips2Text", 0x29, 0x4de5, false],
  ["_Route14Biker1AfterBattleText", 0x29, 0x5110, false],
  ["_Route14Biker1BattleText", 0x29, 0x50d1, false],
  ["_Route14Biker1EndBattleText", 0x29, 0x50f9, false],
  ["_Route14Biker2AfterBattleText", 0x29, 0x5166, false],
  ["_Route14Biker2BattleText", 0x29, 0x5135, false],
  ["_Route14Biker2EndBattleText", 0x29, 0x5159, false],
  ["_Route14Biker3AfterBattleText", 0x29, 0x51bb, false],
  ["_Route14Biker3BattleText", 0x29, 0x5184, false],
  ["_Route14Biker3EndBattleText", 0x29, 0x51b0, false],
  ["_Route14Biker4AfterBattleText", 0x29, 0x522c, false],
  ["_Route14Biker4BattleText", 0x29, 0x5204, false],
  ["_Route14Biker4EndBattleText", 0x29, 0x521f, false],
  ["_Route14CooltrainerM1AfterBattleText", 0x29, 0x4e88, false],
  ["_Route14CooltrainerM1BattleText", 0x29, 0x4e44, false],
  ["_Route14CooltrainerM1EndBattleText", 0x29, 0x4e76, false],
  ["_Route14CooltrainerM2AfterBattleText", 0x29, 0x4f00, false],
  ["_Route14CooltrainerM2BattleText", 0x29, 0x4ec6, false],
  ["_Route14CooltrainerM2EndBattleText", 0x29, 0x4ef0, false],
  ["_Route14CooltrainerM3AfterBattleText", 0x29, 0x4f6e, false],
  ["_Route14CooltrainerM3BattleText", 0x29, 0x4f22, false],
  ["_Route14CooltrainerM3EndBattleText", 0x29, 0x4f60, false],
  ["_Route14CooltrainerM4AfterBattleText", 0x29, 0x4feb, false],
  ["_Route14CooltrainerM4BattleText", 0x29, 0x4fa9, false],
  ["_Route14CooltrainerM4EndBattleText", 0x29, 0x4fd5, false],
  ["_Route14CooltrainerM5AfterBattleText", 0x29, 0x5042, false],
  ["_Route14CooltrainerM5BattleText", 0x29, 0x5008, false],
  ["_Route14CooltrainerM5EndBattleText", 0x29, 0x502f, false],
  ["_Route14CooltrainerM6AfterBattleText", 0x29, 0x509d, false],
  ["_Route14CooltrainerM6BattleText", 0x29, 0x506f, false],
  ["_Route14CooltrainerM6EndBattleText", 0x29, 0x5091, false],
  ["_Route14SignText", 0x29, 0x5257, false],
  ["_Route15Beauty1AfterBattleText", 0x29, 0x549f, false],
  ["_Route15Beauty1BattleText", 0x29, 0x546b, false],
  ["_Route15Beauty1EndBattleText", 0x29, 0x5486, false],
  ["_Route15Beauty2AfterBattleText", 0x29, 0x54f9, false],
  ["_Route15Beauty2BattleText", 0x29, 0x54be, false],
  ["_Route15Beauty2EndBattleText", 0x29, 0x54e2, false],
  ["_Route15Biker1AfterBattleText", 0x29, 0x5551, false],
  ["_Route15Biker1BattleText", 0x29, 0x5525, false],
  ["_Route15Biker1EndBattleText", 0x29, 0x5547, false],
  ["_Route15Biker2AfterBattleText", 0x29, 0x55d8, false],
  ["_Route15Biker2BattleText", 0x29, 0x5591, false],
  ["_Route15Biker2EndBattleText", 0x29, 0x55c4, false],
  ["_Route15CooltrainerF1AfterBattleText", 0x29, 0x52b8, false],
  ["_Route15CooltrainerF1BattleText", 0x29, 0x5276, false],
  ["_Route15CooltrainerF1EndBattleText", 0x29, 0x52a6, false],
  ["_Route15CooltrainerF2AfterBattleText", 0x29, 0x534e, false],
  ["_Route15CooltrainerF2BattleText", 0x29, 0x5315, false],
  ["_Route15CooltrainerF2EndBattleText", 0x29, 0x5342, false],
  ["_Route15CooltrainerF3AfterBattleText", 0x29, 0x5626, false],
  ["_Route15CooltrainerF3BattleText", 0x29, 0x55fc, false],
  ["_Route15CooltrainerF3EndBattleText", 0x29, 0x5617, false],
  ["_Route15CooltrainerF4AfterBattleText", 0x29, 0x5677, false],
  ["_Route15CooltrainerF4BattleText", 0x29, 0x5645, false],
  ["_Route15CooltrainerF4EndBattleText", 0x29, 0x5661, false],
  ["_Route15CooltrainerM1AfterBattleText", 0x29, 0x53bc, false],
  ["_Route15CooltrainerM1BattleText", 0x29, 0x5380, false],
  ["_Route15CooltrainerM1EndBattleText", 0x29, 0x53a9, false],
  ["_Route15CooltrainerM2AfterBattleText", 0x29, 0x5428, false],
  ["_Route15CooltrainerM2BattleText", 0x29, 0x53df, false],
  ["_Route15CooltrainerM2EndBattleText", 0x29, 0x5414, false],
  ["_Route15Gate1FGuardText", 0x28, 0x5e77, false],
  ["_Route15Gate2FBinocularsText", 0x28, 0x5f69, false],
  ["_Route15Gate2FOaksAideExpAllText", 0x28, 0x5eb0, false],
  ["_Route15SignText", 0x29, 0x569a, false],
  ["_Route15UpstairsBinocularsText", 0x27, 0x6e09, false],
  // F1 checkpoint-01 (scripts/Route11.asm and Route11Gate{1,2}F.asm).
  ["Route11Gambler1BattleText", 0x16, 0x539a, true], ["_Route11Gambler1BattleText", 0x29, 0x431d, false],
  ["Route11Gambler1EndBattleText", 0x16, 0x539f, true], ["_Route11Gambler1EndBattleText", 0x29, 0x4331, false],
  ["Route11Gambler1AfterBattleText", 0x16, 0x53a4, true], ["_Route11Gambler1AfterBattleText", 0x29, 0x434a, false],
  ["Route11Gambler2BattleText", 0x16, 0x53b3, true], ["_Route11Gambler2BattleText", 0x29, 0x4373, false],
  ["Route11Gambler2EndBattleText", 0x16, 0x53b8, true], ["_Route11Gambler2EndBattleText", 0x29, 0x4394, false],
  ["Route11Gambler2AfterBattleText", 0x16, 0x53bd, true], ["_Route11Gambler2AfterBattleText", 0x29, 0x43a5, false],
  ["Route11Youngster1BattleText", 0x16, 0x53cc, true], ["_Route11Youngster1BattleText", 0x29, 0x43d1, false],
  ["Route11Youngster1EndBattleText", 0x16, 0x53d1, true], ["_Route11Youngster1EndBattleText", 0x29, 0x43eb, false],
  ["Route11Youngster1AfterBattleText", 0x16, 0x53d6, true], ["_Route11Youngster1AfterBattleText", 0x29, 0x4402, false],
  ["Route11SuperNerd1BattleText", 0x16, 0x53e5, true], ["_Route11SuperNerd1BattleText", 0x29, 0x4425, false],
  ["Route11SuperNerd1EndBattleText", 0x16, 0x53ea, true], ["_Route11SuperNerd1EndBattleText", 0x29, 0x444b, false],
  ["Route11SuperNerd1AfterBattleText", 0x16, 0x53ef, true], ["_Route11SuperNerd1AfterBattleText", 0x29, 0x445f, false],
  ["Route11Youngster2BattleText", 0x16, 0x53fe, true], ["_Route11Youngster2BattleText", 0x29, 0x4480, false],
  ["Route11Youngster2EndBattleText", 0x16, 0x5403, true], ["_Route11Youngster2EndBattleText", 0x29, 0x44b2, false],
  ["Route11Youngster2AfterBattleText", 0x16, 0x5408, true], ["_Route11Youngster2AfterBattleText5", 0x29, 0x44c4, false],
  ["Route11Gambler3BattleText", 0x16, 0x5417, true], ["_Route11Gambler3BattleText", 0x29, 0x44e7, false],
  ["Route11Gambler3EndBattleText", 0x16, 0x541c, true], ["_Route11Gambler3EndBattleText", 0x29, 0x4504, false],
  ["Route11Gambler3AfterBattleText", 0x16, 0x5421, true], ["_Route11Gambler3AfterBattleText", 0x29, 0x4514, false],
  ["Route11Gambler4BattleText", 0x16, 0x5430, true], ["_Route11Gambler4BattleText", 0x29, 0x4532, false],
  ["Route11Gambler4EndBattleText", 0x16, 0x5435, true], ["_Route11Gambler4EndBattleText", 0x29, 0x454e, false],
  ["Route11Gambler4AfterBattleText", 0x16, 0x543a, true], ["_Route11Gambler4AfterBattleText", 0x29, 0x4564, false],
  ["Route11Youngster3BattleText", 0x16, 0x5449, true], ["_Route11Youngster3BattleText", 0x29, 0x4586, false],
  ["Route11Youngster3EndBattleText", 0x16, 0x544e, true], ["_Route11Youngster3EndBattleText", 0x29, 0x45a0, false],
  ["Route11Youngster3AfterBattleText", 0x16, 0x5453, true], ["_Route11Youngster3AfterBattleText", 0x29, 0x45c8, false],
  ["Route11SuperNerd2BattleText", 0x16, 0x5462, true], ["_Route11SuperNerd2BattleText", 0x29, 0x461d, false],
  ["Route11SuperNerd2EndBattleText", 0x16, 0x5467, true], ["_Route11SuperNerd2EndBattleText", 0x29, 0x4638, false],
  ["Route11SuperNerd2AfterBattleText", 0x16, 0x546c, true], ["_Route11SuperNerd2AfterBattleText", 0x29, 0x464f, false],
  ["Route11Youngster4BattleText", 0x16, 0x547b, true], ["_Route11Youngster4BattleText", 0x29, 0x466f, false],
  ["Route11Youngster4EndBattleText", 0x16, 0x5480, true], ["_Route11Youngster4EndBattleText", 0x29, 0x4690, false],
  ["Route11Youngster4AfterBattleText", 0x16, 0x5485, true], ["_Route11Youngster4AfterBattleText", 0x29, 0x46a6, false],
  ["Route11DiglettsCaveSignText", 0x16, 0x548a, true], ["_Route11DiglettsCaveSignText", 0x29, 0x46c7, false],
  ["Route11Gate1FGuardText", 0x12, 0x53a7, true], ["_Route11Gate1FGuardText", 0x28, 0x58f8, false],
  ["Route11Gate2FOaksAideText.ItemfinderDescriptionText", 0x12, 0x543a, true],
  ["_Route11Gate2FOaksAideItemfinderDescriptionText", 0x28, 0x598e, false],
  ["Route11Gate2FLeftBinocularsText.SnorlaxText", 0x12, 0x545b, true],
  ["_Route11Gate2FLeftBinocularsSnorlaxText", 0x28, 0x5a20, false],
  ["Route11Gate2FLeftBinocularsText.NoSnorlaxText", 0x12, 0x5460, true],
  ["_Route11Gate2FLeftBinocularsNoSnorlaxText", 0x28, 0x5a5d, false],
  ["Route11Gate2FRightBinocularsText.Text", 0x12, 0x546c, true],
  ["_Route11Gate2FRightBinocularsText", 0x28, 0x5a90, false],
  ["ItemfinderFoundItemText", 0x03, 0x61e6, true], ["_ItemfinderFoundItemText", 0x2d, 0x6c11, false],
  ["ItemfinderFoundNothingText", 0x03, 0x61eb, true], ["_ItemfinderFoundNothingText", 0x2d, 0x6c43, false],
  // D3 checkpoint-03 (scripts/CeladonMansion*.asm, scripts/CeladonMansion1F_2.asm).
  ["CeladonMansion1FMeowthText", 0x12, 0x45ad, true], ["_CeladonMansion1FMeowthText", 0x2b, 0x6873, false],
  ["CeladonMansion1FClefairyText", 0x12, 0x45dc, true], ["_CeladonMansion1FClefairyText", 0x2b, 0x6883, false],
  ["CeladonMansion1FNidoranFText", 0x12, 0x45e9, true], ["_CeladonMansion1FNidoranFText", 0x2b, 0x689c, false],
  ["CeladonMansion1FManagersSuiteSignText", 0x12, 0x45f6, true], ["_CeladonMansion1FManagersSuiteSignText", 0x2b, 0x68b2, false],
  ["CeladonMansion1Text2", 0x3c, 0x5e96, true], ["_CeladonMansion1Text2", 0x2b, 0x68d2, false],
  ["CeladonMansion1Text6", 0x3c, 0x5e9c, true], ["_CeladonMansion1Text6", 0x2b, 0x6910, false],
  ["CeladonMansion1Text7", 0x3c, 0x5ed5, true], ["_CeladonMansion1Text7", 0x2b, 0x693d, false],
  ["CeladonMansion1Text8", 0x3c, 0x5eda, true], ["_CeladonMansion1Text8", 0x2b, 0x6968, false],
  ["CeladonMansion1Text9", 0x3c, 0x5edf, true], ["_CeladonMansion1Text9", 0x2b, 0x6993, false],
  ["CeladonMansion1Text10", 0x3c, 0x5ee4, true], ["_CeladonMansion1Text10", 0x2b, 0x69c0, false],
  ["CeladonMansion1Text11", 0x3c, 0x5ee9, true], ["_CeladonMansion1Text11", 0x2b, 0x69db, false],
  ["CeladonMansion1Text12", 0x3c, 0x5eee, true], ["_CeladonMansion1Text12", 0x2b, 0x69ff, false],
  ["CeladonMansion2FMeetingRoomSignText", 0x12, 0x466c, true], ["_CeladonMansion2FMeetingRoomSignText", 0x2b, 0x6a38, false],
  ["CeladonMansion3FProgrammerText1", 0x12, 0x46f0, true], ["_CeladonMansion3FProgrammerText", 0x2b, 0x6a51, false],
  ["CeladonMansion3FProgrammerText2", 0x12, 0x46f5, true], ["_CeladonMansion3FProgrammerText2", 0x2b, 0x6a69, false],
  ["CeladonMansion3FGraphicArtistText.Text1", 0x12, 0x4757, true], ["_CeladonMansion3FGraphicArtistText", 0x2b, 0x6aba, false],
  ["CeladonMansion3FWriterText.Text1", 0x12, 0x4784, true], ["_CeladonMansion3FWriterText", 0x2b, 0x6b8e, false],
  ["CeladonMansion3FWriterText.Text2", 0x12, 0x4789, true], ["_CeladonMansion3FWriterText2", 0x2b, 0x6be8, false],
  ["CeladonMansion3FGameDesignerText.Text", 0x12, 0x47b1, true], ["_CeladonMansion3FGameDesignerText", 0x2b, 0x6c27, false],
  ["CeladonMansion3FPrintGameProgramPCText.text", 0x3c, 0x5efa, true], ["_CeladonMansion3FGameProgramPCText", 0x2b, 0x6d0d, false],
  ["CeladonMansion3FPrintPlayingGamePCText.text", 0x3c, 0x5f06, true], ["_CeladonMansion3FPlayingGamePCText", 0x2b, 0x6d4c, false],
  ["CeladonMansion3FPrintGameScriptPCText.text", 0x3c, 0x5f12, true], ["_CeladonMansion3FGameScriptPCText", 0x2b, 0x6d79, false],
  ["CeladonMansion3FPrintDevRoomSignText.text", 0x3c, 0x5f1e, true], ["_CeladonMansion3FDevRoomSignText", 0x2b, 0x6da9, false],
  ["CeladonMansionRoofHouseSignText", 0x12, 0x4873, true], ["_CeladonMansionRoofHouseSignText", 0x2b, 0x6dc6, false],
  ["CeladonMansionRoofHouseHikerText", 0x07, 0x564a, true], ["_CeladonMansionRoofHouseHikerText", 0x2b, 0x6dda, false],
  // D3 checkpoint-04 (scripts/CeladonMart*.asm, scripts/CeladonMart3F_2.asm, scripts/CeladonMartRoof.asm).
  ["CeladonMart1FReceptionistText", 0x11, 0x42cd, true], ["_CeladonMart1FReceptionistText", 0x2b, 0x5fe9, false],
  ["CeladonMart1FDirectorySignText", 0x11, 0x42d2, true], ["_CeladonMart1FDirectorySignText", 0x2b, 0x6044, false],
  ["CeladonMart1FCurrentFloorSignText", 0x11, 0x42d7, true], ["_CeladonMart1FCurrentFloorSignText", 0x2b, 0x60c9, false],
  ["CeladonMart2FMiddleAgedManText", 0x15, 0x60f2, true], ["_CeladonMart2FMiddleAgedManText", 0x2b, 0x60e2, false],
  ["CeladonMart2FGirlText", 0x15, 0x60f7, true], ["_CeladonMart2FGirlText", 0x2b, 0x6129, false],
  ["CeladonMart2FCurrentFloorSignText", 0x15, 0x60fc, true], ["_CeladonMart2FCurrentFloorSignText", 0x2b, 0x6153, false],
  ["CeladonMart3FGameBoyKid1Text", 0x12, 0x4194, true], ["_CeladonMart3FGameBoyKid1Text", 0x2b, 0x618b, false],
  ["CeladonMart3FGameBoyKid2Text", 0x12, 0x4199, true], ["_CeladonMart3FGameBoyKid2Text", 0x2b, 0x61f1, false],
  ["CeladonMart3FGameBoyKid3Text", 0x12, 0x419e, true], ["_CeladonMart3FGameBoyKid3Text", 0x2b, 0x6239, false],
  ["CeladonMart3FLittleBoyText", 0x12, 0x41a3, true], ["_CeladonMart3FLittleBoyText", 0x2b, 0x6299, false],
  ["CeladonMart3FSNESText", 0x12, 0x41a8, true], ["_CeladonMart3FSNESText", 0x2b, 0x62d7, false],
  ["CeladonMart3FRPGText", 0x12, 0x41ad, true], ["_CeladonMart3FRPGText", 0x2b, 0x62e5, false],
  ["CeladonMart3FSportsGameText", 0x12, 0x41b2, true], ["_CeladonMart3FSportsGameText", 0x2b, 0x6307, false],
  ["CeladonMart3FPuzzleGameText", 0x12, 0x41b7, true], ["_CeladonMart3FPuzzleGameText", 0x2b, 0x6328, false],
  ["CeladonMart3FFightingGameText", 0x12, 0x41bc, true], ["_CeladonMart3FFightingGameText", 0x2b, 0x6349, false],
  ["CeladonMart3FCurrentFloorSignText", 0x12, 0x41c1, true], ["_CeladonMart3FCurrentFloorSignText", 0x2b, 0x6368, false],
  ["CeladonMart3FPokemonPosterText", 0x12, 0x41c6, true], ["_CeladonMart3FPokemonPosterText", 0x2b, 0x637a, false],
  ["CeladonMart3FPrintClerkText.TM18PreReceiveText", 0x3c, 0x5e5b, true], ["_CeladonMart3FClerkTM18PreReceiveText", 0x2b, 0x6398, false],
  ["CeladonMart3FPrintClerkText.ReceivedTM18Text", 0x3c, 0x5e60, true], ["_CeladonMart3FClerkReceivedTM18Text", 0x2b, 0x63de, false],
  ["CeladonMart3FPrintClerkText.TM18ExplanationText", 0x3c, 0x5e66, true], ["_CeladonMart3FClerkTM18ExplanationText", 0x2b, 0x63f2, false],
  ["CeladonMart3FPrintClerkText.TM18NoRoomText", 0x3c, 0x5e6b, true], ["_CeladonMart3FClerkTM18NoRoomText", 0x2b, 0x642e, false],
  ["CeladonMart4FSuperNerdText", 0x12, 0x4268, true], ["_CeladonMart4FSuperNerdText", 0x2b, 0x644b, false],
  ["CeladonMart4FYoungsterText", 0x12, 0x426d, true], ["_CeladonMart4FYoungsterText", 0x2b, 0x64a5, false],
  ["CeladonMart4FCurrentFloorSignText", 0x12, 0x4272, true], ["_CeladonMart4FCurrentFloorSignText", 0x2b, 0x64fe, false],
  ["CeladonMart5FGentlemanText", 0x12, 0x5099, true], ["_CeladonMart5FGentlemanText", 0x2c, 0x401d, false],
  ["CeladonMart5FSailorText", 0x12, 0x509e, true], ["_CeladonMart5FSailorText", 0x2c, 0x4097, false],
  ["CeladonMart5FCurrentFloorSignText", 0x12, 0x50a3, true], ["_CeladonMart5FCurrentFloorSignText", 0x2c, 0x40f4, false],
  ["CeladonMartRoofLittleGirlGiveHerWhichDrinkText", 0x12, 0x43f9, true], ["_CeladonMartRoofLittleGirlGiveHerWhichDrinkText", 0x2b, 0x655d, false],
  ["CeladonMartRoofLittleGirlYayFreshWaterText", 0x12, 0x43fe, true], ["_CeladonMartRoofLittleGirlYayFreshWaterText", 0x2b, 0x6574, false],
  ["CeladonMartRoofLittleGirlReceivedTM13Text", 0x12, 0x4404, true], ["_CeladonMartRoofLittleGirlReceivedTM13Text", 0x2b, 0x65ae, false],
  ["_CeladonMartRoofLittleGirlTM13ExplanationText", 0x2b, 0x65c2, false],
  ["CeladonMartRoofLittleGirlYaySodaPopText", 0x12, 0x440f, true], ["_CeladonMartRoofLittleGirlYaySodaPopText", 0x2b, 0x6602, false],
  ["CeladonMartRoofLittleGirlReceivedTM48Text", 0x12, 0x4415, true], ["_CeladonMartRoofLittleGirlReceivedTM48Text", 0x2b, 0x6639, false],
  ["_CeladonMartRoofLittleGirlTM48ExplanationText", 0x2b, 0x664d, false],
  ["CeladonMartRoofLittleGirlYayLemonadeText", 0x12, 0x4420, true], ["_CeladonMartRoofLittleGirlYayLemonadeText", 0x2b, 0x666b, false],
  ["CeladonMartRoofLittleGirlReceivedTM49Text", 0x12, 0x4426, true], ["_CeladonMartRoofLittleGirlReceivedTM49Text", 0x2b, 0x66a2, false],
  ["_CeladonMartRoofLittleGirlTM49ExplanationText", 0x2b, 0x66b5, false],
  ["CeladonMartRoofLittleGirlNoRoomText", 0x12, 0x4431, true], ["_CeladonMartRoofLittleGirlNoRoomText", 0x2b, 0x66d2, false],
  ["CeladonMartRoofLittleGirlImNotThirstyText", 0x12, 0x4437, true], ["_CeladonMartRoofLittleGirlImNotThirstyText", 0x2b, 0x66f2, false],
  ["CeladonMartRoofSuperNerdText", 0x12, 0x4472, true], ["_CeladonMartRoofSuperNerdText", 0x2b, 0x671c, false],
  ["CeladonMartRoofLittleGirlText.ImThirstyText", 0x12, 0x44a3, true], ["_CeladonMartRoofLittleGirlImThirstyText", 0x2b, 0x6773, false],
  ["CeladonMartRoofLittleGirlText.GiveHerADrinkText", 0x12, 0x44a8, true], ["_CeladonMartRoofLittleGirlGiveHerADrinkText", 0x2b, 0x679b, false],
  ["CeladonMartRoofCurrentFloorSignText", 0x12, 0x44ae, true], ["_CeladonMartRoofCurrentFloorSignText", 0x2b, 0x67d5, false],
  // D3 checkpoint-05 (engine/events/elevator.asm and data/text/text_3.asm).
  ["_WhichFloorText", 0x28, 0x4100, true],
  ["VendingMachineText1", 0x1d, 0x47de, true], ["_VendingMachineText1", 0x2b, 0x67f7, false],
  ["VendingMachineText4", 0x1d, 0x4818, true], ["_VendingMachineText4", 0x2b, 0x681b, false],
  ["VendingMachineText5", 0x1d, 0x481d, true], ["_VendingMachineText5", 0x2b, 0x6834, false],
  ["VendingMachineText6", 0x1d, 0x4822, true], ["_VendingMachineText6", 0x2b, 0x6845, false],
  ["VendingMachineText7", 0x1d, 0x4827, true], ["_VendingMachineText7", 0x2b, 0x6865, false],
  // D4 checkpoint-01 (scripts/GameCorner.asm): the map's 13 pointer rows.
  ["GameCornerBeauty1Text", 0x12, 0x4cc8, true],
  ["GameCornerClerkText", 0x12, 0x4ccd, true],
  ["GameCornerClerkText.DoYouNeedSomeGameCoins", 0x12, 0x4d46, true],
  ["GameCornerClerkText.ThanksHereAre50Coins", 0x12, 0x4d4b, true],
  ["GameCornerClerkText.PleaseComePlaySometime", 0x12, 0x4d50, true],
  ["GameCornerClerkText.CantAffordTheCoins", 0x12, 0x4d55, true],
  ["GameCornerClerkText.CoinCaseIsFull", 0x12, 0x4d5a, true],
  ["GameCornerClerkText.DontHaveCoinCase", 0x12, 0x4d5f, true],
  ["GameCornerMiddleAgedMan1Text", 0x12, 0x4d64, true],
  ["GameCornerBeauty2Text", 0x12, 0x4d69, true],
  ["GameCornerFishingGuru1Text", 0x12, 0x4d6e, true],
  ["GameCornerFishingGuru1Text.WantToPlayText", 0x12, 0x4dc0, true],
  ["GameCornerFishingGuru1Text.Received10CoinsText", 0x12, 0x4dc5, true],
  ["GameCornerFishingGuru1Text.DontNeedMyCoinsText", 0x12, 0x4dcb, true],
  ["GameCornerFishingGuru1Text.WinsComeAndGoText", 0x12, 0x4dd0, true],
  ["GameCornerMiddleAgedWomanText", 0x12, 0x4dd5, true],
  ["GameCornerGymGuideText", 0x12, 0x4dda, true],
  ["GameCornerGamblerText", 0x12, 0x4df8, true],
  ["GameCornerMiddleAgedMan2Text", 0x12, 0x4dfd, true],
  ["GameCornerMiddleAgedMan2Text.WantSomeCoinsText", 0x12, 0x4e4a, true],
  ["GameCornerMiddleAgedMan2Text.Received20CoinsText", 0x12, 0x4e4f, true],
  ["GameCornerMiddleAgedMan2Text.YouHaveLotsOfCoinsText", 0x12, 0x4e55, true],
  ["GameCornerMiddleAgedMan2Text.INeedMoreCoinsText", 0x12, 0x4e5a, true],
  ["GameCornerFishingGuru2Text", 0x12, 0x4e5f, true],
  ["GameCornerFishingGuru2Text.ThrowingMeOffText", 0x12, 0x4eac, true],
  ["GameCornerFishingGuru2Text.Received20CoinsText", 0x12, 0x4eb1, true],
  ["GameCornerFishingGuru2Text.YouGotYourOwnCoinsText", 0x12, 0x4eb7, true],
  ["GameCornerFishingGuru2Text.CloselyWatchTheReelsText", 0x12, 0x4ebc, true],
  ["GameCornerRocketText", 0x12, 0x4ec1, true],
  ["GameCornerRocketText.ImGuardingThisPosterText", 0x12, 0x4ef2, true],
  ["GameCornerRocketText.BattleEndText", 0x12, 0x4ef7, true],
  ["GameCornerPosterText", 0x12, 0x4f01, true],
  ["GameCornerPosterText.SwitchBehindPosterText", 0x12, 0x4f2d, true],
  ["GameCornerRocketAfterBattleText", 0x12, 0x4efc, true],
  ["_GameCornerRocketImGuardingThisPosterText", 0x2b, 0x7967, false],
  ["_GameCornerRocketBattleEndText", 0x2b, 0x7993, false],
  // D4 checkpoint-01: Game Corner NPC text, engine slot refusals, and HiddenCoins.
  ["_GameCornerBeauty1Text", 0x2b, 0x74f5, true],
  ["_GameCornerClerkDoYouNeedSomeGameCoinsText", 0x2b, 0x753a, true],
  ["_GameCornerClerkThanksHereAre50CoinsText", 0x2b, 0x75a4, true],
  ["_GameCornerClerkPleaseComePlaySometimeText", 0x2b, 0x75c5, true],
  ["_GameCornerClerkCantAffordTheCoinsText", 0x2b, 0x75e5, true],
  ["_GameCornerClerkCoinCaseIsFullText", 0x2b, 0x7601, true],
  ["_GameCornerClerkDontHaveCoinCaseText", 0x2b, 0x7620, true],
  ["_GameCornerMiddleAgedMan1Text", 0x2b, 0x763c, true],
  ["_GameCornerBeauty2Text", 0x2b, 0x7681, true],
  ["_GameCornerFishingGuru1WantToPlayText", 0x2b, 0x76ae, true],
  ["_GameCornerFishingGuru1Received10CoinsText", 0x2b, 0x76c9, true],
  ["_GameCornerFishingGuru1DontNeedMyCoinsText", 0x2b, 0x76e0, true],
  ["_GameCornerFishingGuru1WinsComeAndGoText", 0x2b, 0x76f9, true],
  ["_GameCornerMiddleAgedWomanText", 0x2b, 0x7714, true],
  ["_GameCornerGymGuideChampInMakingText", 0x2b, 0x7731, true],
  ["_GameCornerGymGuideTheyOfferRarePokemonText", 0x2b, 0x77cc, true],
  ["_GameCornerGamblerText", 0x2b, 0x7826, true],
  ["_GameCornerMiddleAgedMan2WantSomeCoinsText", 0x2b, 0x7853, true],
  ["_GameCornerMiddleAgedMan2Received20CoinsText", 0x2b, 0x786f, true],
  ["_GameCornerMiddleAgedMan2YouHaveLotsOfCoinsText", 0x2b, 0x7886, true],
  ["_GameCornerMiddleAgedMan2INeedMoreCoinsText", 0x2b, 0x789f, true],
  ["_GameCornerFishingGuru2ThrowingMeOffText", 0x2b, 0x78cd, true],
  ["_GameCornerFishingGuru2Received20CoinsText", 0x2b, 0x790b, true],
  ["_GameCornerFishingGuru2YouGotYourOwnCoinsText", 0x2b, 0x7922, true],
  ["_GameCornerFishingGuru2CloselyWatchTheReelsText", 0x2b, 0x793d, true],
  ["_GameCornerRocketAfterBattleText", 0x2b, 0x799a, true],
  ["_GameCornerPosterSwitchBehindPosterText", 0x2b, 0x79d0, false],
  ["_GameCornerOopsForgotCoinCaseText", 0x2c, 0x4000, true],
  ["_GameCornerOutOfOrderText", 0x27, 0x6a40, true],
  ["_GameCornerOutToLunchText", 0x27, 0x6a5e, true],
  ["_GameCornerSomeonesKeysText", 0x27, 0x6a7e, true],
  ["_GameCornerCoinCaseText", 0x27, 0x6a0c, true],
  ["_GameCornerNoCoinsText", 0x27, 0x6a26, true],
  // D4 checkpoint-04 (scripts/RocketHideoutB1F.asm): trainer headers and the end-text asm continuation.
  ["RocketHideoutB1FRocket1Text", 0x11, 0x4cff, true],
  ["RocketHideoutB1FRocket2Text", 0x11, 0x4d09, true],
  ["RocketHideoutB1FRocket3Text", 0x11, 0x4d13, true],
  ["RocketHideoutB1FRocket4Text", 0x11, 0x4d1d, true],
  ["RocketHideoutB1FRocket5Text", 0x11, 0x4d27, true],
  ["RocketHideoutB1FRocket5EndBattleText", 0x11, 0x4d31, true],
  ["RocketHideoutB1FRocket5EndBattleText.prompt_end", 0x11, 0x4d3f, true],
  ["RocketHideoutB1FRocket1BattleText", 0x11, 0x4d41, true],
  ["RocketHideoutB1FRocket1EndBattleText", 0x11, 0x4d46, true],
  ["RocketHideoutB1FRocket1AfterBattleText", 0x11, 0x4d4b, true],
  ["RocketHideoutB1FRocket2BattleText", 0x11, 0x4d50, true],
  ["RocketHideoutB1FRocket2EndBattleText", 0x11, 0x4d55, true],
  ["RocketHideoutB1FRocket2AfterBattleText", 0x11, 0x4d5a, true],
  ["RocketHideoutB1FRocket3BattleText", 0x11, 0x4d5f, true],
  ["RocketHideoutB1FRocket3EndBattleText", 0x11, 0x4d64, true],
  ["RocketHideoutB1FRocket3AfterBattleText", 0x11, 0x4d69, true],
  ["RocketHideoutB1FRocket4BattleText", 0x11, 0x4d6e, true],
  ["RocketHideoutB1FRocket4EndBattleText", 0x11, 0x4d73, true],
  ["RocketHideoutB1FRocket4AfterBattleText", 0x11, 0x4d78, true],
  ["RocketHideoutB1FRocket5BattleText", 0x11, 0x4d7d, true],
  ["RocketHideoutB1FRocket5AfterBattleText", 0x11, 0x4d82, true],
  ["_RocketHideoutB1FRocket5EndBattleText", 0x26, 0x6029, false],
  ["_RocketHideoutB1FRocket1BattleText", 0x26, 0x6033, false],
  ["_RocketHideoutB1FRocket1EndBattleText", 0x26, 0x6057, false],
  ["_RocketHideoutB1FRocket1AfterBattleText", 0x26, 0x6065, false],
  ["_RocketHideoutB1FRocket2BattleText", 0x26, 0x6083, false],
  ["_RocketHideoutB1FRocket2EndBattleText", 0x26, 0x60a2, false],
  ["_RocketHideoutB1FRocket2AfterBattleText", 0x26, 0x60aa, false],
  ["_RocketHideoutB1FRocket3BattleText", 0x26, 0x60d8, false],
  ["_RocketHideoutB1FRocket3EndBattleText", 0x26, 0x60e9, false],
  ["_RocketHideoutB1FRocket3AfterBattleText", 0x26, 0x60f8, false],
  ["_RocketHideoutB1FRocket4BattleText", 0x26, 0x611f, false],
  ["_RocketHideoutB1FRocket4EndBattleText", 0x26, 0x6137, false],
  ["_RocketHideoutB1FRocket4AfterBattleText", 0x26, 0x6146, false],
  ["_RocketHideoutB1FRocket5BattleText", 0x26, 0x6177, false],
  ["_RocketHideoutB1FRocket5AfterBattleText", 0x26, 0x6196, false],
  // D4 checkpoint-05 (scripts/RocketHideoutB{2,3}F.asm and text/RocketHideoutB{2,3}F.asm).
  ["RocketHideoutB2FRocketText", 0x11, 0x517e, true],
  ["RocketHideoutB2FRocketBattleText", 0x11, 0x5188, true],
  ["RocketHideoutB2FRocketEndBattleText", 0x11, 0x518d, true],
  ["RocketHideoutB2FRocketAfterBattleText", 0x11, 0x5192, true],
  ["_RocketHideoutB2FRocketBattleText", 0x26, 0x61ba, false],
  ["_RocketHideoutB2FRocketEndBattleText", 0x26, 0x61ee, false],
  ["_RocketHideoutB2FRocketAfterBattleText", 0x26, 0x61fc, false],
  ["RocketHideoutB3FRocket1Text", 0x11, 0x53bb, true],
  ["RocketHideoutB3FRocket1BattleText", 0x11, 0x53c5, true],
  ["RocketHideoutB3FRocket1EndBattleText", 0x11, 0x53ca, true],
  ["RocketHideoutB3FRocket1AfterBattleText", 0x11, 0x53cf, true],
  ["RocketHideoutB3FRocket2Text", 0x11, 0x53d4, true],
  ["RocketHideoutB3FRocket2BattleText", 0x11, 0x53de, true],
  ["RocketHideoutB3FRocket2EndBattleText", 0x11, 0x53e3, true],
  ["RocketHideoutB3FRocket2AfterBattleText", 0x11, 0x53e8, true],
  ["_RocketHideoutB3FRocket1BattleText", 0x26, 0x623f, false],
  ["_RocketHideoutB3FRocket1EndBattleText", 0x26, 0x6267, false],
  ["_RocketHideoutB3FRocket1AfterBattleText", 0x26, 0x6279, false],
  ["_RocketHideout3BattleText", 0x26, 0x62b7, false],
  ["_RocketHideout3EndBattleText3", 0x26, 0x62e8, false],
  ["_RocketHide3AfterBattleText3", 0x26, 0x62fb, false],
  // D4 checkpoint-06a (scripts/RocketHideoutB4F.asm, text/RocketHideoutB4F.asm).
  ["RocketHideoutB4FGiovanniText", 0x11, 0x57c4, true],
  ["RocketHideoutB4FGiovanniText.ImpressedYouGotHereText", 0x11, 0x5804, true],
  ["RocketHideoutB4FGiovanniText.WhatCannotBeText", 0x11, 0x5809, true],
  ["RocketHideoutB4FGiovanniHopeWeMeetAgainText", 0x11, 0x580e, true],
  ["RocketHideoutB4FJessieJamesText", 0x11, 0x5786, true],
  ["RocketHideoutB4FText11", 0x11, 0x5787, true],
  ["RocketHideoutB4FText12", 0x11, 0x57ad, true],
  ["RocketHideoutB4FJessieJamesEndBattleText", 0x11, 0x57b2, true],
  ["RocketHideoutB4FText13", 0x11, 0x57b7, true],
  ["RocketHideoutB4FRocketText", 0x11, 0x5813, true],
  ["RocketHideoutB4FRocketBattleText", 0x11, 0x581d, true],
  ["RocketHideoutB4FRocketEndBattleText", 0x11, 0x5822, true],
  ["RocketHideoutB4FRocketAfterBattleText", 0x11, 0x583a, true],
  ["RocketHideoutB4FRocketAfterBattleText.Text", 0x11, 0x5844, true],
  ["_RocketHideoutB4FGiovanniImpressedYouGotHereText", 0x26, 0x63e0, false],
  ["_RocketHideoutB4FGiovanniWhatCannotBeText", 0x26, 0x640e, false],
  ["_RocketHideoutB4FGiovanniHopeWeMeetAgainText", 0x26, 0x6425, false],
  ["_RocketHideoutJessieJamesText1", 0x26, 0x633d, false],
  ["_RocketHideoutJessieJamesText2", 0x26, 0x6357, false],
  ["_RocketHideoutJessieJamesText3", 0x26, 0x639a, false],
  ["_RocketHideoutJessieJamesText4", 0x26, 0x63b2, false],
  ["_RocketHideoutB4FRocketBattleText", 0x26, 0x64c8, false],
  ["_RocketHideoutB4FRocketEndBattleText", 0x26, 0x64f9, false],
  ["_RocketHideoutB4FRocketAfterBattleText", 0x26, 0x64fe, false],
  ["RocketHideoutElevatorText", 0x11, 0x59c1, true],
  ["RocketHideoutElevatorText.AppearsToNeedKeyText", 0x11, 0x59df, true],
  ["_RocketHideoutElevatorAppearsToNeedKeyText", 0x26, 0x651e, false],
  // D4 checkpoint-02 (scripts/GameCornerPrizeRoom.asm, engine/events/prize_menu.asm).
  ["GameCornerPrizeRoomBaldingGuyText", 0x12, 0x5120, true],
  ["GameCornerPrizeRoomGamblerText", 0x12, 0x5125, true],
  ["_GameCornerPrizeRoomBaldingGuyText", 0x2c, 0x4104, false],
  ["_GameCornerPrizeRoomGamblerText", 0x2c, 0x4142, false],
  ["RequireCoinCaseText", 0x14, 0x66df, true],
  ["ExchangeCoinsForPrizesText", 0x14, 0x66e5, true],
  ["WhichPrizeText", 0x14, 0x66ea, true],
  ["SoYouWantPrizeText", 0x14, 0x68c0, true],
  ["SorryNeedMoreCoinsText", 0x14, 0x68c5, true],
  ["PrizeRoomBagIsFullText", 0x14, 0x68cb, true],
  ["OhFineThenText", 0x14, 0x68d1, true],
  ["_RequireCoinCaseText", 0x28, 0x4635, false],
  ["_ExchangeCoinsForPrizesText", 0x28, 0x4650, false],
  ["_WhichPrizeText", 0x28, 0x4674, false],
  ["_SoYouWantPrizeText", 0x28, 0x469d, false],
  ["_SorryNeedMoreCoinsText", 0x28, 0x46b2, false],
  ["_OopsYouDontHaveEnoughRoomText", 0x28, 0x46d0, false],
  ["_OhFineThenText", 0x28, 0x46f3, false],
  // E2 checkpoint-01 (engine/overworld/player_animations.asm).
  ["NoNibbleText", 0x1c, 0x48a8, true],
  ["NothingHereText", 0x1c, 0x48ad, true],
  ["ItsABiteText", 0x1c, 0x48b2, true],
  ["_NoNibbleText", 0x26, 0x404d, false],
  ["_NothingHereText", 0x26, 0x4061, false],
  ["_ItsABiteText", 0x26, 0x4082, false],
  // E2 checkpoint-02a (engine/pokemon/evos_moves.asm and data/text/text_{4,5}.asm).
  ["EvolvedText", 0x0e, 0x6fef, true],
  ["IntoText", 0x0e, 0x6ff4, true],
  ["StoppedEvolvingText", 0x0e, 0x6ff9, true],
  ["IsEvolvingText", 0x0e, 0x6ffe, true],
  ["_EvolvedText", 0x29, 0x76ef, false],
  ["_IntoText", 0x29, 0x76fc, false],
  ["_StoppedEvolvingText", 0x29, 0x770a, false],
  ["_IsEvolvingText", 0x2a, 0x4000, false],
  // F1 checkpoint-03 (scripts/Fuchsia*.asm; Pokédex and Fishing Guru handlers print their local labels).
  ["FuchsiaCityYoungster1Text", 0x06, 0x5b5e, true], ["_FuchsiaCityYoungster1Text", 0x2d, 0x614b, false],
  ["FuchsiaCityGamblerText", 0x06, 0x5b63, true], ["_FuchsiaCityGamblerText", 0x2d, 0x618d, false],
  ["FuchsiaCityErikText", 0x06, 0x5b68, true], ["_FuchsiaCityErikText", 0x2d, 0x61ed, false],
  ["FuchsiaCityYoungster2Text", 0x06, 0x5b6d, true], ["_FuchsiaCityYoungster2Text", 0x2d, 0x621a, false],
  ["FuchsiaCityPokemonText", 0x06, 0x5b72, true], ["_FuchsiaCityPokemonText", 0x2d, 0x6245, false],
  ["FuchsiaCitySignText", 0x06, 0x5b77, true], ["_FuchsiaCitySignText", 0x2d, 0x6248, false],
  ["FuchsiaCitySafariGameSignText", 0x06, 0x5b7c, true], ["_FuchsiaCitySafariGameSignText", 0x2d, 0x6270, false],
  ["FuchsiaCityWardensHomeSignText", 0x06, 0x5b81, true], ["_FuchsiaCityWardensHomeSignText", 0x2d, 0x628b, false],
  ["FuchsiaCitySafariZoneSignText", 0x06, 0x5b86, true], ["_FuchsiaCitySafariZoneSignText", 0x2d, 0x62a5, false],
  ["FuchsiaCityGymSignText", 0x06, 0x5b8b, true], ["_FuchsiaCityGymSignText", 0x2d, 0x62c0, false],
  ["FuchsiaCityChanseySignText.Text", 0x06, 0x5b9f, true], ["_FuchsiaCityChanseySignText", 0x2d, 0x6300, false],
  ["FuchsiaCityVoltorbSignText.Text", 0x06, 0x5bb3, true], ["_FuchsiaCityVoltorbSignText", 0x2d, 0x6331, false],
  ["FuchsiaCityKangaskhanSignText.Text", 0x06, 0x5bc7, true], ["_FuchsiaCityKangaskhanSignText", 0x2d, 0x635c, false],
  ["FuchsiaCitySlowpokeSignText.Text", 0x06, 0x5bdb, true], ["_FuchsiaCitySlowpokeSignText", 0x2d, 0x63ad, false],
  ["FuchsiaCityLaprasSignText.Text", 0x06, 0x5bef, true], ["_FuchsiaCityLaprasSignText", 0x2d, 0x63dc, false],
  ["FuchsiaCityFossilSignText.OmanyteText", 0x06, 0x5c20, true], ["_FuchsiaCityFossilSignOmanyteText", 0x2d, 0x6407, false],
  ["FuchsiaCityFossilSignText.KabutoText", 0x06, 0x5c25, true], ["_FuchsiaCityFossilSignKabutoText", 0x2d, 0x6441, false],
  ["FuchsiaCityFossilSignText.UndeterminedText", 0x06, 0x5c2a, true], ["_FuchsiaCityFossilSignUndeterminedText", 0x2d, 0x647a, false],
  ["FuchsiaMartMiddleAgedManText", 0x07, 0x569b, true], ["_FuchsiaMartMiddleAgedManText", 0x2c, 0x444c, false],
  ["FuchsiaMartCooltrainerFText", 0x07, 0x56a0, true], ["_FuchsiaMartCooltrainerFText", 0x2c, 0x448c, false],
  ["FuchsiaBillsGrandpasHouseMiddleAgedWomanText", 0x1d, 0x4867, true],
  ["_FuchsiaBillsGrandpasHouseMiddleAgedWomanText", 0x2c, 0x44c1, false],
  ["FuchsiaBillsGrandpasHouseBillsGrandpaText", 0x1d, 0x486c, true],
  ["_FuchsiaBillsGrandpasHouseBillsGrandpaText", 0x2c, 0x4511, false],
  ["FuchsiaBillsGrandpasHouseYoungsterText", 0x1d, 0x4871, true],
  ["_FuchsiaBillsGrandpasHouseYoungsterText", 0x2c, 0x456b, false],
  ["FuchsiaPokecenterRockerText", 0x1d, 0x48b9, true], ["_FuchsiaPokecenterRockerText", 0x2c, 0x45a5, false],
  ["FuchsiaPokecenterCooltrainerFText", 0x1d, 0x48be, true], ["_FuchsiaPokecenterCooltrainerFText", 0x2c, 0x45fc, false],
  ["FuchsiaMeetingRoomSafariZoneWorker1", 0x1d, 0x4e95, true], ["_FuchsiaMeetingRoomSafariZoneWorker1", 0x2c, 0x5385, false],
  ["FuchsiaMeetingRoomSafariZoneWorker2", 0x1d, 0x4e9a, true], ["_FuchsiaMeetingRoomSafariZoneWorker2", 0x2c, 0x53ca, false],
  ["FuchsiaMeetingRoomSafariZoneWorker3", 0x1d, 0x4e9f, true], ["_FuchsiaMeetingRoomSafariZoneWorker3", 0x2c, 0x5426, false],
  ["FuchsiaGoodRodHouseFishingGuruText.Text", 0x15, 0x61ad, true], ["_FuchsiaGoodRodHouseFishingGuruText", 0x2c, 0x5479, false],
  ["FuchsiaGoodRodHouseFishingGuruText.ReceivedGoodRodText", 0x15, 0x61b2, true],
  ["_FuchsiaGoodRodHouseFishingGuruReceivedGoodRodText", 0x2c, 0x54cc, false],
  ["FuchsiaGoodRodHouseFishingGuruText.ThatsSoDisappointingText", 0x15, 0x6202, true],
  ["_FuchsiaGoodRodHouseFishingGuruThatsSoDisappointingText", 0x2c, 0x551b, false],
  ["FuchsiaGoodRodHouseFishingGuruText.HowAreTheFishText", 0x15, 0x6207, true],
  ["_FuchsiaGoodRodHouseFishingGuruHowAreTheFishText", 0x2c, 0x553c, false],
  ["FuchsiaGoodRodHouseFishingGuruText.NoRoomText", 0x15, 0x620c, true],
  ["_FuchsiaGoodRodHouseFishingGuruNoRoomText", 0x2c, 0x5566, false],
  ["FuchsiaCityPokecenterBenchGuyText", 0x18, 0x66b2, true],
  ["_FuchsiaCityPokecenterGuyText", 0x27, 0x6328, false],
  // H2 checkpoint-01. Generated by the prompt's Python symbol lookup (11 roots and their 11 far children).
  ["CinnabarIslandDoorIsLockedText", 0x07, 0x433a, true], ["_CinnabarIslandDoorIsLockedText", 0x2d, 0x647f, false],
  ["CinnabarIslandGirlText", 0x07, 0x433f, true], ["_CinnabarIslandGirlText", 0x2d, 0x6496, false],
  ["CinnabarIslandGamblerText", 0x07, 0x4344, true], ["_CinnabarIslandGamblerText", 0x2d, 0x64da, false],
  ["CinnabarIslandSignText", 0x07, 0x4349, true], ["_CinnabarIslandSignText", 0x2d, 0x6516, false],
  ["CinnabarIslandPokemonLabSignText", 0x07, 0x434e, true], ["_CinnabarIslandPokemonLabSignText", 0x2d, 0x6548, false],
  ["CinnabarIslandGymSignText", 0x07, 0x4353, true], ["_CinnabarIslandGymSignText", 0x2d, 0x6552, false],
  ["CinnabarIslandPokecenterBenchGuyText", 0x18, 0x66b7, true], ["_CinnabarPokecenterGuyText", 0x27, 0x6378, false],
  ["CinnabarPokecenterCooltrainerFText", 0x1d, 0x56b8, true], ["_CinnabarPokecenterCooltrainerFText", 0x2c, 0x61e7, false],
  ["CinnabarPokecenterGentlemanText", 0x1d, 0x56bd, true], ["_CinnabarPokecenterGentlemanText", 0x2c, 0x6247, false],
  ["CinnabarMartSilphWorkerFText", 0x1d, 0x5716, true], ["_CinnabarMartSilphWorkerFText", 0x2c, 0x62a4, false],
  ["CinnabarMartScientistText", 0x1d, 0x571b, true], ["_CinnabarMartScientistText", 0x2c, 0x62d4, false],
  // H2 checkpoint-02. Generated by the prompt's Python symbol lookup (21 roots and their 21 far children).
  ["GiveFossilToCinnabarLab.ScientistSeesFossilText", 0x18, 0x509a, true], ["_CinnabarLabFossilRoomScientist1SeesFossilText", 0x2c, 0x60df, false],
  ["GiveFossilToCinnabarLab.ScientistTakesFossilText", 0x18, 0x509f, true], ["_CinnabarLabFossilRoomScientist1TakesFossilText", 0x2c, 0x6162, false],
  ["GiveFossilToCinnabarLab.GoForAWalkText", 0x18, 0x50a4, true], ["_CinnabarLabFossilRoomScientist1GoForAWalkText2", 0x2c, 0x6198, false],
  ["GiveFossilToCinnabarLab.ComeAgainText", 0x18, 0x50a9, true], ["_CinnabarLabFossilRoomScientist1ComeAgainText", 0x2c, 0x61cf, false],
  ["CinnabarLabFishingGuruText", 0x1d, 0x5415, true], ["_CinnabarLabFishingGuruText", 0x2c, 0x5d00, false],
  ["CinnabarLabPhotoText", 0x1d, 0x541a, true], ["_CinnabarLabPhotoText", 0x2c, 0x5d52, false],
  ["CinnabarLabMeetingRoomSignText", 0x1d, 0x541f, true], ["_CinnabarLabMeetingRoomSignText", 0x2c, 0x5d79, false],
  ["CinnabarLabRAndDSignText", 0x1d, 0x5424, true], ["_CinnabarLabRAndDSignText", 0x2c, 0x5d90, false],
  ["CinnabarLabTestingRoomSignText", 0x1d, 0x5429, true], ["_CinnabarLabTestingRoomSignText", 0x2c, 0x5da7, false],
  ["CinnabarLabTradeRoomSuperNerdText", 0x1d, 0x54a5, true], ["_CinnabarLabTradeRoomSuperNerdText", 0x2c, 0x5dbe, false],
  ["CinnabarLabMetronomeRoomScientist1Text.Text", 0x1d, 0x5543, true], ["_CinnabarLabMetronomeRoomScientist1Text", 0x2c, 0x5e12, false],
  ["CinnabarLabMetronomeRoomScientist1Text.ReceivedTM35Text", 0x1d, 0x5548, true], ["_CinnabarLabMetronomeRoomScientist1ReceivedTM35Text", 0x2c, 0x5e51, false],
  ["CinnabarLabMetronomeRoomScientist1Text.TM35ExplanationText", 0x1d, 0x554e, true], ["_CinnabarLabMetronomeRoomScientist1TM35ExplanationText", 0x2c, 0x5e66, false],
  ["CinnabarLabMetronomeRoomScientist1Text.TM35NoRoomText", 0x1d, 0x5553, true], ["_CinnabarLabMetronomeRoomScientist1TM35NoRoomText", 0x2c, 0x5ed0, false],
  ["CinnabarLabMetronomeRoomScientist2Text", 0x1d, 0x5558, true], ["_CinnabarLabMetronomeRoomScientist2Text", 0x2c, 0x5eec, false],
  ["CinnabarLabMetronomeRoomPCText", 0x1d, 0x555d, true], ["_CinnabarLabMetronomeRoomPCText", 0x2c, 0x5f19, false],
  ["CinnabarLabMetronomeRoomAmberPipeText", 0x1d, 0x5562, true], ["_CinnabarLabMetronomeRoomAmberPipeText", 0x2c, 0x5fe1, false],
  ["CinnabarLabFossilRoomScientist1Text.Text", 0x1d, 0x5641, true], ["_CinnabarLabFossilRoomScientist1Text", 0x2c, 0x5ff1, false],
  ["CinnabarLabFossilRoomScientist1Text.NoFossilsText", 0x1d, 0x5646, true], ["_CinnabarLabFossilRoomScientist1NoFossilsText", 0x2c, 0x604e, false],
  ["CinnabarLabFossilRoomScientist1Text.GoForAWalkText", 0x1d, 0x564b, true], ["_CinnabarLabFossilRoomScientist1GoForAWalkText", 0x2c, 0x605f, false],
  ["CinnabarLabFossilRoomScientist1Text.FossilIsBackToLifeText", 0x1d, 0x5650, true], ["_CinnabarLabFossilRoomScientist1FossilIsBackToLifeText", 0x2c, 0x6096, false],
  // H2 checkpoint-03a. Generated by the prompt's Python symbol lookup (28 roots and their 28 far children).
  ["PokemonMansion1FScientistBattleText", 0x11, 0x43ec, true], ["_PokemonMansion1FScientistBattleText", 0x2c, 0x558c, false],
  ["PokemonMansion1FScientistEndBattleText", 0x11, 0x43f1, true], ["_PokemonMansion1FScientistEndBattleText", 0x2c, 0x55b9, false],
  ["PokemonMansion1FScientistAfterBattleText", 0x11, 0x43f6, true], ["_PokemonMansion1FScientistAfterBattleText", 0x2c, 0x55c0, false],
  ["PokemonMansion1FSwitchText.Text", 0x11, 0x4436, true], ["_PokemonMansion1FSwitchText", 0x2c, 0x55ee, false],
  ["PokemonMansion1FSwitchText.PressedText", 0x11, 0x443b, true], ["_PokemonMansion1FSwitchPressedText", 0x2c, 0x560a, false],
  ["PokemonMansion1FSwitchText.NotPressedText", 0x11, 0x4440, true], ["_PokemonMansion1FSwitchNotPressedText", 0x2c, 0x5618, false],
  ["PokemonMansion2FSuperNerdBattleText", 0x14, 0x6097, true], ["_PokemonMansion2FSuperNerdBattleText", 0x27, 0x43af, false],
  ["PokemonMansion2FSuperNerdEndBattleText", 0x14, 0x609c, true], ["_PokemonMansion2FSuperNerdEndBattleText", 0x27, 0x43e2, false],
  ["PokemonMansion2FSuperNerdAfterBattleText", 0x14, 0x60a1, true], ["_PokemonMansion2FSuperNerdAfterBattleText", 0x27, 0x43fa, false],
  ["PokemonMansion2FDiary1Text", 0x14, 0x60a6, true], ["_PokemonMansion2FDiary1Text", 0x27, 0x442e, false],
  ["PokemonMansion2FDiary2Text", 0x14, 0x60ab, true], ["_PokemonMansion2FDiary2Text", 0x27, 0x4481, false],
  ["PokemonMansion2FSwitchText.Text", 0x14, 0x60eb, true], ["_PokemonMansion2FSwitchText", 0x27, 0x44bf, false],
  ["PokemonMansion2FSwitchText.PressedText", 0x14, 0x60f0, true], ["_PokemonMansion2FSwitchPressedText", 0x27, 0x44db, false],
  ["PokemonMansion2FSwitchText.NotPressed", 0x14, 0x60f5, true], ["_PokemonMansion2FSwitchNotPressedText", 0x27, 0x44e9, false],
  ["PokemonMansion3FSuperNerdBattleText", 0x14, 0x62ec, true], ["_PokemonMansion3FSuperNerdBattleText", 0x27, 0x44f9, false],
  ["PokemonMansion3FSuperNerdEndBattleText", 0x14, 0x62f1, true], ["_PokemonMansion3FSuperNerdEndBattleText", 0x27, 0x4514, false],
  ["PokemonMansion3FSuperNerdAfterBattleText", 0x14, 0x62f6, true], ["_PokemonMansion3FSuperNerdAfterBattleText", 0x27, 0x451b, false],
  ["PokemonMansion3FScientistBattleText", 0x14, 0x62fb, true], ["_PokemonMansion3FScientistBattleText", 0x27, 0x453c, false],
  ["PokemonMansion3FScientistEndBattleText", 0x14, 0x6300, true], ["_PokemonMansion3FScientistEndBattleText", 0x27, 0x4558, false],
  ["PokemonMansion3FScientistAfterBattleText", 0x14, 0x6305, true], ["_PokemonMansion3FScientistAfterBattleText", 0x27, 0x456d, false],
  ["PokemonMansion3FDiaryText", 0x14, 0x630a, true], ["_PokemonMansion3FDiaryText", 0x27, 0x459b, false],
  ["PokemonMansionB1FBurglarBattleText", 0x14, 0x649e, true], ["_PokemonMansionB1FBurglarBattleText", 0x27, 0x45d7, false],
  ["PokemonMansionB1FBurglarEndBattleText", 0x14, 0x64a3, true], ["_PokemonMansionB1FBurglarEndBattleText", 0x27, 0x45ef, false],
  ["PokemonMansionB1FBurglarAfterBattleText", 0x14, 0x64a8, true], ["_PokemonMansionB1FBurglarAfterBattleText", 0x27, 0x45f7, false],
  ["PokemonMansionB1FScientistBattleText", 0x14, 0x64ad, true], ["_PokemonMansionB1FScientistBattleText", 0x27, 0x4619, false],
  ["PokemonMansionB1FScientistEndBattleText", 0x14, 0x64b2, true], ["_PokemonMansionB1FScientistEndBattleText", 0x27, 0x4639, false],
  ["PokemonMansionB1FScientistAfterBattleText", 0x14, 0x64b7, true], ["_PokemonMansionB1FScientistAfterBattleText", 0x27, 0x464d, false],
  ["PokemonMansionB1FDiaryText", 0x14, 0x64bc, true], ["_PokemonMansionB1FDiaryText", 0x27, 0x467b, false],
  // G1 checkpoint-01 (scripts/SaffronCity.asm and the four ordinary buildings).
  ["SaffronCityRocket1Text", 0x14, 0x4c35, true], ["_SaffronCityRocket1Text", 0x2d, 0x6597, false],
  ["SaffronCityRocket2Text", 0x14, 0x4c3a, true], ["_SaffronCityRocket2Text", 0x2d, 0x65b4, false],
  ["SaffronCityRocket3Text", 0x14, 0x4c3f, true], ["_SaffronCityRocket3Text", 0x2d, 0x65d4, false],
  ["SaffronCityRocket4Text", 0x14, 0x4c44, true], ["_SaffronCityRocket4Text", 0x2d, 0x65e9, false],
  ["SaffronCityRocket5Text", 0x14, 0x4c49, true], ["_SaffronCityRocket5Text", 0x2d, 0x660a, false],
  ["SaffronCityRocket6Text", 0x14, 0x4c4e, true], ["_SaffronCityRocket6Text", 0x2d, 0x662e, false],
  ["SaffronCityRocket7Text", 0x14, 0x4c53, true], ["_SaffronCityRocket7Text", 0x2d, 0x664e, false],
  ["SaffronCityScientistText", 0x14, 0x4c58, true], ["_SaffronCityScientistText", 0x2d, 0x668f, false],
  ["SaffronCitySilphWorkerMText", 0x14, 0x4c5d, true], ["_SaffronCitySilphWorkerMText", 0x2d, 0x66bf, false],
  ["SaffronCitySilphWorkerFText", 0x14, 0x4c62, true], ["_SaffronCitySilphWorkerFText", 0x2d, 0x66f5, false],
  ["SaffronCityGentlemanText", 0x14, 0x4c67, true], ["_SaffronCityGentlemanText", 0x2d, 0x6725, false],
  ["SaffronCityPidgeotText", 0x14, 0x4c6c, true], ["_SaffronCityPidgeotText", 0x2d, 0x6786, false],
  ["SaffronCityRockerText", 0x14, 0x4c72, true], ["_SaffronCityRockerText", 0x2d, 0x679b, false],
  ["SaffronCityRocket8Text", 0x14, 0x4c77, true], ["_SaffronCityRocket8Text", 0x2d, 0x67c8, false],
  ["SaffronCityRocket9Text", 0x14, 0x4c7c, true], ["_SaffronCityRocket9Text", 0x2d, 0x67ff, false],
  ["SaffronCitySignText", 0x14, 0x4c81, true], ["_SaffronCitySignText", 0x2d, 0x6827, false],
  ["SaffronCityFightingDojoSignText", 0x14, 0x4c86, true], ["_SaffronCityFightingDojoSignText", 0x2d, 0x6856, false],
  ["SaffronCityGymSignText", 0x14, 0x4c8b, true], ["_SaffronCityGymSignText", 0x2d, 0x6865, false],
  ["SaffronCityTrainerTips1Text", 0x14, 0x4c90, true], ["_SaffronCityTrainerTips1Text", 0x2d, 0x68a8, false],
  ["SaffronCityTrainerTips2Text", 0x14, 0x4c95, true], ["_SaffronCityTrainerTips2Text", 0x2d, 0x6917, false],
  ["SaffronCitySilphCoSignText", 0x14, 0x4c9a, true], ["_SaffronCitySilphCoSignText", 0x2d, 0x6977, false],
  ["SaffronCityMrPsychicsHouseSignText", 0x14, 0x4c9f, true], ["_SaffronCityMrPsychicsHouseSignText", 0x2d, 0x6992, false],
  ["SaffronCitySilphCoLatestProductSignText", 0x14, 0x4ca4, true], ["_SaffronCitySilphCoLatestProductSignText", 0x2d, 0x69a5, false],
  ["SaffronPokecenterBeautyText", 0x17, 0x543c, true], ["_SaffronPokecenterBeautyText", 0x2c, 0x738c, false],
  ["SaffronPokecenterGentlemanText", 0x17, 0x5441, true], ["_SaffronPokecenterGentlemanText", 0x2c, 0x73bd, false],
  ["SaffronCityPokecenterBenchGuyText1", 0x18, 0x66d0, true], ["_SaffronCityPokecenterGuyText1", 0x27, 0x63ea, false],
  ["SaffronCityPokecenterBenchGuyText2", 0x18, 0x66d5, true], ["_SaffronCityPokecenterGuyText2", 0x27, 0x642d, false],
  ["SaffronMartSuperNerdText", 0x17, 0x5308, true], ["_SaffronMartSuperNerdText", 0x2c, 0x72e1, false],
  ["SaffronMartCooltrainerFText", 0x17, 0x530d, true], ["_SaffronMartCooltrainerFText", 0x2c, 0x7328, false],
  ["SaffronPidgeyHouseBrunetteGirlText", 0x07, 0x56f2, true], ["_SaffronPidgeyHouseBrunetteGirlText", 0x2c, 0x7203, false],
  ["SaffronPidgeyHousePidgeyText", 0x07, 0x56f7, true], ["_SaffronPidgeyHousePidgeyText", 0x2c, 0x7250, false],
  ["SaffronPidgeyHouseYoungsterText", 0x07, 0x5704, true], ["_SaffronPidgeyHouseYoungsterText", 0x2c, 0x7264, false],
  ["SaffronPidgeyHousePaperText", 0x07, 0x5709, true], ["_SaffronPidgeyHousePaperText", 0x2c, 0x7293, false],
  ["MrPsychicsHouseMrPsychicText.YouWantedThisText", 0x07, 0x577f, true], ["_MrPsychicsHouseMrPsychicYouWantedThisText", 0x2c, 0x73fc, false],
  ["MrPsychicsHouseMrPsychicText.ReceivedTM29Text", 0x07, 0x5784, true], ["_MrPsychicsHouseMrPsychicReceivedTM29Text", 0x2c, 0x7428, false],
  ["MrPsychicsHouseMrPsychicText.TM29ExplanationText", 0x07, 0x578a, true], ["_MrPsychicsHouseMrPsychicTM29ExplanationText", 0x2c, 0x743c, false],
  ["MrPsychicsHouseMrPsychicText.TM29NoRoomText", 0x07, 0x578f, true], ["_MrPsychicsHouseMrPsychicTM29NoRoomText", 0x2c, 0x747a, false],
  // G2 checkpoint-01 (scripts/CopycatsHouse1F.asm, CopycatsHouse2F.asm and FightingDojo.asm).
  ["CopycatsHouse1FMiddleAgedWomanText", 0x1d, 0x575b, true], ["_CopycatsHouse1FMiddleAgedWomanText", 0x2c, 0x6400, false],
  ["CopycatsHouse1FMiddleAgedManText", 0x1d, 0x5760, true], ["_CopycatsHouse1FMiddleAgedManText", 0x2c, 0x643e, false],
  ["CopycatsHouse1FChanseyText", 0x1d, 0x5765, true], ["_CopycatsHouse1FChanseyText", 0x2c, 0x649f, false],
  ["CopycatsHouse2FCopycatText.DoYouLikePokemonText", 0x17, 0x4bca, true], ["_CopycatsHouse2FCopycatDoYouLikePokemonText", 0x2c, 0x64b6, false],
  ["CopycatsHouse2FCopycatText.TM31PreReceiveText", 0x17, 0x4bcf, true], ["_CopycatsHouse2FCopycatTM31PreReceiveText", 0x2c, 0x653f, false],
  ["CopycatsHouse2FCopycatText.ReceivedTM31Text", 0x17, 0x4bd4, true], ["_CopycatsHouse2FCopycatReceivedTM31Text", 0x2c, 0x657e, false],
  ["_CopycatsHouse2FCopycatTM31Explanation1Text", 0x2c, 0x6592, false],
  ["CopycatsHouse2FCopycatText.TM31Explanation2Text", 0x17, 0x4bdf, true], ["_CopycatsHouse2FCopycatTM31Explanation2Text", 0x2c, 0x65ce, false],
  ["CopycatsHouse2FCopycatText.TM31NoRoomText", 0x17, 0x4be4, true], ["_CopycatsHouse2FCopycatTM31NoRoomText", 0x2c, 0x663c, false],
  ["CopycatsHouse2FDoduoText", 0x17, 0x4bea, true], ["_CopycatsHouse2FDoduoText", 0x2c, 0x6652, false],
  ["CopycatsHouse2FRareDollText", 0x17, 0x4bef, true], ["_CopycatsHouse2FRareDollText", 0x2c, 0x669b, false],
  ["CopycatsHouse2FSNESText", 0x17, 0x4bf4, true], ["_CopycatsHouse2FSNESText", 0x2c, 0x66c7, false],
  ["CopycatsHouse2FPCText.MySecretsText", 0x17, 0x4c0d, true], ["_CopycatsHouse2FPCMySecretsText", 0x2c, 0x66f8, false],
  ["CopycatsHouse2FPCText.CantSeeText", 0x17, 0x4c12, true], ["_CopycatsHouse2FPCCantSeeText", 0x2c, 0x674b, false],
  ["FightingDojoKarateMasterText.Text", 0x17, 0x4d84, true], ["_FightingDojoKarateMasterText", 0x2c, 0x675b, false],
  ["FightingDojoKarateMasterText.DefeatedText", 0x17, 0x4d89, true], ["_FightingDojoKarateMasterDefeatedText", 0x2c, 0x67c3, false],
  ["FightingDojoKarateMasterText.IWillGiveYouAPokemonText", 0x17, 0x4d8e, true], ["_FightingDojoKarateMasterIWillGiveYouAPokemonText", 0x2c, 0x67d8, false],
  ["FightingDojoKarateMasterText.StayAndTrainWithUsText", 0x17, 0x4d93, true], ["_FightingDojoKarateMasterStayAndTrainWithUsText", 0x2c, 0x687b, false],
  ["FightingDojoBlackbelt1BattleText", 0x17, 0x4da2, true], ["_FightingDojoBlackbelt1BattleText", 0x2c, 0x68a2, false],
  ["FightingDojoBlackbelt1EndBattleText", 0x17, 0x4da7, true], ["_FightingDojoBlackbelt1EndBattleText", 0x2c, 0x68c0, false],
  ["FightingDojoBlackbelt1AfterBattleText", 0x17, 0x4dac, true], ["_FightingDojoBlackbelt1AfterBattleText", 0x2c, 0x68cc, false],
  ["FightingDojoBlackbelt2BattleText", 0x17, 0x4dbb, true], ["_FightingDojoBlackbelt2BattleText", 0x2c, 0x690e, false],
  ["FightingDojoBlackbelt2EndBattleText", 0x17, 0x4dc0, true], ["_FightingDojoBlackbelt2EndBattleText", 0x2c, 0x692b, false],
  ["FightingDojoBlackbelt2AfterBattleText", 0x17, 0x4dc5, true], ["_FightingDojoBlackbelt2AfterBattleText", 0x2c, 0x693c, false],
  ["FightingDojoBlackbelt3BattleText", 0x17, 0x4dd4, true], ["_FightingDojoBlackbelt3BattleText", 0x2c, 0x695a, false],
  ["FightingDojoBlackbelt3EndBattleText", 0x17, 0x4dd9, true], ["_FightingDojoBlackbelt3EndBattleText", 0x2c, 0x6996, false],
  ["FightingDojoBlackbelt3AfterBattleText", 0x17, 0x4dde, true], ["_FightingDojoBlackbelt3AfterBattleText", 0x2c, 0x69ad, false],
  ["FightingDojoBlackbelt4BattleText", 0x17, 0x4ded, true], ["_FightingDojoBlackbelt4BattleText", 0x2c, 0x69e1, false],
  ["FightingDojoBlackbelt4EndBattleText", 0x17, 0x4df2, true], ["_FightingDojoBlackbelt4EndBattleText", 0x2c, 0x6a12, false],
  ["FightingDojoBlackbelt4AfterBattleText", 0x17, 0x4df7, true], ["_FightingDojoBlackbelt4AfterBattleText", 0x2c, 0x6a23, false],
  ["FightingDojoHitmonleePokeBallText.Text", 0x17, 0x4e3f, true], ["_FightingDojoHitmonleePokeBallText", 0x2c, 0x6a53, false],
  ["FightingDojoHitmonchanPokeBallText.Text", 0x17, 0x4e87, true], ["_FightingDojoHitmonchanPokeBallText", 0x2c, 0x6a79, false],
  ["FightingDojoBetterNotGetGreedyText", 0x17, 0x4e8c, true], ["_FightingDojoBetterNotGetGreedyText", 0x2c, 0x6aa3, false],
  ["FightingDojoText", 0x14, 0x698a, true], ["_FightingDojoText", 0x27, 0x6daa, false],
  ["EnemiesOnEverySideText", 0x14, 0x6970, true], ["_EnemiesOnEverySideText", 0x27, 0x6d72, false],
  ["WhatGoesAroundComesAroundText", 0x14, 0x697d, true], ["_WhatGoesAroundComesAroundText", 0x27, 0x6d8a, false],
  // G1 checkpoint-02a (note 398 ?9.6): the five floors, TM36 and CARD KEY text.
  ["SilphCo1FLinkReceptionistText", 0x17, 0x5361, true],
  ["_SilphCo1FLinkReceptionistText", 0x2c, 0x7358, false],
  ["SilphCo2FSilphWorkerFText.PleaseTakeThisText", 0x16, 0x5d88, true],
  ["SilphCo2FSilphWorkerFPleaseTakeThisText", 0x26, 0x653a, false],
  ["SilphCo2FSilphWorkerFText.ReceivedTM36Text", 0x16, 0x5d8d, true],
  ["_SilphCo2FSilphWorkerFReceivedTM36Text", 0x26, 0x65a0, false],
  ["SilphCo2FSilphWorkerFText.TM36ExplanationText", 0x16, 0x5d93, true],
  ["_SilphCo2FSilphWorkerFTM36ExplanationText", 0x26, 0x65af, false],
  ["SilphCo2FSilphWorkerFText.TM36NoRoomText", 0x16, 0x5d98, true],
  ["_SilphCo2FSilphWorkerFTM36NoRoomText", 0x26, 0x6602, false],
  ["SilphCo2FScientist1BattleText", 0x16, 0x5dc5, true],
  ["_SilphCo2FScientist1BattleText", 0x26, 0x6624, false],
  ["SilphCo2FScientist1EndBattleText", 0x16, 0x5dca, true],
  ["_SilphCo2FScientist1EndBattleText", 0x26, 0x6640, false],
  ["SilphCo2FScientist1AfterBattleText", 0x16, 0x5dcf, true],
  ["_SilphCo2FScientist1AfterBattleText", 0x26, 0x6662, false],
  ["SilphCo2FScientist2BattleText", 0x16, 0x5dd4, true],
  ["_SilphCo2FScientist2BattleText", 0x26, 0x668a, false],
  ["SilphCo2FScientist2EndBattleText", 0x16, 0x5dd9, true],
  ["_SilphCo2FScientist2EndBattleText", 0x26, 0x66a9, false],
  ["SilphCo2FScientist2AfterBattleText", 0x16, 0x5dde, true],
  ["_SilphCo2FScientist2AfterBattleText", 0x26, 0x66b6, false],
  ["SilphCo2FRocket1BattleText", 0x16, 0x5de3, true],
  ["_SilphCo2FRocket1BattleText", 0x26, 0x66d7, false],
  ["SilphCo2FRocket1EndBattleText", 0x16, 0x5de8, true],
  ["_SilphCo2FRocket1EndBattleText", 0x26, 0x66f5, false],
  ["SilphCo2FRocket1AfterBattleText", 0x16, 0x5ded, true],
  ["_SilphCo2FRocket1AfterBattleText", 0x26, 0x66fd, false],
  ["SilphCo2FRocket2BattleText", 0x16, 0x5df2, true],
  ["_SilphCo2FRocket2BattleText", 0x26, 0x6745, false],
  ["SilphCo2FRocket2EndBattleText", 0x16, 0x5df7, true],
  ["_SilphCo2FRocket2EndBattleText", 0x26, 0x6768, false],
  ["SilphCo2FRocket2AfterBattleText", 0x16, 0x5dfc, true],
  ["_SilphCo2FRocket2AfterBattleText", 0x26, 0x6773, false],
  ["SilphCo3FSilphWorkerMText.WhatShouldIDoText", 0x16, 0x5f94, true],
  ["_SilphCo3FSilphWorkerMWhatShouldIDoText", 0x26, 0x679f, false],
  ["SilphCo3FSilphWorkerMText.YouSavedUsText", 0x16, 0x5f99, true],
  ["_SilphCo3FSilphWorkerMYouSavedUsText", 0x26, 0x67c4, false],
  ["SilphCo3FRocketBattleText", 0x16, 0x5fa8, true],
  ["_SilphCo3FRocketBattleText", 0x26, 0x67e4, false],
  ["SilphCo3FRocketEndBattleText", 0x16, 0x5fad, true],
  ["_SilphCo3FRocketEndBattleText", 0x26, 0x6800, false],
  ["SilphCo3FRocketAfterBattleText", 0x16, 0x5fb2, true],
  ["_SilphCo3FRocketAfterBattleText", 0x26, 0x680c, false],
  ["SilphCo3FScientistBattleText", 0x16, 0x5fc1, true],
  ["_SilphCo3FScientistBattleText", 0x26, 0x6839, false],
  ["SilphCo3FScientistEndBattleText", 0x16, 0x5fc6, true],
  ["_SilphCo3FScientistEndBattleText", 0x26, 0x686b, false],
  ["SilphCo3FScientistAfterBattleText", 0x16, 0x5fcb, true],
  ["_SilphCo3FScientistAfterBattleText", 0x26, 0x687f, false],
  ["SilphCo4FSilphWorkerMText.ImHidingText", 0x06, 0x5eea, true],
  ["_SilphCo4FSilphWorkerMImHidingText", 0x26, 0x68ca, false],
  ["SilphCo4FSilphWorkerMText.TeamRocketIsGoneText", 0x06, 0x5eef, true],
  ["_SilphCo4FSilphWorkerMTeamRocketIsGoneText", 0x26, 0x68e9, false],
  ["SilphCo4FRocket1BattleText", 0x06, 0x5efe, true],
  ["_SilphCo4FRocket1BattleText", 0x26, 0x6904, false],
  ["SilphCo4FRocket1EndBattleText", 0x06, 0x5f03, true],
  ["_SilphCo4FRocket1EndBattleText", 0x26, 0x6931, false],
  ["SilphCo4FRocket1AfterBattleText", 0x06, 0x5f08, true],
  ["_SilphCo4FRocket1AfterBattleText", 0x26, 0x6939, false],
  ["SilphCo4FScientistBattleText", 0x06, 0x5f17, true],
  ["_SilphCo4FScientistBattleText", 0x26, 0x6968, false],
  ["SilphCo4FScientistEndBattleText", 0x06, 0x5f1c, true],
  ["_SilphCo4FScientistEndBattleText", 0x26, 0x6988, false],
  ["SilphCo4FScientistAfterBattleText", 0x06, 0x5f21, true],
  ["_SilphCo4FScientistAfterBattleText", 0x26, 0x699e, false],
  ["SilphCo4FRocket2BattleText", 0x06, 0x5f30, true],
  ["_SilphCo4FRocket2BattleText", 0x26, 0x69db, false],
  ["SilphCo4FRocket2EndBattleText", 0x06, 0x5f35, true],
  ["_SilphCo4FRocket2EndBattleText", 0x26, 0x69ee, false],
  ["SilphCo4FRocket2AfterBattleText", 0x06, 0x5f3a, true],
  ["_SilphCo4FRocket2AfterBattleText", 0x26, 0x69fc, false],
  ["SilphCo5FSilphWorkerMText.ThatsYouRightText", 0x06, 0x611a, true],
  ["_SilphCo5FSilphWorkerMThatsYouRightText", 0x26, 0x6a1c, false],
  ["SilphCo5FSilphWorkerMText.YoureOurHeroText", 0x06, 0x611f, true],
  ["_SilphCo5FSilphWorkerMYoureOurHeroText", 0x26, 0x6a5e, false],
  ["SilphCo5FRocket1BattleText", 0x06, 0x612e, true],
  ["_SilphCo5FRocket1BattleText", 0x26, 0x6a90, false],
  ["SilphCo5FRocket1EndBattleText", 0x06, 0x6133, true],
  ["_SilphCo5FRocket1EndBattleText", 0x26, 0x6ab5, false],
  ["SilphCo5FRocket1AfterBattleText", 0x06, 0x6138, true],
  ["_SilphCo5FRocket1AfterBattleText", 0x26, 0x6abc, false],
  ["SilphCo5FScientistBattleText", 0x06, 0x6147, true],
  ["_SilphCo5FScientistBattleText", 0x26, 0x6aed, false],
  ["SilphCo5FScientistEndBattleText", 0x06, 0x614c, true],
  ["_SilphCo5FScientistEndBattleText", 0x26, 0x6b18, false],
  ["SilphCo5FScientistAfterBattleText", 0x06, 0x6151, true],
  ["_SilphCo5FScientistAfterBattleText", 0x26, 0x6b29, false],
  ["SilphCo5FRockerBattleText", 0x06, 0x6160, true],
  ["_SilphCo5FRockerBattleText", 0x26, 0x6b67, false],
  ["SilphCo5FRockerEndBattleText", 0x06, 0x6165, true],
  ["_SilphCo5FRockerEndBattleText", 0x26, 0x6b95, false],
  ["SilphCo5FRockerAfterBattleText", 0x06, 0x616a, true],
  ["_SilphCo5FRockerAfterBattleText", 0x26, 0x6ba3, false],
  ["SilphCo5FRocket2BattleText", 0x06, 0x6179, true],
  ["_SilphCo5FRocket2BattleText", 0x26, 0x6bd1, false],
  ["SilphCo5FRocket2EndBattleText", 0x06, 0x617e, true],
  ["_SilphCo5FRocket2EndBattleText", 0x26, 0x6bf5, false],
  ["SilphCo5FRocket2AfterBattleText", 0x06, 0x6183, true],
  ["_SilphCo5FRocket2AfterBattleText", 0x26, 0x6c08, false],
  ["SilphCo5FPokemonReport1Text", 0x06, 0x6188, true],
  ["_SilphCo5FPokemonReport1Text", 0x26, 0x6c39, false],
  ["SilphCo5FPokemonReport2Text", 0x06, 0x618d, true],
  ["_SilphCo5FPokemonReport2Text", 0x26, 0x6c87, false],
  ["SilphCo5FPokemonReport3Text", 0x06, 0x6192, true],
  ["_SilphCo5FPokemonReport3Text", 0x26, 0x6cc9, false],
  ["CardKeySuccessText", 0x14, 0x6650, true],
  ["_CardKeySuccessText1", 0x26, 0x4000, false],
  ["_CardKeySuccessText2", 0x26, 0x4009, false],
  ["CardKeyFailText", 0x14, 0x665a, true],
  ["_CardKeyFailText", 0x26, 0x4029, false],
  // F2 checkpoint-01 (scripts/SafariZoneGate.asm and SafariZoneGate_2.asm).
  ["SafariZoneGateSafariZoneWorker1Text", 0x1d, 0x4b61, true],
  ["SafariZoneGateSafariZoneWorker1WouldYouLikeToJoinText", 0x1d, 0x4b66, true],
  ["SafariZoneGateSafariZoneWorker1LeavingEarlyText", 0x1d, 0x4b72, true],
  ["SafariZoneGateSafariZoneWorker1LeavingEarlyText.ReturnSafariBallsText", 0x1d, 0x4bbe, true],
  ["SafariZoneGateSafariZoneWorker1LeavingEarlyText.GoodLuckText", 0x1d, 0x4bc3, true],
  ["SafariZoneGateSafariZoneWorker1GoodHaulComeAgainText", 0x1d, 0x4bc8, true],
  ["SafariZoneGateSafariZoneWorker2Text", 0x1d, 0x4bcd, true],
  ["_SafariZoneGateSafariZoneWorker1Text", 0x2c, 0x48e5, false],
  ["_SafariZoneGateSafariZoneWorker1LeavingEarlyText", 0x2c, 0x4902, false],
  ["_SafariZoneGateSafariZoneWorker1ReturnSafariBallsText", 0x2c, 0x4913, false],
  ["_SafariZoneGateSafariZoneWorker1GoodLuckText", 0x2c, 0x4942, false],
  ["_SafariZoneGateSafariZoneWorker1GoodHaulComeAgainText", 0x2c, 0x494e, false],
  ["_SafariZoneGateSafariZoneWorker1WouldYouLikeToJoinText", 0x2c, 0x4974, false],
  ["_SafariZoneGateSafariZoneWorker1ThatllBe500PleaseText", 0x2c, 0x49d7, false],
  ["_SafariZoneGateSafariZoneWorker1CallYouOnThePAText", 0x2c, 0x4a33, false],
  ["_SafariZoneGateSafariZoneWorker1PleaseComeAgainText", 0x2c, 0x4a77, false],
  ["_SafariZoneGateSafariZoneWorker1NotEnoughMoneyText", 0x2c, 0x4a8f, false],
  ["_SafariZoneGateSafariZoneWorker2FirstTimeHereText", 0x2c, 0x4aa8, false],
  ["_SafariZoneGateSafariZoneWorker2SafariZoneExplanationText", 0x2c, 0x4ac9, false],
  ["_SafariZoneGateSafariZoneWorker2YoureARegularHereText", 0x2c, 0x4bb5, false],
  ["_SafariZoneLowCostText1", 0x2c, 0x4bd3, false],
  ["_SafariZoneLowCostText2", 0x2c, 0x4bfa, false],
  ["_SafariZoneLowCostText3", 0x2c, 0x4c1e, false],
  ["_SafariZoneLowCostText4", 0x2c, 0x4c6e, false],
  ["_SafariZoneLowCostText5", 0x2c, 0x4c70, false],
  ["_SafariZoneLowCostText6", 0x2c, 0x4c99, false],
  ["_SafariZoneLowCostText7", 0x2c, 0x4cb9, false],
  ["_SafariZoneLowCostText8", 0x2c, 0x4cd6, false],
  ["SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.WelcomeText", 0x3c, 0x6025, true],
  ["SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.MakePaymentText", 0x3c, 0x602a, true],
  ["SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.PleaseComeAgainText", 0x3c, 0x6034, true],
  ["SafariZoneGatePrintSafariZoneWorker1WouldYouLikeToJoinText.NotEnoughMoneyText", 0x3c, 0x6039, true],
  ["SafariZoneGatePrintSafariZoneWorker2Text.FirstTimeHereText", 0x3c, 0x6057, true],
  ["SafariZoneGatePrintSafariZoneWorker2Text.SafariZoneExplanationText", 0x3c, 0x605c, true],
  ["SafariZoneGatePrintSafariZoneWorker2Text.YoureARegularHereText", 0x3c, 0x6061, true],
  ["SafariZoneLowCostText1", 0x3c, 0x60c4, true],
  ["SafariZoneLowCostText2", 0x3c, 0x60c9, true],
  ["SafariZoneLowCostText5", 0x3c, 0x610a, true],
  ["SafariZoneLowCostText6", 0x3c, 0x610f, true],
  ["SafariZoneLowCostText7", 0x3c, 0x6114, true],
  ["SafariZoneLowCostText8", 0x3c, 0x6119, true],
  ["SafariZoneEntranceGiveOneBallText", 0x3c, 0x60f6, true],
  // F2 checkpoint-01 (scripts/SafariZoneCenter.asm and data/text/text_2.asm).
  ["SafariZoneCenterRestHouseSignText", 0x11, 0x5e0f, true],
  ["SafariZoneCenterTrainerTipsSignText", 0x11, 0x5e14, true],
  ["_SafariZoneCenterRestHouseSignText", 0x27, 0x48ff, false],
  ["_SafariZoneCenterTrainerTipsSignText", 0x27, 0x490b, false],
  // F2 checkpoint-02 (scripts/SafariZoneEast.asm, SafariZoneNorth.asm, SafariZoneWest.asm).
  ["SafariZoneEastRestHouseSignText", 0x11, 0x5ad0, true], ["_SafariZoneEastRestHouseSignText", 0x27, 0x46d8, false],
  ["SafariZoneEastTrainerTipsText", 0x11, 0x5ad5, true], ["_SafariZoneEastTrainerTipsText", 0x27, 0x46e4, false],
  ["SafariZoneEastSignText", 0x11, 0x5ada, true], ["_SafariZoneEastSignText", 0x27, 0x4723, false],
  ["SafariZoneNorthRestHouseSignText", 0x11, 0x5c10, true], ["_SafariZoneNorthRestHouseSignText", 0x27, 0x473e, false],
  ["SafariZoneNorthTrainerTips1Text", 0x11, 0x5c15, true], ["_SafariZoneNorthTrainerTips1Text", 0x27, 0x474a, false],
  ["SafariZoneNorthSignText", 0x11, 0x5c1a, true], ["_SafariZoneNorthSignText", 0x27, 0x4779, false],
  ["SafariZoneNorthTrainerTips2Text", 0x11, 0x5c1f, true], ["_SafariZoneNorthTrainerTips2Text", 0x27, 0x4781, false],
  ["SafariZoneNorthTrainerTips3Text", 0x11, 0x5c24, true], ["_SafariZoneNorthTrainerTips3Text", 0x27, 0x47d7, false],
  ["SafariZoneWestRestHouseSignText", 0x12, 0x6379, true], ["_SafariZoneWestRestHouseSignText", 0x27, 0x4811, false],
  ["SafariZoneWestFindWardensTeethSignText", 0x12, 0x637e, true], ["_SafariZoneWestFindWardensTeethSignText", 0x27, 0x481d, false],
  ["SafariZoneWestTrainerTipsText", 0x12, 0x6383, true], ["_SafariZoneWestTrainerTipsText", 0x27, 0x489b, false],
  ["SafariZoneWestSignText", 0x12, 0x6388, true], ["_SafariZoneWestSignText", 0x27, 0x48e5, false],
  // F2 checkpoint-02 rest-house plain text_far handlers.
  ["SafariZoneCenterRestHouseGirlText", 0x11, 0x5f48, true], ["_SafariZoneCenterRestHouseGirlText", 0x27, 0x4949, false],
  ["SafariZoneCenterRestHouseScientistText", 0x11, 0x5f4d, true], ["_SafariZoneCenterRestHouseScientistText", 0x27, 0x4973, false],
  ["SafariZoneWestRestHouseScientistText", 0x11, 0x5f88, true], ["_SafariZoneWestRestHouseScientistText", 0x27, 0x4b27, false],
  ["SafariZoneWestRestHouseCooltrainerMText", 0x11, 0x5f8d, true], ["_SafariZoneWestRestHouseCooltrainerMText", 0x27, 0x4b72, false],
  ["SafariZoneWestRestHouseSilphWorkerFText", 0x11, 0x5f92, true], ["_SafariZoneWestRestHouseSilphWorkerFText", 0x27, 0x4b9e, false],
  ["SafariZoneEastRestHouseScientistText", 0x11, 0x5fd3, true], ["_SafariZoneEastRestHouseScientistText", 0x27, 0x4bd1, false],
  ["SafariZoneEastRestHouseRockerText", 0x11, 0x5fd8, true], ["_SafariZoneEastRestHouseRockerText", 0x27, 0x4c03, false],
  ["SafariZoneEastRestHouseSilphWorkerMText", 0x11, 0x5fdd, true], ["_SafariZoneEastRestHouseSilphWorkerMText", 0x27, 0x4c38, false],
  ["SafariZoneNorthRestHouseScientistText", 0x11, 0x601e, true], ["_SafariZoneNorthRestHouseScientistText", 0x27, 0x4c5a, false],
  ["SafariZoneNorthRestHouseSafariZoneWorkerText", 0x11, 0x6023, true], ["_SafariZoneNorthRestHouseSafariZoneWorkerText", 0x27, 0x4ccd, false],
  ["SafariZoneNorthRestHouseGentlemanText", 0x11, 0x6028, true], ["_SafariZoneNorthRestHouseGentlemanText", 0x27, 0x4d0f, false],
  // F2 checkpoint-02 (SafariZoneSecretHouse.asm): the TypeScript text_asm handler selects these four bodies.
  ["SafariZoneSecretHouseFishingGuruYouHaveWonText", 0x12, 0x6501, true],
  ["_SafariZoneSecretHouseFishingGuruYouHaveWonText", 0x27, 0x499c, false],
  ["SafariZoneSecretHouseFishingGuruReceivedHM03Text", 0x12, 0x6506, true],
  ["_SafariZoneSecretHouseFishingGuruReceivedHM03Text", 0x27, 0x4a3b, false],
  ["SafariZoneSecretHouseFishingGuruHM03ExplanationText", 0x12, 0x650c, true],
  ["_SafariZoneSecretHouseFishingGuruHM03ExplanationText", 0x27, 0x4a4f, false],
  ["SafariZoneSecretHouseFishingGuruHM03NoRoomText", 0x12, 0x6511, true],
  ["_SafariZoneSecretHouseFishingGuruHM03NoRoomText", 0x27, 0x4afa, false],
  // F2 checkpoint-05 (scripts/Route16FlyHouse.asm and text/Route16FlyHouse.asm).
  ["Route16FlyHouseBrunetteGirlText", 0x07, 0x5f35, true],
  ["Route16FlyHouseBrunetteGirlReceivedHM02Text", 0x07, 0x5f3a, true],
  ["Route16FlyHouseBrunetteGirlHM02ExplanationText", 0x07, 0x5f40, true],
  ["Route16FlyHouseBrunetteGirlHM02NoRoomText", 0x07, 0x5f45, true],
  ["Route16FlyHouseFearowText", 0x07, 0x5f5c, true],
  ["_Route16FlyHouseBrunetteGirlText", 0x28, 0x6106, false],
  ["_Route16FlyHouseBrunetteGirlReceivedHM02Text", 0x28, 0x616a, false],
  ["_Route16FlyHouseBrunetteGirlHM02ExplanationText", 0x28, 0x617d, false],
  ["_Route16FlyHouseBrunetteGirlHM02NoRoomText", 0x28, 0x61c2, false],
  ["_Route16FlyHouseFearowText", 0x28, 0x61e4, false],
  // F2 checkpoint-01 (engine/events/hidden_events/safari_game.asm).
  ["TimesUpText", 0x07, 0x63a5, true], ["GameOverText", 0x07, 0x63aa, true],
  ["_TimesUpText", 0x27, 0x6547, false], ["_GameOverText", 0x27, 0x6561, false],
  // F2 checkpoint-03 (scripts/WardensHouse.asm, text/WardensHouse.asm).
  ["WardensHouseWardenText", 0x1d, 0x491b, true],
  ["WardensHouseWardenGibberish1Text", 0x1d, 0x498e, true],
  ["_WardensHouseWardenGibberish1Text", 0x2c, 0x4662, false],
  ["WardensHouseWardenGibberish2Text", 0x1d, 0x4993, true],
  ["_WardensHouseWardenGibberish2Text", 0x2c, 0x46a9, false],
  ["WardensHouseWardenGibberish3Text", 0x1d, 0x4998, true],
  ["_WardensHouseWardenGibberish3Text", 0x2c, 0x46ce, false],
  ["WardensHouseWardenGaveTheGoldTeethText", 0x1d, 0x499d, true],
  ["_WardensHouseWardenGaveTheGoldTeethText", 0x2c, 0x46f0, false],
  ["WardensHouseWardenTeethPoppedInHisTeethText", 0x1d, 0x49a2, true],
  ["_WardensHouseWardenTeethPoppedInHisTeethText", 0x2c, 0x4717, false],
  ["WardensHouseWardenThanksText", 0x1d, 0x49a7, true],
  ["_WardensHouseWardenThanksText", 0x2c, 0x4739, false],
  ["WardensHouseWardenReceivedHM04Text", 0x1d, 0x49ac, true],
  ["_WardensHouseWardenReceivedHM04Text", 0x2c, 0x47c0, false],
  ["WardensHouseWardenHM04ExplanationText", 0x1d, 0x49b2, true],
  ["_WardensHouseWardenHM04ExplanationText", 0x2c, 0x47d4, false],
  ["WardensHouseWardenHM04NoRoomText", 0x1d, 0x49b7, true],
  ["_WardensHouseWardenHM04NoRoomText", 0x2c, 0x4898, false],
  ["WardensHouseDisplayText", 0x1d, 0x49bc, true],
  ["WardensHouseDisplayPhotosAndFossilsText", 0x1d, 0x49cf, true],
  ["_WardensHouseDisplayPhotosAndFossilsText", 0x2c, 0x48b4, false],
  ["WardensHouseDisplayMerchandiseText", 0x1d, 0x49d4, true],
  ["_WardensHouseDisplayMerchandiseText", 0x2c, 0x48ce, false],
  ["_UsedStrengthText", 0x2d, 0x417e, true],
  ["SurfingGotOnText", 0x03, 0x57c1, true],
  ["SurfingNoPlaceToGetOffText", 0x03, 0x57c6, true],
  ["NoSurfingHereText", 0x03, 0x651d, true],
  ["CurrentTooFastText", 0x3d, 0x5b67, true],
  ["CyclingIsFunText", 0x3d, 0x5b6c, true],
  ["_SurfingGotOnText", 0x2d, 0x6b0e, false],
  ["_SurfingNoPlaceToGetOffText", 0x2d, 0x6b1f, false],
  ["_NoSurfingHereText", 0x2d, 0x6e10, false],
  ["_CurrentTooFastText", 0x2d, 0x41ab, false],
  ["_CyclingIsFunText", 0x2d, 0x41ca, false],
  ["_CanMoveBouldersText", 0x2d, 0x4193, true],
  ["BoulderText", 0x00, 0x23e0, true], ["_BoulderText", 0x26, 0x40b1, false],
  // G1 checkpoint-03 (scripts/SilphCo6F.asm through SilphCoElevator.asm).
  ["SilphCo6FSilphWorkerM1Text.TookOverTheBuildingText", 0x06, 0x6354, true],
  ["_SilphCo6FSilphWorkerM1TookOverTheBuildingText", 0x26, 0x6d0b, false],
  ["SilphCo6FSilphWorkerM1Text.BackToWorkText", 0x06, 0x6359, true],
  ["_SilphCo6FSilphWorkerM1BackToWorkText", 0x26, 0x6d39, false],
  ["SilphCo6FSilphWorkerM2Text.HelpMePleaseText", 0x06, 0x636b, true],
  ["_SilphCo6FSilphWorkerMHelpMePleaseText", 0x26, 0x6d59, false],
  ["SilphCo6FSilphWorkerM2Text.WeGotEngagedText", 0x06, 0x6370, true],
  ["_SilphCo6FSilphWorkerMWeGotEngagedText", 0x26, 0x6d7c, false],
  ["SilphCo6FSilphWorkerF1Text.SuchACowardText", 0x06, 0x6382, true],
  ["_SilphCo6FSilphWorkerF1SuchACowardText", 0x26, 0x6d94, false],
  ["SilphCo6FSilphWorkerF1Text.HaveToMarryHimText", 0x06, 0x6387, true],
  ["_SilphCo6FSilphWorkerF1HaveToMarryHimText", 0x26, 0x6db5, false],
  ["SilphCo6FSilphWorkerF2Text.TeamRocketConquerWorldText", 0x06, 0x6399, true],
  ["_SilphCo6FSilphWorkerF2TeamRocketConquerWorldText", 0x26, 0x6de4, false],
  ["SilphCo6FSilphWorkerF2Text.TeamRocketRanText", 0x06, 0x639e, true],
  ["_SilphCo6FSilphWorkerF2TeamRocketRanText", 0x26, 0x6e1b, false],
  ["SilphCo6FSilphWorkerM3Text.TargetedSilphText", 0x06, 0x63b0, true],
  ["_SilphCo6FSilphWorkerM3TargetedSilphText", 0x26, 0x6e3c, false],
  ["SilphCo6FSilphWorkerM3Text.WorkForSilphText", 0x06, 0x63b5, true],
  ["_SilphCo6FSilphWorkerM3WorkForSilphText", 0x26, 0x6e72, false],
  ["SilphCo6FRocket1BattleText", 0x06, 0x63c4, true],
  ["_SilphCo6FRocket1BattleText", 0x26, 0x6e9b, false],
  ["SilphCo6FRocket1EndBattleText", 0x06, 0x63c9, true],
  ["_SilphCo6FRocket1EndBattleText", 0x26, 0x6ebf, false],
  ["SilphCo6FRocket1AfterBattleText", 0x06, 0x63ce, true],
  ["_SilphCo6FRocket1AfterBattleText", 0x26, 0x6ecb, false],
  ["SilphCo6FScientistBattleText", 0x06, 0x63dd, true],
  ["_SilphCo6FScientistBattleText", 0x26, 0x6ef3, false],
  ["SilphCo6FScientistEndBattleText", 0x06, 0x63e2, true],
  ["_SilphCo6FScientistEndBattleText", 0x26, 0x6f39, false],
  ["SilphCo6FScientistAfterBattleText", 0x06, 0x63e7, true],
  ["_SilphCo6FScientistAfterBattleText", 0x26, 0x6f41, false],
  ["SilphCo6FRocket2BattleText", 0x06, 0x63f6, true],
  ["_SilphCo6FRocket2BattleText", 0x26, 0x6f6d, false],
  ["SilphCo6FRocket2EndBattleText", 0x06, 0x63fb, true],
  ["_SilphCo6FRocket2EndBattleText", 0x26, 0x6f8b, false],
  ["SilphCo6FRocket2AfterBattleText", 0x06, 0x6400, true],
  ["_SilphCo6FRocket2AfterBattleText", 0x26, 0x6f99, false],
  ["SilphCo7FSilphWorkerM1Text.HaveThisPokemonText", 0x14, 0x5dfc, true],
  ["_SilphCo7FSilphWorkerM1HaveThisPokemonText", 0x26, 0x6fc5, false],
  ["SilphCo7FSilphWorkerM1Text.LaprasDescriptionText", 0x14, 0x5e01, true],
  ["_SilphCo7FSilphWorkerM1LaprasDescriptionText", 0x26, 0x7033, false],
  ["SilphCo7FSilphWorkerM1Text.IsOurPresidentOkText", 0x14, 0x5e06, true],
  ["_SilphCo7FSilphWorkerM1IsOurPresidentOkText", 0x26, 0x70ef, false],
  ["SilphCo7FSilphWorkerM1Text.SavedText", 0x14, 0x5e0b, true],
  ["_SilphCo7FSilphWorkerM1SavedText", 0x26, 0x712e, false],
  ["SilphCo7FSilphWorkerM2Text.AfterTheMasterBallText", 0x14, 0x5e29, true],
  ["_SilphCo7FSilphWorkerM2AfterTheMasterBallText", 0x26, 0x7149, false],
  ["SilphCo7FSilphWorkerM2Text.CancelledTheMasterBallText", 0x14, 0x5e2e, true],
  ["_SilphCo7FSilphWorkerM2CancelledMasterBallText", 0x26, 0x718b, false],
  ["SilphCo7FSilphWorkerM3Text.ItWouldBeBadText", 0x14, 0x5e4c, true],
  ["_SilphCo7FSilphWorkerM3ItWouldBeBadText", 0x26, 0x71c8, false],
  ["SilphCo7FSilphWorkerM3Text.YouChasedOffTeamRocketText", 0x14, 0x5e51, true],
  ["_SilphCo7FSilphWorkerM3YouChasedOffTeamRocketText", 0x26, 0x7205, false],
  ["SilphCo7FSilphWorkerM4Text.ItsReallyDangerousHereText", 0x14, 0x5e6f, true],
  ["_SilphCo7FSilphWorkerM4ItsReallyDangerousHereText", 0x26, 0x7237, false],
  ["SilphCo7FSilphWorkerM4Text.SafeAtLastText", 0x14, 0x5e74, true],
  ["_SilphCo7FSilphWorkerM4SafeAtLastText", 0x26, 0x7277, false],
  ["SilphCo7FRocket1BattleText", 0x14, 0x5e83, true],
  ["_SilphCo7FRocket1BattleText", 0x26, 0x7294, false],
  ["SilphCo7FRocket1EndBattleText", 0x14, 0x5e88, true],
  ["_SilphCo7FRocket1EndBattleText", 0x26, 0x72b0, false],
  ["SilphCo7FRocket1AfterBattleText", 0x14, 0x5e8d, true],
  ["_SilphCo7FRocket1AfterBattleText", 0x26, 0x72bd, false],
  ["SilphCo7FScientistBattleText", 0x14, 0x5e9c, true],
  ["_SilphCo7FScientistBattleText", 0x26, 0x72ee, false],
  ["SilphCo7FScientistEndBattleText", 0x14, 0x5ea1, true],
  ["_SilphCo7FScientistEndBattleText", 0x26, 0x7319, false],
  ["SilphCo7FScientistAfterBattleText", 0x14, 0x5ea6, true],
  ["_SilphCo7FScientistAfterBattleText", 0x26, 0x7323, false],
  ["SilphCo7FRocket2BattleText", 0x14, 0x5eb5, true],
  ["_SilphCo7FRocket2BattleText", 0x26, 0x7351, false],
  ["SilphCo7FRocket2EndBattleText", 0x14, 0x5eba, true],
  ["_SilphCo7FRocket2EndBattleText", 0x26, 0x7375, false],
  ["SilphCo7FRocket2AfterBattleText", 0x14, 0x5ebf, true],
  ["_SilphCo7FRocket2AfterBattleText", 0x26, 0x738e, false],
  ["SilphCo7FRocket3BattleText", 0x14, 0x5ece, true],
  ["_SilphCo7FRocket3BattleText", 0x26, 0x73c0, false],
  ["SilphCo7FRocket3EndBattleText", 0x14, 0x5ed3, true],
  ["_SilphCo7FRocket3EndBattleText", 0x26, 0x73e5, false],
  ["SilphCo7FRocket3AfterBattleText", 0x14, 0x5ed8, true],
  ["_SilphCo7FRocket3AfterBattleText", 0x26, 0x73f4, false],
  ["SilphCo7FRivalText.Text", 0x14, 0x5ee7, true],
  ["_SilphCo7FRivalText", 0x26, 0x7420, false],
  ["SilphCo7FRivalWaitedHereText", 0x14, 0x5eec, true],
  ["_SilphCo7FRivalWaitedHereText", 0x26, 0x7435, false],
  ["SilphCo7FRivalDefeatedText", 0x14, 0x5ef1, true],
  ["_SilphCo7FRivalDefeatedText", 0x26, 0x74dd, false],
  ["SilphCo7FRivalVictoryText", 0x14, 0x5ef6, true],
  ["_SilphCo7FRivalVictoryText", 0x26, 0x7508, false],
  ["SilphCo7FRivalGoodLuckToYouText", 0x14, 0x5efb, true],
  ["_SilphCo7FRivalGoodLuckToYouText", 0x26, 0x7550, false],
  ["SilphCo8FSilphWorkerMText.SilphIsFinishedText", 0x15, 0x65f0, true],
  ["_SilphCo8FSilphWorkerMSilphIsFinishedText", 0x26, 0x7657, false],
  ["SilphCo8FSilphWorkerMText.ThanksForSavingUsText", 0x15, 0x65f5, true],
  ["_SilphCo8FSilphWorkerMThanksForSavingUsText", 0x26, 0x7679, false],
  ["SilphCo8FRocket1BattleText", 0x15, 0x6618, true],
  ["_SilphCo8FRocket1BattleText", 0x26, 0x7690, false],
  ["SilphCo8FRocket1EndBattleText", 0x15, 0x661d, true],
  ["_SilphCo8FRocket1EndBattleText", 0x26, 0x76ab, false],
  ["SilphCo8FRocket1AfterBattleText", 0x15, 0x6622, true],
  ["_SilphCo8FRocket1AfterBattleText", 0x26, 0x76bd, false],
  ["SilphCo8FScientistBattleText", 0x15, 0x6627, true],
  ["_SilphCo8FScientistBattleText", 0x26, 0x76ea, false],
  ["SilphCo8FScientistEndBattleText", 0x15, 0x662c, true],
  ["_SilphCo8FScientistEndBattleText", 0x26, 0x7706, false],
  ["SilphCo8FScientistAfterBattleText", 0x15, 0x6631, true],
  ["_SilphCo8FScientistAfterBattleText", 0x26, 0x7714, false],
  ["SilphCo8FRocket2BattleText", 0x15, 0x6636, true],
  ["_SilphCo8FRocket2BattleText", 0x26, 0x7744, false],
  ["SilphCo8FRocket2EndBattleText", 0x15, 0x663b, true],
  ["_SilphCo8FRocket2EndBattleText", 0x26, 0x7768, false],
  ["SilphCo8FRocket2AfterBattleText", 0x15, 0x6640, true],
  ["_SilphCo8FRocket2AfterBattleText", 0x26, 0x777c, false],
  ["SilphCo9FNurseText.YouLookTiredText", 0x17, 0x57f0, true],
  ["SilphCo9FNurseYouLookTiredText", 0x26, 0x779e, false],
  ["SilphCo9FNurseText.DontGiveUpText", 0x17, 0x57f5, true],
  ["SilphCo9FNurseDontGiveUpText", 0x26, 0x77cc, false],
  ["SilphCo9FNurseText.ThankYouText", 0x17, 0x57fa, true],
  ["SilphCo9FNurseThankYouText", 0x26, 0x77db, false],
  ["SilphCo9FRocket1BattleText", 0x17, 0x581d, true],
  ["_SilphCo9FRocket1BattleText", 0x26, 0x77ef, false],
  ["SilphCo9FRocket1EndBattleText", 0x17, 0x5822, true],
  ["_SilphCo9FRocket1EndBattleText", 0x26, 0x7812, false],
  ["SilphCo9FRocket1AfterBattleText", 0x17, 0x5827, true],
  ["_SilphCo9FRocket1AfterBattleText", 0x26, 0x781b, false],
  ["SilphCo9FScientistBattleText", 0x17, 0x582c, true],
  ["_SilphCo9FScientistBattleText", 0x26, 0x7849, false],
  ["SilphCo9FScientistEndBattleText", 0x17, 0x5831, true],
  ["_SilphCo9FScientistEndBattleText", 0x26, 0x7877, false],
  ["SilphCo9FScientistAfterBattleText", 0x17, 0x5836, true],
  ["_SilphCo9FScientistAfterBattleText", 0x26, 0x7889, false],
  ["SilphCo9FRocket2BattleText", 0x17, 0x583b, true],
  ["_SilphCo9FRocket2BattleText", 0x26, 0x78c6, false],
  ["SilphCo9FRocket2EndBattleText", 0x17, 0x5840, true],
  ["_SilphCo9FRocket2EndBattleText", 0x26, 0x78ea, false],
  ["SilphCo9FRocket2AfterBattleText", 0x17, 0x5845, true],
  ["_SilphCo9FRocket2AfterBattleText", 0x26, 0x7903, false],
  ["SilphCo10FSilphWorkerFText.ImScaredText", 0x16, 0x616e, true],
  ["_SilphCo10FSilphWorkerFImScaredText", 0x26, 0x7920, false],
  ["SilphCo10FSilphWorkerFText.QuietAboutMyCryingText", 0x16, 0x6173, true],
  ["_SilphCo10FSilphWorkerFQuietAboutMyCryingText", 0x26, 0x7934, false],
  ["SilphCo10FRocketBattleText", 0x16, 0x6178, true],
  ["_SilphCo10FRocketBattleText", 0x26, 0x7958, false],
  ["SilphCo10FRocketEndBattleText", 0x16, 0x617d, true],
  ["_SilphCo10FRocketEndBattleText", 0x26, 0x7988, false],
  ["SilphCo10FRocketAfterBattleText", 0x16, 0x6182, true],
  ["_SilphCo10FRocketAfterBattleText", 0x26, 0x7995, false],
  ["SilphCo10FScientistBattleText", 0x16, 0x6187, true],
  ["_SilphCo10FScientistBattleText", 0x26, 0x79c8, false],
  ["SilphCo10FScientistEndBattleText", 0x16, 0x618c, true],
  ["_SilphCo10FScientistEndBattleText", 0x26, 0x79e5, false],
  ["SilphCo10FScientistAfterBattleText", 0x16, 0x6191, true],
  ["_SilphCo10FScientistAfterBattleText", 0x26, 0x79f9, false],
  // G1 checkpoint-04 (scripts/SilphCo11F.asm and text/SilphCo11F.asm).
  ["SilphCo11FJessieJamesText", 0x18, 0x6497, true], ["_SilphCoJessieJamesText1", 0x26, 0x7a2e, false],
  ["SilphCoJessieJamesText2", 0x18, 0x64bd, true], ["_SilphCoJessieJamesText2", 0x26, 0x7a4b, false],
  ["SilphCoJessieJamesText3", 0x18, 0x64c2, true], ["_SilphCoJessieJamesText3", 0x26, 0x7a82, false],
  ["SilphCoJessieJamesText4", 0x18, 0x64c7, true], ["_SilphCoJessieJamesText4", 0x26, 0x7a92, false],
  ["SilphCo11FSilphPresidentText.Text", 0x18, 0x6509, true], ["_SilphCo11FSilphPresidentText", 0x27, 0x4000, false],
  ["SilphCo11FSilphPresidentText.ReceivedMasterBallText", 0x18, 0x650e, true], ["_SilphCo11FSilphPresidentReceivedMasterBallText", 0x27, 0x40c8, false],
  ["SilphCo11FSilphPresidentText.MasterBallDescriptionText", 0x18, 0x6514, true], ["_SilphCo11FSilphPresidentMasterBallDescriptionText", 0x27, 0x40d9, false],
  ["SilphCo11FSilphPresidentText.NoRoomText", 0x18, 0x6519, true], ["_SilphCo11FSilphPresidentNoRoomText", 0x27, 0x4178, false],
  ["SilphCo11FBeautyText", 0x18, 0x651e, true], ["_SilphCo11FBeautyText", 0x27, 0x4194, false],
  ["SilphCo11FGiovanniText", 0x18, 0x6523, true], ["_SilphCo11FGiovanniText", 0x27, 0x41da, false],
  ["SilphCo11FGiovanniILostAgainText", 0x18, 0x6528, true], ["_SilphCo11FGiovanniILostAgainText", 0x27, 0x427f, false],
  ["SilphCo11FGiovanniYouRuinedOurPlansText", 0x18, 0x652d, true], ["_SilphCo11FGiovanniYouRuinedOurPlansText", 0x27, 0x4297, false],
  ["SilphCo11FRocketBattleText", 0x18, 0x653c, true], ["_SilphCo11FRocket2BattleText", 0x27, 0x433c, false],
  ["SilphCo11FRocketEndBattleText", 0x18, 0x6541, true], ["_SilphCo11FRocket2EndBattleText", 0x27, 0x436c, false],
  ["SilphCo11FRocketAfterBattleText", 0x18, 0x6546, true], ["_SilphCo11FRocket2AfterBattleText", 0x27, 0x437f, false],
  // H1 checkpoint-01: all trainer header texts, route signs and the house texts that this checkpoint prints.
  ["Route20Swimmer1BattleText", 0x14, 0x4e17, true], ["_Route20Swimmer1BattleText", 0x29, 0x62a3, false],
  ["Route20Swimmer1EndBattleText", 0x14, 0x4e1c, true], ["_Route20Swimmer1EndBattleText", 0x29, 0x62bf, false],
  ["Route20Swimmer1AfterBattleText", 0x14, 0x4e21, true], ["_Route20Swimmer1AfterBattleText", 0x29, 0x62c8, false],
  ["Route20Swimmer2BattleText", 0x14, 0x4e26, true], ["_Route20Swimmer2BattleText", 0x29, 0x62e6, false],
  ["Route20Swimmer2EndBattleText", 0x14, 0x4e2b, true], ["_Route20Swimmer2EndBattleText", 0x29, 0x6303, false],
  ["Route20Swimmer2AfterBattleText", 0x14, 0x4e30, true], ["_Route20Swimmer2AfterBattleText", 0x29, 0x630d, false],
  ["Route20Swimmer3BattleText", 0x14, 0x4e35, true], ["_Route20Swimmer3BattleText", 0x29, 0x633b, false],
  ["Route20Swimmer3EndBattleText", 0x14, 0x4e3a, true], ["_Route20Swimmer3EndBattleText", 0x29, 0x635d, false],
  ["Route20Swimmer3AfterBattleText", 0x14, 0x4e3f, true], ["_Route20Swimmer3AfterBattleText", 0x29, 0x6365, false],
  ["Route20Swimmer4BattleText", 0x14, 0x4e44, true], ["_Route20Swimmer4BattleText", 0x29, 0x637d, false],
  ["Route20Swimmer4EndBattleText", 0x14, 0x4e49, true], ["_Route20Swimmer4EndBattleText", 0x29, 0x6397, false],
  ["Route20Swimmer4AfterBattleText", 0x14, 0x4e4e, true], ["_Route20Swimmer4AfterBattleText", 0x29, 0x63a9, false],
  ["Route20Swimmer5BattleText", 0x14, 0x4e53, true], ["_Route20Swimmer5BattleText", 0x29, 0x63c9, false],
  ["Route20Swimmer5EndBattleText", 0x14, 0x4e58, true], ["_Route20Swimmer5EndBattleText", 0x29, 0x63e6, false],
  ["Route20Swimmer5AfterBattleText", 0x14, 0x4e5d, true], ["_Route20Swimmer5AfterBattleText", 0x29, 0x63ee, false],
  ["Route20Swimmer6BattleText", 0x14, 0x4e62, true], ["_Route20Swimmer6BattleText", 0x29, 0x641b, false],
  ["Route20Swimmer6EndBattleText", 0x14, 0x4e67, true], ["_Route20Swimmer6EndBattleText", 0x29, 0x6446, false],
  ["Route20Swimmer6AfterBattleText", 0x14, 0x4e6c, true], ["_Route20Swimmer6AfterBattleText", 0x29, 0x6458, false],
  ["Route20CooltrainerMBattleText", 0x14, 0x4e71, true], ["_Route20CooltrainerMBattleText", 0x29, 0x6477, false],
  ["Route20CooltrainerMEndBattleText", 0x14, 0x4e76, true], ["_Route20CooltrainerMEndBattleText", 0x29, 0x6492, false],
  ["Route20CooltrainerMAfterBattleText", 0x14, 0x4e7b, true], ["_Route20CooltrainerMAfterBattleText", 0x29, 0x649a, false],
  ["Route20Swimmer7BattleText", 0x14, 0x4e80, true], ["_Route20Swimmer7BattleText", 0x29, 0x64b6, false],
  ["Route20Swimmer7EndBattleText", 0x14, 0x4e85, true], ["_Route20Swimmer7EndBattleText", 0x29, 0x64d9, false],
  ["Route20Swimmer7AfterBattleText", 0x14, 0x4e8a, true], ["_Route20Swimmer7AfterBattleText", 0x29, 0x64f0, false],
  ["Route20Swimmer8BattleText", 0x14, 0x4e8f, true], ["_Route20Swimmer8BattleText", 0x29, 0x651d, false],
  ["Route20Swimmer8EndBattleText", 0x14, 0x4e94, true], ["_Route20Swimmer8EndBattleText", 0x29, 0x6540, false],
  ["Route20Swimmer8AfterBattleText", 0x14, 0x4e99, true], ["_Route20Swimmer8AfterBattleText", 0x29, 0x6555, false],
  ["Route20Swimmer9BattleText", 0x14, 0x4e9e, true], ["_Route20Swimmer9BattleText", 0x29, 0x658d, false],
  ["Route20Swimmer9EndBattleText", 0x14, 0x4ea3, true], ["_Route20Swimmer9EndBattleText", 0x29, 0x65b9, false],
  ["Route20Swimmer9AfterBattleText", 0x14, 0x4ea8, true], ["_Route20Swimmer9AfterBattleText", 0x29, 0x65c0, false],
  // H1 checkpoint-02a: ARTICUNO's text and the two B4F signs (scripts/SeafoamIslandsB4F.asm).
  ["SeafoamIslandsB4FArticunoBattleText", 0x11, 0x6b14, true], ["_SeafoamIslandsB4FArticunoBattleText", 0x27, 0x5e12, false],
  ["SeafoamIslandsB4FBouldersSignText", 0x11, 0x6b24, true], ["_SeafoamIslandsB4FBouldersSignText", 0x27, 0x5e1b, false],
  ["SeafoamIslandsB4FDangerSignText", 0x11, 0x6b29, true], ["_SeafoamIslandsB4FDangerSignText", 0x27, 0x5e45, false],
  ["Route20SeafoamIslandsSignText", 0x14, 0x4ead, true], ["_Route20SeafoamIslandsSignText", 0x29, 0x65e1, false],
  ["Route19CooltrainerM1BattleText", 0x15, 0x5e40, true], ["_Route19CooltrainerM1BattleText", 0x29, 0x5f25, false],
  ["Route19CooltrainerM1EndBattleText", 0x15, 0x5e45, true], ["_Route19CooltrainerM1EndBattleText", 0x29, 0x5f46, false],
  ["Route19CooltrainerM1AfterBattleText", 0x15, 0x5e4a, true], ["_Route19CooltrainerM1AfterBattleText", 0x29, 0x5f56, false],
  ["Route19CooltrainerM2BattleText", 0x15, 0x5e4f, true], ["_Route19CooltrainerM2BattleText", 0x29, 0x5f79, false],
  ["Route19CooltrainerM2EndBattleText", 0x15, 0x5e54, true], ["_Route19CooltrainerM2EndBattleText", 0x29, 0x5f9b, false],
  ["Route19CooltrainerM2AfterBattleText", 0x15, 0x5e59, true], ["_Route19CooltrainerM2AfterBattleText", 0x29, 0x5faf, false],
  ["Route19Swimmer1BattleText", 0x15, 0x5e5e, true], ["_Route19Swimmer1BattleText", 0x29, 0x5fc9, false],
  ["Route19Swimmer1EndBattleText", 0x15, 0x5e63, true], ["_Route19Swimmer1EndBattleText", 0x29, 0x5feb, false],
  ["Route19Swimmer1AfterBattleText", 0x15, 0x5e68, true], ["_Route19Swimmer1AfterBattleText", 0x29, 0x5ff8, false],
  ["Route19Swimmer2BattleText", 0x15, 0x5e6d, true], ["_Route19Swimmer2BattleText", 0x29, 0x6016, false],
  ["Route19Swimmer2EndBattleText", 0x15, 0x5e72, true], ["_Route19Swimmer2EndBattleText", 0x29, 0x6031, false],
  ["Route19Swimmer2AfterBattleText", 0x15, 0x5e77, true], ["_Route19Swimmer2AfterBattleText", 0x29, 0x6038, false],
  ["Route19Swimmer3BattleText", 0x15, 0x5e7c, true], ["_Route19Swimmer3BattleText", 0x29, 0x6054, false],
  ["Route19Swimmer3EndBattleText", 0x15, 0x5e81, true], ["_Route19Swimmer3EndBattleText", 0x29, 0x6082, false],
  ["Route19Swimmer3AfterBattleText", 0x15, 0x5e86, true], ["_Route19Swimmer3AfterBattleText", 0x29, 0x6089, false],
  ["Route19Swimmer4BattleText", 0x15, 0x5e8b, true], ["_Route19Swimmer4BattleText", 0x29, 0x60a9, false],
  ["Route19Swimmer4EndBattleText", 0x15, 0x5e90, true], ["_Route19Swimmer4EndBattleText", 0x29, 0x60c7, false],
  ["Route19Swimmer4AfterBattleText", 0x15, 0x5e95, true], ["_Route19Swimmer4AfterBattleText", 0x29, 0x60d8, false],
  ["Route19Swimmer5BattleText", 0x15, 0x5e9a, true], ["_Route19Swimmer5BattleText", 0x29, 0x60fa, false],
  ["Route19Swimmer5EndBattleText", 0x15, 0x5e9f, true], ["_Route19Swimmer5EndBattleText", 0x29, 0x612e, false],
  ["Route19Swimmer5AfterBattleText", 0x15, 0x5ea4, true], ["_Route19Swimmer5AfterBattleText", 0x29, 0x613b, false],
  ["Route19Swimmer6BattleText", 0x15, 0x5ea9, true], ["_Route19Swimmer6BattleText", 0x29, 0x616b, false],
  ["Route19Swimmer6EndBattleText", 0x15, 0x5eae, true], ["_Route19Swimmer6EndBattleText", 0x29, 0x618d, false],
  ["Route19Swimmer6AfterBattleText", 0x15, 0x5eb3, true], ["_Route19Swimmer6AfterBattleText", 0x29, 0x6197, false],
  ["Route19Swimmer7BattleText", 0x15, 0x5eb8, true], ["_Route19Swimmer7BattleText", 0x29, 0x61c9, false],
  ["Route19Swimmer7EndBattleText", 0x15, 0x5ebd, true], ["_Route19Swimmer7EndBattleText", 0x29, 0x61e8, false],
  ["Route19Swimmer7AfterBattleText", 0x15, 0x5ec2, true], ["_Route19Swimmer7AfterBattleText", 0x29, 0x61f9, false],
  ["Route19Swimmer8BattleText", 0x15, 0x5ec7, true], ["_Route19Swimmer8BattleText", 0x29, 0x6217, false],
  ["Route19Swimmer8EndBattleText", 0x15, 0x5ecc, true], ["_Route19Swimmer8EndBattleText", 0x29, 0x6233, false],
  ["Route19Swimmer8AfterBattleText", 0x15, 0x5ed1, true], ["_Route19Swimmer8AfterBattleText", 0x29, 0x6244, false],
  ["Route19SignText", 0x15, 0x5ed6, true], ["_Route19SignText", 0x29, 0x6276, false],
  ["SummerBeachHouseSurfinDudeText.SurfinDudeText4", 0x3c, 0x6283, true], ["_SummerBeachHouseSurfinDudeText4", 0x28, 0x636a, false],
  ["SummerBeachHousePikachuText.SummerBeachHousePikachuText", 0x3c, 0x629a, true], ["_SummerBeachHousePikachuText", 0x28, 0x638e, false],
  ["SummerBeachHousePoster1Text.SummerBeachHousePoster1Text2", 0x3c, 0x62b8, true], ["_SummerBeachHousePoster1Text2", 0x28, 0x63eb, false],
  ["SummerBeachHousePoster2Text.SummerBeachHousePoster2Text2", 0x3c, 0x62d6, true], ["_SummerBeachHousePoster2Text2", 0x28, 0x645a, false],
  ["SummerBeachHousePoster3Text.SummerBeachHousePoster3Text2", 0x3c, 0x62f4, true], ["_SummerBeachHousePoster3Text2", 0x28, 0x64b4, false],
  ["SummerBeachHousePrinterText.SummerBeachHousePrinterText1", 0x3c, 0x6372, true], ["_SummerBeachHousePrinterText1", 0x28, 0x64d4, false],
  // H2 checkpoint-04 (scripts/CinnabarGym*.asm, engine/events/hidden_events/cinnabar_gym_quiz.asm).
  ["CinnabarGymQuizIntroText", 0x07, 0x6406, true], ["_CinnabarGymQuizIntroText", 0x27, 0x6636, false],
  ["CinnabarGymQuizShortIntroText", 0x07, 0x640b, true], ["_CinnabarGymQuizShortIntroText", 0x27, 0x6700, false],
  ["CinnabarQuizQuestionsText1", 0x07, 0x641c, true], ["_CinnabarQuizQuestionsText1", 0x27, 0x671e, false],
  ["CinnabarQuizQuestionsText2", 0x07, 0x6421, true], ["_CinnabarQuizQuestionsText2", 0x27, 0x6741, false],
  ["CinnabarQuizQuestionsText3", 0x07, 0x6426, true], ["_CinnabarQuizQuestionsText3", 0x27, 0x676c, false],
  ["CinnabarQuizQuestionsText4", 0x07, 0x642b, true], ["_CinnabarQuizQuestionsText4", 0x27, 0x6786, false],
  ["CinnabarQuizQuestionsText5", 0x07, 0x6430, true], ["_CinnabarQuizQuestionsText5", 0x27, 0x67c6, false],
  ["CinnabarQuizQuestionsText6", 0x07, 0x6435, true], ["_CinnabarQuizQuestionsText6", 0x27, 0x67fa, false],
  ["CinnabarGymQuizCorrectText", 0x07, 0x6490, true], ["_CinnabarGymQuizCorrectText", 0x27, 0x6815, false],
  ["CinnabarGymQuizIncorrectText", 0x07, 0x64b2, true], ["_CinnabarGymQuizIncorrectText", 0x27, 0x6840, false],
  ["CinnabarGymBlaineText.PreBattleText", 0x1d, 0x5120, true], ["_CinnabarGymBlainePreBattleText", 0x2c, 0x5628, false],
  ["CinnabarGymBlaineText.ReceivedVolcanoBadgeText", 0x1d, 0x5125, true], ["_CinnabarGymBlaineReceivedVolcanoBadgeText", 0x2c, 0x56ab, false],
  ["CinnabarGymBlaineText.PostBattleAdviceText", 0x1d, 0x512c, true], ["_CinnabarGymBlainePostBattleAdviceText", 0x2c, 0x56e1, false],
  ["CinnabarGymBlaineVolcanoBadgeInfoText", 0x1d, 0x5131, true], ["_CinnabarGymBlaineVolcanoBadgeInfoText", 0x2c, 0x572a, false],
  ["CinnabarGymBlaineReceivedTM38Text", 0x1d, 0x5136, true], ["_CinnabarGymBlaineReceivedTM38Text", 0x2c, 0x578c, false],
  ["CinnabarGymBlaineTM38NoRoomText", 0x1d, 0x5140, true], ["_CinnabarGymBlaineTM38NoRoomText", 0x2c, 0x5802, false],
  ["CinnabarGymSuperNerd1.BattleText", 0x1d, 0x516b, true], ["_CinnabarGymSuperNerd1BattleText", 0x2c, 0x581a, false],
  ["CinnabarGymSuperNerd1.EndBattleText", 0x1d, 0x5170, true], ["_CinnabarGymSuperNerd1EndBattleText", 0x2c, 0x5849, false],
  ["CinnabarGymSuperNerd1.AfterBattleText", 0x1d, 0x5175, true], ["_CinnabarGymSuperNerd1AfterBattleText", 0x2c, 0x585e, false],
  ["CinnabarGymSuperNerd2.BattleText", 0x1d, 0x51b1, true], ["_CinnabarGymSuperNerd2BattleText", 0x2c, 0x58a4, false],
  ["CinnabarGymSuperNerd2.EndBattleText", 0x1d, 0x51b6, true], ["_CinnabarGymSuperNerd2EndBattleText", 0x2c, 0x58d8, false],
  ["CinnabarGymSuperNerd2.AfterBattleText", 0x1d, 0x51bb, true], ["_CinnabarGymSuperNerd2AfterBattleText", 0x2c, 0x58e6, false],
  ["CinnabarGymSuperNerd3.BattleText", 0x1d, 0x51f7, true], ["_CinnabarGymSuperNerd3BattleText", 0x2c, 0x5910, false],
  ["CinnabarGymSuperNerd3.EndBattleText", 0x1d, 0x51fc, true], ["_CinnabarGymSuperNerd3EndBattleText", 0x2c, 0x593c, false],
  ["CinnabarGymSuperNerd3.AfterBattleText", 0x1d, 0x5201, true], ["_CinnabarGymSuperNerd3AfterBattleText", 0x2c, 0x594f, false],
  ["CinnabarGymSuperNerd4.BattleText", 0x1d, 0x523d, true], ["_CinnabarGymSuperNerd4BattleText", 0x2c, 0x5979, false],
  ["CinnabarGymSuperNerd4.EndBattleText", 0x1d, 0x5242, true], ["_CinnabarGymSuperNerd4EndBattleText", 0x2c, 0x5997, false],
  ["CinnabarGymSuperNerd4.AfterBattleText", 0x1d, 0x5247, true], ["_CinnabarGymSuperNerd4AfterBattleText", 0x2c, 0x59ab, false],
  ["CinnabarGymSuperNerd5.BattleText", 0x1d, 0x5283, true], ["_CinnabarGymSuperNerd5BattleText", 0x2c, 0x59d8, false],
  ["CinnabarGymSuperNerd5.EndBattleText", 0x1d, 0x5288, true], ["_CinnabarGymSuperNerd5EndBattleText", 0x2c, 0x59fd, false],
  ["CinnabarGymSuperNerd5.AfterBattleText", 0x1d, 0x528d, true], ["_CinnabarGymSuperNerd5AfterBattleText", 0x2c, 0x5a02, false],
  ["CinnabarGymSuperNerd6.BattleText", 0x1d, 0x52c9, true], ["_CinnabarGymSuperNerd6BattleText", 0x2c, 0x5a74, false],
  ["CinnabarGymSuperNerd6.EndBattleText", 0x1d, 0x52ce, true], ["_CinnabarGymSuperNerd6EndBattleText", 0x2c, 0x5aa5, false],
  ["CinnabarGymSuperNerd6.AfterBattleText", 0x1d, 0x52d3, true], ["_CinnabarGymSuperNerd6AfterBattleText", 0x2c, 0x5ab6, false],
  ["CinnabarGymSuperNerd7.BattleText", 0x1d, 0x530f, true], ["_CinnabarGymSuperNerd7BattleText", 0x2c, 0x5ae4, false],
  ["CinnabarGymSuperNerd7.EndBattleText", 0x1d, 0x5314, true], ["_CinnabarGymSuperNerd7EndBattleText", 0x2c, 0x5aff, false],
  ["CinnabarGymSuperNerd7.AfterBattleText", 0x1d, 0x5319, true], ["_CinnabarGymSuperNerd7AfterBattleText", 0x2c, 0x5b11, false],
  ["CinnabarGymPrintGymGuideText.ChampInMakingText", 0x3c, 0x6146, true], ["_CinnabarGymGymGuideChampInMakingText", 0x2c, 0x5b3e, false],
  ["CinnabarGymPrintGymGuideText.BeatBlaineText", 0x3c, 0x614b, true], ["_CinnabarGymGymGuideBeatBlaineText", 0x2c, 0x5bbd, false],
  ["CinnabarGymText_1", 0x3c, 0x6169, true], ["_CinnabarGymText_1", 0x2c, 0x5bdb, false],
  ["CinnabarGymText_2", 0x3c, 0x616e, true], ["_CinnabarGymText_2", 0x2c, 0x5c66, false],
  ["CinnabarGymText_3", 0x3c, 0x6173, true], ["_CinnabarGymText_3", 0x2c, 0x5c7c, false],
  ["CinnabarGymText_4", 0x3c, 0x6178, true], ["_CinnabarGymText_4", 0x2c, 0x5c8f, false],
  ["CinnabarGymText_5", 0x3c, 0x617d, true], ["_CinnabarGymText_5", 0x2c, 0x5ca8, false],
  ["CinnabarGymText_6", 0x3c, 0x6182, true], ["_CinnabarGymText_6", 0x2c, 0x5cc5, false],
  ["_CinnabarGymBlaineTM38ExplanationText", 0x2c, 0x57a0, false],
  // I1 checkpoint-01 (scripts/ViridianGym.asm; generated from origin/symbols).
  ["ViridianGymGiovanniText.PreBattleText", 0x1d, 0x430b, true], ["_ViridianGymGiovanniPreBattleText", 0x2a, 0x5960, false],
  ["ViridianGymGiovanniText.ReceivedEarthBadgeText", 0x1d, 0x4310, true], ["_ViridianGymGiovanniReceivedEarthBadgeText", 0x2a, 0x5a2c, false],
  ["ViridianGymGiovanniText.PostBattleAdviceText", 0x1d, 0x4316, true], ["_ViridianGymGiovanniPostBattleAdviceText", 0x2a, 0x5a82, false],
  ["ViridianGymGiovanniEarthBadgeInfoText", 0x1d, 0x431c, true], ["_ViridianGymGiovanniEarthBadgeInfoText", 0x2a, 0x5b22, false],
  ["ViridianGymGiovanniReceivedTM27Text", 0x1d, 0x4321, true], ["_ViridianGymGiovanniReceivedTM27Text", 0x2a, 0x5bd8, false],
  ["ViridianGymGiovanniTM27ExplanationText", 0x1d, 0x4326, true], ["_ViridianGymGiovanniTM27ExplanationText", 0x2a, 0x5beb, false],
  ["ViridianGymGiovanniTM27NoRoomText", 0x1d, 0x432b, true], ["_ViridianGymGiovanniTM27NoRoomText", 0x2a, 0x5c5a, false],
  ["ViridianGymCooltrainerM1BattleText", 0x1d, 0x433a, true], ["_ViridianGymCooltrainerM1BattleText", 0x2a, 0x5c7b, false],
  ["ViridianGymCooltrainerM1EndBattleText", 0x1d, 0x433f, true], ["_ViridianGymCooltrainerM1EndBattleText", 0x2a, 0x5caa, false],
  ["ViridianGymCooltrainerM1AfterBattleText", 0x1d, 0x4344, true], ["_ViridianGymCooltrainerM1AfterBattleText", 0x2a, 0x5cbd, false],
  ["ViridianGymHiker1BattleText", 0x1d, 0x4353, true], ["_ViridianGymHiker1BattleText", 0x2a, 0x5ced, false],
  ["ViridianGymHiker1EndBattleText", 0x1d, 0x4358, true], ["_ViridianGymHiker1EndBattleText", 0x2a, 0x5d16, false],
  ["ViridianGymHiker1AfterBattleText", 0x1d, 0x435d, true], ["_ViridianGymHiker1AfterBattleText", 0x2a, 0x5d1e, false],
  ["ViridianGymRocker1BattleText", 0x1d, 0x436c, true], ["_ViridianGymRocker1BattleText", 0x2a, 0x5d34, false],
  ["ViridianGymRocker1EndBattleText", 0x1d, 0x4371, true], ["_ViridianGymRocker1EndBattleText", 0x2a, 0x5d63, false],
  ["ViridianGymRocker1AfterBattleText", 0x1d, 0x4376, true], ["_ViridianGymRocker1AfterBattleText", 0x2a, 0x5d80, false],
  ["ViridianGymHiker2BattleText", 0x1d, 0x4385, true], ["_ViridianGymHiker2BattleText", 0x2a, 0x5dad, false],
  ["ViridianGymHiker2EndBattleText", 0x1d, 0x438a, true], ["_ViridianGymHiker2EndBattleText", 0x2a, 0x5ddb, false],
  ["ViridianGymHiker2AfterBattleText", 0x1d, 0x438f, true], ["_ViridianGymHiker2AfterBattleText", 0x2a, 0x5de3, false],
  ["ViridianGymCooltrainerM2BattleText", 0x1d, 0x439e, true], ["_ViridianGymCooltrainerM2BattleText", 0x2a, 0x5e0e, false],
  ["ViridianGymCooltrainerM2EndBattleText", 0x1d, 0x43a3, true], ["_ViridianGymCooltrainerM2EndBattleText", 0x2a, 0x5e32, false],
  ["ViridianGymCooltrainerM2AfterBattleText", 0x1d, 0x43a8, true], ["_ViridianGymCooltrainerM2AfterBattleText", 0x2a, 0x5e43, false],
  ["ViridianGymHiker3BattleText", 0x1d, 0x43b7, true], ["_ViridianGymHiker3BattleText", 0x2a, 0x5e5e, false],
  ["ViridianGymHiker3EndBattleText", 0x1d, 0x43bc, true], ["_ViridianGymHiker3EndBattleText", 0x2a, 0x5e8c, false],
  ["ViridianGymHiker3AfterBattleText", 0x1d, 0x43c1, true], ["_ViridianGymHiker3AfterBattleText", 0x2a, 0x5e93, false],
  ["ViridianGymRocker2BattleText", 0x1d, 0x43d0, true], ["_ViridianGymRocker2BattleText", 0x2a, 0x5eb6, false],
  ["ViridianGymRocker2EndBattleText", 0x1d, 0x43d5, true], ["_ViridianGymRocker2EndBattleText", 0x2a, 0x5ee5, false],
  ["ViridianGymRocker2AfterBattleText", 0x1d, 0x43da, true], ["_ViridianGymRocker2AfterBattleText", 0x2a, 0x5ef7, false],
  ["ViridianGymCooltrainerM3BattleText", 0x1d, 0x43e9, true], ["_ViridianGymCooltrainerM3BattleText", 0x2a, 0x5f13, false],
  ["ViridianGymCooltrainerM3EndBattleText", 0x1d, 0x43ee, true], ["_ViridianGymCooltrainerM3EndBattleText", 0x2a, 0x5f59, false],
  ["ViridianGymCooltrainerM3AfterBattleText", 0x1d, 0x43f3, true], ["_ViridianGymCooltrainerM3AfterBattleText", 0x2a, 0x5f68, false],
  ["ViridianGymGuidePreBattleText", 0x1d, 0x4411, true], ["_ViridianGymGuidePreBattleText", 0x2a, 0x5fa8, false],
  ["ViridianGymGuidePostBattleText", 0x1d, 0x4416, true], ["_ViridianGymGuidePostBattleText", 0x2a, 0x6052, false],
  // I1 checkpoint-03 (scripts/Route22Gate.asm, Route23.asm, engine/events/hidden_events/indigo_plateau_hq.asm).
  ["Route22GateGuardNoBoulderbadgeText", 0x07, 0x6014, true], ["_Route22GateGuardNoBoulderbadgeText", 0x28, 0x65AE, false],
  ["Route22GateGuardICantLetYouPassText", 0x07, 0x6025, true], ["_Route22GateGuardICantLetYouPassText", 0x28, 0x6605, false],
  ["Route22GateGuardGoRightAheadText", 0x07, 0x602A, true], ["_Route22GateGuardGoRightAheadText", 0x28, 0x6631, false],
  ["Route23YouDontHaveTheBadgeYetText", 0x14, 0x5347, true], ["_Route23YouDontHaveTheBadgeYetText", 0x29, 0x6C59, false],
  ["Route23OhThatIsTheBadgeText", 0x14, 0x5357, true], ["_Route23OhThatIsTheBadgeText", 0x29, 0x6CD1, false],
  ["_Route23GoRightAheadText", 0x29, 0x6D18, false],
  ["Route23VictoryRoadGateSignText", 0x14, 0x5361, true], ["_Route23VictoryRoadGateSignText", 0x29, 0x6D3B, false],
  ["IndigoPlateauHQText", 0x14, 0x699D, true], ["_IndigoPlateauHQText", 0x27, 0x6DB9, false],
  // I1 checkpoint-04a (scripts/VictoryRoad1F.asm, 2F.asm, 3F.asm; text/VictoryRoad*.asm): the 34 trainer texts.
  ["VictoryRoad3FCooltrainerM1BattleText", 0x11, 0x4B31, true], ["_VictoryRoad3FCooltrainerM1BattleText", 0x26, 0x5E9A, false],
  ["VictoryRoad3FCooltrainerM1EndBattleText", 0x11, 0x4B36, true], ["_VictoryRoad3FCooltrainerM1EndBattleText", 0x26, 0x5EBE, false],
  ["VictoryRoad3FCooltrainerM1AfterBattleText", 0x11, 0x4B3B, true], ["_VictoryRoad3FCooltrainerM1AfterBattleText", 0x26, 0x5ED5, false],
  ["VictoryRoad3FCooltrainerF1BattleText", 0x11, 0x4B40, true], ["_VictoryRoad3FCooltrainerF1BattleText", 0x26, 0x5EF8, false],
  ["VictoryRoad3FCooltrainerF1EndBattleText", 0x11, 0x4B45, true], ["_VictoryRoad3FCooltrainerF1EndBattleText", 0x26, 0x5F1D, false],
  ["VictoryRoad3FCooltrainerF1AfterBattleText", 0x11, 0x4B4A, true], ["_VictoryRoad3FCooltrainerF1AfterBattleText", 0x26, 0x5F2A, false],
  ["VictoryRoad3FCooltrainerM2BattleText", 0x11, 0x4B4F, true], ["_VictoryRoad3FCooltrainerM2BattleText", 0x26, 0x5F4E, false],
  ["VictoryRoad3FCooltrainerM2EndBattleText", 0x11, 0x4B54, true], ["_VictoryRoad3FCooltrainerM2EndBattleText", 0x26, 0x5F6E, false],
  ["VictoryRoad3FCooltrainerM2AfterBattleText", 0x11, 0x4B59, true], ["_VictoryRoad3FCooltrainerM2AfterBattleText", 0x26, 0x5F82, false],
  ["VictoryRoad3FCooltrainerF2BattleText", 0x11, 0x4B5E, true], ["_VictoryRoad3FCooltrainerF2BattleText", 0x26, 0x5FC0, false],
  ["VictoryRoad3FCooltrainerF2EndBattleText", 0x11, 0x4B63, true], ["_VictoryRoad3FCooltrainerF2EndBattleText", 0x26, 0x5FEB, false],
  ["VictoryRoad3FCooltrainerF2AfterBattleText", 0x11, 0x4B68, true], ["_VictoryRoad3FCooltrainerF2AfterBattleText", 0x26, 0x5FFB, false],
  ["VictoryRoad2FMoltresBattleText", 0x14, 0x58FC, true], ["_VictoryRoad2FMoltresBattleText", 0x28, 0x6661, false],
  ["VictoryRoad2FHikerBattleText", 0x14, 0x590C, true], ["_VictoryRoad2FHikerBattleText", 0x28, 0x666A, false],
  ["VictoryRoad2FHikerEndBattleText", 0x14, 0x5911, true], ["_VictoryRoad2FHikerEndBattleText", 0x28, 0x6698, false],
  ["VictoryRoad2FHikerAfterBattleText", 0x14, 0x5916, true], ["_VictoryRoad2FHikerAfterBattleText", 0x28, 0x66A0, false],
  ["VictoryRoad2FSuperNerd1BattleText", 0x14, 0x591B, true], ["_VictoryRoad2FSuperNerd1BattleText", 0x28, 0x66D4, false],
  ["VictoryRoad2FSuperNerd1EndBattleText", 0x14, 0x5920, true], ["_VictoryRoad2FSuperNerd1EndBattleText", 0x28, 0x6702, false],
  ["VictoryRoad2FSuperNerd1AfterBattleText", 0x14, 0x5925, true], ["_VictoryRoad2FSuperNerd1AfterBattleText", 0x28, 0x670F, false],
  ["VictoryRoad2FCooltrainerMBattleText", 0x14, 0x592A, true], ["_VictoryRoad2FCooltrainerMBattleText", 0x28, 0x672A, false],
  ["VictoryRoad2FCooltrainerMEndBattleText", 0x14, 0x592F, true], ["_VictoryRoad2FCooltrainerMEndBattleText", 0x28, 0x6742, false],
  ["VictoryRoad2FCooltrainerMAfterBattleText", 0x14, 0x5934, true], ["_VictoryRoad2FCooltrainerMAfterBattleText", 0x28, 0x6752, false],
  ["VictoryRoad2FSuperNerd2BattleText", 0x14, 0x5939, true], ["_VictoryRoad2FSuperNerd2BattleText", 0x28, 0x677F, false],
  ["VictoryRoad2FSuperNerd2EndBattleText", 0x14, 0x593E, true], ["_VictoryRoad2FSuperNerd2EndBattleText", 0x28, 0x67BD, false],
  ["VictoryRoad2FSuperNerd2AfterBattleText", 0x14, 0x5943, true], ["_VictoryRoad2FSuperNerd2AfterBattleText", 0x28, 0x67D0, false],
  ["VictoryRoad2FSuperNerd3BattleText", 0x14, 0x5948, true], ["_VictoryRoad2FSuperNerd3BattleText", 0x28, 0x6807, false],
  ["VictoryRoad2FSuperNerd3EndBattleText", 0x14, 0x594D, true], ["_VictoryRoad2FSuperNerd3EndBattleText", 0x28, 0x6823, false],
  ["VictoryRoad2FSuperNerd3AfterBattleText", 0x14, 0x5952, true], ["_VictoryRoad2FSuperNerd3AfterBattleText", 0x28, 0x682F, false],
  ["VictoryRoad1FCooltrainerFBattleText", 0x17, 0x59AC, true], ["_VictoryRoad1FCooltrainerFBattleText", 0x27, 0x4D71, false],
  ["VictoryRoad1FCooltrainerFEndBattleText", 0x17, 0x59B1, true], ["_VictoryRoad1FCooltrainerFEndBattleText", 0x27, 0x4D9A, false],
  ["VictoryRoad1FCooltrainerFAfterBattleText", 0x17, 0x59B6, true], ["_VictoryRoad1FCooltrainerFAfterBattleText", 0x27, 0x4DA7, false],
  ["VictoryRoad1FCooltrainerMBattleText", 0x17, 0x59BB, true], ["_VictoryRoad1FCooltrainerMBattleText", 0x27, 0x4DCB, false],
  ["VictoryRoad1FCooltrainerMEndBattleText", 0x17, 0x59C0, true], ["_VictoryRoad1FCooltrainerMEndBattleText", 0x27, 0x4DFF, false],
  ["VictoryRoad1FCooltrainerMAfterBattleText", 0x17, 0x59C5, true], ["_VictoryRoad1FCooltrainerMAfterBattleText", 0x27, 0x4E12, false],
  // I2 checkpoint-01 (scripts/IndigoPlateauLobby.asm and the three room scripts/text files).
  ["IndigoPlateauLobbyGymGuideText", 0x06, 0x5d82, true], ["_IndigoPlateauLobbyGymGuideText", 0x2c, 0x62f9, false],
  ["IndigoPlateauLobbyCooltrainerFText", 0x06, 0x5d87, true], ["_IndigoPlateauLobbyCooltrainerFText", 0x2c, 0x6394, false],
  ["LoreleisRoomLoreleiBeforeBattleText", 0x1d, 0x5aec, true], ["_LoreleisRoomLoreleiBeforeBattleText", 0x27, 0x56e9, false],
  ["LoreleisRoomLoreleiEndBattleText", 0x1d, 0x5af1, true], ["_LoreleisRoomLoreleiEndBattleText", 0x27, 0x57be, false],
  ["LoreleisRoomLoreleiAfterBattleText", 0x1d, 0x5af6, true], ["_LoreleisRoomLoreleiAfterBattleText", 0x27, 0x57cd, false],
  ["LoreleisRoomLoreleiDontRunAwayText", 0x1d, 0x5afb, true], ["_LoreleisRoomLoreleiDontRunAwayText", 0x27, 0x5823, false],
  ["BrunoBeforeBattleText", 0x1d, 0x5c43, true], ["_BrunoBeforeBattleText", 0x27, 0x5843, false],
  ["BrunoEndBattleText", 0x1d, 0x5c48, true], ["_BrunoEndBattleText", 0x27, 0x58ff, false],
  ["BrunoAfterBattleText", 0x1d, 0x5c4d, true], ["_BrunoAfterBattleText", 0x27, 0x5917, false],
  ["BrunosRoomBrunoDontRunAwayText", 0x1d, 0x5c52, true], ["_BrunosRoomBrunoDontRunAwayText", 0x27, 0x5945, false],
  ["AgathaBeforeBattleText", 0x1d, 0x5da0, true], ["_AgathaBeforeBattleText", 0x27, 0x5965, false],
  ["AgathaEndBattleText", 0x1d, 0x5da5, true], ["_AgathaEndBattleText", 0x27, 0x5a6a, false],
  ["AgathaAfterBattleText", 0x1d, 0x5daa, true], ["_AgathaAfterBattleText", 0x27, 0x5a94, false],
  ["AgathasRoomAgathaDontRunAwayText", 0x1d, 0x5daf, true], ["_AgathasRoomAgathaDontRunAwayText", 0x27, 0x5af9, false],
  // I2 checkpoint-02 (scripts/LancesRoom.asm, scripts/ChampionsRoom.asm and their text files; 11 far texts, 22 programs).
  ["LancesRoomLanceBeforeBattleText", 0x16, 0x6349, true], ["_LancesRoomLanceBeforeBattleText", 0x27, 0x4e34, false],
  ["LancesRoomLanceEndBattleText", 0x16, 0x634e, true], ["_LancesRoomLanceEndBattleText", 0x27, 0x4f5d, false],
  ["LancesRoomLanceAfterBattleText", 0x16, 0x6353, true], ["_LancesRoomLanceAfterBattleText", 0x27, 0x4f97, false],
  ["ChampionsRoomRivalText.IntroText", 0x1d, 0x5974, true], ["_ChampionsRoomRivalIntroText", 0x27, 0x51db, false],
  ["RivalDefeatedText", 0x1d, 0x5979, true], ["_RivalDefeatedText", 0x27, 0x5335, false],
  ["RivalVictoryText", 0x1d, 0x597e, true], ["_RivalVictoryText", 0x27, 0x53ae, false],
  ["ChampionsRoomRivalAfterBattleText", 0x1d, 0x5983, true], ["_ChampionsRoomRivalAfterBattleText", 0x27, 0x5429, false],
  ["ChampionsRoomOakText", 0x1d, 0x5988, true], ["_ChampionsRoomOakText", 0x27, 0x54bb, false],
  ["ChampionsRoomOakCongratulatesPlayerText.Text", 0x1d, 0x59a0, true], ["_ChampionsRoomOakCongratulatesPlayerText", 0x27, 0x54c4, false],
  ["ChampionsRoomOakDisappointedWithRivalText", 0x1d, 0x59a5, true], ["_ChampionsRoomOakDisappointedWithRivalText", 0x27, 0x555d, false],
  ["ChampionsRoomOakComeWithMeText", 0x1d, 0x59aa, true], ["_ChampionsRoomOakComeWithMeText", 0x27, 0x5661, false],
];
// Every TextPointers table of the in-scope maps: [label, bank, address, entries], the count
// read from the ASM (`dw`/`dw_const` lines, `const_def` included). OaksLab and ViridianMart
// switch their map's table to the second one (wCurMapTextPtr) after a story event.
export const TEXT_POINTER_TABLES: readonly (readonly [string, number, number, number])[] = [
  // F2 checkpoint-01.
  ["SafariZoneGate_TextPointers", 0x1d, 0x4b55, 6],
  ["SafariZoneCenter_TextPointers", 0x11, 0x5e09, 3],
  // F2 checkpoint-02; each count is the `def_text_pointers` entry count in its source ASM.
  ["SafariZoneEast_TextPointers", 0x11, 0x5ac2, 7],
  ["SafariZoneNorth_TextPointers", 0x11, 0x5c02, 7],
  ["SafariZoneWest_TextPointers", 0x12, 0x6369, 8],
  ["SafariZoneCenterRestHouse_TextPointers", 0x11, 0x5f44, 2],
  ["SafariZoneSecretHouse_TextPointers", 0x12, 0x64cb, 1],
  ["Route16FlyHouse_TextPointers", 0x07, 0x5f05, 2],
  ["SafariZoneWestRestHouse_TextPointers", 0x11, 0x5f82, 3],
  ["SafariZoneEastRestHouse_TextPointers", 0x11, 0x5fcd, 3],
  ["SafariZoneNorthRestHouse_TextPointers", 0x11, 0x6018, 3],
  ["WardensHouse_TextPointers", 0x1d, 0x4911, 5],
  ["DiglettsCave_TextPointers", 0x18, 0x5F88, 0],
  ["DiglettsCaveRoute11_TextPointers", 0x07, 0x5ECD, 1],
  ["BluesHouse_TextPointers", 0x06, 0x5C55, 3],
  ["DiglettsCaveRoute2_TextPointers", 0x07, 0x57C2, 1],
  ["OaksLab_TextPointers", 0x07, 0x4910, 27],
  ["OaksLab_TextPointers2", 0x07, 0x4946, 9],
  ["PalletTown_TextPointers", 0x06, 0x4FAA, 8],
  ["RedsHouse1F_TextPointers", 0x12, 0x4106, 2],
  ["RedsHouse2F_TextPointers", 0x17, 0x40C7, 0],
  ["Route1_TextPointers", 0x07, 0x435C, 3],
  ["Route22_TextPointers", 0x14, 0x5169, 3],
  ["Route2Gate_TextPointers", 0x17, 0x54E1, 2],
  ["Route2TradeHouse_TextPointers", 0x07, 0x57FA, 2],
  ["Route2_TextPointers", 0x15, 0x54FA, 4],
  ["ViridianCity_TextPointers", 0x06, 0x5213, 16],
  ["ViridianForestNorthGate_TextPointers", 0x17, 0x5494, 2],
  ["ViridianForestSouthGate_TextPointers", 0x17, 0x556A, 2],
  ["ViridianForest_TextPointers", 0x18, 0x5112, 16],
  ["ViridianMart_TextPointers", 0x07, 0x4D0D, 5],
  ["ViridianMart_TextPointers2", 0x07, 0x4D17, 3],
  ["ViridianNicknameHouse_TextPointers", 0x07, 0x4DD6, 4],
  // I1 checkpoint-01 (scripts/ViridianGym.asm).
  ["ViridianGym_TextPointers", 0x1d, 0x4229, 14],
  ["ViridianPokecenter_TextPointers", 0x11, 0x4263, 5],
  ["ViridianSchoolHouse_TextPointers", 0x07, 0x4D7D, 3],
  // V2 Pewter, scripts/Pewter*.asm.
  ["Route3_TextPointers", 0x15, 0x5525, 10],
  ["Route4_TextPointers", 0x15, 0x5685, 6],
  ["Route24_TextPointers", 0x14, 0x5404, 9],
  ["Route25_TextPointers", 0x14, 0x5663, 11],
  ["BillsHouse_TextPointers", 0x07, 0x6247, 4],
  ["MtMoon1F_TextPointers", 0x12, 0x5978, 14],
  ["MtMoonB1F_TextPointers", 0x14, 0x5A88, 1],
  ["MtMoonB2F_TextPointers", 0x12, 0x5F9C, 14],
  ["MtMoonPokecenter_TextPointers", 0x12, 0x52BB, 7],
  ["PewterCity_TextPointers", 0x06, 0x5448, 14],
  ["PewterPokecenter_TextPointers", 0x17, 0x4486, 6],
  ["PewterMart_TextPointers", 0x1D, 0x44F3, 3],
  ["Route5_TextPointers", 0x15, 0x56C9, 1],
  ["Daycare_TextPointers", 0x15, 0x6242, 1],
  ["Route5Gate_TextPointers", 0x07, 0x58AE, 3],
  ["UndergroundPathRoute5_TextPointers", 0x17, 0x55BB, 1],
  ["Route6_TextPointers", 0x16, 0x4F60, 7],
  ["Route6Gate_TextPointers", 0x07, 0x59C2, 3],
  ["UndergroundPathRoute6_TextPointers", 0x17, 0x5602, 1],
  ["Route7_TextPointers", 0x12, 0x40EF, 1],
  ["Route8_TextPointers", 0x16, 0x506B, 10],
  ["Route7Gate_TextPointers", 0x07, 0x5A89, 3],
  ["Route8Gate_TextPointers", 0x07, 0x5B4B, 3],
  ["UndergroundPathRoute7_TextPointers", 0x17, 0x563F, 1],
  ["UndergroundPathRoute8_TextPointers", 0x07, 0x5B9B, 1],
  ["Route21_TextPointers", 0x15, 0x5EF4, 9],
  ["Route19_TextPointers", 0x15, 0x5D71, 11],
  ["Route20_TextPointers", 0x14, 0x4D22, 12],
  ["SummerBeachHouse_TextPointers", 0x3C, 0x621E, 6],
  ["SeafoamIslands1F_TextPointers", 0x11, 0x48EC, 2],
  ["SeafoamIslandsB1F_TextPointers", 0x11, 0x65E1, 2],
  ["SeafoamIslandsB2F_TextPointers", 0x11, 0x671D, 2],
  ["SeafoamIslandsB3F_TextPointers", 0x11, 0x6909, 6],
  ["SeafoamIslandsB4F_TextPointers", 0x11, 0x6AEE, 5],
  ["Route22Gate_TextPointers", 0x07, 0x5FEF, 1],
  ["Route23_TextPointers", 0x14, 0x52B0, 8],
  ["VictoryRoad1F_TextPointers", 0x17, 0x5971, 7],
  ["VictoryRoad2F_TextPointers", 0x14, 0x585D, 13],
  ["VictoryRoad3F_TextPointers", 0x11, 0x4AC4, 10],
  // I2 checkpoint-01: four new map text-pointer tables.
  ["IndigoPlateauLobby_TextPointers", 0x06, 0x5D75, 6],
  ["LoreleisRoom_TextPointers", 0x1D, 0x5AD1, 2],
  ["BrunosRoom_TextPointers", 0x1D, 0x5C28, 2],
  ["AgathasRoom_TextPointers", 0x1D, 0x5D85, 2],
  // I2 checkpoint-02: Lance's and the Champion's tables.
  ["LancesRoom_TextPointers", 0x16, 0x6330, 1],
  ["ChampionsRoom_TextPointers", 0x1D, 0x5956, 5],
  ["CeruleanCity_TextPointers", 0x06, 0x56CD, 17],
  ["CeruleanPokecenter_TextPointers", 0x17, 0x4507, 5],
  ["CeruleanMart_TextPointers", 0x17, 0x4766, 3],
  ["CeruleanTrashedHouse_TextPointers", 0x07, 0x4ed3, 3],
  ["CeruleanBadgeHouse_TextPointers", 0x1d, 0x4659, 1],
  ["CeruleanMelaniesHouse_TextPointers", 0x07, 0x4f44, 4],
  ["BikeShop_TextPointers", 0x07, 0x5048, 3],
  ["PewterNidoranHouse_TextPointers", 0x07, 0x4E40, 3],
  ["PewterSpeechHouse_TextPointers", 0x07, 0x4E95, 2],
  ["Museum1F_TextPointers", 0x17, 0x4124, 5],
  ["Museum2F_TextPointers", 0x17, 0x41C4, 7],
  ["PewterGym_TextPointers", 0x17, 0x4312, 6],
  ["CeruleanGym_TextPointers", 0x17, 0x461a, 7],
  ["VermilionGym_TextPointers", 0x17, 0x49de, 8],
  ["CeladonGym_TextPointers", 0x12, 0x49bd, 11],
  ["FuchsiaGym_TextPointers", 0x1d, 0x4c7d, 11],
  ["VermilionCity_TextPointers", 0x06, 0x592B, 14],
  ["VermilionDock_TextPointers", 0x07, 0x55C7, 1],
  ["SSAnne1F_TextPointers", 0x18, 0x52B4, 2],
  ["SSAnne2F_TextPointers", 0x18, 0x5509, 3],
  ["SSAnne2FRooms_TextPointers", 0x18, 0x5B8D, 13],
  ["SSAnne3F_TextPointers", 0x11, 0x49CE, 1],
  ["SSAnneBow_TextPointers", 0x18, 0x56F5, 5],
  ["SSAnne1FRooms_TextPointers", 0x18, 0x59B8, 11],
  ["SSAnneB1F_TextPointers", 0x18, 0x565F, 0],
  ["SSAnneB1FRooms_TextPointers", 0x18, 0x5D85, 11],
  ["SSAnneKitchen_TextPointers", 0x18, 0x57E5, 7],
  ["SSAnneCaptainsRoom_TextPointers", 0x18, 0x58D5, 3],
  ["VermilionPokecenter_TextPointers", 0x17, 0x4877, 5],
  ["VermilionMart_TextPointers", 0x17, 0x48DA, 3],
  ["VermilionPidgeyHouse_TextPointers", 0x07, 0x5408, 3],
  ["VermilionOldRodHouse_TextPointers", 0x15, 0x6063, 1],
  ["VermilionTradeHouse_TextPointers", 0x06, 0x5D14, 1],
  ["PokemonFanClub_TextPointers", 0x16, 0x5A93, 6],
  // D1 checkpoint-01 (notes/287 section 3).
  ["Route9_TextPointers", 0x15, 0x56E9, 11],
  ["Route10_TextPointers", 0x16, 0x51EB, 10],
  ["RockTunnelPokecenter_TextPointers", 0x12, 0x5342, 5],
  ["LavenderTown_TextPointers", 0x11, 0x410E, 9],
  ["RockTunnel1F_TextPointers", 0x11, 0x4596, 8],
  ["RockTunnelB1F_TextPointers", 0x11, 0x6273, 8],
  // D2 checkpoint-01 (notes/297-d2-checkpoint-01-implementer-prompt.md).
  ["LavenderPokecenter_TextPointers", 0x17, 0x47ae, 5],
  ["LavenderMart_TextPointers", 0x17, 0x4811, 3],
  ["MrFujisHouse_TextPointers", 0x07, 0x51b4, 6],
  ["LavenderCuboneHouse_TextPointers", 0x07, 0x52ba, 2],
  ["NameRatersHouse_TextPointers", 0x07, 0x535c, 1],
  // D2 checkpoint-02 (scripts/PokemonTower{1F,2F}.asm).
  ["PokemonTower1F_TextPointers", 0x18, 0x4430, 5],
  ["PokemonTower2F_TextPointers", 0x18, 0x45da, 2],
  // D2 checkpoint-03 (scripts/PokemonTower{3F,4F}.asm).
  ["PokemonTower3F_TextPointers", 0x18, 0x46d4, 4],
  ["PokemonTower4F_TextPointers", 0x18, 0x47fe, 6],
  // D2 checkpoint-04 (scripts/PokemonTower{5F,6F}.asm).
  ["PokemonTower5F_TextPointers", 0x18, 0x498a, 7],
  ["PokemonTower6F_TextPointers", 0x18, 0x4ba0, 7],
  // D5 checkpoint-02 (scripts/PokemonTower7F.asm).
  ["PokemonTower7F_TextPointers", 0x18, 0x4ef4, 6],
  // D3 checkpoint-02 (scripts/Celadon*.asm and Route16.asm).
  ["CeladonCity_TextPointers", 0x06, 0x5a5f, 18],
  ["CeladonPokecenter_TextPointers", 0x12, 0x48c1, 5],
  ["CeladonDiner_TextPointers", 0x12, 0x5178, 5],
  ["CeladonChiefHouse_TextPointers", 0x12, 0x51f8, 3],
  ["CeladonHotel_TextPointers", 0x12, 0x5252, 3],
  ["Route16_TextPointers", 0x16, 0x5855, 11],
  ["Route17_TextPointers", 0x15, 0x5ba7, 16],
  ["Route18_TextPointers", 0x16, 0x597c, 5],
  ["Route18Gate1F_TextPointers", 0x12, 0x58a4, 2],
  ["Route18Gate2F_TextPointers", 0x12, 0x590f, 3],
  ["Route16Gate1F_TextPointers", 0x12, 0x56f1, 3],
  ["Route16Gate2F_TextPointers", 0x12, 0x57a5, 4],
  // E1 checkpoint-03 (scripts/Route12.asm and Route12Gate{1,2}F.asm).
  ["Route12_TextPointers", 0x16, 0x5511, 14],
  ["Route12Gate1F_TextPointers", 0x12, 0x549e, 1],
  ["Route12Gate2F_TextPointers", 0x12, 0x54fa, 3],
  ["Route12SuperRodHouse_TextPointers", 0x15, 0x64b4, 1],
  // F1 checkpoint-01 (scripts/Route11.asm and Route11Gate{1,2}F.asm).
  ["Route11_TextPointers", 0x16, 0x5301, 11],
  ["Route11Gate1F_TextPointers", 0x12, 0x53a5, 1],
  ["Route11Gate2F_TextPointers", 0x12, 0x53ed, 4],
  // F1 checkpoint-02 (scripts/Route13.asm through Route15Gate2F.asm).
  ["Route13_TextPointers", 0x15, 0x584b, 13],
  ["Route14_TextPointers", 0x15, 0x5a00, 11],
  ["Route15_TextPointers", 0x16, 0x5663, 12],
  ["Route15Gate1F_TextPointers", 0x12, 0x559c, 1],
  ["Route15Gate2F_TextPointers", 0x12, 0x55e4, 2],
  // F1 checkpoint-03 (the Gym remains for checkpoint-05).
  ["FuchsiaCity_TextPointers", 0x06, 0x5b2e, 24],
  ["FuchsiaMart_TextPointers", 0x07, 0x5695, 3],
  ["FuchsiaBillsGrandpasHouse_TextPointers", 0x1d, 0x4861, 3],
  ["FuchsiaPokecenter_TextPointers", 0x1d, 0x48ae, 5],
  ["FuchsiaMeetingRoom_TextPointers", 0x1d, 0x4e8f, 3],
  ["FuchsiaGoodRodHouse_TextPointers", 0x15, 0x616f, 1],
  // H2 checkpoint-01 (the three in-scope map tables).
  ["CinnabarIsland_TextPointers", 0x07, 0x432a, 8],
  ["CinnabarPokecenter_TextPointers", 0x1d, 0x56ad, 5],
  ["CinnabarMart_TextPointers", 0x1d, 0x5710, 3],
  ["CinnabarLab_TextPointers", 0x1d, 0x540b, 5],
  ["CinnabarLabTradeRoom_TextPointers", 0x1d, 0x549f, 3],
  ["CinnabarLabMetronomeRoom_TextPointers", 0x1d, 0x5505, 5],
  ["CinnabarLabFossilRoom_TextPointers", 0x1d, 0x55af, 2],
  ["PokemonMansion1F_TextPointers", 0x11, 0x43cd, 4],
  ["PokemonMansion2F_TextPointers", 0x14, 0x6076, 5],
  ["PokemonMansion3F_TextPointers", 0x14, 0x62b3, 6],
  ["PokemonMansionB1F_TextPointers", 0x14, 0x645f, 9],
  // G1 checkpoint-01 (the five new map text tables).
  ["SaffronCity_TextPointers", 0x14, 0x4c03, 25],
  ["SaffronPokecenter_TextPointers", 0x17, 0x5431, 5],
  ["SaffronMart_TextPointers", 0x17, 0x5302, 3],
  ["SaffronPidgeyHouse_TextPointers", 0x07, 0x56ea, 4],
  ["MrPsychicsHouse_TextPointers", 0x07, 0x5749, 1],
  // G2 checkpoint-01.
  ["CopycatsHouse1F_TextPointers", 0x1d, 0x5755, 3],
  ["CopycatsHouse2F_TextPointers", 0x17, 0x4b6a, 7],
  ["FightingDojo_TextPointers", 0x17, 0x4cf9, 8],
  ["SaffronGym_TextPointers", 0x17, 0x4fa1, 12],
  // G1 checkpoint-02a (scripts/SilphCo1F.asm through SilphCo5F.asm).
  ["SilphCo1F_TextPointers", 0x17, 0x535f, 1],
  ["SilphCo2F_TextPointers", 0x16, 0x5d21, 5],
  ["SilphCo3F_TextPointers", 0x16, 0x5f5f, 4],
  ["SilphCo4F_TextPointers", 0x06, 0x5eaa, 7],
  ["SilphCo5F_TextPointers", 0x06, 0x60c6, 11],
  // G1 checkpoint-03 (scripts/SilphCo6F.asm through SilphCoElevator.asm).
  ["SilphCo6F_TextPointers", 0x06, 0x6300, 10],
  ["SilphCo7F_TextPointers", 0x14, 0x5d68, 15],
  ["SilphCo8F_TextPointers", 0x15, 0x65af, 4],
  ["SilphCo9F_TextPointers", 0x17, 0x5796, 4],
  ["SilphCo10F_TextPointers", 0x16, 0x6121, 6],
  // G1 checkpoint-04 (scripts/SilphCo11F.asm).
  ["SilphCo11F_TextPointers", 0x18, 0x6476, 10],
  ["SilphCoElevator_TextPointers", 0x11, 0x5a87, 1],
  // D3 checkpoint-03 (scripts/CeladonMansion*.asm).
  ["CeladonMansion1F_TextPointers", 0x12, 0x45a3, 5],
  ["CeladonMansion2F_TextPointers", 0x12, 0x466a, 1],
  ["CeladonMansion3F_TextPointers", 0x12, 0x46cc, 8],
  ["CeladonMansionRoof_TextPointers", 0x12, 0x4871, 1],
  ["CeladonMansionRoofHouse_TextPointers", 0x07, 0x5646, 2],
  // D3 checkpoint-04 (scripts/CeladonMart*.asm).
  ["CeladonMart1F_TextPointers", 0x11, 0x42c7, 3],
  ["CeladonMart2F_TextPointers", 0x15, 0x60e8, 5],
  ["CeladonMart3F_TextPointers", 0x12, 0x4166, 17],
  ["CeladonMart4F_TextPointers", 0x12, 0x4260, 4],
  ["CeladonMart5F_TextPointers", 0x12, 0x508f, 5],
  ["CeladonMartRoof_TextPointers", 0x12, 0x4466, 6],
  // D3 checkpoint-05 (scripts/CeladonMartElevator.asm).
  ["CeladonMartElevator_TextPointers", 0x12, 0x4567, 1],
  // D4 checkpoint-01 (scripts/GameCorner.asm).
  ["GameCorner_TextPointers", 0x12, 0x4cae, 13],
  ["RocketHideoutB1F_TextPointers", 0x11, 0x4cb4, 7],
  // D4 checkpoint-05 (scripts/RocketHideoutB{2,3}F.asm).
  ["RocketHideoutB2F_TextPointers", 0x11, 0x5167, 5],
  ["RocketHideoutB3F_TextPointers", 0x11, 0x539a, 4],
  // D4 checkpoint-06a (scripts/RocketHideoutB4F.asm, scripts/RocketHideoutElevator.asm).
  ["RocketHideoutB4F_TextPointers", 0x11, 0x575f, 13],
  ["RocketHideoutElevator_TextPointers", 0x11, 0x59bf, 1],
  // D4 checkpoint-02 (scripts/GameCornerPrizeRoom.asm).
  ["GameCornerPrizeRoom_TextPointers", 0x12, 0x5116, 5],
  // H2 checkpoint-04 (scripts/CinnabarGym.asm).
  ["CinnabarGym_TextPointers", 0x1d, 0x50ab, 12],
];

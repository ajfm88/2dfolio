# BattleFrontier_ExchangeServiceCorner

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_EXCHANGE_SERVICE_CORNER`
- **layout**: `LAYOUT_BATTLE_FRONTIER_EXCHANGE_SERVICE_CORNER`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (9 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_TEALA` | 4,4 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_ExchangeServiceCorner_EventScript_DecorClerk1` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 0,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_ExchangeServiceCorner_EventScript_RichBoy` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 0,4 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_ExchangeServiceCorner_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 14,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_ExchangeServiceCorner_EventScript_Sailor` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 1,9 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_ExchangeServiceCorner_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_TEALA` | 5,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_ExchangeServiceCorner_EventScript_DecorClerk2` | `0` |
| `` | `OBJ_EVENT_GFX_TEALA` | 9,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_ExchangeServiceCorner_EventScript_VitaminClerk` | `0` |
| `` | `OBJ_EVENT_GFX_TEALA` | 10,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_ExchangeServiceCorner_EventScript_HoldItemClerk` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_1` | 12,10 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_ExchangeServiceCorner_EventScript_Girl` | `0` |

## Warps (3)
- #0 (7,10) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #6
- #1 (6,10) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #6
- #2 (8,10) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #6

## Referenced variables (6)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_2`

## Scripts (51)
### BattleFrontier_ExchangeServiceCorner_EventScript_ClerkWelcome
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_WelcomePleaseChoosePrize, MSGBOX_DEFAULT
special ShowBattlePointsWindow
return
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ThankYouVisitWithPoints, MSGBOX_DEFAULT
special CloseBattlePointsWindow
release
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
```
specialvar VAR_TEMP_1, GetFrontierBattlePoints
goto_if_ge VAR_TEMP_1, VAR_0x8008, BattleFrontier_ExchangeServiceCorner_EventScript_TryGivePrize
msgbox BattleFrontier_ExchangeServiceCorner_Text_DontHaveEnoughPoints, MSGBOX_DEFAULT
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_DECOR1_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_DECOR2_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_VITAMIN_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TryGivePrize
```
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_DECOR1_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_TryGiveDecor
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_DECOR2_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_TryGiveDecor
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryGiveItem
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TryGiveDecor
```
checkdecorspace VAR_0x8009
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ExchangeServiceCorner_EventScript_NoRoomForDecor
copyvar VAR_0x8004, VAR_0x8008
special TakeFrontierBattlePoints
adddecoration VAR_0x8009
special UpdateBattlePointsWindow
playse SE_SHOP
msgbox BattleFrontier_ExchangeServiceCorner_Text_WellSendItToPC, MSGBOX_DEFAULT
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_DECOR1_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_NoRoomForDecor
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_PCIsFull, MSGBOX_DEFAULT
special CloseBattlePointsWindow
release
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TryGiveItem
```
checkitemspace VAR_0x8009
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ExchangeServiceCorner_EventScript_BagFull
copyvar VAR_0x8004, VAR_0x8008
special TakeFrontierBattlePoints
additem VAR_0x8009
special UpdateBattlePointsWindow
playse SE_SHOP
msgbox BattleFrontier_ExchangeServiceCorner_Text_HereIsYourPrize, MSGBOX_DEFAULT
goto_if_eq VAR_TEMP_2, EXCHANGE_CORNER_VITAMIN_CLERK, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_BagFull
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_DontHaveSpaceToHoldIt, MSGBOX_DEFAULT
special CloseBattlePointsWindow
release
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_DecorClerk1
```
lock
faceplayer
setvar VAR_TEMP_2, EXCHANGE_CORNER_DECOR1_CLERK
call BattleFrontier_ExchangeServiceCorner_EventScript_ClerkWelcome
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
```
setvar VAR_0x8004, SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_1
special ShowFrontierExchangeCornerItemIconWindow
special ShowScrollableMultichoice
special CloseFrontierExchangeCornerItemIconWindow
switch VAR_RESULT
case 0, BattleFrontier_ExchangeServiceCorner_EventScript_KissPoster
case 1, BattleFrontier_ExchangeServiceCorner_EventScript_KissCushion
case 2, BattleFrontier_ExchangeServiceCorner_EventScript_SmoochumDoll
case 3, BattleFrontier_ExchangeServiceCorner_EventScript_TogepiDoll
case 4, BattleFrontier_ExchangeServiceCorner_EventScript_MeowthDoll
case 5, BattleFrontier_ExchangeServiceCorner_EventScript_ClefairyDoll
case 6, BattleFrontier_ExchangeServiceCorner_EventScript_DittoDoll
case 7, BattleFrontier_ExchangeServiceCorner_EventScript_CyndaquilDoll
case 8, BattleFrontier_ExchangeServiceCorner_EventScript_ChikoritaDoll
case 9, BattleFrontier_ExchangeServiceCorner_EventScript_TotodileDoll
case 10, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
case MULTI_B_PRESSED, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_KissPoster
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmKissPoster, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 16
setvar VAR_0x8009, DECOR_KISS_POSTER
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_KissCushion
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmKissCushion, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 32
setvar VAR_0x8009, DECOR_KISS_CUSHION
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_SmoochumDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmSmoochumDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 32
setvar VAR_0x8009, DECOR_SMOOCHUM_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TogepiDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmTogepiDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 48
setvar VAR_0x8009, DECOR_TOGEPI_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_MeowthDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmMeowthDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 48
setvar VAR_0x8009, DECOR_MEOWTH_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ClefairyDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmClefairyDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 48
setvar VAR_0x8009, DECOR_CLEFAIRY_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_DittoDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmDittoDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 48
setvar VAR_0x8009, DECOR_DITTO_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_CyndaquilDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmCyndaquilDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 80
setvar VAR_0x8009, DECOR_CYNDAQUIL_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChikoritaDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmChikoritaDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 80
setvar VAR_0x8009, DECOR_CHIKORITA_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_TotodileDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmTotodileDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor1
setvar VAR_0x8008, 80
setvar VAR_0x8009, DECOR_TOTODILE_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_DecorClerk2
```
lock
faceplayer
setvar VAR_TEMP_2, EXCHANGE_CORNER_DECOR2_CLERK
call BattleFrontier_ExchangeServiceCorner_EventScript_ClerkWelcome
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
```
setvar VAR_0x8004, SCROLL_MULTI_BF_EXCHANGE_CORNER_DECOR_VENDOR_2
special ShowFrontierExchangeCornerItemIconWindow
special ShowScrollableMultichoice
special CloseFrontierExchangeCornerItemIconWindow
switch VAR_RESULT
case 0, BattleFrontier_ExchangeServiceCorner_EventScript_LaprasDoll
case 1, BattleFrontier_ExchangeServiceCorner_EventScript_SnorlaxDoll
case 2, BattleFrontier_ExchangeServiceCorner_EventScript_VenusaurDoll
case 3, BattleFrontier_ExchangeServiceCorner_EventScript_CharizardDoll
case 4, BattleFrontier_ExchangeServiceCorner_EventScript_BlastoiseDoll
case 5, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
case MULTI_B_PRESSED, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_LaprasDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmLaprasDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
setvar VAR_0x8008, 128
setvar VAR_0x8009, DECOR_LAPRAS_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_SnorlaxDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmSnorlaxDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
setvar VAR_0x8008, 128
setvar VAR_0x8009, DECOR_SNORLAX_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_VenusaurDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmVenusaurDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
setvar VAR_0x8008, 256
setvar VAR_0x8009, DECOR_VENUSAUR_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_CharizardDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmCharizardDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
setvar VAR_0x8008, 256
setvar VAR_0x8009, DECOR_CHARIZARD_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_BlastoiseDoll
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmBlastoiseDoll, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseDecor2
setvar VAR_0x8008, 256
setvar VAR_0x8009, DECOR_BLASTOISE_DOLL
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_VitaminClerk
```
lock
faceplayer
setvar VAR_TEMP_2, EXCHANGE_CORNER_VITAMIN_CLERK
call BattleFrontier_ExchangeServiceCorner_EventScript_ClerkWelcome
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
```
setvar VAR_0x8004, SCROLL_MULTI_BF_EXCHANGE_CORNER_VITAMIN_VENDOR
special ShowFrontierExchangeCornerItemIconWindow
special ShowScrollableMultichoice
special CloseFrontierExchangeCornerItemIconWindow
switch VAR_RESULT
case 0, BattleFrontier_ExchangeServiceCorner_EventScript_Protein
case 1, BattleFrontier_ExchangeServiceCorner_EventScript_Calcium
case 2, BattleFrontier_ExchangeServiceCorner_EventScript_Iron
case 3, BattleFrontier_ExchangeServiceCorner_EventScript_Zinc
case 4, BattleFrontier_ExchangeServiceCorner_EventScript_Carbos
case 5, BattleFrontier_ExchangeServiceCorner_EventScript_HPUp
case 6, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
case MULTI_B_PRESSED, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Protein
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmProtein, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_PROTEIN
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Calcium
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmCalcium, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_CALCIUM
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Iron
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmIron, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_IRON
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Zinc
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmZinc, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_ZINC
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Carbos
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmCarbos, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_CARBOS
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_HPUp
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmHPUp, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseVitamin
setvar VAR_0x8008, 1
setvar VAR_0x8009, ITEM_HP_UP
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_HoldItemClerk
```
lock
faceplayer
setvar VAR_TEMP_2, EXCHANGE_CORNER_HOLD_ITEM_CLERK
call BattleFrontier_ExchangeServiceCorner_EventScript_ClerkWelcome
goto BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
```
setvar VAR_0x8004, SCROLL_MULTI_BF_EXCHANGE_CORNER_HOLD_ITEM_VENDOR
special ShowFrontierExchangeCornerItemIconWindow
special ShowScrollableMultichoice
special CloseFrontierExchangeCornerItemIconWindow
switch VAR_RESULT
case 0, BattleFrontier_ExchangeServiceCorner_EventScript_Leftovers
case 1, BattleFrontier_ExchangeServiceCorner_EventScript_WhiteHerb
case 2, BattleFrontier_ExchangeServiceCorner_EventScript_QuickClaw
case 3, BattleFrontier_ExchangeServiceCorner_EventScript_MentalHerb
case 4, BattleFrontier_ExchangeServiceCorner_EventScript_Brightpowder
case 5, BattleFrontier_ExchangeServiceCorner_EventScript_ChoiceBand
case 6, BattleFrontier_ExchangeServiceCorner_EventScript_KingsRock
case 7, BattleFrontier_ExchangeServiceCorner_EventScript_FocusBand
case 8, BattleFrontier_ExchangeServiceCorner_EventScript_ScopeLens
case 9, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
case MULTI_B_PRESSED, BattleFrontier_ExchangeServiceCorner_EventScript_ClerkGoodbye
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Leftovers
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmLeftovers, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 48
setvar VAR_0x8009, ITEM_LEFTOVERS
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_WhiteHerb
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmWhiteHerb, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 48
setvar VAR_0x8009, ITEM_WHITE_HERB
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_QuickClaw
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmQuickClaw, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 48
setvar VAR_0x8009, ITEM_QUICK_CLAW
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_MentalHerb
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmMentalHerb, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 48
setvar VAR_0x8009, ITEM_MENTAL_HERB
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Brightpowder
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmBrightpowder, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 64
setvar VAR_0x8009, ITEM_BRIGHT_POWDER
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ChoiceBand
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmChoiceBand, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 64
setvar VAR_0x8009, ITEM_CHOICE_BAND
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_KingsRock
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmKingsRock, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 64
setvar VAR_0x8009, ITEM_KINGS_ROCK
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_FocusBand
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmFocusBand, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 64
setvar VAR_0x8009, ITEM_FOCUS_BAND
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_ScopeLens
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ConfirmScopeLens, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_ExchangeServiceCorner_EventScript_ChooseHoldItem
setvar VAR_0x8008, 64
setvar VAR_0x8009, ITEM_SCOPE_LENS
goto BattleFrontier_ExchangeServiceCorner_EventScript_TryPurchasePrize
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Man
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_GoGetYourOwnDoll, MSGBOX_NPC
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Sailor
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_ItemsWillGetMonTougher, MSGBOX_NPC
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_PokefanF
```
lock
msgbox BattleFrontier_ExchangeServiceCorner_Text_GetYouAnythingYouWant, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_RichBoy
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_WishIHadAllDolls, MSGBOX_NPC
end
```
### BattleFrontier_ExchangeServiceCorner_EventScript_Girl
```
msgbox BattleFrontier_ExchangeServiceCorner_Text_MoreBattlePointsForRecord, MSGBOX_NPC
end
```

## Texts (69)
### BattleFrontier_ExchangeServiceCorner_Text_WelcomePleaseChoosePrize
```
Hello, this is the EXCHANGE SERVICE\nCORNER.\pWe exchange the Battle Points you\nhave collected for lovely prizes.\pPlease choose a prize from this list.$
```
### BattleFrontier_ExchangeServiceCorner_Text_PleaseChoosePrize
```
Please choose a prize from this list.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmKissPoster
```
You've chosen the KISS POSTER.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmKissCushion
```
You've chosen the KISS CUSHION.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmSmoochumDoll
```
You've chosen the SMOOCHUM DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmTogepiDoll
```
You've chosen the TOGEPI DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmMeowthDoll
```
You've chosen the MEOWTH DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmClefairyDoll
```
You've chosen the CLEFAIRY DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmDittoDoll
```
You've chosen the DITTO DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmCyndaquilDoll
```
You've chosen the CYNDAQUIL DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmChikoritaDoll
```
You've chosen the CHIKORITA DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmTotodileDoll
```
You've chosen the TOTODILE DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmLaprasDoll
```
You've chosen the LAPRAS DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmSnorlaxDoll
```
You've chosen the SNORLAX DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmVenusaurDoll
```
You've chosen the VENUSAUR DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmCharizardDoll
```
You've chosen the CHARIZARD DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmBlastoiseDoll
```
You've chosen the BLASTOISE DOLL.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmProtein
```
You've chosen the PROTEIN.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmCalcium
```
You've chosen the CALCIUM.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmIron
```
You've chosen the IRON.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmZinc
```
You've chosen the ZINC.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmCarbos
```
You've chosen the CARBOS.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmHPUp
```
You've chosen the HP UP.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmBrightpowder
```
You've chosen the BRIGHTPOWDER.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmWhiteHerb
```
You've chosen the WHITE HERB.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmQuickClaw
```
You've chosen the QUICK CLAW.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmMentalHerb
```
You've chosen the MENTAL HERB.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmChoiceBand
```
You've chosen the CHOICE BAND.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmKingsRock
```
You've chosen the KING'S ROCK.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmFocusBand
```
You've chosen the FOCUS BAND.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmScopeLens
```
You've chosen the SCOPE LENS.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_ConfirmLeftovers
```
You've chosen the LEFTOVERS.\nIs that correct?$
```
### BattleFrontier_ExchangeServiceCorner_Text_WellSendItToPC
```
Thank you!\nWe'll send it to your PC at home.$
```
### BattleFrontier_ExchangeServiceCorner_Text_HereIsYourPrize
```
Here is your prize!$
```
### BattleFrontier_ExchangeServiceCorner_Text_DontHaveEnoughPoints
```
I'm so sorry…\nYou don't have enough Battle Points…$
```
### BattleFrontier_ExchangeServiceCorner_Text_PCIsFull
```
I'm so sorry…\nYour PC appears to be full…$
```
### BattleFrontier_ExchangeServiceCorner_Text_DontHaveSpaceToHoldIt
```
I'm so sorry…\nYou don't have space to hold it…$
```
### BattleFrontier_ExchangeServiceCorner_Text_ThankYouVisitWithPoints
```
Thank you very much.\pPlease visit us when you have\nsaved up Battle Points.$
```
### BattleFrontier_ExchangeServiceCorner_Text_WishIHadAllDolls
```
Oh, they're so nice!\nI wish I had them!\lCute cushions!\lBig plush DOLLS!\lLittle plush DOLLS!\lI wish I had them all!$
```
### BattleFrontier_ExchangeServiceCorner_Text_GetYouAnythingYouWant
```
Leave it to your mommy!\pIf it's anything you want, I'll go\nthrough anything to get it, honey!$
```
### BattleFrontier_ExchangeServiceCorner_Text_ItemsWillGetMonTougher
```
If I can get hold of the items here,\nmy POKéMON will get tougher.\pYou bet they will!\nNo question about it!$
```
### BattleFrontier_ExchangeServiceCorner_Text_GoGetYourOwnDoll
```
Hah?\nWhat are you gawking at?\pI don't like you staring at my plush\ndoll like that.\pIf you want it, go get one yourself!\nIsn't that right, SMOOCHUM?$
```
### BattleFrontier_ExchangeServiceCorner_Text_MoreBattlePointsForRecord
```
Did you know?\pIf you stretch your record at any of\nthe BATTLE facilities, they start\lgiving you more and more Battle Points.$
```
### BattleFrontier_ExchangeServiceCorner_Text_KissPosterDesc
```
A large poster with a SMOOCHUM print.$
```
### BattleFrontier_ExchangeServiceCorner_Text_KissCushionDesc
```
A SMOOCHUM cushion.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_SmoochumDollDesc
```
A SMOOCHUM DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_TogepiDollDesc
```
A TOGEPI DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_MeowthDollDesc
```
A MEOWTH DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ClefairyDollDesc
```
A CLEFAIRY DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_DittoDollDesc
```
A DITTO DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_CyndaquilDollDesc
```
A CYNDAQUIL DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ChikoritaDollDesc
```
A CHIKORITA DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_TotodileDollDesc
```
A TOTODILE DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_LargeDollDesc
```
A large DOLL.\nPlace it on a mat or a desk.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ProteinDesc
```
Raises the stat ATTACK of one\nPOKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_CalciumDesc
```
Raises the stat SP. ATK of one\nPOKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_IronDesc
```
Raises the stat DEFENSE of one\nPOKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ZincDesc
```
Raises the stat SP. DEF of one\nPOKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_CarbosDesc
```
Raises the stat SPEED of one\nPOKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_HPUpDesc
```
Raises the HP of one POKéMON.$
```
### BattleFrontier_ExchangeServiceCorner_Text_LeftoversDesc
```
A hold item that gradually restores\nHP in battle.$
```
### BattleFrontier_ExchangeServiceCorner_Text_WhiteHerbDesc
```
A hold item that restores any\nlowered stat.$
```
### BattleFrontier_ExchangeServiceCorner_Text_QuickClawDesc
```
A hold item that occasionally allows\nthe first strike.$
```
### BattleFrontier_ExchangeServiceCorner_Text_MentalHerbDesc
```
A hold item that snaps POKéMON out\nof infatuation.$
```
### BattleFrontier_ExchangeServiceCorner_Text_BrightpowderDesc
```
A hold item that casts a glare to\nreduce accuracy.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ChoiceBandDesc
```
Raises a move's power, but permits\nonly that move.$
```
### BattleFrontier_ExchangeServiceCorner_Text_KingsRockDesc
```
A hold item that may cause flinching\nwhen the foe is hit.$
```
### BattleFrontier_ExchangeServiceCorner_Text_FocusBandDesc
```
A hold item that occasionally\nprevents fainting.$
```
### BattleFrontier_ExchangeServiceCorner_Text_ScopeLensDesc
```
A hold item that raises the\ncritical-hit rate.$
```

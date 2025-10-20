# LilycoveCity_DepartmentStore_1F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_1F`
- **layout**: `LAYOUT_LILYCOVE_CITY_DEPARTMENT_STORE_1F`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BEAUTY` | 8,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_DepartmentStore_1F_EventScript_Greeter` | `0` |
| `LOCALID_LOTTERY_CLERK` | `OBJ_EVENT_GFX_BEAUTY` | 10,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_DepartmentStore_1F_EventScript_LotteryClerk` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 14,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_DepartmentStore_1F_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_LITTLE_GIRL` | 4,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_DepartmentStore_1F_EventScript_LittleGirl` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 3,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `LilycoveCity_DepartmentStore_1F_EventScript_PokefanM` | `0` |
| `` | `OBJ_EVENT_GFX_AZUMARILL` | 2,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `LilycoveCity_DepartmentStore_1F_EventScript_Azumarill` | `0` |

## Warps (4)
- #0 (8,7) → `MAP_LILYCOVE_CITY` warp #0
- #1 (9,7) → `MAP_LILYCOVE_CITY` warp #0
- #2 (16,1) → `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_2F` warp #0
- #3 (2,1) → `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_ELEVATOR` warp #0

## BG events / signs (1)
- (0,8) [sign] → `LilycoveCity_DepartmentStore_1F_EventScript_FloorNamesSign`

## Referenced flags (1)
- `FLAG_DAILY_PICKED_LOTO_TICKET`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8008`
- `VAR_1`
- `VAR_POKELOT_PRIZE_ITEM`
- `VAR_POKELOT_PRIZE_PLACE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `LilycoveCity_DepartmentStore_1F_Text_AllFiveDigitsMatched`
- `LilycoveCity_DepartmentStore_1F_Text_ComeBackTomorrow`
- `LilycoveCity_DepartmentStore_1F_Text_FourDigitsMatched`
- `LilycoveCity_DepartmentStore_1F_Text_LotteryCornerDrawTicket`
- `LilycoveCity_DepartmentStore_1F_Text_NoNumbersMatched`
- `LilycoveCity_DepartmentStore_1F_Text_NoRoomForThis`
- `LilycoveCity_DepartmentStore_1F_Text_PleaseVisitAgain`
- `LilycoveCity_DepartmentStore_1F_Text_PleaseVisitAgain2`
- `LilycoveCity_DepartmentStore_1F_Text_PrizeWeveBeenHolding`
- `LilycoveCity_DepartmentStore_1F_Text_ThreeDigitsMatched`
- `LilycoveCity_DepartmentStore_1F_Text_TicketMatchesPCMon`
- `LilycoveCity_DepartmentStore_1F_Text_TicketMatchesPartyMon`
- `LilycoveCity_DepartmentStore_1F_Text_TicketNumberIsXPleaseWait`
- `LilycoveCity_DepartmentStore_1F_Text_TwoDigitsMatched`

## Scripts (20)
### LilycoveCity_DepartmentStore_1F_EventScript_Greeter
```
msgbox LilycoveCity_DepartmentStore_1F_Text_WelcomeToDeptStore, MSGBOX_NPC
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_LotteryClerk
```
lock
faceplayer
dotimebasedevents
goto_if_ne VAR_POKELOT_PRIZE_ITEM, ITEM_NONE, LilycoveCity_DepartmentStore_1F_EventScript_GivePrizeFromEarlier
goto_if_set FLAG_DAILY_PICKED_LOTO_TICKET, LilycoveCity_DepartmentStore_1F_EventScript_ComeBackTomorrow
msgbox LilycoveCity_DepartmentStore_1F_Text_LotteryCornerDrawTicket, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LilycoveCity_DepartmentStore_1F_EventScript_PleaseVisitAgain
setflag FLAG_DAILY_PICKED_LOTO_TICKET
message LilycoveCity_DepartmentStore_1F_Text_PleasePickTicket
waitmessage
special RetrieveLotteryNumber
copyvar VAR_0x8008, VAR_RESULT
special BufferLottoTicketNumber
msgbox LilycoveCity_DepartmentStore_1F_Text_TicketNumberIsXPleaseWait, MSGBOX_DEFAULT
applymovement LOCALID_LOTTERY_CLERK, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
playse SE_PC_ON
special DoLotteryCornerComputerEffect
special PickLotteryCornerTicket
delay 220
special EndLotteryCornerComputerEffect
delay 10
applymovement LOCALID_LOTTERY_CLERK, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_0x8004, 0, LilycoveCity_DepartmentStore_1F_EventScript_NoMatch
incrementgamestat GAME_STAT_WON_POKEMON_LOTTERY
call_if_eq VAR_0x8006, 0, LilycoveCity_DepartmentStore_1F_EventScript_TicketMatchPartyMon
call_if_eq VAR_0x8006, 1, LilycoveCity_DepartmentStore_1F_EventScript_TicketMatchPCMon
bufferitemname STR_VAR_1, VAR_0x8005
call_if_eq VAR_0x8004, 1, LilycoveCity_DepartmentStore_1F_EventScript_TwoDigitMatch
call_if_eq VAR_0x8004, 2, LilycoveCity_DepartmentStore_1F_EventScript_ThreeDigitMatch
call_if_eq VAR_0x8004, 3, LilycoveCity_DepartmentStore_1F_EventScript_FourDigitMatch
call_if_eq VAR_0x8004, 4, LilycoveCity_DepartmentStore_1F_EventScript_FullMatch
giveitem VAR_0x8005
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStore_1F_EventScript_RecordPrizeNoRoom
special TryPutLotteryWinnerReportOnAir
goto LilycoveCity_DepartmentStore_1F_EventScript_PleaseVisitAgain2
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_TicketMatchPartyMon
```
msgbox LilycoveCity_DepartmentStore_1F_Text_TicketMatchesPartyMon, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_TicketMatchPCMon
```
msgbox LilycoveCity_DepartmentStore_1F_Text_TicketMatchesPCMon, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_ComeBackTomorrow
```
msgbox LilycoveCity_DepartmentStore_1F_Text_ComeBackTomorrow, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_PleaseVisitAgain
```
msgbox LilycoveCity_DepartmentStore_1F_Text_PleaseVisitAgain, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_NoMatch
```
msgbox LilycoveCity_DepartmentStore_1F_Text_NoNumbersMatched, MSGBOX_DEFAULT
goto LilycoveCity_DepartmentStore_1F_EventScript_PleaseVisitAgain2
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_PleaseVisitAgain2
```
msgbox LilycoveCity_DepartmentStore_1F_Text_PleaseVisitAgain2, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_TwoDigitMatch
```
msgbox LilycoveCity_DepartmentStore_1F_Text_TwoDigitsMatched, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_ThreeDigitMatch
```
msgbox LilycoveCity_DepartmentStore_1F_Text_ThreeDigitsMatched, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_FourDigitMatch
```
msgbox LilycoveCity_DepartmentStore_1F_Text_FourDigitsMatched, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_FullMatch
```
msgbox LilycoveCity_DepartmentStore_1F_Text_AllFiveDigitsMatched, MSGBOX_DEFAULT
return
```
### LilycoveCity_DepartmentStore_1F_EventScript_RecordPrizeNoRoom
```
copyvar VAR_POKELOT_PRIZE_PLACE, VAR_0x8004
copyvar VAR_POKELOT_PRIZE_ITEM, VAR_0x8005
goto LilycoveCity_DepartmentStore_1F_EventScript_NoRoomForPrize
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_NoRoomForPrize
```
msgbox LilycoveCity_DepartmentStore_1F_Text_NoRoomForThis, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_GivePrizeFromEarlier
```
msgbox LilycoveCity_DepartmentStore_1F_Text_PrizeWeveBeenHolding, MSGBOX_DEFAULT
giveitem VAR_POKELOT_PRIZE_ITEM
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStore_1F_EventScript_NoRoomForPrize
copyvar VAR_0x8004, VAR_POKELOT_PRIZE_PLACE
copyvar VAR_0x8005, VAR_POKELOT_PRIZE_ITEM
special TryPutLotteryWinnerReportOnAir
setvar VAR_POKELOT_PRIZE_ITEM, ITEM_NONE
setvar VAR_POKELOT_PRIZE_PLACE, 0
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_PokefanF
```
msgbox LilycoveCity_DepartmentStore_1F_Text_IBuyAllSortsOfThings, MSGBOX_NPC
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_LittleGirl
```
msgbox LilycoveCity_DepartmentStore_1F_Text_MomBuyingMeFurniture, MSGBOX_NPC
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_PokefanM
```
msgbox LilycoveCity_DepartmentStore_1F_Text_BuyingSomethingForAzumarill, MSGBOX_NPC
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_Azumarill
```
lock
faceplayer
waitse
playmoncry SPECIES_AZUMARILL, CRY_MODE_NORMAL
msgbox LilycoveCity_DepartmentStore_1F_Text_Azumarill, MSGBOX_DEFAULT
waitmoncry
release
end
```
### LilycoveCity_DepartmentStore_1F_EventScript_FloorNamesSign
```
msgbox LilycoveCity_DepartmentStore_1F_Text_FloorNamesSign, MSGBOX_SIGN
end
```

## Texts (8)
### LilycoveCity_DepartmentStore_1F_Text_WelcomeToDeptStore
```
Welcome to LILYCOVE DEPARTMENT STORE.$
```
### LilycoveCity_DepartmentStore_1F_Text_IBuyAllSortsOfThings
```
Whenever I come to the DEPARTMENT\nSTORE, I always end up buying all sorts\lof things because it's so fun.$
```
### LilycoveCity_DepartmentStore_1F_Text_MomBuyingMeFurniture
```
Today, my mom is going to buy me some\nnice furniture.$
```
### LilycoveCity_DepartmentStore_1F_Text_BuyingSomethingForAzumarill
```
I'm buying something for my AZUMARILL\nas a reward for winning a CONTEST.$
```
### LilycoveCity_DepartmentStore_1F_Text_Azumarill
```
AZUMARILL: Maririroo!$
```
### LilycoveCity_DepartmentStore_1F_Text_FloorNamesSign
```
1F: SERVICE COUNTER\n    LOTTERY CORNER\p2F: TRAINER'S ZONE\p3F: BATTLE COLLECTION\p4F: TM CORNER\p5F: POKé DOLL FLOOR\pROOFTOP: ROOFTOP PLAZA$
```
### LilycoveCity_DepartmentStore_1F_Text_WirelessCommIsFun
```
Wireless Communication is a\nlot of fun, isn't it?\pI think it lets you do things that\nweren't possible before.\pFor instance, you can now trade\nwith people you couldn't before.\pI think it's going to be exciting!$
```
### LilycoveCity_DepartmentStore_1F_Text_SpreadWordAboutWirelessComm
```
I want to spread the word about how\nfun Wireless Communication can be.$
```

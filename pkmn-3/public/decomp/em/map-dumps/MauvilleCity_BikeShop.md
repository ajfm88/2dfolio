# MauvilleCity_BikeShop

## Metadata
- **id**: `MAP_MAUVILLE_CITY_BIKE_SHOP`
- **layout**: `LAYOUT_MAUVILLE_CITY_BIKE_SHOP`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_2` | 2,5 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_BikeShop_EventScript_Rydel` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 7,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `MauvilleCity_BikeShop_EventScript_Assistant` | `0` |

## Warps (2)
- #0 (3,8) → `MAP_MAUVILLE_CITY` warp #2
- #1 (4,8) → `MAP_MAUVILLE_CITY` warp #2

## BG events / signs (2)
- (8,1) [sign] → `MauvilleCity_BikeShop_EventScript_MachBikeHandbook`
- (11,1) [sign] → `MauvilleCity_BikeShop_EventScript_AcroBikeHandbook`

## Referenced flags (2)
- `FLAG_DECLINED_BIKE`
- `FLAG_RECEIVED_BIKE`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (26)
### MauvilleCity_BikeShop_EventScript_Rydel
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_BIKE, MauvilleCity_BikeShop_EventScript_AskSwitchBikes
goto_if_set FLAG_DECLINED_BIKE, MauvilleCity_BikeShop_EventScript_SkipGreeting
msgbox MauvilleCity_BikeShop_Text_RydelGreeting, MSGBOX_DEFAULT
msgbox MauvilleCity_BikeShop_Text_DidYouComeFromFarAway, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, MauvilleCity_BikeShop_EventScript_YesFar
goto_if_eq VAR_RESULT, NO, MauvilleCity_BikeShop_EventScript_NotFar
end
```
### MauvilleCity_BikeShop_EventScript_SkipGreeting
```
msgbox MauvilleCity_BikeShop_Text_DidYouComeFromFarAway, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, MauvilleCity_BikeShop_EventScript_YesFar
goto_if_eq VAR_RESULT, NO, MauvilleCity_BikeShop_EventScript_NotFar
end
```
### MauvilleCity_BikeShop_EventScript_ChooseBike
```
message MauvilleCity_BikeShop_Text_ExplainBikesChooseWhichOne
waitmessage
multichoice 21, 8, MULTI_BIKE, TRUE
switch VAR_RESULT
case 0, MauvilleCity_BikeShop_EventScript_GetMachBike
case 1, MauvilleCity_BikeShop_EventScript_GetAcroBike
end
```
### MauvilleCity_BikeShop_EventScript_NotFar
```
setflag FLAG_DECLINED_BIKE
msgbox MauvilleCity_BikeShop_Text_GuessYouDontNeedBike, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_BikeShop_EventScript_YesFar
```
setflag FLAG_RECEIVED_BIKE
goto MauvilleCity_BikeShop_EventScript_ChooseBike
end
```
### MauvilleCity_BikeShop_EventScript_GetMachBike
```
msgbox MauvilleCity_BikeShop_Text_ChoseMachBike, MSGBOX_DEFAULT
giveitem ITEM_MACH_BIKE
goto MauvilleCity_BikeShop_EventScript_ComeBackToSwitchBikes
end
```
### MauvilleCity_BikeShop_EventScript_GetAcroBike
```
msgbox MauvilleCity_BikeShop_Text_ChoseAcroBike, MSGBOX_DEFAULT
giveitem ITEM_ACRO_BIKE
goto MauvilleCity_BikeShop_EventScript_ComeBackToSwitchBikes
end
```
### MauvilleCity_BikeShop_EventScript_ComeBackToSwitchBikes
```
msgbox MauvilleCity_BikeShop_Text_ComeBackToSwitchBikes, MSGBOX_DEFAULT
special SwapRegisteredBike
release
end
```
### MauvilleCity_BikeShop_EventScript_AskSwitchBikes
```
msgbox MauvilleCity_BikeShop_Text_WantToSwitchBikes, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, MauvilleCity_BikeShop_EventScript_SwitchBikes
goto_if_eq VAR_RESULT, NO, MauvilleCity_BikeShop_EventScript_KeepBike
end
```
### MauvilleCity_BikeShop_EventScript_SwitchBikes
```
msgbox MauvilleCity_BikeShop_Text_IllSwitchBikes, MSGBOX_DEFAULT
checkitem ITEM_ACRO_BIKE
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_BikeShop_EventScript_SwitchAcroForMach
checkitem ITEM_MACH_BIKE
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_BikeShop_EventScript_SwitchMachForAcro
msgbox MauvilleCity_BikeShop_Text_OhYourBikeIsInPC, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_BikeShop_EventScript_KeepBike
```
msgbox MauvilleCity_BikeShop_Text_HappyYouLikeIt, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_BikeShop_EventScript_SwitchAcroForMach
```
incrementgamestat GAME_STAT_TRADED_BIKES
msgbox MauvilleCity_BikeShop_Text_ExchangedAcroForMach, MSGBOX_DEFAULT
removeitem ITEM_ACRO_BIKE
giveitem ITEM_MACH_BIKE
goto MauvilleCity_BikeShop_EventScript_ComeBackToSwitchBikes
end
```
### MauvilleCity_BikeShop_EventScript_SwitchMachForAcro
```
incrementgamestat GAME_STAT_TRADED_BIKES
msgbox MauvilleCity_BikeShop_Text_ExchangedMachForAcro, MSGBOX_DEFAULT
removeitem ITEM_MACH_BIKE
giveitem ITEM_ACRO_BIKE
goto MauvilleCity_BikeShop_EventScript_ComeBackToSwitchBikes
end
```
### MauvilleCity_BikeShop_EventScript_Assistant
```
msgbox MauvilleCity_BikeShop_Text_HandbooksAreInBack, MSGBOX_NPC
end
```
### MauvilleCity_BikeShop_EventScript_MachBikeHandbook
```
message MauvilleCity_BikeShop_Text_MachHandbookWhichPage
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseMachHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_ChooseMachHandbookPage
```
multichoice 0, 0, MULTI_MACH_BIKE_INFO, FALSE
switch VAR_RESULT
case 0, MauvilleCity_BikeShop_EventScript_HowToRide
case 1, MauvilleCity_BikeShop_EventScript_HowToTurn
case 2, MauvilleCity_BikeShop_EventScript_SandySlopes
case 3, MauvilleCity_BikeShop_EventScript_ExitMachHandbook
case MULTI_B_PRESSED, MauvilleCity_BikeShop_EventScript_ExitMachHandbook
end
```
### MauvilleCity_BikeShop_EventScript_HowToRide
```
message MauvilleCity_BikeShop_Text_HowToRideMachBike
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseMachHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_HowToTurn
```
message MauvilleCity_BikeShop_Text_HowToTurnMachBike
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseMachHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_SandySlopes
```
message MauvilleCity_BikeShop_Text_SandySlopes
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseMachHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_ExitMachHandbook
```
release
end
```
### MauvilleCity_BikeShop_EventScript_AcroBikeHandbook
```
message MauvilleCity_BikeShop_Text_AcroHandbookWhichPage
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseAcroHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_ChooseAcroHandbookPage
```
multichoice 0, 0, MULTI_ACRO_BIKE_INFO, FALSE
switch VAR_RESULT
case 0, MauvilleCity_BikeShop_EventScript_Wheelies
case 1, MauvilleCity_BikeShop_EventScript_BunnyHops
case 2, MauvilleCity_BikeShop_EventScript_Jumps
case 3, MauvilleCity_BikeShop_EventScript_ExitAcroHandbook
case MULTI_B_PRESSED, MauvilleCity_BikeShop_EventScript_ExitAcroHandbook
end
```
### MauvilleCity_BikeShop_EventScript_Wheelies
```
message MauvilleCity_BikeShop_Text_Wheelies
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseAcroHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_BunnyHops
```
message MauvilleCity_BikeShop_Text_BunnyHops
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseAcroHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_Jumps
```
message MauvilleCity_BikeShop_Text_Jumps
waitmessage
goto MauvilleCity_BikeShop_EventScript_ChooseAcroHandbookPage
end
```
### MauvilleCity_BikeShop_EventScript_ExitAcroHandbook
```
release
end
```

## Texts (22)
### MauvilleCity_BikeShop_Text_RydelGreeting
```
Well, well, what have we here?\nA most energetic customer!\pMe? You may call me RYDEL.\nI'm the owner of this cycle shop.$
```
### MauvilleCity_BikeShop_Text_DidYouComeFromFarAway
```
RYDEL: Your RUNNING SHOES…\nThey're awfully filthy.\pDid you come from far away?$
```
### MauvilleCity_BikeShop_Text_GuessYouDontNeedBike
```
RYDEL: Is that right?\pThen, I guess you have no need for\nany of my BIKES.$
```
### MauvilleCity_BikeShop_Text_ExplainBikesChooseWhichOne
```
RYDEL: Hm, hm… … … … …\pYou're saying that you came all this\nway from LITTLEROOT?\pMy goodness!\nThat's ridiculously far!\pIf you had one of my BIKES, you could\ngo anywhere easily while feeling the\lgentle caress of the wind!\pI'll tell you what!\nI'll give you a BIKE!\pOh, wait a second!\pI forgot to tell you that there are\ntwo kinds of BIKES!\pThey are the MACH BIKE and\nthe ACRO BIKE!\pThe MACH BIKE is for cyclists who want\nto feel the wind with their bodies!\pAnd an ACRO BIKE is for those who\nprefer technical rides!\pI'm a real sweetheart, so you can\nhave whichever one you like!\pWhich one will you choose?$
```
### MauvilleCity_BikeShop_Text_ChoseMachBike
```
{PLAYER} chose the MACH BIKE.$
```
### MauvilleCity_BikeShop_Text_ChoseAcroBike
```
{PLAYER} chose the ACRO BIKE.$
```
### MauvilleCity_BikeShop_Text_ComeBackToSwitchBikes
```
RYDEL: If you get the urge to switch\nBIKES, just come see me!$
```
### MauvilleCity_BikeShop_Text_WantToSwitchBikes
```
RYDEL: Oh? Were you thinking about\nswitching BIKES?$
```
### MauvilleCity_BikeShop_Text_IllSwitchBikes
```
RYDEL: Okay, no problem!\nI'll switch BIKES for you!$
```
### MauvilleCity_BikeShop_Text_ExchangedMachForAcro
```
{PLAYER} got the MACH BIKE exchanged\nfor an ACRO BIKE.$
```
### MauvilleCity_BikeShop_Text_ExchangedAcroForMach
```
{PLAYER} got the ACRO BIKE exchanged\nfor a MACH BIKE.$
```
### MauvilleCity_BikeShop_Text_HappyYouLikeIt
```
RYDEL: Good, good!\nI'm happy that you like it!$
```
### MauvilleCity_BikeShop_Text_OhYourBikeIsInPC
```
Oh? What happened to that BIKE\nI gave you?\pOh, I get it, you stored it using your PC.\pWell, take it out of PC storage,\nand I'll be happy to exchange it!\pMay the wind always be at your back\non your adventure!$
```
### MauvilleCity_BikeShop_Text_HandbooksAreInBack
```
I'm learning about BIKES while\nI work here.\pIf you need advice on how to ride your\nBIKE, there're a couple handbooks in\lthe back.$
```
### MauvilleCity_BikeShop_Text_MachHandbookWhichPage
```
It's a handbook on the MACH BIKE.\pWhich page do you want to read?$
```
### MauvilleCity_BikeShop_Text_HowToRideMachBike
```
A BIKE moves in the direction that\nthe + Control Pad is pressed.\pIt will speed up once it gets rolling.\pTo stop, release the + Control Pad.\nThe BIKE will slow to a stop.\pWant to read a different page?$
```
### MauvilleCity_BikeShop_Text_HowToTurnMachBike
```
A MACH BIKE is speedy, but it can't\nstop very quickly.\pIt gets a little tricky to get around\na corner.\pRelease the + Control Pad a little\nbefore the corner and slow down.\pWant to read a different page?$
```
### MauvilleCity_BikeShop_Text_SandySlopes
```
There are small sandy slopes\nthroughout the HOENN region.\pThe loose, crumbly sand makes it\nimpossible to climb normally.\pBut if you have a MACH BIKE, you can\nzip up a sandy slope.\pWant to read a different page?$
```
### MauvilleCity_BikeShop_Text_AcroHandbookWhichPage
```
It's a handbook on the ACRO BIKE.\pWhich page do you want to read?$
```
### MauvilleCity_BikeShop_Text_Wheelies
```
Press the B Button while riding,\nand the front wheel lifts up.\pYou can zip around with the front\nwheel up using the + Control Pad.\pThis technique is called a wheelie.\pWant to read a different page?$
```
### MauvilleCity_BikeShop_Text_BunnyHops
```
Keeping the B Button pressed,\nyour BIKE can hop on the spot.\pThis technique is called a bunny hop.\pYou can ride while hopping, too.\pWant to read a different page?$
```
### MauvilleCity_BikeShop_Text_Jumps
```
Press the B Button and the + Control\nPad at the same time to jump.\pPress the + Control Pad to the side\nto jump sideways.\pPress it backwards to make the BIKE\nchange directions while jumping.\pWant to read a different page?$
```

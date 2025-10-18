# BattleFrontier_Lounge3

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE3`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE2`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_HIKER` | 4,6 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_Lounge3_EventScript_Gambler` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_Lounge3_EventScript_FatMan` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 3,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge3_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 5,5 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge3_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 0,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge3_EventScript_Man` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #9

## Referenced flags (8)
- `FLAG_MET_BATTLE_FRONTIER_GAMBLER`
- `FLAG_SYS_ARENA_SILVER`
- `FLAG_SYS_DOME_SILVER`
- `FLAG_SYS_FACTORY_SILVER`
- `FLAG_SYS_PALACE_SILVER`
- `FLAG_SYS_PIKE_SILVER`
- `FLAG_SYS_PYRAMID_SILVER`
- `FLAG_SYS_TOWER_SILVER`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_1`
- `VAR_FRONTIER_GAMBLER_AMOUNT_BET`
- `VAR_FRONTIER_GAMBLER_STATE`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_TEMP_1`

## Scripts (27)
### BattleFrontier_Lounge3_EventScript_Gambler
```
lock
faceplayer
goto_if_set FLAG_MET_BATTLE_FRONTIER_GAMBLER, BattleFrontier_Lounge3_EventScript_AlreadyMetGambler
call BattleFrontier_Lounge3_EventScript_CountSilverSymbols
goto_if_le VAR_0x8004, 2, BattleFrontier_Lounge3_EventScript_NotEnoughSilverSymbols
setflag FLAG_MET_BATTLE_FRONTIER_GAMBLER
msgbox BattleFrontier_Lounge3_Text_YouLookToughExplainGambling, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_AskToEnterChallenge
end
```
### BattleFrontier_Lounge3_EventScript_AskToEnterChallenge
```
special ShowFrontierGamblerLookingMessage
waitmessage
waitbuttonpress
msgbox BattleFrontier_Lounge3_Text_HowAboutEnteringEventForMe, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_Lounge3_EventScript_DeclineChallenge
msgbox BattleFrontier_Lounge3_Text_SpotMeSomeBattlePoints, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_Lounge3_EventScript_DeclineChallenge
message BattleFrontier_Lounge3_Text_HowMuchCanYouSpot
waitmessage
special ShowBattlePointsWindow
goto BattleFrontier_Lounge3_EventScript_ChooseBetAmount
end
```
### BattleFrontier_Lounge3_EventScript_ChooseBetAmount
```
multichoice 20, 4, MULTI_FRONTIER_GAMBLER_BET, FALSE
copyvar VAR_FRONTIER_GAMBLER_AMOUNT_BET, VAR_RESULT
switch VAR_RESULT
case FRONTIER_GAMBLER_BET_5, BattleFrontier_Lounge3_EventScript_Bet5
case FRONTIER_GAMBLER_BET_10, BattleFrontier_Lounge3_EventScript_Bet10
case FRONTIER_GAMBLER_BET_15, BattleFrontier_Lounge3_EventScript_Bet15
case FRONTIER_GAMBLER_BET_CANCEL, BattleFrontier_Lounge3_EventScript_CancelBet
case MULTI_B_PRESSED, BattleFrontier_Lounge3_EventScript_CancelBet
end
```
### BattleFrontier_Lounge3_EventScript_Bet5
```
setvar VAR_0x8008, BET_AMOUNT_5
goto BattleFrontier_Lounge3_EventScript_TryPlaceBet
end
```
### BattleFrontier_Lounge3_EventScript_Bet10
```
setvar VAR_0x8008, BET_AMOUNT_10
goto BattleFrontier_Lounge3_EventScript_TryPlaceBet
end
```
### BattleFrontier_Lounge3_EventScript_Bet15
```
setvar VAR_0x8008, BET_AMOUNT_15
goto BattleFrontier_Lounge3_EventScript_TryPlaceBet
end
```
### BattleFrontier_Lounge3_EventScript_TryPlaceBet
```
specialvar VAR_TEMP_1, GetFrontierBattlePoints
goto_if_ge VAR_TEMP_1, VAR_0x8008, BattleFrontier_Lounge3_EventScript_PlaceBet
msgbox BattleFrontier_Lounge3_Text_YouDontHaveEnoughPoints, MSGBOX_DEFAULT
message BattleFrontier_Lounge3_Text_HowMuchCanYouSpot
waitmessage
goto BattleFrontier_Lounge3_EventScript_ChooseBetAmount
end
```
### BattleFrontier_Lounge3_EventScript_PlaceBet
```
copyvar VAR_0x8004, VAR_0x8008
special TakeFrontierBattlePoints
setvar VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_PLACED_BET
special UpdateBattlePointsWindow
playse SE_SHOP
msgbox BattleFrontier_Lounge3_Text_ThanksOffYouGo, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_FinishBet
end
```
### BattleFrontier_Lounge3_EventScript_FinishBet
```
special ShowFrontierGamblerGoMessage
waitmessage
waitbuttonpress
special CloseBattlePointsWindow
release
end
```
### BattleFrontier_Lounge3_EventScript_CountSilverSymbols
```
setvar VAR_0x8004, 0
call_if_set FLAG_SYS_TOWER_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_DOME_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_PALACE_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_ARENA_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_FACTORY_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_PIKE_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
call_if_set FLAG_SYS_PYRAMID_SILVER, BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
return
```
### BattleFrontier_Lounge3_EventScript_AddSilverSymbolCount
```
addvar VAR_0x8004, 1
return
```
### BattleFrontier_Lounge3_EventScript_NotEnoughSilverSymbols
```
msgbox BattleFrontier_Lounge3_Text_CantYouSeeWereBusyHere, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_FaceOriginalDirection
end
```
### BattleFrontier_Lounge3_EventScript_AlreadyMetGambler
```
msgbox BattleFrontier_Lounge3_Text_Oh, MSGBOX_DEFAULT
goto_if_ge VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_PLACED_BET, BattleFrontier_Lounge3_EventScript_CheckBetResults
goto BattleFrontier_Lounge3_EventScript_AskToEnterChallenge
end
```
### BattleFrontier_Lounge3_EventScript_CheckBetResults
```
goto_if_eq VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_PLACED_BET, BattleFrontier_Lounge3_EventScript_ChallengeNotAttempted
goto_if_eq VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_WON, BattleFrontier_Lounge3_EventScript_WonChallenge
goto BattleFrontier_Lounge3_EventScript_LostChallenge
end
```
### BattleFrontier_Lounge3_EventScript_WonChallenge
```
msgbox BattleFrontier_Lounge3_Text_HelloChampHeresYourPoints, MSGBOX_DEFAULT
call_if_eq VAR_FRONTIER_GAMBLER_AMOUNT_BET, FRONTIER_GAMBLER_BET_5, BattleFrontier_Lounge3_EventScript_RewardBet5
call_if_eq VAR_FRONTIER_GAMBLER_AMOUNT_BET, FRONTIER_GAMBLER_BET_10, BattleFrontier_Lounge3_EventScript_RewardBet10
call_if_eq VAR_FRONTIER_GAMBLER_AMOUNT_BET, FRONTIER_GAMBLER_BET_15, BattleFrontier_Lounge3_EventScript_RewardBet15
msgbox BattleFrontier_Lounge3_Text_ObtainedBattlePoints, MSGBOX_GETPOINTS
special GiveFrontierBattlePoints
msgbox BattleFrontier_Lounge3_Text_ThinkOfMeForAnotherChallenge, MSGBOX_DEFAULT
setvar VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_WAITING
release
end
```
### BattleFrontier_Lounge3_EventScript_LostChallenge
```
msgbox BattleFrontier_Lounge3_Text_NiceTryCantReturnPoints, MSGBOX_DEFAULT
setvar VAR_FRONTIER_GAMBLER_STATE, FRONTIER_GAMBLER_WAITING
release
end
```
### BattleFrontier_Lounge3_EventScript_RewardBet5
```
buffernumberstring STR_VAR_1, (BET_AMOUNT_5 * 2)
setvar VAR_0x8004, (BET_AMOUNT_5 * 2)
return
```
### BattleFrontier_Lounge3_EventScript_RewardBet10
```
buffernumberstring STR_VAR_1, (BET_AMOUNT_10 * 2)
setvar VAR_0x8004, (BET_AMOUNT_10 * 2)
return
```
### BattleFrontier_Lounge3_EventScript_RewardBet15
```
buffernumberstring STR_VAR_1, (BET_AMOUNT_15 * 2)
setvar VAR_0x8004, (BET_AMOUNT_15 * 2)
return
```
### BattleFrontier_Lounge3_EventScript_ChallengeNotAttempted
```
special ShowFrontierGamblerGoMessage
waitmessage
waitbuttonpress
release
end
```
### BattleFrontier_Lounge3_EventScript_DeclineChallenge
```
msgbox BattleFrontier_Lounge3_Text_NotInterested, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge3_EventScript_CancelBet
```
special CloseBattlePointsWindow
goto BattleFrontier_Lounge3_EventScript_DeclineChallenge
end
```
### BattleFrontier_Lounge3_EventScript_Man
```
msgbox BattleFrontier_Lounge3_Text_ShouldBeTakingChallenges, MSGBOX_NPC
end
```
### BattleFrontier_Lounge3_EventScript_Woman
```
lock
faceplayer
msgbox BattleFrontier_Lounge3_Text_BackedWrongTrainer, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_FaceOriginalDirection
end
```
### BattleFrontier_Lounge3_EventScript_PokefanF
```
lock
faceplayer
msgbox BattleFrontier_Lounge3_Text_KnowWinnerWhenISeeOne, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_FaceOriginalDirection
end
```
### BattleFrontier_Lounge3_EventScript_FatMan
```
lock
faceplayer
msgbox BattleFrontier_Lounge3_Text_TrainerGoodButRattled, MSGBOX_DEFAULT
goto BattleFrontier_Lounge3_EventScript_FaceOriginalDirection
end
```
### BattleFrontier_Lounge3_EventScript_FaceOriginalDirection
```
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```

## Texts (41)
### BattleFrontier_Lounge3_Text_CantYouSeeWereBusyHere
```
…What's that you want?\pCan't you see we're kind of busy here?\nCan't your business wait till later?$
```
### BattleFrontier_Lounge3_Text_YouLookToughExplainGambling
```
…Huh?\nYou look to me like a tough TRAINER.\pHeheh…\nListen, I have this proposition.\pWe have a little group going here,\nand we play a little game with what\lgoes on in the BATTLE FRONTIER.\pThe rules are really simple.\pFirst, we pick one of the facilities\nin the BATTLE FRONTIER.\pThen, we each pick a different TRAINER\nwho's taking that facility's challenge,\land bet with our Battle Points.\pThe guy who bet on the TRAINER with\nthe best record takes all the Battle\lPoints in the pool.\pSounds simple, huh?\nSo, anyway…$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleTowerSingle
```
What I'm looking for is a TRAINER who's\ngoing to be challenging the BATTLE\lTOWER's SINGLE BATTLE ROOMS.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleTowerDouble
```
What I'm looking for is a TRAINER who's\ngoing to be challenging the BATTLE\lTOWER's DOUBLE BATTLE ROOMS.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleTowerMulti
```
What I'm looking for is a TRAINER who's\ngoing to be challenging the BATTLE\lTOWER's MULTI BATTLE ROOMS.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleDomeSingle
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lDOME's SINGLE BATTLE Tourney.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleDomeDouble
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lDOME's DOUBLE BATTLE Tourney.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleFactorySingle
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lFACTORY's Battle Swap Single Tourney.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleFactoryDouble
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lFACTORY's Battle Swap Double Tourney.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattlePalaceSingle
```
What I'm looking for is a TRAINER who's\ngoing to be challenging the BATTLE\lPALACE's SINGLE BATTLE HALLS.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattlePalaceDouble
```
What I'm looking for is a TRAINER who's\ngoing to be challenging the BATTLE\lPALACE's DOUBLE BATTLE HALLS.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattleArena
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lARENA's Set KO Tourney.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattlePike
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE PIKE's\lBattle Choice.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_ChallengeBattlePyramid
```
What I'm looking for is a TRAINER who's\ngoing to be entering the BATTLE\lPYRAMID's Battle Quest.\pBut so far, I haven't seen a TRAINER\nthat has that winning quality.$
```
### BattleFrontier_Lounge3_Text_HowAboutEnteringEventForMe
```
I'll see to it that you benefit, too.\nSo how about it?\lHow about entering that event for me?$
```
### BattleFrontier_Lounge3_Text_SpotMeSomeBattlePoints
```
All right, that's perfect.\nSo, uh… How about spotting me some\lof your Battle Points?\pTrust me, I'll show you my gratitude\nafterward.$
```
### BattleFrontier_Lounge3_Text_HowMuchCanYouSpot
```
Great, great!\nSo, how much can you spot me?$
```
### BattleFrontier_Lounge3_Text_YouDontHaveEnoughPoints
```
Oh, no, no, no!\nYou don't have enough Battle Points!\pI wish you wouldn't monkey around and\nwaste everyone's time!$
```
### BattleFrontier_Lounge3_Text_ThanksOffYouGo
```
Heheh! Thanks much!\nSo, off you go!$
```
### BattleFrontier_Lounge3_Text_GetToBattleTowerSingle
```
Get to the BATTLE TOWER's\nSINGLE BATTLE ROOMS pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleTowerDouble
```
Get to the BATTLE TOWER's\nDOUBLE BATTLE ROOMS pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleTowerMulti
```
Get to the BATTLE TOWER's\nMULTI BATTLE ROOMS pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleDomeSingle
```
Get to the BATTLE DOME's\nSINGLE BATTLE Tourney pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleDomeDouble
```
Get to the BATTLE DOME's\nDOUBLE BATTLE Tourney pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleFactorySingle
```
Get to the BATTLE FACTORY's\nBattle Swap Single Tourney pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleFactoryDouble
```
Get to the BATTLE FACTORY's\nBattle Swap Double Tourney pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattlePalaceSingle
```
Get to the BATTLE PALACE's\nSINGLE BATTLE HALLS pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattlePalaceDouble
```
Get to the BATTLE PALACE's\nDOUBLE BATTLE HALLS pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattleArena
```
Get to the BATTLE ARENA's\nSet KO Tourney pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattlePike
```
Get to the BATTLE PIKE's\nBattle Choice pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_GetToBattlePyramid
```
Get to the BATTLE PYRAMID's\nBattle Quest pronto!\pIt's a must-win situation!\nDon't blow your chance!\lBoth of our futures depend on you!$
```
### BattleFrontier_Lounge3_Text_NiceTryCantReturnPoints
```
Oh, it's you…\nNice try…\pI hate to break it to you, but I can't\nreturn your Battle Points…\pI guess we'll have to let it motivate\nus to try harder next time!$
```
### BattleFrontier_Lounge3_Text_HelloChampHeresYourPoints
```
Oh, yes!\nHello there, champ!\pI knew you could!\nI knew you would!\lWe're both big winners!\pI'll return your Battle Points and,\nof course, a little extra from me!$
```
### BattleFrontier_Lounge3_Text_ObtainedBattlePoints
```
{PLAYER} obtained\n{STR_VAR_1} Battle Points.$
```
### BattleFrontier_Lounge3_Text_ThinkOfMeForAnotherChallenge
```
If you're up for another challenge,\nplease do think of me!$
```
### BattleFrontier_Lounge3_Text_NotInterested
```
Not interested?! You shouldn't be\nso afraid to take a chance!$
```
### BattleFrontier_Lounge3_Text_Oh
```
Oh…$
```
### BattleFrontier_Lounge3_Text_BackedWrongTrainer
```
I backed the wrong TRAINER again!\pMaybe I should be battling normally\nlike everyone else…$
```
### BattleFrontier_Lounge3_Text_TrainerGoodButRattled
```
That TRAINER…\pHe's good, but he gets rattled too\neasily to survive the BATTLE DOME…$
```
### BattleFrontier_Lounge3_Text_KnowWinnerWhenISeeOne
```
Giggle!\nI know a winner when I see one!$
```
### BattleFrontier_Lounge3_Text_ShouldBeTakingChallenges
```
Those TRAINERS…\nWhat are they doing?\lThey should be taking challenges.$
```

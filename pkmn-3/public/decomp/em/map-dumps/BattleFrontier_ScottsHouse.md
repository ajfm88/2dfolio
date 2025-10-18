# BattleFrontier_ScottsHouse

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_SCOTTS_HOUSE`
- **layout**: `LAYOUT_BATTLE_FRONTIER_SCOTTS_HOUSE`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SCOTTS_HOUSE_SCOTT` | `OBJ_EVENT_GFX_SCOTT` | 2,3 | `MOVEMENT_TYPE_LOOK_AROUND` | `BattleFrontier_ScottsHouse_EventScript_Scott` | `0` |

## Warps (2)
- #0 (2,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #5
- #1 (3,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #5

## Referenced flags (22)
- `FLAG_COLLECTED_ALL_GOLD_SYMBOLS`
- `FLAG_COLLECTED_ALL_SILVER_SYMBOLS`
- `FLAG_RECEIVED_GOLD_SHIELD`
- `FLAG_RECEIVED_SILVER_SHIELD`
- `FLAG_SCOTT_GIVES_BATTLE_POINTS`
- `FLAG_SYS_ARENA_GOLD`
- `FLAG_SYS_ARENA_SILVER`
- `FLAG_SYS_DOME_GOLD`
- `FLAG_SYS_DOME_SILVER`
- `FLAG_SYS_FACTORY_GOLD`
- `FLAG_SYS_FACTORY_SILVER`
- `FLAG_SYS_PALACE_GOLD`
- `FLAG_SYS_PALACE_SILVER`
- `FLAG_SYS_PIKE_GOLD`
- `FLAG_SYS_PIKE_SILVER`
- `FLAG_SYS_PYRAMID_GOLD`
- `FLAG_SYS_PYRAMID_SILVER`
- `FLAG_SYS_TOWER_GOLD`
- `FLAG_SYS_TOWER_SILVER`
- `FLAG_TEMP_2`
- `FLAG_TEMP_3`
- `FLAG_TEMP_4`

## Referenced variables (6)
- `VAR_0x8004`
- `VAR_1`
- `VAR_FACING`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_RESULT`
- `VAR_SCOTT_STATE`

## Scripts (27)
### BattleFrontier_ScottsHouse_EventScript_Scott
```
lock
faceplayer
goto_if_set FLAG_TEMP_4, BattleFrontier_ScottsHouse_EventScript_GivenBerry
goto_if_set FLAG_TEMP_3, BattleFrontier_ScottsHouse_EventScript_GivenShield
goto_if_set FLAG_TEMP_2, BattleFrontier_ScottsHouse_EventScript_GivenBattlePoints
goto BattleFrontier_ScottsHouse_EventScript_CheckGiveItems
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckGiveItems
```
goto_if_unset FLAG_SCOTT_GIVES_BATTLE_POINTS, BattleFrontier_ScottsHouse_EventScript_WelcomeToFrontier
goto_if_unset FLAG_COLLECTED_ALL_SILVER_SYMBOLS, BattleFrontier_ScottsHouse_EventScript_CheckSilverSymbols
goto_if_unset FLAG_COLLECTED_ALL_GOLD_SYMBOLS, BattleFrontier_ScottsHouse_EventScript_CheckGoldSymbols
goto BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
```
goto_if_unset FLAG_RECEIVED_SILVER_SHIELD, BattleFrontier_ScottsHouse_EventScript_CheckGiveSilverShield
goto_if_unset FLAG_RECEIVED_GOLD_SHIELD, BattleFrontier_ScottsHouse_EventScript_CheckGiveGoldShield
goto BattleFrontier_ScottsHouse_EventScript_RandomComment
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckSilverSymbols
```
goto_if_unset FLAG_SYS_TOWER_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_DOME_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PALACE_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_ARENA_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_FACTORY_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PIKE_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PYRAMID_SILVER, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
msgbox BattleFrontier_ScottsHouse_Text_YouveCollectedAllSilverSymbols, MSGBOX_DEFAULT
giveitem ITEM_LANSAT_BERRY
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ScottsHouse_EventScript_BerryPocketFull
setflag FLAG_COLLECTED_ALL_SILVER_SYMBOLS
setflag FLAG_TEMP_4
release
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckGoldSymbols
```
goto_if_unset FLAG_SYS_TOWER_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_DOME_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PALACE_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_ARENA_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_FACTORY_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PIKE_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
goto_if_unset FLAG_SYS_PYRAMID_GOLD, BattleFrontier_ScottsHouse_EventScript_CheckGiveShield
msgbox BattleFrontier_ScottsHouse_Text_YouveCollectedAllGoldSymbols, MSGBOX_DEFAULT
giveitem ITEM_STARF_BERRY
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ScottsHouse_EventScript_BerryPocketFull
setflag FLAG_COLLECTED_ALL_GOLD_SYMBOLS
setflag FLAG_TEMP_4
release
end
```
### BattleFrontier_ScottsHouse_EventScript_BerryPocketFull
```
msgbox BattleFrontier_ScottsHouse_Text_BerryPocketStuffed, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_GivenBerry
```
msgbox BattleFrontier_ScottsHouse_Text_SoGladIBroughtYouHere, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_RandomComment
```
random 3
goto_if_eq VAR_RESULT, 1, BattleFrontier_ScottsHouse_EventScript_FrontierBrainComment
goto_if_eq VAR_RESULT, 2, BattleFrontier_ScottsHouse_EventScript_ArtisanCaveComment
msgbox BattleFrontier_ScottsHouse_Text_WhyIGoSeekingTrainers, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_FrontierBrainComment
```
msgbox BattleFrontier_ScottsHouse_Text_HaveYouMetFrontierBrain, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_ArtisanCaveComment
```
msgbox BattleFrontier_ScottsHouse_Text_MayFindWildMonsInFrontier, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckGiveSilverShield
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
frontier_set FRONTIER_DATA_LVL_MODE, FRONTIER_LVL_50
tower_get TOWER_DATA_WIN_STREAK
goto_if_ge VAR_RESULT, 50, BattleFrontier_ScottsHouse_EventScript_GiveSilverShield
frontier_set FRONTIER_DATA_LVL_MODE, FRONTIER_LVL_OPEN
tower_get TOWER_DATA_WIN_STREAK
goto_if_ge VAR_RESULT, 50, BattleFrontier_ScottsHouse_EventScript_GiveSilverShield
goto BattleFrontier_ScottsHouse_EventScript_RandomComment
end
```
### BattleFrontier_ScottsHouse_EventScript_GiveSilverShield
```
msgbox BattleFrontier_ScottsHouse_Text_Beat50TrainersInARow, MSGBOX_DEFAULT
givedecoration DECOR_SILVER_SHIELD
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ScottsHouse_EventScript_NoRoomForShield
setflag FLAG_RECEIVED_SILVER_SHIELD
setflag FLAG_TEMP_3
goto BattleFrontier_ScottsHouse_EventScript_GivenShield
end
```
### BattleFrontier_ScottsHouse_EventScript_NoRoomForShield
```
msgbox BattleFrontier_ScottsHouse_Text_ComeBackForThisLater, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_GivenShield
```
msgbox BattleFrontier_ScottsHouse_Text_ExpectingToHearEvenGreaterThings, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_CheckGiveGoldShield
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
frontier_set FRONTIER_DATA_LVL_MODE, FRONTIER_LVL_50
tower_get TOWER_DATA_WIN_STREAK
goto_if_ge VAR_RESULT, 100, BattleFrontier_ScottsHouse_EventScript_GiveGoldShield
frontier_set FRONTIER_DATA_LVL_MODE, FRONTIER_LVL_OPEN
tower_get TOWER_DATA_WIN_STREAK
goto_if_ge VAR_RESULT, 100, BattleFrontier_ScottsHouse_EventScript_GiveGoldShield
goto BattleFrontier_ScottsHouse_EventScript_RandomComment
end
```
### BattleFrontier_ScottsHouse_EventScript_GiveGoldShield
```
msgbox BattleFrontier_ScottsHouse_Text_Beat100TrainersInARow, MSGBOX_DEFAULT
givedecoration DECOR_GOLD_SHIELD
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_ScottsHouse_EventScript_NoRoomForShield
setflag FLAG_RECEIVED_GOLD_SHIELD
setflag FLAG_TEMP_3
goto BattleFrontier_ScottsHouse_EventScript_GivenShield
end
```
### BattleFrontier_ScottsHouse_EventScript_GivenBattlePoints
```
msgbox BattleFrontier_ScottsHouse_Text_ExpectingGreatThings, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ScottsHouse_EventScript_WelcomeToFrontier
```
msgbox BattleFrontier_ScottsHouse_Text_WelcomeToBattleFrontier, MSGBOX_DEFAULT
closemessage
delay 30
call_if_eq VAR_FACING, DIR_NORTH, BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayNorth
call_if_eq VAR_FACING, DIR_SOUTH, BattleFrontier_ScottsHouse_EventScript_ScottFaceAwaySouth
call_if_eq VAR_FACING, DIR_EAST, BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayEast
call_if_eq VAR_FACING, DIR_WEST, BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayWest
msgbox BattleFrontier_ScottsHouse_Text_HowMuchEffortItTookToMakeReal, MSGBOX_DEFAULT
applymovement LOCALID_SCOTTS_HOUSE_SCOTT, Common_Movement_FacePlayer
waitmovement 0
msgbox BattleFrontier_ScottsHouse_Text_HaveThisAsMementoOfOurPathsCrossing, MSGBOX_DEFAULT
goto_if_eq VAR_SCOTT_STATE, 13, BattleFrontier_ScottsHouse_EventScript_Give4BattlePoints
goto_if_ge VAR_SCOTT_STATE, 9, BattleFrontier_ScottsHouse_EventScript_Give3BattlePoints
goto_if_ge VAR_SCOTT_STATE, 6, BattleFrontier_ScottsHouse_EventScript_Give2BattlePoints
goto BattleFrontier_ScottsHouse_EventScript_Give1BattlePoint
end
```
### BattleFrontier_ScottsHouse_EventScript_Give4BattlePoints
```
buffernumberstring STR_VAR_1, 4
setvar VAR_0x8004, 4
goto BattleFrontier_ScottsHouse_EventScript_GiveBattlePoints
end
```
### BattleFrontier_ScottsHouse_EventScript_Give3BattlePoints
```
buffernumberstring STR_VAR_1, 3
setvar VAR_0x8004, 3
goto BattleFrontier_ScottsHouse_EventScript_GiveBattlePoints
end
```
### BattleFrontier_ScottsHouse_EventScript_Give2BattlePoints
```
buffernumberstring STR_VAR_1, 2
setvar VAR_0x8004, 2
goto BattleFrontier_ScottsHouse_EventScript_GiveBattlePoints
end
```
### BattleFrontier_ScottsHouse_EventScript_Give1BattlePoint
```
buffernumberstring STR_VAR_1, 1
setvar VAR_0x8004, 1
goto BattleFrontier_ScottsHouse_EventScript_GiveBattlePoints
end
```
### BattleFrontier_ScottsHouse_EventScript_GiveBattlePoints
```
special GiveFrontierBattlePoints
msgbox BattleFrontier_ScottsHouse_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
msgbox BattleFrontier_ScottsHouse_Text_ExplainBattlePoints, MSGBOX_DEFAULT
setflag FLAG_SCOTT_GIVES_BATTLE_POINTS
setflag FLAG_TEMP_2
release
end
```
### BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayNorth
```
applymovement LOCALID_SCOTTS_HOUSE_SCOTT, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### BattleFrontier_ScottsHouse_EventScript_ScottFaceAwaySouth
```
applymovement LOCALID_SCOTTS_HOUSE_SCOTT, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayEast
```
applymovement LOCALID_SCOTTS_HOUSE_SCOTT, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### BattleFrontier_ScottsHouse_EventScript_ScottFaceAwayWest
```
applymovement LOCALID_SCOTTS_HOUSE_SCOTT, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```

## Texts (17)
### BattleFrontier_ScottsHouse_Text_WelcomeToBattleFrontier
```
SCOTT: Well, hello and welcome!\nHeheh… Sorry about the cramped space.\pAnyway, {PLAYER}{KUN}, let me formally\nwelcome you to the BATTLE FRONTIER.\pThis is my dream come true.\nIt took me years and years, but I've\lfinally given shape to my dream.$
```
### BattleFrontier_ScottsHouse_Text_HowMuchEffortItTookToMakeReal
```
On reflection, it was a terribly long\njourney…\pI left home alone on a quest to find\nstrong TRAINERS.\pNo one can imagine how much effort\nor time it took to make this real.$
```
### BattleFrontier_ScottsHouse_Text_HaveThisAsMementoOfOurPathsCrossing
```
But that's all in the past.\nNo point dwelling on that!\pAll I want for you is to enjoy battling\nto your heart's content here.\p{PLAYER}{KUN}, I want you to have this\nas a memento for all the time our\lpaths crossed on our journeys.$
```
### BattleFrontier_ScottsHouse_Text_ObtainedXBattlePoints
```
{PLAYER} obtained\n{STR_VAR_1} Battle Point(s).$
```
### BattleFrontier_ScottsHouse_Text_ExplainBattlePoints
```
SCOTT: You can check your Battle\nPoints on your FRONTIER PASS.\pThe more success you have here at\nthe BATTLE FRONTIER, the more Battle\lPoints you will collect.\pUse your Battle Points the way you\nsee fit, like trading them for items.$
```
### BattleFrontier_ScottsHouse_Text_ExpectingGreatThings
```
I'm expecting great things from you!$
```
### BattleFrontier_ScottsHouse_Text_WhyIGoSeekingTrainers
```
SCOTT: Every TRAINER is an individual.\nThey all lead lives of their own.\pBut when they're in a battle,\nit doesn't matter who they are.\pThey're all the same!\pI love the purity of battle,\nwhere everyone is equal.\pThat's why I go everywhere seeking\nTRAINERS who are serious about\lbattling, and invite them here.$
```
### BattleFrontier_ScottsHouse_Text_HaveYouMetFrontierBrain
```
SCOTT: Have you met any of\nthe FRONTIER BRAINS?\pBetter yet, have you obtained any\nsymbols from them?\pI handpicked the FRONTIER BRAINS\nas the toughest TRAINERS anywhere.\pBut I'm sure that seeing how tough\nyou are will startle even them!$
```
### BattleFrontier_ScottsHouse_Text_MayFindWildMonsInFrontier
```
SCOTT: You don't just train for battle,\nright?\pI think I remember you working on\na POKéDEX as well.\pWell, guess what?\pYou may run into wild POKéMON in\nthe BATTLE FRONTIER somewhere…\lFufufu!$
```
### BattleFrontier_ScottsHouse_Text_YouveCollectedAllSilverSymbols
```
SCOTT: Are you enjoying things in\nthe BATTLE FRONTIER?\p…Wait a second…\nOh!\pYour FRONTIER PASS!\nYou've collected the full set\lof silver symbols!\pThat's more than impressive!\nYou are tough, just as I suspected!\pNormally, I wouldn't do something\nlike this, but this is a special time!\pI want you to have this.\nI'm sure you can put it to proper use.$
```
### BattleFrontier_ScottsHouse_Text_YouveCollectedAllGoldSymbols
```
SCOTT: I hope you're enjoying\neverything in the BATTLE FRONTIER.\p…Wait a second…\nOh, my disbelieving eyes!\pYour FRONTIER PASS!\nYou've gathered up the full set\lof gold symbols!\pThat's more than stupendous!\nYou're incredible, just as I suspected!\p… … … … … …\p{PLAYER}, you've got to accept this!\pI think you will be able to\nappreciate the value of my gift!$
```
### BattleFrontier_ScottsHouse_Text_SoGladIBroughtYouHere
```
I must say I have the gift of knowing\na good TRAINER when I see one.\pI'm so glad I had the foresight to\nbring you here!$
```
### BattleFrontier_ScottsHouse_Text_BerryPocketStuffed
```
Your BERRY POCKET seems to\nbe stuffed.$
```
### BattleFrontier_ScottsHouse_Text_Beat50TrainersInARow
```
SCOTT: Oh, I heard about you!\nHow you ruled the BATTLE TOWER!\lYou beat over 50 TRAINERS in a row?\pThat's fantastic!\nI want you to have this!$
```
### BattleFrontier_ScottsHouse_Text_Beat100TrainersInARow
```
SCOTT: Oh, my! I heard about you!\nHow you overwhelmed the BATTLE TOWER!\lYou beat over 100 TRAINERS in a row?\pThat's ridiculously spectacular!\nYou've got to have this!$
```
### BattleFrontier_ScottsHouse_Text_ExpectingToHearEvenGreaterThings
```
I'll be expecting to hear even greater\nthings about you now!$
```
### BattleFrontier_ScottsHouse_Text_ComeBackForThisLater
```
Oops, well, if you have too much\nstuff, come back for this later.$
```

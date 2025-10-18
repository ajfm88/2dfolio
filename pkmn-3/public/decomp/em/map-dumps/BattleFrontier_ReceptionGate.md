# BattleFrontier_ReceptionGate

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_RECEPTION_GATE`
- **layout**: `LAYOUT_BATTLE_FRONTIER_RECEPTION_GATE`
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
| `LOCALID_FRONTIER_RECEPTION_GREETER` | `OBJ_EVENT_GFX_TEALA` | 0,11 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_ReceptionGate_EventScript_Greeter` | `0` |
| `LOCALID_FRONTIER_RECEPTION_GUIDE` | `OBJ_EVENT_GFX_TEALA` | 8,11 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_ReceptionGate_EventScript_FacilityGuide` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 8,4 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_ReceptionGate_EventScript_RulesGuide` | `0` |
| `LOCALID_FRONTIER_RECEPTION_SCOTT` | `OBJ_EVENT_GFX_SCOTT` | 4,5 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_BATTLE_FRONTIER_RECEPTION_GATE_SCOTT` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 0,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_ReceptionGate_EventScript_FrontierPassGuide` | `0` |

## Warps (2)
- #0 (4,13) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #8
- #1 (4,1) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #9

## Referenced flags (2)
- `FLAG_LANDMARK_BATTLE_FRONTIER`
- `FLAG_SYS_FRONTIER_PASS`

## Referenced variables (3)
- `VAR_0x8004`
- `VAR_HAS_ENTERED_BATTLE_FRONTIER`
- `VAR_RESULT`

## Scripts (39)
### BattleFrontier_ReceptionGate_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_ReceptionGate_OnFrame
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_ReceptionGate_OnTransition
```
### BattleFrontier_ReceptionGate_OnTransition
```
setflag FLAG_LANDMARK_BATTLE_FRONTIER
end
```
### BattleFrontier_ReceptionGate_OnFrame
```
map_script_2 VAR_HAS_ENTERED_BATTLE_FRONTIER, 0, BattleFrontier_ReceptionGate_EventScript_FirstTimeEntering
```
### BattleFrontier_ReceptionGate_EventScript_FirstTimeEntering
```
lockall
setvar VAR_HAS_ENTERED_BATTLE_FRONTIER, 1
playse SE_PIN
applymovement LOCALID_FRONTIER_RECEPTION_GREETER, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_FRONTIER_RECEPTION_GREETER, Common_Movement_Delay48
waitmovement 0
msgbox BattleFrontier_ReceptionGate_Text_FirstTimeHereThisWay, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, BattleFrontier_ReceptionGate_Movement_PlayerApproachCounter
waitmovement 0
goto BattleFrontier_ReceptionGate_EventScript_ScottScene
end
```
### BattleFrontier_ReceptionGate_EventScript_ScottScene
```
msgbox BattleFrontier_ReceptionGate_Text_WelcomeToBattleFrontier, MSGBOX_DEFAULT
msgbox BattleFrontier_ReceptionGate_Text_IssueFrontierPass, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_ITEM
message BattleFrontier_ReceptionGate_Text_ObtainedFrontierPass
waitfanfare
waitmessage
msgbox BattleFrontier_ReceptionGate_Text_PlacedTrainerCardInFrontierPass, MSGBOX_DEFAULT
setflag FLAG_SYS_FRONTIER_PASS
msgbox BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier, MSGBOX_DEFAULT
msgbox BattleFrontier_ReceptionGate_Text_IfItIsntPlayerYouCame, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_FRONTIER_RECEPTION_GREETER, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_FRONTIER_RECEPTION_GUIDE, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
playse SE_PIN
applymovement LOCALID_FRONTIER_RECEPTION_GREETER, Common_Movement_ExclamationMark
applymovement LOCALID_FRONTIER_RECEPTION_GUIDE, Common_Movement_ExclamationMark
applymovement LOCALID_PLAYER, Common_Movement_ExclamationMark
waitmovement 0
msgbox BattleFrontier_ReceptionGate_Text_OhMrScottGoodDay, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_FRONTIER_RECEPTION_GREETER, BattleFrontier_ReceptionGate_Movement_GreeterFaceScott
applymovement LOCALID_FRONTIER_RECEPTION_GUIDE, BattleFrontier_ReceptionGate_Movement_FacilityGuideFaceScott
applymovement LOCALID_PLAYER, BattleFrontier_ReceptionGate_Movement_PlayerFaceScott
applymovement LOCALID_FRONTIER_RECEPTION_SCOTT, BattleFrontier_ReceptionGate_Movement_ScottEnter
waitmovement 0
msgbox BattleFrontier_ReceptionGate_Text_ScottGreatToSeeYouHere, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_FRONTIER_RECEPTION_SCOTT, BattleFrontier_ReceptionGate_Movement_ScottExit
waitmovement 0
removeobject LOCALID_FRONTIER_RECEPTION_SCOTT
releaseall
end
```
### BattleFrontier_ReceptionGate_Movement_PlayerApproachCounter
```
walk_up
walk_up
walk_left
walk_left
step_end
```
### BattleFrontier_ReceptionGate_Movement_PlayerFaceScott
```
delay_16
delay_16
delay_16
delay_8
walk_in_place_faster_right
step_end
```
### BattleFrontier_ReceptionGate_Movement_WalkDown
```
walk_down
walk_down
step_end
```
### BattleFrontier_ReceptionGate_Movement_ScottEnter
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_left
step_end
```
### BattleFrontier_ReceptionGate_Movement_ScottExit
```
walk_right
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_ReceptionGate_Movement_GreeterFaceScott
```
delay_16
delay_16
delay_16
delay_8
walk_in_place_faster_right
step_end
```
### BattleFrontier_ReceptionGate_Movement_FacilityGuideFaceScott
```
delay_16
delay_16
delay_16
delay_8
walk_in_place_faster_left
step_end
```
### BattleFrontier_ReceptionGate_EventScript_Greeter
```
lock
faceplayer
msgbox BattleFrontier_ReceptionGate_Text_WelcomeToBattleFrontier, MSGBOX_DEFAULT
msgbox BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ReceptionGate_EventScript_FacilityGuide
```
lock
faceplayer
msgbox BattleFrontier_ReceptionGate_Text_YourGuideToFacilities, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
```
message BattleFrontier_ReceptionGate_Text_LearnAboutWhich2
waitmessage
setvar VAR_0x8004, SCROLL_MULTI_BF_RECEPTIONIST
special ShowScrollableMultichoice
switch VAR_RESULT
case 0, BattleFrontier_ReceptionGate_EventScript_BattleTower
case 1, BattleFrontier_ReceptionGate_EventScript_BattleDome
case 2, BattleFrontier_ReceptionGate_EventScript_BattlePalace
case 3, BattleFrontier_ReceptionGate_EventScript_BattleArena
case 4, BattleFrontier_ReceptionGate_EventScript_BattleFactory
case 5, BattleFrontier_ReceptionGate_EventScript_BattlePike
case 6, BattleFrontier_ReceptionGate_EventScript_BattlePyramid
case 7, BattleFrontier_ReceptionGate_EventScript_RankingHall
case 8, BattleFrontier_ReceptionGate_EventScript_ExchangeCorner
case 9, BattleFrontier_ReceptionGate_EventScript_ExitFacilityGuide
case MULTI_B_PRESSED, BattleFrontier_ReceptionGate_EventScript_ExitFacilityGuide
end
```
### BattleFrontier_ReceptionGate_EventScript_BattleTower
```
msgbox BattleFrontier_ReceptionGate_Text_BattleTowerInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattleDome
```
msgbox BattleFrontier_ReceptionGate_Text_BattleDomeInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattlePalace
```
msgbox BattleFrontier_ReceptionGate_Text_BattlePalaceInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattleArena
```
msgbox BattleFrontier_ReceptionGate_Text_BattleArenaInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattleFactory
```
msgbox BattleFrontier_ReceptionGate_Text_BattleFactoryInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattlePike
```
msgbox BattleFrontier_ReceptionGate_Text_BattlePikeInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattlePyramid
```
msgbox BattleFrontier_ReceptionGate_Text_BattlePyramidInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_RankingHall
```
msgbox BattleFrontier_ReceptionGate_Text_RankingHallInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ExchangeCorner
```
msgbox BattleFrontier_ReceptionGate_Text_ExchangeCornerInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFacilityToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ExitFacilityGuide
```
msgbox BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ReceptionGate_EventScript_RulesGuide
```
lock
faceplayer
msgbox BattleFrontier_ReceptionGate_Text_YourGuideToRules, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
```
message BattleFrontier_ReceptionGate_Text_LearnAboutWhat
waitmessage
multichoice 15, 0, MULTI_FRONTIER_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_ReceptionGate_EventScript_LevelMode
case 1, BattleFrontier_ReceptionGate_EventScript_Level50
case 2, BattleFrontier_ReceptionGate_EventScript_OpenLevel
case 3, BattleFrontier_ReceptionGate_EventScript_MonEntry
case 4, BattleFrontier_ReceptionGate_EventScript_HoldItems
case 5, BattleFrontier_ReceptionGate_EventScript_ExitRulesGuide
case MULTI_B_PRESSED, BattleFrontier_ReceptionGate_EventScript_ExitRulesGuide
end
```
### BattleFrontier_ReceptionGate_EventScript_LevelMode
```
msgbox BattleFrontier_ReceptionGate_Text_LevelModeInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_Level50
```
msgbox BattleFrontier_ReceptionGate_Text_Level50Info, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_OpenLevel
```
msgbox BattleFrontier_ReceptionGate_Text_OpenLevelInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_MonEntry
```
msgbox BattleFrontier_ReceptionGate_Text_MonEntryInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_HoldItems
```
msgbox BattleFrontier_ReceptionGate_Text_HoldItemsInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseRuleToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ExitRulesGuide
```
msgbox BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_ReceptionGate_EventScript_FrontierPassGuide
```
lock
faceplayer
msgbox BattleFrontier_ReceptionGate_Text_YourGuideToFrontierPass, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFrontierPassInfoToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ChooseFrontierPassInfoToLearnAbout
```
message BattleFrontier_ReceptionGate_Text_LearnAboutWhich1
waitmessage
multichoice 16, 4, MULTI_FRONTIER_PASS_INFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_ReceptionGate_EventScript_Symbols
case 1, BattleFrontier_ReceptionGate_EventScript_RecordBattle
case 2, BattleFrontier_ReceptionGate_EventScript_BattlePoints
case 3, BattleFrontier_ReceptionGate_EventScript_ExitFrontierPassGuide
case MULTI_B_PRESSED, BattleFrontier_ReceptionGate_EventScript_ExitFrontierPassGuide
end
```
### BattleFrontier_ReceptionGate_EventScript_Symbols
```
msgbox BattleFrontier_ReceptionGate_Text_SymbolsInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFrontierPassInfoToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_RecordBattle
```
msgbox BattleFrontier_ReceptionGate_Text_RecordedBattleInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFrontierPassInfoToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_BattlePoints
```
msgbox BattleFrontier_ReceptionGate_Text_BattlePointsInfo, MSGBOX_DEFAULT
goto BattleFrontier_ReceptionGate_EventScript_ChooseFrontierPassInfoToLearnAbout
end
```
### BattleFrontier_ReceptionGate_EventScript_ExitFrontierPassGuide
```
msgbox BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier, MSGBOX_DEFAULT
release
end
```

## Texts (32)
### BattleFrontier_ReceptionGate_Text_FirstTimeHereThisWay
```
Is it your first time here?\nPlease step this way!$
```
### BattleFrontier_ReceptionGate_Text_WelcomeToBattleFrontier
```
The front lines of POKéMON battling!\nWelcome to the BATTLE FRONTIER!$
```
### BattleFrontier_ReceptionGate_Text_IssueFrontierPass
```
For a first-time visitor, we issue\nthe FRONTIER PASS.\pIt's for use at all the facilities\nin the BATTLE FRONTIER.\pHere you are!$
```
### BattleFrontier_ReceptionGate_Text_ObtainedFrontierPass
```
{PLAYER} obtained\nthe FRONTIER PASS.$
```
### BattleFrontier_ReceptionGate_Text_PlacedTrainerCardInFrontierPass
```
{PLAYER} placed the TRAINER CARD\nin the FRONTIER PASS.$
```
### BattleFrontier_ReceptionGate_Text_EnjoyBattleFrontier
```
We hope you enjoy all that the BATTLE\nFRONTIER has to offer!$
```
### BattleFrontier_ReceptionGate_Text_IfItIsntPlayerYouCame
```
???: Well, if it isn't {PLAYER}{KUN}!\nYou came out here!$
```
### BattleFrontier_ReceptionGate_Text_OhMrScottGoodDay
```
GUIDE: Oh! MR. SCOTT, sir!\nGood day to you, sir!$
```
### BattleFrontier_ReceptionGate_Text_ScottGreatToSeeYouHere
```
SCOTT: It's great to see you here,\nit really is!\pI hope you'll take your time and\nexplore everywhere.\pNaturally, I hope you'll also experience\nthe pure essence of battling.\pI also have my quarters here, so feel\nfree to visit if you have time.$
```
### BattleFrontier_ReceptionGate_Text_YourGuideToFacilities
```
I'm your guide to the various facilities\nhere in the BATTLE FRONTIER.$
```
### BattleFrontier_ReceptionGate_Text_LearnAboutWhich2
```
Which would you like to learn about?$
```
### BattleFrontier_ReceptionGate_Text_BattleTowerInfo
```
It is the gigantic tower considered\nto be the BATTLE FRONTIER's symbol.\pThere are four kinds of BATTLE ROOMS\nin the tower for SINGLE, DOUBLE, MULTI,\land LINK MULTI BATTLES.$
```
### BattleFrontier_ReceptionGate_Text_BattleDomeInfo
```
The BATTLE DOME is the large building\nshaped like a huge egg.\pEvents named Battle Tourneys are held\nin this facility.\pThe Battle Tourneys are offered in\ntwo courses--for SINGLE and DOUBLE\lBATTLES.$
```
### BattleFrontier_ReceptionGate_Text_BattlePalaceInfo
```
The BATTLE PALACE is the red building\non the right of the BATTLE FRONTIER.\pThere are two kinds of BATTLE HALLS\nfor SINGLE and DOUBLE BATTLES.$
```
### BattleFrontier_ReceptionGate_Text_BattleArenaInfo
```
The BATTLE ARENA is the dojo-like\nbuilding at the center-right of\lthe BATTLE FRONTIER.\pAn event called the Set KO Tourney\ntakes place at the BATTLE ARENA.$
```
### BattleFrontier_ReceptionGate_Text_BattleFactoryInfo
```
The BATTLE FACTORY is the large\nbuilding that is the closest to us.\pAn event called the Battle Swap\nis conducted there.\pThe Battle Swap event is offered in\ntwo courses for SINGLE and DOUBLE\lBATTLES.$
```
### BattleFrontier_ReceptionGate_Text_BattlePikeInfo
```
The BATTLE PIKE is the building shaped\nlike a POKéMON at the center-left of\lthe BATTLE FRONTIER.\pAn event called the Battle Choice\nis conducted there.$
```
### BattleFrontier_ReceptionGate_Text_BattlePyramidInfo
```
The BATTLE PYRAMID is the enormous\npyramid.\pAn event called the Battle Quest\nis conducted there.$
```
### BattleFrontier_ReceptionGate_Text_RankingHallInfo
```
The RANKING HALL is located near\nthe BATTLE TOWER.\pThere, you may see the most fantastic\nrecords left by the TRAINERS that\ltook on the many challenges of\lthe BATTLE FRONTIER.$
```
### BattleFrontier_ReceptionGate_Text_ExchangeCornerInfo
```
The EXCHANGE SERVICE CORNER is near\nthe BATTLE TOWER.\pThe Battle Points you have earned in\nthe BATTLE FRONTIER may be exchanged\lfor fabulous prizes there.$
```
### BattleFrontier_ReceptionGate_Text_YourGuideToRules
```
I'm your guide to the basic rules that\nare common to all the challenges\loffered by the facilities in the BATTLE\lFRONTIER.$
```
### BattleFrontier_ReceptionGate_Text_LearnAboutWhat
```
What would you like to learn about?$
```
### BattleFrontier_ReceptionGate_Text_LevelModeInfo
```
All the challenges at the BATTLE\nFRONTIER's facilities come in\ltwo courses--Level 50 and Open Level.$
```
### BattleFrontier_ReceptionGate_Text_Level50Info
```
The Level 50 course is open to POKéMON\nup to and including Level 50.\pPlease keep in mind, however, that\nno TRAINER you face will have any\lPOKéMON below Level 50.\pThis course is the entry level for\nbattles at the BATTLE FRONTIER.\pTo begin, we hope you will challenge\nthis course.$
```
### BattleFrontier_ReceptionGate_Text_OpenLevelInfo
```
The Open Level course places no limit\non the levels of POKéMON entering\lchallenges.\pThe levels of your opponents will\nbe adjusted to match the levels of\lyour POKéMON.\pHowever, no TRAINER you face will\nhave any POKéMON below Level 60.$
```
### BattleFrontier_ReceptionGate_Text_MonEntryInfo
```
Virtually any kind of POKéMON may take\non the challenges at all facilities.\pEGGS and certain kinds of POKéMON,\nhowever, are not permitted.\pThe numbers of POKéMON required for\nchallenges will depend on the facility.\pAt all facilities, however, two or more\nof the same kind of POKéMON are not\lpermitted.$
```
### BattleFrontier_ReceptionGate_Text_HoldItemsInfo
```
When entering a challenge at a BATTLE\nFRONTIER facility, POKéMON may not\lbe holding the same kind of item.\pPlease make sure that all POKéMON\nentering a challenge are holding\ldifferent items.$
```
### BattleFrontier_ReceptionGate_Text_YourGuideToFrontierPass
```
I'm your guide to the FRONTIER PASS.$
```
### BattleFrontier_ReceptionGate_Text_LearnAboutWhich1
```
Which would you like to learn about?$
```
### BattleFrontier_ReceptionGate_Text_SymbolsInfo
```
There are seven facilities at\nthe BATTLE FRONTIER.\pTRAINERS who gain recognition for\ntheir abilities may be rewarded with\lsymbols from each of the facilities.\pTo earn a symbol, TRAINERS may need\nto defeat other TRAINERS in a row,\land may need to win events repeatedly.\pIt's certainly not easy to win symbols.\nI wish you the best of luck!$
```
### BattleFrontier_ReceptionGate_Text_RecordedBattleInfo
```
It is possible to record one battle\non your FRONTIER PASS.\pYou may record a battle you had with\na friend or friends.\pOr you may record a battle conducted\nat the BATTLE FRONTIER excluding\lmatches at the BATTLE PIKE or\lthe BATTLE PYRAMID.\pYou may choose to record your match\nat the end of a battle.$
```
### BattleFrontier_ReceptionGate_Text_BattlePointsInfo
```
Battle Points are rewards given to\nTRAINERS who battled outstandingly\lat the BATTLE FRONTIER.\pYou may trade in your Battle Points\nfor prizes at the EXCHANGE SERVICE\lCORNER.$
```

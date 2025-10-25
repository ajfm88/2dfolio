# SootopolisCity_MysteryEventsHouse_1F

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_1F`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_1F`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MYSTERY_EVENTS_OLD_MAN` | `OBJ_EVENT_GFX_OLD_MAN` | 6,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_MysteryEventsHouse_1F_EventScript_OldMan` | `0` |

## Warps (3)
- #0 (3,7) → `MAP_SOOTOPOLIS_CITY` warp #12
- #1 (4,7) → `MAP_SOOTOPOLIS_CITY` warp #12
- #2 (3,1) → `MAP_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_B1F` warp #0

## Referenced variables (5)
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (24)
### SootopolisCity_MysteryEventsHouse_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, SootopolisCity_MysteryEventsHouse_1F_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, SootopolisCity_MysteryEventsHouse_1F_OnFrame
```
### SootopolisCity_MysteryEventsHouse_1F_OnTransition
```
frontier_checkvisittrainer
call_if_eq VAR_RESULT, 0, SootopolisCity_MysteryEventsHouse_1F_EventScript_SetTrainerVisitingLayout
call_if_ne VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 0, SootopolisCity_MysteryEventsHouse_1F_EventScript_MoveOldManToDoor
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_SetTrainerVisitingLayout
```
setvar VAR_TEMP_1, 1
setobjectxyperm LOCALID_MYSTERY_EVENTS_OLD_MAN, 3, 2
setobjectmovementtype LOCALID_MYSTERY_EVENTS_OLD_MAN, MOVEMENT_TYPE_FACE_DOWN
setmaplayoutindex LAYOUT_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_1F_STAIRS_UNBLOCKED
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_MoveOldManToDoor
```
setobjectxyperm LOCALID_MYSTERY_EVENTS_OLD_MAN, 2, 2
setobjectmovementtype LOCALID_MYSTERY_EVENTS_OLD_MAN, MOVEMENT_TYPE_FACE_RIGHT
return
```
### SootopolisCity_MysteryEventsHouse_1F_OnFrame
```
map_script_2 VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 1, SootopolisCity_MysteryEventsHouse_1F_EventScript_OldManCommentOnBattle
map_script_2 VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 2, SootopolisCity_MysteryEventsHouse_1F_EventScript_OldManCommentOnBattle
map_script_2 VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 3, SootopolisCity_MysteryEventsHouse_1F_EventScript_OldManCommentOnBattle
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_OldManCommentOnBattle
```
lockall
applymovement LOCALID_PLAYER, SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerExitStairs
waitmovement 0
applymovement LOCALID_MYSTERY_EVENTS_OLD_MAN, SootopolisCity_MysteryEventsHouse_1F_Movement_OldManWalkBehindPlayer
waitmovement 0
copyobjectxytoperm LOCALID_MYSTERY_EVENTS_OLD_MAN
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
call_if_eq VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 1, SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleWonComment
call_if_eq VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 2, SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleLostComment
call_if_eq VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 3, SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleTiedComment
special LoadPlayerParty
setvar VAR_SOOTOPOLIS_MYSTERY_EVENTS_STATE, 0
releaseall
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleWonComment
```
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_ThatWasSuperlative, MSGBOX_DEFAULT
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleLostComment
```
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_TooBadForYou, MSGBOX_DEFAULT
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_BattleTiedComment
```
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_BrilliantStandoff, MSGBOX_DEFAULT
return
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerExitStairs
```
walk_down
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_OldManWalkBehindPlayer
```
walk_right
walk_in_place_faster_down
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_OldMan
```
lock
faceplayer
frontier_checkvisittrainer
goto_if_eq VAR_RESULT, 1, SootopolisCity_MysteryEventsHouse_1F_EventScript_InvalidVisitingTrainer
goto_if_eq VAR_TEMP_1, 1, SootopolisCity_MysteryEventsHouse_1F_EventScript_TrainerVisiting
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_OnlyAmusementWatchingBattles, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_InvalidVisitingTrainer
```
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_OnlyAmusementWatchingBattles, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_TrainerVisiting
```
special SavePlayerParty
special BufferEReaderTrainerName
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_ChallengeVisitingTrainer, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, SootopolisCity_MysteryEventsHouse_1F_EventScript_DeclineBattle
call SootopolisCity_MysteryEventsHouse_1F_EventScript_ChooseParty
goto_if_eq VAR_RESULT, 0, SootopolisCity_MysteryEventsHouse_1F_EventScript_DeclineBattle
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_SaveProgressBeforeBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, SootopolisCity_MysteryEventsHouse_1F_EventScript_DeclineBattle
special LoadPlayerParty
call Common_EventScript_SaveGame
goto_if_eq VAR_RESULT, FALSE, SootopolisCity_MysteryEventsHouse_1F_EventScript_DeclineBattle
special SavePlayerParty
special ReducePlayerPartyToSelectedMons
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_HopeToSeeGoodMatch, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FACING, DIR_NORTH, SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementNorth
call_if_eq VAR_FACING, DIR_EAST, SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementEast
call_if_eq VAR_FACING, DIR_WEST, SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementWest
warp MAP_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_B1F, 3, 1
waitstate
release
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_DeclineBattle
```
special LoadPlayerParty
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_YouWontBattle, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_ChooseParty
```
msgbox SootopolisCity_MysteryEventsHouse_1F_Text_KeepItTo3On3, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
special ChooseHalfPartyForBattle
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementNorth
```
applymovement VAR_LAST_TALKED, SootopolisCity_MysteryEventsHouse_1F_Movement_OldManMoveAsideLeft
applymovement LOCALID_PLAYER, SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementNorth
waitmovement 0
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementEast
```
applymovement VAR_LAST_TALKED, SootopolisCity_MysteryEventsHouse_1F_Movement_OldManMoveAsideRight
applymovement LOCALID_PLAYER, SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementEast
waitmovement 0
return
```
### SootopolisCity_MysteryEventsHouse_1F_EventScript_EnterBasementWest
```
applymovement VAR_LAST_TALKED, SootopolisCity_MysteryEventsHouse_1F_Movement_OldManMoveAsideLeft
applymovement LOCALID_PLAYER, SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementWest
waitmovement 0
return
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementNorth
```
delay_16
walk_up
walk_up
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementEast
```
delay_16
walk_right
walk_up
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_PlayerEnterBasementWest
```
delay_16
walk_left
walk_up
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_OldManMoveAsideLeft
```
walk_left
walk_in_place_faster_right
step_end
```
### SootopolisCity_MysteryEventsHouse_1F_Movement_OldManMoveAsideRight
```
walk_right
walk_in_place_faster_left
step_end
```

## Texts (14)
### SootopolisCity_MysteryEventsHouse_1F_Text_OnlyAmusementWatchingBattles
```
When I was young, I traveled the world\nas a POKéMON TRAINER.\pNow that I've become an old buzzard,\nmy only amusement is watching young\lTRAINERS battle.$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_DoorAppearsToBeLocked
```
The door appears to be locked.$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_ChallengeVisitingTrainer
```
A TRAINER named {STR_VAR_1}\nis visiting my home.\pWould you like to challenge\n{STR_VAR_1}?$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_YouWontBattle
```
You won't battle? I'm disappointed\nthat I can't see you battle…$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_KeepItTo3On3
```
Oh, good, good!\pBut my house isn't all that sturdy.\pCould I ask you to keep it down to\na 3-on-3 match?$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_SaveProgressBeforeBattle
```
Before you two battle, you should\nsave your progress.$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_HopeToSeeGoodMatch
```
I hope to see a good match!$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_StrVar1Tie
```
{STR_VAR_1}$
```
### SootopolisCity_MysteryEventsHouse_B1F_Text_MatchEndedUpDraw
```
The match ended up a draw.$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_BrilliantStandoff
```
So, it became a standoff.\pIt was a brilliant match in which\nneither side conceded a step!$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_StrVar1Won
```
{STR_VAR_1}$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_ThatWasSuperlative
```
That was superlative!\pWhy, it was like seeing myself in\nmy youth again!$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_StrVar1Lost
```
{STR_VAR_1}$
```
### SootopolisCity_MysteryEventsHouse_1F_Text_TooBadForYou
```
Ah, too bad for you!\pBut it was a good match.\nI hope you can win next time.$
```

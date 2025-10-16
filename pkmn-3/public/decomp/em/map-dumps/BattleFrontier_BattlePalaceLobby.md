# BattleFrontier_BattlePalaceLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PALACE_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PALACE_LOBBY`
- **music**: `MUS_B_PALACE`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PALACE_ATTENDANT_SINGLES` | `OBJ_EVENT_GFX_EXPERT_M` | 5,6 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePalaceLobby_EventScript_SinglesAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 11,8 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePalaceLobby_EventScript_BlackBelt` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 24,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePalaceLobby_EventScript_Maniac` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 18,10 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePalaceLobby_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 2,10 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePalaceLobby_EventScript_Beauty` | `0` |
| `LOCALID_PALACE_ATTENDANT_DOUBLES` | `OBJ_EVENT_GFX_EXPERT_M` | 19,6 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePalaceLobby_EventScript_DoublesAttendant` | `0` |

## Warps (3)
- #0 (12,11) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #2
- #1 (13,11) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #2
- #2 (5,4) → `MAP_BATTLE_FRONTIER_BATTLE_PALACE_CORRIDOR` warp #0

## BG events / signs (3)
- (2,7) [sign] → `BattleFrontier_BattlePalaceLobby_EventScript_ShowSinglesResults`
- (16,7) [sign] → `BattleFrontier_BattlePalaceLobby_EventScript_ShowDoublesResults`
- (10,4) [sign] → `BattleFrontier_BattlePalaceLobby_EventScript_RulesBoard`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_FRONTIER_FACILITY`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_CHALLENGE_STATUS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_GetLvlMode`
- `BattleFrontier_EventScript_SaveBattle`
- `BattleFrontier_Text_ObtainedXBattlePoints`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (58)
### BattleFrontier_BattlePalaceLobby_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePalaceLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattlePalaceLobby_OnWarp
```
### BattleFrontier_BattlePalaceLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattlePalaceLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattlePalaceLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattlePalaceLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattlePalaceLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePalaceLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattlePalaceLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattlePalaceLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattlePalaceLobby_EventScript_LostChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_QuitWithoutSaving
```
lockall
msgbox BattleFrontier_BattlePalaceLobby_Text_FailedToSaveBeforeEndingChallenge, MSGBOX_DEFAULT
closemessage
palace_set PALACE_DATA_WIN_STREAK, 0
palace_set PALACE_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_WonChallenge
```
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePalaceLobby_EventScript_DefeatedMaven
msgbox BattleFrontier_BattlePalaceLobby_Text_FirmTrueBondsFor7WinStreak, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattlePalaceLobby_EventScript_DefeatedMaven
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ToDefeatMavenAnd7Trainers, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePalaceLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattlePalaceLobby_Text_PresentYouWithBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
message BattleFrontier_BattlePalaceLobby_Text_FeatWillBeRecorded
waitmessage
call BattleFrontier_BattlePalaceLobby_EventScript_SaveAfterChallenge
msgbox BattleFrontier_BattlePalaceLobby_Text_ReturnWhenFortified, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_LostChallenge
```
lockall
message BattleFrontier_BattlePalaceLobby_Text_ResultsWillBeRecorded
waitmessage
palace_set PALACE_DATA_WIN_STREAK_ACTIVE, FALSE
call BattleFrontier_BattlePalaceLobby_EventScript_SaveAfterChallenge
msgbox BattleFrontier_BattlePalaceLobby_Text_ReturnWhenFortified, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_SaveAfterChallenge
```
frontier_checkairshow
special LoadPlayerParty
special HealPlayerParty
palace_save 0
playse SE_SAVE
waitse
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePalaceLobby_EventScript_EndSaveAfterChallenge
message BattleFrontier_BattlePalaceLobby_Text_LikeToRecordMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattlePalaceLobby_EventScript_EndSaveAfterChallenge
case 0, BattleFrontier_BattlePalaceLobby_EventScript_RecordMatch
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceLobby_EventScript_EndSaveAfterChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_RecordMatch
```
call BattleFrontier_EventScript_SaveBattle
```
### BattleFrontier_BattlePalaceLobby_EventScript_EndSaveAfterChallenge
```
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_ResumeChallenge
```
lockall
msgbox BattleFrontier_BattlePalaceLobby_Text_WeHaveBeenWaiting, MSGBOX_DEFAULT
message BattleFrontier_BattlePalaceLobby_Text_MustSaveBeforeChallenge
waitmessage
palace_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto BattleFrontier_BattlePalaceLobby_EventScript_EnterChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_SinglesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_PALACE
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
goto BattleFrontier_BattlePalaceLobby_EventScript_Attendant
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_DoublesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_PALACE
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES
goto BattleFrontier_BattlePalaceLobby_EventScript_Attendant
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_Attendant
```
palace_get PALACE_DATA_PRIZE
goto_if_ne VAR_RESULT, ITEM_NONE, BattleFrontier_BattlePalaceLobby_EventScript_WonChallenge
special SavePlayerParty
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattlePalaceLobby_EventScript_WelcomeForSingleBattle
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_WelcomeForDoubleBattle
```
### BattleFrontier_BattlePalaceLobby_EventScript_AskTakeChallenge
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattlePalaceLobby_EventScript_AskTakeSingleBattleChallenge
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_AskTakeDoubleBattleChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattlePalaceLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattlePalaceLobby_Text_WhichChallenge
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattlePalaceLobby_Text_NowSelectThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePalaceLobby_EventScript_LoadPartyAndCancelChallenge
msgbox BattleFrontier_BattlePalaceLobby_Text_MustSaveBeforeChallenge2, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattlePalaceLobby_EventScript_LoadPartyAndCancelChallenge
case YES, BattleFrontier_BattlePalaceLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceLobby_EventScript_LoadPartyAndCancelChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
palace_init
palace_set PALACE_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePalaceLobby_EventScript_CancelChallengeSaveFailed
```
### BattleFrontier_BattlePalaceLobby_EventScript_EnterChallenge
```
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
msgbox BattleFrontier_BattlePalaceLobby_Text_FollowMe, MSGBOX_DEFAULT
closemessage
call BattleFrontier_BattlePalaceLobby_EventScript_WalkToDoor
warp MAP_BATTLE_FRONTIER_BATTLE_PALACE_CORRIDOR, 8, 13
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_ExplainChallenge
```
goto_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_ExplainDoublesChallenge
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainSingleBattleChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_ExplainDoublesChallenge
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainDoubleBattleChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMonsLv50
```
msgbox BattleFrontier_BattlePalaceLobby_Text_NotEnoughValidMonsLv50, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_NotEnoughValidMonsLvOpen
```
msgbox BattleFrontier_BattlePalaceLobby_Text_NotEnoughValidMonsLvOpen, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePalaceLobby_EventScript_LoadPartyAndCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattlePalaceLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ReturnWhenFortified, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePalaceLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_WelcomeForSingleBattle
```
msgbox BattleFrontier_BattlePalaceLobby_Text_WelcomeForSingleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_WelcomeForDoubleBattle
```
msgbox BattleFrontier_BattlePalaceLobby_Text_WelcomeForDoubleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_AskTakeSingleBattleChallenge
```
message BattleFrontier_BattlePalaceLobby_Text_TakeSingleBattleChallenge
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_AskTakeDoubleBattleChallenge
```
message BattleFrontier_BattlePalaceLobby_Text_TakeDoubleBattleChallenge
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_WalkToDoor
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattlePalaceLobby_EventScript_TalkedToSinglesAttendant
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_TalkedToDoublesAttendant
applymovement VAR_LAST_TALKED, BattleFrontier_BattlePalaceLobby_Movement_WalkToDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattlePalaceLobby_Movement_WalkToDoor
waitmovement 0
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattlePalaceLobby_EventScript_OpenSinglesHallDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_OpenDoublesHallDoor
waitdooranim
applymovement VAR_LAST_TALKED, BattleFrontier_BattlePalaceLobby_Movement_AttendantEnterDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattlePalaceLobby_Movement_PlayerEnterDoor
waitmovement 0
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattlePalaceLobby_EventScript_CloseSinglesHallDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceLobby_EventScript_CloseDoublesHallDoor
waitdooranim
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_TalkedToSinglesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_PALACE_ATTENDANT_SINGLES
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_TalkedToDoublesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_PALACE_ATTENDANT_DOUBLES
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_OpenSinglesHallDoor
```
opendoor 5, 4
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_OpenDoublesHallDoor
```
opendoor 19, 4
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_CloseSinglesHallDoor
```
closedoor 5, 4
return
```
### BattleFrontier_BattlePalaceLobby_EventScript_CloseDoublesHallDoor
```
closedoor 19, 4
return
```
### BattleFrontier_BattlePalaceLobby_Movement_WalkToDoor
```
walk_up
step_end
```
### BattleFrontier_BattlePalaceLobby_Movement_AttendantEnterDoor
```
walk_up
set_invisible
step_end
```
### BattleFrontier_BattlePalaceLobby_Movement_PlayerEnterDoor
```
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattlePalaceLobby_EventScript_ShowSinglesResults
```
lockall
frontier_results FRONTIER_FACILITY_PALACE, FRONTIER_MODE_SINGLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_ShowDoublesResults
```
lockall
frontier_results FRONTIER_FACILITY_PALACE, FRONTIER_MODE_DOUBLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_BlackBelt
```
msgbox BattleFrontier_BattlePalaceLobby_Text_LadyCanTellWhatMonsThink, MSGBOX_NPC
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_Man
```
msgbox BattleFrontier_BattlePalaceLobby_Text_NatureAndMovesKeyHere, MSGBOX_NPC
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_Beauty
```
msgbox BattleFrontier_BattlePalaceLobby_Text_MonDocileButTransforms, MSGBOX_NPC
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_Maniac
```
msgbox BattleFrontier_BattlePalaceLobby_Text_WhatNatureFavorsChippingAway, MSGBOX_NPC
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattlePalaceLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattlePalaceLobby_Text_ReadWhichHeading
waitmessage
multichoice 16, 0, MULTI_BATTLE_PALACE_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceLobby_EventScript_RulesBasics
case 1, BattleFrontier_BattlePalaceLobby_EventScript_RulesNature
case 2, BattleFrontier_BattlePalaceLobby_EventScript_RulesMoves
case 3, BattleFrontier_BattlePalaceLobby_EventScript_RulesUnderpowered
case 4, BattleFrontier_BattlePalaceLobby_EventScript_RulesWhenInDanger
case 5, BattleFrontier_BattlePalaceLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesBasics
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainRulesBasics, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesNature
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainRulesNature, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesMoves
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainRulesMoves, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesUnderpowered
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainRulesUnderpowered, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_RulesWhenInDanger
```
msgbox BattleFrontier_BattlePalaceLobby_Text_ExplainRulesWhenInDanger, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePalaceLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (36)
### BattleFrontier_BattlePalaceLobby_Text_WelcomeForSingleBattle
```
Where the hearts of TRAINERS\nare put to the test.\pI welcome you to the BATTLE PALACE.\pI accept challenges to the SINGLE\nBATTLE HALLS.$
```
### BattleFrontier_BattlePalaceLobby_Text_TakeSingleBattleChallenge
```
Do you wish to take\nthe SINGLE BATTLE HALL challenge?$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainSingleBattleChallenge
```
In the BATTLE PALACE, there are\nseveral auditoriums for SINGLE BATTLES\lthat are named SINGLE BATTLE HALLS.\pThe SINGLE BATTLES are conducted in\nthe usual way, except with one crucial\lrule that must be obeyed.\pTRAINERS are permitted only to switch\ntheir POKéMON in and out.\pTRAINERS are otherwise forbidden to\ncommand their POKéMON.\pThe POKéMON are to behave according\nto their nature and battle on their own.\pYou must put your trust in your\nPOKéMON and watch over them.\pIf you achieve the honor of beating\nseven TRAINERS in succession,\lwe will present you with Battle Points.\pIf you want to interrupt your\nchallenge, you must save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattlePalaceLobby_Text_ReturnWhenFortified
```
When you have fortified your heart\nand POKéMON, you must return.$
```
### BattleFrontier_BattlePalaceLobby_Text_WhichChallenge
```
There are two BATTLE HALLS,\nLevel 50 and Open Level.\lWhich is your choice of a challenge?$
```
### BattleFrontier_BattlePalaceLobby_Text_NotEnoughValidMonsLv50
```
Sigh…\pYou do not have the three POKéMON\nrequired for the challenge.\pTo enter, you must provide three\ndifferent kinds of POKéMON.\pThese POKéMON must all be of\nLevel 50 or lower.\pThey also must not be holding\nthe same kinds of items.\pEGGS{STR_VAR_1} ineligible.\pCome back when you have made\nyour preparations.$
```
### BattleFrontier_BattlePalaceLobby_Text_NotEnoughValidMonsLvOpen
```
Sigh…\pYou do not have the three POKéMON\nrequired for the challenge.\pTo enter, you must provide three\ndifferent kinds of POKéMON.\pThey also must not be holding\nthe same kinds of items.\pEGGS{STR_VAR_1} ineligible.\pCome back when you have made\nyour preparations.$
```
### BattleFrontier_BattlePalaceLobby_Text_NowSelectThreeMons
```
Good. Now, you must select your\nthree POKéMON.$
```
### BattleFrontier_BattlePalaceLobby_Text_MustSaveBeforeChallenge2
```
I must save before I show you to\nthe BATTLE HALL. Is that okay?$
```
### BattleFrontier_BattlePalaceLobby_Text_FollowMe
```
Good.\nNow, follow me.$
```
### BattleFrontier_BattlePalaceLobby_Text_ResultsWillBeRecorded
```
I feel privileged for having seen\nyour POKéMON's exploits.\pThe results will be recorded.\nI must ask you to briefly wait.$
```
### BattleFrontier_BattlePalaceLobby_Text_FirmTrueBondsFor7WinStreak
```
To achieve a 7-win streak…\pThe bonds that bind your heart with\nyour POKéMON seem firm and true.$
```
### BattleFrontier_BattlePalaceLobby_Text_FeatWillBeRecorded
```
Your feat will be recorded.\nI must ask you to briefly wait.$
```
### BattleFrontier_BattlePalaceLobby_Text_BattlePointsFor7WinStreak
```
For the feat of your 7-win streak,\nwe present you with Battle Point(s).$
```
### BattleFrontier_BattlePalaceLobby_Text_NoSpaceForPrize
```
You seem to have no space for\nour prize.\pYou should return when you have\norganized your BAG.$
```
### BattleFrontier_BattlePalaceLobby_Text_WeHaveBeenWaiting
```
We have been waiting for you…$
```
### BattleFrontier_BattlePalaceLobby_Text_MustSaveBeforeChallenge
```
I must save before I show you to\nthe BATTLE HALL. Is that okay?$
```
### BattleFrontier_BattlePalaceLobby_Text_FailedToSaveBeforeEndingChallenge
```
Sigh…\pYou failed to save before you ended\nyour challenge the last time.\pAs a result, your challenge has been\ndisqualified. It is most unfortunate.$
```
### BattleFrontier_BattlePalaceLobby_Text_ReceivedPrize
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattlePalaceLobby_Text_LadyCanTellWhatMonsThink
```
For a hardy fellow like me,\nhardy POKéMON are the best.\pOffense is the best defense!\nA relentless attack is the ultimate!\pBut that's not what I wanted to chat\nabout.\pEvery so often a really cute lady\nswings by here.\pShe says that she can tell what\nPOKéMON are thinking.\pI don't know about that part,\nbut she is really cute.\pHuh?\nWhy are you looking at me like that?$
```
### BattleFrontier_BattlePalaceLobby_Text_NatureAndMovesKeyHere
```
Hmm…\pIt appears that the nature of POKéMON\nand the moves that they have been\ltaught are the keys to battle here.\pTo be more precise, it's how well\nthe moves match the nature of\lthe POKéMON.\pIf your POKéMON is in trouble and\nunable to live up to its potential,\lyou may need to examine how well\lits moves match its nature.$
```
### BattleFrontier_BattlePalaceLobby_Text_MonDocileButTransforms
```
My POKéMON is usually very docile.\pBut when it's in a BATTLE HALL,\nit sometimes seems to become\ltransformed into something wicked!\pIt becomes totally intimidating.\nIt's shocking, even.$
```
### BattleFrontier_BattlePalaceLobby_Text_WhatNatureFavorsChippingAway
```
I wonder what sort of nature a POKéMON\nwould have if it favored enfeebling its\lopponents and chipping away slowly.\pI'd be surprised if it was a LAX nature.\pBut, nah, that can't be right.$
```
### BattleFrontier_BattlePalaceLobby_Text_WelcomeForDoubleBattle
```
Where the hearts of TRAINERS\nare put to the test.\pI welcome you to the BATTLE PALACE.\pI accept challenges to the DOUBLE\nBATTLE HALLS.$
```
### BattleFrontier_BattlePalaceLobby_Text_TakeDoubleBattleChallenge
```
Do you wish to take\nthe DOUBLE BATTLE HALL challenge?$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainDoubleBattleChallenge
```
In the BATTLE PALACE, there are\nseveral auditoriums for DOUBLE BATTLES\lthat are named DOUBLE BATTLE HALLS.\pThe DOUBLE BATTLES are conducted in\nthe usual way, except with one crucial\lrule that must be obeyed.\pTRAINERS are permitted only to switch\ntheir POKéMON in and out.\pTRAINERS are otherwise forbidden to\ncommand their POKéMON.\pThe POKéMON are to behave according\nto their nature and battle on their own.\pYou must put your trust in your\nPOKéMON and watch over them.\pIf you achieve the honor of beating\nseven TRAINERS in succession,\lwe will present you with Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattlePalaceLobby_Text_ToDefeatMavenAnd7Trainers
```
To defeat the PALACE MAVEN\nand seven TRAINERS in a row…$
```
### BattleFrontier_BattlePalaceLobby_Text_PresentYouWithBattlePoints
```
In honor of the bond you share with\nyour POKéMON, we present you with\lthese Battle Point(s).$
```
### BattleFrontier_BattlePalaceLobby_Text_LikeToRecordMatch
```
Would you like to record your latest\nBATTLE PALACE match on your\lFRONTIER PASS?$
```
### BattleFrontier_BattlePalaceLobby_Text_RulesAreListed
```
The BATTLE HALL rules are listed.$
```
### BattleFrontier_BattlePalaceLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainRulesBasics
```
Here, POKéMON are required to think\nand battle by themselves.\pUnlike in the wild, POKéMON that live\nwith people behave differently\ldepending on their nature.$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainRulesNature
```
Depending on its nature, a POKéMON\nmay prefer to attack no matter what.\pAnother POKéMON may prefer to protect\nitself from any harm.\pYet another may enjoy vexing or\nconfounding its foes.\pDue to its nature, a POKéMON\nwill have favorite moves that it is good\lat using.\pIt may also dislike certain moves that\nit has trouble using.$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainRulesMoves
```
There are offensive moves that inflict\ndirect damage on the foe.\pThere are defensive moves that are\nused to prepare for enemy attacks or\lused to heal HP and so on.\pThere are also other somewhat-odd\nmoves that may enfeeble the foes with\lstat problems including poison and \lparalysis.\pPOKéMON will consider using moves in\nthese three categories.$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainRulesUnderpowered
```
When not under command by its TRAINER,\na POKéMON may be unable to effectively\luse certain moves.\pA POKéMON is not good at using any\nmove that it dislikes.\pIf a POKéMON only knows moves that\ndo not match its nature, it will often\lbe unable to live up to its potential.$
```
### BattleFrontier_BattlePalaceLobby_Text_ExplainRulesWhenInDanger
```
Depending on its nature, a POKéMON may\nstart using moves that don't match its\lnature when it is in trouble.\pIf a POKéMON begins behaving oddly\nin a pinch, watch it carefully.$
```

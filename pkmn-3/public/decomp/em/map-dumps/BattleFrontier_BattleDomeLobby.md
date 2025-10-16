# BattleFrontier_BattleDomeLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_DOME_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_DOME_LOBBY`
- **music**: `MUS_B_DOME_LOBBY`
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
| `LOCALID_DOME_ATTENDANT_SINGLES` | `OBJ_EVENT_GFX_TEALA` | 5,10 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 1,11 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleDomeLobby_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 14,14 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleDomeLobby_EventScript_Lass` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 18,14 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleDomeLobby_EventScript_FatMan` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 8,14 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleDomeLobby_EventScript_Maniac` | `0` |
| `LOCALID_DOME_ATTENDANT_DOUBLES` | `OBJ_EVENT_GFX_TEALA` | 17,10 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendant` | `0` |

## Warps (2)
- #0 (11,16) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #1
- #1 (12,16) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #1

## BG events / signs (4)
- (4,10) [sign] → `BattleFrontier_BattleDomeLobby_EventScript_ShowSinglesResults`
- (7,10) [sign] → `BattleFrontier_BattleDomeLobby_EventScript_ShowPrevTourneyTree`
- (18,10) [sign] → `BattleFrontier_BattleDomeLobby_EventScript_ShowDoublesResults`
- (15,10) [sign] → `BattleFrontier_BattleDomeLobby_EventScript_RulesBoard`

## Referenced variables (7)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_FRONTIER_FACILITY`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_CHALLENGE_STATUS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_GetLvlMode`
- `BattleFrontier_EventScript_IncrementWinStreak`
- `BattleFrontier_EventScript_SaveBattle`
- `BattleFrontier_Text_ObtainedXBattlePoints`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (68)
### BattleFrontier_BattleDomeLobby_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattleDomeLobby_OnResume
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleDomeLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleDomeLobby_OnWarp
```
### BattleFrontier_BattleDomeLobby_OnResume
```
dome_initresultstree
end
```
### BattleFrontier_BattleDomeLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleDomeLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattleDomeLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattleDomeLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattleDomeLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattleDomeLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattleDomeLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattleDomeLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattleDomeLobby_EventScript_LostChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattleDomeLobby_EventScript_QuitWithoutSaving
```
lockall
msgbox BattleFrontier_BattleDomeLobby_Text_DidntSaveBeforeQuitting, MSGBOX_DEFAULT
closemessage
dome_set DOME_DATA_WIN_STREAK, 0
dome_set DOME_DATA_WIN_STREAK_ACTIVE, FALSE
dome_set DOME_DATA_ATTEMPTED_CHALLENGE, TRUE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleDomeLobby_EventScript_WonChallenge
```
call BattleFrontier_EventScript_IncrementWinStreak
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleDomeLobby_EventScript_DefeatedAce
msgbox BattleFrontier_BattleDomeLobby_Text_CongratsForWinningTourney, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattleDomeLobby_EventScript_DefeatedAce
```
msgbox BattleFrontier_BattleDomeLobby_Text_CongratsDefeatedTucker, MSGBOX_DEFAULT
```
### BattleFrontier_BattleDomeLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattleDomeLobby_Text_AwardTheseBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
message BattleFrontier_BattleDomeLobby_Text_RecordWillBeSaved
waitmessage
special LoadPlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
frontier_checkairshow
dome_set DOME_DATA_ATTEMPTED_CHALLENGE, TRUE
dome_set DOME_DATA_HAS_WON_CHALLENGE, TRUE
dome_set DOME_DATA_WIN_STREAK_ACTIVE, TRUE
special LoadPlayerParty
special HealPlayerParty
goto BattleFrontier_BattleDomeLobby_EventScript_AskRecordBattle
```
### BattleFrontier_BattleDomeLobby_EventScript_LostChallenge
```
lockall
msgbox BattleFrontier_BattleDomeLobby_Text_ThankYouForPlaying, MSGBOX_DEFAULT
message BattleFrontier_BattleDomeLobby_Text_RecordWillBeSaved
waitmessage
special LoadPlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
frontier_checkairshow
dome_set DOME_DATA_WIN_STREAK_ACTIVE, FALSE
dome_set DOME_DATA_ATTEMPTED_CHALLENGE, TRUE
special LoadPlayerParty
special HealPlayerParty
```
### BattleFrontier_BattleDomeLobby_EventScript_AskRecordBattle
```
dome_save 0
playse SE_SAVE
waitse
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleDomeLobby_EventScript_EndChallenge
message BattleFrontier_BattleDomeLobby_Text_RecordLastMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleDomeLobby_EventScript_EndChallenge
case 0, BattleFrontier_BattleDomeLobby_EventScript_RecordBattle
case MULTI_B_PRESSED, BattleFrontier_BattleDomeLobby_EventScript_EndChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_RecordBattle
```
call BattleFrontier_EventScript_SaveBattle
```
### BattleFrontier_BattleDomeLobby_EventScript_EndChallenge
```
msgbox BattleFrontier_BattleDomeLobby_Text_HopeToSeeYouAgain, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ResumeChallenge
```
lockall
msgbox BattleFrontier_BattleDomeLobby_Text_WeveBeenWaitingForYou, MSGBOX_DEFAULT
message BattleFrontier_BattleDomeLobby_Text_OkayToSaveBeforeChallenge2
waitmessage
dome_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto BattleFrontier_BattleDomeLobby_EventScript_EnterChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_DOME
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
goto BattleFrontier_BattleDomeLobby_EventScript_AttendantWelcome
end
```
### BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_DOME
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES
goto BattleFrontier_BattleDomeLobby_EventScript_AttendantWelcome
end
```
### BattleFrontier_BattleDomeLobby_EventScript_AttendantWelcome
```
special SavePlayerParty
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_WelcomeSingles
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_WelcomeDoubles
```
### BattleFrontier_BattleDomeLobby_EventScript_AskTakeChallenge
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_TakeSinglesChallenge
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_TakeDoublesChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleDomeLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattleDomeLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattleDomeLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleDomeLobby_Text_SelectThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleDomeLobby_EventScript_LoadPartyCancelChallenge
msgbox BattleFrontier_BattleDomeLobby_Text_OkayToSaveBeforeChallenge, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleDomeLobby_EventScript_LoadPartyCancelChallenge
case YES, BattleFrontier_BattleDomeLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleDomeLobby_EventScript_LoadPartyCancelChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
dome_init
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleDomeLobby_EventScript_CancelChallengeSaveFailed
dome_inittrainers
```
### BattleFrontier_BattleDomeLobby_EventScript_EnterChallenge
```
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
dome_settrainers
msgbox BattleFrontier_BattleDomeLobby_Text_ShowYouToBattleDome, MSGBOX_DEFAULT
closemessage
call BattleFrontier_BattleDomeLobby_EventScript_WalkToDoor
special HealPlayerParty
warp MAP_BATTLE_FRONTIER_BATTLE_DOME_CORRIDOR, 23, 6
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ExplainChallenge
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_ExplainSinglesChallenge
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_ExplainDoublesChallenge
goto BattleFrontier_BattleDomeLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMonsLv50
```
msgbox BattleFrontier_BattleDomeLobby_Text_NotEnoughValidMonsLv50, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_NotEnoughValidMonsLvOpen
```
msgbox BattleFrontier_BattleDomeLobby_Text_NotEnoughValidMonsLvOpen, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleDomeLobby_EventScript_LoadPartyCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattleDomeLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattleDomeLobby_Text_HopeToSeeYouAgain, MSGBOX_DEFAULT
```
### BattleFrontier_BattleDomeLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattleDomeLobby_EventScript_WalkToDoor
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendantWalkToDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendantWalkToDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleDomeLobby_Movement_WalkToDoor
waitmovement 0
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_OpenSinglesDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_OpenDoublesDoor
waitdooranim
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendantEnterDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendantEnterDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleDomeLobby_Movement_PlayerEnterDoor
waitmovement 0
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleDomeLobby_EventScript_CloseSinglesDoor
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomeLobby_EventScript_CloseDoublesDoor
waitdooranim
return
```
### BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendantWalkToDoor
```
applymovement LOCALID_DOME_ATTENDANT_SINGLES, BattleFrontier_BattleDomeLobby_Movement_WalkToDoor
return
```
### BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendantWalkToDoor
```
applymovement LOCALID_DOME_ATTENDANT_DOUBLES, BattleFrontier_BattleDomeLobby_Movement_WalkToDoor
return
```
### BattleFrontier_BattleDomeLobby_EventScript_SinglesAttendantEnterDoor
```
applymovement LOCALID_DOME_ATTENDANT_SINGLES, BattleFrontier_BattleDomeLobby_Movement_AttendantEnterDoor
return
```
### BattleFrontier_BattleDomeLobby_EventScript_DoublesAttendantEnterDoor
```
applymovement LOCALID_DOME_ATTENDANT_DOUBLES, BattleFrontier_BattleDomeLobby_Movement_AttendantEnterDoor
return
```
### BattleFrontier_BattleDomeLobby_EventScript_WelcomeSingles
```
msgbox BattleFrontier_BattleDomeLobby_Text_WelcomeSingleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeLobby_EventScript_WelcomeDoubles
```
msgbox BattleFrontier_BattleDomeLobby_Text_WelcomeDoubleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeLobby_EventScript_TakeSinglesChallenge
```
message BattleFrontier_BattleDomeLobby_Text_TakeSinglesChallenge
return
```
### BattleFrontier_BattleDomeLobby_EventScript_TakeDoublesChallenge
```
message BattleFrontier_BattleDomeLobby_Text_TakeDoublesChallenge
return
```
### BattleFrontier_BattleDomeLobby_EventScript_ExplainSinglesChallenge
```
msgbox BattleFrontier_BattleDomeLobby_Text_ExplainSinglesChallenge, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeLobby_EventScript_ExplainDoublesChallenge
```
msgbox BattleFrontier_BattleDomeLobby_Text_ExplainDoublesChallenge, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeLobby_EventScript_OpenSinglesDoor
```
opendoor 5, 4
return
```
### BattleFrontier_BattleDomeLobby_EventScript_OpenDoublesDoor
```
opendoor 17, 4
return
```
### BattleFrontier_BattleDomeLobby_EventScript_CloseSinglesDoor
```
closedoor 5, 4
return
```
### BattleFrontier_BattleDomeLobby_EventScript_CloseDoublesDoor
```
closedoor 17, 4
return
```
### BattleFrontier_BattleDomeLobby_Movement_WalkToDoor
```
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattleDomeLobby_Movement_AttendantEnterDoor
```
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleDomeLobby_Movement_PlayerEnterDoor
```
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleDomeLobby_EventScript_ShowSinglesResults
```
lockall
frontier_results FRONTIER_FACILITY_DOME, FRONTIER_MODE_SINGLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ShowDoublesResults
```
lockall
frontier_results FRONTIER_FACILITY_DOME, FRONTIER_MODE_DOUBLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ShowPrevTourneyTree
```
dome_get DOME_DATA_PREV_TOURNEY_TYPE
call_if_eq VAR_RESULT, 0, BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsSinglesLv50
call_if_eq VAR_RESULT, 1, BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsDoublesLv50
call_if_eq VAR_RESULT, 2, BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsSinglesLvOpen
call_if_eq VAR_RESULT, 3, BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsDoublesLvOpen
fadescreen FADE_TO_BLACK
dome_showprevtourneytree
waitstate
end
```
### BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsSinglesLv50
```
msgbox BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsSinglesLv50, MSGBOX_SIGN
return
```
### BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsDoublesLv50
```
msgbox BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsDoublesLv50, MSGBOX_SIGN
return
```
### BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsSinglesLvOpen
```
msgbox BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsSinglesLvOpen, MSGBOX_SIGN
return
```
### BattleFrontier_BattleDomeLobby_EventScript_PrevTourneyResultsDoublesLvOpen
```
msgbox BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsDoublesLvOpen, MSGBOX_SIGN
return
```
### BattleFrontier_BattleDomeLobby_EventScript_Maniac
```
dome_getwinnersname
msgbox BattleFrontier_BattleDomeLobby_Text_LastWinnerWasTough, MSGBOX_NPC
end
```
### BattleFrontier_BattleDomeLobby_EventScript_Lass
```
msgbox BattleFrontier_BattleDomeLobby_Text_WinnersGainReputation, MSGBOX_NPC
end
```
### BattleFrontier_BattleDomeLobby_EventScript_FatMan
```
msgbox BattleFrontier_BattleDomeLobby_Text_TrashedInFirstRound, MSGBOX_NPC
end
```
### BattleFrontier_BattleDomeLobby_EventScript_Man
```
msgbox BattleFrontier_BattleDomeLobby_Text_NeedToCheckOpponentCarefully, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Man3
```
msgbox BattleFrontier_OutsideWest_Text_LongDreamedAboutBattleFrontier, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_BattleDomeSign2
```
msgbox BattleFrontier_OutsideWest_Text_BattleDomeSign2, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_UnderConstructionSign
```
msgbox BattleFrontier_OutsideWest_Text_QuestionMarkUnderConstruction, MSGBOX_NPC
end
```
### BattleFrontier_BattleDomeLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattleDomeLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattleDomeLobby_Text_ReadWhichHeading
waitmessage
multichoice 17, 4, MULTI_BATTLE_DOME_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleDomeLobby_EventScript_RulesMatchup
case 1, BattleFrontier_BattleDomeLobby_EventScript_RulesTourneyTree
case 2, BattleFrontier_BattleDomeLobby_EventScript_RulesDoubleKO
case 3, BattleFrontier_BattleDomeLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattleDomeLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattleDomeLobby_EventScript_RulesMatchup
```
msgbox BattleFrontier_BattleDomeLobby_Text_ExplainMatchupRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleDomeLobby_EventScript_RulesTourneyTree
```
msgbox BattleFrontier_BattleDomeLobby_Text_ExplainTourneyTree, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleDomeLobby_EventScript_RulesDoubleKO
```
msgbox BattleFrontier_BattleDomeLobby_Text_ExplainDoubleKORules, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleDomeLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (41)
### BattleFrontier_BattleDomeLobby_Text_WelcomeSingleBattle
```
Where the strategies of TRAINERS\nare put to the test!\pWelcome to the BATTLE DOME!\pI am your guide to the SINGLE BATTLE\nTournament.$
```
### BattleFrontier_BattleDomeLobby_Text_TakeSinglesChallenge
```
Would you like to challenge\nthe SINGLE BATTLE Tournament?$
```
### BattleFrontier_BattleDomeLobby_Text_HopeToSeeYouAgain
```
We hope to see you again.$
```
### BattleFrontier_BattleDomeLobby_Text_ExplainSinglesChallenge
```
The SINGLE BATTLE Tournament\nis exactly as the name suggests--\la tournament of SINGLE BATTLES.\pAll participating TRAINERS must\nenter three POKéMON each.\pIn each battle, one of the three\nPOKéMON must be held in reserve.\pThe other two POKéMON can battle\none at a time.\pChoose the two battling POKéMON after\nexamining the opponent's trio.\pYou win the tournament by defeating\nfour TRAINERS.\pBattle Points are awarded to\nthe tournament winner.\pIf you want to interrupt your\ntournament, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleDomeLobby_Text_OkayToSaveBeforeChallenge
```
Before I show you to the BATTLE DOME,\nI must save the data. Is that okay?$
```
### BattleFrontier_BattleDomeLobby_Text_WhichLevelMode
```
The tournament offers two levels\nof challenge, Level 50 and Open Level.\lWhich is your choice?$
```
### BattleFrontier_BattleDomeLobby_Text_SelectThreeMons
```
Now select the three POKéMON that\nyou wish to enter, please.$
```
### BattleFrontier_BattleDomeLobby_Text_NotEnoughValidMonsLvOpen
```
Excuse me!\pYou don't have three eligible POKéMON.\pAlso, the POKéMON must be holding\ndifferent kinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleDomeLobby_Text_NotEnoughValidMonsLv50
```
Excuse me!\pYou don't have three eligible POKéMON.\pYou must have three different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleDomeLobby_Text_ShowYouToBattleDome
```
I will now show you to\nthe BATTLE DOME.$
```
### BattleFrontier_BattleDomeLobby_Text_DidntSaveBeforeQuitting
```
Excuse me!\pYou didn't save before you quit your\nchallenge last time.\pBecause of that, your challenge so far\nhas been disqualified. Sorry!$
```
### BattleFrontier_BattleDomeLobby_Text_CongratsForWinningTourney
```
Congratulations for winning\nyour Battle Tournament!$
```
### BattleFrontier_BattleDomeLobby_Text_HereIsYourPrize
```
Here is your prize for your Battle\nTournament victory.$
```
### BattleFrontier_BattleDomeLobby_Text_ReceivedPrize
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattleDomeLobby_Text_BagFullMakeRoom
```
Oh, your BAG appears to be full.\pPlease make room in your BAG, then come\nsee me.$
```
### BattleFrontier_BattleDomeLobby_Text_ThankYouForPlaying
```
Thank you for playing!$
```
### BattleFrontier_BattleDomeLobby_Text_RecordWillBeSaved
```
Your record will be saved.\nPlease wait.$
```
### BattleFrontier_BattleDomeLobby_Text_WeveBeenWaitingForYou
```
We've been waiting for you!$
```
### BattleFrontier_BattleDomeLobby_Text_OkayToSaveBeforeChallenge2
```
Before I show you to the BATTLE DOME,\nI must save the data. Is that okay?$
```
### BattleFrontier_BattleDomeLobby_Text_WelcomeDoubleBattle
```
Where the strategies of TRAINERS\nare put to the test!\pWelcome to the BATTLE DOME!\pI am your guide to the DOUBLE BATTLE\nTournament.$
```
### BattleFrontier_BattleDomeLobby_Text_TakeDoublesChallenge
```
Would you like to challenge\nthe DOUBLE BATTLE Tournament?$
```
### BattleFrontier_BattleDomeLobby_Text_ExplainDoublesChallenge
```
The DOUBLE BATTLE Tournament\nis exactly as the name suggests--\la tournament of DOUBLE BATTLES.\pAll participating TRAINERS must\nenter three POKéMON each.\pIn each battle, one of the three\nPOKéMON must be held in reserve.\pThe remaining two POKéMON must take\npart in a DOUBLE BATTLE.\pChoose the two battling POKéMON after\nexamining the opponent's trio.\pYou win the tournament by defeating\nfour TRAINERS.\pBattle Points are awarded to\nthe tournament winner.\pIf you want to interrupt your\ntournament, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsSinglesLv50
```
They're the results of the last\nLevel 50 SINGLE BATTLE Tournament.$
```
### BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsDoublesLv50
```
They're the results of the last\nLevel 50 DOUBLE BATTLE Tournament.$
```
### BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsSinglesLvOpen
```
They're the results of the last\nOpen Level SINGLE BATTLE Tournament.$
```
### BattleFrontier_BattleDomeLobby_Text_PrevTourneyResultsDoublesLvOpen
```
They're the results of the last\nOpen Level DOUBLE BATTLE Tournament.$
```
### BattleFrontier_BattleDomeLobby_Text_LastWinnerWasTough
```
Did you see it?\nThe last Battle Tournament?\pThe winner, {STR_VAR_1}, was seriously\ntough.\pYou should check out the results\non the monitor beside the PC.$
```
### BattleFrontier_OutsideWest_Text_LongDreamedAboutBattleFrontier
```
The BATTLE FRONTIER…\nI've long dreamed about a place like it.$
```
### BattleFrontier_OutsideWest_Text_BattleDomeSign2
```
The BATTLE DOME\nBecome the Unbeatable Superstar!$
```
### BattleFrontier_OutsideWest_Text_QuestionMarkUnderConstruction
```
The ??????\nUnder Construction!$
```
### BattleFrontier_BattleDomeLobby_Text_WinnersGainReputation
```
When a TRAINER chains tournament\nwins at the BATTLE DOME, he or she\lgains a reputation as a star.\pTough TRAINERS are drawn by that\nreputation to the BATTLE DOME.\pA true superstar is a TRAINER who\ncan keep winning tournaments.$
```
### BattleFrontier_BattleDomeLobby_Text_TrashedInFirstRound
```
I ran into one of the tournament\nfavorites in the very first round.\pOf course I got trashed…$
```
### BattleFrontier_BattleDomeLobby_Text_NeedToCheckOpponentCarefully
```
I would've won if I'd kept this POKéMON\nheld in reserve.\pYou need to check your opponent's\nPOKéMON carefully before choosing\lyour battling POKéMON.$
```
### BattleFrontier_BattleDomeLobby_Text_CongratsDefeatedTucker
```
Congratulations!\pYou defeated the DOME ACE and won\nthe Battle Tournament!$
```
### BattleFrontier_BattleDomeLobby_Text_AwardTheseBattlePoints
```
In recognition of your strategy--\na thing of beauty it was, too--\lwe award you these Battle Point(s)!$
```
### BattleFrontier_BattleDomeLobby_Text_RecordLastMatch
```
Would you like to record your\nlast BATTLE DOME match on your\lFRONTIER PASS?$
```
### BattleFrontier_BattleDomeLobby_Text_RulesAreListed
```
The Battle Tournament rules\nare listed.$
```
### BattleFrontier_BattleDomeLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattleDomeLobby_Text_ExplainMatchupRules
```
The tournament matchups are drawn up\nbased on the toughness of POKéMON\lheld by TRAINERS.\pThe matchups avoid having tough\nTRAINERS face each other right away.$
```
### BattleFrontier_BattleDomeLobby_Text_ExplainTourneyTree
```
The tournament chart, or as we call it,\nthe “Tree,” is available for viewing\lin the Waiting Room from any guide.\pThe Tournament Tree will provide\nseveral kinds of data.\pThe data on view includes the previous\ntournament's results, the POKéMON held\lby TRAINERS, and the battle styles of\lTRAINERS.$
```
### BattleFrontier_BattleDomeLobby_Text_ExplainDoubleKORules
```
If battling POKéMON faint at the same\ntime--a double KO--in a tournament\lmatch, the REFEREES will review\lthe match and declare the winner.$
```

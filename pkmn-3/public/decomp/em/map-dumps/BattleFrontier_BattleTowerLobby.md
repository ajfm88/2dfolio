# BattleFrontier_BattleTowerLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY`
- **music**: `MUS_B_TOWER`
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
| `LOCALID_TOWER_ATTENDANT_SINGLES` | `OBJ_EVENT_GFX_TEALA` | 6,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_SinglesAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 23,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_FeelingsMan` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 17,8 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleTowerLobby_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 15,9 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleTowerLobby_EventScript_Boy` | `0` |
| `LOCALID_TOWER_LOBBY_REPORTER` | `OBJ_EVENT_GFX_REPORTER_F` | 11,9 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_BattleTowerLobby_EventScript_Reporter` | `FLAG_HIDE_BATTLE_TOWER_REPORTER` |
| `LOCALID_APPRENTICE` | `OBJ_EVENT_GFX_VAR_0` | 1,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_Apprentice` | `FLAG_HIDE_APPRENTICE` |
| `LOCALID_TOWER_ATTENDANT_DOUBLES` | `OBJ_EVENT_GFX_TEALA` | 10,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_DoublesAttendant` | `0` |
| `LOCALID_TOWER_ATTENDANT_MULTIS` | `OBJ_EVENT_GFX_TEALA` | 14,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_MultisAttendant` | `0` |
| `LOCALID_TOWER_ATTENDANT_LINK_MULTIS` | `OBJ_EVENT_GFX_TEALA` | 18,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleTowerLobby_EventScript_LinkMultisAttendant` | `0` |

## Warps (3)
- #0 (12,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #0
- #1 (13,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #0
- #2 (6,1) → `MAP_BATTLE_FRONTIER_BATTLE_TOWER_BATTLE_ROOM` warp #0

## BG events / signs (5)
- (4,5) [sign] → `BattleFrontier_BattleTowerLobby_EventScript_ShowSinglesResults`
- (8,5) [sign] → `BattleFrontier_BattleTowerLobby_EventScript_ShowDoublesResults`
- (12,5) [sign] → `BattleFrontier_BattleTowerLobby_EventScript_ShowMultisResults`
- (16,5) [sign] → `BattleFrontier_BattleTowerLobby_EventScript_ShowLinkMultisResults`
- (2,1) [sign] → `BattleFrontier_BattleTowerLobby_EventScript_RulesBoard`

## Referenced flags (4)
- `FLAG_CANCEL_BATTLE_ROOM_CHALLENGE`
- `FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER`
- `FLAG_DAILY_APPRENTICE_LEAVES`
- `FLAG_HIDE_APPRENTICE`

## Referenced variables (11)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_1`
- `VAR_BRAVO_TRAINER_BATTLE_TOWER_ON`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_FRONTIER_FACILITY`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_CHALLENGE_STATUS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_BattleTowerBattleRoom_Text_RecordCouldntBeSaved`
- `BattleFrontier_BattleTowerLobby_Text_BattleRecordedOnPass`
- `CableClub_Text_IncorrectNumberOfParticipants`
- `Common_ShowEasyChatScreen`
- `Text_PlayersMadeDifferentSelections`
### data/scripts/cable_club.inc
- `CableClub_EventScript_TryBecomeLinkLeader`
- `CableClub_EventScript_TryJoinLinkGroup`
### data/scripts/interview.inc
- `BattleFrontier_BattleTowerLobby_EventScript_ShowOrHideReporter`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (122)
### BattleFrontier_BattleTowerLobby_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattleTowerLobby_OnResume
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_BattleTowerLobby_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleTowerLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleTowerLobby_OnWarp
```
### BattleFrontier_BattleTowerLobby_OnResume
```
special TryHideBattleTowerReporter
end
```
### BattleFrontier_BattleTowerLobby_OnTransition
```
call BattleFrontier_BattleTowerLobby_EventScript_ShowOrHideReporter
apprentice_shouldcheckgone
goto_if_eq VAR_0x8004, FALSE, BattleFrontier_BattleTowerLobby_EventScript_ShowApprentice  @ VAR_0x8004 always TRUE here
goto_if_set FLAG_DAILY_APPRENTICE_LEAVES, BattleFrontier_BattleTowerLobby_EventScript_HideApprentice
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowApprentice
```
clearflag FLAG_HIDE_APPRENTICE
apprentice_setgfx
```
### BattleFrontier_BattleTowerLobby_EventScript_EndShowOrHideApprentice
```
end
```
### BattleFrontier_BattleTowerLobby_EventScript_HideApprentice
```
setflag FLAG_HIDE_APPRENTICE
goto BattleFrontier_BattleTowerLobby_EventScript_EndShowOrHideApprentice
```
### BattleFrontier_BattleTowerLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleTowerLobby_EventScript_PlayerFaceNorth
```
### BattleFrontier_BattleTowerLobby_EventScript_PlayerFaceNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattleTowerLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattleTowerLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattleTowerLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattleTowerLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattleTowerLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattleTowerLobby_EventScript_LostChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattleTowerLobby_EventScript_QuitWithoutSaving
```
lock
faceplayer
msgbox BattleFrontier_BattleTowerLobby_Text_DidntSaveBeforeQuitting, MSGBOX_DEFAULT
closemessage
tower_set TOWER_DATA_WIN_STREAK, 0
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_WonChallenge
```
lock
faceplayer
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleTowerLobby_EventScript_DefeatedMaiden
message BattleFrontier_BattleTowerLobby_Text_CongratsBeatenSeven
waitmessage
goto BattleFrontier_BattleTowerLobby_EventScript_GiveRibbons
```
### BattleFrontier_BattleTowerLobby_EventScript_DefeatedMaiden
```
msgbox BattleFrontier_BattleTowerLobby_Text_CongratsDefeatedMaiden, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_GiveRibbons
```
tower_giveribbons
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_BattleTowerLobby_EventScript_GiveBattlePoints
message BattleFrontier_BattleTowerLobby_Text_HereAreSomeRibbons
waitmessage
playfanfare MUS_OBTAIN_ITEM
waitfanfare
msgbox BattleFrontier_BattleTowerLobby_Text_PutRibbonOnMons, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattleTowerLobby_Text_AwardYouTheseBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
call BattleFrontier_BattleTowerLobby_EventScript_AskSaveBattle
tower_get TOWER_DATA_WIN_STREAK
goto_if_ne VAR_RESULT, 49, BattleFrontier_BattleTowerLobby_EventScript_LookForwardToChallenge
msgbox BattleFrontier_BattleTowerLobby_Text_AboutToFace50thTrainer, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_LookForwardToChallenge
```
msgbox BattleFrontier_BattleTowerLobby_Text_LookForwardToAnotherChallenge, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_LostChallenge
```
goto_if_ne VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_CancelWinStreak
goto_if_set FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER, BattleFrontier_BattleTowerLobby_EventScript_CancelWinStreak
tower_get TOWER_DATA_WIN_STREAK
goto_if_ne VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_LostThanksForPlaying
```
### BattleFrontier_BattleTowerLobby_EventScript_CancelWinStreak
```
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, FALSE
```
### BattleFrontier_BattleTowerLobby_EventScript_LostThanksForPlaying
```
lock
faceplayer
message BattleFrontier_BattleTowerLobby_Text_ThankYouForPlaying
waitmessage
call BattleFrontier_BattleTowerLobby_EventScript_AskSaveBattle
msgbox BattleFrontier_BattleTowerLobby_Text_LookForwardToAnotherChallenge, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_AskSaveBattle
```
message BattleFrontier_BattleTowerLobby_Text_RecordWillBeSaved
waitmessage
frontier_checkairshow
special LoadPlayerParty
special HealPlayerParty
tower_save 0
playse SE_SAVE
waitse
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleTowerLobby_EventScript_EndSaveBattle
message BattleFrontier_BattleTowerLobby_Text_RecordLastMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleTowerLobby_EventScript_EndSaveBattle
case 0, BattleFrontier_EventScript_SaveBattle
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_EndSaveBattle
```
### BattleFrontier_EventScript_SaveBattle
```
frontier_savebattle
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_EventScript_BattleSaveFailed
playse SE_SAVE
msgbox BattleFrontier_BattleTowerLobby_Text_BattleRecordedOnPass, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndSaveBattle
```
### BattleFrontier_EventScript_BattleSaveFailed
```
msgbox BattleFrontier_BattleTowerBattleRoom_Text_RecordCouldntBeSaved, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_EndSaveBattle
```
return
```
### BattleFrontier_EventScript_GetCantRecordBattle
```
frontier_get FRONTIER_DATA_RECORD_DISABLED
return
```
### BattleFrontier_BattleTowerLobby_EventScript_ResumeChallenge
```
lock
faceplayer
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_SetBravoTrainerOn
message BattleFrontier_BattleTowerLobby_Text_WeveBeenWaitingForYou
waitmessage
message BattleFrontier_BattleTowerLobby_Text_ProgressWillBeSaved
waitmessage
tower_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_SetBravoTrainerOn
```
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, TRUE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_SinglesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_TOWER
special SavePlayerParty
msgbox BattleFrontier_BattleTowerLobby_Text_WelcomSingleBattle, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_AskEnterSinglesChallenge
```
message BattleFrontier_BattleTowerLobby_Text_TakeSinglesChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_TryEnterSinglesChallenge
case 1, BattleFrontier_BattleTowerLobby_EventScript_ExplainSinglesChallenge
case 2, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_TryEnterSinglesChallenge
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
message BattleFrontier_BattleTowerLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleTowerLobby_Text_SelectThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
msgbox BattleFrontier_BattleTowerLobby_Text_OkayToSaveBeforeEntering, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
case YES, BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeSinglesChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeSinglesChallenge
```
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
setvar VAR_TEMP_CHALLENGE_STATUS, 0
tower_init
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_CancelChallengeSaveFailed
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, TRUE
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ExplainSinglesChallenge
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainSinglesChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_AskEnterSinglesChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_DoublesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_TOWER
special SavePlayerParty
msgbox BattleFrontier_BattleTowerLobby_Text_WelcomeDoubleBattle, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_AskEnterDoublesChallenge
```
message BattleFrontier_BattleTowerLobby_Text_TakeDoublesChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_TryEnterDoublesChallenge
case 1, BattleFrontier_BattleTowerLobby_EventScript_ExplainDoublesChallenge
case 2, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_TryEnterDoublesChallenge
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES
message BattleFrontier_BattleTowerLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleTowerLobby_Text_PleaseSelectFourMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_DOUBLES_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
msgbox BattleFrontier_BattleTowerLobby_Text_OkayToSaveBeforeEntering, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
case YES, BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeDoublesChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeDoublesChallenge
```
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
setvar VAR_TEMP_CHALLENGE_STATUS, 0
tower_init
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_CancelChallengeSaveFailed
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, FALSE
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ExplainDoublesChallenge
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainDoublesChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_AskEnterDoublesChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_MultisAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_TOWER
clearflag FLAG_CHOSEN_MULTI_BATTLE_NPC_PARTNER
special SavePlayerParty
msgbox BattleFrontier_BattleTowerLobby_Text_WelcomeMultiBattle, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_AskEnterMultisChallenge
```
message BattleFrontier_BattleTowerLobby_Text_TakeMultisChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_TryEnterMultisChallenge
case 1, BattleFrontier_BattleTowerLobby_EventScript_ExplainMultisChallenge
case 2, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_TryEnterMultisChallenge
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS
message BattleFrontier_BattleTowerLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleTowerLobby_Text_PleaseSelectTwoMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_MULTI_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
msgbox BattleFrontier_BattleTowerLobby_Text_OkayToSaveBeforeEntering, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
case YES, BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeMultisChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeMultisChallenge
```
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
setvar VAR_TEMP_CHALLENGE_STATUS, 0
tower_init
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_CancelChallengeSaveFailed
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, FALSE
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ExplainMultisChallenge
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainMultisChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_AskEnterMultisChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_LinkMultisAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_TOWER
special SavePlayerParty
msgbox BattleFrontier_BattleTowerLobby_Text_WelcomeLinkMultiBattle, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_AskEnterLinkMultisChallenge
```
message BattleFrontier_BattleTowerLobby_Text_TakeLinkMultisChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_TryEnterLinkMultisChallenge
case 1, BattleFrontier_BattleTowerLobby_EventScript_ExplainLinkMultisChallenge
case 2, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_TryEnterLinkMultisChallenge
```
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS
message BattleFrontier_BattleTowerLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleTowerLobby_Text_PleaseSelectTwoMons2, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_MULTI_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
msgbox BattleFrontier_BattleTowerLobby_Text_OkayToSaveBeforeEntering, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
case YES, BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeLinkMultisChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
```
### BattleFrontier_BattleTowerLobby_EventScript_SaveBeforeLinkMultisChallenge
```
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
setvar VAR_TEMP_CHALLENGE_STATUS, 0
tower_init
tower_set TOWER_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
#ifndef BUGFIX
tower_save 0
#endif
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_CancelChallengeSaveFailed
#ifndef BUGFIX
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
#endif
specialvar VAR_RESULT, IsWirelessAdapterConnected
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleTowerLobby_EventScript_TryWirelessLink
goto BattleFrontier_BattleTowerLobby_EventScript_TryCableLink
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FeelingsMan
```
lock
faceplayer
message BattleFrontier_BattleTowerLobby_Text_DescribeFeelingsAboutBattleTower
waitmessage
multichoice 16, 4, MULTI_BATTLE_TOWER_FEELINGS, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_FeelingsBattleNow
case 1, BattleFrontier_BattleTowerLobby_EventScript_FeelingsIWon
case 2, BattleFrontier_BattleTowerLobby_EventScript_FeelingsILost
case 3, BattleFrontier_BattleTowerLobby_EventScript_FeelingsWontTell
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_FeelingsWontTell
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FeelingsBattleNow
```
msgbox BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouBegin, MSGBOX_DEFAULT
setvar VAR_0x8004, EASY_CHAT_TYPE_BATTLE_START
call Common_ShowEasyChatScreen
lock
faceplayer
goto BattleFrontier_BattleTowerLobby_EventScript_CheckFeelings
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FeelingsIWon
```
msgbox BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouveWon, MSGBOX_DEFAULT
setvar VAR_0x8004, EASY_CHAT_TYPE_BATTLE_WON
call Common_ShowEasyChatScreen
lock
faceplayer
goto BattleFrontier_BattleTowerLobby_EventScript_CheckFeelings
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FeelingsILost
```
msgbox BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouveLost, MSGBOX_DEFAULT
setvar VAR_0x8004, EASY_CHAT_TYPE_BATTLE_LOST
call Common_ShowEasyChatScreen
lock
faceplayer
goto BattleFrontier_BattleTowerLobby_EventScript_CheckFeelings
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FeelingsWontTell
```
msgbox BattleFrontier_BattleTowerLobby_Text_DontThinkMuchAboutIt, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_CheckFeelings
```
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerLobby_EventScript_CanceledEasyChat
goto_if_eq VAR_RESULT, 1, BattleFrontier_BattleTowerLobby_EventScript_SubmittedFeelings
end
```
### BattleFrontier_BattleTowerLobby_EventScript_CanceledEasyChat
```
msgbox BattleFrontier_BattleTowerLobby_Text_ChangedYourMind, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_SubmittedFeelings
```
msgbox BattleFrontier_BattleTowerLobby_Text_ThatsHowYouFeel, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_Woman
```
msgbox BattleFrontier_BattleTowerLobby_Text_WinsInRowRecorded, MSGBOX_NPC
end
```
### BattleFrontier_BattleTowerLobby_EventScript_Boy
```
msgbox BattleFrontier_BattleTowerLobby_Text_CanLeaveUntilLossOrSevenWins, MSGBOX_NPC
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowSinglesResults
```
lockall
frontier_results FRONTIER_FACILITY_TOWER, FRONTIER_MODE_SINGLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowDoublesResults
```
lockall
frontier_results FRONTIER_FACILITY_TOWER, FRONTIER_MODE_DOUBLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowMultisResults
```
lockall
frontier_results FRONTIER_FACILITY_TOWER, FRONTIER_MODE_MULTIS
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowLinkMultisResults
```
lockall
frontier_results FRONTIER_FACILITY_TOWER, FRONTIER_MODE_LINK_MULTIS
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50
```
switch VAR_FRONTIER_BATTLE_MODE
case FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50Singles
case FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50Doubles
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Multis, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50Singles
```
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Singles, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLv50Doubles
```
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Doubles, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpen
```
switch VAR_FRONTIER_BATTLE_MODE
case FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpenSingles
case FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpenDoubles
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenMultis, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpenSingles
```
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenSingles, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_NotEnoughValidMonsLvOpenDoubles
```
msgbox BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenDoubles, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS  @ No status provided, so it relies on VAR_0x8006 being 0 already
goto BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_LoadPartyCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
```
special CloseLink
msgbox BattleFrontier_BattleTowerLobby_Text_LookForwardToAnotherChallenge, MSGBOX_DEFAULT
```
### BattleFrontier_BattleTowerLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
```
special SavePlayerParty
setvar VAR_0x8004, FRONTIER_UTIL_FUNC_SET_PARTY_ORDER
call BattleFrontier_BattleTowerLobby_EventScript_GetPartySize
special CallFrontierUtilFunc
setvar VAR_RESULT, 0
```
### BattleFrontier_BattleTowerLobby_EventScript_WaitForLinkOpponentLoad
```
tower_loadlinkopponents
delay 1
goto_if_ne VAR_RESULT, 6, BattleFrontier_BattleTowerLobby_EventScript_WaitForLinkOpponentLoad
call BattleFrontier_BattleTowerLobby_EventScript_ShowYouToBattleRoom
clearflag FLAG_CANCEL_BATTLE_ROOM_CHALLENGE
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_ELEVATOR, 1, 6
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowYouToBattleRoom
```
call BattleFrontier_BattleTowerLobby_EventScript_BufferModeText
goto_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_ShowYouToLinkMultiBattleRoom
msgbox BattleFrontier_BattleTowerLobby_Text_ShowYouToBattleRoom, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_WalkToElevator
```
### BattleFrontier_BattleTowerLobby_EventScript_ShowYouToLinkMultiBattleRoom
```
messageautoscroll BattleFrontier_BattleTowerLobby_Text_ShowYouToBattleRoom
waitmessage
delay 48
```
### BattleFrontier_BattleTowerLobby_EventScript_WalkToElevator
```
closemessage
call BattleFrontier_BattleTowerLobby_EventScript_SetAttendantTalkedTo
call BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoord
applymovement VAR_LAST_TALKED, BattleFrontier_BattleTowerLobby_Movement_WalkToElevator
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerLobby_Movement_WalkToElevator
waitmovement 0
opendoor VAR_0x8004, 1
waitdooranim
applymovement VAR_LAST_TALKED, BattleFrontier_BattleTowerLobby_Movement_AttendantEnterElevator
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerLobby_Movement_PlayerEnterElevator
waitmovement 0
closedoor VAR_0x8004, 1
waitdooranim
return
```
### BattleFrontier_BattleTowerLobby_Movement_WalkToElevator
```
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattleTowerLobby_Movement_AttendantEnterElevator
```
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleTowerLobby_Movement_PlayerEnterElevator
```
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleTowerLobby_Movement_UnusedEnterElevator
```
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
set_invisible
step_end
```
### BattleFrontier_BattleTowerLobby_EventScript_BufferModeText
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_BufferTextSingle
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_BufferTextDouble
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_BufferTextMulti
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_BufferTextLinkMulti
return
```
### BattleFrontier_BattleTowerLobby_EventScript_BufferTextSingle
```
bufferstdstring STR_VAR_1, STDSTRING_SINGLE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_BufferTextDouble
```
bufferstdstring STR_VAR_1, STDSTRING_DOUBLE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_BufferTextMulti
```
bufferstdstring STR_VAR_1, STDSTRING_MULTI
return
```
### BattleFrontier_BattleTowerLobby_EventScript_BufferTextLinkMulti
```
bufferstdstring STR_VAR_1, STDSTRING_MULTI_LINK
return
```
### BattleFrontier_BattleTowerLobby_EventScript_SetAttendantTalkedTo
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_TalkedToSinglesAttendant
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_TalkedToDoublesAttendant
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_TalkedToMultisAttendant
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_TalkedToLinkMultisAttendant
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TalkedToSinglesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_TOWER_ATTENDANT_SINGLES
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TalkedToDoublesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_TOWER_ATTENDANT_DOUBLES
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TalkedToMultisAttendant
```
setvar VAR_LAST_TALKED, LOCALID_TOWER_ATTENDANT_MULTIS
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TalkedToLinkMultisAttendant
```
setvar VAR_LAST_TALKED, LOCALID_TOWER_ATTENDANT_LINK_MULTIS
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoord
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordSingles
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordDoubles
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordMultis
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordLinkMultis
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordSingles
```
setvar VAR_0x8004, 6
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordDoubles
```
setvar VAR_0x8004, 10
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordMultis
```
setvar VAR_0x8004, 14
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoorXCoordLinkMultis
```
setvar VAR_0x8004, 18
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetPartySize
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleTowerLobby_EventScript_GetSinglesPartySize
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerLobby_EventScript_GetDoublesPartySize
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_GetMultisPartySize
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerLobby_EventScript_GetLinkMultisPartySize
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetSinglesPartySize
```
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetDoublesPartySize
```
setvar VAR_0x8005, FRONTIER_DOUBLES_PARTY_SIZE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetMultisPartySize
```
setvar VAR_0x8005, FRONTIER_MULTI_PARTY_SIZE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_GetLinkMultisPartySize
```
setvar VAR_0x8005, FRONTIER_MULTI_PARTY_SIZE
return
```
### BattleFrontier_EventScript_GetLvlMode
```
frontier_get FRONTIER_DATA_LVL_MODE
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TryCableLink
```
setvar VAR_0x8004, USING_BATTLE_TOWER
message gText_PleaseWaitForLink
waitmessage
setvar VAR_0x8005, 0
special TryBattleLinkup
goto_if_eq VAR_RESULT, LINKUP_SUCCESS, BattleFrontier_BattleTowerLobby_EventScript_CableLinkSuccessful
goto_if_eq VAR_RESULT, LINKUP_SOMEONE_NOT_READY, CableClub_EventScript_AbortLinkSomeoneNotReady
goto_if_eq VAR_RESULT, LINKUP_DIFF_SELECTIONS, BattleFrontier_BattleTowerLobby_EventScript_AbortLinkDifferentSelections
goto_if_eq VAR_RESULT, LINKUP_WRONG_NUM_PLAYERS, BattleFrontier_BattleTowerLobby_EventScript_AbortLinkIncorrectNumberOfPlayers
goto_if_eq VAR_RESULT, LINKUP_FAILED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
goto_if_eq VAR_RESULT, LINKUP_CONNECTION_ERROR, CableClub_EventScript_AbortLinkConnectionError
goto_if_eq VAR_RESULT, LINKUP_FAILED_BATTLE_TOWER, BattleFrontier_BattleTowerLobby_EventScript_AbortLink
end
```
### BattleFrontier_BattleTowerLobby_EventScript_AbortLinkDifferentSelections
```
special CloseLink
goto_if_eq VAR_0x8005, 3, BattleFrontier_BattleTowerLobby_EventScript_FriendDifferentSelection
msgbox Text_PlayersMadeDifferentSelections, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FriendDifferentSelection
```
msgbox BattleFrontier_BattleTowerLobby_Text_FriendChoseDifferentLvlMode, MSGBOX_DEFAULT
msgbox BattleFrontier_BattleTowerLobby_Text_ChooseDifferentMonsMatchLvlMode, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_AbortLinkIncorrectNumberOfPlayers
```
msgbox BattleFrontier_BattleTowerLobby_Text_LinkMultiOnlyForTwoPlayers, MSGBOX_DEFAULT
special CloseLink
msgbox CableClub_Text_IncorrectNumberOfParticipants, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_AbortLink
```
special CloseLink
call_if_eq VAR_0x8005, 0, BattleFrontier_BattleTowerLobby_EventScript_FriendChoseDifferentLvlMode
call_if_eq VAR_0x8005, 1, BattleFrontier_BattleTowerLobby_EventScript_FriendAlsoSelectedMon
call_if_eq VAR_0x8005, 2, BattleFrontier_BattleTowerLobby_EventScript_FriendAlsoSelectedMons
msgbox BattleFrontier_BattleTowerLobby_Text_ChooseDifferentMonsMatchLvlMode, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleTowerLobby_EventScript_FriendChoseDifferentLvlMode
```
msgbox BattleFrontier_BattleTowerLobby_Text_FriendChoseDifferentLvlMode, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleTowerLobby_EventScript_FriendAlsoSelectedMon
```
msgbox BattleFrontier_BattleTowerLobby_Text_FriendAlsoSelectedMon, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleTowerLobby_EventScript_FriendAlsoSelectedMons
```
msgbox BattleFrontier_BattleTowerLobby_Text_FriendAlsoSelectedMons, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleTowerLobby_EventScript_CableLinkSuccessful
```
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, FALSE
message BattleFrontier_BattleTowerLobby_Text_SaveGameBeforeShowingIn
waitmessage
tower_save CHALLENGE_STATUS_SAVING
special SaveForBattleTowerLink
playse SE_SAVE
waitse
special TrySetBattleTowerLinkType
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ExplainLinkMultisChallenge
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainLinkMultisChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_AskEnterLinkMultisChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_TryWirelessLink
```
setvar VAR_0x8004, LINK_GROUP_BATTLE_TOWER
goto BattleFrontier_BattleTowerLobby_EventScript_ChooseLeader
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ChooseLeader
```
message CableClub_Text_ChooseGroupLeaderOfTwo
waitmessage
multichoice 16, 6, MULTI_LINK_LEADER, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_TryJoinGroup
case 1, BattleFrontier_BattleTowerLobby_EventScript_TryBecomeLeader
case 2, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_CancelChallenge
end
```
### BattleFrontier_BattleTowerLobby_EventScript_TryBecomeLeader
```
call CableClub_EventScript_TryBecomeLinkLeader
goto_if_eq VAR_RESULT, LINKUP_SUCCESS, BattleFrontier_BattleTowerLobby_EventScript_WirelessLinkSuccessful
goto_if_eq VAR_RESULT, LINKUP_FAILED, BattleFrontier_BattleTowerLobby_EventScript_ChooseLeader
goto_if_eq VAR_RESULT, LINKUP_RETRY_ROLE_ASSIGN, BattleFrontier_BattleTowerLobby_EventScript_TryBecomeLeader
goto_if_eq VAR_RESULT, LINKUP_FAILED_BATTLE_TOWER, BattleFrontier_BattleTowerLobby_EventScript_AbortLink
release
return
```
### BattleFrontier_BattleTowerLobby_EventScript_TryJoinGroup
```
call CableClub_EventScript_TryJoinLinkGroup
goto_if_eq VAR_RESULT, LINKUP_SUCCESS, BattleFrontier_BattleTowerLobby_EventScript_WirelessLinkSuccessful
goto_if_eq VAR_RESULT, LINKUP_FAILED, BattleFrontier_BattleTowerLobby_EventScript_ChooseLeader
goto_if_eq VAR_RESULT, LINKUP_RETRY_ROLE_ASSIGN, BattleFrontier_BattleTowerLobby_EventScript_TryJoinGroup
goto_if_eq VAR_RESULT, LINKUP_FAILED_BATTLE_TOWER, BattleFrontier_BattleTowerLobby_EventScript_AbortLink
release
return
```
### BattleFrontier_BattleTowerLobby_EventScript_WirelessLinkSuccessful
```
incrementgamestat GAME_STAT_ENTERED_BATTLE_TOWER
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, FALSE
message BattleFrontier_BattleTowerLobby_Text_SaveGameBeforeShowingIn
waitmessage
tower_save CHALLENGE_STATUS_SAVING
special SaveForBattleTowerLink
playse SE_SAVE
waitse
goto BattleFrontier_BattleTowerLobby_EventScript_EnterElevator
end
```
### BattleFrontier_BattleTowerLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattleTowerLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattleTowerLobby_Text_ReadWhichHeading
waitmessage
multichoice 17, 2, MULTI_BATTLE_TOWER_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerLobby_EventScript_RulesTower
case 1, BattleFrontier_BattleTowerLobby_EventScript_RulesMons
case 2, BattleFrontier_BattleTowerLobby_EventScript_RulesSalon
case 3, BattleFrontier_BattleTowerLobby_EventScript_RulesMultiLink
case 4, BattleFrontier_BattleTowerLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattleTowerLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattleTowerLobby_EventScript_RulesTower
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainTowerRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleTowerLobby_EventScript_RulesMons
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainMonRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleTowerLobby_EventScript_RulesSalon
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainSalonRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleTowerLobby_EventScript_RulesMultiLink
```
msgbox BattleFrontier_BattleTowerLobby_Text_ExplainMultiLinkRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleTowerLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (72)
### BattleFrontier_BattleTowerLobby_Text_DirectYouToBattleRoom
```
I'll direct you to your BATTLE ROOM now.$
```
### BattleFrontier_BattleTowerLobby_Text_DidntSaveBeforeQuitting
```
Excuse me!\pYou didn't save before you quit your\nchallenge last time.\pBecause of that, your challenge so far\nhas been disqualified. Sorry!$
```
### BattleFrontier_BattleTowerLobby_Text_CongratsBeatenSeven
```
Congratulations!\nYou've beaten all seven TRAINERS!\p$
```
### BattleFrontier_BattleTowerLobby_Text_EarnedFabulousPrize
```
For beating seven TRAINERS in a row,\nyou have earned this fabulous prize!\p$
```
### BattleFrontier_BattleTowerLobby_Text_ReceivedPrize
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattleTowerLobby_Text_BagFullMakeRoom
```
Oh, your BAG appears to be full.\pPlease make room in your BAG, then come\nsee me.$
```
### BattleFrontier_BattleTowerLobby_Text_ThankYouForPlaying
```
Thank you for playing!\p$
```
### BattleFrontier_BattleTowerLobby_Text_RecordWillBeSaved
```
Your record will be saved.\nPlease wait.$
```
### BattleFrontier_BattleTowerLobby_Text_WeveBeenWaitingForYou
```
We've been waiting for you!\p$
```
### BattleFrontier_BattleTowerLobby_Text_ProgressWillBeSaved
```
Before entering a BATTLE ROOM, your\nprogress will be saved. Please wait.$
```
### BattleFrontier_BattleTowerLobby_Text_AboutToFace50thTrainer
```
You're finally about to face the\n50th TRAINER.\pFrom here on, every time you beat seven\nTRAINERS in a row, your POKéMON will\lreceive a commemorative RIBBON.\pGood luck!$
```
### BattleFrontier_BattleTowerLobby_Text_HereAreSomeRibbons
```
Here are some RIBBONS for beating\nseven tough TRAINERS in a row.\p{PLAYER} received some RIBBONS!$
```
### BattleFrontier_BattleTowerLobby_Text_PutRibbonOnMons
```
{PLAYER} put the RIBBONS on\nthe challenger POKéMON.$
```
### BattleFrontier_BattleTowerLobby_Text_DescribeFeelingsAboutBattleTower
```
Excuse me, do you have a moment?\pCan you describe your feelings when\nyou're about to begin a BATTLE TOWER\lmatch, or when you've either won or\llost a match?$
```
### BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouBegin
```
Okay, what are your feelings when\nyou're about to begin a match?$
```
### BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouveWon
```
What do you feel when you've won\na match?$
```
### BattleFrontier_BattleTowerLobby_Text_FeelWhatWhenYouveLost
```
Can I hear about your feelings when\nyou have lost a match?$
```
### BattleFrontier_BattleTowerLobby_Text_DontThinkMuchAboutIt
```
Oh, so you don't think much about it?\nYou're one cool customer.$
```
### BattleFrontier_BattleTowerLobby_Text_ChangedYourMind
```
Hunh? You changed your mind?\nI guess you're fickle.$
```
### BattleFrontier_BattleTowerLobby_Text_ThatsHowYouFeel
```
Okay, so that's how you feel?\nThat's quite original.\pThanks!$
```
### BattleFrontier_BattleTowerLobby_Text_WinsInRowRecorded
```
The number of matches you win in a row\nis recorded.\pI'd better not get beaten in\nan embarrassing way!$
```
### BattleFrontier_BattleTowerLobby_Text_CanLeaveUntilLossOrSevenWins
```
Once you've entered the BATTLE TOWER,\nyou can't leave until you either lose\lor you beat seven TRAINERS in a row.\pYou'd best be certain that you're up\nto the challenge.$
```
### BattleFrontier_BattleTowerLobby_Text_DoubleBattleRoomConstruction
```
Welcome to the BATTLE TOWER\nDOUBLE BATTLE CORNER!\pUnfortunately, the BATTLE ROOMS\nare still under construction.\pPlease come back when the work\nis completed.$
```
### BattleFrontier_BattleTowerLobby_Text_MultiBattleRoomConstruction
```
Welcome to the BATTLE TOWER\nMULTI BATTLE CORNER!\pUnfortunately, the BATTLE ROOMS\nare still under construction.\pPlease come back when the work\nis completed.$
```
### BattleFrontier_BattleTowerLobby_Text_LookForwardToAnotherChallenge
```
We look forward to seeing you on\nanother challenge!$
```
### BattleFrontier_BattleTowerLobby_Text_WhichLevelMode
```
The BATTLE ROOM offers two levels\nof challenge, Level 50 and Open Level.\lWhich is your choice?$
```
### BattleFrontier_BattleTowerLobby_Text_PleaseSelectMons
```
Please select the POKéMON you wish\nto enter.$
```
### BattleFrontier_BattleTowerLobby_Text_OkayToSaveBeforeEntering
```
Before entering a BATTLE ROOM, your\nprogress must be saved. Is that okay?$
```
### BattleFrontier_BattleTowerLobby_Text_ShowYouToBattleRoom
```
I will now show you to the\n{STR_VAR_1} BATTLE ROOM.$
```
### BattleFrontier_BattleTowerLobby_Text_RecordLastMatch
```
Shall I record your last BATTLE TOWER\nmatch on your FRONTIER PASS?$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50
```
Excuse me!\pYou don't have {STR_VAR_2} eligible POKéMON.\pYou must have {STR_VAR_2} different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpen
```
Excuse me!\pYou don't have {STR_VAR_2} eligible POKéMON.\pYou must have {STR_VAR_2} different POKéMON\nto enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Singles
```
Excuse me!\pYou don't have three eligible POKéMON.\pYou must have three different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenSingles
```
Excuse me!\pYou don't have three eligible POKéMON.\pYou must have three different POKéMON\nto enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Doubles
```
Excuse me!\pYou don't have four eligible POKéMON.\pYou must have four different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenDoubles
```
Excuse me!\pYou don't have four eligible POKéMON.\pYou must have four different POKéMON\nto enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLv50Multis
```
Excuse me!\pYou don't have two eligible POKéMON.\pYou must have two different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_NotEnoughValidMonsLvOpenMultis
```
Excuse me!\pYou don't have two eligible POKéMON.\pYou must have two different POKéMON\nto enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when you are ready.$
```
### BattleFrontier_BattleTowerLobby_Text_WelcomSingleBattle
```
Where the talents of TRAINERS\nare put to the test!\pWelcome to the BATTLE TOWER!\pI am your guide to the SINGLE\nBATTLE ROOMS.$
```
### BattleFrontier_BattleTowerLobby_Text_TakeSinglesChallenge
```
Would you like to take the SINGLE\nBATTLE ROOM challenge?$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainSinglesChallenge
```
The BATTLE TOWER's SINGLE BATTLE\nROOMS are facilities for conducting\lSINGLE BATTLES with three POKéMON.\pThere are many SINGLE BATTLE ROOMS\nin the BATTLE TOWER for team battles.\pIn each of the SINGLE BATTLE ROOMS,\nseven TRAINERS await your challenge.\pIf you manage to defeat all seven,\nyou will earn Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleTowerLobby_Text_SelectThreeMons
```
Now please select the three POKéMON\nthat are to be entered.$
```
### BattleFrontier_BattleTowerLobby_Text_WelcomeDoubleBattle
```
Where the talents of TRAINERS\nare put to the test!\pWelcome to the BATTLE TOWER!\pI am your guide to the DOUBLE\nBATTLE ROOMS.$
```
### BattleFrontier_BattleTowerLobby_Text_TakeDoublesChallenge
```
Would you like to take the DOUBLE\nBATTLE ROOM challenge?$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainDoublesChallenge
```
The BATTLE TOWER's DOUBLE BATTLE\nROOMS are facilities for conducting\lDOUBLE BATTLES with four POKéMON.\pThere are many DOUBLE BATTLE ROOMS\nin the BATTLE TOWER for team battles.\pIn each of the DOUBLE BATTLE ROOMS,\nseven TRAINERS await your challenge.\pIf you manage to defeat all seven,\nyou will earn Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleTowerLobby_Text_PleaseSelectFourMons
```
Now please select the four POKéMON\nthat are to be entered.$
```
### BattleFrontier_BattleTowerLobby_Text_WelcomeMultiBattle
```
Where the talents of TRAINERS\nare put to the test!\pWelcome to the BATTLE TOWER!\pI am your guide to the MULTI\nBATTLE ROOMS.$
```
### BattleFrontier_BattleTowerLobby_Text_TakeMultisChallenge
```
Would you like to take the MULTI\nBATTLE ROOM challenge?$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainMultisChallenge
```
The BATTLE TOWER's MULTI BATTLE\nROOMS are facilities for conducting\lMULTI BATTLES.\pFor MULTI BATTLES, you must partner\nwith a TRAINER in the TOWER and enter\lwith two POKéMON each.\pInside the TOWER is a room named\nthe BATTLE SALON where you may meet\lother TRAINERS.\pThere, you must find a TRAINER to act\nas your partner in MULTI BATTLES.\pOnce you have partnered up, you will\nbe shown to a MULTI BATTLE ROOM.\pIn the MULTI BATTLE ROOM, seven\ntag teams await your challenge.\pIf you manage to defeat all seven\nteams, you will earn Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleTowerLobby_Text_PleaseSelectTwoMons
```
Now please select the two POKéMON\nthat are to be entered.$
```
### BattleFrontier_BattleTowerLobby_Text_WelcomeLinkMultiBattle
```
Where the talents of TRAINERS\nare put to the test!\pWelcome to the BATTLE TOWER!\pI am your guide to the LINK MULTI\nBATTLE ROOMS.$
```
### BattleFrontier_BattleTowerLobby_Text_TakeLinkMultisChallenge
```
Would you like to take the LINK MULTI\nBATTLE ROOM challenge?$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainLinkMultisChallenge
```
The BATTLE TOWER's MULTI BATTLE\nROOMS are facilities for conducting\lMULTI BATTLES with a friend.\pYou must link with your friend using\nWireless Adapters or a Game Boy\lAdvance Game Link cable.\pYou must partner with your friend and\nenter two different kinds of POKéMON.\pThere are many MULTI BATTLE ROOMS\nin the BATTLE TOWER for team battles.\pIn a MULTI BATTLE ROOM, seven\ntag teams await you and your friend\lto make a tag-team challenge.\pIf you manage to defeat all seven\nteams, you will earn Battle Points.\pPlease beware that unlike other ROOMS,\nyou may not interrupt your challenge.\pOnce you start, you must battle seven\nMULTI BATTLES in a row nonstop.$
```
### BattleFrontier_BattleTowerLobby_Text_PleaseSelectTwoMons2
```
Now please select the two POKéMON\nthat are to be entered.$
```
### BattleFrontier_BattleTowerLobby_Text_ChoseSameMonAsFriend
```
You have chosen the same kind of\nPOKéMON as your friend.\pPlease choose two POKéMON different\nfrom your friend's, match the level\lyou wish to enter, and register again.$
```
### BattleFrontier_BattleTowerLobby_Text_LinkMultiOnlyForTwoPlayers
```
The LINK MULTI BATTLE ROOM challenge\nis only for two linked players.$
```
### BattleFrontier_BattleTowerLobby_Text_FriendAlsoSelectedMon
```
Your friend has also selected\nthe POKéMON {STR_VAR_1}.$
```
### BattleFrontier_BattleTowerLobby_Text_FriendAlsoSelectedMons
```
Your friend has also selected the\nPOKéMON {STR_VAR_1} and {STR_VAR_2}.$
```
### BattleFrontier_BattleTowerLobby_Text_FriendChoseDifferentLvlMode
```
Your friend has chosen a different\nbattle level.$
```
### BattleFrontier_BattleTowerLobby_Text_FriendChoseDifferentLvlModeSameMon
```
Your friend has chosen a different\nbattle level.\pYour friend has also selected\nthe POKéMON {STR_VAR_1}.$
```
### BattleFrontier_BattleTowerLobby_Text_FriendChoseDifferentLvlModeSameMons
```
Your friend has chosen a different\nbattle level.\pYour friend has also selected the\nPOKéMON {STR_VAR_1} and {STR_VAR_2}.$
```
### BattleFrontier_BattleTowerLobby_Text_ChooseDifferentMonsMatchLvlMode
```
Please choose two POKéMON different\nfrom your friend's, match the level\lyou wish to enter, and register again.$
```
### BattleFrontier_BattleTowerLobby_Text_SaveGameBeforeShowingIn
```
I will save the game before\nshowing you in. Please wait.$
```
### BattleFrontier_BattleTowerLobby_Text_CongratsDefeatedMaiden
```
Congratulations!\nYou have defeated the SALON MAIDEN\land swept seven TRAINERS!$
```
### BattleFrontier_BattleTowerLobby_Text_AwardYouTheseBattlePoints
```
In recognition of your infinite talent,\nwe award you these Battle Point(s).$
```
### BattleFrontier_Text_ObtainedXBattlePoints
```
{PLAYER} obtained {STR_VAR_1} Battle Point(s).$
```
### BattleFrontier_BattleTowerLobby_Text_RulesAreListed
```
The BATTLE TOWER rules are listed.$
```
### BattleFrontier_BattleTowerLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainTowerRules
```
The BATTLE TOWER is a facility where\nfour types of battles are waged--\lSINGLE BATTLE, DOUBLE BATTLE, MULTI\lBATTLE, and LINK MULTI BATTLE.\pFor each of these types, there are\nseparate BATTLE ROOMS.\pPlease speak with a guide offering\nthe type of battle you wish to enter.$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainMonRules
```
Depending on the BATTLE ROOM you are\nentering, you will be required to take\la certain number of POKéMON.\pThe SINGLE BATTLE mode requires\nthree POKéMON.\pThe DOUBLE BATTLE mode requires four,\nand the MULTI modes both require two.$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainSalonRules
```
The BATTLE SALON is where you must\nfind a partner to form a tag team for\lthe MULTI BATTLE ROOM challenge.\pChoose the best partner for you by\nexamining other TRAINERS'\lPOKéMON and their moves.\pYou may choose a new tag partner\nafter winning seven straight matches.$
```
### BattleFrontier_BattleTowerLobby_Text_ExplainMultiLinkRules
```
The LINK MULTI BATTLE Mode is for two\nfriends to mount a challenge together.\pYou and your friend must be linked with\nWireless Adapters or a GBA Game Link\lcable.\pYou must choose two POKéMON at\nthe registration counter.\pThese POKéMON must be different\nfrom those of your friend.\pYou may not interrupt this challenge\nin the middle, unlike other modes.$
```

# BattleFrontier_BattleTowerBattleRoom

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_TOWER_BATTLE_ROOM`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_TOWER_BATTLE_ROOM`
- **music**: `MUS_B_TOWER`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_FRONTIER`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_TOWER_BATTLE_OPPONENT` | `OBJ_EVENT_GFX_VAR_0` | 5,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_BATTLE_TOWER_OPPONENT` |
| `LOCALID_TOWER_BATTLE_ATTENDANT_1` | `OBJ_EVENT_GFX_TEALA` | 1,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `0` |
| `LOCALID_TOWER_BATTLE_ATTENDANT_2` | `OBJ_EVENT_GFX_TEALA` | 4,8 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `0` |

## Warps (2)
- #0 (5,8) → `MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY` warp #2
- #1 (6,8) → `MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY` warp #2

## Referenced flags (1)
- `FLAG_CANCEL_BATTLE_ROOM_CHALLENGE`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_RESULT`
- `VAR_TEMP_0`
- `VAR_TEMP_1`
- `VAR_TEMP_2`
- `VAR_TEMP_F`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_SaveBattle`
- `gStringVar4`

## Scripts (56)
### BattleFrontier_BattleTowerBattleRoom_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleTowerBattleRoom_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleTowerBattleRoom_OnWarp
```
### BattleFrontier_BattleTowerBattleRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleTowerBattleRoom_EventScript_SetUpObjects
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_SetUpObjects
```
setvar VAR_TEMP_1, 1
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_2, BattleFrontier_BattleTowerBattleRoom_Movement_SetInvisible
end
```
### BattleFrontier_BattleTowerBattleRoom_OnFrame
```
map_script_2 VAR_TEMP_0, 0, BattleFrontier_BattleTowerBattleRoom_EventScript_EnterRoom
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_EnterRoom
```
setvar VAR_TEMP_0, 1
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerBattleRoom_Movement_PlayerEnter
waitmovement 0
frontier_get FRONTIER_DATA_BATTLE_NUM
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleTowerBattleRoom_EventScript_OpponentEnter
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, BattleFrontier_BattleTowerBattleRoom_Movement_AttendantApproachPlayer
waitmovement 0
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceAttendant
waitmovement 0
setvar VAR_TEMP_2, 1
frontier_set FRONTIER_DATA_RECORD_DISABLED, TRUE
goto BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_OpponentEnter
```
tower_setopponent
addobject LOCALID_TOWER_BATTLE_OPPONENT
applymovement LOCALID_TOWER_BATTLE_OPPONENT, BattleFrontier_BattleTowerBattleRoom_Movement_OpponentEnter
waitmovement 0
tower_getopponentintro 0
msgbox gStringVar4, MSGBOX_DEFAULT
waitmessage
call BattleFrontier_BattleTowerBattleRoom_EventScript_DoTowerBattle
switch VAR_RESULT
case B_OUTCOME_WON, BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedOpponent
```
### BattleFrontier_BattleTower_EventScript_WarpToLobbyLost
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST
tower_set TOWER_DATA_LVL_MODE
setvar VAR_0x8004, FANCOUNTER_USED_BATTLE_TOWER
special Script_TryGainNewFanFromCounter
goto BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedOpponent
```
call BattleFrontier_EventScript_IncrementWinStreak
tower_setbattlewon
switch VAR_RESULT
case 7, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
applymovement LOCALID_TOWER_BATTLE_OPPONENT, BattleFrontier_BattleTowerBattleRoom_Movement_OpponentExit
waitmovement 0
removeobject LOCALID_TOWER_BATTLE_OPPONENT
frontier_getbrainstatus
call_if_ne VAR_RESULT, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattleTowerBattleRoom_EventScript_SecondAttendantEnter
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, BattleFrontier_BattleTowerBattleRoom_Movement_AttendantApproachPlayer
waitmovement 0
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceAttendant
waitmovement 0
msgbox BattleFrontier_BattleTowerBattleRoom_Text_RestoreMonsToFullHealth, MSGBOX_DEFAULT
playfanfare MUS_HEAL
waitfanfare
special HealPlayerParty
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
frontier_getbrainstatus
copyvar VAR_TEMP_F, VAR_RESULT
goto_if_ne VAR_RESULT, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattleTowerBattleRoom_EventScript_MaidenUpNext
frontier_get FRONTIER_DATA_BATTLE_NUM
call BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyForOpponent
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponentNoRecord
multichoice 19, 4, MULTI_GO_ON_RECORD_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_ContinueChallenge
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRecordBattle
case 2, BattleFrontier_BattleTowerBattleRoom_EventScript_AskPauseChallenge
case 3, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponentNoRecord
```
multichoice 20, 6, MULTI_GO_ON_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_ContinueChallenge
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskPauseChallenge
case 2, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskRecordBattle
```
message BattleFrontier_BattleTowerBattleRoom_Text_RecordYourBattle
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_RecordBattle
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_RecordBattle
```
call BattleFrontier_EventScript_SaveBattle
goto BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskPauseChallenge
```
msgbox BattleFrontier_BattleTowerBattleRoom_Text_SaveAndQuitGame, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
case YES, BattleFrontier_BattleTowerBattleRoom_EventScript_PauseChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskRetireChallenge
```
message BattleFrontier_BattleTowerBattleRoom_Text_CancelYourChallenge
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_RetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ContinueChallenge
```
closemessage
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceBattle
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, BattleFrontier_BattleTowerBattleRoom_Movement_AttendantReturnToPos
waitmovement 0
goto BattleFrontier_BattleTowerBattleRoom_EventScript_OpponentEnter
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_WON
tower_set TOWER_DATA_LVL_MODE
setvar VAR_0x8004, FANCOUNTER_USED_BATTLE_TOWER
special Script_TryGainNewFanFromCounter
goto BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_PauseChallenge
```
message BattleFrontier_BattleTowerBattleRoom_Text_SavingPleaseWait
waitmessage
tower_save CHALLENGE_STATUS_PAUSED
playse SE_SAVE
waitse
fadescreen FADE_TO_BLACK
frontier_reset
end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyForOpponent
```
copyvar VAR_TEMP_F, VAR_RESULT
switch VAR_TEMP_F
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor2ndOpponent
case 2, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor3rdOpponent
case 3, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor4thOpponent
case 4, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor5thOpponent
case 5, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor6thOpponent
case 6, BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor7thOpponent
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor2ndOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor2ndOpponent
waitmessage
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor3rdOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor3rdOpponent
waitmessage
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor4thOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor4thOpponent
waitmessage
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor5thOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor5thOpponent
waitmessage
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor6thOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor6thOpponent
waitmessage
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_ReadyFor7thOpponent
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor7thOpponent
waitmessage
return
```
### BattleFrontier_EventScript_IncrementWinStreak
```
frontier_incrementstreak
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_SecondAttendantEnter
```
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_2, BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantEnter
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_2, Common_Movement_WalkInPlaceLeft
waitmovement 0
playse SE_PIN
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_2, BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantDelay
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, BattleFrontier_BattleTowerBattleRoom_Movement_AttendantFaceSecondAttendant
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_2, BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantExit
waitmovement 0
return
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_MaidenUpNext
```
goto_if_eq VAR_TEMP_2, 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaiden
msgbox BattleFrontier_BattleTowerBattleRoom_Text_SalonMaidenOnHerWay, MSGBOX_DEFAULT
setvar VAR_TEMP_2, 1
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaiden
```
message BattleFrontier_BattleTowerBattleRoom_Text_ReadyForSalonMaiden
waitmessage
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaidenNoRecord
multichoice 19, 4, MULTI_GO_ON_RECORD_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabel
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRecordBattle
case 2, BattleFrontier_BattleTowerBattleRoom_EventScript_AskPauseChallenge
case 3, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaiden
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaidenNoRecord
```
multichoice 20, 6, MULTI_GO_ON_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabel
case 1, BattleFrontier_BattleTowerBattleRoom_EventScript_AskPauseChallenge
case 2, BattleFrontier_BattleTowerBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleTowerBattleRoom_EventScript_AskReadyForMaiden
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabel
```
call BattleFrontier_EventScript_SetBrainObjectGfx
closemessage
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceBattle
waitmovement 0
applymovement LOCALID_TOWER_BATTLE_ATTENDANT_1, BattleFrontier_BattleTowerBattleRoom_Movement_AttendantReturnToPos
waitmovement 0
addobject LOCALID_TOWER_BATTLE_OPPONENT
applymovement LOCALID_TOWER_BATTLE_OPPONENT, BattleFrontier_BattleTowerBattleRoom_Movement_AnabelEnter
waitmovement 0
switch VAR_TEMP_F
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattleTowerBattleRoom_EventScript_AnabelGoldIntro
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelSilver
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelGold
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelSilver
msgbox BattleFrontier_BattleTowerBattleRoom_Text_GreetingsImAnabel, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelSilver
```
msgbox BattleFrontier_BattleTowerBattleRoom_Text_LetMeSeeYourTalent, MSGBOX_DEFAULT
call BattleFrontier_BattleTowerBattleRoom_EventScript_DoTowerBattle
goto_if_eq VAR_RESULT, B_OUTCOME_WON, BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedAnabelSilver
goto BattleFrontier_BattleTower_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedAnabelSilver
```
call BattleFrontier_EventScript_IncrementWinStreak
frontier_getsymbols
goto_if_ne VAR_RESULT, 0, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattleTowerBattleRoom_Text_AnabelTalentShallBeRecognized, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattleTowerBattleRoom_Text_ReceivedAbilitySymbol
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattleTowerBattleRoom_Text_UntilNextTime, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_AnabelGoldIntro
```
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelGold
msgbox BattleFrontier_BattleTowerBattleRoom_Text_AnabelYouCameBack, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_BattleAnabelGold
```
msgbox BattleFrontier_BattleTowerBattleRoom_Text_LetsBeginShallWe, MSGBOX_DEFAULT
call BattleFrontier_BattleTowerBattleRoom_EventScript_DoTowerBattle
goto_if_eq VAR_RESULT, B_OUTCOME_WON, BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedAnabelGold
goto BattleFrontier_BattleTower_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_DefeatedAnabelGold
```
call BattleFrontier_EventScript_IncrementWinStreak
frontier_getsymbols
goto_if_eq VAR_RESULT, 2, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattleTowerBattleRoom_Text_AnabelCongratsYourPassPlease, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattleTowerBattleRoom_Text_AbilitySymbolTookGoldenShine
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattleTowerBattleRoom_Text_WishICouldBattleYouAgain, MSGBOX_DEFAULT
goto BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_DoTowerBattle
```
closemessage
setvar VAR_TEMP_2, 0
frontier_set FRONTIER_DATA_RECORD_DISABLED, FALSE
special HealPlayerParty
setvar VAR_0x8004, SPECIAL_BATTLE_TOWER
setvar VAR_0x8005, 0
special DoSpecialTrainerBattle
copyvar VAR_0x8004, VAR_FRONTIER_BATTLE_MODE
goto_if_eq VAR_0x8004, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerBattleRoom_EventScript_EndTowerBattle
frontier_restorehelditems
special HealPlayerParty
frontier_resetsketch
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_EndTowerBattle
```
tower_setinterviewdata
frontier_get FRONTIER_DATA_BATTLE_OUTCOME
return
```
### BattleFrontier_EventScript_SetBrainObjectGfx
```
frontier_setbrainobj
return
```
### BattleFrontier_BattleTowerBattleRoom_Movement_PlayerEnter
```
walk_up
walk_up
walk_up
face_right
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceAttendant
```
face_down
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_PlayerFaceBattle
```
face_right
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_OpponentEnter
```
walk_down
walk_down
walk_down
walk_down
face_left
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_OpponentExit
```
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_AttendantApproachPlayer
```
walk_right
walk_right
walk_right
walk_up
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_AttendantReturnToPos
```
walk_down
walk_left
walk_left
walk_left
face_right
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_SetInvisible
```
set_invisible
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantEnter
```
set_visible
delay_16
walk_up
walk_left
walk_left
delay_8
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantExit
```
walk_right
walk_right
walk_down
set_invisible
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_SecondAttendantDelay
```
delay_16
delay_16
delay_16
delay_16
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_AttendantFaceSecondAttendant
```
face_right
delay_16
delay_16
delay_16
delay_16
walk_in_place_right
step_end
```
### BattleFrontier_BattleTowerBattleRoom_Movement_AnabelEnter
```
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
face_left
step_end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobby
```
copyvar VAR_RESULT, VAR_FRONTIER_BATTLE_MODE
goto_if_eq VAR_RESULT, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyDoubles
goto_if_eq VAR_RESULT, FRONTIER_MODE_MULTIS, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyMultis
goto_if_eq VAR_RESULT, FRONTIER_MODE_LINK_MULTIS, BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyLinkMultis
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY, 6, 6
waitstate
end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyDoubles
```
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY, 10, 6
waitstate
end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyMultis
```
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY, 14, 6
waitstate
end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_WarpToLobbyLinkMultis
```
tower_closelink
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_LOBBY, 18, 6
waitstate
end
```
### BattleFrontier_BattleTowerBattleRoom_EventScript_RetireChallenge
```
setflag FLAG_CANCEL_BATTLE_ROOM_CHALLENGE
goto BattleFrontier_BattleTower_EventScript_WarpToLobbyLost
end
```

## Texts (26)
### BattleFrontier_BattleTowerBattleRoom_Text_RestoreMonsToFullHealth
```
We will restore your POKéMON to\nfull health.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyForOpponent
```
You will be facing opponent no. {STR_VAR_1}.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor2ndOpponent
```
You will be facing opponent no. 2.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor3rdOpponent
```
You will be facing opponent no. 3.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor4thOpponent
```
You will be facing opponent no. 4.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor5thOpponent
```
You will be facing opponent no. 5.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor6thOpponent
```
You will be facing opponent no. 6.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyFor7thOpponent
```
You will be facing opponent no. 7.\nAre you ready?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_RecordYourBattle
```
Record your battle on your\nFRONTIER PASS?$
```
### BattleFrontier_BattleTowerLobby_Text_BattleRecordedOnPass
```
{PLAYER}'s battle was recorded\non the FRONTIER PASS.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_SaveAndQuitGame
```
Would you like to save and\nquit the game?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_SavingPleaseWait
```
Saving your battle data.\nPlease wait.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_CancelYourChallenge
```
Would you like to cancel your BATTLE\nROOM challenge?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_RecordCouldntBeSaved
```
There was an error of some sort.\nYour record could not be saved.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_SalonMaidenOnHerWay
```
Excuse me, but…\pOur leader, the SALON MAIDEN, is on\nher way here in hopes of battling you.\pShe should be arriving very shortly.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReadyForSalonMaiden
```
You will be facing the SALON MAIDEN.\nAre you prepared?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_GreetingsImAnabel
```
Greetings…\nMy name is ANABEL.\pI am the SALON MAIDEN, and I am in\ncharge of running the BATTLE TOWER…\pI have heard several rumors\nabout you…\pIn all honesty, what I have heard does\nnot seem attractive in any way…\pThe reason I've come to see you…\nWell, there is but one reason…$
```
### BattleFrontier_BattleTowerBattleRoom_Text_LetMeSeeYourTalent
```
Let me see your talent in\nits entirety…$
```
### BattleFrontier_BattleTowerBattleRoom_Text_AnabelTalentShallBeRecognized
```
ANABEL: Fufufu, nicely done…\pYour FRONTIER PASS, please…\nYour talent shall be recognized.$
```
### BattleFrontier_BattleTowerBattleRoom_Text_ReceivedAbilitySymbol
```
The Ability Symbol was embossed on\nthe FRONTIER PASS!$
```
### BattleFrontier_BattleTowerBattleRoom_Text_UntilNextTime
```
… … … … … …\pYou have confidence in your POKéMON\nbattling talent, don't you?\pI urge you to keep battling and\nkeep on winning.\pI will be waiting for you.\nUntil the next time we meet…$
```
### BattleFrontier_BattleTowerBattleRoom_Text_AnabelYouCameBack
```
ANABEL: You really did come back to\nsee me…\p… … … … … …\pYou've won straight matches to see me…\nI won't have to hold back against you…\pIt's been too long now…\pToo long since I've been able to battle\nwithout thinking about anything…$
```
### BattleFrontier_BattleTowerBattleRoom_Text_LetsBeginShallWe
```
Let's begin, shall we?$
```
### BattleFrontier_BattleTowerBattleRoom_Text_AnabelCongratsYourPassPlease
```
ANABEL: Fufu, congratulations…\nYour FRONTIER PASS, please…$
```
### BattleFrontier_BattleTowerBattleRoom_Text_AbilitySymbolTookGoldenShine
```
The Ability Symbol took on\na golden shine!$
```
### BattleFrontier_BattleTowerBattleRoom_Text_WishICouldBattleYouAgain
```
That was fun…\pI have never had a POKéMON battle\nso enjoyable before…\pI wish I could battle with you again…$
```

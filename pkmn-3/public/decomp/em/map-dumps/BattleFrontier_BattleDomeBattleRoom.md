# BattleFrontier_BattleDomeBattleRoom

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_DOME_BATTLE_ROOM`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_DOME_BATTLE_ROOM`
- **music**: `MUS_B_DOME`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (15 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_DOME_ANNOUNCER` | `OBJ_EVENT_GFX_REPORTER_M` | 5,4 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_DOME_AUDIENCE_TWIN` | `OBJ_EVENT_GFX_TWIN` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 9,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 11,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 16,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_DOME_AUDIENCE_WALKING` | `OBJ_EVENT_GFX_MAN_1` | 4,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 16,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 8,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_DOME_REFEREE` | `OBJ_EVENT_GFX_MAN_2` | 0,4 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 12,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 13,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_1` | 10,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_DOME_PLAYER` | `OBJ_EVENT_GFX_VAR_1` | 4,9 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 14,2 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_DOME_OPPONENT` | `OBJ_EVENT_GFX_VAR_0` | 11,6 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `0` |

## Referenced variables (15)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_1`
- `VAR_2`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_OBJ_GFX_ID_1`
- `VAR_RESULT`
- `VAR_TEMP_0`
- `VAR_TEMP_1`
- `VAR_TEMP_2`
- `VAR_TEMP_9`
- `VAR_TEMP_D`
- `VAR_TEMP_E`
- `VAR_TEMP_F`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_SetBrainObjectGfx`
- `gStringVar4`

## Scripts (92)
### BattleFrontier_BattleDomeBattleRoom_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_BattleDomeBattleRoom_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleDomeBattleRoom_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleDomeBattleRoom_OnWarp
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattleDomeBattleRoom_OnResume
```
### BattleFrontier_BattleDomeBattleRoom_OnTransition
```
dome_setopponentgfx
frontier_get FRONTIER_DATA_BATTLE_NUM
copyvar VAR_TEMP_F, VAR_RESULT
call_if_eq VAR_RESULT, DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_SetWalkingAudienceMemberPos
call BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfx
end
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfx
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfxMale
goto_if_eq VAR_RESULT, FEMALE, BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfxFemale
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfxMale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfxFemale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_MAY_NORMAL
return
```
### BattleFrontier_BattleDomeBattleRoom_OnFrame
```
map_script_2 VAR_TEMP_0, 0, BattleFrontier_BattleDomeBattleRoom_EventScript_EnterRoom
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_EnterRoom
```
lockall
call BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
call_if_eq VAR_RESULT, DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_TryDoAudienceMemberWalkToSeat
applymovement LOCALID_DOME_ANNOUNCER, Common_Movement_WalkInPlaceDown
waitmovement 0
call BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayer
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerHasEnteredDome, MSGBOX_DEFAULT
closemessage
showobjectat LOCALID_DOME_PLAYER, MAP_BATTLE_FRONTIER_BATTLE_DOME_BATTLE_ROOM
goto_if_ne VAR_TEMP_F, DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerEnter
goto_if_ne VAR_TEMP_E, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerEnterForTucker
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerEnter
```
applymovement LOCALID_DOME_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_PlayerEnter
goto BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceReactToPlayer
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerEnterForTucker
```
applymovement LOCALID_DOME_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_PlayerEnterForTucker
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceReactToPlayer
```
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitmovement 0
goto_if_ne VAR_TEMP_F, DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_BattleOpponent
goto_if_ne VAR_TEMP_E, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTucker
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_BattleOpponent
```
dome_getopponentname
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerVersusTrainer, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DOME_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_PlayerStepForward
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_OpponentStepForward
waitmovement 0
tower_getopponentintro 0
msgbox gStringVar4, MSGBOX_DEFAULT
closemessage
dome_initopponentparty
call BattleFrontier_BattleDomeBattleRoom_EventScript_DoDomeBattle
setvar VAR_TEMP_2, NO_DRAW
switch VAR_RESULT
case B_OUTCOME_WON, BattleFrontier_BattleDomeBattleRoom_EventScript_DefeatedOpponent
case B_OUTCOME_LOST, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToOpponent
case B_OUTCOME_FORFEITED, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToOpponent
setvar VAR_TEMP_2, DRAW_TRAINER
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_Draw
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_RefereeDecisionPleaseWait, MSGBOX_DEFAULT
closemessage
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
delay 60
applymovement LOCALID_DOME_REFEREE, BattleFrontier_BattleDomeBattleRoom_Movement_RefereeEnter
waitmovement 0
applymovement LOCALID_DOME_ANNOUNCER, BattleFrontier_BattleDomeBattleRoom_Movement_AnnouncerFaceLeft
waitmovement 0
delay 180
applymovement LOCALID_DOME_REFEREE, BattleFrontier_BattleDomeBattleRoom_Movement_RefereeExit
waitmovement 0
goto_if_eq VAR_TEMP_2, DRAW_TUCKER, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToOpponent @ Tucker always wins on a draw
dome_compareseeds
switch VAR_RESULT
case 1, BattleFrontier_BattleDomeBattleRoom_EventScript_DefeatedOpponent
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_LostToOpponent
```
applymovement LOCALID_DOME_ANNOUNCER, Common_Movement_WalkInPlaceDown
waitmovement 0
dome_getopponentname
call_if_eq VAR_TEMP_2, NO_DRAW, BattleFrontier_BattleDomeBattleRoom_EventScript_OpponentWon
call_if_eq VAR_TEMP_2, DRAW_TRAINER, BattleFrontier_BattleDomeBattleRoom_EventScript_OpponentWonDraw
call_if_eq VAR_TEMP_2, DRAW_TUCKER, BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerWonDraw
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
delay 60
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_LostTourney
```
dome_resolvewinners DOME_PLAYER_LOST_MATCH
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_WarpToLobbyLost
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST
goto BattleFrontier_BattleDomeBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_OpponentWon
```
frontier_gettrainername STR_VAR_2
message BattleFrontier_BattleDomeBattleRoom_Text_TrainerIsWinner
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_OpponentWonDraw
```
frontier_gettrainername STR_VAR_1
message BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerTrainer
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerWonDraw
```
message BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerTucker
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_DefeatedOpponent
```
applymovement LOCALID_DOME_ANNOUNCER, Common_Movement_WalkInPlaceDown
waitmovement 0
call_if_eq VAR_TEMP_2, NO_DRAW, BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerWon
call_if_eq VAR_TEMP_2, DRAW_TRAINER, BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerWonDraw
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
delay 60
dome_getroundtext
dome_resolvewinners DOME_PLAYER_WON_MATCH
frontier_get FRONTIER_DATA_BATTLE_NUM
addvar VAR_RESULT, 1
frontier_set FRONTIER_DATA_BATTLE_NUM, VAR_RESULT
switch VAR_RESULT
case DOME_ROUNDS_COUNT, BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
setvar VAR_0x8006, 1
warp MAP_BATTLE_FRONTIER_BATTLE_DOME_PRE_BATTLE_ROOM, 5, 3
waitstate
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
```
applymovement LOCALID_DOME_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_PlayerApproachAudience
waitmovement 0
frontier_get FRONTIER_DATA_LVL_MODE
switch VAR_RESULT
case FRONTIER_LVL_OPEN, BattleFrontier_BattleDomeBattleRoom_EventScript_WonLvOpenTourney
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLv50Champ, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeBattleRoom_EventScript_CelebrateWin
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_WonLvOpenTourney
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLvOpenChamp, MSGBOX_DEFAULT
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_CelebrateWin
```
special DoDomeConfetti
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
delay 60
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_WON
goto BattleFrontier_BattleDomeBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerWon
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsWinner, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_PlayerWonDraw
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerPlayer, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayer
```
dome_get DOME_DATA_ATTEMPTED_CHALLENGE
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttempt
dome_get DOME_DATA_HAS_WON_CHALLENGE
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWon
dome_get DOME_DATA_WIN_STREAK_ACTIVE
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreak
goto BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampion
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttempt
```
call BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
switch VAR_RESULT
case DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptRound1
case DOME_ROUND2, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptRound2
case DOME_SEMIFINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptSemifinal
case DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptFinal
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptRound1
```
message BattleFrontier_BattleDomeBattleRoom_Text_BrightNewHope
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptRound2
```
message BattleFrontier_BattleDomeBattleRoom_Text_RisingStar
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptSemifinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_WillTheyRaceToChampionship
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerFirstAttemptFinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_CanAchieveChampionFirstTry
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWon
```
call BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
switch VAR_RESULT
case DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonRound1
case DOME_ROUND2, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonRound2
case DOME_SEMIFINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonSemifinal
case DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonFinal
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonRound1
```
message BattleFrontier_BattleDomeBattleRoom_Text_CanLossBeAvenged
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonRound2
```
message BattleFrontier_BattleDomeBattleRoom_Text_OnFireForChampionship
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonSemifinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_WinHereAdvancesToFinal
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerNeverWonFinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_WillLongHeldDreamComeTrue
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampion
```
goto_if_ne VAR_TEMP_F, DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionNoTucker
switch VAR_TEMP_E
case FRONTIER_BRAIN_SILVER, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerSilver
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerGold
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerSilver
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerGold
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionNoTucker
```
call BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
switch VAR_RESULT
case DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionRound1
case DOME_ROUND2, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionRound2
case DOME_SEMIFINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionSemifinal
case DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionFinal
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionRound1
```
message BattleFrontier_BattleDomeBattleRoom_Text_TheInvincibleChampion
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionRound2
```
message BattleFrontier_BattleDomeBattleRoom_Text_CanAnyoneHopeToBeatTrainer
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionSemifinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_DoBattlesExistSolelyForTrainer
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerChampionFinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_CurrentChampAimingToRetainTitle
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerSilver
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_FeelGlowOfTrueMaster, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerPreTuckerGold
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_CanWinStreakBeStretched, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreak
```
call BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
switch VAR_RESULT
case DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakRound1
case DOME_ROUND2, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakRound2
case DOME_SEMIFINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakSemifinal
case DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakFinal
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakRound1
```
message BattleFrontier_BattleDomeBattleRoom_Text_FormerChampHasReturned
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakRound2
```
message BattleFrontier_BattleDomeBattleRoom_Text_FormerToughnessReturned
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakSemifinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_WillDoExpectedAdvanceToFinals
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnouncePlayerBrokenStreakFinal
```
message BattleFrontier_BattleDomeBattleRoom_Text_WillFormerChampRegainGlory
waitmessage
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_GetRoundNum
```
frontier_get FRONTIER_DATA_BATTLE_NUM
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTucker
```
switch VAR_TEMP_E
case FRONTIER_BRAIN_SILVER, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerSilver
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerGold
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerSilver
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerGold
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerSilver
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_MakeWayForDomeAceTucker, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerEnter
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AnnounceTuckerGold
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_LegendHasReturnedDomeAceTucker, MSGBOX_DEFAULT
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerEnter
```
closemessage
applymovement LOCALID_DOME_AUDIENCE_TWIN, BattleFrontier_BattleDomeBattleRoom_Movement_AudienceTwinJump
applymovement LOCALID_DOME_ANNOUNCER, BattleFrontier_BattleDomeBattleRoom_Movement_AnnouncerMoveForTuckerEntrance
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_TuckerEnterAndDance
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
waitmovement 0
message BattleFrontier_BattleDomeBattleRoom_Text_SpectatorTuckerChant
waitmessage
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
switch VAR_TEMP_E
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerGoldIntro
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerSilver
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerGold
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerSilver
msgbox BattleFrontier_BattleDomeBattleRoom_Text_TuckerSilverIntro, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerSilver
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_LetsSeeYourStrategy, MSGBOX_DEFAULT
call BattleFrontier_BattleDomeBattleRoom_EventScript_DoTuckerBattle
switch VAR_RESULT
case B_OUTCOME_LOST, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToTucker
case B_OUTCOME_FORFEITED, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToTucker
case B_OUTCOME_DREW, BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerDraw
msgbox BattleFrontier_BattleDomeBattleRoom_Text_IncredibleVictorIsPlayer, MSGBOX_DEFAULT
dome_resolvewinners DOME_PLAYER_WON_MATCH
frontier_getsymbols
goto_if_ne VAR_RESULT, 0, BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
closemessage
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_TuckerApproachPlayer
waitmovement 0
msgbox BattleFrontier_BattleDomeBattleRoom_Text_SeeYourFrontierPass, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattleDomeBattleRoom_Text_ReceivedTacticsSymbol
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattleDomeBattleRoom_Text_WontUnderestimateYouNextTime, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerGoldIntro
```
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerGold
msgbox BattleFrontier_BattleDomeBattleRoom_Text_TuckerGoldIntro, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_BattleTuckerGold
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_UnleashAllPowerIPossess, MSGBOX_DEFAULT
call BattleFrontier_BattleDomeBattleRoom_EventScript_DoTuckerBattle
switch VAR_RESULT
case B_OUTCOME_LOST, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToTucker
case B_OUTCOME_FORFEITED, BattleFrontier_BattleDomeBattleRoom_EventScript_LostToTucker
case B_OUTCOME_DREW, BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerDraw
msgbox BattleFrontier_BattleDomeBattleRoom_Text_IncredibleVictorIsPlayer, MSGBOX_DEFAULT
dome_resolvewinners DOME_PLAYER_WON_MATCH
frontier_getsymbols
goto_if_eq VAR_RESULT, 2, BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
closemessage
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_TuckerApproachPlayer
waitmovement 0
msgbox BattleFrontier_BattleDomeBattleRoom_Text_NeverLostWhenPowerUnleashed, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattleDomeBattleRoom_Text_TacticsSymbolTookGoldenShine
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattleDomeBattleRoom_Text_LookForwardToNextEncounter, MSGBOX_DEFAULT
goto BattleFrontier_BattleDomeBattleRoom_EventScript_WonTourney
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_DoTuckerBattle
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_PlayerVersusTucker, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DOME_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_PlayerStepForward2
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_TuckerStepForward
waitmovement 0
call BattleFrontier_BattleDomeBattleRoom_EventScript_DoDomeBattle
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_LostToTucker
```
msgbox BattleFrontier_BattleDomeBattleRoom_Text_WinnerIsTucker, MSGBOX_DEFAULT
playse SE_M_ENCORE2
call BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
waitse
goto BattleFrontier_BattleDomeBattleRoom_EventScript_LostTourney
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_TuckerDraw
```
setvar VAR_TEMP_2, DRAW_TUCKER
goto BattleFrontier_BattleDomeBattleRoom_EventScript_Draw
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_DoDomeBattle
```
frontier_set FRONTIER_DATA_RECORD_DISABLED, FALSE
special HealPlayerParty
setvar VAR_0x8004, SPECIAL_BATTLE_DOME
setvar VAR_0x8005, 0
setvar VAR_TEMP_9, 1
special DoSpecialTrainerBattle
setvar VAR_TEMP_9, 0
dome_restorehelditems
special HealPlayerParty
dome_resetsketch
return
```
### BattleFrontier_BattleDomeBattleRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleDomeBattleRoom_EventScript_SetUpObjects
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_SetUpObjects
```
hideobjectat LOCALID_DOME_PLAYER, MAP_BATTLE_FRONTIER_BATTLE_DOME_BATTLE_ROOM
call BattleFrontier_BattleDomeBattleRoom_EventScript_AddAudience
call BattleFrontier_BattleDomeBattleRoom_EventScript_SetPlayerGfx
setvar VAR_TEMP_1, 1
applymovement LOCALID_PLAYER, BattleFrontier_BattleDomeBattleRoom_Movement_SetInvisible
frontier_get FRONTIER_DATA_BATTLE_NUM
goto_if_ne VAR_RESULT, DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_EndSetUpObjects
frontier_getbrainstatus
copyvar VAR_TEMP_E, VAR_RESULT
goto_if_eq VAR_RESULT, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattleDomeBattleRoom_EventScript_EndSetUpObjects
call BattleFrontier_EventScript_SetBrainObjectGfx
setobjectxyperm LOCALID_DOME_OPPONENT, 13, 9
removeobject LOCALID_DOME_OPPONENT
addobject LOCALID_DOME_OPPONENT
applymovement LOCALID_DOME_OPPONENT, BattleFrontier_BattleDomeBattleRoom_Movement_SetInvisibleFacingUp
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_EndSetUpObjects
```
end
```
### BattleFrontier_BattleDomeBattleRoom_OnResume
```
call_if_eq VAR_TEMP_9, 1, BattleFrontier_BattleDomeBattleRoom_EventScript_CallAddAudience
end
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_CallAddAudience
```
call BattleFrontier_BattleDomeBattleRoom_EventScript_AddAudience
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AddAudience
```
call_if_eq VAR_TEMP_F, DOME_ROUND1, BattleFrontier_BattleDomeBattleRoom_EventScript_AddRound1Audience
call_if_eq VAR_TEMP_F, DOME_ROUND2, BattleFrontier_BattleDomeBattleRoom_EventScript_AddRound2Audience
call_if_eq VAR_TEMP_F, DOME_SEMIFINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AddSemifinalAudience
call_if_eq VAR_TEMP_F, DOME_FINAL, BattleFrontier_BattleDomeBattleRoom_EventScript_AddFinalAudience
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AddRound1Audience
```
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AddRound2Audience
```
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 1, 3, 0
createvobject OBJ_EVENT_GFX_EXPERT_F, 4, 6, 0
createvobject OBJ_EVENT_GFX_NINJA_BOY, 6, 8, 0
createvobject OBJ_EVENT_GFX_LITTLE_GIRL, 9, 11, 0
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 11, 13, 0
createvobject OBJ_EVENT_GFX_MAN_5, 13, 15, 0
createvobject OBJ_EVENT_GFX_BEAUTY, 19, 7, 1
createvobject OBJ_EVENT_GFX_WOMAN_5, 22, 11, 1
createvobject OBJ_EVENT_GFX_LITTLE_BOY, 25, 15, 1
createvobject OBJ_EVENT_GFX_YOUNGSTER, 26, 2, 2
createvobject OBJ_EVENT_GFX_SCHOOL_KID_M, 29, 5, 1
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AddSemifinalAudience
```
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 1, 3, 0
createvobject OBJ_EVENT_GFX_EXPERT_F, 4, 6, 0
createvobject OBJ_EVENT_GFX_NINJA_BOY, 6, 8, 0
createvobject OBJ_EVENT_GFX_WOMAN_2, 7, 9, 0
createvobject OBJ_EVENT_GFX_LITTLE_GIRL, 9, 11, 0
createvobject OBJ_EVENT_GFX_LASS, 10, 12, 0
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 11, 13, 0
createvobject OBJ_EVENT_GFX_MAN_5, 13, 15, 0
createvobject OBJ_EVENT_GFX_GENTLEMAN, 15, 2, 1
createvobject OBJ_EVENT_GFX_NINJA_BOY, 16, 3, 1
createvobject OBJ_EVENT_GFX_WOMAN_2, 17, 4, 1
createvobject OBJ_EVENT_GFX_BEAUTY, 19, 7, 1
createvobject OBJ_EVENT_GFX_EXPERT_F, 20, 9, 1
createvobject OBJ_EVENT_GFX_WOMAN_5, 22, 11, 1
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 23, 13, 1
createvobject OBJ_EVENT_GFX_LITTLE_BOY, 25, 15, 1
createvobject OBJ_EVENT_GFX_YOUNGSTER, 26, 2, 2
createvobject OBJ_EVENT_GFX_HEX_MANIAC, 28, 5, 2
createvobject OBJ_EVENT_GFX_SCHOOL_KID_M, 29, 5, 1
createvobject OBJ_EVENT_GFX_MART_EMPLOYEE, 30, 6, 2
createvobject OBJ_EVENT_GFX_WOMAN_5, 31, 8, 2
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AddFinalAudience
```
createvobject OBJ_EVENT_GFX_NINJA_BOY, 0, 2, 0
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 1, 3, 0
createvobject OBJ_EVENT_GFX_BEAUTY, 2, 15, 0
createvobject OBJ_EVENT_GFX_MAN_5, 3, 5, 0
createvobject OBJ_EVENT_GFX_EXPERT_F, 4, 6, 0
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 5, 7, 0
createvobject OBJ_EVENT_GFX_NINJA_BOY, 6, 8, 0
createvobject OBJ_EVENT_GFX_WOMAN_2, 7, 9, 0
createvobject OBJ_EVENT_GFX_WOMAN_3, 8, 10, 0
createvobject OBJ_EVENT_GFX_LITTLE_GIRL, 9, 11, 0
createvobject OBJ_EVENT_GFX_LASS, 10, 12, 0
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 11, 13, 0
createvobject OBJ_EVENT_GFX_BEAUTY, 12, 14, 0
createvobject OBJ_EVENT_GFX_MAN_5, 13, 15, 2
createvobject OBJ_EVENT_GFX_HIKER, 14, 12, 2
createvobject OBJ_EVENT_GFX_GENTLEMAN, 15, 2, 1
createvobject OBJ_EVENT_GFX_NINJA_BOY, 16, 3, 1
createvobject OBJ_EVENT_GFX_WOMAN_2, 17, 4, 1
createvobject OBJ_EVENT_GFX_WOMAN_3, 18, 6, 1
createvobject OBJ_EVENT_GFX_BEAUTY, 19, 7, 1
createvobject OBJ_EVENT_GFX_EXPERT_F, 20, 9, 1
createvobject OBJ_EVENT_GFX_MAN_2, 21, 10, 1
createvobject OBJ_EVENT_GFX_WOMAN_5, 22, 11, 1
createvobject OBJ_EVENT_GFX_SCIENTIST_1, 23, 13, 1
createvobject OBJ_EVENT_GFX_GENTLEMAN, 24, 14, 1
createvobject OBJ_EVENT_GFX_LITTLE_BOY, 25, 15, 1
createvobject OBJ_EVENT_GFX_YOUNGSTER, 26, 2, 2
createvobject OBJ_EVENT_GFX_FAT_MAN, 27, 3, 2
createvobject OBJ_EVENT_GFX_HEX_MANIAC, 28, 5, 2
createvobject OBJ_EVENT_GFX_SCHOOL_KID_M, 29, 5, 1
createvobject OBJ_EVENT_GFX_MART_EMPLOYEE, 30, 6, 2
createvobject OBJ_EVENT_GFX_WOMAN_5, 31, 8, 2
return
```
### BattleFrontier_BattleDomeBattleRoom_Movement_SetInvisible
```
set_invisible
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_PlayerEnter
```
set_visible
delay_16
walk_up
walk_up
walk_up
walk_right
```
### BattleFrontier_BattleDomeBattleRoom_Movement_PlayerStepForward
```
walk_right
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_PlayerApproachAudience
```
walk_up
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_PlayerEnterForTucker
```
set_visible
delay_16
walk_up
walk_up
walk_up
walk_right
walk_right
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_PlayerStepForward2
```
walk_right
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_OpponentStepForward
```
walk_left
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_SetInvisibleFacingUp
```
face_up
set_invisible
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_TuckerEnterAndDance
```
set_visible
walk_up
walk_up
walk_up
face_left
delay_8
delay_4
face_down
delay_8
delay_4
face_right
delay_8
delay_4
face_up
delay_8
delay_4
face_left
delay_16
walk_fast_up
walk_fast_up
face_left
delay_8
delay_4
face_down
delay_8
delay_4
face_right
delay_8
delay_4
face_up
delay_8
delay_4
face_left
jump_2_left
unlock_facing_direction
face_up
lock_facing_direction
jump_2_left
jump_2_left
unlock_facing_direction
face_right
lock_facing_direction
jump_2_left
unlock_facing_direction
face_down
delay_2
face_left
delay_8
delay_4
face_up
delay_8
delay_4
face_right
delay_8
delay_4
face_down
delay_8
delay_4
face_left
delay_4
face_up
delay_4
face_right
delay_4
face_down
delay_4
face_left
delay_2
face_up
delay_2
face_right
delay_2
face_down
delay_2
face_left
lock_facing_direction
walk_right
walk_slow_right
walk_right
walk_slow_right
unlock_facing_direction
face_up
delay_16
jump_in_place_up
jump_in_place_up
delay_16
walk_right
walk_right
walk_right
jump_in_place_up
delay_16
walk_right
walk_down
walk_down
face_left
delay_2
face_up
delay_2
face_right
delay_2
face_down
delay_2
face_left
delay_4
walk_left
walk_left
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_AnnouncerMoveForTuckerEntrance
```
delay_16
delay_16
walk_left
walk_left
walk_in_place_faster_right
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
walk_right
walk_right
walk_in_place_faster_down
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_TuckerStepForward
```
walk_left
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_TuckerApproachPlayer
```
walk_left
walk_left
step_end
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_AudienceLookAround
```
turnvobject 0, DIR_EAST
turnvobject 2, DIR_EAST
turnvobject 4, DIR_EAST
turnvobject 6, DIR_EAST
turnvobject 8, DIR_EAST
turnvobject 10, DIR_WEST
turnvobject 12, DIR_WEST
turnvobject 14, DIR_WEST
turnvobject 16, DIR_WEST
turnvobject 18, DIR_WEST
turnvobject 20, DIR_EAST
turnvobject 22, DIR_EAST
turnvobject 24, DIR_EAST
turnvobject 26, DIR_EAST
turnvobject 28, DIR_EAST
turnvobject 30, DIR_EAST
delay 20
turnvobject 0, DIR_SOUTH
turnvobject 2, DIR_SOUTH
turnvobject 4, DIR_SOUTH
turnvobject 6, DIR_SOUTH
turnvobject 8, DIR_SOUTH
turnvobject 10, DIR_SOUTH
turnvobject 12, DIR_SOUTH
turnvobject 14, DIR_SOUTH
turnvobject 16, DIR_SOUTH
turnvobject 18, DIR_SOUTH
turnvobject 20, DIR_SOUTH
turnvobject 22, DIR_SOUTH
turnvobject 24, DIR_SOUTH
turnvobject 26, DIR_SOUTH
turnvobject 28, DIR_SOUTH
turnvobject 30, DIR_SOUTH
delay 20
turnvobject 1, DIR_EAST
turnvobject 3, DIR_EAST
turnvobject 5, DIR_EAST
turnvobject 7, DIR_EAST
turnvobject 9, DIR_EAST
turnvobject 11, DIR_WEST
turnvobject 13, DIR_WEST
turnvobject 15, DIR_WEST
turnvobject 17, DIR_WEST
turnvobject 19, DIR_WEST
turnvobject 21, DIR_EAST
turnvobject 23, DIR_EAST
turnvobject 25, DIR_EAST
turnvobject 27, DIR_WEST
turnvobject 31, DIR_WEST
delay 20
turnvobject 1, DIR_SOUTH
turnvobject 3, DIR_SOUTH
turnvobject 5, DIR_SOUTH
turnvobject 7, DIR_SOUTH
turnvobject 9, DIR_SOUTH
turnvobject 11, DIR_SOUTH
turnvobject 13, DIR_SOUTH
turnvobject 15, DIR_SOUTH
turnvobject 17, DIR_SOUTH
turnvobject 19, DIR_SOUTH
turnvobject 21, DIR_SOUTH
turnvobject 23, DIR_SOUTH
turnvobject 25, DIR_SOUTH
turnvobject 27, DIR_SOUTH
turnvobject 31, DIR_SOUTH
delay 20
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_WarpToLobby
```
copyvar VAR_RESULT, VAR_FRONTIER_BATTLE_MODE
goto_if_eq VAR_RESULT, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleDomePreBattleRoom_EventScript_WarpToLobbyDoubles
warp MAP_BATTLE_FRONTIER_BATTLE_DOME_LOBBY, 5, 11
waitstate
end
```
### BattleFrontier_BattleDomePreBattleRoom_EventScript_WarpToLobbyDoubles
```
warp MAP_BATTLE_FRONTIER_BATTLE_DOME_LOBBY, 17, 11
waitstate
end
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_SetWalkingAudienceMemberPos
```
random 2
copyvar VAR_TEMP_D, VAR_RESULT
goto_if_eq VAR_TEMP_D, 0, Common_EventScript_NopReturn
setobjectxyperm LOCALID_DOME_AUDIENCE_WALKING, 2, 0
setobjectmovementtype LOCALID_DOME_AUDIENCE_WALKING, MOVEMENT_TYPE_FACE_RIGHT
return
```
### BattleFrontier_BattleDomeBattleRoom_EventScript_TryDoAudienceMemberWalkToSeat
```
goto_if_eq VAR_TEMP_D, 0, Common_EventScript_NopReturn
applymovement LOCALID_DOME_AUDIENCE_WALKING, BattleFrontier_BattleDomeBattleRoom_Movement_AudienceMemberWalkToSeat
return
```
### BattleFrontier_BattleDomeBattleRoom_Movement_AudienceTwinJump
```
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_8
disable_jump_landing_ground_effect
jump_in_place_down
delay_4
jump_in_place_down
enable_jump_landing_ground_effect
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_AudienceMemberWalkToSeat
```
walk_down
walk_down
walk_right
walk_right
walk_in_place_faster_down
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_RefereeEnter
```
walk_right
walk_right
walk_right
walk_right
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_AnnouncerFaceLeft
```
walk_in_place_faster_left
step_end
```
### BattleFrontier_BattleDomeBattleRoom_Movement_RefereeExit
```
walk_left
walk_left
walk_left
walk_left
step_end
```

## Texts (46)
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerHasEnteredDome
```
{PLAYER} has entered the BATTLE DOME!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerVersusTrainer
```
{STR_VAR_1}\nmatch!\p{PLAYER} versus {STR_VAR_2}!\pLet the battle begin!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsWinner
```
{PLAYER} is the winner!\nCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_TrainerIsWinner
```
{STR_VAR_2} is the winner!\nCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLv50Champ
```
{PLAYER} is the Level 50\nBattle Tournament Champion!\pCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLvOpenChamp
```
{PLAYER} is the Open Level\nBattle Tournament Champion!\pCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_RefereeDecisionPleaseWait
```
What an unbelievable finish!\nWe have a double knockout!\pIn this event, the Battle Tournament\nrules call for a REFEREE'S decision.\pPlease wait while the judging\nis under way.$
```
### BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerTrainer
```
The REFEREES have reached\na decision!\pThe winner is…\nOh, my goodness!\lThe winner is {STR_VAR_1}!\lCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerPlayer
```
The REFEREES have reached\na decision!\pThe winner is…\nOh, my goodness!\lThe winner is {PLAYER}!\lCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_BrightNewHope
```
The bright new hope!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_RisingStar
```
The rising star!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WillTheyRaceToChampionship
```
Will this TRAINER race to\nthe championship?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_CanAchieveChampionFirstTry
```
Can the feat of a championship\non the first try be achieved?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_CanLossBeAvenged
```
Can the loss of the last match\nbe avenged?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_OnFireForChampionship
```
The TRAINER is on fire for\nthe first championship try!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WinHereAdvancesToFinal
```
A win here means this TRAINER\nadvances to the final!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WillLongHeldDreamComeTrue
```
Will the long-held dream of\na championship finally come true?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_TheInvincibleChampion
```
The invincible champion!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_CanAnyoneHopeToBeatTrainer
```
Can anyone hope to beat this\nTRAINER?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_DoBattlesExistSolelyForTrainer
```
Do battles exist solely for\nthis TRAINER?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_CurrentChampAimingToRetainTitle
```
The current champion aiming to\nretain the title!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_FormerChampHasReturned
```
The former champion has returned!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_FormerToughnessReturned
```
The former toughness has returned!\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WillDoExpectedAdvanceToFinals
```
Will this TRAINER do as expected\nand advance to the finals?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WillFormerChampRegainGlory
```
Will the former champ regain\nlost glory?\p$
```
### BattleFrontier_BattleDomeBattleRoom_Text_FeelGlowOfTrueMaster
```
Feel the glow of a true master!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_MakeWayForDomeAceTucker
```
And now… The TRAINER standing in\n{PLAYER}'s record-setting path…\pYes! The one and only!\nThe BATTLE DOME COMMISSIONER!\lOur very own DOME ACE!\lMake way for TUCKER!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_SpectatorTuckerChant
```
Spectators: TUCKER! TUCKER!\nTUCKER! TUCKER! TUCKER!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_TuckerSilverIntro
```
TUCKER: Ahahah!\pDo you hear it? This crowd!\nThey're all itching to see our match!\pAhahah!\pI bet you're twitching all over from\nthe tension of getting to battle me!\pBut don't you worry about a thing!\pI'm the no. 1 star of the BATTLE DOME!\nI, TUCKER the DOME ACE, will bathe you\lin my brilliant glow!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_LetsSeeYourStrategy
```
Your strategy!\nLet's see it!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_IncredibleVictorIsPlayer
```
Unbelievable! It's incredible!\nThe victor is {PLAYER}!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WinnerIsTucker
```
The winner is TUCKER!\nThe DOME ACE has prevailed!\pCongratulations, TUCKER!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_SeeYourFrontierPass
```
TUCKER: Rules are rules!\nLet me see your FRONTIER PASS.$
```
### BattleFrontier_BattleDomeBattleRoom_Text_ReceivedTacticsSymbol
```
The Tactics Symbol was embossed on\nthe FRONTIER PASS!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_WontUnderestimateYouNextTime
```
… … … … … …\pI sorely underestimated you. I won't\nmake the same mistake next time…$
```
### BattleFrontier_BattleDomeBattleRoom_Text_CanWinStreakBeStretched
```
Can the win streak be stretched?\nThe confidence is there!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_LegendHasReturnedDomeAceTucker
```
Ladies and gentlemen!\nBoys, girls, and POKéMON!\pFinally!\nFinally, the legend has returned!\pYes, the name of that legend!\nOur very own DOME ACE!\lIt's none other than TUCKER!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_TuckerGoldIntro
```
TUCKER: Ah…\nThe pummeling roar of the crowd…\lTheir furnace-like heat of excitement…\lThis is a wonderful place…\pTo the crowd, I am the DOME ACE…\nI represent their hopes and dreams…\lI must never fade from their sight…\pI must burn!\nBrighter and more brilliant!\lI must light all that gather here!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_UnleashAllPowerIPossess
```
I will unleash all the power that\nI possess! Right here and now!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_NeverLostWhenPowerUnleashed
```
TUCKER: You're genuinely fantastic!\pNever before! I haven't ever lost in the\ntimes I've had to unleash my power.\pYes, quite fantastic!\nYour FRONTIER PASS, please?$
```
### BattleFrontier_BattleDomeBattleRoom_Text_TacticsSymbolTookGoldenShine
```
The Tactics Symbol took on\na golden shine!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_LookForwardToNextEncounter
```
You're strong, but above all,\nyou have a unique charm!\pIn you, I see a definite potential for\na superstar like me.\pI will very much look forward to\nour next encounter!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLv50Champ2
```
{PLAYER} is the Level 50\nBattle Tournament Champion!\pCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerIsLvOpenChamp2
```
{PLAYER} is the Open Level\nBattle Tournament Champion!\pCongratulations!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_PlayerVersusTucker
```
The final match!\p{PLAYER} versus the DOME ACE, TUCKER!\pLet the battle begin!$
```
### BattleFrontier_BattleDomeBattleRoom_Text_RefereesDecidedWinnerTucker
```
The REFEREES have reached\na decision!\pThe winner is…\nOh, my goodness!\lThe winner is our very own DOME ACE!\lIt's TUCKER!\pCongratulations! And thank you!\nLet's hear it for the DOME ACE, TUCKER!$
```

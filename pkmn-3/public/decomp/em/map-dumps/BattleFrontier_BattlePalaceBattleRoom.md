# BattleFrontier_BattlePalaceBattleRoom

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PALACE_BATTLE_ROOM`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PALACE_BATTLE_ROOM`
- **music**: `MUS_B_PALACE`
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
| `LOCALID_PALACE_BATTLE_PLAYER` | `OBJ_EVENT_GFX_VAR_1` | 1,9 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `0` |
| `LOCALID_PALACE_BATTLE_OPPONENT` | `OBJ_EVENT_GFX_VAR_0` | 13,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_PALACE_BATTLE_ATTENDANT` | `OBJ_EVENT_GFX_EXPERT_M` | 1,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `0` |
| `LOCALID_PALACE_DUSCLOPS` | `OBJ_EVENT_GFX_DUSCLOPS` | 13,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_PALACE_AZURILL` | `OBJ_EVENT_GFX_AZURILL` | 13,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |

## Warps (2)
- #0 (0,9) → `MAP_BATTLE_FRONTIER_BATTLE_PALACE_CORRIDOR` warp #2
- #1 (1,9) → `MAP_BATTLE_FRONTIER_BATTLE_PALACE_CORRIDOR` warp #2

## Referenced variables (10)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_OBJ_GFX_ID_0`
- `VAR_OBJ_GFX_ID_1`
- `VAR_RESULT`
- `VAR_TEMP_0`
- `VAR_TEMP_1`
- `VAR_TEMP_2`
- `VAR_TEMP_F`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_IncrementWinStreak`
- `BattleFrontier_EventScript_SaveBattle`
- `BattleFrontier_EventScript_SetBrainObjectGfx`
- `gStringVar4`

## Scripts (54)
### BattleFrontier_BattlePalaceBattleRoom_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_BattlePalaceBattleRoom_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePalaceBattleRoom_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattlePalaceBattleRoom_OnWarp
```
### BattleFrontier_BattlePalaceBattleRoom_OnTransition
```
frontier_settrainers
call BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfx
end
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfx
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfxMale
goto_if_eq VAR_RESULT, FEMALE, BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfxFemale
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfxMale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL
setvar VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfxFemale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_MAY_NORMAL
setvar VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_RIVAL_MAY_NORMAL
return
```
### BattleFrontier_BattlePalaceBattleRoom_OnFrame
```
map_script_2 VAR_TEMP_0, 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_EnterRoom
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_EnterRoom
```
showobjectat LOCALID_PALACE_BATTLE_PLAYER, MAP_BATTLE_FRONTIER_BATTLE_PALACE_BATTLE_ROOM
frontier_get FRONTIER_DATA_BATTLE_NUM
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_BeginChallenge
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_PlayerReturnToChallenge
waitmovement 0
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceDown
setvar VAR_TEMP_2, 1
frontier_set FRONTIER_DATA_RECORD_DISABLED, TRUE
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_BeginChallenge
```
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_PlayerEnterRoom
waitmovement 0
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_NextOpponentEnter
```
tower_setopponent
addobject LOCALID_PALACE_BATTLE_OPPONENT
applymovement LOCALID_PALACE_BATTLE_OPPONENT, BattleFrontier_BattlePalaceBattleRoom_Movement_OpponentEnter
waitmovement 0
palace_getopponentintro
msgbox gStringVar4, MSGBOX_DEFAULT
waitmessage
call BattleFrontier_BattlePalaceBattleRoom_EventScript_DoPalaceBattle
switch VAR_RESULT
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyLost
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedOpponent
```
call BattleFrontier_EventScript_IncrementWinStreak
frontier_get FRONTIER_DATA_BATTLE_NUM
addvar VAR_RESULT, 1
frontier_set FRONTIER_DATA_BATTLE_NUM, VAR_RESULT
switch VAR_RESULT
case 7, BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
applymovement LOCALID_PALACE_BATTLE_OPPONENT, BattleFrontier_BattlePalaceBattleRoom_Movement_OpponentExit
waitmovement 0
removeobject LOCALID_PALACE_BATTLE_OPPONENT
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceUp
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceDown
waitmovement 0
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_LetMeRestoreYourMons, MSGBOX_DEFAULT
special LoadPlayerParty
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
playfanfare MUS_HEAL
waitfanfare
special HealPlayerParty
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
frontier_getbrainstatus
copyvar VAR_TEMP_F, VAR_RESULT
goto_if_ne VAR_RESULT, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattlePalaceBattleRoom_EventScript_MavenUpNext
frontier_get FRONTIER_DATA_BATTLE_NUM
call_if_eq VAR_RESULT, 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor2ndOpponent
call_if_eq VAR_RESULT, 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor3rdOpponent
call_if_eq VAR_RESULT, 3, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor4thOpponent
call_if_eq VAR_RESULT, 4, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor5thOpponent
call_if_eq VAR_RESULT, 5, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor6thOpponent
call_if_eq VAR_RESULT, 6, BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor7thOpponent
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponentNoRecord
multichoice 19, 4, MULTI_GO_ON_RECORD_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_ContinueChallenge
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRecordBattle
case 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskPauseChallenge
case 3, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponentNoRecord
```
multichoice 20, 6, MULTI_GO_ON_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_ContinueChallenge
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskPauseChallenge
case 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRecordBattle
```
message BattleFrontier_BattlePalaceBattleRoom_Text_RecordLastMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_RecordBattle
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_RecordBattle
```
call BattleFrontier_EventScript_SaveBattle
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskPauseChallenge
```
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SaveAndQuitGame, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
case YES, BattleFrontier_BattlePalaceBattleRoom_EventScript_PauseChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRetireChallenge
```
message BattleFrontier_BattlePalaceBattleRoom_Text_WishToQuitChallenge
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyLost
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForOpponent
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ContinueChallenge
```
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceRight
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceRight
closemessage
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_NextOpponentEnter
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_WON
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobby
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_PauseChallenge
```
message BattleFrontier_BattlePalaceBattleRoom_Text_SavingData
waitmessage
palace_save CHALLENGE_STATUS_PAUSED
playse SE_SAVE
waitse
fadescreen FADE_TO_BLACK
frontier_reset
end
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_MavenUpNext
```
goto_if_eq VAR_TEMP_2, 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMaven
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_ChallengingPalaceMaven, MSGBOX_DEFAULT
setvar VAR_TEMP_2, 1
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMaven
```
message BattleFrontier_BattlePalaceBattleRoom_Text_ReadyForPalaceMaven
waitmessage
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMavenNoRecord
multichoice 19, 4, MULTI_GO_ON_RECORD_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenser
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRecordBattle
case 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskPauseChallenge
case 3, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMaven
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMavenNoRecord
```
multichoice 20, 6, MULTI_GO_ON_REST_RETIRE, TRUE
switch VAR_RESULT
case 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenser
case 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskPauseChallenge
case 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePalaceBattleRoom_EventScript_AskReadyForMaven
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenser
```
call BattleFrontier_EventScript_SetBrainObjectGfx
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_AnnounceArrivalOfSpenser, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceRight
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceRight
setobjectxyperm LOCALID_PALACE_BATTLE_OPPONENT, 15, 1
addobject LOCALID_PALACE_BATTLE_OPPONENT
hideobjectat LOCALID_PALACE_BATTLE_OPPONENT, MAP_BATTLE_FRONTIER_BATTLE_PALACE_BATTLE_ROOM
setobjectxy LOCALID_PALACE_BATTLE_OPPONENT, 13, 1
setobjectxyperm LOCALID_PALACE_BATTLE_OPPONENT, 13, 1
applymovement LOCALID_PALACE_DUSCLOPS, BattleFrontier_BattlePalaceBattleRoom_Movement_DusclopsEnter
applymovement LOCALID_PALACE_AZURILL, BattleFrontier_BattlePalaceBattleRoom_Movement_AzurillEnter
applymovement LOCALID_PALACE_BATTLE_OPPONENT, BattleFrontier_BattlePalaceBattleRoom_Movement_SpenserEnter
waitmovement 0
switch VAR_TEMP_F
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattlePalaceBattleRoom_EventScript_IntroSpenserGold
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserSilver
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserGold
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserSilver
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserFirstIntro, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserSilver
```
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_ProveYourBondWithMons, MSGBOX_DEFAULT
call BattleFrontier_BattlePalaceBattleRoom_EventScript_DoPalaceBattle
goto_if_eq VAR_RESULT, 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedSpenserSilver
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedSpenserSilver
```
palace_incrementstreak
frontier_getsymbols
goto_if_ne VAR_RESULT, 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserPostSilverBattle, MSGBOX_DEFAULT
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceUp
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceDown
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_LetsSeeFrontierPass, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattlePalaceBattleRoom_Text_ReceivedSpiritsSymbol
waitmessage
waitfanfare
frontier_givesymbol
applymovement LOCALID_PALACE_BATTLE_OPPONENT, Common_Movement_WalkInPlaceLeft
waitmovement 0
applymovement LOCALID_PALACE_BATTLE_PLAYER, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserAwaitNextTime, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_IntroSpenserGold
```
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserGold
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserThisTimeWontHoldBack, MSGBOX_DEFAULT
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_BattleSpenserGold
```
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_Kaaah, MSGBOX_DEFAULT
call BattleFrontier_BattlePalaceBattleRoom_EventScript_DoPalaceBattle
goto_if_eq VAR_RESULT, 1, BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedSpenserGold
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_DefeatedSpenserGold
```
palace_incrementstreak
frontier_getsymbols
goto_if_eq VAR_RESULT, 2, BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserYourTeamIsAdmirable, MSGBOX_DEFAULT
applymovement LOCALID_PALACE_BATTLE_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceUp
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, BattleFrontier_BattlePalaceBattleRoom_Movement_FaceDown
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_HurryWithFrontierPass, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattlePalaceBattleRoom_Text_SpiritsSymbolTookGoldenShine
waitmessage
waitfanfare
frontier_givesymbol
applymovement LOCALID_PALACE_BATTLE_OPPONENT, Common_Movement_WalkInPlaceLeft
waitmovement 0
applymovement LOCALID_PALACE_BATTLE_PLAYER, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_PALACE_BATTLE_ATTENDANT, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox BattleFrontier_BattlePalaceBattleRoom_Text_SpenserComeSeeMeAgain, MSGBOX_DEFAULT
goto BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_DoPalaceBattle
```
closemessage
setvar VAR_TEMP_2, 0
frontier_set FRONTIER_DATA_RECORD_DISABLED, FALSE
special HealPlayerParty
setvar VAR_0x8004, SPECIAL_BATTLE_PALACE
setvar VAR_0x8005, 0
special DoSpecialTrainerBattle
frontier_restorehelditems
special HealPlayerParty
frontier_resetsketch
return
```
### BattleFrontier_BattlePalaceBattleRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattlePalaceBattleRoom_EventScript_SetUpRoomObjects
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_SetUpRoomObjects
```
hideobjectat LOCALID_PALACE_BATTLE_PLAYER, MAP_BATTLE_FRONTIER_BATTLE_PALACE_BATTLE_ROOM
call BattleFrontier_BattlePalaceBattleRoom_EventScript_SetPlayerGfx
setvar VAR_TEMP_1, 1
applymovement LOCALID_PLAYER, BattleFrontier_BattlePalaceBattleRoom_Movement_SetInvisible
removeobject LOCALID_PALACE_BATTLE_OPPONENT
applymovement LOCALID_PALACE_DUSCLOPS, BattleFrontier_BattlePalaceBattleRoom_Movement_SetInvisible
applymovement LOCALID_PALACE_AZURILL, BattleFrontier_BattlePalaceBattleRoom_Movement_SetInvisible
end
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor2ndOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor2ndOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor3rdOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor3rdOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor4thOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor4thOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor5thOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor5thOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor6thOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor6thOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_ReadyFor7thOpponent
```
message BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor7thOpponent
waitmessage
return
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_SetInvisible
```
set_invisible
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_PlayerEnterRoom
```
set_visible
walk_up
walk_up
walk_up
walk_up
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_FaceRight
```
face_right
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_FaceUp
```
face_up
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_PlayerReturnToChallenge
```
set_visible
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_OpponentEnter
```
walk_down
walk_down
walk_down
walk_down
face_left
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_OpponentExit
```
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_FaceDown
```
face_down
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_UnusedOpponentEnter1
```
set_visible
walk_slow_down
walk_slow_down
face_left
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_UnusedOpponentEnter2
```
set_visible
walk_slow_down
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_UnusedOpponentEnter3
```
walk_slow_down
walk_slow_down
walk_slow_down
face_left
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobby
```
copyvar VAR_RESULT, VAR_FRONTIER_BATTLE_MODE
goto_if_eq VAR_RESULT, FRONTIER_MODE_DOUBLES, BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyDoubles
warp MAP_BATTLE_FRONTIER_BATTLE_PALACE_LOBBY, 5, 7
waitstate
end
```
### BattleFrontier_BattlePalaceBattleRoom_EventScript_WarpToLobbyDoubles
```
warp MAP_BATTLE_FRONTIER_BATTLE_PALACE_LOBBY, 19, 7
waitstate
end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_DusclopsEnter
```
delay_16
delay_16
set_visible
walk_down
walk_right
walk_down
walk_in_place_faster_left
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_AzurillEnter
```
set_visible
walk_fast_down
walk_fast_right
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_in_place_faster_left
delay_16
step_end
```
### BattleFrontier_BattlePalaceBattleRoom_Movement_SpenserEnter
```
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
set_visible
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
face_left
step_end
```

## Texts (26)
### BattleFrontier_BattlePalaceBattleRoom_Text_LetMeRestoreYourMons
```
Excellent…\nLet me restore your POKéMON.$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor2ndOpponent
```
The 2nd opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor3rdOpponent
```
The 3rd opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor4thOpponent
```
The 4th opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor5thOpponent
```
The 5th opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor6thOpponent
```
The 6th opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_PreparedFor7thOpponent
```
The 7th opponent is next.\nAre you prepared?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SaveAndQuitGame
```
Would you like to save and quit\nthe game?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_WishToQuitChallenge
```
Do you wish to quit your challenge?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SavingData
```
Saving the data.\nHave patience…$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_RecordLastMatch
```
Do you wish to record your latest\nmatch on your FRONTIER PASS?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_ChallengingPalaceMaven
```
And now…\pBy winning consistently, you have\nearned the privilege of challenging\lour master, the PALACE MAVEN…$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_ReadyForPalaceMaven
```
I shall send for the PALACE MAVEN.\nAre you ready?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_AnnounceArrivalOfSpenser
```
Let great fanfare announce the arrival\nof the PALACE MAVEN, SPENSER!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserFirstIntro
```
SPENSER: My physical being is with\nPOKéMON always!\pMy heart beats as one with\nPOKéMON always!\pYoung one of a TRAINER!\nDo you believe in your POKéMON?\pCan you believe them through\nand through?\pIf your bonds of trust are frail,\nyou will never beat my brethren!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_ProveYourBondWithMons
```
The bond you share with your POKéMON!\nProve it to me here!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserPostSilverBattle
```
SPENSER: Gwahahah!\pHah, you never fell for my bluster!\nSorry for trying that stunt!\pHere!\nBring me the thing!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_LetsSeeFrontierPass
```
My, my, if only you could maintain that\nfacade of distinguished authority…\pHere!\nLet's see your FRONTIER PASS!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_ReceivedSpiritsSymbol
```
The Spirits Symbol was embossed on\nthe FRONTIER PASS!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserAwaitNextTime
```
SPENSER: Your POKéMON's eyes are \ntruly clear and unclouded.\pI will eagerly await the next\nopportunity to see you.$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserThisTimeWontHoldBack
```
SPENSER: Gwahahah!\nYou've battled your way up again?\pYou must have developed a truly\nformidable bond with your POKéMON.\pSo be it!\pThis time, I won't bluster or hold back.\nThis time, there's no fooling around.\pReady now?\nPrepare to lose!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_Kaaah
```
… … …Kaaah!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserYourTeamIsAdmirable
```
SPENSER: Well, that was some display!\nEven fully unleashed, my brethren\lcould not overpower you.\pYour team spirit is truly admirable!\pHere!\nBring me that thing, will you?$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_HurryWithFrontierPass
```
My, my, if only you could maintain\na certain level of decorum…\pGaaah, here!\nHurry with that FRONTIER PASS, you!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpiritsSymbolTookGoldenShine
```
The Spirits Symbol took on\na golden shine!$
```
### BattleFrontier_BattlePalaceBattleRoom_Text_SpenserComeSeeMeAgain
```
SPENSER: Gwahahah!\pCome see me time and again!\nMy brethren and I will be waiting!$
```

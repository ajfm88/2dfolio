# PetalburgCity_Gym

## Metadata
- **id**: `MAP_PETALBURG_CITY_GYM`
- **layout**: `LAYOUT_PETALBURG_CITY_GYM`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_PETALBURG_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (11 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PETALBURG_GYM_NORMAN` | `OBJ_EVENT_GFX_NORMAN` | 4,2 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Norman` | `FLAG_HIDE_PETALBURG_GYM_NORMAN` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,94 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Mary` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,81 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Randall` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,42 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Parker` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,55 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Alexia` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,68 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_George` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,16 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Jody` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,29 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_Berke` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 3,109 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Gym_EventScript_GymGuide` | `FLAG_HIDE_PETALBURG_GYM_GREETER` |
| `LOCALID_PETALBURG_GYM_WALLY` | `OBJ_EVENT_GFX_WALLY` | 4,111 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_PETALBURG_GYM_WALLY` |
| `LOCALID_PETALBURG_GYM_WALLYS_DAD` | `OBJ_EVENT_GFX_POKEFAN_M` | 1,7 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_PETALBURG_GYM_WALLYS_DAD` |

## Warps (38)
- #0 (4,111) → `MAP_PETALBURG_CITY` warp #2
- #1 (5,111) → `MAP_PETALBURG_CITY` warp #2
- #2 (1,105) → `MAP_PETALBURG_CITY_GYM` warp #3
- #3 (7,85) → `MAP_PETALBURG_CITY_GYM` warp #2
- #4 (6,85) → `MAP_PETALBURG_CITY_GYM` warp #2
- #5 (7,105) → `MAP_PETALBURG_CITY_GYM` warp #6
- #6 (1,98) → `MAP_PETALBURG_CITY_GYM` warp #5
- #7 (2,98) → `MAP_PETALBURG_CITY_GYM` warp #5
- #8 (1,79) → `MAP_PETALBURG_CITY_GYM` warp #10
- #9 (7,79) → `MAP_PETALBURG_CITY_GYM` warp #12
- #10 (7,46) → `MAP_PETALBURG_CITY_GYM` warp #8
- #11 (6,46) → `MAP_PETALBURG_CITY_GYM` warp #8
- #12 (1,59) → `MAP_PETALBURG_CITY_GYM` warp #9
- #13 (2,59) → `MAP_PETALBURG_CITY_GYM` warp #9
- #14 (1,92) → `MAP_PETALBURG_CITY_GYM` warp #16
- #15 (7,92) → `MAP_PETALBURG_CITY_GYM` warp #18
- #16 (7,59) → `MAP_PETALBURG_CITY_GYM` warp #14
- #17 (6,59) → `MAP_PETALBURG_CITY_GYM` warp #14
- #18 (1,72) → `MAP_PETALBURG_CITY_GYM` warp #15
- #19 (2,72) → `MAP_PETALBURG_CITY_GYM` warp #15
- #20 (7,40) → `MAP_PETALBURG_CITY_GYM` warp #24
- #21 (1,53) → `MAP_PETALBURG_CITY_GYM` warp #26
- #22 (7,53) → `MAP_PETALBURG_CITY_GYM` warp #28
- #23 (1,66) → `MAP_PETALBURG_CITY_GYM` warp #30
- #24 (1,20) → `MAP_PETALBURG_CITY_GYM` warp #20
- #25 (2,20) → `MAP_PETALBURG_CITY_GYM` warp #20
- #26 (7,20) → `MAP_PETALBURG_CITY_GYM` warp #21
- #27 (6,20) → `MAP_PETALBURG_CITY_GYM` warp #21
- #28 (1,33) → `MAP_PETALBURG_CITY_GYM` warp #22
- #29 (2,33) → `MAP_PETALBURG_CITY_GYM` warp #22
- #30 (7,33) → `MAP_PETALBURG_CITY_GYM` warp #23
- #31 (6,33) → `MAP_PETALBURG_CITY_GYM` warp #23
- #32 (7,14) → `MAP_PETALBURG_CITY_GYM` warp #34
- #33 (1,27) → `MAP_PETALBURG_CITY_GYM` warp #36
- #34 (1,7) → `MAP_PETALBURG_CITY_GYM` warp #32
- #35 (2,7) → `MAP_PETALBURG_CITY_GYM` warp #32
- #36 (7,7) → `MAP_PETALBURG_CITY_GYM` warp #33
- #37 (6,7) → `MAP_PETALBURG_CITY_GYM` warp #33

## BG events / signs (14)
- (1,105) [sign] → `PetalburgCity_Gym_EventScript_SpeedRoomDoor`
- (7,105) [sign] → `PetalburgCity_Gym_EventScript_AccuracyRoomDoor`
- (1,79) [sign] → `PetalburgCity_Gym_EventScript_ConfusionRoomDoor`
- (7,79) [sign] → `PetalburgCity_Gym_EventScript_LeftDefenseRoomDoor`
- (1,92) [sign] → `PetalburgCity_Gym_EventScript_RightDefenseRoomDoor`
- (7,92) [sign] → `PetalburgCity_Gym_EventScript_RecoveryRoomDoor`
- (7,40) [sign] → `PetalburgCity_Gym_EventScript_LeftStrengthRoomDoor`
- (1,53) [sign] → `PetalburgCity_Gym_EventScript_RightStrengthRoomDoor`
- (7,53) [sign] → `PetalburgCity_Gym_EventScript_LeftOHKORoomDoor`
- (1,66) [sign] → `PetalburgCity_Gym_EventScript_RightOHKORoomDoor`
- (7,14) [sign] → `PetalburgCity_Gym_EventScript_LeftGymLeadersRoomDoor`
- (1,27) [sign] → `PetalburgCity_Gym_EventScript_RightGymLeadersRoomDoor`
- (1,110) [sign] → `PetalburgCity_Gym_EventScript_LeftGymStatue`
- (7,110) [sign] → `PetalburgCity_Gym_EventScript_RightGymStatue`

## Referenced flags (13)
- `FLAG_BADGE05_GET`
- `FLAG_DEFEATED_PETALBURG_GYM`
- `FLAG_DONT_TRANSITION_MUSIC`
- `FLAG_HIDE_DEWFORD_HALL_SLUDGE_BOMB_MAN`
- `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_RIVAL`
- `FLAG_HIDE_MAUVILLE_CITY_WATTSON`
- `FLAG_HIDE_MAUVILLE_GYM_WATTSON`
- `FLAG_HIDE_PETALBURG_CITY_WALLY`
- `FLAG_HIDE_PETALBURG_CITY_WALLYS_DAD`
- `FLAG_HIDE_PETALBURG_CITY_WALLYS_MOM`
- `FLAG_HIDE_PETALBURG_GYM_WALLY`
- `FLAG_RECEIVED_TM_FACADE`
- `FLAG_SYS_GAME_CLEAR`

## Referenced variables (10)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_ENIGMA_BERRY_AVAILABLE`
- `VAR_FACING`
- `VAR_PETALBURG_CITY_STATE`
- `VAR_PETALBURG_GYM_STATE`
- `VAR_RESULT`
- `VAR_TRAINER_BATTLE_OPPONENT_A`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
- `EventScript_HideMrBriney`
- `PetalburgCity_Gym_Text_GiveEnigmaBerry`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (147)
### PetalburgCity_Gym_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, PetalburgCity_Gym_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, PetalburgCity_Gym_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, PetalburgCity_Gym_OnWarp
map_script MAP_SCRIPT_ON_FRAME_TABLE, PetalburgCity_Gym_OnFrame
```
### PetalburgCity_Gym_OnLoad
```
goto_if_eq VAR_PETALBURG_GYM_STATE, 6, PetalburgCity_Gym_EventScript_OpenUnlockedDoors
call_if_ge VAR_PETALBURG_GYM_STATE, 7, PetalburgCity_Gym_EventScript_UnlockAllDoors
end
```
### PetalburgCity_Gym_EventScript_OpenUnlockedDoors
```
setvar VAR_0x8005, 1
call PetalburgCity_Gym_EventScript_OpenGymEntranceDoors
call_if_defeated TRAINER_RANDALL, PetalburgCity_Gym_EventScript_OpenSpeedRoomDoors
call_if_defeated TRAINER_MARY, PetalburgCity_Gym_EventScript_OpenAccuracyRoomDoors
call_if_defeated TRAINER_PARKER, PetalburgCity_Gym_EventScript_OpenConfusionRoomDoors
call_if_defeated TRAINER_ALEXIA, PetalburgCity_Gym_EventScript_OpenDefenseRoomDoors
call_if_defeated TRAINER_GEORGE, PetalburgCity_Gym_EventScript_OpenRecoveryRoomDoors
call_if_defeated TRAINER_JODY, PetalburgCity_Gym_EventScript_OpenStrengthRoomDoors
call_if_defeated TRAINER_BERKE, PetalburgCity_Gym_EventScript_OpenOHKORoomDoors
end
```
### PetalburgCity_Gym_EventScript_UnlockAllDoors
```
setvar VAR_0x8005, 1
call PetalburgCity_Gym_EventScript_OpenGymEntranceDoors
call PetalburgCity_Gym_EventScript_OpenSpeedRoomDoors
call PetalburgCity_Gym_EventScript_OpenAccuracyRoomDoors
call PetalburgCity_Gym_EventScript_OpenConfusionRoomDoors
call PetalburgCity_Gym_EventScript_OpenDefenseRoomDoors
call PetalburgCity_Gym_EventScript_OpenRecoveryRoomDoors
call PetalburgCity_Gym_EventScript_OpenStrengthRoomDoors
call PetalburgCity_Gym_EventScript_OpenOHKORoomDoors
return
```
### PetalburgCity_Gym_OnTransition
```
call_if_eq VAR_PETALBURG_GYM_STATE, 1, PetalburgCity_Gym_EventScript_MoveWallyToEntrance
call_if_lt VAR_PETALBURG_GYM_STATE, 6, PetalburgCity_Gym_EventScript_MoveNormanToEntrance
call_if_set FLAG_SYS_GAME_CLEAR, PetalburgCity_Gym_EventScript_CheckNormanForRematch
end
```
### PetalburgCity_Gym_EventScript_MoveWallyToEntrance
```
setobjectxyperm LOCALID_PETALBURG_GYM_WALLY, 5, 108
return
```
### PetalburgCity_Gym_EventScript_MoveNormanToEntrance
```
setobjectxyperm LOCALID_PETALBURG_GYM_NORMAN, 4, 107
return
```
### PetalburgCity_Gym_EventScript_CheckNormanForRematch
```
setorcopyvar VAR_TRAINER_BATTLE_OPPONENT_A, TRAINER_NORMAN_1
specialvar VAR_RESULT, IsTrainerReadyForRematch
goto_if_eq VAR_RESULT, TRUE, PetalburgCity_Gym_EventScript_DontMoveNormanToFront
goto_if_eq VAR_PETALBURG_GYM_STATE, 8, PetalburgCity_Gym_EventScript_DontMoveNormanToFront
setobjectxyperm LOCALID_PETALBURG_GYM_NORMAN, 4, 107
return
```
### PetalburgCity_Gym_EventScript_DontMoveNormanToFront
```
setvar VAR_PETALBURG_GYM_STATE, 8
end
```
### PetalburgCity_Gym_OnWarp
```
map_script_2 VAR_PETALBURG_GYM_STATE, 1, PetalburgCity_Gym_EventScript_TurnPlayerNorth
```
### PetalburgCity_Gym_EventScript_TurnPlayerNorth
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### PetalburgCity_Gym_OnFrame
```
map_script_2 VAR_PETALBURG_GYM_STATE, 1, PetalburgCity_Gym_EventScript_ReturnFromWallyTutorial
```
### PetalburgCity_Gym_EventScript_ReturnFromWallyTutorial
```
lockall
msgbox PetalburgCity_Gym_Text_DadSoDidItWorkOut, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_WallyThankYouBye, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyExitGym
waitmovement 0
playse SE_EXIT
removeobject LOCALID_PETALBURG_GYM_WALLY
setflag FLAG_HIDE_PETALBURG_CITY_WALLY
delay 30
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox PetalburgCity_Gym_Text_DadGoCollectBadges, MSGBOX_DEFAULT
setvar VAR_PETALBURG_GYM_STATE, 2
releaseall
end
```
### PetalburgCity_Gym_Movement_WallyExitGym
```
walk_down
walk_down
walk_down
delay_16
step_end
```
### PetalburgCity_Gym_EventScript_Norman
```
lock
faceplayer
switch VAR_PETALBURG_GYM_STATE
case 2, PetalburgCity_Gym_EventScript_NormanNoBadges
case 3, PetalburgCity_Gym_EventScript_NormanOneBadge
case 4, PetalburgCity_Gym_EventScript_NormanTwoBadges
case 5, PetalburgCity_Gym_EventScript_NormanThreeBadges
case 6, PetalburgCity_Gym_EventScript_NormanBattle
case 7, PetalburgCity_Gym_EventScript_NormanPostBattle
case 8, PetalburgCity_Gym_EventScript_NormanRematch
msgbox PetalburgCity_Gym_Text_DadYoureHereWithYourPokemon, MSGBOX_DEFAULT
closemessage
switch VAR_FACING
case DIR_SOUTH, PetalburgCity_Gym_EventScript_BeginWallyTutorialSouth
case DIR_NORTH, PetalburgCity_Gym_EventScript_BeginWallyTutorialNorth
case DIR_WEST, PetalburgCity_Gym_EventScript_BeginWallyTutorialWest
case DIR_EAST, PetalburgCity_Gym_EventScript_BeginWallyTutorialEast
end
```
### PetalburgCity_Gym_EventScript_BeginWallyTutorialSouth
```
setvar VAR_0x8008, 0
goto PetalburgCity_Gym_EventScript_BeginWallyTutorial
end
```
### PetalburgCity_Gym_EventScript_BeginWallyTutorialNorth
```
setvar VAR_0x8008, 1
goto PetalburgCity_Gym_EventScript_BeginWallyTutorial
end
```
### PetalburgCity_Gym_EventScript_BeginWallyTutorialWest
```
setvar VAR_0x8008, 2
goto PetalburgCity_Gym_EventScript_BeginWallyTutorial
end
```
### PetalburgCity_Gym_EventScript_BeginWallyTutorialEast
```
setvar VAR_0x8008, 3
goto PetalburgCity_Gym_EventScript_BeginWallyTutorial
end
```
### PetalburgCity_Gym_EventScript_BeginWallyTutorial
```
addobject LOCALID_PETALBURG_GYM_WALLY
playse SE_DOOR
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_WallyArriveSouth
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_WallyArriveNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_WallyArriveWestEast
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_WallyArriveWestEast
msgbox PetalburgCity_Gym_Text_WallyIdLikeAPokemon, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_DadOhYoureWallyRight, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_WallyIveNeverCaughtAPokemon, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_DadHmISee, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_NormanAddressPlayerSouth
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_NormanAddressPlayerNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_NormanAddressPlayerWest
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_NormanAddressPlayerEast
msgbox PetalburgCity_Gym_Text_DadPlayerGoWithWally, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_NormanAddressWallySouth
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_NormanAddressWallyNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_NormanAddressWallyWest
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_NormanAddressWallyEast
msgbox PetalburgCity_Gym_Text_IllLoanYouMyZigzagoon, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_WallyThankYouAndDadGivesPokeBall, MSGBOX_DEFAULT
msgbox PetalburgCity_Gym_Text_WallyOhWowThankYou, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_NormanFaceDoorSouth
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_NormanFaceDoorNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_NormanFaceDoorWest
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_NormanFaceDoorEast
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_WallyFacePlayer
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_WallyFaceDown
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_WallyFacePlayer
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_WallyFacePlayer
msgbox PetalburgCity_Gym_Text_WouldYouReallyComeWithMe, MSGBOX_DEFAULT
closemessage
setflag FLAG_DONT_TRANSITION_MUSIC
playbgm MUS_FOLLOW_ME, FALSE
call_if_eq VAR_0x8008, 0, PetalburgCity_Gym_EventScript_ExitGymWithWallySouth
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_ExitGymWithWallyNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_ExitGymWithWallyWest
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_ExitGymWithWallyEast
removeobject LOCALID_PETALBURG_GYM_WALLY
setflag FLAG_HIDE_PETALBURG_CITY_WALLYS_MOM
setvar VAR_PETALBURG_GYM_STATE, 1
setvar VAR_PETALBURG_CITY_STATE, 2
clearflag FLAG_HIDE_PETALBURG_CITY_WALLY
clearflag FLAG_HIDE_PETALBURG_GYM_WALLY
setflag FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_RIVAL
special InitBirchState
warp MAP_PETALBURG_CITY, 15, 8
waitstate
release
end
```
### PetalburgCity_Gym_EventScript_WallyArriveSouth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyArrive
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallyArriveNorth
```
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyArriveNorth
waitmovement 0
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallyArriveWestEast
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyArrive
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallySouth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyExitSouthWest
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallySouth
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallyNorth
```
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyExitNorth
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallyNorth
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallyWest
```
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyExitSouthWest
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallyWest
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallyEast
```
applymovement LOCALID_PETALBURG_GYM_WALLY, PetalburgCity_Gym_Movement_WallyExitEast
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallyEast
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressPlayerSouth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressPlayerNorth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressPlayerWest
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressPlayerEast
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressWallySouth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressWallyNorth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressWallyWest
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanAddressWallyEast
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallyFacePlayer
```
applymovement LOCALID_PETALBURG_GYM_WALLY, Common_Movement_FacePlayer
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallyFaceDown
```
applymovement LOCALID_PETALBURG_GYM_WALLY, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanNoBadges
```
msgbox PetalburgCity_Gym_Text_NormanGoToRustboro, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_NormanOneBadge
```
msgbox PetalburgCity_Gym_Text_NormanGoToDewford, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_NormanTwoBadges
```
msgbox PetalburgCity_Gym_Text_YouHaveGottenStronger, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_NormanThreeBadges
```
msgbox PetalburgCity_Gym_Text_YouHaveGottenStronger, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_NormanFaceDoorSouth
```
return
```
### PetalburgCity_Gym_EventScript_NormanFaceDoorNorth
```
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_NormanFaceDoorWest
```
return
```
### PetalburgCity_Gym_EventScript_NormanFaceDoorEast
```
return
```
### PetalburgCity_Gym_EventScript_NormanPostBattle
```
call PetalburgCity_Gym_EventScript_ShouldGiveEnigmaBerry
goto_if_eq VAR_RESULT, TRUE, PetalburgCity_Gym_EventScript_GiveEnigmaBerry
goto_if_unset FLAG_RECEIVED_TM_FACADE, PetalburgCity_Gym_EventScript_GiveFacade2
goto_if_set FLAG_SYS_GAME_CLEAR, PetalburgCity_Gym_EventScript_NoAmountOfTrainingIsEnough
msgbox PetalburgCity_Gym_Text_DadGoingToKeepTraining, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_GiveFacade2
```
call PetalburgCity_Gym_EventScript_GiveFacade
release
end
```
### PetalburgCity_Gym_EventScript_NormanRematch
```
trainerbattle_rematch_double TRAINER_NORMAN_1, PetalburgCity_Gym_Text_NormanPreRematch, PetalburgCity_Gym_Text_NormanRematchDefeat, PetalburgCity_Gym_Text_NormanRematchNeedTwoMons
msgbox PetalburgCity_Gym_Text_NormanPostRematch, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_ShouldGiveEnigmaBerry
```
specialvar VAR_RESULT, IsEnigmaBerryValid
goto_if_eq VAR_RESULT, FALSE, PetalburgCity_Gym_EventScript_DontGiveEnigmaBerry
checkitem ITEM_ENIGMA_BERRY
goto_if_eq VAR_RESULT, TRUE, PetalburgCity_Gym_EventScript_DontGiveEnigmaBerry
checkpcitem ITEM_ENIGMA_BERRY
goto_if_eq VAR_RESULT, TRUE, PetalburgCity_Gym_EventScript_DontGiveEnigmaBerry
goto_if_eq VAR_ENIGMA_BERRY_AVAILABLE, 0, PetalburgCity_Gym_EventScript_DontGiveEnigmaBerry
msgbox PetalburgCity_Gym_Text_GiveEnigmaBerry, MSGBOX_DEFAULT
setvar VAR_RESULT, TRUE
return
```
### PetalburgCity_Gym_EventScript_DontGiveEnigmaBerry
```
setvar VAR_RESULT, FALSE
return
```
### PetalburgCity_Gym_EventScript_GiveEnigmaBerry
```
giveitem ITEM_ENIGMA_BERRY
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setvar VAR_ENIGMA_BERRY_AVAILABLE, 0
release
end
```
### PetalburgCity_Gym_EventScript_NormanBattle
```
msgbox PetalburgCity_Gym_Text_NormanIntro, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_NORMAN_1, PetalburgCity_Gym_Text_NormanDefeat
message PetalburgCity_Gym_Text_ReceivedBalanceBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox PetalburgCity_Gym_Text_ExplainBalanceBadgeTakeThis, MSGBOX_DEFAULT
setflag FLAG_DEFEATED_PETALBURG_GYM
setvar VAR_PETALBURG_GYM_STATE, 7
setflag FLAG_BADGE05_GET
special ResetHealLocationFromDewford
call EventScript_HideMrBriney
setflag FLAG_HIDE_MAUVILLE_GYM_WATTSON
clearflag FLAG_HIDE_MAUVILLE_CITY_WATTSON
setvar VAR_0x8008, 5
call Common_EventScript_SetGymTrainers
clearflag FLAG_HIDE_DEWFORD_HALL_SLUDGE_BOMB_MAN
call PetalburgCity_Gym_EventScript_UnlockAllDoors
special DrawWholeMapView
call PetalburgCity_Gym_EventScript_GiveFacade
delay 30
msgbox PetalburgCity_Gym_Text_DadHappyAndSad, MSGBOX_DEFAULT
closemessage
delay 40
playse SE_DOOR
delay 10
addobject LOCALID_PETALBURG_GYM_WALLYS_DAD
switch VAR_FACING
case DIR_NORTH, PetalburgCity_Gym_EventScript_WallysDadArrivesNorth
case DIR_WEST, PetalburgCity_Gym_EventScript_WallysDadArrivesWest
case DIR_EAST, PetalburgCity_Gym_EventScript_WallysDadArrivesEast
end
```
### PetalburgCity_Gym_EventScript_GiveFacade
```
giveitem ITEM_TM_FACADE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_BagIsFull
setflag FLAG_RECEIVED_TM_FACADE
msgbox PetalburgCity_Gym_Text_ExplainFacade, MSGBOX_DEFAULT
return
```
### PetalburgCity_Gym_EventScript_WallysDadArrivesNorth
```
setvar VAR_0x8008, 1
goto PetalburgCity_Gym_EventScript_WallysDadArrives
```
### PetalburgCity_Gym_EventScript_WallysDadArrivesEast
```
setvar VAR_0x8008, 2
goto PetalburgCity_Gym_EventScript_WallysDadArrives
```
### PetalburgCity_Gym_EventScript_WallysDadArrivesWest
```
setvar VAR_0x8008, 3
goto PetalburgCity_Gym_EventScript_WallysDadArrives
```
### PetalburgCity_Gym_EventScript_WallysDadArrives
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadEnterGym
waitmovement 0
playse SE_PIN
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, Common_Movement_Delay48
waitmovement 0
delay 10
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_WallysDadApproachPlayerNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_WallysDadApproachPlayerEast
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_WallysDadApproachPlayerWest
msgbox PetalburgCity_Gym_Text_PleaseComeWithMe, MSGBOX_DEFAULT
closemessage
delay 20
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_WallysDadFaceNormanNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_WallysDadFaceNormanEast
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_WallysDadFaceNormanWest
msgbox PetalburgCity_Gym_Text_LetMeBorrowPlayer, MSGBOX_DEFAULT
closemessage
setflag FLAG_DONT_TRANSITION_MUSIC
playbgm MUS_FOLLOW_ME, FALSE
call_if_eq VAR_0x8008, 1, PetalburgCity_Gym_EventScript_ExitGymWithWallysDadNorth
call_if_eq VAR_0x8008, 2, PetalburgCity_Gym_EventScript_ExitGymWithWallysDadEast
call_if_eq VAR_0x8008, 3, PetalburgCity_Gym_EventScript_ExitGymWithWallysDadWest
removeobject LOCALID_PETALBURG_GYM_WALLYS_DAD
setvar VAR_PETALBURG_CITY_STATE, 4
clearflag FLAG_HIDE_PETALBURG_CITY_WALLYS_DAD
warp MAP_PETALBURG_CITY, 15, 8
waitstate
release
end
```
### PetalburgCity_Gym_EventScript_WallysDadFaceNormanNorth
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallysDadFaceNormanEast
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallysDadFaceNormanWest
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallysDadApproachPlayerNorth
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadApproachPlayerNorth
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallysDadApproachPlayerEast
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadApproachPlayerEast
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_WallysDadApproachPlayerWest
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadApproachPlayerWest
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallysDadNorth
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadExitNorth
applymovement LOCALID_PETALBURG_GYM_NORMAN, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallysDadNorth
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallysDadEast
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadExitEast
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallysDadEast
waitmovement 0
return
```
### PetalburgCity_Gym_EventScript_ExitGymWithWallysDadWest
```
applymovement LOCALID_PETALBURG_GYM_WALLYS_DAD, PetalburgCity_Gym_Movement_WallysDadExitWest
applymovement LOCALID_PLAYER, PetalburgCity_Gym_Movement_PlayerExitWithWallysDadWest
waitmovement 0
return
```
### PetalburgCity_Gym_Movement_WallysDadExitNorth
```
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
walk_in_place_faster_up
delay_8
walk_in_place_down
set_invisible
step_end
```
### PetalburgCity_Gym_Movement_WallysDadExitEast
```
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
walk_in_place_faster_up
delay_8
walk_in_place_down
set_invisible
step_end
```
### PetalburgCity_Gym_Movement_WallysDadExitWest
```
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_down
walk_down
walk_in_place_faster_up
delay_8
walk_in_place_down
set_invisible
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallysDadNorth
```
delay_16
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallysDadEast
```
delay_16
walk_down
walk_down
walk_left
walk_down
walk_down
walk_down
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallysDadWest
```
delay_16
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_down
walk_down
step_end
```
### PetalburgCity_Gym_Movement_WallysDadEnterGym
```
walk_up
delay_8
walk_in_place_faster_right
delay_8
walk_in_place_faster_left
delay_16
walk_in_place_faster_up
step_end
```
### PetalburgCity_Gym_Movement_WallysDadApproachPlayerNorth
```
walk_right
walk_right
walk_up
walk_up
walk_up
walk_in_place_faster_right
step_end
```
### PetalburgCity_Gym_Movement_WallysDadApproachPlayerEast
```
walk_right
walk_right
walk_up
walk_up
walk_up
step_end
```
### PetalburgCity_Gym_Movement_WallysDadApproachPlayerWest
```
walk_right
walk_right
walk_up
walk_up
walk_right
walk_right
walk_up
step_end
```
### PetalburgCity_Gym_Movement_Unused
```
walk_in_place_faster_up
delay_16
delay_16
delay_16
delay_16
delay_16
delay_8
walk_in_place_faster_down
step_end
```
### PetalburgCity_Gym_Movement_WallyArriveNorth
```
delay_16
walk_up
delay_16
delay_8
walk_up
walk_right
walk_up
walk_up
walk_in_place_faster_left
step_end
```
### PetalburgCity_Gym_Movement_WallyArrive
```
delay_16
walk_up
delay_16
delay_8
walk_up
walk_up
step_end
```
### PetalburgCity_Gym_Movement_WallyExitNorth
```
walk_down
walk_down
walk_down
walk_down
walk_in_place_faster_up
delay_16
walk_in_place_down
step_end
```
### PetalburgCity_Gym_Movement_WallyExitEast
```
walk_down
walk_down
walk_right
walk_down
walk_in_place_faster_up
delay_16
walk_in_place_down
step_end
```
### PetalburgCity_Gym_Movement_WallyExitSouthWest
```
walk_down
walk_down
walk_down
walk_in_place_faster_up
delay_16
walk_in_place_down
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallyNorth
```
delay_16
delay_16
delay_16
walk_down
walk_down
walk_down
delay_8
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallySouth
```
delay_16
delay_16
walk_right
walk_down
walk_down
walk_down
walk_down
walk_down
delay_8
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallyWest
```
delay_16
delay_16
walk_down
walk_down
walk_down
walk_down
delay_8
step_end
```
### PetalburgCity_Gym_Movement_PlayerExitWithWallyEast
```
walk_in_place_faster_down
delay_16
delay_16
walk_down
walk_down
walk_down
walk_right
walk_down
delay_8
step_end
```
### PetalburgCity_Gym_EventScript_NoAmountOfTrainingIsEnough
```
msgbox PetalburgCity_Gym_Text_DadNoAmountOfTrainingIsEnough, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_SpeedRoomDoor
```
lockall
goto_if_lt VAR_PETALBURG_GYM_STATE, 6, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 85
msgbox PetalburgCity_Gym_Text_EnterSpeedRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_EnterRoom
```
closemessage
delay 30
warpdoor MAP_PETALBURG_CITY_GYM, VAR_0x8008, VAR_0x8009
waitstate
releaseall
end
```
### PetalburgCity_Gym_EventScript_DontEnterRoom
```
releaseall
end
```
### PetalburgCity_Gym_EventScript_DoorLocked
```
msgbox PetalburgCity_Gym_Text_DoorAppearsLocked, MSGBOX_DEFAULT
releaseall
end
```
### PetalburgCity_Gym_EventScript_AccuracyRoomDoor
```
lockall
goto_if_lt VAR_PETALBURG_GYM_STATE, 6, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 98
msgbox PetalburgCity_Gym_Text_EnterAccuracyRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_ConfusionRoomDoor
```
lockall
goto_if_not_defeated TRAINER_RANDALL, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 46
msgbox PetalburgCity_Gym_Text_EnterConfusionRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_LeftDefenseRoomDoor
```
lockall
goto_if_not_defeated TRAINER_RANDALL, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 59
msgbox PetalburgCity_Gym_Text_EnterDefenseRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_RightDefenseRoomDoor
```
lockall
goto_if_not_defeated TRAINER_MARY, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 59
msgbox PetalburgCity_Gym_Text_EnterDefenseRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_RecoveryRoomDoor
```
lockall
goto_if_not_defeated TRAINER_MARY, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 72
msgbox PetalburgCity_Gym_Text_EnterRecoveryRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_LeftStrengthRoomDoor
```
lockall
goto_if_not_defeated TRAINER_PARKER, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 20
msgbox PetalburgCity_Gym_Text_EnterStrengthRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_RightStrengthRoomDoor
```
lockall
goto_if_not_defeated TRAINER_ALEXIA, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 20
msgbox PetalburgCity_Gym_Text_EnterStrengthRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_LeftOHKORoomDoor
```
lockall
goto_if_not_defeated TRAINER_ALEXIA, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 33
msgbox PetalburgCity_Gym_Text_EnterOHKORoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_RightOHKORoomDoor
```
lockall
goto_if_not_defeated TRAINER_GEORGE, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 33
msgbox PetalburgCity_Gym_Text_EnterOHKORoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_LeftGymLeadersRoomDoor
```
lockall
goto_if_not_defeated TRAINER_JODY, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 1
setvar VAR_0x8009, 7
msgbox PetalburgCity_Gym_Text_EnterGymLeadersRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_RightGymLeadersRoomDoor
```
lockall
goto_if_not_defeated TRAINER_BERKE, PetalburgCity_Gym_EventScript_DoorLocked
setvar VAR_0x8008, 7
setvar VAR_0x8009, 7
msgbox PetalburgCity_Gym_Text_EnterGymLeadersRoom, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, PetalburgCity_Gym_EventScript_EnterRoom
goto_if_eq VAR_RESULT, NO, PetalburgCity_Gym_EventScript_DontEnterRoom
end
```
### PetalburgCity_Gym_EventScript_Randall
```
trainerbattle_single TRAINER_RANDALL, PetalburgCity_Gym_Text_RandallIntro, PetalburgCity_Gym_Text_RandallDefeat, PetalburgCity_Gym_EventScript_SlideOpenSpeedRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_RandallPostBadge
msgbox PetalburgCity_Gym_Text_RandallPostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenSpeedRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenSpeedRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_RandallPostBadge
```
msgbox PetalburgCity_Gym_Text_RandallPostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_Parker
```
trainerbattle_single TRAINER_PARKER, PetalburgCity_Gym_Text_ParkerIntro, PetalburgCity_Gym_Text_ParkerDefeat, PetalburgCity_Gym_EventScript_SlideOpenConfusionRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_ParkerPostBadge
msgbox PetalburgCity_Gym_Text_ParkerPostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenConfusionRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenConfusionRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_ParkerPostBadge
```
msgbox PetalburgCity_Gym_Text_ParkerPostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_George
```
trainerbattle_single TRAINER_GEORGE, PetalburgCity_Gym_Text_GeorgeIntro, PetalburgCity_Gym_Text_GeorgeDefeat, PetalburgCity_Gym_EventScript_SlideOpenRecoveryRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_GeorgePostBadge
msgbox PetalburgCity_Gym_Text_GeorgePostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenRecoveryRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenRecoveryRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_GeorgePostBadge
```
msgbox PetalburgCity_Gym_Text_GeorgePostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_Berke
```
trainerbattle_single TRAINER_BERKE, PetalburgCity_Gym_Text_BerkeIntro, PetalburgCity_Gym_Text_BerkeDefeat, PetalburgCity_Gym_EventScript_SlideOpenOHKORoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_BerkePostBadge
msgbox PetalburgCity_Gym_Text_BerkePostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenOHKORoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenOHKORoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_BerkePostBadge
```
msgbox PetalburgCity_Gym_Text_BerkePostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_Mary
```
trainerbattle_single TRAINER_MARY, PetalburgCity_Gym_Text_MaryIntro, PetalburgCity_Gym_Text_MaryDefeat, PetalburgCity_Gym_EventScript_SlideOpenAccuracyRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_MaryPostBadge
msgbox PetalburgCity_Gym_Text_MaryPostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenAccuracyRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenAccuracyRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_MaryPostBadge
```
msgbox PetalburgCity_Gym_Text_MaryPostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_Alexia
```
trainerbattle_single TRAINER_ALEXIA, PetalburgCity_Gym_Text_AlexiaIntro, PetalburgCity_Gym_Text_AlexiaDefeat, PetalburgCity_Gym_EventScript_SlideOpenDefenseRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_AlexiaPostBadge
msgbox PetalburgCity_Gym_Text_AlexiaPostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenDefenseRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenDefenseRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_AlexiaPostBadge
```
msgbox PetalburgCity_Gym_Text_AlexiaPostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_Jody
```
trainerbattle_single TRAINER_JODY, PetalburgCity_Gym_Text_JodyIntro, PetalburgCity_Gym_Text_JodyDefeat, PetalburgCity_Gym_EventScript_SlideOpenStrengthRoomDoors
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_JodyPostBadge
msgbox PetalburgCity_Gym_Text_JodyPostBattle, MSGBOX_AUTOCLOSE
end
```
### PetalburgCity_Gym_EventScript_SlideOpenStrengthRoomDoors
```
setvar VAR_0x8005, 0
call PetalburgCity_Gym_EventScript_OpenStrengthRoomDoors
special DrawWholeMapView
release
end
```
### PetalburgCity_Gym_EventScript_JodyPostBadge
```
msgbox PetalburgCity_Gym_Text_JodyPostBadge, MSGBOX_NPC
end
```
### PetalburgCity_Gym_EventScript_OpenGymEntranceDoors
```
setvar VAR_0x8004, 1
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetEntranceRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenSpeedRoomDoors
```
setvar VAR_0x8004, 2
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetSpeedRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenAccuracyRoomDoors
```
setvar VAR_0x8004, 3
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetAccuracyRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenConfusionRoomDoors
```
setvar VAR_0x8004, 4
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetConfusionRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenDefenseRoomDoors
```
setvar VAR_0x8004, 5
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetDefenseRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenRecoveryRoomDoors
```
setvar VAR_0x8004, 6
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetRecoveryRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenStrengthRoomDoors
```
setvar VAR_0x8004, 7
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetStrengthRoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_OpenOHKORoomDoors
```
setvar VAR_0x8004, 8
call_if_eq VAR_0x8005, 0, PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
call_if_eq VAR_0x8005, 1, PetalburgCity_Gym_EventScript_UnlockRoomDoors
call PetalburgCity_Gym_EventScript_SetOHKORoomDoorMetatiles
return
```
### PetalburgCity_Gym_EventScript_SetEntranceRoomDoorMetatiles
```
setmetatile 6, 85, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 85, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
setmetatile 1, 98, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 98, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetSpeedRoomDoorMetatiles
```
setmetatile 6, 46, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 46, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
setmetatile 1, 59, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 59, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetAccuracyRoomDoorMetatiles
```
setmetatile 6, 59, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 59, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
setmetatile 1, 72, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 72, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetConfusionRoomDoorMetatiles
```
setmetatile 1, 20, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 20, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetDefenseRoomDoorMetatiles
```
setmetatile 6, 20, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 20, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
setmetatile 1, 33, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 33, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetRecoveryRoomDoorMetatiles
```
setmetatile 6, 33, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 33, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetStrengthRoomDoorMetatiles
```
setmetatile 1, 7, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 2, 7, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SetOHKORoomDoorMetatiles
```
setmetatile 6, 7, METATILE_PetalburgGym_RoomEntrance_Left, FALSE
setmetatile 7, 7, METATILE_PetalburgGym_RoomEntrance_Right, FALSE
return
```
### PetalburgCity_Gym_EventScript_SlideOpenRoomDoors
```
special PetalburgGymSlideOpenRoomDoors
return
```
### PetalburgCity_Gym_EventScript_UnlockRoomDoors
```
special PetalburgGymUnlockRoomDoors
return
```
### PetalburgCity_Gym_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_PETALBURG_GYM, PetalburgCity_Gym_EventScript_GymGuidePostVictory
msgbox PetalburgCity_Gym_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_GymGuidePostVictory
```
msgbox PetalburgCity_Gym_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Gym_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE05_GET, PetalburgCity_Gym_EventScript_GymStatueCertified
goto PetalburgCity_Gym_EventScript_GymStatue
end
```
### PetalburgCity_Gym_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE05_GET, PetalburgCity_Gym_EventScript_GymStatueCertified
goto PetalburgCity_Gym_EventScript_GymStatue
end
```
### PetalburgCity_Gym_EventScript_GymStatueCertified
```
msgbox PetalburgCity_Gym_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### PetalburgCity_Gym_EventScript_GymStatue
```
msgbox PetalburgCity_Gym_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```

## Texts (72)
### PetalburgCity_Gym_Text_DadYoureHereWithYourPokemon
```
DAD: Hm?\pWell, if it isn't {PLAYER}!\nSo you're all finished moving in?\pI'm surprised that you managed to\nget here by yourself.\pOh, I see.\nYou're with your POKéMON.\pHm… Then I guess you're going to\nbecome a TRAINER like me, {PLAYER}.\pThat's great news!\nI'll be looking forward to it!$
```
### PetalburgCity_Gym_Text_WallyIdLikeAPokemon
```
Um… I…\nI'd like to get a POKéMON, please…$
```
### PetalburgCity_Gym_Text_DadOhYoureWallyRight
```
DAD: Hm? You're… Uh… Oh, right.\nYou're WALLY, right?$
```
### PetalburgCity_Gym_Text_WallyIveNeverCaughtAPokemon
```
WALLY: I'm going to go stay with my\nrelatives in VERDANTURF TOWN.\pI thought I would be lonely by myself,\nso I wanted to take a POKéMON along.\pBut I've never caught a POKéMON before.\nI don't know how…$
```
### PetalburgCity_Gym_Text_DadHmISee
```
DAD: Hm. I see.$
```
### PetalburgCity_Gym_Text_DadPlayerGoWithWally
```
DAD: {PLAYER}, you heard that,\nright?\pGo with WALLY and make sure that he\nsafely catches a POKéMON.$
```
### PetalburgCity_Gym_Text_IllLoanYouMyZigzagoon
```
WALLY, here, I'll loan you my POKéMON.\pWALLY received a ZIGZAGOON!$
```
### PetalburgCity_Gym_Text_WallyThankYouAndDadGivesPokeBall
```
WALLY: Oh, wow!\nA POKéMON!\pDAD: Hm. I'll give you a POKé BALL, too.\nGo for it!\pWALLY received a POKé BALL!$
```
### PetalburgCity_Gym_Text_WallyOhWowThankYou
```
WALLY: Oh, wow!\nThank you!$
```
### PetalburgCity_Gym_Text_WouldYouReallyComeWithMe
```
{PLAYER}… Would you really come\nwith me?$
```
### PetalburgCity_Gym_Text_DadSoDidItWorkOut
```
DAD: So, did it work out?$
```
### PetalburgCity_Gym_Text_WallyThankYouBye
```
WALLY: Thank you, yes, it did.\nHere's your POKéMON back.\p{PLAYER}, thank you for coming along\nwith me.\pYou two are why I was able to catch\nmy POKéMON.\pI promise I'll take really good\ncare of it.\pOh! My mom's waiting for me,\nso I have to go!\pBye, {PLAYER}!$
```
### PetalburgCity_Gym_Text_DadGoCollectBadges
```
DAD: Now…\p{PLAYER}, if you want to become a\nstrong TRAINER, here's my advice.\pHead for RUSTBORO CITY beyond this\ntown.\pThere, you should challenge\nthe GYM LEADER, ROXANNE.\pAfter her, go on to other POKéMON\nGYMS and defeat their LEADERS.\pCollect BADGES from them,\nunderstood?\pOf course, I'm a GYM LEADER, too.\nWe'll battle one day, {PLAYER}.\pBut that's only after you become\nstronger.$
```
### PetalburgCity_Gym_Text_NormanGoToRustboro
```
DAD: Hm? Aren't you going to the\nPOKéMON GYM in RUSTBORO CITY?\pThere's no challenge for me to\nbattle a greenhorn TRAINER.\p{PLAYER}, I want you to challenge me\nwhen you become a lot stronger.\pI'll battle you, {PLAYER}, when you\ncan show me four GYM BADGES, okay?$
```
### PetalburgCity_Gym_Text_NormanGoToDewford
```
DAD: I see… So, you've beaten\nthe GYM LEADER in RUSTBORO CITY.\pBut there are many more TRAINERS\nwho are stronger than you, {PLAYER}.\pAcross the sea in DEWFORD TOWN is a\nGYM LEADER named BRAWLY.\pYou should go challenge him.$
```
### PetalburgCity_Gym_Text_YouHaveGottenStronger
```
DAD: Hm… {PLAYER}, you have gotten\nstronger.\pI can tell by the number of BADGES\nthat you've earned.$
```
### PetalburgCity_Gym_Text_NormanIntro
```
DAD: Hm…\nSo, you did get four GYM BADGES.\pFine, as I promised, we will have\na POKéMON battle.\p{PLAYER}…\pI'm so happy that I can have\na real battle with my own child.\pBut, a battle is a battle!\pI will do everything in my power as\na GYM LEADER to win.\p{PLAYER}, you'd better give it your\nbest shot, too!$
```
### PetalburgCity_Gym_Text_NormanDefeat
```
…\pI… I can't…\pI can't believe it. {PLAYER}…\pI lost to {PLAYER}?\pBut, rules are rules!\nHere, take this.$
```
### PetalburgCity_Gym_Text_ReceivedBalanceBadge
```
{PLAYER} received the BALANCE BADGE\nfrom DAD!$
```
### PetalburgCity_Gym_Text_ExplainBalanceBadgeTakeThis
```
DAD: With that BADGE, the DEFENSE\nof all your POKéMON will increase.\pPOKéMON that know the HM move SURF\nwill be able to travel over water.\pThis is my gift to you. {PLAYER}, I'm\nsure you can use it correctly.$
```
### PetalburgCity_Gym_Text_ExplainFacade
```
DAD: TM42 contains FACADE.\pIt doubles the power of moves if\nthe POKéMON is poisoned, paralyzed,\lor burned.\pIt might be able to turn a bad\nsituation into an advantage.$
```
### PetalburgCity_Gym_Text_DadHappyAndSad
```
DAD: As the GYM LEADER, I can't\nexpress how upset I am…\pBut as a father, it makes me both\nhappy and a little sad. It's odd…$
```
### PetalburgCity_Gym_Text_PleaseComeWithMe
```
Ah, there you are, {PLAYER}{KUN}!\pPlease come with me.\nI have something I want you to have.$
```
### PetalburgCity_Gym_Text_LetMeBorrowPlayer
```
NORMAN, you don't mind, do you?\pLet me borrow your {PLAYER}{KUN} for\na minute or two.$
```
### PetalburgCity_Gym_Text_DadGoingToKeepTraining
```
DAD: {PLAYER}, you should go visit\nyour mother every so often.\pI'm going to stay here and redouble\nmy training.\pIt would bother me as a TRAINER to\nnot avenge my loss to you, {PLAYER}!$
```
### PetalburgCity_Gym_Text_DadNoAmountOfTrainingIsEnough
```
DAD: {PLAYER}, how are things going?\pThe world of POKéMON is deep.\pI honestly think that no amount of\ntraining would ever be enough.$
```
### PetalburgCity_Gym_Text_GymGuideAdvice
```
Hey, how's it going, CHAMPION-\nbound {PLAYER}?\pThe doors in this GYM open when you\nbeat the awaiting TRAINERS.\pWhoops! The doors in this room are\nalready open, so don't attack me!\pThe TRAINERS of PETALBURG GYM\nuse all kinds of items.\pThe door at the left leads to\nthe SPEED ROOM.\pThe door at the right leads to\nthe ACCURACY ROOM.\pThe room's name will be on\nthe door, so choose carefully.\pOnce you've chosen the door…\nWell, hey, go for it!$
```
### PetalburgCity_Gym_Text_GymGuidePostVictory
```
{PLAYER}! Whoa! You've overcome even\nyour own father!\pLike, whoa!\nWhat a stunning turn of events!$
```
### PetalburgCity_Gym_Text_RandallIntro
```
The ability to attack before the\nopponent…\pJust that alone puts me at a great\nadvantage, don't you agree?$
```
### PetalburgCity_Gym_Text_RandallDefeat
```
That was a magnificent battle!$
```
### PetalburgCity_Gym_Text_RandallPostBattle
```
Go on to the next room where a new\nchallenge awaits you.\pAt the left is the CONFUSION ROOM.\pThe right door leads to the DEFENSE\nROOM.$
```
### PetalburgCity_Gym_Text_RandallPostBadge
```
Whomever you beat, and whomever you\nmay lose to, you never shirk from\ltraining yourself and your POKéMON.\pThat's what I think being a\nGYM LEADER is all about.$
```
### PetalburgCity_Gym_Text_ParkerIntro
```
This is the CONFUSION ROOM.\pLet me see how well bonded you are\nwith your POKéMON!$
```
### PetalburgCity_Gym_Text_ParkerDefeat
```
I couldn't confuse your team enough…\nYou share a strong bond together.$
```
### PetalburgCity_Gym_Text_ParkerPostBattle
```
The next room is the STRENGTH ROOM.\nCan you withstand brute force?$
```
### PetalburgCity_Gym_Text_ParkerPostBadge
```
After you beat our LEADER, the\ntraining has become a lot tougher.$
```
### PetalburgCity_Gym_Text_GeorgeIntro
```
Just when you think you're going to\nwin, your opponent restores HP…\pCan you just imagine how awful that\nmust feel?\pI'll show you exactly how awful it\nfeels!$
```
### PetalburgCity_Gym_Text_GeorgeDefeat
```
I couldn't restore HP enough…\nWhat ATTACK power…$
```
### PetalburgCity_Gym_Text_GeorgePostBattle
```
I should have expected no less from\nour LEADER's kid.\pNo, wait! A TRAINER's abilities are\nearned only through effort.\pI lost because my own efforts\nweren't enough.\pGo on! The ONE-HIT KO ROOM is next.$
```
### PetalburgCity_Gym_Text_GeorgePostBadge
```
I'm going to keep training at GYMS.\nOne day, I'll become a LEADER.$
```
### PetalburgCity_Gym_Text_BerkeIntro
```
I'm not going to take it easy just\nbecause you're our LEADER's kid.\pI'll show you how horrid it is for\na POKéMON to take a critical hit!$
```
### PetalburgCity_Gym_Text_BerkeDefeat
```
Your power…\nYou're the real deal.$
```
### PetalburgCity_Gym_Text_BerkePostBattle
```
Your father really is strong.\nHe's a TRAINER worth my respect.\pAnd, I sense the same glow coming\nfrom you as your father.\pI hope that you'll stage a terrific\nbattle with your father!$
```
### PetalburgCity_Gym_Text_BerkePostBadge
```
Since your dad became the LEADER,\nthe TRAINERS of PETALBURG CITY have\lbecome a lot tougher.$
```
### PetalburgCity_Gym_Text_MaryIntro
```
Giggle…\nThis is the ACCURACY ROOM.\pIt's pretty nasty when every attack\nlands without fail.$
```
### PetalburgCity_Gym_Text_MaryDefeat
```
You were a cut above me…$
```
### PetalburgCity_Gym_Text_MaryPostBattle
```
There are some even stronger\nTRAINERS waiting for you.\pThe left is the DEFENSE ROOM, and\nthe right is the RECOVERY ROOM.\pYour POKéMON's ATTACK power will be\non trial either way.$
```
### PetalburgCity_Gym_Text_MaryPostBadge
```
Do you know what we're trying to\nachieve as TRAINERS?\pWe're striving to become soul mates\nwith our POKéMON.$
```
### PetalburgCity_Gym_Text_AlexiaIntro
```
The higher the DEFENSE, the more\nreckless I can be in attack.$
```
### PetalburgCity_Gym_Text_AlexiaDefeat
```
Our defenses weren't enough…$
```
### PetalburgCity_Gym_Text_AlexiaPostBattle
```
I think you've taught me a valuable\nlesson here.\pNow, go on! The left door goes to\nthe STRENGTH ROOM.\pThe right door opens to\nthe ONE-HIT KO ROOM.\pBoth of them have TRAINERS who are\nskilled at offense.$
```
### PetalburgCity_Gym_Text_AlexiaPostBadge
```
Hi! Have you tried using SURF?$
```
### PetalburgCity_Gym_Text_JodyIntro
```
Our GYM LEADER told us to go all out\nand beat you.\pEven if you happen to be the\nLEADER's kid!$
```
### PetalburgCity_Gym_Text_JodyDefeat
```
But… I went all out!$
```
### PetalburgCity_Gym_Text_JodyPostBattle
```
The way you use your POKéMON…\nIt's like your father's style.\pGo on through! The GYM LEADER, your\nfather, is waiting!$
```
### PetalburgCity_Gym_Text_JodyPostBadge
```
Sure, it's fine to make your POKéMON\nstronger.\pBut what decides the winner?\pWhy, it's the feelings TRAINERS have\nfor their POKéMON.$
```
### PetalburgCity_Gym_Text_DoorAppearsLocked
```
This door appears to be locked\nright now…$
```
### PetalburgCity_Gym_Text_EnterSpeedRoom
```
“SPEED ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_DoorAppearsLocked2
```
This door appears to be locked\nright now…$
```
### PetalburgCity_Gym_Text_EnterAccuracyRoom
```
“ACCURACY ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterConfusionRoom
```
“CONFUSION ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterDefenseRoom
```
“DEFENSE ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterRecoveryRoom
```
“RECOVERY ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterStrengthRoom
```
“STRENGTH ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterOHKORoom
```
“ONE-HIT KO ROOM,” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_EnterGymLeadersRoom
```
“GYM LEADER'S ROOM\p“See for yourself what POKéMON await\nyou!” the sign says.\pDo you want to go through?$
```
### PetalburgCity_Gym_Text_GymStatue
```
PETALBURG CITY POKéMON GYM$
```
### PetalburgCity_Gym_Text_GymStatueCertified
```
PETALBURG CITY POKéMON GYM\pNORMAN'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### PetalburgCity_Gym_Text_NormanPreRematch
```
DAD: {PLAYER}…\nI had a feeling that you would come.\pI would never refuse to accept\na challenge from you.\pYou do understand, don't you?\pInside a GYM, it doesn't matter that\nwe are a parent and child.\p…No, because we are parent and child,\nwe owe it to each other to do the best\lwe can. Isn't that right, {PLAYER}?$
```
### PetalburgCity_Gym_Text_NormanRematchDefeat
```
Uh… Haha…\nMaybe that was going too hard…$
```
### PetalburgCity_Gym_Text_NormanPostRematch
```
DAD: {PLAYER}…\nWhat is your dream?\pMy dream…\nHahaha…\lIt has already come true, actually.$
```
### PetalburgCity_Gym_Text_NormanRematchNeedTwoMons
```
DAD: {PLAYER}…\nI had a feeling that you would come.\pI would never refuse to accept\na challenge from you.\pYou do understand, don't you?\pInside a GYM, it doesn't matter that\nwe are a parent and child.\pHm? Wait a second, {PLAYER}.\pDo you only have one POKéMON that is\ncapable of battle?\pSorry, but you'll have to come back\nwith at least two POKéMON.$
```

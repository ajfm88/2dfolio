# MtChimney

## Metadata
- **id**: `MAP_MT_CHIMNEY`
- **layout**: `LAYOUT_MT_CHIMNEY`
- **music**: `MUS_MT_CHIMNEY`
- **region_map_section**: `MAPSEC_MT_CHIMNEY`
- **weather**: `WEATHER_VOLCANIC_ASH`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (30 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MT_CHIMNEY_ARCHIE` | `OBJ_EVENT_GFX_ARCHIE` | 24,19 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_Archie` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `LOCALID_MT_CHIMNEY_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 13,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_Maxie` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `LOCALID_MT_CHIMNEY_TABITHA` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 12,11 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_Tabitha` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 32,5 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_BusyMagmaGrunt5` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 28,12 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_BusyMagmaGrunt4` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 19,39 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_BusyAquaGrunt2` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 29,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_BusyAquaGrunt1` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 31,12 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_BusyAquaGrunt3` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_OLD_WOMAN` | 19,39 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_LavaCookieLady` | `FLAG_HIDE_MT_CHIMNEY_LAVA_COOKIE_LADY` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 22,39 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_BusyMagmaGrunt6` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 23,19 | `MOVEMENT_TYPE_RUN_IN_PLACE_LEFT` | `MtChimney_EventScript_AquaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 23,18 | `MOVEMENT_TYPE_WALK_IN_PLACE_DOWN` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 23,17 | `MOVEMENT_TYPE_FACE_DOWN` | `MtChimney_EventScript_BusyMagmaGrunt2` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 23,20 | `MOVEMENT_TYPE_WALK_IN_PLACE_UP` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 22,19 | `MOVEMENT_TYPE_WALK_IN_PLACE_RIGHT` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 23,21 | `MOVEMENT_TYPE_FACE_UP` | `MtChimney_EventScript_BusyMagmaGrunt3` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 21,19 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_BusyMagmaGrunt1` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 30,12 | `MOVEMENT_TYPE_WALK_IN_PLACE_LEFT` | `MtChimney_EventScript_AquaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 29,12 | `MOVEMENT_TYPE_WALK_IN_PLACE_RIGHT` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 30,5 | `MOVEMENT_TYPE_WALK_IN_PLACE_RIGHT` | `MtChimney_EventScript_AquaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 31,5 | `MOVEMENT_TYPE_WALK_IN_PLACE_LEFT` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `LOCALID_MT_CHIMNEY_MAGMA_GRUNT_2` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 9,16 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_Grunt2` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 20,39 | `MOVEMENT_TYPE_WALK_IN_PLACE_RIGHT` | `MtChimney_EventScript_AquaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_POOCHYENA` | 21,39 | `MOVEMENT_TYPE_WALK_IN_PLACE_LEFT` | `MtChimney_EventScript_MagmaPoochyena` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 16,18 | `MOVEMENT_TYPE_FACE_DOWN_AND_UP` | `MtChimney_EventScript_Shelby` | `FLAG_HIDE_MT_CHIMNEY_TRAINERS` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 14,7 | `MOVEMENT_TYPE_JOG_IN_PLACE_LEFT` | `MtChimney_EventScript_Melissa` | `FLAG_HIDE_MT_CHIMNEY_TRAINERS` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 29,7 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `MtChimney_EventScript_Sheila` | `FLAG_HIDE_MT_CHIMNEY_TRAINERS` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 27,17 | `MOVEMENT_TYPE_FACE_UP_AND_RIGHT` | `MtChimney_EventScript_Shirley` | `FLAG_HIDE_MT_CHIMNEY_TRAINERS` |
| `LOCALID_MT_CHIMNEY_MAGMA_GRUNT_1` | `OBJ_EVENT_GFX_MAGMA_MEMBER_F` | 13,16 | `MOVEMENT_TYPE_FACE_LEFT` | `MtChimney_EventScript_Grunt1` | `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_HIKER` | 7,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtChimney_EventScript_Sawyer` | `FLAG_HIDE_MT_CHIMNEY_TRAINERS` |

## Warps (4)
- #0 (17,36) → `MAP_MT_CHIMNEY_CABLE_CAR_STATION` warp #0
- #1 (18,36) → `MAP_MT_CHIMNEY_CABLE_CAR_STATION` warp #1
- #2 (20,41) → `MAP_JAGGED_PASS` warp #2
- #3 (21,41) → `MAP_JAGGED_PASS` warp #3

## BG events / signs (2)
- (14,6) [sign] → `MtChimney_EventScript_MeteoriteMachine`
- (24,37) [sign] → `MtChimney_EventScript_RouteSign`

## Referenced flags (8)
- `FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY`
- `FLAG_EVIL_LEADER_PLEASE_STOP`
- `FLAG_HIDE_FALLARBOR_HOUSE_PROF_COZMO`
- `FLAG_HIDE_METEOR_FALLS_1F_1R_COZMO`
- `FLAG_HIDE_MT_CHIMNEY_LAVA_COOKIE_LADY`
- `FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA`
- `FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA`
- `FLAG_RECEIVED_METEORITE`

## Referenced variables (3)
- `VAR_FACING`
- `VAR_JAGGED_PASS_ASH_WEATHER`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_TooBadBagIsFull`

## Scripts (63)
### MtChimney_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, MtChimney_OnResume
map_script MAP_SCRIPT_ON_TRANSITION, MtChimney_OnTransition
```
### MtChimney_OnTransition
```
setvar VAR_JAGGED_PASS_ASH_WEATHER, 1
end
```
### MtChimney_OnResume
```
setstepcallback STEP_CB_ASH
end
```
### MtChimney_EventScript_Archie
```
lock
faceplayer
call_if_unset FLAG_EVIL_LEADER_PLEASE_STOP, MtChimney_EventScript_ArchieGoStopTeamMagma
call_if_set FLAG_EVIL_LEADER_PLEASE_STOP, MtChimney_EventScript_ArchieBusyFighting
closemessage
applymovement LOCALID_MT_CHIMNEY_ARCHIE, Common_Movement_FaceOriginalDirection
waitmovement 0
setflag FLAG_EVIL_LEADER_PLEASE_STOP
release
end
```
### MtChimney_EventScript_ArchieGoStopTeamMagma
```
msgbox MtChimney_Text_ArchieGoStopTeamMagma, MSGBOX_DEFAULT
return
```
### MtChimney_EventScript_ArchieBusyFighting
```
msgbox MtChimney_Text_ArchieIHaveMyHandsFull, MSGBOX_DEFAULT
return
```
### MtChimney_EventScript_Maxie
```
lockall
playbgm MUS_ENCOUNTER_MAGMA, FALSE
msgbox MtChimney_Text_MeteoriteWillActivateVolcano, MSGBOX_DEFAULT
applymovement LOCALID_MT_CHIMNEY_MAXIE, Common_Movement_FacePlayer
waitmovement 0
playse SE_PIN
applymovement LOCALID_MT_CHIMNEY_MAXIE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MT_CHIMNEY_MAXIE, Common_Movement_Delay48
waitmovement 0
msgbox MtChimney_Text_MaxieIntro, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_MAXIE_MT_CHIMNEY, MtChimney_Text_MaxieDefeat
msgbox MtChimney_Text_MaxieYouHaventSeenLastOfMagma, MSGBOX_DEFAULT
closemessage
delay 30
fadescreen FADE_TO_BLACK
removeobject LOCALID_MT_CHIMNEY_MAXIE
removeobject LOCALID_MT_CHIMNEY_MAGMA_GRUNT_1
removeobject LOCALID_MT_CHIMNEY_TABITHA
removeobject LOCALID_MT_CHIMNEY_MAGMA_GRUNT_2
setflag FLAG_HIDE_MT_CHIMNEY_TEAM_MAGMA
fadescreen FADE_FROM_BLACK
setobjectxyperm LOCALID_MT_CHIMNEY_ARCHIE, 10, 12
addobject LOCALID_MT_CHIMNEY_ARCHIE
call_if_eq VAR_FACING, DIR_EAST, MtChimney_EventScript_ArchieApproachPlayerEast
call_if_eq VAR_FACING, DIR_NORTH, MtChimney_EventScript_ArchieApproachPlayerNorth
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
msgbox MtChimney_Text_ArchieThankYou, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FACING, DIR_EAST, MtChimney_EventScript_ArchieExitEast
call_if_eq VAR_FACING, DIR_NORTH, MtChimney_EventScript_ArchieExitNorth
removeobject LOCALID_MT_CHIMNEY_ARCHIE
setflag FLAG_HIDE_MT_CHIMNEY_TEAM_AQUA
setflag FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY
clearflag FLAG_HIDE_FALLARBOR_HOUSE_PROF_COZMO
setflag FLAG_HIDE_METEOR_FALLS_1F_1R_COZMO
clearflag FLAG_HIDE_MT_CHIMNEY_LAVA_COOKIE_LADY
releaseall
end
```
### MtChimney_EventScript_ArchieApproachPlayerEast
```
applymovement LOCALID_MT_CHIMNEY_ARCHIE, MtChimney_Movement_ArchieApproachPlayerEast
waitmovement 0
return
```
### MtChimney_EventScript_ArchieApproachPlayerNorth
```
applymovement LOCALID_MT_CHIMNEY_ARCHIE, MtChimney_Movement_ArchieApproachPlayerNorth
waitmovement 0
return
```
### MtChimney_EventScript_ArchieExitEast
```
applymovement LOCALID_MT_CHIMNEY_ARCHIE, MtChimney_Movement_ArchieExitEast
waitmovement 0
return
```
### MtChimney_EventScript_ArchieExitNorth
```
applymovement LOCALID_MT_CHIMNEY_ARCHIE, MtChimney_Movement_ArchieExitNorth
waitmovement 0
return
```
### MtChimney_EventScript_LavaCookieLady
```
lock
faceplayer
showmoneybox 0, 0
msgbox MtChimney_Text_LavaCookiesJust200, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MtChimney_EventScript_DeclineLavaCookie
checkmoney 200
goto_if_eq VAR_RESULT, FALSE, MtChimney_EventScript_NotEnoughMoney
msgbox MtChimney_Text_ThankYouDear, MSGBOX_DEFAULT
checkitemspace ITEM_LAVA_COOKIE
call_if_eq VAR_RESULT, TRUE, MtChimney_EventScript_RemoveMoney
giveitem ITEM_LAVA_COOKIE
goto_if_eq VAR_RESULT, FALSE, MtChimney_EventScript_BagIsFull
hidemoneybox
release
end
```
### MtChimney_EventScript_BagIsFull
```
msgbox gText_TooBadBagIsFull, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### MtChimney_EventScript_RemoveMoney
```
removemoney 200
updatemoneybox
return
```
### MtChimney_EventScript_DeclineLavaCookie
```
msgbox MtChimney_Text_OhFineThen, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### MtChimney_EventScript_NotEnoughMoney
```
msgbox MtChimney_Text_YouveNotGotTheMoney, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### MtChimney_Movement_ArchieApproachPlayerEast
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_right
step_end
```
### MtChimney_Movement_ArchieExitEast
```
walk_left
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_ArchieApproachPlayerNorth
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_right
walk_right
step_end
```
### MtChimney_Movement_ArchieExitNorth
```
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused1
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
step_end
```
### MtChimney_Movement_Unused2
```
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_down
step_end
```
### MtChimney_Movement_Unused3
```
walk_right
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused4
```
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_left
walk_left
walk_down
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
step_end
```
### MtChimney_Movement_Unused5
```
delay_16
delay_16
delay_16
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_down
step_end
```
### MtChimney_Movement_Unused6
```
delay_16
walk_left
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused7
```
delay_16
walk_left
walk_left
walk_down
walk_down
walk_down
walk_left
walk_left
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
step_end
```
### MtChimney_Movement_Unused8
```
delay_16
walk_down
walk_left
walk_left
walk_left
walk_left
walk_in_place_faster_down
step_end
```
### MtChimney_Movement_Unused9
```
walk_down
walk_down
walk_down
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused10
```
walk_down
step_end
```
### MtChimney_Movement_Unused11
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused12
```
delay_16
delay_16
walk_in_place_faster_left
delay_16
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused13
```
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
walk_in_place_faster_left
delay_16
walk_down
walk_down
step_end
```
### MtChimney_Movement_Unused14
```
lock_facing_direction
walk_fast_left
unlock_facing_direction
face_right
step_end
```
### MtChimney_Movement_Unused15
```
walk_left
walk_in_place_faster_right
delay_16
step_end
```
### MtChimney_EventScript_BusyAquaGrunt1
```
msgbox MtChimney_Text_MagmaOutnumbersUs, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyAquaGrunt2
```
msgbox MtChimney_Text_LessHabitatForWaterPokemon, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyAquaGrunt3
```
msgbox MtChimney_Text_MagmasNameSimilar, MSGBOX_SIGN
end
```
### MtChimney_EventScript_Tabitha
```
trainerbattle_single TRAINER_TABITHA_MT_CHIMNEY, MtChimney_Text_TabithaIntro, MtChimney_Text_TabithaDefeat
msgbox MtChimney_Text_TabithaPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Grunt2
```
trainerbattle_single TRAINER_GRUNT_MT_CHIMNEY_2, MtChimney_Text_Grunt2Intro, MtChimney_Text_Grunt2Defeat
msgbox MtChimney_Text_Grunt2PostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_BusyMagmaGrunt1
```
msgbox MtChimney_Text_TeamAquaAlwaysMessingWithPlans, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyMagmaGrunt2
```
msgbox MtChimney_Text_MeteoritesPackAmazingPower, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyMagmaGrunt3
```
msgbox MtChimney_Text_YouBetterNotMessWithUs, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyMagmaGrunt4
```
msgbox MtChimney_Text_AquasNameSimilar, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyMagmaGrunt5
```
msgbox MtChimney_Text_DouseThemInFire, MSGBOX_SIGN
end
```
### MtChimney_EventScript_BusyMagmaGrunt6
```
msgbox MtChimney_Text_KeepMakingMoreLand, MSGBOX_SIGN
end
```
### MtChimney_EventScript_MagmaPoochyena
```
msgbox MtChimney_Text_Bufoh, MSGBOX_SIGN
end
```
### MtChimney_EventScript_AquaPoochyena
```
msgbox MtChimney_Text_Bushaa, MSGBOX_SIGN
end
```
### MtChimney_EventScript_MeteoriteMachine
```
lockall
goto_if_unset FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY, MtChimney_EventScript_MachineOn
goto_if_set FLAG_RECEIVED_METEORITE, MtChimney_EventScript_MachineOff
msgbox MtChimney_Text_RemoveTheMeteorite, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MtChimney_EventScript_LeaveMeteoriteAlone
msgbox MtChimney_Text_PlayerRemovedMeteorite, MSGBOX_DEFAULT
giveitem ITEM_METEORITE
setflag FLAG_RECEIVED_METEORITE
releaseall
end
```
### MtChimney_EventScript_LeaveMeteoriteAlone
```
msgbox MtChimney_Text_PlayerLeftMeteorite, MSGBOX_DEFAULT
releaseall
end
```
### MtChimney_EventScript_MachineOff
```
msgbox MtChimney_Text_MachineMakesNoResponse, MSGBOX_DEFAULT
releaseall
end
```
### MtChimney_EventScript_MachineOn
```
msgbox MtChimney_Text_MeteoriteFittedOnMachine, MSGBOX_DEFAULT
releaseall
end
```
### MtChimney_EventScript_RouteSign
```
msgbox MtChimney_Text_RouteSign, MSGBOX_SIGN
end
```
### MtChimney_EventScript_Shelby
```
trainerbattle_single TRAINER_SHELBY_1, MtChimney_Text_ShelbyIntro, MtChimney_Text_ShelbyDefeat, MtChimney_EventScript_DefeatedShelby
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MtChimney_EventScript_RematchShelby
msgbox MtChimney_Text_ShelbyPostBattle, MSGBOX_DEFAULT
release
end
```
### MtChimney_EventScript_DefeatedShelby
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox MtChimney_Text_ShelbyRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_SHELBY_1
release
end
```
### MtChimney_EventScript_RematchShelby
```
trainerbattle_rematch TRAINER_SHELBY_1, MtChimney_Text_ShelbyRematchIntro, MtChimney_Text_ShelbyRematchDefeat
msgbox MtChimney_Text_ShelbyPostRematch, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Melissa
```
trainerbattle_single TRAINER_MELISSA, MtChimney_Text_MelissaIntro, MtChimney_Text_MelissaDefeat
msgbox MtChimney_Text_MelissaPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Sheila
```
trainerbattle_single TRAINER_SHEILA, MtChimney_Text_SheilaIntro, MtChimney_Text_SheilaDefeat
msgbox MtChimney_Text_SheilaPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Shirley
```
trainerbattle_single TRAINER_SHIRLEY, MtChimney_Text_ShirleyIntro, MtChimney_Text_ShirleyDefeat
msgbox MtChimney_Text_ShirleyPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Grunt1
```
trainerbattle_single TRAINER_GRUNT_MT_CHIMNEY_1, MtChimney_Text_Grunt1Intro, MtChimney_Text_Grunt1Defeat
msgbox MtChimney_Text_Grunt1PostBattle, MSGBOX_AUTOCLOSE
end
```
### MtChimney_EventScript_Sawyer
```
trainerbattle_single TRAINER_SAWYER_1, MtChimney_Text_SawyerIntro, MtChimney_Text_SawyerDefeat, MtChimney_EventScript_SawyerDefeated
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MtChimney_EventScript_SawyerRematch
msgbox MtChimney_Text_SawyerPostBattle, MSGBOX_DEFAULT
release
end
```
### MtChimney_EventScript_SawyerDefeated
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox MtChimney_Text_SawyerRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_SAWYER_1
release
end
```
### MtChimney_EventScript_SawyerRematch
```
trainerbattle_rematch TRAINER_SAWYER_1, MtChimney_Text_SawyerRematchIntro, MtChimney_Text_SawyerRematchDefeat
msgbox MtChimney_Text_SawyerPostRematch, MSGBOX_AUTOCLOSE
end
```

## Texts (60)
### MtChimney_Text_MeteoriteWillActivateVolcano
```
The power contained in the METEORITE…\pBy amplifying its power with this\nmachine, MT. CHIMNEY's volcanic\lactivity will instantly intensify…\pIts energy will grow deep inside\nthe crater and…\lFufufu…$
```
### MtChimney_Text_MaxieIntro
```
MAXIE: Hm?\nWho are you?\p… … … … … …\n… … … … … …\pI'd heard ARCHIE bemoaning a child\nwho's been meddling in TEAM AQUA's\laffairs.\pIt must be you he meant.\pHumph! So you're thinking of\ninterfering with us, TEAM MAGMA?\pNow you listen.\nLong ago, living things used the\lland to live and grow.\pThat is why land is all important!\nIt is the cradle of all!\pThat is why TEAM MAGMA is dedicated\nto the expansion of the land mass.\pIt is for further advancement of\nhumankind and POKéMON!\pAnd for that, we need the power of\nwhat sleeps within this mountain…\pOh! There was no need for you to\nlearn that much.\pBut, no matter!\nI'll teach you the consequences of\lmeddling in our grand design!$
```
### MtChimney_Text_MaxieDefeat
```
What?!\pI, MAXIE, was caught off guard?!$
```
### MtChimney_Text_MaxieYouHaventSeenLastOfMagma
```
MAXIE: But, enough.\nI will back off this time.\pBut don't think that this is the last\nyou've seen of TEAM MAGMA.\pFufufu…\pEven without the METEORITE, if we\nobtain that ORB… Fufufu…$
```
### MtChimney_Text_TabithaIntro
```
Hehehe!\pSo you've come all the way here!\pBut you're too late!\nI've already delivered the METEORITE\lfrom METEOR FALLS to the BOSS!$
```
### MtChimney_Text_TabithaDefeat
```
Hehehe…\pEven though I've lost, if our leader\nawakens that thing…$
```
### MtChimney_Text_TabithaPostBattle
```
BOSS, hurry!\nGive it the METEORITE's energy!\pHehehe…$
```
### MtChimney_Text_Grunt2Intro
```
We of TEAM MAGMA are working hard for\neveryone's sake.\pLike, if that thing's power made more\nland, there'd be more places to live.\pEveryone'd be happy!$
```
### MtChimney_Text_Grunt2Defeat
```
Hunh?\nWhat do you mean I lost?$
```
### MtChimney_Text_Grunt2PostBattle
```
Our BOSS says, “It will make everyone\nhappy.”\pBut why does everyone keep getting\nin our way?$
```
### MtChimney_Text_Grunt1Intro
```
If there were more land, I'd be able\nto get a big house of my own!\pI'm going to build it on hardened lava!$
```
### MtChimney_Text_Grunt1Defeat
```
My dream of a big house…$
```
### MtChimney_Text_Grunt1PostBattle
```
A kid like you, you ought to be\nsplashing about in the waves!$
```
### MtChimney_Text_TeamAquaAlwaysMessingWithPlans
```
That annoying TEAM AQUA…\nThey always mess with our plans!$
```
### MtChimney_Text_MeteoritesPackAmazingPower
```
METEORITES pack amazing power!$
```
### MtChimney_Text_YouBetterNotMessWithUs
```
You'd better not mess with us!\pWe're trying to awaken that thing\nfor the benefit of everyone!$
```
### MtChimney_Text_AquasNameSimilar
```
We're TEAM MAGMA!\pThey're TEAM AQUA!\pIt totally annoys me that they'd\nuse a name like ours!$
```
### MtChimney_Text_DouseThemInFire
```
Yeah!\nDouse them in fire!$
```
### MtChimney_Text_KeepMakingMoreLand
```
We're going to keep making more land!$
```
### MtChimney_Text_Bufoh
```
Bufoh!$
```
### MtChimney_Text_ArchieGoStopTeamMagma
```
ARCHIE: Grr, {PLAYER}!\nI should've guessed you'd show up!\pSee for yourself what the fanatics\nof TEAM MAGMA are up to!\pThey're trying to inject the stolen\nMETEORITE's power into the volcano!\pDoing something like that will cause\nthe volcano's eruption!$
```
### MtChimney_Text_ArchieIHaveMyHandsFull
```
ARCHIE: Grrr…\pI want to stop that MAXIE,\nbut I can't!\pNot when I have my hands full battling\nthree opponents at once!$
```
### MtChimney_Text_ArchieThankYou
```
ARCHIE: {PLAYER}!\nThank you!\pWith your help, we thwarted TEAM\nMAGMA's destructive plan!\pBut… You…\nWhose side are you on?\pAh, it doesn't matter.\pWe will remain vigilant and keep up\nour pursuit of TEAM MAGMA.\p{PLAYER}, we shall meet again!$
```
### MtChimney_Text_MagmaOutnumbersUs
```
Darn… TEAM MAGMA outnumbers us!\nWe can't keep up with them!$
```
### MtChimney_Text_LessHabitatForWaterPokemon
```
If they expand the land, there'll be\nless habitats for WATER POKéMON!$
```
### MtChimney_Text_MagmasNameSimilar
```
We're TEAM AQUA!\pThey're TEAM MAGMA!\pIt burns me up that they'd use such\na confusing name!$
```
### MtChimney_Text_Bushaa
```
Bushaa!$
```
### MtChimney_Text_LavaCookiesJust200
```
LAVA COOKIES are MT. CHIMNEY's local\nspecialty.\pTry one. It's just ¥200.$
```
### MtChimney_Text_ThankYouDear
```
Thank you, dear!$
```
### MtChimney_Text_YouveNotGotTheMoney
```
Oh, dear. You can't buy a thing if\nyou've not got the money.$
```
### MtChimney_Text_OhFineThen
```
Oh, fine then.$
```
### MtChimney_Text_MeteoriteFittedOnMachine
```
A METEORITE is fitted on a mysterious\nmachine…\pThe machine seems to be storing\nenergy in the METEORITE.$
```
### MtChimney_Text_RemoveTheMeteorite
```
A METEORITE is fitted on a mysterious\nmachine…\pDo you want to remove the METEORITE?$
```
### MtChimney_Text_PlayerRemovedMeteorite
```
{PLAYER} removed the METEORITE from\nthe mysterious machine.$
```
### MtChimney_Text_PlayerLeftMeteorite
```
{PLAYER} left the METEORITE where\nit was.$
```
### MtChimney_Text_MachineMakesNoResponse
```
This mysterious machine…\nIt makes no response whatsoever.$
```
### MtChimney_Text_RouteSign
```
{DOWN_ARROW} JAGGED PATH\nLAVARIDGE TOWN AHEAD$
```
### MtChimney_Text_ShelbyIntro
```
I've been to the hot springs and\nrefreshed my tired bones.\lRight now I'm feeling strong!$
```
### MtChimney_Text_ShelbyDefeat
```
Oh, my goodness.\nNow, aren't you something!$
```
### MtChimney_Text_ShelbyPostBattle
```
Well, well, I've lost. I can't call\nmyself an EXPERT now, can I?$
```
### MtChimney_Text_ShelbyRegister
```
Thank you, child. It was fun, as if\nI were battling my own grandchild.\pPlease, come see me again for\na rematch.$
```
### MtChimney_Text_ShelbyRematchIntro
```
If you can mesh your heart with those\nof your POKéMON, why, you should be\lable to achieve great things.$
```
### MtChimney_Text_ShelbyRematchDefeat
```
Oh, my goodness.\nNow, aren't you something!$
```
### MtChimney_Text_ShelbyPostRematch
```
Perhaps your heart has become one\nwith the hearts of your POKéMON.$
```
### MtChimney_Text_MelissaIntro
```
I've got the fire in me, baby.\nI can't stand it! I have to battle!$
```
### MtChimney_Text_MelissaDefeat
```
Ooh, that was a scorching-hot match!$
```
### MtChimney_Text_MelissaPostBattle
```
The heat of MT. CHIMNEY warms\nme up, baby!$
```
### MtChimney_Text_SheilaIntro
```
I've finally made it to MT. CHIMNEY.\nI want to make my POKéMON battle!$
```
### MtChimney_Text_SheilaDefeat
```
The way you battle…\nIt's like a MT. CHIMNEY eruption!$
```
### MtChimney_Text_SheilaPostBattle
```
Like I said, I've finally made it to\nMT. CHIMNEY. It would be a shame if\lI only do a little sightseeing…\pI want to get in some battles and buy\nCOOKIES as souvenirs.$
```
### MtChimney_Text_ShirleyIntro
```
Since I bathed in the hot springs,\nI've been feeling great!\lI'm sure I'm going to win!$
```
### MtChimney_Text_ShirleyDefeat
```
Yowch!\nI'm getting a chill out of the water.$
```
### MtChimney_Text_ShirleyPostBattle
```
I'll have to take another dip in the\nhot springs. Want to join me?\pJust joking!$
```
### MtChimney_Text_SawyerIntro
```
This is one fine mountain! Plenty of\nhot people around for company!$
```
### MtChimney_Text_SawyerDefeat
```
Oh, you're a real firebrand, too!$
```
### MtChimney_Text_SawyerPostBattle
```
I think I need a dip in LAVARIDGE\nHOT SPRING with the locals!$
```
### MtChimney_Text_SawyerRegister
```
I like little fireballs like you.\nLet me register you in my POKéNAV.$
```
### MtChimney_Text_SawyerRematchIntro
```
I'm happily surrounded by hot people\naround these parts. I won't lose!$
```
### MtChimney_Text_SawyerRematchDefeat
```
Gosh, you're still the same\nfirebrand as before!$
```
### MtChimney_Text_SawyerPostRematch
```
Actually, it really is hot here.\nI'm overdressed for these parts.$
```

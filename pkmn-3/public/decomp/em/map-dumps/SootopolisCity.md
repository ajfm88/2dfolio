# SootopolisCity

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (18 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SOOTOPOLIS_EXPERT` | `OBJ_EVENT_GFX_EXPERT_M` | 31,18 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_CaveOfOriginExpert` | `0` |
| `LOCALID_SOOTOPOLIS_WOMAN_2` | `OBJ_EVENT_GFX_WOMAN_4` | 47,33 | `MOVEMENT_TYPE_FACE_LEFT` | `SootopolisCity_EventScript_Woman2` | `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS` |
| `LOCALID_KIRI` | `OBJ_EVENT_GFX_GIRL_2` | 9,43 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SootopolisCity_EventScript_Kiri` | `0` |
| `LOCALID_SOOTOPOLIS_NINJA_BOY` | `OBJ_EVENT_GFX_NINJA_BOY` | 51,14 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_NinjaBoy` | `0` |
| `LOCALID_SOOTOPOLIS_BOY_1` | `OBJ_EVENT_GFX_BOY_1` | 43,26 | `MOVEMENT_TYPE_LOOK_AROUND` | `SootopolisCity_EventScript_Boy1` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 26,4 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SootopolisCity_EventScript_Man` | `FLAG_HIDE_SOOTOPOLIS_CITY_MAN_1` |
| `LOCALID_SOOTOPOLIS_STEVEN` | `OBJ_EVENT_GFX_STEVEN` | 20,36 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_Steven` | `FLAG_HIDE_SOOTOPOLIS_CITY_STEVEN` |
| `LOCALID_SOOTOPOLIS_WOMAN_1` | `OBJ_EVENT_GFX_WOMAN_5` | 49,34 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `SootopolisCity_EventScript_Woman1` | `0` |
| `LOCALID_SOOTOPOLIS_GROUDON` | `OBJ_EVENT_GFX_GROUDON_SIDE` | 28,44 | `MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_RIGHT` | `0x0` | `FLAG_HIDE_SOOTOPOLIS_CITY_GROUDON` |
| `LOCALID_SOOTOPOLIS_KYOGRE` | `OBJ_EVENT_GFX_KYOGRE_SIDE` | 34,44 | `MOVEMENT_TYPE_WALK_SLOWLY_IN_PLACE_LEFT` | `0x0` | `FLAG_HIDE_SOOTOPOLIS_CITY_KYOGRE` |
| `LOCALID_SOOTOPOLIS_RAYQUAZA` | `OBJ_EVENT_GFX_RAYQUAZA` | 31,41 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_SOOTOPOLIS_CITY_RAYQUAZA` |
| `LOCALID_SOOTOPOLIS_MANIAC` | `OBJ_EVENT_GFX_MANIAC` | 17,44 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_EventScript_Maniac` | `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS` |
| `LOCALID_SOOTOPOLIS_GIRL` | `OBJ_EVENT_GFX_GIRL_3` | 14,42 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_EventScript_Girl` | `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS` |
| `LOCALID_SOOTOPOLIS_BLACK_BELT` | `OBJ_EVENT_GFX_BLACK_BELT` | 17,40 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_EventScript_BlackBelt` | `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS` |
| `LOCALID_SOOTOPOLIS_BOY_2` | `OBJ_EVENT_GFX_BOY_2` | 19,37 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_Boy2` | `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS` |
| `LOCALID_SOOTOPOLIS_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 29,33 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_Maxie` | `FLAG_HIDE_SOOTOPOLIS_CITY_MAXIE` |
| `LOCALID_SOOTOPOLIS_ARCHIE` | `OBJ_EVENT_GFX_ARCHIE` | 31,33 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_Archie` | `FLAG_HIDE_SOOTOPOLIS_CITY_ARCHIE` |
| `LOCALID_SOOTOPOLIS_WALLACE` | `OBJ_EVENT_GFX_WALLACE` | 31,18 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_EventScript_Wallace` | `FLAG_HIDE_SOOTOPOLIS_CITY_WALLACE` |

## Warps (13)
- #0 (43,31) → `MAP_SOOTOPOLIS_CITY_POKEMON_CENTER_1F` warp #0
- #1 (17,29) → `MAP_SOOTOPOLIS_CITY_MART` warp #0
- #2 (31,32) → `MAP_SOOTOPOLIS_CITY_GYM_1F` warp #0
- #3 (31,16) → `MAP_CAVE_OF_ORIGIN_ENTRANCE` warp #0
- #4 (9,6) → `MAP_SOOTOPOLIS_CITY_HOUSE1` warp #0
- #5 (45,6) → `MAP_SOOTOPOLIS_CITY_HOUSE2` warp #0
- #6 (9,17) → `MAP_SOOTOPOLIS_CITY_HOUSE3` warp #0
- #7 (44,17) → `MAP_SOOTOPOLIS_CITY_HOUSE4` warp #0
- #8 (9,26) → `MAP_SOOTOPOLIS_CITY_HOUSE5` warp #0
- #9 (53,28) → `MAP_SOOTOPOLIS_CITY_HOUSE6` warp #0
- #10 (8,35) → `MAP_SOOTOPOLIS_CITY_HOUSE7` warp #0
- #11 (48,25) → `MAP_SOOTOPOLIS_CITY_LOTAD_AND_SEEDOT_HOUSE` warp #0
- #12 (51,36) → `MAP_SOOTOPOLIS_CITY_MYSTERY_EVENTS_HOUSE_1F` warp #0

## BG events / signs (6)
- (33,34) [sign] → `SootopolisCity_EventScript_GymSign`
- (19,29) [sign] → `Common_EventScript_ShowPokemartSign`
- (44,31) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (45,31) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (18,29) [sign] → `Common_EventScript_ShowPokemartSign`
- (41,37) [sign] → `SootopolisCity_EventScript_CitySign`

## Referenced flags (16)
- `FLAG_DAILY_SOOTOPOLIS_RECEIVED_BERRY`
- `FLAG_HIDE_MAP_NAME_POPUP`
- `FLAG_HIDE_MT_PYRE_SUMMIT_ARCHIE`
- `FLAG_HIDE_MT_PYRE_SUMMIT_MAXIE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_ARCHIE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_MAXIE`
- `FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN`
- `FLAG_LEGENDARIES_IN_SOOTOPOLIS`
- `FLAG_MET_ARCHIE_SOOTOPOLIS`
- `FLAG_MET_MAXIE_SOOTOPOLIS`
- `FLAG_RECEIVED_HM_WATERFALL`
- `FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE`
- `FLAG_STEVEN_GUIDES_TO_CAVE_OF_ORIGIN`
- `FLAG_SYS_GAME_CLEAR`
- `FLAG_SYS_WEATHER_CTRL`
- `FLAG_VISITED_SOOTOPOLIS_CITY`

## Referenced variables (10)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_FACING`
- `VAR_MT_PYRE_STATE`
- `VAR_RESULT`
- `VAR_SKY_PILLAR_STATE`
- `VAR_SOOTOPOLIS_CITY_STATE`
- `VAR_SOOTOPOLIS_WALLACE_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `SootopolisCity_Text_GiveYouThisBerryToo`
- `SootopolisCity_Text_LikeSeasonBornIn`
- `SootopolisCity_Text_NameIsKiriHaveOneOfThese`
- `SootopolisCity_Text_OhDoesntMatter`
- `SootopolisCity_Text_ThenILoveAutumn`
- `SootopolisCity_Text_WhatKindOfWishInYourName`

## Scripts (121)
### SootopolisCity_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, SootopolisCity_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, SootopolisCity_OnTransition
map_script MAP_SCRIPT_ON_RESUME, SootopolisCity_OnResume
map_script MAP_SCRIPT_ON_FRAME_TABLE, SootopolisCity_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, SootopolisCity_OnWarp
```
### SootopolisCity_OnLoad
```
call_if_unset FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE, SootopolisCity_EventScript_LockGymDoor
goto_if_unset FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, SootopolisCity_EventScript_LegendariesNotArrived
call_if_unset FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE, SootopolisCity_EventScript_LockHouseDoors
end
```
### SootopolisCity_EventScript_LegendariesNotArrived
```
end
```
### SootopolisCity_EventScript_LockHouseDoors
```
setmetatile 9, 6, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 9, 17, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 9, 26, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 44, 17, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 8, 35, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 53, 28, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 45, 6, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 48, 25, METATILE_Sootopolis_Door_Closed, TRUE
setmetatile 51, 36, METATILE_Sootopolis_Door_Closed, TRUE
return
```
### SootopolisCity_EventScript_LockGymDoor
```
setmetatile 31, 32, METATILE_Sootopolis_GymDoor_Closed, TRUE
return
```
### SootopolisCity_OnTransition
```
setflag FLAG_VISITED_SOOTOPOLIS_CITY
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_HideMapNamePopup
call_if_eq VAR_SKY_PILLAR_STATE, 1, SootopolisCity_EventScript_HideMapNamePopup
call SootopolisCity_EventScript_SetWeather
call SootopolisCity_EventScript_SetLayout
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_SetBattleSpectators
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_SetBattleSpectators
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 3, SootopolisCity_EventScript_SetBattleSpectators
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 4, SootopolisCity_EventScript_SetBattleSpectators
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_SetBattleSpectators
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_CheckSetEnterCaveOfOriginObjPos
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 3, SootopolisCity_EventScript_CheckSetEnterCaveOfOriginObjPos
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 4, SootopolisCity_EventScript_SetExitCaveOfOriginObjPos
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_SetOutsideGymObjPos
call_if_eq VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_SetExpertBlockCaveEntrance
end
```
### SootopolisCity_EventScript_HideMapNamePopup
```
setflag FLAG_HIDE_MAP_NAME_POPUP
return
```
### SootopolisCity_EventScript_SetBattleSpectators
```
setobjectxyperm LOCALID_KIRI, 13, 48
setobjectxyperm LOCALID_SOOTOPOLIS_BOY_1, 46, 32
setobjectxyperm LOCALID_SOOTOPOLIS_NINJA_BOY, 48, 41
setobjectxyperm LOCALID_SOOTOPOLIS_WOMAN_1, 45, 43
setobjectmovementtype LOCALID_KIRI, MOVEMENT_TYPE_FACE_UP
setobjectmovementtype LOCALID_SOOTOPOLIS_BOY_1, MOVEMENT_TYPE_FACE_LEFT
setobjectmovementtype LOCALID_SOOTOPOLIS_NINJA_BOY, MOVEMENT_TYPE_FACE_LEFT
setobjectmovementtype LOCALID_SOOTOPOLIS_WOMAN_1, MOVEMENT_TYPE_FACE_LEFT
return
```
### SootopolisCity_EventScript_SetLayout
```
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 0, SootopolisCity_EventScript_SetNormalLayout
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_SetNormalLayout
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_SetLegendariesLayout
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_SetLegendariesLayout
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 3, SootopolisCity_EventScript_SetLegendariesLayout
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 4, SootopolisCity_EventScript_SetLegendariesLayout
goto_if_le VAR_SKY_PILLAR_STATE, 1, SootopolisCity_EventScript_SetLegendariesLayout
return
```
### SootopolisCity_EventScript_SetNormalLayout
```
return
```
### SootopolisCity_EventScript_SetLegendariesLayout
```
setmaplayoutindex LAYOUT_SOOTOPOLIS_CITY_LEGENDS_BATTLE
return
```
### SootopolisCity_EventScript_SetWeather
```
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 0, SootopolisCity_EventScript_SetNormalWeather
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_SetNormalWeather
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_SetDownpour
goto_if_eq VAR_SKY_PILLAR_STATE, 1, SootopolisCity_EventScript_SetDownpour
goto_if_le VAR_SKY_PILLAR_STATE, 1, Common_EventScript_SetAbnormalWeather
return
```
### SootopolisCity_EventScript_SetNormalWeather
```
return
```
### SootopolisCity_EventScript_SetDownpour
```
setweather WEATHER_DOWNPOUR
return
```
### SootopolisCity_EventScript_CheckSetEnterCaveOfOriginObjPos
```
goto_if_set FLAG_STEVEN_GUIDES_TO_CAVE_OF_ORIGIN, SootopolisCity_EventScript_SetEnterCaveOfOriginObjPos
return
```
### SootopolisCity_EventScript_SetEnterCaveOfOriginObjPos
```
setobjectxyperm LOCALID_SOOTOPOLIS_EXPERT, 30, 18
setobjectxyperm LOCALID_SOOTOPOLIS_STEVEN, 32, 18
return
```
### SootopolisCity_EventScript_SetExitCaveOfOriginObjPos
```
setobjectxyperm LOCALID_SOOTOPOLIS_EXPERT, 30, 18
setobjectxyperm LOCALID_SOOTOPOLIS_WALLACE, 31, 18
setobjectxyperm LOCALID_SOOTOPOLIS_STEVEN, 32, 18
end
```
### SootopolisCity_EventScript_SetOutsideGymObjPos
```
setobjectxyperm LOCALID_SOOTOPOLIS_EXPERT, 31, 18
setobjectxyperm LOCALID_SOOTOPOLIS_STEVEN, 29, 33
setobjectxyperm LOCALID_SOOTOPOLIS_MAXIE, 33, 35
setobjectxyperm LOCALID_SOOTOPOLIS_ARCHIE, 34, 35
call_if_eq VAR_SOOTOPOLIS_WALLACE_STATE, 0, SootopolisCity_EventScript_SetWallaceMiddle
call_if_eq VAR_SOOTOPOLIS_WALLACE_STATE, 1, SootopolisCity_EventScript_SetWallaceRight
call_if_eq VAR_SOOTOPOLIS_WALLACE_STATE, 2, SootopolisCity_EventScript_SetWallaceLeft
return
```
### SootopolisCity_EventScript_SetWallaceMiddle
```
setobjectxyperm LOCALID_SOOTOPOLIS_WALLACE, 31, 33
setobjectmovementtype LOCALID_SOOTOPOLIS_WALLACE, MOVEMENT_TYPE_FACE_DOWN
return
```
### SootopolisCity_EventScript_SetWallaceRight
```
setobjectxyperm LOCALID_SOOTOPOLIS_WALLACE, 32, 33
setobjectmovementtype LOCALID_SOOTOPOLIS_WALLACE, MOVEMENT_TYPE_FACE_DOWN
return
```
### SootopolisCity_EventScript_SetWallaceLeft
```
setobjectxyperm LOCALID_SOOTOPOLIS_WALLACE, 30, 33
setobjectmovementtype LOCALID_SOOTOPOLIS_WALLACE, MOVEMENT_TYPE_FACE_DOWN
return
```
### SootopolisCity_EventScript_SetExpertBlockCaveEntrance
```
setobjectxyperm LOCALID_SOOTOPOLIS_EXPERT, 31, 18
return
```
### SootopolisCity_OnWarp
```
map_script_2 VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_PlayerFaceLegendaries
```
### SootopolisCity_EventScript_PlayerFaceLegendaries
```
call_if_eq VAR_SKY_PILLAR_STATE, 1, SootopolisCity_EventScript_PlayerFaceLegendaries1
call_if_eq VAR_SKY_PILLAR_STATE, 2, SootopolisCity_EventScript_PlayerFaceLegendaries2
end
```
### SootopolisCity_EventScript_PlayerFaceLegendaries1
```
turnobject LOCALID_PLAYER, DIR_NORTH
return
```
### SootopolisCity_EventScript_PlayerFaceLegendaries2
```
turnobject LOCALID_PLAYER, DIR_NORTH
setvar VAR_SKY_PILLAR_STATE, 3
return
```
### SootopolisCity_OnResume
```
setdivewarp MAP_UNDERWATER_SOOTOPOLIS_CITY, 9, 6
end
```
### SootopolisCity_OnFrame
```
map_script_2 VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_StartLegendariesScene
map_script_2 VAR_SKY_PILLAR_STATE, 1, SootopolisCity_EventScript_StartRayquazaScene
```
### SootopolisCity_EventScript_StartLegendariesScene
```
lockall
special StorePlayerCoordsInVars
goto_if_ne VAR_0x8004, 43, SootopolisCity_EventScript_LegendariesSceneFromDive
goto_if_ne VAR_0x8005, 32, SootopolisCity_EventScript_LegendariesSceneFromDive
goto SootopolisCity_EventScript_LegendariesSceneFromPokeCenter
end
```
### SootopolisCity_EventScript_LegendariesSceneFromPokeCenter
```
delay 60
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanToActionFromPokeCenter
waitmovement 0
special RemoveCameraObject
delay 60
fadescreenspeed FADE_TO_BLACK, 8
setweather WEATHER_ABNORMAL
doweather
setvar VAR_0x8004, FALSE @ Just do Groudon/Kyogre fight scene
special Script_DoRayquazaScene
applymovement LOCALID_SOOTOPOLIS_KYOGRE, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_SOOTOPOLIS_GROUDON, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 60
waitse
playmoncry SPECIES_KYOGRE, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreAttack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonDefend
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
waitse
playmoncry SPECIES_GROUDON, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreDefend
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonAttack
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
waitse
playmoncry SPECIES_KYOGRE, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreAttack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonDefend
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
special SpawnCameraObject
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreIdle
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonIdle
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanBackToPokeCenter
waitmovement 0
special RemoveCameraObject
setvar VAR_SOOTOPOLIS_CITY_STATE, 2
clearflag FLAG_HIDE_MAP_NAME_POPUP
releaseall
end
```
### SootopolisCity_Movement_PanToActionFromPokeCenter
```
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
walk_slow_diag_southwest
step_end
```
### SootopolisCity_Movement_PanBackToPokeCenter
```
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
step_end
```
### SootopolisCity_EventScript_LegendariesSceneFromDive
```
delay 60
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanToActionFromDive
waitmovement 0
special RemoveCameraObject
delay 60
fadescreenspeed FADE_TO_BLACK, 8
setweather WEATHER_ABNORMAL
doweather
setvar VAR_0x8004, FALSE @ Just do Groudon/Kyogre fight scene
special Script_DoRayquazaScene
applymovement LOCALID_SOOTOPOLIS_KYOGRE, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_SOOTOPOLIS_GROUDON, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 60
waitse
playmoncry SPECIES_KYOGRE, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreAttack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonDefend
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
waitse
playmoncry SPECIES_GROUDON, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreDefend
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonAttack
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
waitse
playmoncry SPECIES_KYOGRE, CRY_MODE_ENCOUNTER
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreAttack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonDefend
waitmovement 0
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreMoveBack
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonMoveBack
waitmovement 0
special SpawnCameraObject
applymovement LOCALID_SOOTOPOLIS_KYOGRE, SootopolisCity_Movement_KyogreIdle
applymovement LOCALID_SOOTOPOLIS_GROUDON, SootopolisCity_Movement_GroudonIdle
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanBackToDive
waitmovement 0
special RemoveCameraObject
setvar VAR_SOOTOPOLIS_CITY_STATE, 2
clearflag FLAG_HIDE_MAP_NAME_POPUP
releaseall
end
```
### SootopolisCity_Movement_PanToActionFromDive
```
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_PanBackToDive
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_slow_diag_southwest
walk_slow_diag_southwest
step_end
```
### SootopolisCity_Movement_KyogreAttack
```
walk_in_place_slow_left
walk_in_place_slow_left
walk_in_place_slow_left
delay_16
delay_16
delay_16
init_affine_anim
walk_left_affine
clear_affine_anim
step_end
```
### SootopolisCity_Movement_KyogreDefend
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
init_affine_anim
walk_left_affine
clear_affine_anim
step_end
```
### SootopolisCity_Movement_KyogreMoveBack
```
lock_facing_direction
walk_right
delay_16
delay_16
delay_16
unlock_facing_direction
step_end
```
### SootopolisCity_Movement_KyogreIdle
```
walk_in_place_slow_left
walk_in_place_slow_left
walk_in_place_slow_left
walk_in_place_slow_left
walk_in_place_slow_left
walk_in_place_slow_left
step_end
```
### SootopolisCity_Movement_GroudonAttack
```
walk_in_place_slow_right
walk_in_place_slow_right
walk_in_place_slow_right
delay_16
delay_16
delay_16
walk_fast_right
step_end
```
### SootopolisCity_Movement_GroudonDefend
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
walk_fast_right
step_end
```
### SootopolisCity_Movement_GroudonMoveBack
```
lock_facing_direction
walk_left
delay_16
delay_16
delay_16
unlock_facing_direction
step_end
```
### SootopolisCity_Movement_GroudonIdle
```
walk_in_place_slow_right
walk_in_place_slow_right
walk_in_place_slow_right
walk_in_place_slow_right
walk_in_place_slow_right
walk_in_place_slow_right
step_end
```
### SootopolisCity_EventScript_StartRayquazaScene
```
lockall
special StorePlayerCoordsInVars
goto_if_ne VAR_0x8004, 43, SootopolisCity_EventScript_RayquazaSceneFromDive
goto_if_ne VAR_0x8005, 32, SootopolisCity_EventScript_RayquazaSceneFromDive
goto SootopolisCity_EventScript_RayquazaSceneFromPokeCenter
end
```
### SootopolisCity_EventScript_RayquazaSceneFromPokeCenter
```
delay 60
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanToActionFromPokeCenter
waitmovement 0
special RemoveCameraObject
delay 60
fadescreenspeed FADE_TO_BLACK, 8
call SootopolisCity_EventScript_SetRoughWater
removeobject LOCALID_SOOTOPOLIS_GROUDON
removeobject LOCALID_SOOTOPOLIS_KYOGRE
addobject LOCALID_SOOTOPOLIS_RAYQUAZA
setvar VAR_0x8004, TRUE
special Script_DoRayquazaScene
playse SE_THUNDER
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanUp
waitmovement 0
waitse
playmoncry SPECIES_RAYQUAZA, CRY_MODE_ENCOUNTER
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 3  @ shake delay
special ShakeCamera
waitstate
waitse
playmoncry SPECIES_RAYQUAZA, CRY_MODE_ENCOUNTER
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 2  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
waitmoncry
setweather WEATHER_NONE
doweather
applymovement LOCALID_SOOTOPOLIS_RAYQUAZA, SootopolisCity_Movement_RayquazaFlyOff
waitmovement 0
removeobject LOCALID_SOOTOPOLIS_RAYQUAZA
special WaitWeather
clearflag FLAG_SYS_WEATHER_CTRL
setvar VAR_SKY_PILLAR_STATE, 3
clearflag FLAG_LEGENDARIES_IN_SOOTOPOLIS
fadenewbgm MUS_SOOTOPOLIS
delay 120
clearflag FLAG_HIDE_MAP_NAME_POPUP
warpwhitefade MAP_SOOTOPOLIS_CITY, 43, 32
waitstate
end
```
### SootopolisCity_EventScript_RayquazaSceneFromDive
```
delay 60
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanToActionFromDive
waitmovement 0
special RemoveCameraObject
delay 60
fadescreenspeed FADE_TO_BLACK, 8
call SootopolisCity_EventScript_SetRoughWater
removeobject LOCALID_SOOTOPOLIS_GROUDON
removeobject LOCALID_SOOTOPOLIS_KYOGRE
addobject LOCALID_SOOTOPOLIS_RAYQUAZA
setvar VAR_0x8004, TRUE
special Script_DoRayquazaScene
special SpawnCameraObject
applymovement LOCALID_CAMERA, SootopolisCity_Movement_PanUp
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerApproachLegendaries
waitmovement 0
waitse
playmoncry SPECIES_RAYQUAZA, CRY_MODE_ENCOUNTER
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 3  @ shake delay
special ShakeCamera
waitstate
waitse
playmoncry SPECIES_RAYQUAZA, CRY_MODE_ENCOUNTER
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 2  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
waitmoncry
setweather WEATHER_NONE
doweather
applymovement LOCALID_SOOTOPOLIS_RAYQUAZA, SootopolisCity_Movement_RayquazaFlyOff
waitmovement 0
removeobject LOCALID_SOOTOPOLIS_RAYQUAZA
special WaitWeather
clearflag FLAG_SYS_WEATHER_CTRL
setvar VAR_SKY_PILLAR_STATE, 2
clearflag FLAG_LEGENDARIES_IN_SOOTOPOLIS
fadenewbgm MUS_SURF
delay 120
clearflag FLAG_HIDE_MAP_NAME_POPUP
warpwhitefade MAP_SOOTOPOLIS_CITY, 29, 53
waitstate
end
```
### SootopolisCity_EventScript_SetRoughWater
```
setmetatile 27, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 28, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 29, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 30, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 27, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 28, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 29, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 30, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 27, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 28, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 29, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 30, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 32, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 33, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 34, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 35, 43, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 32, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 33, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 34, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 35, 44, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 32, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 33, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 34, 45, METATILE_Sootopolis_RoughWater, FALSE
setmetatile 35, 45, METATILE_Sootopolis_RoughWater, FALSE
return
```
### SootopolisCity_Movement_RayquazaFlyOff
```
walk_fast_up
walk_faster_up
walk_faster_up
walk_faster_up
walk_faster_up
walk_faster_up
walk_faster_up
step_end
```
### SootopolisCity_Movement_PanUp
```
walk_up
walk_up
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_PlayerApproachLegendaries
```
walk_up
walk_up
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_PlayerApproachLegendariesDown
```
walk_down
walk_down
walk_down
walk_down
step_end
```
### SootopolisCity_Movement_UnusedPanUp
```
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_slow_diag_northeast
walk_right
walk_right
walk_right
walk_right
step_end
```
### SootopolisCity_Movement_UnusedPanBack
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_slow_diag_southwest
walk_slow_diag_southwest
step_end
```
### SootopolisCity_EventScript_CaveOfOriginExpert
```
lock
faceplayer
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_ExpertPostLegendaries
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_ExpertLegendaries
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_ExpertLeadToCave
msgbox SootopolisCity_Text_CaveOfOriginPleaseLeave, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_ExpertLeadToCave
```
msgbox SootopolisCity_Text_LeadSuperiorTrainerToCave, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_ExpertPostLegendaries
```
msgbox SootopolisCity_Text_CaveOfOriginSleepsToo, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_ExpertLegendaries
```
msgbox SootopolisCity_Text_AwakenedPokemonClash, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Kiri
```
lock
faceplayer
goto_if_le VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_KiriGiveBerry
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_KiriGiveBerry
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_KiriRayquaza
msgbox SootopolisCity_Text_BigPokemonFighting, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_KIRI, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SootopolisCity_EventScript_KiriRayquaza
```
msgbox SootopolisCity_Text_PrettyMonCameFromSky, MSGBOX_DEFAULT
closemessage
release
end
```
### SootopolisCity_EventScript_KiriGiveBerry
```
dotimebasedevents
special GetPlayerBigGuyGirlString
goto_if_set FLAG_DAILY_SOOTOPOLIS_RECEIVED_BERRY, SootopolisCity_EventScript_KiriReceivedBerry
msgbox SootopolisCity_Text_NameIsKiriHaveOneOfThese, MSGBOX_DEFAULT
random NUM_KIRI_BERRIES
addvar VAR_RESULT, NUM_KIRI_BERRIES_SKIPPED
addvar VAR_RESULT, FIRST_BERRY_INDEX
giveitem VAR_RESULT
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_DAILY_SOOTOPOLIS_RECEIVED_BERRY
msgbox SootopolisCity_Text_GiveYouThisBerryToo, MSGBOX_DEFAULT
random 2
goto_if_eq VAR_RESULT, 0, SootopolisCity_EventScript_GiveFigyBerry
goto_if_eq VAR_RESULT, 1, SootopolisCity_EventScript_GiveIapapaBerry
end
```
### SootopolisCity_EventScript_GiveFigyBerry
```
giveitem ITEM_FIGY_BERRY
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox SootopolisCity_Text_WhatKindOfWishInYourName, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_GiveIapapaBerry
```
giveitem ITEM_IAPAPA_BERRY
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox SootopolisCity_Text_WhatKindOfWishInYourName, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_KiriReceivedBerry
```
msgbox SootopolisCity_Text_LikeSeasonBornIn, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SootopolisCity_EventScript_KiriLikeSeasonBornIn
msgbox SootopolisCity_Text_OhDoesntMatter, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_KiriLikeSeasonBornIn
```
msgbox SootopolisCity_Text_ThenILoveAutumn, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Woman2
```
lockall
applymovement LOCALID_SOOTOPOLIS_WOMAN_2, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_Woman2Rayquaza
msgbox SootopolisCity_Text_WeatherWentWild, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_WOMAN_2, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SootopolisCity_EventScript_Woman2Rayquaza
```
msgbox SootopolisCity_Text_YouBroughtFlyingMon, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_Man
```
lock
faceplayer
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_ManPostLegendaries
msgbox SootopolisCity_Text_NoOrdinaryTourist, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_ManPostLegendaries
```
msgbox SootopolisCity_Text_CityRegainedCalm, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Woman1
```
lock
faceplayer
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_Woman1PostLegendaries
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_Woman1Rayquaza
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_Woman1Legendaries
msgbox SootopolisCity_Text_SootopolisSkyBeautiful, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Woman1Legendaries
```
msgbox SootopolisCity_Text_GiganticPokemonFight, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_WOMAN_1, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SootopolisCity_EventScript_Woman1PostLegendaries
```
msgbox SootopolisCity_Text_NightSkyFavoriteScenery, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Woman1Rayquaza
```
msgbox SootopolisCity_Text_FearedWorstWhenPokemonFlewDown, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_NinjaBoy
```
lockall
applymovement LOCALID_SOOTOPOLIS_NINJA_BOY, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_NinjaBoyRayquaza
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_NinjaBoyNormal
goto_if_le VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_NinjaBoyNormal
msgbox SootopolisCity_Text_ThisIsWicked, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_NINJA_BOY, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SootopolisCity_EventScript_NinjaBoyNormal
```
msgbox SootopolisCity_Text_WonderWhatWorldIsLike, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_NinjaBoyRayquaza
```
msgbox SootopolisCity_Text_ThatWasWicked, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Boy1
```
lockall
applymovement LOCALID_SOOTOPOLIS_BOY_1, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_Boy1Rayquaza
goto_if_set FLAG_SYS_GAME_CLEAR, SootopolisCity_EventScript_Boy1GameClear
goto_if_ge VAR_SOOTOPOLIS_CITY_STATE, 6, SootopolisCity_EventScript_Boy1Normal
goto_if_le VAR_SOOTOPOLIS_CITY_STATE, 1, SootopolisCity_EventScript_Boy1Normal
msgbox SootopolisCity_Text_GiantPokemonSuddenlyAppeared, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_BOY_1, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SootopolisCity_EventScript_Boy1Rayquaza
```
msgbox SootopolisCity_Text_WhatIsThatGreenPokemon, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Boy1GameClear
```
msgbox SootopolisCity_Text_WhereDidLegendariesGo, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_Boy1Normal
```
msgbox SootopolisCity_Text_PhysicallyFitLivingHere, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_GymSign
```
msgbox SootopolisCity_Text_GymSign, MSGBOX_SIGN
end
```
### SootopolisCity_EventScript_CitySign
```
msgbox SootopolisCity_Text_CitySign, MSGBOX_SIGN
end
```
### EventScript_ClosedSootopolisDoor
```
msgbox SootopolisCity_Text_DoorIsClosed, MSGBOX_SIGN
end
```
### SootopolisCity_EventScript_Steven
```
lockall
applymovement LOCALID_SOOTOPOLIS_STEVEN, Common_Movement_FacePlayer
waitmovement 0
call_if_unset FLAG_STEVEN_GUIDES_TO_CAVE_OF_ORIGIN, SootopolisCity_EventScript_StevenLeadPlayerCaveOfOrigin
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 2, SootopolisCity_EventScript_StevenHelpWallace
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 3, SootopolisCity_EventScript_StevenHelpedWallace
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 4, SootopolisCity_EventScript_StevenHelpedWallace
goto_if_set FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE, SootopolisCity_EventScript_StevenMaxieArchieLeft
msgbox SootopolisCity_Text_SoThatsRayquaza, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_StevenHelpWallace
```
msgbox SootopolisCity_Text_KnowWhatsNeededToHelpHim, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_StevenMaxieArchieLeft
```
msgbox SootopolisCity_Text_MaxieArchieLeft, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_StevenHelpedWallace
```
msgbox SootopolisCity_Text_NeverBeenToSkyPillar, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_StevenLeadPlayerCaveOfOrigin
```
msgbox SootopolisCity_Text_InvolvedWithCrisisComeWithMe, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FACING, DIR_WEST, SootopolisCity_EventScript_StartWalkToCaveOfOriginWest
call_if_eq VAR_FACING, DIR_NORTH, SootopolisCity_EventScript_StartWalkToCaveOfOriginNorth
msgbox SootopolisCity_Text_DoesThisMakeYourFearPokemon, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_STEVEN, SootopolisCity_Movement_StevenWalkToCaveOfOrigin
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerWalkToCaveOfOrigin
waitmovement 0
delay 120
applymovement LOCALID_SOOTOPOLIS_EXPERT, SootopolisCity_Movement_ExpertMoveAside
waitmovement 0
applymovement LOCALID_SOOTOPOLIS_STEVEN, SootopolisCity_Movement_StevenArriveCaveEntrance
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerArriveCaveEntrance
waitmovement 0
msgbox SootopolisCity_Text_HereWereAreHelpWallace, MSGBOX_DEFAULT
closemessage
setflag FLAG_STEVEN_GUIDES_TO_CAVE_OF_ORIGIN
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerEnterCaveOfOrigin
waitmovement 0
warp MAP_CAVE_OF_ORIGIN_ENTRANCE, 9, 20
waitstate
end
```
### SootopolisCity_EventScript_StartWalkToCaveOfOriginWest
```
applymovement LOCALID_SOOTOPOLIS_STEVEN, SootopolisCity_Movement_StevenStartWalkToCaveOfOrigin
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerStartWalkToCaveOfOriginWest
waitmovement 0
return
```
### SootopolisCity_EventScript_StartWalkToCaveOfOriginNorth
```
applymovement LOCALID_SOOTOPOLIS_STEVEN, SootopolisCity_Movement_StevenStartWalkToCaveOfOrigin
applymovement LOCALID_PLAYER, SootopolisCity_Movement_PlayerStartWalkToCaveOfOriginNorth
waitmovement 0
return
```
### SootopolisCity_Movement_StevenStartWalkToCaveOfOrigin
```
walk_up
walk_up
walk_up
walk_right
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_in_place_faster_down
step_end
```
### SootopolisCity_Movement_PlayerStartWalkToCaveOfOriginWest
```
walk_left
walk_up
walk_up
walk_up
walk_right
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_PlayerStartWalkToCaveOfOriginNorth
```
walk_up
walk_up
walk_up
walk_up
walk_right
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_StevenWalkToCaveOfOrigin
```
walk_up
walk_up
walk_right
walk_right
walk_right
walk_right
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_up
walk_right
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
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
walk_left
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
delay_4
walk_in_place_faster_left
delay_16
delay_16
walk_right
walk_up
walk_up
step_end
```
### SootopolisCity_Movement_PlayerWalkToCaveOfOrigin
```
walk_up
walk_up
walk_up
walk_right
walk_right
walk_right
walk_right
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_up
walk_right
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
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
walk_left
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
step_end
```
### SootopolisCity_Movement_ExpertMoveAside
```
walk_slow_left
walk_in_place_faster_right
step_end
```
### SootopolisCity_Movement_StevenArriveCaveEntrance
```
walk_down
walk_down
walk_left
delay_8
walk_right
walk_up
walk_up
walk_up
walk_right
walk_in_place_faster_left
step_end
```
### SootopolisCity_Movement_PlayerArriveCaveEntrance
```
delay_16
delay_16
delay_16
delay_8
walk_right
walk_right
walk_up
walk_up
walk_up
walk_in_place_faster_right
step_end
```
### SootopolisCity_Movement_PlayerEnterCaveOfOrigin
```
walk_up
walk_up
step_end
```
### SootopolisCity_EventScript_Boy2
```
lockall
applymovement LOCALID_SOOTOPOLIS_BOY_2, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_Boy2Rayquaza
msgbox SootopolisCity_Text_TwoPokemonArentAngry, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_BOY_2, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SootopolisCity_EventScript_Boy2Rayquaza
```
msgbox SootopolisCity_Text_FlyingMonStoppedRampage, MSGBOX_DEFAULT
closemessage
releaseall
end
```
### SootopolisCity_EventScript_BlackBelt
```
lockall
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_BlackBeltRayquaza
msgbox SootopolisCity_Text_GoRedAndBlueMon, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_BLACK_BELT, Common_Movement_FacePlayer
waitmovement 0
msgbox SootopolisCity_Text_DoYouKnowMonNames, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_BLACK_BELT, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SootopolisCity_EventScript_BlackBeltRayquaza
```
applymovement LOCALID_SOOTOPOLIS_BLACK_BELT, Common_Movement_FacePlayer
waitmovement 0
msgbox SootopolisCity_Text_GreenOneSettlesThings, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_Girl
```
lockall
applymovement LOCALID_SOOTOPOLIS_GIRL, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_GirlRayquaza
msgbox SootopolisCity_Text_SootopolisWillBeWrecked, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_GIRL, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SootopolisCity_EventScript_GirlRayquaza
```
msgbox SootopolisCity_Text_SootopolisDidntGetWrecked, MSGBOX_DEFAULT
closemessage
releaseall
end
```
### SootopolisCity_EventScript_Maniac
```
lockall
applymovement LOCALID_SOOTOPOLIS_MANIAC, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_ManiacRayquaza
msgbox SootopolisCity_Text_SeeingLegendWithOwnEyes, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SOOTOPOLIS_MANIAC, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SootopolisCity_EventScript_ManiacRayquaza
```
msgbox SootopolisCity_Text_SawLegendWithOwnEyes, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_EventScript_Wallace
```
lock
faceplayer
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 4, SootopolisCity_EventScript_GoToSkyPillar
goto_if_set FLAG_RECEIVED_HM_WATERFALL, SootopolisCity_EventScript_GoToGym
goto_if_set FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE, SootopolisCity_EventScript_GiveWaterfall
msgbox SootopolisCity_Text_AquaMagmaDidntMeanHarm, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_GiveWaterfall
```
msgbox SootopolisCity_Text_ThankYouForHelpAcceptThis, MSGBOX_DEFAULT
giveitem ITEM_HM_WATERFALL
setflag FLAG_RECEIVED_HM_WATERFALL
msgbox SootopolisCity_Text_ExplainWaterfallGoToGym, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FACING, DIR_NORTH, SootopolisCity_EventScript_WallaceMoveFromGym
call_if_eq VAR_FACING, DIR_EAST, SootopolisCity_EventScript_WallaceMoveFromGym
call_if_eq VAR_FACING, DIR_WEST, SootopolisCity_EventScript_WallaceMoveFromGymWest
release
end
```
### SootopolisCity_EventScript_WallaceMoveFromGym
```
applymovement LOCALID_SOOTOPOLIS_WALLACE, SootopolisCity_Movement_WallaceMoveFromGym
waitmovement 0
copyobjectxytoperm LOCALID_SOOTOPOLIS_WALLACE
setvar VAR_SOOTOPOLIS_WALLACE_STATE, 1
return
```
### SootopolisCity_EventScript_WallaceMoveFromGymWest
```
applymovement LOCALID_SOOTOPOLIS_WALLACE, SootopolisCity_Movement_WallaceMoveFromGymWest
waitmovement 0
copyobjectxytoperm LOCALID_SOOTOPOLIS_WALLACE
setvar VAR_SOOTOPOLIS_WALLACE_STATE, 2
return
```
### SootopolisCity_EventScript_GoToSkyPillar
```
msgbox SootopolisCity_Text_HaventYouScaledSkyPillar, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_EventScript_GoToGym
```
msgbox SootopolisCity_Text_DazzledByMentor, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Movement_WallaceMoveFromGym
```
walk_right
walk_in_place_faster_down
step_end
```
### SootopolisCity_Movement_WallaceMoveFromGymWest
```
walk_left
walk_in_place_faster_down
step_end
```
### SootopolisCity_EventScript_Maxie
```
lockall
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_MaxieRayquaza
msgbox SootopolisCity_Text_GroudonPleaseStop, MSGBOX_DEFAULT
closemessage
releaseall
end
```
### SootopolisCity_EventScript_MaxieRayquaza
```
msgbox SootopolisCity_Text_AfterAllOurScheming, MSGBOX_DEFAULT
setflag FLAG_MET_MAXIE_SOOTOPOLIS
goto_if_set FLAG_MET_ARCHIE_SOOTOPOLIS, SootopolisCity_EventScript_MaxieArchieLeave
releaseall
end
```
### SootopolisCity_EventScript_Archie
```
lockall
goto_if_eq VAR_SOOTOPOLIS_CITY_STATE, 5, SootopolisCity_EventScript_ArchieRayquaza
msgbox SootopolisCity_Text_KyogreCalmDown, MSGBOX_DEFAULT
closemessage
releaseall
end
```
### SootopolisCity_EventScript_ArchieRayquaza
```
msgbox SootopolisCity_Text_TryingMeaninglessToPokemon, MSGBOX_DEFAULT
setflag FLAG_MET_ARCHIE_SOOTOPOLIS
goto_if_set FLAG_MET_MAXIE_SOOTOPOLIS, SootopolisCity_EventScript_MaxieArchieLeave
releaseall
end
```
### SootopolisCity_EventScript_MaxieArchieLeave
```
setflag FLAG_HIDE_SOOTOPOLIS_CITY_MAXIE
setflag FLAG_HIDE_SOOTOPOLIS_CITY_ARCHIE
setflag FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE
clearflag FLAG_HIDE_MT_PYRE_SUMMIT_MAXIE
clearflag FLAG_HIDE_MT_PYRE_SUMMIT_ARCHIE
setvar VAR_MT_PYRE_STATE, 2
warpsilent MAP_SOOTOPOLIS_CITY, 31, 34
waitstate
releaseall
end
```
### SootopolisCity_Movement_Levitate
```
levitate
step_end
```
### SootopolisCity_Movement_DestroyTask
```
destroy_extra_task
step_end
```

## Texts (49)
### SootopolisCity_Text_GymSign
```
SOOTOPOLIS CITY POKéMON GYM\nLEADER: JUAN\p“The GYM LEADER with the beauty\nof pure water!”$
```
### SootopolisCity_Text_CitySign
```
SOOTOPOLIS CITY\p“The mystical city where history\nslumbers.”$
```
### SootopolisCity_Text_DoorIsClosed
```
The door is closed.$
```
### SootopolisCity_Text_PhysicallyFitLivingHere
```
Diving in the sea. Climbing up and\ndown stairs all the time…\pIf you live in this town, you end up\ngetting physically fit.$
```
### SootopolisCity_Text_GiantPokemonSuddenlyAppeared
```
These giant POKéMON suddenly appeared\nin the middle of the city!\pAnd, I've never seen them before!\pWhy are they smashing into each\nother like that?\pWhy can't they be friends, those\nPOKéMON?$
```
### SootopolisCity_Text_WhatIsThatGreenPokemon
```
What? What? What?\nWhat is that green POKéMON?!$
```
### SootopolisCity_Text_WhereDidLegendariesGo
```
GROUDON and KYOGRE…\nWhere did they go?\pWill they cause droughts or downpours\nsomewhere else?$
```
### SootopolisCity_Text_TwoPokemonArentAngry
```
I just get this sense somehow that\nthe two POKéMON aren't angry.\pI think… They probably can't control\ntheir own power…$
```
### SootopolisCity_Text_FlyingMonStoppedRampage
```
That flying POKéMON came down from\nthe sky and stopped the rampaging\lPOKéMON…$
```
### SootopolisCity_Text_WonderWhatWorldIsLike
```
I… I've never been out of this city.\pI wonder what the world is like on\nthe other side of this round sky?$
```
### SootopolisCity_Text_ThisIsWicked
```
Wow!\nThis is wicked!$
```
### SootopolisCity_Text_ThatWasWicked
```
Wow!\nThat was wicked!$
```
### SootopolisCity_Text_GoRedAndBlueMon
```
Go for it, red POKéMON!\nDon't back off, blue POKéMON!$
```
### SootopolisCity_Text_DoYouKnowMonNames
```
… … … … … …\pHi, do you know the names of those\nPOKéMON fighting over there?$
```
### SootopolisCity_Text_GreenOneSettlesThings
```
I was wondering which one would win,\nthe red one or the blue one, but, oh no,\lit's the green one that settles things!\pTalk about a huge turn of events!$
```
### SootopolisCity_Text_SeeingLegendWithOwnEyes
```
There's an ancient legend that claims\nthe land and sea were shaped by\la colossal battle between POKéMON.\pWell, I'm seeing that happen with\nmy very own eyes!\pWhoa! I never expected to be\nwitness to something this huge!$
```
### SootopolisCity_Text_SawLegendWithOwnEyes
```
There's an ancient legend that claims\nthe land and sea were shaped by\la colossal battle between POKéMON.\pWell, I saw that happen with\nmy very own eyes!\pWhoa! I never expected to be\nwitness to something this huge!$
```
### SootopolisCity_Text_BigPokemonFighting
```
A big POKéMON is fighting with\nanother big POKéMON!\pPlease, someone make them stop!$
```
### SootopolisCity_Text_PrettyMonCameFromSky
```
A pretty POKéMON came down from\nthe sky…$
```
### SootopolisCity_Text_SootopolisWillBeWrecked
```
Oh, no!\nSOOTOPOLIS CITY will get wrecked!$
```
### SootopolisCity_Text_SootopolisDidntGetWrecked
```
SOOTOPOLIS CITY didn't get wrecked!$
```
### SootopolisCity_Text_NoOrdinaryTourist
```
Hm!\nYou've come all the way to SOOTOPOLIS?\lYou're no ordinary tourist.\pBut I suppose that doesn't make you\nan extraordinary tourist, either.$
```
### SootopolisCity_Text_CityRegainedCalm
```
The city has regained its calm…$
```
### SootopolisCity_Text_CaveOfOriginPleaseLeave
```
Who might you be?\pThis is the CAVE OF ORIGIN.\pThe spirits of POKéMON, becalmed at\nMT. PYRE, are said to be revived here.\pPlease leave.$
```
### SootopolisCity_Text_LeadSuperiorTrainerToCave
```
A person with a strong will and\nsuperior talent…\pA TRAINER who has knowledge and\nexperience of many kinds of POKéMON…\pIf such a person were to appear, I was\ninstructed by WALLACE to lead that\lTRAINER to this CAVE.$
```
### SootopolisCity_Text_AwakenedPokemonClash
```
Oh, my…\pThe clash between the two awakened\nPOKéMON was quelled by the awakening\lof a third POKéMON…$
```
### SootopolisCity_Text_CaveOfOriginSleepsToo
```
This is the CAVE OF ORIGIN…\pWith the passing of the crisis,\nthe cave, too, shall sleep…$
```
### SootopolisCity_Text_SootopolisSkyBeautiful
```
SOOTOPOLIS sprang up as a town in\nthe crater of a volcano.\pIf you look up at the sky, the lip of\nthe crater is also visible.\lSo, all you see is the sky in a circle.\pBut that's what makes the sky above\nSOOTOPOLIS the most beautiful.$
```
### SootopolisCity_Text_GiganticPokemonFight
```
When two POKéMON that gigantic\nare fighting that savagely, there's\lnot much that we can do.$
```
### SootopolisCity_Text_FearedWorstWhenPokemonFlewDown
```
When that third POKéMON flew down,\nI feared the worst.$
```
### SootopolisCity_Text_NightSkyFavoriteScenery
```
A circle of a night sky framed by\nthe crater of a volcano…\pAnd in that ring, stars flicker and\nblink as if they were alive…\lIt's my favorite scenery.$
```
### SootopolisCity_Text_WeatherWentWild
```
The weather was clear this morning,\nbut…\pAll of a sudden, dark clouds brewed up,\nrain started falling in sheets, and\lthere was thunder and lightning, too.\pThe weather just went completely\nwild!\pIs all of this because of those\nPOKéMON?$
```
### SootopolisCity_Text_YouBroughtFlyingMon
```
Oh?\pIt was you who brought that flying\nPOKéMON here?\pWell, aren't you amazing!$
```
### SootopolisCity_Text_GroudonPleaseStop
```
MAXIE: G… GROUDON…\nPlease! Stop what you're doing!\pI know the extent of your power now!\pIf you keep going, all HOENN, not just\nSOOTOPOLIS, will be utterly ruined!$
```
### SootopolisCity_Text_AfterAllOurScheming
```
MAXIE: So the super-ancient POKéMON\nweren't only GROUDON and KYOGRE…\pAfter all our fruitless scheming and\nfrantic efforts, that one POKéMON's\lsimple action puts everything right\lagain as if nothing had happened…\pFu…\nFuhahaha…$
```
### SootopolisCity_Text_KyogreCalmDown
```
ARCHIE: KYOGRE! What's wrong?!\nLook over here! It's the RED ORB!\lCalm down! KYOGRE!\p… … … … … …\n… … … … … …\pIt's no good!\nIt's not responding at all!$
```
### SootopolisCity_Text_TryingMeaninglessToPokemon
```
ARCHIE: KYOGRE and GROUDON both\nflew off to who knows where.\pThe weather in HOENN has returned\nto its normal state…\pHaha…\nHahaha…\pMaybe what we were trying to do was\nsomething small, even meaningless,\lto POKéMON…$
```
### SootopolisCity_Text_InvolvedWithCrisisComeWithMe
```
STEVEN: Those POKéMON fighting…\nGROUDON… And KYOGRE…\pThe two super-ancient POKéMON\nwere awakened from a long sleep…\pAnd now they are smashing each other\nwith their uncontrollable energy…\p…{PLAYER}{KUN}.\pYou being here now I'll take to mean\nthat you're prepared to become\linvolved in this crisis.\pWell, then, there's someone that\nI'd like you to meet.\pCome with me, please.$
```
### SootopolisCity_Text_DoesThisMakeYourFearPokemon
```
STEVEN: Listen, {PLAYER}{KUN}.\pDoes seeing GROUDON and KYOGRE make\nyou think POKéMON are to be feared?\pBut that's not true.\nPOKéMON are really more…\p…Why am I asking you this?\nYou already know.$
```
### SootopolisCity_Text_HereWereAreHelpWallace
```
STEVEN: Okay, here we are!\pInside here you'll find someone named\nWALLACE.\pI think you have what's needed to\nhelp him…$
```
### SootopolisCity_Text_KnowWhatsNeededToHelpHim
```
STEVEN: I think you have what's\nneeded to help him…$
```
### SootopolisCity_Text_NeverBeenToSkyPillar
```
STEVEN: The SKY PILLAR…\pI've never been there.\nI wonder where it could be?$
```
### SootopolisCity_Text_SoThatsRayquaza
```
STEVEN: So that's RAYQUAZA…\pIt's incredible how the two rampaging\nPOKéMON would flee from it in fear…$
```
### SootopolisCity_Text_MaxieArchieLeft
```
STEVEN: It looks like both MAXIE and\nARCHIE have gone away somewhere.\pPerhaps they've gone to MT. PYRE to\nreturn those ORBS…$
```
### SootopolisCity_Text_HaventYouScaledSkyPillar
```
WALLACE: Oh?\n{PLAYER}{KUN}?\pHaven't you scaled the SKY PILLAR\nyet?\pI'm sure that you can make it to\nthe top of the SKY PILLAR…$
```
### SootopolisCity_Text_AquaMagmaDidntMeanHarm
```
WALLACE: {PLAYER}{KUN}…\pThe leaders of TEAM MAGMA and AQUA,\nI don't think they meant harm.\pIt wouldn't hurt to hear what they\nhave to say for themselves.$
```
### SootopolisCity_Text_ThankYouForHelpAcceptThis
```
WALLACE: {PLAYER}{KUN}…\nMy eyes didn't deceive me.\pThanks to your help, SOOTOPOLIS…\nNo, all of HOENN was saved.\pOn behalf of the people, I thank you.\pThis is a gift from me.\nPlease accept it.$
```
### SootopolisCity_Text_ExplainWaterfallGoToGym
```
That HIDDEN MACHINE contains\nWATERFALL.\pIf you have the RAIN BADGE, a POKéMON\nthat has learned that HM move can\lforce its way up waterfalls.\pAnd where does one get the RAIN BADGE?\nYou know, don't you?\pThat's right! You have to beat\nthe SOOTOPOLIS GYM LEADER.\pWhen you're all set to go, step through\nthat door.$
```
### SootopolisCity_Text_DazzledByMentor
```
WALLACE: I'm sure that you will be\ndazzled by my mentor's breathtakingly\lelegant battle style.$
```

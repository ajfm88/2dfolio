# BirthIsland_Exterior

## Metadata
- **id**: `MAP_BIRTH_ISLAND_EXTERIOR`
- **layout**: `LAYOUT_BIRTH_ISLAND_EXTERIOR`
- **music**: `MUS_NONE`
- **region_map_section**: `MAPSEC_BIRTH_ISLAND`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_BIRTH_ISLAND_EXTERIOR_ROCK` | `OBJ_EVENT_GFX_DEOXYS_TRIANGLE` | 15,12 | `MOVEMENT_TYPE_FACE_DOWN` | `BirthIsland_Exterior_EventScript_Triangle` | `FLAG_HIDE_BIRTH_ISLAND_DEOXYS_TRIANGLE` |
| `LOCALID_BIRTH_ISLAND_DEOXYS` | `OBJ_EVENT_GFX_DEOXYS` | 15,3 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_DEOXYS` |

## Warps (1)
- #0 (15,24) → `MAP_BIRTH_ISLAND_HARBOR` warp #0

## Referenced flags (7)
- `FLAG_BATTLED_DEOXYS`
- `FLAG_DEFEATED_DEOXYS`
- `FLAG_DEOXYS_ROCK_COMPLETE`
- `FLAG_HIDE_BIRTH_ISLAND_DEOXYS_TRIANGLE`
- `FLAG_HIDE_DEOXYS`
- `FLAG_MAP_SCRIPT_CHECKED_DEOXYS`
- `FLAG_SYS_CTRL_OBJ_DELETE`

## Referenced variables (6)
- `VAR_0x8004`
- `VAR_DEOXYS_ROCK_LEVEL`
- `VAR_DEOXYS_ROCK_STEP_COUNT`
- `VAR_LAST_TALKED`
- `VAR_OBJ_GFX_ID_0`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_LegendaryFlewAway`

## Scripts (15)
### BirthIsland_Exterior_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, BirthIsland_Exterior_OnTransition
map_script MAP_SCRIPT_ON_RESUME, BirthIsland_Exterior_OnResume
map_script MAP_SCRIPT_ON_RETURN_TO_FIELD, BirthIsland_Exterior_OnReturnToField
```
### BirthIsland_Exterior_OnReturnToField
```
special SetDeoxysRockPalette
end
```
### BirthIsland_Exterior_OnTransition
```
setflag FLAG_MAP_SCRIPT_CHECKED_DEOXYS
setvar VAR_OBJ_GFX_ID_0, OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL
setvar VAR_DEOXYS_ROCK_STEP_COUNT, 0
setvar VAR_DEOXYS_ROCK_LEVEL, 0
call_if_set FLAG_BATTLED_DEOXYS, BirthIsland_Exterior_EventScript_HideDeoxysAndPuzzle
call_if_unset FLAG_BATTLED_DEOXYS, BirthIsland_Exterior_EventScript_TryShowDeoxysPuzzle
end
```
### BirthIsland_Exterior_EventScript_HideDeoxysAndPuzzle
```
setflag FLAG_HIDE_DEOXYS
setflag FLAG_HIDE_BIRTH_ISLAND_DEOXYS_TRIANGLE
return
```
### BirthIsland_Exterior_EventScript_TryShowDeoxysPuzzle
```
goto_if_set FLAG_DEFEATED_DEOXYS, Common_EventScript_NopReturn
clearflag FLAG_HIDE_BIRTH_ISLAND_DEOXYS_TRIANGLE
clearflag FLAG_DEOXYS_ROCK_COMPLETE
return
```
### BirthIsland_Exterior_OnResume
```
call_if_set FLAG_SYS_CTRL_OBJ_DELETE, BirthIsland_Exterior_EventScript_TryRemoveDeoxys
end
```
### BirthIsland_Exterior_EventScript_TryRemoveDeoxys
```
specialvar VAR_RESULT, GetBattleOutcome
goto_if_ne VAR_RESULT, B_OUTCOME_CAUGHT, Common_EventScript_NopReturn
removeobject LOCALID_BIRTH_ISLAND_DEOXYS
return
```
### BirthIsland_Exterior_EventScript_Triangle
```
lock
faceplayer
special DoDeoxysRockInteraction
switch VAR_RESULT
case DEOXYS_ROCK_FAILED,     BirthIsland_Exterior_EventScript_Failed
case DEOXYS_ROCK_PROGRESSED, BirthIsland_Exterior_EventScript_Progressed
case DEOXYS_ROCK_SOLVED,     BirthIsland_Exterior_EventScript_Deoxys
case DEOXYS_ROCK_COMPLETE,   BirthIsland_Exterior_EventScript_Complete
end
```
### BirthIsland_Exterior_EventScript_Failed
```
release
end
```
### BirthIsland_Exterior_EventScript_Progressed
```
release
end
```
### BirthIsland_Exterior_EventScript_Complete
```
release
end
```
### BirthIsland_Exterior_EventScript_Deoxys
```
waitse
setfieldeffectargument 0, LOCALID_BIRTH_ISLAND_EXTERIOR_ROCK
setfieldeffectargument 1, MAP_NUM(MAP_BIRTH_ISLAND_EXTERIOR)
setfieldeffectargument 2, MAP_GROUP(MAP_BIRTH_ISLAND_EXTERIOR)
dofieldeffect FLDEFF_DESTROY_DEOXYS_ROCK
playbgm MUS_RG_ENCOUNTER_DEOXYS, FALSE
waitfieldeffect FLDEFF_DESTROY_DEOXYS_ROCK
addobject LOCALID_BIRTH_ISLAND_DEOXYS
applymovement LOCALID_BIRTH_ISLAND_DEOXYS, BirthIsland_Exterior_Movement_DeoxysApproach
waitmovement 0
waitse
playmoncry SPECIES_DEOXYS, CRY_MODE_ENCOUNTER
delay 40
waitmoncry
setvar VAR_LAST_TALKED, LOCALID_BIRTH_ISLAND_DEOXYS
seteventmon SPECIES_DEOXYS, 30
setflag FLAG_SYS_CTRL_OBJ_DELETE
special BattleSetup_StartLegendaryBattle
clearflag FLAG_SYS_CTRL_OBJ_DELETE
specialvar VAR_RESULT, GetBattleOutcome
goto_if_eq VAR_RESULT, B_OUTCOME_WON, BirthIsland_Exterior_EventScript_DefeatedDeoxys
goto_if_eq VAR_RESULT, B_OUTCOME_RAN, BirthIsland_Exterior_EventScript_RanFromDeoxys
goto_if_eq VAR_RESULT, B_OUTCOME_PLAYER_TELEPORTED, BirthIsland_Exterior_EventScript_RanFromDeoxys
setflag FLAG_BATTLED_DEOXYS
release
end
```
### BirthIsland_Exterior_EventScript_DefeatedDeoxys
```
setflag FLAG_DEFEATED_DEOXYS
setvar VAR_0x8004, SPECIES_DEOXYS
goto Common_EventScript_LegendaryFlewAway
end
```
### BirthIsland_Exterior_EventScript_RanFromDeoxys
```
setvar VAR_0x8004, SPECIES_DEOXYS
goto Common_EventScript_LegendaryFlewAway
end
```
### BirthIsland_Exterior_Movement_DeoxysApproach
```
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
walk_slow_down
step_end
```

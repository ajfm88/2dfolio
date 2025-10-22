# NavelRock_Bottom

## Metadata
- **id**: `MAP_NAVEL_ROCK_BOTTOM`
- **layout**: `LAYOUT_NAVEL_ROCK_BOTTOM`
- **music**: `MUS_RG_SEVII_CAVE`
- **region_map_section**: `MAPSEC_NAVEL_ROCK`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_NAVEL_ROCK_LUGIA` | `OBJ_EVENT_GFX_LUGIA` | 11,13 | `MOVEMENT_TYPE_FACE_DOWN` | `NavelRock_Bottom_EventScript_Lugia` | `FLAG_HIDE_LUGIA` |

## Warps (1)
- #0 (14,19) → `MAP_NAVEL_ROCK_DOWN11` warp #0

## Referenced flags (4)
- `FLAG_CAUGHT_LUGIA`
- `FLAG_DEFEATED_LUGIA`
- `FLAG_HIDE_LUGIA`
- `FLAG_SYS_CTRL_OBJ_DELETE`

## Referenced variables (5)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_LegendaryFlewAway`

## Scripts (9)
### NavelRock_Bottom_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, NavelRock_Bottom_OnTransition
map_script MAP_SCRIPT_ON_RESUME, NavelRock_Bottom_OnResume
```
### NavelRock_Bottom_OnTransition
```
call_if_set FLAG_CAUGHT_LUGIA, NavelRock_Bottom_EventScript_HideLugia
call_if_unset FLAG_CAUGHT_LUGIA, NavelRock_Bottom_EventScript_TryShowLugia
end
```
### NavelRock_Bottom_EventScript_HideLugia
```
setflag FLAG_HIDE_LUGIA
return
```
### NavelRock_Bottom_EventScript_TryShowLugia
```
goto_if_set FLAG_DEFEATED_LUGIA, Common_EventScript_NopReturn
clearflag FLAG_HIDE_LUGIA
return
```
### NavelRock_Bottom_OnResume
```
call_if_set FLAG_SYS_CTRL_OBJ_DELETE, NavelRock_Bottom_EventScript_TryRemoveLugia
end
```
### NavelRock_Bottom_EventScript_TryRemoveLugia
```
specialvar VAR_RESULT, GetBattleOutcome
goto_if_ne VAR_RESULT, B_OUTCOME_CAUGHT, Common_EventScript_NopReturn
removeobject LOCALID_NAVEL_ROCK_LUGIA
return
```
### NavelRock_Bottom_EventScript_Lugia
```
lock
faceplayer
waitse
delay 20
playse SE_THUNDERSTORM_STOP
setvar VAR_0x8004, 0  @ vertical pan
setvar VAR_0x8005, 3  @ horizontal pan
setvar VAR_0x8006, 4  @ num shakes
setvar VAR_0x8007, 2  @ shake delay
special ShakeCamera
delay 30
playse SE_THUNDERSTORM_STOP
setvar VAR_0x8004, 0  @ vertical pan
setvar VAR_0x8005, 3  @ horizontal pan
setvar VAR_0x8006, 4  @ num shakes
setvar VAR_0x8007, 2  @ shake delay
special ShakeCamera
delay 30
delay 50
waitse
playmoncry SPECIES_LUGIA, CRY_MODE_ENCOUNTER
waitmoncry
delay 20
seteventmon SPECIES_LUGIA, 70
setflag FLAG_SYS_CTRL_OBJ_DELETE
special BattleSetup_StartLegendaryBattle
clearflag FLAG_SYS_CTRL_OBJ_DELETE
specialvar VAR_RESULT, GetBattleOutcome
goto_if_eq VAR_RESULT, B_OUTCOME_WON, NavelRock_Bottom_EventScript_DefeatedLugia
goto_if_eq VAR_RESULT, B_OUTCOME_RAN, NavelRock_Bottom_EventScript_RanFromLugia
goto_if_eq VAR_RESULT, B_OUTCOME_PLAYER_TELEPORTED, NavelRock_Bottom_EventScript_RanFromLugia
setflag FLAG_CAUGHT_LUGIA
release
end
```
### NavelRock_Bottom_EventScript_DefeatedLugia
```
setflag FLAG_DEFEATED_LUGIA
setvar VAR_0x8004, SPECIES_LUGIA
goto Common_EventScript_LegendaryFlewAway
end
```
### NavelRock_Bottom_EventScript_RanFromLugia
```
setvar VAR_0x8004, SPECIES_LUGIA
goto Common_EventScript_LegendaryFlewAway
end
```

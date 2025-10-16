# BattleFrontier_BattleTowerCorridor

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_TOWER_CORRIDOR`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_TOWER_CORRIDOR`
- **music**: `MUS_B_TOWER`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_TOWER_CORRIDOR_ATTENDANT` | `OBJ_EVENT_GFX_TEALA` | 9,2 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `0` |

## Referenced variables (2)
- `VAR_0x8006`
- `VAR_TEMP_0`

## Scripts (11)
### BattleFrontier_BattleTowerCorridor_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, BattleFrontier_BattleTowerCorridor_OnLoad
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleTowerCorridor_OnFrame
```
### BattleFrontier_BattleTowerCorridor_OnLoad
```
goto_if_eq VAR_0x8006, 1, BattleFrontier_BattleTowerCorridor_EventScript_OpenFarDoor
setmetatile 12, 0, METATILE_BattleFrontier_CorridorOpenDoor_Top, FALSE
setmetatile 12, 1, METATILE_BattleFrontier_CorridorOpenDoor_Bottom, FALSE
end
```
### BattleFrontier_BattleTowerCorridor_EventScript_OpenFarDoor
```
setmetatile 15, 0, METATILE_BattleFrontier_CorridorOpenDoor_Top, FALSE
setmetatile 15, 1, METATILE_BattleFrontier_CorridorOpenDoor_Bottom, FALSE
end
```
### BattleFrontier_BattleTowerCorridor_OnFrame
```
map_script_2 VAR_TEMP_0, 0, BattleFrontier_BattleTowerCorridor_EventScript_EnterCorridor
```
### BattleFrontier_BattleTowerCorridor_EventScript_EnterCorridor
```
setvar VAR_TEMP_0, 1
goto_if_eq VAR_0x8006, 1, BattleFrontier_BattleTowerCorridor_EventScript_WalkToFarDoor
applymovement LOCALID_TOWER_CORRIDOR_ATTENDANT, BattleFrontier_BattleTowerCorridor_Movement_AttendantWalkToDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerCorridor_Movement_PlayerWalkToDoor
waitmovement 0
goto BattleFrontier_BattleTowerCorridor_EventScript_WarpToBattleRoom
```
### BattleFrontier_BattleTowerCorridor_EventScript_WalkToFarDoor
```
applymovement LOCALID_TOWER_CORRIDOR_ATTENDANT, BattleFrontier_BattleTowerCorridor_Movement_AttendantWalkToFarDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleTowerCorridor_Movement_PlayerWalkToFarDoor
waitmovement 0
```
### BattleFrontier_BattleTowerCorridor_EventScript_WarpToBattleRoom
```
setvar VAR_TEMP_0, 0
warp MAP_BATTLE_FRONTIER_BATTLE_TOWER_BATTLE_ROOM, 4, 8
waitstate
end
```
### BattleFrontier_BattleTowerCorridor_Movement_PlayerWalkToFarDoor
```
walk_right
```
### BattleFrontier_BattleTowerCorridor_Movement_AttendantWalkToFarDoor
```
walk_right
walk_right
```
### BattleFrontier_BattleTowerCorridor_Movement_PlayerWalkToDoor
```
walk_right
```
### BattleFrontier_BattleTowerCorridor_Movement_AttendantWalkToDoor
```
walk_right
walk_right
walk_right
walk_up
set_invisible
step_end
```

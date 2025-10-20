# EverGrandeCity_Hall2

## Metadata
- **id**: `MAP_EVER_GRANDE_CITY_HALL2`
- **layout**: `LAYOUT_EVER_GRANDE_CITY_SHORT_HALL`
- **music**: `MUS_VICTORY_ROAD`
- **region_map_section**: `MAPSEC_EVER_GRANDE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Warps (4)
- #0 (5,12) → `MAP_EVER_GRANDE_CITY_PHOEBES_ROOM` warp #1
- #1 (5,2) → `MAP_EVER_GRANDE_CITY_GLACIAS_ROOM` warp #0
- #2 (4,12) → `MAP_EVER_GRANDE_CITY_PHOEBES_ROOM` warp #1
- #3 (6,12) → `MAP_EVER_GRANDE_CITY_PHOEBES_ROOM` warp #1

## Referenced variables (1)
- `VAR_TEMP_1`

## Scripts (3)
### EverGrandeCity_Hall2_MapScripts
```
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, EverGrandeCity_Hall2_OnWarp
```
### EverGrandeCity_Hall2_OnWarp
```
map_script_2 VAR_TEMP_1, 0, EverGrandeCity_Hall2_EventScript_TurnPlayerNorth
```
### EverGrandeCity_Hall2_EventScript_TurnPlayerNorth
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```

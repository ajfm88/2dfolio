# PacifidlogTown_House5

## Metadata
- **id**: `MAP_PACIFIDLOG_TOWN_HOUSE5`
- **layout**: `LAYOUT_PACIFIDLOG_TOWN_HOUSE1`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_PACIFIDLOG_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 9,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `PacifidlogTown_House5_EventScript_MirageIslandWatcher` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 3,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `PacifidlogTown_House5_EventScript_Gentleman` | `0` |

## Warps (2)
- #0 (4,8) → `MAP_PACIFIDLOG_TOWN` warp #5
- #1 (5,8) → `MAP_PACIFIDLOG_TOWN` warp #5

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (3)
### PacifidlogTown_House5_EventScript_MirageIslandWatcher
```
lock
faceplayer
specialvar VAR_RESULT, IsMirageIslandPresent
goto_if_eq VAR_RESULT, TRUE, PacifidlogTown_House5_EventScript_MirageIslandPresent
msgbox PacifidlogTown_House5_Text_CantSeeMirageIslandToday, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House5_EventScript_MirageIslandPresent
```
msgbox PacifidlogTown_House5_Text_CanSeeMirageIslandToday, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House5_EventScript_Gentleman
```
msgbox PacifidlogTown_House5_Text_MirageIslandAppearDependingOnWeather, MSGBOX_NPC
end
```

## Texts (3)
### PacifidlogTown_House5_Text_CantSeeMirageIslandToday
```
I can't see MIRAGE ISLAND today…$
```
### PacifidlogTown_House5_Text_CanSeeMirageIslandToday
```
Oh! Oh my!\nI can see MIRAGE ISLAND today!$
```
### PacifidlogTown_House5_Text_MirageIslandAppearDependingOnWeather
```
MIRAGE ISLAND…\pIt must become visible and invisible\ndepending on the weather conditions\lthat make mirages appear.\pOr is it really appearing and\ndisappearing?$
```

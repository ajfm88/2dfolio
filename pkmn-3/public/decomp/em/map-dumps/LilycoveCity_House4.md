# LilycoveCity_House4

## Metadata
- **id**: `MAP_LILYCOVE_CITY_HOUSE4`
- **layout**: `LAYOUT_HOUSE1`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_4` | 1,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_House4_EventScript_Man1` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 7,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_House4_EventScript_Man2` | `0` |

## Warps (2)
- #0 (3,8) → `MAP_LILYCOVE_CITY` warp #11
- #1 (4,8) → `MAP_LILYCOVE_CITY` warp #11

## Scripts (2)
### LilycoveCity_House4_EventScript_Man1
```
msgbox LilycoveCity_House4_Text_MysteriesAtBottomOfSea, MSGBOX_NPC
end
```
### LilycoveCity_House4_EventScript_Man2
```
msgbox LilycoveCity_House4_Text_UnderwaterTrenchMossdeepSootopolis, MSGBOX_NPC
end
```

## Texts (2)
### LilycoveCity_House4_Text_MysteriesAtBottomOfSea
```
This planet's biggest mysteries are\nat the bottom of the sea.\pSomebody said that, but I don't know…$
```
### LilycoveCity_House4_Text_UnderwaterTrenchMossdeepSootopolis
```
There's a deep underwater trench\nbetween MOSSDEEP and SOOTOPOLIS.\pThat's what someone told me, anyway.$
```

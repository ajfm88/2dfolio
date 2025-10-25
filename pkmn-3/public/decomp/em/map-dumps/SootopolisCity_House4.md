# SootopolisCity_House4

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_HOUSE4`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_HOUSE1`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_1` | 2,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_House4_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 5,2 | `MOVEMENT_TYPE_FACE_UP` | `SootopolisCity_House4_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_AZUMARILL` | 2,3 | `MOVEMENT_TYPE_LOOK_AROUND` | `SootopolisCity_House4_EventScript_Azumarill` | `0` |

## Warps (2)
- #0 (3,6) → `MAP_SOOTOPOLIS_CITY` warp #7
- #1 (4,6) → `MAP_SOOTOPOLIS_CITY` warp #7

## Scripts (3)
### SootopolisCity_House4_EventScript_Man
```
msgbox SootopolisCity_House4_Text_AncientTreasuresWaitingInSea, MSGBOX_NPC
end
```
### SootopolisCity_House4_EventScript_Woman
```
msgbox SootopolisCity_House4_Text_StrollUnderwaterWithPokemon, MSGBOX_NPC
end
```
### SootopolisCity_House4_EventScript_Azumarill
```
lock
faceplayer
waitse
playmoncry SPECIES_AZUMARILL, CRY_MODE_NORMAL
msgbox SootopolisCity_House4_Text_Azumarill, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (3)
### SootopolisCity_House4_Text_AncientTreasuresWaitingInSea
```
Listen up, and I'll tell you something\ngood.\pThere's supposed to be an ancient\nruin in the sea around here.\pThere could be treasures just waiting\nto be discovered down there.$
```
### SootopolisCity_House4_Text_StrollUnderwaterWithPokemon
```
Ancient treasures…\pIt would be nice if they existed, but\neven if they didn't, it would be so\lbeautiful to take an underwater\lstroll with my POKéMON.$
```
### SootopolisCity_House4_Text_Azumarill
```
AZUMARILL: Marurii.$
```

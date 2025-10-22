# PetalburgCity_House2

## Metadata
- **id**: `MAP_PETALBURG_CITY_HOUSE2`
- **layout**: `LAYOUT_HOUSE_WITH_BED`
- **music**: `MUS_PETALBURG`
- **region_map_section**: `MAPSEC_PETALBURG_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 2,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `PetalburgCity_House2_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 7,5 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_House2_EventScript_SchoolKid` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_PETALBURG_CITY` warp #4
- #1 (4,7) → `MAP_PETALBURG_CITY` warp #4

## Scripts (2)
### PetalburgCity_House2_EventScript_Woman
```
msgbox PetalburgCity_House2_Text_NormanBecameGymLeader, MSGBOX_NPC
end
```
### PetalburgCity_House2_EventScript_SchoolKid
```
msgbox PetalburgCity_House2_Text_BattledNormanOnce, MSGBOX_NPC
end
```

## Texts (2)
### PetalburgCity_House2_Text_NormanBecameGymLeader
```
NORMAN became our town's new\nGYM LEADER.\pI think he called his family over from\nsomewhere far away.$
```
### PetalburgCity_House2_Text_BattledNormanOnce
```
I battled NORMAN once, but, whew,\nhe was way too strong.\pHow would I put it?\pI just got the feeling that he\nlives for POKéMON.$
```

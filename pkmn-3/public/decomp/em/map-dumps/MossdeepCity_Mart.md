# MossdeepCity_Mart

## Metadata
- **id**: `MAP_MOSSDEEP_CITY_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MOSSDEEP_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `MossdeepCity_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 1,5 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_Mart_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 8,3 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `MossdeepCity_Mart_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 5,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `MossdeepCity_Mart_EventScript_Sailor` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_MOSSDEEP_CITY` warp #4
- #1 (4,7) → `MAP_MOSSDEEP_CITY` warp #4

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (5)
### MossdeepCity_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart MossdeepCity_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_Mart_Pokemart
```
pokemartlistend
```
### MossdeepCity_Mart_EventScript_Woman
```
msgbox MossdeepCity_Mart_Text_ReviveIsFantastic, MSGBOX_NPC
end
```
### MossdeepCity_Mart_EventScript_Boy
```
msgbox MossdeepCity_Mart_Text_MaxRepelLastsLongest, MSGBOX_NPC
end
```
### MossdeepCity_Mart_EventScript_Sailor
```
msgbox MossdeepCity_Mart_Text_NetAndDiveBallsRare, MSGBOX_NPC
end
```

## Texts (3)
### MossdeepCity_Mart_Text_ReviveIsFantastic
```
REVIVE is fantastic!\pGive it to a fainted POKéMON,\nand the POKéMON will arise.\pBut be careful, REVIVE doesn't restore\nthe used-up PP of moves.$
```
### MossdeepCity_Mart_Text_MaxRepelLastsLongest
```
MAX REPEL keeps all weak POKéMON away.\pOut of all the REPEL sprays, it lasts\nthe longest.$
```
### MossdeepCity_Mart_Text_NetAndDiveBallsRare
```
The NET and DIVE BALLS are rare POKé\nBALLS that are only made in MOSSDEEP.\pA NET BALL is effective against\nBUG-type and WATER-type POKéMON.\pA DIVE BALL works best on POKéMON\nat the bottom of the sea.$
```

# DewfordTown_House1

## Metadata
- **id**: `MAP_DEWFORD_TOWN_HOUSE1`
- **layout**: `LAYOUT_HOUSE3`
- **music**: `MUS_DEWFORD`
- **region_map_section**: `MAPSEC_DEWFORD_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 6,3 | `MOVEMENT_TYPE_FACE_LEFT` | `DewfordTown_House1_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 3,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `DewfordTown_House1_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_ZIGZAGOON_2` | 4,2 | `MOVEMENT_TYPE_FACE_DOWN` | `DewfordTown_House1_EventScript_Zigzagoon` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_DEWFORD_TOWN` warp #3
- #1 (4,7) → `MAP_DEWFORD_TOWN` warp #3

## Scripts (3)
### DewfordTown_House1_EventScript_Man
```
msgbox DewfordTown_House1_Text_LotToBeSaidForLivingOnIsland, MSGBOX_NPC
end
```
### DewfordTown_House1_EventScript_Woman
```
msgbox DewfordTown_House1_Text_LifeGoesSlowlyOnIsland, MSGBOX_NPC
end
```
### DewfordTown_House1_EventScript_Zigzagoon
```
lock
faceplayer
waitse
playmoncry SPECIES_ZIGZAGOON, CRY_MODE_NORMAL
msgbox DewfordTown_House1_Text_Zigzagoon, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (3)
### DewfordTown_House1_Text_LotToBeSaidForLivingOnIsland
```
There's a lot to be said for living on\na small island like this in harmony with\lPOKéMON and the family.$
```
### DewfordTown_House1_Text_LifeGoesSlowlyOnIsland
```
I left the major port of SLATEPORT\nCITY when I married my husband here.\pLife goes by slowly on this little\nisland. But being surrounded by the\lbeautiful sea--that's happiness, too.$
```
### DewfordTown_House1_Text_Zigzagoon
```
ZIGZAGOON: Guguuh!$
```

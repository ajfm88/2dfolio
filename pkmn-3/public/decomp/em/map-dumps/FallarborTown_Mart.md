# FallarborTown_Mart

## Metadata
- **id**: `MAP_FALLARBOR_TOWN_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_FALLARBOR_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_FALLARBOR_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `FallarborTown_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 5,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `FallarborTown_Mart_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 9,6 | `MOVEMENT_TYPE_FACE_DOWN` | `FallarborTown_Mart_EventScript_PokefanM` | `0` |
| `` | `OBJ_EVENT_GFX_SKITTY` | 2,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `FallarborTown_Mart_EventScript_Skitty` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 7,2 | `MOVEMENT_TYPE_FACE_UP` | `FallarborTown_Mart_EventScript_MetronomeTutor` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_FALLARBOR_TOWN` warp #0
- #1 (4,7) → `MAP_FALLARBOR_TOWN` warp #0

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (5)
### FallarborTown_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart FallarborTown_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### FallarborTown_Mart_Pokemart
```
pokemartlistend
```
### FallarborTown_Mart_EventScript_Woman
```
msgbox FallarborTown_Mart_Text_DecidingSkittyEvolve, MSGBOX_NPC
end
```
### FallarborTown_Mart_EventScript_PokefanM
```
msgbox FallarborTown_Mart_Text_SellNuggetIFound, MSGBOX_NPC
end
```
### FallarborTown_Mart_EventScript_Skitty
```
lock
faceplayer
waitse
playmoncry SPECIES_SKITTY, CRY_MODE_NORMAL
msgbox FallarborTown_Mart_Text_Skitty, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (3)
### FallarborTown_Mart_Text_DecidingSkittyEvolve
```
I'm having a hard time deciding if I\nshould make my SKITTY evolve or not.\pI only have to use this MOON STONE,\nbut it's so hard to decide…\pIf I make it evolve, it will become\nmuch stronger.\pBut it will look so different, too.$
```
### FallarborTown_Mart_Text_Skitty
```
SKITTY: Miyao?$
```
### FallarborTown_Mart_Text_SellNuggetIFound
```
This NUGGET I found here…\nI suppose I'll have to sell it, seeing\las how it has no other use.$
```

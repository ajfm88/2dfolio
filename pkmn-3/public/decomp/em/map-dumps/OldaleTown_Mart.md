# OldaleTown_Mart

## Metadata
- **id**: `MAP_OLDALE_TOWN_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_OLDALE_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_OLDALE_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `OldaleTown_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 5,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `OldaleTown_Mart_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 9,4 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `OldaleTown_Mart_EventScript_Boy` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_OLDALE_TOWN` warp #3
- #1 (4,7) → `MAP_OLDALE_TOWN` warp #3

## Referenced flags (1)
- `FLAG_ADVENTURE_STARTED`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (7)
### OldaleTown_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
goto_if_set FLAG_ADVENTURE_STARTED, OldaleTown_Mart_ExpandedItems
pokemart OldaleTown_Mart_Pokemart_Basic
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### OldaleTown_Mart_Pokemart_Basic
```
pokemartlistend
```
### OldaleTown_Mart_ExpandedItems
```
pokemart OldaleTown_Mart_Pokemart_Expanded
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### OldaleTown_Mart_Pokemart_Expanded
```
pokemartlistend
```
### OldaleTown_Mart_EventScript_Woman
```
lock
faceplayer
goto_if_set FLAG_ADVENTURE_STARTED, OldaleTown_Mart_EventScript_PokeBallsInStock
msgbox OldaleTown_Mart_Text_PokeBallsAreSoldOut, MSGBOX_DEFAULT
release
end
```
### OldaleTown_Mart_EventScript_PokeBallsInStock
```
msgbox OldaleTown_Mart_Text_ImGoingToBuyPokeBalls, MSGBOX_DEFAULT
release
end
```
### OldaleTown_Mart_EventScript_Boy
```
msgbox OldaleTown_Mart_Text_RestoreHPWithPotion, MSGBOX_NPC
end
```

## Texts (3)
### OldaleTown_Mart_Text_PokeBallsAreSoldOut
```
The clerk says they're all sold out.\nI can't buy any POKé BALLS.$
```
### OldaleTown_Mart_Text_ImGoingToBuyPokeBalls
```
I'm going to buy a bunch of POKé BALLS\nand catch a bunch of POKéMON!$
```
### OldaleTown_Mart_Text_RestoreHPWithPotion
```
If a POKéMON gets hurt and loses its HP\nand faints, it won't be able to battle.\pTo prevent your POKéMON from fainting,\nrestore its HP with a POTION.$
```

# PetalburgCity_Mart

## Metadata
- **id**: `MAP_PETALBURG_CITY_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_PETALBURG_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PETALBURG_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `PetalburgCity_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 9,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `PetalburgCity_Mart_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 6,3 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_Mart_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 5,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `PetalburgCity_Mart_EventScript_Woman` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_PETALBURG_CITY` warp #5
- #1 (4,7) → `MAP_PETALBURG_CITY` warp #5

## Referenced flags (1)
- `FLAG_PETALBURG_MART_EXPANDED_ITEMS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (7)
### PetalburgCity_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
goto_if_set FLAG_PETALBURG_MART_EXPANDED_ITEMS, PetalburgCity_Mart_EventScript_ExpandedItems
pokemart PetalburgCity_Mart_Pokemart_Basic
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Mart_Pokemart_Basic
```
pokemartlistend
```
### PetalburgCity_Mart_EventScript_ExpandedItems
```
pokemart PetalburgCity_Mart_Pokemart_Expanded
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_Mart_Pokemart_Expanded
```
pokemartlistend
```
### PetalburgCity_Mart_EventScript_Woman
```
msgbox PetalburgCity_Mart_Text_WeakWillGrowStronger, MSGBOX_NPC
end
```
### PetalburgCity_Mart_EventScript_Boy
```
msgbox PetalburgCity_Mart_Text_RepelIsUseful, MSGBOX_NPC
end
```
### PetalburgCity_Mart_EventScript_Man
```
msgbox PetalburgCity_Mart_Text_TakeSomeAntidotesWithYou, MSGBOX_NPC
end
```

## Texts (3)
### PetalburgCity_Mart_Text_WeakWillGrowStronger
```
Even if a POKéMON is weak now,\nit will grow stronger.\pThe most important thing is love!\nLove for your POKéMON!$
```
### PetalburgCity_Mart_Text_RepelIsUseful
```
Do you use REPEL?\nIt keeps POKéMON away, so it's\luseful when you're in a hurry.$
```
### PetalburgCity_Mart_Text_TakeSomeAntidotesWithYou
```
Do you have any ANTIDOTES with\nyou?\pIf you walk around with a poisoned\nPOKéMON, it will lose HP until it faints.\lTake some ANTIDOTES with you.$
```

# RustboroCity_Mart

## Metadata
- **id**: `MAP_RUSTBORO_CITY_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_RUSTBORO_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 2,5 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_Mart_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 8,4 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `RustboroCity_Mart_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_BUG_CATCHER` | 8,2 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_Mart_EventScript_BugCatcher` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_RUSTBORO_CITY` warp #2
- #1 (4,7) → `MAP_RUSTBORO_CITY` warp #2

## Referenced flags (1)
- `FLAG_MET_DEVON_EMPLOYEE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (8)
### RustboroCity_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
goto_if_unset FLAG_MET_DEVON_EMPLOYEE, RustboroCity_Mart_EventScript_PokemartBasic
goto_if_set FLAG_MET_DEVON_EMPLOYEE, RustboroCity_Mart_EventScript_PokemartExpanded
end
```
### RustboroCity_Mart_EventScript_PokemartBasic
```
pokemart RustboroCity_Mart_Pokemart_Basic
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Mart_Pokemart_Basic
```
pokemartlistend
```
### RustboroCity_Mart_EventScript_PokemartExpanded
```
pokemart RustboroCity_Mart_Pokemart_Expanded
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Mart_Pokemart_Expanded
```
pokemartlistend
```
### RustboroCity_Mart_EventScript_PokefanF
```
msgbox RustboroCity_Mart_Text_BuyingHealsInCaseOfShroomish, MSGBOX_NPC
end
```
### RustboroCity_Mart_EventScript_Boy
```
msgbox RustboroCity_Mart_Text_ShouldBuySuperPotionsInstead, MSGBOX_NPC
end
```
### RustboroCity_Mart_EventScript_BugCatcher
```
msgbox RustboroCity_Mart_Text_GettingEscapeRopeJustInCase, MSGBOX_NPC
end
```

## Texts (3)
### RustboroCity_Mart_Text_BuyingHealsInCaseOfShroomish
```
I'm buying some PARLYZ HEALS and\nANTIDOTES.\pJust in case I run into SHROOMISH\nin PETALBURG WOODS.$
```
### RustboroCity_Mart_Text_ShouldBuySuperPotionsInstead
```
My POKéMON evolved.\nIt has a lot of HP now.\pI should buy SUPER POTIONS for it\ninstead of ordinary POTIONS.$
```
### RustboroCity_Mart_Text_GettingEscapeRopeJustInCase
```
I'm getting an ESCAPE ROPE just in\ncase I get lost in a cave.\pI just need to use it to get back to\nthe entrance.$
```

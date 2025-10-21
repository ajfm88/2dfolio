# MossdeepCity_House1

## Metadata
- **id**: `MAP_MOSSDEEP_CITY_HOUSE1`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 3,3 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `MossdeepCity_House1_EventScript_BlackBelt` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 7,4 | `MOVEMENT_TYPE_FACE_LEFT` | `MossdeepCity_House1_EventScript_Woman` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_MOSSDEEP_CITY` warp #0
- #1 (4,7) → `MAP_MOSSDEEP_CITY` warp #0

## Referenced variables (2)
- `VAR_1`
- `VAR_RESULT`

## Scripts (3)
### MossdeepCity_House1_EventScript_BlackBelt
```
lock
faceplayer
bufferleadmonspeciesname STR_VAR_1
msgbox MossdeepCity_House1_Text_HmmYourPokemon, MSGBOX_DEFAULT
specialvar VAR_RESULT, GetPokeblockNameByMonNature
goto_if_eq VAR_RESULT, 0, MossdeepCity_House1_EventScript_NeutralNature
msgbox MossdeepCity_House1_Text_ItLikesXPokeblocks, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_House1_EventScript_NeutralNature
```
msgbox MossdeepCity_House1_Text_DoesntLikeOrDislikePokeblocks, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_House1_EventScript_Woman
```
msgbox MossdeepCity_House1_Text_HusbandCanTellPokeblockMonLikes, MSGBOX_NPC
end
```

## Texts (4)
### MossdeepCity_House1_Text_HmmYourPokemon
```
Hmm!\nYour {STR_VAR_1}…$
```
### MossdeepCity_House1_Text_ItLikesXPokeblocks
```
It likes {STR_VAR_1}S,\ndoesn't it?\pNo, I'm positive of it! It definitely\nlikes {STR_VAR_1}S!$
```
### MossdeepCity_House1_Text_DoesntLikeOrDislikePokeblocks
```
It doesn't appear to like or dislike\nany {POKEBLOCK}S.$
```
### MossdeepCity_House1_Text_HusbandCanTellPokeblockMonLikes
```
My husband can tell what kind of\n{POKEBLOCK}S a POKéMON likes at a glance.$
```

# MauvilleCity_Mart

## Metadata
- **id**: `MAP_MAUVILLE_CITY_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MAUVILLE_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 5,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_Mart_EventScript_ExpertM` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 5,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_Mart_EventScript_Man` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_MAUVILLE_CITY` warp #3
- #1 (4,7) → `MAP_MAUVILLE_CITY` warp #3

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (4)
### MauvilleCity_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart MauvilleCity_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_Mart_Pokemart
```
pokemartlistend
```
### MauvilleCity_Mart_EventScript_ExpertM
```
msgbox MauvilleCity_Mart_Text_ItemsToTemporarilyElevateStats, MSGBOX_NPC
end
```
### MauvilleCity_Mart_EventScript_Man
```
msgbox MauvilleCity_Mart_Text_DecisionsDetermineBattle, MSGBOX_NPC
end
```

## Texts (2)
### MauvilleCity_Mart_Text_ItemsToTemporarilyElevateStats
```
There are items that temporarily\nelevate the stats of POKéMON.\pThe ones I know you use in battle\nare X ATTACK and X DEFEND…\pI do believe that there are others\nlike them.$
```
### MauvilleCity_Mart_Text_DecisionsDetermineBattle
```
Use a certain move, or use an item\ninstead…\pThe TRAINER's decisions determine how\nbattles turn out, I think.$
```

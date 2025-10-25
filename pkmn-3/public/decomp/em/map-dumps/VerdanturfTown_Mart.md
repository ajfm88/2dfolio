# VerdanturfTown_Mart

## Metadata
- **id**: `MAP_VERDANTURF_TOWN_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_VERDANTURF_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_VERDANTURF_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `VerdanturfTown_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 5,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `VerdanturfTown_Mart_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 8,5 | `MOVEMENT_TYPE_FACE_LEFT` | `VerdanturfTown_Mart_EventScript_ExpertF` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 3,2 | `MOVEMENT_TYPE_FACE_LEFT` | `VerdanturfTown_Mart_EventScript_Lass` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_VERDANTURF_TOWN` warp #1
- #1 (4,7) → `MAP_VERDANTURF_TOWN` warp #1

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (5)
### VerdanturfTown_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart VerdanturfTown_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_Mart_Pokemart
```
pokemartlistend
```
### VerdanturfTown_Mart_EventScript_Boy
```
msgbox VerdanturfTown_Mart_Text_XSpecialIsCrucial, MSGBOX_NPC
end
```
### VerdanturfTown_Mart_EventScript_ExpertF
```
msgbox VerdanturfTown_Mart_Text_NoStrategyGuidesForBattleTent, MSGBOX_NPC
end
```
### VerdanturfTown_Mart_EventScript_Lass
```
msgbox VerdanturfTown_Mart_Text_NestBallOnWeakenedPokemon, MSGBOX_NPC
end
```

## Texts (3)
### VerdanturfTown_Mart_Text_XSpecialIsCrucial
```
For any POKéMON match, X SPECIAL\nis crucial.\pIt jacks up the power of some moves\neven though it's only for one battle.$
```
### VerdanturfTown_Mart_Text_NoStrategyGuidesForBattleTent
```
They don't seem to sell any winning\nstrategy guides for the BATTLE TENT…\pIt seems one must rely on one's\nown wits after all…$
```
### VerdanturfTown_Mart_Text_NestBallOnWeakenedPokemon
```
The NEST BALL works better on\nweakened POKéMON.\pVERDANTURF is the only place you can\nbuy it.$
```

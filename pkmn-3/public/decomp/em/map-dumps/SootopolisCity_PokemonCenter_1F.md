# SootopolisCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SOOTOPOLIS_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 12,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `SootopolisCity_PokemonCenter_1F_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,7 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SootopolisCity_PokemonCenter_1F_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_1` | 2,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `SootopolisCity_PokemonCenter_1F_EventScript_DoubleEdgeTutor` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_SOOTOPOLIS_CITY` warp #0
- #1 (6,8) → `MAP_SOOTOPOLIS_CITY` warp #0
- #2 (1,6) → `MAP_SOOTOPOLIS_CITY_POKEMON_CENTER_2F` warp #0

## Referenced flags (1)
- `FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN`

## Referenced variables (2)
- `VAR_0x800B`
- `VAR_SKY_PILLAR_STATE`

## External labels called (resolved via _common.json or orphans)
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (7)
### SootopolisCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, SootopolisCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### SootopolisCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_SOOTOPOLIS_CITY
end
```
### SootopolisCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_SOOTOPOLIS_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### SootopolisCity_PokemonCenter_1F_EventScript_Gentleman
```
lock
faceplayer
goto_if_ge VAR_SKY_PILLAR_STATE, 2, SootopolisCity_PokemonCenter_1F_EventScript_GentlemanNoLegendaries
goto_if_unset FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, SootopolisCity_PokemonCenter_1F_EventScript_GentlemanNoLegendaries
msgbox SootopolisCity_PokemonCenter_1F_Text_EveryoneTakenRefuge, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_PokemonCenter_1F_EventScript_GentlemanNoLegendaries
```
msgbox SootopolisCity_PokemonCenter_1F_Text_WallaceToughestInHoenn, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_PokemonCenter_1F_EventScript_Woman
```
lock
faceplayer
goto_if_ge VAR_SKY_PILLAR_STATE, 2, SootopolisCity_PokemonCenter_1F_EventScript_WomanNoLegendaries
goto_if_unset FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, SootopolisCity_PokemonCenter_1F_EventScript_WomanNoLegendaries
msgbox SootopolisCity_PokemonCenter_1F_Text_ArentPokemonOurFriends, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_PokemonCenter_1F_EventScript_WomanNoLegendaries
```
msgbox SootopolisCity_PokemonCenter_1F_Text_AlwaysBeFriendsWithPokemon, MSGBOX_DEFAULT
release
end
```

## Texts (4)
### SootopolisCity_PokemonCenter_1F_Text_WallaceToughestInHoenn
```
WALLACE is rumored to be the toughest\nTRAINER in the whole HOENN region.\pThis town's GYM is led by the TRAINER\nwho taught WALLACE.\pBut the ELITE FOUR… They're said to be\neven stronger than WALLACE's mentor.\pHow strong could they be?$
```
### SootopolisCity_PokemonCenter_1F_Text_EveryoneTakenRefuge
```
Everyone in town has taken refuge\nand won't come out of their homes.\pEven I would rather not venture\noutside.$
```
### SootopolisCity_PokemonCenter_1F_Text_AlwaysBeFriendsWithPokemon
```
Whenever, wherever, and whatever\nhappens, I will always be friends with\lPOKéMON.\pBecause it's fun to be with POKéMON!$
```
### SootopolisCity_PokemonCenter_1F_Text_ArentPokemonOurFriends
```
Aren't POKéMON our friends?\pWhy are they going wild this way?$
```

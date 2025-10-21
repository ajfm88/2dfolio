# LilycoveCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_LILYCOVE_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 10,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_PokemonCenter_1F_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 11,8 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_PokemonCenter_1F_EventScript_Maniac` | `0` |
| `LOCALID_LILYCOVE_LADY` | `OBJ_EVENT_GFX_VAR_0` | 1,3 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_PokemonCenter_1F_EventScript_LilycoveLady` | `0` |
| `LOCALID_LILYCOVE_LADYS_MON` | `OBJ_EVENT_GFX_VAR_1` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_PokemonCenter_1F_EventScript_ContestLadyMon` | `FLAG_HIDE_LILYCOVE_POKEMON_CENTER_CONTEST_LADY_MON` |

## Warps (3)
- #0 (7,8) → `MAP_LILYCOVE_CITY` warp #2
- #1 (6,8) → `MAP_LILYCOVE_CITY` warp #2
- #2 (1,6) → `MAP_LILYCOVE_CITY_POKEMON_CENTER_2F` warp #0

## Referenced flags (2)
- `FLAG_BADGE07_GET`
- `FLAG_HIDE_LILYCOVE_POKEMON_CENTER_CONTEST_LADY_MON`

## Referenced variables (2)
- `VAR_0x800B`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (9)
### LilycoveCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LilycoveCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### LilycoveCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_LILYCOVE_CITY
goto LilycoveCity_PokemonCenter_1F_EventScript_SetLilycoveLadyGfx
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_SetLilycoveLadyGfx
```
special SetLilycoveLadyGfx
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_PokemonCenter_1F_EventScript_HideContestLadyMon
goto_if_eq VAR_RESULT, TRUE, LilycoveCity_PokemonCenter_1F_EventScript_ShowContestLadyMon
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_HideContestLadyMon
```
setflag FLAG_HIDE_LILYCOVE_POKEMON_CENTER_CONTEST_LADY_MON
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_ShowContestLadyMon
```
clearflag FLAG_HIDE_LILYCOVE_POKEMON_CENTER_CONTEST_LADY_MON
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_LILYCOVE_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_Boy
```
msgbox LilycoveCity_PokemonCenter_1F_Text_HowManyKindsOfPokemon, MSGBOX_NPC
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_Maniac
```
lock
faceplayer
goto_if_set FLAG_BADGE07_GET, LilycoveCity_PokemonCenter_1F_EventScript_ManiacBadTeamGone
msgbox LilycoveCity_PokemonCenter_1F_Text_HeardAboutRottenScoundrels, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_PokemonCenter_1F_EventScript_ManiacBadTeamGone
```
msgbox LilycoveCity_PokemonCenter_1F_Text_HaventSeenRottenScoundrels, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### LilycoveCity_PokemonCenter_1F_Text_HowManyKindsOfPokemon
```
I wonder how many kinds of POKéMON\nthere are in the world.\pIt'd be great to cross seas and\ntrade POKéMON with people far away.$
```
### LilycoveCity_PokemonCenter_1F_Text_HeardAboutRottenScoundrels
```
I've been hearing about some rotten\nscoundrels who steal POKéMON and rip\loff METEORITES.$
```
### LilycoveCity_PokemonCenter_1F_Text_HaventSeenRottenScoundrels
```
Those rotten scoundrels who steal\nPOKéMON and rip off METEORITES…\pI haven't seen them around recently.$
```

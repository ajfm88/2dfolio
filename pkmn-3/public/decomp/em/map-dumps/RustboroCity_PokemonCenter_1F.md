# RustboroCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_RUSTBORO_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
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
| `LOCALID_RUSTBORO_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 11,2 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_PokemonCenter_1F_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 3,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `RustboroCity_PokemonCenter_1F_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 10,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_PokemonCenter_1F_EventScript_Girl` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_RUSTBORO_CITY` warp #3
- #1 (6,8) → `MAP_RUSTBORO_CITY` warp #3
- #2 (1,6) → `MAP_RUSTBORO_CITY_POKEMON_CENTER_2F` warp #0

## Referenced variables (1)
- `VAR_0x800B`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_UpdateBrineyLocation`
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (6)
### RustboroCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, RustboroCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### RustboroCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_RUSTBORO_CITY
call Common_EventScript_UpdateBrineyLocation
end
```
### RustboroCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_RUSTBORO_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### RustboroCity_PokemonCenter_1F_EventScript_Man
```
msgbox RustboroCity_PokemonCenter_1F_Text_PokemonHavePersonalities, MSGBOX_NPC
end
```
### RustboroCity_PokemonCenter_1F_EventScript_Boy
```
msgbox RustboroCity_PokemonCenter_1F_Text_MaleAndFemalePokemon, MSGBOX_NPC
end
```
### RustboroCity_PokemonCenter_1F_EventScript_Girl
```
msgbox RustboroCity_PokemonCenter_1F_Text_HMCutNextDoor, MSGBOX_NPC
end
```

## Texts (3)
### RustboroCity_PokemonCenter_1F_Text_PokemonHavePersonalities
```
My POKéMON has a NAIVE nature, and my\nfriend's has a JOLLY nature.\pIt's fascinating how POKéMON have\npersonalities!$
```
### RustboroCity_PokemonCenter_1F_Text_MaleAndFemalePokemon
```
Just like people, there are male and\nfemale POKéMON.\pBut no one seems to have any idea how\nthey're different.$
```
### RustboroCity_PokemonCenter_1F_Text_HMCutNextDoor
```
The man next door gave me an HM!\pI used it to teach my POKéMON how to\nCUT down skinny trees.$
```

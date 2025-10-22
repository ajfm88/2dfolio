# MossdeepCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_MOSSDEEP_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MOSSDEEP_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MossdeepCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 8,4 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_PokemonCenter_1F_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_1` | 3,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `MossdeepCity_PokemonCenter_1F_EventScript_Girl` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_MOSSDEEP_CITY` warp #2
- #1 (6,8) → `MAP_MOSSDEEP_CITY` warp #2
- #2 (1,6) → `MAP_MOSSDEEP_CITY_POKEMON_CENTER_2F` warp #0

## Referenced variables (1)
- `VAR_0x800B`

## External labels called (resolved via _common.json or orphans)
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (5)
### MossdeepCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, MossdeepCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### MossdeepCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_MOSSDEEP_CITY
end
```
### MossdeepCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_MOSSDEEP_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### MossdeepCity_PokemonCenter_1F_EventScript_Woman
```
msgbox MossdeepCity_PokemonCenter_1F_Text_GymLeaderDuoFormidable, MSGBOX_NPC
end
```
### MossdeepCity_PokemonCenter_1F_EventScript_Girl
```
msgbox MossdeepCity_PokemonCenter_1F_Text_AbilitiesMightChangeMoves, MSGBOX_NPC
end
```

## Texts (2)
### MossdeepCity_PokemonCenter_1F_Text_GymLeaderDuoFormidable
```
The GYM LEADERS in this town are\na formidable duo.\pTheir combination attacks are, like,\nexcellent and wow!$
```
### MossdeepCity_PokemonCenter_1F_Text_AbilitiesMightChangeMoves
```
Depending on the special abilities of\nPOKéMON, some moves might change\lor not work at all.$
```

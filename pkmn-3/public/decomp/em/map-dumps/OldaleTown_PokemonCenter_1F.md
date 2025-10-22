# OldaleTown_PokemonCenter_1F

## Metadata
- **id**: `MAP_OLDALE_TOWN_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_OLDALE_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_OLDALE_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `OldaleTown_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN` | `OldaleTown_PokemonCenter_1F_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 10,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `OldaleTown_PokemonCenter_1F_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 3,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `OldaleTown_PokemonCenter_1F_EventScript_Girl` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_OLDALE_TOWN` warp #2
- #1 (6,8) → `MAP_OLDALE_TOWN` warp #2
- #2 (1,6) → `MAP_OLDALE_TOWN_POKEMON_CENTER_2F` warp #0

## Referenced flags (1)
- `FLAG_SYS_POKEDEX_GET`

## Referenced variables (1)
- `VAR_0x800B`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_UpdateBrineyLocation`
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (7)
### OldaleTown_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, OldaleTown_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### OldaleTown_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_OLDALE_TOWN
call Common_EventScript_UpdateBrineyLocation
end
```
### OldaleTown_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_OLDALE_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### OldaleTown_PokemonCenter_1F_EventScript_Gentleman
```
msgbox OldaleTown_PokemonCenter_1F_Text_TrainersCanUsePC, MSGBOX_NPC
end
```
### OldaleTown_PokemonCenter_1F_EventScript_Boy
```
msgbox OldaleTown_PokemonCenter_1F_Text_PokemonCentersAreGreat, MSGBOX_NPC
end
```
### OldaleTown_PokemonCenter_1F_EventScript_Girl
```
lock
faceplayer
goto_if_set FLAG_SYS_POKEDEX_GET, OldaleTown_PokemonCenter_1F_EventScript_WirelessClubAvailable
msgbox OldaleTown_PokemonCenter_1F_Text_WirelessClubNotAvailable, MSGBOX_DEFAULT
release
end
```
### OldaleTown_PokemonCenter_1F_EventScript_WirelessClubAvailable
```
msgbox OldaleTown_PokemonCenter_1F_Text_TradedInWirelessClub, MSGBOX_DEFAULT
release
end
```

## Texts (4)
### OldaleTown_PokemonCenter_1F_Text_TrainersCanUsePC
```
That PC in the corner there is\nfor any POKéMON TRAINER to use.\pNaturally, that means you're welcome\nto use it, too.$
```
### OldaleTown_PokemonCenter_1F_Text_PokemonCentersAreGreat
```
POKéMON CENTERS are great!\pYou can use their services as much\nas you like, and it's all for free.\lYou never have to worry!$
```
### OldaleTown_PokemonCenter_1F_Text_WirelessClubNotAvailable
```
The POKéMON WIRELESS CLUB on\nthe second floor was built recently.\pBut they say they're still making\nadjustments.$
```
### OldaleTown_PokemonCenter_1F_Text_TradedInWirelessClub
```
The POKéMON WIRELESS CLUB on\nthe second floor was built recently.\pI traded POKéMON right away.$
```

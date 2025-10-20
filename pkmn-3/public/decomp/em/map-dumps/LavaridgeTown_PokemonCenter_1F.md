# LavaridgeTown_PokemonCenter_1F

## Metadata
- **id**: `MAP_LAVARIDGE_TOWN_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_LAVARIDGE_TOWN_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_LAVARIDGE_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_LAVARIDGE_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 11,8 | `MOVEMENT_TYPE_FACE_UP` | `LavaridgeTown_PokemonCenter_1F_EventScript_Youngster` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 10,6 | `MOVEMENT_TYPE_FACE_LEFT` | `LavaridgeTown_PokemonCenter_1F_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `LavaridgeTown_PokemonCenter_1F_EventScript_Gentleman` | `0` |

## Warps (4)
- #0 (7,8) → `MAP_LAVARIDGE_TOWN` warp #3
- #1 (6,8) → `MAP_LAVARIDGE_TOWN` warp #3
- #2 (1,6) → `MAP_LAVARIDGE_TOWN_POKEMON_CENTER_2F` warp #0
- #3 (2,1) → `MAP_LAVARIDGE_TOWN` warp #5

## Referenced variables (1)
- `VAR_0x800B`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_UpdateBrineyLocation`
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (6)
### LavaridgeTown_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LavaridgeTown_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### LavaridgeTown_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_LAVARIDGE_TOWN
call Common_EventScript_UpdateBrineyLocation
end
```
### LavaridgeTown_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_LAVARIDGE_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### LavaridgeTown_PokemonCenter_1F_EventScript_Youngster
```
msgbox LavaridgeTown_PokemonCenter_1F_Text_HotSpringCanInvigorate, MSGBOX_NPC
end
```
### LavaridgeTown_PokemonCenter_1F_EventScript_Woman
```
msgbox LavaridgeTown_PokemonCenter_1F_Text_TrainersPokemonSpendTimeTogether, MSGBOX_NPC
end
```
### LavaridgeTown_PokemonCenter_1F_EventScript_Gentleman
```
msgbox LavaridgeTown_PokemonCenter_1F_Text_TrainersShouldRestToo, MSGBOX_NPC
end
```

## Texts (3)
### LavaridgeTown_PokemonCenter_1F_Text_TrainersPokemonSpendTimeTogether
```
I think POKéMON get closer to their\nTRAINERS if they spend time together.\pThe longer the better.\nThat's what I think.$
```
### LavaridgeTown_PokemonCenter_1F_Text_HotSpringCanInvigorate
```
It's sort of magical how just sitting\nin a hot-spring pool can invigorate.\pI wish I could let my POKéMON\nsoak, too.$
```
### LavaridgeTown_PokemonCenter_1F_Text_TrainersShouldRestToo
```
Hohoho! Hey, kid, you can reach\nthe hot springs from here.\pIf POKéMON are getting rest, so too\nshould their TRAINERS.$
```

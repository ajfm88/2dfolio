# PetalburgCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_PETALBURG_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_PETALBURG_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PETALBURG_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 11,2 | `MOVEMENT_TYPE_FACE_DOWN` | `ProfileMan_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgCity_PokemonCenter_1F_EventScript_FatMan` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 9,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `PetalburgCity_PokemonCenter_1F_EventScript_Youngster` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 5,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `PetalburgCity_PokemonCenter_1F_EventScript_Woman` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_PETALBURG_CITY` warp #3
- #1 (6,8) → `MAP_PETALBURG_CITY` warp #3
- #2 (1,6) → `MAP_PETALBURG_CITY_POKEMON_CENTER_2F` warp #0

## Referenced variables (3)
- `VAR_0x800B`
- `VAR_RESULT`
- `VAR_STARTER_MON`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_UpdateBrineyLocation`
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (10)
### PetalburgCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, PetalburgCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### PetalburgCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_PETALBURG_CITY
call Common_EventScript_UpdateBrineyLocation
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_PETALBURG_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_FatMan
```
msgbox PetalburgCity_PokemonCenter_1F_Text_PCStorageSystem, MSGBOX_NPC
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_Youngster
```
msgbox PetalburgCity_PokemonCenter_1F_Text_OranBerryRegainedHP, MSGBOX_NPC
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_Woman
```
lock
faceplayer
msgbox PetalburgCity_PokemonCenter_1F_Text_ManyTypesOfPokemon, MSGBOX_DEFAULT
specialvar VAR_RESULT, IsStarterInParty
goto_if_eq VAR_RESULT, TRUE, PetalburgCity_PokemonCenter_1F_EventScript_SayStarterTypeInfo
release
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_SayStarterTypeInfo
```
call_if_eq VAR_STARTER_MON, 0, PetalburgCity_PokemonCenter_1F_EventScript_SayTreeckoType
call_if_eq VAR_STARTER_MON, 1, PetalburgCity_PokemonCenter_1F_EventScript_SayTorchicType
call_if_eq VAR_STARTER_MON, 2, PetalburgCity_PokemonCenter_1F_EventScript_SayMudkipType
release
end
```
### PetalburgCity_PokemonCenter_1F_EventScript_SayTreeckoType
```
msgbox PetalburgCity_PokemonCenter_1F_Text_TreeckoIsGrassType, MSGBOX_DEFAULT
return
```
### PetalburgCity_PokemonCenter_1F_EventScript_SayTorchicType
```
msgbox PetalburgCity_PokemonCenter_1F_Text_TorchicIsFireType, MSGBOX_DEFAULT
return
```
### PetalburgCity_PokemonCenter_1F_EventScript_SayMudkipType
```
msgbox PetalburgCity_PokemonCenter_1F_Text_MudkipIsWaterType, MSGBOX_DEFAULT
return
```

## Texts (6)
### PetalburgCity_PokemonCenter_1F_Text_PCStorageSystem
```
That PC-based POKéMON Storage\nSystem…\pWhoever made it must be some kind\nof a scientific wizard!$
```
### PetalburgCity_PokemonCenter_1F_Text_OranBerryRegainedHP
```
When my POKéMON ate an\nORAN BERRY, it regained HP!$
```
### PetalburgCity_PokemonCenter_1F_Text_ManyTypesOfPokemon
```
There are many types of POKéMON.\pAll types have their strengths and\nweaknesses against other types.\pDepending on the types of POKéMON,\na battle could be easy or hard.$
```
### PetalburgCity_PokemonCenter_1F_Text_TreeckoIsGrassType
```
For example, your TREECKO\nis a GRASS type.\pIt's strong against the WATER and\nGROUND types.\pBut, it's weak against FIRE-type\nPOKéMON.$
```
### PetalburgCity_PokemonCenter_1F_Text_TorchicIsFireType
```
For example, your TORCHIC\nis a FIRE type.\pIt's strong against the GRASS and\nBUG types.\pBut, it's weak against WATER-type\nPOKéMON.$
```
### PetalburgCity_PokemonCenter_1F_Text_MudkipIsWaterType
```
For example, your MUDKIP\nis a WATER type.\pIt's strong against the FIRE type.\pBut, it's weak against GRASS-type\nand ELECTRIC-type POKéMON.$
```

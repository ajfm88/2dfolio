# FortreeCity_PokemonCenter_1F

## Metadata
- **id**: `MAP_FORTREE_CITY_POKEMON_CENTER_1F`
- **layout**: `LAYOUT_POKEMON_CENTER_1F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_FORTREE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_FORTREE_NURSE` | `OBJ_EVENT_GFX_NURSE` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_PokemonCenter_1F_EventScript_Nurse` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 4,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `FortreeCity_PokemonCenter_1F_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 8,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `FortreeCity_PokemonCenter_1F_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_3` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_PokemonCenter_1F_EventScript_Boy` | `0` |

## Warps (3)
- #0 (7,8) → `MAP_FORTREE_CITY` warp #0
- #1 (6,8) → `MAP_FORTREE_CITY` warp #0
- #2 (1,6) → `MAP_FORTREE_CITY_POKEMON_CENTER_2F` warp #0

## Referenced variables (1)
- `VAR_0x800B`

## External labels called (resolved via _common.json or orphans)
### data/scripts/pkmn_center_nurse.inc
- `Common_EventScript_PkmnCenterNurse`

## Scripts (6)
### FortreeCity_PokemonCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, FortreeCity_PokemonCenter_1F_OnTransition
map_script MAP_SCRIPT_ON_RESUME, CableClub_OnResume
```
### FortreeCity_PokemonCenter_1F_OnTransition
```
setrespawn HEAL_LOCATION_FORTREE_CITY
end
```
### FortreeCity_PokemonCenter_1F_EventScript_Nurse
```
setvar VAR_0x800B, LOCALID_FORTREE_NURSE
call Common_EventScript_PkmnCenterNurse
waitmessage
waitbuttonpress
release
end
```
### FortreeCity_PokemonCenter_1F_EventScript_Gentleman
```
msgbox FortreeCity_PokemonCenter_1F_Text_GoToSafariZone, MSGBOX_NPC
end
```
### FortreeCity_PokemonCenter_1F_EventScript_Man
```
msgbox FortreeCity_PokemonCenter_1F_Text_RecordCornerIsNeat, MSGBOX_NPC
end
```
### FortreeCity_PokemonCenter_1F_EventScript_Boy
```
msgbox FortreeCity_PokemonCenter_1F_Text_DoYouKnowAboutPokenav, MSGBOX_NPC
end
```

## Texts (3)
### FortreeCity_PokemonCenter_1F_Text_GoToSafariZone
```
Listen, kid, are you working\non a POKéDEX?\pHmm… Go to the SAFARI ZONE.\nThat's my suggestion.$
```
### FortreeCity_PokemonCenter_1F_Text_RecordCornerIsNeat
```
Have you done anything at\nthe RECORD CORNER?\pIt's pretty neat. It mixes and matches\nthe records of TRAINERS.\pI don't know quite how it works,\nbut it's cool. It's exciting, even!$
```
### FortreeCity_PokemonCenter_1F_Text_DoYouKnowAboutPokenav
```
Oh, wow, you have a POKéNAV!\nAnd it's just like mine!\pDo you know about POKéNAV's\nMATCH CALL system?\pAccess it, and you can chat with\nregistered TRAINERS anytime.\pIt also shows you which TRAINERS\nwant a rematch with you.\pIt's really nifty! Those DEVON guys\nsure know what they're doing!$
```

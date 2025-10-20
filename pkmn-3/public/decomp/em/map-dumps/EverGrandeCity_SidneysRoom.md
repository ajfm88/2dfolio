# EverGrandeCity_SidneysRoom

## Metadata
- **id**: `MAP_EVER_GRANDE_CITY_SIDNEYS_ROOM`
- **layout**: `LAYOUT_EVER_GRANDE_CITY_SIDNEYS_ROOM`
- **music**: `MUS_VICTORY_ROAD`
- **region_map_section**: `MAPSEC_EVER_GRANDE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_SIDNEY`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SIDNEY` | 6,5 | `MOVEMENT_TYPE_FACE_DOWN` | `EverGrandeCity_SidneysRoom_EventScript_Sidney` | `0` |

## Warps (2)
- #0 (6,13) → `MAP_EVER_GRANDE_CITY_HALL5` warp #1
- #1 (6,2) → `MAP_EVER_GRANDE_CITY_HALL1` warp #0

## Referenced flags (3)
- `FLAG_DEFEATED_ELITE_4_SIDNEY`
- `FLAG_HIDE_EVER_GRANDE_POKEMON_CENTER_1F_SCOTT`
- `FLAG_MET_SCOTT_IN_EVERGRANDE`

## Referenced variables (2)
- `VAR_ELITE_4_STATE`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### data/scripts/elite_four.inc
- `PokemonLeague_EliteFour_EventScript_CloseDoor`
- `PokemonLeague_EliteFour_EventScript_ResetAdvanceToNextRoom`
- `PokemonLeague_EliteFour_EventScript_WalkInCloseDoor`
- `PokemonLeague_EliteFour_SetAdvanceToNextRoomMetatiles`

## Scripts (12)
### EverGrandeCity_SidneysRoom_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, EverGrandeCity_SidneysRoom_OnLoad
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, EverGrandeCity_SidneysRoom_OnWarp
map_script MAP_SCRIPT_ON_TRANSITION, EverGrandeCity_SidneysRoom_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, EverGrandeCity_SidneysRoom_OnFrame
```
### EverGrandeCity_SidneysRoom_OnTransition
```
setflag FLAG_MET_SCOTT_IN_EVERGRANDE
setflag FLAG_HIDE_EVER_GRANDE_POKEMON_CENTER_1F_SCOTT
end
```
### EverGrandeCity_SidneysRoom_OnLoad
```
call_if_set FLAG_DEFEATED_ELITE_4_SIDNEY, EverGrandeCity_SidneysRoom_EventScript_ResetAdvanceToNextRoom
call_if_eq VAR_ELITE_4_STATE, 1, EverGrandeCity_SidneysRoom_EventScript_CloseDoor
end
```
### EverGrandeCity_SidneysRoom_EventScript_ResetAdvanceToNextRoom
```
call PokemonLeague_EliteFour_EventScript_ResetAdvanceToNextRoom
return
```
### EverGrandeCity_SidneysRoom_EventScript_CloseDoor
```
call PokemonLeague_EliteFour_EventScript_CloseDoor
return
```
### EverGrandeCity_SidneysRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, EverGrandeCity_SidneysRoom_EventScript_PlayerTurnNorth
```
### EverGrandeCity_SidneysRoom_EventScript_PlayerTurnNorth
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### EverGrandeCity_SidneysRoom_OnFrame
```
map_script_2 VAR_ELITE_4_STATE, 0, EverGrandeCity_SidneysRoom_EventScript_WalkInCloseDoor
```
### EverGrandeCity_SidneysRoom_EventScript_WalkInCloseDoor
```
lockall
call PokemonLeague_EliteFour_EventScript_WalkInCloseDoor
setvar VAR_ELITE_4_STATE, 1
releaseall
end
```
### EverGrandeCity_SidneysRoom_EventScript_Sidney
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_ELITE_4_SIDNEY, EverGrandeCity_SidneysRoom_EventScript_PostBattleSpeech
playbgm MUS_ENCOUNTER_ELITE_FOUR, FALSE
msgbox EverGrandeCity_SidneysRoom_Text_IntroSpeech, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_SIDNEY, EverGrandeCity_SidneysRoom_Text_Defeat
goto EverGrandeCity_SidneysRoom_EventScript_Defeated
end
```
### EverGrandeCity_SidneysRoom_EventScript_PostBattleSpeech
```
msgbox EverGrandeCity_SidneysRoom_Text_PostBattleSpeech, MSGBOX_DEFAULT
release
end
```
### EverGrandeCity_SidneysRoom_EventScript_Defeated
```
setflag FLAG_DEFEATED_ELITE_4_SIDNEY
call PokemonLeague_EliteFour_SetAdvanceToNextRoomMetatiles
msgbox EverGrandeCity_SidneysRoom_Text_PostBattleSpeech, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### EverGrandeCity_SidneysRoom_Text_IntroSpeech
```
Welcome, challenger!\nI'm SIDNEY of the ELITE FOUR.\pI like that look you're giving me.\nI guess you'll give me a good match.\lThat's good! Looking real good!\pAll right! You and me, let's enjoy\na battle that can only be staged\lhere in the POKéMON LEAGUE!$
```
### EverGrandeCity_SidneysRoom_Text_Defeat
```
Well, how do you like that? I lost!\nEh, it was fun, so it doesn't matter.$
```
### EverGrandeCity_SidneysRoom_Text_PostBattleSpeech
```
Well, listen to what this loser has\nto say.\pYou've got what it takes to go far.\nNow, go on to the next room and enjoy\lyour next battle!$
```

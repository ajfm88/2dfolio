# EverGrandeCity_GlaciasRoom

## Metadata
- **id**: `MAP_EVER_GRANDE_CITY_GLACIAS_ROOM`
- **layout**: `LAYOUT_EVER_GRANDE_CITY_GLACIAS_ROOM`
- **music**: `MUS_VICTORY_ROAD`
- **region_map_section**: `MAPSEC_EVER_GRANDE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GLACIA`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GLACIA` | 6,5 | `MOVEMENT_TYPE_FACE_DOWN` | `EverGrandeCity_GlaciasRoom_EventScript_Glacia` | `0` |

## Warps (2)
- #0 (6,13) → `MAP_EVER_GRANDE_CITY_HALL2` warp #1
- #1 (6,2) → `MAP_EVER_GRANDE_CITY_HALL3` warp #0

## Referenced flags (1)
- `FLAG_DEFEATED_ELITE_4_GLACIA`

## Referenced variables (2)
- `VAR_ELITE_4_STATE`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### data/scripts/elite_four.inc
- `PokemonLeague_EliteFour_EventScript_CloseDoor`
- `PokemonLeague_EliteFour_EventScript_ResetAdvanceToNextRoom`
- `PokemonLeague_EliteFour_EventScript_WalkInCloseDoor`
- `PokemonLeague_EliteFour_SetAdvanceToNextRoomMetatiles`

## Scripts (11)
### EverGrandeCity_GlaciasRoom_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, EverGrandeCity_GlaciasRoom_OnFrame
map_script MAP_SCRIPT_ON_LOAD, EverGrandeCity_GlaciasRoom_OnLoad
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, EverGrandeCity_GlaciasRoom_OnWarp
```
### EverGrandeCity_GlaciasRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, EverGrandeCity_GlaciasRoom_EventScript_PlayerTurnNorth
```
### EverGrandeCity_GlaciasRoom_EventScript_PlayerTurnNorth
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### EverGrandeCity_GlaciasRoom_OnFrame
```
map_script_2 VAR_ELITE_4_STATE, 2, EverGrandeCity_GlaciasRoom_EventScript_WalkInCloseDoor
```
### EverGrandeCity_GlaciasRoom_EventScript_WalkInCloseDoor
```
lockall
call PokemonLeague_EliteFour_EventScript_WalkInCloseDoor
setvar VAR_ELITE_4_STATE, 3
releaseall
end
```
### EverGrandeCity_GlaciasRoom_OnLoad
```
call_if_set FLAG_DEFEATED_ELITE_4_GLACIA, EverGrandeCity_GlaciasRoom_EventScript_ResetAdvanceToNextRoom
call_if_eq VAR_ELITE_4_STATE, 3, EverGrandeCity_GlaciasRoom_EventScript_CloseDoor
end
```
### EverGrandeCity_GlaciasRoom_EventScript_ResetAdvanceToNextRoom
```
call PokemonLeague_EliteFour_EventScript_ResetAdvanceToNextRoom
return
```
### EverGrandeCity_GlaciasRoom_EventScript_CloseDoor
```
call PokemonLeague_EliteFour_EventScript_CloseDoor
return
```
### EverGrandeCity_GlaciasRoom_EventScript_Glacia
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_ELITE_4_GLACIA, EverGrandeCity_GlaciasRoom_EventScript_PostBattleSpeech
playbgm MUS_ENCOUNTER_ELITE_FOUR, FALSE
msgbox EverGrandeCity_GlaciasRoom_Text_IntroSpeech, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_GLACIA, EverGrandeCity_GlaciasRoom_Text_Defeat
goto EverGrandeCity_GlaciasRoom_EventScript_Defeated
end
```
### EverGrandeCity_GlaciasRoom_EventScript_PostBattleSpeech
```
msgbox EverGrandeCity_GlaciasRoom_Text_PostBattleSpeech, MSGBOX_DEFAULT
release
end
```
### EverGrandeCity_GlaciasRoom_EventScript_Defeated
```
setflag FLAG_DEFEATED_ELITE_4_GLACIA
call PokemonLeague_EliteFour_SetAdvanceToNextRoomMetatiles
msgbox EverGrandeCity_GlaciasRoom_Text_PostBattleSpeech, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### EverGrandeCity_GlaciasRoom_Text_IntroSpeech
```
Welcome, my name is GLACIA\nof the ELITE FOUR.\pI've traveled from afar to HOENN\nso that I may hone my ice skills.\pBut all I have seen are challenges by\nweak TRAINERS and their POKéMON.\pWhat about you?\pIt would please me to no end if I could\ngo all out against you!$
```
### EverGrandeCity_GlaciasRoom_Text_Defeat
```
You and your POKéMON…\nHow hot your spirits burn!\pThe all-consuming heat overwhelms.\pIt's no surprise that my icy skills\nfailed to harm you.$
```
### EverGrandeCity_GlaciasRoom_Text_PostBattleSpeech
```
Advance to the next room.\pAnd there, confirm the truly fearsome\nside of the POKéMON LEAGUE.$
```

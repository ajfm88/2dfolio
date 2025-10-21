# MauvilleCity_PokemonCenter_2F

## Metadata
- **id**: `MAP_MAUVILLE_CITY_POKEMON_CENTER_2F`
- **layout**: `LAYOUT_POKEMON_CENTER_2F`
- **music**: `MUS_POKE_CENTER`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_TEALA` | 6,2 | `MOVEMENT_TYPE_FACE_DOWN` | `Common_EventScript_UnionRoomAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_TEALA` | 2,2 | `MOVEMENT_TYPE_FACE_DOWN` | `Common_EventScript_WirelessClubAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_TEALA` | 10,2 | `MOVEMENT_TYPE_FACE_DOWN` | `Common_EventScript_DirectCornerAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_MYSTERY_GIFT_MAN` | 1,2 | `MOVEMENT_TYPE_FACE_DOWN` | `CableClub_EventScript_MysteryGiftMan` | `FLAG_HIDE_POKEMON_CENTER_2F_MYSTERY_GIFT_MAN` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 8,8 | `MOVEMENT_TYPE_FACE_UP` | `MauvilleCity_PokemonCenter_2F_EventScript_Youngster` | `0` |

## Warps (3)
- #0 (1,6) → `MAP_MAUVILLE_CITY_POKEMON_CENTER_1F` warp #2
- #1 (5,1) → `MAP_UNION_ROOM` warp #0
- #2 (9,1) → `MAP_TRADE_CENTER` warp #0

## External labels called (resolved via _common.json or orphans)
### data/scripts/cable_club.inc
- `CableClub_EventScript_Colosseum`
- `CableClub_EventScript_RecordCorner`
- `CableClub_EventScript_TradeCenter`

## Scripts (5)
### MauvilleCity_PokemonCenter_2F_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, CableClub_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, CableClub_OnWarp
map_script MAP_SCRIPT_ON_LOAD, CableClub_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, CableClub_OnTransition
```
### MauvilleCity_PokemonCenter_2F_EventScript_Colosseum
```
call CableClub_EventScript_Colosseum
end
```
### MauvilleCity_PokemonCenter_2F_EventScript_TradeCenter
```
call CableClub_EventScript_TradeCenter
end
```
### MauvilleCity_PokemonCenter_2F_EventScript_RecordCorner
```
call CableClub_EventScript_RecordCorner
end
```
### MauvilleCity_PokemonCenter_2F_EventScript_Youngster
```
msgbox MauvilleCity_PokemonCenter_2F_Text_Youngster, MSGBOX_NPC
end
```

## Texts (1)
### MauvilleCity_PokemonCenter_2F_Text_Youngster
```
Did you know that you can link battle\nat the COLOSSEUM here?\pThey put up your record on the wall\nfor everyone to see.\pIt's embarrassing if you lose more\noften than you win…$
```

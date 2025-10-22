# Route108

## Metadata
- **id**: `MAP_ROUTE108`
- **layout**: `LAYOUT_ROUTE108`
- **music**: `MUS_ROUTE104`
- **region_map_section**: `MAPSEC_ROUTE_108`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- left (offset 0) → `MAP_ROUTE107`
- right (offset -40) → `MAP_ROUTE109`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SWIMMER_M` | 52,13 | `MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_DOWN_RIGHT` | `Route108_EventScript_Jerome` | `0` |
| `` | `OBJ_EVENT_GFX_SWIMMER_F` | 35,12 | `MOVEMENT_TYPE_FACE_DOWN_AND_UP` | `Route108_EventScript_Tara` | `0` |
| `` | `OBJ_EVENT_GFX_SWIMMER_M` | 13,13 | `MOVEMENT_TYPE_ROTATE_CLOCKWISE` | `Route108_EventScript_Matthew` | `0` |
| `` | `OBJ_EVENT_GFX_SWIMMER_F` | 8,7 | `MOVEMENT_TYPE_FACE_DOWN_UP_AND_RIGHT` | `Route108_EventScript_Missy` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 41,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route108_EventScript_Carolina` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 43,5 | `MOVEMENT_TYPE_FACE_LEFT` | `Route108_EventScript_Cory` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 42,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route108_EventScript_ItemStarPiece` | `FLAG_ITEM_ROUTE_108_STAR_PIECE` |

## Warps (1)
- #0 (29,6) → `MAP_ABANDONED_SHIP_DECK` warp #0

## BG events / signs (1)
- (38,14) [hidden_item] → ``

## Referenced variables (1)
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Route108_Text_CarolinaPostBattle`
- `Route108_Text_CoryPostBattle`
- `Route108_Text_CoryRegister`
- `Route108_Text_CoryRematchPostBattle`
- `Route108_Text_JeromePostBattle`
- `Route108_Text_MatthewPostBattle`
- `Route108_Text_MissyPostBattle`
- `Route108_Text_TaraPostBattle`

## Scripts (8)
### Route108_EventScript_Jerome
```
trainerbattle_single TRAINER_JEROME, Route108_Text_JeromeIntro, Route108_Text_JeromeDefeated
msgbox Route108_Text_JeromePostBattle, MSGBOX_AUTOCLOSE
end
```
### Route108_EventScript_Matthew
```
trainerbattle_single TRAINER_MATTHEW, Route108_Text_MatthewIntro, Route108_Text_MatthewDefeated
msgbox Route108_Text_MatthewPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route108_EventScript_Tara
```
trainerbattle_single TRAINER_TARA, Route108_Text_TaraIntro, Route108_Text_TaraDefeated
msgbox Route108_Text_TaraPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route108_EventScript_Missy
```
trainerbattle_single TRAINER_MISSY, Route108_Text_MissyIntro, Route108_Text_MissyDefeated
msgbox Route108_Text_MissyPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route108_EventScript_Carolina
```
trainerbattle_single TRAINER_CAROLINA, Route108_Text_CarolinaIntro, Route108_Text_CarolinaDefeated
msgbox Route108_Text_CarolinaPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route108_EventScript_Cory
```
trainerbattle_single TRAINER_CORY_1, Route108_Text_CoryIntro, Route108_Text_CoryDefeated, Route108_EventScript_CoryRegisterMatchCallAfterBattle
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route108_EventScript_CoryRematch
msgbox Route108_Text_CoryPostBattle, MSGBOX_DEFAULT
release
end
```
### Route108_EventScript_CoryRegisterMatchCallAfterBattle
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox Route108_Text_CoryRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_CORY_1
release
end
```
### Route108_EventScript_CoryRematch
```
trainerbattle_rematch TRAINER_CORY_1, Route108_Text_CoryRematchIntro, Route108_Text_CoryRematchDefeated
msgbox Route108_Text_CoryRematchPostBattle, MSGBOX_AUTOCLOSE
end
```

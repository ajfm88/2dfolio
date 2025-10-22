# Route110_TrickHousePuzzle3

## Metadata
- **id**: `MAP_ROUTE110_TRICK_HOUSE_PUZZLE3`
- **layout**: `LAYOUT_ROUTE110_TRICK_HOUSE_PUZZLE3`
- **music**: `MUS_TRICK_HOUSE`
- **region_map_section**: `MAPSEC_ROUTE_110`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_CAMPER` | 7,19 | `MOVEMENT_TYPE_FACE_DOWN` | `Route110_TrickHousePuzzle3_EventScript_Justin` | `0` |
| `` | `OBJ_EVENT_GFX_PICNICKER` | 4,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route110_TrickHousePuzzle3_EventScript_Martha` | `0` |
| `` | `OBJ_EVENT_GFX_HIKER` | 10,10 | `MOVEMENT_TYPE_FACE_DOWN` | `Route110_TrickHousePuzzle3_EventScript_Alan` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 1,2 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route110_TrickHousePuzzle3_EventScript_ItemWoodMail` | `FLAG_ITEM_TRICK_HOUSE_PUZZLE_3_WOOD_MAIL` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 4,2 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route110_TrickHousePuzzle3_EventScript_ItemShadowMail` | `FLAG_ITEM_TRICK_HOUSE_PUZZLE_3_SHADOW_MAIL` |
| `` | `OBJ_EVENT_GFX_BREAKABLE_ROCK` | 1,20 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_RockSmash` | `FLAG_TEMP_15` |
| `` | `OBJ_EVENT_GFX_BREAKABLE_ROCK` | 2,21 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_RockSmash` | `FLAG_TEMP_16` |

## Warps (3)
- #0 (0,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #1 (1,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #2 (13,1) → `MAP_ROUTE110_TRICK_HOUSE_END` warp #0

## Coord events / triggers (4)
- (4,14) → `Route110_TrickHousePuzzle3_EventScript_Button1` (if `VAR_TEMP_1` == `0`)
- (3,11) → `Route110_TrickHousePuzzle3_EventScript_Button2` (if `VAR_TEMP_2` == `0`)
- (12,5) → `Route110_TrickHousePuzzle3_EventScript_Button3` (if `VAR_TEMP_3` == `0`)
- (8,2) → `Route110_TrickHousePuzzle3_EventScript_Button4` (if `VAR_TEMP_4` == `0`)

## BG events / signs (1)
- (0,14) [sign] → `Route110_TrickHousePuzzle3_EventScript_Scroll`

## Referenced variables (7)
- `VAR_TEMP_1`
- `VAR_TEMP_2`
- `VAR_TEMP_3`
- `VAR_TEMP_4`
- `VAR_TEMP_8`
- `VAR_TEMP_9`
- `VAR_TRICK_HOUSE_PUZZLE_3_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Route110_TrickHousePuzzle_EventScript_FoundScroll`
- `Route110_TrickHousePuzzle_EventScript_ReadScrollAgain`

## Scripts (28)
### Route110_TrickHousePuzzle3_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, Route110_TrickHousePuzzle3_OnResume
map_script MAP_SCRIPT_ON_TRANSITION, Route110_TrickHousePuzzle3_OnTransition
```
### Route110_TrickHousePuzzle3_OnResume
```
call Route110_TrickHousePuzzle3_EventScript_UpdateButtonMetatiles
call_if_eq VAR_TEMP_9, 0, Route110_TrickHousePuzzle3_EventScript_SetDoorsState0
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle3_EventScript_SetDoorsState1
end
```
### Route110_TrickHousePuzzle3_OnTransition
```
setvar VAR_TEMP_1, 0
setvar VAR_TEMP_2, 0
setvar VAR_TEMP_3, 0
setvar VAR_TEMP_4, 0
setvar VAR_TEMP_8, 0
setvar VAR_TEMP_9, 0
end
```
### Route110_TrickHousePuzzle3_EventScript_UpdateButtonMetatiles
```
setmetatile 4, 14, METATILE_TrickHousePuzzle_Button_Up, FALSE
setmetatile 3, 11, METATILE_TrickHousePuzzle_Button_Up, FALSE
setmetatile 12, 5, METATILE_TrickHousePuzzle_Button_Up, FALSE
setmetatile 8, 2, METATILE_TrickHousePuzzle_Button_Up, FALSE
call_if_eq VAR_TEMP_8, 1, Route110_TrickHousePuzzle3_EventScript_PressedButton1Metatile
call_if_eq VAR_TEMP_8, 2, Route110_TrickHousePuzzle3_EventScript_PressedButton2Metatile
call_if_eq VAR_TEMP_8, 3, Route110_TrickHousePuzzle3_EventScript_PressedButton3Metatile
call_if_eq VAR_TEMP_8, 4, Route110_TrickHousePuzzle3_EventScript_PressedButton4Metatile
return
```
### Route110_TrickHousePuzzle3_EventScript_PressedButton1Metatile
```
setmetatile 4, 14, METATILE_TrickHousePuzzle_Button_Pressed, FALSE
return
```
### Route110_TrickHousePuzzle3_EventScript_PressedButton2Metatile
```
setmetatile 3, 11, METATILE_TrickHousePuzzle_Button_Pressed, FALSE
return
```
### Route110_TrickHousePuzzle3_EventScript_PressedButton3Metatile
```
setmetatile 12, 5, METATILE_TrickHousePuzzle_Button_Pressed, FALSE
return
```
### Route110_TrickHousePuzzle3_EventScript_PressedButton4Metatile
```
setmetatile 8, 2, METATILE_TrickHousePuzzle_Button_Pressed, FALSE
return
```
### Route110_TrickHousePuzzle3_EventScript_SetDoorsState0
```
setmetatile 1, 6, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile0, FALSE
setmetatile 2, 6, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile1, FALSE
setmetatile 1, 7, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile2, FALSE
setmetatile 2, 7, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile3, FALSE
setmetatile 1, 9, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile0, FALSE
setmetatile 2, 9, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile1, FALSE
setmetatile 1, 10, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile2, FALSE
setmetatile 2, 10, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile3, FALSE
setmetatile 4, 15, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile0, FALSE
setmetatile 5, 15, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile1, FALSE
setmetatile 4, 16, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile2, FALSE
setmetatile 5, 16, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile3, FALSE
setmetatile 13, 9, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile0, FALSE
setmetatile 14, 9, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile1, FALSE
setmetatile 13, 10, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile2, FALSE
setmetatile 14, 10, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile3, FALSE
setmetatile 13, 15, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile0, FALSE
setmetatile 14, 15, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile1, FALSE
setmetatile 13, 16, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile2, FALSE
setmetatile 14, 16, METATILE_TrickHousePuzzle_BlueDoorH_Open_Tile3, FALSE
setmetatile 3, 7, METATILE_TrickHousePuzzle_BlueDoorV_Retracted, TRUE
setmetatile 3, 8, METATILE_TrickHousePuzzle_Floor_ShadowTop, FALSE
setmetatile 3, 13, METATILE_TrickHousePuzzle_BlueDoorV_Retracted, TRUE
setmetatile 3, 14, METATILE_TrickHousePuzzle_Floor_ShadowTop, FALSE
setmetatile 6, 4, METATILE_TrickHousePuzzle_BlueDoorV_Retracted, TRUE
setmetatile 6, 5, METATILE_TrickHousePuzzle_Floor_ShadowTop, FALSE
setmetatile 9, 16, METATILE_TrickHousePuzzle_BlueDoorV_Retracted, TRUE
setmetatile 9, 17, METATILE_TrickHousePuzzle_Floor_ShadowTop, FALSE
setmetatile 12, 7, METATILE_TrickHousePuzzle_BlueDoorV_Retracted, TRUE
setmetatile 12, 8, METATILE_TrickHousePuzzle_Floor_ShadowTop, FALSE
setmetatile 1, 3, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 2, 3, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 1, 4, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 2, 4, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 1, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 2, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 1, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 2, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 4, 6, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 5, 6, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 4, 7, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 5, 7, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 4, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 5, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 4, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 5, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 4, 18, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 5, 18, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 4, 19, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 5, 19, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 7, 9, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 8, 9, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 7, 10, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 8, 10, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 10, 6, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 11, 6, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 10, 7, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 11, 7, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 10, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 11, 12, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 10, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 11, 13, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 10, 18, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 11, 18, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 10, 19, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 11, 19, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 13, 3, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile0, FALSE
setmetatile 14, 3, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile1, FALSE
setmetatile 13, 4, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile2, TRUE
setmetatile 14, 4, METATILE_TrickHousePuzzle_RedDoorH_Closed_Tile3, TRUE
setmetatile 3, 16, METATILE_TrickHousePuzzle_RedDoorV_Open0, TRUE
setmetatile 3, 17, METATILE_TrickHousePuzzle_RedDoorV_Open1, TRUE
setmetatile 9, 4, METATILE_TrickHousePuzzle_RedDoorV_Open0, TRUE
setmetatile 9, 5, METATILE_TrickHousePuzzle_RedDoorV_Open1, TRUE
return
```
### Route110_TrickHousePuzzle3_EventScript_SetDoorsState1
```
setmetatile 1, 6, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile0, FALSE
setmetatile 2, 6, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile1, FALSE
setmetatile 1, 7, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile2, TRUE
setmetatile 2, 7, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile3, TRUE
setmetatile 1, 9, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile0, FALSE
setmetatile 2, 9, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile1, FALSE
setmetatile 1, 10, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile2, TRUE
setmetatile 2, 10, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile3, TRUE
setmetatile 4, 15, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile0, FALSE
setmetatile 5, 15, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile1, FALSE
setmetatile 4, 16, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile2, TRUE
setmetatile 5, 16, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile3, TRUE
setmetatile 13, 9, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile0, FALSE
setmetatile 14, 9, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile1, FALSE
setmetatile 13, 10, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile2, TRUE
setmetatile 14, 10, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile3, TRUE
setmetatile 13, 15, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile0, FALSE
setmetatile 14, 15, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile1, FALSE
setmetatile 13, 16, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile2, TRUE
setmetatile 14, 16, METATILE_TrickHousePuzzle_BlueDoorH_Closed_Tile3, TRUE
setmetatile 3, 7, METATILE_TrickHousePuzzle_BlueDoorV_Open0, TRUE
setmetatile 3, 8, METATILE_TrickHousePuzzle_BlueDoorV_Open1, TRUE
setmetatile 3, 13, METATILE_TrickHousePuzzle_BlueDoorV_Open0, TRUE
setmetatile 3, 14, METATILE_TrickHousePuzzle_BlueDoorV_Open1, TRUE
setmetatile 6, 4, METATILE_TrickHousePuzzle_BlueDoorV_Open0, TRUE
setmetatile 6, 5, METATILE_TrickHousePuzzle_BlueDoorV_Open1, TRUE
setmetatile 9, 16, METATILE_TrickHousePuzzle_BlueDoorV_Open0, TRUE
setmetatile 9, 17, METATILE_TrickHousePuzzle_BlueDoorV_Open1, TRUE
setmetatile 12, 7, METATILE_TrickHousePuzzle_BlueDoorV_Open0, TRUE
setmetatile 12, 8, METATILE_TrickHousePuzzle_BlueDoorV_Open1, TRUE
setmetatile 1, 3, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 2, 3, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 1, 4, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 2, 4, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 1, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 2, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 1, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 2, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 4, 6, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 5, 6, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 4, 7, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 5, 7, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 4, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 5, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 4, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 5, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 4, 18, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 5, 18, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 4, 19, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 5, 19, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 7, 9, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 8, 9, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 7, 10, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 8, 10, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 10, 6, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 11, 6, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 10, 7, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 11, 7, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 10, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 11, 12, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 10, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 11, 13, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 10, 18, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 11, 18, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 10, 19, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 11, 19, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 13, 3, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile0, FALSE
setmetatile 14, 3, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile1, FALSE
setmetatile 13, 4, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile2, FALSE
setmetatile 14, 4, METATILE_TrickHousePuzzle_RedDoorH_Open_Tile3, FALSE
setmetatile 3, 16, METATILE_TrickHousePuzzle_RedDoorV_Retracted, TRUE
setmetatile 3, 17, METATILE_TrickHousePuzzle_Floor_ShadowTop_Alt, FALSE
setmetatile 9, 4, METATILE_TrickHousePuzzle_RedDoorV_Retracted, TRUE
setmetatile 9, 5, METATILE_TrickHousePuzzle_Floor_ShadowTop_Alt, FALSE
return
```
### Route110_TrickHousePuzzle3_EventScript_Button1
```
lockall
setvar VAR_TEMP_8, 1
goto Route110_TrickHousePuzzle3_EventScript_PressButton
end
```
### Route110_TrickHousePuzzle3_EventScript_Button2
```
lockall
setvar VAR_TEMP_8, 2
goto Route110_TrickHousePuzzle3_EventScript_PressButton
end
```
### Route110_TrickHousePuzzle3_EventScript_Button3
```
lockall
setvar VAR_TEMP_8, 3
goto Route110_TrickHousePuzzle3_EventScript_PressButton
end
```
### Route110_TrickHousePuzzle3_EventScript_Button4
```
lockall
setvar VAR_TEMP_8, 4
goto Route110_TrickHousePuzzle3_EventScript_PressButton
end
```
### Route110_TrickHousePuzzle3_EventScript_PressButton
```
call Route110_TrickHousePuzzle3_EventScript_SetButton
playse SE_PIN
call Route110_TrickHousePuzzle3_EventScript_UpdateButtonMetatiles
goto Route110_TrickHousePuzzle3_EventScript_AlternateDoors
end
```
### Route110_TrickHousePuzzle3_EventScript_SetButton
```
setvar VAR_TEMP_1, 0
setvar VAR_TEMP_2, 0
setvar VAR_TEMP_3, 0
setvar VAR_TEMP_4, 0
call_if_eq VAR_TEMP_8, 1, Route110_TrickHousePuzzle3_EventScript_SetButton1
call_if_eq VAR_TEMP_8, 2, Route110_TrickHousePuzzle3_EventScript_SetButton2
call_if_eq VAR_TEMP_8, 3, Route110_TrickHousePuzzle3_EventScript_SetButton3
call_if_eq VAR_TEMP_8, 4, Route110_TrickHousePuzzle3_EventScript_SetButton4
return
```
### Route110_TrickHousePuzzle3_EventScript_SetButton1
```
setvar VAR_TEMP_1, 1
return
```
### Route110_TrickHousePuzzle3_EventScript_SetButton2
```
setvar VAR_TEMP_2, 1
return
```
### Route110_TrickHousePuzzle3_EventScript_SetButton3
```
setvar VAR_TEMP_3, 1
return
```
### Route110_TrickHousePuzzle3_EventScript_SetButton4
```
setvar VAR_TEMP_4, 1
return
```
### Route110_TrickHousePuzzle3_EventScript_AlternateDoors
```
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle3_EventScript_SetDoorsState0
call_if_eq VAR_TEMP_9, 0, Route110_TrickHousePuzzle3_EventScript_SetDoorsState1
special DrawWholeMapView
goto_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle3_EventScript_ClearAltDoorState
goto_if_eq VAR_TEMP_9, 0, Route110_TrickHousePuzzle3_EventScript_SetAltDoorState
end
```
### Route110_TrickHousePuzzle3_EventScript_ClearAltDoorState
```
setvar VAR_TEMP_9, 0
releaseall
end
```
### Route110_TrickHousePuzzle3_EventScript_SetAltDoorState
```
setvar VAR_TEMP_9, 1
releaseall
end
```
### Route110_TrickHousePuzzle3_EventScript_Scroll
```
lockall
goto_if_eq VAR_TRICK_HOUSE_PUZZLE_3_STATE, 0, Route110_TrickHousePuzzle3_EventScript_FoundScroll
goto Route110_TrickHousePuzzle_EventScript_ReadScrollAgain
end
```
### Route110_TrickHousePuzzle3_EventScript_FoundScroll
```
setvar VAR_TRICK_HOUSE_PUZZLE_3_STATE, 1
goto Route110_TrickHousePuzzle_EventScript_FoundScroll
end
```
### Route110_TrickHousePuzzle3_EventScript_Justin
```
trainerbattle_single TRAINER_JUSTIN, Route110_TrickHousePuzzle3_Text_JustinIntro, Route110_TrickHousePuzzle3_Text_JustinDefeat
msgbox Route110_TrickHousePuzzle3_Text_JustinPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route110_TrickHousePuzzle3_EventScript_Martha
```
trainerbattle_single TRAINER_MARTHA, Route110_TrickHousePuzzle3_Text_MarthaIntro, Route110_TrickHousePuzzle3_Text_MarthaDefeat
msgbox Route110_TrickHousePuzzle3_Text_MarthaPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route110_TrickHousePuzzle3_EventScript_Alan
```
trainerbattle_single TRAINER_ALAN, Route110_TrickHousePuzzle3_Text_AlanIntro, Route110_TrickHousePuzzle3_Text_AlanDefeat
msgbox Route110_TrickHousePuzzle3_Text_AlanPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (10)
### Route110_TrickHousePuzzle3_Text_WroteSecretCodeLockOpened
```
{PLAYER} wrote down the secret code\non the door.\p“TRICK MASTER is coveted.”\n… … … … … … … …\pThe lock clicked open!$
```
### Route110_TrickHousePuzzle3_Text_JustinIntro
```
I keep coming back to this same place!$
```
### Route110_TrickHousePuzzle3_Text_JustinDefeat
```
I'm already having trouble, and then\nyou have to beat me? It's not fair!$
```
### Route110_TrickHousePuzzle3_Text_JustinPostBattle
```
It's full of doors here!\nIt's too small and dark in here! Help!$
```
### Route110_TrickHousePuzzle3_Text_MarthaIntro
```
I don't know what's going on here.\nI'm starting to feel sad…$
```
### Route110_TrickHousePuzzle3_Text_MarthaDefeat
```
You… You're awful!$
```
### Route110_TrickHousePuzzle3_Text_MarthaPostBattle
```
I know I'm weak!\nAnd, I have no sense of direction!$
```
### Route110_TrickHousePuzzle3_Text_AlanIntro
```
I don't get it. What would anyone want\nwith a house this bizarre?$
```
### Route110_TrickHousePuzzle3_Text_AlanDefeat
```
I don't get it.\nHow did I lose?$
```
### Route110_TrickHousePuzzle3_Text_AlanPostBattle
```
I don't get it.\nHow many traps are in this house?\pYou may be the one to solve that.$
```

# Route110_TrickHousePuzzle5

## Metadata
- **id**: `MAP_ROUTE110_TRICK_HOUSE_PUZZLE5`
- **layout**: `LAYOUT_ROUTE110_TRICK_HOUSE_PUZZLE5`
- **music**: `MUS_TRICK_HOUSE`
- **region_map_section**: `MAPSEC_ROUTE_110`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MECHADOLL_1` | `OBJ_EVENT_GFX_MAN_1` | 6,17 | `MOVEMENT_TYPE_FACE_LEFT` | `Route110_TrickHousePuzzle5_EventScript_Mechadoll1` | `0` |
| `LOCALID_MECHADOLL_2` | `OBJ_EVENT_GFX_MAN_1` | 0,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route110_TrickHousePuzzle5_EventScript_Mechadoll2` | `0` |
| `LOCALID_MECHADOLL_3` | `OBJ_EVENT_GFX_MAN_1` | 14,10 | `MOVEMENT_TYPE_FACE_LEFT` | `Route110_TrickHousePuzzle5_EventScript_Mechadoll3` | `0` |
| `LOCALID_MECHADOLL_4` | `OBJ_EVENT_GFX_MAN_1` | 14,19 | `MOVEMENT_TYPE_FACE_LEFT` | `Route110_TrickHousePuzzle5_EventScript_Mechadoll4` | `0` |
| `LOCALID_MECHADOLL_5` | `OBJ_EVENT_GFX_MAN_1` | 10,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route110_TrickHousePuzzle5_EventScript_Mechadoll5` | `0` |

## Warps (3)
- #0 (0,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #1 (1,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #2 (13,1) → `MAP_ROUTE110_TRICK_HOUSE_END` warp #0

## Coord events / triggers (22)
- (5,17) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger0` (if `VAR_TEMP_1` == `0`)
- (4,17) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger1` (if `VAR_TEMP_1` == `0`)
- (3,17) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger2` (if `VAR_TEMP_1` == `0`)
- (2,17) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger3` (if `VAR_TEMP_1` == `0`)
- (1,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger0` (if `VAR_TEMP_2` == `0`)
- (2,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger1` (if `VAR_TEMP_2` == `0`)
- (13,10) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger0` (if `VAR_TEMP_3` == `0`)
- (12,10) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger1` (if `VAR_TEMP_3` == `0`)
- (11,10) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger2` (if `VAR_TEMP_3` == `0`)
- (13,19) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger0` (if `VAR_TEMP_4` == `0`)
- (12,19) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger1` (if `VAR_TEMP_4` == `0`)
- (11,4) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll5Trigger0` (if `VAR_TEMP_5` == `0`)
- (1,17) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger4` (if `VAR_TEMP_1` == `0`)
- (3,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger2` (if `VAR_TEMP_2` == `0`)
- (4,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger3` (if `VAR_TEMP_2` == `0`)
- (5,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger4` (if `VAR_TEMP_2` == `0`)
- (6,7) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger5` (if `VAR_TEMP_2` == `0`)
- (10,10) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger3` (if `VAR_TEMP_3` == `0`)
- (9,10) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger4` (if `VAR_TEMP_3` == `0`)
- (11,19) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger2` (if `VAR_TEMP_4` == `0`)
- (10,19) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger3` (if `VAR_TEMP_4` == `0`)
- (9,19) → `Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger4` (if `VAR_TEMP_4` == `0`)

## BG events / signs (1)
- (11,21) [sign] → `Route110_TrickHousePuzzle5_EventScript_Scroll`

## Referenced variables (9)
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_2`
- `VAR_TEMP_3`
- `VAR_TEMP_4`
- `VAR_TEMP_5`
- `VAR_TEMP_8`
- `VAR_TEMP_9`
- `VAR_TRICK_HOUSE_PUZZLE_5_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Route110_TrickHousePuzzle_EventScript_FoundScroll`
- `Route110_TrickHousePuzzle_EventScript_ReadScrollAgain`

## Scripts (126)
### Route110_TrickHousePuzzle5_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route110_TrickHousePuzzle5_OnTransition
```
### Route110_TrickHousePuzzle5_OnTransition
```
setvar VAR_TEMP_1, 0
setvar VAR_TEMP_2, 0
setvar VAR_TEMP_3, 0
setvar VAR_TEMP_4, 0
setvar VAR_TEMP_5, 0
setvar VAR_TEMP_8, 0
end
```
### Route110_TrickHousePuzzle5_EventScript_Scroll
```
lockall
goto_if_eq VAR_TRICK_HOUSE_PUZZLE_5_STATE, 0, Route110_TrickHousePuzzle5_EventScript_FoundScroll
goto Route110_TrickHousePuzzle_EventScript_ReadScrollAgain
end
```
### Route110_TrickHousePuzzle5_EventScript_FoundScroll
```
setvar VAR_TRICK_HOUSE_PUZZLE_5_STATE, 1
goto Route110_TrickHousePuzzle_EventScript_FoundScroll
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1
```
lockall
applymovement LOCALID_MECHADOLL_1, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_TEMP_1, 1, Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2
```
lockall
applymovement LOCALID_MECHADOLL_2, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_TEMP_2, 1, Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3
```
lockall
applymovement LOCALID_MECHADOLL_3, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_TEMP_3, 1, Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4
```
lockall
applymovement LOCALID_MECHADOLL_4, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_TEMP_4, 1, Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5
```
lockall
applymovement LOCALID_MECHADOLL_5, Common_Movement_FacePlayer
waitmovement 0
goto_if_eq VAR_TEMP_5, 1, Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll5Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger0
```
lockall
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger1
```
lockall
setvar VAR_TEMP_9, 1
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger2
```
lockall
setvar VAR_TEMP_9, 2
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger3
```
lockall
setvar VAR_TEMP_9, 3
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Trigger4
```
lockall
setvar VAR_TEMP_9, 4
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger0
```
lockall
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger1
```
lockall
setvar VAR_TEMP_9, 1
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger2
```
lockall
setvar VAR_TEMP_9, 2
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger3
```
lockall
setvar VAR_TEMP_9, 3
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger4
```
lockall
setvar VAR_TEMP_9, 4
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Trigger5
```
lockall
setvar VAR_TEMP_9, 5
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger0
```
lockall
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger1
```
lockall
setvar VAR_TEMP_9, 1
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger2
```
lockall
setvar VAR_TEMP_9, 2
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger3
```
lockall
setvar VAR_TEMP_9, 3
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Trigger4
```
lockall
setvar VAR_TEMP_9, 4
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger0
```
lockall
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger1
```
lockall
setvar VAR_TEMP_9, 1
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger2
```
lockall
setvar VAR_TEMP_9, 2
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger3
```
lockall
setvar VAR_TEMP_9, 3
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger4
```
lockall
setvar VAR_TEMP_9, 4
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Trigger5
```
lockall
setvar VAR_TEMP_9, 5
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5Trigger0
```
lockall
setvar VAR_TEMP_9, 0
goto Route110_TrickHousePuzzle5_EventScript_Mechadoll5Activate
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Activate
```
setvar VAR_TEMP_1, 1
setvar VAR_TEMP_8, LOCALID_MECHADOLL_1
playse SE_PIN
applymovement LOCALID_MECHADOLL_1, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MECHADOLL_1, Common_Movement_Delay48
waitmovement 0
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft1
call_if_eq VAR_TEMP_9, 2, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft2
call_if_eq VAR_TEMP_9, 3, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft3
call_if_eq VAR_TEMP_9, 4, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft4
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll1Intro, MSGBOX_DEFAULT
random 3
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz1
case 1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz2
case 2, Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz3
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Activate
```
setvar VAR_TEMP_2, 1
setvar VAR_TEMP_8, LOCALID_MECHADOLL_2
playse SE_PIN
applymovement LOCALID_MECHADOLL_2, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MECHADOLL_2, Common_Movement_Delay48
waitmovement 0
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight1
call_if_eq VAR_TEMP_9, 2, Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight2
call_if_eq VAR_TEMP_9, 3, Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight3
call_if_eq VAR_TEMP_9, 4, Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight4
call_if_eq VAR_TEMP_9, 5, Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight5
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll2Intro, MSGBOX_DEFAULT
random 3
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz1
case 1, Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz2
case 2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz3
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Activate
```
setvar VAR_TEMP_3, 1
setvar VAR_TEMP_8, LOCALID_MECHADOLL_3
playse SE_PIN
applymovement LOCALID_MECHADOLL_3, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MECHADOLL_3, Common_Movement_Delay48
waitmovement 0
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft1
call_if_eq VAR_TEMP_9, 2, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft2
call_if_eq VAR_TEMP_9, 3, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft3
call_if_eq VAR_TEMP_9, 4, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft4
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll3Intro, MSGBOX_DEFAULT
random 3
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz1
case 1, Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz2
case 2, Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz3
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Activate
```
setvar VAR_TEMP_4, 1
setvar VAR_TEMP_8, LOCALID_MECHADOLL_4
playse SE_PIN
applymovement LOCALID_MECHADOLL_4, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MECHADOLL_4, Common_Movement_Delay48
waitmovement 0
call_if_eq VAR_TEMP_9, 1, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft1
call_if_eq VAR_TEMP_9, 2, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft2
call_if_eq VAR_TEMP_9, 3, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft3
call_if_eq VAR_TEMP_9, 4, Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft4
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll4Intro, MSGBOX_DEFAULT
random 3
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz1
case 1, Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz2
case 2, Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz3
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5Activate
```
setvar VAR_TEMP_5, 1
setvar VAR_TEMP_8, LOCALID_MECHADOLL_5
playse SE_PIN
applymovement LOCALID_MECHADOLL_5, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MECHADOLL_5, Common_Movement_Delay48
waitmovement 0
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll5Intro, MSGBOX_DEFAULT
random 3
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz1
case 1, Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz2
case 2, Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz3
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz1
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz1, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL1_Q1, TRUE
switch VAR_RESULT
case 2, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz2
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz2, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL1_Q2, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1Quiz3
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz3, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL1_Q3, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz1
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz1, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL2_Q1, TRUE
switch VAR_RESULT
case 1, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz2
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz2, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL2_Q2, TRUE
switch VAR_RESULT
case 2, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2Quiz3
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz3, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL2_Q3, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz1
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz1, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL3_Q1, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz2
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz2, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL3_Q2, TRUE
switch VAR_RESULT
case 2, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3Quiz3
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz3, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL3_Q3, TRUE
switch VAR_RESULT
case 1, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz1
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz1, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL4_Q1, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz2
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz2, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL4_Q2, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4Quiz3
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz3, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL4_Q3, TRUE
switch VAR_RESULT
case 1, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz1
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz1, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL5_Q1, TRUE
switch VAR_RESULT
case 1, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz2
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz2, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL5_Q2, TRUE
switch VAR_RESULT
case 0, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5Quiz3
```
msgbox Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz3, MSGBOX_DEFAULT
multichoice 0, 0, MULTI_MECHADOLL5_Q3, TRUE
switch VAR_RESULT
case 2, Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
goto Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
end
```
### Route110_TrickHousePuzzle5_EventScript_IncorrectAnswer
```
waitse
playse SE_FAILURE
msgbox Route110_TrickHousePuzzle5_Text_DisappointmentError, MSGBOX_DEFAULT
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_MechadollShake
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_MechadollShake
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_MechadollShake
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_MechadollShake
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_MechadollShake
msgbox Route110_TrickHousePuzzle5_Text_Wahahahaha, MSGBOX_DEFAULT
waitmovement 0
msgbox Route110_TrickHousePuzzle5_Text_WaitForNextChallenge, MSGBOX_DEFAULT
closemessage
warp MAP_ROUTE110_TRICK_HOUSE_PUZZLE5, 0, 21
waitstate
releaseall
end
```
### Route110_TrickHousePuzzle5_EventScript_CorrectAnswer
```
waitse
playse SE_SUCCESS
goto Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
end
```
### Route110_TrickHousePuzzle5_EventScript_CorrectGoThrough
```
msgbox Route110_TrickHousePuzzle5_Text_CorrectGoThrough, MSGBOX_DEFAULT
releaseall
end
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft1
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft1
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft2
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft2
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft3
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft3
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft4
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft4
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkLeft5
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft5
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight1
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight1
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight1
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight2
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight2
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight2
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight3
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight3
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight3
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight4
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight4
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight4
return
```
### Route110_TrickHousePuzzle5_EventScript_MechadollWalkRight5
```
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight5
call_if_eq VAR_TEMP_8, LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight5
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft1
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkLeft1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft1
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkLeft1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft1
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkLeft1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft1
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkLeft1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft1
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkLeft1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft2
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkLeft2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft2
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkLeft2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft2
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkLeft2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft2
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkLeft2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft2
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkLeft2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft3
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkLeft3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft3
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkLeft3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft3
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkLeft3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft3
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkLeft3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft3
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkLeft3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft4
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkLeft4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft4
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkLeft4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft4
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkLeft4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft4
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkLeft4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft4
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkLeft4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkLeft5
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkLeft5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkLeft5
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkLeft5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkLeft5
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkLeft5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkLeft5
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkLeft5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkLeft5
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkLeft5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight1
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkRight1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight1
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkRight1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight1
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkRight1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight1
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkRight1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight1
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkRight1
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight2
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkRight2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight2
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkRight2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight2
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkRight2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight2
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkRight2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight2
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkRight2
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight3
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkRight3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight3
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkRight3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight3
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkRight3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight3
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkRight3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight3
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkRight3
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight4
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkRight4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight4
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkRight4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight4
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkRight4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight4
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkRight4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight4
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkRight4
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll1WalkRight5
```
applymovement LOCALID_MECHADOLL_1, Route110_TrickHousePuzzle5_Movement_WalkRight5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll2WalkRight5
```
applymovement LOCALID_MECHADOLL_2, Route110_TrickHousePuzzle5_Movement_WalkRight5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll3WalkRight5
```
applymovement LOCALID_MECHADOLL_3, Route110_TrickHousePuzzle5_Movement_WalkRight5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll4WalkRight5
```
applymovement LOCALID_MECHADOLL_4, Route110_TrickHousePuzzle5_Movement_WalkRight5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_EventScript_Mechadoll5WalkRight5
```
applymovement LOCALID_MECHADOLL_5, Route110_TrickHousePuzzle5_Movement_WalkRight5
waitmovement 0
return
```
### Route110_TrickHousePuzzle5_Movement_WalkLeft1
```
walk_left
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkLeft2
```
walk_left
walk_left
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkLeft3
```
walk_left
walk_left
walk_left
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkLeft4
```
walk_left
walk_left
walk_left
walk_left
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkLeft5
```
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkRight1
```
walk_right
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkRight2
```
walk_right
walk_right
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkRight3
```
walk_right
walk_right
walk_right
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkRight4
```
walk_right
walk_right
walk_right
walk_right
step_end
```
### Route110_TrickHousePuzzle5_Movement_WalkRight5
```
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### Route110_TrickHousePuzzle5_Movement_MechadollShake
```
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_left
delay_2
face_right
delay_2
face_down
step_end
```

## Texts (25)
### Route110_TrickHousePuzzle5_Text_WroteSecretCodeLockOpened
```
{PLAYER} wrote down the secret code\non the door.\p“TRICK MASTER is a genius.”\n… … … … … … … …\pThe lock clicked open!$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll1Intro
```
CLICKETY-CLACK…\nMECHADOLL 1 AM I!\pIF YOU ANSWER QUIZZES CORRECTLY,\nTHEN YOU WILL GO TO MECHADOLL 5.\lTHEN YOU CAN OBTAIN THE SECRET CODE.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz1
```
MECHADOLL 1 QUIZ.\pOne of these POKéMON is not found\non ROUTE 110. Which one is it?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz2
```
MECHADOLL 1 QUIZ.\pOne of these POKéMON is not of the\nWATER type. Which one is it?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll1Quiz3
```
MECHADOLL 1 QUIZ.\pOne of these POKéMON does not use\nLEECH LIFE. Which one is it?$
```
### Route110_TrickHousePuzzle5_Text_CorrectGoThrough
```
CONGRATULATIONS. CORRECT YOU ARE.\nGO THROUGH. PLEASE.$
```
### Route110_TrickHousePuzzle5_Text_DisappointmentError
```
BZZZT. DISAPPOINTMENT.\nERROR.$
```
### Route110_TrickHousePuzzle5_Text_Wahahahaha
```
WAHAHAHAHA! WAHAHAHAHA!\nCLICKETY-CLACK!$
```
### Route110_TrickHousePuzzle5_Text_WaitForNextChallenge
```
YOUR NEXT CHALLENGE WE WAIT FOR.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll2Intro
```
CLICKETY-CLACK…\nMECHADOLL 2 AM I!\pMECHADOLL 1'S QUIZ DIFFICULTY LEVEL\nIS SET TOO LOW.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz1
```
MECHADOLL 2 QUIZ.\pWhich of these POKéMON did WALLY\nborrow from your father?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz2
```
MECHADOLL 2 QUIZ.\pWhich of these POKéMON was chasing\nPROF. BIRCH?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll2Quiz3
```
MECHADOLL 2 QUIZ.\pWhich of these POKéMON did TEAM AQUA\nuse in PETALBURG FOREST?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll3Intro
```
CLICKETY-CLACK…\nMECHADOLL 3 AM I!\pMATTERS OF MONEY ARE MY SOLE FOCUS.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz1
```
MECHADOLL 3 QUIZ.\pWhich costs more?\nThree HARBOR MAILS or one BURN HEAL?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz2
```
MECHADOLL 3 QUIZ.\pSell one GREAT BALL and buy\none POTION. How much money remains?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll3Quiz3
```
MECHADOLL 3 QUIZ.\pDo one REPEL and SODA POP cost\nmore than one SUPER POTION?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll4Intro
```
CLICKETY-CLACK…\nMECHADOLL 4 THAT IS ME!\pMY QUIZ IS AN OBJECT OF BEAUTY.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz1
```
MECHADOLL 4 QUIZ.\pIn SEASHORE HOUSE, were there more men\nor women?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz2
```
MECHADOLL 4 QUIZ.\pIn LAVARIDGE TOWN, were there more\nelderly men or elderly women?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll4Quiz3
```
MECHADOLL 4 QUIZ.\pIn the TRAINER'S SCHOOL, how many\ngirl students were there?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll5Intro
```
CLICKETY-CLACK…\nMECHADOLL 5 AM I!\pTHE MASTER'S BEST AND PROUDEST\nACHIEVEMENT AM I.$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz1
```
MECHADOLL 5 QUIZ.\pIn SLATEPORT's POKéMON FAN CLUB,\nhow many POKéMON were there?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz2
```
MECHADOLL 5 QUIZ.\pIn FORTREE CITY, how many\ntree houses were there?$
```
### Route110_TrickHousePuzzle5_Text_Mechadoll5Quiz3
```
MECHADOLL 5 QUIZ.\pOn the CYCLING ROAD, how many\nTRIATHLETES were there?$
```

# RustboroCity

## Metadata
- **id**: `MAP_RUSTBORO_CITY`
- **layout**: `LAYOUT_RUSTBORO_CITY`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 0) → `MAP_ROUTE115`
- down (offset 0) → `MAP_ROUTE104`
- right (offset 0) → `MAP_ROUTE116`

## Object events (16 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 22,34 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `RustboroCity_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 19,13 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_FatMan` | `0` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 25,37 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_EventScript_NinjaBoy` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 21,46 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `RustboroCity_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 12,45 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_Boy2` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 26,23 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_Man1` | `0` |
| `LOCALID_RUSTBORO_LITTLE_BOY` | `OBJ_EVENT_GFX_LITTLE_BOY` | 24,51 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_EventScript_LittleBoy` | `0` |
| `LOCALID_RUSTBORO_LITTLE_GIRL` | `OBJ_EVENT_GFX_LITTLE_GIRL` | 25,51 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_EventScript_LittleGirl` | `0` |
| `LOCALID_RUSTBORO_DEVON_EMPLOYEE` | `OBJ_EVENT_GFX_MAN_2` | 30,10 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_EventScript_DevonEmployee1` | `FLAG_HIDE_RUSTBORO_CITY_DEVON_EMPLOYEE_1` |
| `LOCALID_RUSTBORO_GRUNT` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 13,21 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_RUSTBORO_CITY_AQUA_GRUNT` |
| `` | `OBJ_EVENT_GFX_DEVON_EMPLOYEE` | 13,34 | `MOVEMENT_TYPE_WANDER_AROUND` | `RustboroCity_EventScript_DevonEmployee2` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 36,51 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_ItemXDefend` | `FLAG_ITEM_RUSTBORO_CITY_X_DEFEND` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 19,27 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_EventScript_Man2` | `0` |
| `LOCALID_RUSTBORO_RIVAL` | `OBJ_EVENT_GFX_VAR_0` | 16,50 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_Rival` | `FLAG_HIDE_RUSTBORO_CITY_RIVAL` |
| `LOCALID_RUSTBORO_SCIENTIST` | `OBJ_EVENT_GFX_SCIENTIST_1` | 11,15 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `FLAG_HIDE_RUSTBORO_CITY_SCIENTIST` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 31,36 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_EventScript_Boy1` | `0` |

## Warps (12)
- #0 (27,19) → `MAP_RUSTBORO_CITY_GYM` warp #0
- #1 (13,30) → `MAP_RUSTBORO_CITY_FLAT1_1F` warp #0
- #2 (16,45) → `MAP_RUSTBORO_CITY_MART` warp #0
- #3 (16,38) → `MAP_RUSTBORO_CITY_POKEMON_CENTER_1F` warp #0
- #4 (27,34) → `MAP_RUSTBORO_CITY_POKEMON_SCHOOL` warp #0
- #5 (11,15) → `MAP_RUSTBORO_CITY_DEVON_CORP_1F` warp #0
- #6 (12,15) → `MAP_RUSTBORO_CITY_DEVON_CORP_1F` warp #1
- #7 (33,19) → `MAP_RUSTBORO_CITY_HOUSE1` warp #0
- #8 (9,38) → `MAP_RUSTBORO_CITY_CUTTERS_HOUSE` warp #0
- #9 (30,28) → `MAP_RUSTBORO_CITY_HOUSE2` warp #0
- #10 (5,51) → `MAP_RUSTBORO_CITY_FLAT2_1F` warp #0
- #11 (26,46) → `MAP_RUSTBORO_CITY_HOUSE3` warp #0

## Coord events / triggers (21)
- (23,20) → `RustboroCity_EventScript_StolenGoodsTrigger0` (if `VAR_RUSTBORO_CITY_STATE` == `1`)
- (23,21) → `RustboroCity_EventScript_StolenGoodsTrigger1` (if `VAR_RUSTBORO_CITY_STATE` == `1`)
- (23,22) → `RustboroCity_EventScript_StolenGoodsTrigger2` (if `VAR_RUSTBORO_CITY_STATE` == `1`)
- (23,23) → `RustboroCity_EventScript_StolenGoodsTrigger3` (if `VAR_RUSTBORO_CITY_STATE` == `1`)
- (23,24) → `RustboroCity_EventScript_StolenGoodsTrigger4` (if `VAR_RUSTBORO_CITY_STATE` == `1`)
- (30,9) → `RustboroCity_EventScript_HelpGetGoodsTrigger0` (if `VAR_RUSTBORO_CITY_STATE` == `2`)
- (29,10) → `RustboroCity_EventScript_HelpGetGoodsTrigger1` (if `VAR_RUSTBORO_CITY_STATE` == `2`)
- (30,11) → `RustboroCity_EventScript_HelpGetGoodsTrigger2` (if `VAR_RUSTBORO_CITY_STATE` == `2`)
- (30,12) → `RustboroCity_EventScript_HelpGetGoodsTrigger3` (if `VAR_RUSTBORO_CITY_STATE` == `2`)
- (30,9) → `RustboroCity_EventScript_ReturnGoodsTrigger0` (if `VAR_RUSTBORO_CITY_STATE` == `4`)
- (31,10) → `RustboroCity_EventScript_ReturnGoodsTrigger1` (if `VAR_RUSTBORO_CITY_STATE` == `4`)
- (30,11) → `RustboroCity_EventScript_ReturnGoodsTrigger2` (if `VAR_RUSTBORO_CITY_STATE` == `4`)
- (30,12) → `RustboroCity_EventScript_ReturnGoodsTrigger3` (if `VAR_RUSTBORO_CITY_STATE` == `4`)
- (12,53) → `RustboroCity_EventScript_RivalTrigger0` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (13,53) → `RustboroCity_EventScript_RivalTrigger1` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (14,53) → `RustboroCity_EventScript_RivalTrigger2` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (15,53) → `RustboroCity_EventScript_RivalTrigger3` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (16,53) → `RustboroCity_EventScript_RivalTrigger4` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (17,53) → `RustboroCity_EventScript_RivalTrigger5` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (18,53) → `RustboroCity_EventScript_RivalTrigger6` (if `VAR_RUSTBORO_CITY_STATE` == `7`)
- (19,53) → `RustboroCity_EventScript_RivalTrigger7` (if `VAR_RUSTBORO_CITY_STATE` == `7`)

## BG events / signs (10)
- (23,19) [sign] → `RustboroCity_EventScript_GymSign`
- (25,35) [sign] → `RustboroCity_EventScript_TrainersSchoolSign`
- (17,45) [sign] → `Common_EventScript_ShowPokemartSign`
- (18,38) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (19,49) [sign] → `RustboroCity_EventScript_CitySign`
- (18,45) [sign] → `Common_EventScript_ShowPokemartSign`
- (17,38) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (17,20) [sign] → `RustboroCity_EventScript_DevonCorpSign`
- (30,8) [sign] → `RustboroCity_EventScript_TunnelSign`
- (12,38) [sign] → `RustboroCity_EventScript_CuttersHouseSign`

## Referenced flags (20)
- `FLAG_ADDED_MATCH_CALL_TO_POKENAV`
- `FLAG_BADGE01_GET`
- `FLAG_DEFEATED_RIVAL_RUSTBORO`
- `FLAG_DEVON_GOODS_STOLEN`
- `FLAG_ENABLE_RIVAL_MATCH_CALL`
- `FLAG_HAS_MATCH_CALL`
- `FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY`
- `FLAG_HIDE_BRINEYS_HOUSE_PEEKO`
- `FLAG_HIDE_MAP_NAME_POPUP`
- `FLAG_HIDE_ROUTE_116_MR_BRINEY`
- `FLAG_HIDE_RUSTBORO_CITY_DEVON_EMPLOYEE_1`
- `FLAG_HIDE_RUSTBORO_CITY_SCIENTIST`
- `FLAG_HIDE_RUSTURF_TUNNEL_AQUA_GRUNT`
- `FLAG_HIDE_RUSTURF_TUNNEL_PEEKO`
- `FLAG_INTERACTED_WITH_DEVON_EMPLOYEE_GOODS_STOLEN`
- `FLAG_MET_RIVAL_RUSTBORO`
- `FLAG_RECEIVED_POKENAV`
- `FLAG_RECOVERED_DEVON_GOODS`
- `FLAG_RETURNED_DEVON_GOODS`
- `FLAG_VISITED_RUSTBORO_CITY`

## Referenced variables (10)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_RESULT`
- `VAR_ROUTE104_STATE`
- `VAR_ROUTE116_STATE`
- `VAR_RUSTBORO_CITY_STATE`
- `VAR_RUSTURF_TUNNEL_STATE`
- `VAR_STARTER_MON`
- `VAR_TEMP_0`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`

## Scripts (116)
### RustboroCity_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, RustboroCity_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, RustboroCity_OnFrame
```
### RustboroCity_OnTransition
```
setflag FLAG_VISITED_RUSTBORO_CITY
call Common_EventScript_SetupRivalGfxId
call_if_eq VAR_RUSTBORO_CITY_STATE, 6, RustboroCity_EventScript_HideMapNamePopup
getplayerxy VAR_TEMP_0, VAR_TEMP_1
goto_if_eq VAR_RUSTBORO_CITY_STATE, 6, RustboroCity_EventScript_PositionScientistForExit
end
```
### RustboroCity_EventScript_PositionScientistForExit
```
goto_if_eq VAR_TEMP_0, 11, RustboroCity_EventScript_PositionScientistLeftExit
setobjectxyperm LOCALID_RUSTBORO_SCIENTIST, 12, 15
end
```
### RustboroCity_EventScript_PositionScientistLeftExit
```
setobjectxyperm LOCALID_RUSTBORO_SCIENTIST, 11, 15
end
```
### RustboroCity_EventScript_HideMapNamePopup
```
setflag FLAG_HIDE_MAP_NAME_POPUP
return
```
### RustboroCity_OnFrame
```
map_script_2 VAR_RUSTBORO_CITY_STATE, 6, RustboroCity_EventScript_ScientistAddMatchCall
```
### RustboroCity_EventScript_ScientistAddMatchCall
```
lockall
setvar VAR_ROUTE104_STATE, 1
applymovement LOCALID_PLAYER, RustboroCity_Movement_PlayerWalkDown
waitmovement 0
playse SE_EXIT
delay 10
addobject LOCALID_RUSTBORO_SCIENTIST
applymovement LOCALID_RUSTBORO_SCIENTIST, RustboroCity_Movement_ScientistApproachPlayer
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_SCIENTIST, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_SCIENTIST, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
applymovement LOCALID_RUSTBORO_SCIENTIST, RustboroCity_Movement_ScientistWalkInPlaceDown
waitmovement 0
msgbox RustboroCity_Text_DevelopedNewPokenavFeature, MSGBOX_DEFAULT
closemessage
setflag FLAG_HAS_MATCH_CALL
applymovement LOCALID_RUSTBORO_SCIENTIST, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
playse SE_CLICK
delay 10
playse SE_CLICK
delay 10
playse SE_CLICK
delay 10
playse SE_CLICK
delay 20
applymovement LOCALID_RUSTBORO_SCIENTIST, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox RustboroCity_Text_AddedMatchCallPleaseCallMrStone, MSGBOX_DEFAULT
closemessage
delay 20
goto RustboroCity_EventScript_MatchCallTutorial
```
### RustboroCity_EventScript_PleaseSelectPokenav
```
msgbox RustboroCity_Text_PleaseSelectPokenav, MSGBOX_DEFAULT
closemessage
delay 10
goto RustboroCity_EventScript_MatchCallTutorial
```
### RustboroCity_EventScript_MatchCallTutorial
```
setflag FLAG_ADDED_MATCH_CALL_TO_POKENAV
special ScriptMenu_CreateStartMenuForPokenavTutorial
switch VAR_RESULT
case 0, RustboroCity_EventScript_PleaseSelectPokenav
case 1, RustboroCity_EventScript_PleaseSelectPokenav
case 2, RustboroCity_EventScript_PleaseSelectPokenav
case 4, RustboroCity_EventScript_PleaseSelectPokenav
case 5, RustboroCity_EventScript_PleaseSelectPokenav
case 6, RustboroCity_EventScript_PleaseSelectPokenav
case 7, RustboroCity_EventScript_PleaseSelectPokenav
case MULTI_B_PRESSED, RustboroCity_EventScript_PleaseSelectPokenav
special OpenPokenavForTutorial
delay 20
msgbox RustboroCity_Text_IdBetterGetBackToWork, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_RUSTBORO_SCIENTIST, RustboroCity_Movement_ScientistLeave
waitmovement 0
playse SE_EXIT
removeobject LOCALID_RUSTBORO_SCIENTIST
setflag FLAG_HIDE_RUSTBORO_CITY_SCIENTIST
setvar VAR_RUSTBORO_CITY_STATE, 7
clearflag FLAG_HIDE_MAP_NAME_POPUP
releaseall
end
```
### RustboroCity_Movement_ScientistWalkInPlaceDown
```
walk_in_place_down
step_end
```
### RustboroCity_Movement_PlayerWalkDown
```
walk_down
step_end
```
### RustboroCity_Movement_ScientistApproachPlayer
```
walk_down
delay_16
step_end
```
### RustboroCity_Movement_ScientistWalkAroundPlayer
```
delay_16
walk_left
walk_down
walk_down
walk_right
walk_in_place_faster_up
delay_16
step_end
```
### RustboroCity_Movement_ScientistLeave
```
walk_up
step_end
```
### RustboroCity_EventScript_FatMan
```
lock
faceplayer
goto_if_set FLAG_DEVON_GOODS_STOLEN, RustboroCity_EventScript_FatManSawGrunt
msgbox RustboroCity_Text_WeShortenItToDevon, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_FatManSawGrunt
```
msgbox RustboroCity_Text_SneakyLookingManWentAroundCorner, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_DevonEmployee2
```
lock
faceplayer
msgbox RustboroCity_Text_YoureNewAroundHere, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_Woman
```
msgbox RustboroCity_Text_GymLeaderIsntEasyWithFire, MSGBOX_NPC
end
```
### RustboroCity_EventScript_Man1
```
lock
faceplayer
goto_if_set FLAG_BADGE01_GET, RustboroCity_EventScript_Man1HaveBadge
msgbox RustboroCity_Text_HaveYouChallengedGym, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_Man1HaveBadge
```
msgbox RustboroCity_Text_HeyThatsRustborosGymBadge, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_Boy2
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_POKENAV, RustboroCity_EventScript_Boy2BrineyLeftTunnel
msgbox RustboroCity_Text_MrBrineyWalksInTheTunnel, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_Boy2BrineyLeftTunnel
```
msgbox RustboroCity_Text_MrBrineyLovesPeeko, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_Twin
```
msgbox RustboroCity_Text_WowYouHavePokemon, MSGBOX_NPC
end
```
### RustboroCity_EventScript_NinjaBoy
```
msgbox RustboroCity_Text_CatchRarePokemonIfIGoToSchool, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_TunnelSign
```
msgbox RustboroCity_Text_TunnelNearingCompletion, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_DevonCorpSign
```
msgbox RustboroCity_Text_DevonCorpSign, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_GymSign
```
msgbox RustboroCity_Text_GymSign, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_DevonCorpBranchOfficeSign
```
msgbox RustboroCity_Text_DevonCorpBranchOfficeSign, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_CitySign
```
msgbox RustboroCity_Text_CitySign, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_TrainersSchoolSign
```
msgbox RustboroCity_Text_TrainersSchoolSign, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_CuttersHouseSign
```
msgbox RustboroCity_Text_CuttersHouse, MSGBOX_SIGN
end
```
### RustboroCity_EventScript_LittleBoy
```
lock
faceplayer
msgbox RustboroCity_Text_PokemonCanChangeLookFromExp, MSGBOX_DEFAULT
applymovement LOCALID_RUSTBORO_LITTLE_BOY, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### RustboroCity_EventScript_LittleGirl
```
lock
faceplayer
msgbox RustboroCity_Text_PokemonChangeShape, MSGBOX_DEFAULT
applymovement LOCALID_RUSTBORO_LITTLE_GIRL, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### RustboroCity_EventScript_Man2
```
lock
faceplayer
msgbox RustboroCity_Text_TradePokemonGrowFast, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_StolenGoodsTrigger0
```
lockall
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 14, 21
setobjectmovementtype LOCALID_RUSTBORO_DEVON_EMPLOYEE, MOVEMENT_TYPE_FACE_RIGHT
setvar VAR_0x8004, 0
goto RustboroCity_EventScript_StolenGoodsScene
end
```
### RustboroCity_EventScript_StolenGoodsTrigger1
```
lockall
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 14, 21
setobjectmovementtype LOCALID_RUSTBORO_DEVON_EMPLOYEE, MOVEMENT_TYPE_FACE_RIGHT
setvar VAR_0x8004, 1
goto RustboroCity_EventScript_StolenGoodsScene
end
```
### RustboroCity_EventScript_StolenGoodsTrigger2
```
lockall
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 14, 21
setobjectmovementtype LOCALID_RUSTBORO_DEVON_EMPLOYEE, MOVEMENT_TYPE_FACE_RIGHT
setvar VAR_0x8004, 2
goto RustboroCity_EventScript_StolenGoodsScene
end
```
### RustboroCity_EventScript_StolenGoodsTrigger3
```
lockall
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 14, 21
setobjectmovementtype LOCALID_RUSTBORO_DEVON_EMPLOYEE, MOVEMENT_TYPE_FACE_RIGHT
setvar VAR_0x8004, 3
goto RustboroCity_EventScript_StolenGoodsScene
end
```
### RustboroCity_EventScript_StolenGoodsTrigger4
```
lockall
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 14, 21
setobjectmovementtype LOCALID_RUSTBORO_DEVON_EMPLOYEE, MOVEMENT_TYPE_FACE_RIGHT
setvar VAR_0x8004, 4
goto RustboroCity_EventScript_StolenGoodsScene
end
```
### RustboroCity_EventScript_StolenGoodsScene
```
msgbox RustboroCity_Text_OutOfTheWay, MSGBOX_DEFAULT
closemessage
playbgm MUS_ENCOUNTER_AQUA, FALSE
addobject LOCALID_RUSTBORO_GRUNT
addobject LOCALID_RUSTBORO_DEVON_EMPLOYEE
applymovement LOCALID_RUSTBORO_GRUNT, RustboroCity_Movement_GruntEscape
waitmovement 0
removeobject LOCALID_RUSTBORO_GRUNT
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeChaseGrunt1
waitmovement 0
msgbox RustboroCity_Text_WaitDontTakeMyGoods, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeChaseGrunt2
waitmovement 0
fadedefaultbgm
removeobject LOCALID_RUSTBORO_DEVON_EMPLOYEE
setobjectxyperm LOCALID_RUSTBORO_DEVON_EMPLOYEE, 30, 10
clearflag FLAG_HIDE_RUSTBORO_CITY_DEVON_EMPLOYEE_1
setflag FLAG_DEVON_GOODS_STOLEN
setvar VAR_RUSTBORO_CITY_STATE, 2
setvar VAR_RUSTURF_TUNNEL_STATE, 2
setvar VAR_ROUTE116_STATE, 1
clearflag FLAG_HIDE_ROUTE_116_MR_BRINEY
clearflag FLAG_HIDE_RUSTURF_TUNNEL_PEEKO
clearflag FLAG_HIDE_RUSTURF_TUNNEL_AQUA_GRUNT
setflag FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY
setflag FLAG_HIDE_BRINEYS_HOUSE_PEEKO
releaseall
end
```
### RustboroCity_EventScript_ShadyCharacterTookOff
```
msgbox RustboroCity_Text_ShadyCharacterTookOffTowardsTunnel, MSGBOX_DEFAULT
return
```
### RustboroCity_EventScript_YouGotItThankYou
```
msgbox RustboroCity_Text_YouGotItThankYou, MSGBOX_DEFAULT
return
```
### RustboroCity_EventScript_EmployeeApproachUp
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachUp
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachLeft
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachLeft
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachRight
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachRight
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachDown
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachDown
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachPlayerFar
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachPlayerFar
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### RustboroCity_Movement_GruntEscapeExtended
```
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
step_end
```
### RustboroCity_Movement_GruntEscape
```
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
step_end
```
### RustboroCity_Movement_EmployeeChaseGrunt1
```
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_in_place_faster_up
step_end
```
### RustboroCity_Movement_EmployeeChaseGrunt2
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### RustboroCity_Movement_EmployeeApproachUp
```
walk_down
walk_right
walk_right
step_end
```
### RustboroCity_Movement_EmployeeApproachLeft
```
walk_down
walk_down
walk_right
walk_right
step_end
```
### RustboroCity_Movement_EmployeeApproachRight
```
walk_down
walk_down
walk_right
walk_right
step_end
```
### RustboroCity_Movement_EmployeeApproachDown
```
walk_down
walk_down
walk_down
walk_right
walk_right
step_end
```
### RustboroCity_Movement_EmployeeApproachPlayerFar
```
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_in_place_faster_down
step_end
```
### RustboroCity_EventScript_DevonEmployee1
```
lock
faceplayer
goto_if_set FLAG_RECOVERED_DEVON_GOODS, RustboroCity_EventScript_ReturnGoodsSpokeToEmployee
msgbox RustboroCity_Text_ShadyCharacterTookOffTowardsTunnel, MSGBOX_DEFAULT
release
end
```
### RustboroCity_EventScript_ReturnGoodsSpokeToEmployee
```
waitse
setvar VAR_TEMP_1, 4
goto RustboroCity_EventScript_ReturnGoods
end
```
### RustboroCity_EventScript_HelpGetGoodsTrigger0
```
lockall
setvar VAR_TEMP_1, 0
goto RustboroCity_EventScript_EmployeeAskToGetGoods
end
```
### RustboroCity_EventScript_HelpGetGoodsTrigger1
```
lockall
setvar VAR_TEMP_1, 1
goto RustboroCity_EventScript_EmployeeAskToGetGoods
end
```
### RustboroCity_EventScript_HelpGetGoodsTrigger2
```
lockall
setvar VAR_TEMP_1, 2
goto RustboroCity_EventScript_EmployeeAskToGetGoods
end
```
### RustboroCity_EventScript_HelpGetGoodsTrigger3
```
lockall
setvar VAR_TEMP_1, 3
goto RustboroCity_EventScript_EmployeeAskToGetGoods
end
```
### RustboroCity_EventScript_EmployeeAskToGetGoods
```
call_if_eq VAR_TEMP_1, 0, RustboroCity_EventScript_EmployeeFacePlayerUp1
call_if_eq VAR_TEMP_1, 1, RustboroCity_EventScript_EmployeeFacePlayerLeft1
call_if_eq VAR_TEMP_1, 2, RustboroCity_EventScript_EmployeeFacePlayerDown1
call_if_eq VAR_TEMP_1, 3, RustboroCity_EventScript_EmployeeApproachPlayerDown1
setflag FLAG_INTERACTED_WITH_DEVON_EMPLOYEE_GOODS_STOLEN
setvar VAR_RUSTBORO_CITY_STATE, 3
copyobjectxytoperm LOCALID_RUSTBORO_DEVON_EMPLOYEE
msgbox RustboroCity_Text_HelpMeIWasRobbed, MSGBOX_DEFAULT
releaseall
end
```
### RustboroCity_EventScript_EmployeeFacePlayerUp1
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeFacePlayerLeft1
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_FaceRight
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeFacePlayerDown1
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachPlayerDown1
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachPlayerDown
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### RustboroCity_Movement_EmployeeApproachPlayerDown
```
walk_down
step_end
```
### RustboroCity_EventScript_ReturnGoodsTrigger0
```
lockall
setvar VAR_TEMP_1, 0
goto RustboroCity_EventScript_ReturnGoods
end
```
### RustboroCity_EventScript_ReturnGoodsTrigger1
```
lockall
setvar VAR_TEMP_1, 1
goto RustboroCity_EventScript_ReturnGoods
end
```
### RustboroCity_EventScript_ReturnGoodsTrigger2
```
lockall
setvar VAR_TEMP_1, 2
goto RustboroCity_EventScript_ReturnGoods
end
```
### RustboroCity_EventScript_ReturnGoodsTrigger3
```
lockall
setvar VAR_TEMP_1, 3
goto RustboroCity_EventScript_ReturnGoods
end
```
### RustboroCity_EventScript_ReturnGoods
```
call_if_eq VAR_TEMP_1, 0, RustboroCity_EventScript_EmployeeFacePlayerUp2
call_if_eq VAR_TEMP_1, 1, RustboroCity_EventScript_EmployeeFacePlayerLeft2
call_if_eq VAR_TEMP_1, 2, RustboroCity_EventScript_EmployeeFacePlayerDown2
call_if_eq VAR_TEMP_1, 3, RustboroCity_EventScript_EmployeeApproachPlayerDown2
call_if_eq VAR_TEMP_1, 4, RustboroCity_EventScript_EmployeeFacePlayerRight
msgbox RustboroCity_Text_YouGotItThankYou, MSGBOX_DEFAULT
giveitem ITEM_GREAT_BALL
call_if_eq VAR_RESULT, FALSE, RustboroCity_EventScript_BagFull
msgbox RustboroCity_Text_PleaseComeWithMe, MSGBOX_DEFAULT
closemessage
setflag FLAG_RETURNED_DEVON_GOODS
setflag FLAG_HIDE_RUSTBORO_CITY_DEVON_EMPLOYEE_1
setvar VAR_RUSTBORO_CITY_STATE, 5
delay 30
warp MAP_RUSTBORO_CITY_DEVON_CORP_3F, 2, 2
waitstate
releaseall
end
```
### RustboroCity_EventScript_BagFull
```
msgbox RustboroCity_Text_YoureLoadedWithItems, MSGBOX_DEFAULT
return
```
### RustboroCity_EventScript_EmployeeFacePlayerUp2
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeFacePlayerLeft2
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_FaceLeft
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeFacePlayerDown2
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeApproachPlayerDown2
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, RustboroCity_Movement_EmployeeApproachPlayerDown
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### RustboroCity_EventScript_EmployeeFacePlayerRight
```
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_DEVON_EMPLOYEE, Common_Movement_Delay48
waitmovement 0
return
```
### RustboroCity_EventScript_Rival
```
lockall
call_if_unset FLAG_MET_RIVAL_RUSTBORO, RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_FacePlayer
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_PlayRivalMusic
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, RustboroCity_EventScript_PlayMayMusic
goto_if_eq VAR_RESULT, FEMALE, RustboroCity_EventScript_PlayBrendanMusic
return
```
### RustboroCity_EventScript_PlayMayMusic
```
playbgm MUS_ENCOUNTER_MAY, TRUE
return
```
### RustboroCity_EventScript_PlayBrendanMusic
```
playbgm MUS_ENCOUNTER_BRENDAN, TRUE
return
```
### RustboroCity_EventScript_RivalTrigger0
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer0
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger1
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer1
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger2
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer2
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger3
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer3
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger4
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer4
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger5
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer5
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger6
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer6
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalTrigger7
```
lockall
call RustboroCity_EventScript_PlayRivalMusic
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
playse SE_PIN
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_RUSTBORO_RIVAL, RustboroCity_Movement_RivalApproachPlayer7
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
goto RustboroCity_EventScript_RivalEncounter
```
### RustboroCity_EventScript_RivalEncounter
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, RustboroCity_EventScript_MayEncounter
goto_if_eq VAR_RESULT, FEMALE, RustboroCity_EventScript_BrendanEncounter
end
```
### RustboroCity_EventScript_MayEncounter
```
goto_if_set FLAG_DEFEATED_RIVAL_RUSTBORO, RustboroCity_EventScript_MayBrineyHint
goto_if_set FLAG_MET_RIVAL_RUSTBORO, RustboroCity_EventScript_MayAskToBattle
setflag FLAG_MET_RIVAL_RUSTBORO
msgbox RustboroCity_Text_MayHiLetsRegister, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox RustboroCity_Text_RegisteredMay, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_RIVAL_MATCH_CALL
setvar VAR_RUSTBORO_CITY_STATE, 8
setvar VAR_ROUTE104_STATE, 2
setvar VAR_0x8008, 0
msgbox RustboroCity_Text_MayPassedBrineyWantToBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, RustboroCity_EventScript_BattleMay
msgbox RustboroCity_Text_MayOhHaventRaisedPokemonEnough, MSGBOX_DEFAULT
call RustboroCity_EventScript_RestoreBgm
releaseall
end
```
### RustboroCity_EventScript_MayAskToBattle
```
setvar VAR_0x8008, 1
msgbox RustboroCity_Text_MayWantToBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, RustboroCity_EventScript_BattleMay
msgbox RustboroCity_Text_MayOhHaventRaisedPokemonEnough, MSGBOX_DEFAULT
releaseall
end
```
### RustboroCity_EventScript_BattleMay
```
msgbox RustboroCity_Text_MayImNotGoingToLose, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, RustboroCity_EventScript_BattleMayTreecko
case 1, RustboroCity_EventScript_BattleMayTorchic
case 2, RustboroCity_EventScript_BattleMayMudkip
end
```
### RustboroCity_EventScript_MayBrineyHint
```
msgbox RustboroCity_Text_MayMrBrineyHint, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, RustboroCity_EventScript_RestoreBgm
releaseall
end
```
### RustboroCity_EventScript_RestoreBgm
```
savebgm MUS_DUMMY
fadedefaultbgm
return
```
### RustboroCity_EventScript_BattleMayTreecko
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_TREECKO, RustboroCity_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_MayBrineyHint
end
```
### RustboroCity_EventScript_BattleMayTorchic
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_TORCHIC, RustboroCity_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_MayBrineyHint
end
```
### RustboroCity_EventScript_BattleMayMudkip
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_MUDKIP, RustboroCity_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_MayBrineyHint
end
```
### RustboroCity_EventScript_BrendanEncounter
```
goto_if_set FLAG_DEFEATED_RIVAL_RUSTBORO, RustboroCity_EventScript_BrendanBrineyHint
goto_if_set FLAG_MET_RIVAL_RUSTBORO, RustboroCity_EventScript_BrendanAskToBattle
setflag FLAG_MET_RIVAL_RUSTBORO
msgbox RustboroCity_Text_BrendanHiLetsRegister, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox RustboroCity_Text_RegisteredBrendan, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_RIVAL_MATCH_CALL
setvar VAR_RUSTBORO_CITY_STATE, 8
setvar VAR_ROUTE104_STATE, 2
msgbox RustboroCity_Text_BrendanPassedBrineyWantToBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, RustboroCity_EventScript_BattleBrendan
msgbox RustboroCity_Text_BrendanNoConfidenceInPokemon, MSGBOX_DEFAULT
call RustboroCity_EventScript_RestoreBgm
releaseall
end
```
### RustboroCity_EventScript_BrendanAskToBattle
```
msgbox RustboroCity_Text_BrendanWantToBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, RustboroCity_EventScript_BattleBrendan
msgbox RustboroCity_Text_BrendanNoConfidenceInPokemon, MSGBOX_DEFAULT
releaseall
end
```
### RustboroCity_EventScript_BattleBrendan
```
msgbox RustboroCity_Text_BrendanIWontGoEasy, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, RustboroCity_EventScript_BattleBrendanTreecko
case 1, RustboroCity_EventScript_BattleBrendanTorchic
case 2, RustboroCity_EventScript_BattleBrendanMudkip
end
```
### RustboroCity_EventScript_BrendanBrineyHint
```
msgbox RustboroCity_Text_BrendanMrBrineyHint, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, RustboroCity_EventScript_RestoreBgm
releaseall
end
```
### RustboroCity_EventScript_BattleBrendanTreecko
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_TREECKO, RustboroCity_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_BrendanBrineyHint
end
```
### RustboroCity_EventScript_BattleBrendanTorchic
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_TORCHIC, RustboroCity_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_BrendanBrineyHint
end
```
### RustboroCity_EventScript_BattleBrendanMudkip
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_MUDKIP, RustboroCity_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_RUSTBORO
goto RustboroCity_EventScript_BrendanBrineyHint
end
```
### RustboroCity_Movement_RivalApproachPlayer0
```
walk_down
walk_left
walk_left
walk_left
walk_left
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer1
```
walk_down
walk_left
walk_left
walk_left
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer2
```
walk_down
walk_left
walk_left
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer3
```
walk_down
walk_left
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer4
```
walk_down
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer5
```
walk_down
walk_right
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer6
```
walk_down
walk_right
walk_right
walk_down
step_end
```
### RustboroCity_Movement_RivalApproachPlayer7
```
walk_down
walk_right
walk_right
walk_right
walk_down
step_end
```
### RustboroCity_EventScript_Boy1
```
msgbox RustboroCity_Text_YouCanHave2On2Battle, MSGBOX_NPC
end
```

## Texts (48)
### RustboroCity_Text_WeShortenItToDevon
```
The DEVON CORPORATION…\nWe all just shorten it to DEVON.\pThat company makes all sorts of\nconvenient products.$
```
### RustboroCity_Text_SneakyLookingManWentAroundCorner
```
Hm? A sneaky-looking man?\pCome to think of it, yes, a shady-\nlooking guy went around the corner.$
```
### RustboroCity_Text_HaveYouChallengedGym
```
Have you taken the POKéMON GYM\nchallenge?\pWhen you get that shiny GYM BADGE\nin hand, I guess TRAINERS begin to\lrealize what is required of them.$
```
### RustboroCity_Text_HeyThatsRustborosGymBadge
```
Hey, that's RUSTBORO's GYM BADGE!\pOut of all the POKéMON GYM BADGES,\nRUSTBORO's is the coolest, I'd say.$
```
### RustboroCity_Text_YoureNewAroundHere
```
Oh? Who might you be?\nYou're a new face around these parts.\pHave you just transferred into the\nPOKéMON TRAINER'S SCHOOL?$
```
### RustboroCity_Text_GymLeaderIsntEasyWithFire
```
I challenged the GYM LEADER, but…\pIt's not going to be easy winning with\nmy FIRE-type POKéMON…\pFIRE-type POKéMON don't match up\nwell against ROCK-type POKéMON…$
```
### RustboroCity_Text_MrBrineyWalksInTheTunnel
```
The old sailor MR. BRINEY lives in\na cottage by the sea.\pHe goes for walks in the tunnel every\nso often.$
```
### RustboroCity_Text_MrBrineyLovesPeeko
```
The old sailor MR. BRINEY lives in\na cottage by the sea.\pHe said he was going shopping in\nSLATEPORT for his pet, PEEKO.\pThat old sea dog, he must really love\nthat PEEKO.$
```
### RustboroCity_Text_WowYouHavePokemon
```
Wow, you have POKéMON with you, too.\pWhen I get bigger, I'm going to go\nplaces with POKéMON, too.$
```
### RustboroCity_Text_CatchRarePokemonIfIGoToSchool
```
POKéMON TRAINER'S SCHOOL!\pIf I go to this school, will I be able\nto catch rare POKéMON easily?$
```
### RustboroCity_Text_PokemonCanChangeLookFromExp
```
If a POKéMON gains experience in\nbattles, it can sometimes change in\lthe way it looks.$
```
### RustboroCity_Text_PokemonChangeShape
```
A POKéMON changes shape?\nIf one did that, I would be shocked!$
```
### RustboroCity_Text_TradePokemonGrowFast
```
A POKéMON you get in a trade from\nsomeone grows fast.\pBut if you don't have certain GYM\nBADGES, it may not obey you…$
```
### RustboroCity_Text_OutOfTheWay
```
Get out!\nOut of the way!$
```
### RustboroCity_Text_WaitDontTakeMyGoods
```
Wait! Pleeeaaase!\pDon't take my GOODS!$
```
### RustboroCity_Text_HelpMeIWasRobbed
```
Oh, it's you!\pYou're that fantastic TRAINER who\nhelped me in PETALBURG WOODS!\pHelp me! I was robbed by TEAM AQUA!\nI have to get the DEVON GOODS back!\pIf I don't…\nI'm going to be in serious trouble.$
```
### RustboroCity_Text_ShadyCharacterTookOffTowardsTunnel
```
That shady character, I think he took\noff towards the tunnel over there.$
```
### RustboroCity_Text_YouGotItThankYou
```
Oh! How did it go?\nThe DEVON GOODS?\pYou did!\nYou got them back!\pYou really are a great TRAINER!\pI know! As my thanks, I'll give you\nanother GREAT BALL!$
```
### RustboroCity_Text_YoureLoadedWithItems
```
You're loaded with items.\nI can't give you this GREAT BALL.$
```
### RustboroCity_Text_PleaseComeWithMe
```
Excuse me, please!\nPlease come with me!$
```
### RustboroCity_Text_MayHiLetsRegister
```
MAY: Oh, hi, {PLAYER}{KUN}!\pYou had a MATCH CALL feature put\non your POKéNAV!\pLet's register each other so we can\ncontact one another anytime!\p… … … … … …$
```
### RustboroCity_Text_RegisteredMay
```
Registered MAY\nin the POKéNAV.$
```
### RustboroCity_Text_MayPassedBrineyWantToBattle
```
MAY: Oh, by the way, I passed\nMR. BRINEY in PETALBURG WOODS.\pI guess he's on his way home to his\ncottage by the sea.\pHow's your POKéDEX coming along,\n{PLAYER}{KUN}? Mine's looking pretty decent!\pSo…\nHow about a little battle?$
```
### RustboroCity_Text_MayOhHaventRaisedPokemonEnough
```
MAY: Oh, what's the matter?\pHaven't you caught or raised your\nPOKéMON very much?\pThat's not very good for a TRAINER!$
```
### RustboroCity_Text_MayWantToBattle
```
MAY: So, what do you think?\nHow about a little battle here?$
```
### RustboroCity_Text_MayImNotGoingToLose
```
MAY: You just became a TRAINER,\n{PLAYER}{KUN}. I'm not going to lose!$
```
### RustboroCity_Text_MayDefeat
```
Yikes!\nYou're better than I expected!$
```
### RustboroCity_Text_MayMrBrineyHint
```
MAY: Oh, by the way, MR. BRINEY, who\nI just passed…\p{PLAYER}{KUN}, you just moved here so you\nmight not know this, but MR. BRINEY\lwas once a revered seafarer.$
```
### RustboroCity_Text_BrendanHiLetsRegister
```
BRENDAN: Oh, hey, {PLAYER}!\pYou had a MATCH CALL feature put\non your POKéNAV! Cool!\pLet's register each other so we can\nget in touch anytime!\p… … … … … …$
```
### RustboroCity_Text_RegisteredBrendan
```
Registered BRENDAN\nin the POKéNAV.$
```
### RustboroCity_Text_BrendanPassedBrineyWantToBattle
```
BRENDAN: By the way, {PLAYER}, I walked\nby MR. BRINEY in PETALBURG WOODS.\pI bet he was on his way home to his\ncottage by the sea.\p{PLAYER}, how's your POKéDEX?\nHave you filled in any pages yet?\pMine rules.\pWant to have a battle to test how\nfar you've progressed?$
```
### RustboroCity_Text_BrendanNoConfidenceInPokemon
```
BRENDAN: What's the matter? Don't have\nany confidence in your POKéMON?$
```
### RustboroCity_Text_BrendanWantToBattle
```
BRENDAN: What's up?\nWant to have a battle with me?$
```
### RustboroCity_Text_BrendanIWontGoEasy
```
BRENDAN: I know you just became\na TRAINER, but I won't go easy!$
```
### RustboroCity_Text_BrendanDefeat
```
Hmm…\nYou're pretty good.$
```
### RustboroCity_Text_BrendanMrBrineyHint
```
BRENDAN: By the way, you know\nMR. BRINEY? The guy I just passed?\pI bet you didn't know this, since you\njust moved here, {PLAYER}, but\lMR. BRINEY was once a great sailor.$
```
### RustboroCity_Text_TunnelNearingCompletion
```
“Timesaving tunnel nearing\ncompletion!”\p…Is what it says on the sign, but\nthere's also a big “X” splashed\lacross it in red paint…$
```
### RustboroCity_Text_DevonCorpSign
```
DEVON CORPORATION\p“For all your living needs, we make\nit all.”$
```
### RustboroCity_Text_GymSign
```
RUSTBORO CITY POKéMON GYM\nLEADER: ROXANNE\p“The ROCK-loving honors student!”$
```
### RustboroCity_Text_DevonCorpBranchOfficeSign
```
DEVON CORP. BRANCH OFFICE\p“Access limited to DEVON employees\nand authorized personnel.”$
```
### RustboroCity_Text_CitySign
```
RUSTBORO CITY\p“The city probing the integration of\nnature and science.”$
```
### RustboroCity_Text_TrainersSchoolSign
```
POKéMON TRAINER'S SCHOOL\p“We'll teach you anything about\nPOKéMON!”$
```
### RustboroCity_Text_CuttersHouse
```
CUTTER'S HOUSE$
```
### RustboroCity_Text_DevelopedNewPokenavFeature
```
I've been developing an added feature\nfor the POKéNAV…\pAnd it turned out great!\p{PLAYER}, may I see that POKéNAV?\nThe one our PRESIDENT gave you?$
```
### RustboroCity_Text_AddedMatchCallPleaseCallMrStone
```
There you go, {PLAYER}!\pI added a new feature named\nMATCH CALL to your POKéNAV.\pUsing the MATCH CALL feature,\nyou can chat with people who have\lbeen registered in your POKéNAV.\p{PLAYER}, our PRESIDENT STONE should\nbe registered in your POKéNAV.\pTest it out.\nPlease give our PRESIDENT a call.$
```
### RustboroCity_Text_PleaseSelectPokenav
```
Please select the POKéNAV.$
```
### RustboroCity_Text_IdBetterGetBackToWork
```
Okay, I'd better get back to work.\nPlease take care, {PLAYER}!$
```
### RustboroCity_Text_YouCanHave2On2Battle
```
Did you know this?\pYou can have a 2-on-2 battle even\nif you're not with another TRAINER.\pIf you catch the eyes of two TRAINERS\nwhen you have two or more POKéMON,\lthey'll both challenge you.\pDon't you think it'd be cool if you\ncould beat two TRAINERS by yourself?$
```

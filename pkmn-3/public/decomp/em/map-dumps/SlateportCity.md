# SlateportCity

## Metadata
- **id**: `MAP_SLATEPORT_CITY`
- **layout**: `LAYOUT_SLATEPORT_CITY`
- **music**: `MUS_SLATEPORT`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 0) → `MAP_ROUTE110`
- down (offset 0) → `MAP_ROUTE109`
- right (offset 0) → `MAP_ROUTE134`

## Object events (35 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SLATEPORT_FAT_MAN` | `OBJ_EVENT_GFX_FAT_MAN` | 21,11 | `MOVEMENT_TYPE_WANDER_AROUND` | `SlateportCity_EventScript_FatMan` | `0` |
| `LOCALID_SLATEPORT_MAN_1` | `OBJ_EVENT_GFX_MAN_1` | 34,29 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SlateportCity_EventScript_Man1` | `0` |
| `LOCALID_SLATEPORT_RICH_BOY` | `OBJ_EVENT_GFX_RICH_BOY` | 5,13 | `MOVEMENT_TYPE_WANDER_AROUND` | `SlateportCity_EventScript_RichBoy` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 26,29 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_EventScript_Woman1` | `0` |
| `LOCALID_SLATEPORT_GRUNT_1` | `OBJ_EVENT_GFX_AQUA_MEMBER_F` | 31,27 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_AquaGrunt1` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_COOK` | `OBJ_EVENT_GFX_COOK` | 5,43 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_Cook` | `0` |
| `LOCALID_SLATEPORT_OLD_WOMAN` | `OBJ_EVENT_GFX_OLD_WOMAN` | 20,37 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_EventScript_OldWoman` | `0` |
| `LOCALID_SLATEPORT_GIRL` | `OBJ_EVENT_GFX_GIRL_1` | 8,42 | `MOVEMENT_TYPE_WANDER_AROUND` | `SlateportCity_EventScript_Girl` | `0` |
| `LOCALID_SLATEPORT_TY` | `OBJ_EVENT_GFX_CAMERAMAN` | 29,13 | `MOVEMENT_TYPE_FACE_LEFT` | `SlateportCity_EventScript_Ty` | `FLAG_HIDE_SLATEPORT_CITY_GABBY_AND_TY` |
| `LOCALID_SLATEPORT_GABBY` | `OBJ_EVENT_GFX_REPORTER_F` | 28,14 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_Gabby` | `FLAG_HIDE_SLATEPORT_CITY_GABBY_AND_TY` |
| `LOCALID_SLATEPORT_CAPT_STERN` | `OBJ_EVENT_GFX_SCIENTIST_1` | 28,13 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_CaptStern` | `FLAG_HIDE_SLATEPORT_CITY_CAPTAIN_STERN` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 37,41 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_Sailor1` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 28,46 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SlateportCity_EventScript_Sailor2` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 9,50 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `SlateportCity_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 16,46 | `MOVEMENT_TYPE_WANDER_AROUND` | `SlateportCity_EventScript_Man2` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 8,24 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `SlateportCity_EventScript_Maniac` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 15,31 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_EventScript_Woman2` | `0` |
| `LOCALID_SLATEPORT_GRUNT_2` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 30,27 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt2` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_3` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 29,27 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt3` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 6,38 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_DecorClerk` | `0` |
| `` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 5,51 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_DollClerk` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 34,51 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_Man3` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,47 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_EffortRibbonWoman` | `0` |
| `` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 11,47 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_PowerTMClerk` | `FLAG_HIDE_SLATEPORT_CITY_TM_SALESMAN` |
| `LOCALID_SLATEPORT_ENERGY_GURU` | `OBJ_EVENT_GFX_POKEFAN_M` | 5,47 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_EventScript_EnergyGuru` | `0` |
| `LOCALID_SLATEPORT_GRUNT_4` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 22,27 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt4` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_5` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 23,27 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_AquaGrunt5` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_6` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 24,27 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt6` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_7` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 21,26 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt7` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_8` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 20,26 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_EventScript_AquaGrunt8` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_9` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 26,27 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_AquaGrunt9` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 28,27 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_AquaGrunt10` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `LOCALID_SLATEPORT_GRUNT_11` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 25,27 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_EventScript_AquaGrunt11` | `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 11,37 | `MOVEMENT_TYPE_FACE_LEFT` | `SlateportCity_EventScript_BerryPowderClerk` | `0` |
| `LOCALID_SLATEPORT_SCOTT` | `OBJ_EVENT_GFX_SCOTT` | 10,12 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SLATEPORT_CITY_SCOTT` |

## Warps (11)
- #0 (19,19) → `MAP_SLATEPORT_CITY_POKEMON_CENTER_1F` warp #0
- #1 (13,26) → `MAP_SLATEPORT_CITY_MART` warp #0
- #2 (26,38) → `MAP_SLATEPORT_CITY_STERNS_SHIPYARD_1F` warp #0
- #3 (10,12) → `MAP_SLATEPORT_CITY_BATTLE_TENT_LOBBY` warp #0
- #4 (4,26) → `MAP_SLATEPORT_CITY_POKEMON_FAN_CLUB` warp #0
- #5 (30,26) → `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_1F` warp #0
- #6 (5,19) → `MAP_SLATEPORT_CITY_NAME_RATERS_HOUSE` warp #0
- #7 (31,26) → `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_1F` warp #1
- #8 (28,12) → `MAP_SLATEPORT_CITY_HARBOR` warp #0
- #9 (40,7) → `MAP_SLATEPORT_CITY_HARBOR` warp #2
- #10 (21,44) → `MAP_SLATEPORT_CITY_HOUSE` warp #0

## Coord events / triggers (1)
- (10,13) → `SlateportCity_EventScript_ScottBattleTentScene` (if `VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE` == `2`)

## BG events / signs (13)
- (8,19) [sign] → `SlateportCity_EventScript_NameRatersHouseSign`
- (20,19) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (21,19) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (14,26) [sign] → `Common_EventScript_ShowPokemartSign`
- (24,12) [sign] → `SlateportCity_EventScript_HarborSign`
- (15,26) [sign] → `Common_EventScript_ShowPokemartSign`
- (14,51) [sign] → `SlateportCity_EventScript_MarketSign`
- (26,26) [sign] → `SlateportCity_EventScript_OceanicMuseumSign`
- (16,22) [sign] → `SlateportCity_EventScript_CitySign`
- (8,26) [sign] → `SlateportCity_EventScript_PokemonFanClubSign`
- (7,13) [sign] → `SlateportCity_EventScript_BattleTentSign`
- (23,38) [sign] → `SlateportCity_EventScript_SternsShipyardSign`
- (10,36) [sign] → `SlateportCity_EventScript_BerryCrushRankingsSign`

## Referenced flags (13)
- `FLAG_BADGE07_GET`
- `FLAG_DOCK_REJECTED_DEVON_GOODS`
- `FLAG_ENABLE_SCOTT_MATCH_CALL`
- `FLAG_HIDE_MAP_NAME_POPUP`
- `FLAG_HIDE_SLATEPORT_CITY_CONTEST_REPORTER`
- `FLAG_HIDE_SLATEPORT_CITY_HARBOR_AQUA_GRUNT`
- `FLAG_HIDE_SLATEPORT_CITY_HARBOR_ARCHIE`
- `FLAG_HIDE_SLATEPORT_CITY_HARBOR_CAPTAIN_STERN`
- `FLAG_HIDE_SLATEPORT_CITY_HARBOR_SUBMARINE_SHADOW`
- `FLAG_RECEIVED_POWDER_JAR`
- `FLAG_RECEIVED_SECRET_POWER`
- `FLAG_SYS_GAME_CLEAR`
- `FLAG_VISITED_SLATEPORT_CITY`

## Referenced variables (11)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_1`
- `VAR_CONTEST_HALL_STATE`
- `VAR_RESULT`
- `VAR_SCOTT_STATE`
- `VAR_SLATEPORT_CITY_STATE`
- `VAR_SLATEPORT_MUSEUM_1F_STATE`
- `VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_ComeBackWithSecretPower`
- `gText_PleaseComeAgain`
- `gText_TheBagIsFull`

## Scripts (106)
### SlateportCity_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, SlateportCity_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, SlateportCity_OnFrame
```
### SlateportCity_OnTransition
```
setvar VAR_SLATEPORT_MUSEUM_1F_STATE, 0
call SlateportCity_EventScript_EnterSlateport
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_MovePeopleForSternInterview
call_if_eq VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 1, SlateportCity_EventScript_SetReadyForScottScene
end
```
### SlateportCity_EventScript_EnterSlateport
```
setflag FLAG_VISITED_SLATEPORT_CITY
setvar VAR_CONTEST_HALL_STATE, 0
setflag FLAG_HIDE_SLATEPORT_CITY_CONTEST_REPORTER
return
```
### SlateportCity_EventScript_MovePeopleForSternInterview
```
setobjectxyperm LOCALID_SLATEPORT_CAPT_STERN, 28, 13
setobjectxyperm LOCALID_SLATEPORT_OLD_WOMAN, 25, 13
setobjectxyperm LOCALID_SLATEPORT_RICH_BOY, 25, 14
setobjectxyperm LOCALID_SLATEPORT_COOK, 27, 16
setobjectxyperm LOCALID_SLATEPORT_GIRL, 28, 16
setobjectxyperm LOCALID_SLATEPORT_FAT_MAN, 29, 16
setobjectxyperm LOCALID_SLATEPORT_MAN_1, 31, 14
setobjectmovementtype LOCALID_SLATEPORT_CAPT_STERN, MOVEMENT_TYPE_FACE_DOWN
setobjectmovementtype LOCALID_SLATEPORT_OLD_WOMAN, MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT
setobjectmovementtype LOCALID_SLATEPORT_RICH_BOY, MOVEMENT_TYPE_FACE_UP_AND_RIGHT
setobjectmovementtype LOCALID_SLATEPORT_COOK, MOVEMENT_TYPE_FACE_UP
setobjectmovementtype LOCALID_SLATEPORT_GIRL, MOVEMENT_TYPE_FACE_UP
setobjectmovementtype LOCALID_SLATEPORT_FAT_MAN, MOVEMENT_TYPE_FACE_UP
setobjectmovementtype LOCALID_SLATEPORT_MAN_1, MOVEMENT_TYPE_FACE_LEFT
return
```
### SlateportCity_EventScript_SetReadyForScottScene
```
setflag FLAG_HIDE_MAP_NAME_POPUP
getplayerxy VAR_0x8004, VAR_0x8005
goto_if_eq VAR_0x8004, 30, SlateportCity_EventScript_MoveScottLeft
setobjectxyperm LOCALID_SLATEPORT_SCOTT, 23, 27
setobjectmovementtype LOCALID_SLATEPORT_SCOTT, MOVEMENT_TYPE_FACE_RIGHT
return
```
### SlateportCity_EventScript_MoveScottLeft
```
setobjectxyperm LOCALID_SLATEPORT_SCOTT, 22, 27
setobjectmovementtype LOCALID_SLATEPORT_SCOTT, MOVEMENT_TYPE_FACE_RIGHT
return
```
### SlateportCity_OnFrame
```
map_script_2 VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 1, SlateportCity_EventScript_ScottScene
```
### SlateportCity_EventScript_ScottScene
```
lockall
addobject LOCALID_SLATEPORT_SCOTT
applymovement LOCALID_PLAYER, SlateportCity_Movement_PlayerFaceScott
applymovement LOCALID_SLATEPORT_SCOTT, SlateportCity_Movement_ScottApproachPlayer
waitmovement 0
msgbox SlateportCity_Text_YouDroveTeamAquaAway, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_SCOTT, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
delay 60
msgbox SlateportCity_Text_MaybeThisTrainer, MSGBOX_DEFAULT
applymovement LOCALID_SLATEPORT_SCOTT, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox SlateportCity_Text_LetsRegisterEachOther, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox SlateportCity_Text_RegisteredScott, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_SCOTT_MATCH_CALL
msgbox SlateportCity_Text_KeepEyeOnTrainersBeSeeingYou, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_SCOTT, SlateportCity_Movement_ScottExit
waitmovement 0
removeobject LOCALID_SLATEPORT_SCOTT
setobjectxyperm LOCALID_SLATEPORT_SCOTT, 10, 12
setobjectmovementtype LOCALID_SLATEPORT_SCOTT, MOVEMENT_TYPE_FACE_DOWN
clearflag FLAG_HIDE_MAP_NAME_POPUP
setvar VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 2
addvar VAR_SCOTT_STATE, 1
releaseall
end
```
### SlateportCity_Movement_PlayerFaceScott
```
delay_16
delay_8
walk_in_place_faster_left
step_end
```
### SlateportCity_Movement_ScottApproachPlayer
```
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### SlateportCity_Movement_ScottExit
```
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### SlateportCity_EventScript_EnergyGuru
```
lock
faceplayer
message SlateportCity_Text_EnergyGuruSellWhatYouNeed
waitmessage
pokemart SlateportCity_Pokemart_EnergyGuru
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### SlateportCity_Pokemart_EnergyGuru
```
pokemartlistend
```
### SlateportCity_EventScript_EffortRibbonWoman
```
lock
faceplayer
bufferleadmonspeciesname STR_VAR_1
msgbox SlateportCity_Text_OhYourPokemon, MSGBOX_DEFAULT
specialvar VAR_RESULT, LeadMonHasEffortRibbon
call_if_eq VAR_RESULT, TRUE, SlateportCity_EventScript_MonHasEffortRibbon
specialvar VAR_RESULT, Special_AreLeadMonEVsMaxedOut
call_if_eq VAR_RESULT, FALSE, SlateportCity_EventScript_MonEVsNotMaxed
msgbox SlateportCity_Text_PleaseGiveItThisEffortRibbon, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_ITEM
message SlateportCity_Text_ReceivedEffortRibbon
waitfanfare
msgbox SlateportCity_Text_PutEffortRibbonOnMon, MSGBOX_DEFAULT
special GiveLeadMonEffortRibbon
release
end
```
### SlateportCity_EventScript_MonEVsNotMaxed
```
msgbox SlateportCity_Text_GoForItLittleHarder, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_MonHasEffortRibbon
```
msgbox SlateportCity_Text_EffortRibbonLooksGoodOnIt, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Cook
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_CookSternInterview
msgbox SlateportCity_Text_SeaweedFullOfLife, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_CookSternInterview
```
msgbox SlateportCity_Text_CaptainComeBackWithBigFish, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_OldWoman
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_OldWomanSternInterview
msgbox SlateportCity_Text_HowTownIsBornAndGrows, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_OldWomanSternInterview
```
msgbox SlateportCity_Text_CaptSternBeingInterviewed, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Girl
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_GirlSternInterview
goto_if_set FLAG_RECEIVED_SECRET_POWER, SlateportCity_EventScript_GirlSecretBase
msgbox SlateportCity_Text_SlateportWonderfulPlace, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_GirlSternInterview
```
msgbox SlateportCity_Text_InterviewerSoCool, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_GirlSecretBase
```
msgbox SlateportCity_Text_BuyBricksSoDecorWontGetDirty, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_RichBoy
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_RichBoySternInterview
msgbox SlateportCity_Text_GoingToCompeteInBattleTent, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_RichBoySternInterview
```
msgbox SlateportCity_Text_SternSaysDiscoveredSomething, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_FatMan
```
goto_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_FatManSternInterview
msgbox SlateportCity_Text_BushedHikingFromMauville, MSGBOX_NPC
end
```
### SlateportCity_EventScript_FatManSternInterview
```
msgbox SlateportCity_Text_AmIOnTV, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_Man1
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_Man1SternInterview
msgbox SlateportCity_Text_EveryoneCallsHimCaptStern, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Man1SternInterview
```
msgbox SlateportCity_Text_CaptainsACelebrity, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Woman1
```
lock
faceplayer
goto_if_set FLAG_DOCK_REJECTED_DEVON_GOODS, SlateportCity_EventScript_Woman1AquaGone
msgbox SlateportCity_Text_WhatsLongLineOverThere, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Woman1AquaGone
```
msgbox SlateportCity_Text_VisitedMuseumOften, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_BattleTentSign
```
msgbox SlateportCity_Text_BattleTentSign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_SternsShipyardSign
```
lockall
goto_if_set FLAG_SYS_GAME_CLEAR, SlateportCity_EventScript_SternsShipyardFerryComplete
goto_if_set FLAG_BADGE07_GET, SlateportCity_EventScript_SternsShipyardNearsCompletion
msgbox SlateportCity_Text_SternsShipyardWantedSign, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_EventScript_SternsShipyardNearsCompletion
```
msgbox SlateportCity_Text_SternsShipyardNearsCompletion, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_EventScript_SternsShipyardFerryComplete
```
msgbox SlateportCity_Text_SternsShipyardFerryComplete, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_EventScript_PokemonFanClubSign
```
msgbox SlateportCity_Text_PokemonFanClubSign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_OceanicMuseumSign
```
msgbox SlateportCity_Text_OceanicMuseumSign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_CitySign
```
msgbox SlateportCity_Text_CitySign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_MarketSign
```
msgbox SlateportCity_Text_MarketSign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_HarborSign
```
lockall
goto_if_set FLAG_SYS_GAME_CLEAR, SlateportCity_EventScript_HarborSignFerryComplete
msgbox SlateportCity_Text_HarborFerryUnderConstruction, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_EventScript_HarborSignFerryComplete
```
msgbox SlateportCity_Text_HarborSign, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_EventScript_NameRatersHouseSign
```
msgbox SlateportCity_Text_NameRatersHouseSign, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_Maniac
```
lock
faceplayer
call_if_eq VAR_SLATEPORT_CITY_STATE, 1, SlateportCity_EventScript_ManiacSternInterview
msgbox SlateportCity_Text_GetNameRaterToHelpYou, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_ManiacSternInterview
```
msgbox SlateportCity_Text_GetNameRaterToHelpYou, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_Woman2
```
msgbox SlateportCity_Text_CantChangeTradeMonName, MSGBOX_NPC
end
```
### SlateportCity_EventScript_Sailor1
```
msgbox SlateportCity_Text_SeaIsSoWet, MSGBOX_NPC
end
```
### SlateportCity_EventScript_Sailor2
```
msgbox SlateportCity_Text_SinkOldBoats, MSGBOX_NPC
end
```
### SlateportCity_EventScript_PokefanF
```
msgbox SlateportCity_Text_BuyTooMuch, MSGBOX_NPC
end
```
### SlateportCity_EventScript_Man2
```
msgbox SlateportCity_Text_BattleTentBuiltRecently, MSGBOX_NPC
end
```
### SlateportCity_EventScript_AquaGrunt1
```
lock
faceplayer
msgbox SlateportCity_Text_QuitPushing, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_1, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt2
```
lock
faceplayer
msgbox SlateportCity_Text_AquaHasPolicy, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_2, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt3
```
lock
faceplayer
msgbox SlateportCity_Text_BossIsBrilliant, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_3, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt4
```
lock
faceplayer
msgbox SlateportCity_Text_WhatsNewSchemeIWonder, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_4, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt5
```
lock
faceplayer
msgbox SlateportCity_Text_ShouldTakeItAll, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_5, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt6
```
lock
faceplayer
msgbox SlateportCity_Text_DontButtIn, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_6, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt7
```
lock
faceplayer
msgbox SlateportCity_Text_RemindsMeOfLongLineForGames, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_7, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt8
```
lock
faceplayer
msgbox SlateportCity_Text_WhyAreWeLiningUp, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_8, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_AquaGrunt9
```
lock
faceplayer
playse SE_PIN
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_Delay48
waitmovement 0
msgbox SlateportCity_Text_WhatDoYouWant, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_FaceOriginalDirection
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, SlateportCity_Movement_DelayAquaGrunt
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_Text_IllReadSignForYou, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_FaceOriginalDirection
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, SlateportCity_Movement_DelayAquaGrunt
waitmovement 0
msgbox SlateportCity_Text_SaysSomethingLikeSeaIsEndless, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_FacePlayer
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, SlateportCity_Movement_DelayAquaGrunt
waitmovement 0
applymovement LOCALID_SLATEPORT_GRUNT_9, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_Movement_DelayAquaGrunt
```
delay_16
delay_16
step_end
```
### SlateportCity_EventScript_AquaGrunt10
```
msgbox SlateportCity_Text_ShouldveBroughtMyGameBoy, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_AquaGrunt11
```
lock
faceplayer
msgbox SlateportCity_Text_HotSpringsAfterOperation, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GRUNT_11, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### SlateportCity_EventScript_DollClerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemartdecoration SlateportCity_PokemartDecor_Dolls
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemartDecor_Dolls
```
pokemartlistend
```
### SlateportCity_EventScript_ComeBackWithSecretPower
```
msgbox gText_ComeBackWithSecretPower, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_DecorClerk
```
lock
faceplayer
goto_if_unset FLAG_RECEIVED_SECRET_POWER, SlateportCity_EventScript_ComeBackWithSecretPower
message gText_HowMayIServeYou
waitmessage
pokemartdecoration SlateportCity_PokemartDecor
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemartDecor
```
pokemartlistend
```
### SlateportCity_EventScript_PowerTMClerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart SlateportCity_Pokemart_PowerTMs
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### SlateportCity_Pokemart_PowerTMs
```
pokemartlistend
```
### SlateportCity_EventScript_CaptStern
```
lockall
msgbox SlateportCity_Text_SternMoveAheadWithExploration, MSGBOX_DEFAULT
msgbox SlateportCity_Text_GabbyWonderfulThanksForInterview, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_GABBY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 10
applymovement LOCALID_SLATEPORT_TY, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
delay 25
applymovement LOCALID_SLATEPORT_CAPT_STERN, SlateportCity_Movement_SternWatchGabbyAndTyExit
applymovement LOCALID_PLAYER, SlateportCity_Movement_PlayerFaceStern
applymovement LOCALID_SLATEPORT_GABBY, SlateportCity_Movement_GabbyExit
applymovement LOCALID_SLATEPORT_TY, SlateportCity_Movement_TyExit
waitmovement 0
removeobject LOCALID_SLATEPORT_GABBY
removeobject LOCALID_SLATEPORT_TY
msgbox SlateportCity_Text_SternWhewFirstInterview, MSGBOX_DEFAULT
applymovement LOCALID_SLATEPORT_CAPT_STERN, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox SlateportCity_Text_OhPlayerWeMadeDiscovery, MSGBOX_DEFAULT
playbgm MUS_ENCOUNTER_AQUA, FALSE
msgbox SlateportCity_Text_AquaWillAssumeControlOfSubmarine, MSGBOX_DEFAULT
applymovement LOCALID_SLATEPORT_COOK, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_SLATEPORT_FAT_MAN, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_SLATEPORT_OLD_WOMAN, SlateportCity_Movement_OldWomanConcern
applymovement LOCALID_SLATEPORT_RICH_BOY, Common_Movement_QuestionMark
applymovement LOCALID_SLATEPORT_MAN_1, SlateportCity_Movement_ManConcern
waitmovement 0
applymovement LOCALID_SLATEPORT_CAPT_STERN, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox SlateportCity_Text_SternWhatWasAllThat, MSGBOX_DEFAULT
playse SE_PIN
applymovement LOCALID_SLATEPORT_CAPT_STERN, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_SLATEPORT_CAPT_STERN, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_SLATEPORT_CAPT_STERN, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox SlateportCity_Text_FromHarborTryingToTakeSub, MSGBOX_DEFAULT
msgbox SlateportCity_Text_PleaseComeWithMe, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_SLATEPORT_CAPT_STERN, SlateportCity_Movement_SternEnterHarbor
applymovement LOCALID_PLAYER, SlateportCity_Movement_PlayerEnterHarbor
waitmovement 0
removeobject LOCALID_SLATEPORT_CAPT_STERN
clearflag FLAG_HIDE_SLATEPORT_CITY_HARBOR_CAPTAIN_STERN
clearflag FLAG_HIDE_SLATEPORT_CITY_HARBOR_SUBMARINE_SHADOW
clearflag FLAG_HIDE_SLATEPORT_CITY_HARBOR_AQUA_GRUNT
clearflag FLAG_HIDE_SLATEPORT_CITY_HARBOR_ARCHIE
setvar VAR_SLATEPORT_CITY_STATE, 2
warp MAP_SLATEPORT_CITY_HARBOR, 11, 14
waitstate
releaseall
end
```
### SlateportCity_Movement_OldWomanConcern
```
delay_16
delay_16
emote_question_mark
walk_in_place_faster_right
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### SlateportCity_Movement_ManConcern
```
emote_question_mark
walk_in_place_faster_up
delay_16
walk_in_place_faster_down
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### SlateportCity_Movement_GabbyExit
```
delay_16
walk_left
walk_left
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### SlateportCity_Movement_TyExit
```
walk_down
walk_left
walk_left
walk_left
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### SlateportCity_Movement_Unused
```
walk_down
walk_in_place_faster_up
step_end
```
### SlateportCity_Movement_SternEnterHarbor
```
walk_right
walk_up
walk_up
set_invisible
step_end
```
### SlateportCity_Movement_SternWatchGabbyAndTyExit
```
delay_16
delay_16
delay_16
delay_16
delay_16
walk_down
walk_left
step_end
```
### SlateportCity_Movement_PlayerEnterHarbor
```
walk_in_place_faster_right
delay_16
delay_16
walk_right
walk_up
step_end
```
### SlateportCity_Movement_PlayerFaceStern
```
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
walk_in_place_faster_down
step_end
```
### SlateportCity_EventScript_Ty
```
msgbox SlateportCity_Text_BigSmileForCamera, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_Gabby
```
msgbox SlateportCity_Text_MostInvaluableExperience, MSGBOX_SIGN
end
```
### SlateportCity_EventScript_Man3
```
msgbox SlateportCity_Text_WonderIfLighthouseStartlesPokemon, MSGBOX_NPC
end
```
### SlateportCity_EventScript_BerryPowderClerk
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_POWDER_JAR, SlateportCity_EventScript_ReceivedPowderJar
msgbox SlateportCity_Text_ExplainBerries, MSGBOX_DEFAULT
giveitem ITEM_POWDER_JAR
setflag FLAG_RECEIVED_POWDER_JAR
msgbox SlateportCity_Text_ExplainBerryPowder, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_ReceivedPowderJar
```
setvar VAR_0x8004, 1
specialvar VAR_RESULT, HasEnoughBerryPowder
goto_if_eq VAR_RESULT, FALSE, SlateportCity_EventScript_ExplainBerryPowder
msgbox SlateportCity_Text_BroughtMeSomeBerryPowder, MSGBOX_DEFAULT
special DisplayBerryPowderVendorMenu
goto SlateportCity_EventScript_ChooseBerryPowderItem
end
```
### SlateportCity_EventScript_ExplainBerryPowder
```
msgbox SlateportCity_Text_ExplainBerryPowder, MSGBOX_DEFAULT
release
end
```
### SlateportCity_EventScript_ChooseBerryPowderItem
```
message SlateportCity_Text_ExchangeWhatWithIt
waitmessage
setvar VAR_0x8004, SCROLL_MULTI_BERRY_POWDER_VENDOR
special ShowScrollableMultichoice
switch VAR_RESULT
case 0, SlateportCity_EventScript_EnergyPowder
case 1, SlateportCity_EventScript_EnergyRoot
case 2, SlateportCity_EventScript_HealPowder
case 3, SlateportCity_EventScript_RevivalHerb
case 4, SlateportCity_EventScript_Protein
case 5, SlateportCity_EventScript_Iron
case 6, SlateportCity_EventScript_Carbos
case 7, SlateportCity_EventScript_Calcium
case 8, SlateportCity_EventScript_Zinc
case 9, SlateportCity_EventScript_HPUp
case 10, SlateportCity_EventScript_PPUp
case 11, SlateportCity_EventScript_CancelPowderItemSelect
case MULTI_B_PRESSED, SlateportCity_EventScript_CancelPowderItemSelect
end
```
### SlateportCity_EventScript_EnergyPowder
```
bufferitemname STR_VAR_1, ITEM_ENERGY_POWDER
setvar VAR_0x8008, ITEM_ENERGY_POWDER
setvar VAR_0x8009, 50
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_EnergyRoot
```
bufferitemname STR_VAR_1, ITEM_ENERGY_ROOT
setvar VAR_0x8008, ITEM_ENERGY_ROOT
setvar VAR_0x8009, 80
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_HealPowder
```
bufferitemname STR_VAR_1, ITEM_HEAL_POWDER
setvar VAR_0x8008, ITEM_HEAL_POWDER
setvar VAR_0x8009, 50
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_RevivalHerb
```
bufferitemname STR_VAR_1, ITEM_REVIVAL_HERB
setvar VAR_0x8008, ITEM_REVIVAL_HERB
setvar VAR_0x8009, 300
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_Protein
```
bufferitemname STR_VAR_1, ITEM_PROTEIN
setvar VAR_0x8008, ITEM_PROTEIN
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_Iron
```
bufferitemname STR_VAR_1, ITEM_IRON
setvar VAR_0x8008, ITEM_IRON
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_Carbos
```
bufferitemname STR_VAR_1, ITEM_CARBOS
setvar VAR_0x8008, ITEM_CARBOS
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_Calcium
```
bufferitemname STR_VAR_1, ITEM_CALCIUM
setvar VAR_0x8008, ITEM_CALCIUM
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_Zinc
```
bufferitemname STR_VAR_1, ITEM_ZINC
setvar VAR_0x8008, ITEM_ZINC
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_HPUp
```
bufferitemname STR_VAR_1, ITEM_HP_UP
setvar VAR_0x8008, ITEM_HP_UP
setvar VAR_0x8009, 1000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_PPUp
```
bufferitemname STR_VAR_1, ITEM_PP_UP
setvar VAR_0x8008, ITEM_PP_UP
setvar VAR_0x8009, 3000
goto SlateportCity_EventScript_TryBuyBerryPowderItem
end
```
### SlateportCity_EventScript_CancelPowderItemSelect
```
msgbox SlateportCity_Text_ComeBackToTradeBerryPowder, MSGBOX_DEFAULT
special RemoveBerryPowderVendorMenu
release
end
```
### SlateportCity_EventScript_TryBuyBerryPowderItem
```
msgbox SlateportCity_Text_ExchangeBerryPowderForItem, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, SlateportCity_EventScript_ChooseBerryPowderItem
copyvar VAR_0x8004, VAR_0x8009
specialvar VAR_RESULT, HasEnoughBerryPowder
goto_if_eq VAR_RESULT, FALSE, SlateportCity_EventScript_NotEnoughBerryPowder
giveitem VAR_0x8008
goto_if_eq VAR_RESULT, FALSE, SlateportCity_EventScript_NoRoomForBerryPowderItem
copyvar VAR_0x8004, VAR_0x8009
special TakeBerryPowder
special PrintPlayerBerryPowderAmount
msgbox SlateportCity_Text_FineBerryPowderTradeSomethingElse, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SlateportCity_EventScript_ChooseBerryPowderItem
msgbox SlateportCity_Text_WhenYouGetMoreBringItToMe, MSGBOX_DEFAULT
special RemoveBerryPowderVendorMenu
release
end
```
### SlateportCity_EventScript_NoRoomForBerryPowderItem
```
msgbox gText_TheBagIsFull, MSGBOX_DEFAULT
special RemoveBerryPowderVendorMenu
release
end
```
### SlateportCity_EventScript_NotEnoughBerryPowder
```
msgbox SlateportCity_Text_DontHaveEnoughBerryPowder, MSGBOX_DEFAULT
goto SlateportCity_EventScript_ChooseBerryPowderItem
end
```
### SlateportCity_EventScript_ScottBattleTentScene
```
lockall
applymovement LOCALID_PLAYER, Common_Movement_FaceUp
waitmovement 0
opendoor 10, 12
waitdooranim
addobject LOCALID_SLATEPORT_SCOTT
applymovement LOCALID_PLAYER, SlateportCity_Movement_PushPlayerDown
applymovement LOCALID_SLATEPORT_SCOTT, SlateportCity_Movement_ScottExitBattleTent
waitmovement 0
closedoor 10, 12
waitdooranim
msgbox SlateportCity_Text_TakingBattleTentChallenge, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, SlateportCity_Movement_PlayerWatchScottExit
applymovement LOCALID_SLATEPORT_SCOTT, SlateportCity_Movement_ScottExitAfterBattleTent
waitmovement 0
removeobject LOCALID_SLATEPORT_SCOTT
addvar VAR_SCOTT_STATE, 1
setvar VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 3
releaseall
end
```
### SlateportCity_Movement_PushPlayerDown
```
lock_facing_direction
walk_down
unlock_facing_direction
step_end
```
### SlateportCity_Movement_PlayerWatchScottExit
```
delay_16
walk_in_place_faster_right
step_end
```
### SlateportCity_Movement_ScottExitBattleTent
```
delay_8
walk_down
step_end
```
### SlateportCity_Movement_ScottExitAfterBattleTent
```
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### SlateportCity_EventScript_BerryCrushRankingsSign
```
lockall
special ShowBerryCrushRankings
releaseall
end
```

## Texts (78)
### SlateportCity_Text_EnergyGuruSellWhatYouNeed
```
I'm the ENERGY GURU! I'll go for it and\nsell you what you need!$
```
### SlateportCity_Text_OhYourPokemon
```
Oh?\nYour {STR_VAR_1}…$
```
### SlateportCity_Text_PleaseGiveItThisEffortRibbon
```
Went for it stupendously!\pAs its reward, please give it this\nEFFORT RIBBON.$
```
### SlateportCity_Text_ReceivedEffortRibbon
```
{PLAYER} received the EFFORT RIBBON.$
```
### SlateportCity_Text_PutEffortRibbonOnMon
```
{PLAYER} put the EFFORT RIBBON\non {STR_VAR_1}.$
```
### SlateportCity_Text_GoForItLittleHarder
```
You have to go for it a little harder.\pIf you do, I'll give your POKéMON\nsomething nice.$
```
### SlateportCity_Text_EffortRibbonLooksGoodOnIt
```
Oh! Your {STR_VAR_1}, that EFFORT\nRIBBON looks good on it!$
```
### SlateportCity_Text_WonderIfLighthouseStartlesPokemon
```
The light of the lighthouse reaches\ndozens of miles away.\pI wonder if it doesn't startle POKéMON\nin the sea.$
```
### SlateportCity_Text_SeaweedFullOfLife
```
Ooh, look at this!\pThe seaweed you can get around these\nparts is fresh and full of life.\pWhy, it looks like it can even rear up\nand attack!$
```
### SlateportCity_Text_HowTownIsBornAndGrows
```
Where the water is clean, the fruits\nof bountiful harvest gather.\pAnd where people gather, a market\nsoon starts.\pThat is how a town is born and grows.$
```
### SlateportCity_Text_SlateportWonderfulPlace
```
Shopping where you can breathe the\nscent of the ocean…\pSLATEPORT is such a wonderful place!$
```
### SlateportCity_Text_BuyBricksSoDecorWontGetDirty
```
If you put DOLLS or CUSHIONS on\nthe floor, they'll get dirty.\pI'm going to buy some BRICKS so my\nDOLLS and CUSHIONS won't get dirty\lwhen I leave them out.$
```
### SlateportCity_Text_GoingToCompeteInBattleTent
```
Wroooar! I'm going to compete in\nthe BATTLE TENT, too!\pBut before that, I need to catch\nsome POKéMON!$
```
### SlateportCity_Text_BushedHikingFromMauville
```
Whew… I'm just bushed…\pI hiked over from MAUVILLE CITY.\nBut, boy, this city's huge.\pIf I'd known this, I would've ridden\nmy BIKE here.$
```
### SlateportCity_Text_EveryoneCallsHimCaptStern
```
STERN, the fellow who built the\nMUSEUM, also happens to be the leader\lof an undersea exploration team.\pSo, everyone calls him CAPT. STERN.$
```
### SlateportCity_Text_WhatsLongLineOverThere
```
What is that over there?\nThat long line…$
```
### SlateportCity_Text_VisitedMuseumOften
```
When I was a child, I visited\nthe MUSEUM often.\pI used to dream about the mysteries of\nthe sea after seeing the exhibits.$
```
### SlateportCity_Text_QuitPushing
```
Hey, there! Quit pushing!\nThis is the line, can't you see?$
```
### SlateportCity_Text_AquaHasPolicy
```
TEAM AQUA has a policy of\nassembling and dispersing at\lthe operation site.$
```
### SlateportCity_Text_BossIsBrilliant
```
Our BOSS is brilliant.\pWhat would he want to do with\na MUSEUM now?$
```
### SlateportCity_Text_WhatsNewSchemeIWonder
```
What's the new scheme, I wonder?\pOur BOSS is scary when he's mad, so\nI'd better not screw things up…$
```
### SlateportCity_Text_ShouldTakeItAll
```
If there's something we need in\nthe MUSEUM, we should take it all!$
```
### SlateportCity_Text_DontButtIn
```
Hey, you there!\nDon't butt in!$
```
### SlateportCity_Text_RemindsMeOfLongLineForGames
```
A long line, huh?\pIt reminds me of the times I lined up to\nbuy smash-hit games…$
```
### SlateportCity_Text_WhyAreWeLiningUp
```
Why are we even lining up and paying?\nWe should just march in!$
```
### SlateportCity_Text_WhatDoYouWant
```
What?\nWhat do you want?$
```
### SlateportCity_Text_IllReadSignForYou
```
You want to read this sign?\nI'll read it for you!$
```
### SlateportCity_Text_SaysSomethingLikeSeaIsEndless
```
Let's see…\pUm… I think it says something like\n“the life in the sea is endless.”\pYup, I'm pretty sure that's what\nit says.$
```
### SlateportCity_Text_ShouldveBroughtMyGameBoy
```
Grumble…\pI should've brought my Game Boy\nAdvance so I wouldn't get bored in line…\pGrumble…$
```
### SlateportCity_Text_HotSpringsAfterOperation
```
When this operation's over, I'll take\nyou to a hot spring spa!\pThat's what our leader said.\nI can't wait!$
```
### SlateportCity_Text_SeaIsSoWet
```
The sea is just so vast…\pCould the sea have been made by\nthe tears shed by POKéMON?$
```
### SlateportCity_Text_SinkOldBoats
```
Do you know what they do with old\nships that become too creaky to sail?\pThey sink them in the sea so they\nbecome habitats for POKéMON.$
```
### SlateportCity_Text_BuyTooMuch
```
Whenever I visit here, I get carried\naway and buy too much.$
```
### SlateportCity_Text_GetNameRaterToHelpYou
```
If you want to change your POKéMON's\nnickname, you'll have to get the NAME\lRATER to help you.$
```
### SlateportCity_Text_CantChangeTradeMonName
```
Any POKéMON you get in a trade,\nyou can't change its nickname.\pThe original TRAINER's love for that\nPOKéMON is in the nickname.$
```
### SlateportCity_Text_BattleTentBuiltRecently
```
Recently, a BATTLE TENT was built\nin SLATEPORT.\pGYMS are fun, but the BATTLE TENT's\nawesome in its own way.\pYou should go find tough POKéMON\nfor the BATTLE TENT!$
```
### SlateportCity_Text_CaptSternBeingInterviewed
```
I was hoping that it was a famous star\nso I could get an autograph.\pBut who's that being interviewed?\nIsn't that CAPT. STERN?$
```
### SlateportCity_Text_InterviewerSoCool
```
That lady interviewer is so cool\nand pretty.\pWhen I grow up, I'm going to be\nan international journalist!$
```
### SlateportCity_Text_SternSaysDiscoveredSomething
```
CAPT. STERN says they discovered\nsomething at the bottom of the sea.\pI wonder what it is?\nWhat could it be?$
```
### SlateportCity_Text_CaptainComeBackWithBigFish
```
What's going on here?\pDid the good CAPTAIN come back with\na big fish from the ocean floor?$
```
### SlateportCity_Text_AmIOnTV
```
Hey! Are you watching?\nAm I on TV?$
```
### SlateportCity_Text_CaptainsACelebrity
```
A TV interview! Here!\nThe CAPTAIN's a celebrity!$
```
### SlateportCity_Text_BigSmileForCamera
```
TY: Okay, CAPT. STERN, a big smile\nfor the camera!$
```
### SlateportCity_Text_MostInvaluableExperience
```
GABBY: I see, I see. You've had a most\ninvaluable experience…$
```
### SlateportCity_Text_SternMoveAheadWithExploration
```
CAPT. STERN: Yes, indeed. We intend to\nmove ahead with our exploration.$
```
### SlateportCity_Text_GabbyWonderfulThanksForInterview
```
GABBY: That's wonderful, CAPT. STERN!\nThank you for taking the time from\lyour busy schedule to talk to us.\pWe hope we can interview you again\nwith news of more discoveries!$
```
### SlateportCity_Text_SternWhewFirstInterview
```
CAPT. STERN: Whew…\pThat was my first time to be filmed for\nTV. That was nerve-wracking.$
```
### SlateportCity_Text_OhPlayerWeMadeDiscovery
```
Oh! {PLAYER}{KUN}!\nYou're looking great!\pWe made a huge discovery on our last\nseafloor exploration.\pWe found an underwater cavern on\nROUTE 128.\pWe think it's the habitat of a POKéMON\nthat's said to have been long extinct.$
```
### SlateportCity_Text_AquaWillAssumeControlOfSubmarine
```
Fufufu…\nCAPT. STERN, I presume.\pWe of TEAM AQUA will assume\ncontrol of your submarine!\pYour objections are meaningless!\nWe expect your total cooperation!\pFufufu…\nJust watch and learn what TEAM\lAQUA has planned!$
```
### SlateportCity_Text_SternWhatWasAllThat
```
CAPT. STERN: What was that all about?\pIt sounded like someone using\na megaphone…\pWhere did it come from?$
```
### SlateportCity_Text_FromHarborTryingToTakeSub
```
It's from the HARBOR!\pThe submarine!\nThey're trying to take it!$
```
### SlateportCity_Text_PleaseComeWithMe
```
{PLAYER}{KUN}!\nPlease, come with me!$
```
### SlateportCity_Text_BattleTentSign
```
BATTLE TENT SLATEPORT SITE\n“Find it! The ultimate POKéMON!”$
```
### SlateportCity_Text_SternsShipyardWantedSign
```
STERN'S SHIPYARD\p“Wanted: A sailor capable of sailing\nin all currents.”$
```
### SlateportCity_Text_SternsShipyardNearsCompletion
```
STERN'S SHIPYARD\p“The ferry S.S. TIDAL nears\ncompletion for serving the ports of\lSLATEPORT and LILYCOVE.”$
```
### SlateportCity_Text_SternsShipyardFerryComplete
```
STERN'S SHIPYARD\p“Boarding of the SLATEPORT-LILYCOVE\nferry S.S. TIDAL is handled at the\lHARBOR.”$
```
### SlateportCity_Text_PokemonFanClubSign
```
POKéMON FAN CLUB\n“Calling all fans of POKéMON!”$
```
### SlateportCity_Text_OceanicMuseumSign
```
“The endless sea sustains\nall life.”\pOCEANIC MUSEUM$
```
### SlateportCity_Text_CitySign
```
SLATEPORT CITY\p“The port where people and POKéMON\ncross paths.”$
```
### SlateportCity_Text_MarketSign
```
SLATEPORT MARKET\n“Unique items found nowhere else!”$
```
### SlateportCity_Text_HarborFerryUnderConstruction
```
SLATEPORT HARBOR\p“The ferry S.S. TIDAL is under\nconstruction in the SHIPYARD.\p“Service is scheduled to begin\nshortly.”$
```
### SlateportCity_Text_HarborSign
```
SLATEPORT HARBOR\p“Enjoy a delightful cruise on\nthe ferry S.S. TIDAL.”$
```
### SlateportCity_Text_NameRatersHouseSign
```
NAME RATER'S HOUSE\n“POKéMON nicknames rated.”$
```
### SlateportCity_Text_ExplainBerries
```
If a wild POKéMON gets hurt, it heals\nitself by chewing on BERRIES.\pDid you know that?\pSomebody saw that and got the idea\nof making medicine from BERRIES.\pDid you know that?\pTo turn BERRIES into medicine,\nthey must be crushed into powder.\pDid you know that?\pYou seem to have an interest\nin BERRIES!\pI've got something good for someone\nlike you.$
```
### SlateportCity_Text_ExplainBerryPowder
```
I recently had machines installed at\nPOKéMON CENTERS for crushing BERRIES.\pThe BERRY CRUSH machines are at\nthe DIRECT CORNER upstairs.\pDid you know?\pCould you make BERRY POWDER for\nme using those machines?\pI can make you all sorts of medicine\nif you bring me lots of BERRY POWDER.$
```
### SlateportCity_Text_BroughtMeSomeBerryPowder
```
Have you brought me some\nBERRY POWDER?$
```
### SlateportCity_Text_ExchangeWhatWithIt
```
What would you like to exchange\nit with?$
```
### SlateportCity_Text_ExchangeBerryPowderForItem
```
Okay, you want to exchange your\nBERRY POWDER for one {STR_VAR_1}?$
```
### SlateportCity_Text_DontHaveEnoughBerryPowder
```
Oh, dear. You don't have enough\nBERRY POWDER.$
```
### SlateportCity_Text_FineBerryPowderTradeSomethingElse
```
This is fine BERRY POWDER.\nIt will make excellent medicine.\pWould you like to trade more of your\nBERRY POWDER for something else?$
```
### SlateportCity_Text_WhenYouGetMoreBringItToMe
```
Okay! When you get some more\nBERRY POWDER, bring it to me, please!$
```
### SlateportCity_Text_ComeBackToTradeBerryPowder
```
Come back if you'd like to trade your\nBERRY POWDER for some medicine.\pI'm always running a bazaar here.\pDid you know?$
```
### SlateportCity_Text_YouDroveTeamAquaAway
```
SCOTT: Huh?\nI'm sure I met you somewhere before.\pHave I introduced myself to you?\nIf not, my name's SCOTT.\pI just saw TEAM AQUA run away from\nhere like they were stung.\pLet me guess--you drove them away?$
```
### SlateportCity_Text_MaybeThisTrainer
```
SCOTT: Hmm…\nMaybe, just maybe, this TRAINER…$
```
### SlateportCity_Text_LetsRegisterEachOther
```
SCOTT: All right! I think you're going\nto become a good friend.\pSo, let's register each other in our\nPOKéNAVS.\p… … … … … …$
```
### SlateportCity_Text_RegisteredScott
```
Registered this SCOTT person\nin the POKéNAV.$
```
### SlateportCity_Text_KeepEyeOnTrainersBeSeeingYou
```
SCOTT: What I'd like to do is tag along\nwith you, but I do want to keep an eye\lon the talents of other people, too.\pSo, I'll be off to roam other towns\na bit more.\pBe seeing you, {PLAYER}{KUN}!$
```
### SlateportCity_Text_TakingBattleTentChallenge
```
SCOTT: Oh, hey!\nIf it isn't {PLAYER}{KUN}!\p{PLAYER}{KUN}, let me guess--you're going\nto take the BATTLE TENT challenge?\pYeah! That's a good idea!\nThat's a really great idea!\pAfter all, a tough TRAINER is\nthe perfect fit for the BATTLE TENT!\pGive it your best effort!$
```

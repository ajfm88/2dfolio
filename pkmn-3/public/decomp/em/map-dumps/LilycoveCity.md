# LilycoveCity

## Metadata
- **id**: `MAP_LILYCOVE_CITY`
- **layout**: `LAYOUT_LILYCOVE_CITY`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- left (offset 10) → `MAP_ROUTE121`
- right (offset -10) → `MAP_ROUTE124`

## Object events (22 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SAILOR` | 32,20 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `LilycoveCity_EventScript_Sailor2` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_1` | 15,18 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 28,28 | `MOVEMENT_TYPE_LOOK_AROUND` | `LilycoveCity_EventScript_Man3` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 21,15 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_EventScript_RichBoy` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 16,9 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `LilycoveCity_EventScript_Man2` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 35,27 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_EventScript_Woman2` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 35,37 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_EventScript_ExpertM1` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 34,37 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_EventScript_ExpertF` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 57,17 | `MOVEMENT_TYPE_LOOK_AROUND` | `LilycoveCity_EventScript_ExpertM2` | `0` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 73,15 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_EventScript_WailmerTrainerGrunt` | `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 61,36 | `MOVEMENT_TYPE_LOOK_AROUND` | `LilycoveCity_EventScript_ItemMaxRepel` | `FLAG_ITEM_LILYCOVE_CITY_MAX_REPEL` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 43,18 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `LilycoveCity_EventScript_AquaGrunt4` | `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 46,12 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_EventScript_AquaGrunt1` | `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 45,12 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_EventScript_AquaGrunt2` | `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 38,9 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_EventScript_AquaGrunt3` | `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 50,7 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_EventScript_BerryGentleman` | `0` |
| `` | `OBJ_EVENT_GFX_VAR_0` | 27,7 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_EventScript_Rival` | `FLAG_HIDE_LILYCOVE_CITY_RIVAL` |
| `` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 16,23 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_EventScript_SchoolKidM` | `0` |
| `LOCALID_LILYCOVE_WOMAN_1` | `OBJ_EVENT_GFX_WOMAN_3` | 41,25 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_EventScript_Woman1` | `0` |
| `LOCALID_LILYCOVE_MAN_1` | `OBJ_EVENT_GFX_MAN_2` | 40,25 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_EventScript_Man1` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 16,34 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_EventScript_Sailor1` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 16,35 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_EventScript_FatMan` | `0` |

## Warps (14)
- #0 (27,6) → `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_1F` warp #0
- #1 (37,24) → `MAP_LILYCOVE_CITY_COVE_LILY_MOTEL_1F` warp #0
- #2 (24,14) → `MAP_LILYCOVE_CITY_POKEMON_CENTER_1F` warp #0
- #3 (11,5) → `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_1F` warp #0
- #4 (23,24) → `MAP_LILYCOVE_CITY_CONTEST_LOBBY` warp #0
- #5 (39,14) → `MAP_LILYCOVE_CITY_POKEMON_TRAINER_FAN_CLUB` warp #1
- #6 (70,5) → `MAP_AQUA_HIDEOUT_1F` warp #0
- #7 (36,6) → `MAP_LILYCOVE_CITY_MOVE_DELETERS_HOUSE` warp #0
- #8 (42,6) → `MAP_LILYCOVE_CITY_HOUSE1` warp #0
- #9 (55,15) → `MAP_LILYCOVE_CITY_HOUSE2` warp #0
- #10 (11,22) → `MAP_LILYCOVE_CITY_HOUSE3` warp #0
- #11 (12,14) → `MAP_LILYCOVE_CITY_HOUSE4` warp #0
- #12 (12,32) → `MAP_LILYCOVE_CITY_HARBOR` warp #0
- #13 (12,5) → `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_1F` warp #1

## BG events / signs (13)
- (19,7) [sign] → `LilycoveCity_EventScript_MuseumSign`
- (25,14) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (29,7) [sign] → `LilycoveCity_EventScript_DepartmentStoreSign`
- (26,14) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (6,15) [sign] → `LilycoveCity_EventScript_CitySign`
- (29,24) [sign] → `LilycoveCity_EventScript_ContestHallSign`
- (35,24) [sign] → `LilycoveCity_EventScript_MotelSign`
- (6,30) [sign] → `LilycoveCity_EventScript_HarborSign`
- (36,14) [sign] → `LilycoveCity_EventScript_TrainerFanClubSign`
- (34,6) [sign] → `LilycoveCity_EventScript_MoveDeletersHouseSign`
- (36,31) [hidden_item] → ``
- (61,7) [hidden_item] → ``
- (64,31) [hidden_item] → ``

## Referenced flags (16)
- `FLAG_BADGE06_GET`
- `FLAG_BADGE07_GET`
- `FLAG_BADGE08_GET`
- `FLAG_DAILY_LILYCOVE_RECEIVED_BERRY`
- `FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE`
- `FLAG_HIDE_LILYCOVE_CONTEST_HALL_REPORTER`
- `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F_SWABLU_DOLL`
- `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_BEDROOM`
- `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_2F_PICHU_DOLL`
- `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_BEDROOM`
- `FLAG_MET_RIVAL_LILYCOVE`
- `FLAG_MET_WAILMER_TRAINER`
- `FLAG_SYS_GAME_CLEAR`
- `FLAG_SYS_WEATHER_CTRL`
- `FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE`
- `FLAG_VISITED_LILYCOVE_CITY`

## Referenced variables (5)
- `VAR_0x8004`
- `VAR_CONTEST_HALL_STATE`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_STARTER_MON`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `LilycoveCity_Text_BecauseYoureTrainer`
- `LilycoveCity_Text_BerrySuitsYou`
- `LilycoveCity_Text_PokeblocksSuitPokemon`
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`

## Scripts (68)
### LilycoveCity_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LilycoveCity_OnTransition
map_script MAP_SCRIPT_ON_LOAD, LilycoveCity_OnLoad
```
### LilycoveCity_OnTransition
```
setflag FLAG_VISITED_LILYCOVE_CITY
setvar VAR_CONTEST_HALL_STATE, 0
setflag FLAG_HIDE_LILYCOVE_CONTEST_HALL_REPORTER
call_if_set FLAG_SYS_WEATHER_CTRL, Common_EventScript_SetAbnormalWeather
call Common_EventScript_SetupRivalGfxId
end
```
### LilycoveCity_OnLoad
```
call_if_unset FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE, LilycoveCity_EventScript_SetWailmerMetatiles
end
```
### LilycoveCity_EventScript_SetWailmerMetatiles
```
setmetatile 76, 12, METATILE_Lilycove_Wailmer0, TRUE
setmetatile 77, 12, METATILE_Lilycove_Wailmer1, TRUE
setmetatile 76, 13, METATILE_Lilycove_Wailmer2, TRUE
setmetatile 77, 13, METATILE_Lilycove_Wailmer3, TRUE
setmetatile 76, 14, METATILE_Lilycove_Wailmer0_Alt, TRUE
setmetatile 77, 14, METATILE_Lilycove_Wailmer1_Alt, TRUE
setmetatile 76, 15, METATILE_Lilycove_Wailmer2, TRUE
setmetatile 77, 15, METATILE_Lilycove_Wailmer3, TRUE
setmetatile 77, 16, METATILE_Lilycove_Wailmer0_Alt, TRUE
setmetatile 78, 16, METATILE_Lilycove_Wailmer1_Alt, TRUE
setmetatile 77, 17, METATILE_Lilycove_Wailmer2, TRUE
setmetatile 78, 17, METATILE_Lilycove_Wailmer3, TRUE
return
```
### LilycoveCity_EventScript_BerryGentleman
```
lock
faceplayer
dotimebasedevents
goto_if_set FLAG_DAILY_LILYCOVE_RECEIVED_BERRY, LilycoveCity_EventScript_ReceivedBerry
msgbox LilycoveCity_Text_BerrySuitsYou, MSGBOX_DEFAULT
random 10
addvar VAR_RESULT, FIRST_BERRY_INDEX
giveitem VAR_RESULT
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_DAILY_LILYCOVE_RECEIVED_BERRY
msgbox LilycoveCity_Text_BecauseYoureTrainer, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_ReceivedBerry
```
msgbox LilycoveCity_Text_PokeblocksSuitPokemon, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Man3
```
msgbox LilycoveCity_Text_ContestHallInTown, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_Girl
```
lock
faceplayer
goto_if_set FLAG_BADGE07_GET, LilycoveCity_EventScript_GirlAquaGone
msgbox LilycoveCity_Text_StrangeCaveInCove, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_GirlAquaGone
```
msgbox LilycoveCity_Text_GoingToMoveDeleterForHMs, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_RichBoy
```
msgbox LilycoveCity_Text_ImFromKanto, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_Sailor2
```
lock
faceplayer
goto_if_set FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE, LilycoveCity_EventScript_Sailor2AquaGone
msgbox LilycoveCity_Text_TeamAquaBeenTrainingWailmer, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Sailor2AquaGone
```
msgbox LilycoveCity_Text_SomeonePuntedTeamAquaOut, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Woman2
```
lock
faceplayer
goto_if_set FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE, LilycoveCity_EventScript_Woman2AquaGone
msgbox LilycoveCity_Text_SomeoneStoleMyPokemon, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Woman2AquaGone
```
msgbox LilycoveCity_Text_MissingPokemonCameBack, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Man2
```
msgbox LilycoveCity_Text_ImArtDealer, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_ExpertM1
```
msgbox LilycoveCity_Text_SeaRemainsForeverYoung, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_ExpertF
```
msgbox LilycoveCity_Text_SixtyYearsAgoHusbandProposed, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_ExpertM2
```
lock
faceplayer
goto_if_set FLAG_BADGE07_GET, LilycoveCity_EventScript_ExpertM2AquaGone
msgbox LilycoveCity_Text_TeamAquaRenovatedCavern, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_ExpertM2AquaGone
```
msgbox LilycoveCity_Text_TeamAquaLotGoneForGood, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_EventScript_Sailor1
```
msgbox LilycoveCity_Text_HeardTowerCalledSkyPillar, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_FatMan
```
msgbox LilycoveCity_Text_SawTallTowerOnRoute131, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_Man1
```
lockall
msgbox LilycoveCity_Text_JustArrivedAndSawRarePokemon, MSGBOX_NPC
applymovement LOCALID_LILYCOVE_MAN_1, Common_Movement_FaceOriginalDirection
end
```
### LilycoveCity_EventScript_Woman1
```
lockall
msgbox LilycoveCity_Text_HoneymoonVowToSeeRarePokemon, MSGBOX_NPC
applymovement LOCALID_LILYCOVE_WOMAN_1, Common_Movement_FaceOriginalDirection
end
```
### LilycoveCity_EventScript_CitySign
```
msgbox LilycoveCity_Text_CitySign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_ContestHallSign
```
msgbox LilycoveCity_Text_ContestHallSign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_MotelSign
```
msgbox LilycoveCity_Text_MotelSign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_MuseumSign
```
lockall
specialvar VAR_0x8004, CountPlayerMuseumPaintings
switch VAR_0x8004
case 0, LilycoveCity_EventScript_MuseumSignNoPaintings
msgbox LilycoveCity_Text_MuseumSignPlayersExhibit, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_EventScript_MuseumSignNoPaintings
```
msgbox LilycoveCity_Text_MuseumSign, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_EventScript_HarborSign
```
lockall
goto_if_set FLAG_SYS_GAME_CLEAR, LilycoveCity_EventScript_HarborSignFerryReady
msgbox LilycoveCity_Text_HarborSignUnderConstruction, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_EventScript_HarborSignFerryReady
```
msgbox LilycoveCity_Text_HarborSign, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_EventScript_TrainerFanClubSign
```
msgbox LilycoveCity_Text_TrainerFanClubSign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_DepartmentStoreSign
```
msgbox LilycoveCity_Text_DepartmentStoreSign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_MoveDeletersHouseSign
```
msgbox LilycoveCity_Text_MoveDeletersHouseSign, MSGBOX_SIGN
end
```
### LilycoveCity_EventScript_WailmerTrainerGrunt
```
lockall
goto_if_set FLAG_MET_WAILMER_TRAINER, LilycoveCity_EventScript_MetWailmerTrainer
msgbox LilycoveCity_Text_WailmerLeapOutOfWater, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_Text_GetLostMessingUpTraining, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
setflag FLAG_MET_WAILMER_TRAINER
releaseall
end
```
### LilycoveCity_EventScript_MetWailmerTrainer
```
msgbox LilycoveCity_Text_WailmerLeapOutOfWater, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_EventScript_AquaGrunt1
```
msgbox LilycoveCity_Text_MovedLootIntoHideoutToday, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_AquaGrunt2
```
msgbox LilycoveCity_Text_ChanceToDoBigThings, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_AquaGrunt3
```
msgbox LilycoveCity_Text_DontGoNearCaveInCove, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_AquaGrunt4
```
msgbox LilycoveCity_Text_IfWorldBecomesOurs, MSGBOX_NPC
end
```
### LilycoveCity_EventScript_Rival
```
lock
faceplayer
checkplayergender
goto_if_eq VAR_RESULT, MALE, LilycoveCity_EventScript_May
goto_if_eq VAR_RESULT, FEMALE, LilycoveCity_EventScript_Brendan
end
```
### LilycoveCity_EventScript_May
```
playbgm MUS_ENCOUNTER_MAY, TRUE
call_if_set FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE, LilycoveCity_EventScript_MayAskToBattleAgain
call_if_unset FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE, LilycoveCity_EventScript_MayAskToBattle
goto_if_eq VAR_RESULT, NO, LilycoveCity_EventScript_DeclineMayBattle
msgbox LilycoveCity_Text_MayWontBeBeaten, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, LilycoveCity_EventScript_BattleMayTreecko
case 1, LilycoveCity_EventScript_BattleMayTorchic
case 2, LilycoveCity_EventScript_BattleMayMudkip
end
```
### LilycoveCity_EventScript_MayAskToBattleAgain
```
msgbox LilycoveCity_Text_MayBattleMe, MSGBOX_YESNO
return
```
### LilycoveCity_EventScript_MayAskToBattle
```
msgbox LilycoveCity_Text_MayShoppingLetsBattle, MSGBOX_YESNO
return
```
### LilycoveCity_EventScript_DeclineMayBattle
```
setflag FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE
msgbox LilycoveCity_Text_MayNotRaisingPokemon, MSGBOX_DEFAULT
savebgm MUS_DUMMY
fadedefaultbgm
release
end
```
### LilycoveCity_EventScript_Brendan
```
playbgm MUS_ENCOUNTER_BRENDAN, TRUE
call_if_set FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE, LilycoveCity_EventScript_BrendanAskToBattleAgain
call_if_unset FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE, LilycoveCity_EventScript_BrendanAskToBattle
goto_if_eq VAR_RESULT, NO, LilycoveCity_EventScript_DeclineBrendanBattle
msgbox LilycoveCity_Text_BrendanWontBeBeaten, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, LilycoveCity_EventScript_BattleBrendanTreecko
case 1, LilycoveCity_EventScript_BattleBrendanTorchic
case 2, LilycoveCity_EventScript_BattleBrendanMudkip
end
```
### LilycoveCity_EventScript_BrendanAskToBattleAgain
```
msgbox LilycoveCity_Text_BrendanBattleMe, MSGBOX_YESNO
return
```
### LilycoveCity_EventScript_BrendanAskToBattle
```
msgbox LilycoveCity_Text_BrendanShoppingLetsBattle, MSGBOX_YESNO
return
```
### LilycoveCity_EventScript_DeclineBrendanBattle
```
setflag FLAG_DECLINED_RIVAL_BATTLE_LILYCOVE
msgbox LilycoveCity_Text_BrendanNoConfidence, MSGBOX_DEFAULT
savebgm MUS_DUMMY
fadedefaultbgm
release
end
```
### LilycoveCity_EventScript_BattleMayTreecko
```
trainerbattle_no_intro TRAINER_MAY_LILYCOVE_TREECKO, LilycoveCity_Text_MayDefeat
goto LilycoveCity_EventScript_DefeatedMay
end
```
### LilycoveCity_EventScript_BattleMayTorchic
```
trainerbattle_no_intro TRAINER_MAY_LILYCOVE_TORCHIC, LilycoveCity_Text_MayDefeat
goto LilycoveCity_EventScript_DefeatedMay
end
```
### LilycoveCity_EventScript_BattleMayMudkip
```
trainerbattle_no_intro TRAINER_MAY_LILYCOVE_MUDKIP, LilycoveCity_Text_MayDefeat
goto LilycoveCity_EventScript_DefeatedMay
end
```
### LilycoveCity_EventScript_BattleBrendanTreecko
```
trainerbattle_no_intro TRAINER_BRENDAN_LILYCOVE_TREECKO, LilycoveCity_Text_BrendanDefeat
goto LilycoveCity_EventScript_DefeatedBrendan
end
```
### LilycoveCity_EventScript_BattleBrendanTorchic
```
trainerbattle_no_intro TRAINER_BRENDAN_LILYCOVE_TORCHIC, LilycoveCity_Text_BrendanDefeat
goto LilycoveCity_EventScript_DefeatedBrendan
end
```
### LilycoveCity_EventScript_BattleBrendanMudkip
```
trainerbattle_no_intro TRAINER_BRENDAN_LILYCOVE_MUDKIP, LilycoveCity_Text_BrendanDefeat
goto LilycoveCity_EventScript_DefeatedBrendan
end
```
### LilycoveCity_EventScript_DefeatedMay
```
msgbox LilycoveCity_Text_MayGoingBackToLittleroot, MSGBOX_DEFAULT
setvar VAR_RESULT, FALSE
call_if_set FLAG_BADGE06_GET, LilycoveCity_EventScript_CheckFinalBadge
call_if_eq VAR_RESULT, FALSE, LilycoveCity_EventScript_MayCollectBadges
call_if_eq VAR_RESULT, TRUE, LilycoveCity_EventScript_MayPokemonLeague
clearflag FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_BEDROOM
clearflag FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_2F_PICHU_DOLL
goto LilycoveCity_EventScript_RivalFlyAway
end
```
### LilycoveCity_EventScript_CheckFinalBadge
```
goto_if_set FLAG_BADGE08_GET, LilycoveCity_EventScript_HasFinalBadge
return
```
### LilycoveCity_EventScript_HasFinalBadge
```
setvar VAR_RESULT, TRUE
return
```
### LilycoveCity_EventScript_MayCollectBadges
```
msgbox LilycoveCity_Text_MayYouGoingToCollectBadges, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_MayPokemonLeague
```
goto_if_set FLAG_SYS_GAME_CLEAR, LilycoveCity_EventScript_MayBattleFrontier
msgbox LilycoveCity_Text_MayYouGoingToPokemonLeague, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_MayBattleFrontier
```
msgbox LilycoveCity_Text_MayYouGoingToBattleFrontier, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_DefeatedBrendan
```
msgbox LilycoveCity_Text_BrendanGoingBackToLittleroot, MSGBOX_DEFAULT
setvar VAR_RESULT, FALSE
call_if_set FLAG_BADGE06_GET, LilycoveCity_EventScript_CheckFinalBadge
call_if_eq VAR_RESULT, FALSE, LilycoveCity_EventScript_BrendanCollectBadges
call_if_eq VAR_RESULT, TRUE, LilycoveCity_EventScript_BrendanPokemonLeague
clearflag FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_BEDROOM
clearflag FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F_SWABLU_DOLL
goto LilycoveCity_EventScript_RivalFlyAway
end
```
### LilycoveCity_EventScript_BrendanCollectBadges
```
msgbox LilycoveCity_Text_BrendanYouGoingToCollectBadges, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_BrendanPokemonLeague
```
goto_if_set FLAG_SYS_GAME_CLEAR, LilycoveCity_EventScript_BrendanBattleFrontier
msgbox LilycoveCity_Text_BrendanYouGoingToPokemonLeague, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_BrendanBattleFrontier
```
msgbox LilycoveCity_Text_BrendanYouGoingToBattleFrontier, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_RivalFlyAway
```
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
delay 50
setfieldeffectargument 0, 1
dofieldeffect FLDEFF_NPCFLY_OUT
delay 15
removeobject VAR_LAST_TALKED
waitfieldeffect FLDEFF_NPCFLY_OUT
savebgm MUS_DUMMY
fadedefaultbgm
setflag FLAG_MET_RIVAL_LILYCOVE
release
end
```
### LilycoveCity_EventScript_SchoolKidM
```
lock
faceplayer
msgbox LilycoveCity_Text_DoYouKnowAboutBerryBlender, MSGBOX_YESNO
call_if_eq VAR_RESULT, YES, LilycoveCity_EventScript_KnowAboutBerryBlender
call_if_eq VAR_RESULT, NO, LilycoveCity_EventScript_DontKnowAboutBerryBlender
release
end
```
### LilycoveCity_EventScript_KnowAboutBerryBlender
```
msgbox LilycoveCity_Text_FasterSpinBetterPokeblocks, MSGBOX_DEFAULT
return
```
### LilycoveCity_EventScript_DontKnowAboutBerryBlender
```
msgbox LilycoveCity_Text_ExplainBerryBlender, MSGBOX_DEFAULT
return
```

## Texts (54)
### LilycoveCity_Text_MayShoppingLetsBattle
```
MAY: Oh, hey?\n{PLAYER}{KUN}, are you shopping, too?\pI bought a whole bunch of DOLLS and\nPOSTERS.\pOf course, I've also caught a lot of\nPOKéMON, and I'm raising them\lproperly, too.\pActually, I'm more worried if you're\nraising POKéMON properly, {PLAYER}{KUN}.\pI'll battle with you, so you can show\nme your POKéMON, {PLAYER}{KUN}.$
```
### LilycoveCity_Text_MayNotRaisingPokemon
```
MAY: Oh, why? {PLAYER}{KUN}, haven't you\nbeen raising your POKéMON?\pThat's not a very good showing as a\nTRAINER…$
```
### LilycoveCity_Text_MayBattleMe
```
MAY: Come on, battle with me, so I can\ncheck out your POKéMON!$
```
### LilycoveCity_Text_MayWontBeBeaten
```
MAY: The POKéMON I raised won't be\nbeaten by your POKéMON, {PLAYER}{KUN}!$
```
### LilycoveCity_Text_MayDefeat
```
… … … … … … … …\pI remember the battle I had with you,\n{PLAYER}{KUN}, on ROUTE 103.\pThat battle helped you become this\nstrong, {PLAYER}{KUN}, didn't it?$
```
### LilycoveCity_Text_MayGoingBackToLittleroot
```
MAY: I'm thinking of going back to\nLITTLEROOT soon.\pI've caught a decent group of POKéMON,\nand my POKéDEX is coming along, so\lI'm going home to show my dad.$
```
### LilycoveCity_Text_MayYouGoingToCollectBadges
```
{PLAYER}{KUN}, what are you going to do?\pCollect all the GYM BADGES and take\nthe POKéMON LEAGUE challenge?\pWell, while you're collecting BADGES,\n{PLAYER}{KUN}, I'm going to work on my\lPOKéDEX. I'll complete it before you!\pSee you!$
```
### LilycoveCity_Text_MayYouGoingToPokemonLeague
```
{PLAYER}{KUN}, what are you going to do?\pAre you taking the POKéMON LEAGUE\nchallenge?\pOr, are you going to complete your\nPOKéDEX?\pI might've lost to you in battling,\nbut I'll finish my POKéDEX before you!\pSee you!$
```
### LilycoveCity_Text_MayYouGoingToBattleFrontier
```
{PLAYER}{KUN}, what are you going to do?\pAre you taking the BATTLE FRONTIER\nchallenge?\pOr, are you going to complete your\nPOKéDEX?\pI might've lost to you in battling,\nbut I'll finish my POKéDEX before you!\pSee you!$
```
### LilycoveCity_Text_BrendanShoppingLetsBattle
```
BRENDAN: Oh, hey, it's {PLAYER}.\pI'm running an errand for my dad.\nNo, I'm not buying any DOLLS.\pAnyways, it's been a while.\pWant to have a battle to see who's been\nraising POKéMON better?$
```
### LilycoveCity_Text_BrendanNoConfidence
```
BRENDAN: Oh, what's the matter?\nDon't have the confidence?$
```
### LilycoveCity_Text_BrendanBattleMe
```
BRENDAN: Want to battle to see who's\nbeen raising POKéMON better?$
```
### LilycoveCity_Text_BrendanWontBeBeaten
```
BRENDAN: Aww, but you know I'm not\ngoing to lose to no {PLAYER}.$
```
### LilycoveCity_Text_BrendanDefeat
```
Humph…\nYou've done a lot of raising.\pThat stings a bit--I had a head start\non you as a TRAINER…$
```
### LilycoveCity_Text_BrendanGoingBackToLittleroot
```
BRENDAN: I…\nI plan on going home to LITTLEROOT.\pYou know I'm helping out my dad on his\nPOKéDEX. It's coming together pretty\ldecently, so I should go show him.$
```
### LilycoveCity_Text_BrendanYouGoingToCollectBadges
```
{PLAYER}, what are you going to do?\pCollect all the GYM BADGES and take\nthe POKéMON LEAGUE challenge?\pMaybe I'll do that, too…\pWell, anyway, hang in there!$
```
### LilycoveCity_Text_BrendanYouGoingToPokemonLeague
```
{PLAYER}, what are you going to do?\pSince you're that strong, are you\ntaking the POKéMON LEAGUE challenge?\pHeh, even me--if I trained my POKéMON\na bit more, I should be stronger than\lyou, {PLAYER}.\pWell, anyway, hang in there!$
```
### LilycoveCity_Text_BrendanYouGoingToBattleFrontier
```
{PLAYER}, what are you going to do?\pAre you taking the BATTLE FRONTIER\nchallenge?\pOr, are you going to complete your\nPOKéDEX?\pSince you're that strong, you should\nconsider the BATTLE FRONTIER.\pHeh, if I train my POKéMON a bit more,\nI'll get stronger than you, {PLAYER}.\pMaybe I should go to the BATTLE\nFRONTIER.\pWell, anyway, hang in there!$
```
### LilycoveCity_Text_MovedLootIntoHideoutToday
```
Fufufu…\pWe moved more loot into our secret\nHIDEOUT today…\pWh-who are you?!\nI was just talking to myself!$
```
### LilycoveCity_Text_ChanceToDoBigThings
```
I'm just a GRUNT, so I don't know what\nthe BOSS is thinking…\pBut being on TEAM AQUA, I know I'll get\nthe chance to do big things!\pWh-who are you?!\nI was just talking to myself!$
```
### LilycoveCity_Text_DontGoNearCaveInCove
```
Hey, you!\pDon't go near the cave in the cove!\pWhy? You don't need a reason why!\nI'm an adult, so you just listen to me!$
```
### LilycoveCity_Text_IfWorldBecomesOurs
```
If this whole wide world becomes ours,\nTEAM AQUA's, it will be a happier\lplace for POKéMON, too.$
```
### LilycoveCity_Text_WailmerLeapOutOfWater
```
There! WAILMER!\nLeap out of the water now!$
```
### LilycoveCity_Text_GetLostMessingUpTraining
```
Hunh? What do you want?\pYou're messing up our training,\nso can you, like, get lost?$
```
### LilycoveCity_Text_ContestHallInTown
```
There's a POKéMON CONTEST HALL\nright in this here town. \pThat means well-raised POKéMON will\ncome from all over the country.\pMy heart swells with excitement!$
```
### LilycoveCity_Text_StrangeCaveInCove
```
Have you seen that strange cave in\nthe cove at the edge of town?$
```
### LilycoveCity_Text_GoingToMoveDeleterForHMs
```
I'm going to teach my POKéMON some new\nmoves for entering a CONTEST.\pSo, I'm going to see the MOVE DELETER\nand make it forget HM moves.$
```
### LilycoveCity_Text_ImFromKanto
```
I came from KANTO.\pThe HOENN region is beautiful with\nall its water and verdant nature.\pHunh? Wait a second…\pCould there be rare POKéMON that live\nonly in this area?$
```
### LilycoveCity_Text_TeamAquaBeenTrainingWailmer
```
TEAM AQUA's been training their\nWAILMER in the cove.\pWe SAILORS can't get our boats out\nto sea with them in the way!$
```
### LilycoveCity_Text_SomeonePuntedTeamAquaOut
```
Ahoy, did you know?\pSomeone punted TEAM AQUA out of\nthe way for us!\pThat got the WAILMER out of the cove,\nso we can get our boats out again.$
```
### LilycoveCity_Text_SomeoneStoleMyPokemon
```
I was taking a relaxing snooze at the\nseaside inn to the sound of waves…\pWhen someone stole my POKéMON!\pWho's the abductor?\nTEAM AQUA? Is it TEAM AQUA?$
```
### LilycoveCity_Text_MissingPokemonCameBack
```
My missing POKéMON…\nIt came back without me noticing!$
```
### LilycoveCity_Text_ImArtDealer
```
I'm an ART DEALER.\pI am a buyer and seller of fine art,\nespecially paintings.\pI've heard that the MUSEUM here has\nmagnificent works on exhibit…$
```
### LilycoveCity_Text_SeaRemainsForeverYoung
```
Even as we grow old and wrinkled,\nthe sea remains forever young with\lthe vivid brilliance of life…\pFwohoho fwohohohoho…$
```
### LilycoveCity_Text_SixtyYearsAgoHusbandProposed
```
It was sixty years ago that my husband\nproposed to me here.\lThe sea remains as beautiful as ever.\pMufufufu mufufufufufu…$
```
### LilycoveCity_Text_TeamAquaRenovatedCavern
```
Hm, you know of the peculiar cavern\nin this cove?\pThat had been a natural formation,\nbut then that TEAM AQUA lot came\lalong and made their renovations.\pThey call themselves\nthe “nature-loving TEAM AQUA”!\pBut what they do and what they say\ndon't match at all!$
```
### LilycoveCity_Text_TeamAquaLotGoneForGood
```
That cave in the cove…\pI didn't notice it right away,\nbut it's completely empty now.\pThat TEAM AQUA lot, they must\nhave gone away for good.$
```
### LilycoveCity_Text_CitySign
```
LILYCOVE CITY\p“Where the land ends and the\nsea begins.”$
```
### LilycoveCity_Text_ContestHallSign
```
POKéMON CONTEST HALL\n“The gathering place for TRAINERS!”$
```
### LilycoveCity_Text_MotelSign
```
COVE LILY MOTEL\p“Remember us as COVE LILY of\nLILYCOVE.”$
```
### LilycoveCity_Text_MuseumSign
```
LILYCOVE MUSEUM\p“POKéMON Masterpiece Collection\non exhibit!”$
```
### LilycoveCity_Text_MuseumSignPlayersExhibit
```
LILYCOVE MUSEUM\p“{PLAYER}'s POKéMON Collection\non exhibit!”$
```
### LilycoveCity_Text_HarborSignUnderConstruction
```
LILYCOVE CITY HARBOR\p“The ferry S.S. TIDAL is under\nconstruction in SLATEPORT CITY.\p“Service is scheduled to begin\nshortly.”$
```
### LilycoveCity_Text_HarborSign
```
LILYCOVE CITY HARBOR\p“Enjoy a delightful cruise on\nthe ferry S.S. TIDAL.”$
```
### LilycoveCity_Text_TrainerFanClubSign
```
POKéMON TRAINER FAN CLUB\pThe names of TRAINERS are scribbled\nall over the sign…$
```
### LilycoveCity_Text_DepartmentStoreSign
```
LILYCOVE DEPARTMENT STORE\p“Overflowing with great merchandise\nand excitement!\p“A great place to find that something\nyou need!”$
```
### LilycoveCity_Text_MoveDeletersHouseSign
```
MOVE DELETER'S HOUSE\p“Unwanted POKéMON moves deleted.”$
```
### LilycoveCity_Text_DoYouKnowAboutBerryBlender
```
Do you know about the machine\nBERRY BLENDER?$
```
### LilycoveCity_Text_FasterSpinBetterPokeblocks
```
People have to work together to get it\nto spin faster.\pThe faster you can make it spin, the\nbetter {POKEBLOCK}S you can get, I've heard.$
```
### LilycoveCity_Text_ExplainBerryBlender
```
It's used for making a kind of candy\ncalled a {POKEBLOCK}.\pIf you give a good {POKEBLOCK} to a POKéMON,\nits condition will improve by a lot.$
```
### LilycoveCity_Text_HeardTowerCalledSkyPillar
```
I heard there's a tower somewhere out\non the sea routes.\pIt's called the SKY PILLAR, I hear.$
```
### LilycoveCity_Text_SawTallTowerOnRoute131
```
I saw this tall tower somewhere\naround ROUTE 131.\pCould that possibly be…?$
```
### LilycoveCity_Text_JustArrivedAndSawRarePokemon
```
We just arrived here on our\nhoneymoon vacation.\pWe happened to see a DRAGON-type\nPOKéMON flying way up in the sky.\pDo cool POKéMON like that live in\nthe HOENN region?$
```
### LilycoveCity_Text_HoneymoonVowToSeeRarePokemon
```
On our honeymoon, we vowed to see as\nmany rare POKéMON as we can.\pSo we were delighted to see a rare\nPOKéMON as soon as we arrived.\pI mean, we are totally happy!$
```

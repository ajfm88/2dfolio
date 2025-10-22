# Route104

## Metadata
- **id**: `MAP_ROUTE104`
- **layout**: `LAYOUT_ROUTE104`
- **music**: `MUS_ROUTE104`
- **region_map_section**: `MAPSEC_ROUTE_104`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 0) → `MAP_RUSTBORO_CITY`
- down (offset 0) → `MAP_ROUTE105`
- right (offset 50) → `MAP_PETALBURG_CITY`

## Object events (34 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BUG_CATCHER` | 15,60 | `MOVEMENT_TYPE_FACE_LEFT` | `Route104_EventScript_BugCatcher` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 25,49 | `MOVEMENT_TYPE_WANDER_AROUND` | `Route104_EventScript_Girl1` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 31,24 | `MOVEMENT_TYPE_FACE_LEFT` | `Route104_EventScript_Haley` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 27,63 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `Route104_EventScript_Boy1` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 30,50 | `MOVEMENT_TYPE_WANDER_AROUND` | `Route104_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 28,74 | `MOVEMENT_TYPE_FACE_UP` | `Route104_EventScript_Girl2` | `0` |
| `LOCALID_ROUTE104_BOAT` | `OBJ_EVENT_GFX_MR_BRINEYS_BOAT` | 12,54 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_ROUTE_104_MR_BRINEY_BOAT` |
| `LOCALID_ROUTE104_BRINEY` | `OBJ_EVENT_GFX_EXPERT_M` | 12,51 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_ROUTE_104_MR_BRINEY` |
| `` | `OBJ_EVENT_GFX_FISHERMAN` | 29,8 | `MOVEMENT_TYPE_FACE_DOWN` | `Route104_EventScript_Ivan` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 34,6 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 35,6 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 36,6 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 22,41 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 23,41 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 24,41 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 37,8 | `MOVEMENT_TYPE_FACE_LEFT` | `Route104_EventScript_ExpertF` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 3,22 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 3,23 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 3,24 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 3,25 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 39,15 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_ItemPPUp` | `FLAG_ITEM_ROUTE_104_PP_UP` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 8,19 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `Route104_EventScript_WhiteHerbFlorist` | `FLAG_HIDE_ROUTE_104_WHITE_HERB_FLORIST` |
| `` | `OBJ_EVENT_GFX_TWIN` | 27,15 | `MOVEMENT_TYPE_FACE_DOWN` | `Route104_EventScript_Gina` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 28,15 | `MOVEMENT_TYPE_FACE_DOWN` | `Route104_EventScript_Mia` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 21,25 | `MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE` | `Route104_EventScript_Winston` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 11,44 | `MOVEMENT_TYPE_FACE_UP_AND_RIGHT` | `Route104_EventScript_Cindy` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 29,53 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_ItemPokeBall` | `FLAG_ITEM_ROUTE_104_POKE_BALL` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 18,67 | `MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_RIGHT_UP_LEFT` | `Route104_EventScript_Billy` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 37,22 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_ItemXAccuracy` | `FLAG_ITEM_ROUTE_104_X_ACCURACY` |
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 35,22 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_11` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 5,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_ItemPotion` | `FLAG_ITEM_ROUTE_104_POTION` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 5,26 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_Boy2` | `0` |
| `` | `OBJ_EVENT_GFX_FISHERMAN` | 15,59 | `MOVEMENT_TYPE_FACE_LEFT` | `Route104_EventScript_Darian` | `0` |
| `LOCALID_ROUTE104_RIVAL` | `OBJ_EVENT_GFX_VAR_0` | 17,50 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route104_EventScript_Rival` | `FLAG_HIDE_ROUTE_104_RIVAL` |

## Warps (8)
- #0 (17,50) → `MAP_ROUTE104_MR_BRINEYS_HOUSE` warp #0
- #1 (5,18) → `MAP_ROUTE104_PRETTY_PETAL_FLOWER_SHOP` warp #0
- #2 (10,30) → `MAP_PETALBURG_WOODS` warp #0
- #3 (11,30) → `MAP_PETALBURG_WOODS` warp #1
- #4 (10,38) → `MAP_PETALBURG_WOODS` warp #2
- #5 (11,38) → `MAP_PETALBURG_WOODS` warp #3
- #6 (32,42) → `MAP_PETALBURG_WOODS` warp #4
- #7 (33,42) → `MAP_PETALBURG_WOODS` warp #5

## Coord events / triggers (1)
- (17,51) → `Route104_EventScript_RivalTrigger` (if `VAR_ROUTE104_STATE` == `1`)

## BG events / signs (10)
- (20,50) [sign] → `Route104_EventScript_BrineysCottageSign`
- (27,66) [sign] → `Route104_EventScript_RouteSignPetalburg`
- (23,5) [sign] → `Route104_EventScript_RouteSignRustboro`
- (7,20) [sign] → `Route104_EventScript_FlowerShopSign`
- (17,23) [sign] → `Route104_EventScript_TrainerTipsDoubleBattles`
- (7,6) [hidden_item] → ``
- (3,9) [hidden_item] → ``
- (14,55) [hidden_item] → ``
- (16,72) [hidden_item] → ``
- (16,64) [hidden_item] → ``

## Referenced flags (18)
- `FLAG_BADGE03_GET`
- `FLAG_DEFEATED_RIVAL_ROUTE_104`
- `FLAG_DELIVERED_STEVEN_LETTER`
- `FLAG_ENABLE_NORMAN_MATCH_CALL`
- `FLAG_ENABLE_RIVAL_MATCH_CALL`
- `FLAG_HAS_MATCH_CALL`
- `FLAG_HIDE_MR_BRINEY_BOAT_DEWFORD_TOWN`
- `FLAG_HIDE_MR_BRINEY_DEWFORD_TOWN`
- `FLAG_HIDE_ROUTE_104_MR_BRINEY_BOAT`
- `FLAG_HIDE_ROUTE_104_RIVAL`
- `FLAG_HIDE_ROUTE_104_WHITE_HERB_FLORIST`
- `FLAG_HIDE_RUSTBORO_CITY_RIVAL`
- `FLAG_MET_PRETTY_PETAL_SHOP_OWNER`
- `FLAG_MET_RIVAL_RUSTBORO`
- `FLAG_RECEIVED_CHESTO_BERRY_ROUTE_104`
- `FLAG_RECEIVED_TM_BULLET_SEED`
- `FLAG_RECEIVED_WHITE_HERB`
- `FLAG_REGISTER_RIVAL_POKENAV`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_BOARD_BRINEY_BOAT_STATE`
- `VAR_BRINEY_LOCATION`
- `VAR_RESULT`
- `VAR_ROUTE104_STATE`
- `VAR_RUSTBORO_CITY_STATE`
- `VAR_STARTER_MON`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayBrineysBoatMusic`
- `Common_EventScript_StopBrineysBoatMusic`
- `DewfordTown_Text_BrineyLandedInDewford`
- `Route104_Text_BillyPostBattle`
- `Route104_Text_CindyPostBattle`
- `Route104_Text_CindyPostRematch`
- `Route104_Text_CindyRegister1`
- `Route104_Text_CindyRegister2`
- `Route104_Text_DarianPostBattle`
- `Route104_Text_GinaPostBattle`
- `Route104_Text_HaleyPostBattle`
- `Route104_Text_HaleyPostRematch`
- `Route104_Text_HaleyRegister1`
- `Route104_Text_HaleyRegister2`
- `Route104_Text_IvanPostBattle`
- `Route104_Text_LandedInDewfordDeliverLetter`
- `Route104_Text_MiaPostBattle`
- `Route104_Text_PlantBerriesInSoilTakeThis`
- `Route104_Text_RegisteredDadInPokenav`
- `Route104_Text_TrainersOftenMakeMonHoldBerries`
- `Route104_Text_WinstonPostBattle`
- `Route104_Text_WinstonPostRematch`
- `Route104_Text_WinstonRegister1`
- `Route104_Text_WinstonRegister2`
- `RustboroCity_EventScript_PlayRivalMusic`
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`

## Scripts (87)
### Route104_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, Route104_OnFrame
map_script MAP_SCRIPT_ON_TRANSITION, Route104_OnTransition
```
### Route104_OnFrame
```
map_script_2 VAR_BOARD_BRINEY_BOAT_STATE, 1, Route104_EventScript_StartSailToDewford
```
### Route104_EventScript_StartSailToDewford
```
lockall
goto Route104_EventScript_SailToDewford
end
```
### Route104_OnTransition
```
call Common_EventScript_SetupRivalGfxId
call Route104_EventScript_TrySetRivalPos
call Route104_EventScript_ShowOrHideWhiteHerbFlorist
end
```
### Route104_EventScript_ShowOrHideWhiteHerbFlorist
```
goto_if_unset FLAG_MET_PRETTY_PETAL_SHOP_OWNER, Route104_EventScript_HideWhiteHerbFlorist
goto_if_unset FLAG_BADGE03_GET, Route104_EventScript_HideWhiteHerbFlorist
clearflag FLAG_HIDE_ROUTE_104_WHITE_HERB_FLORIST
return
```
### Route104_EventScript_HideWhiteHerbFlorist
```
setflag FLAG_HIDE_ROUTE_104_WHITE_HERB_FLORIST
return
```
### Route104_EventScript_TrySetRivalPos
```
goto_if_ge VAR_BOARD_BRINEY_BOAT_STATE, 1, Route104_EventScript_DontSetRivalPos
goto_if_set FLAG_MET_RIVAL_RUSTBORO, Route104_EventScript_DontSetRivalPos
goto_if_unset FLAG_REGISTER_RIVAL_POKENAV, Route104_EventScript_DontSetRivalPos
setobjectxyperm LOCALID_ROUTE104_RIVAL, 17, 52
return
```
### Route104_EventScript_DontSetRivalPos
```
return
```
### Route104_EventScript_Rival
```
lockall
setvar VAR_0x8008, 1
applymovement LOCALID_ROUTE104_RIVAL, Common_Movement_FacePlayer
waitmovement 0
goto Route104_EventScript_RivalEncounter
```
### Route104_EventScript_RivalTrigger
```
lockall
setflag FLAG_HIDE_RUSTBORO_CITY_RIVAL
setvar VAR_RUSTBORO_CITY_STATE, 8
setvar VAR_ROUTE104_STATE, 2
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 10
addobject LOCALID_ROUTE104_RIVAL
clearflag FLAG_HIDE_ROUTE_104_RIVAL
applymovement LOCALID_PLAYER, Route104_Movement_PlayerBackUp
waitmovement 0
applymovement LOCALID_ROUTE104_RIVAL, Route104_Movement_RivalExitBrineysCottage
waitmovement 0
delay 20
setvar VAR_0x8008, 0
call RustboroCity_EventScript_PlayRivalMusic
playse SE_PIN
applymovement LOCALID_ROUTE104_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_ROUTE104_RIVAL, Common_Movement_Delay48
waitmovement 0
goto Route104_EventScript_RivalEncounter
```
### Route104_EventScript_PlayRivalMusic
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, Route104_EventScript_PlayMayMusic
goto_if_eq VAR_RESULT, FEMALE, Route104_EventScript_PlayBrendanMusic
return
```
### Route104_EventScript_PlayMayMusic
```
playbgm MUS_ENCOUNTER_MAY, TRUE
return
```
### Route104_EventScript_PlayBrendanMusic
```
playbgm MUS_ENCOUNTER_BRENDAN, TRUE
return
```
### Route104_EventScript_RivalEncounter
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, Route104_EventScript_MayEncounter
goto_if_eq VAR_RESULT, FEMALE, Route104_EventScript_BrendanEncounter
end
```
### Route104_EventScript_MayEncounter
```
goto_if_set FLAG_DEFEATED_RIVAL_ROUTE_104, Route104_EventScript_MayDefeated
goto_if_set FLAG_REGISTER_RIVAL_POKENAV, Route104_EventScript_MayAskToBattle
setflag FLAG_REGISTER_RIVAL_POKENAV
msgbox Route104_Text_MayWeShouldRegister, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox Route104_Text_RegisteredMay, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_RIVAL_MATCH_CALL
applymovement LOCALID_PLAYER, Route104_Movement_PlayerFaceRival
applymovement LOCALID_ROUTE104_RIVAL, Route104_Movement_RivalWalkSlowLeft
msgbox Route104_Text_MayHowsYourPokedex, MSGBOX_DEFAULT
closemessage
waitmovement 0
applymovement LOCALID_ROUTE104_RIVAL, Route104_Movement_RivalApproachPlayer
waitmovement 0
copyobjectxytoperm LOCALID_ROUTE104_RIVAL
msgbox Route104_Text_MayMinesDecentLetsBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route104_EventScript_BattleMay
msgbox Route104_Text_MayHaventRaisedPokemon, MSGBOX_DEFAULT
call Route104_EventScript_RestoreMusic
releaseall
end
```
### Route104_Movement_RivalWalkSlowLeft
```
walk_slow_left
step_end
```
### Route104_Movement_RivalApproachPlayer
```
walk_down
face_right
step_end
```
### Route104_Movement_PlayerFaceRival
```
delay_4
walk_in_place_faster_left
step_end
```
### Route104_EventScript_MayAskToBattle
```
msgbox Route104_Text_MayLetsBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route104_EventScript_BattleMay
msgbox Route104_Text_MayHaventRaisedPokemon, MSGBOX_DEFAULT
releaseall
end
```
### Route104_EventScript_BattleMay
```
msgbox Route104_Text_MayIntro, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, Route104_EventScript_BattleMayTreecko
case 1, Route104_EventScript_BattleMayTorchic
case 2, Route104_EventScript_BattleMayMudkip
end
```
### Route104_EventScript_MayDefeated
```
msgbox Route104_Text_MayPostBattle, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, Route104_EventScript_RestoreMusic
releaseall
end
```
### Route104_EventScript_RestoreMusic
```
savebgm MUS_DUMMY
fadedefaultbgm
return
```
### Route104_EventScript_BattleMayTreecko
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_TREECKO, Route104_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_MayDefeated
end
```
### Route104_EventScript_BattleMayTorchic
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_TORCHIC, Route104_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_MayDefeated
end
```
### Route104_EventScript_BattleMayMudkip
```
trainerbattle_no_intro TRAINER_MAY_RUSTBORO_MUDKIP, Route104_Text_MayDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_MayDefeated
end
```
### Route104_EventScript_BrendanEncounter
```
goto_if_set FLAG_DEFEATED_RIVAL_ROUTE_104, Route104_EventScript_BrendanDefeated
goto_if_set FLAG_REGISTER_RIVAL_POKENAV, Route104_EventScript_BrendanAskToBattle
setflag FLAG_REGISTER_RIVAL_POKENAV
msgbox Route104_Text_BrendanWeShouldRegister, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox Route104_Text_RegisteredBrendan, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_RIVAL_MATCH_CALL
applymovement LOCALID_PLAYER, Route104_Movement_PlayerFaceRival
applymovement LOCALID_ROUTE104_RIVAL, Route104_Movement_RivalWalkSlowLeft
msgbox Route104_Text_BrendanHowsYourPokedex, MSGBOX_DEFAULT
closemessage
waitmovement 0
applymovement LOCALID_ROUTE104_RIVAL, Route104_Movement_RivalApproachPlayer
waitmovement 0
copyobjectxytoperm LOCALID_ROUTE104_RIVAL
msgbox Route104_Text_BrendanDoingGreatLetsBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route104_EventScript_BattleBrendan
msgbox Route104_Text_BrendanNoConfidence, MSGBOX_DEFAULT
call Route104_EventScript_RestoreMusic
releaseall
end
```
### Route104_EventScript_BrendanAskToBattle
```
msgbox Route104_Text_BrendanLetsBattle, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route104_EventScript_BattleBrendan
msgbox Route104_Text_BrendanNoConfidence, MSGBOX_DEFAULT
releaseall
end
```
### Route104_EventScript_BattleBrendan
```
msgbox Route104_Text_BrendanIntro, MSGBOX_DEFAULT
switch VAR_STARTER_MON
case 0, Route104_EventScript_BattleBrendanTreecko
case 1, Route104_EventScript_BattleBrendanTorchic
case 2, Route104_EventScript_BattleBrendanMudkip
end
```
### Route104_EventScript_BrendanDefeated
```
msgbox Route104_Text_BrendanPostBattle, MSGBOX_DEFAULT
call_if_eq VAR_0x8008, 0, Route104_EventScript_RestoreMusic
releaseall
end
```
### Route104_EventScript_BattleBrendanTreecko
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_TREECKO, Route104_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_BrendanDefeated
end
```
### Route104_EventScript_BattleBrendanTorchic
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_TORCHIC, Route104_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_BrendanDefeated
end
```
### Route104_EventScript_BattleBrendanMudkip
```
trainerbattle_no_intro TRAINER_BRENDAN_RUSTBORO_MUDKIP, Route104_Text_BrendanDefeat
setflag FLAG_DEFEATED_RIVAL_ROUTE_104
goto Route104_EventScript_BrendanDefeated
end
```
### Route104_Movement_PlayerBackUp
```
lock_facing_direction
walk_down
unlock_facing_direction
step_end
```
### Route104_Movement_RivalExitBrineysCottage
```
walk_down
step_end
```
### Route104_EventScript_ExpertF
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_CHESTO_BERRY_ROUTE_104, Route104_EventScript_ReceivedBerry
msgbox Route104_Text_PlantBerriesInSoilTakeThis, MSGBOX_DEFAULT
giveitem ITEM_CHESTO_BERRY
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_CHESTO_BERRY_ROUTE_104
msgbox Route104_Text_TrainersOftenMakeMonHoldBerries, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_ReceivedBerry
```
msgbox Route104_Text_TrainersOftenMakeMonHoldBerries, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_WhiteHerbFlorist
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_WHITE_HERB, Route104_EventScript_ReceivedWhiteHerb
msgbox Route104_Text_DontNeedThisTakeIt, MSGBOX_DEFAULT
giveitem ITEM_WHITE_HERB
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_WHITE_HERB
release
end
```
### Route104_EventScript_ReceivedWhiteHerb
```
msgbox Route104_Text_FlowerShopSellingSaplings, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_Girl1
```
msgbox Route104_Text_BrineyLivesInSeasideCottage, MSGBOX_NPC
end
```
### Route104_EventScript_BugCatcher
```
msgbox Route104_Text_WhatsItLikeAtBottomOfSea, MSGBOX_SIGN
end
```
### Route104_EventScript_BrineysCottageSign
```
msgbox Route104_Text_MrBrineysCottage, MSGBOX_SIGN
end
```
### Route104_EventScript_RouteSignPetalburg
```
msgbox Route104_Text_RouteSignPetalburg, MSGBOX_SIGN
end
```
### Route104_EventScript_RouteSignRustboro
```
msgbox Route104_Text_RouteSignRustboro, MSGBOX_SIGN
end
```
### Route104_EventScript_FlowerShopSign
```
msgbox Route104_Text_PrettyPetalFlowShop, MSGBOX_SIGN
end
```
### Route104_EventScript_TrainerTipsDoubleBattles
```
msgbox Route104_Text_TrainerTipsDoubleBattles, MSGBOX_SIGN
end
```
### Route104_EventScript_Boy1
```
msgbox Route104_Text_ThrowBallAtWeakenedPokemon, MSGBOX_NPC
end
```
### Route104_EventScript_Woman
```
msgbox Route104_Text_OnlyThrowBallAtWildPokemon, MSGBOX_NPC
end
```
### Route104_EventScript_Boy2
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_TM_BULLET_SEED, Route104_EventScript_ReceivedBulletSeed
msgbox Route104_Text_LikeFillingMouthWithSeedsTakeThis, MSGBOX_DEFAULT
giveitem ITEM_TM_BULLET_SEED
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_TM_BULLET_SEED
release
end
```
### Route104_EventScript_ReceivedBulletSeed
```
msgbox Route104_Text_TMsAreOneTimeUse, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_Girl2
```
msgbox Route104_Text_ImNotATrainer, MSGBOX_NPC
end
```
### Route104_EventScript_SailToDewford
```
setobjectsubpriority LOCALID_ROUTE104_BRINEY, MAP_ROUTE104, 0
setobjectsubpriority LOCALID_PLAYER, MAP_ROUTE104, 0
applymovement LOCALID_ROUTE104_BRINEY, Route104_Movement_BrineyBoardBoat
waitmovement 0
removeobject LOCALID_ROUTE104_BRINEY
applymovement LOCALID_PLAYER, Route104_Movement_PlayerBoardBoat
waitmovement 0
hideobjectat LOCALID_PLAYER, MAP_ROUTE104
call Common_EventScript_PlayBrineysBoatMusic
goto_if_set FLAG_ENABLE_NORMAN_MATCH_CALL, Route104_EventScript_SailToDewfordNoCall
goto_if_unset FLAG_ENABLE_NORMAN_MATCH_CALL, Route104_EventScript_SailToDewfordDadCalls
end
```
### Route104_EventScript_SailToDewfordNoCall
```
applymovement LOCALID_ROUTE104_BOAT, Route104_Movement_SailToDewford
applymovement LOCALID_PLAYER, Route104_Movement_SailToDewford
waitmovement 0
goto Route104_EventScript_ArriveInDewford
```
### Route104_EventScript_SailToDewfordDadCalls
```
applymovement LOCALID_ROUTE104_BOAT, Route104_Movement_SailToDewfordBeforeDadCalls
applymovement LOCALID_PLAYER, Route104_Movement_SailToDewfordBeforeDadCalls
waitmovement 0
pokenavcall Route104_Text_DadPokenavCall
waitmessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox Route104_Text_RegisteredDadInPokenav, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_NORMAN_MATCH_CALL
applymovement LOCALID_PLAYER, Route104_Movement_SailToDewfordAfterDadCalls
applymovement LOCALID_ROUTE104_BOAT, Route104_Movement_SailToDewfordAfterDadCalls, MAP_ROUTE104
waitmovement LOCALID_ROUTE104_BOAT, MAP_ROUTE104
waitmovement 0
goto Route104_EventScript_ArriveInDewford
```
### Route104_EventScript_ArriveInDewford
```
delay 50
applymovement LOCALID_PLAYER, Route104_Movement_PlayerExitBoat
waitmovement 0
call Common_EventScript_StopBrineysBoatMusic
showobjectat LOCALID_PLAYER, MAP_DEWFORD_TOWN
applymovement LOCALID_PLAYER, Route104_Movement_PlayerMoveForBriney
waitmovement 0
setobjectxyperm LOCALID_DEWFORD_BRINEY, 12, 8
addobject LOCALID_DEWFORD_BRINEY
setobjectsubpriority LOCALID_DEWFORD_BRINEY, MAP_DEWFORD_TOWN, 0
clearflag FLAG_HIDE_MR_BRINEY_DEWFORD_TOWN
applymovement LOCALID_DEWFORD_BRINEY, Route104_Movement_BrineyExitBoat
waitmovement 0
addobject LOCALID_DEWFORD_BOAT
clearflag FLAG_HIDE_MR_BRINEY_BOAT_DEWFORD_TOWN
call Common_EventScript_StopBrineysBoatMusic
setflag FLAG_HIDE_ROUTE_104_MR_BRINEY_BOAT
hideobjectat LOCALID_ROUTE104_BOAT, MAP_ROUTE104
copyvar VAR_BRINEY_LOCATION, VAR_0x8008
resetobjectsubpriority LOCALID_PLAYER, MAP_ROUTE104
resetobjectsubpriority LOCALID_DEWFORD_BRINEY, MAP_DEWFORD_TOWN
copyobjectxytoperm LOCALID_DEWFORD_BRINEY
setvar VAR_BOARD_BRINEY_BOAT_STATE, 0
goto_if_unset FLAG_DELIVERED_STEVEN_LETTER, Route104_EventScript_DeliverLetterReminder
goto_if_set FLAG_DELIVERED_STEVEN_LETTER, Route104_EventScript_LandedInDewford
end
```
### Route104_EventScript_DeliverLetterReminder
```
msgbox Route104_Text_LandedInDewfordDeliverLetter, MSGBOX_DEFAULT
releaseall
end
```
### Route104_EventScript_LandedInDewford
```
msgbox DewfordTown_Text_BrineyLandedInDewford, MSGBOX_DEFAULT
releaseall
end
```
### Route104_Movement_SailToDewfordBeforeDadCalls
```
walk_down
walk_down
walk_down
walk_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_right
walk_fast_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
step_end
```
### Route104_Movement_SailToDewfordAfterDadCalls
```
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_right
walk_right
walk_down
walk_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_down
walk_down
step_end
```
### Route104_Movement_SailToDewford
```
walk_down
walk_down
walk_down
walk_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_right
walk_fast_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_faster_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_faster_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_right
walk_right
walk_down
walk_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_down
walk_down
step_end
```
### Route104_Movement_PlayerBoardBoat
```
walk_left
walk_down
walk_down
step_end
```
### Route104_Movement_PlayerExitBoat
```
walk_down
step_end
```
### Route104_Movement_PlayerMoveForBriney
```
walk_down
walk_left
walk_in_place_faster_right
step_end
```
### Route104_Movement_BrineyBoardBoat
```
walk_down
walk_down
step_end
```
### Route104_Movement_BrineyExitBoat
```
walk_down
walk_in_place_faster_left
step_end
```
### Route104_EventScript_Ivan
```
trainerbattle_single TRAINER_IVAN, Route104_Text_IvanIntro, Route104_Text_IvanDefeat
msgbox Route104_Text_IvanPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route104_EventScript_Billy
```
trainerbattle_single TRAINER_BILLY, Route104_Text_BillyIntro, Route104_Text_BillyDefeat
msgbox Route104_Text_BillyPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route104_EventScript_Haley
```
trainerbattle_single TRAINER_HALEY_1, Route104_Text_HaleyIntro, Route104_Text_HaleyDefeat, Route104_EventScript_TryRegisterHaleyAfterBattle
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route104_EventScript_RematchHaley
setvar VAR_0x8004, TRAINER_HALEY_1
specialvar VAR_RESULT, IsTrainerRegistered
goto_if_eq VAR_RESULT, FALSE, Route104_EventScript_TryRegisterHaley
msgbox Route104_Text_HaleyPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_TryRegisterHaleyAfterBattle
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterHaleyAfterBattle
release
end
```
### Route104_EventScript_RegisterHaleyAfterBattle
```
msgbox Route104_Text_HaleyRegister2, MSGBOX_DEFAULT
register_matchcall TRAINER_HALEY_1
release
end
```
### Route104_EventScript_TryRegisterHaley
```
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterHaley
msgbox Route104_Text_HaleyPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_RegisterHaley
```
msgbox Route104_Text_HaleyRegister1, MSGBOX_DEFAULT
register_matchcall TRAINER_HALEY_1
release
end
```
### Route104_EventScript_RematchHaley
```
trainerbattle_rematch TRAINER_HALEY_1, Route104_Text_HaleyRematchIntro, Route104_Text_HaleyRematchDefeat
msgbox Route104_Text_HaleyPostRematch, MSGBOX_AUTOCLOSE
end
```
### Route104_EventScript_Winston
```
trainerbattle_single TRAINER_WINSTON_1, Route104_Text_WinstonIntro, Route104_Text_WinstonDefeat, Route104_EventScript_TryRegisterWinstonAfterBattle
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route104_EventScript_RematchWinston
setvar VAR_0x8004, TRAINER_WINSTON_1
specialvar VAR_RESULT, IsTrainerRegistered
goto_if_eq VAR_RESULT, FALSE, Route104_EventScript_TryRegisterWinston
msgbox Route104_Text_WinstonPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_TryRegisterWinstonAfterBattle
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterWinstonAfterBattle
release
end
```
### Route104_EventScript_RegisterWinstonAfterBattle
```
msgbox Route104_Text_WinstonRegister2, MSGBOX_DEFAULT
register_matchcall TRAINER_WINSTON_1
release
end
```
### Route104_EventScript_TryRegisterWinston
```
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterWinston
msgbox Route104_Text_WinstonPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_RegisterWinston
```
msgbox Route104_Text_WinstonRegister1, MSGBOX_DEFAULT
register_matchcall TRAINER_WINSTON_1
release
end
```
### Route104_EventScript_RematchWinston
```
trainerbattle_rematch TRAINER_WINSTON_1, Route104_Text_WinstonRematchIntro, Route104_Text_WinstonRematchDefeat
msgbox Route104_Text_WinstonPostRematch, MSGBOX_AUTOCLOSE
end
```
### Route104_EventScript_Cindy
```
trainerbattle_single TRAINER_CINDY_1, Route104_Text_CindyIntro, Route104_Text_CindyDefeat, Route104_EventScript_TryRegisterCindyAfterBattle
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route104_EventScript_RematchCindy
setvar VAR_0x8004, TRAINER_CINDY_1
specialvar VAR_RESULT, IsTrainerRegistered
goto_if_eq VAR_RESULT, FALSE, Route104_EventScript_TryRegisterCindy
msgbox Route104_Text_CindyPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_TryRegisterCindyAfterBattle
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterCindyAfterBattle
release
end
```
### Route104_EventScript_RegisterCindyAfterBattle
```
msgbox Route104_Text_CindyRegister2, MSGBOX_DEFAULT
register_matchcall TRAINER_CINDY_1
release
end
```
### Route104_EventScript_TryRegisterCindy
```
goto_if_set FLAG_HAS_MATCH_CALL, Route104_EventScript_RegisterCindy
msgbox Route104_Text_CindyPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_RegisterCindy
```
msgbox Route104_Text_CindyRegister1, MSGBOX_DEFAULT
register_matchcall TRAINER_CINDY_1
release
end
```
### Route104_EventScript_RematchCindy
```
trainerbattle_rematch TRAINER_CINDY_1, Route104_Text_CindyRematchIntro, Route104_Text_CindyRematchDefeat
msgbox Route104_Text_CindyPostRematch, MSGBOX_AUTOCLOSE
end
```
### Route104_EventScript_Gina
```
trainerbattle_double TRAINER_GINA_AND_MIA_1, Route104_Text_GinaIntro, Route104_Text_GinaDefeat, Route104_Text_GinaNotEnoughMons
special GetPlayerBigGuyGirlString
msgbox Route104_Text_GinaPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_Mia
```
trainerbattle_double TRAINER_GINA_AND_MIA_1, Route104_Text_MiaIntro, Route104_Text_MiaDefeat, Route104_Text_MiaNotEnoughMons
special GetPlayerBigGuyGirlString
msgbox Route104_Text_MiaPostBattle, MSGBOX_DEFAULT
release
end
```
### Route104_EventScript_Darian
```
trainerbattle_single TRAINER_DARIAN, Route104_Text_DarianIntro, Route104_Text_DarianDefeat
msgbox Route104_Text_DarianPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (32)
### Route104_Text_BrineyLivesInSeasideCottage
```
That seaside cottage is where\nMR. BRINEY lives.\pHe was once a mighty sailor who never\nfeared the sea, however stormy.$
```
### Route104_Text_WhatsItLikeAtBottomOfSea
```
The sea, huh?\pI wonder what it's like at the bottom\nof the sea?$
```
### Route104_Text_ThrowBallAtWeakenedPokemon
```
If you're going to throw a POKé BALL,\nweaken the wild POKéMON first.\pIt will be easier to catch if it's been\npoisoned, burned, or lulled to sleep.$
```
### Route104_Text_OnlyThrowBallAtWildPokemon
```
You're a thief if you try to steal\nsomeone else's POKéMON.\pYou should throw POKé BALLS only at\nwild POKéMON.$
```
### Route104_Text_ImNotATrainer
```
Oh, no, I'm not a TRAINER.\pBut that's right, if TRAINERS lock eyes,\nit's a challenge to battle.\pIf you don't want to battle, stay out\nof their sight.$
```
### Route104_Text_LikeFillingMouthWithSeedsTakeThis
```
I like filling my mouth with seeds,\nthen spitting them out fast!\pYou can have this, so you try it out!\pUse it on a POKéMON, and it will learn\na move for firing seeds rapidly.$
```
### Route104_Text_TMsAreOneTimeUse
```
A word of advice!\pA TM, TECHNICAL MACHINE, is good only\nfor one-time use.\pOnce you use it, it's gone.\nThink twice before using it!$
```
### Route104_Text_DontNeedThisTakeIt
```
This FLOWER SHOP started selling\nsaplings recently.\pIt made me so happy, I went overboard\nshopping.\pI don't need this WHITE HERB anymore.\nWould you take it, please?$
```
### Route104_Text_FlowerShopSellingSaplings
```
This FLOWER SHOP started selling\nsaplings recently.\pIt made me so happy, I went overboard\nshopping. Where should I put them?$
```
### Route104_Text_MrBrineysCottage
```
MR. BRINEY'S COTTAGE$
```
### Route104_Text_RouteSignPetalburg
```
ROUTE 1O4\n{RIGHT_ARROW} PETALBURG CITY$
```
### Route104_Text_RouteSignRustboro
```
ROUTE 1O4\n{UP_ARROW} RUSTBORO CITY$
```
### Route104_Text_PrettyPetalFlowShop
```
PRETTY PETAL FLOWER SHOP$
```
### Route104_Text_TrainerTipsDoubleBattles
```
TRAINER TIPS\pIn the HOENN region there are pairs\nof TRAINERS who challenge others\lfor 2-on-2 POKéMON battles called\lDOUBLE BATTLES.\pIn a DOUBLE BATTLE, the TRAINER must\nsend out two POKéMON, the one at the\lleft of the list and the top one.\lWatch how POKéMON are lined up.$
```
### Route104_Text_MayWeShouldRegister
```
MAY: Oh, hi, {PLAYER}{KUN}!\pDEVON upgraded your POKéNAV with\nthe MATCH CALL system, huh?\pWe should register each other so we\ncan get in contact anytime.$
```
### Route104_Text_RegisteredMay
```
{PLAYER} registered MAY\nin the POKéNAV.$
```
### Route104_Text_MayHowsYourPokedex
```
MAY: Oh, by the way, {PLAYER}{KUN},\nhow's your POKéDEX coming along?$
```
### Route104_Text_MayMinesDecentLetsBattle
```
Mine's looking pretty decent.\nSo…\lHow about a little battle?$
```
### Route104_Text_MayHaventRaisedPokemon
```
MAY: Oh, what's the matter?\pHaven't you caught or raised your\nPOKéMON very much?\pThat's not very good for a TRAINER!$
```
### Route104_Text_MayLetsBattle
```
MAY: So, what do you think?\nHow about a little battle here?$
```
### Route104_Text_MayIntro
```
MAY: You just became a TRAINER,\n{PLAYER}{KUN}. I'm not going to lose!$
```
### Route104_Text_MayDefeat
```
Yikes!\nYou're better than I expected!$
```
### Route104_Text_MayPostBattle
```
MAY: I can tell you've gotten pretty\ngood with the way you handle POKéMON.\pBut instead of only making them\nbattle, you should be like MR. BRINEY.\pIt's important to become friends with\nPOKéMON, too.$
```
### Route104_Text_BrendanWeShouldRegister
```
BRENDAN: Oh, hey, {PLAYER}!\pCool, you had DEVON install the MATCH\nCALL system on your POKéNAV!\pLet's register each other in our\nPOKéNAVS so we can keep in touch.$
```
### Route104_Text_RegisteredBrendan
```
{PLAYER} registered BRENDAN\nin the POKéNAV.$
```
### Route104_Text_BrendanHowsYourPokedex
```
BRENDAN: {PLAYER}, how's your POKéDEX?\nHave you filled in any pages yet?$
```
### Route104_Text_BrendanDoingGreatLetsBattle
```
Me, I'm doing great!\pWant to check out how good I am with\na battle?$
```
### Route104_Text_BrendanNoConfidence
```
BRENDAN: What's the matter? Don't have\nany confidence in your POKéMON?$
```
### Route104_Text_BrendanLetsBattle
```
BRENDAN: What's up?\nWant to have a battle with me?$
```
### Route104_Text_BrendanIntro
```
BRENDAN: I know you just became\na TRAINER, but I won't go easy!$
```
### Route104_Text_BrendanDefeat
```
Hmm…\nYou're pretty good.$
```
### Route104_Text_BrendanPostBattle
```
BRENDAN: You've gotten pretty decent\nat handling POKéMON.\pBut, you know, you shouldn't just be\nmaking POKéMON battle.\pLike MR. BRINEY, it's important to\nbecome friends with your POKéMON.$
```

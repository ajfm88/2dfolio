# Route123

## Metadata
- **id**: `MAP_ROUTE123`
- **layout**: `LAYOUT_ROUTE123`
- **music**: `MUS_ROUTE122`
- **region_map_section**: `MAPSEC_ROUTE_123`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 100) → `MAP_ROUTE122`
- left (offset 0) → `MAP_ROUTE118`

## Object events (43 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 11,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 12,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 14,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 15,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 81,1 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 82,1 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 83,1 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 70,12 | `MOVEMENT_TYPE_ROTATE_CLOCKWISE` | `Route123_EventScript_Wendy` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 58,7 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `Route123_EventScript_Braxton` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 14,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 15,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 17,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 18,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 17,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 18,3 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 11,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 12,5 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 101,13 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_11` |
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 129,14 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_12` |
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 92,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_13` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 31,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route123_EventScript_ItemCalcium` | `FLAG_ITEM_ROUTE_123_CALCIUM` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 108,13 | `MOVEMENT_TYPE_FACE_UP_AND_LEFT` | `Route123_EventScript_GigaDrainGirl` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 109,13 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 110,13 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_BERRY_TREE` | 111,13 | `MOVEMENT_TYPE_BERRY_TREE_GROWTH` | `BerryTreeScript` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 18,9 | `MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE` | `Route123_EventScript_Violet` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 38,13 | `MOVEMENT_TYPE_FACE_DOWN` | `Route123_EventScript_Yuki` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 37,13 | `MOVEMENT_TYPE_FACE_DOWN` | `Route123_EventScript_Miu` | `0` |
| `` | `OBJ_EVENT_GFX_PSYCHIC_M` | 138,12 | `MOVEMENT_TYPE_FACE_LEFT` | `Route123_EventScript_Cameron` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 49,16 | `MOVEMENT_TYPE_FACE_DOWN` | `Route123_EventScript_Jacki` | `0` |
| `` | `OBJ_EVENT_GFX_HEX_MANIAC` | 87,12 | `MOVEMENT_TYPE_FACE_DOWN` | `Route123_EventScript_Kindra` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 27,18 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route123_EventScript_ItemUltraBall` | `FLAG_ITEM_ROUTE_123_ULTRA_BALL` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 75,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route123_EventScript_ItemElixir` | `FLAG_ITEM_ROUTE_123_ELIXIR` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 138,14 | `MOVEMENT_TYPE_TREE_DISGUISE` | `Route123_EventScript_Jonas` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 138,16 | `MOVEMENT_TYPE_FACE_UP` | `Route123_EventScript_Kayley` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 87,17 | `MOVEMENT_TYPE_FACE_UP` | `Route123_EventScript_Ed` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 66,16 | `MOVEMENT_TYPE_FACE_DOWN` | `Route123_EventScript_Fernando` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 66,19 | `MOVEMENT_TYPE_FACE_UP` | `Route123_EventScript_Alberto` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 49,19 | `MOVEMENT_TYPE_FACE_UP` | `Route123_EventScript_Frederick` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 43,15 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route123_EventScript_ItemPPUp` | `FLAG_ITEM_ROUTE_123_PP_UP` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 14,16 | `MOVEMENT_TYPE_FACE_UP` | `Route123_EventScript_Jazmyn` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 14,12 | `MOVEMENT_TYPE_WALK_DOWN_AND_UP` | `Route123_EventScript_Davis` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 57,16 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route123_EventScript_ItemRevivalHerb` | `FLAG_ITEM_ROUTE_123_REVIVAL_HERB` |

## Warps (1)
- #0 (22,6) → `MAP_ROUTE123_BERRY_MASTERS_HOUSE` warp #0

## Coord events / triggers (22)
- (90,16) → ``
- (92,9) → ``
- (93,12) → ``
- (92,13) → ``
- (91,14) → ``
- (19,13) → ``
- (19,12) → ``
- (34,13) → ``
- (19,14) → ``
- (19,15) → ``
- (19,16) → ``
- (108,14) → ``
- (109,15) → ``
- (110,16) → ``
- (111,17) → ``
- (112,18) → ``
- (9,12) → ``
- (9,13) → ``
- (9,14) → ``
- (9,15) → ``
- (9,16) → ``
- (94,10) → ``

## BG events / signs (11)
- (117,10) [sign] → `Route123_EventScript_RouteSignMtPyre`
- (47,3) [secret_base] → ``
- (49,3) [secret_base] → ``
- (10,12) [sign] → `Route123_EventScript_RouteSign`
- (75,1) [hidden_item] → ``
- (20,7) [sign] → `Route123_EventScript_BerryMastersHouseSign`
- (57,5) [secret_base] → ``
- (12,1) [hidden_item] → ``
- (91,15) [hidden_item] → ``
- (139,15) [hidden_item] → ``
- (138,18) [hidden_item] → ``

## Referenced flags (1)
- `FLAG_RECEIVED_TM_GIGA_DRAIN`

## Referenced variables (1)
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Route123_Text_AlbertoPostBattle`
- `Route123_Text_BraxtonPostBattle`
- `Route123_Text_CameronPostBattle`
- `Route123_Text_CameronPostRematch`
- `Route123_Text_CameronRegister`
- `Route123_Text_DavisPostBattle`
- `Route123_Text_EdPostBattle`
- `Route123_Text_FernandoPostBattle`
- `Route123_Text_FernandoPostRematch`
- `Route123_Text_FernandoRegister`
- `Route123_Text_FrederickPostBattle`
- `Route123_Text_JackiPostBattle`
- `Route123_Text_JackiPostRematch`
- `Route123_Text_JackiRegister`
- `Route123_Text_JazmynPostBattle`
- `Route123_Text_JonasPostBattle`
- `Route123_Text_KayleyPostBattle`
- `Route123_Text_KindraPostBattle`
- `Route123_Text_MiuPostBattle`
- `Route123_Text_VioletPostBattle`
- `Route123_Text_WendyPostBattle`
- `Route123_Text_YukiPostBattle`

## Scripts (30)
### Route123_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route123_OnTransition
```
### Route123_OnTransition
```
special SetRoute123Weather
end
```
### Route123_EventScript_GigaDrainGirl
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_TM_GIGA_DRAIN, Route123_EventScript_ReceivedGigaDrain
msgbox Route123_Text_LoveGrassMonsHaveAny, MSGBOX_DEFAULT
special IsGrassTypeInParty
goto_if_eq VAR_RESULT, FALSE, Route123_EventScript_NoGrassMons
msgbox Route123_Text_YouLikeGrassMonsTooHaveThis, MSGBOX_DEFAULT
giveitem ITEM_TM_GIGA_DRAIN
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_TM_GIGA_DRAIN
msgbox Route123_Text_CheckTreesWithMyGrassMon, MSGBOX_DEFAULT
release
end
```
### Route123_EventScript_NoGrassMons
```
release
end
```
### Route123_EventScript_ReceivedGigaDrain
```
msgbox Route123_Text_CheckTreesWithMyGrassMon, MSGBOX_DEFAULT
release
end
```
### Route123_EventScript_RouteSign
```
msgbox Route123_Text_RouteSign, MSGBOX_SIGN
end
```
### Route123_EventScript_RouteSignMtPyre
```
msgbox Route123_Text_RouteSignMtPyre, MSGBOX_SIGN
end
```
### Route123_EventScript_BerryMastersHouseSign
```
msgbox Route123_Text_BerryMastersHouse, MSGBOX_SIGN
end
```
### Route123_EventScript_Wendy
```
trainerbattle_single TRAINER_WENDY, Route123_Text_WendyIntro, Route123_Text_WendyDefeat
msgbox Route123_Text_WendyPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Braxton
```
trainerbattle_single TRAINER_BRAXTON, Route123_Text_BraxtonIntro, Route123_Text_BraxtonDefeat
msgbox Route123_Text_BraxtonPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Violet
```
trainerbattle_single TRAINER_VIOLET, Route123_Text_VioletIntro, Route123_Text_VioletDefeat
msgbox Route123_Text_VioletPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Cameron
```
trainerbattle_single TRAINER_CAMERON_1, Route123_Text_CameronIntro, Route123_Text_CameronDefeat, Route123_EventScript_RegisterCameron
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route123_EventScript_RematchCameron
msgbox Route123_Text_CameronPostBattle, MSGBOX_DEFAULT
release
end
```
### Route123_EventScript_RegisterCameron
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox Route123_Text_CameronRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_CAMERON_1
release
end
```
### Route123_EventScript_RematchCameron
```
trainerbattle_rematch TRAINER_CAMERON_1, Route123_Text_CameronRematchIntro, Route123_Text_CameronRematchDefeat
msgbox Route123_Text_CameronPostRematch, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Jacki
```
trainerbattle_single TRAINER_JACKI_1, Route123_Text_JackiIntro, Route123_Text_JackiDefeat, Route123_EventScript_RegisterJacki
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route123_EventScript_RematchJacki
msgbox Route123_Text_JackiPostBattle, MSGBOX_DEFAULT
release
end
```
### Route123_EventScript_RegisterJacki
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox Route123_Text_JackiRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_JACKI_1
release
end
```
### Route123_EventScript_RematchJacki
```
trainerbattle_rematch TRAINER_JACKI_1, Route123_Text_JackiRematchIntro, Route123_Text_JackiRematchDefeat
msgbox Route123_Text_JackiPostRematch, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Miu
```
trainerbattle_double TRAINER_MIU_AND_YUKI, Route123_Text_MiuIntro, Route123_Text_MiuDefeat, Route123_Text_MiuNotEnoughMons
msgbox Route123_Text_MiuPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Yuki
```
trainerbattle_double TRAINER_MIU_AND_YUKI, Route123_Text_YukiIntro, Route123_Text_YukiDefeat, Route123_Text_YukiNotEnoughMons
msgbox Route123_Text_YukiPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Kindra
```
trainerbattle_single TRAINER_KINDRA, Route123_Text_KindraIntro, Route123_Text_KindraDefeat
msgbox Route123_Text_KindraPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Frederick
```
trainerbattle_single TRAINER_FREDRICK, Route123_Text_FrederickIntro, Route123_Text_FrederickDefeat
msgbox Route123_Text_FrederickPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Alberto
```
trainerbattle_single TRAINER_ALBERTO, Route123_Text_AlbertoIntro, Route123_Text_AlbertoDefeat
msgbox Route123_Text_AlbertoPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Ed
```
trainerbattle_single TRAINER_ED, Route123_Text_EdIntro, Route123_Text_EdDefeat
msgbox Route123_Text_EdPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Kayley
```
trainerbattle_single TRAINER_KAYLEY, Route123_Text_KayleyIntro, Route123_Text_KayleyDefeat
msgbox Route123_Text_KayleyPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Jonas
```
trainerbattle_single TRAINER_JONAS, Route123_Text_JonasIntro, Route123_Text_JonasDefeat
msgbox Route123_Text_JonasPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Jazmyn
```
trainerbattle_single TRAINER_JAZMYN, Route123_Text_JazmynIntro, Route123_Text_JazmynDefeat
msgbox Route123_Text_JazmynPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Davis
```
trainerbattle_single TRAINER_DAVIS, Route123_Text_DavisIntro, Route123_Text_DavisDefeat
msgbox Route123_Text_DavisPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route123_EventScript_Fernando
```
trainerbattle_single TRAINER_FERNANDO_1, Route123_Text_FernandoIntro, Route123_Text_FernandoDefeat, Route123_EventScript_RegisterFernando
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, Route123_EventScript_RematchFernando
msgbox Route123_Text_FernandoPostBattle, MSGBOX_DEFAULT
release
end
```
### Route123_EventScript_RegisterFernando
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox Route123_Text_FernandoRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_FERNANDO_1
release
end
```
### Route123_EventScript_RematchFernando
```
trainerbattle_rematch TRAINER_FERNANDO_1, Route123_Text_FernandoRematchIntro, Route123_Text_FernandoRematchDefeat
msgbox Route123_Text_FernandoPostRematch, MSGBOX_AUTOCLOSE
end
```

## Texts (6)
### Route123_Text_LoveGrassMonsHaveAny
```
I love GRASS-type POKéMON!\pDo you have any GRASS-type POKéMON?$
```
### Route123_Text_YouLikeGrassMonsTooHaveThis
```
Oh?\pYou like GRASS-type POKéMON, too,\ndon't you?\pI'm so happy, you can have this!\nIt's a token of our friendship.$
```
### Route123_Text_CheckTreesWithMyGrassMon
```
I check trees with my GRASS-type\nPOKéMON. I'm like a tree doctor.$
```
### Route123_Text_RouteSign
```
{RIGHT_ARROW} ROUTE 123\n{LEFT_ARROW} ROUTE 118$
```
### Route123_Text_RouteSignMtPyre
```
{UP_ARROW} MT. PYRE\n“Forbidden to the faint of heart.”$
```
### Route123_Text_BerryMastersHouse
```
BERRY MASTER'S HOUSE$
```

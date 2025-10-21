# MauvilleCity

## Metadata
- **id**: `MAP_MAUVILLE_CITY`
- **layout**: `LAYOUT_MAUVILLE_CITY`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 0) → `MAP_ROUTE111`
- down (offset 0) → `MAP_ROUTE110`
- left (offset 0) → `MAP_ROUTE117`
- right (offset 0) → `MAP_ROUTE118`

## Object events (11 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BOY_3` | 29,16 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `MauvilleCity_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 24,10 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `MauvilleCity_EventScript_RichBoy` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 14,11 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_EventScript_Maniac` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 18,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `MauvilleCity_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 17,14 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_EventScript_SchoolKidM` | `0` |
| `LOCALID_MAUVILLE_WALLY` | `OBJ_EVENT_GFX_WALLY` | 8,6 | `MOVEMENT_TYPE_FACE_UP` | `MauvilleCity_EventScript_Wally` | `FLAG_HIDE_MAUVILLE_CITY_WALLY` |
| `LOCALID_MAUVILLE_WALLYS_UNCLE` | `OBJ_EVENT_GFX_POKEFAN_M` | 9,6 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_EventScript_WallysUncle` | `FLAG_HIDE_MAUVILLE_CITY_WALLYS_UNCLE` |
| `` | `OBJ_EVENT_GFX_WATTSON` | 29,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `MauvilleCity_EventScript_Wattson` | `FLAG_HIDE_MAUVILLE_CITY_WATTSON` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 28,19 | `MOVEMENT_TYPE_LOOK_AROUND` | `MauvilleCity_EventScript_ItemXSpeed` | `FLAG_ITEM_MAUVILLE_CITY_X_SPEED` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 13,7 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_EventScript_RolloutTutor` | `0` |
| `LOCALID_MAUVILLE_SCOTT` | `OBJ_EVENT_GFX_SCOTT` | 12,14 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_MAUVILLE_CITY_SCOTT` |

## Warps (7)
- #0 (8,5) → `MAP_MAUVILLE_CITY_GYM` warp #0
- #1 (22,5) → `MAP_MAUVILLE_CITY_POKEMON_CENTER_1F` warp #0
- #2 (35,5) → `MAP_MAUVILLE_CITY_BIKE_SHOP` warp #0
- #3 (23,14) → `MAP_MAUVILLE_CITY_MART` warp #0
- #4 (32,14) → `MAP_MAUVILLE_CITY_HOUSE1` warp #0
- #5 (8,13) → `MAP_MAUVILLE_CITY_GAME_CORNER` warp #0
- #6 (19,14) → `MAP_MAUVILLE_CITY_HOUSE2` warp #0

## BG events / signs (8)
- (23,5) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (11,6) [sign] → `MauvilleCity_EventScript_GymSign`
- (24,14) [sign] → `Common_EventScript_ShowPokemartSign`
- (25,14) [sign] → `Common_EventScript_ShowPokemartSign`
- (24,5) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (19,7) [sign] → `MauvilleCity_EventScript_CitySign`
- (33,6) [sign] → `MauvilleCity_EventScript_BikeShopSign`
- (11,15) [sign] → `MauvilleCity_EventScript_GameCornerSign`

## Referenced flags (17)
- `FLAG_DECLINED_WALLY_BATTLE_MAUVILLE`
- `FLAG_DEFEATED_WALLY_MAUVILLE`
- `FLAG_ENABLE_FIRST_WALLY_POKENAV_CALL`
- `FLAG_ENABLE_WALLY_MATCH_CALL`
- `FLAG_FORCE_MIRAGE_TOWER_VISIBLE`
- `FLAG_GOT_BASEMENT_KEY_FROM_WATTSON`
- `FLAG_GOT_TM_THUNDERBOLT_FROM_WATTSON`
- `FLAG_HIDE_MAUVILLE_CITY_WATTSON`
- `FLAG_HIDE_MAUVILLE_GYM_WATTSON`
- `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION`
- `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLY`
- `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLYS_UNCLE`
- `FLAG_MAUVILLE_GYM_BARRIERS_STATE`
- `FLAG_SYS_TV_START`
- `FLAG_TV_EXPLAINED`
- `FLAG_VISITED_MAUVILLE_CITY`
- `FLAG_WATTSON_REMATCH_AVAILABLE`

## Referenced variables (6)
- `VAR_FACING`
- `VAR_MAUVILLE_GYM_STATE`
- `VAR_NEW_MAUVILLE_STATE`
- `VAR_RESULT`
- `VAR_SCOTT_STATE`
- `VAR_WALLY_CALL_STEP_COUNTER`

## Scripts (53)
### MauvilleCity_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, MauvilleCity_OnTransition
```
### MauvilleCity_OnTransition
```
setflag FLAG_VISITED_MAUVILLE_CITY
clearflag FLAG_FORCE_MIRAGE_TOWER_VISIBLE
clearflag FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION
setflag FLAG_SYS_TV_START
clearflag FLAG_MAUVILLE_GYM_BARRIERS_STATE
setvar VAR_MAUVILLE_GYM_STATE, 0
call_if_set FLAG_GOT_TM_THUNDERBOLT_FROM_WATTSON, MauvilleCity_EventScript_MoveWattsonBackToGym
end
```
### MauvilleCity_EventScript_MoveWattsonBackToGym
```
clearflag FLAG_HIDE_MAUVILLE_GYM_WATTSON
setflag FLAG_HIDE_MAUVILLE_CITY_WATTSON
setflag FLAG_WATTSON_REMATCH_AVAILABLE
return
```
### MauvilleCity_EventScript_Boy
```
msgbox MauvilleCity_Text_NurseHurtMonBackToHealth, MSGBOX_NPC
end
```
### MauvilleCity_EventScript_Maniac
```
msgbox MauvilleCity_Text_AllSortsOfPeopleComeThrough, MSGBOX_NPC
end
```
### MauvilleCity_EventScript_Woman
```
msgbox MauvilleCity_Text_RydelVeryGenerous, MSGBOX_NPC
end
```
### MauvilleCity_EventScript_RichBoy
```
msgbox MauvilleCity_Text_PokemonCanJumpYouOnBike, MSGBOX_NPC
end
```
### MauvilleCity_EventScript_CitySign
```
msgbox MauvilleCity_Text_CitySign, MSGBOX_SIGN
end
```
### MauvilleCity_EventScript_GymSign
```
msgbox MauvilleCity_Text_GymSign, MSGBOX_SIGN
end
```
### MauvilleCity_EventScript_BikeShopSign
```
msgbox MauvilleCity_Text_BikeShopSign, MSGBOX_SIGN
end
```
### MauvilleCity_EventScript_GameCornerSign
```
msgbox MauvilleCity_Text_GameCornerSign, MSGBOX_SIGN
end
```
### MauvilleCity_EventScript_SchoolKidM
```
lock
faceplayer
goto_if_set FLAG_TV_EXPLAINED, MauvilleCity_EventScript_TVExplained
msgbox MauvilleCity_Text_ExplainTV, MSGBOX_DEFAULT
setflag FLAG_TV_EXPLAINED
release
end
```
### MauvilleCity_EventScript_TVExplained
```
msgbox MauvilleCity_Text_BeenCheckingOutTV, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_WallysUncle
```
lock
faceplayer
goto_if_set FLAG_DECLINED_WALLY_BATTLE_MAUVILLE, MauvilleCity_EventScript_UncleAskPlayerToBattleWally
msgbox MauvilleCity_Text_UncleHesTooPeppy, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MauvilleCity_EventScript_UncleAskPlayerToBattleWally
```
msgbox MauvilleCity_Text_UncleCanYouBattleWally, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MauvilleCity_EventScript_Wally
```
lockall
goto_if_set FLAG_DECLINED_WALLY_BATTLE_MAUVILLE, MauvilleCity_EventScript_WallyRequestBattleAgain
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox MauvilleCity_Text_WallyWantToChallengeGym, MSGBOX_DEFAULT
msgbox MauvilleCity_Text_UncleYourePushingIt, MSGBOX_DEFAULT
msgbox MauvilleCity_Text_WallyWeCanBeatAnyone, MSGBOX_DEFAULT
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_FacePlayer
waitmovement 0
playse SE_PIN
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_Delay48
waitmovement 0
msgbox MauvilleCity_Text_WallyWillYouBattleMe, MSGBOX_YESNO
goto MauvilleCity_EventScript_BattleWallyPrompt
end
```
### MauvilleCity_EventScript_BattleWallyPrompt
```
call_if_eq VAR_RESULT, YES, MauvilleCity_EventScript_BattleWally
goto_if_eq VAR_RESULT, NO, MauvilleCity_EventScript_DeclineWallyBattle
closemessage
switch VAR_FACING
case DIR_NORTH, MauvilleCity_EventScript_WallyAndUncleExitNorth
case DIR_EAST, MauvilleCity_EventScript_WallyAndUncleExitEast
end
```
### MauvilleCity_EventScript_WallyAndUncleExitNorth
```
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchWallyExitNorth1
applymovement LOCALID_MAUVILLE_WALLY, MauvilleCity_Movement_WallyExitNorth1
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleExitNorth1
waitmovement 0
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 30
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerFaceUncleNorth
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleApproachPlayerNorth
waitmovement 0
msgbox MauvilleCity_Text_UncleVisitUsSometime, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchWallyExitNorth2
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleExitNorth2
applymovement LOCALID_MAUVILLE_WALLY, MauvilleCity_Movement_WallyExitNorth2
waitmovement 0
goto MauvilleCity_EventScript_DefeatedWally
end
```
### MauvilleCity_EventScript_WallyAndUncleExitEast
```
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchWallyExitEast1
applymovement LOCALID_MAUVILLE_WALLY, MauvilleCity_Movement_WallyExitEast1
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleExitEast1
waitmovement 0
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 30
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleApproachPlayerEast
waitmovement 0
msgbox MauvilleCity_Text_UncleVisitUsSometime, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchWallyExitEast2
applymovement LOCALID_MAUVILLE_WALLYS_UNCLE, MauvilleCity_Movement_WallysUncleExitEast2
applymovement LOCALID_MAUVILLE_WALLY, MauvilleCity_Movement_WallyExitEast2
waitmovement 0
goto MauvilleCity_EventScript_DefeatedWally
end
```
### MauvilleCity_EventScript_DefeatedWally
```
removeobject LOCALID_MAUVILLE_WALLY
removeobject LOCALID_MAUVILLE_WALLYS_UNCLE
clearflag FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLY
clearflag FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLYS_UNCLE
setflag FLAG_DEFEATED_WALLY_MAUVILLE
setvar VAR_WALLY_CALL_STEP_COUNTER, 0
setflag FLAG_ENABLE_FIRST_WALLY_POKENAV_CALL
call_if_eq VAR_FACING, DIR_NORTH, MauvilleCity_EventScript_ScottApproachPlayerNorth
call_if_eq VAR_FACING, DIR_EAST, MauvilleCity_EventScript_ScottApproachPlayerEast
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox MauvilleCity_Text_ScottYouDidntHoldBack, MSGBOX_DEFAULT
closemessage
addvar VAR_SCOTT_STATE, 1
call_if_eq VAR_FACING, DIR_NORTH, MauvilleCity_EventScript_ScottExitNorth
call_if_eq VAR_FACING, DIR_EAST, MauvilleCity_EventScript_ScottExitEast
removeobject LOCALID_MAUVILLE_SCOTT
releaseall
end
```
### MauvilleCity_EventScript_ScottApproachPlayerNorth
```
addobject LOCALID_MAUVILLE_SCOTT
applymovement LOCALID_MAUVILLE_SCOTT, MauvilleCity_Movement_ScottApproachPlayerNorth
waitmovement 0
return
```
### MauvilleCity_EventScript_ScottApproachPlayerEast
```
setobjectxyperm LOCALID_MAUVILLE_SCOTT, 12, 13
addobject LOCALID_MAUVILLE_SCOTT
applymovement LOCALID_MAUVILLE_SCOTT, MauvilleCity_Movement_ScottApproachPlayerEast
waitmovement 0
return
```
### MauvilleCity_EventScript_ScottExitNorth
```
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchScottExitNorth
applymovement LOCALID_MAUVILLE_SCOTT, MauvilleCity_Movement_ScottExitNorth
waitmovement 0
return
```
### MauvilleCity_EventScript_ScottExitEast
```
applymovement LOCALID_PLAYER, MauvilleCity_Movement_PlayerWatchScottExitEast
applymovement LOCALID_MAUVILLE_SCOTT, MauvilleCity_Movement_ScottExitEast
waitmovement 0
return
```
### MauvilleCity_EventScript_BattleWally
```
msgbox MauvilleCity_Text_WallyHereICome, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_WALLY_MAUVILLE, MauvilleCity_Text_WallyDefeat
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox MauvilleCity_Text_WallyIllGoBackToVerdanturf, MSGBOX_DEFAULT
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_FacePlayer
waitmovement 0
msgbox MauvilleCity_Text_ThankYouNotEnoughToBattle, MSGBOX_DEFAULT
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox MauvilleCity_Text_UncleNoNeedToBeDown, MSGBOX_DEFAULT
return
```
### MauvilleCity_EventScript_DeclineWallyBattle
```
setflag FLAG_DECLINED_WALLY_BATTLE_MAUVILLE
msgbox MauvilleCity_Text_WallyMyUncleWontKnowImStrong, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_WallyRequestBattleAgain
```
applymovement LOCALID_MAUVILLE_WALLY, Common_Movement_FacePlayer
waitmovement 0
msgbox MauvilleCity_Text_WallyPleaseBattleMe, MSGBOX_YESNO
goto MauvilleCity_EventScript_BattleWallyPrompt
end
```
### MauvilleCity_Movement_WallyExitNorth1
```
walk_left
walk_left
walk_down
walk_down
walk_left
step_end
```
### MauvilleCity_Movement_WallyExitEast1
```
walk_down
walk_down
walk_left
walk_left
walk_left
step_end
```
### MauvilleCity_Movement_WallyExitNorth2
```
delay_16
delay_16
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
delay_8
step_end
```
### MauvilleCity_Movement_WallyExitEast2
```
delay_16
delay_16
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
delay_8
step_end
```
### MauvilleCity_Movement_PlayerWatchWallyExitNorth2
```
delay_16
delay_8
walk_in_place_faster_left
step_end
```
### MauvilleCity_Movement_PlayerWatchWallyExitEast2
```
delay_16
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### MauvilleCity_Movement_PlayerWatchScottExitNorth
```
delay_16
walk_in_place_faster_left
step_end
```
### MauvilleCity_Movement_PlayerWatchScottExitEast
```
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### MauvilleCity_Movement_PlayerWatchWallyExitEast1
```
delay_16
walk_in_place_faster_down
step_end
```
### MauvilleCity_Movement_PlayerWatchWallyExitNorth1
```
delay_16
walk_in_place_faster_left
step_end
```
### MauvilleCity_Movement_WallysUncleExitNorth1
```
walk_left
walk_left
walk_left
walk_down
walk_down
step_end
```
### MauvilleCity_Movement_WallysUncleExitEast1
```
walk_left
walk_down
walk_down
walk_left
walk_left
step_end
```
### MauvilleCity_Movement_PlayerFaceUncleNorth
```
delay_16
delay_8
delay_4
walk_in_place_faster_down
step_end
```
### MauvilleCity_Movement_WallysUncleApproachPlayerNorth
```
walk_right
walk_right
walk_in_place_faster_up
step_end
```
### MauvilleCity_Movement_WallysUncleApproachPlayerEast
```
walk_right
walk_up
step_end
```
### MauvilleCity_Movement_WallysUncleExitNorth2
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
### MauvilleCity_Movement_WallysUncleExitEast2
```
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
### MauvilleCity_Movement_ScottApproachPlayerNorth
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_in_place_faster_up
step_end
```
### MauvilleCity_Movement_ScottApproachPlayerEast
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_left
walk_up
step_end
```
### MauvilleCity_Movement_ScottExitNorth
```
walk_left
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
### MauvilleCity_Movement_ScottExitEast
```
walk_down
walk_left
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
### MauvilleCity_EventScript_Wattson
```
lock
faceplayer
goto_if_set FLAG_GOT_TM_THUNDERBOLT_FROM_WATTSON, MauvilleCity_EventScript_ReceivedThunderbolt
goto_if_eq VAR_NEW_MAUVILLE_STATE, 2, MauvilleCity_EventScript_CompletedNewMauville
goto_if_set FLAG_GOT_BASEMENT_KEY_FROM_WATTSON, MauvilleCity_EventScript_BegunNewMauville
msgbox MauvilleCity_Text_WattsonNeedFavorTakeKey, MSGBOX_DEFAULT
giveitem ITEM_BASEMENT_KEY
setflag FLAG_GOT_BASEMENT_KEY_FROM_WATTSON
msgbox MauvilleCity_Text_WattsonWontBeChallenge, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_BegunNewMauville
```
msgbox MauvilleCity_Text_WattsonWontBeChallenge, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_CompletedNewMauville
```
msgbox MauvilleCity_Text_WattsonThanksTakeTM, MSGBOX_DEFAULT
giveitem ITEM_TM_THUNDERBOLT
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_GOT_TM_THUNDERBOLT_FROM_WATTSON
msgbox MauvilleCity_Text_WattsonYoungTakeCharge, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_ReceivedThunderbolt
```
msgbox MauvilleCity_Text_WattsonYoungTakeCharge, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_EventScript_RegisterWallyCall
```
lockall
pokenavcall MauvilleCity_Text_WallyPokenavCall
waitmessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox MauvilleCity_Text_RegisteredWally, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_WALLY_MATCH_CALL
clearflag FLAG_ENABLE_FIRST_WALLY_POKENAV_CALL
releaseall
end
```

## Texts (31)
### MauvilleCity_Text_UncleHesTooPeppy
```
UNCLE: It's because of POKéMON that\nthis boy's got more pep, I suppose…\lBut he's become a bit too peppy…$
```
### MauvilleCity_Text_WallyWantToChallengeGym
```
WALLY: Aww, UNCLE, please?\pI want to challenge this GYM and see\nhow much better I've become.\pPlease? May I, please?$
```
### MauvilleCity_Text_UncleYourePushingIt
```
UNCLE: Now hold on, WALLY.\pSince you started living with POKéMON,\nyou have grown quite a lot stronger.\pBut don't you think you're pushing it\nto suddenly challenge a GYM?$
```
### MauvilleCity_Text_WallyWeCanBeatAnyone
```
WALLY: I'm not pushing it.\pIf I combine forces with RALTS,\nwe can beat anyone!$
```
### MauvilleCity_Text_WallyWillYouBattleMe
```
WALLY: Oh! Hi, {PLAYER}!\pI've gotten a lot stronger since\nwe met.\p{PLAYER}, I want you and my UNCLE to\nunderstand that.\p{PLAYER}, please, will you have\na battle with me?$
```
### MauvilleCity_Text_WallyMyUncleWontKnowImStrong
```
WALLY: Oh… If you won't battle me,\n{PLAYER}, my UNCLE won't know that I've\lbecome really strong.$
```
### MauvilleCity_Text_UncleCanYouBattleWally
```
UNCLE: {PLAYER}{KUN}, was it?\nOn WALLY's behalf, can I ask you to\lbattle with him just this once?\pI don't think he's going to listen to\nany reason the way he is now.$
```
### MauvilleCity_Text_WallyPleaseBattleMe
```
WALLY: {PLAYER}, please!\nBattle with me, please.$
```
### MauvilleCity_Text_WallyHereICome
```
WALLY: {PLAYER}, thank you.\pOkay… Here I come!$
```
### MauvilleCity_Text_WallyDefeat
```
WALLY: … … … … … … …\p… … … … … … … …\pI lost…$
```
### MauvilleCity_Text_WallyIllGoBackToVerdanturf
```
WALLY: UNCLE…\nI'll go back to VERDANTURF…$
```
### MauvilleCity_Text_ThankYouNotEnoughToBattle
```
{PLAYER}, thank you.\nBeing a TRAINER is tough, isn't it?\pIt's not enough just to have POKéMON\nand make them battle. That isn't what\lbeing a real TRAINER is about.$
```
### MauvilleCity_Text_UncleNoNeedToBeDown
```
UNCLE: WALLY, there's no need to be so\ndown on yourself.\pWhy, what's keeping you from becoming\nstronger and stronger?\pCome on, let's go home.\nEveryone's waiting for you.$
```
### MauvilleCity_Text_UncleVisitUsSometime
```
UNCLE: {PLAYER}{KUN}, it just dawned on me\nthat you must be the TRAINER who kept\lan eye out for WALLY when he caught\lhis POKéMON.\pWhy don't you visit us in VERDANTURF\nsometime?\lI'm sure WALLY would enjoy it.$
```
### MauvilleCity_Text_WallyPokenavCall
```
… … … … … …\n… … … … … Beep!\pWALLY: Oh, hello, {PLAYER}!\pI just wanted to tell you that\nmy uncle bought me a POKéNAV!\pNow I can get in touch with you\nanytime, {PLAYER}!\p… … … … … …\n… … … … … Click!$
```
### MauvilleCity_Text_RegisteredWally
```
Registered WALLY\nin the POKéNAV.$
```
### MauvilleCity_Text_ScottYouDidntHoldBack
```
SCOTT: Hehe…\nI was watching that match!\pYou're friends with that boy WALLY,\naren't you?\pBut you didn't hold anything back\nand beat him impressively.\pYeah! That's what a real POKéMON\nbattle is all about!\pI idolize TRAINERS like that!\p… … … … … …\nI'll be cheering for you!$
```
### MauvilleCity_Text_WattsonNeedFavorTakeKey
```
WATTSON: Oh, {PLAYER}{KUN}!\nYou look like you have a lot of zip!\lThat's a good thing, wahahahaha!\pFine! I've decided!\nI need a favor, {PLAYER}{KUN}!\pMAUVILLE CITY has an underground\nsector called NEW MAUVILLE.\p{PLAYER}{KUN}, I'd like you to go there and\nswitch off the GENERATOR.\pThe GENERATOR has been running a bit\nhaywire. It's getting unsafe.\pHere, this is the KEY to get into\nNEW MAUVILLE.$
```
### MauvilleCity_Text_WattsonWontBeChallenge
```
WATTSON: Don't you worry about it.\nIt won't be a challenge to you.\pThe entrance to NEW MAUVILLE is just\na short SURF away from ROUTE 110.\pThat's it, then, you have my trust!\nWahahahaha!$
```
### MauvilleCity_Text_WattsonThanksTakeTM
```
WATTSON: Wahahahaha!\pI knew it, {PLAYER}{KUN}! I knew I'd made\nthe right choice asking you!\pThis is my thanks--a TM containing\nTHUNDERBOLT!\pGo on, you've earned it!$
```
### MauvilleCity_Text_WattsonYoungTakeCharge
```
WATTSON: Wahahahaha!\pIt pleases me to no end to see\nthe young step up and take charge!$
```
### MauvilleCity_Text_NurseHurtMonBackToHealth
```
You know, it's cool to have POKéMON\nbattles and stuff…\pBut if your POKéMON gets hurt,\nyou have to nurse it back to health.$
```
### MauvilleCity_Text_AllSortsOfPeopleComeThrough
```
The roads of this town stretch north\nand south, and east and west.\pBecause of that, we get all sorts of\npeople coming through.$
```
### MauvilleCity_Text_RydelVeryGenerous
```
Have you been to RYDEL'S CYCLES yet?\pRYDEL, the owner, is a very generous\nman.$
```
### MauvilleCity_Text_PokemonCanJumpYouOnBike
```
Even if you're riding a BIKE,\nwild POKéMON could jump you.$
```
### MauvilleCity_Text_CitySign
```
MAUVILLE CITY\n“The bright and shiny city of fun!”$
```
### MauvilleCity_Text_GymSign
```
MAUVILLE CITY POKéMON GYM\nLEADER: WATTSON\l“The cheerfully electrifying man!”$
```
### MauvilleCity_Text_BikeShopSign
```
“Ride in gravel and shake up your\nsoul!”\lRYDEL'S CYCLES$
```
### MauvilleCity_Text_GameCornerSign
```
“The play spot for all!”\nMAUVILLE GAME CORNER$
```
### MauvilleCity_Text_ExplainTV
```
Hi, do you check out TV at all?\pThey've added a bunch of cool new\nshows recently.\pTV is so cool. I've seen my friends on\nTV just out of the blue.\pAnd, sometimes, they even put you on TV\nwithout telling you.\pI wish I would be on TV sometime.\pThat's why I think you should check\nout TVs whenever you can.$
```
### MauvilleCity_Text_BeenCheckingOutTV
```
Hi, have you been checking out TVs?$
```

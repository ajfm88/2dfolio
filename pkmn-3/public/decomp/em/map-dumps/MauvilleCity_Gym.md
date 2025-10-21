# MauvilleCity_Gym

## Metadata
- **id**: `MAP_MAUVILLE_CITY_GYM`
- **layout**: `LAYOUT_MAUVILLE_CITY_GYM`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WATTSON` | 5,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_Gym_EventScript_Wattson` | `FLAG_HIDE_MAUVILLE_GYM_WATTSON` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 7,8 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_Gym_EventScript_Shawn` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 1,16 | `MOVEMENT_TYPE_FACE_UP` | `MauvilleCity_Gym_EventScript_Vivian` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 5,10 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_Gym_EventScript_Ben` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 1,13 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_Gym_EventScript_Kirk` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 7,20 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_Gym_EventScript_GymGuide` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 7,10 | `MOVEMENT_TYPE_FACE_UP` | `MauvilleCity_Gym_EventScript_Angelo` | `0` |

## Warps (2)
- #0 (4,20) → `MAP_MAUVILLE_CITY` warp #0
- #1 (5,20) → `MAP_MAUVILLE_CITY` warp #0

## Coord events / triggers (4)
- (4,12) → `MauvilleCity_Gym_EventScript_Switch2` (if `VAR_TEMP_0` == `0`)
- (3,9) → `MauvilleCity_Gym_EventScript_Switch3` (if `VAR_TEMP_0` == `0`)
- (0,15) → `MauvilleCity_Gym_EventScript_Switch1` (if `VAR_TEMP_0` == `0`)
- (8,9) → `MauvilleCity_Gym_EventScript_Switch4` (if `VAR_TEMP_0` == `0`)

## BG events / signs (2)
- (3,18) [sign] → `MauvilleCity_Gym_EventScript_LeftGymStatue`
- (6,18) [sign] → `MauvilleCity_Gym_EventScript_RightGymStatue`

## Referenced flags (6)
- `FLAG_BADGE03_GET`
- `FLAG_DEFEATED_MAUVILLE_GYM`
- `FLAG_ENABLE_WATTSON_MATCH_CALL`
- `FLAG_HIDE_VERDANTURF_TOWN_SCOTT`
- `FLAG_MAUVILLE_GYM_BARRIERS_STATE`
- `FLAG_RECEIVED_TM_SHOCK_WAVE`

## Referenced variables (7)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_MAUVILLE_GYM_STATE`
- `VAR_NEW_MAUVILLE_STATE`
- `VAR_PETALBURG_GYM_STATE`
- `VAR_RESULT`
- `VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (34)
### MauvilleCity_Gym_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, MauvilleCity_Gym_OnLoad
```
### MauvilleCity_Gym_OnLoad
```
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_DeactivatePuzzle
switch VAR_MAUVILLE_GYM_STATE
case 0, MauvilleCity_Gym_EventScript_UpdateBarriers
case 1, MauvilleCity_Gym_EventScript_Switch1Pressed
case 2, MauvilleCity_Gym_EventScript_Switch2Pressed
case 3, MauvilleCity_Gym_EventScript_Switch3Pressed
case 4, MauvilleCity_Gym_EventScript_Switch4Pressed
end
```
### MauvilleCity_Gym_EventScript_UpdateBarriers
```
goto_if_set FLAG_MAUVILLE_GYM_BARRIERS_STATE, MauvilleCity_Gym_EventScript_SetAltBarriers
end
```
### MauvilleCity_Gym_EventScript_SetAltBarriers
```
setmetatile 3, 11, METATILE_MauvilleGym_RedBeamV1_On, TRUE
setmetatile 3, 12, METATILE_MauvilleGym_RedBeamV2_On, TRUE
setmetatile 3, 13, METATILE_MauvilleGym_PoleTop_On, TRUE
setmetatile 4, 10, METATILE_MauvilleGym_RedBeamH1_On, FALSE
setmetatile 5, 10, METATILE_MauvilleGym_RedBeamH2_On, FALSE
setmetatile 4, 11, METATILE_MauvilleGym_RedBeamH3_On, TRUE
setmetatile 5, 11, METATILE_MauvilleGym_RedBeamH4_On, TRUE
setmetatile 7, 10, METATILE_MauvilleGym_RedBeamH1_On, FALSE
setmetatile 8, 10, METATILE_MauvilleGym_RedBeamH2_On, FALSE
setmetatile 7, 11, METATILE_MauvilleGym_RedBeamH3_On, TRUE
setmetatile 8, 11, METATILE_MauvilleGym_RedBeamH4_On, TRUE
setmetatile 4, 13, METATILE_MauvilleGym_GreenBeamH1_Off, FALSE
setmetatile 5, 13, METATILE_MauvilleGym_GreenBeamH2_Off, FALSE
setmetatile 4, 14, METATILE_MauvilleGym_GreenBeamH3_Off, FALSE
setmetatile 5, 14, METATILE_MauvilleGym_GreenBeamH4_Off, FALSE
setmetatile 1, 10, METATILE_MauvilleGym_GreenBeamH1_Off, FALSE
setmetatile 2, 10, METATILE_MauvilleGym_GreenBeamH2_Off, FALSE
setmetatile 1, 11, METATILE_MauvilleGym_GreenBeamH3_Off, FALSE
setmetatile 2, 11, METATILE_MauvilleGym_GreenBeamH4_Off, FALSE
setmetatile 6, 8, METATILE_MauvilleGym_PoleBottom_On, TRUE
setmetatile 6, 9, METATILE_MauvilleGym_FloorTile, FALSE
setmetatile 6, 10, METATILE_MauvilleGym_PoleTop_Off, FALSE
setmetatile 4, 6, METATILE_MauvilleGym_GreenBeamH1_Off, FALSE
setmetatile 5, 6, METATILE_MauvilleGym_GreenBeamH2_Off, FALSE
setmetatile 4, 7, METATILE_MauvilleGym_GreenBeamH3_Off, FALSE
setmetatile 5, 7, METATILE_MauvilleGym_GreenBeamH4_Off, FALSE
end
```
### MauvilleCity_Gym_EventScript_Switch1Pressed
```
setvar VAR_0x8004, 0
special MauvilleGymPressSwitch
goto MauvilleCity_Gym_EventScript_UpdateBarriers
end
```
### MauvilleCity_Gym_EventScript_Switch2Pressed
```
setvar VAR_0x8004, 1
special MauvilleGymPressSwitch
goto MauvilleCity_Gym_EventScript_UpdateBarriers
end
```
### MauvilleCity_Gym_EventScript_Switch3Pressed
```
setvar VAR_0x8004, 2
special MauvilleGymPressSwitch
goto MauvilleCity_Gym_EventScript_UpdateBarriers
end
```
### MauvilleCity_Gym_EventScript_Switch4Pressed
```
setvar VAR_0x8004, 3
special MauvilleGymPressSwitch
goto MauvilleCity_Gym_EventScript_UpdateBarriers
end
```
### MauvilleCity_Gym_EventScript_DeactivatePuzzle
```
special MauvilleGymDeactivatePuzzle
end
```
### MauvilleCity_Gym_EventScript_Wattson
```
trainerbattle_single TRAINER_WATTSON_1, MauvilleCity_Gym_Text_WattsonIntro, MauvilleCity_Gym_Text_WattsonDefeat, MauvilleCity_Gym_EventScript_WattsonDefeated, NO_MUSIC
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_Gym_EventScript_WattsonRematch
goto_if_unset FLAG_RECEIVED_TM_SHOCK_WAVE, MauvilleCity_Gym_EventScript_GiveShockWave2
goto_if_eq VAR_NEW_MAUVILLE_STATE, 2, MauvilleCity_Gym_EventScript_CompletedNewMauville
msgbox MauvilleCity_Gym_Text_WattsonPostBattle, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_Gym_EventScript_WattsonDefeated
```
message MauvilleCity_Gym_Text_ReceivedDynamoBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox MauvilleCity_Gym_Text_ExplainDynamoBadgeTakeThis, MSGBOX_DEFAULT
setvar VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 3
clearflag FLAG_HIDE_VERDANTURF_TOWN_SCOTT
setflag FLAG_DEFEATED_MAUVILLE_GYM
setflag FLAG_BADGE03_GET
addvar VAR_PETALBURG_GYM_STATE, 1
call_if_eq VAR_PETALBURG_GYM_STATE, 6, Common_EventScript_ReadyPetalburgGymForBattle
setvar VAR_0x8008, 3
call Common_EventScript_SetGymTrainers
special MauvilleGymDeactivatePuzzle
special DrawWholeMapView
playse SE_UNLOCK
call MauvilleCity_Gym_EventScript_GiveShockWave
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox MauvilleCity_Gym_Text_RegisteredWattson, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_WATTSON_MATCH_CALL
release
end
```
### MauvilleCity_Gym_EventScript_GiveShockWave2
```
giveitem ITEM_TM_SHOCK_WAVE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox MauvilleCity_Gym_Text_ExplainShockWave, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_SHOCK_WAVE
release
end
```
### MauvilleCity_Gym_EventScript_GiveShockWave
```
giveitem ITEM_TM_SHOCK_WAVE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_BagIsFull
msgbox MauvilleCity_Gym_Text_ExplainShockWave, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_SHOCK_WAVE
return
```
### MauvilleCity_Gym_EventScript_CompletedNewMauville
```
msgbox MauvilleCity_Gym_Text_WattsonGoForthAndEndeavor, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_Gym_EventScript_WattsonRematch
```
trainerbattle_rematch_double TRAINER_WATTSON_1, MauvilleCity_Gym_Text_WattsonPreRematch, MauvilleCity_Gym_Text_WattsonRematchDefeat, MauvilleCity_Gym_Text_WattsonRematchNeedTwoMons
msgbox MauvilleCity_Gym_Text_WattsonPostRematch, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_Switch1
```
lockall
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_SwitchDoNothing
goto_if_eq VAR_MAUVILLE_GYM_STATE, 1, MauvilleCity_Gym_EventScript_SwitchDoNothing
setvar VAR_MAUVILLE_GYM_STATE, 1
setvar VAR_0x8004, 0
goto MauvilleCity_Gym_EventScript_PressFloorSwitch
end
```
### MauvilleCity_Gym_EventScript_Switch2
```
lockall
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_SwitchDoNothing
goto_if_eq VAR_MAUVILLE_GYM_STATE, 2, MauvilleCity_Gym_EventScript_SwitchDoNothing
setvar VAR_MAUVILLE_GYM_STATE, 2
setvar VAR_0x8004, 1
goto MauvilleCity_Gym_EventScript_PressFloorSwitch
end
```
### MauvilleCity_Gym_EventScript_Switch3
```
lockall
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_SwitchDoNothing
goto_if_eq VAR_MAUVILLE_GYM_STATE, 3, MauvilleCity_Gym_EventScript_SwitchDoNothing
setvar VAR_MAUVILLE_GYM_STATE, 3
setvar VAR_0x8004, 2
goto MauvilleCity_Gym_EventScript_PressFloorSwitch
end
```
### MauvilleCity_Gym_EventScript_Switch4
```
lockall
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_SwitchDoNothing
goto_if_eq VAR_MAUVILLE_GYM_STATE, 4, MauvilleCity_Gym_EventScript_SwitchDoNothing
setvar VAR_MAUVILLE_GYM_STATE, 4
setvar VAR_0x8004, 3
goto MauvilleCity_Gym_EventScript_PressFloorSwitch
end
```
### MauvilleCity_Gym_EventScript_PressFloorSwitch
```
special MauvilleGymSetDefaultBarriers
special MauvilleGymPressSwitch
special DrawWholeMapView
playse SE_UNLOCK
goto_if_set FLAG_MAUVILLE_GYM_BARRIERS_STATE, MauvilleCity_Gym_EventScript_ClearBarriersAltState
goto_if_unset FLAG_MAUVILLE_GYM_BARRIERS_STATE, MauvilleCity_Gym_EventScript_SetBarriersAltState
releaseall
end
```
### MauvilleCity_Gym_EventScript_SwitchDoNothing
```
releaseall
end
```
### MauvilleCity_Gym_EventScript_SetBarriersAltState
```
setflag FLAG_MAUVILLE_GYM_BARRIERS_STATE
releaseall
end
```
### MauvilleCity_Gym_EventScript_ClearBarriersAltState
```
clearflag FLAG_MAUVILLE_GYM_BARRIERS_STATE
releaseall
end
```
### MauvilleCity_Gym_EventScript_Kirk
```
trainerbattle_single TRAINER_KIRK, MauvilleCity_Gym_Text_KirkIntro, MauvilleCity_Gym_Text_KirkDefeat
msgbox MauvilleCity_Gym_Text_KirkPostBattle, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_Shawn
```
trainerbattle_single TRAINER_SHAWN, MauvilleCity_Gym_Text_ShawnIntro, MauvilleCity_Gym_Text_ShawnDefeat
msgbox MauvilleCity_Gym_Text_ShawnPostBattle, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_Ben
```
trainerbattle_single TRAINER_BEN, MauvilleCity_Gym_Text_BenIntro, MauvilleCity_Gym_Text_BenDefeat
msgbox MauvilleCity_Gym_Text_BenPostBattle, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_Vivian
```
trainerbattle_single TRAINER_VIVIAN, MauvilleCity_Gym_Text_VivianIntro, MauvilleCity_Gym_Text_VivianDefeat
msgbox MauvilleCity_Gym_Text_VivianPostBattle, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_Angelo
```
trainerbattle_single TRAINER_ANGELO, MauvilleCity_Gym_Text_AngeloIntro, MauvilleCity_Gym_Text_AngeloDefeat
msgbox MauvilleCity_Gym_Text_AngeloPostBattle, MSGBOX_AUTOCLOSE
end
```
### MauvilleCity_Gym_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_MAUVILLE_GYM, MauvilleCity_Gym_EventScript_GymGuidePostVictory
msgbox MauvilleCity_Gym_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_Gym_EventScript_GymGuidePostVictory
```
msgbox MauvilleCity_Gym_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_Gym_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE03_GET, MauvilleCity_Gym_EventScript_GymStatueCertified
goto MauvilleCity_Gym_EventScript_GymStatue
end
```
### MauvilleCity_Gym_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE03_GET, MauvilleCity_Gym_EventScript_GymStatueCertified
goto MauvilleCity_Gym_EventScript_GymStatue
end
```
### MauvilleCity_Gym_EventScript_GymStatueCertified
```
msgbox MauvilleCity_Gym_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### MauvilleCity_Gym_EventScript_GymStatue
```
msgbox MauvilleCity_Gym_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```

## Texts (31)
### MauvilleCity_Gym_Text_GymGuideAdvice
```
Hey, how's it going, CHAMPION-\nbound {PLAYER}?\pWATTSON, the LEADER of MAUVILLE\nGYM, uses ELECTRIC-type POKéMON.\pIf you challenge him with WATER-type\nPOKéMON, he'll zap them! Bzzt!\pAnd, he's put in switch-controlled\ndoors all over his GYM! Eccentric!\pHey, go for it!$
```
### MauvilleCity_Gym_Text_GymGuidePostVictory
```
Whoa, you're electrifying!\nYou've powered the door open!$
```
### MauvilleCity_Gym_Text_KirkIntro
```
My electric soul, it'll shatter your\ndreams whole, whoa-yeahah!$
```
### MauvilleCity_Gym_Text_KirkDefeat
```
That was plugged in, amped up,\nover-driven electric, man!$
```
### MauvilleCity_Gym_Text_KirkPostBattle
```
POKéMON and rock, it's all about heart,\nwhoa-yeah!$
```
### MauvilleCity_Gym_Text_ShawnIntro
```
I trained under WATTSON!\nThere ain't no way I'll lose easily!$
```
### MauvilleCity_Gym_Text_ShawnDefeat
```
Unplugged and turned off…$
```
### MauvilleCity_Gym_Text_ShawnPostBattle
```
WATTSON, our GYM LEADER, has been\naround for a long, long time.\pHe was battling even before your\ndaddy was born, that tough coot.$
```
### MauvilleCity_Gym_Text_BenIntro
```
This GYM's got puzzles!\nIsn't it fun?$
```
### MauvilleCity_Gym_Text_BenDefeat
```
It's no fun to lose…$
```
### MauvilleCity_Gym_Text_BenPostBattle
```
WATTSON says he likes setting up\nlittle traps with switches.$
```
### MauvilleCity_Gym_Text_VivianIntro
```
With my charm and my POKéMON's moves,\nyou'll be shocked!$
```
### MauvilleCity_Gym_Text_VivianDefeat
```
I'm shocked by your power!$
```
### MauvilleCity_Gym_Text_VivianPostBattle
```
I've heard that MAUVILLE was founded\nby WATTSON.\pHe was a TRAINER long before we\nbecame TRAINERS.\lHe must know all sorts of things!$
```
### MauvilleCity_Gym_Text_AngeloIntro
```
I love shiny things!$
```
### MauvilleCity_Gym_Text_AngeloDefeat
```
Oh…\nMy eyes are frazzled…$
```
### MauvilleCity_Gym_Text_AngeloPostBattle
```
MAUVILLE GYM's WATTSON has a shiny\nforehead. It makes me happy!$
```
### MauvilleCity_Gym_Text_WattsonIntro
```
I've given up on my plans to convert\nthe city, I have.\pAnd so, I put my time into making\ndoor traps in my GYM.\pOh? Now, what are you doing here?\pWhat's that? You say you've gotten\npast all my rigged doors?\pWahahahah!\nNow, that is amusing!\pThen, I, WATTSON, the LEADER of\nMAUVILLE GYM, shall electrify you!$
```
### MauvilleCity_Gym_Text_WattsonDefeat
```
Wahahahah!\nFine, I lost!\pYou ended up giving me a thrill!\nTake this BADGE!$
```
### MauvilleCity_Gym_Text_ReceivedDynamoBadge
```
{PLAYER} received the DYNAMO BADGE\nfrom WATTSON.$
```
### MauvilleCity_Gym_Text_ExplainDynamoBadgeTakeThis
```
With the DYNAMO BADGE, POKéMON can\nuse ROCK SMASH out of battle.\pAnd, it will make your POKéMON a little\nbit faster, too.\pHmm…\nYou should take this, too!$
```
### MauvilleCity_Gym_Text_ExplainShockWave
```
That TM34 there contains SHOCK WAVE.\pIt's a trustworthy move that never\nmisses! You can count on it!\p… … … … … …$
```
### MauvilleCity_Gym_Text_RegisteredWattson
```
Registered GYM LEADER WATTSON\nin the POKéNAV.$
```
### MauvilleCity_Gym_Text_WattsonPostBattle
```
I swell with optimism, seeing a promising\nyoung TRAINER like you!$
```
### MauvilleCity_Gym_Text_WattsonGoForthAndEndeavor
```
Wahahahah!\nGo forth and endeavor, youngster!$
```
### MauvilleCity_Gym_Text_GymStatue
```
MAUVILLE CITY POKéMON GYM$
```
### MauvilleCity_Gym_Text_GymStatueCertified
```
MAUVILLE CITY POKéMON GYM\pWATTSON'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### MauvilleCity_Gym_Text_WattsonPreRematch
```
WATTSON: Ah-ha! Here at last!\nI know what you want.\lYou want to battle my POKéMON!\pWahahahaha!\pI'll make sparks fly from you!\nDon't say I didn't warn you!$
```
### MauvilleCity_Gym_Text_WattsonRematchDefeat
```
Oof…\nOur batteries ran dry…$
```
### MauvilleCity_Gym_Text_WattsonPostRematch
```
WATTSON: We'll have to recharge our\nbatteries again.\pWhen we're fully charged up, we'll\ngladly accept your challenge.\pSo, come back again sometime,\nwon't you?$
```
### MauvilleCity_Gym_Text_WattsonRematchNeedTwoMons
```
WATTSON: Ah-ha! Here at last!\nI know what you want.\lYou want to battle my POKéMON!\pWahahahaha!\pOops! Wait!\nYou've only one POKéMON with you!\pCome see me with two or more\nPOKéMON, all right?$
```

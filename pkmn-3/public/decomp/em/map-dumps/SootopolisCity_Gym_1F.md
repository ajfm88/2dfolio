# SootopolisCity_Gym_1F

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_GYM_1F`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_GYM_1F`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_JUAN` | 8,2 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_Gym_1F_EventScript_Juan` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 7,24 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_Gym_1F_EventScript_GymGuide` | `0` |

## Warps (3)
- #0 (8,25) → `MAP_SOOTOPOLIS_CITY` warp #2
- #1 (9,25) → `MAP_SOOTOPOLIS_CITY` warp #2
- #2 (11,22) → `MAP_SOOTOPOLIS_CITY_GYM_B1F` warp #0

## BG events / signs (2)
- (6,24) [sign] → `SootopolisCity_Gym_1F_EventScript_LeftGymStatue`
- (10,24) [sign] → `SootopolisCity_Gym_1F_EventScript_RightGymStatue`

## Referenced flags (9)
- `FLAG_BADGE06_GET`
- `FLAG_BADGE08_GET`
- `FLAG_DEFEATED_SOOTOPOLIS_GYM`
- `FLAG_ENABLE_JUAN_MATCH_CALL`
- `FLAG_HIDE_SOOTOPOLIS_CITY_MAN_1`
- `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS`
- `FLAG_HIDE_SOOTOPOLIS_CITY_STEVEN`
- `FLAG_HIDE_SOOTOPOLIS_CITY_WALLACE`
- `FLAG_RECEIVED_TM_WATER_PULSE`

## Referenced variables (4)
- `VAR_0x8008`
- `VAR_ICE_STEP_COUNT`
- `VAR_RESULT`
- `VAR_SOOTOPOLIS_CITY_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (26)
### SootopolisCity_Gym_1F_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, SootopolisCity_Gym_1F_OnFrame
map_script MAP_SCRIPT_ON_RESUME, SootopolisCity_Gym_1F_OnResume
map_script MAP_SCRIPT_ON_LOAD, SootopolisCity_Gym_1F_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, SootopolisCity_Gym_1F_OnTransition
```
### SootopolisCity_Gym_1F_OnTransition
```
setvar VAR_ICE_STEP_COUNT, 1
end
```
### SootopolisCity_Gym_1F_OnResume
```
setstepcallback STEP_CB_SOOTOPOLIS_ICE
end
```
### SootopolisCity_Gym_1F_OnLoad
```
call SootopolisCity_Gym_1F_EventScript_CheckSetStairMetatiles
special SetSootopolisGymCrackedIceMetatiles
end
```
### SootopolisCity_Gym_1F_EventScript_CheckSetStairMetatiles
```
goto_if_lt VAR_ICE_STEP_COUNT, 8, SootopolisCity_Gym_1F_EventScript_StopCheckingStairs  @ All stairs ice
goto_if_lt VAR_ICE_STEP_COUNT, 28, SootopolisCity_Gym_1F_EventScript_OpenFirstStairs
goto_if_lt VAR_ICE_STEP_COUNT, 67, SootopolisCity_Gym_1F_EventScript_OpenFirstAndSecondStairs
setmetatile 8, 4, METATILE_SootopolisGym_Stairs, FALSE
setmetatile 8, 5, METATILE_SootopolisGym_Stairs, FALSE
```
### SootopolisCity_Gym_1F_EventScript_OpenFirstAndSecondStairs
```
setmetatile 8, 10, METATILE_SootopolisGym_Stairs, FALSE
setmetatile 8, 11, METATILE_SootopolisGym_Stairs, FALSE
```
### SootopolisCity_Gym_1F_EventScript_OpenFirstStairs
```
setmetatile 8, 15, METATILE_SootopolisGym_Stairs, FALSE
setmetatile 8, 16, METATILE_SootopolisGym_Stairs, FALSE
```
### SootopolisCity_Gym_1F_EventScript_StopCheckingStairs
```
return
```
### SootopolisCity_Gym_1F_OnFrame
```
map_script_2 VAR_ICE_STEP_COUNT, 8, SootopolisCity_Gym_1F_EventScript_UnlockFirstStairs
map_script_2 VAR_ICE_STEP_COUNT, 28, SootopolisCity_Gym_1F_EventScript_UnlockSecondStairs
map_script_2 VAR_ICE_STEP_COUNT, 67, SootopolisCity_Gym_1F_EventScript_UnlockThirdStairs
map_script_2 VAR_ICE_STEP_COUNT, 0, SootopolisCity_Gym_1F_EventScript_FallThroughIce
```
### SootopolisCity_Gym_1F_EventScript_UnlockFirstStairs
```
addvar VAR_ICE_STEP_COUNT, 1
delay 40
playse SE_ICE_STAIRS
call SootopolisCity_Gym_1F_EventScript_CheckSetStairMetatiles
special DrawWholeMapView
end
```
### SootopolisCity_Gym_1F_EventScript_UnlockSecondStairs
```
addvar VAR_ICE_STEP_COUNT, 1
delay 40
playse SE_ICE_STAIRS
call SootopolisCity_Gym_1F_EventScript_CheckSetStairMetatiles
special DrawWholeMapView
end
```
### SootopolisCity_Gym_1F_EventScript_UnlockThirdStairs
```
addvar VAR_ICE_STEP_COUNT, 1
delay 40
playse SE_ICE_STAIRS
call SootopolisCity_Gym_1F_EventScript_CheckSetStairMetatiles
special DrawWholeMapView
end
```
### SootopolisCity_Gym_1F_EventScript_FallThroughIce
```
lockall
delay 20
applymovement LOCALID_PLAYER, SootopolisCity_Gym_1F_Movement_FallThroughIce
waitmovement 0
playse SE_FALL
delay 60
warphole MAP_SOOTOPOLIS_CITY_GYM_B1F
waitstate
end
```
### SootopolisCity_Gym_1F_Movement_FallThroughIce
```
set_invisible
step_end
```
### SootopolisCity_Gym_1F_EventScript_Juan
```
trainerbattle_single TRAINER_JUAN_1, SootopolisCity_Gym_1F_Text_JuanIntro, SootopolisCity_Gym_1F_Text_JuanDefeat, SootopolisCity_Gym_1F_EventScript_JuanDefeated, NO_MUSIC
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, SootopolisCity_Gym_1F_EventScript_JuanRematch
goto_if_unset FLAG_RECEIVED_TM_WATER_PULSE, SootopolisCity_Gym_1F_EventScript_GiveWaterPulse2
goto_if_unset FLAG_BADGE06_GET, SootopolisCity_Gym_1F_EventScript_GoGetFortreeBadge
msgbox SootopolisCity_Gym_1F_Text_JuanPostBattle, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Gym_1F_EventScript_JuanDefeated
```
message SootopolisCity_Gym_1F_Text_ReceivedRainBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox SootopolisCity_Gym_1F_Text_ExplainRainBadgeTakeThis, MSGBOX_DEFAULT
setflag FLAG_DEFEATED_SOOTOPOLIS_GYM
setflag FLAG_BADGE08_GET
setflag FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS
setflag FLAG_HIDE_SOOTOPOLIS_CITY_STEVEN
setflag FLAG_HIDE_SOOTOPOLIS_CITY_WALLACE
setvar VAR_SOOTOPOLIS_CITY_STATE, 6
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_MAN_1
setvar VAR_0x8008, 8
call Common_EventScript_SetGymTrainers
call SootopolisCity_Gym_1F_EventScript_GiveWaterPulse
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox SootopolisCity_Gym_1F_Text_RegisteredJuan, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_JUAN_MATCH_CALL
release
end
```
### SootopolisCity_Gym_1F_EventScript_GiveWaterPulse
```
giveitem ITEM_TM_WATER_PULSE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_BagIsFull
msgbox SootopolisCity_Gym_1F_Text_ExplainWaterPulse, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_WATER_PULSE
return
```
### SootopolisCity_Gym_1F_EventScript_GiveWaterPulse2
```
giveitem ITEM_TM_WATER_PULSE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox SootopolisCity_Gym_1F_Text_ExplainWaterPulse, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_WATER_PULSE
release
end
```
### SootopolisCity_Gym_1F_EventScript_GoGetFortreeBadge
```
msgbox SootopolisCity_Gym_1F_Text_GoGetFortreeBadge, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Gym_1F_EventScript_JuanRematch
```
trainerbattle_rematch_double TRAINER_JUAN_1, SootopolisCity_Gym_1F_Text_JuanPreRematch, SootopolisCity_Gym_1F_Text_JuanRematchDefeat, SootopolisCity_Gym_1F_Text_JuanRematchNeedTwoMons
msgbox SootopolisCity_Gym_1F_Text_JuanPostRematch, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_1F_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_SOOTOPOLIS_GYM, SootopolisCity_Gym_1F_EventScript_GymGuidePostVictory
msgbox SootopolisCity_Gym_1F_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Gym_1F_EventScript_GymGuidePostVictory
```
msgbox SootopolisCity_Gym_1F_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Gym_1F_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE08_GET, SootopolisCity_Gym_1F_EventScript_GymStatueCertified
goto SootopolisCity_Gym_1F_EventScript_GymStatue
end
```
### SootopolisCity_Gym_1F_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE08_GET, SootopolisCity_Gym_1F_EventScript_GymStatueCertified
goto SootopolisCity_Gym_1F_EventScript_GymStatue
end
```
### SootopolisCity_Gym_1F_EventScript_GymStatueCertified
```
msgbox SootopolisCity_Gym_1F_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_Gym_1F_EventScript_GymStatue
```
msgbox SootopolisCity_Gym_1F_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```

## Texts (16)
### SootopolisCity_Gym_1F_Text_GymGuideAdvice
```
Yo! How's it going, CHAMPION-\nbound {PLAYER}?\pSOOTOPOLIS's GYM LEADER JUAN is\na master of WATER-type POKéMON.\pAnd, to get to JUAN, an icy floor\nwill hamper your progress…\pListen, I'm sorry, but that's all the\nadvice that I have for you.\pThe rest of the way, you have to\ngo for it yourself!$
```
### SootopolisCity_Gym_1F_Text_GymGuidePostVictory
```
Yow! You've beaten even JUAN, who\nwas supposedly the best in all HOENN!\pOkay! Check out your TRAINER CARD.\pIf you've gotten all the BADGES, you're\nset for the POKéMON LEAGUE challenge!$
```
### SootopolisCity_Gym_1F_Text_JuanIntro
```
Let me ask you.\nDid you know?\lAh, I should not be so coy.\pIt was I who taught WALLACE everything\nthere is to know about POKéMON.\pOnce, I had given up my position as\nthe GYM LEADER.\pIn my place, I had entrusted WALLACE\nwith the GYM.\pHowever, a compelling reason arose for\nme to make a comeback.\pAh, but enough chatter.\nLet us begin our match, shall we?\pPlease, you shall bear witness to\nour artistry.\pA grand illusion of water sculpted\nby POKéMON and myself!$
```
### SootopolisCity_Gym_1F_Text_JuanDefeat
```
Ahahaha, excellent!\nVery well, you are the winner.\pFrom you, I sense the brilliant shine\nof skill that will overcome all.\pHowever, compared with me or even\nWALLACE, you are lacking in elegance.\pPerhaps I should make you a loan\nof my outfit?\p… … … … … …\n… … … … … …\pHahaha, I merely jest!\pRather than my clothes, I shall reward\nyou with this, the RAIN BADGE!$
```
### SootopolisCity_Gym_1F_Text_ReceivedRainBadge
```
{PLAYER} received the RAIN BADGE\nfrom JUAN.$
```
### SootopolisCity_Gym_1F_Text_ExplainRainBadgeTakeThis
```
Having the RAIN BADGE shall assure you\nthe full obedience of all your POKéMON\lto your every command.\pThe RAIN BADGE also allows the use\nof the HM move WATERFALL to scale\lwalls of cascading water.\pAnd, so that you never forget the\nbattle we shared, take this…$
```
### SootopolisCity_Gym_1F_Text_ExplainWaterPulse
```
The TECHNICAL MACHINE I handed you\ncontains WATER PULSE.\pIn use, it will occasionally confuse\nthe target with ultrasonic waves.\p… … … … … …$
```
### SootopolisCity_Gym_1F_Text_RegisteredJuan
```
Registered GYM LEADER JUAN\nin the POKéNAV.$
```
### SootopolisCity_Gym_1F_Text_JuanPostBattle
```
The TRAINERS who have gathered all\nthe GYM BADGES of HOENN should make\lway to the ultimate destination.\pThe POKéMON LEAGUE.\pTravel to the easternmost reaches\nof HOENN, to the island EVER GRANDE.\pThere, you shall find the POKéMON\nLEAGUE.$
```
### SootopolisCity_Gym_1F_Text_GoGetFortreeBadge
```
There remains but one BADGE to\nobtain in HOENN.\pIf you wish to challenge the POKéMON\nLEAGUE, you must obtain the last\lBADGE from the GYM in FORTREE.$
```
### SootopolisCity_Gym_1F_Text_GymStatue
```
SOOTOPOLIS CITY POKéMON GYM$
```
### SootopolisCity_Gym_1F_Text_GymStatueCertified
```
SOOTOPOLIS CITY POKéMON GYM\pJUAN'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### SootopolisCity_Gym_1F_Text_JuanPreRematch
```
JUAN: Ah, this GYM had returned to its\nusual state of serenity…\pBut our young typhoon has returned\nto put us to the test again!\pWell, my friend, most certainly!\pI shall be delighted to dance with you\nas often as you wish!$
```
### SootopolisCity_Gym_1F_Text_JuanRematchDefeat
```
Ahahaha, you are the winner!\nYou have defeated me again!$
```
### SootopolisCity_Gym_1F_Text_JuanPostRematch
```
JUAN: If I told you to become my\napprentice, you will refuse, I am sure.\pI would like to make a gift of my coat\nto you.\pBut again, you will refuse.\nI imagine that to be so.\pAnd that, my friend, is a certain sign\nof nobility!$
```
### SootopolisCity_Gym_1F_Text_JuanRematchNeedTwoMons
```
JUAN: Ah, this GYM had returned to its\nusual state of serenity…\pBut our young typhoon has returned\nto put us to the test again!\pWell, my friend, most certainly!\nI shall be delighted to dance with you…\pAh, no, no, no.\nYou have with you but one POKéMON.\pI wish that you would return with\ntwo, perhaps more, POKéMON, please.$
```

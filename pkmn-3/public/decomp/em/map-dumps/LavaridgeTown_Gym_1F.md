# LavaridgeTown_Gym_1F

## Metadata
- **id**: `MAP_LAVARIDGE_TOWN_GYM_1F`
- **layout**: `LAYOUT_LAVARIDGE_TOWN_GYM_1F`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_LAVARIDGE_TOWN`
- **weather**: `WEATHER_FOG_HORIZONTAL`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_FLANNERY` | 13,9 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Gym_1F_EventScript_Flannery` | `0` |
| `LOCALID_COLE` | `OBJ_EVENT_GFX_MAN_5` | 3,14 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Gym_1F_EventScript_Cole` | `0` |
| `LOCALID_GERALD` | `OBJ_EVENT_GFX_MAN_3` | 2,15 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Gym_1F_EventScript_Gerald` | `0` |
| `LOCALID_AXLE` | `OBJ_EVENT_GFX_MAN_5` | 3,10 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Gym_1F_EventScript_Axle` | `0` |
| `LOCALID_DANIELLE` | `OBJ_EVENT_GFX_GIRL_3` | 5,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Gym_1F_EventScript_Danielle` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 12,16 | `MOVEMENT_TYPE_FACE_RIGHT` | `LavaridgeTown_Gym_1F_EventScript_GymGuide` | `0` |

## Warps (26)
- #0 (13,18) → `MAP_LAVARIDGE_TOWN` warp #1
- #1 (14,18) → `MAP_LAVARIDGE_TOWN` warp #1
- #2 (10,18) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #0
- #3 (8,9) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #2
- #4 (4,18) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #4
- #5 (5,14) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #3
- #6 (0,17) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #1
- #7 (5,9) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #5
- #8 (2,15) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #6
- #9 (3,14) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #7
- #10 (1,14) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #8
- #11 (0,10) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #9
- #12 (3,10) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #10
- #13 (0,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #11
- #14 (3,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #12
- #15 (5,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #13
- #16 (2,3) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #14
- #17 (5,2) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #15
- #18 (7,2) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #16
- #19 (8,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #17
- #20 (10,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #18
- #21 (4,16) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #20
- #22 (12,3) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #19
- #23 (14,6) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #21
- #24 (13,17) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #22
- #25 (12,12) → `MAP_LAVARIDGE_TOWN_GYM_B1F` warp #23

## BG events / signs (2)
- (10,15) [sign] → `LavaridgeTown_Gym_1F_EventScript_LeftGymStatue`
- (16,15) [sign] → `LavaridgeTown_Gym_1F_EventScript_RightGymStatue`

## Referenced flags (6)
- `FLAG_BADGE04_GET`
- `FLAG_DEFEATED_LAVARIDGE_GYM`
- `FLAG_ENABLE_FLANNERY_MATCH_CALL`
- `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLY`
- `FLAG_RECEIVED_TM_OVERHEAT`
- `FLAG_WHITEOUT_TO_LAVARIDGE`

## Referenced variables (9)
- `VAR_0x8008`
- `VAR_LAVARIDGE_TOWN_STATE`
- `VAR_PETALBURG_GYM_STATE`
- `VAR_RESULT`
- `VAR_TEMP_B`
- `VAR_TEMP_C`
- `VAR_TEMP_D`
- `VAR_TEMP_E`
- `VAR_TEMP_F`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (32)
### LavaridgeTown_Gym_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LavaridgeTown_Gym_1F_OnTransition
```
### LavaridgeTown_Gym_1F_OnTransition
```
call LavaridgeTown_Gym_1F_EventScript_SetTrainerTempVars
call LavaridgeTown_Gym_1F_EventScript_CheckBuryTrainers
end
```
### LavaridgeTown_Gym_1F_EventScript_SetTrainerTempVars
```
setvar VAR_TEMP_B, 0
setvar VAR_TEMP_C, 0
setvar VAR_TEMP_D, 0
setvar VAR_TEMP_E, 0
setvar VAR_TEMP_F, 0
goto_if_defeated TRAINER_COLE, LavaridgeTown_Gym_1F_EventScript_SetGeraldTempVar
setvar VAR_TEMP_B, 1
```
### LavaridgeTown_Gym_1F_EventScript_SetGeraldTempVar
```
goto_if_defeated TRAINER_GERALD, LavaridgeTown_Gym_1F_EventScript_SetAxleTempVar
setvar VAR_TEMP_C, 1
```
### LavaridgeTown_Gym_1F_EventScript_SetAxleTempVar
```
goto_if_defeated TRAINER_AXLE, LavaridgeTown_Gym_1F_EventScript_SetDanielleTempVar
setvar VAR_TEMP_D, 1
```
### LavaridgeTown_Gym_1F_EventScript_SetDanielleTempVar
```
goto_if_defeated TRAINER_DANIELLE, LavaridgeTown_Gym_1F_EventScript_EndSetTrainerTempVars
setvar VAR_TEMP_E, 1
```
### LavaridgeTown_Gym_1F_EventScript_EndSetTrainerTempVars
```
return
```
### LavaridgeTown_Gym_1F_EventScript_CheckBuryTrainers
```
goto_if_defeated TRAINER_COLE, LavaridgeTown_Gym_1F_EventScript_CheckBuryGerald
setobjectmovementtype LOCALID_COLE, MOVEMENT_TYPE_BURIED
```
### LavaridgeTown_Gym_1F_EventScript_CheckBuryGerald
```
goto_if_defeated TRAINER_GERALD, LavaridgeTown_Gym_1F_EventScript_CheckBuryAxle
setobjectmovementtype LOCALID_GERALD, MOVEMENT_TYPE_BURIED
```
### LavaridgeTown_Gym_1F_EventScript_CheckBuryAxle
```
goto_if_defeated TRAINER_AXLE, LavaridgeTown_Gym_1F_EventScript_CheckBuryDanielle
setobjectmovementtype LOCALID_AXLE, MOVEMENT_TYPE_BURIED
```
### LavaridgeTown_Gym_1F_EventScript_CheckBuryDanielle
```
goto_if_defeated TRAINER_DANIELLE, LavaridgeTown_Gym_1F_EventScript_EndCheckBuryTrainers
setobjectmovementtype LOCALID_DANIELLE, MOVEMENT_TYPE_BURIED
```
### LavaridgeTown_Gym_1F_EventScript_EndCheckBuryTrainers
```
return
```
### LavaridgeTown_Gym_1F_EventScript_Flannery
```
trainerbattle_single TRAINER_FLANNERY_1, LavaridgeTown_Gym_1F_Text_FlanneryIntro, LavaridgeTown_Gym_1F_Text_FlanneryDefeat, LavaridgeTown_Gym_1F_EventScript_FlanneryDefeated, NO_MUSIC
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, LavaridgeTown_Gym_1F_EventScript_FlanneryRematch
goto_if_unset FLAG_RECEIVED_TM_OVERHEAT, LavaridgeTown_Gym_1F_EventScript_GiveOverheat2
msgbox LavaridgeTown_Gym_1F_Text_FlanneryPostBattle, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_Gym_1F_EventScript_FlanneryDefeated
```
message LavaridgeTown_Gym_1F_Text_ReceivedHeatBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox LavaridgeTown_Gym_1F_Text_ExplainHeatBadgeTakeThis, MSGBOX_DEFAULT
setflag FLAG_WHITEOUT_TO_LAVARIDGE
setflag FLAG_DEFEATED_LAVARIDGE_GYM
setflag FLAG_BADGE04_GET
addvar VAR_PETALBURG_GYM_STATE, 1
call_if_eq VAR_PETALBURG_GYM_STATE, 6, Common_EventScript_ReadyPetalburgGymForBattle
setvar VAR_0x8008, 4
call Common_EventScript_SetGymTrainers
setflag FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLY
setvar VAR_LAVARIDGE_TOWN_STATE, 1
call LavaridgeTown_Gym_1F_EventScript_GiveOverheat
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox LavaridgeTown_Gym_1F_Text_RegisteredFlannery, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_FLANNERY_MATCH_CALL
release
end
```
### LavaridgeTown_Gym_1F_EventScript_GiveOverheat2
```
giveitem ITEM_TM_OVERHEAT
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox LavaridgeTown_Gym_1F_Text_ExplainOverheat, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_OVERHEAT
release
end
```
### LavaridgeTown_Gym_1F_EventScript_GiveOverheat
```
giveitem ITEM_TM_OVERHEAT
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_BagIsFull
msgbox LavaridgeTown_Gym_1F_Text_ExplainOverheat, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_OVERHEAT
return
```
### LavaridgeTown_Gym_1F_EventScript_FlanneryRematch
```
trainerbattle_rematch_double TRAINER_FLANNERY_1, LavaridgeTown_Gym_1F_Text_FlanneryPreRematch, LavaridgeTown_Gym_1F_Text_FlanneryRematchDefeat, LavaridgeTown_Gym_1F_Text_FlanneryRematchNeedTwoMons
msgbox LavaridgeTown_Gym_1F_Text_FlanneryPostRematch, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_1F_EventScript_Cole
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_COLE, LOCALID_COLE, LavaridgeTown_Gym_1F_Text_ColeIntro, LavaridgeTown_Gym_1F_Text_ColeDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_1F_Text_ColePostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_EventScript_CheckTrainerScript
```
call LavaridgeTown_Gym_1F_EventScript_SetTrainerTempVars
release
special ShouldTryGetTrainerScript
goto_if_eq VAR_RESULT, 1, EventScript_GotoTrainerScript
end
```
### LavaridgeTown_Gym_1F_EventScript_Axle
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_AXLE, LOCALID_AXLE, LavaridgeTown_Gym_1F_Text_AxleIntro, LavaridgeTown_Gym_1F_Text_AxleDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_1F_Text_AxlePostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_B1F_EventScript_Keegan
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_KEEGAN, LOCALID_KEEGAN, LavaridgeTown_Gym_B1F_Text_KeeganIntro, LavaridgeTown_Gym_B1F_Text_KeeganDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_B1F_Text_KeeganPostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_1F_EventScript_Danielle
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_DANIELLE, LOCALID_DANIELLE, LavaridgeTown_Gym_1F_Text_DanielleIntro, LavaridgeTown_Gym_1F_Text_DanielleDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_1F_Text_DaniellePostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_1F_EventScript_Gerald
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_GERALD, LOCALID_GERALD, LavaridgeTown_Gym_1F_Text_GeraldIntro, LavaridgeTown_Gym_1F_Text_GeraldDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_1F_Text_GeraldPostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_B1F_EventScript_Jace
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_JACE, LOCALID_JACE, LavaridgeTown_Gym_B1F_Text_JaceIntro, LavaridgeTown_Gym_B1F_Text_JaceDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_B1F_Text_JacePostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_B1F_EventScript_Jeff
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_JEFF, LOCALID_JEFF, LavaridgeTown_Gym_B1F_Text_JeffIntro, LavaridgeTown_Gym_B1F_Text_JeffDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_B1F_Text_JeffPostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_B1F_EventScript_Eli
```
trainerbattle TRAINER_BATTLE_CONTINUE_SCRIPT, TRAINER_ELI, LOCALID_ELI, LavaridgeTown_Gym_B1F_Text_EliIntro, LavaridgeTown_Gym_B1F_Text_EliDefeat, LavaridgeTown_Gym_EventScript_CheckTrainerScript
msgbox LavaridgeTown_Gym_B1F_Text_EliPostBattle, MSGBOX_AUTOCLOSE
end
```
### LavaridgeTown_Gym_1F_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_LAVARIDGE_GYM, LavaridgeTown_Gym_1F_EventScript_GymGuidePostVictory
msgbox LavaridgeTown_Gym_1F_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_Gym_1F_EventScript_GymGuidePostVictory
```
msgbox LavaridgeTown_Gym_1F_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_Gym_1F_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE04_GET, LavaridgeTown_Gym_1F_EventScript_GymStatueCertified
goto LavaridgeTown_Gym_1F_EventScript_GymStatue
end
```
### LavaridgeTown_Gym_1F_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE04_GET, LavaridgeTown_Gym_1F_EventScript_GymStatueCertified
goto LavaridgeTown_Gym_1F_EventScript_GymStatue
end
```
### LavaridgeTown_Gym_1F_EventScript_GymStatueCertified
```
msgbox LavaridgeTown_Gym_1F_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### LavaridgeTown_Gym_1F_EventScript_GymStatue
```
msgbox LavaridgeTown_Gym_1F_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```

## Texts (39)
### LavaridgeTown_Gym_1F_Text_GymGuideAdvice
```
Hey, how's it going, CHAMPION-\nbound {PLAYER}?\pLAVARIDGE's GYM LEADER FLANNERY\nuses FIRE-type POKéMON.\pHer passion for POKéMON burns stronger\nand hotter than a volcano.\pDon't get too close to her--you'll burn!\nHose her down with water and then\lgo for it!$
```
### LavaridgeTown_Gym_1F_Text_GymGuidePostVictory
```
Yow! That was a scorching-hot battle!$
```
### LavaridgeTown_Gym_1F_Text_ColeIntro
```
Owowowowow!\nYikes, it's hot!$
```
### LavaridgeTown_Gym_1F_Text_ColeDefeat
```
I'm blinded by sweat in my eyes…$
```
### LavaridgeTown_Gym_1F_Text_ColePostBattle
```
Being buried in hot sand promotes\ncirculation.\pIt's effective for healing pain in\nyour joints.$
```
### LavaridgeTown_Gym_1F_Text_AxleIntro
```
I'm trying to relieve my stress.\nDon't come along and stress me out!$
```
### LavaridgeTown_Gym_1F_Text_AxleDefeat
```
I hope FLANNERY flames you good!$
```
### LavaridgeTown_Gym_1F_Text_AxlePostBattle
```
Haaah… Whew…\pIf you spend too much time buried in\nhot sand, it tuckers you out…$
```
### LavaridgeTown_Gym_B1F_Text_KeeganIntro
```
You must be getting tired by now.\nYou'd like to rest in the hot sand,\lwouldn't you?\pBut you should know that maintaining\nyour willpower is an important ability\lfor all TRAINERS.$
```
### LavaridgeTown_Gym_B1F_Text_KeeganDefeat
```
Play with fire, and be burned…$
```
### LavaridgeTown_Gym_B1F_Text_KeeganPostBattle
```
Your skill is real…\nBut our LEADER FLANNERY is strong.\pIf you don't watch yourself, you'll be\nburned seriously.$
```
### LavaridgeTown_Gym_1F_Text_GeraldIntro
```
Can your POKéMON withstand\n392-degree heat?$
```
### LavaridgeTown_Gym_1F_Text_GeraldDefeat
```
It didn't burn hotly enough…$
```
### LavaridgeTown_Gym_1F_Text_GeraldPostBattle
```
The temperature of magma is\n392 degrees.\pYour POKéMON beat me, so they should\neasily survive in magma.$
```
### LavaridgeTown_Gym_1F_Text_DanielleIntro
```
Um…\nOkay, I'll battle with you.$
```
### LavaridgeTown_Gym_1F_Text_DanielleDefeat
```
Oh, but you're too strong.$
```
### LavaridgeTown_Gym_1F_Text_DaniellePostBattle
```
I'm going to be a pretty and strong\nTRAINER just like FLANNERY.$
```
### LavaridgeTown_Gym_B1F_Text_JaceIntro
```
Come on, get with it!\nLet's go before my feelings cool!$
```
### LavaridgeTown_Gym_B1F_Text_JaceDefeat
```
It's so hot, and yet my heart is\nclutched by ice…$
```
### LavaridgeTown_Gym_B1F_Text_JacePostBattle
```
The way the battling spirit burns\nwithin you, you may stand a chance\lagainst our LEADER.$
```
### LavaridgeTown_Gym_B1F_Text_JeffIntro
```
See how the flames blaze wildly?\nThey flare in anticipation of my win!$
```
### LavaridgeTown_Gym_B1F_Text_JeffDefeat
```
Something didn't go right.$
```
### LavaridgeTown_Gym_B1F_Text_JeffPostBattle
```
Well, so what? I say so what?\nI can walk on hot coals barefoot!\p…Don't even think about trying it!$
```
### LavaridgeTown_Gym_B1F_Text_EliIntro
```
As much as I love mountains,\nI especially love volcanoes.$
```
### LavaridgeTown_Gym_B1F_Text_EliDefeat
```
Well, it seems to me I lost without\never being in control.$
```
### LavaridgeTown_Gym_B1F_Text_EliPostBattle
```
I stay here because I became a fan\nof FLANNERY's power.\pHehehehe.$
```
### LavaridgeTown_Gym_1F_Text_FlanneryIntro
```
Welcome… No, wait.\pPuny TRAINER, how good to see you've\nmade it here!\pI have been entrusted with the…\nNo, wait.\pI am FLANNERY, and I'm the GYM\nLEADER here!\pUh…\nDare not underestimate me, though\lI have been LEADER only a short time!\pWith skills inherited from my grand-\nfather, I shall, uh…demonstrate the\lhot moves we have honed on this land!$
```
### LavaridgeTown_Gym_1F_Text_FlanneryDefeat
```
Oh…\nI guess I was trying too hard…\pI… I've only recently become\na GYM LEADER.\pI tried too hard to be someone\nI'm not.\pI have to do things my natural way. If\nI don't, my POKéMON will be confused.\pThanks for teaching me that.\nFor that, you deserve this.$
```
### LavaridgeTown_Gym_1F_Text_ReceivedHeatBadge
```
{PLAYER} received the HEAT BADGE\nfrom FLANNERY.$
```
### LavaridgeTown_Gym_1F_Text_ExplainHeatBadgeTakeThis
```
If you have a HEAT BADGE, all POKéMON\nup to Level 50, even those you get in\ltrades from other people, will obey\lyou completely.\pAnd, it lets POKéMON use the HM move\nSTRENGTH outside of battle.\pThis is a token of my appreciation.\nDon't be shy about taking it!$
```
### LavaridgeTown_Gym_1F_Text_ExplainOverheat
```
That TM50 contains OVERHEAT.\pThat move inflicts serious damage on\nthe opponent.\pBut it also sharply cuts the SP. ATK\nof the POKéMON using it. It might not\lbe suitable for longer battles.$
```
### LavaridgeTown_Gym_1F_Text_RegisteredFlannery
```
Registered GYM LEADER FLANNERY\nin the POKéNAV.$
```
### LavaridgeTown_Gym_1F_Text_FlanneryPostBattle
```
Your power reminds me of someone…\pOh! I know! You battle like NORMAN,\nthe GYM LEADER of PETALBURG.$
```
### LavaridgeTown_Gym_1F_Text_GymStatue
```
LAVARIDGE TOWN POKéMON GYM$
```
### LavaridgeTown_Gym_1F_Text_GymStatueCertified
```
LAVARIDGE TOWN POKéMON GYM\pFLANNERY'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### LavaridgeTown_Gym_1F_Text_FlanneryPreRematch
```
FLANNERY: Losing a battle isn't going\nto deflate me.\pI love POKéMON.\nI love to battle.\lAnd… I love this GYM!\pLet's exchange superhot moves\nin another battle!$
```
### LavaridgeTown_Gym_1F_Text_FlanneryRematchDefeat
```
Whew!\nOn the verge of eruption!$
```
### LavaridgeTown_Gym_1F_Text_FlanneryPostRematch
```
FLANNERY: I lost the match,\nbut I'm completely satisfied.\pIt's not often I get to enjoy a battle\nthis heated.\pLet's have another one like this\nagain sometime!$
```
### LavaridgeTown_Gym_1F_Text_FlanneryRematchNeedTwoMons
```
FLANNERY: Losing a battle isn't going\nto deflate me.\pI love POKéMON.\nI love to battle.\lAnd… I love this GYM!\pLet's exchange superhot moves\nin another battle!\pOh, wait. Do you only have one POKéMON\nthat can battle?\pI hate to say this, but when you come\nsee me, bring at least two POKéMON.$
```

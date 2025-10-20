# FortreeCity_Gym

## Metadata
- **id**: `MAP_FORTREE_CITY_GYM`
- **layout**: `LAYOUT_FORTREE_CITY_GYM`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_FORTREE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WINONA` | 15,2 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_Gym_EventScript_Winona` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 4,14 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_Gym_EventScript_Jared` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 10,10 | `MOVEMENT_TYPE_FACE_LEFT` | `FortreeCity_Gym_EventScript_Flint` | `0` |
| `` | `OBJ_EVENT_GFX_PICNICKER` | 5,17 | `MOVEMENT_TYPE_FACE_LEFT` | `FortreeCity_Gym_EventScript_Ashley` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 9,8 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_Gym_EventScript_Edwardo` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 15,21 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_Gym_EventScript_GymGuide` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 4,23 | `MOVEMENT_TYPE_FACE_RIGHT` | `FortreeCity_Gym_EventScript_Humberto` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 1,10 | `MOVEMENT_TYPE_FACE_UP` | `FortreeCity_Gym_EventScript_Darius` | `0` |

## Warps (2)
- #0 (15,24) → `MAP_FORTREE_CITY` warp #2
- #1 (16,24) → `MAP_FORTREE_CITY` warp #2

## BG events / signs (2)
- (14,21) [sign] → `FortreeCity_Gym_EventScript_LeftGymStatue`
- (17,21) [sign] → `FortreeCity_Gym_EventScript_RightGymStatue`

## Referenced flags (5)
- `FLAG_BADGE06_GET`
- `FLAG_DEFEATED_FORTREE_GYM`
- `FLAG_ENABLE_WINONA_MATCH_CALL`
- `FLAG_RECEIVED_TM_AERIAL_ACE`
- `FLAG_SCOTT_CALL_FORTREE_GYM`

## Referenced variables (4)
- `VAR_0x8008`
- `VAR_RESULT`
- `VAR_SCOTT_FORTREE_CALL_STEP_COUNTER`
- `VAR_TEMP_0`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (21)
### FortreeCity_Gym_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, FortreeCity_Gym_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, FortreeCity_Gym_OnWarp
```
### FortreeCity_Gym_OnTransition
```
special RotatingGate_InitPuzzle
end
```
### FortreeCity_Gym_OnWarp
```
map_script_2 VAR_TEMP_0, VAR_TEMP_0, FortreeCity_Gym_EventScript_InitRotatingGates
```
### FortreeCity_Gym_EventScript_InitRotatingGates
```
special RotatingGate_InitPuzzleAndGraphics
end
```
### FortreeCity_Gym_EventScript_Winona
```
trainerbattle_single TRAINER_WINONA_1, FortreeCity_Gym_Text_WinonaIntro, FortreeCity_Gym_Text_WinonaDefeat, FortreeCity_Gym_EventScript_WinonaDefeated, NO_MUSIC
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, FortreeCity_Gym_EventScript_WinonaRematch
goto_if_unset FLAG_RECEIVED_TM_AERIAL_ACE, FortreeCity_Gym_EventScript_GiveAerialAce2
msgbox FortreeCity_Gym_Text_WinonaPostBattle, MSGBOX_DEFAULT
release
end
```
### FortreeCity_Gym_EventScript_WinonaDefeated
```
message FortreeCity_Gym_Text_ReceivedFeatherBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox FortreeCity_Gym_Text_ExplainFeatherBadgeTakeThis, MSGBOX_DEFAULT
setflag FLAG_DEFEATED_FORTREE_GYM
setflag FLAG_BADGE06_GET
setvar VAR_0x8008, 6
call Common_EventScript_SetGymTrainers
call FortreeCity_Gym_EventScript_GiveAerialAce
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox FortreeCity_Gym_Text_RegisteredWinona, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_WINONA_MATCH_CALL
setvar VAR_SCOTT_FORTREE_CALL_STEP_COUNTER, 0
setflag FLAG_SCOTT_CALL_FORTREE_GYM
release
end
```
### FortreeCity_Gym_EventScript_GiveAerialAce2
```
giveitem ITEM_TM_AERIAL_ACE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
msgbox FortreeCity_Gym_Text_ExplainAerialAce, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_AERIAL_ACE
release
end
```
### FortreeCity_Gym_EventScript_GiveAerialAce
```
giveitem ITEM_TM_AERIAL_ACE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_BagIsFull
msgbox FortreeCity_Gym_Text_ExplainAerialAce, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_TM_AERIAL_ACE
return
```
### FortreeCity_Gym_EventScript_WinonaRematch
```
trainerbattle_rematch_double TRAINER_WINONA_1, FortreeCity_Gym_Text_WinonaPreRematch, FortreeCity_Gym_Text_WinonaRematchDefeat, FortreeCity_Gym_Text_WinonaRematchNeedTwoMons
msgbox FortreeCity_Gym_Text_WinonaPostRematch, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Jared
```
trainerbattle_single TRAINER_JARED, FortreeCity_Gym_Text_JaredIntro, FortreeCity_Gym_Text_JaredDefeat
msgbox FortreeCity_Gym_Text_JaredPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Edwardo
```
trainerbattle_single TRAINER_EDWARDO, FortreeCity_Gym_Text_EdwardoIntro, FortreeCity_Gym_Text_EdwardoDefeat
msgbox FortreeCity_Gym_Text_EdwardoPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Flint
```
trainerbattle_single TRAINER_FLINT, FortreeCity_Gym_Text_FlintIntro, FortreeCity_Gym_Text_FlintDefeat
msgbox FortreeCity_Gym_Text_FlintPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Ashley
```
trainerbattle_single TRAINER_ASHLEY, FortreeCity_Gym_Text_AshleyIntro, FortreeCity_Gym_Text_AshleyDefeat
msgbox FortreeCity_Gym_Text_AshleyPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Humberto
```
trainerbattle_single TRAINER_HUMBERTO, FortreeCity_Gym_Text_HumbertoIntro, FortreeCity_Gym_Text_HumbertoDefeat
msgbox FortreeCity_Gym_Text_HumbertoPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_Darius
```
trainerbattle_single TRAINER_DARIUS, FortreeCity_Gym_Text_DariusIntro, FortreeCity_Gym_Text_DariusDefeat
msgbox FortreeCity_Gym_Text_DariusPostBattle, MSGBOX_AUTOCLOSE
end
```
### FortreeCity_Gym_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_FORTREE_GYM, FortreeCity_Gym_EventScript_GymGuidePostVictory
msgbox FortreeCity_Gym_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### FortreeCity_Gym_EventScript_GymGuidePostVictory
```
msgbox FortreeCity_Gym_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### FortreeCity_Gym_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE06_GET, FortreeCity_Gym_EventScript_GymStatueCertified
goto FortreeCity_Gym_EventScript_GymStatue
end
```
### FortreeCity_Gym_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE06_GET, FortreeCity_Gym_EventScript_GymStatueCertified
goto FortreeCity_Gym_EventScript_GymStatue
end
```
### FortreeCity_Gym_EventScript_GymStatueCertified
```
msgbox FortreeCity_Gym_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### FortreeCity_Gym_EventScript_GymStatue
```
msgbox FortreeCity_Gym_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```

## Texts (33)
### FortreeCity_Gym_Text_GymGuideAdvice
```
Yo, how's it going, CHAMPION-\nbound {PLAYER}?\pFORTREE GYM LEADER WINONA is\na master of FLYING-type POKéMON.\pShe's waiting at the back of this GYM,\nbehind the rotating doors.\pShe's waiting for new challengers\nwho are trying to take wing!\pOkay, go for it!$
```
### FortreeCity_Gym_Text_GymGuidePostVictory
```
You did it!\nYou've achieved liftoff!$
```
### FortreeCity_Gym_Text_JaredIntro
```
Behold the elegant battle style of\nBIRD POKéMON!$
```
### FortreeCity_Gym_Text_JaredDefeat
```
You…\nYou're strong…$
```
### FortreeCity_Gym_Text_JaredPostBattle
```
A TRAINER has to be smart to keep\nup with unexpected turns of events.\pDo you have the smarts to get to\nour LEADER?$
```
### FortreeCity_Gym_Text_EdwardoIntro
```
The lovers of BIRD POKéMON aspire\nto join this GYM.\pAs a member of the FORTREE GYM,\nI'm not allowed to lose!$
```
### FortreeCity_Gym_Text_EdwardoDefeat
```
It was too much of a load for me\nto bear…$
```
### FortreeCity_Gym_Text_EdwardoPostBattle
```
The world is huge, and there are\ncountless tough TRAINERS.\pI'm going to keep training and make\nmyself even stronger.$
```
### FortreeCity_Gym_Text_FlintIntro
```
There's no need for WINONA, our GYM\nLEADER, to deal with you!\pI'm plenty good enough for you!$
```
### FortreeCity_Gym_Text_FlintDefeat
```
WINONA, I…\nI lost!$
```
### FortreeCity_Gym_Text_FlintPostBattle
```
WINONA is cute and she's strong.\nShe's the ultimate LEADER!\pBlush…$
```
### FortreeCity_Gym_Text_AshleyIntro
```
WINONA taught me personally!\nYou can't beat me easily!$
```
### FortreeCity_Gym_Text_AshleyDefeat
```
I was beaten…$
```
### FortreeCity_Gym_Text_AshleyPostBattle
```
Thanks to WINONA, the people of\nFORTREE can live without fear.$
```
### FortreeCity_Gym_Text_HumbertoIntro
```
When WINONA takes to battle, her face\nshines with beautiful determination…\pI'm not letting you witness that\nlovely sight!$
```
### FortreeCity_Gym_Text_HumbertoDefeat
```
Urk!\nI couldn't stop you.$
```
### FortreeCity_Gym_Text_HumbertoPostBattle
```
You'd better watch it!\nDon't get distracted staring at WINONA\lor you'll go crashing down in a heap!$
```
### FortreeCity_Gym_Text_DariusIntro
```
You'd better know that there are all\nsorts of FLYING-type POKéMON.\pYou do know that, right?$
```
### FortreeCity_Gym_Text_DariusDefeat
```
You seem to know your stuff!$
```
### FortreeCity_Gym_Text_DariusPostBattle
```
Sure, you beat me all right.\nBut you'd better watch it! Our LEADER\lWINONA's POKéMON are all business.$
```
### FortreeCity_Gym_Text_WinonaIntro
```
I am WINONA. I am the LEADER of\nthe FORTREE POKéMON GYM.\pI have become one with BIRD POKéMON\nand have soared the skies…\pHowever grueling the battle, we have\ntriumphed with grace…\pWitness the elegant choreography\nof BIRD POKéMON and I!$
```
### FortreeCity_Gym_Text_WinonaDefeat
```
Never before have I seen a TRAINER\ncommand POKéMON with more grace\lthan I…\pIn recognition of your prowess,\nI present to you this GYM BADGE.$
```
### FortreeCity_Gym_Text_ReceivedFeatherBadge
```
{PLAYER} received the FEATHER BADGE\nfrom WINONA.$
```
### FortreeCity_Gym_Text_ExplainFeatherBadgeTakeThis
```
With the FEATHER BADGE, all POKéMON up\nto LV 70, even those received through\ltrades, will obey your every command.\pYou will also be able to use\nthe HM move FLY outside of battle.\pAnd this…\nThis is a gift from me.$
```
### FortreeCity_Gym_Text_ExplainAerialAce
```
TM40 contains AERIAL ACE.\pIts speed…\nNo POKéMON should be able to avoid it.\p… … … … … …$
```
### FortreeCity_Gym_Text_RegisteredWinona
```
Registered GYM LEADER WINONA\nin the POKéNAV.$
```
### FortreeCity_Gym_Text_WinonaPostBattle
```
Though I fell to you, I will remain\ndevoted to BIRD POKéMON.$
```
### FortreeCity_Gym_Text_GymStatue
```
FORTREE CITY POKéMON GYM$
```
### FortreeCity_Gym_Text_GymStatueCertified
```
FORTREE CITY POKéMON GYM\pWINONA'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### FortreeCity_Gym_Text_WinonaPreRematch
```
WINONA: We humans can never escape\ngravity's pull on the ground.\pBut by striving for excellence,\nwe have the power to soar!\pYou have scaled the pinnacle as\nthe reigning CHAMPION.\pPlease, allow me to see your power\nat full flight!$
```
### FortreeCity_Gym_Text_WinonaRematchDefeat
```
I failed to reach your height again…$
```
### FortreeCity_Gym_Text_WinonaPostRematch
```
WINONA: Even though I have lost,\nthe wings of my heart remain unbroken.\pI can rise and soar again and\nyet again.\pI am convinced of it!$
```
### FortreeCity_Gym_Text_WinonaRematchNeedTwoMons
```
WINONA: We humans can never escape\ngravity's pull on the ground.\pBut by striving for excellence,\nwe have the power to soar!\pYou have scaled the pinnacle as\nthe reigning CHAMPION.\pPlease, allow me to see your power\nat full flight!\pOh, no… Do you have but one\nPOKéMON with you?\pPlease return with two POKéMON\nat the very least.$
```

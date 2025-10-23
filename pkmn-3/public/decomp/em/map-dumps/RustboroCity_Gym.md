# RustboroCity_Gym

## Metadata
- **id**: `MAP_RUSTBORO_CITY_GYM`
- **layout**: `LAYOUT_RUSTBORO_CITY_GYM`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_ROXANNE` | 5,2 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_Gym_EventScript_Roxanne` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 5,13 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_Gym_EventScript_Josh` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 3,9 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_Gym_EventScript_Tommy` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 3,18 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_Gym_EventScript_GymGuide` | `0` |
| `` | `OBJ_EVENT_GFX_HIKER` | 1,6 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_Gym_EventScript_Marc` | `0` |

## Warps (2)
- #0 (5,19) → `MAP_RUSTBORO_CITY` warp #0
- #1 (6,19) → `MAP_RUSTBORO_CITY` warp #0

## BG events / signs (2)
- (2,18) [sign] → `RustboroCity_Gym_EventScript_LeftGymStatue`
- (8,18) [sign] → `RustboroCity_Gym_EventScript_RightGymStatue`

## Referenced flags (5)
- `FLAG_BADGE01_GET`
- `FLAG_DEFEATED_RUSTBORO_GYM`
- `FLAG_ENABLE_ROXANNE_FIRST_CALL`
- `FLAG_ENABLE_ROXANNE_MATCH_CALL`
- `FLAG_RECEIVED_TM_ROCK_TOMB`

## Referenced variables (4)
- `VAR_0x8008`
- `VAR_PETALBURG_GYM_STATE`
- `VAR_RESULT`
- `VAR_RUSTBORO_CITY_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`
### data/scripts/set_gym_trainers.inc
- `Common_EventScript_SetGymTrainers`

## Scripts (14)
### RustboroCity_Gym_EventScript_Roxanne
```
trainerbattle_single TRAINER_ROXANNE_1, RustboroCity_Gym_Text_RoxanneIntro, RustboroCity_Gym_Text_RoxanneDefeat, RustboroCity_Gym_EventScript_RoxanneDefeated, NO_MUSIC
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, RustboroCity_Gym_EventScript_RoxanneRematch
goto_if_unset FLAG_RECEIVED_TM_ROCK_TOMB, RustboroCity_Gym_EventScript_GiveRockTomb
msgbox RustboroCity_Gym_Text_RoxannePostBattle, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Gym_EventScript_RoxanneDefeated
```
message RustboroCity_Gym_Text_ReceivedStoneBadge
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
msgbox RustboroCity_Gym_Text_StoneBadgeInfoTakeThis, MSGBOX_DEFAULT
setflag FLAG_DEFEATED_RUSTBORO_GYM
setflag FLAG_BADGE01_GET
setvar VAR_RUSTBORO_CITY_STATE, 1
addvar VAR_PETALBURG_GYM_STATE, 1
setvar VAR_0x8008, 1
call Common_EventScript_SetGymTrainers
call_if_eq VAR_PETALBURG_GYM_STATE, 6, Common_EventScript_ReadyPetalburgGymForBattle
goto RustboroCity_Gym_EventScript_GiveRockTomb
end
```
### RustboroCity_Gym_EventScript_GiveRockTomb
```
giveitem ITEM_TM_ROCK_TOMB
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_TM_ROCK_TOMB
msgbox RustboroCity_Gym_Text_ExplainRockTomb, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Gym_EventScript_RoxanneRematch
```
trainerbattle_rematch_double TRAINER_ROXANNE_1, RustboroCity_Gym_Text_RoxannePreRematch, RustboroCity_Gym_Text_RoxanneRematchDefeat, RustboroCity_Gym_Text_RoxanneRematchNeedTwoMons
msgbox RustboroCity_Gym_Text_RoxannePostRematch, MSGBOX_AUTOCLOSE
end
```
### RustboroCity_Gym_EventScript_Josh
```
trainerbattle_single TRAINER_JOSH, RustboroCity_Gym_Text_JoshIntro, RustboroCity_Gym_Text_JoshDefeat
msgbox RustboroCity_Gym_Text_JoshPostBattle, MSGBOX_AUTOCLOSE
end
```
### RustboroCity_Gym_EventScript_Tommy
```
trainerbattle_single TRAINER_TOMMY, RustboroCity_Gym_Text_TommyIntro, RustboroCity_Gym_Text_TommyDefeat
msgbox RustboroCity_Gym_Text_TommyPostBattle, MSGBOX_AUTOCLOSE
end
```
### RustboroCity_Gym_EventScript_Marc
```
trainerbattle_single TRAINER_MARC, RustboroCity_Gym_Text_MarcIntro, RustboroCity_Gym_Text_MarcDefeat
msgbox RustboroCity_Gym_Text_MarcPostBattle, MSGBOX_AUTOCLOSE
end
```
### RustboroCity_Gym_EventScript_GymGuide
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_RUSTBORO_GYM, RustboroCity_Gym_EventScript_GymGuidePostVictory
msgbox RustboroCity_Gym_Text_GymGuideAdvice, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Gym_EventScript_GymGuidePostVictory
```
msgbox RustboroCity_Gym_Text_GymGuidePostVictory, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Gym_EventScript_LeftGymStatue
```
lockall
goto_if_set FLAG_BADGE01_GET, RustboroCity_Gym_EventScript_GymStatueCertified
goto RustboroCity_Gym_EventScript_GymStatue
end
```
### RustboroCity_Gym_EventScript_RightGymStatue
```
lockall
goto_if_set FLAG_BADGE01_GET, RustboroCity_Gym_EventScript_GymStatueCertified
goto RustboroCity_Gym_EventScript_GymStatue
end
```
### RustboroCity_Gym_EventScript_GymStatueCertified
```
msgbox RustboroCity_Gym_Text_GymStatueCertified, MSGBOX_DEFAULT
releaseall
end
```
### RustboroCity_Gym_EventScript_GymStatue
```
msgbox RustboroCity_Gym_Text_GymStatue, MSGBOX_DEFAULT
releaseall
end
```
### RustboroCity_Gym_EventScript_RegisterRoxanne
```
lockall
pokenavcall RustboroCity_Gym_Text_RoxanneRegisterCall
waitmessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox RustboroCity_Gym_Text_RegisteredRoxanne, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_ROXANNE_MATCH_CALL
clearflag FLAG_ENABLE_ROXANNE_FIRST_CALL
releaseall
end
```

## Texts (25)
### RustboroCity_Gym_Text_GymGuideAdvice
```
Yo, how's it going?\pListen, my friend!\nWould you like to become the CHAMPION?\pI'm no TRAINER, not me, but I can\nsure give you winning advice.\pThat's settled, then! We'll aim for the\nPOKéMON CHAMPIONSHIP together!\pIt's your job as a TRAINER to collect\nGYM BADGES, am I right?\pBut GYM LEADERS aren't pushovers!\pAnd that's where I come in!\nI'm here to provide expert advice!\pROXANNE, the GYM LEADER, is a user\nof ROCK-type POKéMON.\pThe ROCK type is very durable, but\nit can't stand WATER-type and\lGRASS-type moves.\pCome see me afterwards, if you beat\nthe GYM LEADER.\pWell, go for it!$
```
### RustboroCity_Gym_Text_GymGuidePostVictory
```
Whoa! What a breathtaking victory!\nMy cheering must've worked!\pGreat!\nCheck your TRAINER CARD.\pThe STONE BADGE you got should be\nproperly recorded on it.\pIn other words…\pYou've climbed the first step on\nthe stairs to the CHAMPIONSHIP!\pThat's got to feel awesome!$
```
### RustboroCity_Gym_Text_JoshIntro
```
Don't take us GYM TRAINERS lightly!\nI'll show you why we're better!$
```
### RustboroCity_Gym_Text_JoshDefeat
```
You were too good for me…$
```
### RustboroCity_Gym_Text_JoshPostBattle
```
You haven't seen anything of the ROCK\ntype's terrifying power!$
```
### RustboroCity_Gym_Text_TommyIntro
```
If you can't beat me, you won't stand\na chance against ROXANNE!$
```
### RustboroCity_Gym_Text_TommyDefeat
```
Wow! You've got some potential!$
```
### RustboroCity_Gym_Text_TommyPostBattle
```
ROXANNE is stronger than me by\nseveral times.\pYou'd better be on your guard!$
```
### RustboroCity_Gym_Text_MarcIntro
```
We might be in the middle of town,\nbut so what?\pMy ROCK POKéMON need room to\nrampage!$
```
### RustboroCity_Gym_Text_MarcDefeat
```
Oh, man oh man!\nOur challenger is one feisty customer!$
```
### RustboroCity_Gym_Text_MarcPostBattle
```
I have to hand it to our LEADER.\pIt took smarts and sense for her to\npick the ROCK type at her young age.$
```
### RustboroCity_Gym_Text_RoxanneIntro
```
Hello, I am ROXANNE, the RUSTBORO\nPOKéMON GYM LEADER.\pI became a GYM LEADER so that I might\napply what I learned at the POKéMON\lTRAINER'S SCHOOL in battle.\pWould you kindly demonstrate how you\nbattle, and with which POKéMON?$
```
### RustboroCity_Gym_Text_RoxanneDefeat
```
So…\nI lost…\pIt seems that I still have much more\nto learn…\pI understand.\pThe POKéMON LEAGUE's rules state\nthat TRAINERS are to be given this\lif they defeat a GYM LEADER.\pPlease accept the official POKéMON\nLEAGUE STONE BADGE.$
```
### RustboroCity_Gym_Text_ReceivedStoneBadge
```
{PLAYER} received the STONE BADGE\nfrom ROXANNE.$
```
### RustboroCity_Gym_Text_StoneBadgeInfoTakeThis
```
The STONE BADGE heightens the ATTACK\npower of your POKéMON.\pIt also enables them to use the HM move\nCUT outside of battle.\pPlease take this with you, too.$
```
### RustboroCity_Gym_Text_ExplainRockTomb
```
That TECHNICAL MACHINE, TM39,\ncontains ROCK TOMB.\pIt not only inflicts damage by dropping\nrocks, it also lowers SPEED.\pIf you use a TM, it instantly teaches\nthe move to a POKéMON.\pRemember, a TM can be used only once,\nso think before you use it.$
```
### RustboroCity_Gym_Text_RoxannePostBattle
```
Since you are so strong, you should\nchallenge other GYM LEADERS.\pBy battling many TRAINERS, you should\nlearn many things.$
```
### RustboroCity_Gym_Text_GymStatue
```
RUSTBORO CITY POKéMON GYM$
```
### RustboroCity_Gym_Text_GymStatueCertified
```
RUSTBORO CITY POKéMON GYM\pROXANNE'S CERTIFIED TRAINERS:\n{PLAYER}$
```
### RustboroCity_Gym_Text_RoxanneRegisterCall
```
… … … … … …\n… … … … … Beep!\pROXANNE: Oh, hello, {PLAYER}?\nThis is ROXANNE of RUSTBORO CITY.\pI heard from BRAWLY that you're\nmoving up through the ranks of\lTRAINERS at an incredible clip.\pWell, I'd rather not think that\nI can't beat you.\pI promise, I will shape up my GYM\nso that you may challenge us again.\pI hope you'll be looking forward to\nthat occasion as much as me!\p… … … … … …\n… … … … … Click!$
```
### RustboroCity_Gym_Text_RegisteredRoxanne
```
Registered GYM LEADER ROXANNE\nin the POKéNAV.$
```
### RustboroCity_Gym_Text_RoxannePreRematch
```
ROXANNE: I'm so glad to see you again.\nI'm ROXANNE, the GYM LEADER here.\pI'm sure we've both experienced many\nbattles since we last met.\pI would like to see how much better\nwe've become. Let us battle!$
```
### RustboroCity_Gym_Text_RoxanneRematchDefeat
```
Grr…\nAgain, I have lost…$
```
### RustboroCity_Gym_Text_RoxannePostRematch
```
ROXANNE: I still have much to learn\nwhen it comes to battling POKéMON.\pThat awareness makes me love battling\nall that much more!$
```
### RustboroCity_Gym_Text_RoxanneRematchNeedTwoMons
```
ROXANNE: I'm so glad to see you again.\nI'm ROXANNE, the GYM LEADER here.\pI'm sure we've both experienced many\nbattles since we last met.\pI would like to see how much better\nwe've become…\pOh, no…\nYou only have one POKéMON with you?\pPlease return with at least one more\nPOKéMON.$
```

# EverGrandeCity_ChampionsRoom

## Metadata
- **id**: `MAP_EVER_GRANDE_CITY_CHAMPIONS_ROOM`
- **layout**: `LAYOUT_EVER_GRANDE_CITY_CHAMPIONS_ROOM`
- **music**: `MUS_VICTORY_ROAD`
- **region_map_section**: `MAPSEC_EVER_GRANDE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_CHAMPIONS_ROOM_WALLACE` | `OBJ_EVENT_GFX_WALLACE` | 6,5 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_CHAMPIONS_ROOM_RIVAL` | `OBJ_EVENT_GFX_VAR_0` | 6,12 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_CHAMPIONS_ROOM_RIVAL` |
| `LOCALID_CHAMPIONS_ROOM_BIRCH` | `OBJ_EVENT_GFX_PROF_BIRCH` | 6,12 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_CHAMPIONS_ROOM_BIRCH` |

## Warps (2)
- #0 (6,12) → `MAP_EVER_GRANDE_CITY_HALL4` warp #1
- #1 (6,2) → `MAP_EVER_GRANDE_CITY_HALL_OF_FAME` warp #0

## Referenced flags (1)
- `FLAG_HIDE_PETALBURG_GYM_GREETER`

## Referenced variables (2)
- `VAR_RESULT`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### data/scripts/prof_birch.inc
- `ProfBirch_EventScript_RatePokedex`
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`

## Scripts (26)
### EverGrandeCity_ChampionsRoom_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, EverGrandeCity_ChampionsRoom_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, EverGrandeCity_ChampionsRoom_OnWarp
map_script MAP_SCRIPT_ON_FRAME_TABLE, EverGrandeCity_ChampionsRoom_OnFrame
```
### EverGrandeCity_ChampionsRoom_OnTransition
```
call Common_EventScript_SetupRivalGfxId
end
```
### EverGrandeCity_ChampionsRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, EverGrandeCity_ChampionsRoom_EventScript_PlayerTurnNorth
```
### EverGrandeCity_ChampionsRoom_EventScript_PlayerTurnNorth
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### EverGrandeCity_ChampionsRoom_OnFrame
```
map_script_2 VAR_TEMP_1, 0, EverGrandeCity_ChampionsRoom_EventScript_EnterRoom
```
### EverGrandeCity_ChampionsRoom_EventScript_EnterRoom
```
lockall
applymovement LOCALID_PLAYER, Common_Movement_WalkUp4
waitmovement 0
delay 40
applymovement LOCALID_PLAYER, EverGrandeCity_ChampionsRoom_Movement_PlayerApproachWallace
waitmovement 0
setvar VAR_TEMP_1, 1
goto EverGrandeCity_ChampionsRoom_EventScript_Wallace
releaseall
end
```
### EverGrandeCity_ChampionsRoom_Movement_PlayerApproachWallace
```
walk_up
walk_up
step_end
```
### EverGrandeCity_ChampionsRoom_EventScript_Wallace
```
playbgm MUS_ENCOUNTER_CHAMPION, FALSE
msgbox EverGrandeCity_ChampionsRoom_Text_IntroSpeech, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_WALLACE, EverGrandeCity_ChampionsRoom_Text_Defeat
goto EverGrandeCity_ChampionsRoom_EventScript_Defeated
end
```
### EverGrandeCity_ChampionsRoom_EventScript_Defeated
```
playse SE_DOOR
setmetatile 6, 1, METATILE_EliteFour_OpenDoorChampion_Frame, FALSE
setmetatile 6, 2, METATILE_EliteFour_OpenDoorChampion_Opening, FALSE
special DrawWholeMapView
msgbox EverGrandeCity_ChampionsRoom_Text_PostBattleSpeech, MSGBOX_DEFAULT
closemessage
playse SE_DOOR
checkplayergender
call_if_eq VAR_RESULT, MALE, EverGrandeCity_ChampionsRoom_EventScript_PlayMayMusic
call_if_eq VAR_RESULT, FEMALE, EverGrandeCity_ChampionsRoom_EventScript_PlayBrendanMusic
addobject LOCALID_CHAMPIONS_ROOM_RIVAL
call EverGrandeCity_ChampionsRoom_EventScript_RivalApproachPlayer
checkplayergender
goto_if_eq VAR_RESULT, MALE, EverGrandeCity_ChampionsRoom_EventScript_MayAdvice
goto_if_eq VAR_RESULT, FEMALE, EverGrandeCity_ChampionsRoom_EventScript_BrendanAdvice
end
```
### EverGrandeCity_ChampionsRoom_EventScript_PlayMayMusic
```
playbgm MUS_ENCOUNTER_MAY, FALSE
return
```
### EverGrandeCity_ChampionsRoom_EventScript_PlayBrendanMusic
```
playbgm MUS_ENCOUNTER_BRENDAN, FALSE
return
```
### EverGrandeCity_ChampionsRoom_EventScript_MayAdvice
```
msgbox EverGrandeCity_ChampionsRoom_Text_MayAdvice, MSGBOX_DEFAULT
delay 40
playse SE_PIN
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, Common_Movement_Delay48
waitmovement 0
call EverGrandeCity_ChampionsRoom_EventScript_RivalLookBackAndForth
msgbox EverGrandeCity_ChampionsRoom_Text_MayItsAlreadyOver, MSGBOX_DEFAULT
goto EverGrandeCity_ChampionsRoom_EventScript_BirchArrivesExitForHoF
end
```
### EverGrandeCity_ChampionsRoom_EventScript_BrendanAdvice
```
msgbox EverGrandeCity_ChampionsRoom_Text_BrendanAdvice, MSGBOX_DEFAULT
delay 40
playse SE_PIN
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, Common_Movement_Delay48
waitmovement 0
call EverGrandeCity_ChampionsRoom_EventScript_RivalLookBackAndForth
msgbox EverGrandeCity_ChampionsRoom_Text_BrendanYouveWon, MSGBOX_DEFAULT
goto EverGrandeCity_ChampionsRoom_EventScript_BirchArrivesExitForHoF
end
```
### EverGrandeCity_ChampionsRoom_EventScript_BirchArrivesExitForHoF
```
closemessage
addobject LOCALID_CHAMPIONS_ROOM_BIRCH
applymovement LOCALID_CHAMPIONS_ROOM_BIRCH, EverGrandeCity_ChampionsRoom_Movement_BirchArrives
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox EverGrandeCity_ChampionsRoom_Text_BirchArriveRatePokedex, MSGBOX_DEFAULT
call ProfBirch_EventScript_RatePokedex
msgbox EverGrandeCity_ChampionsRoom_Text_BirchCongratulations, MSGBOX_DEFAULT
applymovement LOCALID_CHAMPIONS_ROOM_WALLACE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 20
applymovement LOCALID_CHAMPIONS_ROOM_WALLACE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox EverGrandeCity_ChampionsRoom_Text_WallaceComeWithMe, MSGBOX_DEFAULT
closemessage
delay 30
applymovement LOCALID_CHAMPIONS_ROOM_WALLACE, EverGrandeCity_ChampionsRoom_Movement_WallaceExitStart
applymovement LOCALID_PLAYER, EverGrandeCity_ChampionsRoom_Movement_PlayerExitStart
applymovement LOCALID_CHAMPIONS_ROOM_BIRCH, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, EverGrandeCity_ChampionsRoom_Movement_RivalFollows
waitmovement 0
delay 20
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox EverGrandeCity_ChampionsRoom_Text_WallaceWaitOutside, MSGBOX_DEFAULT
checkplayergender
call_if_eq VAR_RESULT, MALE, EverGrandeCity_ChampionsRoom_EventScript_MayCongratulations
call_if_eq VAR_RESULT, FEMALE, EverGrandeCity_ChampionsRoom_EventScript_BrendanCongratulations
closemessage
applymovement LOCALID_CHAMPIONS_ROOM_WALLACE, EverGrandeCity_ChampionsRoom_Movement_WallaceExit
applymovement LOCALID_PLAYER, EverGrandeCity_ChampionsRoom_Movement_PlayerExit
waitmovement 0
setflag FLAG_HIDE_PETALBURG_GYM_GREETER
warp MAP_EVER_GRANDE_CITY_HALL_OF_FAME, 7, 16
waitstate
releaseall
end
```
### EverGrandeCity_ChampionsRoom_EventScript_MayCongratulations
```
msgbox EverGrandeCity_ChampionsRoom_Text_MayCongratulations, MSGBOX_DEFAULT
return
```
### EverGrandeCity_ChampionsRoom_EventScript_BrendanCongratulations
```
msgbox EverGrandeCity_ChampionsRoom_Text_BrendanCongratulations, MSGBOX_DEFAULT
return
```
### EverGrandeCity_ChampionsRoom_EventScript_RivalApproachPlayer
```
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, EverGrandeCity_ChampionsRoom_Movement_RivalApproachPlayer
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### EverGrandeCity_ChampionsRoom_EventScript_RivalLookBackAndForth
```
applymovement LOCALID_CHAMPIONS_ROOM_RIVAL, EverGrandeCity_ChampionsRoom_Movement_RivalLookBackAndForth
waitmovement 0
return
```
### EverGrandeCity_ChampionsRoom_Movement_PlayerExitStart
```
walk_up
walk_up
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_PlayerExit
```
walk_up
delay_16
walk_up
delay_8
set_invisible
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_RivalApproachPlayer
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_left
walk_up
walk_in_place_faster_right
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_RivalLookBackAndForth
```
walk_in_place_faster_up
delay_16
walk_in_place_faster_right
delay_16
walk_in_place_faster_up
delay_8
walk_in_place_faster_right
delay_16
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_RivalFollows
```
walk_right
walk_up
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_WallaceExitStart
```
walk_up
walk_up
walk_in_place_faster_down
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_WallaceExit
```
walk_up
delay_8
set_invisible
step_end
```
### EverGrandeCity_ChampionsRoom_Movement_BirchArrives
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_right
walk_up
walk_in_place_faster_left
step_end
```

## Texts (13)
### EverGrandeCity_ChampionsRoom_Text_IntroSpeech
```
WALLACE: Welcome, {PLAYER}{KUN}.\pThat incident in SOOTOPOLIS CITY…\nThat was superb work, putting an end\lto that crisis all by yourself.\pOops!\pIt wouldn't be fair to say that you\nalone ended the crisis.\pYou overcame that difficult situation\nby working as one with your POKéMON.\pWe TRAINERS raise POKéMON by giving\nthem items and by teaching them new\ltechniques for battle.\pBut we ourselves also learn many\nthings from POKéMON.\pAnd this is where your achievements\nare put to the test against what\lothers like you have achieved.\pNow!\pWho can most elegantly dance with\ntheir POKéMON in HOENN?\pShow me right here and now!$
```
### EverGrandeCity_ChampionsRoom_Text_Defeat
```
I, the CHAMPION, fall in defeat…\pThat was wonderful work.\nYou were elegant, infuriatingly so.\lAnd yet it was utterly glorious!\pKudos to you, {PLAYER}{KUN}!\pYou are a truly noble POKéMON\nTRAINER!$
```
### EverGrandeCity_ChampionsRoom_Text_PostBattleSpeech
```
WALLACE: The POKéMON you sent into\nbattle…\pAt times they danced like a spring\nbreeze, and at times they struck\llike lightning.\pIt was with light, yet surefooted,\nelegance that you led your POKéMON.\pEven I felt bedazzled by your\nmasterful performance!\pYou now stand at the glorious peak\nof the POKéMON LEAGUE.\pI now proclaim you to be the new\nHOENN region…$
```
### EverGrandeCity_ChampionsRoom_Text_MayAdvice
```
MAY: {PLAYER}{KUN}!\pHere's some advice before you challenge\nthe CHAMPION…$
```
### EverGrandeCity_ChampionsRoom_Text_MayItsAlreadyOver
```
MAY: Huh?\nWhat, what, what?\p{PLAYER}{KUN}…\nCould it be that…\lIt's already over?$
```
### EverGrandeCity_ChampionsRoom_Text_BrendanAdvice
```
BRENDAN: {PLAYER}!\pHow would you like some advice before\nyou challenge the CHAMPION?…$
```
### EverGrandeCity_ChampionsRoom_Text_BrendanYouveWon
```
BRENDAN: {PLAYER}…\pAre you trying to tell me…\nYou've beaten the CHAMPION?$
```
### EverGrandeCity_ChampionsRoom_Text_BirchArriveRatePokedex
```
PROF. BIRCH: See?\nWhat did I tell you, {RIVAL}?\pDidn't I tell you that you don't need\nto worry about {PLAYER}{KUN}?\p… … … … … … … …\n{PLAYER}{KUN}, you've finally done it.\pWhen I heard that you defeated your\nown father at the PETALBURG GYM,\lI thought perhaps you had a chance…\pBut to think you've actually become\nthe CHAMPION!\pAh, yes!\pWhat became of your POKéDEX?\nHere, let me see.$
```
### EverGrandeCity_ChampionsRoom_Text_BirchCongratulations
```
PROF. BIRCH: Anyways,\ncongratulations!\pNow, go proudly into the final room!$
```
### EverGrandeCity_ChampionsRoom_Text_WallaceComeWithMe
```
WALLACE: {PLAYER}{KUN}…\pNo, let me rephrase that properly.\pThe new CHAMPION!\pCome with me.$
```
### EverGrandeCity_ChampionsRoom_Text_WallaceWaitOutside
```
WALLACE: I'm sorry, but…\pFrom here on, only those TRAINERS who\nhave become CHAMPIONS may enter.\pYou'll have to wait outside with\nPROF. BIRCH.$
```
### EverGrandeCity_ChampionsRoom_Text_MayCongratulations
```
MAY: Groan…\p… … … … … … … …\n… … … … … … … …\pI'm just joking! That's okay!\nThat's the rule!\p{PLAYER}{KUN}!\nHonestly, congratulations!$
```
### EverGrandeCity_ChampionsRoom_Text_BrendanCongratulations
```
BRENDAN: Whaaaat?! … … … … …\n… … … … … … … …\pIt can't be helped if that's the rule.\p{PLAYER}, way to go!\nCongratulations!$
```

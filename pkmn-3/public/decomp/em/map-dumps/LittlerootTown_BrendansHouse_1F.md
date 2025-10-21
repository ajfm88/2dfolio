# LittlerootTown_BrendansHouse_1F

## Metadata
- **id**: `MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F`
- **layout**: `LAYOUT_LITTLEROOT_TOWN_BRENDANS_HOUSE_1F`
- **music**: `MUS_LITTLEROOT`
- **region_map_section**: `MAPSEC_LITTLEROOT_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PLAYERS_HOUSE_1F_MOM` | `OBJ_EVENT_GFX_MOM` | 2,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `PlayersHouse_1F_EventScript_Mom` | `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_MOM` |
| `` | `OBJ_EVENT_GFX_VIGOROTH_CARRYING_BOX` | 1,3 | `MOVEMENT_TYPE_WALK_RIGHT_AND_LEFT` | `PlayersHouse_1F_EventScript_Vigoroth2` | `FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_2` |
| `` | `OBJ_EVENT_GFX_VIGOROTH_FACING_AWAY` | 4,5 | `MOVEMENT_TYPE_WALK_IN_PLACE_UP` | `PlayersHouse_1F_EventScript_Vigoroth1` | `FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_1` |
| `LOCALID_RIVALS_HOUSE_1F_MOM` | `OBJ_EVENT_GFX_WOMAN_4` | 2,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `RivalsHouse_1F_EventScript_RivalMom` | `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_MOM` |
| `LOCALID_PLAYERS_HOUSE_1F_DAD` | `OBJ_EVENT_GFX_NORMAN` | 5,6 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `FLAG_HIDE_PLAYERS_HOUSE_DAD` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 1,5 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `RivalsHouse_1F_EventScript_RivalSibling` | `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_SIBLING` |
| `LOCALID_RIVALS_HOUSE_1F_RIVAL` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 8,8 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_BRENDAN` |

## Warps (3)
- #0 (9,8) → `MAP_LITTLEROOT_TOWN` warp #1
- #1 (8,8) → `MAP_LITTLEROOT_TOWN` warp #1
- #2 (8,2) → `MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F` warp #0

## Coord events / triggers (4)
- (8,8) → `LittlerootTown_BrendansHouse_1F_EventScript_GoSeeRoom` (if `VAR_LITTLEROOT_INTRO_STATE` == `4`)
- (7,3) → `LittlerootTown_BrendansHouse_1F_EventScript_MeetRival0` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)
- (8,4) → `LittlerootTown_BrendansHouse_1F_EventScript_MeetRival1` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)
- (9,3) → `LittlerootTown_BrendansHouse_1F_EventScript_MeetRival2` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)

## Referenced flags (5)
- `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F_POKE_BALL`
- `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_BRENDAN`
- `FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_BEDROOM`
- `FLAG_MET_RIVAL_MOM`
- `FLAG_RECEIVED_RUNNING_SHOES`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_LITTLEROOT_HOUSES_STATE_MAY`
- `VAR_LITTLEROOT_INTRO_STATE`
- `VAR_LITTLEROOT_RIVAL_STATE`
- `VAR_LITTLEROOT_TOWN_STATE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `RivalsHouse_1F_Text_BrendanWhoAreYou`
- `RivalsHouse_1F_Text_OhYoureTheNewNeighbor`
### data/scripts/players_house.inc
- `PlayersHouse_1F_EventScript_EnterHouseMovingIn`
- `PlayersHouse_1F_EventScript_MomGoSeeRoom`
- `PlayersHouse_1F_EventScript_PetalburgGymReportMale`

## Scripts (37)
### LittlerootTown_BrendansHouse_1F_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, LittlerootTown_BrendansHouse_1F_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, LittlerootTown_BrendansHouse_1F_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, LittlerootTown_BrendansHouse_1F_OnFrame
```
### LittlerootTown_BrendansHouse_1F_OnLoad
```
call_if_lt VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_BrendansHouse_1F_EventScript_SetMovingBoxes
call_if_set FLAG_RECEIVED_RUNNING_SHOES, LittlerootTown_BrendansHouse_1F_EventScript_CheckShowShoesManual
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_SetMovingBoxes
```
setmetatile 5, 4, METATILE_BrendansMaysHouse_MovingBox_Open, TRUE
setmetatile 5, 2, METATILE_BrendansMaysHouse_MovingBox_Closed, TRUE
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_CheckShowShoesManual
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, LittlerootTown_BrendansHouse_1F_EventScript_ShowRunningShoesManual
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_ShowRunningShoesManual
```
setmetatile 3, 7, METATILE_BrendansMaysHouse_BookOnTable, TRUE
return
```
### LittlerootTown_BrendansHouse_1F_OnTransition
```
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 3, LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToDoor
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 5, LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToStairs
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToTV
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToStairs
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 8, 4
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToTV
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 4, 5
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_MoveMomToDoor
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 9, 8
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_BrendansHouse_1F_OnFrame
```
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 3, LittlerootTown_BrendansHouse_1F_EventScript_EnterHouseMovingIn
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 5, LittlerootTown_BrendansHouse_1F_EventScript_GoUpstairsToSetClock
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_BrendansHouse_1F_EventScript_PetalburgGymReport
map_script_2 VAR_LITTLEROOT_HOUSES_STATE_MAY, 1, LittlerootTown_BrendansHouse_1F_EventScript_YoureNewNeighbor
map_script_2 VAR_LITTLEROOT_HOUSES_STATE_MAY, 3, PlayersHouse_1F_EventScript_GetSSTicketAndSeeLatiTV
```
### LittlerootTown_BrendansHouse_1F_EventScript_GoUpstairsToSetClock
```
lockall
msgbox PlayersHouse_1F_Text_GoSetTheClock, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, LittlerootTown_BrendansHouse_1F_Movement_PushTowardStairs
applymovement LOCALID_PLAYERS_HOUSE_1F_MOM, LittlerootTown_BrendansHouse_1F_Movement_PushTowardStairs
waitmovement 0
warp MAP_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F, 7, 1
waitstate
releaseall
end
```
### LittlerootTown_BrendansHouse_1F_Movement_PushTowardStairs
```
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_EventScript_EnterHouseMovingIn
```
lockall
setvar VAR_0x8004, LOCALID_PLAYERS_HOUSE_1F_MOM
setvar VAR_0x8005, MALE
goto PlayersHouse_1F_EventScript_EnterHouseMovingIn
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_PetalburgGymReport
```
lockall
setvar VAR_0x8004, MALE
setvar VAR_0x8005, LOCALID_PLAYERS_HOUSE_1F_MOM
goto PlayersHouse_1F_EventScript_PetalburgGymReportMale
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_YoureNewNeighbor
```
lockall
playse SE_PIN
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, LittlerootTown_BrendansHouse_1F_Movement_RivalMomApproach
waitmovement 0
special GetRivalSonDaughterString
msgbox RivalsHouse_1F_Text_OhYoureTheNewNeighbor, MSGBOX_DEFAULT
setflag FLAG_MET_RIVAL_MOM
setvar VAR_LITTLEROOT_HOUSES_STATE_MAY, 2
releaseall
end
```
### LittlerootTown_BrendansHouse_1F_Movement_RivalMomApproach
```
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### LittlerootTown_BrendansHouse_1F_EventScript_GoSeeRoom
```
lockall
setvar VAR_0x8004, LOCALID_PLAYERS_HOUSE_1F_MOM
setvar VAR_0x8005, MALE
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
goto PlayersHouse_1F_EventScript_MomGoSeeRoom
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_MeetRival0
```
lockall
setvar VAR_0x8008, 0
goto LittlerootTown_BrendansHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_MeetRival1
```
lockall
setvar VAR_0x8008, 1
goto LittlerootTown_BrendansHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_MeetRival2
```
lockall
setvar VAR_0x8008, 2
goto LittlerootTown_BrendansHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_MeetRival
```
playse SE_EXIT
delay 10
addobject LOCALID_RIVALS_HOUSE_1F_RIVAL
delay 30
playse SE_PIN
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, Common_Movement_Delay48
waitmovement 0
call_if_ne VAR_0x8008, 1, LittlerootTown_BrendansHouse_1F_EventScript_PlayerFaceBrendan
playbgm MUS_ENCOUNTER_BRENDAN, TRUE
call_if_eq VAR_0x8008, 0, LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer0
call_if_eq VAR_0x8008, 1, LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer1
call_if_eq VAR_0x8008, 2, LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer2
msgbox RivalsHouse_1F_Text_BrendanWhoAreYou, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_0x8008, 0, LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs0
call_if_eq VAR_0x8008, 1, LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs1
call_if_eq VAR_0x8008, 2, LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs2
playse SE_EXIT
removeobject LOCALID_RIVALS_HOUSE_1F_RIVAL
setflag FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_BRENDAN
setflag FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_2F_POKE_BALL
clearflag FLAG_HIDE_LITTLEROOT_TOWN_BRENDANS_HOUSE_RIVAL_BEDROOM
delay 30
setvar VAR_LITTLEROOT_RIVAL_STATE, 3
setvar VAR_LITTLEROOT_TOWN_STATE, 1
savebgm MUS_DUMMY
fadedefaultbgm
releaseall
end
```
### LittlerootTown_BrendansHouse_1F_EventScript_PlayerFaceBrendan
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer0
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer0
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer1
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer1
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanApproachPlayer2
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer2
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer0
```
walk_in_place_faster_left
walk_left
walk_in_place_faster_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer1
```
walk_up
walk_up
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanApproachPlayer2
```
walk_in_place_faster_right
walk_right
walk_in_place_faster_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs0
```
applymovement LOCALID_PLAYER, LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit0
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs0
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs1
```
applymovement LOCALID_PLAYER, LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit1
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs1
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_EventScript_BrendanGoUpstairs2
```
applymovement LOCALID_PLAYER, LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit2
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs2
waitmovement 0
return
```
### LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit0
```
delay_16
delay_8
walk_in_place_faster_right
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit1
```
delay_16
delay_8
walk_in_place_faster_right
delay_16
delay_16
walk_in_place_faster_up
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_PlayerWatchBrendanExit2
```
delay_16
delay_8
walk_in_place_faster_left
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs0
```
walk_in_place_faster_right
walk_right
walk_in_place_faster_up
walk_up
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs1
```
walk_in_place_faster_right
walk_right
walk_in_place_faster_up
walk_up
walk_up
walk_in_place_faster_left
walk_left
walk_in_place_faster_up
walk_up
step_end
```
### LittlerootTown_BrendansHouse_1F_Movement_BrendanGoUpstairs2
```
walk_in_place_faster_left
walk_left
walk_in_place_faster_up
walk_up
walk_up
step_end
```

## Texts (29)
### PlayersHouse_1F_Text_IsntItNiceInHere
```
MOM: See, {PLAYER}?\nIsn't it nice in here, too?$
```
### PlayersHouse_1F_Text_MoversPokemonGoSetClock
```
The mover's POKéMON do all the work\nof moving us in and cleaning up after.\lThis is so convenient!\p{PLAYER}, your room is upstairs.\nGo check it out, dear!\pDAD bought you a new clock to mark\nour move here.\lDon't forget to set it!$
```
### PlayersHouse_1F_Text_ArentYouInterestedInRoom
```
MOM: Well, {PLAYER}?\pAren't you interested in seeing your\nvery own room?$
```
### PlayersHouse_1F_Text_GoSetTheClock
```
MOM: {PLAYER}.\pGo set the clock in your room, honey.$
```
### PlayersHouse_1F_Text_OhComeQuickly
```
MOM: Oh! {PLAYER}, {PLAYER}!\nQuick! Come quickly!$
```
### PlayersHouse_1F_Text_MaybeDadWillBeOn
```
MOM: Look! It's PETALBURG GYM!\nMaybe DAD will be on!$
```
### PlayersHouse_1F_Text_ItsOverWeMissedHim
```
MOM: Oh… It's over.\pI think DAD was on, but we missed him.\nToo bad.$
```
### PlayersHouse_1F_Text_GoIntroduceYourselfNextDoor
```
Oh, yes.\nOne of DAD's friends lives in town.\pPROF. BIRCH is his name.\pHe lives right next door, so you should\ngo over and introduce yourself.$
```
### PlayersHouse_1F_Text_SeeYouHoney
```
MOM: See you, honey!$
```
### PlayersHouse_1F_Text_DidYouMeetProfBirch
```
MOM: Did you introduce yourself to\nPROF. BIRCH?$
```
### PlayersHouse_1F_Text_YouShouldRestABit
```
MOM: How are you doing, {PLAYER}?\nYou look a little tired.\pI think you should rest a bit.$
```
### PlayersHouse_1F_Text_TakeCareHoney
```
MOM: Take care, honey!$
```
### PlayersHouse_1F_Text_GotDadsBadgeHeresSomethingFromMom
```
MOM: Oh? Did DAD give you that BADGE?\pThen here's something from your MOM!$
```
### PlayersHouse_1F_Text_DontPushYourselfTooHard
```
Don't push yourself too hard, dear.\nYou can always come home.\pGo for it, honey!$
```
### PlayersHouse_1F_Text_IsThatAPokenav
```
MOM: What is that, honey? A POKéNAV?\nSomeone from DEVON gave it to you?\pWell, honey, how about registering\nyour mom?\p… … …$
```
### PlayersHouse_1F_Text_RegisteredMom
```
Registered MOM\nin the POKéNAV.$
```
### PlayersHouse_1F_Text_Vigoroth1
```
Fugiiiiih!$
```
### PlayersHouse_1F_Text_Vigoroth2
```
Huggoh, uggo uggo…$
```
### PlayersHouse_1F_Text_ReportFromPetalburgGym
```
INTERVIEWER: …We brought you this\nreport from in front of PETALBURG GYM.$
```
### PlayersHouse_1F_Text_TheresAMovieOnTV
```
There is a movie on TV.\pTwo men are dancing on a big piano\nkeyboard.\pBetter get going!$
```
### PlayersHouse_1F_Text_RunningShoesManual
```
It's the instruction booklet for the\nRUNNING SHOES.\p“Press the B Button to run while\nwearing your RUNNING SHOES.\p“Lace up your RUNNING SHOES and hit\nthe road running!”$
```
### PlayersHouse_1F_Text_TicketFromBrineyCameForYou
```
DAD: Hm?\pHey, it's {PLAYER}!\pIt's been a while since I saw you,\nbut you look…stronger, somehow.\pThat's the impression I get.\nBut your old man hasn't given up yet!\pOh, yes, I have something for you.\nThis came to you from someone named\lMR. BRINEY.$
```
### PlayersHouse_1F_Text_PortsInSlateportLilycove
```
DAD: Hm, a TICKET for a ferry?\pIf I recall, there are ferry ports in\nSLATEPORT and LILYCOVE.$
```
### PlayersHouse_1F_Text_BetterGetBackToGym
```
I'd better get back to PETALBURG GYM.\pMOM, thanks for looking after the house\nwhile I'm away.$
```
### PlayersHouse_1F_Text_DadShouldStayLonger
```
MOM: That DAD of yours…\pHe comes home for the first time in a\nwhile, but all he talks about is POKéMON.\pHe should relax and stay a little longer.$
```
### PlayersHouse_1F_Text_IsThatABreakingStory
```
MOM: Is that a breaking news story?$
```
### PlayersHouse_1F_Text_LatiEmergencyNewsFlash
```
We bring you this emergency\nnews flash!\pIn various HOENN locales, there have\nbeen reports of a BZZT…colored\lPOKéMON in flight.\pThe identity of this POKéMON is\ncurrently unknown.\pWe now return you to the regular\nmovie program.$
```
### PlayersHouse_1F_Text_WhatColorDidTheySay
```
MOM: {PLAYER}, did you catch that?\pWhat color did the announcer say\nthat POKéMON was?$
```
### PlayersHouse_1F_Text_StillUnknownPokemon
```
MOM: Well, isn't that something!\nThere are still unknown POKéMON.$
```

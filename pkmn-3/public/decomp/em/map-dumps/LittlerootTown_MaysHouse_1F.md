# LittlerootTown_MaysHouse_1F

## Metadata
- **id**: `MAP_LITTLEROOT_TOWN_MAYS_HOUSE_1F`
- **layout**: `LAYOUT_LITTLEROOT_TOWN_MAYS_HOUSE_1F`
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
| `LOCALID_PLAYERS_HOUSE_1F_MOM` | `OBJ_EVENT_GFX_MOM` | 8,6 | `MOVEMENT_TYPE_FACE_LEFT` | `PlayersHouse_1F_EventScript_Mom` | `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_MOM` |
| `` | `OBJ_EVENT_GFX_VIGOROTH_FACING_AWAY` | 6,5 | `MOVEMENT_TYPE_WALK_IN_PLACE_UP` | `PlayersHouse_1F_EventScript_Vigoroth1` | `FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_1` |
| `` | `OBJ_EVENT_GFX_VIGOROTH_CARRYING_BOX` | 9,3 | `MOVEMENT_TYPE_WALK_LEFT_AND_RIGHT` | `PlayersHouse_1F_EventScript_Vigoroth2` | `FLAG_HIDE_LITTLEROOT_TOWN_PLAYERS_HOUSE_VIGOROTH_2` |
| `LOCALID_RIVALS_HOUSE_1F_MOM` | `OBJ_EVENT_GFX_WOMAN_4` | 8,7 | `MOVEMENT_TYPE_FACE_LEFT` | `RivalsHouse_1F_EventScript_RivalMom` | `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_MOM` |
| `LOCALID_PLAYERS_HOUSE_1F_DAD` | `OBJ_EVENT_GFX_NORMAN` | 5,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_PLAYERS_HOUSE_DAD` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 9,5 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `RivalsHouse_1F_EventScript_RivalSibling` | `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_SIBLING` |
| `LOCALID_RIVALS_HOUSE_1F_RIVAL` | `OBJ_EVENT_GFX_RIVAL_MAY_NORMAL` | 2,8 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_MAY` |

## Warps (3)
- #0 (1,8) → `MAP_LITTLEROOT_TOWN` warp #0
- #1 (2,8) → `MAP_LITTLEROOT_TOWN` warp #0
- #2 (2,2) → `MAP_LITTLEROOT_TOWN_MAYS_HOUSE_2F` warp #0

## Coord events / triggers (4)
- (2,8) → `LittlerootTown_MaysHouse_1F_EventScript_GoSeeRoom` (if `VAR_LITTLEROOT_INTRO_STATE` == `4`)
- (1,3) → `LittlerootTown_MaysHouse_1F_EventScript_MeetRival0` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)
- (2,4) → `LittlerootTown_MaysHouse_1F_EventScript_MeetRival1` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)
- (3,3) → `LittlerootTown_MaysHouse_1F_EventScript_MeetRival2` (if `VAR_LITTLEROOT_RIVAL_STATE` == `2`)

## Referenced flags (7)
- `FLAG_DEFEATED_RIVAL_ROUTE103`
- `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_2F_POKE_BALL`
- `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_MAY`
- `FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_BEDROOM`
- `FLAG_MET_RIVAL_MOM`
- `FLAG_RECEIVED_RUNNING_SHOES`
- `FLAG_SYS_POKEMON_GET`

## Referenced variables (9)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_LITTLEROOT_HOUSES_STATE_BRENDAN`
- `VAR_LITTLEROOT_HOUSES_STATE_MAY`
- `VAR_LITTLEROOT_INTRO_STATE`
- `VAR_LITTLEROOT_RIVAL_STATE`
- `VAR_LITTLEROOT_TOWN_STATE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `PlayersHouse_1F_Text_GoSetTheClock`
### data/scripts/players_house.inc
- `PlayersHouse_1F_EventScript_EnterHouseMovingIn`
- `PlayersHouse_1F_EventScript_MomGoSeeRoom`
- `PlayersHouse_1F_EventScript_PetalburgGymReportFemale`

## Scripts (42)
### LittlerootTown_MaysHouse_1F_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, LittlerootTown_MaysHouse_1F_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, LittlerootTown_MaysHouse_1F_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, LittlerootTown_MaysHouse_1F_OnFrame
```
### LittlerootTown_MaysHouse_1F_OnLoad
```
call_if_lt VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_MaysHouse_1F_EventScript_SetMovingBoxes
call_if_set FLAG_RECEIVED_RUNNING_SHOES, LittlerootTown_MaysHouse_1F_EventScript_CheckShowShoesManual
end
```
### LittlerootTown_MaysHouse_1F_EventScript_SetMovingBoxes
```
setmetatile 5, 4, METATILE_BrendansMaysHouse_MovingBox_Open, TRUE
setmetatile 5, 2, METATILE_BrendansMaysHouse_MovingBox_Closed, TRUE
return
```
### LittlerootTown_MaysHouse_1F_EventScript_CheckShowShoesManual
```
checkplayergender
goto_if_eq VAR_RESULT, FEMALE, LittlerootTown_MaysHouse_1F_EventScript_ShowRunningShoesManual
return
```
### LittlerootTown_MaysHouse_1F_EventScript_ShowRunningShoesManual
```
setmetatile 6, 7, METATILE_BrendansMaysHouse_BookOnTable, TRUE
return
```
### LittlerootTown_MaysHouse_1F_OnTransition
```
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 3, LittlerootTown_MaysHouse_1F_EventScript_MoveMomToDoor
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 5, LittlerootTown_MaysHouse_1F_EventScript_MoveMomToStairs
call_if_eq VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_MaysHouse_1F_EventScript_MoveMomToTV
end
```
### LittlerootTown_MaysHouse_1F_EventScript_MoveMomToStairs
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 2, 4
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MoveMomToTV
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 6, 5
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MoveMomToDoor
```
setobjectxyperm LOCALID_PLAYERS_HOUSE_1F_MOM, 1, 8
setobjectmovementtype LOCALID_PLAYERS_HOUSE_1F_MOM, MOVEMENT_TYPE_FACE_UP
return
```
### LittlerootTown_MaysHouse_1F_OnFrame
```
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 3, LittlerootTown_MaysHouse_1F_EventScript_EnterHouseMovingIn
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 5, LittlerootTown_MaysHouse_1F_EventScript_GoUpstairsToSetClock
map_script_2 VAR_LITTLEROOT_INTRO_STATE, 6, LittlerootTown_MaysHouse_1F_EventScript_PetalburgGymReport
map_script_2 VAR_LITTLEROOT_HOUSES_STATE_BRENDAN, 1, LittlerootTown_MaysHouse_1F_EventScript_YoureNewNeighbor
map_script_2 VAR_LITTLEROOT_HOUSES_STATE_MAY, 3, PlayersHouse_1F_EventScript_GetSSTicketAndSeeLatiTV
```
### LittlerootTown_MaysHouse_1F_EventScript_GoUpstairsToSetClock
```
lockall
msgbox PlayersHouse_1F_Text_GoSetTheClock, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, LittlerootTown_MaysHouse_1F_Movement_PushTowardStairs
applymovement LOCALID_PLAYERS_HOUSE_1F_MOM, LittlerootTown_MaysHouse_1F_Movement_PushTowardStairs
waitmovement 0
warp MAP_LITTLEROOT_TOWN_MAYS_HOUSE_2F, 1, 1
waitstate
releaseall
end
```
### LittlerootTown_MaysHouse_1F_Movement_PushTowardStairs
```
walk_up
step_end
```
### LittlerootTown_MaysHouse_1F_EventScript_EnterHouseMovingIn
```
lockall
setvar VAR_0x8004, LOCALID_PLAYERS_HOUSE_1F_MOM
setvar VAR_0x8005, FEMALE
goto PlayersHouse_1F_EventScript_EnterHouseMovingIn
end
```
### LittlerootTown_MaysHouse_1F_EventScript_PetalburgGymReport
```
lockall
setvar VAR_0x8004, FEMALE
setvar VAR_0x8005, LOCALID_PLAYERS_HOUSE_1F_MOM
goto PlayersHouse_1F_EventScript_PetalburgGymReportFemale
end
```
### LittlerootTown_MaysHouse_1F_EventScript_YoureNewNeighbor
```
lockall
playse SE_PIN
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_RIVALS_HOUSE_1F_MOM, LittlerootTown_MaysHouse_1F_Movement_RivalMomApproach
waitmovement 0
special GetRivalSonDaughterString
msgbox RivalsHouse_1F_Text_OhYoureTheNewNeighbor, MSGBOX_DEFAULT
setflag FLAG_MET_RIVAL_MOM
setvar VAR_LITTLEROOT_HOUSES_STATE_BRENDAN, 2
releaseall
end
```
### LittlerootTown_MaysHouse_1F_Movement_RivalMomApproach
```
walk_down
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### RivalsHouse_1F_EventScript_RivalMom
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_RIVAL_ROUTE103, RivalsHouse_1F_EventScript_GoHomeEverySoOften
goto_if_set FLAG_SYS_POKEMON_GET, RivalsHouse_1F_EventScript_RivalIsOnRoute103
goto_if_eq VAR_LITTLEROOT_RIVAL_STATE, 3, RivalsHouse_1F_EventScript_RivalTooBusy
special GetRivalSonDaughterString
msgbox RivalsHouse_1F_Text_LikeChildLikeFather, MSGBOX_DEFAULT
release
end
```
### RivalsHouse_1F_EventScript_RivalTooBusy
```
msgbox RivalsHouse_1F_Text_TooBusyToNoticeVisit, MSGBOX_DEFAULT
release
end
```
### RivalsHouse_1F_EventScript_RivalIsOnRoute103
```
msgbox RivalsHouse_1F_Text_WentOutToRoute103, MSGBOX_DEFAULT
release
end
```
### RivalsHouse_1F_EventScript_GoHomeEverySoOften
```
msgbox RivalsHouse_1F_Text_ShouldGoHomeEverySoOften, MSGBOX_DEFAULT
release
end
```
### RivalsHouse_1F_EventScript_RivalSibling
```
lock
faceplayer
special GetPlayerBigGuyGirlString
msgbox RivalsHouse_1F_Text_DoYouHavePokemon, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_MaysHouse_1F_EventScript_GoSeeRoom
```
lockall
setvar VAR_0x8004, LOCALID_PLAYERS_HOUSE_1F_MOM
setvar VAR_0x8005, FEMALE
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
goto PlayersHouse_1F_EventScript_MomGoSeeRoom
end
```
### LittlerootTown_MaysHouse_1F_EventScript_MeetRival0
```
lockall
setvar VAR_0x8008, 0
goto LittlerootTown_MaysHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_MaysHouse_1F_EventScript_MeetRival1
```
lockall
setvar VAR_0x8008, 1
goto LittlerootTown_MaysHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_MaysHouse_1F_EventScript_MeetRival2
```
lockall
setvar VAR_0x8008, 2
goto LittlerootTown_MaysHouse_1F_EventScript_MeetRival
end
```
### LittlerootTown_MaysHouse_1F_EventScript_MeetRival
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
call_if_ne VAR_0x8008, 1, LittlerootTown_MaysHouse_1F_EventScript_PlayerFaceMay
playbgm MUS_ENCOUNTER_MAY, TRUE
call_if_eq VAR_0x8008, 0, LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer0
call_if_eq VAR_0x8008, 1, LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer1
call_if_eq VAR_0x8008, 2, LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer2
msgbox RivalsHouse_1F_Text_MayWhoAreYou, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_0x8008, 0, LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs0
call_if_eq VAR_0x8008, 1, LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs1
call_if_eq VAR_0x8008, 2, LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs2
playse SE_EXIT
removeobject LOCALID_RIVALS_HOUSE_1F_RIVAL
setflag FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_MAY
setflag FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_2F_POKE_BALL
clearflag FLAG_HIDE_LITTLEROOT_TOWN_MAYS_HOUSE_RIVAL_BEDROOM
delay 30
setvar VAR_LITTLEROOT_RIVAL_STATE, 3
setvar VAR_LITTLEROOT_TOWN_STATE, 1
savebgm MUS_DUMMY
fadedefaultbgm
releaseall
end
```
### LittlerootTown_MaysHouse_1F_EventScript_PlayerFaceMay
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer0
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer0
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer1
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer1
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MayApproachPlayer2
```
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer2
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer0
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
### LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer1
```
walk_up
walk_up
walk_up
step_end
```
### LittlerootTown_MaysHouse_1F_Movement_MayApproachPlayer2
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
### LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs0
```
applymovement LOCALID_PLAYER, LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit0
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs0
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs1
```
applymovement LOCALID_PLAYER, LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit1
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs1
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_EventScript_MayGoUpstairs2
```
applymovement LOCALID_PLAYER, LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit2
applymovement LOCALID_RIVALS_HOUSE_1F_RIVAL, LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs2
waitmovement 0
return
```
### LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit0
```
delay_16
delay_8
walk_in_place_faster_right
step_end
```
### LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit1
```
delay_16
delay_8
walk_in_place_faster_right
delay_16
delay_16
walk_in_place_faster_up
step_end
```
### LittlerootTown_MaysHouse_1F_Movement_PlayerWatchMayExit2
```
delay_16
delay_8
walk_in_place_faster_left
step_end
```
### LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs0
```
walk_in_place_faster_right
walk_right
walk_in_place_faster_up
walk_up
walk_up
step_end
```
### LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs1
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
### LittlerootTown_MaysHouse_1F_Movement_MayGoUpstairs2
```
walk_in_place_faster_left
walk_left
walk_in_place_faster_up
walk_up
walk_up
step_end
```

## Texts (8)
### RivalsHouse_1F_Text_OhYoureTheNewNeighbor
```
Oh, hello. And you are?\p… … … … … … … … …\n… … … … … … … … …\pOh, you're {PLAYER}{KUN}, our new next-door\nneighbor! Hi!\pWe have a {STR_VAR_1} about the same\nage as you.\pOur {STR_VAR_1} was excited about making\na new friend.\pOur {STR_VAR_1} is upstairs, I think.$
```
### RivalsHouse_1F_Text_LikeChildLikeFather
```
Like child, like father.\pMy husband is as wild about POKéMON\nas our child.\pIf he's not at his LAB, he's likely\nscrabbling about in grassy places.$
```
### RivalsHouse_1F_Text_TooBusyToNoticeVisit
```
That {RIVAL}!\pI guess our child is too busy with\nPOKéMON to notice that you came\lto visit, {PLAYER}{KUN}.$
```
### RivalsHouse_1F_Text_WentOutToRoute103
```
Oh, {RIVAL} went out to ROUTE 103\njust a little while ago.\pLike father, like child.\n{RIVAL} can't stay quietly at home.$
```
### RivalsHouse_1F_Text_ShouldGoHomeEverySoOften
```
I think it's wonderful for people to\ntravel with POKéMON.\pBut you should go home every so often\nto let your mother know you're okay.\pShe might not say it, but I'm sure she\nworries about you, {PLAYER}{KUN}.$
```
### RivalsHouse_1F_Text_MayWhoAreYou
```
Huh?\nWho… Who are you?\p… … … … … … … …\n… … … … … … … …\pOh, you're {PLAYER}{KUN}.\nSo your move was today.\pUm… I'm MAY.\nGlad to meet you!\pI…\nI have this dream of becoming friends\lwith POKéMON all over the world.\pI… I heard about you, {PLAYER}{KUN}, from\nmy dad, PROF. BIRCH.\pI was hoping that you would be nice,\n{PLAYER}{KUN}, and that we could be friends.\pOh, this is silly, isn't it?\nI… I've just met you, {PLAYER}{KUN}.\pEheheh…\pOh, no! I forgot!\pI was supposed to go help Dad catch\nsome wild POKéMON!\p{PLAYER}{KUN}, I'll catch you later!$
```
### RivalsHouse_1F_Text_BrendanWhoAreYou
```
Hey!\nYou…\pWho are you?\pOh, you're {PLAYER}, aren't you?\nMoved in next door, right?\pI didn't know that you're a girl.\pDad, PROF. BIRCH, said that our new\nnext-door neighbor is a GYM LEADER's\lkid, so I assumed you'd be a guy.\pMy name's BRENDAN.\nSo, hi, neighbor!\pHuh? Hey, {PLAYER}, don't you have\na POKéMON?\pDo you want me to go catch you one?\pAw, darn, I forgot…\pI'm supposed to go help my dad catch\nsome wild POKéMON.\pSome other time, okay?$
```
### RivalsHouse_1F_Text_DoYouHavePokemon
```
Hi, neighbor!\pDo you already have your\nown POKéMON?$
```

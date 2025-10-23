# RustboroCity_DevonCorp_3F

## Metadata
- **id**: `MAP_RUSTBORO_CITY_DEVON_CORP_3F`
- **layout**: `LAYOUT_RUSTBORO_CITY_DEVON_CORP_3F`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 17,5 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_DevonCorp_3F_EventScript_MrStone` | `0` |
| `LOCALID_DEVON_CORP_3F_EMPLOYEE` | `OBJ_EVENT_GFX_MAN_2` | 3,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_DevonCorp_3F_EventScript_Employee` | `FLAG_HIDE_RUSTBORO_CITY_DEVON_CORP_3F_EMPLOYEE` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 15,5 | `MOVEMENT_TYPE_INVISIBLE` | `RustboroCity_DevonCorp_3F_EventScript_MrStone` | `0` |

## Warps (1)
- #0 (2,1) → `MAP_RUSTBORO_CITY_DEVON_CORP_2F` warp #1

## BG events / signs (2)
- (1,5) [sign] → `RustboroCity_DevonCorp_3F_EventScript_RareRocksDisplay`
- (1,7) [sign] → `RustboroCity_DevonCorp_3F_EventScript_RareRocksDisplay`

## Referenced flags (12)
- `FLAG_DELIVERED_STEVEN_LETTER`
- `FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY`
- `FLAG_HIDE_BRINEYS_HOUSE_PEEKO`
- `FLAG_HIDE_ROUTE_116_WANDAS_BOYFRIEND`
- `FLAG_HIDE_RUSTBORO_CITY_POKEMON_SCHOOL_SCOTT`
- `FLAG_HIDE_RUSTBORO_CITY_RIVAL`
- `FLAG_HIDE_RUSTURF_TUNNEL_WANDA`
- `FLAG_HIDE_RUSTURF_TUNNEL_WANDAS_BOYFRIEND`
- `FLAG_RECEIVED_EXP_SHARE`
- `FLAG_RECEIVED_POKENAV`
- `FLAG_RECEIVED_REPEAT_BALL`
- `FLAG_SYS_POKENAV_GET`

## Referenced variables (5)
- `VAR_BRINEY_LOCATION`
- `VAR_DEVON_CORP_3F_STATE`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_RUSTBORO_CITY_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_OutOfCenterPartyHeal`

## Scripts (20)
### RustboroCity_DevonCorp_3F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, RustboroCity_DevonCorp_3F_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, RustboroCity_DevonCorp_3F_OnWarp
map_script MAP_SCRIPT_ON_FRAME_TABLE, RustboroCity_DevonCorp_3F_OnFrame
```
### RustboroCity_DevonCorp_3F_OnTransition
```
call_if_eq VAR_DEVON_CORP_3F_STATE, 0, RustboroCity_DevonCorp_3F_EventScript_SetEmployeePos
end
```
### RustboroCity_DevonCorp_3F_EventScript_SetEmployeePos
```
setobjectxyperm LOCALID_DEVON_CORP_3F_EMPLOYEE, 3, 2
setobjectmovementtype LOCALID_DEVON_CORP_3F_EMPLOYEE, MOVEMENT_TYPE_FACE_LEFT
return
```
### RustboroCity_DevonCorp_3F_OnWarp
```
map_script_2 VAR_DEVON_CORP_3F_STATE, 0, RustboroCity_DevonCorp_3F_EventScript_PlayerFaceEast
```
### RustboroCity_DevonCorp_3F_EventScript_PlayerFaceEast
```
turnobject LOCALID_PLAYER, DIR_EAST
end
```
### RustboroCity_DevonCorp_3F_OnFrame
```
map_script_2 VAR_DEVON_CORP_3F_STATE, 0, RustboroCity_DevonCorp_3F_EventScript_MeetPresident
```
### RustboroCity_DevonCorp_3F_EventScript_MeetPresident
```
lockall
msgbox RustboroCity_DevonCorp_3F_Text_ThisIs3rdFloorWaitHere, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DEVON_CORP_3F_EMPLOYEE, RustboroCity_DevonCorp_3F_Movement_EmployeeWalkOffscreen
waitmovement 0
delay 80
applymovement LOCALID_DEVON_CORP_3F_EMPLOYEE, RustboroCity_DevonCorp_3F_Movement_EmployeeReturnToPlayer
waitmovement 0
msgbox RustboroCity_DevonCorp_3F_Text_WordWithPresidentComeWithMe, MSGBOX_DEFAULT
closemessage
playbgm MUS_FOLLOW_ME, FALSE
applymovement LOCALID_DEVON_CORP_3F_EMPLOYEE, RustboroCity_DevonCorp_3F_Movement_LeadPlayerToPresident
applymovement LOCALID_PLAYER, RustboroCity_DevonCorp_3F_Movement_PlayerFollowToPresident
waitmovement 0
msgbox RustboroCity_DevonCorp_3F_Text_PleaseGoAhead, MSGBOX_DEFAULT
closemessage
fadedefaultbgm
applymovement LOCALID_DEVON_CORP_3F_EMPLOYEE, RustboroCity_DevonCorp_3F_Movement_EmployeeFaceDesk
applymovement LOCALID_PLAYER, RustboroCity_DevonCorp_3F_Movement_PlayerApproachDesk
waitmovement 0
msgbox RustboroCity_DevonCorp_3F_Text_MrStoneIHaveFavor, MSGBOX_DEFAULT
giveitem ITEM_LETTER
msgbox RustboroCity_DevonCorp_3F_Text_MrStoneWantYouToHaveThis, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_ITEM
message RustboroCity_DevonCorp_3F_Text_ReceivedPokenav
waitfanfare
setflag FLAG_SYS_POKENAV_GET
setflag FLAG_RECEIVED_POKENAV
setflag FLAG_HIDE_RUSTBORO_CITY_POKEMON_SCHOOL_SCOTT
msgbox RustboroCity_DevonCorp_3F_Text_MrStoneExplainPokenavRestUp, MSGBOX_DEFAULT
closemessage
call Common_EventScript_OutOfCenterPartyHeal
msgbox RustboroCity_DevonCorp_3F_Text_MrStoneGoWithCautionAndCare, MSGBOX_DEFAULT
setflag FLAG_HIDE_ROUTE_116_WANDAS_BOYFRIEND
clearflag FLAG_HIDE_RUSTURF_TUNNEL_WANDAS_BOYFRIEND
clearflag FLAG_HIDE_RUSTURF_TUNNEL_WANDA
clearflag FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY
clearflag FLAG_HIDE_BRINEYS_HOUSE_PEEKO
setvar VAR_BRINEY_LOCATION, 1
clearflag FLAG_HIDE_RUSTBORO_CITY_RIVAL
setvar VAR_DEVON_CORP_3F_STATE, 1
setvar VAR_RUSTBORO_CITY_STATE, 6
releaseall
end
```
### RustboroCity_DevonCorp_3F_Movement_Unused
```
walk_up
walk_up
walk_up
walk_in_place_faster_left
step_end
```
### RustboroCity_DevonCorp_3F_Movement_LeadPlayerToPresident
```
walk_right
walk_right
walk_right
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_in_place_faster_left
step_end
```
### RustboroCity_DevonCorp_3F_Movement_EmployeeFaceDesk
```
delay_16
walk_in_place_faster_down
step_end
```
### RustboroCity_DevonCorp_3F_Movement_EmployeeWalkOffscreen
```
walk_right
walk_right
walk_right
walk_down
walk_right
walk_right
walk_right
walk_right
step_end
```
### RustboroCity_DevonCorp_3F_Movement_EmployeeReturnToPlayer
```
walk_left
walk_left
walk_left
walk_left
walk_up
walk_left
walk_left
walk_left
step_end
```
### RustboroCity_DevonCorp_3F_Movement_PlayerFollowToPresident
```
walk_right
walk_right
walk_right
walk_right
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### RustboroCity_DevonCorp_3F_Movement_PlayerApproachDesk
```
delay_16
delay_16
walk_down
walk_down
walk_in_place_faster_right
step_end
```
### RustboroCity_DevonCorp_3F_EventScript_MrStone
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_EXP_SHARE, RustboroCity_DevonCorp_3F_EventScript_MrStoneAfterFavor
goto_if_set FLAG_DELIVERED_STEVEN_LETTER, RustboroCity_DevonCorp_3F_EventScript_GiveExpShare
msgbox RustboroCity_DevonCorp_3F_Text_CountingOnYou, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### RustboroCity_DevonCorp_3F_EventScript_GiveExpShare
```
msgbox RustboroCity_DevonCorp_3F_Text_ThankYouForDeliveringLetter, MSGBOX_DEFAULT
giveitem ITEM_EXP_SHARE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_EXP_SHARE
msgbox RustboroCity_DevonCorp_3F_Text_ExplainExpShare, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### RustboroCity_DevonCorp_3F_EventScript_MrStoneAfterFavor
```
msgbox RustboroCity_DevonCorp_3F_Text_NotFamiliarWithTrends, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### RustboroCity_DevonCorp_3F_EventScript_Employee
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_REPEAT_BALL, RustboroCity_DevonCorp_3F_EventScript_EmployeeBalls
msgbox RustboroCity_DevonCorp_3F_Text_VisitCaptSternShipyard, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_3F_EventScript_EmployeeBalls
```
msgbox RustboroCity_DevonCorp_3F_Text_RepeatAndTimerHugelyPopular, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_3F_EventScript_RareRocksDisplay
```
msgbox RustboroCity_DevonCorp_3F_Text_RareRocksDisplay, MSGBOX_SIGN
end
```

## Texts (15)
### RustboroCity_DevonCorp_3F_Text_MrStoneIHaveFavor
```
I'm MR. STONE, the PRESIDENT of\nthe DEVON CORPORATION.\pI'd just got word about you!\pYou saved our staff not just once,\nbut twice!\pI have a favor to ask of an amazing\nperson like you.\pI understand that you're delivering\na package to SLATEPORT's SHIPYARD.\pWell, on the way, could you stop off in\nDEWFORD TOWN?\pI was hoping that you'd deliver a\nLETTER to STEVEN in DEWFORD.$
```
### RustboroCity_DevonCorp_3F_Text_MrStoneWantYouToHaveThis
```
MR. STONE: Now, you should know that\nI am a great PRESIDENT.\pSo, I'd never be so cheap as to ask\na favor for nothing in return.\pThat's why I want you to have this!$
```
### RustboroCity_DevonCorp_3F_Text_ReceivedPokenav
```
{PLAYER} received a POKéNAV.$
```
### RustboroCity_DevonCorp_3F_Text_MrStoneExplainPokenavRestUp
```
MR. STONE: That device…\pIt's a POKéMON NAVIGATOR, or POKéNAV\nfor short.\pIt's an indispensable tool for any\nTRAINER on an adventure.\pIt has a map of the HOENN region.\pYou can check the locations of\nDEWFORD and SLATEPORT easily!\pBy the way, I've heard that sinister\ncriminals--MAGMA and AQUA, I believe--\lhave been making trouble far and wide.\pI think it would be best if you rested\nup before you go on your way.$
```
### RustboroCity_DevonCorp_3F_Text_MrStoneGoWithCautionAndCare
```
MR. STONE: Well, then, {PLAYER}{KUN},\ngo with caution and care!$
```
### RustboroCity_DevonCorp_3F_Text_CountingOnYou
```
MR. STONE: I'm counting on you!$
```
### RustboroCity_DevonCorp_3F_Text_ThankYouForDeliveringLetter
```
MR. STONE: You delivered my LETTER?\nThank you kindly!\pThis is my way of thanking you.\nIt should help you, a TRAINER.$
```
### RustboroCity_DevonCorp_3F_Text_ExplainExpShare
```
MR. STONE: A POKéMON holding that\nEXP. SHARE will be given some of the\lEXP Points from battle.\pIt will get EXP Points even if it didn't\nactually battle.\pI would say EXP. SHARE is quite useful\nfor raising weak POKéMON.$
```
### RustboroCity_DevonCorp_3F_Text_NotFamiliarWithTrends
```
MR. STONE: Since my youth, I've immersed\nmyself in work.\pConsequently, I'm not familiar with\ntrends and that sort of thing.\pBut do young people all want to be\nTRAINERS in the POKéMON LEAGUE?$
```
### RustboroCity_DevonCorp_3F_Text_ThisIs3rdFloorWaitHere
```
This is the DEVON CORPORATION's\nthird floor.\pOur PRESIDENT's OFFICE is on\nthis floor.\pAnyway, I can't tell you how much I'm\ngrateful for what you've done.\pUm… By the way, that parcel\nyou got back for us…\pCould I get you to deliver that to\nthe SHIPYARD in SLATEPORT?\pIt would be awful if those robbers\ntried to take it again.\pUh… Hehehe, so, uh, could I count\non you to do that for me?\pOh, that's right.\nCould you wait here a second?$
```
### RustboroCity_DevonCorp_3F_Text_WordWithPresidentComeWithMe
```
Our PRESIDENT would like to have\na word with you.\pPlease come with me.$
```
### RustboroCity_DevonCorp_3F_Text_PleaseGoAhead
```
Please, go ahead.$
```
### RustboroCity_DevonCorp_3F_Text_VisitCaptSternShipyard
```
If you visit the SHIPYARD in SLATEPORT,\nyou should go see CAPT. STERN.$
```
### RustboroCity_DevonCorp_3F_Text_RepeatAndTimerHugelyPopular
```
DEVON's new products, the REPEAT BALL\nand TIMER BALL, have become hugely\lpopular among TRAINERS.$
```
### RustboroCity_DevonCorp_3F_Text_RareRocksDisplay
```
It's a collection of rare rocks and\nstones assembled by the PRESIDENT.$
```

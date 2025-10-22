# MossdeepCity

## Metadata
- **id**: `MAP_MOSSDEEP_CITY`
- **layout**: `LAYOUT_MOSSDEEP_CITY`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_CITY`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset 0) → `MAP_ROUTE125`
- down (offset 0) → `MAP_ROUTE127`
- left (offset -40) → `MAP_ROUTE124`

## Object events (17 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SAILOR` | 38,12 | `MOVEMENT_TYPE_WANDER_AROUND` | `MossdeepCity_EventScript_Sailor` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 50,34 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `MossdeepCity_EventScript_ExpertM` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 32,12 | `MOVEMENT_TYPE_WANDER_AROUND` | `MossdeepCity_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 26,21 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `MossdeepCity_EventScript_NinjaBoy` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_1` | 45,18 | `MOVEMENT_TYPE_FACE_LEFT` | `MossdeepCity_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 62,35 | `MOVEMENT_TYPE_LOOK_AROUND` | `MossdeepCity_EventScript_ItemNetBall` | `FLAG_ITEM_MOSSDEEP_CITY_NET_BALL` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 55,5 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_1` | 56,21 | `MOVEMENT_TYPE_FACE_RIGHT` | `MossdeepCity_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 23,13 | `MOVEMENT_TYPE_WANDER_AROUND` | `MossdeepCity_EventScript_KingsRockBoy` | `0` |
| `LOCALID_MOSSDEEP_GRUNT_1` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 44,23 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA` |
| `LOCALID_MOSSDEEP_GRUNT_2` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 44,24 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA` |
| `LOCALID_MOSSDEEP_GRUNT_3` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 44,25 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA` |
| `LOCALID_MOSSDEEP_GRUNT_4` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 44,26 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA` |
| `LOCALID_MOSSDEEP_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 45,25 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 19,25 | `MOVEMENT_TYPE_WALK_IN_PLACE_DOWN` | `MossdeepCity_EventScript_DynamicPunchTutor` | `0` |
| `LOCALID_MOSSDEEP_SCOTT` | `OBJ_EVENT_GFX_SCOTT` | 61,29 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `MossdeepCity_EventScript_Scott` | `FLAG_HIDE_MOSSDEEP_CITY_SCOTT` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 31,29 | `MOVEMENT_TYPE_WALK_IN_PLACE_DOWN` | `MossdeepCity_EventScript_BlackBelt` | `0` |

## Warps (10)
- #0 (28,9) → `MAP_MOSSDEEP_CITY_HOUSE1` warp #0
- #1 (38,9) → `MAP_MOSSDEEP_CITY_GYM` warp #0
- #2 (28,16) → `MAP_MOSSDEEP_CITY_POKEMON_CENTER_1F` warp #0
- #3 (67,25) → `MAP_MOSSDEEP_CITY_HOUSE2` warp #0
- #4 (37,18) → `MAP_MOSSDEEP_CITY_MART` warp #0
- #5 (49,6) → `MAP_MOSSDEEP_CITY_HOUSE3` warp #0
- #6 (19,10) → `MAP_MOSSDEEP_CITY_STEVENS_HOUSE` warp #0
- #7 (18,16) → `MAP_MOSSDEEP_CITY_HOUSE4` warp #1
- #8 (64,15) → `MAP_MOSSDEEP_CITY_SPACE_CENTER_1F` warp #0
- #9 (36,24) → `MAP_MOSSDEEP_CITY_GAME_CORNER_1F` warp #0

## Coord events / triggers (10)
- (25,25) → `MossdeepCity_EventScript_VisitedMossdeep` (if `VAR_TEMP_1` == `0`)
- (26,25) → `MossdeepCity_EventScript_VisitedMossdeep` (if `VAR_TEMP_1` == `0`)
- (32,27) → `MossdeepCity_EventScript_VisitedMossdeep` (if `VAR_TEMP_1` == `0`)
- (33,27) → `MossdeepCity_EventScript_VisitedMossdeep` (if `VAR_TEMP_1` == `0`)
- (42,21) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)
- (41,22) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)
- (41,23) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)
- (41,24) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)
- (40,25) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)
- (40,26) → `MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter` (if `VAR_MOSSDEEP_CITY_STATE` == `1`)

## BG events / signs (8)
- (25,16) [sign] → `MossdeepCity_EventScript_CitySign`
- (34,9) [sign] → `MossdeepCity_EventScript_GymSign`
- (29,16) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (38,18) [sign] → `Common_EventScript_ShowPokemartSign`
- (66,16) [sign] → `MossdeepCity_EventScript_SpaceCenterSign`
- (30,16) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (39,18) [sign] → `Common_EventScript_ShowPokemartSign`
- (57,21) [sign] → `MossdeepCity_EventScript_WhiteRock`

## Referenced flags (9)
- `FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA`
- `FLAG_MOSSDEEP_GYM_SWITCH_1`
- `FLAG_MOSSDEEP_GYM_SWITCH_2`
- `FLAG_MOSSDEEP_GYM_SWITCH_3`
- `FLAG_MOSSDEEP_GYM_SWITCH_4`
- `FLAG_RECEIVED_HM_DIVE`
- `FLAG_RECEIVED_KINGS_ROCK`
- `FLAG_SYS_WEATHER_CTRL`
- `FLAG_VISITED_MOSSDEEP_CITY`

## Referenced variables (6)
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_MOSSDEEP_CITY_STATE`
- `VAR_RESULT`
- `VAR_SCOTT_STATE`
- `VAR_TEMP_1`

## Scripts (34)
### MossdeepCity_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, MossdeepCity_OnTransition
```
### MossdeepCity_OnTransition
```
clearflag FLAG_MOSSDEEP_GYM_SWITCH_1
clearflag FLAG_MOSSDEEP_GYM_SWITCH_2
clearflag FLAG_MOSSDEEP_GYM_SWITCH_3
clearflag FLAG_MOSSDEEP_GYM_SWITCH_4
call_if_set FLAG_SYS_WEATHER_CTRL, Common_EventScript_SetAbnormalWeather
end
```
### MossdeepCity_EventScript_PokefanF
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_HM_DIVE, MossdeepCity_EventScript_PokefanFMagmaGone
msgbox MossdeepCity_Text_SpaceCenterReceivedLetter, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_PokefanFMagmaGone
```
msgbox MossdeepCity_Text_SpaceCenterLaunchingRockets, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_Sailor
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_HM_DIVE, MossdeepCity_EventScript_SailorMagmaGone
msgbox MossdeepCity_Text_MossdeepTargetedByMagma, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_SailorMagmaGone
```
msgbox MossdeepCity_Text_FeelReliefOnLand, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_NinjaBoy
```
msgbox MossdeepCity_Text_WailmerWatching, MSGBOX_NPC
end
```
### MossdeepCity_EventScript_ExpertM
```
msgbox MossdeepCity_Text_LifeNeedsSeaToLive, MSGBOX_NPC
end
```
### MossdeepCity_EventScript_Girl
```
msgbox MossdeepCity_Text_NiceIfWorldCoveredByFlowers, MSGBOX_NPC
end
```
### MossdeepCity_EventScript_Woman
```
msgbox MossdeepCity_Text_SpecialSpaceCenterRock, MSGBOX_NPC
end
```
### MossdeepCity_EventScript_WhiteRock
```
msgbox MossdeepCity_Text_ItsAWhiteRock, MSGBOX_SIGN
end
```
### MossdeepCity_EventScript_GymSign
```
msgbox MossdeepCity_Text_GymSign, MSGBOX_SIGN
end
```
### MossdeepCity_EventScript_CitySign
```
msgbox MossdeepCity_Text_CitySign, MSGBOX_SIGN
end
```
### MossdeepCity_EventScript_SpaceCenterSign
```
msgbox MossdeepCity_Text_SpaceCenterSign, MSGBOX_SIGN
end
```
### MossdeepCity_EventScript_VisitedMossdeep
```
setflag FLAG_VISITED_MOSSDEEP_CITY
setvar VAR_TEMP_1, 1
end
```
### MossdeepCity_EventScript_TeamMagmaEnterSpaceCenter
```
lockall
applymovement LOCALID_MOSSDEEP_MAXIE, MossdeepCity_Movement_MaxieGestureToSpaceCenter
waitmovement 0
applymovement LOCALID_MOSSDEEP_GRUNT_1, MossdeepCity_Movement_GruntFaceSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_2, MossdeepCity_Movement_GruntFaceSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_3, MossdeepCity_Movement_GruntFaceSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_4, MossdeepCity_Movement_GruntFaceSpaceCenter
waitmovement 0
applymovement LOCALID_MOSSDEEP_MAXIE, MossdeepCity_Movement_MaxieEnterSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_1, MossdeepCity_Movement_Grunt1EnterSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_2, MossdeepCity_Movement_Grunt2EnterSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_3, MossdeepCity_Movement_Grunt3EnterSpaceCenter
applymovement LOCALID_MOSSDEEP_GRUNT_4, MossdeepCity_Movement_Grunt4EnterSpaceCenter
waitmovement 0
removeobject LOCALID_MOSSDEEP_MAXIE
removeobject LOCALID_MOSSDEEP_GRUNT_1
removeobject LOCALID_MOSSDEEP_GRUNT_2
removeobject LOCALID_MOSSDEEP_GRUNT_3
removeobject LOCALID_MOSSDEEP_GRUNT_4
delay 30
setvar VAR_MOSSDEEP_CITY_STATE, 2
setflag FLAG_HIDE_MOSSDEEP_CITY_TEAM_MAGMA
releaseall
end
```
### MossdeepCity_Movement_MaxieGestureToSpaceCenter
```
delay_16
face_right
delay_16
delay_16
delay_16
delay_16
face_left
delay_16
delay_16
step_end
```
### MossdeepCity_Movement_GruntFaceSpaceCenter
```
face_right
delay_16
delay_16
delay_16
step_end
```
### MossdeepCity_Movement_MaxieEnterSpaceCenter
```
walk_down
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### MossdeepCity_Movement_Grunt1EnterSpaceCenter
```
delay_16
delay_8
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### MossdeepCity_Movement_Grunt2EnterSpaceCenter
```
delay_16
delay_8
walk_down
walk_down
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### MossdeepCity_Movement_Grunt3EnterSpaceCenter
```
delay_16
delay_8
walk_down
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### MossdeepCity_Movement_Grunt4EnterSpaceCenter
```
delay_16
delay_8
walk_right
walk_right
walk_right
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### MossdeepCity_EventScript_Man
```
lock
faceplayer
msgbox MossdeepCity_Text_SurfExhilarating, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MossdeepCity_EventScript_KingsRockBoy
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_KINGS_ROCK, MossdeepCity_EventScript_ReceivedKingsRock
msgbox MossdeepCity_Text_WantKingsRockStevenGaveMe, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MossdeepCity_EventScript_DeclineKingsRock
msgbox MossdeepCity_Text_YouCanKeepIt, MSGBOX_DEFAULT
giveitem ITEM_KINGS_ROCK
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_KINGS_ROCK
release
end
```
### MossdeepCity_EventScript_ReceivedKingsRock
```
msgbox MossdeepCity_Text_StevensHouseOverThere, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_DeclineKingsRock
```
msgbox MossdeepCity_Text_WhatToDoWithWeirdRock, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_EventScript_BlackBelt
```
msgbox MossdeepCity_Text_SootopolisNewGymLeader, MSGBOX_NPC
end
```
### MossdeepCity_EventScript_Scott
```
lock
faceplayer
msgbox MossdeepCity_Text_ScottSomethingWrongWithTown, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FACING, DIR_NORTH, MossdeepCity_EventScript_ScottExitNorth
call_if_eq VAR_FACING, DIR_EAST, MossdeepCity_EventScript_ScottExitEast
addvar VAR_SCOTT_STATE, 1
removeobject LOCALID_MOSSDEEP_SCOTT
release
end
```
### MossdeepCity_EventScript_ScottExitNorth
```
applymovement LOCALID_PLAYER, MossdeepCity_Movement_PlayerWatchScottExit
applymovement LOCALID_MOSSDEEP_SCOTT, MossdeepCity_Movement_ScottExitNorth
waitmovement 0
return
```
### MossdeepCity_EventScript_ScottExitEast
```
applymovement LOCALID_PLAYER, MossdeepCity_Movement_PlayerWatchScottExit
applymovement LOCALID_MOSSDEEP_SCOTT, MossdeepCity_Movement_ScottExitEast
waitmovement 0
return
```
### MossdeepCity_Movement_PlayerWatchScottExit
```
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### MossdeepCity_Movement_ScottExitNorth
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
### MossdeepCity_Movement_ScottExitEast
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

## Texts (19)
### MossdeepCity_Text_WantKingsRockStevenGaveMe
```
I got this from STEVEN, but I don't\nknow what it's good for.\pI think it's called KING'S ROCK.\nDo you want it?$
```
### MossdeepCity_Text_YouCanKeepIt
```
Why would you want it?\nYou're weird.\pYou can keep it, but keep it a secret\nfrom STEVEN.$
```
### MossdeepCity_Text_StevensHouseOverThere
```
STEVEN's house is right over there!$
```
### MossdeepCity_Text_WhatToDoWithWeirdRock
```
Yeah, you think so, too! What are you\nsupposed to do with some weird rock?$
```
### MossdeepCity_Text_WailmerWatching
```
Around MOSSDEEP, you can see wild\nWAILMER.\pIt's called, uh…\nWhat was it now…\pWAI, WAI, WAI…\pWAILMER watching!$
```
### MossdeepCity_Text_SpaceCenterReceivedLetter
```
The island's SPACE CENTER has been\nlaunching huge rockets.\pThere's been some kind of an uproar\nover a letter they received recently.$
```
### MossdeepCity_Text_SpaceCenterLaunchingRockets
```
The island's SPACE CENTER has been\nlaunching huge rockets.$
```
### MossdeepCity_Text_MossdeepTargetedByMagma
```
I heard from a SAILOR buddy that\nTEAM AQUA set up shop in LILYCOVE.\pI also heard that someone came along\nand wiped the floor with them!\pBut MOSSDEEP here's been targeted\nby that TEAM MAGMA.\pIf you want to know what they're up to,\ngo visit the SPACE CENTER.$
```
### MossdeepCity_Text_FeelReliefOnLand
```
I'm a SAILOR, so the sea's obviously\nmore important to me.\pBut you know? When I get back on land\nafter a long voyage, I do feel relief!$
```
### MossdeepCity_Text_NiceIfWorldCoveredByFlowers
```
Wouldn't it be nice?\pIf the whole world was covered in\nplants and flowers like this island?$
```
### MossdeepCity_Text_LifeNeedsSeaToLive
```
All life needs the sea to live, even\nthough it makes its home on the land.\pLife, having run its course, becomes\nsoil and returns to the land.\pAnd the sea is always connected to\nthe land.\pYes, like the very shoreline here.$
```
### MossdeepCity_Text_SurfExhilarating
```
A voyage on a ship is fine.\pBut crossing the sea with POKéMON\nusing SURF…\pNow that's an exhilarating trip!\nWouldn't you agree, youngster?$
```
### MossdeepCity_Text_SpecialSpaceCenterRock
```
This rock has a special meaning to\nthe people at the SPACE CENTER.\pThey put it here as their wish for\ntheir rockets to fly safely.\pWhen you make a wish, what do you use?\nDo you wish upon a star?\pI use a wish tag to make it happen.\nThat's what I do.$
```
### MossdeepCity_Text_ItsAWhiteRock
```
It's a white rock.$
```
### MossdeepCity_Text_GymSign
```
MOSSDEEP CITY POKéMON GYM\nLEADERS: LIZA & TATE\p“The mystic combination!”$
```
### MossdeepCity_Text_CitySign
```
MOSSDEEP CITY\n“Our slogan: Cherish POKéMON!”$
```
### MossdeepCity_Text_SpaceCenterSign
```
MOSSDEEP SPACE CENTER\n“The closest place to space.”$
```
### MossdeepCity_Text_ScottSomethingWrongWithTown
```
SCOTT: {PLAYER}{KUN}, feeling good?\nI'm doing great!\pI'd heard MOSSDEEP's GYM LEADER is\npretty strong, so I decided to come\ltake a look-see for myself.\pBut there's something wrong about\nthis town.\pPeople are going on about a warning\nletter and the SPACE CENTER…\pI don't think it concerns me in any\nway, though.$
```
### MossdeepCity_Text_SootopolisNewGymLeader
```
Ahh… It feels great letting the waves\nwash over my feet…\pSpeaking of the waves, you know that\nisland city SOOTOPOLIS?\pI think the GYM there had a new\nLEADER come in.\pPeople tell me the new LEADER once\nmentored WALLACE.$
```

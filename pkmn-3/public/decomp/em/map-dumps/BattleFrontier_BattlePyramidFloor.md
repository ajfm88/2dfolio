# BattleFrontier_BattlePyramidFloor

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR`
- **music**: `MUS_NONE`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (16 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 0,0 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 1,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 2,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 3,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 4,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 5,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 6,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 7,0 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 0,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 1,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 3,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 4,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 5,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 6,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 7,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL` | 2,1 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `0` |

## Referenced variables (9)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_RESULT`
- `VAR_TEMP_CHALLENGE_STATUS`
- `VAR_TEMP_D`
- `VAR_TEMP_F`
- `VAR_TEMP_PLAYING_PYRAMID_MUSIC`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_IncrementWinStreak`

## Scripts (19)
### BattleFrontier_BattlePyramidFloor_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattlePyramidFloor_OnResume
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePyramidFloor_OnFrame
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_BattlePyramidFloor_OnTransition
```
### BattleFrontier_BattlePyramidFloor_OnFrame
```
map_script_2 VAR_TEMP_D, 1, BattleFrontier_BattlePyramidFloor_EventScript_UpdateLight
map_script_2 VAR_TEMP_PLAYING_PYRAMID_MUSIC, 0, BattleFrontier_BattlePyramidFloor_EventScript_PlayPyramidMusic
map_script_2 VAR_TEMP_F, 1, BattleFrontier_BattlePyramidFloor_EventScript_ShowMapName
```
### BattleFrontier_BattlePyramidFloor_EventScript_UpdateLight
```
lockall
setvar VAR_0x8004, BATTLE_PYRAMID_FUNC_UPDATE_LIGHT
setvar VAR_0x8005, 4
setvar VAR_0x8006, PYRAMID_LIGHT_INCR_RADIUS
setvar VAR_0x8007, SE_SAVE
setvar VAR_RESULT, 0
```
### BattleFrontier_BattlePyramidFloor_EventScript_UpdateLightLoop
```
special CallBattlePyramidFunction
delay 2
goto_if_ne VAR_RESULT, 2, BattleFrontier_BattlePyramidFloor_EventScript_UpdateLightLoop
setvar VAR_TEMP_D, 0
releaseall
end
```
### BattleFrontier_BattlePyramidFloor_EventScript_ShowMapName
```
special ShowMapNamePopup
setvar VAR_TEMP_F, 0
end
```
### BattleFrontier_BattlePyramidFloor_EventScript_PlayPyramidMusic
```
playbgm MUS_B_PYRAMID, FALSE
setvar VAR_TEMP_PLAYING_PYRAMID_MUSIC, 1
end
```
### BattleFrontier_BattlePyramidFloor_OnResume
```
pyramid_setfloorpal
frontier_getstatus
switch VAR_TEMP_CHALLENGE_STATUS
case 0, BattleFrontier_BattlePyramidFloor_EventScript_ReadyChallenge
case CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePyramid_EventScript_WarpToLobby
case CHALLENGE_STATUS_PAUSED, BattleFrontier_BattlePyramidFloor_EventScript_ReadyChallenge
frontier_get FRONTIER_DATA_BATTLE_OUTCOME
goto_if_eq VAR_RESULT, B_OUTCOME_RAN, BattleFrontier_BattlePyramidFloor_EventScript_ResetParty
goto_if_eq VAR_RESULT, B_OUTCOME_PLAYER_TELEPORTED, BattleFrontier_BattlePyramidFloor_EventScript_ResetParty
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePyramidFloor_EventScript_ResetParty
goto_if_eq VAR_RESULT, B_OUTCOME_LOST, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
goto_if_eq VAR_RESULT, B_OUTCOME_DREW, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
goto_if_eq VAR_RESULT, B_OUTCOME_FORFEITED, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
frontier_isbattletype BATTLE_TYPE_TRAINER  @ VAR_RESULT seems to be ignored here
setvar VAR_TEMP_D, 1
```
### BattleFrontier_BattlePyramidFloor_EventScript_ResetParty
```
pyramid_resetparty
end
```
### BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST
pyramid_set PYRAMID_DATA_TRAINER_FLAGS, 255
```
### BattleFrontier_BattlePyramid_EventScript_WarpToLobby
```
pyramid_updatelight 0, PYRAMID_LIGHT_SET_RADIUS
pyramid_clearhelditems
special HealPlayerParty
warpsilent MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_LOBBY, 7, 13
waitstate
end
```
### BattleFrontier_BattlePyramidFloor_EventScript_ReadyChallenge
```
pyramid_save CHALLENGE_STATUS_SAVING
special SavePlayerParty
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
pyramid_settrainers
frontier_setpartyorder FRONTIER_PARTY_SIZE
setvar VAR_TEMP_F, 1
end
```
### BattleFrontier_BattlePyramidFloor_OnTransition
```
call BattleFrontier_BattlePyramidFloor_EventScript_SetLightRadius
setvar VAR_TEMP_F, 1
end
```
### BattleFrontier_BattlePyramidFloor_EventScript_SetLightRadius
```
pyramid_updatelight 32, PYRAMID_LIGHT_SET_RADIUS
return
```
### BattlePyramid_WarpToNextFloor
```
call BattleFrontier_EventScript_IncrementWinStreak
frontier_get FRONTIER_DATA_BATTLE_NUM  @ Floor number
addvar VAR_RESULT, 1
frontier_set FRONTIER_DATA_BATTLE_NUM, VAR_RESULT
goto_if_eq VAR_RESULT, 7, BattlePyramid_WarpToTop
pyramid_seedfloor
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_RESULT, 0
warp MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR, 1, 1
waitstate
end
```
### BattlePyramid_WarpToTop
```
warp MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_TOP, 17, 17
waitstate
end
```
### BattlePyramid_TrainerBattle
```
trainerbattle TRAINER_BATTLE_PYRAMID, TRAINER_PHILLIP, LOCALID_NONE, BattleFacility_TrainerBattle_PlaceholderText, BattleFacility_TrainerBattle_PlaceholderText
pyramid_showhint
waitmessage
waitbuttonpress
closemessage
releaseall
end
```
### BattlePyramid_FindItemBall
```
pyramid_setitem
callstd STD_FIND_ITEM
goto_if_eq VAR_0x8007, 0, BattlePyramid_FindItemBallEnd
pyramid_hideitem
```
### BattlePyramid_FindItemBallEnd
```
end
```
### BattlePyramid_Retire
```
goto BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
```

## Texts (129)
### BattleFacility_TrainerBattle_PlaceholderText
```
This is a sample message.$
```
### gText_BattlePyramidConfirmRest
```
Your BATTLE PYRAMID quest will be\nsaved so that you may quit for now.\lIs that okay?$
```
### gText_BattlePyramidConfirmRetire
```
Are you sure you want to quit your\nPYRAMID quest?$
```
### BattlePyramid_Text_ExitHintUp1
```
This floor's exit is in\nthat direction: {UP_ARROW}$
```
### BattlePyramid_Text_ExitHintLeft1
```
This floor's exit is in\nthat direction: {LEFT_ARROW}$
```
### BattlePyramid_Text_ExitHintRight1
```
This floor's exit is in\nthat direction: {RIGHT_ARROW}$
```
### BattlePyramid_Text_ExitHintDown1
```
This floor's exit is in\nthat direction: {DOWN_ARROW}$
```
### BattlePyramid_Text_ExitHintUp2
```
The exit on this floor is in\nthe {UP_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintLeft2
```
The exit on this floor is in\nthe {LEFT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintRight2
```
The exit on this floor is in\nthe {RIGHT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintDown2
```
The exit on this floor is in\nthe {DOWN_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintUp3
```
The exit is over\nthat {UP_ARROW} way.$
```
### BattlePyramid_Text_ExitHintLeft3
```
The exit is over\nthat {LEFT_ARROW} way.$
```
### BattlePyramid_Text_ExitHintRight3
```
The exit is over\nthat {RIGHT_ARROW} way.$
```
### BattlePyramid_Text_ExitHintDown3
```
The exit is over\nthat {DOWN_ARROW} way.$
```
### BattlePyramid_Text_ExitHintUp4
```
On this floor, the exit is somewhere\nin the {UP_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintLeft4
```
On this floor, the exit is somewhere\nin the {LEFT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintRight4
```
On this floor, the exit is somewhere\nin the {RIGHT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintDown4
```
On this floor, the exit is somewhere\nin the {DOWN_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintUp5
```
The exit?\nIt's that {UP_ARROW} way.$
```
### BattlePyramid_Text_ExitHintLeft5
```
The exit?\nIt's that {LEFT_ARROW} way.$
```
### BattlePyramid_Text_ExitHintRight5
```
The exit?\nIt's that {RIGHT_ARROW} way.$
```
### BattlePyramid_Text_ExitHintDown5
```
The exit?\nIt's that {DOWN_ARROW} way.$
```
### BattlePyramid_Text_ExitHintUp6
```
The exit happens to be in\nthe {UP_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintLeft6
```
The exit happens to be in\nthe {LEFT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintRight6
```
The exit happens to be in\nthe {RIGHT_ARROW} direction.$
```
### BattlePyramid_Text_ExitHintDown6
```
The exit happens to be in\nthe {DOWN_ARROW} direction.$
```
### BattlePyramid_Text_EightItemsRemaining1
```
Are you looking for items?\pThere are eight items left to\nbe found.$
```
### BattlePyramid_Text_SevenItemsRemaining1
```
Are you looking for items?\pThere are seven items left to\nbe found.$
```
### BattlePyramid_Text_SixItemsRemaining1
```
Are you looking for items?\pThere are six items left to\nbe found.$
```
### BattlePyramid_Text_FiveItemsRemaining1
```
Are you looking for items?\pThere are five items left to\nbe found.$
```
### BattlePyramid_Text_FourItemsRemaining1
```
Are you looking for items?\pThere are four items left to\nbe found.$
```
### BattlePyramid_Text_ThreeItemsRemaining1
```
Are you looking for items?\pThere are three items left to\nbe found.$
```
### BattlePyramid_Text_TwoItemsRemaining1
```
Are you looking for items?\pThere are two items left to\nbe found.$
```
### BattlePyramid_Text_OneItemRemaining1
```
Are you looking for items?\pThere is one item left to\nbe found.$
```
### BattlePyramid_Text_ZeroItemsRemaining1
```
Are you looking for items?\pThere isn't anything left to\nbe found!$
```
### BattlePyramid_Text_EightItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are eight items\nlying around here.$
```
### BattlePyramid_Text_SevenItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are seven items left\nlying around here.$
```
### BattlePyramid_Text_SixItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are six items left\nlying around here.$
```
### BattlePyramid_Text_FiveItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are five items left\nlying around here.$
```
### BattlePyramid_Text_FourItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are four items left\nlying around here.$
```
### BattlePyramid_Text_ThreeItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are three items left\nlying around here.$
```
### BattlePyramid_Text_TwoItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere are two items left\nlying around here.$
```
### BattlePyramid_Text_OneItemRemaining2
```
Because you won, I'll tell you\na little secret!\pThere is just one item\nlying around here.$
```
### BattlePyramid_Text_ZeroItemsRemaining2
```
Because you won, I'll tell you\na little secret!\pThere isn't anything left\nlying around here.$
```
### BattlePyramid_Text_EightItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are eight items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_SevenItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are seven items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_SixItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are six items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_FiveItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are five items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_FourItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are four items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_ThreeItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are three items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_TwoItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are two items left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_OneItemRemaining3
```
How's your stock of items holding up?\pI reckon there's but one item left\nwaiting to be found on this floor.$
```
### BattlePyramid_Text_ZeroItemsRemaining3
```
How's your stock of items holding up?\pI reckon there are no more items\nwaiting to be found on this floor.\lYou take care now!$
```
### BattlePyramid_Text_EightItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be eight more\nitems on the ground.$
```
### BattlePyramid_Text_SevenItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be seven more\nitems on the ground.$
```
### BattlePyramid_Text_SixItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be six more\nitems on the ground.$
```
### BattlePyramid_Text_FiveItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be five more\nitems on the ground.$
```
### BattlePyramid_Text_FourItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be four more\nitems on the ground.$
```
### BattlePyramid_Text_ThreeItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be three more\nitems on the ground.$
```
### BattlePyramid_Text_TwoItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be two more\nitems on the ground.$
```
### BattlePyramid_Text_OneItemRemaining4
```
You're strong, so you've earned\na hint!\pThere appears to be only one more\nitem on the ground.$
```
### BattlePyramid_Text_ZeroItemsRemaining4
```
You're strong, so you've earned\na hint!\pThere appear to be no more\nitems on the ground.$
```
### BattlePyramid_Text_EightItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are eight items…$
```
### BattlePyramid_Text_SevenItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are seven items…$
```
### BattlePyramid_Text_SixItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are six items…$
```
### BattlePyramid_Text_FiveItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are five items…$
```
### BattlePyramid_Text_FourItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are four items…$
```
### BattlePyramid_Text_ThreeItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are three items…$
```
### BattlePyramid_Text_TwoItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are two items…$
```
### BattlePyramid_Text_OneItemRemaining5
```
On this floor of the PYRAMID,\nI hear there is one item…$
```
### BattlePyramid_Text_ZeroItemsRemaining5
```
On this floor of the PYRAMID,\nI hear there are no items…$
```
### BattlePyramid_Text_EightItemsRemaining6
```
Have you collected any items?\pI believe there are eight more\nitems on this floor.$
```
### BattlePyramid_Text_SevenItemsRemaining6
```
Have you collected any items?\pI believe there are seven more\nitems on this floor.$
```
### BattlePyramid_Text_SixItemsRemaining6
```
Have you collected any items?\pI believe there are six more\nitems on this floor.$
```
### BattlePyramid_Text_FiveItemsRemaining6
```
Have you collected any items?\pI believe there are five more\nitems on this floor.$
```
### BattlePyramid_Text_FourItemsRemaining6
```
Have you collected any items?\pI believe there are four more\nitems on this floor.$
```
### BattlePyramid_Text_ThreeItemsRemaining6
```
Have you collected any items?\pI believe there are three more\nitems on this floor.$
```
### BattlePyramid_Text_TwoItemsRemaining6
```
Have you collected any items?\pI believe there are two more\nitems on this floor.$
```
### BattlePyramid_Text_OneItemRemaining6
```
Have you collected any items?\pI believe there is one more\nitem on this floor.$
```
### BattlePyramid_Text_ZeroItemsRemaining6
```
Have you collected any items?\pI believe there are no more\nitems on this floor.$
```
### BattlePyramid_Text_SevenTrainersRemaining1
```
You were really awesome!\pBut there are still seven tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_SixTrainersRemaining1
```
You were really awesome!\pBut there are still six tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_FiveTrainersRemaining1
```
You were really awesome!\pBut there are still five tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_FourTrainersRemaining1
```
You were really awesome!\pBut there are still four tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_ThreeTrainersRemaining1
```
You were really awesome!\pBut there are still three tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_TwoTrainersRemaining1
```
You were really awesome!\pBut there are still two tough\nTRAINERS other than me!$
```
### BattlePyramid_Text_OneTrainersRemaining1
```
You were really awesome!\pBut there's still one tough\nTRAINER other than me!$
```
### BattlePyramid_Text_ZeroTrainersRemaining1
```
You were really awesome!\pThere's no one left that\ncan beat you!$
```
### BattlePyramid_Text_SevenTrainersRemaining2
```
This is so upsetting!\pBut there are seven TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_SixTrainersRemaining2
```
This is so upsetting!\pBut there are six TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_FiveTrainersRemaining2
```
This is so upsetting!\pBut there are five TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_FourTrainersRemaining2
```
This is so upsetting!\pBut there are four TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_ThreeTrainersRemaining2
```
This is so upsetting!\pBut there are three TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_TwoTrainersRemaining2
```
This is so upsetting!\pBut there are two TRAINERS left!\nSomeone will humble you!$
```
### BattlePyramid_Text_OneTrainersRemaining2
```
This is so upsetting!\pBut there's one TRAINER left!\nI'm sure you will be humbled!$
```
### BattlePyramid_Text_ZeroTrainersRemaining2
```
This is so upsetting!\pBut there are no more TRAINERS\nwho can engage you!$
```
### BattlePyramid_Text_SevenTrainersRemaining3
```
That's pretty impressive!\pBut there are seven more TRAINERS\non this floor. Can you beat them all?$
```
### BattlePyramid_Text_SixTrainersRemaining3
```
That's pretty impressive!\pBut there are six more TRAINERS\non this floor. Can you beat them all?$
```
### BattlePyramid_Text_FiveTrainersRemaining3
```
That's pretty impressive!\pBut there are five more TRAINERS\non this floor. Can you beat them all?$
```
### BattlePyramid_Text_FourTrainersRemaining3
```
That's pretty impressive!\pBut there are four more TRAINERS\non this floor. Can you beat them all?$
```
### BattlePyramid_Text_ThreeTrainersRemaining3
```
That's pretty impressive!\pBut there are three more TRAINERS\non this floor. Can you beat them all?$
```
### BattlePyramid_Text_TwoTrainersRemaining3
```
That's pretty impressive!\pBut there are two more TRAINERS\non this floor. Can you beat them both?$
```
### BattlePyramid_Text_OneTrainersRemaining3
```
That's pretty impressive!\pBut there's still one more TRAINER\non this floor. Can you prevail?$
```
### BattlePyramid_Text_ZeroTrainersRemaining3
```
That's pretty impressive!\pYou've gone through all the TRAINERS\non this floor.$
```
### BattlePyramid_Text_SevenTrainersRemaining4
```
Maybe you could sweep through\nthe seven TRAINERS left on this floor.$
```
### BattlePyramid_Text_SixTrainersRemaining4
```
Maybe you could sweep through\nthe six TRAINERS left on this floor.$
```
### BattlePyramid_Text_FiveTrainersRemaining4
```
Maybe you could sweep through\nthe five TRAINERS left on this floor.$
```
### BattlePyramid_Text_FourTrainersRemaining4
```
Maybe you could sweep through\nthe four TRAINERS left on this floor.$
```
### BattlePyramid_Text_ThreeTrainersRemaining4
```
Maybe you could sweep through\nthe three TRAINERS left on this floor.$
```
### BattlePyramid_Text_TwoTrainersRemaining4
```
Maybe you could sweep through\nthe two TRAINERS left on this floor.$
```
### BattlePyramid_Text_OneTrainersRemaining4
```
Maybe you could complete your sweep\nwith the one TRAINER left on this floor.$
```
### BattlePyramid_Text_ZeroTrainersRemaining4
```
There isn't a single person left who\ncan defeat you now…$
```
### BattlePyramid_Text_SevenTrainersRemaining5
```
You may have what it takes to beat\nthe seven expert TRAINERS who remain.$
```
### BattlePyramid_Text_SixTrainersRemaining5
```
You may have what it takes to beat\nthe six expert TRAINERS who remain.$
```
### BattlePyramid_Text_FiveTrainersRemaining5
```
You may have what it takes to beat\nthe five expert TRAINERS who remain.$
```
### BattlePyramid_Text_FourTrainersRemaining5
```
You may have what it takes to beat\nthe four expert TRAINERS who remain.$
```
### BattlePyramid_Text_ThreeTrainersRemaining5
```
You may have what it takes to beat\nthe three expert TRAINERS who remain.$
```
### BattlePyramid_Text_TwoTrainersRemaining5
```
You may have what it takes to beat\nthe two expert TRAINERS who remain.$
```
### BattlePyramid_Text_OneTrainersRemaining5
```
You may have what it takes to beat\nthe one expert TRAINER who remains.$
```
### BattlePyramid_Text_ZeroTrainersRemaining5
```
Your skills are beyond reproach.\pThere are no more TRAINERS here\nwho have any chance of beating you.$
```
### BattlePyramid_Text_SevenTrainersRemaining6
```
Can you keep winning against\nthe seven remaining TRAINERS?$
```
### BattlePyramid_Text_SixTrainersRemaining6
```
Can you keep winning against\nthe six remaining TRAINERS?$
```
### BattlePyramid_Text_FiveTrainersRemaining6
```
Can you keep winning against\nthe five remaining TRAINERS?$
```
### BattlePyramid_Text_FourTrainersRemaining6
```
Can you keep winning against\nthe four remaining TRAINERS?$
```
### BattlePyramid_Text_ThreeTrainersRemaining6
```
Can you keep winning against\nthe three remaining TRAINERS?$
```
### BattlePyramid_Text_TwoTrainersRemaining6
```
Can you keep winning against\nthe two remaining TRAINERS?$
```
### BattlePyramid_Text_OneTrainersRemaining6
```
Can you keep winning against\nthe last remaining TRAINER?$
```
### BattlePyramid_Text_ZeroTrainersRemaining6
```
There aren't any TRAINERS left that\ncan take you on now…$
```

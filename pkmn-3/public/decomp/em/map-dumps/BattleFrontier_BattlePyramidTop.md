# BattleFrontier_BattlePyramidTop

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_TOP`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_TOP`
- **music**: `MUS_NONE`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PYRAMID_TOP_ATTENDANT` | `OBJ_EVENT_GFX_HIKER` | 17,11 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePyramidTop_EventScript_Attendant` | `0` |
| `LOCALID_BRANDON` | `OBJ_EVENT_GFX_BRANDON` | 17,7 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `0` |

## Coord events / triggers (1)
- (17,9) → `BattleFrontier_BattlePyramidTop_EventScript_BattleBrandon` (if `VAR_TEMP_2` == `0`)

## Referenced variables (9)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_C`
- `VAR_TEMP_CHALLENGE_STATUS`
- `VAR_TEMP_D`
- `VAR_TEMP_F`
- `VAR_TEMP_PLAYING_PYRAMID_MUSIC`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost`
- `BattleFrontier_EventScript_SetBrainObjectGfx`

## Scripts (29)
### BattleFrontier_BattlePyramidTop_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattlePyramidTop_OnResume
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePyramidTop_OnFrame
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_BattlePyramidTop_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattlePyramidTop_OnWarp
```
### BattleFrontier_BattlePyramidTop_OnTransition
```
pyramid_updatelight 200, PYRAMID_LIGHT_SET_RADIUS
setvar VAR_TEMP_F, 1
end
```
### BattleFrontier_BattlePyramidTop_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattlePyramidTop_EventScript_SetUpObjects
```
### BattleFrontier_BattlePyramidTop_EventScript_SetUpObjects
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
goto_if_ne VAR_TEMP_C, 0, BattleFrontier_BattlePyramidTop_EventScript_EndSetUpObjects
setobjectxyperm LOCALID_BRANDON, 0, 0
```
### BattleFrontier_BattlePyramidTop_EventScript_EndSetUpObjects
```
end
```
### BattleFrontier_BattlePyramidTop_OnResume
```
frontier_getbrainstatus
goto_if_eq VAR_RESULT, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattlePyramidTop_EventScript_CheckChallengeStatus
call BattleFrontier_EventScript_SetBrainObjectGfx
```
### BattleFrontier_BattlePyramidTop_EventScript_CheckChallengeStatus
```
copyvar VAR_TEMP_C, VAR_RESULT
frontier_getstatus
switch VAR_TEMP_CHALLENGE_STATUS
case 0, BattleFrontier_BattlePyramidTop_EventScript_ReadyChallenge
case CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePyramid_EventScript_WarpToLobby
case CHALLENGE_STATUS_PAUSED, BattleFrontier_BattlePyramidTop_EventScript_ReadyChallenge
frontier_get FRONTIER_DATA_BATTLE_OUTCOME
goto_if_eq VAR_RESULT, B_OUTCOME_LOST, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
goto_if_eq VAR_RESULT, B_OUTCOME_DREW, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
goto_if_eq VAR_RESULT, B_OUTCOME_FORFEITED, BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
end
```
### BattleFrontier_BattlePyramidTop_OnFrame
```
map_script_2 VAR_TEMP_PLAYING_PYRAMID_MUSIC, 0, BattleFrontier_BattlePyramidTop_EventScript_PlayPyramidMusic
map_script_2 VAR_TEMP_F, 1, BattleFrontier_BattlePyramidTop_EventScript_ShowMapName
```
### BattleFrontier_BattlePyramidTop_EventScript_PlayPyramidMusic
```
playbgm MUS_B_PYRAMID_TOP, FALSE
setvar VAR_TEMP_PLAYING_PYRAMID_MUSIC, 1
end
```
### BattleFrontier_BattlePyramidTop_EventScript_ShowMapName
```
special ShowMapNamePopup
setvar VAR_TEMP_F, 0
end
```
### BattleFrontier_BattlePyramidTop_EventScript_ReadyChallenge
```
pyramid_save CHALLENGE_STATUS_SAVING
special SavePlayerParty
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
pyramid_settrainers
frontier_setpartyorder FRONTIER_PARTY_SIZE
setvar VAR_TEMP_F, 1
end
```
### BattleFrontier_BattlePyramidTop_EventScript_Attendant
```
lock
faceplayer
goto_if_ne VAR_TEMP_D, 0, BattleFrontier_BattlePyramidTop_EventScript_StepForwardWhenReady
goto_if_ne VAR_TEMP_C, FRONTIER_BRAIN_NOT_READY, BattleFrontier_BattlePyramidTop_EventScript_BrandonHereMoveAside
msgbox BattleFrontier_BattlePyramidTop_Text_ReachedSummitUpYouGo, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PYRAMID_TOP_ATTENDANT, BattleFrontier_BattlePyramidTop_Movement_AttendantMoveAside
waitmovement 0
applymovement LOCALID_PLAYER, BattleFrontier_BattlePyramidTop_Movement_PlayerClimbToTop
waitmovement 0
applymovement LOCALID_PYRAMID_TOP_ATTENDANT, BattleFrontier_BattlePyramidTop_Movement_AttendantBlockPath
waitmovement 0
message BattleFrontier_BattlePyramidTop_Text_PlayerConqueredPyramid
waitmessage
playfanfare MUS_OBTAIN_B_POINTS
waitfanfare
closemessage
```
### BattleFrontier_BattlePyramidTop_EventScript_WarpToLobbyWon
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_WON
warp MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_LOBBY, 7, 13
waitstate
end
```
### BattleFrontier_BattlePyramidTop_EventScript_StepForwardWhenReady
```
msgbox BattleFrontier_BattlePyramidTop_Text_StepForwardWhenReady, MSGBOX_DEFAULT
closemessage
end
```
### BattleFrontier_BattlePyramidTop_EventScript_BrandonHereMoveAside
```
msgbox BattleFrontier_BattlePyramidTop_Text_ChiefBeatYouHere, MSGBOX_DEFAULT
applymovement LOCALID_PYRAMID_TOP_ATTENDANT, BattleFrontier_BattlePyramidTop_Movement_AttendantMoveAside
setvar VAR_TEMP_D, 1
closemessage
end
```
### BattleFrontier_BattlePyramidTop_EventScript_BattleBrandon
```
lockall
switch VAR_TEMP_C
case FRONTIER_BRAIN_GOLD, BattleFrontier_BattlePyramidTop_EventScript_BrandonIntroGold
case FRONTIER_BRAIN_STREAK, BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardSilverSpeech
case FRONTIER_BRAIN_STREAK_LONG, BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardGoldSpeech
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardSilverSpeech
special SpawnCameraObject
applymovement LOCALID_CAMERA, BattleFrontier_BattlePyramidTop_Movement_CameraPanUp
waitmovement 0
msgbox BattleFrontier_BattlePyramidTop_Text_ExplorationsAreGrandestAdventure, MSGBOX_DEFAULT
closemessage
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
applymovement LOCALID_BRANDON, BattleFrontier_BattlePyramidTop_Movement_BrandonApproachPlayer
waitmovement 0
msgbox BattleFrontier_BattlePyramidTop_Text_ImPyramidKingBrandon, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidTop_EventScript_BattleBrandonSilver
end
```
### BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardSilverSpeech
```
applymovement LOCALID_BRANDON, BattleFrontier_BattlePyramidTop_Movement_BrandonApproachPlayer
waitmovement 0
```
### BattleFrontier_BattlePyramidTop_EventScript_BattleBrandonSilver
```
msgbox BattleFrontier_BattlePyramidTop_Text_BringCourageToOurBattle, MSGBOX_DEFAULT
call BattleFrontier_BattlePyramidTop_EventScript_DoBrandonBattle
playbgm MUS_B_PYRAMID_TOP, FALSE
goto_if_eq VAR_RESULT, 1, BattleFrontier_BattlePyramidTop_EventScript_DefeatedBrandonSilver
goto BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattlePyramidTop_EventScript_DefeatedBrandonSilver
```
frontier_getsymbols
goto_if_ne VAR_RESULT, 0, BattleFrontier_BattlePyramidTop_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattlePyramidTop_Text_BrandonFrontierPassPlease, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattlePyramidTop_Text_ReceivedBraveSymbol
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattlePyramidTop_Text_LookForwardToNextMeeting, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidTop_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattlePyramidTop_EventScript_BrandonIntroGold
```
frontier_get FRONTIER_DATA_HEARD_BRAIN_SPEECH
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardGoldSpeech
special SpawnCameraObject
applymovement LOCALID_CAMERA, BattleFrontier_BattlePyramidTop_Movement_CameraPanUp
waitmovement 0
msgbox BattleFrontier_BattlePyramidTop_Text_BrandonYouveReturned, MSGBOX_DEFAULT
closemessage
frontier_set FRONTIER_DATA_HEARD_BRAIN_SPEECH
applymovement LOCALID_BRANDON, BattleFrontier_BattlePyramidTop_Movement_BrandonApproachPlayer
waitmovement 0
msgbox BattleFrontier_BattlePyramidTop_Text_MyCourageIsOffMeter, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidTop_EventScript_BattleBrandonGold
end
```
### BattleFrontier_BattlePyramidTop_EventScript_BrandonHeardGoldSpeech
```
applymovement LOCALID_BRANDON, BattleFrontier_BattlePyramidTop_Movement_BrandonApproachPlayer
waitmovement 0
```
### BattleFrontier_BattlePyramidTop_EventScript_BattleBrandonGold
```
msgbox BattleFrontier_BattlePyramidTop_Text_EverythingYouHave, MSGBOX_DEFAULT
call BattleFrontier_BattlePyramidTop_EventScript_DoBrandonBattle
playbgm MUS_B_PYRAMID_TOP, FALSE
goto_if_eq VAR_RESULT, 1, BattleFrontier_BattlePyramidTop_EventScript_DefeatedBrandonGold
goto BattleFrontier_BattlePyramid_EventScript_WarpToLobbyLost
```
### BattleFrontier_BattlePyramidTop_EventScript_DefeatedBrandonGold
```
frontier_getsymbols
goto_if_eq VAR_RESULT, 2, BattleFrontier_BattlePyramidTop_EventScript_WarpToLobbyWon
msgbox BattleFrontier_BattlePyramidTop_Text_BrandonRemarkableHaveThis, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_SYMBOL
message BattleFrontier_BattlePyramidTop_Text_BraveSymbolTookGoldenShine
waitmessage
waitfanfare
frontier_givesymbol
msgbox BattleFrontier_BattlePyramidTop_Text_FarewellForNow, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidTop_EventScript_WarpToLobbyWon
```
### BattleFrontier_BattlePyramidTop_EventScript_DoBrandonBattle
```
closemessage
setvar VAR_0x8004, SPECIAL_BATTLE_PYRAMID
setvar VAR_0x8005, 0
special DoSpecialTrainerBattle
return
```
### BattleFrontier_BattlePyramidTop_Movement_AttendantMoveAside
```
walk_right
walk_in_place_faster_left
step_end
```
### BattleFrontier_BattlePyramidTop_Movement_AttendantBlockPath
```
walk_left
walk_in_place_faster_up
step_end
```
### BattleFrontier_BattlePyramidTop_Movement_PlayerClimbToTop
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_in_place_faster_down
step_end
```
### BattleFrontier_BattlePyramidTop_Movement_BrandonApproachPlayer
```
walk_fast_down
step_end
```
### BattleFrontier_BattlePyramidTop_Movement_CameraPanUp
```
walk_slow_up
walk_slow_up
delay_16
step_end
```

## Texts (16)
### BattleFrontier_BattlePyramidTop_Text_ReachedSummitUpYouGo
```
It is a delight to see you here!\nYou have reached the summit of\lthe BATTLE PYRAMID!\pAbove here is the PYRAMID's\nlookout point.\pIt is a place open only to those\nwho have conquered the PYRAMID.\pNow, please!\nUp you go!$
```
### BattleFrontier_BattlePyramidTop_Text_PlayerConqueredPyramid
```
The PYRAMID's new conqueror!\nLet the name {PLAYER} be known!$
```
### BattleFrontier_BattlePyramidTop_Text_ChiefBeatYouHere
```
It is a delight to see you here!\pUnfortunately, you were second by\na mere fraction of time!\pOur chief has already conquered\nthe PYRAMID ahead of you.\pHowever, my young explorer…\nYou are a TRAINER!\pAssert your power and take the glory\nof the pinnacle from our chief!\pNow, please! When you are ready,\ntake one more step of courage!$
```
### BattleFrontier_BattlePyramidTop_Text_ExplorationsAreGrandestAdventure
```
Young adventurer…\pWouldn't you agree that explorations\nare the grandest of adventures?\pYour own wits!\pYour own strength!\pYour own POKéMON!\pAnd, above all, only your own courage\nto lead you through unknown worlds…$
```
### BattleFrontier_BattlePyramidTop_Text_ImPyramidKingBrandon
```
Aah, yes, indeed this life is grand!\nGrand, it is! Eh?\pI'm BRANDON!\pI'm the PYRAMID KING, which means\nI'm in charge here.\pMost people call me the chief!\pYou coming here means you have\nthat much confidence in yourself,\lam I right?\pHahahah!\nThis should be exciting!$
```
### BattleFrontier_BattlePyramidTop_Text_BringCourageToOurBattle
```
Now, then!\nBring your courage to our battle!$
```
### BattleFrontier_BattlePyramidTop_Text_BrandonFrontierPassPlease
```
BRANDON: Hahahah! Grand it was!\nGrand, yes, indeed!\pWell done! You've earned recognition!\nYour FRONTIER PASS, please!$
```
### BattleFrontier_BattlePyramidTop_Text_ReceivedBraveSymbol
```
The Brave Symbol was embossed on\nthe FRONTIER PASS!$
```
### BattleFrontier_BattlePyramidTop_Text_LookForwardToNextMeeting
```
Young explorer!\nI look forward to our next meeting!$
```
### BattleFrontier_BattlePyramidTop_Text_BrandonYouveReturned
```
BRANDON: …You've finally returned,\nyoung explorer…\pYour love of adventure seems to come\ndeep from within your heart…\pYes… You are exactly as I was in\nmy own youth…\p… … …Ah…\pThe passionate!\pThe dangerous!\pThe desperate!\pThose days of death-defying,\nlife-affirming adventures are back…$
```
### BattleFrontier_BattlePyramidTop_Text_MyCourageIsOffMeter
```
Now, then!\pI sense my own courage is off\nthe meter!$
```
### BattleFrontier_BattlePyramidTop_Text_EverythingYouHave
```
Everything you have!\nI'm braced for it all!$
```
### BattleFrontier_BattlePyramidTop_Text_BrandonRemarkableHaveThis
```
BRANDON: Hahahah!\nRemarkable!\lYes, it's grand, indeed!\pYoung explorer!\pYou've bested me through and through!\nHere! I want you to have this!$
```
### BattleFrontier_BattlePyramidTop_Text_BraveSymbolTookGoldenShine
```
The Brave Symbol took on\na golden shine!$
```
### BattleFrontier_BattlePyramidTop_Text_FarewellForNow
```
Ah, yes! It just goes to show that\nI have much to learn still!\pMay our paths cross again!\nFarewell for now, young explorer!$
```
### BattleFrontier_BattlePyramidTop_Text_StepForwardWhenReady
```
Now, when you are ready, take courage\nand step forward.$
```

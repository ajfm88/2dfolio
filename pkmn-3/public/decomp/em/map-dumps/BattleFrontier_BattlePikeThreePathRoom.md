# BattleFrontier_BattlePikeThreePathRoom

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PIKE_THREE_PATH_ROOM`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PIKE_THREE_PATH_ROOM`
- **music**: `MUS_B_PIKE`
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
| `` | `OBJ_EVENT_GFX_LINK_RECEPTIONIST` | 4,10 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_BattlePikeThreePathRoom_EventScript_Attendant` | `0` |
| `LOCALID_PIKE_HINT_GIVER` | `OBJ_EVENT_GFX_LINK_RECEPTIONIST` | 8,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePikeThreePathRoom_EventScript_HintGiver` | `0` |

## Coord events / triggers (9)
- (2,3) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_LeftRoomWarp` (if `VAR_TEMP_1` == `0`)
- (6,3) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_CenterRoomWarp` (if `VAR_TEMP_1` == `0`)
- (10,3) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_RightRoomWarp` (if `VAR_TEMP_1` == `0`)
- (5,10) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_NoTurningBack` (if `VAR_TEMP_3` == `1`)
- (6,10) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_NoTurningBack` (if `VAR_TEMP_3` == `1`)
- (6,9) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_SetEnteredRoom` (if `VAR_TEMP_2` == `0`)
- (5,9) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_SetEnteredRoom` (if `VAR_TEMP_2` == `0`)
- (7,9) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_SetEnteredRoom` (if `VAR_TEMP_2` == `0`)
- (7,10) → `BattleFrontier_BattlePikeThreePathRoom_EventScript_NoTurningBack` (if `VAR_TEMP_3` == `1`)

## Referenced variables (4)
- `VAR_RESULT`
- `VAR_TEMP_4`
- `VAR_TEMP_5`
- `VAR_TEMP_CHALLENGE_STATUS`

## Scripts (36)
### BattleFrontier_BattlePikeThreePathRoom_MapScripts
```
map_script MAP_SCRIPT_ON_RESUME, BattleFrontier_BattlePikeRoom_OnResume
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePikeThreePathRoom_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattlePikeThreePathRoom_OnWarp
```
### BattleFrontier_BattlePikeThreePathRoom_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattlePikeThreePathRoom_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePikeThreePathRoom_EventScript_WarpToLobby
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattlePikeThreePathRoom_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_5, 0, BattleFrontier_BattlePikeThreePathRoom_EventScript_SetHintRoom
map_script_2 VAR_TEMP_5, 1, BattleFrontier_BattlePikeThreePathRoom_EventScript_GivePikeQueenHint
```
### BattleFrontier_BattlePikeThreePathRoom_OnWarp
```
map_script_2 VAR_TEMP_4, 0, BattleFrontier_BattlePikeThreePathRoom_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_4, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_WarpToLobby
```
warp MAP_BATTLE_FRONTIER_BATTLE_PIKE_LOBBY, 5, 6
waitstate
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_ResumeChallenge
```
lockall
message BattleFrontier_BattlePikeThreePathRoom_Text_AwaitingReturnSaveBeforeResume
waitmessage
pike_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
setvar VAR_TEMP_CHALLENGE_STATUS, 255
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_PleaseEnjoyChallenge, MSGBOX_DEFAULT
closemessage
releaseall
frontier_settrainers
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 99
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_Attendant
```
frontier_get FRONTIER_DATA_BATTLE_NUM  @ Room number
switch VAR_RESULT
case 1, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom1
case 3, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom3
case 5, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom5
case 7, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom7
case 9, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom9
case 11, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom11
case 13, BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom13
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom1
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom1, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom3
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom3, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom5
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom5, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom7
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom7, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom9
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom9, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom11
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom11, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AttendantRoom13
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom13, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AskContinueChallenge
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_ContinueWithChallenge, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattlePikeThreePathRoom_EventScript_AskSaveChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePikeThreePathRoom_EventScript_AskSaveChallenge
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_PauseChallenge
```
frontier_saveparty
message BattleFrontier_BattlePikeThreePathRoom_Text_SavingYourData
waitmessage
special LoadPlayerParty
pike_save CHALLENGE_STATUS_PAUSED
playse SE_SAVE
waitse
fadescreen FADE_TO_BLACK
frontier_reset
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AskSaveChallenge
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_SaveChallengeAndQuit, MSGBOX_YESNO
switch VAR_RESULT
case YES, BattleFrontier_BattlePikeThreePathRoom_EventScript_PauseChallenge
case NO, BattleFrontier_BattlePikeThreePathRoom_EventScript_AskRetireChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePikeThreePathRoom_EventScript_AskRetireChallenge
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AskRetireChallenge
```
message BattleFrontier_BattlePikeThreePathRoom_Text_RetireFromChallenge
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePike_EventScript_Retire
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_SetHintRoom
```
pike_sethintroom
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePikeThreePathRoom_EventScript_SetPikeQueenHint
setvar VAR_TEMP_5, 255
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_SetPikeQueenHint
```
setvar VAR_TEMP_5, 1
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GivePikeQueenHint
```
applymovement LOCALID_PIKE_HINT_GIVER, BattleFrontier_BattlePikeThreePathRoom_Movement_HintGiverApproachPlayer
waitmovement 0
lockall
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_TerrifyingEvent, MSGBOX_DEFAULT
releaseall
applymovement LOCALID_PIKE_HINT_GIVER, BattleFrontier_BattlePikeThreePathRoom_Movement_HintGiverReturnToPos
waitmovement 0
setvar VAR_TEMP_5, 255
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_HintGiver
```
pike_gethint
goto_if_eq VAR_RESULT, PIKE_HINT_BRAIN, BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveBrainHint
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_FindingItDifficultToChoose, MSGBOX_YESNO
switch VAR_RESULT
case YES, BattleFrontier_BattlePikeThreePathRoom_EventScript_AcceptHint
case NO, BattleFrontier_BattlePikeThreePathRoom_EventScript_DeclineHint
case MULTI_B_PRESSED, BattleFrontier_BattlePikeThreePathRoom_EventScript_DeclineHint
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_DeclineHint
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_ApologizeForImpertinence, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_AcceptHint
```
pike_gethintroomid
switch VAR_RESULT
case PIKE_ROOM_LEFT, BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveLeftRoomHint
case PIKE_ROOM_CENTER, BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveCenterRoomHint
case PIKE_ROOM_RIGHT, BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveRightRoomHint
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveLeftRoomHint
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutLeftPath, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveHint
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveCenterRoomHint
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutCenterPath, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveHint
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveRightRoomHint
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutRightPath, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveHint
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveHint
```
pike_gethint
switch VAR_RESULT
case PIKE_HINT_NOSTALGIA, BattleFrontier_BattlePikeThreePathRoom_EventScript_HintNostalgia
case PIKE_HINT_WHISPERING, BattleFrontier_BattlePikeThreePathRoom_EventScript_HintWhispering
case PIKE_HINT_POKEMON, BattleFrontier_BattlePikeThreePathRoom_EventScript_HintPokemon
case PIKE_HINT_PEOPLE, BattleFrontier_BattlePikeThreePathRoom_EventScript_HintPeople
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_HintNostalgia
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_WaveOfNostaliga, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_HintWhispering
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_HeardWhispering, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_HintPokemon
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_AromaOfPokemon, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_HintPeople
```
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_PresenceOfPeople, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_EventScript_GiveBrainHint
```
lock
faceplayer
msgbox BattleFrontier_BattlePikeThreePathRoom_Text_DreadfulPresence, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattlePikeThreePathRoom_Movement_HintGiverApproachPlayer
```
walk_left
walk_left
walk_down
walk_down
walk_down
walk_down
step_end
```
### BattleFrontier_BattlePikeThreePathRoom_Movement_HintGiverReturnToPos
```
walk_up
walk_up
walk_up
walk_up
walk_right
walk_right
face_down
step_end
```

## Texts (25)
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom1
```
You are currently in\nthe 1st room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom3
```
You are currently in\nthe 3rd room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom5
```
You are currently in\nthe 5th room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom7
```
You are currently in\nthe 7th room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom9
```
You are currently in\nthe 9th room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom11
```
You are currently in\nthe 11th room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_CurrentlyInRoom13
```
You are currently in\nthe 13th room…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_ContinueWithChallenge
```
Will you continue with\nyour challenge?$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_SaveChallengeAndQuit
```
Would you like to save your challenge\nand quit the game for now?$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_RetireFromChallenge
```
Do you wish to retire from your\nBattle Choice challenge?$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_AwaitingReturnSaveBeforeResume
```
We've been awaiting your return…\pBefore resuming your Battle Choice\nchallenge, let me save the game…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_PleaseEnjoyChallenge
```
Please do enjoy your Battle Choice\nchallenge…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_SavingYourData
```
I am saving your data…\nA little time, please…$
```
### BattleFrontier_BattlePike_Text_PathBlockedNoTurningBack
```
The path is blocked!\nAnd there is no turning back…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_FindingItDifficultToChoose
```
I beg your pardon, but…\pAre you perhaps finding it difficult\nto choose your path?$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_ApologizeForImpertinence
```
I see…\nI apologize for my impertinence…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutRightPath
```
Ah, let me see… There is something\nabout the path on the right…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutCenterPath
```
Ah, let me see… There is something\nabout the path in the center…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_SomethingAboutLeftPath
```
Ah, let me see… There is something\nabout the path on the left…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_AromaOfPokemon
```
It seems to have the distinct aroma\nof POKéMON wafting around it…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_PresenceOfPeople
```
Is it… A TRAINER?\nI sense the presence of people…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_HeardWhispering
```
I seem to have heard something…\nIt may have been whispering…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_WaveOfNostaliga
```
For some odd reason, I felt a wave\nof nostalgia coming from it…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_TerrifyingEvent
```
I am sorry to say…\pA terrifying event, yes, a horrible one,\nis about to befall you…\pI urge you to pay the utmost care\nand prepare for the worst…$
```
### BattleFrontier_BattlePikeThreePathRoom_Text_DreadfulPresence
```
From every path I sense a dreadful\npresence…$
```

# BattleFrontier_BattleArenaLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_ARENA_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_ARENA_LOBBY`
- **music**: `MUS_B_ARENA`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_ARENA_ATTENDANT` | `OBJ_EVENT_GFX_BLACK_BELT` | 7,7 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleArenaLobby_EventScript_Attendant` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 2,10 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleArenaLobby_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 14,11 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_BattleArenaLobby_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 14,12 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_BattleArenaLobby_EventScript_Camper` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 14,10 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_BattleArenaLobby_EventScript_Youngster` | `0` |

## Warps (1)
- #0 (7,12) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #1

## BG events / signs (2)
- (5,9) [sign] → `BattleFrontier_BattleArenaLobby_EventScript_ShowResults`
- (1,7) [sign] → `BattleFrontier_BattleArenaLobby_EventScript_RulesBoard`

## Referenced variables (7)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_FRONTIER_FACILITY`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_CHALLENGE_STATUS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_GetLvlMode`
- `BattleFrontier_EventScript_SaveBattle`
- `BattleFrontier_Text_ObtainedXBattlePoints`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (47)
### BattleFrontier_BattleArenaLobby_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleArenaLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleArenaLobby_OnWarp
```
### BattleFrontier_BattleArenaLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleArenaLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattleArenaLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattleArenaLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattleArenaLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattleArenaLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattleArenaLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattleArenaLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattleArenaLobby_EventScript_LostChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattleArenaLobby_EventScript_QuitWithoutSaving
```
lockall
msgbox BattleFrontier_BattleArenaLobby_Text_DidntSaveBeforeShuttingDown, MSGBOX_DEFAULT
closemessage
arena_set ARENA_DATA_WIN_STREAK, 0
arena_set ARENA_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleArenaLobby_EventScript_WonChallenge
```
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleArenaLobby_EventScript_DefeatedTycoon
msgbox BattleFrontier_BattleArenaLobby_Text_CongratsOnSevenWins, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattleArenaLobby_EventScript_DefeatedTycoon
```
msgbox BattleFrontier_BattleArenaLobby_Text_CongratsOnDefeatingTycoon, MSGBOX_DEFAULT
```
### BattleFrontier_BattleArenaLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattleArenaLobby_Text_PleaseAcceptBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
message BattleFrontier_BattleArenaLobby_Text_RecordAchievement
waitmessage
call BattleFrontier_BattleArenaLobby_EventScript_SaveAfterChallenge
msgbox BattleFrontier_BattleArenaLobby_Text_AwaitAnotherChallenge2, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleArenaLobby_EventScript_LostChallenge
```
lockall
message BattleFrontier_BattleArenaLobby_Text_ThankYouWaitWhileSave
waitmessage
arena_set ARENA_DATA_WIN_STREAK_ACTIVE, FALSE
call BattleFrontier_BattleArenaLobby_EventScript_SaveAfterChallenge
msgbox BattleFrontier_BattleArenaLobby_Text_AwaitAnotherChallenge2, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleArenaLobby_EventScript_SaveAfterChallenge
```
frontier_checkairshow
special LoadPlayerParty
special HealPlayerParty
arena_save 0
playse SE_SAVE
waitse
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleArenaLobby_EventScript_EndSaveAfterChallenge
message BattleFrontier_BattleArenaLobby_Text_RecordLastMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleArenaLobby_EventScript_EndSaveAfterChallenge
case 0, BattleFrontier_BattleArenaLobby_EventScript_RecordMatch
case MULTI_B_PRESSED, BattleFrontier_BattleArenaLobby_EventScript_EndSaveAfterChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_RecordMatch
```
call BattleFrontier_EventScript_SaveBattle
```
### BattleFrontier_BattleArenaLobby_EventScript_EndSaveAfterChallenge
```
return
```
### BattleFrontier_BattleArenaLobby_EventScript_ResumeChallenge
```
lockall
message BattleFrontier_BattleArenaLobby_Text_LookingForwardToArrivalSaveGame
waitmessage
arena_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto BattleFrontier_BattleArenaLobby_EventScript_EnterChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_Attendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_ARENA
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
special SavePlayerParty
msgbox BattleFrontier_BattleArenaLobby_Text_WelcomeToBattleArena, MSGBOX_DEFAULT
```
### BattleFrontier_BattleArenaLobby_EventScript_AskTakeChallenge
```
message BattleFrontier_BattleArenaLobby_Text_WishToTakeChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleArenaLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattleArenaLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattleArenaLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleArenaLobby_Text_SelectThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleArenaLobby_EventScript_LoadPartyAndCancelChallenge
msgbox BattleFrontier_BattleArenaLobby_Text_OkayToSave, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleArenaLobby_EventScript_LoadPartyAndCancelChallenge
case YES, BattleFrontier_BattleArenaLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleArenaLobby_EventScript_LoadPartyAndCancelChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
arena_init
arena_set ARENA_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleArenaLobby_EventScript_CancelChallengeSaveFailed
```
### BattleFrontier_BattleArenaLobby_EventScript_EnterChallenge
```
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
msgbox BattleFrontier_BattleArenaLobby_Text_GuideYouToArena, MSGBOX_DEFAULT
closemessage
frontier_get FRONTIER_DATA_LVL_MODE
call_if_eq VAR_RESULT, FRONTIER_LVL_50, BattleFrontier_BattleArenaLobby_EventScript_WalkToDoorLv50
call_if_eq VAR_RESULT, FRONTIER_LVL_OPEN, BattleFrontier_BattleArenaLobby_EventScript_WalkToDoorLvOpen
warp MAP_BATTLE_FRONTIER_BATTLE_ARENA_CORRIDOR, 9, 13
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattleArenaLobby_EventScript_ExplainChallenge
```
msgbox BattleFrontier_BattleArenaLobby_Text_ExplainChallenge, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMonsLv50
```
msgbox BattleFrontier_BattleArenaLobby_Text_NotEnoughValidMonsLv50, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_NotEnoughValidMonsLvOpen
```
msgbox BattleFrontier_BattleArenaLobby_Text_NotEnoughValidMonsLvOpen, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleArenaLobby_EventScript_LoadPartyAndCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattleArenaLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattleArenaLobby_Text_AwaitAnotherChallenge, MSGBOX_DEFAULT
```
### BattleFrontier_BattleArenaLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattleArenaLobby_EventScript_WalkToDoorLv50
```
applymovement LOCALID_ARENA_ATTENDANT, BattleFrontier_BattleArenaLobby_Movement_AttendantWalkToLeftDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleArenaLobby_Movement_PlayerWalkToLeftDoor
waitmovement 0
opendoor 2, 2
waitdooranim
applymovement LOCALID_ARENA_ATTENDANT, BattleFrontier_BattleArenaLobby_Movement_AttendantEnterDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleArenaLobby_Movement_PlayerEnterDoor
waitmovement 0
closedoor 2, 2
waitdooranim
return
```
### BattleFrontier_BattleArenaLobby_Movement_AttendantWalkToLeftDoor
```
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_left
walk_up
step_end
```
### BattleFrontier_BattleArenaLobby_Movement_AttendantEnterDoor
```
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleArenaLobby_Movement_PlayerWalkToLeftDoor
```
walk_up
walk_up
walk_up
walk_up
walk_left
walk_left
walk_left
walk_left
walk_left
walk_in_place_faster_up
step_end
```
### BattleFrontier_BattleArenaLobby_Movement_PlayerEnterDoor
```
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleArenaLobby_EventScript_WalkToDoorLvOpen
```
applymovement LOCALID_ARENA_ATTENDANT, BattleFrontier_BattleArenaLobby_Movement_AttendantWalkToRightDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleArenaLobby_Movement_PlayerWalkToRightDoor
waitmovement 0
opendoor 11, 2
waitdooranim
applymovement LOCALID_ARENA_ATTENDANT, BattleFrontier_BattleArenaLobby_Movement_AttendantEnterDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleArenaLobby_Movement_PlayerEnterDoor
waitmovement 0
closedoor 11, 2
waitdooranim
return
```
### BattleFrontier_BattleArenaLobby_Movement_AttendantWalkToRightDoor
```
walk_up
walk_up
walk_up
walk_right
walk_right
walk_right
walk_right
walk_up
step_end
```
### BattleFrontier_BattleArenaLobby_Movement_PlayerWalkToRightDoor
```
walk_up
walk_up
walk_up
walk_up
walk_right
walk_right
walk_right
walk_right
walk_in_place_faster_up
step_end
```
### BattleFrontier_BattleArenaLobby_EventScript_ShowResults
```
lockall
frontier_results FRONTIER_FACILITY_ARENA
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleArenaLobby_EventScript_Youngster
```
msgbox BattleFrontier_BattleArenaLobby_Text_BadIdeaToNotAttack, MSGBOX_NPC
end
```
### BattleFrontier_BattleArenaLobby_EventScript_Man
```
msgbox BattleFrontier_BattleArenaLobby_Text_LandingHitsWorked, MSGBOX_NPC
end
```
### BattleFrontier_BattleArenaLobby_EventScript_Camper
```
msgbox BattleFrontier_BattleArenaLobby_Text_MatchWasDeclaredDraw, MSGBOX_NPC
end
```
### BattleFrontier_BattleArenaLobby_EventScript_Woman
```
msgbox BattleFrontier_BattleArenaLobby_Text_OrderOfMonsImportant, MSGBOX_NPC
end
```
### BattleFrontier_BattleArenaLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattleArenaLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattleArenaLobby_Text_ReadWhichHeading
waitmessage
multichoice 17, 2, MULTI_BATTLE_ARENA_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleArenaLobby_EventScript_BattleRules
case 1, BattleFrontier_BattleArenaLobby_EventScript_MindRules
case 2, BattleFrontier_BattleArenaLobby_EventScript_SkillRules
case 3, BattleFrontier_BattleArenaLobby_EventScript_BodyRules
case 4, BattleFrontier_BattleArenaLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattleArenaLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattleArenaLobby_EventScript_BattleRules
```
msgbox BattleFrontier_BattleArenaLobby_Text_ExplainBattleRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleArenaLobby_EventScript_MindRules
```
msgbox BattleFrontier_BattleArenaLobby_Text_ExplainMindRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleArenaLobby_EventScript_SkillRules
```
msgbox BattleFrontier_BattleArenaLobby_Text_ExplainSkillRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleArenaLobby_EventScript_BodyRules
```
msgbox BattleFrontier_BattleArenaLobby_Text_ExplainBodyRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleArenaLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleArenaLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (32)
### BattleFrontier_BattleArenaLobby_Text_WelcomeToBattleArena
```
Where the battling spirit of TRAINERS\nis put to the test!\pI welcome you to the BATTLE ARENA!\pI am your guide to the Set KO Tourney!$
```
### BattleFrontier_BattleArenaLobby_Text_WishToTakeChallenge
```
Now, do you wish to take\nthe BATTLE ARENA challenge?$
```
### BattleFrontier_BattleArenaLobby_Text_AwaitAnotherChallenge
```
We await your challenge on\nanother occasion!$
```
### BattleFrontier_BattleArenaLobby_Text_ExplainChallenge
```
In the BATTLE ARENA, we undertake\nthe Set KO Tourney.\pAll participants enter with a team of\nthree POKéMON.\pThe three POKéMON must be lined up in\nthe order in which they are to appear.\pDuring battle, the POKéMON will appear\none at a time in the preset order.\pOnce a POKéMON enters battle, it must\nremain out until the match is decided.\pIf a match remains undecided in\nthree turns, it goes to judging.\pIf you wish to interrupt your challenge,\nplease save the game.\pIf you don't save, you will not be able\nto continue with your challenge.\pIf you pull off the feat of beating\nseven TRAINERS in succession,\lwe will present you with Battle Points.$
```
### BattleFrontier_BattleArenaLobby_Text_OkayToSave
```
Before showing you to the BATTLE\nARENA, you must save. Is that okay?$
```
### BattleFrontier_BattleArenaLobby_Text_WhichLevelMode
```
The BATTLE ARENA offers two levels\nof challenge, Level 50 and Open Level.\lWhich is your choice?$
```
### BattleFrontier_BattleArenaLobby_Text_SelectThreeMons
```
Very well, now select your\nthree POKéMON, please.$
```
### BattleFrontier_BattleArenaLobby_Text_NotEnoughValidMonsLvOpen
```
My dear challenger!\pYou do not have the three POKéMON\nrequired for entry.\pTo qualify, you must bring three\ndifferent kinds of POKéMON.\pThey also must not hold the same\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pWhen you have made your preparations,\nplease do return.$
```
### BattleFrontier_BattleArenaLobby_Text_NotEnoughValidMonsLv50
```
My dear challenger!\pYou do not have the three POKéMON\nrequired for entry.\pTo qualify, you must bring three\ndifferent kinds of POKéMON.\pThe three different POKéMON\nmust all be Level 50 or lower.\pThey also must not hold the same\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pWhen you have made your preparations,\nplease do return.$
```
### BattleFrontier_BattleArenaLobby_Text_GuideYouToArena
```
I shall now guide you to\nthe BATTLE ARENA.$
```
### BattleFrontier_BattleArenaLobby_Text_DidntSaveBeforeShuttingDown
```
My dear challenger!\pYou did not save the game before\nshutting down, did you?\pIt is unfortunate, but that has\nresulted in your disqualification\lfrom your challenge.\pYou may, of course, start with a fresh\nchallenge.$
```
### BattleFrontier_BattleArenaLobby_Text_CongratsOnSevenWins
```
We congratulate you for your splendid\nstring of wins over seven TRAINERS!$
```
### BattleFrontier_BattleArenaLobby_Text_RecordAchievement
```
Your achievement will be recorded.\nPlease wait while I save the game.$
```
### BattleFrontier_BattleArenaLobby_Text_PresentYouWithPrize
```
In commemoration of your 7-win streak,\nwe present you with this prize.$
```
### BattleFrontier_BattleArenaLobby_Text_ReceivedPrize
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattleArenaLobby_Text_BagFullReturnForPrize
```
Oh?\nYour BAG seems to be full.\pI urge you to clear space and\nreturn for your prize.$
```
### BattleFrontier_BattleArenaLobby_Text_ThankYouWaitWhileSave
```
Thank you so much for participating!\pPlease wait while I save the game.$
```
### BattleFrontier_BattleArenaLobby_Text_AwaitAnotherChallenge2
```
We await your challenge on\nanother occasion!$
```
### BattleFrontier_BattleArenaLobby_Text_LookingForwardToArrivalSaveGame
```
We have been looking forward to\nyour arrival.\pBefore I show you to the BATTLE\nARENA, I must save the game.\lPlease wait.$
```
### BattleFrontier_BattleArenaLobby_Text_RecordLastMatch
```
Shall I record your last BATTLE ARENA\nmatch on your FRONTIER PASS?$
```
### BattleFrontier_BattleArenaLobby_Text_BadIdeaToNotAttack
```
I lost on the REFEREE's decision…\pI don't think it was a good idea to only\nuse defensive moves and not attack…$
```
### BattleFrontier_BattleArenaLobby_Text_LandingHitsWorked
```
I won in judging!\pLanding hits consistently on\nthe opponent's POKéMON worked!$
```
### BattleFrontier_BattleArenaLobby_Text_MatchWasDeclaredDraw
```
Our match was declared a draw.\pWhen we ran out of time, both my\nPOKéMON and the opponent's had about\lthe same amount of HP left.$
```
### BattleFrontier_BattleArenaLobby_Text_OrderOfMonsImportant
```
In the BATTLE ARENA, the order of\nPOKéMON is totally important.\pFor example, if your first POKéMON\nhas certain type disadvantages,\ltry making your second POKéMON one\lwith moves that are super effective\lagainst the first one.\pI think that will be a good way of\nmaking an effective team.$
```
### BattleFrontier_BattleArenaLobby_Text_RulesAreListed
```
The Set KO Tourney's rules are listed.$
```
### BattleFrontier_BattleArenaLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattleArenaLobby_Text_ExplainBattleRules
```
The Set KO Tourney has special rules,\nunlike standard battles.\pFirst, one battle lasts only\nthree turns.\pIf the outcome is not decided after\nthree turns, it goes to judging.\pThe REFEREE will choose the winner\nbased on how the POKéMON battled.\pAlso, a POKéMON cannot be switched out\nuntil its battle's outcome is decided.$
```
### BattleFrontier_BattleArenaLobby_Text_ExplainMindRules
```
The first judging factor is “Mind.”\nThis factor evaluates how aggressive\lthe battlers were.\pThe judging is based on how often\nthe TRAINERS ordered the use of\loffensive moves.$
```
### BattleFrontier_BattleArenaLobby_Text_ExplainSkillRules
```
The second judging factor is “Skill.”\nThis factor evaluates how effectively\lPOKéMON moves were used.\pIf a move worked successfully,\nthe Skill rating goes up.\pIf a move failed, the Skill rating\nis lowered.\pIf it was an offensive move, the Skill\nrating goes up if the move was “super\leffective” and goes down if it was\l“not very effective.”\pThe Skill rating will not go up for\nmoves such as PROTECT and DETECT.\pIf the opponent used PROTECT or\nDETECT, and your POKéMON failed to\lhit with a move, its Skill rating will not\lgo down.$
```
### BattleFrontier_BattleArenaLobby_Text_ExplainBodyRules
```
The third judging factor is “Body.”\nThis factor is based on how much HP\lremained at the end of a battle.\pThe rating takes into account how much\nHP a POKéMON had at the start of\lbattle, and what remained at the end.$
```
### BattleFrontier_BattleArenaLobby_Text_CongratsOnDefeatingTycoon
```
A victory snatched from the ARENA\nTYCOON, and a seven-TRAINER sweep!\pWe congratulate you on your most\nsplendid challenge!$
```
### BattleFrontier_BattleArenaLobby_Text_PleaseAcceptBattlePoints
```
My dear challenger, in recognition of\nyour indefatigable spirit, please\laccept these Battle Point(s).$
```

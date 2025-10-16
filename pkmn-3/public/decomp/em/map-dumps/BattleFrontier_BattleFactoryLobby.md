# BattleFrontier_BattleFactoryLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_FACTORY_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_FACTORY_LOBBY`
- **music**: `MUS_B_FACTORY`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_FACTORY_ATTENDANT_SINGLES` | `OBJ_EVENT_GFX_SCIENTIST_1` | 4,7 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleFactoryLobby_EventScript_SinglesAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_1` | 3,11 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattleFactoryLobby_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 14,11 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleFactoryLobby_EventScript_Camper` | `0` |
| `` | `OBJ_EVENT_GFX_PICNICKER` | 13,11 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_BattleFactoryLobby_EventScript_Picnicker` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 6,10 | `MOVEMENT_TYPE_LOOK_AROUND` | `BattleFrontier_BattleFactoryLobby_EventScript_FatMan` | `0` |
| `LOCALID_FACTORY_ATTENDANT_DOUBLES` | `OBJ_EVENT_GFX_SCIENTIST_1` | 14,7 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattleFactoryLobby_EventScript_DoublesAttendant` | `0` |

## Warps (2)
- #0 (9,11) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #2
- #1 (10,11) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #2

## BG events / signs (3)
- (2,7) [sign] → `BattleFrontier_BattleFactoryLobby_EventScript_ShowSinglesResults`
- (11,7) [sign] → `BattleFrontier_BattleFactoryLobby_EventScript_ShowDoublesResults`
- (9,4) [sign] → `BattleFrontier_BattleFactoryLobby_EventScript_RulesBoard`

## Referenced variables (7)
- `VAR_0x8006`
- `VAR_FRONTIER_BATTLE_MODE`
- `VAR_FRONTIER_FACILITY`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_CHALLENGE_STATUS`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `BattleFrontier_EventScript_GetCantRecordBattle`
- `BattleFrontier_EventScript_SaveBattle`
- `BattleFrontier_Text_ObtainedXBattlePoints`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (49)
### BattleFrontier_BattleFactoryLobby_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattleFactoryLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleFactoryLobby_OnWarp
```
### BattleFrontier_BattleFactoryLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattleFactoryLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattleFactoryLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattleFactoryLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattleFactoryLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattleFactoryLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattleFactoryLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattleFactoryLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattleFactoryLobby_EventScript_LostChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_QuitWithoutSaving
```
lockall
msgbox BattleFrontier_BattleFactoryLobby_Text_DidntSaveBeforeQuitting, MSGBOX_DEFAULT
closemessage
factory_setswapped
factory_set FACTORY_DATA_WIN_STREAK_SWAPS, 0
factory_set FACTORY_DATA_WIN_STREAK, 0
factory_set FACTORY_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_WonChallenge
```
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleFactoryLobby_EventScript_DefeatedFactoryHead
msgbox BattleFrontier_BattleFactoryLobby_Text_CongratsSevenWins, MSGBOX_DEFAULT
waitmessage
goto BattleFrontier_BattleFactoryLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattleFactoryLobby_EventScript_DefeatedFactoryHead
```
msgbox BattleFrontier_BattleFactoryLobby_Text_CongratsForDefeatingHead, MSGBOX_DEFAULT
waitmessage
```
### BattleFrontier_BattleFactoryLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattleFactoryLobby_Text_AwardBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
message BattleFrontier_BattleFactoryLobby_Text_ExchangeMonsAndSave
waitmessage
frontier_checkairshow
special LoadPlayerParty
factory_save 0
playse SE_SAVE
waitse
goto BattleFrontier_BattleFactoryLobby_EventScript_AskRecordBattle
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_LostChallenge
```
lockall
message BattleFrontier_BattleFactoryLobby_Text_ReturnMonsSaveResults
waitmessage
frontier_checkairshow
special LoadPlayerParty
factory_set FACTORY_DATA_WIN_STREAK_ACTIVE, FALSE
factory_save 0
playse SE_SAVE
waitse
```
### BattleFrontier_BattleFactoryLobby_EventScript_AskRecordBattle
```
call BattleFrontier_EventScript_GetCantRecordBattle
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattleFactoryLobby_EventScript_EndRecordBattle
message BattleFrontier_BattleFactoryLobby_Text_RecordLastMatch
waitmessage
multichoicedefault 20, 8, MULTI_YESNO, 1, FALSE
switch VAR_RESULT
case 1, BattleFrontier_BattleFactoryLobby_EventScript_EndRecordBattle
case 0, BattleFrontier_BattleFactoryLobby_EventScript_RecordBattle
case MULTI_B_PRESSED, BattleFrontier_BattleFactoryLobby_EventScript_EndRecordBattle
```
### BattleFrontier_BattleFactoryLobby_EventScript_RecordBattle
```
call BattleFrontier_EventScript_SaveBattle
```
### BattleFrontier_BattleFactoryLobby_EventScript_EndRecordBattle
```
msgbox BattleFrontier_BattleFactoryLobby_Text_LookForwardToNextVisit, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_ResumeChallenge
```
lockall
message BattleFrontier_BattleFactoryLobby_Text_WaitingForYouToResume
waitmessage
factory_save CHALLENGE_STATUS_SAVING
playse SE_SAVE
waitse
frontier_set FRONTIER_DATA_PAUSED, FALSE
setvar VAR_TEMP_CHALLENGE_STATUS, 255
setvar VAR_0x8006, 2
goto BattleFrontier_BattleFactoryLobby_EventScript_EnterChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_SinglesAttendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_FACTORY
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
goto BattleFrontier_BattleFactoryLobby_EventScript_Attendant
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_DoublesAttendant
```
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_FACTORY
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES
goto BattleFrontier_BattleFactoryLobby_EventScript_Attendant
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_Attendant
```
special SavePlayerParty
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleFactoryLobby_EventScript_WelcomeForSingleBattle
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleFactoryLobby_EventScript_WelcomeForDoubleBattle
```
### BattleFrontier_BattleFactoryLobby_EventScript_AskTakeChallenge
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleFactoryLobby_EventScript_TakeSinglesChallenge
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleFactoryLobby_EventScript_TakeDoublesChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleFactoryLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattleFactoryLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattleFactoryLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattleFactoryLobby_Text_OkayToSaveBeforeChallenge, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattleFactoryLobby_EventScript_LoadPartyAndCancelChallenge
case YES, BattleFrontier_BattleFactoryLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattleFactoryLobby_EventScript_LoadPartyAndCancelChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
factory_init
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
factory_set FACTORY_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_PAUSED, FALSE
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattleFactoryLobby_EventScript_CancelChallengeSaveFailed
setvar VAR_0x8006, 0
```
### BattleFrontier_BattleFactoryLobby_EventScript_EnterChallenge
```
special SavePlayerParty
msgbox BattleFrontier_BattleFactoryLobby_Text_StepThisWay, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleFactoryLobby_EventScript_TalkedToSinglesAttendant
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleFactoryLobby_EventScript_TalkedToDoublesAttendant
applymovement VAR_LAST_TALKED, BattleFrontier_BattleFactoryLobby_Movement_AttendantEnterDoor
applymovement LOCALID_PLAYER, BattleFrontier_BattleFactoryLobby_Movement_PlayerEnterDoor
waitmovement 0
warp MAP_BATTLE_FRONTIER_BATTLE_FACTORY_PRE_BATTLE_ROOM, 8, 13
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_TalkedToSinglesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_FACTORY_ATTENDANT_SINGLES
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_TalkedToDoublesAttendant
```
setvar VAR_LAST_TALKED, LOCALID_FACTORY_ATTENDANT_DOUBLES
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_ExplainChallenge
```
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES, BattleFrontier_BattleFactoryLobby_EventScript_ExplainSinglesChallenge
call_if_eq VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_DOUBLES, BattleFrontier_BattleFactoryLobby_EventScript_ExplainDoublesChallenge
goto BattleFrontier_BattleFactoryLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattleFactoryLobby_EventScript_LoadPartyAndCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattleFactoryLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattleFactoryLobby_Text_LookForwardToNextVisit, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleFactoryLobby_Movement_AttendantEnterDoor
```
walk_up
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattleFactoryLobby_Movement_PlayerEnterDoor
```
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattleFactoryLobby_EventScript_WelcomeForSingleBattle
```
msgbox BattleFrontier_BattleFactoryLobby_Text_WelcomeForSingleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_WelcomeForDoubleBattle
```
msgbox BattleFrontier_BattleFactoryLobby_Text_WelcomeForDoubleBattle, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_TakeSinglesChallenge
```
message BattleFrontier_BattleFactoryLobby_Text_TakeSinglesChallenge
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_TakeDoublesChallenge
```
message BattleFrontier_BattleFactoryLobby_Text_TakeDoublesChallenge
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_ExplainSinglesChallenge
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainSinglesChallenge, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_ExplainDoublesChallenge
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainDoublesChallenge, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattleFactoryLobby_EventScript_ShowSinglesResults
```
lockall
frontier_results FRONTIER_FACILITY_FACTORY, FRONTIER_MODE_SINGLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_ShowDoublesResults
```
lockall
frontier_results FRONTIER_FACILITY_FACTORY, FRONTIER_MODE_DOUBLES
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_Woman
```
msgbox BattleFrontier_BattleFactoryLobby_Text_NeedKnowledgeOfMonsMoves, MSGBOX_NPC
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_Camper
```
msgbox BattleFrontier_BattleFactoryLobby_Text_SwappedForWeakMon, MSGBOX_NPC
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_Picnicker
```
lock
msgbox BattleFrontier_BattleFactoryLobby_Text_NeedToCheckOpponentsMons, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_FatMan
```
msgbox BattleFrontier_BattleFactoryLobby_Text_CantFigureOutStaffHints, MSGBOX_NPC
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattleFactoryLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattleFactoryLobby_Text_ReadWhichHeading
waitmessage
multichoice 17, 0, MULTI_BATTLE_FACTORY_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattleFactoryLobby_EventScript_RulesBasics
case 1, BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapPartner
case 2, BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapNumber
case 3, BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapNotes
case 4, BattleFrontier_BattleFactoryLobby_EventScript_RulesOpenLv
case 5, BattleFrontier_BattleFactoryLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattleFactoryLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesBasics
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainBasicRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapPartner
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainSwapPartnerRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapNumber
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainSwapNumberRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesSwapNotes
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainSwapNotesRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_RulesOpenLv
```
msgbox BattleFrontier_BattleFactoryLobby_Text_ExplainOpenLvRules, MSGBOX_DEFAULT
goto BattleFrontier_BattleFactoryLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattleFactoryLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (36)
### BattleFrontier_BattleFactoryLobby_Text_WelcomeForSingleBattle
```
Where the intelligence of TRAINERS\nis put to the test!\pWelcome to the BATTLE FACTORY!\pI am your guide to the Battle Swap\nSingle Tournament.$
```
### BattleFrontier_BattleFactoryLobby_Text_TakeSinglesChallenge
```
Would you like to take the Battle\nSwap Single challenge?$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainSinglesChallenge
```
The Battle Swap Single Tournament\nis a SINGLE BATTLE competition using\lonly rental POKéMON.\pFirst, you will be loaned three\nPOKéMON specifically for this event.\pUsing the supplied rental POKéMON,\nyou must conduct a SINGLE BATTLE.\pIf you win, you are permitted to trade\none of your rental POKéMON.\pRepeat this cycle of battling and\ntrading--if you win seven times in\la row, you will earn Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save, you will be\ndisqualified from your challenge.$
```
### BattleFrontier_BattleFactoryLobby_Text_LookForwardToNextVisit
```
We look forward to your next visit.$
```
### BattleFrontier_BattleFactoryLobby_Text_WhichLevelMode
```
Which level do you wish to challenge?\nLevel 50 or Open Level?$
```
### BattleFrontier_BattleFactoryLobby_Text_OkayToSaveBeforeChallenge
```
Before you begin your challenge,\nI need to save the game. Is that okay?$
```
### BattleFrontier_BattleFactoryLobby_Text_WillHoldMonsForSafekeeping
```
Okay, I will hold your POKéMON for\nsafekeeping while you compete.$
```
### BattleFrontier_BattleFactoryLobby_Text_StepThisWay
```
Please step this way.$
```
### BattleFrontier_BattleFactoryLobby_Text_ReturnMonsSaveResults
```
Thank you for participating!\pI will return your POKéMON in exchange\nfor our rental POKéMON.\pI must also save the event results.\nPlease wait.$
```
### BattleFrontier_BattleFactoryLobby_Text_ReturnMons
```
I will return your POKéMON in exchange\nfor our rental POKéMON.$
```
### BattleFrontier_BattleFactoryLobby_Text_CongratsSevenWins
```
Congratulations! You've won seven\nstraight Battle Swap matches!$
```
### BattleFrontier_BattleFactoryLobby_Text_AwardBattlePointsForStreak
```
In recognition of your 7-win streak,\nwe award you these Battle Point(s).$
```
### BattleFrontier_BattleFactoryLobby_Text_MaxBattlePoints
```
Oh, oh, oh!\pYour Battle Points are maxed.\pPlease come back after using\nsome Battle Points.$
```
### BattleFrontier_BattleFactoryLobby_Text_WaitingForYouToResume
```
We've been waiting for you!\pBefore we resume your challenge,\nI must save the game.$
```
### BattleFrontier_BattleFactoryLobby_Text_DidntSaveBeforeQuitting
```
I'm sorry to say this, but you didn't\nsave before you quit playing last time.\pAs a result, you have been disqualified\nfrom your challenge.$
```
### BattleFrontier_BattleFactoryLobby_Text_WellReturnMons
```
We'll return your personal POKéMON.$
```
### BattleFrontier_BattleFactoryLobby_Text_ReceivedPrizeItem
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattleFactoryLobby_Text_WelcomeForDoubleBattle
```
Where the intelligence of TRAINERS\nis put to the test!\pWelcome to the BATTLE FACTORY!\pI am your guide to the Battle Swap\nDouble Tournament.$
```
### BattleFrontier_BattleFactoryLobby_Text_TakeDoublesChallenge
```
Would you like to take the Battle\nSwap Double challenge?$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainDoublesChallenge
```
The Battle Swap Double Tournament\nis a DOUBLE BATTLE competition using\lonly rental POKéMON.\pFirst, you will be loaned three\nPOKéMON specifically for this event.\pUsing the supplied rental POKéMON,\nyou must conduct a DOUBLE BATTLE.\pIf you win, you are permitted to trade\none of your rental POKéMON.\pRepeat this cycle of battling and\ntrading--if you win seven times in\la row, you will earn Battle Points.\pIf you want to interrupt your\nchallenge, please save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattleFactoryLobby_Text_CongratsForDefeatingHead
```
Congratulations for defeating\nthe FACTORY HEAD and winning\lseven matches in a row!$
```
### BattleFrontier_BattleFactoryLobby_Text_AwardBattlePoints
```
In recognition of your wealth of\nknowledge and keen intelligence,\lwe award you these Battle Point(s).$
```
### BattleFrontier_BattleFactoryLobby_Text_ExchangeMonsAndSave
```
Let me exchange your POKéMON\nfor our rental POKéMON.\pI need to save the battle data,\nso please wait.$
```
### BattleFrontier_BattleFactoryLobby_Text_RecordLastMatch
```
Would you like to record your last\nBATTLE FACTORY match on your\lFRONTIER PASS?$
```
### BattleFrontier_BattleFactoryLobby_Text_NeedKnowledgeOfMonsMoves
```
Hi!\nYou, there!\pAre you thinking that the events here\nare easy since you don't need to have\la raised team of POKéMON?\pI wouldn't be too sure about winning\nthat easily.\pIf you don't have thorough knowledge\nabout POKéMON and their moves,\lit will be tough to keep winning.$
```
### BattleFrontier_BattleFactoryLobby_Text_SwappedForWeakMon
```
I swapped for a weak POKéMON…\nI thought it was a good kind to have…\pThey wiped the floor with us…$
```
### BattleFrontier_BattleFactoryLobby_Text_NeedToCheckOpponentsMons
```
Things haven't been going my way\nat all.\pYou need to check your opponent's\nPOKéMON during battle to see if\lthey're any good.$
```
### BattleFrontier_BattleFactoryLobby_Text_CantFigureOutStaffHints
```
You know how the staff here give you\na few hints about your next opponent?\pWell, I'm a full-grown man, but I have\ntrouble figuring out their hints.$
```
### BattleFrontier_BattleFactoryLobby_Text_RentalMonsAreVaried
```
Like, I'm really tough, but I get bored\nreally easily, so I just kept swapping\land battling over and over.\pSo anyway, when I kept entering\nBattle Swap events, I noticed they\lvaried the rental POKéMON.$
```
### BattleFrontier_BattleFactoryLobby_Text_RulesAreListed
```
The Battle Swap rules are listed.$
```
### BattleFrontier_BattleFactoryLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainBasicRules
```
In a Battle Swap event, you may use\nonly three POKéMON.\pWhether you are renting or swapping,\nyour team may not have two or more\lof the same POKéMON.$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainSwapPartnerRules
```
You may swap POKéMON only with\nthe TRAINER you have just defeated.\pYou may swap for only those POKéMON\nused by the beaten TRAINER.$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainSwapNumberRules
```
After every battle you win, you may\nswap for one of your defeated\lopponent's POKéMON.\pYou will not be able to swap POKéMON\nwith the seventh TRAINER in the event.$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainSwapNotesRules
```
There are two key points to be aware\nof when swapping POKéMON.\pFirst, when swapping, you can't check\nthe stats of the POKéMON you are\labout to receive.\pSecond, the POKéMON on your team\nare lined up in sequence, depending on\lthe order in which you rented them.\pThis sequence remains unchanged\neven when swaps are made.$
```
### BattleFrontier_BattleFactoryLobby_Text_ExplainOpenLvRules
```
In the Open Level, the rental POKéMON\nand the opposing TRAINERS' POKéMON\lare all Level 100.$
```

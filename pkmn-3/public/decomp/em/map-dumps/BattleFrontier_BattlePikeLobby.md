# BattleFrontier_BattlePikeLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PIKE_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PIKE_LOBBY`
- **music**: `MUS_B_PIKE`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_PIKE_LOBBY_ATTENDANT` | `OBJ_EVENT_GFX_LINK_RECEPTIONIST` | 5,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePikeLobby_EventScript_Attendant` | `0` |
| `` | `OBJ_EVENT_GFX_HIKER` | 10,9 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_BattlePikeLobby_EventScript_Hiker` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 0,5 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_BattlePikeLobby_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 8,9 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePikeLobby_EventScript_Beauty` | `0` |

## Warps (3)
- #0 (5,12) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #0
- #1 (4,12) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #0
- #2 (6,12) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #0

## BG events / signs (2)
- (8,3) [sign] → `BattleFrontier_BattlePikeLobby_EventScript_ShowResults`
- (1,3) [sign] → `BattleFrontier_BattlePikeLobby_EventScript_RulesBoard`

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
- `BattleFrontier_EventScript_GetLvlMode`
- `BattleFrontier_Text_ObtainedXBattlePoints`
### data/scripts/std_msgbox.inc
- `Common_EventScript_SaveGame`

## Scripts (36)
### BattleFrontier_BattlePikeLobby_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePikeLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattlePikeLobby_OnWarp
```
### BattleFrontier_BattlePikeLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattlePikeLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePikeLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattlePikeLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattlePikeLobby_EventScript_LostChallenge
```
### BattleFrontier_BattlePikeLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattlePikeLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattlePikeLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattlePikeLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattlePikeLobby_EventScript_QuitWithoutSaving
```
special HealPlayerParty
pike_resethelditems
lockall
msgbox BattleFrontier_BattlePikeLobby_Text_FailedToSaveBeforeQuitting, MSGBOX_DEFAULT
closemessage
pike_set PIKE_DATA_WIN_STREAK, 0
pike_set PIKE_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePikeLobby_EventScript_WonChallenge
```
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePikeLobby_EventScript_DefeatedQueen
msgbox BattleFrontier_BattlePikeLobby_Text_PossessLuckInAbundance, MSGBOX_DEFAULT
waitmessage
goto BattleFrontier_BattlePikeLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattlePikeLobby_EventScript_DefeatedQueen
```
msgbox BattleFrontier_BattlePikeLobby_Text_SnatchedVictoryFromQueen, MSGBOX_DEFAULT
waitmessage
```
### BattleFrontier_BattlePikeLobby_EventScript_GiveBattlePoints
```
msgbox BattleFrontier_BattlePikeLobby_Text_AwardYouTheseBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
frontier_checkairshow
pike_get PIKE_DATA_TOTAL_STREAKS
addvar VAR_RESULT, 1
pike_set PIKE_DATA_TOTAL_STREAKS, VAR_RESULT
special LoadPlayerParty
special HealPlayerParty
pike_resethelditems
message BattleFrontier_BattlePikeLobby_Text_ShallRecordResults
waitmessage
pike_save 0
playse SE_SAVE
waitse
msgbox BattleFrontier_BattlePikeLobby_Text_LookForwardToSeeingYou, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePikeLobby_EventScript_LostChallenge
```
lockall
message BattleFrontier_BattlePikeLobby_Text_ChallengeEndedRecordResults
waitmessage
frontier_checkairshow
frontier_set FRONTIER_DATA_BATTLE_NUM, 0
pike_set PIKE_DATA_WIN_STREAK_ACTIVE, FALSE
special LoadPlayerParty
special HealPlayerParty
pike_resethelditems
pike_save 0
playse SE_SAVE
waitse
msgbox BattleFrontier_BattlePikeLobby_Text_LookForwardToSeeingYou, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePikeLobby_EventScript_Attendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_PIKE
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
special SavePlayerParty
msgbox BattleFrontier_BattlePikeLobby_Text_WelcomeToBattlePike, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePikeLobby_EventScript_AskTakeChallenge
```
message BattleFrontier_BattlePikeLobby_Text_TakeChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePikeLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattlePikeLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattlePikeLobby_Text_WhichChallengeMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattlePikeLobby_Text_PleaseChooseThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePikeLobby_EventScript_LoadPartyAndCancelChallenge
msgbox BattleFrontier_BattlePikeLobby_Text_SaveBeforeChallenge, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattlePikeLobby_EventScript_LoadPartyAndCancelChallenge
case YES, BattleFrontier_BattlePikeLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePikeLobby_EventScript_LoadPartyAndCancelChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
setvar VAR_TEMP_1, 0
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
pike_init
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
pike_set PIKE_DATA_WIN_STREAK_ACTIVE, TRUE
pike_savehelditems
frontier_set FRONTIER_DATA_PAUSED, FALSE
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
pike_savehelditems
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePikeLobby_EventScript_CancelChallengeSaveFailed
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
msgbox BattleFrontier_BattlePikeLobby_Text_StepThisWay, MSGBOX_DEFAULT
closemessage
frontier_settrainers
call BattleFrontier_BattlePikeLobby_EventScript_WalkToCorridor
special HealPlayerParty
call BattleFrontier_BattlePike_EventScript_CloseCurtain
warpsilent MAP_BATTLE_FRONTIER_BATTLE_PIKE_CORRIDOR, 6, 7
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattlePikeLobby_EventScript_ExplainChallenge
```
msgbox BattleFrontier_BattlePikeLobby_Text_ExplainBattlePike, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMonsLv50
```
msgbox BattleFrontier_BattlePikeLobby_Text_NotEnoughValidMonsLv50, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_NotEnoughValidMonsLvOpen
```
msgbox BattleFrontier_BattlePikeLobby_Text_NotEnoughValidMonsLvOpen, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePikeLobby_EventScript_LoadPartyAndCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattlePikeLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattlePikeLobby_Text_LookForwardToSeeingYou, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePikeLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattlePikeLobby_EventScript_ShowResults
```
lockall
frontier_results FRONTIER_FACILITY_PIKE
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattlePikeLobby_EventScript_WalkToCorridor
```
applymovement LOCALID_PIKE_LOBBY_ATTENDANT, BattleFrontier_BattlePikeLobby_Movement_AttendantWalkToCorridor
applymovement LOCALID_PLAYER, BattleFrontier_BattlePikeLobby_Movement_PlayerWalkToCorridor
waitmovement 0
return
```
### BattleFrontier_BattlePikeLobby_Movement_PlayerWalkToCorridor
```
walk_up
```
### BattleFrontier_BattlePikeLobby_Movement_AttendantWalkToCorridor
```
walk_up
walk_up
set_invisible
step_end
```
### BattleFrontier_BattlePikeLobby_EventScript_Hiker
```
msgbox BattleFrontier_BattlePikeLobby_Text_OneRoomAwayFromGoal, MSGBOX_NPC
end
```
### BattleFrontier_BattlePikeLobby_EventScript_Twin
```
msgbox BattleFrontier_BattlePikeLobby_Text_NeverHadToBattleTrainer, MSGBOX_NPC
end
```
### BattleFrontier_BattlePikeLobby_EventScript_Beauty
```
msgbox BattleFrontier_BattlePikeLobby_Text_ThinkAbilitiesUsefulHere, MSGBOX_NPC
end
```
### BattleFrontier_BattlePikeLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattlePikeLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePikeLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattlePikeLobby_Text_ReadWhichHeading
waitmessage
multichoice 16, 4, MULTI_BATTLE_PIKE_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePikeLobby_EventScript_RulesPokenavBag
case 1, BattleFrontier_BattlePikeLobby_EventScript_RulesHeldItems
case 2, BattleFrontier_BattlePikeLobby_EventScript_RulesMonOrder
case 3, BattleFrontier_BattlePikeLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattlePikeLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattlePikeLobby_EventScript_RulesPokenavBag
```
msgbox BattleFrontier_BattlePikeLobby_Text_ExplainPokenavBagRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePikeLobby_EventScript_RulesHeldItems
```
msgbox BattleFrontier_BattlePikeLobby_Text_ExplainHeldItemRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePikeLobby_EventScript_RulesMonOrder
```
msgbox BattleFrontier_BattlePikeLobby_Text_ExplainMonOrderRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePikeLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePikeLobby_EventScript_ExitRules
```
releaseall
end
```
### BattleFrontier_BattlePike_EventScript_CloseCurtain
```
playse SE_PIKE_CURTAIN_CLOSE
special CloseBattlePikeCurtain
waitse
return
```

## Texts (27)
### BattleFrontier_BattlePikeLobby_Text_WelcomeToBattlePike
```
Where the luck of TRAINERS\nis put to the test…\pWelcome to the BATTLE PIKE…\pI am your guide to the BATTLE PIKE…$
```
### BattleFrontier_BattlePikeLobby_Text_TakeChallenge
```
Would you like to take the Battle\nChoice challenge?$
```
### BattleFrontier_BattlePikeLobby_Text_ExplainBattlePike
```
Here we conduct an event we call\nthe Battle Choice.\pThe Battle Choice rules are very\nsimple…\pChoose one of three paths and make\nyour way to the goal room at the end\lof the BATTLE PIKE. It's that simple.\pHowever, what happens on the chosen\npath depends entirely on the luck\lof the challenger…\pIf you reach the goal, you will be\nrewarded with Battle Points.\pIf you want to interrupt your\nchallenge, please have a word with\lour staff in the big rooms on the way.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattlePikeLobby_Text_LookForwardToSeeingYou
```
We look forward to seeing you\non another occasion…$
```
### BattleFrontier_BattlePikeLobby_Text_WhichChallengeMode
```
You have the choice of two courses,\nLevel 50 and Open Level.\lWhich will you challenge?$
```
### BattleFrontier_BattlePikeLobby_Text_NotEnoughValidMonsLv50
```
I beg your pardon, but…\pYou do not have three eligible\nPOKéMON for the Battle Choice event.\pYou must have three different POKéMON\nof Level 50 or less to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when\nyou are ready…$
```
### BattleFrontier_BattlePikeLobby_Text_NotEnoughValidMonsLvOpen
```
I beg your pardon, but…\pYou do not have three eligible\nPOKéMON for the Battle Choice event.\pYou must have three different\nPOKéMON to enter.\pThey also must be holding different\nkinds of items.\pEGGS{STR_VAR_1} ineligible.\pPlease come see me when\nyou are ready…$
```
### BattleFrontier_BattlePikeLobby_Text_PleaseChooseThreeMons
```
Please choose the three POKéMON\nyou wish to enter in the challenge…$
```
### BattleFrontier_BattlePikeLobby_Text_SaveBeforeChallenge
```
Before starting your Battle Choice\nchallenge, I must save the game.\lIs that acceptable?$
```
### BattleFrontier_BattlePikeLobby_Text_StepThisWay
```
Please step this way…$
```
### BattleFrontier_BattlePikeLobby_Text_ChallengeEndedRecordResults
```
Your challenge has ended…\pI shall record your results.\nPlease wait…$
```
### BattleFrontier_BattlePikeLobby_Text_PossessLuckInAbundance
```
You have completed the challenge…\pI must say… You seem to possess luck\nin abundance…$
```
### BattleFrontier_BattlePikeLobby_Text_ShallRecordResults
```
I shall record your results.\nPlease wait…$
```
### BattleFrontier_BattlePikeLobby_Text_AwardYouTheseBattlePoints2
```
To commemorate your completion of\nthe Battle Choice challenge, we award\lyou these Battle Point(s)…$
```
### BattleFrontier_BattlePikeLobby_Text_ReachedBattlePointLimit
```
You appear to have reached the limit\nfor Battle Points…\pPlease exchange some Battle Points\nfor prizes, then return…$
```
### BattleFrontier_BattlePikeLobby_Text_FailedToSaveBeforeQuitting
```
I beg your pardon, but…\pYou failed to save before you quit\nyour challenge the last time.\pBecause of that, your challenge so far\nhas been disqualified. I am sorry…$
```
### BattleFrontier_BattlePikeLobby_Text_SnatchedVictoryFromQueen
```
Congratulations…\pYou have snatched victory from the\nPIKE QUEEN and cleared the event…$
```
### BattleFrontier_BattlePikeLobby_Text_AwardYouTheseBattlePoints
```
In recognition of your amazing luck,\nwe award you these Battle Point(s)…$
```
### BattleFrontier_BattlePikeLobby_Text_OneRoomAwayFromGoal
```
Arrgh! I blew my chance!\nI was one room away from the goal!\pIn this place, you'd better watch out\nfor poison, freezing, and so on.$
```
### BattleFrontier_BattlePikeLobby_Text_NeverHadToBattleTrainer
```
I've completed the challenge 10 times\nnow, but I've never had to battle\la TRAINER once.$
```
### BattleFrontier_BattlePikeLobby_Text_ThinkAbilitiesUsefulHere
```
Listen! Listen!\pDon't you think that the special\nabilities of POKéMON will be useful\lhere?$
```
### BattleFrontier_BattlePikeLobby_Text_TrainersWhicheverPathIChoose
```
What is this weird place?\nI can't figure it out at all!\pI've taken the challenge a bunch\nof times, but all I ever do is run into\lTRAINERS whichever path I choose.$
```
### BattleFrontier_BattlePikeLobby_Text_RulesAreListed
```
The Battle Choice's rules are listed.$
```
### BattleFrontier_BattlePikeLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattlePikeLobby_Text_ExplainPokenavBagRules
```
The BAG and POKéNAV may not be used\nduring a Battle Choice challenge.$
```
### BattleFrontier_BattlePikeLobby_Text_ExplainHeldItemRules
```
During a Battle Choice challenge,\nany BERRY or HERB held by POKéMON\lwill be effective only once.$
```
### BattleFrontier_BattlePikeLobby_Text_ExplainMonOrderRules
```
During a Battle Choice challenge,\nthe sequence of POKéMON cannot be\lchanged.\pThe sequence must be set before\nstarting your challenge.$
```

# BattleFrontier_BattlePyramidLobby

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_LOBBY`
- **layout**: `LAYOUT_BATTLE_FRONTIER_BATTLE_PYRAMID_LOBBY`
- **music**: `MUS_B_PYRAMID`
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
| `LOCALID_PYRAMID_LOBBY_ATTENDANT` | `OBJ_EVENT_GFX_HIKER` | 7,12 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_BattlePyramidLobby_EventScript_Attendant` | `0` |
| `LOCALID_PYRAMID_LOBBY_HINT_GIVER` | `OBJ_EVENT_GFX_HEX_MANIAC` | 14,13 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_BattlePyramidLobby_EventScript_HintGiver` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 2,15 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePyramidLobby_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 12,16 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_BattlePyramidLobby_EventScript_FatMan` | `0` |

## Warps (1)
- #0 (7,17) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #3

## BG events / signs (2)
- (5,12) [sign] → `BattleFrontier_BattlePyramidLobby_EventScript_ShowResults`
- (1,12) [sign] → `BattleFrontier_BattlePyramidLobby_EventScript_RulesBoard`

## Referenced flags (1)
- `FLAG_STORING_ITEMS_IN_PYRAMID_BAG`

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

## Scripts (76)
### BattleFrontier_BattlePyramidLobby_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, BattleFrontier_BattlePyramidLobby_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, BattleFrontier_BattleDomeLobby_OnWarp
```
### BattleFrontier_BattlePyramidLobby_OnWarp
```
map_script_2 VAR_TEMP_1, 0, BattleFrontier_BattlePyramidLobby_EventScript_TurnPlayerNorth
```
### BattleFrontier_BattlePyramidLobby_EventScript_TurnPlayerNorth
```
setvar VAR_TEMP_1, 1
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### BattleFrontier_BattlePyramidLobby_OnFrame
```
map_script_2 VAR_TEMP_CHALLENGE_STATUS, 0, BattleFrontier_BattlePyramidLobby_EventScript_GetChallengeStatus
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING, BattleFrontier_BattlePyramidLobby_EventScript_QuitWithoutSaving
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_PAUSED, BattleFrontier_BattlePyramidLobby_EventScript_ResumeChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_WON, BattleFrontier_BattlePyramidLobby_EventScript_WonChallenge
map_script_2 VAR_TEMP_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST, BattleFrontier_BattlePyramidLobby_EventScript_LostChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_GetChallengeStatus
```
frontier_getstatus
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_QuitWithoutSaving
```
lockall
message BattleFrontier_BattlePyramidLobby_Text_DidntSaveBeforeQuittingTakeBag
waitmessage
playse SE_EXP_MAX
waitse
closemessage
pyramid_set PYRAMID_DATA_WIN_STREAK, 0
pyramid_set PYRAMID_DATA_WIN_STREAK_ACTIVE, FALSE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_WonChallenge
```
lockall
frontier_isbrain
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePyramidLobby_EventScript_DefeatedKing
msgbox BattleFrontier_BattlePyramidLobby_Text_YouveConqueredPyramid, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_GiveBattlePoints
```
### BattleFrontier_BattlePyramidLobby_EventScript_DefeatedKing
```
msgbox BattleFrontier_BattlePyramidLobby_Text_YouveDefeatedPyramidKing, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveBattlePoints
```
special DoBattlePyramidMonsHaveHeldItem
call_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePyramidLobby_EventScript_StoreHeldItemsInPyramidBag
clearflag FLAG_STORING_ITEMS_IN_PYRAMID_BAG
frontier_checkairshow
special LoadPlayerParty
pyramid_clearhelditems
special HealPlayerParty
message BattleFrontier_BattlePyramidLobby_Text_UsedBattleBagWillBeKept
waitmessage
playse SE_EXP_MAX
waitse
msgbox BattleFrontier_BattlePyramidLobby_Text_GiveYouTheseBattlePoints, MSGBOX_DEFAULT
frontier_givepoints
msgbox BattleFrontier_Text_ObtainedXBattlePoints, MSGBOX_GETPOINTS
message BattleFrontier_BattlePyramidLobby_Text_RecordResultsWait
waitmessage
pyramid_setprize
pyramid_save 0
playse SE_SAVE
waitse
msgbox BattleFrontier_BattlePyramidLobby_Text_LookForwardToNextChallenge, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_LostChallenge
```
frontier_checkairshow
special LoadPlayerParty
pyramid_clearhelditems
special HealPlayerParty
lockall
message BattleFrontier_BattlePyramidLobby_Text_DisappointingHereIsBag
waitmessage
playse SE_EXP_MAX
waitse
message BattleFrontier_BattlePyramidLobby_Text_RecordResultsWait
waitmessage
pyramid_set PYRAMID_DATA_WIN_STREAK_ACTIVE, FALSE
pyramid_save 0
playse SE_SAVE
waitse
msgbox BattleFrontier_BattlePyramidLobby_Text_LookForwardToNextChallenge, MSGBOX_DEFAULT
closemessage
setvar VAR_TEMP_CHALLENGE_STATUS, 255
releaseall
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_ResumeChallenge
```
goto BattleFrontier_BattlePyramidLobby_EventScript_EnterChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_Attendant
```
lock
faceplayer
setvar VAR_FRONTIER_FACILITY, FRONTIER_FACILITY_PYRAMID
setvar VAR_FRONTIER_BATTLE_MODE, FRONTIER_MODE_SINGLES
special SavePlayerParty
msgbox BattleFrontier_BattlePyramidLobby_Text_WelcomeToBattlePyramid, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePyramidLobby_EventScript_AskTakeChallenge
```
message BattleFrontier_BattlePyramidLobby_Text_EmbarkOnChallenge
waitmessage
multichoice 17, 6, MULTI_CHALLENGEINFO, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePyramidLobby_EventScript_TryEnterChallenge
case 1, BattleFrontier_BattlePyramidLobby_EventScript_ExplainChallenge
case 2, BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_TryEnterChallenge
```
message BattleFrontier_BattlePyramidLobby_Text_WhichLevelMode
waitmessage
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_TENT, BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
frontier_checkineligible
goto_if_eq VAR_0x8004, TRUE, BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMons
frontier_set FRONTIER_DATA_LVL_MODE, VAR_RESULT
msgbox BattleFrontier_BattlePyramidLobby_Text_SelectThreeMons, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
call BattleFrontier_EventScript_GetLvlMode
copyvar VAR_0x8004, VAR_RESULT
setvar VAR_0x8005, FRONTIER_PARTY_SIZE
special ChoosePartyForBattleFrontier
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePyramidLobby_EventScript_LoadPartyAndCancelChallenge
msgbox BattleFrontier_BattlePyramidLobby_Text_OkayToSaveBeforeChallenge, MSGBOX_YESNO
switch VAR_RESULT
case NO, BattleFrontier_BattlePyramidLobby_EventScript_LoadPartyAndCancelChallenge
case YES, BattleFrontier_BattlePyramidLobby_EventScript_SaveBeforeChallenge
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_LoadPartyAndCancelChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_SaveBeforeChallenge
```
setvar VAR_TEMP_CHALLENGE_STATUS, 0
frontier_set FRONTIER_DATA_SELECTED_MON_ORDER
pyramid_init
pyramid_set PYRAMID_DATA_WIN_STREAK_ACTIVE, TRUE
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_SAVING
frontier_set FRONTIER_DATA_PAUSED, FALSE
pyramid_seedfloor
pyramid_settrainers
special LoadPlayerParty
closemessage
delay 2
call Common_EventScript_SaveGame
setvar VAR_TEMP_CHALLENGE_STATUS, 255
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePyramidLobby_EventScript_CancelChallengeSaveFailed
```
### BattleFrontier_BattlePyramidLobby_EventScript_EnterChallenge
```
special SavePlayerParty
frontier_setpartyorder FRONTIER_PARTY_SIZE
msgbox BattleFrontier_BattlePyramidLobby_Text_ShowYouIntoPyramid, MSGBOX_DEFAULT
closemessage
call BattleFrontier_BattlePyramidLobby_EventScript_WalkToPanelAndReceiveBag
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
setvar VAR_RESULT, 0
special HealPlayerParty
warp MAP_BATTLE_FRONTIER_BATTLE_PYRAMID_FLOOR, 1, 1
setvar VAR_TEMP_CHALLENGE_STATUS, 0
waitstate
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_ExplainChallenge
```
msgbox BattleFrontier_BattlePyramidLobby_Text_ExplainBattlePyramid, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_AskTakeChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMons
```
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMonsLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMonsLvOpen
```
### BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMonsLv50
```
msgbox BattleFrontier_BattlePyramidLobby_Text_NotEnoughValidMonsLv50, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_NotEnoughValidMonsLvOpen
```
msgbox BattleFrontier_BattlePyramidLobby_Text_NotEnoughValidMonsLvOpen, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_EndCancelChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_CancelChallengeSaveFailed
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, 0
goto BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
```
### BattleFrontier_BattlePyramidLobby_EventScript_LoadPartyAndCancelChallenge
```
special LoadPlayerParty
```
### BattleFrontier_BattlePyramidLobby_EventScript_CancelChallenge
```
msgbox BattleFrontier_BattlePyramidLobby_Text_AwaitFutureChallenge, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePyramidLobby_EventScript_EndCancelChallenge
```
release
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintGiver
```
lockall
applymovement LOCALID_PYRAMID_LOBBY_HINT_GIVER, Common_Movement_FacePlayer
waitmovement 0
msgbox BattleFrontier_BattlePyramidLobby_Text_TellYouWhatMisfortunesAwait, MSGBOX_DEFAULT
call BattleFrontier_BattlePyramidLobby_EventScript_GiveHint
msgbox BattleFrontier_BattlePyramidLobby_Text_BelieveMyFortunesOrNot, MSGBOX_DEFAULT
releaseall
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveHint
```
multichoice 17, 6, MULTI_LEVEL_MODE, FALSE
switch VAR_RESULT
case FRONTIER_LVL_50, BattleFrontier_BattlePyramidLobby_EventScript_GiveHintLv50
case FRONTIER_LVL_OPEN, BattleFrontier_BattlePyramidLobby_EventScript_GiveHintLvOpen
case FRONTIER_LVL_TENT, BattleFrontier_BattlePyramidLobby_EventScript_NoHint
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_NoHint
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_NoHint
```
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveHintLv50
```
msgbox BattleFrontier_BattlePyramidLobby_Text_Aah, MSGBOX_DEFAULT
pyramid_get PYRAMID_DATA_WIN_STREAK_ACTIVE_50
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePyramidLobby_EventScript_GiveHintGetLv50Streak
setvar VAR_RESULT, 0
goto BattleFrontier_BattlePyramidLobby_EventScript_DoHintComment
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveHintGetLv50Streak
```
pyramid_get PYRAMID_DATA_WIN_STREAK_50
goto BattleFrontier_BattlePyramidLobby_EventScript_DoHintComment
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveHintLvOpen
```
msgbox BattleFrontier_BattlePyramidLobby_Text_Aah, MSGBOX_DEFAULT
pyramid_get PYRAMID_DATA_WIN_STREAK_ACTIVE_OPEN
goto_if_ne VAR_RESULT, FALSE, BattleFrontier_BattlePyramidLobby_EventScript_GiveHintGetLvOpenStreak
setvar VAR_RESULT, 0
goto BattleFrontier_BattlePyramidLobby_EventScript_DoHintComment
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_GiveHintGetLvOpenStreak
```
pyramid_get PYRAMID_DATA_WIN_STREAK_OPEN
goto BattleFrontier_BattlePyramidLobby_EventScript_DoHintComment
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_DoHintComment
```
copyvar VAR_0x8004, VAR_RESULT
special GetBattlePyramidHint
switch VAR_RESULT
case 0, BattleFrontier_BattlePyramidLobby_EventScript_HintParalysis
case 1, BattleFrontier_BattlePyramidLobby_EventScript_HintPoison
case 2, BattleFrontier_BattlePyramidLobby_EventScript_HintBurn
case 3, BattleFrontier_BattlePyramidLobby_EventScript_HintPPWaste
case 4, BattleFrontier_BattlePyramidLobby_EventScript_HintLevitate
case 5, BattleFrontier_BattlePyramidLobby_EventScript_HintTrapAbility
case 6, BattleFrontier_BattlePyramidLobby_EventScript_HintIce
case 7, BattleFrontier_BattlePyramidLobby_EventScript_HintExplosion
case 8, BattleFrontier_BattlePyramidLobby_EventScript_HintPsychic
case 9, BattleFrontier_BattlePyramidLobby_EventScript_HintRock
case 10, BattleFrontier_BattlePyramidLobby_EventScript_HintFighting
case 11, BattleFrontier_BattlePyramidLobby_EventScript_HintWeather
case 12, BattleFrontier_BattlePyramidLobby_EventScript_HintBug
case 13, BattleFrontier_BattlePyramidLobby_EventScript_HintDark
case 14, BattleFrontier_BattlePyramidLobby_EventScript_HintWater
case 15, BattleFrontier_BattlePyramidLobby_EventScript_HintGhost
case 16, BattleFrontier_BattlePyramidLobby_EventScript_HintSteel
case 17, BattleFrontier_BattlePyramidLobby_EventScript_HintFlyingDragon
case 18, BattleFrontier_BattlePyramidLobby_EventScript_HintStoneEvolve
case 19, BattleFrontier_BattlePyramidLobby_EventScript_HintNormal
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintParalysis
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintParalysis, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintPoison
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintPoison, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintBurn
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintBurn, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintPPWaste
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintPPWaste, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintLevitate
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintLevitate, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintTrapAbility
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintTrapAbility, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintIce
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintIce, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintExplosion
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintExplosion, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintPsychic
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintPsychic, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintRock
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintRock, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintFighting
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintFighting, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintWeather
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintWeather, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintBug
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintBug, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintDark
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintDark, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintWater
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintWater, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintGhost
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintGhost, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintSteel
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintSteel, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintFlyingDragon
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintFlyingDragon, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintStoneEvolve
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintStoneEvolve, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_HintNormal
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HintNormal, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_ShowResults
```
lockall
frontier_results FRONTIER_FACILITY_PYRAMID
waitbuttonpress
special RemoveRecordsWindow
releaseall
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_WalkToPanelAndReceiveBag
```
applymovement LOCALID_PYRAMID_LOBBY_ATTENDANT, BattleFrontier_BattlePyramidLobby_Movement_AttendantWalkToPanel
applymovement LOCALID_PLAYER, BattleFrontier_BattlePyramidLobby_Movement_PlayerWalkToPanel
waitmovement 0
msgbox BattleFrontier_BattlePyramidLobby_Text_WeWillHoldBagForSafekeeping, MSGBOX_DEFAULT
pyramid_get PYRAMID_DATA_WIN_STREAK
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePyramidLobby_EventScript_ReceiveNewBattleBag
msgbox BattleFrontier_BattlePyramidLobby_Text_PleaseTakePreviousBattleBag, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReceiveBattleBag
```
### BattleFrontier_BattlePyramidLobby_EventScript_ReceiveNewBattleBag
```
msgbox BattleFrontier_BattlePyramidLobby_Text_PleaseTakeThisBattleBag, MSGBOX_DEFAULT
```
### BattleFrontier_BattlePyramidLobby_EventScript_ReceiveBattleBag
```
message BattleFrontier_BattlePyramidLobby_Text_ExchangedBagForBattleBag
waitmessage
playse SE_EXP_MAX
waitse
msgbox BattleFrontier_BattlePyramidLobby_Text_StepOnFloorPanel, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PYRAMID_LOBBY_ATTENDANT, BattleFrontier_BattlePyramidLobby_Movement_AttendantMoveAside
waitmovement 0
applymovement LOCALID_PLAYER, BattleFrontier_BattlePyramidLobby_Movement_PlayerStepOnPanel
waitmovement 0
return
```
### BattleFrontier_BattlePyramidLobby_Movement_AttendantWalkToPanel
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
face_down
step_end
```
### BattleFrontier_BattlePyramidLobby_Movement_PlayerWalkToPanel
```
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
walk_up
step_end
```
### BattleFrontier_BattlePyramidLobby_Movement_AttendantMoveAside
```
walk_right
face_left
step_end
```
### BattleFrontier_BattlePyramidLobby_Movement_PlayerStepOnPanel
```
walk_up
walk_up
step_end
```
### BattleFrontier_BattlePyramidLobby_EventScript_StoreHeldItemsInPyramidBag
```
msgbox BattleFrontier_BattlePyramidLobby_Text_MonHoldingItemCannotTake, MSGBOX_DEFAULT
setflag FLAG_STORING_ITEMS_IN_PYRAMID_BAG
special TryStoreHeldItemsInPyramidBag
goto_if_eq VAR_RESULT, 0, BattleFrontier_BattlePyramidLobby_EventScript_HeldItemsStoredInPyramidBag
message BattleFrontier_BattlePyramidLobby_Text_BagCannotHoldPickItemsToKeep
waitmessage
goto BattleFrontier_BattlePyramidLobby_EventScript_PickItemsToKeep
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_HeldItemsStoredInPyramidBag
```
msgbox BattleFrontier_BattlePyramidLobby_Text_HeldItemsMovedToBag, MSGBOX_DEFAULT
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_PickItemsToKeep
```
multichoice 17, 6, MULTI_FRONTIER_ITEM_CHOOSE, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePyramidLobby_EventScript_PickItemsFromBag
case 1, BattleFrontier_BattlePyramidLobby_EventScript_PickItemsFromParty
case 2, BattleFrontier_BattlePyramidLobby_EventScript_ExitPickItems
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_ExitPickItems
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_PickItemsFromBag
```
special ChooseItemsToTossFromPyramidBag
message BattleFrontier_BattlePyramidLobby_Text_PickItemsToKeep
waitmessage
goto BattleFrontier_BattlePyramidLobby_EventScript_PickItemsToKeep
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_PickItemsFromParty
```
special BattlePyramidChooseMonHeldItems
message BattleFrontier_BattlePyramidLobby_Text_PickItemsToKeep
waitmessage
goto BattleFrontier_BattlePyramidLobby_EventScript_PickItemsToKeep
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_ExitPickItems
```
special DoBattlePyramidMonsHaveHeldItem
goto_if_eq VAR_RESULT, TRUE, BattleFrontier_BattlePyramidLobby_EventScript_PartyStillHasHeldItems
return
```
### BattleFrontier_BattlePyramidLobby_EventScript_PartyStillHasHeldItems
```
msgbox BattleFrontier_BattlePyramidLobby_Text_LeastOneMonHoldingItem, MSGBOX_DEFAULT
message BattleFrontier_BattlePyramidLobby_Text_PickItemsToKeep
waitmessage
goto BattleFrontier_BattlePyramidLobby_EventScript_PickItemsToKeep
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_Woman
```
msgbox BattleFrontier_BattlePyramidLobby_Text_TrainersNoticeRunning, MSGBOX_NPC
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_FatMan
```
msgbox BattleFrontier_BattlePyramidLobby_Text_LostLotOfItems, MSGBOX_NPC
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_RulesBoard
```
lockall
msgbox BattleFrontier_BattlePyramidLobby_Text_RulesAreListed, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
```
message BattleFrontier_BattlePyramidLobby_Text_ReadWhichHeading
waitmessage
multichoice 15, 2, MULTI_BATTLE_PYRAMID_RULES, FALSE
switch VAR_RESULT
case 0, BattleFrontier_BattlePyramidLobby_EventScript_RulesPokemon
case 1, BattleFrontier_BattlePyramidLobby_EventScript_RulesTrainers
case 2, BattleFrontier_BattlePyramidLobby_EventScript_RulesMaze
case 3, BattleFrontier_BattlePyramidLobby_EventScript_RulesBag
case 4, BattleFrontier_BattlePyramidLobby_EventScript_ExitRules
case MULTI_B_PRESSED, BattleFrontier_BattlePyramidLobby_EventScript_ExitRules
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_RulesPokemon
```
msgbox BattleFrontier_BattlePyramidLobby_Text_ExplainMonRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_RulesTrainers
```
msgbox BattleFrontier_BattlePyramidLobby_Text_ExplainTrainerRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_RulesMaze
```
msgbox BattleFrontier_BattlePyramidLobby_Text_ExplainMazeRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_RulesBag
```
msgbox BattleFrontier_BattlePyramidLobby_Text_ExplainBagRules, MSGBOX_DEFAULT
goto BattleFrontier_BattlePyramidLobby_EventScript_ReadRulesBoard
end
```
### BattleFrontier_BattlePyramidLobby_EventScript_ExitRules
```
releaseall
end
```

## Texts (64)
### BattleFrontier_BattlePyramidLobby_Text_WelcomeToBattlePyramid
```
Where the courage of TRAINERS\nis put to the test!\pWelcome to the BATTLE PYRAMID!\pI am your guide to\nthe Battle Quest.$
```
### BattleFrontier_BattlePyramidLobby_Text_EmbarkOnChallenge
```
Have you the courage to embark on\nthe Battle Quest challenge?$
```
### BattleFrontier_BattlePyramidLobby_Text_AwaitFutureChallenge
```
We await your challenge in the future!$
```
### BattleFrontier_BattlePyramidLobby_Text_ExplainBattlePyramid
```
The Battle Quest is a battling\nevent in which you must explore\lthe PYRAMID and try to reach the top.\pIn the PYRAMID are seven floors of\nmazes, all of them filled with not only\lskilled TRAINERS but also wild POKéMON.\pYou must enter with three POKéMON,\nnone of them holding an item.\pOn your ascent, you will be provided\nwith a BATTLE BAG for items.\pIf you fail in your challenge, any item\nplaced in the BATTLE BAG disappears.\pIf you want to interrupt your\nchallenge, you must select “REST”\land save the game.\pIf you don't save before interrupting,\nyou will be disqualified.$
```
### BattleFrontier_BattlePyramidLobby_Text_WhichLevelMode
```
The PYRAMID offers two courses,\nLevel 50 and Open Level.\lWhich will you enter?$
```
### BattleFrontier_BattlePyramidLobby_Text_SelectThreeMons
```
Very good. Now, please select the three\nPOKéMON you wish to accompany you.$
```
### BattleFrontier_BattlePyramidLobby_Text_NotEnoughValidMonsLvOpen
```
A slight problem, adventurer!\pYou seem to not have the three\nPOKéMON qualified for the challenge.\pPlease also remember to take all\nitems from your POKéMON.\pEGGS{STR_VAR_1} ineligible.\pWhen you are ready, please have\na word with me.$
```
### BattleFrontier_BattlePyramidLobby_Text_NotEnoughValidMonsLv50
```
A slight problem, adventurer!\pYou seem to not have the three\nPOKéMON qualified for the challenge.\pThe three POKéMON must be different\nand each no higher than Level 50.\pPlease also remember to take all\nitems from your POKéMON.\pEGGS{STR_VAR_1} ineligible.\pWhen you are ready, please have\na word with me.$
```
### BattleFrontier_BattlePyramidLobby_Text_OkayToSaveBeforeChallenge
```
Before you enter the BATTLE PYRAMID,\nthe game must be saved. Is that okay?$
```
### BattleFrontier_BattlePyramidLobby_Text_ShowYouIntoPyramid
```
Very good. I will now show you into\nthe BATTLE PYRAMID.$
```
### BattleFrontier_BattlePyramidLobby_Text_WeWillHoldBagForSafekeeping
```
We will hold your BAG for safekeeping,\n{PLAYER}, while you are exploring.$
```
### BattleFrontier_BattlePyramidLobby_Text_PleaseTakePreviousBattleBag
```
In exchange, please take this BATTLE\nBAG, the one you used previously.$
```
### BattleFrontier_BattlePyramidLobby_Text_PleaseTakeThisBattleBag
```
In exchange, please take this\nBATTLE BAG.$
```
### BattleFrontier_BattlePyramidLobby_Text_ExchangedBagForBattleBag
```
{PLAYER} exchanged the BAG for\nthe BATTLE BAG.$
```
### BattleFrontier_BattlePyramidLobby_Text_StepOnFloorPanel
```
When you step on this floor panel,\nyou will be transported to a higher\lfloor in the PYRAMID.\pI hope for your sake that your\nquest goes safely!$
```
### BattleFrontier_BattlePyramidLobby_Text_DidntSaveBeforeQuittingTakeBag
```
A major problem, explorer!\pYou did not save before ending\nyour challenge the last time.\pConsequently, your challenge has\nbeen disqualified, I'm sorry to say.\pHere is the BAG we've been holding\nfor you.\p{PLAYER} got the BAG back.$
```
### BattleFrontier_BattlePyramidLobby_Text_YouveConqueredPyramid
```
Excellent to see you back!\pYou've conquered the PYRAMID!\nHow splendid!$
```
### BattleFrontier_BattlePyramidLobby_Text_MonHoldingItemCannotTake
```
Ah, a slight problem.\pAt least one POKéMON is holding\nan item.\pI'm sorry to say, items obtained in\nthe PYRAMID cannot be taken away.$
```
### BattleFrontier_BattlePyramidLobby_Text_HeldItemsMovedToBag
```
All items held by your POKéMON will be\nmoved to your BATTLE BAG, {PLAYER}.$
```
### BattleFrontier_BattlePyramidLobby_Text_BagCannotHoldPickItemsToKeep
```
The BATTLE BAG cannot hold all your\nitems, I'm sorry to say.\pPlease pick the items you'll keep in the\nBATTLE BAG, and with your POKéMON.$
```
### BattleFrontier_BattlePyramidLobby_Text_LeastOneMonHoldingItem
```
At least one POKéMON is still\nholding an item.$
```
### BattleFrontier_BattlePyramidLobby_Text_PickItemsToKeep
```
Please pick the items you'll keep in the\nBATTLE BAG, and with your POKéMON.$
```
### BattleFrontier_BattlePyramidLobby_Text_ReturnedEverythingMonsHeld
```
{PLAYER} returned everything that\nthe POKéMON held.$
```
### BattleFrontier_BattlePyramidLobby_Text_UsedBattleBagWillBeKept
```
The BATTLE BAG you used will be kept\nin readiness for your next challenge.\p{PLAYER} turned the BATTLE BAG over\nfor the BAG's return.$
```
### BattleFrontier_BattlePyramidLobby_Text_RecordResultsWait
```
I must record your results.\nPlease wait.$
```
### BattleFrontier_BattlePyramidLobby_Text_ForConqueringPyramidTakeThis
```
As a memento for conquering\nthe BATTLE PYRAMID, please take this.$
```
### BattleFrontier_BattlePyramidLobby_Text_ReceivedPrizeItem
```
{PLAYER} received the prize\n{STR_VAR_1}.$
```
### BattleFrontier_BattlePyramidLobby_Text_BagIsFull
```
…Ah…\nYour BAG appears to be filled.\pPlease return after you've organized\nyour BAG's contents.$
```
### BattleFrontier_BattlePyramidLobby_Text_DisappointingHereIsBag
```
How disappointing for you…\pHere is the BAG we've been holding\nfor you.\p{PLAYER} got the BAG back.$
```
### BattleFrontier_BattlePyramidLobby_Text_LookForwardToNextChallenge
```
We look forward to your\nnext challenge!$
```
### BattleFrontier_BattlePyramidLobby_Text_HereIsPrize
```
We have been looking forward to\nyour arrival!\pHere is your prize for conquering\nthe PYRAMID.$
```
### BattleFrontier_BattlePyramidLobby_Text_TellYouWhatMisfortunesAwait
```
Welcome…\pI shall be pleased to tell you what\nmisfortunes await in the PYRAMID…$
```
### BattleFrontier_BattlePyramidLobby_Text_Aah
```
… … … … … …\n… … … … … …\p… … … … … …\nAah!$
```
### BattleFrontier_BattlePyramidLobby_Text_HintParalysis
```
I see a shower of sparks…\p…And in it, I see your POKéMON\nstruggling with paralysis…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintPoison
```
I see poison…\p…And, I see your POKéMON suffering\nfrom the effects of poison…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintBurn
```
I see bright red flames…\p…And, I see your POKéMON suffering\nfrom burns…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintPPWaste
```
I sense the tremendous pressure of\nunrequited anger…\pIt is a curse…\p…And, I see your POKéMON drained of\nPower Points and having no recourse\lbut to use STRUGGLE…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintLevitate
```
I see POKéMON loftily airborne…\p…And, I see your POKéMON frustrated\nby powerless GROUND-type moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintTrapAbility
```
I sense terrific energy rising from\nthe ground below…\p…And, I see your POKéMON unable to\nescape the power's clutches…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintIce
```
I see ICE-type POKéMON…\p…And, I see your POKéMON fighting\nthe freezing effects of ice…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintExplosion
```
I see a flurry of moves that imperil\nthe user…\p…And, I see your POKéMON falling\nto them…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintPsychic
```
I see PSYCHIC-type POKéMON…\p…And, I see your POKéMON in torment\nfrom PSYCHIC moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintRock
```
I see ROCK-type POKéMON…\p…And, I see your POKéMON suffering\nfrom ROCK moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintFighting
```
I see FIGHTING-type POKéMON…\p…And, I see your POKéMON pummeled\nby FIGHTING moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintWeather
```
RAIN DANCE… SUNNY DAY…\nSANDSTORM… HAIL…\pI see POKéMON that become stronger\nwith the weather…\p…And, I see your POKéMON confounded\nby different types of moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintBug
```
I see BUG-type POKéMON…\p…And, I see your POKéMON suffering\nfrom different kinds of attacks…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintDark
```
I see DARK-type POKéMON…\p…And, I see your POKéMON suffering\nfrom DARK-type moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintWater
```
I see WATER-type POKéMON…\p…And, I see your POKéMON suffering\nfrom WATER-type moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintGhost
```
I see GHOST-type POKéMON…\p…And, I see your POKéMON suffering\nfrom GHOST-type moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintSteel
```
I see STEEL-type POKéMON…\p…And, I see your POKéMON suffering\nfrom enormously powerful moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintFlyingDragon
```
I see flying POKéMON…\p…And, I see your POKéMON suffering\nfrom enormously powerful moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintStoneEvolve
```
I see those that have evolved from\nthe power of stones…\pI also sense fire, water,\nand electricity…\p…And, I see your POKéMON suffering\nfrom those three powers…$
```
### BattleFrontier_BattlePyramidLobby_Text_HintNormal
```
I see NORMAL-type POKéMON…\p…And, I see your POKéMON suffering\nfrom enormously powerful moves…$
```
### BattleFrontier_BattlePyramidLobby_Text_BelieveMyFortunesOrNot
```
Whether you believe my fortunes\nor not, the choice is yours…\pThe future can be changed anytime…\nI wish you safe passage…$
```
### BattleFrontier_BattlePyramidLobby_Text_TrainersNoticeRunning
```
Did you know?\pIf you run fast, TRAINERS may notice\nand come after you for a battle.\pSo, if you want to avoid TRAINERS,\ndon't catch their eyes, but sneak\lcautiously and quietly past them.$
```
### BattleFrontier_BattlePyramidLobby_Text_LostLotOfItems
```
Awaaaaaaarrrrgh!\pI had a whole lot of items, but I lost\nthem all when I lost!\pAwaaaaaaarrrrgh!$
```
### BattleFrontier_BattlePyramidLobby_Text_YouveDefeatedPyramidKing
```
Welcome back!\nYou've done the unthinkable!\pYou've defeated the PYRAMID KING\nand conquered the BATTLE PYRAMID!$
```
### BattleFrontier_BattlePyramidLobby_Text_GiveYouTheseBattlePoints
```
Young explorer!\nIn commendation of your courage,\lwe give you these Battle Point(s)!$
```
### BattleFrontier_BattlePyramidLobby_Text_RulesAreListed
```
The Battle Quest rules are listed.$
```
### BattleFrontier_BattlePyramidLobby_Text_ReadWhichHeading
```
Which heading do you want to read?$
```
### BattleFrontier_BattlePyramidLobby_Text_ExplainMonRules
```
When the PYRAMID is conquered,\nthe wild POKéMON that appear in it\lare replaced by different kinds.\pExplore, observe, and learn what kinds\nof wild POKéMON you may encounter.$
```
### BattleFrontier_BattlePyramidLobby_Text_ExplainTrainerRules
```
TRAINERS are lying in wait for you\ninside the PYRAMID.\pOn each floor, there are up to\neight TRAINERS.\pWhen you defeat a TRAINER, you will\nget a helpful hint for your adventure.$
```
### BattleFrontier_BattlePyramidLobby_Text_ExplainMazeRules
```
The mazes in the PYRAMID rearrange\nthemselves every time you enter it.\pThe mazes are poorly lit.\nYou must advance with caution.\pThe light grows brighter whenever you\ndefeat a wild POKéMON or a TRAINER.$
```
### BattleFrontier_BattlePyramidLobby_Text_ExplainBagRules
```
The BATTLE BAG serves as your BAG\nwhile in the PYRAMID.\pThere are two separate BATTLE BAGS--\none each for the Level 50 and\lOpen Level adventures.\pThey each can hold up to 99 pieces\nof ten kinds of items.\pThe contents of the BATTLE BAG are\nlost if you fail in your quest.$
```

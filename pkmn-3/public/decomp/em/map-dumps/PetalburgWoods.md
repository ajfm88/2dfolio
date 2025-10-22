# PetalburgWoods

## Metadata
- **id**: `MAP_PETALBURG_WOODS`
- **layout**: `LAYOUT_PETALBURG_WOODS`
- **music**: `MUS_PETALBURG_WOODS`
- **region_map_section**: `MAPSEC_PETALBURG_WOODS`
- **weather**: `WEATHER_SHADE`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (13 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 19,10 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_11` |
| `` | `OBJ_EVENT_GFX_CUTTABLE_TREE` | 19,11 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_CutTree` | `FLAG_TEMP_12` |
| `LOCALID_PETALBURG_WOODS_GRUNT` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 26,17 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_PETALBURG_WOODS_AQUA_GRUNT` |
| `LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE` | `OBJ_EVENT_GFX_MAN_2` | 26,20 | `MOVEMENT_TYPE_LOOK_AROUND` | `0x0` | `FLAG_HIDE_PETALBURG_WOODS_DEVON_EMPLOYEE` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 45,7 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgWoods_EventScript_ItemGreatBall` | `FLAG_ITEM_PETALBURG_WOODS_GREAT_BALL` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 35,20 | `MOVEMENT_TYPE_FACE_DOWN` | `PetalburgWoods_EventScript_ItemXAttack` | `FLAG_ITEM_PETALBURG_WOODS_X_ATTACK` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 4,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `PetalburgWoods_EventScript_ItemEther` | `FLAG_ITEM_PETALBURG_WOODS_ETHER` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 15,19 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `PetalburgWoods_EventScript_Boy1` | `0` |
| `` | `OBJ_EVENT_GFX_BUG_CATCHER` | 7,32 | `MOVEMENT_TYPE_FACE_DOWN_LEFT_AND_RIGHT` | `PetalburgWoods_EventScript_Lyle` | `0` |
| `` | `OBJ_EVENT_GFX_BUG_CATCHER` | 4,14 | `MOVEMENT_TYPE_FACE_DOWN_UP_AND_RIGHT` | `PetalburgWoods_EventScript_James` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_3` | 30,34 | `MOVEMENT_TYPE_WANDER_AROUND` | `PetalburgWoods_EventScript_Boy2` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 4,26 | `MOVEMENT_TYPE_LOOK_AROUND` | `PetalburgWoods_EventScript_ItemParalyzeHeal` | `FLAG_ITEM_PETALBURG_WOODS_PARALYZE_HEAL` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 33,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `PetalburgWoods_EventScript_Girl` | `0` |

## Warps (6)
- #0 (14,5) → `MAP_ROUTE104` warp #2
- #1 (15,5) → `MAP_ROUTE104` warp #3
- #2 (16,38) → `MAP_ROUTE104` warp #4
- #3 (17,38) → `MAP_ROUTE104` warp #5
- #4 (36,38) → `MAP_ROUTE104` warp #6
- #5 (37,38) → `MAP_ROUTE104` warp #7

## Coord events / triggers (2)
- (26,23) → `PetalburgWoods_EventScript_DevonResearcherLeft` (if `VAR_PETALBURG_WOODS_STATE` == `0`)
- (27,23) → `PetalburgWoods_EventScript_DevonResearcherRight` (if `VAR_PETALBURG_WOODS_STATE` == `0`)

## BG events / signs (6)
- (14,32) [sign] → `PetalburgWoods_EventScript_Sign1`
- (39,35) [hidden_item] → ``
- (26,6) [hidden_item] → ``
- (40,29) [hidden_item] → ``
- (4,19) [hidden_item] → ``
- (11,8) [sign] → `PetalburgWoods_EventScript_Sign2`

## Referenced flags (2)
- `FLAG_HAS_MATCH_CALL`
- `FLAG_RECEIVED_MIRACLE_SEED`

## Referenced variables (3)
- `VAR_0x8004`
- `VAR_PETALBURG_WOODS_STATE`
- `VAR_RESULT`

## Scripts (35)
### PetalburgWoods_EventScript_DevonResearcherLeft
```
lockall
call PetalburgWoods_EventScript_DevonResearcherIntro
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherApproachPlayerLeft
waitmovement 0
msgbox PetalburgWoods_Text_HaveYouSeenShroomish, MSGBOX_DEFAULT
closemessage
playbgm MUS_ENCOUNTER_AQUA, FALSE
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaEntrance
waitmovement 0
msgbox PetalburgWoods_Text_IWasGoingToAmbushYou, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaApproachResearcherLeft
waitmovement 0
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox PetalburgWoods_Text_HandOverThosePapers, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherFleeToPlayerLeft
waitmovement 0
msgbox PetalburgWoods_Text_YouHaveToHelpMe, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaApproachPlayer
waitmovement 0
msgbox PetalburgWoods_Text_NoOneCrossesTeamAqua, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_GRUNT_PETALBURG_WOODS, PetalburgWoods_Text_YoureKiddingMe
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaBackOff
waitmovement 0
call PetalburgWoods_EventScript_DevonResearcherPostBattle
applymovement LOCALID_PLAYER, PetalburgWoods_Movement_WatchResearcherLeave
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherExitLeft
waitmovement 0
goto PetalburgWoods_EventScript_RemoveDevonResearcher
end
```
### PetalburgWoods_EventScript_DevonResearcherRight
```
lockall
call PetalburgWoods_EventScript_DevonResearcherIntro
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherApproachPlayerRight
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
msgbox PetalburgWoods_Text_HaveYouSeenShroomish, MSGBOX_DEFAULT
closemessage
playbgm MUS_ENCOUNTER_AQUA, FALSE
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaEntrance
waitmovement 0
msgbox PetalburgWoods_Text_IWasGoingToAmbushYou, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaApproachResearcherRight
waitmovement 0
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox PetalburgWoods_Text_HandOverThosePapers, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherFleeToPlayerRight
waitmovement 0
msgbox PetalburgWoods_Text_YouHaveToHelpMe, MSGBOX_DEFAULT
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox PetalburgWoods_Text_NoOneCrossesTeamAqua, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_GRUNT_PETALBURG_WOODS, PetalburgWoods_Text_YoureKiddingMe
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaBackOff
waitmovement 0
call PetalburgWoods_EventScript_DevonResearcherPostBattle
applymovement LOCALID_PLAYER, PetalburgWoods_Movement_WatchResearcherLeave
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherExitRight
waitmovement 0
goto PetalburgWoods_EventScript_RemoveDevonResearcher
end
```
### PetalburgWoods_EventScript_DevonResearcherIntro
```
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherLookAround
waitmovement 0
msgbox PetalburgWoods_Text_NotAOneToBeFound, MSGBOX_DEFAULT
closemessage
return
```
### PetalburgWoods_EventScript_DevonResearcherPostBattle
```
msgbox PetalburgWoods_Text_YouveGotSomeNerve, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PETALBURG_WOODS_GRUNT, PetalburgWoods_Movement_AquaRunAway
waitmovement 0
removeobject LOCALID_PETALBURG_WOODS_GRUNT
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox PetalburgWoods_Text_ThatWasAwfullyClose, MSGBOX_DEFAULT
giveitem ITEM_GREAT_BALL
goto_if_eq VAR_RESULT, FALSE, PetalburgWoods_EventScript_BagFull
goto PetalburgWoods_EventScript_DevonResearcherFinish
end
```
### PetalburgWoods_EventScript_BagFull
```
msgbox PetalburgWoods_Text_YoureLoadedWithItems, MSGBOX_DEFAULT
goto PetalburgWoods_EventScript_DevonResearcherFinish
end
```
### PetalburgWoods_EventScript_DevonResearcherFinish
```
msgbox PetalburgWoods_Text_TeamAquaAfterSomethingInRustboro, MSGBOX_DEFAULT
applymovement LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE, PetalburgWoods_Movement_DevonResearcherStartExit
waitmovement 0
msgbox PetalburgWoods_Text_ICantBeWastingTime, MSGBOX_DEFAULT
closemessage
return
```
### PetalburgWoods_EventScript_RemoveDevonResearcher
```
removeobject LOCALID_PETALBURG_WOODS_DEVON_EMPLOYEE
setvar VAR_PETALBURG_WOODS_STATE, 1
releaseall
end
```
### PetalburgWoods_Movement_DevonResearcherLookAround
```
face_up
delay_16
delay_4
face_right
delay_16
delay_8
face_left
delay_16
delay_8
face_down
delay_16
face_right
delay_16
delay_8
face_up
delay_16
step_end
```
### PetalburgWoods_Movement_DevonResearcherExitLeft
```
walk_fast_right
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
step_end
```
### PetalburgWoods_Movement_DevonResearcherApproachPlayerLeft
```
delay_16
face_player
walk_down
walk_down
step_end
```
### PetalburgWoods_Movement_DevonResearcherApproachPlayerRight
```
delay_16
face_player
walk_down
walk_down
walk_down
walk_in_place_faster_right
step_end
```
### PetalburgWoods_Movement_DevonResearcherExitRight
```
walk_fast_left
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
step_end
```
### PetalburgWoods_Movement_WatchResearcherLeave
```
delay_16
delay_16
walk_in_place_faster_up
step_end
```
### PetalburgWoods_Movement_DevonResearcherFleeToPlayerLeft
```
walk_fast_right
walk_fast_down
walk_fast_down
walk_fast_left
walk_in_place_faster_up
step_end
```
### PetalburgWoods_Movement_DevonResearcherFleeToPlayerRight
```
walk_fast_down
walk_fast_right
walk_in_place_faster_up
step_end
```
### PetalburgWoods_Movement_DevonResearcherStartExit
```
walk_in_place_faster_down
delay_16
delay_16
delay_16
delay_16
delay_16
face_up
step_end
```
### PetalburgWoods_Movement_AquaApproachResearcherLeft
```
walk_fast_down
walk_fast_down
step_end
```
### PetalburgWoods_Movement_AquaBackOff
```
lock_facing_direction
walk_up
unlock_facing_direction
step_end
```
### PetalburgWoods_Movement_AquaRunAway
```
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
delay_16
delay_16
step_end
```
### PetalburgWoods_Movement_AquaApproachResearcherRight
```
walk_fast_down
walk_fast_down
walk_fast_down
step_end
```
### PetalburgWoods_Movement_AquaEntrance
```
walk_down
walk_down
delay_16
delay_16
step_end
```
### PetalburgWoods_Movement_AquaApproachPlayer
```
walk_down
step_end
```
### PetalburgWoods_EventScript_Boy1
```
msgbox PetalburgWoods_Text_StayOutOfTallGrass, MSGBOX_NPC
end
```
### PetalburgWoods_EventScript_Boy2
```
msgbox PetalburgWoods_Text_HiddenItemsExplanation, MSGBOX_NPC
end
```
### PetalburgWoods_EventScript_Girl
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_MIRACLE_SEED, PetalburgWoods_EventScript_ExplainMiracleSeed
msgbox PetalburgWoods_Text_TryUsingThisItem, MSGBOX_DEFAULT
giveitem ITEM_MIRACLE_SEED
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_MIRACLE_SEED
release
end
```
### PetalburgWoods_EventScript_ExplainMiracleSeed
```
msgbox PetalburgWoods_Text_MiracleSeedExplanation, MSGBOX_DEFAULT
release
end
```
### PetalburgWoods_EventScript_Sign1
```
msgbox PetalburgWoods_Text_TrainerTipsExperience, MSGBOX_SIGN
end
```
### PetalburgWoods_EventScript_Sign2
```
msgbox PetalburgWoods_Text_TrainerTipsPP, MSGBOX_SIGN
end
```
### PetalburgWoods_EventScript_Lyle
```
trainerbattle_single TRAINER_LYLE, PetalburgWoods_Text_GoBugPokemonTeam, PetalburgWoods_Text_ICouldntWin
msgbox PetalburgWoods_Text_ImOutOfPokeBalls, MSGBOX_AUTOCLOSE
end
```
### PetalburgWoods_EventScript_James
```
trainerbattle_single TRAINER_JAMES_1, PetalburgWoods_Text_InstantlyPopularWithBugPokemon, PetalburgWoods_Text_CantBePopularIfILose, PetalburgWoods_EventScript_TryRegisterJames
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, PetalburgWoods_EventScript_JamesRematch
setvar VAR_0x8004, TRAINER_JAMES_1
specialvar VAR_RESULT, IsTrainerRegistered
goto_if_eq VAR_RESULT, FALSE, PetalburgWoods_EventScript_TryRegisterJames2
msgbox PetalburgWoods_Text_PeopleRespectYou, MSGBOX_DEFAULT
release
end
```
### PetalburgWoods_EventScript_TryRegisterJames
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
goto_if_set FLAG_HAS_MATCH_CALL, PetalburgWoods_EventScript_RegisterJames
release
end
```
### PetalburgWoods_EventScript_RegisterJames
```
msgbox PetalburgWoods_Text_IWantRematch1, MSGBOX_DEFAULT
register_matchcall TRAINER_JAMES_1
release
end
```
### PetalburgWoods_EventScript_TryRegisterJames2
```
goto_if_set FLAG_HAS_MATCH_CALL, PetalburgWoods_EventScript_RegisterJames2
msgbox PetalburgWoods_Text_PeopleRespectYou, MSGBOX_DEFAULT
release
end
```
### PetalburgWoods_EventScript_RegisterJames2
```
msgbox PetalburgWoods_Text_IWantRematch2, MSGBOX_DEFAULT
register_matchcall TRAINER_JAMES_1
release
end
```
### PetalburgWoods_EventScript_JamesRematch
```
trainerbattle_rematch TRAINER_JAMES_1, PetalburgWoods_Text_MyPokemonHaveGrown, PetalburgWoods_Text_CantBePopularIfLose
msgbox PetalburgWoods_Text_IveBeenTrainingHard, MSGBOX_AUTOCLOSE
end
```

## Texts (29)
### PetalburgWoods_Text_NotAOneToBeFound
```
Hmmm…\nNot a one to be found…$
```
### PetalburgWoods_Text_HaveYouSeenShroomish
```
Hello, have you seen any POKéMON\ncalled SHROOMISH around here?\pI really love that POKéMON.$
```
### PetalburgWoods_Text_IWasGoingToAmbushYou
```
I was going to ambush you, but you\nhad to dawdle in PETALBURG WOODS\lforever, didn't you?\pI got sick of waiting, so here I am!$
```
### PetalburgWoods_Text_HandOverThosePapers
```
You! DEVON RESEARCHER!\pHand over those papers!$
```
### PetalburgWoods_Text_YouHaveToHelpMe
```
Aiyeeeh!\pYou're a POKéMON TRAINER, aren't you?\nYou've got to help me, please!$
```
### PetalburgWoods_Text_NoOneCrossesTeamAqua
```
Hunh? What do you think you're doing?\nWhat, you're going to protect him?\pNo one who crosses TEAM AQUA\ngets any mercy, not even a kid!\pCome on and battle me!$
```
### PetalburgWoods_Text_YoureKiddingMe
```
You're kidding me! You're tough!$
```
### PetalburgWoods_Text_YouveGotSomeNerve
```
Grrr… You've got some nerve\nmeddling with TEAM AQUA!\lCome on and battle me again!\pI wish I could say that, but I'm out of\nPOKéMON…\pAnd, hey, we of TEAM AQUA are also\nafter something in RUSTBORO.\pI'll let you go today!$
```
### PetalburgWoods_Text_ThatWasAwfullyClose
```
Whew…\nThat was awfully close!\pThanks to you, he didn't rob me of\nthese important papers.\pI know, I'll give you a GREAT BALL as\nmy thanks!$
```
### PetalburgWoods_Text_TeamAquaAfterSomethingInRustboro
```
Didn't that TEAM AQUA thug say\nthey were after something in\lRUSTBORO, too?$
```
### PetalburgWoods_Text_ICantBeWastingTime
```
Uh-oh! It's a crisis!\nI can't be wasting time!$
```
### PetalburgWoods_Text_YoureLoadedWithItems
```
You're loaded with items.\nI can't give you this GREAT BALL.$
```
### PetalburgWoods_Text_GoBugPokemonTeam
```
I caught a whole bunch of POKéMON!\pGo, go, go!\nMy BUG POKéMON team!$
```
### PetalburgWoods_Text_ICouldntWin
```
I have all these POKéMON,\nbut I couldn't win…$
```
### PetalburgWoods_Text_ImOutOfPokeBalls
```
I caught a bunch of POKéMON.\nNow I'm out of POKé BALLS.$
```
### PetalburgWoods_Text_InstantlyPopularWithBugPokemon
```
If you take BUG POKéMON to school,\nyou get to be instantly popular!$
```
### PetalburgWoods_Text_CantBePopularIfILose
```
I can't be popular if I lose.$
```
### PetalburgWoods_Text_PeopleRespectYou
```
If you have a big BUG POKéMON,\npeople respect you for it.$
```
### PetalburgWoods_Text_IWantRematch1
```
I want a rematch when my BUG\nPOKéMON grow up!\pI'm registering you in my POKéNAV!$
```
### PetalburgWoods_Text_IWantRematch2
```
I want a rematch when my BUG \nPOKéMON grow up!\pI'm registering you in my POKéNAV!$
```
### PetalburgWoods_Text_MyPokemonHaveGrown
```
My BUG POKéMON have grown.\nI'll be popular again.$
```
### PetalburgWoods_Text_CantBePopularIfLose
```
I can't be popular if I lose.$
```
### PetalburgWoods_Text_IveBeenTrainingHard
```
You get to be popular if you have\nstrong POKéMON, right?\lSo, I've been training hard.$
```
### PetalburgWoods_Text_StayOutOfTallGrass
```
Yo, there!\nYour POKéMON doing okay?\pIf your POKéMON are weak and you want\nto avoid battles, you should stay out\lof tall grass.$
```
### PetalburgWoods_Text_HiddenItemsExplanation
```
Sometimes, there are things on the\nground even if you can't see them.\pThat's why I always check where I'm\nwalking.$
```
### PetalburgWoods_Text_TryUsingThisItem
```
Oh, neat!\nThat's the BADGE from RUSTBORO GYM!\pYou must be a TRAINER.\nYou should try using this item.$
```
### PetalburgWoods_Text_MiracleSeedExplanation
```
It's a MIRACLE SEED.\nIf a POKéMON holds that item, its\lGRASS-type moves become stronger.\pBesides MIRACLE SEED, I think there are\nother convenient items for POKéMON\lto hold.$
```
### PetalburgWoods_Text_TrainerTipsExperience
```
TRAINER TIPS\pAny POKéMON that appears even once\nin a battle is awarded EXP Points.\pTo raise a weak POKéMON, put it at the\nleft of the team list.\pAs soon as a battle starts, switch it\nout. It will earn EXP Points without\lbeing exposed to any harm.$
```
### PetalburgWoods_Text_TrainerTipsPP
```
TRAINER TIPS\pIn addition to Hit Points (HP), POKéMON\nhave Power Points (PP) that are used to\lmake moves during battle.\pIf a POKéMON runs out of PP, it must be\ntaken to a POKéMON CENTER.$
```

# BattleFrontier_OutsideWest

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_OUTSIDE_WEST`
- **layout**: `LAYOUT_BATTLE_FRONTIER_OUTSIDE_WEST`
- **music**: `MUS_B_FRONTIER`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- right (offset 0) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST`

## Object events (24 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BOY_2` | 26,38 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Boy1` | `0` |
| `LOCALID_FRONTIER_SS_TIDAL` | `OBJ_EVENT_GFX_SS_TIDAL` | 20,70 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `0` |
| `LOCALID_FRONTIER_FERRY_ATTENDANT` | `OBJ_EVENT_GFX_BEAUTY` | 19,68 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_OutsideWest_EventScript_FerryAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 26,20 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `BattleFrontier_OutsideWest_EventScript_ExpertM` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 27,30 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Man1` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 33,41 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Woman1` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 28,43 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `BattleFrontier_OutsideWest_EventScript_FatMan1` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 17,20 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Gentleman` | `0` |
| `LOCALID_FRONTIER_MANIAC_1` | `OBJ_EVENT_GFX_MANIAC` | 13,44 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_OutsideWest_EventScript_Maniac1` | `0` |
| `LOCALID_FRONTIER_MANIAC_2` | `OBJ_EVENT_GFX_MANIAC` | 14,44 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_OutsideWest_EventScript_Maniac2` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 23,47 | `MOVEMENT_TYPE_FACE_UP_AND_LEFT` | `BattleFrontier_OutsideWest_EventScript_Man2` | `0` |
| `LOCALID_FRONTIER_GIRL` | `OBJ_EVENT_GFX_GIRL_1` | 38,27 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 45,18 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `BattleFrontier_OutsideWest_EventScript_Woman2` | `0` |
| `LOCALID_FRONTIER_CAMPER` | `OBJ_EVENT_GFX_CAMPER` | 9,47 | `MOVEMENT_TYPE_FACE_UP_AND_LEFT` | `BattleFrontier_OutsideWest_EventScript_Camper` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 35,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_OutsideWest_EventScript_Lass` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_2` | 11,66 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_OutsideWest_EventScript_Man3` | `0` |
| `` | `OBJ_EVENT_GFX_FISHERMAN` | 31,31 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_OutsideWest_EventScript_Fisherman1` | `0` |
| `LOCALID_FRONTIER_FISHERMAN_2` | `OBJ_EVENT_GFX_FISHERMAN` | 42,48 | `MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT` | `BattleFrontier_OutsideWest_EventScript_Fisherman2` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 38,22 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `BattleFrontier_OutsideWest_EventScript_FatMan2` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 12,9 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_OutsideWest_EventScript_Woman3` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 12,10 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_OutsideWest_EventScript_Boy2` | `0` |
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 11,10 | `MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE` | `BattleFrontier_OutsideWest_EventScript_OldMan` | `0` |
| `LOCALID_FRONTIER_MAN_4` | `OBJ_EVENT_GFX_MAN_4` | 8,5 | `MOVEMENT_TYPE_FACE_DOWN` | `BattleFrontier_OutsideWest_EventScript_Man4` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 4,26 | `MOVEMENT_TYPE_ROTATE_CLOCKWISE` | `BattleFrontier_OutsideWest_EventScript_PokefanF` | `0` |

## Warps (11)
- #0 (42,27) → `MAP_BATTLE_FRONTIER_BATTLE_PIKE_LOBBY` warp #0
- #1 (19,17) → `MAP_BATTLE_FRONTIER_BATTLE_DOME_LOBBY` warp #0
- #2 (11,38) → `MAP_BATTLE_FRONTIER_BATTLE_FACTORY_LOBBY` warp #0
- #3 (45,44) → `MAP_BATTLE_FRONTIER_LOUNGE2` warp #0
- #4 (51,51) → `MAP_BATTLE_FRONTIER_MART` warp #0
- #5 (44,5) → `MAP_BATTLE_FRONTIER_SCOTTS_HOUSE` warp #0
- #6 (53,44) → `MAP_BATTLE_FRONTIER_LOUNGE4` warp #0
- #7 (5,20) → `MAP_BATTLE_FRONTIER_LOUNGE7` warp #0
- #8 (26,65) → `MAP_BATTLE_FRONTIER_RECEPTION_GATE` warp #0
- #9 (26,61) → `MAP_BATTLE_FRONTIER_RECEPTION_GATE` warp #1
- #10 (39,55) → `MAP_ARTISAN_CAVE_B1F` warp #0

## BG events / signs (5)
- (15,18) [sign] → `BattleFrontier_OutsideWest_EventScript_BattleDomeSign`
- (45,30) [sign] → `BattleFrontier_OutsideWest_EventScript_BattlePikeSign`
- (16,43) [sign] → `BattleFrontier_OutsideWest_EventScript_BattleFactorySign`
- (52,51) [sign] → `Common_EventScript_ShowPokemartSign`
- (53,51) [sign] → `Common_EventScript_ShowPokemartSign`

## Referenced flags (1)
- `FLAG_HIDE_BATTLE_TOWER_REPORTER`

## Referenced variables (5)
- `VAR_0x8004`
- `VAR_BRAVO_TRAINER_BATTLE_TOWER_ON`
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_FerryDepartIsland`

## Scripts (50)
### BattleFrontier_OutsideWest_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, BattleFrontier_OutsideWest_OnTransition
```
### BattleFrontier_OutsideWest_OnTransition
```
setvar VAR_BRAVO_TRAINER_BATTLE_TOWER_ON, 0
setflag FLAG_HIDE_BATTLE_TOWER_REPORTER
end
```
### BattleFrontier_OutsideWest_EventScript_FerryAttendant
```
lock
faceplayer
msgbox BattleFrontier_OutsideWest_Text_MayISeeYourTicket, MSGBOX_DEFAULT
checkitem ITEM_SS_TICKET
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_OutsideWest_EventScript_NoSSTicket
message BattleFrontier_OutsideWest_Text_WhereWouldYouLikeToGo
waitmessage
goto BattleFrontier_OutsideWest_EventScript_ChooseFerryDestination
end
```
### BattleFrontier_OutsideWest_EventScript_ChooseFerryDestination
```
multichoicedefault 18, 6, MULTI_SSTIDAL_BATTLE_FRONTIER, 2, FALSE
switch VAR_RESULT
case 0, BattleFrontier_OutsideWest_EventScript_FerryToSlateport
case 1, BattleFrontier_OutsideWest_EventScript_FerryToLilycove
case 2, BattleFrontier_OutsideWest_EventScript_CancelFerrySelect
case MULTI_B_PRESSED, BattleFrontier_OutsideWest_EventScript_CancelFerrySelect
end
```
### BattleFrontier_OutsideWest_EventScript_NoSSTicket
```
msgbox BattleFrontier_OutsideWest_Text_MustHaveTicketToBoard, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_FerryToSlateport
```
msgbox BattleFrontier_OutsideWest_Text_SlateportItIs, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_OutsideWest_EventScript_ChooseNewFerryDestination
msgbox BattleFrontier_OutsideWest_Text_PleaseBoardFerry, MSGBOX_DEFAULT
call BattleFrontier_OutsideWest_EventScript_BoardFerry
warp MAP_SLATEPORT_CITY_HARBOR, 8, 11
waitstate
release
end
```
### BattleFrontier_OutsideWest_EventScript_FerryToLilycove
```
msgbox BattleFrontier_OutsideWest_Text_LilycoveItIs, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_OutsideWest_EventScript_ChooseNewFerryDestination
msgbox BattleFrontier_OutsideWest_Text_PleaseBoardFerry, MSGBOX_DEFAULT
call BattleFrontier_OutsideWest_EventScript_BoardFerry
warp MAP_LILYCOVE_CITY_HARBOR, 8, 11
waitstate
release
end
```
### BattleFrontier_OutsideWest_EventScript_ChooseNewFerryDestination
```
message BattleFrontier_OutsideWest_Text_ThenWhereWouldYouLikeToGo
waitmessage
goto BattleFrontier_OutsideWest_EventScript_ChooseFerryDestination
end
```
### BattleFrontier_OutsideWest_EventScript_BoardFerry
```
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
delay 30
hideobjectat LOCALID_FRONTIER_FERRY_ATTENDANT, MAP_BATTLE_FRONTIER_OUTSIDE_WEST
setvar VAR_0x8004, LOCALID_FRONTIER_SS_TIDAL
call Common_EventScript_FerryDepartIsland
return
```
### BattleFrontier_OutsideWest_EventScript_CancelFerrySelect
```
msgbox BattleFrontier_OutsideWest_Text_SailWithUsAnotherTime, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_BattleDomeSign
```
msgbox BattleFrontier_OutsideWest_Text_BattleDomeSign, MSGBOX_SIGN
end
```
### BattleFrontier_OutsideWest_EventScript_BattleFactorySign
```
msgbox BattleFrontier_OutsideWest_Text_BattleFactorySign, MSGBOX_SIGN
end
```
### BattleFrontier_OutsideWest_EventScript_BattlePikeSign
```
msgbox BattleFrontier_OutsideWest_Text_BattlePikeSign, MSGBOX_SIGN
end
```
### BattleFrontier_OutsideWest_EventScript_UnusedNPC1
```
msgbox BattleFrontier_OutsideWest_Text_ThisIsBattleTower, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_UnusedNPC2
```
msgbox BattleFrontier_OutsideWest_Text_CantFindBattleTower, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Boy1
```
msgbox BattleFrontier_OutsideWest_Text_BestOutOfAllMyFriends, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Fisherman2
```
lock
faceplayer
message BattleFrontier_OutsideWest_Text_GotSeasickOnWayHere
waitmessage
applymovement LOCALID_FRONTIER_FISHERMAN_2, Common_Movement_FaceAwayPlayer
waitmovement 0
waitbuttonpress
release
end
```
### BattleFrontier_OutsideWest_EventScript_Man1
```
msgbox BattleFrontier_OutsideWest_Text_OnlyToughTrainersBroughtHere, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Maniac1
```
lock
goto BattleFrontier_OutsideWest_EventScript_FactoryChallengersTalk
end
```
### BattleFrontier_OutsideWest_EventScript_Maniac2
```
lock
goto BattleFrontier_OutsideWest_EventScript_FactoryChallengersTalk
end
```
### BattleFrontier_OutsideWest_EventScript_FactoryChallengersTalk
```
applymovement LOCALID_FRONTIER_MANIAC_1, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox BattleFrontier_OutsideWest_Text_SureWeCanChallengeWithNoMons, MSGBOX_DEFAULT
applymovement LOCALID_FRONTIER_MANIAC_2, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
msgbox BattleFrontier_OutsideWest_Text_BigGuySaidIllLendYouMons, MSGBOX_DEFAULT
closemessage
delay 25
applymovement LOCALID_FRONTIER_MANIAC_1, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_FRONTIER_MANIAC_2, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
release
end
```
### BattleFrontier_OutsideWest_EventScript_Camper
```
lock
faceplayer
delay 20
call_if_eq VAR_FACING, DIR_NORTH, BattleFrontier_OutsideWest_EventScript_CamperFaceFactory
call_if_eq VAR_FACING, DIR_SOUTH, BattleFrontier_OutsideWest_EventScript_CamperAlreadyFacingFactory
call_if_eq VAR_FACING, DIR_WEST, BattleFrontier_OutsideWest_EventScript_CamperFaceFactory
call_if_eq VAR_FACING, DIR_EAST, BattleFrontier_OutsideWest_EventScript_CamperFaceFactory
msgbox BattleFrontier_OutsideWest_Text_WhosRaisingThoseRentalMons, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_CamperFaceFactory
```
applymovement LOCALID_FRONTIER_CAMPER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### BattleFrontier_OutsideWest_EventScript_CamperAlreadyFacingFactory
```
return
```
### BattleFrontier_OutsideWest_EventScript_Girl
```
lock
faceplayer
message BattleFrontier_OutsideWest_Text_ScaredOfPikeBecauseSeviper
waitmessage
call_if_eq VAR_FACING, DIR_NORTH, BattleFrontier_OutsideWest_EventScript_GirlShudderNorth
call_if_eq VAR_FACING, DIR_SOUTH, BattleFrontier_OutsideWest_EventScript_GirlShudderSouth
call_if_eq VAR_FACING, DIR_WEST, BattleFrontier_OutsideWest_EventScript_GirlShudderWest
call_if_eq VAR_FACING, DIR_EAST, BattleFrontier_OutsideWest_EventScript_GirlShudderEast
waitbuttonpress
release
end
```
### BattleFrontier_OutsideWest_EventScript_GirlShudderNorth
```
applymovement LOCALID_FRONTIER_GIRL, BattleFrontier_OutsideWest_Movement_GirlShudderNorth
waitmovement 0
return
```
### BattleFrontier_OutsideWest_EventScript_GirlShudderSouth
```
applymovement LOCALID_FRONTIER_GIRL, BattleFrontier_OutsideWest_Movement_GirlShudderSouth
waitmovement 0
return
```
### BattleFrontier_OutsideWest_EventScript_GirlShudderWest
```
applymovement LOCALID_FRONTIER_GIRL, BattleFrontier_OutsideWest_Movement_GirlShudderWest
waitmovement 0
return
```
### BattleFrontier_OutsideWest_EventScript_GirlShudderEast
```
applymovement LOCALID_FRONTIER_GIRL, BattleFrontier_OutsideWest_Movement_GirlShudderEast
waitmovement 0
return
```
### BattleFrontier_OutsideWest_Movement_GirlShudderNorth
```
walk_in_place_faster_down
walk_in_place_faster_down
step_end
```
### BattleFrontier_OutsideWest_Movement_GirlShudderSouth
```
walk_in_place_faster_up
walk_in_place_faster_up
step_end
```
### BattleFrontier_OutsideWest_Movement_GirlShudderWest
```
walk_in_place_faster_right
walk_in_place_faster_right
step_end
```
### BattleFrontier_OutsideWest_Movement_GirlShudderEast
```
walk_in_place_faster_left
walk_in_place_faster_left
step_end
```
### BattleFrontier_OutsideWest_EventScript_Woman2
```
lock
faceplayer
msgbox BattleFrontier_OutsideWest_Text_LetsPlayRockPaperScissors, MSGBOX_DEFAULT
random 2
goto_if_eq VAR_RESULT, 1, BattleFrontier_OutsideWest_EventScript_WomanWonRockPaperScissors
goto BattleFrontier_OutsideWest_EventScript_WomanLostRockPaperScissors
end
```
### BattleFrontier_OutsideWest_EventScript_WomanWonRockPaperScissors
```
msgbox BattleFrontier_OutsideWest_Text_WonIllTakePikeChallenge, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_WomanLostRockPaperScissors
```
msgbox BattleFrontier_OutsideWest_Text_LostIllPutOffPikeChallenge, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_Fisherman1
```
msgbox BattleFrontier_OutsideWest_Text_ChooseFishingOverBattling, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_UnusedNPC3
```
msgbox BattleFrontier_OutsideWest_Text_DomeIsHereGrandpa, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Gentleman
```
msgbox BattleFrontier_OutsideWest_Text_YoureOffToChallengeDome, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Lass
```
msgbox BattleFrontier_OutsideWest_Text_KeepBattlingUntilIGetSymbol, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_ExpertM
```
msgbox BattleFrontier_OutsideWest_Text_WontLetGentlemenBeatMe, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Man2
```
msgbox BattleFrontier_OutsideWest_Text_NothingHereNotLongAgo, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Woman1
```
msgbox BattleFrontier_OutsideWest_Text_FinallyArrivedAtFrontier, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_FatMan1
```
msgbox BattleFrontier_OutsideWest_Text_SquareFilledWithToughPeople, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_FatMan2
```
msgbox BattleFrontier_OutsideWest_Text_MetOlderGirlAtPike, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Woman3
```
lock
msgbox BattleFrontier_OutsideWest_Text_LastTimeOurEyesMet, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_Boy2
```
lock
msgbox BattleFrontier_OutsideWest_Text_DomeAceLookedBecauseOfMyCheering, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_OutsideWest_EventScript_OldMan
```
msgbox BattleFrontier_OutsideWest_Text_DomeAceIsMine, MSGBOX_NPC
end
```
### BattleFrontier_OutsideWest_EventScript_Man4
```
lock
faceplayer
msgbox BattleFrontier_OutsideWest_Text_FansOverThereUsedToBeTrainers, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_FRONTIER_MAN_4, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### BattleFrontier_OutsideWest_EventScript_PokefanF
```
msgbox BattleFrontier_OutsideWest_Text_MonWithLongTailInFrontier, MSGBOX_NPC
end
```

## Texts (37)
### BattleFrontier_OutsideWest_Text_BattleDomeSign
```
This is the BATTLE DOME!\nYour path to the invincible superstar!$
```
### BattleFrontier_OutsideWest_Text_BattleFactorySign
```
This is the BATTLE FACTORY!\nSeek out the toughest POKéMON!$
```
### BattleFrontier_OutsideWest_Text_BattlePikeSign
```
This is the BATTLE PIKE!\nChoose one of three paths!$
```
### BattleFrontier_OutsideWest_Text_ThisIsBattleTower
```
This is the BATTLE TOWER.\pTRAINERS bring their best-raised\nPOKéMON for elimination-style matches.$
```
### BattleFrontier_OutsideWest_Text_MayISeeYourTicket
```
Hello, are you here for the ferry?\nMay I see your TICKET?$
```
### BattleFrontier_OutsideWest_Text_MustHaveTicketToBoard
```
{PLAYER} doesn't have the TICKET…\pI'm terribly sorry.\pYou must have a TICKET to board\nthe ferry.$
```
### BattleFrontier_OutsideWest_Text_WhereWouldYouLikeToGo
```
{PLAYER} flashed the TICKET.\pPerfect! That's all you need!\pAnd where would you like to go?$
```
### BattleFrontier_OutsideWest_Text_SlateportItIs
```
SLATEPORT CITY it is, then!$
```
### BattleFrontier_OutsideWest_Text_LilycoveItIs
```
LILYCOVE CITY it is, then!$
```
### BattleFrontier_OutsideWest_Text_SailWithUsAnotherTime
```
Please sail with us another time!$
```
### BattleFrontier_OutsideWest_Text_PleaseBoardFerry
```
Please board the ferry and wait for\ndeparture.$
```
### BattleFrontier_OutsideWest_Text_ThenWhereWouldYouLikeToGo
```
Then, where would you like to go?$
```
### BattleFrontier_OutsideWest_Text_BestOutOfAllMyFriends
```
I'm the best out of all my friends.\nBut here…\lI've been useless!$
```
### BattleFrontier_OutsideWest_Text_CantFindBattleTower
```
I want to go to the BATTLE TOWER,\nbut I can't find it even though I have\la map of the BATTLE FRONTIER.\pThis place is just too big!$
```
### BattleFrontier_OutsideWest_Text_GotSeasickOnWayHere
```
I wanted to take a challenge as soon\nas I arrived here.\pBut on the way, I got seasick…\nUrrrrp…$
```
### BattleFrontier_OutsideWest_Text_OnlyToughTrainersBroughtHere
```
It's not as if just anyone can come\nhere, you know?\pOnly those TRAINERS who've been\nrecognized as tough are brought here.\pThat's why many TRAINERS don't even\nknow about the BATTLE FRONTIER.$
```
### BattleFrontier_OutsideWest_Text_SureWeCanChallengeWithNoMons
```
Hey, bro…\pAre you sure we can make challenges\neven if we don't have any POKéMON?$
```
### BattleFrontier_OutsideWest_Text_BigGuySaidIllLendYouMons
```
Uh…\nI'm sure it'll be okay.\pI think…\pBut remember that big scary guy?\nHe said, “I'll lend you POKéMON!”$
```
### BattleFrontier_OutsideWest_Text_WhosRaisingThoseRentalMons
```
That's the BATTLE FACTORY.\nYou can rent strong POKéMON there.\pBut it makes me wonder.\nWho's raising those rental POKéMON?$
```
### BattleFrontier_OutsideWest_Text_ScaredOfPikeBecauseSeviper
```
I'm scared of going into the BATTLE\nPIKE because of SEVIPER…\pB-but I came all the way here, so I will\ntry to conquer everything!\l…Shudder…$
```
### BattleFrontier_OutsideWest_Text_LetsPlayRockPaperScissors
```
Let's play rock, paper, scissors!\nOne, two, three!\p… … … … … …$
```
### BattleFrontier_OutsideWest_Text_WonIllTakePikeChallenge
```
Yay! I won!\nI will take the BATTLE PIKE challenge!$
```
### BattleFrontier_OutsideWest_Text_LostIllPutOffPikeChallenge
```
Oh, no…\nI lost.\pI guess I'm not very lucky today.\nI'll put off my BATTLE PIKE challenge\luntil tomorrow.$
```
### BattleFrontier_OutsideWest_Text_ChooseFishingOverBattling
```
I believe I'm the only person here who,\nfor some unknown reason, would choose\lfishing over battling.\pHuh? You can't catch anything here?\nThat's disappointing…$
```
### BattleFrontier_OutsideWest_Text_KeepBattlingUntilIGetSymbol
```
Today, I'm going to keep battling, no\nmatter what, until I get a Symbol.$
```
### BattleFrontier_OutsideWest_Text_YoureOffToChallengeDome
```
Oh? You're off to challenge\nthe BATTLE DOME?\pI'll wish you the best of luck.\nLet us both win our way up and meet\lin challenges.$
```
### BattleFrontier_OutsideWest_Text_DomeIsHereGrandpa
```
Grandpa, over here!\nThe BATTLE DOME is here!\lGo get 'em, Grandpa!$
```
### BattleFrontier_OutsideWest_Text_WontLetGentlemenBeatMe
```
Ah, so this here is the BATTLE DOME?\nI won't let GENTLEMEN beat me!\pBut where is the entrance?$
```
### BattleFrontier_OutsideWest_Text_NothingHereNotLongAgo
```
There used to be nothing here not all\nthat long ago.\pBut, now look at this place! Amazing!\nI'll bring my mother out to see this.$
```
### BattleFrontier_OutsideWest_Text_FinallyArrivedAtFrontier
```
I've finally arrived at the BATTLE\nFRONTIER!\pI'm sure to grab attention with\nmy looks and ability!$
```
### BattleFrontier_OutsideWest_Text_SquareFilledWithToughPeople
```
Munch, munch…\pIt looks like this square's filled with\ntough people.\pMunch, munch…$
```
### BattleFrontier_OutsideWest_Text_MetOlderGirlAtPike
```
Crunch, munch…\pA while back, I met this older girl\nat the BATTLE PIKE.\pShe had these eyes that were scary\nin a real ornery way.\pCrunch, munch…\pShe got all furious: “Will you quit\neating!” Then she whaled on me.\pIt was a hair-raising kind of\nscary experience, sure enough.\pCrunch, munch…$
```
### BattleFrontier_OutsideWest_Text_LastTimeOurEyesMet
```
Huh? Will you listen to yourself?\nThat's nothing!\pWhy, the last time I cheered for him,\nour eyes met and sparks flew!$
```
### BattleFrontier_OutsideWest_Text_DomeAceLookedBecauseOfMyCheering
```
Whaaaaaat?!\nPfft!\pThat only happened because\nI happened to be sitting next to you!\pThe DOME ACE only looked our way\nbecause my cheering was so loud!$
```
### BattleFrontier_OutsideWest_Text_DomeAceIsMine
```
Oh, shush!\nKeep that racket down!\pYou fair-weather fans should stick\nto cheering for some GYM LEADER!\pThe DOME ACE is mine!\nThe only idol for me!$
```
### BattleFrontier_OutsideWest_Text_FansOverThereUsedToBeTrainers
```
Those people squabbling over there…\pIt's hard to believe, but they once\nwere TRAINERS, and good ones, too.\pThey used to be incredibly tough,\nand they were famous, too.\pBut they were obliterated by this\ncertain TRAINER at a tournament.\pThey were so thoroughly whipped,\nthey became smitten by the TRAINER.\pNow they're just fans of the TRAINER.\nThey go cheer for their idol at the\lBATTLE DOME every day now.$
```
### BattleFrontier_OutsideWest_Text_MonWithLongTailInFrontier
```
I heard a rumor that someone saw\na POKéMON with an unusually long tail\lsomewhere in the BATTLE FRONTIER.\pIt must be adorable. I'm sure of it…\pOh, challenges can wait. I feel driven\nto find the delightful creature!$
```

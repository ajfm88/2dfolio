# MossdeepCity_SpaceCenter_1F

## Metadata
- **id**: `MAP_MOSSDEEP_CITY_SPACE_CENTER_1F`
- **layout**: `LAYOUT_MOSSDEEP_CITY_SPACE_CENTER_1F`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (11 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SPACE_CENTER_1F_SCIENTIST_1` | `OBJ_EVENT_GFX_SCIENTIST_1` | 7,2 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_SpaceCenter_1F_EventScript_RocketLaunchCounter` | `0` |
| `LOCALID_SPACE_CENTER_1F_SCIENTIST_2` | `OBJ_EVENT_GFX_SCIENTIST_1` | 2,2 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_SpaceCenter_1F_EventScript_Scientist` | `0` |
| `LOCALID_SPACE_CENTER_1F_SAILOR` | `OBJ_EVENT_GFX_SAILOR` | 6,6 | `MOVEMENT_TYPE_FACE_LEFT` | `MossdeepCity_SpaceCenter_1F_EventScript_SunStoneMan` | `0` |
| `LOCALID_SPACE_CENTER_1F_OLD_MAN` | `OBJ_EVENT_GFX_OLD_MAN` | 10,2 | `MOVEMENT_TYPE_FACE_UP` | `MossdeepCity_SpaceCenter_1F_EventScript_OldMan` | `0` |
| `LOCALID_SPACE_CENTER_1F_WOMAN` | `OBJ_EVENT_GFX_WOMAN_4` | 14,7 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `MossdeepCity_SpaceCenter_1F_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_F` | 12,9 | `MOVEMENT_TYPE_FACE_LEFT` | `MossdeepCity_SpaceCenter_1F_EventScript_Grunt3` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_1F_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 11,6 | `MOVEMENT_TYPE_FACE_LEFT` | `MossdeepCity_SpaceCenter_1F_EventScript_Grunt1` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_1F_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 10,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MossdeepCity_SpaceCenter_1F_EventScript_Grunt4` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_1F_TEAM_MAGMA` |
| `LOCALID_SPACE_CENTER_1F_STAIR_GRUNT` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 13,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MossdeepCity_SpaceCenter_1F_EventScript_Grunt2` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_1F_TEAM_MAGMA` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 2,5 | `MOVEMENT_TYPE_INVISIBLE` | `MossdeepCity_SpaceCenter_1F_EventScript_MagmaNote` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_MAGMA_NOTE` |
| `` | `OBJ_EVENT_GFX_STEVEN` | 1,4 | `MOVEMENT_TYPE_FACE_DOWN` | `MossdeepCity_SpaceCenter_1F_EventScript_Steven` | `FLAG_HIDE_MOSSDEEP_CITY_SPACE_CENTER_1F_STEVEN` |

## Warps (3)
- #0 (7,9) → `MAP_MOSSDEEP_CITY` warp #8
- #1 (8,9) → `MAP_MOSSDEEP_CITY` warp #8
- #2 (13,1) → `MAP_MOSSDEEP_CITY_SPACE_CENTER_2F` warp #0

## Referenced flags (3)
- `FLAG_DEFEATED_GRUNT_SPACE_CENTER_1F`
- `FLAG_RECEIVED_SUN_STONE_MOSSDEEP`
- `FLAG_SYS_GAME_CLEAR`

## Referenced variables (6)
- `VAR_1`
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_MOSSDEEP_CITY_STATE`
- `VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE`
- `VAR_RESULT`

## Scripts (38)
### MossdeepCity_SpaceCenter_1F_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, MossdeepCity_SpaceCenter_1F_OnLoad
map_script MAP_SCRIPT_ON_TRANSITION, MossdeepCity_SpaceCenter_1F_OnTransition
```
### MossdeepCity_SpaceCenter_1F_OnTransition
```
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_MoveObjectsForTeamMagma
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveObjectsForTeamMagma
```
setobjectxyperm LOCALID_SPACE_CENTER_1F_SAILOR, 1, 9
setobjectmovementtype LOCALID_SPACE_CENTER_1F_SAILOR, MOVEMENT_TYPE_FACE_RIGHT
setobjectxyperm LOCALID_SPACE_CENTER_1F_WOMAN, 0, 8
setobjectmovementtype LOCALID_SPACE_CENTER_1F_WOMAN, MOVEMENT_TYPE_FACE_RIGHT
setobjectxyperm LOCALID_SPACE_CENTER_1F_OLD_MAN, 1, 6
setobjectmovementtype LOCALID_SPACE_CENTER_1F_OLD_MAN, MOVEMENT_TYPE_FACE_RIGHT
setobjectxyperm LOCALID_SPACE_CENTER_1F_SCIENTIST_1, 3, 4
setobjectmovementtype LOCALID_SPACE_CENTER_1F_SCIENTIST_1, MOVEMENT_TYPE_FACE_RIGHT
setobjectmovementtype LOCALID_SPACE_CENTER_1F_SCIENTIST_2, MOVEMENT_TYPE_FACE_RIGHT
goto_if_eq VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 1, MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardLeft
goto_if_eq VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardDown
goto_if_eq VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 3, MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardRight
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardLeft
```
setobjectxyperm LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, 12, 2
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardDown
```
setobjectxyperm LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, 13, 3
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveStairGuardRight
```
setobjectxyperm LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, 14, 2
end
```
### MossdeepCity_SpaceCenter_1F_OnLoad
```
goto_if_le VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_SetMagmaNote
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_SetMagmaNote
```
setmetatile 2, 5, METATILE_Facility_DataPad, TRUE
return
```
### MossdeepCity_SpaceCenter_1F_EventScript_RocketLaunchCounter
```
lock
faceplayer
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_RocketLaunchCounterMagma
dotimebasedevents
specialvar VAR_RESULT, GetWeekCount
buffernumberstring STR_VAR_1, VAR_RESULT
call_if_eq VAR_RESULT, 0, MossdeepCity_SpaceCenter_1F_EventScript_NoLaunchesYet
call_if_ge VAR_RESULT, 1, MossdeepCity_SpaceCenter_1F_EventScript_ShowLaunchNumber
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_NoLaunchesYet
```
msgbox MossdeepCity_SpaceCenter_1F_Text_RocketLaunchImminent, MSGBOX_DEFAULT
return
```
### MossdeepCity_SpaceCenter_1F_EventScript_ShowLaunchNumber
```
msgbox MossdeepCity_SpaceCenter_1F_Text_SuccessfulLaunchNumber, MSGBOX_DEFAULT
return
```
### MossdeepCity_SpaceCenter_1F_EventScript_RocketLaunchCounterMagma
```
dotimebasedevents
specialvar VAR_RESULT, GetWeekCount
buffernumberstring STR_VAR_1, VAR_RESULT
call_if_eq VAR_RESULT, 0, MossdeepCity_SpaceCenter_1F_EventScript_NoLaunchesYetMagma
call_if_ge VAR_RESULT, 1, MossdeepCity_SpaceCenter_1F_EventScript_ShowLaunchNumberMagma
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_NoLaunchesYetMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_HaywireButRocketLaunchImminent, MSGBOX_DEFAULT
return
```
### MossdeepCity_SpaceCenter_1F_EventScript_ShowLaunchNumberMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_HaywireButSuccessfulLaunchNumber, MSGBOX_DEFAULT
return
```
### MossdeepCity_SpaceCenter_1F_EventScript_Scientist
```
lock
faceplayer
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_ScientistMagma
msgbox MossdeepCity_SpaceCenter_1F_Text_RocketLaunchDemandsPerfection, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_ScientistMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_MagmaHaveSightsOnSpaceCenter, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_SunStoneMan
```
lock
faceplayer
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_SunStoneManMagma
goto_if_set FLAG_RECEIVED_SUN_STONE_MOSSDEEP, MossdeepCity_SpaceCenter_1F_EventScript_GaveSunStone
msgbox MossdeepCity_SpaceCenter_1F_Text_FoundThisYouCanHaveIt, MSGBOX_DEFAULT
giveitem ITEM_SUN_STONE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_SUN_STONE_MOSSDEEP
msgbox MossdeepCity_SpaceCenter_1F_Text_HoennFamousForMeteorShowers, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_GaveSunStone
```
msgbox MossdeepCity_SpaceCenter_1F_Text_HoennFamousForMeteorShowers, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_SunStoneManMagma
```
goto_if_set FLAG_RECEIVED_SUN_STONE_MOSSDEEP, MossdeepCity_SpaceCenter_1F_EventScript_GaveSunStoneMagma
msgbox MossdeepCity_SpaceCenter_1F_Text_MagmaCantStealFuelTakeThis, MSGBOX_DEFAULT
giveitem ITEM_SUN_STONE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_SUN_STONE_MOSSDEEP
msgbox MossdeepCity_SpaceCenter_1F_Text_CantStrollOnBeachWithMagma, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_GaveSunStoneMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_CantStrollOnBeachWithMagma, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Woman
```
lock
faceplayer
goto_if_set FLAG_SYS_GAME_CLEAR, MossdeepCity_SpaceCenter_1F_EventScript_WomanNormal
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_WomanMagma
goto_if_lt VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_WomanNormal
goto MossdeepCity_SpaceCenter_1F_EventScript_WomanMagma
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_WomanNormal
```
msgbox MossdeepCity_SpaceCenter_1F_Text_DidPokemonComeFromSpace, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_WomanMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_AquaShouldBeatMagma, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_OldMan
```
lock
faceplayer
goto_if_set FLAG_SYS_GAME_CLEAR, MossdeepCity_SpaceCenter_1F_EventScript_OldManNormal
goto_if_eq VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_OldManMagma
goto_if_lt VAR_MOSSDEEP_CITY_STATE, 2, MossdeepCity_SpaceCenter_1F_EventScript_OldManNormal
goto MossdeepCity_SpaceCenter_1F_EventScript_OldManMagma
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_OldManNormal
```
msgbox MossdeepCity_SpaceCenter_1F_Text_RocketsBoggleMyMind, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_OldManMagma
```
msgbox MossdeepCity_SpaceCenter_1F_Text_MagmaWantsToSpoilMyDream, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Steven
```
lock
faceplayer
msgbox MossdeepCity_SpaceCenter_1F_Text_StevenMagmaCantBeAllowedToTakeFuel, MSGBOX_DEFAULT
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MagmaNote
```
lockall
msgbox MossdeepCity_SpaceCenter_1F_Text_MagmaIntentToStealNotice, MSGBOX_DEFAULT
releaseall
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Grunt3
```
trainerbattle_single TRAINER_GRUNT_SPACE_CENTER_3, MossdeepCity_SpaceCenter_1F_Text_Grunt3Intro, MossdeepCity_SpaceCenter_1F_Text_Grunt3Defeat
msgbox MossdeepCity_SpaceCenter_1F_Text_Grunt3PostBattle, MSGBOX_AUTOCLOSE
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Grunt1
```
trainerbattle_single TRAINER_GRUNT_SPACE_CENTER_1, MossdeepCity_SpaceCenter_1F_Text_Grunt1Intro, MossdeepCity_SpaceCenter_1F_Text_Grunt1Defeat
msgbox MossdeepCity_SpaceCenter_1F_Text_Grunt1PostBattle, MSGBOX_AUTOCLOSE
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Grunt4
```
trainerbattle_single TRAINER_GRUNT_SPACE_CENTER_4, MossdeepCity_SpaceCenter_1F_Text_Grunt4Intro, MossdeepCity_SpaceCenter_1F_Text_Grunt4Defeat
msgbox MossdeepCity_SpaceCenter_1F_Text_Grunt4PostBattle, MSGBOX_AUTOCLOSE
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Grunt2
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_GRUNT_SPACE_CENTER_1F, MossdeepCity_SpaceCenter_1F_EventScript_Grunt2Defeated
msgbox MossdeepCity_SpaceCenter_1F_Text_Grunt2Intro, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_GRUNT_SPACE_CENTER_2, MossdeepCity_SpaceCenter_1F_Text_Grunt2Defeat
setflag FLAG_DEFEATED_GRUNT_SPACE_CENTER_1F
copyobjectxytoperm LOCALID_SPACE_CENTER_1F_STAIR_GRUNT
switch VAR_FACING
case DIR_WEST, MossdeepCity_SpaceCenter_1F_EventScript_MoveGruntFromStairsWest
#ifdef BUGFIX
case DIR_EAST, MossdeepCity_SpaceCenter_1F_EventScript_MoveGruntFromStairsEast
#else
case DIR_WEST, MossdeepCity_SpaceCenter_1F_EventScript_MoveGruntFromStairsEast
#endif
applymovement LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairs
waitmovement 0
setvar VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 2
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_Grunt2Defeated
```
msgbox MossdeepCity_SpaceCenter_1F_Text_Grunt2PostBattle, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveGruntFromStairsWest
```
applymovement LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairsWest
waitmovement 0
setvar VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 1
release
end
```
### MossdeepCity_SpaceCenter_1F_EventScript_MoveGruntFromStairsEast
```
applymovement LOCALID_SPACE_CENTER_1F_STAIR_GRUNT, MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairsEast
waitmovement 0
setvar VAR_MOSSDEEP_SPACE_CENTER_STAIR_GUARD_STATE, 3
release
end
```
### MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairsWest
```
lock_facing_direction
walk_left
unlock_facing_direction
step_end
```
### MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairsEast
```
lock_facing_direction
walk_right
unlock_facing_direction
step_end
```
### MossdeepCity_SpaceCenter_1F_Movement_MoveGruntFromStairs
```
face_left
lock_facing_direction
walk_right
unlock_facing_direction
step_end
```

## Texts (28)
### MossdeepCity_SpaceCenter_1F_Text_RocketLaunchImminent
```
The rocket's launch is imminent!$
```
### MossdeepCity_SpaceCenter_1F_Text_SuccessfulLaunchNumber
```
The rocket launched safely!\nThat's successful launch no. {STR_VAR_1}!$
```
### MossdeepCity_SpaceCenter_1F_Text_HaywireButRocketLaunchImminent
```
I know that things are a little\nhaywire right now, but…\pThe rocket's launch is imminent!$
```
### MossdeepCity_SpaceCenter_1F_Text_HaywireButSuccessfulLaunchNumber
```
I know that things are a little\nhaywire right now, but…\pThe rocket launched safely!\nThat's successful launch no. {STR_VAR_1}!$
```
### MossdeepCity_SpaceCenter_1F_Text_RocketLaunchDemandsPerfection
```
A rocket launch demands perfection.\nNot even a 1% margin of error is allowed.\pEven if it's 99% okay, the whole thing\nis useless if 1% happens to be no good.\pDespite that, we never stop trying.\nWhy? It's a dream that never ends.$
```
### MossdeepCity_SpaceCenter_1F_Text_MagmaHaveSightsOnSpaceCenter
```
Those MAGMA thugs have their sights\nset on our SPACE CENTER.\pBut we can't allow anything that minor\nto interfere with our rocket launch!$
```
### MossdeepCity_SpaceCenter_1F_Text_FoundThisYouCanHaveIt
```
I was taking a stroll down the beach\nwhen I found this.\pIt's not anything I need, so you can\nhave it.$
```
### MossdeepCity_SpaceCenter_1F_Text_HoennFamousForMeteorShowers
```
The HOENN region has been famous for \nits meteor showers for a long time.$
```
### MossdeepCity_SpaceCenter_1F_Text_MagmaCantStealFuelTakeThis
```
TEAM MAGMA can't be allowed to steal\nthe rocket fuel.\pOh, by the way, you can have this stone\nI found on the beach.$
```
### MossdeepCity_SpaceCenter_1F_Text_CantStrollOnBeachWithMagma
```
With TEAM MAGMA around, I guess\nstrolls on the beach aren't safe.$
```
### MossdeepCity_SpaceCenter_1F_Text_DidPokemonComeFromSpace
```
Some people claim that POKéMON came\nfrom space. Could it be true?$
```
### MossdeepCity_SpaceCenter_1F_Text_AquaShouldBeatMagma
```
TEAM AQUA should take care of\nTEAM MAGMA!\pBut if they did that, TEAM AQUA will\nbecome bold and brazen, won't they?$
```
### MossdeepCity_SpaceCenter_1F_Text_RocketsBoggleMyMind
```
A giant chunk of metal bursts through\nthe skies and flies into space…\pIt boggles my mind!$
```
### MossdeepCity_SpaceCenter_1F_Text_MagmaWantsToSpoilMyDream
```
A giant chunk of metal bursts through\nthe skies and flies into space…\pBut TEAM MAGMA wants to spoil\nthat dream of mine!\pI'm not having any of that!$
```
### MossdeepCity_SpaceCenter_1F_Text_StevenMagmaCantBeAllowedToTakeFuel
```
STEVEN: {PLAYER}{KUN}, have you read that\nproclamation already?\pTEAM MAGMA is coming after the rocket\nfuel on this island.\pI don't know what they'd need it for,\nbut they can't be allowed to take it.\pI'll keep an eye on things for\na while longer.\pIn the meantime, why don't you go\ncheck out the town?$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt3Intro
```
As promised, we've come for\nthe rocket fuel!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt3Defeat
```
Ran out of fuel…$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt3PostBattle
```
Don't think you're on a roll just\nbecause you've beaten me!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt1Intro
```
We gave you fair warning!\nThere's nothing sneaky about us!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt1Defeat
```
Grrr…\nWe should've used sneaky treachery…$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt1PostBattle
```
Okay, I get it already! The next time,\nwe'll come unannounced.$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt4Intro
```
The rocket fuel the SPACE CENTER has\nin storage--that's what we're after.\pWe mean to take every last bit of it!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt4Defeat
```
Please, can you spare some fuel?\nEven a chintzy cup will do!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt4PostBattle
```
What are we going to do with\nthe rocket fuel?\pHow would I know?\nAsk our leader upstairs!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt2Intro
```
Our leader said no one, but no one,\ngets past me!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt2Defeat
```
Ack! Ack! Aaack!$
```
### MossdeepCity_SpaceCenter_1F_Text_Grunt2PostBattle
```
Please, tell our leader that\nI never abandoned my post.\lThat I stayed to the bitter end…$
```
### MossdeepCity_SpaceCenter_1F_Text_MagmaIntentToStealNotice
```
This is…\nAn intent-to-steal notice?\p“To the staff of the SPACE CENTER:\nHow are you? We are doing fine.\p“We will soon visit you to take your\nrocket fuel.\p“Please don't try to stop us.\nWe will take the fuel no matter what.\p“Let there be more land!\n                                          TEAM MAGMA”$
```

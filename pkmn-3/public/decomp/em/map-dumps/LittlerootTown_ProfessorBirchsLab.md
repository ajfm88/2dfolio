# LittlerootTown_ProfessorBirchsLab

## Metadata
- **id**: `MAP_LITTLEROOT_TOWN_PROFESSOR_BIRCHS_LAB`
- **layout**: `LAYOUT_LITTLEROOT_TOWN_PROFESSOR_BIRCHS_LAB`
- **music**: `MUS_BIRCH_LAB`
- **region_map_section**: `MAPSEC_LITTLEROOT_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_BIRCHS_LAB_AIDE` | `OBJ_EVENT_GFX_SCIENTIST_1` | 9,8 | `MOVEMENT_TYPE_WANDER_AROUND` | `LittlerootTown_ProfessorBirchsLab_EventScript_Aide` | `0` |
| `LOCALID_BIRCHS_LAB_BIRCH` | `OBJ_EVENT_GFX_PROF_BIRCH` | 6,4 | `MOVEMENT_TYPE_FACE_DOWN` | `LittlerootTown_ProfessorBirchsLab_EventScript_Birch` | `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_BIRCH` |
| `LOCALID_BIRCHS_LAB_RIVAL` | `OBJ_EVENT_GFX_VAR_0` | 7,4 | `MOVEMENT_TYPE_FACE_DOWN` | `LittlerootTown_ProfessorBirchsLab_EventScript_Rival` | `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_RIVAL` |
| `LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL` | `OBJ_EVENT_GFX_ITEM_BALL` | 6,8 | `MOVEMENT_TYPE_FACE_DOWN` | `LittlerootTown_ProfessorBirchsLab_EventScript_Cyndaquil` | `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_POKEBALL_CYNDAQUIL` |
| `LOCALID_BIRCHS_LAB_TOTODILE_BALL` | `OBJ_EVENT_GFX_ITEM_BALL` | 6,8 | `MOVEMENT_TYPE_FACE_DOWN` | `LittlerootTown_ProfessorBirchsLab_EventScript_Totodile` | `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_POKEBALL_TOTODILE` |
| `LOCALID_BIRCHS_LAB_CHIKORITA_BALL` | `OBJ_EVENT_GFX_ITEM_BALL` | 6,8 | `MOVEMENT_TYPE_FACE_DOWN` | `LittlerootTown_ProfessorBirchsLab_EventScript_Chikorita` | `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_POKEBALL_CHIKORITA` |

## Warps (2)
- #0 (6,12) → `MAP_LITTLEROOT_TOWN` warp #2
- #1 (7,12) → `MAP_LITTLEROOT_TOWN` warp #2

## BG events / signs (15)
- (10,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Machine`
- (11,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Machine`
- (7,1) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Book`
- (8,1) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Book`
- (1,1) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf`
- (0,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf`
- (1,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf`
- (2,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf`
- (3,7) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf`
- (4,1) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`
- (3,1) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`
- (1,10) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`
- (1,9) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`
- (11,10) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`
- (11,9) [sign] → `LittlerootTown_ProfessorBirchsLab_EventScript_PC`

## Referenced flags (12)
- `FLAG_ADVENTURE_STARTED`
- `FLAG_BIRCH_AIDE_MET`
- `FLAG_ENABLE_PROF_BIRCH_MATCH_CALL`
- `FLAG_HAS_MATCH_CALL`
- `FLAG_HIDE_LITTLEROOT_TOWN_BIRCH`
- `FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_UNKNOWN_0x380`
- `FLAG_HIDE_LITTLEROOT_TOWN_RIVAL`
- `FLAG_HIDE_ROUTE_101_BOY`
- `FLAG_RECEIVED_POKEDEX_FROM_BIRCH`
- `FLAG_SCOTT_CALL_BATTLE_FRONTIER`
- `FLAG_SYS_NATIONAL_DEX`
- `FLAG_SYS_POKEDEX_GET`

## Referenced variables (12)
- `VAR_0x8004`
- `VAR_1`
- `VAR_BIRCH_LAB_STATE`
- `VAR_CABLE_CLUB_TUTORIAL_STATE`
- `VAR_DEX_UPGRADE_JOHTO_STARTER_STATE`
- `VAR_LITTLEROOT_RIVAL_STATE`
- `VAR_LITTLEROOT_TOWN_STATE`
- `VAR_OLDALE_TOWN_STATE`
- `VAR_REGISTER_BIRCH_STATE`
- `VAR_RESULT`
- `VAR_SCOTT_BF_CALL_STEP_COUNTER`
- `VAR_TEMP_TRANSFERRED_SPECIES`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_NameReceivedPartyMon`
- `MatchCall_Text_BirchRegisterCall`
- `MatchCall_Text_RegisteredBirch`
- `gText_NicknameThisPokemon`
### data/scripts/pc_transfer.inc
- `Common_EventScript_GetGiftMonPartySlot`
- `Common_EventScript_NameReceivedBoxMon`
- `Common_EventScript_NoMoreRoomForPokemon`
- `Common_EventScript_TransferredToPC`
### data/scripts/prof_birch.inc
- `ProfBirch_EventScript_UpdateLocation`
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`

## Scripts (80)
### LittlerootTown_ProfessorBirchsLab_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LittlerootTown_ProfessorBirchsLab_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, LittlerootTown_ProfessorBirchsLab_OnWarp
map_script MAP_SCRIPT_ON_FRAME_TABLE, LittlerootTown_ProfessorBirchsLab_OnFrame
```
### LittlerootTown_ProfessorBirchsLab_OnTransition
```
call Common_EventScript_SetupRivalGfxId
call ProfBirch_EventScript_UpdateLocation
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_SetAfterJohtoStarterLayout
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 4, LittlerootTown_ProfessorBirchsLab_EventScript_SetJohtoStarterLayout
goto_if_eq VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 3, LittlerootTown_ProfessorBirchsLab_EventScript_CheckReadyForJohtoStarter
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_CheckReadyForJohtoStarter
```
specialvar VAR_RESULT, HasAllHoennMons
goto_if_eq VAR_RESULT, TRUE, LittlerootTown_ProfessorBirchsLab_EventScript_SetReadyForJohtoStarter
setobjectmovementtype LOCALID_BIRCHS_LAB_RIVAL, MOVEMENT_TYPE_WANDER_UP_AND_DOWN
setobjectxyperm LOCALID_BIRCHS_LAB_RIVAL, 5, 10
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetReadyForJohtoStarter
```
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 4
goto LittlerootTown_ProfessorBirchsLab_EventScript_SetJohtoStarterLayout
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetJohtoStarterLayout
```
setmaplayoutindex LAYOUT_LITTLEROOT_TOWN_PROFESSOR_BIRCHS_LAB_WITH_TABLE
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetAfterJohtoStarterLayout
```
setmaplayoutindex LAYOUT_LITTLEROOT_TOWN_PROFESSOR_BIRCHS_LAB_WITH_TABLE
setobjectmovementtype LOCALID_BIRCHS_LAB_RIVAL, MOVEMENT_TYPE_WANDER_UP_AND_DOWN
setobjectxyperm LOCALID_BIRCHS_LAB_RIVAL, 5, 10
end
```
### LittlerootTown_ProfessorBirchsLab_OnWarp
```
map_script_2 VAR_BIRCH_LAB_STATE, 2, LittlerootTown_ProfessorBirchsLab_EventScript_SetPlayerPosForReceiveStarter
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 1, LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForDexUpgrade
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 2, LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForDexUpgrade
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 3, LittlerootTown_ProfessorBirchsLab_EventScript_AddRivalObject
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_AddRivalObject
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 4, LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForJohtoStarters
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 5, LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForJohtoStarters
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetPlayerPosForReceiveStarter
```
turnobject LOCALID_PLAYER, DIR_NORTH
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForDexUpgrade
```
turnobject LOCALID_PLAYER, DIR_NORTH
addobject LOCALID_BIRCHS_LAB_BIRCH
addobject LOCALID_BIRCHS_LAB_RIVAL
turnobject LOCALID_BIRCHS_LAB_RIVAL, DIR_NORTH
setobjectxy LOCALID_BIRCHS_LAB_RIVAL, 5, 5
turnobject LOCALID_BIRCHS_LAB_BIRCH, DIR_SOUTH
setobjectxy LOCALID_BIRCHS_LAB_BIRCH, 6, 4
turnobject LOCALID_BIRCHS_LAB_AIDE, DIR_EAST
setobjectxy LOCALID_BIRCHS_LAB_AIDE, 10, 10
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_AddRivalObject
```
addobject LOCALID_BIRCHS_LAB_RIVAL
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SetObjectPosForJohtoStarters
```
addobject LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL
addobject LOCALID_BIRCHS_LAB_TOTODILE_BALL
addobject LOCALID_BIRCHS_LAB_CHIKORITA_BALL
addobject LOCALID_BIRCHS_LAB_RIVAL
turnobject LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL, DIR_SOUTH
setobjectxy LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL, 8, 4
turnobject LOCALID_BIRCHS_LAB_TOTODILE_BALL, DIR_SOUTH
setobjectxy LOCALID_BIRCHS_LAB_TOTODILE_BALL, 9, 4
turnobject LOCALID_BIRCHS_LAB_CHIKORITA_BALL, DIR_SOUTH
setobjectxy LOCALID_BIRCHS_LAB_CHIKORITA_BALL, 10, 4
turnobject LOCALID_BIRCHS_LAB_BIRCH, DIR_SOUTH
setobjectxy LOCALID_BIRCHS_LAB_BIRCH, 6, 4
turnobject LOCALID_BIRCHS_LAB_RIVAL, DIR_EAST
setobjectxy LOCALID_BIRCHS_LAB_RIVAL, 5, 5
end
```
### LittlerootTown_ProfessorBirchsLab_OnFrame
```
map_script_2 VAR_BIRCH_LAB_STATE, 2, LittlerootTown_ProfessorBirchsLab_EventScript_GiveStarterEvent
map_script_2 VAR_BIRCH_LAB_STATE, 4, LittlerootTown_ProfessorBirchsLab_EventScript_GivePokedexEvent
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 1, LittlerootTown_ProfessorBirchsLab_EventScript_UpgradeToNationalDex
map_script_2 VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 4, LittlerootTown_ProfessorBirchsLab_EventScript_ChooseJohtoStarter
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GiveStarterEvent
```
lockall
bufferleadmonspeciesname STR_VAR_1
message LittlerootTown_ProfessorBirchsLab_Text_LikeYouToHavePokemon
waitmessage
playfanfare MUS_OBTAIN_ITEM
waitfanfare
msgbox LittlerootTown_ProfessorBirchsLab_Text_WhyNotGiveNicknameToMon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, LittlerootTown_ProfessorBirchsLab_EventScript_NicknameStarter
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_GoSeeRival
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_NicknameStarter
```
setvar VAR_0x8004, 0
call Common_EventScript_NameReceivedPartyMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_GoSeeRival
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GoSeeRival
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MightBeGoodIdeaToGoSeeRival, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, LittlerootTown_ProfessorBirchsLab_EventScript_AgreeToSeeRival
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_DeclineSeeingRival
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_AgreeToSeeRival
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_GetRivalToTeachYou, MSGBOX_DEFAULT
clearflag FLAG_HIDE_ROUTE_101_BOY
setvar VAR_BIRCH_LAB_STATE, 3
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_DeclineSeeingRival
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_DontBeThatWay, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, LittlerootTown_ProfessorBirchsLab_EventScript_AgreeToSeeRival
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_DeclineSeeingRival
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GivePokedexEvent
```
lockall
applymovement LOCALID_PLAYER, LittlerootTown_ProfessorBirchsLab_Movement_PlayerEnterLabForPokedex
waitmovement 0
goto LittlerootTown_ProfessorBirchsLab_EventScript_GivePokedex
end
```
### LittlerootTown_ProfessorBirchsLab_Movement_PlayerEnterLabForPokedex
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
### LittlerootTown_ProfessorBirchsLab_EventScript_UpgradeToNationalDex
```
lockall
delay 30
msgbox LittlerootTown_ProfessorBirchsLab_Text_OtherRegionsUpgradeToNational, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_BIRCHS_LAB_BIRCH, LittlerootTown_ProfessorBirchsLab_Movement_BirchRetrievePokedexes
waitmovement 0
delay 20
playse SE_CLICK
delay 10
playse SE_CLICK
delay 10
playse SE_CLICK
delay 10
playse SE_CLICK
delay 20
applymovement LOCALID_BIRCHS_LAB_RIVAL, Common_Movement_WalkInPlaceFasterRight
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayUpgradeComment
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanUpgradeComment
playse SE_PC_ON
waitse
delay 20
applymovement LOCALID_BIRCHS_LAB_BIRCH, LittlerootTown_ProfessorBirchsLab_Movement_BirchReturnPokedex
waitmovement 0
applymovement LOCALID_BIRCHS_LAB_RIVAL, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox LittlerootTown_ProfessorBirchsLab_Text_OkayAllDone, MSGBOX_DEFAULT
playfanfare MUS_OBTAIN_ITEM
message LittlerootTown_ProfessorBirchsLab_Text_PokedexUpgradedToNational
waitmessage
waitfanfare
setflag FLAG_SYS_NATIONAL_DEX
special EnableNationalPokedex
msgbox LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting2, MSGBOX_DEFAULT
closemessage
setflag FLAG_HIDE_LITTLEROOT_TOWN_BIRCH
setflag FLAG_HIDE_LITTLEROOT_TOWN_RIVAL
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 2
setvar VAR_SCOTT_BF_CALL_STEP_COUNTER, 0
setflag FLAG_SCOTT_CALL_BATTLE_FRONTIER
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayUpgradeComment
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayUpgradeSoCool, MSGBOX_DEFAULT
closemessage
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanUpgradeComment
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanYouCanThankMe, MSGBOX_DEFAULT
closemessage
return
```
### LittlerootTown_ProfessorBirchsLab_Movement_BirchRetrievePokedexes
```
walk_left
walk_in_place_faster_down
delay_16
delay_16
walk_right
walk_in_place_faster_down
delay_16
delay_16
walk_right
walk_down
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_in_place_faster_up
step_end
```
### LittlerootTown_ProfessorBirchsLab_Movement_BirchReturnPokedex
```
walk_left
walk_left
walk_left
walk_up
walk_up
walk_up
walk_up
walk_left
walk_in_place_faster_down
step_end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ChooseJohtoStarter
```
lockall
applymovement LOCALID_PLAYER, LittlerootTown_ProfessorBirchsLab_Movement_PlayerEnterLabForJohtoStarter
waitmovement 0
msgbox LittlerootTown_ProfessorBirchsLab_Text_CompletedDexChoosePokemon, MSGBOX_DEFAULT
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 5
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_Movement_PlayerEnterLabForJohtoStarter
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
### LittlerootTown_ProfessorBirchsLab_EventScript_Aide
```
lock
faceplayer
goto_if_ge VAR_BIRCH_LAB_STATE, 3, LittlerootTown_ProfessorBirchsLab_EventScript_AideReceivedStarter
goto_if_set FLAG_BIRCH_AIDE_MET, LittlerootTown_ProfessorBirchsLab_EventScript_AideAlreadyMet
msgbox LittlerootTown_ProfessorBirchsLab_Text_BirchAwayOnFieldwork, MSGBOX_DEFAULT
setflag FLAG_BIRCH_AIDE_MET
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_AideAlreadyMet
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BirchIsntOneForDeskWork, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_AideReceivedStarter
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BirchEnjoysRivalsHelpToo, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Cyndaquil
```
release
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_AlreadyChoseJohtoStarter
applymovement LOCALID_BIRCHS_LAB_BIRCH, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
showmonpic SPECIES_CYNDAQUIL, 10, 3
msgbox LittlerootTown_ProfessorBirchsLab_Text_YoullTakeCyndaquil, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_TakeYourTime
goto LittlerootTown_ProfessorBirchsLab_EventScript_GiveCyndaquil
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Totodile
```
release
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_AlreadyChoseJohtoStarter
applymovement LOCALID_BIRCHS_LAB_BIRCH, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
showmonpic SPECIES_TOTODILE, 10, 3
msgbox LittlerootTown_ProfessorBirchsLab_Text_YoullTakeTotodile, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_TakeYourTime
goto LittlerootTown_ProfessorBirchsLab_EventScript_GiveTotodile
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Chikorita
```
release
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_AlreadyChoseJohtoStarter
applymovement LOCALID_BIRCHS_LAB_BIRCH, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
showmonpic SPECIES_CHIKORITA, 10, 3
msgbox LittlerootTown_ProfessorBirchsLab_Text_YoullTakeChikorita, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_TakeYourTime
goto LittlerootTown_ProfessorBirchsLab_EventScript_GiveChikorita
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_AlreadyChoseJohtoStarter
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BetterLeaveOthersAlone, MSGBOX_DEFAULT
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_TakeYourTime
```
hidemonpic
msgbox LittlerootTown_ProfessorBirchsLab_Text_TakeYourTimeAllInvaluable, MSGBOX_DEFAULT
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GiveCyndaquil
```
bufferspeciesname STR_VAR_1, SPECIES_CYNDAQUIL
setvar VAR_TEMP_TRANSFERRED_SPECIES, SPECIES_CYNDAQUIL
givemon SPECIES_CYNDAQUIL, 5
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY, LittlerootTown_ProfessorBirchsLab_EventScript_SendCyndaquilToParty
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC, LittlerootTown_ProfessorBirchsLab_EventScript_SendCyndaquilToPC
hidemonpic
goto Common_EventScript_NoMoreRoomForPokemon
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendCyndaquilToParty
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedCyndaquil
call Common_EventScript_GetGiftMonPartySlot
call Common_EventScript_NameReceivedPartyMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedCyndaquil
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendCyndaquilToPC
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_CYNDAQUIL_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_CyndaquilTransferredToPC
call Common_EventScript_NameReceivedBoxMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_CyndaquilTransferredToPC
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_CyndaquilTransferredToPC
```
call Common_EventScript_TransferredToPC
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedCyndaquil
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedCyndaquil
```
hidemonpic
msgbox LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting, MSGBOX_DEFAULT
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GiveTotodile
```
bufferspeciesname STR_VAR_1, SPECIES_TOTODILE
setvar VAR_TEMP_TRANSFERRED_SPECIES, SPECIES_TOTODILE
givemon SPECIES_TOTODILE, 5
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY, LittlerootTown_ProfessorBirchsLab_EventScript_SendTotodileToParty
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC, LittlerootTown_ProfessorBirchsLab_EventScript_SendTotodileToPC
hidemonpic
goto Common_EventScript_NoMoreRoomForPokemon
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendTotodileToParty
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_TOTODILE_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedTotodile
call Common_EventScript_GetGiftMonPartySlot
call Common_EventScript_NameReceivedPartyMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedTotodile
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendTotodileToPC
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_TOTODILE_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_TotodileTransferredToPC
call Common_EventScript_NameReceivedBoxMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_TotodileTransferredToPC
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_TotodileTransferredToPC
```
call Common_EventScript_TransferredToPC
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedTotodile
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedTotodile
```
hidemonpic
msgbox LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting, MSGBOX_DEFAULT
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GiveChikorita
```
bufferspeciesname STR_VAR_1, SPECIES_CHIKORITA
setvar VAR_TEMP_TRANSFERRED_SPECIES, SPECIES_CHIKORITA
givemon SPECIES_CHIKORITA, 5
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY, LittlerootTown_ProfessorBirchsLab_EventScript_SendChikoritaToParty
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC, LittlerootTown_ProfessorBirchsLab_EventScript_SendChikoritaToPC
hidemonpic
goto Common_EventScript_NoMoreRoomForPokemon
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendChikoritaToParty
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_CHIKORITA_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedChikorita
call Common_EventScript_GetGiftMonPartySlot
call Common_EventScript_NameReceivedPartyMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedChikorita
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_SendChikoritaToPC
```
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
removeobject LOCALID_BIRCHS_LAB_CHIKORITA_BALL
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LittlerootTown_ProfessorBirchsLab_EventScript_ChikoritaTransferredToPC
call Common_EventScript_NameReceivedBoxMon
goto LittlerootTown_ProfessorBirchsLab_EventScript_ChikoritaTransferredToPC
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ChikoritaTransferredToPC
```
call Common_EventScript_TransferredToPC
goto LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedChikorita
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedChikorita
```
hidemonpic
msgbox LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting, MSGBOX_DEFAULT
setvar VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ReceivedJohtoStarter
```
playfanfare MUS_OBTAIN_ITEM
message LittlerootTown_ProfessorBirchsLab_Text_ReceivedJohtoStarter
waitmessage
waitfanfare
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Birch
```
lock
faceplayer
goto_if_eq VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 5, LittlerootTown_ProfessorBirchsLab_EventScript_CanHaveAnyOneOfRarePokemon
goto_if_eq VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 2, LittlerootTown_ProfessorBirchsLab_EventScript_GrassyPatchWaiting
goto_if_unset FLAG_HAS_MATCH_CALL, LittlerootTown_ProfessorBirchsLab_EventScript_TryRatePokedexOrRegister
goto_if_unset FLAG_ENABLE_PROF_BIRCH_MATCH_CALL, EventScript_RegisterProfBirch
goto LittlerootTown_ProfessorBirchsLab_EventScript_TryRatePokedexOrRegister
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_CanHaveAnyOneOfRarePokemon
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_CanHaveAnyOneOfRarePokemon, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GrassyPatchWaiting
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting2, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_TryRatePokedexOrRegister
```
goto_if_unset FLAG_HIDE_LITTLEROOT_TOWN_BIRCHS_LAB_UNKNOWN_0x380, ProfBirch_EventScript_RatePokedexOrRegister
goto_if_eq VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 3, ProfBirch_EventScript_RatePokedexOrRegister
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, ProfBirch_EventScript_RatePokedexOrRegister
goto_if_eq VAR_BIRCH_LAB_STATE, 5, LittlerootTown_ProfessorBirchsLab_EventScript_PokemonAwait
msgbox LittlerootTown_ProfessorBirchsLab_Text_BirchRivalGoneHome, MSGBOX_DEFAULT
release
end
```
### EventScript_RegisterProfBirch
```
msgbox MatchCall_Text_BirchRegisterCall, MSGBOX_DEFAULT
closemessage
delay 30
playfanfare MUS_REGISTER_MATCH_CALL
msgbox MatchCall_Text_RegisteredBirch, MSGBOX_DEFAULT
waitfanfare
closemessage
delay 30
setflag FLAG_ENABLE_PROF_BIRCH_MATCH_CALL
setvar VAR_REGISTER_BIRCH_STATE, 2
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_GivePokedex
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_HeardYouBeatRivalTakePokedex, MSGBOX_DEFAULT
call LittlerootTown_ProfessorBirchsLab_EventScript_ReceivePokedex
msgbox LittlerootTown_ProfessorBirchsLab_Text_ExplainPokedex, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_BIRCHS_LAB_RIVAL, LittlerootTown_ProfessorBirchsLab_Movement_RivalApproachPlayer
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayGivePokeBalls
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanGivePokeBalls
setvar VAR_BIRCH_LAB_STATE, 5
setflag FLAG_ADVENTURE_STARTED
setvar VAR_OLDALE_TOWN_STATE, 1
setvar VAR_LITTLEROOT_RIVAL_STATE, 4
setvar VAR_LITTLEROOT_TOWN_STATE, 3
releaseall
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayGivePokeBalls
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayGotPokedexTooTakeThese, MSGBOX_DEFAULT
giveitem ITEM_POKE_BALL, 5
call_if_eq VAR_RESULT, FALSE, LittlerootTown_ProfessorBirchsLab_EventScript_MayNoRoomForPokeBalls
msgbox LittlerootTown_ProfessorBirchsLab_Text_CatchCutePokemonWithPokeBalls, MSGBOX_DEFAULT
setvar VAR_RESULT, 0
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanGivePokeBalls
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanGotPokedexTooTakeThese, MSGBOX_DEFAULT
giveitem ITEM_POKE_BALL, 5
call_if_eq VAR_RESULT, FALSE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanNoRoomForPokeBalls
msgbox LittlerootTown_ProfessorBirchsLab_Text_CatchCoolPokemonWithPokeBalls, MSGBOX_DEFAULT
setvar VAR_RESULT, 1
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ReceivePokedex
```
playfanfare MUS_OBTAIN_ITEM
message LittlerootTown_ProfessorBirchsLab_Text_ReceivedPokedex
waitfanfare
setflag FLAG_SYS_POKEDEX_GET
special SetUnlockedPokedexFlags
setflag FLAG_RECEIVED_POKEDEX_FROM_BIRCH
setvar VAR_CABLE_CLUB_TUTORIAL_STATE, 1
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_PokemonAwait
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_CountlessPokemonAwait, MSGBOX_DEFAULT
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayNoRoomForPokeBalls
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_OhYourBagsFull, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanNoRoomForPokeBalls
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_HeyYourBagsFull, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_Movement_RivalApproachPlayer
```
walk_down
walk_in_place_faster_left
step_end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Machine
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_SeriousLookingMachine, MSGBOX_SIGN
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Rival
```
lock
faceplayer
goto_if_eq VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 5, LittlerootTown_ProfessorBirchsLab_EventScript_RivalFuturePlans
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 6, LittlerootTown_ProfessorBirchsLab_EventScript_RivalHaveYouGoneToBattleFrontier
goto_if_ge VAR_DEX_UPGRADE_JOHTO_STARTER_STATE, 2, LittlerootTown_ProfessorBirchsLab_EventScript_RivalTakeBreakFromFieldwork
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayWhereShouldIGoNext
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanWhereShouldIGoNext
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayWhereShouldIGoNext
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayWhereShouldIGoNext, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanWhereShouldIGoNext
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanWhereShouldIGoNext, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_RivalFuturePlans
```
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayWhatNextImStayingHere
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanPreferCollectingSlowly
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayWhatNextImStayingHere
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayWhatNextImStayingHere, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanPreferCollectingSlowly
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanPreferCollectingSlowly, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_RivalHaveYouGoneToBattleFrontier
```
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayHaveYouGoneToBattleFrontier
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanHaveYouGoneToBattleFrontier
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayHaveYouGoneToBattleFrontier
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayHaveYouGoneToBattleFrontier, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanHaveYouGoneToBattleFrontier
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanHaveYouGoneToBattleFrontier, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_RivalTakeBreakFromFieldwork
```
checkplayergender
call_if_eq VAR_RESULT, MALE, LittlerootTown_ProfessorBirchsLab_EventScript_MayTakeBreakFromFieldwork
call_if_eq VAR_RESULT, FEMALE, LittlerootTown_ProfessorBirchsLab_EventScript_BrendanTakeBreakFromFieldwork
release
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_MayTakeBreakFromFieldwork
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_MayTakeBreakFromFieldwork, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_BrendanTakeBreakFromFieldwork
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BrendanTakeBreakFromFieldwork, MSGBOX_DEFAULT
return
```
### LittlerootTown_ProfessorBirchsLab_EventScript_PC
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_PCUsedForResearch, MSGBOX_SIGN
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Bookshelf
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_CrammedWithBooksOnPokemon, MSGBOX_SIGN
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_Book
```
msgbox LittlerootTown_ProfessorBirchsLab_Text_BookTooHardToRead, MSGBOX_SIGN
end
```
### LittlerootTown_ProfessorBirchsLab_EventScript_ScottAboardSSTidalCall
```
lockall
pokenavcall LittlerootTown_ProfessorBirchsLab_Text_ScottAboardSSTidalCall
waitmessage
clearflag FLAG_SCOTT_CALL_BATTLE_FRONTIER
releaseall
end
```

## Texts (50)
### LittlerootTown_ProfessorBirchsLab_Text_BirchAwayOnFieldwork
```
Hunh? PROF. BIRCH?\pThe PROF's away on fieldwork.\nErgo, he isn't here.\pOh, let me explain what fieldwork is.\pIt is to study things in the natural\nenvironment, like fields and mountains,\linstead of a laboratory.\pThe PROF isn't one for doing desk work.\nHe's the type of person who would\lrather go outside and experience\lthings than read about them here.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BirchIsntOneForDeskWork
```
The PROF isn't one for doing desk work.\nHe's the type of person who would\lrather go outside and experience\lthings than read about them here.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BirchEnjoysRivalsHelpToo
```
PROF. BIRCH is studying the habitats\nand distribution of POKéMON.\pThe PROF enjoys {RIVAL}'s help, too.\nThere's a lot of love there.$
```
### LittlerootTown_ProfessorBirchsLab_Text_LikeYouToHavePokemon
```
PROF. BIRCH: So, {PLAYER}{KUN}.\pI've heard so much about you from\nyour father.\pI've heard that you don't have your\nown POKéMON yet.\pBut the way you battled earlier,\nyou pulled it off with aplomb!\pI guess you have your father's blood\nin your veins after all!\pOh, yes. As thanks for rescuing me,\nI'd like you to have the POKéMON you\lused earlier.\p{PLAYER} received the {STR_VAR_1}!$
```
### LittlerootTown_ProfessorBirchsLab_Text_WhyNotGiveNicknameToMon
```
PROF. BIRCH: While you're at it, why not\ngive a nickname to that {STR_VAR_1}?$
```
### LittlerootTown_ProfessorBirchsLab_Text_MightBeGoodIdeaToGoSeeRival
```
PROF. BIRCH: If you work at POKéMON\nand gain experience, I think you'll make\lan extremely good TRAINER.\pMy kid, {RIVAL}, is also studying\nPOKéMON while helping me out.\p{PLAYER}{KUN}, don't you think it might be\na good idea to go see {RIVAL}?$
```
### LittlerootTown_ProfessorBirchsLab_Text_GetRivalToTeachYou
```
PROF. BIRCH: Great!\n{RIVAL} should be happy, too.\pGet {RIVAL} to teach you what it\nmeans to be a TRAINER.$
```
### LittlerootTown_ProfessorBirchsLab_Text_DontBeThatWay
```
PROF. BIRCH: Oh, don't be that way.\nYou should go meet my kid.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BirchRivalGoneHome
```
PROF. BIRCH: {RIVAL}?\nGone home, I think.\pOr maybe that kid's scrabbling around\nin tall grass again somewhere…\pIf you or your POKéMON get tired,\nyou should get some rest at home.$
```
### LittlerootTown_ProfessorBirchsLab_Text_HeardYouBeatRivalTakePokedex
```
PROF. BIRCH: Oh, hi, {PLAYER}{KUN}!\pI heard you beat {RIVAL} on\nyour first try. That's excellent!\p{RIVAL}'s been helping with my research\nfor a long time.\p{RIVAL} has an extensive history as\na TRAINER already.\pHere, {PLAYER}{KUN}, I ordered this for my\nresearch, but I think you should have\lthis POKéDEX.$
```
### LittlerootTown_ProfessorBirchsLab_Text_ReceivedPokedex
```
{PLAYER} received the POKéDEX!$
```
### LittlerootTown_ProfessorBirchsLab_Text_ExplainPokedex
```
PROF. BIRCH: The POKéDEX is a high-tech\ntool that automatically makes a record\lof any POKéMON you meet or catch.\pMy kid, {RIVAL}, goes everywhere\nwith it.\pWhenever my kid catches a rare POKéMON\nand records its data in the POKéDEX,\lwhy, {RIVAL} looks for me while I'm out\ldoing fieldwork, and shows me.$
```
### LittlerootTown_ProfessorBirchsLab_Text_CountlessPokemonAwait
```
PROF. BIRCH: Countless POKéMON\nawait you!\pArgh, I'm getting the itch to get out\nand do fieldwork again!$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayGotPokedexTooTakeThese
```
MAY: Oh, wow, {PLAYER}{KUN}!\nYou got a POKéDEX, too!\pThat's great! Just like me!\nI've got something for you, too!$
```
### LittlerootTown_ProfessorBirchsLab_Text_CatchCutePokemonWithPokeBalls
```
MAY: It's fun if you can get a lot of\nPOKéMON!\pI'm going to look all over the place\nbecause I want different POKéMON.\pIf I find any cute POKéMON, I'll catch\nthem with POKé BALLS!$
```
### LittlerootTown_ProfessorBirchsLab_Text_OhYourBagsFull
```
Oh? Your BAG's full.$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayWhereShouldIGoNext
```
MAY: I wonder where I should go look\nfor POKéMON next?$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanGotPokedexTooTakeThese
```
BRENDAN: Huh…\nSo you got a POKéDEX, too.\pWell then, here.\nI'll give you these.$
```
### LittlerootTown_ProfessorBirchsLab_Text_CatchCoolPokemonWithPokeBalls
```
BRENDAN: You know it's more fun to\nhave a whole bunch of POKéMON.\pI'm going to explore all over the place\nto find different POKéMON.\pIf I find any cool POKéMON, you bet\nI'll try to get them with POKé BALLS.$
```
### LittlerootTown_ProfessorBirchsLab_Text_HeyYourBagsFull
```
Hey, your BAG's full.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanWhereShouldIGoNext
```
BRENDAN: Where should I look for\nPOKéMON next…$
```
### LittlerootTown_ProfessorBirchsLab_Text_SeriousLookingMachine
```
It's a serious-looking machine.\nThe PROF must use this for research.$
```
### LittlerootTown_ProfessorBirchsLab_Text_PCUsedForResearch
```
It's a PC used for research.\nBetter not mess around with it.$
```
### LittlerootTown_ProfessorBirchsLab_Text_CrammedWithBooksOnPokemon
```
It's crammed with books on POKéMON.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BookTooHardToRead
```
It's a book that's too hard to read.$
```
### LittlerootTown_ProfessorBirchsLab_Text_OtherRegionsUpgradeToNational
```
PROF. BIRCH: Now…\p{PLAYER}{KUN} and {RIVAL}, I've had the two\nof you help me study POKéMON.\pThanks to your help, new facts\nare coming to light.\pIt appears that in the HOENN region,\nthere are also POKéMON from other\lregions.\pIt goes to show how rich and varied\nthe natural environments of HOENN\lhappen to be.\pThat's why I think it's necessary for\nme to upgrade your POKéDEX to\lthe NATIONAL Mode.\pHere, let me see your POKéDEX units.$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayUpgradeSoCool
```
MAY: Eheheh!\pIt's so cool that even my POKéDEX\nis getting updated!\pIt's because you went out and caught\nso many POKéMON, {PLAYER}{KUN}!$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanYouCanThankMe
```
BRENDAN: I went out all over HOENN\nand checked out POKéMON.\pYou can thank me for getting\nthe NATIONAL Mode POKéDEX.\pYep, you're lucky, {PLAYER}!$
```
### LittlerootTown_ProfessorBirchsLab_Text_OkayAllDone
```
PROF. BIRCH: Okay, all done!$
```
### LittlerootTown_ProfessorBirchsLab_Text_PokedexUpgradedToNational
```
{PLAYER}'s POKéDEX was upgraded\nto the NATIONAL Mode!$
```
### LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting2
```
PROF. BIRCH: But listen.\nYou've become the CHAMPION,\lbut your POKéMON journey isn't over.\pThere is no end to the road\nthat is POKéMON.\pSomewhere, there is a grassy patch\nthat's waiting for you!$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayTakeBreakFromFieldwork
```
MAY: I think I'll take a short break\nfrom fieldwork.\pI think I'll help the PROF here for\na while.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanTakeBreakFromFieldwork
```
BRENDAN: For the time being,\nI'm taking a break from fieldwork.\pI'll be helping out the PROF here\nfor a while.$
```
### LittlerootTown_ProfessorBirchsLab_Text_CompletedDexChoosePokemon
```
PROF. BIRCH: Oh, {PLAYER}{KUN}!\nLet's have a look at your POKéDEX.\p… … … … … …\n… … … … … …\pYes, there's no doubt about it.\pYou really have completed the HOENN\nregion's POKéDEX.\pThat's more than just impressive.\pI have a gift for you.\pConsider it my show of appreciation\nfor the fantastic work you've done.\pMy gift is a rare POKéMON only found\nin another region!\pYou can have any one of these\nthree POKéMON!$
```
### LittlerootTown_ProfessorBirchsLab_Text_CanHaveAnyOneOfRarePokemon
```
PROF. BIRCH: These are rare POKéMON\nonly found in another region!\pYou can have any one of these\nthree POKéMON!$
```
### LittlerootTown_ProfessorBirchsLab_Text_YoullTakeCyndaquil
```
PROF. BIRCH: The FIRE POKéMON\nCYNDAQUIL caught your eye!\pYou're as sharp as ever!\pSo the CYNDAQUIL is your choice?$
```
### LittlerootTown_ProfessorBirchsLab_Text_YoullTakeTotodile
```
PROF. BIRCH: The WATER POKéMON\nTOTODILE is your choice!\pYou know how to pick a good one.\pSo, you'll take the TOTODILE?$
```
### LittlerootTown_ProfessorBirchsLab_Text_YoullTakeChikorita
```
PROF. BIRCH: The GRASS POKéMON\nCHIKORITA is your choice!\pYou sure know what you're doing.\pSo, you'll take the CHIKORITA?$
```
### LittlerootTown_ProfessorBirchsLab_Text_TakeYourTimeAllInvaluable
```
PROF. BIRCH: Take your time before\nyou decide.\pThey're all invaluable POKéMON.$
```
### LittlerootTown_ProfessorBirchsLab_Text_PickedFinePokemon
```
PROF. BIRCH: I see!\nYou picked a fine POKéMON!$
```
### LittlerootTown_ProfessorBirchsLab_Text_ReceivedJohtoStarter
```
{PLAYER} received the {STR_VAR_1}\nfrom PROF. BIRCH!$
```
### LittlerootTown_ProfessorBirchsLab_Text_NicknameJohtoStarter
```
Want to give a nickname to\nthe {STR_VAR_1} you received?$
```
### LittlerootTown_ProfessorBirchsLab_Text_GrassyPatchWaiting
```
PROF. BIRCH: Listen, {PLAYER}{KUN}.\nYou've completed the HOENN POKéDEX,\lbut your POKéMON journey isn't over.\pThere is no end to the road\nthat is POKéMON.\pSomewhere, there is a grassy patch\nthat's waiting for you!$
```
### LittlerootTown_ProfessorBirchsLab_Text_BetterLeaveOthersAlone
```
You received the promised POKéMON.\nBetter leave the others alone.$
```
### LittlerootTown_ProfessorBirchsLab_Text_DontHaveAnyRoomForPokemon
```
Oh, you don't have any room for\nthis POKéMON.$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayWhatNextImStayingHere
```
MAY: {PLAYER}{KUN}, after this…\nWhat are you going to do?\pAre you going to keep battling\nand sharpening your skills?\pOr are you going to try filling\nthe NATIONAL POKéDEX?\pI'm staying here to help the PROF.$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanPreferCollectingSlowly
```
BRENDAN: Rather than collecting\nPOKéMON, I prefer slowly and \lsteadily raising the one I chose.$
```
### LittlerootTown_ProfessorBirchsLab_Text_MayHaveYouGoneToBattleFrontier
```
MAY: Oh, hi, {PLAYER}{KUN}!\nHave you gone to that place,\lthe BATTLE FRONTIER?$
```
### LittlerootTown_ProfessorBirchsLab_Text_BrendanHaveYouGoneToBattleFrontier
```
BRENDAN: Hey, {PLAYER}!\nHave you gone out to that place,\lthe BATTLE FRONTIER?$
```
### LittlerootTown_ProfessorBirchsLab_Text_ScottAboardSSTidalCall
```
… … … … … …\n… … … … … Beep!\pSCOTT: Hi, hi, {PLAYER}!\nIt's me, SCOTT.\pI'm aboard the S.S. TIDAL now.\nIt feels great to be on the sea!\pBy the way…\pThere's this place that I'd like to\ninvite you to for a visit.\pIf you're interested, board a ferry\nat either SLATEPORT or LILYCOVE.\pI'll fill you in on the details when\nwe meet. I'll be waiting!\p… … … … … …\n… … … … … Click!$
```

# RustboroCity_DevonCorp_2F

## Metadata
- **id**: `MAP_RUSTBORO_CITY_DEVON_CORP_2F`
- **layout**: `LAYOUT_RUSTBORO_CITY_DEVON_CORP_2F`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 6,5 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_DevonCorp_2F_EventScript_TalkToPokemonScientist` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 1,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_DevonCorp_2F_EventScript_BallScientist` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 2,6 | `MOVEMENT_TYPE_FACE_UP_AND_LEFT` | `RustboroCity_DevonCorp_2F_EventScript_PokenavScientist` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 10,5 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_DevonCorp_2F_EventScript_PokemonDreamsScientist` | `0` |
| `LOCALID_FOSSIL_SCIENTIST` | `OBJ_EVENT_GFX_SCIENTIST_1` | 14,8 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_DevonCorp_2F_EventScript_FossilScientist` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 14,5 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_DevonCorp_2F_EventScript_MatchCallScientist` | `0` |

## Warps (2)
- #0 (14,1) → `MAP_RUSTBORO_CITY_DEVON_CORP_1F` warp #2
- #1 (2,1) → `MAP_RUSTBORO_CITY_DEVON_CORP_3F` warp #0

## Referenced flags (3)
- `FLAG_MET_DEVON_EMPLOYEE`
- `FLAG_RECEIVED_POKENAV`
- `FLAG_RECEIVED_REVIVED_FOSSIL_MON`

## Referenced variables (7)
- `VAR_1`
- `VAR_2`
- `VAR_FOSSIL_RESURRECTION_STATE`
- `VAR_RESULT`
- `VAR_RUSTBORO_CITY_STATE`
- `VAR_TEMP_TRANSFERRED_SPECIES`
- `VAR_WHICH_FOSSIL_REVIVED`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_NameReceivedPartyMon`
- `gText_NicknameThisPokemon`
### data/scripts/pc_transfer.inc
- `Common_EventScript_GetGiftMonPartySlot`
- `Common_EventScript_NameReceivedBoxMon`
- `Common_EventScript_NoMoreRoomForPokemon`
- `Common_EventScript_TransferredToPC`

## Scripts (37)
### RustboroCity_DevonCorp_2F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, RustboroCity_DevonCorp_2F_OnTransition
```
### RustboroCity_DevonCorp_2F_OnTransition
```
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
end
```
### RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
```
setvar VAR_FOSSIL_RESURRECTION_STATE, 2
return
```
### RustboroCity_DevonCorp_2F_EventScript_TalkToPokemonScientist
```
lock
faceplayer
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
msgbox RustboroCity_DevonCorp_2F_Text_DeviceForTalkingToPokemon, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_BallScientist
```
lock
faceplayer
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
goto_if_set FLAG_MET_DEVON_EMPLOYEE, RustboroCity_DevonCorp_2F_EventScript_DevelopedBalls
msgbox RustboroCity_DevonCorp_2F_Text_DevelopingNewBalls, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_DevelopedBalls
```
msgbox RustboroCity_DevonCorp_2F_Text_WeFinallyMadeNewBalls, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_PokenavScientist
```
lock
faceplayer
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
goto_if_set FLAG_RECEIVED_POKENAV, RustboroCity_DevonCorp_2F_EventScript_HasPokenav
msgbox RustboroCity_DevonCorp_2F_Text_IMadePokenav, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_HasPokenav
```
msgbox RustboroCity_DevonCorp_2F_Text_WowThatsAPokenav, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_PokemonDreamsScientist
```
lock
faceplayer
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
msgbox RustboroCity_DevonCorp_2F_Text_DeviceToVisualizePokemonDreams, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_FossilScientist
```
lock
faceplayer
goto_if_eq VAR_FOSSIL_RESURRECTION_STATE, 2, RustboroCity_DevonCorp_2F_EventScript_FossilMonReady
goto_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_StillRegenerating
msgbox RustboroCity_DevonCorp_2F_Text_DevelopDeviceToResurrectFossils, MSGBOX_DEFAULT
checkitem ITEM_ROOT_FOSSIL
goto_if_eq VAR_RESULT, TRUE, RustboroCity_DevonCorp_2F_EventScript_NoticeRootFossil
checkitem ITEM_CLAW_FOSSIL
goto_if_eq VAR_RESULT, TRUE, RustboroCity_DevonCorp_2F_EventScript_NoticeClawFossil
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_NoticeRootFossil
```
closemessage
playse SE_PIN
applymovement LOCALID_FOSSIL_SCIENTIST, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_FOSSIL_SCIENTIST, Common_Movement_Delay48
waitmovement 0
msgbox RustboroCity_DevonCorp_2F_Text_WantToBringFossilBackToLife, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_DeclineGiveFossil
checkitem ITEM_CLAW_FOSSIL
goto_if_eq VAR_RESULT, TRUE, RustboroCity_DevonCorp_2F_EventScript_ChooseFossil
goto RustboroCity_DevonCorp_2F_EventScript_GiveRootFossil
end
```
### RustboroCity_DevonCorp_2F_EventScript_GiveRootFossil
```
bufferitemname STR_VAR_1, ITEM_ROOT_FOSSIL
msgbox RustboroCity_DevonCorp_2F_Text_HandedFossilToResearcher, MSGBOX_DEFAULT
removeitem ITEM_ROOT_FOSSIL
setvar VAR_FOSSIL_RESURRECTION_STATE, 1
setvar VAR_WHICH_FOSSIL_REVIVED, 1
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_NoticeClawFossil
```
closemessage
playse SE_PIN
applymovement LOCALID_FOSSIL_SCIENTIST, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_FOSSIL_SCIENTIST, Common_Movement_Delay48
waitmovement 0
msgbox RustboroCity_DevonCorp_2F_Text_WantToBringFossilBackToLife, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_DeclineGiveFossil
checkitem ITEM_ROOT_FOSSIL
goto_if_eq VAR_RESULT, TRUE, RustboroCity_DevonCorp_2F_EventScript_ChooseFossil
goto RustboroCity_DevonCorp_2F_EventScript_GiveClawFossil
end
```
### RustboroCity_DevonCorp_2F_EventScript_GiveClawFossil
```
bufferitemname STR_VAR_1, ITEM_CLAW_FOSSIL
msgbox RustboroCity_DevonCorp_2F_Text_HandedFossilToResearcher, MSGBOX_DEFAULT
removeitem ITEM_CLAW_FOSSIL
setvar VAR_FOSSIL_RESURRECTION_STATE, 1
setvar VAR_WHICH_FOSSIL_REVIVED, 2
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_DeclineGiveFossil
```
msgbox RustboroCity_DevonCorp_2F_Text_OhIsThatSo, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_StillRegenerating
```
msgbox RustboroCity_DevonCorp_2F_Text_FossilRegeneratorTakesTime, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_FossilMonReady
```
goto_if_eq VAR_WHICH_FOSSIL_REVIVED, 1, RustboroCity_DevonCorp_2F_EventScript_LileepReady
goto_if_eq VAR_WHICH_FOSSIL_REVIVED, 2, RustboroCity_DevonCorp_2F_EventScript_AnorithReady
end
```
### RustboroCity_DevonCorp_2F_EventScript_LileepReady
```
bufferspeciesname STR_VAR_2, SPECIES_LILEEP
msgbox RustboroCity_DevonCorp_2F_Text_FossilizedMonBroughtBackToLife, MSGBOX_DEFAULT
goto RustboroCity_DevonCorp_2F_EventScript_ReceiveLileep
end
```
### RustboroCity_DevonCorp_2F_EventScript_AnorithReady
```
bufferspeciesname STR_VAR_2, SPECIES_ANORITH
msgbox RustboroCity_DevonCorp_2F_Text_FossilizedMonBroughtBackToLife, MSGBOX_DEFAULT
goto RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorith
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveLileep
```
setvar VAR_TEMP_TRANSFERRED_SPECIES, SPECIES_LILEEP
givemon SPECIES_LILEEP, 20
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY, RustboroCity_DevonCorp_2F_EventScript_ReceiveLileepParty
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC, RustboroCity_DevonCorp_2F_EventScript_ReceiveLileepPC
goto Common_EventScript_NoMoreRoomForPokemon
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveLileepParty
```
call RustboroCity_DevonCorp_2F_EventScript_ReceivedLileepFanfare
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_FinishReceivingLileep
call Common_EventScript_GetGiftMonPartySlot
call Common_EventScript_NameReceivedPartyMon
goto RustboroCity_DevonCorp_2F_EventScript_FinishReceivingLileep
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveLileepPC
```
call RustboroCity_DevonCorp_2F_EventScript_ReceivedLileepFanfare
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_TransferLileepToPC
call Common_EventScript_NameReceivedBoxMon
goto RustboroCity_DevonCorp_2F_EventScript_TransferLileepToPC
end
```
### RustboroCity_DevonCorp_2F_EventScript_TransferLileepToPC
```
call Common_EventScript_TransferredToPC
goto RustboroCity_DevonCorp_2F_EventScript_FinishReceivingLileep
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceivedLileepFanfare
```
bufferspeciesname STR_VAR_2, SPECIES_LILEEP
playfanfare MUS_OBTAIN_ITEM
message RustboroCity_DevonCorp_2F_Text_ReceivedMonFromResearcher
waitmessage
waitfanfare
bufferspeciesname STR_VAR_1, SPECIES_LILEEP
return
```
### RustboroCity_DevonCorp_2F_EventScript_FinishReceivingLileep
```
setvar VAR_FOSSIL_RESURRECTION_STATE, 0
setflag FLAG_RECEIVED_REVIVED_FOSSIL_MON
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorith
```
setvar VAR_TEMP_TRANSFERRED_SPECIES, SPECIES_ANORITH
givemon SPECIES_ANORITH, 20
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PARTY, RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorithParty
goto_if_eq VAR_RESULT, MON_GIVEN_TO_PC, RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorithPC
goto Common_EventScript_NoMoreRoomForPokemon
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorithParty
```
call RustboroCity_DevonCorp_2F_EventScript_ReceivedAnorithFanfare
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_FinishReceivingAnorith
call Common_EventScript_GetGiftMonPartySlot
call Common_EventScript_NameReceivedPartyMon
goto RustboroCity_DevonCorp_2F_EventScript_FinishReceivingAnorith
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceiveAnorithPC
```
call RustboroCity_DevonCorp_2F_EventScript_ReceivedAnorithFanfare
msgbox gText_NicknameThisPokemon, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_DevonCorp_2F_EventScript_TransferAnorithToPC
call Common_EventScript_NameReceivedBoxMon
goto RustboroCity_DevonCorp_2F_EventScript_TransferAnorithToPC
end
```
### RustboroCity_DevonCorp_2F_EventScript_TransferAnorithToPC
```
call Common_EventScript_TransferredToPC
goto RustboroCity_DevonCorp_2F_EventScript_FinishReceivingAnorith
end
```
### RustboroCity_DevonCorp_2F_EventScript_ReceivedAnorithFanfare
```
bufferspeciesname STR_VAR_2, SPECIES_ANORITH
playfanfare MUS_OBTAIN_ITEM
message RustboroCity_DevonCorp_2F_Text_ReceivedMonFromResearcher
waitmessage
waitfanfare
bufferspeciesname STR_VAR_1, SPECIES_ANORITH
return
```
### RustboroCity_DevonCorp_2F_EventScript_FinishReceivingAnorith
```
setvar VAR_FOSSIL_RESURRECTION_STATE, 0
setflag FLAG_RECEIVED_REVIVED_FOSSIL_MON
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_ChooseFossil
```
message RustboroCity_DevonCorp_2F_Text_TwoFossilsPickOne
waitmessage
multichoice 17, 6, MULTI_FOSSIL, FALSE
switch VAR_RESULT
case 0, RustboroCity_DevonCorp_2F_EventScript_ChooseClawFossil
case 1, RustboroCity_DevonCorp_2F_EventScript_ChooseRootFossil
case 2, RustboroCity_DevonCorp_2F_EventScript_CancelFossilSelect
case MULTI_B_PRESSED, RustboroCity_DevonCorp_2F_EventScript_CancelFossilSelect
end
```
### RustboroCity_DevonCorp_2F_EventScript_ChooseClawFossil
```
goto RustboroCity_DevonCorp_2F_EventScript_GiveClawFossil
end
```
### RustboroCity_DevonCorp_2F_EventScript_ChooseRootFossil
```
goto RustboroCity_DevonCorp_2F_EventScript_GiveRootFossil
end
```
### RustboroCity_DevonCorp_2F_EventScript_CancelFossilSelect
```
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_MatchCallScientist
```
lock
faceplayer
call_if_eq VAR_FOSSIL_RESURRECTION_STATE, 1, RustboroCity_DevonCorp_2F_EventScript_SetFossilReady
goto_if_ge VAR_RUSTBORO_CITY_STATE, 6, RustboroCity_DevonCorp_2F_EventScript_WorkOnNext
msgbox RustboroCity_DevonCorp_2F_Text_DevelopNewPokenavFeature, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_2F_EventScript_WorkOnNext
```
msgbox RustboroCity_DevonCorp_2F_Text_WhatToWorkOnNext, MSGBOX_DEFAULT
release
end
```

## Texts (17)
### RustboroCity_DevonCorp_2F_Text_DeviceForTalkingToPokemon
```
We're developing a device for talking\nwith POKéMON.\pBut we haven't had much success…$
```
### RustboroCity_DevonCorp_2F_Text_DevelopingNewBalls
```
I'm developing new kinds of\nPOKé BALLS…\pBut I haven't made much headway…$
```
### RustboroCity_DevonCorp_2F_Text_WeFinallyMadeNewBalls
```
We finally made new kinds of\nPOKé BALLS!\pThe REPEAT BALL makes it easier to\ncatch POKéMON you've caught before.\pThe TIMER BALL gets better at catching\nPOKéMON the longer a battle runs.\pBoth are proudly developed by\nthe DEVON CORPORATION.\pPlease give them a try!$
```
### RustboroCity_DevonCorp_2F_Text_IMadePokenav
```
I made the POKéNAV!\pAs an engineer, I feel blessed to have\nmade something so great!$
```
### RustboroCity_DevonCorp_2F_Text_WowThatsAPokenav
```
Oh, wow!\nThat's a POKéNAV!\pIt came about as a result of our\nPRESIDENT's desire to learn about\lthe feelings of POKéMON.\pWould you like me to describe its\nfeatures in detail?\pNo, no. I think you'll find out just by\ntrying the POKéNAV out.$
```
### RustboroCity_DevonCorp_2F_Text_DeviceToVisualizePokemonDreams
```
I'm trying to develop a device that\nvisually reproduces the dreams of\lPOKéMON…\pBut it's not going well.$
```
### RustboroCity_DevonCorp_2F_Text_DevelopDeviceToResurrectFossils
```
I've been trying to develop a device\nthat resurrects POKéMON from fossils…\pAnd, it's working!$
```
### RustboroCity_DevonCorp_2F_Text_WantToBringFossilBackToLife
```
Wait! That thing you have there…\nIs that a POKéMON fossil?\pWould you like to bring that POKéMON\nback to life?\pI can with my newly developed\nFOSSIL REGENERATOR.$
```
### RustboroCity_DevonCorp_2F_Text_OhIsThatSo
```
Oh, is that so?\pDEVON's technological expertise\nis outstanding, I tell you.$
```
### RustboroCity_DevonCorp_2F_Text_TwoFossilsPickOne
```
Oh, now that's a surprise!\nYou have not one, but two, fossils?\pUnfortunately, my machine can only\nregenerate one POKéMON at a time.\pWould you like to pick one of your\nfossils for regeneration?$
```
### RustboroCity_DevonCorp_2F_Text_HandedFossilToResearcher
```
Excellent!\nLet's do this right away.\p{PLAYER} handed the {STR_VAR_1} to\nthe DEVON RESEARCHER.$
```
### RustboroCity_DevonCorp_2F_Text_FossilRegeneratorTakesTime
```
The FOSSIL REGENERATOR, which I made,\nis incredible.\pBut it has one drawback--it takes\na long time to work.\pSo, uh… How about you go for a stroll\nand look around for a while?$
```
### RustboroCity_DevonCorp_2F_Text_FossilizedMonBroughtBackToLife
```
Thanks for waiting!\pYour fossilized POKéMON has been\nbrought back to life!\pThe fossil was an ancient POKéMON.\n{STR_VAR_2}, it was!$
```
### RustboroCity_DevonCorp_2F_Text_ReceivedMonFromResearcher
```
{PLAYER} received {STR_VAR_2} from\nthe DEVON RESEARCHER.$
```
### RustboroCity_DevonCorp_2F_Text_TooManyPokemon
```
Uh-oh, you've got too many POKéMON.\nYou have no room for this one.$
```
### RustboroCity_DevonCorp_2F_Text_DevelopNewPokenavFeature
```
I'm trying to develop a new feature\nfor the POKéNAV…\pBut it's not going well.$
```
### RustboroCity_DevonCorp_2F_Text_WhatToWorkOnNext
```
Well, now what shall I work on\ndeveloping next?\pOur company allows us to make our\ninspirations into reality.\pOne couldn't ask for a better\nenvironment as an engineer.$
```

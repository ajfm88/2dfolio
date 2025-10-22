# Route104_MrBrineysHouse

## Metadata
- **id**: `MAP_ROUTE104_MR_BRINEYS_HOUSE`
- **layout**: `LAYOUT_ROUTE104_MR_BRINEYS_HOUSE`
- **music**: `MUS_PETALBURG`
- **region_map_section**: `MAPSEC_ROUTE_104`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_BRINEYS_HOUSE_BRINEY` | `OBJ_EVENT_GFX_EXPERT_M` | 5,3 | `MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_UP_RIGHT` | `Route104_MrBrineysHouse_EventScript_Briney` | `FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY` |
| `LOCALID_BRINEYS_HOUSE_PEEKO` | `OBJ_EVENT_GFX_WINGULL` | 6,3 | `MOVEMENT_TYPE_FACE_DOWN` | `Route104_MrBrineysHouse_EventScript_Peeko` | `FLAG_HIDE_BRINEYS_HOUSE_PEEKO` |

## Warps (2)
- #0 (5,8) → `MAP_ROUTE104` warp #0
- #1 (6,8) → `MAP_ROUTE104` warp #0

## Referenced flags (10)
- `FLAG_DELIVERED_DEVON_GOODS`
- `FLAG_DELIVERED_STEVEN_LETTER`
- `FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY`
- `FLAG_HIDE_BRINEYS_HOUSE_PEEKO`
- `FLAG_HIDE_ROUTE_104_MR_BRINEY`
- `FLAG_HIDE_ROUTE_104_RIVAL`
- `FLAG_HIDE_RUSTBORO_CITY_RIVAL`
- `FLAG_LANDMARK_MR_BRINEY_HOUSE`
- `FLAG_MR_BRINEY_SAILING_INTRO`
- `FLAG_RECEIVED_POKENAV`

## Referenced variables (5)
- `VAR_BOARD_BRINEY_BOAT_STATE`
- `VAR_BRINEY_HOUSE_STATE`
- `VAR_RESULT`
- `VAR_ROUTE104_STATE`
- `VAR_RUSTBORO_CITY_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `EventScript_BackupMrBrineyLocation`

## Scripts (13)
### Route104_MrBrineysHouse_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route104_MrBrineysHouse_OnTransition
```
### Route104_MrBrineysHouse_OnTransition
```
setflag FLAG_LANDMARK_MR_BRINEY_HOUSE
call_if_eq VAR_BRINEY_HOUSE_STATE, 1, Route104_MrBrineysHouse_EventScript_SetBrineyPeekoPos
call_if_set FLAG_RECEIVED_POKENAV, Route104_MrBrineysHouse_EventScript_HideRustboroRival
end
```
### Route104_MrBrineysHouse_EventScript_HideRustboroRival
```
setflag FLAG_HIDE_RUSTBORO_CITY_RIVAL
return
```
### Route104_MrBrineysHouse_EventScript_SetBrineyPeekoPos
```
setobjectxyperm LOCALID_BRINEYS_HOUSE_BRINEY, 9, 3
setobjectmovementtype LOCALID_BRINEYS_HOUSE_BRINEY, MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_UP_RIGHT
setobjectxyperm LOCALID_BRINEYS_HOUSE_PEEKO, 9, 6
setobjectmovementtype LOCALID_BRINEYS_HOUSE_PEEKO, MOVEMENT_TYPE_WALK_SEQUENCE_LEFT_UP_RIGHT_DOWN
return
```
### Route104_MrBrineysHouse_EventScript_Briney
```
lock
faceplayer
call_if_unset FLAG_MR_BRINEY_SAILING_INTRO, Route104_MrBrineysHouse_EventScript_SailingIntro
goto_if_unset FLAG_DELIVERED_STEVEN_LETTER, Route104_MrBrineysHouse_EventScript_SailBothDeliveries
goto_if_unset FLAG_DELIVERED_DEVON_GOODS, Route104_MrBrineysHouse_EventScript_SailDeliverPackage
goto Route104_MrBrineysHouse_EventScript_WhereAreWeBound
end
```
### Route104_MrBrineysHouse_EventScript_SailingIntro
```
setflag FLAG_MR_BRINEY_SAILING_INTRO
msgbox Route104_MrBrineysHouse_Text_WaitUpPeeko, MSGBOX_DEFAULT
msgbox Route104_MrBrineysHouse_Text_ItsYouLetsSailToDewford, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route104_MrBrineysHouse_EventScript_DeclineDeliverySailing
goto Route104_MrBrineysHouse_EventScript_SailToDewford
end
```
### Route104_MrBrineysHouse_EventScript_WhereAreWeBound
```
message Route104_MrBrineysHouse_Text_WhereAreWeBound
waitmessage
multichoicedefault 20, 8, MULTI_BRINEY_OFF_DEWFORD, 1, FALSE
switch VAR_RESULT
case 0, Route104_MrBrineysHouse_EventScript_SailToDewford
case 1, Route104_MrBrineysHouse_EventScript_DeclineSailing
case MULTI_B_PRESSED, Route104_MrBrineysHouse_EventScript_DeclineSailing
end
```
### Route104_MrBrineysHouse_EventScript_SailBothDeliveries
```
msgbox Route104_MrBrineysHouse_Text_NeedToMakeDeliveriesSailToDewford, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route104_MrBrineysHouse_EventScript_DeclineDeliverySailing
goto Route104_MrBrineysHouse_EventScript_SailToDewford
end
```
### Route104_MrBrineysHouse_EventScript_SailDeliverPackage
```
msgbox Route104_MrBrineysHouse_Text_NeedToDeliverPackageSailToDewford, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route104_MrBrineysHouse_EventScript_DeclineDeliverySailing
goto Route104_MrBrineysHouse_EventScript_SailToDewford
end
```
### Route104_MrBrineysHouse_EventScript_DeclineDeliverySailing
```
msgbox Route104_MrBrineysHouse_Text_DeclineDeliverySail, MSGBOX_DEFAULT
release
end
```
### Route104_MrBrineysHouse_EventScript_DeclineSailing
```
msgbox Route104_MrBrineysHouse_Text_TellMeWheneverYouWantToSail, MSGBOX_DEFAULT
release
end
```
### Route104_MrBrineysHouse_EventScript_SailToDewford
```
msgbox Route104_MrBrineysHouse_Text_SetSailForDewford, MSGBOX_DEFAULT
call EventScript_BackupMrBrineyLocation
setvar VAR_BOARD_BRINEY_BOAT_STATE, 1
clearflag FLAG_HIDE_ROUTE_104_MR_BRINEY
setflag FLAG_HIDE_BRINEYS_HOUSE_MR_BRINEY
setflag FLAG_HIDE_BRINEYS_HOUSE_PEEKO
setvar VAR_RUSTBORO_CITY_STATE, 8
setvar VAR_ROUTE104_STATE, 2
setflag FLAG_HIDE_RUSTBORO_CITY_RIVAL
setflag FLAG_HIDE_ROUTE_104_RIVAL
warp MAP_ROUTE104, 13, 51
waitstate
releaseall
end
```
### Route104_MrBrineysHouse_EventScript_Peeko
```
lock
faceplayer
waitse
playmoncry SPECIES_WINGULL, CRY_MODE_NORMAL
msgbox Route104_MrBrineysHouse_Text_Peeko, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (9)
### Route104_MrBrineysHouse_Text_WaitUpPeeko
```
MR. BRINEY: Hold on, lass!\nWait up, PEEKO!$
```
### Route104_MrBrineysHouse_Text_ItsYouLetsSailToDewford
```
Hm? You're {PLAYER}{KUN}!\nYou saved my darling PEEKO!\lWe owe so much to you!\pWhat's that?\nYou want to sail with me?\pHmhm…\pYou have a LETTER bound for DEWFORD\nand a package for SLATEPORT, then?\pQuite the busy life you must lead!\pBut, certainly, what you're asking is\nno problem at all.\pYou've come to the right man!\nWe'll set sail for DEWFORD.$
```
### Route104_MrBrineysHouse_Text_SetSailForDewford
```
MR. BRINEY: DEWFORD it is, then!\pAnchors aweigh!\nPEEKO, we're setting sail, my darling!$
```
### Route104_MrBrineysHouse_Text_DeclineDeliverySail
```
MR. BRINEY: Is that so?\nYour deliveries can wait?\pYou just go on and tell me whenever\nyou want to set sail!$
```
### Route104_MrBrineysHouse_Text_NeedToMakeDeliveriesSailToDewford
```
MR. BRINEY: Ahoy!\nI know exactly what you want to say!\pYou're to deliver a LETTER to DEWFORD\nand a package to SLATEPORT.\pWhat you need me to do is no problem\nat all--I'm the man for the job!\pFirst, we'll set sail for DEWFORD.$
```
### Route104_MrBrineysHouse_Text_NeedToDeliverPackageSailToDewford
```
MR. BRINEY: Ahoy!\nI know exactly what you want to say!\pYou're to deliver a package to\nCAPT. STERN in SLATEPORT.\pWhat you need me to do is no problem\nat all--I'm the man for the job!\pFirst, we'll set sail for DEWFORD.$
```
### Route104_MrBrineysHouse_Text_WhereAreWeBound
```
MR. BRINEY: Ahoy!\nFor you, I'll go out to sea anytime!\pNow, my friend, where are we bound?$
```
### Route104_MrBrineysHouse_Text_TellMeWheneverYouWantToSail
```
MR. BRINEY: Is that so?\nWell, PEEKO owes her life to you.\pYou just go on and tell me whenever\nyou want to set sail!$
```
### Route104_MrBrineysHouse_Text_Peeko
```
PEEKO: Pii piihyoro!$
```

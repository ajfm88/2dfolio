# SlateportCity_SternsShipyard_1F

## Metadata
- **id**: `MAP_SLATEPORT_CITY_STERNS_SHIPYARD_1F`
- **layout**: `LAYOUT_SLATEPORT_CITY_STERNS_SHIPYARD_1F`
- **music**: `MUS_SLATEPORT`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_DOCK` | `OBJ_EVENT_GFX_MAN_1` | 5,5 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_SternsShipyard_1F_EventScript_Dock` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 10,7 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_SternsShipyard_1F_EventScript_Scientist1` | `0` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 18,8 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `SlateportCity_SternsShipyard_1F_EventScript_Scientist2` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 12,11 | `MOVEMENT_TYPE_WANDER_AROUND` | `SlateportCity_SternsShipyard_1F_EventScript_Briney` | `FLAG_HIDE_SLATEPORT_CITY_STERNS_SHIPYARD_MR_BRINEY` |

## Warps (3)
- #0 (2,14) → `MAP_SLATEPORT_CITY` warp #2
- #1 (3,14) → `MAP_SLATEPORT_CITY` warp #2
- #2 (3,1) → `MAP_SLATEPORT_CITY_STERNS_SHIPYARD_2F` warp #0

## Referenced flags (5)
- `FLAG_BADGE07_GET`
- `FLAG_DELIVERED_DEVON_GOODS`
- `FLAG_DOCK_REJECTED_DEVON_GOODS`
- `FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA`
- `FLAG_SYS_GAME_CLEAR`

## Scripts (8)
### SlateportCity_SternsShipyard_1F_EventScript_Dock
```
lockall
goto_if_set FLAG_SYS_GAME_CLEAR, SlateportCity_SternsShipyard_1F_EventScript_FerryReady
goto_if_set FLAG_BADGE07_GET, SlateportCity_SternsShipyard_1F_EventScript_BrineyJoined
goto_if_set FLAG_DELIVERED_DEVON_GOODS, SlateportCity_SternsShipyard_1F_EventScript_NeedVeteran
goto_if_set FLAG_DOCK_REJECTED_DEVON_GOODS, SlateportCity_SternsShipyard_1F_EventScript_GoFindStern
msgbox SlateportCity_SternsShipyard_1F_Text_CantMakeHeadsOrTails, MSGBOX_DEFAULT
applymovement LOCALID_DOCK, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_SternsShipyard_1F_Text_MeetDockDeliverToStern, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DOCK, Common_Movement_FaceOriginalDirection
waitmovement 0
setflag FLAG_DOCK_REJECTED_DEVON_GOODS
setflag FLAG_HIDE_SLATEPORT_CITY_TEAM_AQUA
releaseall
end
```
### SlateportCity_SternsShipyard_1F_EventScript_FerryReady
```
applymovement LOCALID_DOCK, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_SternsShipyard_1F_Text_FerryIsReady, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_SternsShipyard_1F_EventScript_BrineyJoined
```
applymovement LOCALID_DOCK, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_SternsShipyard_1F_Text_BrineyJoinedUs, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_SternsShipyard_1F_EventScript_GoFindStern
```
applymovement LOCALID_DOCK, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_SternsShipyard_1F_Text_CouldYouFindStern, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DOCK, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### SlateportCity_SternsShipyard_1F_EventScript_NeedVeteran
```
applymovement LOCALID_DOCK, Common_Movement_FacePlayer
waitmovement 0
msgbox SlateportCity_SternsShipyard_1F_Text_CouldUseAdviceFromVeteran, MSGBOX_DEFAULT
releaseall
end
```
### SlateportCity_SternsShipyard_1F_EventScript_Scientist1
```
msgbox SlateportCity_SternsShipyard_1F_Text_SeaIsLikeLivingThing, MSGBOX_NPC
end
```
### SlateportCity_SternsShipyard_1F_EventScript_Scientist2
```
msgbox SlateportCity_SternsShipyard_1F_Text_GetSeasickEasily, MSGBOX_NPC
end
```
### SlateportCity_SternsShipyard_1F_EventScript_Briney
```
msgbox SlateportCity_SternsShipyard_1F_Text_DecidedToHelpDock, MSGBOX_NPC
end
```

## Texts (9)
### SlateportCity_SternsShipyard_1F_Text_CantMakeHeadsOrTails
```
Umm… If this goes here, and that\ngoes over there…\pThen where does this thing go?\nAnd what about that doohickey?\pAaargh! I can't make heads or tails\nof this!$
```
### SlateportCity_SternsShipyard_1F_Text_MeetDockDeliverToStern
```
Hm?\nHi, I'm DOCK.\pCAPT. STERN commissioned me to\ndesign a ferry.\pOh! That there…\nAre they DEVON GOODS?\pBut, hmm…\nThis won't do…\pCAPT. STERN went off somewhere.\nHe said he had some work to do.\pCould I get you to go find CAPT.\nSTERN and deliver that to him?$
```
### SlateportCity_SternsShipyard_1F_Text_CouldYouFindStern
```
DOCK: Where could CAPT. STERN have\ngone off to?\pCould you go find CAPT. STERN and\ndeliver that parcel to him?$
```
### SlateportCity_SternsShipyard_1F_Text_CouldUseAdviceFromVeteran
```
DOCK: Shipbuilding is an art.\pA lot of things can't be figured out\njust by calculating.\pI really could use advice from a veteran\nwho knows the seas…$
```
### SlateportCity_SternsShipyard_1F_Text_BrineyJoinedUs
```
DOCK: Hi! MR. BRINEY's joined us to\nlend us his help.\pThanks to the veteran sailor, the\nferry is steadily coming together.$
```
### SlateportCity_SternsShipyard_1F_Text_FerryIsReady
```
DOCK: The ferry is finally ready!\pThe new S.S. TIDAL is truly a marvel\nof technology!\pBut, I get the feeling that we can\nmake something even better.\pYou know, there's never an end to\ntechnology's march.$
```
### SlateportCity_SternsShipyard_1F_Text_DecidedToHelpDock
```
MR. BRINEY: Ah, {PLAYER}{KUN}!\nIt's been too long!\pAye, since I met you, this old sea dog's\nbeen feeling frisky!\pSo I've decided to help DOCK make\na ferry.\pAye, after all, a ferry would be able\nto carry a lot of people.\pBut, you know, that DOCK is really\nsomething special.\pWith his knack for technology and\nmy experience, I'm sure that we can\lbuild one great ship, aye!$
```
### SlateportCity_SternsShipyard_1F_Text_SeaIsLikeLivingThing
```
The seasons, the weather, where\nthe moon sits in the sky…\pThese and other conditions make\nthe sea change its expression.\pThat's right!\nThe sea is like a living thing!$
```
### SlateportCity_SternsShipyard_1F_Text_GetSeasickEasily
```
I get seasick real easily.\nSo I get to help out here instead.$
```

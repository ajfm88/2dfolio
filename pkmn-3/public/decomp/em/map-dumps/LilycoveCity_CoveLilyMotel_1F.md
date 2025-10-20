# LilycoveCity_CoveLilyMotel_1F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_COVE_LILY_MOTEL_1F`
- **layout**: `LAYOUT_LILYCOVE_CITY_COVE_LILY_MOTEL_1F`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MOTEL_OWNER` | `OBJ_EVENT_GFX_MAN_1` | 10,3 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_CoveLilyMotel_1F_EventScript_MotelOwner` | `0` |

## Warps (3)
- #0 (5,8) → `MAP_LILYCOVE_CITY` warp #1
- #1 (6,8) → `MAP_LILYCOVE_CITY` warp #1
- #2 (2,1) → `MAP_LILYCOVE_CITY_COVE_LILY_MOTEL_2F` warp #0

## Coord events / triggers (1)
- (10,2) → `LilycoveCity_CoveLilyMotel_1F_EventScript_BlockingTV` (if `VAR_TEMP_1` == `0`)

## Referenced flags (2)
- `FLAG_BADGE07_GET`
- `FLAG_SYS_GAME_CLEAR`

## Scripts (7)
### LilycoveCity_CoveLilyMotel_1F_EventScript_MotelOwner
```
lockall
goto_if_set FLAG_SYS_GAME_CLEAR, LilycoveCity_CoveLilyMotel_1F_EventScript_GameClear
goto_if_set FLAG_BADGE07_GET, LilycoveCity_CoveLilyMotel_1F_EventScript_AquaHideoutBusted
msgbox LilycoveCity_CoveLilyMotel_1F_Text_GuestsDoubledByMascot, MSGBOX_DEFAULT
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_CoveLilyMotel_1F_Text_NoGuestsWithTeamAqua, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### LilycoveCity_CoveLilyMotel_1F_EventScript_AquaHideoutBusted
```
msgbox LilycoveCity_CoveLilyMotel_1F_Text_MonFoundLostItem, MSGBOX_DEFAULT
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_CoveLilyMotel_1F_Text_HeardAquaHideoutBusted, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### LilycoveCity_CoveLilyMotel_1F_EventScript_GameClear
```
msgbox LilycoveCity_CoveLilyMotel_1F_Text_HouseSittingMonCaughtBurglar, MSGBOX_DEFAULT
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_CoveLilyMotel_1F_Text_BetterGetWorkingOnGuestsDinner, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MOTEL_OWNER, Common_Movement_FaceOriginalDirection
waitmovement 0
releaseall
end
```
### LilycoveCity_CoveLilyMotel_1F_EventScript_BlockingTV
```
lockall
playse SE_PIN
applymovement LOCALID_MOTEL_OWNER, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MOTEL_OWNER, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox LilycoveCity_CoveLilyMotel_1F_Text_CantSeeTheTV, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, LilycoveCity_CoveLilyMotel_1F_Movement_PlayerPushFromTV
applymovement LOCALID_MOTEL_OWNER, LilycoveCity_CoveLilyMotel_1F_Movement_OwnerPushPlayer
waitmovement 0
applymovement LOCALID_MOTEL_OWNER, LilycoveCity_CoveLilyMotel_1F_Movement_OwnerReturn
waitmovement 0
release
end
```
### LilycoveCity_CoveLilyMotel_1F_Movement_PlayerPushFromTV
```
face_right
lock_facing_direction
walk_left
unlock_facing_direction
step_end
```
### LilycoveCity_CoveLilyMotel_1F_Movement_OwnerPushPlayer
```
walk_up
step_end
```
### LilycoveCity_CoveLilyMotel_1F_Movement_OwnerReturn
```
face_down
walk_down
face_up
step_end
```

## Texts (7)
### LilycoveCity_CoveLilyMotel_1F_Text_GuestsDoubledByMascot
```
Hm, so they doubled the guests by\nusing POKéMON as attractions?\pHm, well, maybe I should make a cute\nPOKéMON our inn's mascot.\pI wonder if that will attract more\nguests to stay with us?$
```
### LilycoveCity_CoveLilyMotel_1F_Text_NoGuestsWithTeamAqua
```
Oh, sorry, sorry!\nI was too involved in watching TV!\pSince that TEAM AQUA came to town,\nthe tourists have been staying away.$
```
### LilycoveCity_CoveLilyMotel_1F_Text_CantSeeTheTV
```
Hey, down in front!\nI can't see the TV!$
```
### LilycoveCity_CoveLilyMotel_1F_Text_MonFoundLostItem
```
Amazing! You're telling me a POKéMON\nfound someone's lost item?\pThat's something. If we had some smart\nPOKéMON like that…\pWe could recover anything that our\nguests mislaid…$
```
### LilycoveCity_CoveLilyMotel_1F_Text_HeardAquaHideoutBusted
```
Oh, sorry, sorry!\nI was too involved in watching TV!\pI heard that someone busted\nthe TEAM AQUA HIDEOUT.\pThanks to that, we just booked\na reservation from a big group.\pIt was a company called… Uh…\nGAME something…$
```
### LilycoveCity_CoveLilyMotel_1F_Text_HouseSittingMonCaughtBurglar
```
Amazing! A house-sitting POKéMON\ncaught a burglar?\pThat's something. If we had a tough\nPOKéMON as a security guard…\pWe would be able to provide our guests\nwith greater safety.$
```
### LilycoveCity_CoveLilyMotel_1F_Text_BetterGetWorkingOnGuestsDinner
```
Oh, sorry, sorry!\nI was too involved in watching TV.\pOh, yes. A big group of guests arrived\na little while ago.\pThey booked in as GAME FREAK,\nso I guess they must make games.\pUh-oh, I'd better get working on\ntheir dinner!$
```

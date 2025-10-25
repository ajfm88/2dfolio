# SootopolisCity_House6

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_HOUSE6`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_HOUSE3`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 4,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `SootopolisCity_House6_EventScript_Woman` | `0` |

## Warps (2)
- #0 (3,6) → `MAP_SOOTOPOLIS_CITY` warp #9
- #1 (4,6) → `MAP_SOOTOPOLIS_CITY` warp #9

## Referenced flags (1)
- `FLAG_RECEIVED_WAILMER_DOLL`

## Referenced variables (2)
- `VAR_2`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_NoRoomLeftForAnother`

## Scripts (4)
### SootopolisCity_House6_EventScript_Woman
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_WAILMER_DOLL, SootopolisCity_House6_EventScript_ReceivedWailmerDoll
msgbox SootopolisCity_House6_Text_FirstGuestInWhileTakeDoll, MSGBOX_YESNO
call_if_eq VAR_RESULT, NO, SootopolisCity_House6_EventScript_DeclineWailmerDoll
msgbox SootopolisCity_House6_Text_TakeGoodCareOfIt, MSGBOX_DEFAULT
givedecoration DECOR_WAILMER_DOLL
goto_if_eq VAR_RESULT, FALSE, SootopolisCity_House6_EventScript_NoRoomForWailmerDoll
setflag FLAG_RECEIVED_WAILMER_DOLL
release
end
```
### SootopolisCity_House6_EventScript_DeclineWailmerDoll
```
msgbox SootopolisCity_House6_Text_DontWantThisDoll, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_House6_EventScript_ReceivedWailmerDoll
```
msgbox SootopolisCity_House6_Text_LovePlushDolls, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_House6_EventScript_NoRoomForWailmerDoll
```
bufferdecorationname STR_VAR_2, DECOR_WAILMER_DOLL
msgbox gText_NoRoomLeftForAnother, MSGBOX_DEFAULT
msgbox SootopolisCity_House6_Text_IllHoldItForYou, MSGBOX_DEFAULT
release
end
```

## Texts (5)
### SootopolisCity_House6_Text_FirstGuestInWhileTakeDoll
```
Hello! You're our first guest in\na good while.\pYou've brightened up my day, so I'll\ngive you a big WAILMER DOLL.$
```
### SootopolisCity_House6_Text_TakeGoodCareOfIt
```
Take good care of it!$
```
### SootopolisCity_House6_Text_IllHoldItForYou
```
Oh, you want it, but not right now?\nOkay, then I'll hold it for you.$
```
### SootopolisCity_House6_Text_DontWantThisDoll
```
Are you sure?\nYou don't want this DOLL?$
```
### SootopolisCity_House6_Text_LovePlushDolls
```
I love plush DOLLS!$
```

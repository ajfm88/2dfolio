# BattleFrontier_Lounge4

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE4`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE2`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 4,4 | `MOVEMENT_TYPE_FACE_UP` | `BattleFrontier_Lounge4_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_COOK` | 6,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge4_EventScript_Cook` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 0,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge4_EventScript_Man` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #6

## Scripts (3)
### BattleFrontier_Lounge4_EventScript_Woman
```
msgbox BattleFrontier_Lounge4_Text_WonderIfInterviewsAiring, MSGBOX_NPC
end
```
### BattleFrontier_Lounge4_EventScript_Cook
```
msgbox BattleFrontier_Lounge4_Text_IfIOpenedRestaurantHere, MSGBOX_NPC
end
```
### BattleFrontier_Lounge4_EventScript_Man
```
msgbox BattleFrontier_Lounge4_Text_NeedBreatherAfterBattles, MSGBOX_NPC
end
```

## Texts (3)
### BattleFrontier_Lounge4_Text_WonderIfInterviewsAiring
```
I wonder if they'll be airing interviews\nwith tough TRAINERS today?$
```
### BattleFrontier_Lounge4_Text_IfIOpenedRestaurantHere
```
If I opened a restaurant here,\nit'd make money for sure.$
```
### BattleFrontier_Lounge4_Text_NeedBreatherAfterBattles
```
Whew…\pI need to take a breather after\nsome intense battles…\pBut even now, I never take a break\nfrom plotting strategy and combos.$
```

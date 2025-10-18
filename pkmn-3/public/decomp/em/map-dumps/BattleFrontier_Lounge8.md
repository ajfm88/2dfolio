# BattleFrontier_Lounge8

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE8`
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
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 4,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge8_EventScript_NinjaBoy` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 8,7 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge8_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 8,4 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge8_EventScript_Woman` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #10

## Scripts (3)
### BattleFrontier_Lounge8_EventScript_Man
```
msgbox BattleFrontier_Lounge8_Text_WhatATrainerNeeds, MSGBOX_NPC
end
```
### BattleFrontier_Lounge8_EventScript_Woman
```
msgbox BattleFrontier_Lounge8_Text_KnowAboutFrontierBrains, MSGBOX_NPC
end
```
### BattleFrontier_Lounge8_EventScript_NinjaBoy
```
msgbox BattleFrontier_Lounge8_Text_ToldMeIHaveTalentForBattling, MSGBOX_NPC
end
```

## Texts (3)
### BattleFrontier_Lounge8_Text_WhatATrainerNeeds
```
What a TRAINER needs…\pKnowledge…\nStrategy…\lLuck…\lGuts…\lSpirit…\lBravery…\lAnd ability…\pWell, I'm all set in every way!\nI'll be unstoppable at every building!\pHuh? POKéMON?\nWhat's that?$
```
### BattleFrontier_Lounge8_Text_KnowAboutFrontierBrains
```
Do you know about the FRONTIER\nBRAINS?\pThat's what SCOTT calls the seven\nspecial TRAINERS that run the seven\lfacilities in the BATTLE FRONTIER.$
```
### BattleFrontier_Lounge8_Text_ToldMeIHaveTalentForBattling
```
At the BATTLE TOWER, an older girl\ntold me that I have a lot of talent\lfor battling!\pI like POKéMON CONTESTS more!\pBut I'm no good at CONTESTS!\pI guess having talent and liking\nsomething aren't the same.$
```

# AbandonedShip_Rooms2_1F

## Metadata
- **id**: `MAP_ABANDONED_SHIP_ROOMS2_1F`
- **layout**: `LAYOUT_ABANDONED_SHIP_ROOMS2_1F`
- **music**: `MUS_ABANDONED_SHIP`
- **region_map_section**: `MAPSEC_ABANDONED_SHIP`
- **weather**: `WEATHER_SHADE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_4` | 7,13 | `MOVEMENT_TYPE_FACE_DOWN` | `AbandonedShip_Rooms2_1F_EventScript_Dan` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 6,13 | `MOVEMENT_TYPE_FACE_DOWN` | `AbandonedShip_Rooms2_1F_EventScript_Kira` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 4,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `AbandonedShip_Rooms2_1F_EventScript_ItemRevive` | `FLAG_ITEM_ABANDONED_SHIP_ROOMS_2_1F_REVIVE` |
| `` | `OBJ_EVENT_GFX_HIKER` | 3,2 | `MOVEMENT_TYPE_FACE_RIGHT` | `AbandonedShip_Rooms2_1F_EventScript_Garrison` | `0` |
| `` | `OBJ_EVENT_GFX_TUBER_F` | 7,2 | `MOVEMENT_TYPE_FACE_LEFT` | `AbandonedShip_Rooms2_1F_EventScript_Jani` | `0` |

## Warps (3)
- #0 (4,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #8
- #1 (5,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #8
- #2 (4,1) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #11

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (8)
### AbandonedShip_Rooms2_1F_EventScript_Dan
```
trainerbattle_double TRAINER_KIRA_AND_DAN_1, AbandonedShip_Rooms2_1F_Text_DanIntro, AbandonedShip_Rooms2_1F_Text_DanDefeat, AbandonedShip_Rooms2_1F_Text_DanNotEnoughMons, AbandonedShip_Rooms2_1F_EventScript_RegisterDan
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, AbandonedShip_Rooms2_1F_EventScript_DanRematch
msgbox AbandonedShip_Rooms2_1F_Text_DanPostBattle, MSGBOX_DEFAULT
release
end
```
### AbandonedShip_Rooms2_1F_EventScript_RegisterDan
```
msgbox AbandonedShip_Rooms2_1F_Text_KiraRegister, MSGBOX_DEFAULT  @ Kira speaks for both when registering KiraAndDan
register_matchcall TRAINER_KIRA_AND_DAN_1
release
end
```
### AbandonedShip_Rooms2_1F_EventScript_DanRematch
```
trainerbattle_rematch_double TRAINER_KIRA_AND_DAN_1, AbandonedShip_Rooms2_1F_Text_DanRematchIntro, AbandonedShip_Rooms2_1F_Text_DanRematchDefeat, AbandonedShip_Rooms2_1F_Text_DanRematchNotEnoughMons
msgbox AbandonedShip_Rooms2_1F_Text_DanPostRematch, MSGBOX_AUTOCLOSE
end
```
### AbandonedShip_Rooms2_1F_EventScript_Kira
```
trainerbattle_double TRAINER_KIRA_AND_DAN_1, AbandonedShip_Rooms2_1F_Text_KiraIntro, AbandonedShip_Rooms2_1F_Text_KiraDefeat, AbandonedShip_Rooms2_1F_Text_KiraNotEnoughMons, AbandonedShip_Rooms2_1F_EventScript_RegisterKira
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, AbandonedShip_Rooms2_1F_EventScript_KiraRematch
msgbox AbandonedShip_Rooms2_1F_Text_KiraPostBattle, MSGBOX_DEFAULT
release
end
```
### AbandonedShip_Rooms2_1F_EventScript_RegisterKira
```
msgbox AbandonedShip_Rooms2_1F_Text_KiraRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_KIRA_AND_DAN_1
release
end
```
### AbandonedShip_Rooms2_1F_EventScript_KiraRematch
```
trainerbattle_rematch_double TRAINER_KIRA_AND_DAN_1, AbandonedShip_Rooms2_1F_Text_KiraRematchIntro, AbandonedShip_Rooms2_1F_Text_KiraRematchDefeat, AbandonedShip_Rooms2_1F_Text_KiraRematchNotEnoughMons
msgbox AbandonedShip_Rooms2_1F_Text_KiraPostRematch, MSGBOX_AUTOCLOSE
end
```
### AbandonedShip_Rooms2_1F_EventScript_Jani
```
trainerbattle_single TRAINER_JANI, AbandonedShip_Rooms2_1F_Text_JaniIntro, AbandonedShip_Rooms2_1F_Text_JaniDefeat
msgbox AbandonedShip_Rooms2_1F_Text_JaniPostBattle, MSGBOX_AUTOCLOSE
end
```
### AbandonedShip_Rooms2_1F_EventScript_Garrison
```
trainerbattle_single TRAINER_GARRISON, AbandonedShip_Rooms2_1F_Text_GarrisonIntro, AbandonedShip_Rooms2_1F_Text_GarrisonDefeat
msgbox AbandonedShip_Rooms2_1F_Text_GarrisonPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (23)
### AbandonedShip_Rooms2_1F_Text_DanIntro
```
DAN: While searching for treasures,\nwe discovered a TRAINER!$
```
### AbandonedShip_Rooms2_1F_Text_DanDefeat
```
DAN: We couldn't win even though\nwe worked together…$
```
### AbandonedShip_Rooms2_1F_Text_DanPostBattle
```
DAN: We can't find any treasures…\nI wonder if someone got them already?$
```
### AbandonedShip_Rooms2_1F_Text_DanNotEnoughMons
```
DAN: You don't even have two POKéMON.\nYou can't expect to beat us like that.$
```
### AbandonedShip_Rooms2_1F_Text_KiraIntro
```
KIRA: Oh?\nWe were searching for treasures.\lBut we discovered a TRAINER instead!$
```
### AbandonedShip_Rooms2_1F_Text_KiraDefeat
```
KIRA: Ooh, so strong!$
```
### AbandonedShip_Rooms2_1F_Text_KiraPostBattle
```
KIRA: Where could the treasures be?\pI've already decided what I'm buying\nwhen we find the treasures!$
```
### AbandonedShip_Rooms2_1F_Text_KiraNotEnoughMons
```
KIRA: Oh, you don't have two POKéMON?\nWe'll have to battle some other time!$
```
### AbandonedShip_Rooms2_1F_Text_KiraRegister
```
KIRA: Oh, you make me so angry!\nI'm going to register you for that!$
```
### AbandonedShip_Rooms2_1F_Text_DanRematchIntro
```
DAN: We've been searching for\ntreasures all this time.\pOur POKéMON have grown stronger, too.\nLet us show you, okay?$
```
### AbandonedShip_Rooms2_1F_Text_DanRematchDefeat
```
DAN: You're strong, as usual!$
```
### AbandonedShip_Rooms2_1F_Text_DanPostRematch
```
DAN: We can't find any treasures,\nwe lose at POKéMON…\pI want to go home… But if I say that,\nshe gets all angry with me…$
```
### AbandonedShip_Rooms2_1F_Text_DanRematchNotEnoughMons
```
DAN: You don't even have two POKéMON.\nYou can't expect to beat us like that.$
```
### AbandonedShip_Rooms2_1F_Text_KiraRematchIntro
```
KIRA: Oh? We meet again!\pJust like us, you still haven't given up\nsearching for treasures, have you?\pWant to make it so the loser has\nto give up searching?$
```
### AbandonedShip_Rooms2_1F_Text_KiraRematchDefeat
```
KIRA: Oh, we lost again…$
```
### AbandonedShip_Rooms2_1F_Text_KiraPostRematch
```
KIRA: We're not leaving until we raise\nour POKéMON some more and we find\lthe treasures here!$
```
### AbandonedShip_Rooms2_1F_Text_KiraRematchNotEnoughMons
```
KIRA: Oh, you don't have two POKéMON?\nWe'll have to battle some other time!$
```
### AbandonedShip_Rooms2_1F_Text_JaniIntro
```
I'm not good at swimming,\nbut I am good at battles!$
```
### AbandonedShip_Rooms2_1F_Text_JaniDefeat
```
Oops.\nThat didn't go very well.$
```
### AbandonedShip_Rooms2_1F_Text_JaniPostBattle
```
Walking around barefoot in this ship\nis kind of gross.$
```
### AbandonedShip_Rooms2_1F_Text_GarrisonIntro
```
Strength and compassion…\nThose are a TRAINER's treasures!$
```
### AbandonedShip_Rooms2_1F_Text_GarrisonDefeat
```
Ah, there is something about you\nthat sparkles.$
```
### AbandonedShip_Rooms2_1F_Text_GarrisonPostBattle
```
In a cabin somewhere on board,\nI saw something sparkle.$
```

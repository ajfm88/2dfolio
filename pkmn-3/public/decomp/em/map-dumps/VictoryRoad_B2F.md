# VictoryRoad_B2F

## Metadata
- **id**: `MAP_VICTORY_ROAD_B2F`
- **layout**: `LAYOUT_VICTORY_ROAD_B2F`
- **music**: `MUS_VICTORY_ROAD`
- **region_map_section**: `MAPSEC_VICTORY_ROAD`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_3` | 15,6 | `MOVEMENT_TYPE_FACE_DOWN` | `VictoryRoad_B2F_EventScript_Vito` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 43,14 | `MOVEMENT_TYPE_FACE_UP` | `VictoryRoad_B2F_EventScript_Owen` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 2,17 | `MOVEMENT_TYPE_FACE_DOWN` | `VictoryRoad_B2F_EventScript_Caroline` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 35,22 | `MOVEMENT_TYPE_FACE_LEFT` | `VictoryRoad_B2F_EventScript_Julie` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 13,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `VictoryRoad_B2F_EventScript_ItemFullHeal` | `FLAG_ITEM_VICTORY_ROAD_B2F_FULL_HEAL` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 25,18 | `MOVEMENT_TYPE_FACE_DOWN` | `VictoryRoad_B2F_EventScript_Dianne` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 25,21 | `MOVEMENT_TYPE_FACE_UP` | `VictoryRoad_B2F_EventScript_Felix` | `0` |

## Warps (4)
- #0 (30,25) → `MAP_VICTORY_ROAD_B1F` warp #0
- #1 (43,2) → `MAP_VICTORY_ROAD_B1F` warp #3
- #2 (19,12) → `MAP_VICTORY_ROAD_B1F` warp #1
- #3 (5,26) → `MAP_VICTORY_ROAD_B1F` warp #6

## BG events / signs (2)
- (28,5) [hidden_item] → ``
- (37,1) [hidden_item] → ``

## Scripts (6)
### VictoryRoad_B2F_EventScript_Vito
```
trainerbattle_single TRAINER_VITO, VictoryRoad_B2F_Text_VitoIntro, VictoryRoad_B2F_Text_VitoDefeat
msgbox VictoryRoad_B2F_Text_VitoPostBattle, MSGBOX_AUTOCLOSE
end
```
### VictoryRoad_B2F_EventScript_Owen
```
trainerbattle_single TRAINER_OWEN, VictoryRoad_B2F_Text_OwenIntro, VictoryRoad_B2F_Text_OwenDefeat
msgbox VictoryRoad_B2F_Text_OwenPostBattle, MSGBOX_AUTOCLOSE
end
```
### VictoryRoad_B2F_EventScript_Caroline
```
trainerbattle_single TRAINER_CAROLINE, VictoryRoad_B2F_Text_CarolineIntro, VictoryRoad_B2F_Text_CarolineDefeat
msgbox VictoryRoad_B2F_Text_CarolinePostBattle, MSGBOX_AUTOCLOSE
end
```
### VictoryRoad_B2F_EventScript_Julie
```
trainerbattle_single TRAINER_JULIE, VictoryRoad_B2F_Text_JulieIntro, VictoryRoad_B2F_Text_JulieDefeat
msgbox VictoryRoad_B2F_Text_JuliePostBattle, MSGBOX_AUTOCLOSE
end
```
### VictoryRoad_B2F_EventScript_Felix
```
trainerbattle_single TRAINER_FELIX, VictoryRoad_B2F_Text_FelixIntro, VictoryRoad_B2F_Text_FelixDefeat
msgbox VictoryRoad_B2F_Text_FelixPostBattle, MSGBOX_AUTOCLOSE
end
```
### VictoryRoad_B2F_EventScript_Dianne
```
trainerbattle_single TRAINER_DIANNE, VictoryRoad_B2F_Text_DianneIntro, VictoryRoad_B2F_Text_DianneDefeat
msgbox VictoryRoad_B2F_Text_DiannePostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (18)
### VictoryRoad_B2F_Text_VitoIntro
```
I trained together with my whole family,\nevery one of us!\lI'm not losing to anyone!$
```
### VictoryRoad_B2F_Text_VitoDefeat
```
Better than my family?!\nIs that possible?!$
```
### VictoryRoad_B2F_Text_VitoPostBattle
```
I was better than everyone in my\nfamily. I've never lost before…\pI've lost my confidence…\nMaybe I'll go home…$
```
### VictoryRoad_B2F_Text_OwenIntro
```
I'd heard that there was a tough\nlittle kid around. Do they mean you?$
```
### VictoryRoad_B2F_Text_OwenDefeat
```
The little shrimp is tough!$
```
### VictoryRoad_B2F_Text_OwenPostBattle
```
The rumors I heard, that tough little\nkid is from PETALBURG CITY.$
```
### VictoryRoad_B2F_Text_CarolineIntro
```
You must be getting a little tired.$
```
### VictoryRoad_B2F_Text_CarolineDefeat
```
No signs of tiring at all!$
```
### VictoryRoad_B2F_Text_CarolinePostBattle
```
VICTORY ROAD and the POKéMON LEAGUE\nare long and grueling challenges.\lBeware of fatigue!$
```
### VictoryRoad_B2F_Text_JulieIntro
```
You shouldn't get complacent just\nbecause you have a lot of GYM BADGES.\pThere's always going to be someone\nwho's better than you!$
```
### VictoryRoad_B2F_Text_JulieDefeat
```
You're better than me!$
```
### VictoryRoad_B2F_Text_JuliePostBattle
```
Gaze on your collected BADGES and\nremember the TRAINERS you've faced.$
```
### VictoryRoad_B2F_Text_FelixIntro
```
I've come this far, but the tension's\ngiving me awful stomach pain…$
```
### VictoryRoad_B2F_Text_FelixDefeat
```
Ooh…\nIt hurts…$
```
### VictoryRoad_B2F_Text_FelixPostBattle
```
I can't help getting all tense knowing\nthat I'm nearing the POKéMON LEAGUE.\pIt's all I can do to feign calm.$
```
### VictoryRoad_B2F_Text_DianneIntro
```
The elite among the elite gather in\nthis cave.\pHow are you finding it?$
```
### VictoryRoad_B2F_Text_DianneDefeat
```
Not rattled in the least bit!$
```
### VictoryRoad_B2F_Text_DiannePostBattle
```
You do have guts! I like that!\nKeep it going!$
```

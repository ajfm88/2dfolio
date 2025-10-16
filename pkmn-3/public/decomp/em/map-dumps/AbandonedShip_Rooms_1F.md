# AbandonedShip_Rooms_1F

## Metadata
- **id**: `MAP_ABANDONED_SHIP_ROOMS_1F`
- **layout**: `LAYOUT_ABANDONED_SHIP_ROOMS_1F`
- **music**: `MUS_ABANDONED_SHIP`
- **region_map_section**: `MAPSEC_ABANDONED_SHIP`
- **weather**: `WEATHER_SHADE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 12,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `AbandonedShip_Rooms_1F_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 4,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `AbandonedShip_Rooms_1F_EventScript_ItemHarborMail` | `FLAG_ITEM_ABANDONED_SHIP_ROOMS_1F_HARBOR_MAIL` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 10,11 | `MOVEMENT_TYPE_FACE_DOWN` | `AbandonedShip_Rooms_1F_EventScript_Thalia` | `0` |
| `` | `OBJ_EVENT_GFX_YOUNGSTER` | 10,16 | `MOVEMENT_TYPE_FACE_UP_AND_RIGHT` | `AbandonedShip_Rooms_1F_EventScript_Demetrius` | `0` |

## Warps (6)
- #0 (4,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #4
- #1 (5,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #4
- #2 (4,1) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #6
- #3 (13,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #5
- #4 (13,1) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #7
- #5 (14,16) → `MAP_ABANDONED_SHIP_CORRIDORS_1F` warp #5

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (5)
### AbandonedShip_Rooms_1F_EventScript_Gentleman
```
msgbox AbandonedShip_Rooms_1F_Text_TakingALookAround, MSGBOX_NPC
end
```
### AbandonedShip_Rooms_1F_EventScript_Demetrius
```
trainerbattle_single TRAINER_DEMETRIUS, AbandonedShip_Rooms_1F_Text_DemetriusIntro, AbandonedShip_Rooms_1F_Text_DemetriusDefeat
msgbox AbandonedShip_Rooms_1F_Text_DemetriusPostBattle, MSGBOX_AUTOCLOSE
end
```
### AbandonedShip_Rooms_1F_EventScript_Thalia
```
trainerbattle_single TRAINER_THALIA_1, AbandonedShip_Rooms_1F_Text_ThaliaIntro, AbandonedShip_Rooms_1F_Text_ThaliaDefeat, AbandonedShip_Rooms_1F_EventScript_RegisterThalia
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, AbandonedShip_Rooms_1F_EventScript_ThaliaRematch
msgbox AbandonedShip_Rooms_1F_Text_ThaliaPostBattle, MSGBOX_DEFAULT
release
end
```
### AbandonedShip_Rooms_1F_EventScript_RegisterThalia
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox AbandonedShip_Rooms_1F_Text_ThaliaRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_THALIA_1
release
end
```
### AbandonedShip_Rooms_1F_EventScript_ThaliaRematch
```
trainerbattle_rematch TRAINER_THALIA_1, AbandonedShip_Rooms_1F_Text_ThaliaRematchIntro, AbandonedShip_Rooms_1F_Text_ThaliaRematchDefeat
msgbox AbandonedShip_Rooms_1F_Text_ThaliaPostRematch, MSGBOX_AUTOCLOSE
end
```

## Texts (11)
### AbandonedShip_Rooms_1F_Text_TakingALookAround
```
Ships of this sort are rare, so I'm\ntaking a look around.\pHmhm…\nThere appear to be other cabins…$
```
### AbandonedShip_Rooms_1F_Text_ThaliaIntro
```
What on earth would compel you to\ncome here? You must be curious!$
```
### AbandonedShip_Rooms_1F_Text_ThaliaDefeat
```
Not just curious, but also strong…$
```
### AbandonedShip_Rooms_1F_Text_ThaliaPostBattle
```
The man next door…\pHe says he's just sightseeing,\nbut I don't know about that.$
```
### AbandonedShip_Rooms_1F_Text_ThaliaRegister
```
You're such a tough TRAINER!\nLet me register you as a memento!$
```
### AbandonedShip_Rooms_1F_Text_ThaliaRematchIntro
```
What on earth would compel you to\ncome back? You must really be curious!$
```
### AbandonedShip_Rooms_1F_Text_ThaliaRematchDefeat
```
Aren't you too strong?$
```
### AbandonedShip_Rooms_1F_Text_ThaliaPostRematch
```
I'm sure that man's up to something!\nHe just acts so suspiciously!$
```
### AbandonedShip_Rooms_1F_Text_DemetriusIntro
```
Waaah!\nI've been found! …Huh?$
```
### AbandonedShip_Rooms_1F_Text_DemetriusDefeat
```
Oh, you're not my mom.$
```
### AbandonedShip_Rooms_1F_Text_DemetriusPostBattle
```
I'm in trouble with my mom, so I ran.\nKeep it a secret where I am!$
```

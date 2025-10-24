# SootopolisCity_Gym_B1F

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_GYM_B1F`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_GYM_B1F`
- **music**: `MUS_GYM`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_GYM`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (10 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_LASS` | 7,17 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Gym_B1F_EventScript_Andrea` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 9,19 | `MOVEMENT_TYPE_FACE_LEFT` | `SootopolisCity_Gym_B1F_EventScript_Connie` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 12,7 | `MOVEMENT_TYPE_FACE_LEFT` | `SootopolisCity_Gym_B1F_EventScript_Brianna` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 11,9 | `MOVEMENT_TYPE_FACE_UP` | `SootopolisCity_Gym_B1F_EventScript_Bridget` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 5,6 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_Gym_B1F_EventScript_Tiffany` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 7,8 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Gym_B1F_EventScript_Bethany` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 4,8 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Gym_B1F_EventScript_Crissy` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 9,7 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_Gym_B1F_EventScript_Olivia` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 6,13 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Gym_B1F_EventScript_Daphne` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 10,13 | `MOVEMENT_TYPE_FACE_LEFT` | `SootopolisCity_Gym_B1F_EventScript_Annika` | `0` |

## Warps (1)
- #0 (11,22) → `MAP_SOOTOPOLIS_CITY_GYM_1F` warp #2

## Scripts (10)
### SootopolisCity_Gym_B1F_EventScript_Andrea
```
trainerbattle_single TRAINER_ANDREA, SootopolisCity_Gym_B1F_Text_AndreaIntro, SootopolisCity_Gym_B1F_Text_AndreaDefeat
msgbox SootopolisCity_Gym_B1F_Text_AndreaPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Crissy
```
trainerbattle_single TRAINER_CRISSY, SootopolisCity_Gym_B1F_Text_CrissyIntro, SootopolisCity_Gym_B1F_Text_CrissyDefeat
msgbox SootopolisCity_Gym_B1F_Text_CrissyPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Brianna
```
trainerbattle_single TRAINER_BRIANNA, SootopolisCity_Gym_B1F_Text_BriannaIntro, SootopolisCity_Gym_B1F_Text_BriannaDefeat
msgbox SootopolisCity_Gym_B1F_Text_BriannaPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Connie
```
trainerbattle_single TRAINER_CONNIE, SootopolisCity_Gym_B1F_Text_ConnieIntro, SootopolisCity_Gym_B1F_Text_ConnieDefeat
msgbox SootopolisCity_Gym_B1F_Text_ConniePostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Bridget
```
trainerbattle_single TRAINER_BRIDGET, SootopolisCity_Gym_B1F_Text_BridgetIntro, SootopolisCity_Gym_B1F_Text_BridgetDefeat
msgbox SootopolisCity_Gym_B1F_Text_BridgetPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Olivia
```
trainerbattle_single TRAINER_OLIVIA, SootopolisCity_Gym_B1F_Text_OliviaIntro, SootopolisCity_Gym_B1F_Text_OliviaDefeat
msgbox SootopolisCity_Gym_B1F_Text_OliviaPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Tiffany
```
trainerbattle_single TRAINER_TIFFANY, SootopolisCity_Gym_B1F_Text_TiffanyIntro, SootopolisCity_Gym_B1F_Text_TiffanyDefeat
msgbox SootopolisCity_Gym_B1F_Text_TiffanyPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Bethany
```
trainerbattle_single TRAINER_BETHANY, SootopolisCity_Gym_B1F_Text_BethanyIntro, SootopolisCity_Gym_B1F_Text_BethanyDefeat
msgbox SootopolisCity_Gym_B1F_Text_BethanyPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Annika
```
trainerbattle_single TRAINER_ANNIKA, SootopolisCity_Gym_B1F_Text_AnnikaIntro, SootopolisCity_Gym_B1F_Text_AnnikaDefeat
msgbox SootopolisCity_Gym_B1F_Text_AnnikaPostBattle, MSGBOX_AUTOCLOSE
end
```
### SootopolisCity_Gym_B1F_EventScript_Daphne
```
trainerbattle_single TRAINER_DAPHNE, SootopolisCity_Gym_B1F_Text_DaphneIntro, SootopolisCity_Gym_B1F_Text_DaphneDefeat
msgbox SootopolisCity_Gym_B1F_Text_DaphnePostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (30)
### SootopolisCity_Gym_B1F_Text_AndreaIntro
```
I'll show you the sublime techniques\nI learned from our LEADER JUAN!$
```
### SootopolisCity_Gym_B1F_Text_AndreaDefeat
```
Please forgive me, JUAN…$
```
### SootopolisCity_Gym_B1F_Text_AndreaPostBattle
```
Watch what happens if you crack all\nthe floor tiles.$
```
### SootopolisCity_Gym_B1F_Text_CrissyIntro
```
You came all the way here, but you won't\nget to see JUAN.\pNot if you lose to me, you won't!$
```
### SootopolisCity_Gym_B1F_Text_CrissyDefeat
```
You're strong!\nI was fooled by your cute looks!$
```
### SootopolisCity_Gym_B1F_Text_CrissyPostBattle
```
You might be good enough to avoid\nbeing wiped out in one hit by JUAN.$
```
### SootopolisCity_Gym_B1F_Text_DaphneIntro
```
The sight of JUAN conducting\na battle…\pThe very beauty of it compelled me to\nbecome a TRAINER.$
```
### SootopolisCity_Gym_B1F_Text_DaphneDefeat
```
You battled with more beauty than\nI could muster…$
```
### SootopolisCity_Gym_B1F_Text_DaphnePostBattle
```
The grace you bring to battle is\nfabulous.\pOh… I'm so fortunate to have found\nPOKéMON.$
```
### SootopolisCity_Gym_B1F_Text_ConnieIntro
```
I should teach you how harsh battles\ncan be.$
```
### SootopolisCity_Gym_B1F_Text_ConnieDefeat
```
Oh.\nYou're strong.$
```
### SootopolisCity_Gym_B1F_Text_ConniePostBattle
```
I'll tell you something good.\pIf you want to reach JUAN, you\nneed to walk on each floor tile once.$
```
### SootopolisCity_Gym_B1F_Text_BridgetIntro
```
The POKéMON GYM of the highest level\nin the HOENN region…\pThat's the SOOTOPOLIS GYM.$
```
### SootopolisCity_Gym_B1F_Text_BridgetDefeat
```
What a high level you are!$
```
### SootopolisCity_Gym_B1F_Text_BridgetPostBattle
```
Rather than being satisfied by being\nin a strong GYM, I imagine training in\lother places will make you stronger.\lBut above all, it looks more fun.$
```
### SootopolisCity_Gym_B1F_Text_OliviaIntro
```
I train my POKéMON together with\nJUAN.\pDon't think I'm a pushover.$
```
### SootopolisCity_Gym_B1F_Text_OliviaDefeat
```
I was beaten…$
```
### SootopolisCity_Gym_B1F_Text_OliviaPostBattle
```
I think you have potential.\nWhy don't you stay and train with us?$
```
### SootopolisCity_Gym_B1F_Text_TiffanyIntro
```
A graceful glide across the ice while\ncrossing no lines…\pA TRAINER putting on that performance\nwould be elegantly beautiful!$
```
### SootopolisCity_Gym_B1F_Text_TiffanyDefeat
```
Well, excuse me?!$
```
### SootopolisCity_Gym_B1F_Text_TiffanyPostBattle
```
This is really obvious, but how strong\nyou are as a TRAINER has nothing to do\lwith how young or old you are.$
```
### SootopolisCity_Gym_B1F_Text_BethanyIntro
```
When I'm with my POKéMON, the time\nflies by before you can say, “Oops!”$
```
### SootopolisCity_Gym_B1F_Text_BethanyDefeat
```
Oops!$
```
### SootopolisCity_Gym_B1F_Text_BethanyPostBattle
```
I wish I could forget about lost causes\nbefore I can manage an “Oops!”$
```
### SootopolisCity_Gym_B1F_Text_AnnikaIntro
```
I can battle with really rare POKéMON\nif you'd like.$
```
### SootopolisCity_Gym_B1F_Text_AnnikaDefeat
```
Oh, there now! Did you have a good look\nat my POKéMON?$
```
### SootopolisCity_Gym_B1F_Text_AnnikaPostBattle
```
I came to this GYM because JUAN\npraised me for my darling POKéMON.\pOh, if only I'd met JUAN years ago\nwhen I was younger…$
```
### SootopolisCity_Gym_B1F_Text_BriannaIntro
```
Giggle…\nYour grim look is so charming.$
```
### SootopolisCity_Gym_B1F_Text_BriannaDefeat
```
Oh, dear.\nI went much too easy on you.$
```
### SootopolisCity_Gym_B1F_Text_BriannaPostBattle
```
You couldn't lay a finger on JUAN,\nI'm sure. Giggle…$
```

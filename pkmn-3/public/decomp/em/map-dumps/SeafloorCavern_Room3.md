# SeafloorCavern_Room3

## Metadata
- **id**: `MAP_SEAFLOOR_CAVERN_ROOM3`
- **layout**: `LAYOUT_SEAFLOOR_CAVERN_ROOM3`
- **music**: `MUS_MT_CHIMNEY`
- **region_map_section**: `MAPSEC_SEAFLOOR_CAVERN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (9 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 13,10 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_12` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 11,10 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_14` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 12,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_15` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 12,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_16` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 11,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_17` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 12,11 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_18` |
| `` | `OBJ_EVENT_GFX_PUSHABLE_BOULDER` | 13,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `EventScript_StrengthBoulder` | `FLAG_TEMP_19` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_F` | 9,5 | `MOVEMENT_TYPE_FACE_LEFT` | `SeafloorCavern_Room3_EventScript_Shelly` | `FLAG_HIDE_SEAFLOOR_CAVERN_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 5,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `SeafloorCavern_Room3_EventScript_Grunt5` | `FLAG_HIDE_SEAFLOOR_CAVERN_AQUA_GRUNTS` |

## Warps (3)
- #0 (8,1) → `MAP_SEAFLOOR_CAVERN_ROOM8` warp #1
- #1 (9,13) → `MAP_SEAFLOOR_CAVERN_ROOM7` warp #1
- #2 (4,15) → `MAP_SEAFLOOR_CAVERN_ROOM6` warp #1

## Scripts (2)
### SeafloorCavern_Room3_EventScript_Shelly
```
trainerbattle_single TRAINER_SHELLY_SEAFLOOR_CAVERN, SeafloorCavern_Room3_Text_ShellyIntro, SeafloorCavern_Room3_Text_ShellyDefeat
msgbox SeafloorCavern_Room3_Text_ShellyPostBattle, MSGBOX_AUTOCLOSE
end
```
### SeafloorCavern_Room3_EventScript_Grunt5
```
trainerbattle_single TRAINER_GRUNT_SEAFLOOR_CAVERN_5, SeafloorCavern_Room3_Text_Grunt5Intro, SeafloorCavern_Room3_Text_Grunt5Defeat
msgbox SeafloorCavern_Room3_Text_Grunt5PostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (6)
### SeafloorCavern_Room3_Text_ShellyIntro
```
Ahahahaha!\pHow did you manage to get here without\na submarine?\lWhat an impressive child!\pBut… It won't do to have you\nmeddling about here.\pAnd, I do want payback for what\nhappened at the WEATHER INSTITUTE…\pI'm going to give you a little taste\nof pain! Resign yourself to it!$
```
### SeafloorCavern_Room3_Text_ShellyDefeat
```
Ahahahaha!\pOuch!$
```
### SeafloorCavern_Room3_Text_ShellyPostBattle
```
Ahahahaha!\nYou're so darn strong.\pIt's terribly disappointing that you're\nnot a TEAM AQUA member.\pYou could have enjoyed the fabulous\nworld our BOSS has promised as\lone of us…$
```
### SeafloorCavern_Room3_Text_Grunt5Intro
```
For our dream to become real, we need\nthe power of POKéMON.\pBut meddlers like you use the power of\nPOKéMON to mess with us even at\la place like this!\pLife just doesn't work the way we\nneed it to!$
```
### SeafloorCavern_Room3_Text_Grunt5Defeat
```
Gwah!$
```
### SeafloorCavern_Room3_Text_Grunt5PostBattle
```
You know, we don't dare question\nthe motives of our leader.\pBut here you are, just some punk,\ngoing up against our BOSS.\pMaybe…\nYou must be something…$
```

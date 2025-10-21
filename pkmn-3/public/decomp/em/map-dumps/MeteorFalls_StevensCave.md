# MeteorFalls_StevensCave

## Metadata
- **id**: `MAP_METEOR_FALLS_STEVENS_CAVE`
- **layout**: `LAYOUT_METEOR_FALLS_STEVENS_CAVE`
- **music**: `MUS_CAVE_OF_ORIGIN`
- **region_map_section**: `MAPSEC_METEOR_FALLS`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_METEOR_FALLS_STEVEN` | `OBJ_EVENT_GFX_STEVEN` | 19,3 | `MOVEMENT_TYPE_FACE_UP` | `MeteorFalls_StevensCave_EventScript_Steven` | `0` |

## Warps (1)
- #0 (10,29) → `MAP_METEOR_FALLS_1F_1R` warp #5

## Referenced flags (1)
- `FLAG_DEFEATED_METEOR_FALLS_STEVEN`

## Scripts (2)
### MeteorFalls_StevensCave_EventScript_Steven
```
lock
goto_if_set FLAG_DEFEATED_METEOR_FALLS_STEVEN, MeteorFalls_StevensCave_EventScript_Defeated
waitse
playse SE_PIN
applymovement LOCALID_METEOR_FALLS_STEVEN, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_METEOR_FALLS_STEVEN, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_METEOR_FALLS_STEVEN, Common_Movement_FacePlayer
waitmovement 0
msgbox MeteorFalls_StevensCave_Text_ShouldKnowHowGoodIAmExpectWorst, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_STEVEN, MeteorFalls_StevensCave_Text_StevenDefeat
msgbox MeteorFalls_StevensCave_Text_MyPredictionCameTrue, MSGBOX_DEFAULT
setflag FLAG_DEFEATED_METEOR_FALLS_STEVEN
release
end
```
### MeteorFalls_StevensCave_EventScript_Defeated
```
applymovement LOCALID_METEOR_FALLS_STEVEN, Common_Movement_FacePlayer
waitmovement 0
msgbox MeteorFalls_StevensCave_Text_MyPredictionCameTrue, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### MeteorFalls_StevensCave_Text_ShouldKnowHowGoodIAmExpectWorst
```
STEVEN: Oh, wow, {PLAYER}{KUN}.\nI'm amazed you knew where to find me.\pDo you, uh…maybe think of me as\njust a rock maniac?\pNo, that can't be right.\pWe battled alongside each other at\nthe SOOTOPOLIS SPACE CENTER.\pYou should have a very good idea\nabout how good I am.\pOkay, {PLAYER}{KUN}, if you're going to mount\na serious challenge, expect the worst!$
```
### MeteorFalls_StevensCave_Text_StevenDefeat
```
You…\nI had no idea you'd become so strong…$
```
### MeteorFalls_StevensCave_Text_MyPredictionCameTrue
```
STEVEN: Come to think of it, ever since\nour paths first crossed in GRANITE\lCAVE in DEWFORD, I had this feeling.\pI thought that you would eventually\nbecome the CHAMPION.\pMy predictions usually come true.\pAnd where will you go from here?\p… … … … … …\n… … … … … …\pFufufu, even I couldn't tell you that.$
```

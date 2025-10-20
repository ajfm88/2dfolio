# FallarborTown_MoveRelearnersHouse

## Metadata
- **id**: `MAP_FALLARBOR_TOWN_MOVE_RELEARNERS_HOUSE`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_FALLARBOR`
- **region_map_section**: `MAPSEC_FALLARBOR_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MOVE_RELEARNER` | `OBJ_EVENT_GFX_FAT_MAN` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN` | `FallarborTown_MoveRelearnersHouse_EventScript_MoveRelearner` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_FALLARBOR_TOWN` warp #4
- #1 (4,7) → `MAP_FALLARBOR_TOWN` warp #4

## Referenced flags (1)
- `FLAG_TEMP_1`

## Referenced variables (3)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_RESULT`

## Scripts (7)
### FallarborTown_MoveRelearnersHouse_EventScript_MoveRelearner
```
lockall
applymovement LOCALID_MOVE_RELEARNER, Common_Movement_FacePlayer
waitmovement 0
goto_if_set FLAG_TEMP_1, FallarborTown_MoveRelearnersHouse_EventScript_AskTeachMove
msgbox FallarborTown_MoveRelearnersHouse_Text_ImTheMoveTutor, MSGBOX_DEFAULT
setflag FLAG_TEMP_1
goto FallarborTown_MoveRelearnersHouse_EventScript_AskTeachMove
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_AskTeachMove
```
checkitem ITEM_HEART_SCALE
goto_if_eq VAR_RESULT, FALSE, FallarborTown_MoveRelearnersHouse_EventScript_ComeBackWithHeartScale
msgbox FallarborTown_MoveRelearnersHouse_Text_ThatsAHeartScaleWantMeToTeachMove, MSGBOX_YESNO
switch VAR_RESULT
case NO, FallarborTown_MoveRelearnersHouse_EventScript_ComeBackWithHeartScale
goto FallarborTown_MoveRelearnersHouse_EventScript_ChooseMon
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_ChooseMon
```
msgbox FallarborTown_MoveRelearnersHouse_Text_TutorWhichMon, MSGBOX_DEFAULT
special ChooseMonForMoveRelearner
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, FallarborTown_MoveRelearnersHouse_EventScript_ComeBackWithHeartScale
special IsSelectedMonEgg
goto_if_eq VAR_RESULT, TRUE, FallarborTown_MoveRelearnersHouse_EventScript_CantTeachEgg
goto_if_eq VAR_0x8005, 0, FallarborTown_MoveRelearnersHouse_EventScript_NoMoveToTeachMon
goto FallarborTown_MoveRelearnersHouse_EventScript_ChooseMove
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_ChooseMove
```
msgbox FallarborTown_MoveRelearnersHouse_Text_TeachWhichMove, MSGBOX_DEFAULT
special TeachMoveRelearnerMove
goto_if_eq VAR_0x8004, 0, FallarborTown_MoveRelearnersHouse_EventScript_ChooseMon
msgbox FallarborTown_MoveRelearnersHouse_Text_HandedOverHeartScale, MSGBOX_DEFAULT
removeitem ITEM_HEART_SCALE
goto FallarborTown_MoveRelearnersHouse_EventScript_ComeBackWithHeartScale
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_NoMoveToTeachMon
```
msgbox FallarborTown_MoveRelearnersHouse_Text_DontHaveMoveToTeachPokemon, MSGBOX_DEFAULT
goto FallarborTown_MoveRelearnersHouse_EventScript_ChooseMon
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_CantTeachEgg
```
msgbox FallarborTown_MoveRelearnersHouse_Text_CantTeachEgg, MSGBOX_DEFAULT
goto FallarborTown_MoveRelearnersHouse_EventScript_ChooseMon
end
```
### FallarborTown_MoveRelearnersHouse_EventScript_ComeBackWithHeartScale
```
msgbox FallarborTown_MoveRelearnersHouse_Text_ComeBackWithHeartScale, MSGBOX_DEFAULT
releaseall
end
```

## Texts (8)
### FallarborTown_MoveRelearnersHouse_Text_ImTheMoveTutor
```
I'm the MOVE TUTOR.\pI know all the moves that POKéMON\nlearn--every one of them--and I can\lteach POKéMON those moves.\pI can teach a move to a POKéMON\nof yours if you'd like.\pI'll do it for a HEART SCALE.\nI'm collecting those now.$
```
### FallarborTown_MoveRelearnersHouse_Text_ThatsAHeartScaleWantMeToTeachMove
```
Oh! That's it! That's an honest to\ngoodness HEART SCALE!\pLet me guess, you want me to teach\na move?$
```
### FallarborTown_MoveRelearnersHouse_Text_TutorWhichMon
```
Which POKéMON needs tutoring?$
```
### FallarborTown_MoveRelearnersHouse_Text_TeachWhichMove
```
Which move should I teach?$
```
### FallarborTown_MoveRelearnersHouse_Text_DontHaveMoveToTeachPokemon
```
Sorry…\pIt doesn't appear as if I have any move\nI can teach that POKéMON.$
```
### FallarborTown_MoveRelearnersHouse_Text_HandedOverHeartScale
```
{PLAYER} handed over one HEART SCALE\nin exchange.$
```
### FallarborTown_MoveRelearnersHouse_Text_ComeBackWithHeartScale
```
If your POKéMON need to learn a move,\ncome back with a HEART SCALE.$
```
### FallarborTown_MoveRelearnersHouse_Text_CantTeachEgg
```
Hunh? There isn't a single move that\nI can teach an EGG.$
```

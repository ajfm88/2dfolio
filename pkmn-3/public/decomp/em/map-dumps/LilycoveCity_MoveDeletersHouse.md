# LilycoveCity_MoveDeletersHouse

## Metadata
- **id**: `MAP_LILYCOVE_CITY_MOVE_DELETERS_HOUSE`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MOVE_DELETER` | `OBJ_EVENT_GFX_EXPERT_M` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_MoveDeletersHouse_EventScript_MoveDeleter` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_LILYCOVE_CITY` warp #7
- #1 (4,7) → `MAP_LILYCOVE_CITY` warp #7

## Referenced variables (3)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_RESULT`

## Scripts (7)
### LilycoveCity_MoveDeletersHouse_EventScript_MoveDeleter
```
lockall
applymovement LOCALID_MOVE_DELETER, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_MoveDeletersHouse_Text_ICanMakeMonForgetMove, MSGBOX_YESNO
switch VAR_RESULT
case YES, LilycoveCity_MoveDeletersHouse_EventScript_ChooseMonAndMoveToForget
case NO, LilycoveCity_MoveDeletersHouse_EventScript_ComeAgain
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_ChooseMonAndMoveToForget
```
msgbox LilycoveCity_MoveDeletersHouse_Text_WhichMonShouldForget, MSGBOX_DEFAULT
special ChoosePartyMon
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, LilycoveCity_MoveDeletersHouse_EventScript_ComeAgain
special IsSelectedMonEgg
goto_if_eq VAR_RESULT, TRUE, LilycoveCity_MoveDeletersHouse_EventScript_EggCantForgetMoves
special GetNumMovesSelectedMonHas
goto_if_eq VAR_RESULT, 1, LilycoveCity_MoveDeletersHouse_EventScript_MonOnlyKnowsOneMove
msgbox LilycoveCity_MoveDeletersHouse_Text_WhichMoveShouldBeForgotten, MSGBOX_DEFAULT
fadescreen FADE_TO_BLACK
special MoveDeleterChooseMoveToForget
fadescreen FADE_FROM_BLACK
goto_if_eq VAR_0x8005, MAX_MON_MOVES, LilycoveCity_MoveDeletersHouse_EventScript_ChooseMonAndMoveToForget
special BufferMoveDeleterNicknameAndMove
msgbox LilycoveCity_MoveDeletersHouse_Text_MonsMoveShouldBeForgotten, MSGBOX_YESNO
switch VAR_RESULT
case YES, LilycoveCity_MoveDeletersHouse_EventScript_TryForgetMove
case NO, LilycoveCity_MoveDeletersHouse_EventScript_ComeAgain
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_TryForgetMove
```
special IsLastMonThatKnowsSurf
goto_if_eq VAR_RESULT, TRUE, LilycoveCity_MoveDeletersHouse_EventScript_LastMonWithSurf
special MoveDeleterForgetMove
playfanfare MUS_MOVE_DELETED
waitfanfare
msgbox LilycoveCity_MoveDeletersHouse_Text_MonHasForgottenMove, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_MonOnlyKnowsOneMove
```
special BufferMoveDeleterNicknameAndMove
msgbox LilycoveCity_MoveDeletersHouse_Text_MonOnlyKnowsOneMove, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_EggCantForgetMoves
```
msgbox LilycoveCity_MoveDeletersHouse_Text_EggCantForgetMoves, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_ComeAgain
```
msgbox LilycoveCity_MoveDeletersHouse_Text_ComeAgain, MSGBOX_DEFAULT
releaseall
end
```
### LilycoveCity_MoveDeletersHouse_EventScript_LastMonWithSurf
```
special BufferMoveDeleterNicknameAndMove
msgbox LilycoveCity_MoveDeletersHouse_Text_CantForgetSurf, MSGBOX_DEFAULT
releaseall
end
```

## Texts (9)
### LilycoveCity_MoveDeletersHouse_Text_ICanMakeMonForgetMove
```
Uh…\nOh, yes, I'm the MOVE DELETER.\pI can make POKéMON forget their moves.\pWould you like me to do that?$
```
### LilycoveCity_MoveDeletersHouse_Text_WhichMonShouldForget
```
Which POKéMON should forget a move?$
```
### LilycoveCity_MoveDeletersHouse_Text_WhichMoveShouldBeForgotten
```
Which move should be forgotten?$
```
### LilycoveCity_MoveDeletersHouse_Text_MonOnlyKnowsOneMove
```
{STR_VAR_1} knows only one move\nso it can't be forgotten…$
```
### LilycoveCity_MoveDeletersHouse_Text_MonsMoveShouldBeForgotten
```
Hm! {STR_VAR_1}'s {STR_VAR_2}?\nThat move should be forgotten?$
```
### LilycoveCity_MoveDeletersHouse_Text_MonHasForgottenMove
```
It worked to perfection!\p{STR_VAR_1} has forgotten\n{STR_VAR_2} completely.$
```
### LilycoveCity_MoveDeletersHouse_Text_ComeAgain
```
Come again if there are moves that\nneed to be forgotten.$
```
### LilycoveCity_MoveDeletersHouse_Text_EggCantForgetMoves
```
What?\nNo EGG should know any moves.$
```
### LilycoveCity_MoveDeletersHouse_Text_CantForgetSurf
```
Hm!\pYour {STR_VAR_1} doesn't seem willing\nto forget SURF.$
```

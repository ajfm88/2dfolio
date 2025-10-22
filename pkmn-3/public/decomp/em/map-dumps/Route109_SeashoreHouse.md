# Route109_SeashoreHouse

## Metadata
- **id**: `MAP_ROUTE109_SEASHORE_HOUSE`
- **layout**: `LAYOUT_ROUTE109_SEASHORE_HOUSE`
- **music**: `MUS_DEWFORD`
- **region_map_section**: `MAPSEC_ROUTE_109`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 6,2 | `MOVEMENT_TYPE_FACE_DOWN` | `Route109_SeashoreHouse_EventScript_Owner` | `0` |
| `` | `OBJ_EVENT_GFX_SAILOR` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `Route109_SeashoreHouse_EventScript_Dwayne` | `0` |
| `` | `OBJ_EVENT_GFX_TUBER_M` | 14,9 | `MOVEMENT_TYPE_FACE_LEFT` | `Route109_SeashoreHouse_EventScript_Simon` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 10,5 | `MOVEMENT_TYPE_FACE_LEFT_AND_RIGHT` | `Route109_SeashoreHouse_EventScript_Johanna` | `0` |

## Warps (2)
- #0 (6,9) → `MAP_ROUTE109` warp #0
- #1 (7,9) → `MAP_ROUTE109` warp #0

## Referenced flags (4)
- `FLAG_DEFEATED_SEASHORE_HOUSE`
- `FLAG_LANDMARK_SEASHORE_HOUSE`
- `FLAG_RECEIVED_6_SODA_POP`
- `FLAG_TEMP_2`

## Referenced variables (1)
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_TooBadBagIsFull`

## Scripts (15)
### Route109_SeashoreHouse_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route109_SeashoreHouse_OnTransition
```
### Route109_SeashoreHouse_OnTransition
```
setflag FLAG_LANDMARK_SEASHORE_HOUSE
end
```
### Route109_SeashoreHouse_EventScript_Owner
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_6_SODA_POP, Route109_SeashoreHouse_EventScript_AlreadyReceivedSodaPop
goto_if_set FLAG_DEFEATED_SEASHORE_HOUSE, Route109_SeashoreHouse_EventScript_DefeatedTrainers
goto_if_set FLAG_TEMP_2, Route109_SeashoreHouse_EventScript_AlreadyGaveIntroduction
msgbox Route109_SeashoreHouse_Text_SeashoreHouseIntro, MSGBOX_DEFAULT
setflag FLAG_TEMP_2
release
end
```
### Route109_SeashoreHouse_EventScript_AlreadyGaveIntroduction
```
msgbox Route109_SeashoreHouse_Text_ShowMeSomeHotMatches, MSGBOX_DEFAULT
release
end
```
### Route109_SeashoreHouse_EventScript_DefeatedTrainers
```
msgbox Route109_SeashoreHouse_Text_TakeTheseSodaPopBottles, MSGBOX_DEFAULT
giveitem ITEM_SODA_POP, 6
goto_if_eq VAR_RESULT, FALSE, Route109_SeashoreHouse_EventScript_BagFull
setflag FLAG_RECEIVED_6_SODA_POP
release
end
```
### Route109_SeashoreHouse_EventScript_BagFull
```
msgbox Route109_SeashoreHouse_Text_BagFull, MSGBOX_DEFAULT
release
end
```
### Route109_SeashoreHouse_EventScript_AlreadyReceivedSodaPop
```
showmoneybox 0, 0
msgbox Route109_SeashoreHouse_Text_WantToBuySodaPop, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route109_SeashoreHouse_EventScript_BuySodaPop
msgbox Route109_SeashoreHouse_Text_ThatsTooBad, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### Route109_SeashoreHouse_EventScript_BuySodaPop
```
checkmoney 300
goto_if_eq VAR_RESULT, FALSE, Route109_SeashoreHouse_EventScript_NotEnoughMoney
checkitemspace ITEM_SODA_POP
goto_if_eq VAR_RESULT, FALSE, Route109_SeashoreHouse_EventScript_NotEnoughSpace
msgbox Route109_SeashoreHouse_Text_HereYouGo, MSGBOX_DEFAULT
removemoney 300
updatemoneybox
giveitem ITEM_SODA_POP
hidemoneybox
release
end
```
### Route109_SeashoreHouse_EventScript_NotEnoughMoney
```
msgbox Route109_SeashoreHouse_Text_NotEnoughMoney, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### Route109_SeashoreHouse_EventScript_NotEnoughSpace
```
msgbox gText_TooBadBagIsFull, MSGBOX_DEFAULT
hidemoneybox
release
end
```
### Route109_SeashoreHouse_EventScript_Dwayne
```
trainerbattle_single TRAINER_DWAYNE, Route109_SeashoreHouse_Text_DwayneIntro, Route109_SeashoreHouse_Text_DwayneDefeated, Route109_SeashoreHouse_EventScript_CheckTrainersCompletion
msgbox Route109_SeashoreHouse_Text_DwaynePostBattle, MSGBOX_AUTOCLOSE
end
```
### Route109_SeashoreHouse_EventScript_Johanna
```
trainerbattle_single TRAINER_JOHANNA, Route109_SeashoreHouse_Text_JohannaIntro, Route109_SeashoreHouse_Text_JohannaDefeated, Route109_SeashoreHouse_EventScript_CheckTrainersCompletion
msgbox Route109_SeashoreHouse_Text_JohannaPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route109_SeashoreHouse_EventScript_Simon
```
trainerbattle_single TRAINER_SIMON, Route109_SeashoreHouse_Text_SimonIntro, Route109_SeashoreHouse_Text_SimonDefeated, Route109_SeashoreHouse_EventScript_CheckTrainersCompletion
msgbox Route109_SeashoreHouse_Text_SimonPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route109_SeashoreHouse_EventScript_CheckTrainersCompletion
```
goto_if_not_defeated TRAINER_DWAYNE, Route109_SeashoreHouse_EventScript_TrainersNotCompleted
goto_if_not_defeated TRAINER_JOHANNA, Route109_SeashoreHouse_EventScript_TrainersNotCompleted
goto_if_not_defeated TRAINER_SIMON, Route109_SeashoreHouse_EventScript_TrainersNotCompleted
setflag FLAG_DEFEATED_SEASHORE_HOUSE
release
end
```
### Route109_SeashoreHouse_EventScript_TrainersNotCompleted
```
release
end
```

## Texts (17)
### Route109_SeashoreHouse_Text_SeashoreHouseIntro
```
I'm the owner of the SEASHORE HOUSE.\nBut you can call me MR. SEA!\pWhat I love above all is to see hot\nPOKéMON battles.\pLet me see that your heart burns hot!\pIf you can defeat all the TRAINERS\nhere, I'll reward your efforts.$
```
### Route109_SeashoreHouse_Text_ShowMeSomeHotMatches
```
Show me some hot matches!\pI run this SEASHORE HOUSE just for\nthat reason alone!$
```
### Route109_SeashoreHouse_Text_TakeTheseSodaPopBottles
```
You're scorching hot!\nThose battles blazed!\lI'm more than just satisfied!\pAs thanks for showing me your hot\nstreak, I want you to take these.\pIt's half a dozen bottles of SODA POP!$
```
### Route109_SeashoreHouse_Text_BagFull
```
Oh, but hey, your BAG's jammed full.\nI'll hang on to these for you.$
```
### Route109_SeashoreHouse_Text_WantToBuySodaPop
```
Want to buy some SODA POP?\nPOKéMON love it!\pJust ¥300 a bottle!\nBuy some!$
```
### Route109_SeashoreHouse_Text_HereYouGo
```
Here you go!$
```
### Route109_SeashoreHouse_Text_NotEnoughMoney
```
You don't have the money.$
```
### Route109_SeashoreHouse_Text_ThatsTooBad
```
No?\nThat's too bad.$
```
### Route109_SeashoreHouse_Text_DwayneIntro
```
If you're looking for a battle in the\nSEASHORE HOUSE, you'll find no\lhotter TRAINER than me, matey!$
```
### Route109_SeashoreHouse_Text_DwayneDefeated
```
That was a hot battle!\nI can accept that loss, matey!$
```
### Route109_SeashoreHouse_Text_DwaynePostBattle
```
Whenever I'm in SLATEPORT, I enjoy\nhot battles and ice-cold SODA POP!$
```
### Route109_SeashoreHouse_Text_JohannaIntro
```
Boring battles aren't worth the effort.\pFiery hot battles are what toughen up\nTRAINERS and POKéMON!$
```
### Route109_SeashoreHouse_Text_JohannaDefeated
```
That's hot!$
```
### Route109_SeashoreHouse_Text_JohannaPostBattle
```
Whew, I'm all thirsty.\nMaybe I'll have a SODA POP.$
```
### Route109_SeashoreHouse_Text_SimonIntro
```
I'm going to show you how great\nmy POKéMON are, but don't cry!$
```
### Route109_SeashoreHouse_Text_SimonDefeated
```
…I lost, but I won't cry…$
```
### Route109_SeashoreHouse_Text_SimonPostBattle
```
If one of my POKéMON knew the move\nfor carrying me across water on its\lback, I could get rid of this inner tube.$
```

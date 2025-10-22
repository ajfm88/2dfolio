# Route114_LanettesHouse

## Metadata
- **id**: `MAP_ROUTE114_LANETTES_HOUSE`
- **layout**: `LAYOUT_ROUTE114_LANETTES_HOUSE`
- **music**: `MUS_FALLARBOR`
- **region_map_section**: `MAPSEC_ROUTE_114`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 5,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route114_LanettesHouse_EventScript_Lanette` | `FLAG_HIDE_LANETTES_HOUSE_LANETTE` |

## Warps (2)
- #0 (5,7) → `MAP_ROUTE114` warp #2
- #1 (6,7) → `MAP_ROUTE114` warp #2

## BG events / signs (3)
- (5,1) [sign] → `Route114_LanettesHouse_EventScript_Notebook`
- (8,1) [sign] → `Route114_LanettesHouse_EventScript_PC`
- (7,1) [sign] → `Route114_LanettesHouse_EventScript_PC`

## Referenced flags (3)
- `FLAG_LANDMARK_LANETTES_HOUSE`
- `FLAG_RECEIVED_DOLL_LANETTE`
- `FLAG_SYS_PC_LANETTE`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (8)
### Route114_LanettesHouse_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route114_LanettesHouse_OnTransition
```
### Route114_LanettesHouse_OnTransition
```
setflag FLAG_LANDMARK_LANETTES_HOUSE
end
```
### Route114_LanettesHouse_EventScript_Lanette
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_DOLL_LANETTE, Route114_LanettesHouse_EventScript_OfferAdvice
setflag FLAG_SYS_PC_LANETTE
msgbox Route114_LanettesHouse_Text_EverythingClutteredKeepThis, MSGBOX_DEFAULT
givedecoration DECOR_LOTAD_DOLL
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowNoRoomForDecor
setflag FLAG_RECEIVED_DOLL_LANETTE
release
end
```
### Route114_LanettesHouse_EventScript_OfferAdvice
```
msgbox Route114_LanettesHouse_Text_OrganizeYourBoxes, MSGBOX_DEFAULT
release
end
```
### Route114_LanettesHouse_EventScript_Notebook
```
lockall
msgbox Route114_LanettesHouse_Text_ResearchNotesPage1, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, Route114_LanettesHouse_EventScript_NotebookPage2
msgbox Route114_LanettesHouse_Text_ClosedTheNotebook, MSGBOX_DEFAULT
releaseall
end
```
### Route114_LanettesHouse_EventScript_NotebookPage2
```
msgbox Route114_LanettesHouse_Text_ResearchNotesPage2, MSGBOX_YESNO
call_if_eq VAR_RESULT, YES, Route114_LanettesHouse_EventScript_NotebookPage3
releaseall
end
```
### Route114_LanettesHouse_EventScript_NotebookPage3
```
msgbox Route114_LanettesHouse_Text_ResearchNotesPage3, MSGBOX_DEFAULT
return
```
### Route114_LanettesHouse_EventScript_PC
```
msgbox Route114_LanettesHouse_Text_EmailFromBill, MSGBOX_SIGN
end
```

## Texts (7)
### Route114_LanettesHouse_Text_EverythingClutteredKeepThis
```
LANETTE: Oh! {PLAYER}{KUN}!\pI'm sorry everything is so cluttered…\nWhen I get engrossed in research,\lthings end up this way…\pThis is embarrassing… Please keep\nthis a secret in exchange for this.$
```
### Route114_LanettesHouse_Text_OrganizeYourBoxes
```
May I offer advice about my POKéMON\nStorage System?\pYou should organize your BOXES so you\ncan tell which POKéMON are in them.$
```
### Route114_LanettesHouse_Text_ResearchNotesPage1
```
It's LANETTE's research notes.\nThere's information about BOXES.\pDesign BOXES to hold 30 POKéMON each.\pEach TRAINER should be able to store\n420 POKéMON on the PC system.\pKeep reading?$
```
### Route114_LanettesHouse_Text_ResearchNotesPage2
```
A marking system should be added to\nmake POKéMON easier to organize.\pThe name and wallpaper design of each\nBOX will be made changeable to please\lthe stored POKéMON.\pKeep reading?$
```
### Route114_LanettesHouse_Text_ResearchNotesPage3
```
When storing a POKéMON, it should be\nsent to the BOX inspected last.\pIf that BOX is full, the received\nPOKéMON is stored in the next BOX.\pIn other words, when a BOX is examined,\nit is automatically selected as the BOX\lto which POKéMON are sent.$
```
### Route114_LanettesHouse_Text_ClosedTheNotebook
```
{PLAYER} closed the notebook.$
```
### Route114_LanettesHouse_Text_EmailFromBill
```
There's an e-mail from someone on\nthe PC.\p“… … … … … … …\p“Your Storage System offers more\nconvenience than mine.\p“It has a lot of user-friendly features\nthat make it fun and useful, too.\p“It makes me proud that I played\na part in its development.\p“Here's hoping that you'll continue\nresearch in Storage Systems.\p“From BILL\n… … … … … … … …”$
```

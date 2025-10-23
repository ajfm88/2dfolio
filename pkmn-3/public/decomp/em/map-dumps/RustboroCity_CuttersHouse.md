# RustboroCity_CuttersHouse

## Metadata
- **id**: `MAP_RUSTBORO_CITY_CUTTERS_HOUSE`
- **layout**: `LAYOUT_RUSTBORO_CITY_CUTTERS_HOUSE`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 7,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_CuttersHouse_EventScript_Cutter` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 9,2 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `RustboroCity_CuttersHouse_EventScript_Lass` | `0` |

## Warps (2)
- #0 (5,8) → `MAP_RUSTBORO_CITY` warp #8
- #1 (6,8) → `MAP_RUSTBORO_CITY` warp #8

## Referenced flags (1)
- `FLAG_RECEIVED_HM_CUT`

## Scripts (3)
### RustboroCity_CuttersHouse_EventScript_Cutter
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_HM_CUT, RustboroCity_CuttersHouse_EventScript_ExplainCut
msgbox RustboroCity_CuttersHouse_Text_YouCanPutThisHMToGoodUse, MSGBOX_DEFAULT
giveitem ITEM_HM_CUT
setflag FLAG_RECEIVED_HM_CUT
msgbox RustboroCity_CuttersHouse_Text_ExplainCut, MSGBOX_DEFAULT
release
end
```
### RustboroCity_CuttersHouse_EventScript_ExplainCut
```
msgbox RustboroCity_CuttersHouse_Text_ExplainCut, MSGBOX_DEFAULT
release
end
```
### RustboroCity_CuttersHouse_EventScript_Lass
```
msgbox RustboroCity_CuttersHouse_Text_DadHelpedClearLandOfTrees, MSGBOX_NPC
end
```

## Texts (3)
### RustboroCity_CuttersHouse_Text_YouCanPutThisHMToGoodUse
```
That determined expression…\nThat limber way you move…\lAnd your well-trained POKéMON…\pYou're obviously a skilled TRAINER!\pNo, wait, don't say a word.\nI can tell just by looking at you.\pI'm sure that you can put this\nHIDDEN MACHINE to good use.\pNo need to be modest or shy.\nGo on, take it!$
```
### RustboroCity_CuttersHouse_Text_ExplainCut
```
That HIDDEN MACHINE, or HM for\nshort, is CUT.\pAn HM move is one that can be used\nby POKéMON outside of battle.\pAny POKéMON that's learned CUT can\nchop down thin trees if the TRAINER\lhas earned the STONE BADGE.\pAnd, unlike a TM, an HM can be used\nmore than once.$
```
### RustboroCity_CuttersHouse_Text_DadHelpedClearLandOfTrees
```
When they were expanding the city of\nRUSTBORO, my dad helped out.\pHe made his POKéMON use CUT to clear\nthe land of trees.$
```

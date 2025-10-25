# SootopolisCity_Mart

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SOOTOPOLIS_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 5,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Mart_EventScript_FatMan` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 9,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_Mart_EventScript_Gentleman` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_SOOTOPOLIS_CITY` warp #1
- #1 (4,7) → `MAP_SOOTOPOLIS_CITY` warp #1

## Referenced flags (1)
- `FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN`

## Referenced variables (1)
- `VAR_SKY_PILLAR_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (6)
### SootopolisCity_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart SootopolisCity_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Mart_Pokemart
```
pokemartlistend
```
### SootopolisCity_Mart_EventScript_FatMan
```
lock
faceplayer
goto_if_ge VAR_SKY_PILLAR_STATE, 2, SootopolisCity_Mart_EventScript_FatManNoLegendaries
goto_if_unset FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, SootopolisCity_Mart_EventScript_FatManNoLegendaries
msgbox SootopolisCity_Mart_Text_TooScaryOutside, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Mart_EventScript_FatManNoLegendaries
```
msgbox SootopolisCity_Mart_Text_PPUpIsGreat, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Mart_EventScript_Gentleman
```
lock
faceplayer
goto_if_ge VAR_SKY_PILLAR_STATE, 2, SootopolisCity_Mart_EventScript_GentlemanNoLegendaries
goto_if_unset FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, SootopolisCity_Mart_EventScript_GentlemanNoLegendaries
msgbox SootopolisCity_Mart_Text_DidSomethingAwaken, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_Mart_EventScript_GentlemanNoLegendaries
```
msgbox SootopolisCity_Mart_Text_FullRestoreItemOfDreams, MSGBOX_DEFAULT
release
end
```

## Texts (4)
### SootopolisCity_Mart_Text_PPUpIsGreat
```
PP UP is great!\pIt raises the POWER POINTS, the PP,\nof a POKéMON move.$
```
### SootopolisCity_Mart_Text_TooScaryOutside
```
What…\nWhat is happening?\pI really want to know, but it's too\nscary to go outside.$
```
### SootopolisCity_Mart_Text_FullRestoreItemOfDreams
```
Do you know FULL RESTORE?\pFull restoration of HP!\nEradication of all status problems!\pIt's truly an item of your dreams!$
```
### SootopolisCity_Mart_Text_DidSomethingAwaken
```
This weather…\nDid something awaken?$
```

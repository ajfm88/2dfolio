# SootopolisCity_House3

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_HOUSE3`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_HOUSE3`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 2,4 | `MOVEMENT_TYPE_FACE_DOWN` | `SootopolisCity_House3_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 6,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `SootopolisCity_House3_EventScript_Girl` | `0` |

## Warps (2)
- #0 (3,6) → `MAP_SOOTOPOLIS_CITY` warp #6
- #1 (4,6) → `MAP_SOOTOPOLIS_CITY` warp #6

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (3)
### SootopolisCity_House3_EventScript_Woman
```
lock
faceplayer
msgbox SootopolisCity_House3_Text_JuanHasManyFansDoYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SootopolisCity_House3_EventScript_HaveFans
msgbox SootopolisCity_House3_Text_LonesomeTryWorkingHarder, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_House3_EventScript_HaveFans
```
msgbox SootopolisCity_House3_Text_YouMustBePrettyStrong, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_House3_EventScript_Girl
```
msgbox SootopolisCity_House3_Text_TrainerFanClubWasWild, MSGBOX_NPC
end
```

## Texts (4)
### SootopolisCity_House3_Text_JuanHasManyFansDoYou
```
You're a POKéMON TRAINER, aren't you?\pSOOTOPOLIS's JUAN has many fans.\nEven more than his student WALLACE!\pDo you have any?$
```
### SootopolisCity_House3_Text_YouMustBePrettyStrong
```
Oh, then you must be pretty strong.$
```
### SootopolisCity_House3_Text_LonesomeTryWorkingHarder
```
Oh, dear…\nThat's a little lonesome.\pTry working a little harder to get\na fan following.$
```
### SootopolisCity_House3_Text_TrainerFanClubWasWild
```
Dedicated fans come over from even\noutside of HOENN.\pIt was really wild when I went to the\nTRAINER FAN CLUB in LILYCOVE.$
```

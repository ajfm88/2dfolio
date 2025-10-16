# AquaHideout_1F

## Metadata
- **id**: `MAP_AQUA_HIDEOUT_1F`
- **layout**: `LAYOUT_AQUA_HIDEOUT_1F`
- **music**: `MUS_AQUA_MAGMA_HIDEOUT`
- **region_map_section**: `MAPSEC_AQUA_HIDEOUT`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_AQUA`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 13,11 | `MOVEMENT_TYPE_FACE_DOWN` | `AquaHideout_1F_EventScript_HideoutEntranceGrunt1` | `FLAG_HIDE_AQUA_HIDEOUT_1F_GRUNT_1_BLOCKING_ENTRANCE` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 14,11 | `MOVEMENT_TYPE_FACE_DOWN` | `AquaHideout_1F_EventScript_HideoutEntranceGrunt2` | `FLAG_HIDE_AQUA_HIDEOUT_1F_GRUNT_2_BLOCKING_ENTRANCE` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 20,4 | `MOVEMENT_TYPE_WALK_SEQUENCE_DOWN_LEFT_UP_RIGHT` | `AquaHideout_1F_EventScript_Grunt1` | `FLAG_HIDE_AQUA_HIDEOUT_GRUNTS` |

## Warps (3)
- #0 (13,27) → `MAP_LILYCOVE_CITY` warp #6
- #1 (14,27) → `MAP_LILYCOVE_CITY` warp #6
- #2 (22,1) → `MAP_AQUA_HIDEOUT_B1F` warp #0

## Referenced flags (2)
- `FLAG_GROUDON_AWAKENED_MAGMA_HIDEOUT`
- `FLAG_RECEIVED_RED_OR_BLUE_ORB`

## Scripts (8)
### AquaHideout_1F_EventScript_HideoutEntranceGrunt1
```
lock
faceplayer
goto_if_set FLAG_GROUDON_AWAKENED_MAGMA_HIDEOUT, AquaHideout_1F_EventScript_SlateportHint1
goto_if_set FLAG_RECEIVED_RED_OR_BLUE_ORB, AquaHideout_1F_EventScript_MagmaHideoutHint1
msgbox AquaHideout_1F_Text_OurBossIsSnatchingSomething, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_MagmaHideoutHint1
```
msgbox AquaHideout_1F_Text_WhereMightMagmaHideoutBe, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_SlateportHint1
```
msgbox AquaHideout_1F_Text_BossWentToJackASubmarine, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_HideoutEntranceGrunt2
```
lock
faceplayer
goto_if_set FLAG_GROUDON_AWAKENED_MAGMA_HIDEOUT, AquaHideout_1F_EventScript_SlateportHint2
goto_if_set FLAG_RECEIVED_RED_OR_BLUE_ORB, AquaHideout_1F_EventScript_MagmaHideoutHint2
msgbox AquaHideout_1F_Text_BossIsOnRoute122, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_MagmaHideoutHint2
```
msgbox AquaHideout_1F_Text_TeamMagmaAtMtChimney, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_SlateportHint2
```
msgbox AquaHideout_1F_Text_BossIsInSlateportCity, MSGBOX_DEFAULT
release
end
```
### AquaHideout_1F_EventScript_Grunt1
```
trainerbattle_single TRAINER_GRUNT_AQUA_HIDEOUT_1, AquaHideout_1F_Text_Grunt1Intro, AquaHideout_1F_Text_Grunt1Defeat, AquaHideout_1F_EventScript_Grunt1Defeated
msgbox AquaHideout_1F_Text_Grunt1PostBattle, MSGBOX_AUTOCLOSE
end
```
### AquaHideout_1F_EventScript_Grunt1Defeated
```
msgbox AquaHideout_1F_Text_Grunt1PostBattle, MSGBOX_DEFAULT
release
end
```

## Texts (9)
### AquaHideout_1F_Text_OurBossIsSnatchingSomething
```
What? What? What do you want with \nTEAM AQUA?\pOur BOSS isn't here! He's gone off to\nsnatch something important!\p… …\nWhere did he go?\pWahaha! Do you really think I'd tell\nyou something that crucial?$
```
### AquaHideout_1F_Text_WhereMightMagmaHideoutBe
```
What? What?\nAre you a TEAM MAGMA grunt?\pI hear that TEAM MAGMA is trying to\nawaken an awesome POKéMON at their\lHIDEOUT.\pBut where might their HIDEOUT be?$
```
### AquaHideout_1F_Text_BossWentToJackASubmarine
```
What? What? What do you want with \nTEAM AQUA?\pOur BOSS isn't here!\nHe's gone off to jack a submarine!\p… …\nWhere did he go?\pWahaha! Do you really think I'd tell\nyou something that crucial?$
```
### AquaHideout_1F_Text_BossIsOnRoute122
```
What? What? What do you want with \nTEAM AQUA?\pOur BOSS isn't here! He's on his way to\nMT. PYRE on ROUTE 122!\p… …\nWhy did he go?\pWahaha! Do you really think I'd tell\nyou something that crucial?$
```
### AquaHideout_1F_Text_TeamMagmaAtMtChimney
```
What? What?\nAre you a TEAM MAGMA grunt?\pI hear that TEAM MAGMA is after\nan awesome POKéMON at MT. CHIMNEY.\pBut what is that POKéMON like?$
```
### AquaHideout_1F_Text_BossIsInSlateportCity
```
What? What? What do you want with\nTEAM AQUA?\pOur BOSS isn't here!\nHe's on his way to SLATEPORT CITY!\p… …\nWhy did he go?\pWahaha! Do you really think I'd tell\nyou something that crucial?$
```
### AquaHideout_1F_Text_Grunt1Intro
```
Ayiyiyi!\nSuspicious character spotted!$
```
### AquaHideout_1F_Text_Grunt1Defeat
```
Grrrrr…\nI lost it!$
```
### AquaHideout_1F_Text_Grunt1PostBattle
```
I took the loss for the TEAM,\nbut I did my job…$
```

# FallarborTown_CozmosHouse

## Metadata
- **id**: `MAP_FALLARBOR_TOWN_COZMOS_HOUSE`
- **layout**: `LAYOUT_HOUSE1`
- **music**: `MUS_FALLARBOR`
- **region_map_section**: `MAPSEC_FALLARBOR_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 6,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `FallarborTown_CozmosHouse_EventScript_ProfCozmo` | `FLAG_HIDE_FALLARBOR_HOUSE_PROF_COZMO` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 5,6 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `FallarborTown_CozmosHouse_EventScript_CozmosWife` | `0` |

## Warps (2)
- #0 (3,8) → `MAP_FALLARBOR_TOWN` warp #3
- #1 (4,8) → `MAP_FALLARBOR_TOWN` warp #3

## Referenced flags (3)
- `FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY`
- `FLAG_RECEIVED_TM_RETURN`
- `FLAG_TEMP_2`

## Referenced variables (2)
- `VAR_0x8004`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayerHandedOverTheItem`

## Scripts (9)
### FallarborTown_CozmosHouse_EventScript_ProfCozmo
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_TM_RETURN, FallarborTown_CozmosHouse_EventScript_GaveMeteorite
checkitem ITEM_METEORITE
goto_if_eq VAR_RESULT, TRUE, FallarborTown_CozmosHouse_EventScript_PlayerHasMeteorite
msgbox FallarborTown_CozmosHouse_Text_MeteoriteWillNeverBeMineNow, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_PlayerHasMeteorite
```
call_if_unset FLAG_TEMP_2, FallarborTown_CozmosHouse_EventScript_NoticeMeteorite
call_if_set FLAG_TEMP_2, FallarborTown_CozmosHouse_EventScript_AskForMeteorite
goto_if_eq VAR_RESULT, NO, FallarborTown_CozmosHouse_EventScript_DeclineGiveMeteorite
msgbox FallarborTown_CozmosHouse_Text_PleaseUseThisTM, MSGBOX_DEFAULT
giveitem ITEM_TM_RETURN
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setvar VAR_0x8004, ITEM_METEORITE
call Common_EventScript_PlayerHandedOverTheItem
setflag FLAG_RECEIVED_TM_RETURN
msgbox FallarborTown_CozmosHouse_Text_ReallyGoingToHelpMyResearch, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_NoticeMeteorite
```
msgbox FallarborTown_CozmosHouse_Text_MeteoriteWillNeverBeMineNow, MSGBOX_DEFAULT
msgbox FallarborTown_CozmosHouse_Text_IsThatMeteoriteMayIHaveIt, MSGBOX_YESNO
return
```
### FallarborTown_CozmosHouse_EventScript_AskForMeteorite
```
msgbox FallarborTown_CozmosHouse_Text_MayIHaveMeteorite, MSGBOX_YESNO
return
```
### FallarborTown_CozmosHouse_EventScript_DeclineGiveMeteorite
```
setflag FLAG_TEMP_2
msgbox FallarborTown_CozmosHouse_Text_CrushedWithDisappointment, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_GaveMeteorite
```
msgbox FallarborTown_CozmosHouse_Text_ReallyGoingToHelpMyResearch, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_CozmosWife
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_TM_RETURN, FallarborTown_CozmosHouse_EventScript_CozmoIsHappy
goto_if_set FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY, FallarborTown_CozmosHouse_EventScript_CozmoIsSad
msgbox FallarborTown_CozmosHouse_Text_CozmoWentToMeteorFalls, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_CozmoIsSad
```
msgbox FallarborTown_CozmosHouse_Text_FeelSorryForCozmo, MSGBOX_DEFAULT
release
end
```
### FallarborTown_CozmosHouse_EventScript_CozmoIsHappy
```
msgbox FallarborTown_CozmosHouse_Text_CozmoIsSoHappy, MSGBOX_DEFAULT
release
end
```

## Texts (9)
### FallarborTown_CozmosHouse_Text_MeteoriteWillNeverBeMineNow
```
PROF. COZMO: Oh…\nI never should have let myself be\lconned into telling TEAM MAGMA where\lyou can find METEORITES…\pThat METEORITE from METEOR FALLS…\nIt's never going to be mine now…$
```
### FallarborTown_CozmosHouse_Text_IsThatMeteoriteMayIHaveIt
```
Oh!\nHah?\pThat item…\pCould it be?\pIs it the METEORITE that TEAM MAGMA\ntook from METEOR FALLS?\pPlease, may I have it?\pI'm not asking for it for free.\nHow about in exchange for this TM?$
```
### FallarborTown_CozmosHouse_Text_PleaseUseThisTM
```
PROF. COZMO: This TM, it represents\nmy feeling of gratitude.\lPlease use it!$
```
### FallarborTown_CozmosHouse_Text_ReallyGoingToHelpMyResearch
```
PROF. COZMO: Oh, I can't believe it.\nThis is really, really great!\pThis is really going to help my research!$
```
### FallarborTown_CozmosHouse_Text_CrushedWithDisappointment
```
PROF. COZMO: Oh, but…\nI'm crushed with disappointment…$
```
### FallarborTown_CozmosHouse_Text_MayIHaveMeteorite
```
PROF. COZMO: Please, may I have that\nMETEORITE?\pI'm not asking for it for free.\nHow about in exchange for this TM?$
```
### FallarborTown_CozmosHouse_Text_CozmoWentToMeteorFalls
```
PROF. COZMO went off to METEOR FALLS\non ROUTE 114 with some people from\lTEAM MAGMA.$
```
### FallarborTown_CozmosHouse_Text_FeelSorryForCozmo
```
Poor PROF. COZMO…\nHe's so depressed… I feel sorry for him.$
```
### FallarborTown_CozmosHouse_Text_CozmoIsSoHappy
```
Look at PROF. COZMO…\nHe's so happy! I think it's cute.$
```

# Route111_WinstrateFamilysHouse

## Metadata
- **id**: `MAP_ROUTE111_WINSTRATE_FAMILYS_HOUSE`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_ROUTE_111`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_WINSTRATE_HOUSE_VIVI` | `OBJ_EVENT_GFX_LASS` | 7,5 | `MOVEMENT_TYPE_FACE_LEFT` | `Route111_WinstrateFamilysHouse_EventScript_Vivi` | `0` |
| `LOCALID_WINSTRATE_HOUSE_VICTOR` | `OBJ_EVENT_GFX_MAN_1` | 4,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route111_WinstrateFamilysHouse_EventScript_Victor` | `0` |
| `LOCALID_WINSTRATE_HOUSE_VICTORIA` | `OBJ_EVENT_GFX_POKEFAN_F` | 7,4 | `MOVEMENT_TYPE_FACE_LEFT` | `Route111_WinstrateFamilysHouse_EventScript_Victoria` | `0` |
| `LOCALID_WINSTRATE_HOUSE_VICKY` | `OBJ_EVENT_GFX_EXPERT_F` | 4,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route111_WinstrateFamilysHouse_EventScript_Vicky` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_ROUTE111` warp #0
- #1 (4,7) → `MAP_ROUTE111` warp #0

## Referenced flags (2)
- `FLAG_RECEIVED_MACHO_BRACE`
- `FLAG_TEMP_4`

## Referenced variables (2)
- `VAR_0x8008`
- `VAR_RESULT`

## Scripts (7)
### Route111_WinstrateFamilysHouse_EventScript_Victor
```
lock
faceplayer
setvar VAR_0x8008, LOCALID_WINSTRATE_HOUSE_VICTOR
msgbox Route111_WinstrateFamilysHouse_Text_MySonIsStrongerThanYou, MSGBOX_DEFAULT
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_Victoria
```
lock
faceplayer
setvar VAR_0x8008, LOCALID_WINSTRATE_HOUSE_VICTORIA
goto_if_set FLAG_RECEIVED_MACHO_BRACE, Route111_WinstrateFamilysHouse_EventScript_ReceivedMachoBrace
msgbox Route111_WinstrateFamilysHouse_Text_LikeYouToHaveMachoBrace, MSGBOX_DEFAULT
giveitem ITEM_MACHO_BRACE
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_MACHO_BRACE
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_ReceivedMachoBrace
```
msgbox Route111_WinstrateFamilysHouse_Text_PassionateAboutBattles, MSGBOX_DEFAULT
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_Vivi
```
lock
faceplayer
setvar VAR_0x8008, LOCALID_WINSTRATE_HOUSE_VIVI
msgbox Route111_WinstrateFamilysHouse_Text_StrongerFamilyMembers, MSGBOX_DEFAULT
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_Vicky
```
lock
faceplayer
setvar VAR_0x8008, LOCALID_WINSTRATE_HOUSE_VICKY
goto_if_set FLAG_TEMP_4, Route111_WinstrateFamilysHouse_EventScript_AlreadySpokenTo
msgbox Route111_WinstrateFamilysHouse_Text_GrandsonStrong, MSGBOX_DEFAULT
setflag FLAG_TEMP_4
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_AlreadySpokenTo
```
msgbox Route111_WinstrateFamilysHouse_Text_GrandsonStrongShort, MSGBOX_DEFAULT
goto Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
end
```
### Route111_WinstrateFamilysHouse_EventScript_FaceOriginalDirection
```
closemessage
applymovement VAR_0x8008, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```

## Texts (6)
### Route111_WinstrateFamilysHouse_Text_MySonIsStrongerThanYou
```
You're the first TRAINER I've seen who\ndeploys POKéMON so masterfully.\pBut, I should tell you--my son is\nstronger than you.\pHe even took the POKéMON LEAGUE\nchallenge, I'll have you know.$
```
### Route111_WinstrateFamilysHouse_Text_LikeYouToHaveMachoBrace
```
We use this MACHO BRACE to more\neffectively strengthen our POKéMON\lin training.\pSince you've beaten all of us here,\nI don't know if you need it, but we\lwould like you to have our MACHO BRACE.$
```
### Route111_WinstrateFamilysHouse_Text_PassionateAboutBattles
```
When it comes to POKéMON battles,\nwe tend to be pretty passionate.$
```
### Route111_WinstrateFamilysHouse_Text_StrongerFamilyMembers
```
Mommy is stronger than Daddy.\pI'm stronger than Mommy.\pAnd Grandma's stronger than me!\pBut my big brother is even stronger\nthan Grandma.$
```
### Route111_WinstrateFamilysHouse_Text_GrandsonStrong
```
There's no question that you're strong.\pBut if you were to battle my grandson,\nyou'd end up crying in frustration.\pHe's much stronger than any TRAINER\nour family knows.\pHe must be challenging the POKéMON\nLEAGUE CHAMPION by now.\pKnowing my grandson, he could be the\nCHAMPION already!$
```
### Route111_WinstrateFamilysHouse_Text_GrandsonStrongShort
```
My grandson must be challenging the\nPOKéMON LEAGUE CHAMPION by now.\pKnowing my grandson, he could be the\nCHAMPION already!$
```

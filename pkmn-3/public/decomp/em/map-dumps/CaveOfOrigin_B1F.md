# CaveOfOrigin_B1F

## Metadata
- **id**: `MAP_CAVE_OF_ORIGIN_B1F`
- **layout**: `LAYOUT_CAVE_OF_ORIGIN_B1F`
- **music**: `MUS_NONE`
- **region_map_section**: `MAPSEC_CAVE_OF_ORIGIN`
- **weather**: `WEATHER_FOG_HORIZONTAL`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_CAVE_OF_ORIGIN_WALLACE` | `OBJ_EVENT_GFX_WALLACE` | 9,13 | `MOVEMENT_TYPE_FACE_UP` | `CaveOfOrigin_B1F_EventScript_Wallace` | `FLAG_HIDE_CAVE_OF_ORIGIN_B1F_WALLACE` |

## Warps (1)
- #0 (9,3) → `MAP_CAVE_OF_ORIGIN_1F` warp #1

## Referenced flags (2)
- `FLAG_HIDE_SKY_PILLAR_WALLACE`
- `FLAG_WALLACE_GOES_TO_SKY_PILLAR`

## Referenced variables (2)
- `VAR_RESULT`
- `VAR_SOOTOPOLIS_CITY_STATE`

## Scripts (6)
### CaveOfOrigin_B1F_EventScript_Wallace
```
lock
faceplayer
msgbox CaveOfOrigin_B1F_Text_WallaceStory, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_CAVE_OF_ORIGIN_WALLACE, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 60
playse SE_PIN
applymovement LOCALID_CAVE_OF_ORIGIN_WALLACE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_CAVE_OF_ORIGIN_WALLACE, Common_Movement_Delay48
waitmovement 0
delay 30
applymovement LOCALID_CAVE_OF_ORIGIN_WALLACE, Common_Movement_FacePlayer
waitmovement 0
message CaveOfOrigin_B1F_Text_WhereIsRayquaza
waitmessage
goto CaveOfOrigin_B1F_EventScript_WheresRayquaza
```
### CaveOfOrigin_B1F_EventScript_WheresRayquaza
```
multichoice 0, 0, MULTI_WHERES_RAYQUAZA, FALSE
switch VAR_RESULT
case 0, CaveOfOrigin_B1F_EventScript_AtCaveOfOrigin
case 1, CaveOfOrigin_B1F_EventScript_AtMtPyre
case 2, CaveOfOrigin_B1F_EventScript_AtSkyPillar
case 3, CaveOfOrigin_B1F_EventScript_DontRemember
goto CaveOfOrigin_B1F_EventScript_DontRemember
end
```
### CaveOfOrigin_B1F_EventScript_AtCaveOfOrigin
```
message CaveOfOrigin_B1F_Text_ButWereInCaveOfOrigin
waitmessage
goto CaveOfOrigin_B1F_EventScript_WheresRayquaza
```
### CaveOfOrigin_B1F_EventScript_AtMtPyre
```
message CaveOfOrigin_B1F_Text_OldLadyDidntMentionThat
waitmessage
goto CaveOfOrigin_B1F_EventScript_WheresRayquaza
```
### CaveOfOrigin_B1F_EventScript_DontRemember
```
message CaveOfOrigin_B1F_Text_CantYouRememberSomehow
waitmessage
goto CaveOfOrigin_B1F_EventScript_WheresRayquaza
```
### CaveOfOrigin_B1F_EventScript_AtSkyPillar
```
msgbox CaveOfOrigin_B1F_Text_WellHeadToSkyPillar, MSGBOX_DEFAULT
closemessage
playse SE_EXIT
fadescreenspeed FADE_TO_BLACK, 4
setflag FLAG_WALLACE_GOES_TO_SKY_PILLAR
setvar VAR_SOOTOPOLIS_CITY_STATE, 3
removeobject LOCALID_CAVE_OF_ORIGIN_WALLACE
clearflag FLAG_HIDE_SKY_PILLAR_WALLACE
fadescreen FADE_FROM_BLACK
release
end
```

## Texts (6)
### CaveOfOrigin_B1F_Text_WallaceStory
```
Ah, so you are {PLAYER}{KUN}?\nI've heard tales of your exploits.\pMy name is WALLACE.\pI was once the GYM LEADER of\nSOOTOPOLIS, but something came up.\pSo now, I've entrusted my mentor JUAN\nwith the GYM's operation.\p… … … … … …\n… … … … … …\pGROUDON and KYOGRE, the two POKéMON\nwreaking havoc here, are considered\lto be super-ancient POKéMON.\pBut there aren't just two super-\nancient POKéMON.\pThere is one more somewhere.\pSomewhere, there is a super-\nancient POKéMON named RAYQUAZA.\pIt's said that it was RAYQUAZA that\nbecalmed the two combatants in\lthe distant past.\pBut even I have no clue as to\nRAYQUAZA's whereabouts…$
```
### CaveOfOrigin_B1F_Text_WhereIsRayquaza
```
WALLACE: {PLAYER}{KUN}, do you perhaps\nknow where RAYQUAZA is now?\pIf you do, please tell me.$
```
### CaveOfOrigin_B1F_Text_ButWereInCaveOfOrigin
```
WALLACE: The CAVE OF ORIGIN?\pBut that's right here!\nI need you to do better than that!\pPlease, I need you to think about\nwhere RAYQUAZA might be right now.$
```
### CaveOfOrigin_B1F_Text_OldLadyDidntMentionThat
```
WALLACE: MT. PYRE?\pBut when I met the old lady there\nearlier, she made no mention of it.\pI very much doubt that the old lady\nwould try to hide something from me…\p{PLAYER}{KUN}, could you think about this\nmore carefully for me?$
```
### CaveOfOrigin_B1F_Text_CantYouRememberSomehow
```
WALLACE: Huh? You don't remember?\nHmm… That's a problem…\pCan't you remember somehow?$
```
### CaveOfOrigin_B1F_Text_WellHeadToSkyPillar
```
WALLACE: The SKY PILLAR?\pThat's it!\nIt must be the SKY PILLAR!\p{PLAYER}{KUN}, there's not a moment to lose!\nWe'll head to the SKY PILLAR right away!$
```

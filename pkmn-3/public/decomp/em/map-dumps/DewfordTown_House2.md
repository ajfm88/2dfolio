# DewfordTown_House2

## Metadata
- **id**: `MAP_DEWFORD_TOWN_HOUSE2`
- **layout**: `LAYOUT_HOUSE4`
- **music**: `MUS_DEWFORD`
- **region_map_section**: `MAPSEC_DEWFORD_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_3` | 6,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `DewfordTown_House2_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 2,3 | `MOVEMENT_TYPE_LOOK_AROUND` | `DewfordTown_House2_EventScript_Boy` | `0` |

## Warps (2)
- #0 (3,8) → `MAP_DEWFORD_TOWN` warp #4
- #1 (4,8) → `MAP_DEWFORD_TOWN` warp #4

## Referenced flags (1)
- `FLAG_RECEIVED_SILK_SCARF`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (4)
### DewfordTown_House2_EventScript_Man
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_SILK_SCARF, DewfordTown_House2_EventScript_ExplainSilkScarf
msgbox DewfordTown_House2_Text_WantYouToHaveSilkScarf, MSGBOX_DEFAULT
giveitem ITEM_SILK_SCARF
goto_if_eq VAR_RESULT, FALSE, DewfordTown_House2_EventScript_NoRoomForScarf
setflag FLAG_RECEIVED_SILK_SCARF
release
end
```
### DewfordTown_House2_EventScript_NoRoomForScarf
```
msgbox DewfordTown_House2_Text_NoRoom, MSGBOX_DEFAULT
release
end
```
### DewfordTown_House2_EventScript_ExplainSilkScarf
```
msgbox DewfordTown_House2_Text_ExplainSilkScarf, MSGBOX_DEFAULT
release
end
```
### DewfordTown_House2_EventScript_Boy
```
msgbox DewfordTown_House2_Text_BrawlySoCool, MSGBOX_NPC
end
```

## Texts (4)
### DewfordTown_House2_Text_WantYouToHaveSilkScarf
```
Gorge your eyes on this!\pIt's a SILK SCARF. It's right at the\ncutting edge of fashion, yeah!\pOh, I can see your eyes twinkling!\nYou appreciate my dazzling style!\pOh, you're a delight!\nHere you go. I want you to have it!$
```
### DewfordTown_House2_Text_NoRoom
```
Oh, you don't have room?\pNow, listen tight, this SCARF is a must-\nhave! Why, I would sell all my items\lin order to get it!$
```
### DewfordTown_House2_Text_ExplainSilkScarf
```
The SILK SCARF raises the power of\nNORMAL-type moves.\pIt's a marvelous SCARF that will go\nwith almost all POKéMON!$
```
### DewfordTown_House2_Text_BrawlySoCool
```
Wow, you bothered to cross the sea\nto visit DEWFORD?\pDid you maybe come here because you\nheard about BRAWLY?\pHe's so cool…\nEveryone idolizes him.$
```

# MossdeepCity_House3

## Metadata
- **id**: `MAP_MOSSDEEP_CITY_HOUSE3`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MOSSDEEP_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_FISHERMAN` | 4,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `MossdeepCity_House3_EventScript_SuperRodFisherman` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_MOSSDEEP_CITY` warp #5
- #1 (4,7) → `MAP_MOSSDEEP_CITY` warp #5

## Referenced flags (1)
- `FLAG_RECEIVED_SUPER_ROD`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (3)
### MossdeepCity_House3_EventScript_SuperRodFisherman
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_SUPER_ROD, MossdeepCity_House3_EventScript_ReceivedSuperRod
msgbox MossdeepCity_House3_Text_YouWantSuperRod, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MossdeepCity_House3_EventScript_DeclineSuperRod
msgbox MossdeepCity_House3_Text_SuperRodIsSuper, MSGBOX_DEFAULT
giveitem ITEM_SUPER_ROD
setflag FLAG_RECEIVED_SUPER_ROD
msgbox MossdeepCity_House3_Text_TryDroppingRodInWater, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_House3_EventScript_ReceivedSuperRod
```
msgbox MossdeepCity_House3_Text_GoAfterSeafloorPokemon, MSGBOX_DEFAULT
release
end
```
### MossdeepCity_House3_EventScript_DeclineSuperRod
```
msgbox MossdeepCity_House3_Text_DontYouLikeToFish, MSGBOX_DEFAULT
release
end
```

## Texts (5)
### MossdeepCity_House3_Text_YouWantSuperRod
```
Hey there, TRAINER!\nA SUPER ROD really is super!\pSay all you want, but this baby can\ncatch POKéMON off the seafloor!\pWhat do you think?\nYou want it, don't you?$
```
### MossdeepCity_House3_Text_SuperRodIsSuper
```
You bet, you bet!\nAfter all, a SUPER ROD is really super!$
```
### MossdeepCity_House3_Text_TryDroppingRodInWater
```
If there's any water, try dropping in\nyour ROD and see what bites!$
```
### MossdeepCity_House3_Text_DontYouLikeToFish
```
Hunh?\nDon't you like to fish?$
```
### MossdeepCity_House3_Text_GoAfterSeafloorPokemon
```
Go after the seafloor POKéMON with\nyour SUPER ROD.$
```

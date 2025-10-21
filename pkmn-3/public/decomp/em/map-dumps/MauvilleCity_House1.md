# MauvilleCity_House1

## Metadata
- **id**: `MAP_MAUVILLE_CITY_HOUSE1`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 4,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_House1_EventScript_RockSmashDude` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_MAUVILLE_CITY` warp #4
- #1 (4,7) → `MAP_MAUVILLE_CITY` warp #4

## Referenced flags (2)
- `FLAG_HIDE_ROUTE_111_ROCK_SMASH_TIP_GUY`
- `FLAG_RECEIVED_HM_ROCK_SMASH`

## Scripts (2)
### MauvilleCity_House1_EventScript_RockSmashDude
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_HM_ROCK_SMASH, MauvilleCity_House1_EventScript_ReceivedRockSmash
msgbox MauvilleCity_House1_Text_ImRockSmashDudeTakeThis, MSGBOX_DEFAULT
giveitem ITEM_HM_ROCK_SMASH
setflag FLAG_RECEIVED_HM_ROCK_SMASH
setflag FLAG_HIDE_ROUTE_111_ROCK_SMASH_TIP_GUY
msgbox MauvilleCity_House1_Text_ExplainRockSmash, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_House1_EventScript_ReceivedRockSmash
```
msgbox MauvilleCity_House1_Text_MonCanFlyOutOfSmashedRock, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### MauvilleCity_House1_Text_ImRockSmashDudeTakeThis
```
Woohoo!\pI hear people call me the ROCK SMASH\nGUY, but I find that sort of degrading.\pI think I deserve a bit more respect,\nlike maybe the ROCK SMASH DUDE.\pWoohoo!\pAnyways, your POKéMON look pretty\nstrong.\pI like that!\nHere, take this HIDDEN MACHINE!$
```
### MauvilleCity_House1_Text_ExplainRockSmash
```
That HM contains ROCK SMASH.\pIf you come across large boulders\nthat block your path…\pWell, use that HM move and smash\nthem right out of your way!\pYes, sir! Smash rocks aside, I say!\nWoohoo!$
```
### MauvilleCity_House1_Text_MonCanFlyOutOfSmashedRock
```
Oh, yes, if you smash a rock, a POKéMON\ncould come flying out of hiding.\pWoohoo!$
```

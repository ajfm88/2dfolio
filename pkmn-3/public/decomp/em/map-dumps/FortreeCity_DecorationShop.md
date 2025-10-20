# FortreeCity_DecorationShop

## Metadata
- **id**: `MAP_FORTREE_CITY_DECORATION_SHOP`
- **layout**: `LAYOUT_FORTREE_CITY_DECORATION_SHOP`
- **music**: `MUS_FORTREE`
- **region_map_section**: `MAPSEC_FORTREE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 6,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `FortreeCity_DecorationShop_EventScript_PokefanM` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_3` | 0,4 | `MOVEMENT_TYPE_FACE_LEFT` | `FortreeCity_DecorationShop_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,2 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_DecorationShop_EventScript_ClerkDesks` | `0` |
| `` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 6,2 | `MOVEMENT_TYPE_FACE_DOWN` | `FortreeCity_DecorationShop_EventScript_ClerkChairs` | `0` |

## Warps (2)
- #0 (3,5) → `MAP_FORTREE_CITY` warp #8
- #1 (4,5) → `MAP_FORTREE_CITY` warp #8

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (6)
### FortreeCity_DecorationShop_EventScript_PokefanM
```
msgbox FortreeCity_DecorationShop_Text_MerchandiseSentToPC, MSGBOX_NPC
end
```
### FortreeCity_DecorationShop_EventScript_Girl
```
msgbox FortreeCity_DecorationShop_Text_BuyingDeskForDolls, MSGBOX_NPC
end
```
### FortreeCity_DecorationShop_EventScript_ClerkDesks
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemartdecoration FortreeCity_DecorationShop_PokemartDecor_Desks
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### FortreeCity_DecorationShop_PokemartDecor_Desks
```
pokemartlistend
```
### FortreeCity_DecorationShop_EventScript_ClerkChairs
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemartdecoration FortreeCity_DecorationShop_PokemartDecor_Chairs
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### FortreeCity_DecorationShop_PokemartDecor_Chairs
```
pokemartlistend
```

## Texts (2)
### FortreeCity_DecorationShop_Text_MerchandiseSentToPC
```
Merchandise you buy here is sent to\nyour own PC.\pThat's fantastic! I wish they could\nalso deliver me home like that.$
```
### FortreeCity_DecorationShop_Text_BuyingDeskForDolls
```
I'm buying a pretty desk and I'm\nputting my cute DOLLS on it.\pIf I don't, when I decorate my\nSECRET BASE, my DOLLS will get\ldirty or poked with splinters.$
```

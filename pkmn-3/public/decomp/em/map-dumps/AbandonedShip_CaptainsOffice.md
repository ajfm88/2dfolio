# AbandonedShip_CaptainsOffice

## Metadata
- **id**: `MAP_ABANDONED_SHIP_CAPTAINS_OFFICE`
- **layout**: `LAYOUT_ABANDONED_SHIP_CAPTAINS_OFFICE`
- **music**: `MUS_ABANDONED_SHIP`
- **region_map_section**: `MAPSEC_ABANDONED_SHIP`
- **weather**: `WEATHER_SHADE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 3,4 | `MOVEMENT_TYPE_FACE_DOWN` | `AbandonedShip_CaptainsOffice_EventScript_CaptSternAide` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 0,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `AbandonedShip_CaptainsOffice_EventScript_ItemStorageKey` | `FLAG_ITEM_ABANDONED_SHIP_CAPTAINS_OFFICE_STORAGE_KEY` |

## Warps (2)
- #0 (7,6) → `MAP_ABANDONED_SHIP_DECK` warp #4
- #1 (8,6) → `MAP_ABANDONED_SHIP_DECK` warp #4

## Referenced flags (2)
- `FLAG_EXCHANGED_SCANNER`
- `FLAG_ITEM_ABANDONED_SHIP_HIDDEN_FLOOR_ROOM_2_SCANNER`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (3)
### AbandonedShip_CaptainsOffice_EventScript_CaptSternAide
```
lock
faceplayer
goto_if_set FLAG_EXCHANGED_SCANNER, AbandonedShip_CaptainsOffice_EventScript_ThisIsSSCactus
checkitem ITEM_SCANNER
goto_if_eq VAR_RESULT, TRUE, AbandonedShip_CaptainsOffice_EventScript_CanYouDeliverScanner
goto_if_set FLAG_ITEM_ABANDONED_SHIP_HIDDEN_FLOOR_ROOM_2_SCANNER, AbandonedShip_CaptainsOffice_EventScript_ThisIsSSCactus
msgbox AbandonedShip_CaptainsOffice_Text_NoSuccessFindingScanner, MSGBOX_DEFAULT
release
end
```
### AbandonedShip_CaptainsOffice_EventScript_CanYouDeliverScanner
```
msgbox AbandonedShip_CaptainsOffice_Text_OhCanYouDeliverScanner, MSGBOX_DEFAULT
release
end
```
### AbandonedShip_CaptainsOffice_EventScript_ThisIsSSCactus
```
msgbox AbandonedShip_CaptainsOffice_Text_ThisIsSSCactus, MSGBOX_DEFAULT
release
end
```

## Texts (3)
### AbandonedShip_CaptainsOffice_Text_NoSuccessFindingScanner
```
I'm investigating this ship on behalf\nof CAPT. STERN.\pHe also asked me to find a SCANNER,\nbut I haven't had any success…$
```
### AbandonedShip_CaptainsOffice_Text_OhCanYouDeliverScanner
```
Oh! That's a SCANNER!\pListen, can I get you to deliver that\nto CAPT. STERN?\pI want to investigate this ship a\nlittle more.$
```
### AbandonedShip_CaptainsOffice_Text_ThisIsSSCactus
```
This ship is called S.S. CACTUS.\nIt seems to be from an earlier era.$
```

# LilycoveCity_DepartmentStoreRooftop

## Metadata
- **id**: `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_ROOFTOP`
- **layout**: `LAYOUT_LILYCOVE_CITY_DEPARTMENT_STORE_ROOFTOP`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_2` | 4,4 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_DepartmentStoreRooftop_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 7,5 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `LilycoveCity_DepartmentStoreRooftop_EventScript_ThirstyMan` | `0` |
| `` | `OBJ_EVENT_GFX_ROOFTOP_SALE_WOMAN` | 6,1 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_DepartmentStoreRooftop_EventScript_SaleWoman` | `FLAG_HIDE_LILYCOVE_DEPARTMENT_STORE_ROOFTOP_SALE_WOMAN` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 15,5 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_DepartmentStoreRooftop_EventScript_SubstituteTutor` | `0` |

## Warps (1)
- #0 (13,3) → `MAP_LILYCOVE_CITY_DEPARTMENT_STORE_5F` warp #2

## BG events / signs (2)
- (9,1) [sign] → `LilycoveCity_DepartmentStoreRooftop_EventScript_VendingMachine`
- (10,1) [sign] → `LilycoveCity_DepartmentStoreRooftop_EventScript_VendingMachine`

## Referenced flags (1)
- `FLAG_HIDE_LILYCOVE_DEPARTMENT_STORE_ROOFTOP_SALE_WOMAN`

## Referenced variables (6)
- `VAR_1`
- `VAR_2`
- `VAR_3`
- `VAR_RESULT`
- `VAR_TEMP_0`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`
- `gText_PutItemInPocket`
- `gText_TheBagIsFull`

## Scripts (25)
### LilycoveCity_DepartmentStoreRooftop_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LilycoveCity_DepartmentStoreRooftop_OnTransition
```
### LilycoveCity_DepartmentStoreRooftop_OnTransition
```
getpokenewsactive POKENEWS_LILYCOVE
call_if_eq VAR_RESULT, TRUE, LilycoveCity_DepartmentStoreRooftop_EventScript_ShowSaleWoman
call_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStoreRooftop_EventScript_HideSaleWoman
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ShowSaleWoman
```
clearflag FLAG_HIDE_LILYCOVE_DEPARTMENT_STORE_ROOFTOP_SALE_WOMAN
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_HideSaleWoman
```
setflag FLAG_HIDE_LILYCOVE_DEPARTMENT_STORE_ROOFTOP_SALE_WOMAN
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_SaleWoman
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemartdecoration LilycoveCity_DepartmentStoreRooftop_PokemartDecor_ClearOutSale
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStoreRooftop_PokemartDecor_ClearOutSale
```
release
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_Man
```
lock
faceplayer
getpokenewsactive POKENEWS_LILYCOVE
call_if_eq VAR_RESULT, TRUE, LilycoveCity_DepartmentStoreRooftop_EventScript_ManClearOutSale
msgbox LilycoveCity_DepartmentStoreRooftop_Text_SetDatesForClearOutSales, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ManClearOutSale
```
msgbox LilycoveCity_DepartmentStoreRooftop_Text_BeenWaitingForClearOutSale, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ThirstyMan
```
msgbox LilycoveCity_DepartmentStoreRooftop_Text_BoneDryThirsty, MSGBOX_NPC
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_VendingMachine
```
lockall
message LilycoveCity_DepartmentStoreRooftop_Text_WhichDrinkWouldYouLike
waitmessage
showmoneybox 0, 0
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseDrink
```
multichoice 16, 0, MULTI_VENDING_MACHINE, FALSE
copyvar VAR_TEMP_1, VAR_RESULT
switch VAR_TEMP_1
case 0, LilycoveCity_DepartmentStoreRooftop_EventScript_FreshWater
case 1, LilycoveCity_DepartmentStoreRooftop_EventScript_SodaPop
case 2, LilycoveCity_DepartmentStoreRooftop_EventScript_Lemonade
msgbox LilycoveCity_DepartmentStoreRooftop_Text_DecidedAgainstBuyingDrink, MSGBOX_DEFAULT
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ExitVendingMachine
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_FreshWater
```
setvar VAR_TEMP_0, ITEM_FRESH_WATER
goto LilycoveCity_DepartmentStoreRooftop_EventScript_TryBuyDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_SodaPop
```
setvar VAR_TEMP_0, ITEM_SODA_POP
goto LilycoveCity_DepartmentStoreRooftop_EventScript_TryBuyDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_Lemonade
```
setvar VAR_TEMP_0, ITEM_LEMONADE
goto LilycoveCity_DepartmentStoreRooftop_EventScript_TryBuyDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneyFreshWater
```
checkmoney 200
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneySodaPop
```
checkmoney 300
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneyLemonade
```
checkmoney 350
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneyFreshWater
```
removemoney 200
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneySodaPop
```
removemoney 300
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneyLemonade
```
removemoney 350
return
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_TryBuyDrink
```
call_if_eq VAR_TEMP_1, 0, LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneyFreshWater
call_if_eq VAR_TEMP_1, 1, LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneySodaPop
call_if_eq VAR_TEMP_1, 2, LilycoveCity_DepartmentStoreRooftop_EventScript_CheckMoneyLemonade
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStoreRooftop_EventScript_NotEnoughMoneyForDrink
checkitemspace VAR_TEMP_0
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStoreRooftop_EventScript_NoRoomForDrink
call_if_eq VAR_TEMP_1, 0, LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneyFreshWater
call_if_eq VAR_TEMP_1, 1, LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneySodaPop
call_if_eq VAR_TEMP_1, 2, LilycoveCity_DepartmentStoreRooftop_EventScript_RemoveMoneyLemonade
updatemoneybox
bufferitemname STR_VAR_1, VAR_TEMP_0
playse SE_VEND
msgbox LilycoveCity_DepartmentStoreRooftop_Text_CanOfDrinkDroppedDown, MSGBOX_DEFAULT
additem VAR_TEMP_0
bufferitemname STR_VAR_2, VAR_TEMP_0
bufferstdstring STR_VAR_3, STDSTRING_ITEMS
msgbox gText_PutItemInPocket, MSGBOX_DEFAULT
random 64  @ 1/64 chance of an additional drink dropping
goto_if_ne VAR_RESULT, 0, LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseNewDrink
checkitemspace VAR_TEMP_0
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_DepartmentStoreRooftop_EventScript_NoRoomForDrink
playse SE_VEND
msgbox LilycoveCity_DepartmentStoreRooftop_Text_ExtraCanOfDrinkDroppedDown, MSGBOX_DEFAULT
additem VAR_TEMP_0
bufferitemname STR_VAR_2, VAR_TEMP_0
bufferstdstring STR_VAR_3, STDSTRING_ITEMS
msgbox gText_PutItemInPocket, MSGBOX_DEFAULT
random 64  @ 1/64 * the prev 1/64 chance of a third additional drink dropping, ~ 0.02% chance
goto_if_ne VAR_RESULT, 0, LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseNewDrink
checkitemspace VAR_TEMP_0
goto_if_eq VAR_RESULT, 0, LilycoveCity_DepartmentStoreRooftop_EventScript_NoRoomForDrink
playse SE_VEND
msgbox LilycoveCity_DepartmentStoreRooftop_Text_ExtraCanOfDrinkDroppedDown, MSGBOX_DEFAULT
additem VAR_TEMP_0
bufferitemname STR_VAR_2, VAR_TEMP_0
bufferstdstring STR_VAR_3, STDSTRING_ITEMS
msgbox gText_PutItemInPocket, MSGBOX_DEFAULT
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseNewDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseNewDrink
```
message LilycoveCity_DepartmentStoreRooftop_Text_WhichDrinkWouldYouLike
waitmessage
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ChooseDrink
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_NotEnoughMoneyForDrink
```
msgbox LilycoveCity_DepartmentStoreRooftop_Text_NotEnoughMoney, MSGBOX_DEFAULT
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ExitVendingMachine
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_NoRoomForDrink
```
msgbox gText_TheBagIsFull, MSGBOX_DEFAULT
goto LilycoveCity_DepartmentStoreRooftop_EventScript_ExitVendingMachine
end
```
### LilycoveCity_DepartmentStoreRooftop_EventScript_ExitVendingMachine
```
hidemoneybox
releaseall
end
```

## Texts (8)
### LilycoveCity_DepartmentStoreRooftop_Text_SetDatesForClearOutSales
```
Don't they have set dates for their\nclear-out sales?\pI watch TV, but they never show any\ncommercials.$
```
### LilycoveCity_DepartmentStoreRooftop_Text_BeenWaitingForClearOutSale
```
Yes! I've been waiting a long time for\nthis clear-out sale.\pThey have items that you can only get\nhere. I'm going to load up, that I am!$
```
### LilycoveCity_DepartmentStoreRooftop_Text_BoneDryThirsty
```
Ohh… I'm bone-dry thirsty!$
```
### LilycoveCity_DepartmentStoreRooftop_Text_WhichDrinkWouldYouLike
```
It's a VENDING MACHINE.\nWhich drink would you like?$
```
### LilycoveCity_DepartmentStoreRooftop_Text_CanOfDrinkDroppedDown
```
Clang!\pA can of {STR_VAR_1} dropped down.$
```
### LilycoveCity_DepartmentStoreRooftop_Text_ExtraCanOfDrinkDroppedDown
```
Clang!\pScore! An extra can of {STR_VAR_1}\ndropped down!$
```
### LilycoveCity_DepartmentStoreRooftop_Text_NotEnoughMoney
```
Not enough money…$
```
### LilycoveCity_DepartmentStoreRooftop_Text_DecidedAgainstBuyingDrink
```
Decided against buying a drink.$
```

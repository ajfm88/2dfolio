# RustboroCity_DevonCorp_1F

## Metadata
- **id**: `MAP_RUSTBORO_CITY_DEVON_CORP_1F`
- **layout**: `LAYOUT_RUSTBORO_CITY_DEVON_CORP_1F`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_DEVON_EMPLOYEE` | 2,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `RustboroCity_DevonCorp_1F_EventScript_Employee` | `0` |
| `LOCALID_DEVON_CORP_STAIR_GUARD` | `OBJ_EVENT_GFX_DEVON_EMPLOYEE` | 15,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `RustboroCity_DevonCorp_1F_EventScript_StairGuard` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_3` | 5,3 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_DevonCorp_1F_EventScript_Greeter` | `0` |

## Warps (3)
- #0 (5,8) → `MAP_RUSTBORO_CITY` warp #5
- #1 (6,8) → `MAP_RUSTBORO_CITY` warp #6
- #2 (14,1) → `MAP_RUSTBORO_CITY_DEVON_CORP_2F` warp #0

## BG events / signs (2)
- (3,2) [sign] → `RustboroCity_DevonCorp_1F_EventScript_ProductsDisplay`
- (8,2) [sign] → `RustboroCity_DevonCorp_1F_EventScript_RocksMetalDisplay`

## Referenced flags (3)
- `FLAG_DEVON_GOODS_STOLEN`
- `FLAG_RECOVERED_DEVON_GOODS`
- `FLAG_RETURNED_DEVON_GOODS`

## Scripts (14)
### RustboroCity_DevonCorp_1F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, RustboroCity_DevonCorp_1F_OnTransition
```
### RustboroCity_DevonCorp_1F_OnTransition
```
call_if_unset FLAG_RETURNED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_BlockStairs
end
```
### RustboroCity_DevonCorp_1F_EventScript_BlockStairs
```
setobjectxyperm LOCALID_DEVON_CORP_STAIR_GUARD, 14, 2
setobjectmovementtype LOCALID_DEVON_CORP_STAIR_GUARD, MOVEMENT_TYPE_FACE_DOWN
return
```
### RustboroCity_DevonCorp_1F_EventScript_Employee
```
lock
faceplayer
goto_if_set FLAG_RETURNED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_GoodsRecovered
goto_if_set FLAG_DEVON_GOODS_STOLEN, RustboroCity_DevonCorp_1F_EventScript_RobberWasntBright
msgbox RustboroCity_DevonCorp_1F_Text_ThoseShoesAreOurProduct, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_RobberWasntBright
```
msgbox RustboroCity_DevonCorp_1F_Text_RobberWasntVeryBright, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_GoodsRecovered
```
msgbox RustboroCity_DevonCorp_1F_Text_SoundsLikeStolenGoodsRecovered, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_StairGuard
```
lock
faceplayer
goto_if_set FLAG_RETURNED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_AlwaysWelcome
goto_if_set FLAG_RECOVERED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_GotRobbed
goto_if_set FLAG_DEVON_GOODS_STOLEN, RustboroCity_DevonCorp_1F_EventScript_GotRobbed
msgbox RustboroCity_DevonCorp_1F_Text_OnlyAuthorizedPeopleEnter, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_AlwaysWelcome
```
msgbox RustboroCity_DevonCorp_1F_Text_YoureAlwaysWelcomeHere, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_GotRobbed
```
msgbox RustboroCity_DevonCorp_1F_Text_HowCouldWeGetRobbed, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_Greeter
```
lock
faceplayer
goto_if_set FLAG_RETURNED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_WelcomeToDevonCorp
goto_if_set FLAG_RECOVERED_DEVON_GOODS, RustboroCity_DevonCorp_1F_EventScript_StaffGotRobbed
goto_if_set FLAG_DEVON_GOODS_STOLEN, RustboroCity_DevonCorp_1F_EventScript_StaffGotRobbed
msgbox RustboroCity_DevonCorp_1F_Text_WelcomeToDevonCorp, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_WelcomeToDevonCorp
```
msgbox RustboroCity_DevonCorp_1F_Text_WelcomeToDevonCorp, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_StaffGotRobbed
```
msgbox RustboroCity_DevonCorp_1F_Text_StaffGotRobbed, MSGBOX_DEFAULT
release
end
```
### RustboroCity_DevonCorp_1F_EventScript_RocksMetalDisplay
```
msgbox RustboroCity_DevonCorp_1F_Text_RocksMetalDisplay, MSGBOX_SIGN
end
```
### RustboroCity_DevonCorp_1F_EventScript_ProductsDisplay
```
msgbox RustboroCity_DevonCorp_1F_Text_ProductDisplay, MSGBOX_SIGN
end
```

## Texts (10)
### RustboroCity_DevonCorp_1F_Text_WelcomeToDevonCorp
```
Hello and welcome to the DEVON\nCORPORATION.\pWe're proud producers of items and\nmedicine that enhance your life.$
```
### RustboroCity_DevonCorp_1F_Text_StaffGotRobbed
```
One of our research staff stupidly\ngot robbed of an important parcel.$
```
### RustboroCity_DevonCorp_1F_Text_ThoseShoesAreOurProduct
```
Hey, those RUNNING SHOES!\nThey're one of our products!\pIt makes me happy when I see someone\nusing something we made.$
```
### RustboroCity_DevonCorp_1F_Text_RobberWasntVeryBright
```
That stolen parcel…\pWell, sure it's important, but it's not\nanything that anyone can use.\pIn my estimation, that robber must not\nhave been very bright.$
```
### RustboroCity_DevonCorp_1F_Text_SoundsLikeStolenGoodsRecovered
```
It sounds like they've recovered\nthe ripped-off DEVON GOODS.$
```
### RustboroCity_DevonCorp_1F_Text_OnlyAuthorizedPeopleEnter
```
I'm sorry, only authorized people\nare allowed to enter here.$
```
### RustboroCity_DevonCorp_1F_Text_HowCouldWeGetRobbed
```
It's beyond stupid.\nHow could we get robbed?$
```
### RustboroCity_DevonCorp_1F_Text_YoureAlwaysWelcomeHere
```
Hi, there!\nYou're always welcome here!$
```
### RustboroCity_DevonCorp_1F_Text_RocksMetalDisplay
```
Samples of rocks and metal are\ndisplayed in the glass case.\pThere's a panel with some writing\non it…\p“DEVON CORPORATION got its start as\na producer of stones from quarries.\p“The company also produced iron from\nfilings in the sand.\p“From that humble start as a producer\nof raw materials, DEVON developed.\p“DEVON is now a manufacturer of a wide\nrange of industrial products.”$
```
### RustboroCity_DevonCorp_1F_Text_ProductDisplay
```
Prototypes and test products fill\nthe glass display case.\pThere's a panel with a description…\p“In addition to industrial products,\nDEVON now markets sundries and\lpharmaceuticals for better lifestyles.\p“Recently, DEVON has begun marketing\ntools for POKéMON TRAINERS, including\lPOKé BALLS and POKéNAV systems.”$
```

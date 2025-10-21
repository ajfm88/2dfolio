# MauvilleCity_GameCorner

## Metadata
- **id**: `MAP_MAUVILLE_CITY_GAME_CORNER`
- **layout**: `LAYOUT_MAUVILLE_CITY_GAME_CORNER`
- **music**: `MUS_GAME_CORNER`
- **region_map_section**: `MAPSEC_MAUVILLE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (12 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 12,7 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_Woman2` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 16,5 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 11,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_CoinsClerk` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 14,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_PrizeCornerDolls` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 7,3 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 19,4 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_PokefanM` | `0` |
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 20,8 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_GameCorner_EventScript_OldMan` | `0` |
| `` | `OBJ_EVENT_GFX_COOK` | 6,8 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_GameCorner_EventScript_Cook` | `0` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 13,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MauvilleCity_GameCorner_EventScript_PrizeCornerTMs` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 1,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `MauvilleCity_GameCorner_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 9,8 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_GameCorner_EventScript_Maniac` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,6 | `MOVEMENT_TYPE_FACE_LEFT` | `MauvilleCity_GameCorner_EventScript_Woman` | `0` |

## Warps (2)
- #0 (11,10) → `MAP_MAUVILLE_CITY` warp #5
- #1 (12,10) → `MAP_MAUVILLE_CITY` warp #5

## BG events / signs (24)
- (2,6) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine0`
- (2,8) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine1`
- (2,9) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine2`
- (3,7) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine3`
- (3,8) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine4`
- (3,9) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine5`
- (7,6) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine6`
- (7,7) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine7`
- (7,9) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine8`
- (8,6) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine9`
- (8,7) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine10`
- (8,9) [sign] → `MauvilleCity_GameCorner_EventScript_SlotMachine11`
- (14,6) [sign] → `Roulette_EventScript_Table1`
- (15,6) [sign] → `Roulette_EventScript_Table1`
- (14,7) [sign] → `Roulette_EventScript_Table1`
- (15,7) [sign] → `Roulette_EventScript_Table1`
- (14,8) [sign] → `Roulette_EventScript_Table1`
- (15,8) [sign] → `Roulette_EventScript_Table1`
- (18,6) [sign] → `Roulette_EventScript_Table2`
- (19,6) [sign] → `Roulette_EventScript_Table2`
- (18,7) [sign] → `Roulette_EventScript_Table2`
- (19,7) [sign] → `Roulette_EventScript_Table2`
- (18,8) [sign] → `Roulette_EventScript_Table2`
- (19,8) [sign] → `Roulette_EventScript_Table2`

## Referenced flags (2)
- `FLAG_RECEIVED_20_COINS`
- `FLAG_RECEIVED_STARTER_DOLL`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_1`
- `VAR_2`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_STARTER_MON`
- `VAR_TEMP_1`
- `VAR_TEMP_2`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_BagIsFull`
- `Common_EventScript_NoRoomForDecor`

## Scripts (72)
### MauvilleCity_GameCorner_EventScript_CoinsClerk
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_ThisIsMauvilleGameCorner, MSGBOX_DEFAULT
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NeedCoinCase
message MauvilleCity_GameCorner_Text_WereYouLookingForCoins
waitmessage
showmoneybox 0, 0
showcoinsbox 1, 6
goto MauvilleCity_GameCorner_EventScript_ChooseCoinsDefault50
```
### MauvilleCity_GameCorner_EventScript_ChooseCoinsDefault50
```
multichoicedefault 15, 0, MULTI_GAME_CORNER_COINS, 0, FALSE
switch VAR_RESULT
case 0, MauvilleCity_GameCorner_EventScript_Buy50Coins
case 1, MauvilleCity_GameCorner_EventScript_Buy500Coins
goto MauvilleCity_GameCorner_EventScript_CancelBuyCoins
end
```
### MauvilleCity_GameCorner_EventScript_ChooseCoinsDefault500
```
multichoicedefault 15, 0, MULTI_GAME_CORNER_COINS, 1, FALSE
switch VAR_RESULT
case 0, MauvilleCity_GameCorner_EventScript_Buy50Coins
case 1, MauvilleCity_GameCorner_EventScript_Buy500Coins
goto MauvilleCity_GameCorner_EventScript_CancelBuyCoins
end
```
### MauvilleCity_GameCorner_EventScript_Buy50Coins
```
checkcoins VAR_TEMP_1
goto_if_ge VAR_TEMP_1, (MAX_COINS + 1 - 50), MauvilleCity_GameCorner_EventScript_NoRoomForCoins
checkmoney COINS_PRICE_50
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NotEnoughMoney
addcoins 50
removemoney COINS_PRICE_50
updatemoneybox
updatecoinsbox 1, 6
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_ThankYouHereAreYourCoins, MSGBOX_DEFAULT
hidemoneybox
hidecoinsbox 0, 5
release
end
```
### MauvilleCity_GameCorner_EventScript_Buy500Coins
```
checkcoins VAR_TEMP_1
goto_if_ge VAR_TEMP_1, (MAX_COINS + 1 - 500), MauvilleCity_GameCorner_EventScript_NoRoomForCoins
checkmoney COINS_PRICE_500
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NotEnoughMoney
addcoins 500
removemoney COINS_PRICE_500
updatemoneybox
updatecoinsbox 1, 6
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_ThankYouHereAreYourCoins, MSGBOX_DEFAULT
hidemoneybox
hidecoinsbox 0, 5
release
end
```
### MauvilleCity_GameCorner_EventScript_NeedCoinCase
```
msgbox MauvilleCity_GameCorner_Text_NeedCoinCaseForCoins, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_GameCorner_EventScript_NotEnoughMoney
```
msgbox MauvilleCity_GameCorner_Text_DontHaveEnoughMoney, MSGBOX_DEFAULT
hidemoneybox
hidecoinsbox 0, 5
release
end
```
### MauvilleCity_GameCorner_EventScript_CancelBuyCoins
```
msgbox MauvilleCity_GameCorner_Text_DontNeedCoinsThen, MSGBOX_DEFAULT
hidemoneybox
hidecoinsbox 0, 5
release
end
```
### MauvilleCity_GameCorner_EventScript_NoRoomForCoins
```
msgbox MauvilleCity_GameCorner_Text_CoinCaseIsFull, MSGBOX_DEFAULT
hidemoneybox
hidecoinsbox 0, 5
release
end
```
### MauvilleCity_GameCorner_EventScript_PrizeCornerDolls
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_ExchangeCoinsForPrizes, MSGBOX_DEFAULT
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_GameCorner_EventScript_ChooseDollPrizeMessage
release
end
```
### MauvilleCity_GameCorner_EventScript_ChooseDollPrizeMessage
```
message MauvilleCity_GameCorner_Text_WhichPrize
waitmessage
setvar VAR_TEMP_1, 0
showcoinsbox 1, 1
goto MauvilleCity_GameCorner_EventScript_ChooseDollPrize
```
### MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
```
message MauvilleCity_GameCorner_Text_WhichPrize
waitmessage
goto MauvilleCity_GameCorner_EventScript_ChooseDollPrize
```
### MauvilleCity_GameCorner_EventScript_ChooseDollPrize
```
multichoice 12, 0, MULTI_GAME_CORNER_DOLLS, FALSE
switch VAR_RESULT
case 0, MauvilleCity_GameCorner_EventScript_TreeckoDoll
case 1, MauvilleCity_GameCorner_EventScript_TorchicDoll
case 2, MauvilleCity_GameCorner_EventScript_MudkipDoll
case 3, MauvilleCity_GameCorner_EventScript_CancelDollSelect
goto MauvilleCity_GameCorner_EventScript_CancelDollSelect
end
```
### MauvilleCity_GameCorner_EventScript_TreeckoDoll
```
setvar VAR_TEMP_1, 1
bufferdecorationname STR_VAR_1, DECOR_TREECKO_DOLL
goto MauvilleCity_GameCorner_EventScript_ConfirmDollPrize
```
### MauvilleCity_GameCorner_EventScript_TorchicDoll
```
setvar VAR_TEMP_1, 2
bufferdecorationname STR_VAR_1, DECOR_TORCHIC_DOLL
goto MauvilleCity_GameCorner_EventScript_ConfirmDollPrize
```
### MauvilleCity_GameCorner_EventScript_MudkipDoll
```
setvar VAR_TEMP_1, 3
bufferdecorationname STR_VAR_1, DECOR_MUDKIP_DOLL
goto MauvilleCity_GameCorner_EventScript_ConfirmDollPrize
```
### MauvilleCity_GameCorner_EventScript_ConfirmDollPrize
```
msgbox MauvilleCity_GameCorner_Text_SoYourChoiceIsX, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MauvilleCity_GameCorner_EventScript_CancelDollSelect
switch VAR_TEMP_1
case 1, MauvilleCity_GameCorner_EventScript_BuyTreeckoDoll
case 2, MauvilleCity_GameCorner_EventScript_BuyTorchicDoll
case 3, MauvilleCity_GameCorner_EventScript_BuyMudkipDoll
end
```
### MauvilleCity_GameCorner_EventScript_BuyTreeckoDoll
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, DOLL_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForDoll
bufferdecorationname STR_VAR_2, DECOR_TREECKO_DOLL
checkdecorspace DECOR_TREECKO_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForDoll
removecoins DOLL_COINS
adddecoration DECOR_TREECKO_DOLL
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_SendToYourHomePC, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyTorchicDoll
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, DOLL_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForDoll
bufferdecorationname STR_VAR_2, DECOR_TORCHIC_DOLL
checkdecorspace DECOR_TORCHIC_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForDoll
removecoins DOLL_COINS
adddecoration DECOR_TORCHIC_DOLL
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_SendToYourHomePC, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyMudkipDoll
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, DOLL_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForDoll
bufferdecorationname STR_VAR_2, DECOR_MUDKIP_DOLL
checkdecorspace DECOR_MUDKIP_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForDoll
removecoins DOLL_COINS
adddecoration DECOR_MUDKIP_DOLL
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_SendToYourHomePC, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
end
```
### MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForDoll
```
msgbox MauvilleCity_GameCorner_Text_NotEnoughCoins, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
end
```
### MauvilleCity_GameCorner_EventScript_NoRoomForDoll
```
call Common_EventScript_NoRoomForDecor
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseDollPrize
end
```
### MauvilleCity_GameCorner_EventScript_CancelDollSelect
```
msgbox MauvilleCity_GameCorner_Text_OhIsThatSo, MSGBOX_DEFAULT
hidecoinsbox 0, 0
release
end
```
### MauvilleCity_GameCorner_EventScript_PrizeCornerTMs
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_ExchangeCoinsForPrizes, MSGBOX_DEFAULT
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_GameCorner_EventScript_ChooseTMPrizeMessage
release
end
```
### MauvilleCity_GameCorner_EventScript_ChooseTMPrizeMessage
```
message MauvilleCity_GameCorner_Text_WhichPrize
waitmessage
setvar VAR_TEMP_1, 0
showcoinsbox 1, 1
goto MauvilleCity_GameCorner_EventScript_ChooseTMPrize
```
### MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
```
message MauvilleCity_GameCorner_Text_WhichPrize
waitmessage
goto MauvilleCity_GameCorner_EventScript_ChooseTMPrize
```
### MauvilleCity_GameCorner_EventScript_ChooseTMPrize
```
multichoice 12, 0, MULTI_GAME_CORNER_TMS, FALSE
switch VAR_RESULT
case 0, MauvilleCity_GameCorner_EventScript_TMDoubleTeam
case 1, MauvilleCity_GameCorner_EventScript_TMPsychic
case 2, MauvilleCity_GameCorner_EventScript_TMFlamethrower
case 3, MauvilleCity_GameCorner_EventScript_TMThunderbolt
case 4, MauvilleCity_GameCorner_EventScript_TMIceBeam
case 5, MauvilleCity_GameCorner_EventScript_CancelTMSelect
goto MauvilleCity_GameCorner_EventScript_CancelTMSelect
end
```
### MauvilleCity_GameCorner_EventScript_TMDoubleTeam
```
setvar VAR_TEMP_1, 1
bufferitemname STR_VAR_1, ITEM_TM_DOUBLE_TEAM
setvar VAR_0x8004, ITEM_TM_DOUBLE_TEAM
goto MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
### MauvilleCity_GameCorner_EventScript_TMPsychic
```
setvar VAR_TEMP_1, 2
bufferitemname STR_VAR_1, ITEM_TM_PSYCHIC
setvar VAR_0x8004, ITEM_TM_PSYCHIC
goto MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
### MauvilleCity_GameCorner_EventScript_TMFlamethrower
```
setvar VAR_TEMP_1, 3
bufferitemname STR_VAR_1, ITEM_TM_FLAMETHROWER
setvar VAR_0x8004, ITEM_TM_FLAMETHROWER
goto MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
### MauvilleCity_GameCorner_EventScript_TMThunderbolt
```
setvar VAR_TEMP_1, 4
bufferitemname STR_VAR_1, ITEM_TM_THUNDERBOLT
setvar VAR_0x8004, ITEM_TM_THUNDERBOLT
goto MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
### MauvilleCity_GameCorner_EventScript_TMIceBeam
```
setvar VAR_TEMP_1, 5
bufferitemname STR_VAR_1, ITEM_TM_ICE_BEAM
setvar VAR_0x8004, ITEM_TM_ICE_BEAM
goto MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
### MauvilleCity_GameCorner_EventScript_ConfirmTMPrize
```
special BufferTMHMMoveName
msgbox MauvilleCity_GameCorner_Text_SoYourChoiceIsTheTMX, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MauvilleCity_GameCorner_EventScript_CancelTMSelect
switch VAR_TEMP_1
case 1, MauvilleCity_GameCorner_EventScript_BuyTMDoubleTeam
case 2, MauvilleCity_GameCorner_EventScript_BuyTMPsychic
case 3, MauvilleCity_GameCorner_EventScript_BuyTMFlamethrower
case 4, MauvilleCity_GameCorner_EventScript_BuyTMThunderbolt
case 5, MauvilleCity_GameCorner_EventScript_BuyTMIceBeam
end
```
### MauvilleCity_GameCorner_EventScript_BuyTMDoubleTeam
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, TM_DOUBLE_TEAM_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
checkitemspace ITEM_TM_DOUBLE_TEAM
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForTM
removecoins TM_DOUBLE_TEAM_COINS
additem ITEM_TM_DOUBLE_TEAM
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_HereYouGo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyTMPsychic
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, TM_PSYCHIC_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
checkitemspace ITEM_TM_PSYCHIC
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForTM
removecoins TM_PSYCHIC_COINS
additem ITEM_TM_PSYCHIC
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_HereYouGo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyTMFlamethrower
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, TM_FLAMETHROWER_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
checkitemspace ITEM_TM_FLAMETHROWER
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForTM
removecoins TM_FLAMETHROWER_COINS
additem ITEM_TM_FLAMETHROWER
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_HereYouGo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyTMThunderbolt
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, TM_THUNDERBOLT_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
checkitemspace ITEM_TM_THUNDERBOLT
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForTM
removecoins TM_THUNDERBOLT_COINS
additem ITEM_TM_THUNDERBOLT
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_HereYouGo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_BuyTMIceBeam
```
checkcoins VAR_TEMP_2
goto_if_lt VAR_TEMP_2, TM_ICE_BEAM_COINS, MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
checkitemspace ITEM_TM_ICE_BEAM
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForTM
removecoins TM_ICE_BEAM_COINS
additem ITEM_TM_ICE_BEAM
updatecoinsbox 1, 1
playse SE_SHOP
msgbox MauvilleCity_GameCorner_Text_HereYouGo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_NotEnoughCoinsForTM
```
msgbox MauvilleCity_GameCorner_Text_NotEnoughCoins, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_NoRoomForTM
```
call Common_EventScript_BagIsFull
goto MauvilleCity_GameCorner_EventScript_ReturnToChooseTMPrize
end
```
### MauvilleCity_GameCorner_EventScript_CancelTMSelect
```
msgbox MauvilleCity_GameCorner_Text_OhIsThatSo, MSGBOX_DEFAULT
hidecoinsbox 0, 0
release
end
```
### MauvilleCity_GameCorner_EventScript_Woman2
```
msgbox MauvilleCity_GameCorner_Text_CoinsAreNeededToPlay, MSGBOX_NPC
end
```
### MauvilleCity_GameCorner_EventScript_Gentleman
```
msgbox MauvilleCity_GameCorner_Text_RouletteOnlyLuck, MSGBOX_NPC
end
```
### MauvilleCity_GameCorner_EventScript_Girl
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_STARTER_DOLL, MauvilleCity_GameCorner_EventScript_ReceivedStarterDoll
msgbox MauvilleCity_GameCorner_Text_GotTwoOfSameDollWantOne, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, MauvilleCity_GameCorner_EventScript_DeclineStarterDoll
switch VAR_STARTER_MON
case 0, MauvilleCity_GameCorner_EventScript_GiveTreeckoDoll
case 1, MauvilleCity_GameCorner_EventScript_GiveTorchicDoll
case 2, MauvilleCity_GameCorner_EventScript_GiveMudkipDoll
end
```
### MauvilleCity_GameCorner_EventScript_GiveTreeckoDoll
```
bufferdecorationname STR_VAR_2, DECOR_TREECKO_DOLL
checkdecorspace DECOR_TREECKO_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForStarterDoll
msgbox MauvilleCity_GameCorner_Text_HereYouGo2, MSGBOX_DEFAULT
givedecoration DECOR_TREECKO_DOLL
setflag FLAG_RECEIVED_STARTER_DOLL
goto MauvilleCity_GameCorner_EventScript_ReceivedStarterDoll
end
```
### MauvilleCity_GameCorner_EventScript_GiveTorchicDoll
```
bufferdecorationname STR_VAR_2, DECOR_TORCHIC_DOLL
checkdecorspace DECOR_TORCHIC_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForStarterDoll
msgbox MauvilleCity_GameCorner_Text_HereYouGo2, MSGBOX_DEFAULT
givedecoration DECOR_TORCHIC_DOLL
setflag FLAG_RECEIVED_STARTER_DOLL
goto MauvilleCity_GameCorner_EventScript_ReceivedStarterDoll
end
```
### MauvilleCity_GameCorner_EventScript_GiveMudkipDoll
```
bufferdecorationname STR_VAR_2, DECOR_MUDKIP_DOLL
checkdecorspace DECOR_MUDKIP_DOLL
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoRoomForStarterDoll
msgbox MauvilleCity_GameCorner_Text_HereYouGo2, MSGBOX_DEFAULT
givedecoration DECOR_MUDKIP_DOLL
setflag FLAG_RECEIVED_STARTER_DOLL
goto MauvilleCity_GameCorner_EventScript_ReceivedStarterDoll
end
```
### MauvilleCity_GameCorner_EventScript_NoRoomForStarterDoll
```
call Common_EventScript_NoRoomForDecor
msgbox MauvilleCity_GameCorner_Text_YouWantItButNotNow, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_GameCorner_EventScript_DeclineStarterDoll
```
msgbox MauvilleCity_GameCorner_Text_DontBeNegative, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_GameCorner_EventScript_ReceivedStarterDoll
```
msgbox MauvilleCity_GameCorner_Text_CantWinJackpot, MSGBOX_DEFAULT
release
end
```
### MauvilleCity_GameCorner_EventScript_PokefanM
```
lock
faceplayer
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, TRUE, MauvilleCity_GameCorner_EventScript_TryGive20Coins
msgbox MauvilleCity_GameCorner_Text_NeedCoinCaseGoNextDoor, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_TryGive20Coins
```
goto_if_set FLAG_RECEIVED_20_COINS, MauvilleCity_GameCorner_EventScript_PokefanMNormal
checkcoins VAR_TEMP_1
goto_if_ge VAR_TEMP_1, 1, MauvilleCity_GameCorner_EventScript_PokefanMNormal @ Only give 20 coins if player has no coins
setflag FLAG_RECEIVED_20_COINS
addcoins 20
msgbox MauvilleCity_GameCorner_Text_LuckOnlyLastSoLongTakeCoins, MSGBOX_DEFAULT
playse SE_SHOP
goto MauvilleCity_GameCorner_EventScript_PokefanMNormal
end
```
### MauvilleCity_GameCorner_EventScript_PokefanMNormal
```
msgbox MauvilleCity_GameCorner_Text_MauvilleSomethingForEveryone, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_OldMan
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_RouletteTablesDifferentRates, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_Cook
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_EasyToLoseTrackOfTime, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_Man
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_UpTo3CoinsCanBeUsed, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
```
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### MauvilleCity_GameCorner_EventScript_Maniac
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_DifficultToStopOn7, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_Woman
```
lock
faceplayer
msgbox MauvilleCity_GameCorner_Text_HeresSomeSlotsInfo, MSGBOX_DEFAULT
goto MauvilleCity_GameCorner_EventScript_NPCReturnToSlots
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine0
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 0
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine1
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 1
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine2
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 2
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine3
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 3
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine4
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 4
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine5
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 5
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine6
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 6
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine7
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 7
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine8
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 8
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine9
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 9
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine10
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 10
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_SlotMachine11
```
lockall
checkitem ITEM_COIN_CASE
goto_if_eq VAR_RESULT, FALSE, MauvilleCity_GameCorner_EventScript_NoCoinCase
setvar VAR_0x8004, 11
specialvar VAR_RESULT, GetSlotMachineId
playslotmachine VAR_RESULT
releaseall
end
```
### MauvilleCity_GameCorner_EventScript_NoCoinCase
```
msgbox MauvilleCity_GameCorner_Text_CantPlayWithNoCoinCase, MSGBOX_DEFAULT
releaseall
end
```

## Texts (33)
### MauvilleCity_GameCorner_Text_ThisIsMauvilleGameCorner
```
This is MAUVILLE GAME CORNER.$
```
### MauvilleCity_GameCorner_Text_NeedCoinCaseForCoins
```
Okay, you wanted some COINS for\nthe games?\pBut you don't have a COIN CASE for\nstowing the COINS.$
```
### MauvilleCity_GameCorner_Text_WereYouLookingForCoins
```
Were you looking for COINS?\pIt's ¥1000 for 50 COINS.\nWould you like some?$
```
### MauvilleCity_GameCorner_Text_ThankYouHereAreYourCoins
```
Thank you very much!\nHere are your COINS!$
```
### MauvilleCity_GameCorner_Text_DontHaveEnoughMoney
```
Um… You don't appear to have\nenough money…$
```
### MauvilleCity_GameCorner_Text_CoinCaseIsFull
```
Oh?\nYour COIN CASE is full.$
```
### MauvilleCity_GameCorner_Text_DontNeedCoinsThen
```
Oh… You don't need COINS, then?\nGood luck on your adventure!$
```
### MauvilleCity_GameCorner_Text_ExchangeCoinsForPrizes
```
Welcome.\pYou can exchange your COINS for\nprizes here.$
```
### MauvilleCity_GameCorner_Text_WhichPrize
```
Which prize would you like?$
```
### MauvilleCity_GameCorner_Text_SoYourChoiceIsTheTMX
```
So your choice is\nthe {STR_VAR_1} {STR_VAR_2}?$
```
### MauvilleCity_GameCorner_Text_SendToYourHomePC
```
Thank you!\nWe'll send it to your PC at home.$
```
### MauvilleCity_GameCorner_Text_NotEnoughCoins
```
You don't have enough COINS.$
```
### MauvilleCity_GameCorner_Text_NoRoomForPlacingDecor
```
There isn't any room available for\nplacing {STR_VAR_1}.$
```
### MauvilleCity_GameCorner_Text_OhIsThatSo
```
Oh, is that so? \nYou need to save some COINS before\lcoming back here.$
```
### MauvilleCity_GameCorner_Text_SoYourChoiceIsX
```
So your choice is {STR_VAR_1}?$
```
### MauvilleCity_GameCorner_Text_HereYouGo
```
Here you go!$
```
### MauvilleCity_GameCorner_Text_CantCarryAnyMore
```
Oh, you can't carry any more than that.$
```
### MauvilleCity_GameCorner_Text_GotTwoOfSameDollWantOne
```
I made a mistake and got two of\nthe same DOLLS.\pWould you like one of them?$
```
### MauvilleCity_GameCorner_Text_HereYouGo2
```
Here you go!$
```
### MauvilleCity_GameCorner_Text_YouWantItButNotNow
```
Huh?\nYou want it, but not right now?$
```
### MauvilleCity_GameCorner_Text_DontBeNegative
```
Oh, don't be so negative!\nYou can have this!$
```
### MauvilleCity_GameCorner_Text_CantWinJackpot
```
There's a prize I want, but I can't win\nthe jackpot.$
```
### MauvilleCity_GameCorner_Text_NeedCoinCaseGoNextDoor
```
Hey, kid, if you want to play here,\nyou need a COIN CASE.\pI think the young lady next door\nhad one. Go see her!$
```
### MauvilleCity_GameCorner_Text_LuckOnlyLastSoLongTakeCoins
```
My luck can only last so long.\nThis is too much for me.\lHere, take some COINS!$
```
### MauvilleCity_GameCorner_Text_MauvilleSomethingForEveryone
```
MAUVILLE has something for\neveryone.\pFor me, it's the GAME CORNER.$
```
### MauvilleCity_GameCorner_Text_RouletteTablesDifferentRates
```
The ROULETTE tables have different\nrates.\pCheck your COINS if you're going to\npick a table.$
```
### MauvilleCity_GameCorner_Text_EasyToLoseTrackOfTime
```
It's easy to lose track of time in here. \nI should get back to work.$
```
### MauvilleCity_GameCorner_Text_CoinsAreNeededToPlay
```
COINS are needed to play here\nin the GAME CORNER.$
```
### MauvilleCity_GameCorner_Text_RouletteOnlyLuck
```
This ROULETTE thing…\nIt's rather demanding.\pWin or lose, it's only by luck.$
```
### MauvilleCity_GameCorner_Text_UpTo3CoinsCanBeUsed
```
Up to three COINS can be used to play\nthe SLOTS.$
```
### MauvilleCity_GameCorner_Text_DifficultToStopOn7
```
It's very difficult to make it stop\nright on “7.”\pIf it stops on “7” during the REEL TIME\nbonus game, you'll receive extra COINS.$
```
### MauvilleCity_GameCorner_Text_HeresSomeSlotsInfo
```
Here's some information for you\nabout the SLOTS.\pThe more lightning bolts you stock,\nthe more REEL TIME chances you get.\pIn a game with the maximum five\nREEL TIME chances…\pIt is possible to receive four regular\nbonuses, then a big bonus.\pThat would total 660 COINS, but it's\nvery difficult to get.$
```
### MauvilleCity_GameCorner_Text_CantPlayWithNoCoinCase
```
You can't play if you don't have\na COIN CASE.$
```

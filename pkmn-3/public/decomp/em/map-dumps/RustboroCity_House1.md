# RustboroCity_House1

## Metadata
- **id**: `MAP_RUSTBORO_CITY_HOUSE1`
- **layout**: `LAYOUT_RUSTBORO_CITY_HOUSE1`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_CAMPER` | 6,4 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_House1_EventScript_Trader` | `0` |
| `` | `OBJ_EVENT_GFX_HIKER` | 9,2 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_House1_EventScript_Hiker` | `0` |

## Warps (2)
- #0 (5,7) → `MAP_RUSTBORO_CITY` warp #7
- #1 (6,7) → `MAP_RUSTBORO_CITY` warp #7

## Referenced flags (1)
- `FLAG_RUSTBORO_NPC_TRADE_COMPLETED`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_0x800A`
- `VAR_0x800B`
- `VAR_1`
- `VAR_RESULT`

## Scripts (5)
### RustboroCity_House1_EventScript_Trader
```
lock
faceplayer
goto_if_set FLAG_RUSTBORO_NPC_TRADE_COMPLETED, RustboroCity_House1_EventScript_TradeCompleted
setvar VAR_0x8008, INGAME_TRADE_SEEDOT
copyvar VAR_0x8004, VAR_0x8008
specialvar VAR_RESULT, GetInGameTradeSpeciesInfo
copyvar VAR_0x8009, VAR_RESULT
msgbox RustboroCity_House1_Text_IllTradeIfYouWant, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_House1_EventScript_DeclineTrade
special ChoosePartyMon
copyvar VAR_0x800A, VAR_0x8004
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, RustboroCity_House1_EventScript_DeclineTrade
copyvar VAR_0x8005, VAR_0x800A
specialvar VAR_RESULT, GetTradeSpecies
copyvar VAR_0x800B, VAR_RESULT
goto_if_ne VAR_RESULT, VAR_0x8009, RustboroCity_House1_EventScript_NotRequestedMon
copyvar VAR_0x8004, VAR_0x8008
copyvar VAR_0x8005, VAR_0x800A
special CreateInGameTradePokemon
special DoInGameTradeScene
msgbox RustboroCity_House1_Text_PleaseBeGoodToMyPokemon, MSGBOX_DEFAULT
setflag FLAG_RUSTBORO_NPC_TRADE_COMPLETED
release
end
```
### RustboroCity_House1_EventScript_DeclineTrade
```
msgbox RustboroCity_House1_Text_YouDontWantToThatsOkay, MSGBOX_DEFAULT
release
end
```
### RustboroCity_House1_EventScript_NotRequestedMon
```
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox RustboroCity_House1_Text_DoesntLookLikeMonToMe, MSGBOX_DEFAULT
release
end
```
### RustboroCity_House1_EventScript_TradeCompleted
```
msgbox RustboroCity_House1_Text_AnyPokemonCanBeCute, MSGBOX_DEFAULT
release
end
```
### RustboroCity_House1_EventScript_Hiker
```
msgbox RustboroCity_House1_Text_AllSortsOfPlaces, MSGBOX_NPC
end
```

## Texts (6)
### RustboroCity_House1_Text_IllTradeIfYouWant
```
Huh? My POKéMON is cute?\nSure, I knew that.\pBut if you really want, I'm willing\nto trade it to you.\pI'll trade you my {STR_VAR_2} for\na {STR_VAR_1} if you want.$
```
### RustboroCity_House1_Text_PleaseBeGoodToMyPokemon
```
Eheheh…\nPlease be good to my POKéMON.$
```
### RustboroCity_House1_Text_DoesntLookLikeMonToMe
```
Huh? That doesn't look anything like\na {STR_VAR_1} to me.$
```
### RustboroCity_House1_Text_YouDontWantToThatsOkay
```
Oh, if you don't want to, that's okay.\nBut my POKéMON is cute, you know…$
```
### RustboroCity_House1_Text_AnyPokemonCanBeCute
```
Any POKéMON can be cute if you raise\nit with care and kindness.$
```
### RustboroCity_House1_Text_AllSortsOfPlaces
```
In all sorts of places, there are all\nsorts of POKéMON and people.\pI find that fascinating, so I go to all\nsorts of places.$
```

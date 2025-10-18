# BattleFrontier_Lounge6

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE6`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE2`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BEAUTY` | 2,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge6_EventScript_Trader` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #8

## Referenced flags (1)
- `FLAG_BATTLE_FRONTIER_TRADE_DONE`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_0x800A`
- `VAR_0x800B`
- `VAR_1`
- `VAR_RESULT`

## Scripts (4)
### BattleFrontier_Lounge6_EventScript_Trader
```
lock
faceplayer
goto_if_set FLAG_BATTLE_FRONTIER_TRADE_DONE, BattleFrontier_Lounge6_EventScript_TradeCompleted
setvar VAR_0x8008, INGAME_TRADE_MEOWTH
copyvar VAR_0x8004, VAR_0x8008
specialvar VAR_RESULT, GetInGameTradeSpeciesInfo
copyvar VAR_0x8009, VAR_RESULT
msgbox BattleFrontier_Lounge6_Text_WouldYouLikeToTrade, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_Lounge6_EventScript_DeclineTrade
special ChoosePartyMon
copyvar VAR_0x800A, VAR_0x8004
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, BattleFrontier_Lounge6_EventScript_DeclineTrade
copyvar VAR_0x8005, VAR_0x800A
specialvar VAR_RESULT, GetTradeSpecies
copyvar VAR_0x800B, VAR_RESULT
goto_if_ne VAR_RESULT, VAR_0x8009, BattleFrontier_Lounge6_EventScript_NotRequestedMon
copyvar VAR_0x8004, VAR_0x8008
copyvar VAR_0x8005, VAR_0x800A
special CreateInGameTradePokemon
special DoInGameTradeScene
msgbox BattleFrontier_Lounge6_Text_PromiseIllBeGoodToIt, MSGBOX_DEFAULT
setflag FLAG_BATTLE_FRONTIER_TRADE_DONE
release
end
```
### BattleFrontier_Lounge6_EventScript_DeclineTrade
```
msgbox BattleFrontier_Lounge6_Text_WellThatsFineToo, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge6_EventScript_NotRequestedMon
```
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox BattleFrontier_Lounge6_Text_DontTradeForAnythingButMon, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge6_EventScript_TradeCompleted
```
msgbox BattleFrontier_Lounge6_Text_SkittySoMuchCuterThanImagined, MSGBOX_DEFAULT
release
end
```

## Texts (5)
### BattleFrontier_Lounge6_Text_WouldYouLikeToTrade
```
My POKéMON is a {STR_VAR_2}.\nDo you know it?\lIt's quite cute and rather nice.\pThis little one, I could trade with\npride!\pWould you like to trade me a {STR_VAR_1}\nfor my {STR_VAR_2}?$
```
### BattleFrontier_Lounge6_Text_PromiseIllBeGoodToIt
```
Oh, it's adorable!\nThank you!\lI promise I'll be good to it!\pOh! I hope you'll be good to\nmy {STR_VAR_2}, too!$
```
### BattleFrontier_Lounge6_Text_DontTradeForAnythingButMon
```
Oh, I'm sorry!\nI don't intend to trade for anything\lbut a {STR_VAR_1}.$
```
### BattleFrontier_Lounge6_Text_WellThatsFineToo
```
Oh, you won't?\nWell, that's fine, too.\lPlease come visit us again.$
```
### BattleFrontier_Lounge6_Text_SkittySoMuchCuterThanImagined
```
Giggle!\nA SKITTY is so much cuter than I had\limagined. I'm delighted!$
```

# FortreeCity_House1

## Metadata
- **id**: `MAP_FORTREE_CITY_HOUSE1`
- **layout**: `LAYOUT_FORTREE_CITY_HOUSE1`
- **music**: `MUS_FORTREE`
- **region_map_section**: `MAPSEC_FORTREE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `FortreeCity_House1_EventScript_Trader` | `0` |
| `` | `OBJ_EVENT_GFX_ZIGZAGOON_2` | 2,3 | `MOVEMENT_TYPE_FACE_LEFT` | `FortreeCity_House1_EventScript_Zigzagoon` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 7,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `FortreeCity_House1_EventScript_ExpertF` | `0` |

## Warps (2)
- #0 (3,5) → `MAP_FORTREE_CITY` warp #1
- #1 (4,5) → `MAP_FORTREE_CITY` warp #1

## Referenced flags (1)
- `FLAG_FORTREE_NPC_TRADE_COMPLETED`

## Referenced variables (8)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_0x800A`
- `VAR_0x800B`
- `VAR_1`
- `VAR_RESULT`

## Scripts (6)
### FortreeCity_House1_EventScript_Trader
```
lock
faceplayer
goto_if_set FLAG_FORTREE_NPC_TRADE_COMPLETED, FortreeCity_House1_EventScript_TradeCompleted
setvar VAR_0x8008, INGAME_TRADE_PLUSLE
copyvar VAR_0x8004, VAR_0x8008
specialvar VAR_RESULT, GetInGameTradeSpeciesInfo
copyvar VAR_0x8009, VAR_RESULT
msgbox FortreeCity_House1_Text_YouWillTradeWontYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, FortreeCity_House1_EventScript_DeclineTrade
special ChoosePartyMon
copyvar VAR_0x800A, VAR_0x8004
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, FortreeCity_House1_EventScript_DeclineTrade
copyvar VAR_0x8005, VAR_0x800A
specialvar VAR_RESULT, GetTradeSpecies
copyvar VAR_0x800B, VAR_RESULT
goto_if_ne VAR_RESULT, VAR_0x8009, FortreeCity_House1_EventScript_NotRequestedMon
copyvar VAR_0x8004, VAR_0x8008
copyvar VAR_0x8005, VAR_0x800A
special CreateInGameTradePokemon
special DoInGameTradeScene
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox FortreeCity_House1_Text_MonYouTakeCare, MSGBOX_DEFAULT
setflag FLAG_FORTREE_NPC_TRADE_COMPLETED
release
end
```
### FortreeCity_House1_EventScript_DeclineTrade
```
msgbox FortreeCity_House1_Text_YouWontTradeMe, MSGBOX_DEFAULT
release
end
```
### FortreeCity_House1_EventScript_NotRequestedMon
```
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox FortreeCity_House1_Text_ThisIsntAMon, MSGBOX_DEFAULT
release
end
```
### FortreeCity_House1_EventScript_TradeCompleted
```
msgbox FortreeCity_House1_Text_GoingToMakeVolbeatStrong, MSGBOX_DEFAULT
release
end
```
### FortreeCity_House1_EventScript_ExpertF
```
msgbox FortreeCity_House1_Text_TradingMemoriesWithOthers, MSGBOX_NPC
end
```
### FortreeCity_House1_EventScript_Zigzagoon
```
lock
faceplayer
waitse
playmoncry SPECIES_ZIGZAGOON, CRY_MODE_NORMAL
msgbox FortreeCity_House1_Text_Zigzagoon, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (7)
### FortreeCity_House1_Text_YouWillTradeWontYou
```
Wrooooaaar! I need it!\nI have to get me a {STR_VAR_1}!\lI'll do anything for it!\p…Uh… Did you hear that?\nMy shout from the bottom of my heart?\pHaving heard that, you will trade\nyour {STR_VAR_1} for my {STR_VAR_2},\lwon't you?$
```
### FortreeCity_House1_Text_MonYouTakeCare
```
Oh, yeah, right on!\p{STR_VAR_1}, welcome!\n{STR_VAR_2}, you take care!$
```
### FortreeCity_House1_Text_ThisIsntAMon
```
Uh, no, I don't think so.\nThat isn't a {STR_VAR_1}.$
```
### FortreeCity_House1_Text_YouWontTradeMe
```
No? You won't trade me?\nEven after I bared my heart to you?$
```
### FortreeCity_House1_Text_GoingToMakeVolbeatStrong
```
I'm going to make VOLBEAT super\nstrong from this moment on!\pI hope you do the same with PLUSLE!$
```
### FortreeCity_House1_Text_TradingMemoriesWithOthers
```
Trading POKéMON with others…\pIt's as if you're trading your own\nmemories with other people.$
```
### FortreeCity_House1_Text_Zigzagoon
```
ZIGZAGOON: Gumomoh?$
```

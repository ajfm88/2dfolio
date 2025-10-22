# PacifidlogTown_House3

## Metadata
- **id**: `MAP_PACIFIDLOG_TOWN_HOUSE3`
- **layout**: `LAYOUT_PACIFIDLOG_TOWN_HOUSE1`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_PACIFIDLOG_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GIRL_2` | 3,5 | `MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT` | `PacifidlogTown_House3_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,2 | `MOVEMENT_TYPE_FACE_RIGHT` | `PacifidlogTown_House3_EventScript_Trader` | `0` |

## Warps (2)
- #0 (4,8) → `MAP_PACIFIDLOG_TOWN` warp #3
- #1 (5,8) → `MAP_PACIFIDLOG_TOWN` warp #3

## Referenced flags (1)
- `FLAG_PACIFIDLOG_NPC_TRADE_COMPLETED`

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
### PacifidlogTown_House3_EventScript_Trader
```
lock
faceplayer
goto_if_set FLAG_PACIFIDLOG_NPC_TRADE_COMPLETED, PacifidlogTown_House3_EventScript_TradeCompleted
setvar VAR_0x8008, INGAME_TRADE_HORSEA
copyvar VAR_0x8004, VAR_0x8008
specialvar VAR_RESULT, GetInGameTradeSpeciesInfo
copyvar VAR_0x8009, VAR_RESULT
msgbox PacifidlogTown_House3_Text_WillingToTradeIt, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, PacifidlogTown_House3_EventScript_DeclineTrade
special ChoosePartyMon
copyvar VAR_0x800A, VAR_0x8004
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, PacifidlogTown_House3_EventScript_DeclineTrade
copyvar VAR_0x8005, VAR_0x800A
specialvar VAR_RESULT, GetTradeSpecies
copyvar VAR_0x800B, VAR_RESULT
goto_if_ne VAR_RESULT, VAR_0x8009, PacifidlogTown_House3_EventScript_NotRequestedMon
copyvar VAR_0x8004, VAR_0x8008
copyvar VAR_0x8005, VAR_0x800A
special CreateInGameTradePokemon
special DoInGameTradeScene
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox PacifidlogTown_House3_Text_ItsSubtlyDifferentThankYou, MSGBOX_DEFAULT
setflag FLAG_PACIFIDLOG_NPC_TRADE_COMPLETED
release
end
```
### PacifidlogTown_House3_EventScript_DeclineTrade
```
msgbox PacifidlogTown_House3_Text_NotDesperateOrAnything, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House3_EventScript_NotRequestedMon
```
bufferspeciesname STR_VAR_1, VAR_0x8009
msgbox PacifidlogTown_House3_Text_WontAcceptAnyLessThanRealMon, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House3_EventScript_TradeCompleted
```
msgbox PacifidlogTown_House3_Text_ReallyWantedToGetBagon, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House3_EventScript_Girl
```
msgbox PacifidlogTown_House3_Text_IsThatAPokedex, MSGBOX_NPC
end
```

## Texts (6)
### PacifidlogTown_House3_Text_WillingToTradeIt
```
Check out this {STR_VAR_2}!\pIt's the {STR_VAR_2} that I caught\nyesterday to celebrate my birthday!\pOh, I can see that you want it!\nAfter all, it's priceless!\pI'll tell you what. I might be willing\nto trade it for a {STR_VAR_1}.$
```
### PacifidlogTown_House3_Text_ItsSubtlyDifferentThankYou
```
Oh, so this is a {STR_VAR_1}?\pIt's sort of like a {STR_VAR_2},\nand yet it's subtly different.\pThank you!$
```
### PacifidlogTown_House3_Text_WontAcceptAnyLessThanRealMon
```
No, no, no! I won't accept any\nless than a real {STR_VAR_1}!$
```
### PacifidlogTown_House3_Text_NotDesperateOrAnything
```
Oh, so you're not going to go through\nwith this?\pThat's cool. I'm not desperate to make\na trade or anything.$
```
### PacifidlogTown_House3_Text_ReallyWantedToGetBagon
```
I know I could go looking for one\non my own, but…\pBut I really wanted to get a BAGON\nthat another TRAINER caught…$
```
### PacifidlogTown_House3_Text_IsThatAPokedex
```
Is that a POKéDEX?\pDid you get to meet a lot of different\nPOKéMON?\pI wish I was like you.$
```

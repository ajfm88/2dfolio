# SlateportCity_NameRatersHouse

## Metadata
- **id**: `MAP_SLATEPORT_CITY_NAME_RATERS_HOUSE`
- **layout**: `LAYOUT_HOUSE_WITH_BED`
- **music**: `MUS_SLATEPORT`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (1 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 7,5 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_NameRatersHouse_EventScript_NameRater` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_SLATEPORT_CITY` warp #6
- #1 (4,7) → `MAP_SLATEPORT_CITY` warp #6

## Referenced variables (2)
- `VAR_0x8004`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_NameReceivedPartyMon`

## Scripts (8)
### SlateportCity_NameRatersHouse_EventScript_NameRater
```
lock
faceplayer
msgbox SlateportCity_NameRatersHouse_Text_PleasedToRateMonNickname, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SlateportCity_NameRatersHouse_EventScript_ChooseMonToRate
goto_if_eq VAR_RESULT, NO, SlateportCity_NameRatersHouse_EventScript_DeclineNameRate
end
```
### SlateportCity_NameRatersHouse_EventScript_ChooseMonToRate
```
msgbox SlateportCity_NameRatersHouse_Text_CritiqueWhichMonNickname, MSGBOX_DEFAULT
special ChoosePartyMon
goto_if_ne VAR_0x8004, PARTY_NOTHING_CHOSEN, SlateportCity_NameRatersHouse_EventScript_RateMonNickname
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, SlateportCity_NameRatersHouse_EventScript_DeclineNameRate
end
```
### SlateportCity_NameRatersHouse_EventScript_DeclineNameRate
```
msgbox SlateportCity_NameRatersHouse_Text_DoVisitAgain, MSGBOX_DEFAULT
release
end
```
### SlateportCity_NameRatersHouse_EventScript_RateMonNickname
```
specialvar VAR_RESULT, ScriptGetPartyMonSpecies
goto_if_eq VAR_RESULT, SPECIES_EGG, SlateportCity_NameRatersHouse_EventScript_CantRateEgg
special BufferMonNickname
special IsMonOTIDNotPlayers
goto_if_eq VAR_RESULT, TRUE, SlateportCity_NameRatersHouse_EventScript_PlayerNotMonsOT
specialvar VAR_RESULT, MonOTNameNotPlayer
special BufferMonNickname
goto_if_eq VAR_RESULT, TRUE, SlateportCity_NameRatersHouse_EventScript_PlayerNotMonsOT
msgbox SlateportCity_NameRatersHouse_Text_FineNameSuggestBetterOne, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SlateportCity_NameRatersHouse_EventScript_ChangeNickname
goto_if_eq VAR_RESULT, NO, SlateportCity_NameRatersHouse_EventScript_DeclineNameRate
end
```
### SlateportCity_NameRatersHouse_EventScript_CantRateEgg
```
msgbox SlateportCity_NameRatersHouse_Text_ThatIsMerelyAnEgg, MSGBOX_DEFAULT
release
end
```
### SlateportCity_NameRatersHouse_EventScript_PlayerNotMonsOT
```
msgbox SlateportCity_NameRatersHouse_Text_MagnificentName, MSGBOX_DEFAULT
release
end
```
### SlateportCity_NameRatersHouse_EventScript_ChangeNickname
```
msgbox SlateportCity_NameRatersHouse_Text_WhatShallNewNameBe, MSGBOX_DEFAULT
call Common_EventScript_NameReceivedPartyMon
specialvar VAR_RESULT, TryPutNameRaterShowOnTheAir
special BufferMonNickname
goto_if_eq VAR_RESULT, TRUE, SlateportCity_NameRatersHouse_EventScript_NewNameDifferent
msgbox SlateportCity_NameRatersHouse_Text_NameNoDifferentYetSuperior, MSGBOX_DEFAULT
release
end
```
### SlateportCity_NameRatersHouse_EventScript_NewNameDifferent
```
msgbox SlateportCity_NameRatersHouse_Text_MonShallBeKnownAsName, MSGBOX_DEFAULT
release
end
```

## Texts (9)
### SlateportCity_NameRatersHouse_Text_PleasedToRateMonNickname
```
Hi, hi! I'm the NAME RATER!\nI'm the fortune-teller of names!\pI shall be pleased to rate your\nPOKéMON's nickname.$
```
### SlateportCity_NameRatersHouse_Text_CritiqueWhichMonNickname
```
Which POKéMON's nickname should\nI critique?$
```
### SlateportCity_NameRatersHouse_Text_FineNameSuggestBetterOne
```
Hmmm… {STR_VAR_1}, is it? That is\nquite a fine name you bestowed.\pBut! What say you, if I were to\nsuggest a slightly better name?$
```
### SlateportCity_NameRatersHouse_Text_WhatShallNewNameBe
```
Ah, good. Then, what shall the new\nnickname be?$
```
### SlateportCity_NameRatersHouse_Text_MonShallBeKnownAsName
```
Done! From now on, this POKéMON\nshall be known as {STR_VAR_1}!\pIt is a better name than before!\nHow fortunate for you!$
```
### SlateportCity_NameRatersHouse_Text_DoVisitAgain
```
I see.\nDo come visit again.$
```
### SlateportCity_NameRatersHouse_Text_NameNoDifferentYetSuperior
```
Done! From now on, this POKéMON\nshall be known as {STR_VAR_1}!\pIt looks no different from before,\nand yet, this is vastly superior!\pHow fortunate for you!$
```
### SlateportCity_NameRatersHouse_Text_MagnificentName
```
Hmmm… {STR_VAR_1} it is!\pThis is a magnificent nickname!\nIt is impeccably beyond reproach!\pYou'll do well to cherish your\n{STR_VAR_1} now and beyond.$
```
### SlateportCity_NameRatersHouse_Text_ThatIsMerelyAnEgg
```
Now, now.\nThat is merely an EGG!$
```

# SootopolisCity_LotadAndSeedotHouse

## Metadata
- **id**: `MAP_SOOTOPOLIS_CITY_LOTAD_AND_SEEDOT_HOUSE`
- **layout**: `LAYOUT_SOOTOPOLIS_CITY_LOTAD_AND_SEEDOT_HOUSE`
- **music**: `MUS_SOOTOPOLIS`
- **region_map_section**: `MAPSEC_SOOTOPOLIS_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_FISHERMAN` | 2,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `SootopolisCity_LotadAndSeedotHouse_EventScript_LotadBrother` | `0` |
| `` | `OBJ_EVENT_GFX_HIKER` | 5,4 | `MOVEMENT_TYPE_FACE_LEFT` | `SootopolisCity_LotadAndSeedotHouse_EventScript_SeedotBrother` | `0` |

## Warps (2)
- #0 (3,6) → `MAP_SOOTOPOLIS_CITY` warp #11
- #1 (4,6) → `MAP_SOOTOPOLIS_CITY` warp #11

## BG events / signs (2)
- (5,1) [sign] → `SootopolisCity_LotadAndSeedotHouse_EventScript_SeedotSizeRecord`
- (2,1) [sign] → `SootopolisCity_LotadAndSeedotHouse_EventScript_LotadSizeRecord`

## Referenced variables (2)
- `VAR_0x8004`
- `VAR_RESULT`

## Scripts (14)
### SootopolisCity_LotadAndSeedotHouse_EventScript_SeedotBrother
```
special GetSeedotSizeRecordInfo
lock
faceplayer
msgbox SootopolisCity_LotadAndSeedotHouse_Text_PleaseShowMeBigSeedot, MSGBOX_DEFAULT
special ChoosePartyMon
copyvar VAR_RESULT, VAR_0x8004
goto_if_eq VAR_RESULT, PARTY_NOTHING_CHOSEN, SootopolisCity_LotadAndSeedotHouse_EventScript_CancelShowSeedot
special CompareSeedotSize
goto_if_eq VAR_RESULT, COMPARE_SIZE_INCORRECT_SPECIES, SootopolisCity_LotadAndSeedotHouse_EventScript_NotSeedot
goto_if_eq VAR_RESULT, COMPARE_SIZE_SMALLER, SootopolisCity_LotadAndSeedotHouse_EventScript_SmallSeedot
goto_if_eq VAR_RESULT, COMPARE_SIZE_LARGER, SootopolisCity_LotadAndSeedotHouse_EventScript_BigSeedot
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_CancelShowSeedot
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_DontHaveBigSeedot, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_NotSeedot
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_ThatsNotSeedot, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_SmallSeedot
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_SeenBiggerSeedot, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_BigSeedot
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_GoshMightBeBiggerThanLotad, MSGBOX_DEFAULT
giveitem ITEM_ELIXIR
goto_if_eq VAR_RESULT, FALSE, SootopolisCity_LotadAndSeedotHouse_EventScript_NoRoomForElixir1
closemessage
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_NoRoomForElixir1
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_BagCrammedFull1, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_LotadBrother
```
special GetLotadSizeRecordInfo
lock
faceplayer
msgbox SootopolisCity_LotadAndSeedotHouse_Text_PleaseShowMeBigLotad, MSGBOX_DEFAULT
special ChoosePartyMon
copyvar VAR_RESULT, VAR_0x8004
goto_if_eq VAR_RESULT, PARTY_NOTHING_CHOSEN, SootopolisCity_LotadAndSeedotHouse_EventScript_CancelShowLotad
special CompareLotadSize
goto_if_eq VAR_RESULT, COMPARE_SIZE_INCORRECT_SPECIES, SootopolisCity_LotadAndSeedotHouse_EventScript_NotLotad
goto_if_eq VAR_RESULT, COMPARE_SIZE_SMALLER, SootopolisCity_LotadAndSeedotHouse_EventScript_SmallLotad
goto_if_eq VAR_RESULT, COMPARE_SIZE_LARGER, SootopolisCity_LotadAndSeedotHouse_EventScript_BigLotad
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_CancelShowLotad
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_DontHaveBigLotad, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_NotLotad
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_ThatsNotLotad, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_SmallLotad
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_SeenBiggerLotad, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_BigLotad
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_WowMightBeBiggerThanSeedot, MSGBOX_DEFAULT
giveitem ITEM_ELIXIR
goto_if_eq VAR_RESULT, FALSE, SootopolisCity_LotadAndSeedotHouse_EventScript_NoRoomForElixir2
closemessage
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_NoRoomForElixir2
```
msgbox SootopolisCity_LotadAndSeedotHouse_Text_BagCrammedFull2, MSGBOX_DEFAULT
release
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_SeedotSizeRecord
```
special GetSeedotSizeRecordInfo
lockall
msgbox SootopolisCity_LotadAndSeedotHouse_Text_BiggestSeedotInHistory, MSGBOX_DEFAULT
releaseall
end
```
### SootopolisCity_LotadAndSeedotHouse_EventScript_LotadSizeRecord
```
special GetLotadSizeRecordInfo
lockall
msgbox SootopolisCity_LotadAndSeedotHouse_Text_BiggestLotadInHistory, MSGBOX_DEFAULT
releaseall
end
```

## Texts (16)
### SootopolisCity_LotadAndSeedotHouse_Text_PleaseShowMeBigSeedot
```
Do you know the POKéMON SEEDOT?\nIt's hardly ever seen in SOOTOPOLIS.\pAnyway, I love big SEEDOT.\nThe bigger the better.\pBut my younger brother, he says that\nLOTAD is bigger.\pThat's silly.\nSEEDOT has to be bigger than that!\pHuh? Do you have a SEEDOT with you?\nP-p-please, show me!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_GoshMightBeBiggerThanLotad
```
{STR_VAR_2} inches!\nOh, my gosh, this is a big one!\pIt might even beat the big LOTAD\nmy younger brother saw!\pThanks for showing me.\nThis is my thanks!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_ReceivedPotion1
```
{PLAYER} received a POTION.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_BagCrammedFull1
```
Hunh?\nYour BAG is crammed full.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_SeenBiggerSeedot
```
{STR_VAR_2} inches, is it?\pHmm… I've seen a bigger SEEDOT\nthan this one.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_ThatsNotSeedot
```
Oh, now this is quite something…\nBut it's not a SEEDOT!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_DontHaveBigSeedot
```
You don't have a big SEEDOT?\nThat's too bad…\pIf you get a big SEEDOT, please\ncome show me.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_BiggestSeedotInHistory
```
The biggest SEEDOT in history!\n{STR_VAR_2}'s {STR_VAR_3}-inch giant!\pA SEEDOT bigger than a LOTAD\nalways wanted!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_PleaseShowMeBigLotad
```
Do you know the POKéMON LOTAD?\nIt's rarely seen in SOOTOPOLIS.\pI love, I mean love, big LOTAD!\pMy big brother says that SEEDOT is\nbigger.\pBut that's wrong! Everyone knows that\nLOTAD is a lot bigger.\pHunh? Do you have a LOTAD?\nP-p-please show me!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_WowMightBeBiggerThanSeedot
```
{STR_VAR_2} inches!\nWow, that is big!\pIt might be even bigger than the huge\nSEEDOT my big brother saw.\pThanks for showing me!\nThis is my thanks!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_ReceivedPotion2
```
{PLAYER} received a POTION.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_BagCrammedFull2
```
Hunh?\nYour BAG is crammed full.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_SeenBiggerLotad
```
{STR_VAR_2} inches?\pHmm… I've seen a bigger LOTAD\nthan this one here.$
```
### SootopolisCity_LotadAndSeedotHouse_Text_ThatsNotLotad
```
Well, isn't this something!\nBut it's no LOTAD!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_DontHaveBigLotad
```
Don't you have a big LOTAD?\nHow disappointing…\pIf you get a big LOTAD, please\ncome show me!$
```
### SootopolisCity_LotadAndSeedotHouse_Text_BiggestLotadInHistory
```
The biggest LOTAD in history!\n{STR_VAR_2}'s {STR_VAR_3}-inch colossus!\pA LOTAD bigger than a SEEDOT\nalways wanted!$
```

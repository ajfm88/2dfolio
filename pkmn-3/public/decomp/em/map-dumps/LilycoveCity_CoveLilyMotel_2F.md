# LilycoveCity_CoveLilyMotel_2F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_COVE_LILY_MOTEL_2F`
- **layout**: `LAYOUT_LILYCOVE_CITY_COVE_LILY_MOTEL_2F`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_3` | 4,6 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_GameDesigner` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 1,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_GraphicArtist` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 7,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_FatMan` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 10,3 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_Programmer` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 7,3 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_CoveLilyMotel_2F_EventScript_GameBoyKid` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 4,4 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_Woman` | `FLAG_HIDE_LILYCOVE_MOTEL_GAME_DESIGNERS` |
| `` | `OBJ_EVENT_GFX_SCOTT` | 1,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_CoveLilyMotel_2F_EventScript_Scott` | `FLAG_HIDE_LILYCOVE_MOTEL_SCOTT` |

## Warps (1)
- #0 (2,1) → `MAP_LILYCOVE_CITY_COVE_LILY_MOTEL_1F` warp #2

## Referenced flags (2)
- `FLAG_MET_SCOTT_IN_LILYCOVE`
- `FLAG_TEMP_2`

## Referenced variables (2)
- `VAR_RESULT`
- `VAR_SCOTT_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayGymBadgeFanfare`

## Scripts (11)
### LilycoveCity_CoveLilyMotel_2F_EventScript_GameDesigner
```
lock
faceplayer
call_if_unset FLAG_TEMP_2, LilycoveCity_CoveLilyMotel_2F_EventScript_ShowMeCompletedDex
call_if_set FLAG_TEMP_2, LilycoveCity_CoveLilyMotel_2F_EventScript_ShowDiploma
specialvar VAR_RESULT, HasAllHoennMons
goto_if_eq VAR_RESULT, TRUE, LilycoveCity_CoveLilyMotel_2F_EventScript_AllHoennMonsFanfare
release
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_ShowMeCompletedDex
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_ShowMeCompletedDex, MSGBOX_DEFAULT
return
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_AllHoennMonsFanfare
```
setflag FLAG_TEMP_2
playfanfare MUS_OBTAIN_ITEM
waitfanfare
goto LilycoveCity_CoveLilyMotel_2F_EventScript_ShowDiploma
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_ShowDiploma
```
message LilycoveCity_CoveLilyMotel_2F_Text_FilledPokedexGiveYouThis
waitmessage
call Common_EventScript_PlayGymBadgeFanfare
special Special_ShowDiploma
release
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_Programmer
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_ImTheProgrammer, MSGBOX_NPC
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_GraphicArtist
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_ImTheGraphicArtist, MSGBOX_NPC
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_FatMan
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_GirlsAreCute, MSGBOX_NPC
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_Woman
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_SeaBreezeTicklesHeart, MSGBOX_NPC
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_GameBoyKid
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_NeverLeaveWithoutGameBoy, MSGBOX_NPC
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_Scott
```
lock
faceplayer
goto_if_set FLAG_MET_SCOTT_IN_LILYCOVE, LilycoveCity_CoveLilyMotel_2F_EventScript_MetScott
msgbox LilycoveCity_CoveLilyMotel_2F_Text_SnoozingPreferBattles, MSGBOX_DEFAULT
addvar VAR_SCOTT_STATE, 1
setflag FLAG_MET_SCOTT_IN_LILYCOVE
release
end
```
### LilycoveCity_CoveLilyMotel_2F_EventScript_MetScott
```
msgbox LilycoveCity_CoveLilyMotel_2F_Text_ContestsDoTakeStrategy, MSGBOX_DEFAULT
release
end
```

## Texts (9)
### LilycoveCity_CoveLilyMotel_2F_Text_ShowMeCompletedDex
```
I'm the GAME DESIGNER.\pOh, is that right?\nYou're working on a POKéDEX?\pIt's tough trying to complete it,\nbut don't give up.\pIf you do complete it, please come\nshow me.$
```
### LilycoveCity_CoveLilyMotel_2F_Text_FilledPokedexGiveYouThis
```
Wow! That's awesome!\nYep, it's totally awesome!\pThis POKéDEX is completely filled!\nYou really must love POKéMON!\pI'm so impressed!\pLet me give you something in\nrecognition of your feat!$
```
### LilycoveCity_CoveLilyMotel_2F_Text_ImTheProgrammer
```
Me? You're talking to me?\nI'm the PROGRAMMER.\pI wonder what the SLOTS are\nlike here.$
```
### LilycoveCity_CoveLilyMotel_2F_Text_ImTheGraphicArtist
```
I'm the GRAPHIC ARTIST! Aren't the\nPOKéMON of HOENN interesting?$
```
### LilycoveCity_CoveLilyMotel_2F_Text_GirlsAreCute
```
The girl TUBERS, they're cute, hey?\nTo battle against a cute TUBER…\pWhoop, it's so awesome!\pAnd the TWINS! Aren't they cute?\nA 2-on-2 battle with TWINS…\pWhoop, it's unbearably fun!$
```
### LilycoveCity_CoveLilyMotel_2F_Text_SeaBreezeTicklesHeart
```
The sea breeze tickles my heart.\nIt feels wonderful here!$
```
### LilycoveCity_CoveLilyMotel_2F_Text_NeverLeaveWithoutGameBoy
```
You never know when and where\npeople will challenge you.\pThat's why I never leave home without\nmy GAME BOY ADVANCE.$
```
### LilycoveCity_CoveLilyMotel_2F_Text_SnoozingPreferBattles
```
SCOTT: … … … … …\n… … … … … Zzz…\p… … … … … Huh?!\nOh, sorry, sorry! I was snoozing!\pI came to check out this POKéMON\nCONTEST thing.\pI have to admit, it does look quite\nentertaining, but…\pConsider me a purist--I prefer\nbattles and tough TRAINERS.\pBut that's just me.\p{PLAYER}{KUN}, I hope you'll enjoy everything\nlike the GYMS, CONTESTS, BATTLE TENT,\lthe whole works!$
```
### LilycoveCity_CoveLilyMotel_2F_Text_ContestsDoTakeStrategy
```
SCOTT: I think it does take strategy\nto win a CONTEST.\pDevising CONTEST strategies is one way\nof becoming a better TRAINER, I'd say.$
```

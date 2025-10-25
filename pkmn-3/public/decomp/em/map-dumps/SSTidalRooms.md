# SSTidalRooms

## Metadata
- **id**: `MAP_SS_TIDAL_ROOMS`
- **layout**: `LAYOUT_SS_TIDAL_ROOMS`
- **music**: `MUS_SAILING`
- **region_map_section**: `MAPSEC_DYNAMIC`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 4,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `SSTidalRooms_EventScript_Colton` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 34,11 | `MOVEMENT_TYPE_FACE_LEFT` | `SSTidalRooms_EventScript_Micah` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 21,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `SSTidalRooms_EventScript_Thomas` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 5,14 | `MOVEMENT_TYPE_FACE_DOWN` | `SSTidalRooms_EventScript_Jed` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 4,14 | `MOVEMENT_TYPE_FACE_DOWN` | `SSTidalRooms_EventScript_Lea` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 22,11 | `MOVEMENT_TYPE_FACE_DOWN` | `SSTidalRooms_EventScript_Garret` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 15,6 | `MOVEMENT_TYPE_FACE_LEFT` | `SSTidalRooms_EventScript_Naomi` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 28,5 | `MOVEMENT_TYPE_FACE_UP` | `SSTidalRooms_EventScript_SnatchGiver` | `FLAG_HIDE_SS_TIDAL_ROOMS_SNATCH_GIVER` |

## Warps (12)
- #0 (4,16) → `MAP_SS_TIDAL_CORRIDOR` warp #0
- #1 (5,16) → `MAP_SS_TIDAL_CORRIDOR` warp #0
- #2 (13,16) → `MAP_SS_TIDAL_CORRIDOR` warp #1
- #3 (14,16) → `MAP_SS_TIDAL_CORRIDOR` warp #1
- #4 (22,16) → `MAP_SS_TIDAL_CORRIDOR` warp #2
- #5 (23,16) → `MAP_SS_TIDAL_CORRIDOR` warp #2
- #6 (31,16) → `MAP_SS_TIDAL_CORRIDOR` warp #3
- #7 (32,16) → `MAP_SS_TIDAL_CORRIDOR` warp #3
- #8 (4,1) → `MAP_SS_TIDAL_CORRIDOR` warp #4
- #9 (13,1) → `MAP_SS_TIDAL_CORRIDOR` warp #5
- #10 (22,1) → `MAP_SS_TIDAL_CORRIDOR` warp #6
- #11 (31,1) → `MAP_SS_TIDAL_CORRIDOR` warp #7

## BG events / signs (2)
- (15,11) [sign] → `SSTidalRooms_EventScript_Bed`
- (15,12) [sign] → `SSTidalRooms_EventScript_Bed`

## Referenced flags (1)
- `FLAG_RECEIVED_TM_SNATCH`

## Referenced variables (1)
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_OutOfCenterPartyHeal`
- `SSTidalRooms_EventScript_ProgessCruiseAfterBed`

## Scripts (10)
### SSTidalRooms_EventScript_SnatchGiver
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_TM_SNATCH, SSTidalRooms_EventScript_ExplainSnatch
msgbox SSTidalRooms_Text_NotSuspiciousTakeThis, MSGBOX_DEFAULT
giveitem ITEM_TM_SNATCH
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_TM_SNATCH
msgbox SSTidalRooms_Text_ExplainSnatch, MSGBOX_DEFAULT
release
end
```
### SSTidalRooms_EventScript_ExplainSnatch
```
msgbox SSTidalRooms_Text_ExplainSnatch, MSGBOX_DEFAULT
release
end
```
### SSTidalRooms_EventScript_Bed
```
lockall
msgbox SSTidalRooms_Text_TakeRestOnBed, MSGBOX_DEFAULT
closemessage
call Common_EventScript_OutOfCenterPartyHeal
call SSTidalRooms_EventScript_ProgessCruiseAfterBed
releaseall
end
```
### SSTidalRooms_EventScript_Colton
```
trainerbattle_single TRAINER_COLTON, SSTidalRooms_Text_ColtonIntro, SSTidalRooms_Text_ColtonDefeat
msgbox SSTidalRooms_Text_ColtonPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Micah
```
trainerbattle_single TRAINER_MICAH, SSTidalRooms_Text_MicahIntro, SSTidalRooms_Text_MicahDefeat
msgbox SSTidalRooms_Text_MicahPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Thomas
```
trainerbattle_single TRAINER_THOMAS, SSTidalRooms_Text_ThomasIntro, SSTidalRooms_Text_ThomasDefeat
msgbox SSTidalRooms_Text_ThomasPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Jed
```
trainerbattle_double TRAINER_LEA_AND_JED, SSTidalRooms_Text_JedIntro, SSTidalRooms_Text_JedDefeat, SSTidalRooms_Text_JedNotEnoughMons
msgbox SSTidalRooms_Text_JedPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Lea
```
trainerbattle_double TRAINER_LEA_AND_JED, SSTidalRooms_Text_LeaIntro, SSTidalRooms_Text_LeaDefeat, SSTidalRooms_Text_LeaNotEnoughMons
msgbox SSTidalRooms_Text_LeaPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Garret
```
trainerbattle_single TRAINER_GARRET, SSTidalRooms_Text_GarretIntro, SSTidalRooms_Text_GarretDefeat
msgbox SSTidalRooms_Text_GarretPostBattle, MSGBOX_AUTOCLOSE
end
```
### SSTidalRooms_EventScript_Naomi
```
trainerbattle_single TRAINER_NAOMI, SSTidalRooms_Text_NaomiIntro, SSTidalRooms_Text_NaomiDefeat
msgbox SSTidalRooms_Text_NaomiPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (26)
### SSTidalRooms_Text_TakeRestOnBed
```
There's a bed…\nLet's take a rest.$
```
### SSTidalRooms_Text_ColtonIntro
```
I often sail to LILYCOVE CITY.\pI enjoy attending CONTESTS,\nyou see.$
```
### SSTidalRooms_Text_ColtonDefeat
```
That was an enjoyable match!$
```
### SSTidalRooms_Text_ColtonPostBattle
```
I get so excited imagining what kinds\nof POKéMON I'll get to see in the next\lCONTEST. The anticipation of it thrills!$
```
### SSTidalRooms_Text_MicahIntro
```
Are your friends strong?$
```
### SSTidalRooms_Text_MicahDefeat
```
Your friends are, indeed, strong.$
```
### SSTidalRooms_Text_MicahPostBattle
```
Friends need not be human.\nFor me, POKéMON are treasured friends!$
```
### SSTidalRooms_Text_ThomasIntro
```
Child…\nDid you knock on the door?$
```
### SSTidalRooms_Text_ThomasDefeat
```
A loss is to be accepted without haste\nor panic.$
```
### SSTidalRooms_Text_ThomasPostBattle
```
To be never ruffled in any situation is\nthe GENTLEMAN's code of conduct.$
```
### SSTidalRooms_Text_JedIntro
```
JED: I feel a little shy about this, but…\nWe'll show you our lovey-dovey power!$
```
### SSTidalRooms_Text_JedDefeat
```
JED: Sigh…$
```
### SSTidalRooms_Text_JedPostBattle
```
JED: It's the first time that our lovey-\ndovey power couldn't prevail!\lYou must be an awesome TRAINER!$
```
### SSTidalRooms_Text_JedNotEnoughMons
```
JED: You only have one POKéMON?\nIsn't that just too lonesome?$
```
### SSTidalRooms_Text_LeaIntro
```
LEA: I feel a little silly, but…\nWe'll show you our lovey-dovey power!$
```
### SSTidalRooms_Text_LeaDefeat
```
LEA: Oh, boo!$
```
### SSTidalRooms_Text_LeaPostBattle
```
LEA: I can't believe it!\nOur lovey-dovey power failed…\lYou must be an awesome TRAINER!$
```
### SSTidalRooms_Text_LeaNotEnoughMons
```
LEA: I wanted to battle…\nBut you don't even have two POKéMON…$
```
### SSTidalRooms_Text_GarretIntro
```
Ah, you've come just in time.\pI'm bored, you see.\nYou may entertain me.$
```
### SSTidalRooms_Text_GarretDefeat
```
…That will do.$
```
### SSTidalRooms_Text_GarretPostBattle
```
Perhaps I shall get Father to acquire\na yacht for me.\lA yacht for me and POKéMON!$
```
### SSTidalRooms_Text_NaomiIntro
```
Oh, you're such an adorable TRAINER.\nWould you like to have tea?\lOr would you rather battle?$
```
### SSTidalRooms_Text_NaomiDefeat
```
I see.\nYou're the active sort.$
```
### SSTidalRooms_Text_NaomiPostBattle
```
A world cruise on a luxury liner has its\ncharms, I must say…\pBut, I will admit there is an appealing\nside to touring HOENN by ferry.$
```
### SSTidalRooms_Text_NotSuspiciousTakeThis
```
Uh… Hi! I… I'm not acting suspicious!\nUh… You can have this! For free!\pIt… Honestly, I didn't SNATCH it from\nsomeone! I'd never do such a thing!\lIt's clean! You can use it!$
```
### SSTidalRooms_Text_ExplainSnatch
```
SNATCH steals the beneficial effects\nof certain moves before they can be\lused by a foe or ally.$
```

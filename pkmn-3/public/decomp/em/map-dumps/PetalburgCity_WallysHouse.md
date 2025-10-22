# PetalburgCity_WallysHouse

## Metadata
- **id**: `MAP_PETALBURG_CITY_WALLYS_HOUSE`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_PETALBURG`
- **region_map_section**: `MAPSEC_PETALBURG_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_WALLYS_HOUSE_WALLYS_DAD` | `OBJ_EVENT_GFX_POKEFAN_M` | 3,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `PetalburgCity_WallysHouse_EventScript_WallysDad` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 7,5 | `MOVEMENT_TYPE_FACE_LEFT` | `PetalburgCity_WallysHouse_EventScript_WallysMom` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_PETALBURG_CITY` warp #1
- #1 (4,7) → `MAP_PETALBURG_CITY` warp #1

## Referenced flags (3)
- `FLAG_DEFEATED_WALLY_VICTORY_ROAD`
- `FLAG_RECEIVED_HM_SURF`
- `FLAG_THANKED_FOR_PLAYING_WITH_WALLY`

## Referenced variables (1)
- `VAR_PETALBURG_CITY_STATE`

## Scripts (11)
### PetalburgCity_WallysHouse_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, PetalburgCity_WallysHouse_OnFrame
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, PetalburgCity_WallysHouse_OnWarp
```
### PetalburgCity_WallysHouse_OnWarp
```
map_script_2 VAR_PETALBURG_CITY_STATE, 4, PetalburgCity_WallysHouse_EventScript_PlayerWallysDadFaceEachOther
```
### PetalburgCity_WallysHouse_EventScript_PlayerWallysDadFaceEachOther
```
turnobject LOCALID_PLAYER, DIR_EAST
turnobject LOCALID_WALLYS_HOUSE_WALLYS_DAD, DIR_WEST
end
```
### PetalburgCity_WallysHouse_OnFrame
```
map_script_2 VAR_PETALBURG_CITY_STATE, 4, PetalburgCity_WallysHouse_EventScript_GiveHMSurf
```
### PetalburgCity_WallysHouse_EventScript_GiveHMSurf
```
lockall
msgbox PetalburgCity_WallysHouse_Text_PleaseExcuseUs, MSGBOX_DEFAULT
giveitem ITEM_HM_SURF
setflag FLAG_RECEIVED_HM_SURF
msgbox PetalburgCity_WallysHouse_Text_SurfGoAllSortsOfPlaces, MSGBOX_DEFAULT
setvar VAR_PETALBURG_CITY_STATE, 5
releaseall
end
```
### PetalburgCity_WallysHouse_EventScript_WallysDad
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_WALLY_VICTORY_ROAD, PetalburgCity_WallysHouse_EventScript_DefeatedWallyInVictoryRoad
goto_if_set FLAG_RECEIVED_HM_SURF, PetalburgCity_WallysHouse_EventScript_ReceievedHMSurf
goto_if_set FLAG_THANKED_FOR_PLAYING_WITH_WALLY, PetalburgCity_WallysHouse_EventScript_PlayedWithWally
msgbox PetalburgCity_WallysHouse_Text_ThanksForPlayingWithWally, MSGBOX_DEFAULT
setflag FLAG_THANKED_FOR_PLAYING_WITH_WALLY
release
end
```
### PetalburgCity_WallysHouse_EventScript_ReceievedHMSurf
```
msgbox PetalburgCity_WallysHouse_Text_WallyIsComingHomeSoon, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_WallysHouse_EventScript_DefeatedWallyInVictoryRoad
```
msgbox PetalburgCity_WallysHouse_Text_YouMetWallyInEverGrandeCity, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_WallysHouse_EventScript_PlayedWithWally
```
msgbox PetalburgCity_WallysHouse_Text_WonderHowWallyIsDoing, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_WallysHouse_EventScript_WallysMom
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_HM_SURF, PetalburgCity_WallysHouse_EventScript_ReceivedHMSurf
msgbox PetalburgCity_WallysHouse_Text_WallyWasReallyHappy, MSGBOX_DEFAULT
release
end
```
### PetalburgCity_WallysHouse_EventScript_ReceivedHMSurf
```
msgbox PetalburgCity_WallysHouse_Text_WallyLeftWithoutTelling, MSGBOX_DEFAULT
release
end
```

## Texts (8)
### PetalburgCity_WallysHouse_Text_ThanksForPlayingWithWally
```
You're…\nAh, you must be {PLAYER}{KUN}, right?\pThank you for playing with WALLY a\nlittle while ago.\pHe's been frail and sickly ever\nsince he was a baby.\pWe've sent him to stay with my relatives\nin VERDANTURF TOWN for a while.\pThe air is a lot cleaner there\nthan it is here.\pWhat's that? Where's WALLY?\nHe's already left, our WALLY.\pI wonder where he could have\ngotten by now?$
```
### PetalburgCity_WallysHouse_Text_WonderHowWallyIsDoing
```
I wonder how our WALLY is doing?$
```
### PetalburgCity_WallysHouse_Text_PleaseExcuseUs
```
{PLAYER}{KUN}! Please excuse us for\ndragging you here this way.\pBut our WALLY's become very healthy\nsince he went to VERDANTURF TOWN.\pWe owe it all to you!\pWhen WALLY left town, you helped\nhim catch a POKéMON, right?\pI think that made WALLY really\nhappy.\pActually, not just WALLY.\nIt made me, his father, happy too.\pHappy that he's gained such a great\nfriend as you.\pThis isn't a bribe or anything, but\nI'd really like you to have this.$
```
### PetalburgCity_WallysHouse_Text_SurfGoAllSortsOfPlaces
```
If your POKéMON can SURF, you'll be\nable to go to all sorts of places.$
```
### PetalburgCity_WallysHouse_Text_WallyIsComingHomeSoon
```
WALLY's coming home soon.\nI'm looking forward to that.$
```
### PetalburgCity_WallysHouse_Text_YouMetWallyInEverGrandeCity
```
Oh? You met WALLY in\nEVER GRANDE CITY?\pOh, {PLAYER}{KUN}, don't be silly.\pHe may have gotten healthy, but he\ncan't go somewhere far away like\lthat all by himself.$
```
### PetalburgCity_WallysHouse_Text_WallyWasReallyHappy
```
WALLY was really happy when he told\nus that he caught a POKéMON.\pIt's been ages since I've seen him\nsmile like that.$
```
### PetalburgCity_WallysHouse_Text_WallyLeftWithoutTelling
```
I want you to keep this a secret\nfrom my husband…\pBut our WALLY left VERDANTURF TOWN\nwithout telling anyone.\pYou know, WALLY is frail, but\nhe's surprisingly strong-willed.\pI'm sure that he'll come back safe\nand sound one day!$
```

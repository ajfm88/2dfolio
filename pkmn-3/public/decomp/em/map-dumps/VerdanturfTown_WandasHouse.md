# VerdanturfTown_WandasHouse

## Metadata
- **id**: `MAP_VERDANTURF_TOWN_WANDAS_HOUSE`
- **layout**: `LAYOUT_VERDANTURF_TOWN_WANDAS_HOUSE`
- **music**: `MUS_VERDANTURF`
- **region_map_section**: `MAPSEC_VERDANTURF_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WALLY` | 14,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `VerdanturfTown_WandasHouse_EventScript_Wally` | `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLY` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 5,4 | `MOVEMENT_TYPE_FACE_DOWN` | `VerdanturfTown_WandasHouse_EventScript_WandasBoyfriend` | `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WANDAS_BOYFRIEND` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 7,2 | `MOVEMENT_TYPE_FACE_DOWN` | `VerdanturfTown_WandasHouse_EventScript_WallysUncle` | `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WALLYS_UNCLE` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 2,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `VerdanturfTown_WandasHouse_EventScript_WallysAunt` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 5,5 | `MOVEMENT_TYPE_FACE_LEFT` | `VerdanturfTown_WandasHouse_EventScript_Wanda` | `FLAG_HIDE_VERDANTURF_TOWN_WANDAS_HOUSE_WANDA` |

## Warps (2)
- #0 (7,7) → `MAP_VERDANTURF_TOWN` warp #3
- #1 (8,7) → `MAP_VERDANTURF_TOWN` warp #3

## Referenced flags (5)
- `FLAG_DEFEATED_LAVARIDGE_GYM`
- `FLAG_DEFEATED_WALLY_MAUVILLE`
- `FLAG_DEFEATED_WALLY_VICTORY_ROAD`
- `FLAG_RUSTURF_TUNNEL_OPENED`
- `FLAG_WALLY_SPEECH`

## Scripts (13)
### VerdanturfTown_WandasHouse_EventScript_Wally
```
lock
faceplayer
goto_if_set FLAG_WALLY_SPEECH, VerdanturfTown_WandasHouse_EventScript_WallyShortSpeech
msgbox VerdanturfTown_WandasHouse_Text_StrongerSpeech, MSGBOX_DEFAULT
setflag FLAG_WALLY_SPEECH
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallyShortSpeech
```
msgbox VerdanturfTown_WandasHouse_Text_StrongerSpeechShort, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysUncle
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_WALLY_VICTORY_ROAD, VerdanturfTown_WandasHouse_EventScript_WallysUncleEverGrande
goto_if_set FLAG_DEFEATED_LAVARIDGE_GYM, VerdanturfTown_WandasHouse_EventScript_WallysUncleSlippedOff
msgbox VerdanturfTown_WandasHouse_Text_WallysNextDoor, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysUncleSlippedOff
```
msgbox VerdanturfTown_WandasHouse_Text_WallySlippedOff, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysUncleEverGrande
```
msgbox VerdanturfTown_WandasHouse_Text_WallyGoneThatFar, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WandasBoyfriend
```
msgbox VerdanturfTown_WandasHouse_Text_CanSeeGirlfriendEveryDay, MSGBOX_NPC
end
```
### VerdanturfTown_WandasHouse_EventScript_Wanda
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_LAVARIDGE_GYM, VerdanturfTown_WandasHouse_EventScript_WandaDontWorry
goto_if_set FLAG_DEFEATED_WALLY_MAUVILLE, VerdanturfTown_WandasHouse_EventScript_MeetWanda
msgbox VerdanturfTown_WandasHouse_Text_DontWorryAboutWally, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_MeetWanda
```
msgbox VerdanturfTown_WandasHouse_Text_MeetWanda, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WandaDontWorry
```
msgbox VerdanturfTown_WandasHouse_Text_DontWorryAboutWally, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysAunt
```
lock
faceplayer
goto_if_set FLAG_DEFEATED_WALLY_VICTORY_ROAD, VerdanturfTown_WandasHouse_EventScript_WallysAuntEverGrande
goto_if_set FLAG_DEFEATED_LAVARIDGE_GYM, VerdanturfTown_WandasHouse_EventScript_WallysAuntAnythingHappened
goto_if_set FLAG_RUSTURF_TUNNEL_OPENED, VerdanturfTown_WandasHouse_EventScript_WallysAuntTunnelOpen
msgbox VerdanturfTown_WandasHouse_Text_DaughtersBoyfriendDriven, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysAuntTunnelOpen
```
msgbox VerdanturfTown_WandasHouse_Text_DaughtersBoyfriendWasDigging, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysAuntAnythingHappened
```
msgbox VerdanturfTown_WandasHouse_Text_IfAnythingHappenedToWally, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_WandasHouse_EventScript_WallysAuntEverGrande
```
msgbox VerdanturfTown_WandasHouse_Text_WallyWasInEverGrande, MSGBOX_DEFAULT
release
end
```

## Texts (12)
### VerdanturfTown_WandasHouse_Text_StrongerSpeech
```
WALLY: I lost to you, {PLAYER}, but I'm\nnot feeling down anymore.\pBecause I have a new purpose in life.\nTogether with my RALTS, I'm going\lto challenge POKéMON GYMS and become\la great TRAINER.\pPlease watch me, {PLAYER}.\nI'm going to be stronger than you.\pWhen I do, I'm going to challenge you\nto another battle.$
```
### VerdanturfTown_WandasHouse_Text_StrongerSpeechShort
```
WALLY: Please watch me, {PLAYER}.\nI'm going to get stronger than you.\pWhen I do, I'm going to challenge you\nto another battle.$
```
### VerdanturfTown_WandasHouse_Text_WallysNextDoor
```
UNCLE: Oh! {PLAYER}{KUN}!\nWALLY's next door.\pBut, boy, there's something I have to\ntell you.\pThis natural environment is doing\nwonders for WALLY's health.\pMaybe it's not just the environment.\nIt could be POKéMON that are giving\lthe boy hope.$
```
### VerdanturfTown_WandasHouse_Text_WallySlippedOff
```
WALLY's gone away…\nHe slipped off on his own…$
```
### VerdanturfTown_WandasHouse_Text_WallyGoneThatFar
```
UNCLE: Is that right?\nWALLY's gone away that far all by\lhimself…\pWell, I have to give him credit--he is\nmy little brother's son.$
```
### VerdanturfTown_WandasHouse_Text_MeetWanda
```
WANDA: You are?\nOh, right, I get it!\pYou're the {PLAYER} who WALLY was\ntelling me about.\pI'm WALLY's cousin.\nGlad to meet you!\pI think WALLY's become a lot more lively\nand healthy since he came here.$
```
### VerdanturfTown_WandasHouse_Text_DontWorryAboutWally
```
WANDA: Don't worry about WALLY.\nHe'll be just fine.\pI know my little cousin, and he has\nPOKéMON with him, too.$
```
### VerdanturfTown_WandasHouse_Text_CanSeeGirlfriendEveryDay
```
Thanks to you, I can see my girlfriend\nevery day.\lHappy? You bet I am!$
```
### VerdanturfTown_WandasHouse_Text_DaughtersBoyfriendDriven
```
My daughter's boyfriend is a very\ndriven and passionate sort of person.\pHe's been digging a tunnel nonstop\njust so he can see my daughter.\pMy daughter's a little concerned,\nso she goes out to the tunnel a lot.$
```
### VerdanturfTown_WandasHouse_Text_DaughtersBoyfriendWasDigging
```
It's amazing. My daughter's boyfriend\nwas digging the tunnel by hand!\pIt's so incredible!$
```
### VerdanturfTown_WandasHouse_Text_IfAnythingHappenedToWally
```
If anything were to happen to WALLY,\nI would never be able to look his\lparents in PETALBURG in the eye…$
```
### VerdanturfTown_WandasHouse_Text_WallyWasInEverGrande
```
WALLY was in EVER GRANDE?\pHis parents in PETALBURG would be\nastonished to hear that!$
```

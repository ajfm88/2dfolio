# MtPyre_2F

## Metadata
- **id**: `MAP_MT_PYRE_2F`
- **layout**: `LAYOUT_MT_PYRE_2F`
- **music**: `MUS_MT_PYRE`
- **region_map_section**: `MAPSEC_MT_PYRE`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MANIAC` | 3,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtPyre_2F_EventScript_Mark` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 0,10 | `MOVEMENT_TYPE_LOOK_AROUND` | `MtPyre_2F_EventScript_ItemUltraBall` | `FLAG_ITEM_MT_PYRE_2F_ULTRA_BALL` |
| `` | `OBJ_EVENT_GFX_WOMAN_1` | 9,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtPyre_2F_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 12,10 | `MOVEMENT_TYPE_FACE_DOWN` | `MtPyre_2F_EventScript_PokefanM` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 2,9 | `MOVEMENT_TYPE_FACE_DOWN` | `MtPyre_2F_EventScript_Dez` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 3,9 | `MOVEMENT_TYPE_FACE_DOWN` | `MtPyre_2F_EventScript_Luke` | `0` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 6,9 | `MOVEMENT_TYPE_FACE_UP` | `MtPyre_2F_EventScript_Zander` | `0` |
| `` | `OBJ_EVENT_GFX_HEX_MANIAC` | 6,6 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `MtPyre_2F_EventScript_Leah` | `0` |

## Warps (5)
- #0 (2,1) → `MAP_MT_PYRE_1F` warp #4
- #1 (10,1) → `MAP_MT_PYRE_3F` warp #0
- #2 (10,12) → `MAP_MT_PYRE_3F` warp #4
- #3 (6,12) → `MAP_MT_PYRE_3F` warp #5
- #4 (11,9) → `MAP_MT_PYRE_1F` warp #5

## Scripts (9)
### MtPyre_2F_MapScripts
```
map_script MAP_SCRIPT_ON_FRAME_TABLE, CaveHole_CheckFallDownHole
map_script MAP_SCRIPT_ON_TRANSITION, CaveHole_FixCrackedGround
map_script MAP_SCRIPT_ON_RESUME, MtPyre_2F_SetHoleWarp
```
### MtPyre_2F_SetHoleWarp
```
setstepcallback STEP_CB_CRACKED_FLOOR
setholewarp MAP_MT_PYRE_1F
end
```
### MtPyre_2F_EventScript_Woman
```
msgbox MtPyre_2F_Text_MemoriesOfSkitty, MSGBOX_NPC
end
```
### MtPyre_2F_EventScript_PokefanM
```
msgbox MtPyre_2F_Text_TumbledFromFloorAbove, MSGBOX_NPC
end
```
### MtPyre_2F_EventScript_Mark
```
trainerbattle_single TRAINER_MARK, MtPyre_2F_Text_MarkIntro, MtPyre_2F_Text_MarkDefeat
msgbox MtPyre_2F_Text_MarkPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_2F_EventScript_Luke
```
trainerbattle_double TRAINER_DEZ_AND_LUKE, MtPyre_2F_Text_LukeIntro, MtPyre_2F_Text_LukeDefeat, MtPyre_2F_Text_LukeNotEnoughMons
msgbox MtPyre_2F_Text_LukePostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_2F_EventScript_Dez
```
trainerbattle_double TRAINER_DEZ_AND_LUKE, MtPyre_2F_Text_DezIntro, MtPyre_2F_Text_DezDefeat, MtPyre_2F_Text_DezNotEnoughMons
msgbox MtPyre_2F_Text_DezPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_2F_EventScript_Leah
```
trainerbattle_single TRAINER_LEAH, MtPyre_2F_Text_LeahIntro, MtPyre_2F_Text_LeahDefeat
msgbox MtPyre_2F_Text_LeahPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_2F_EventScript_Zander
```
trainerbattle_single TRAINER_ZANDER, MtPyre_2F_Text_ZanderIntro, MtPyre_2F_Text_ZanderDefeat
msgbox MtPyre_2F_Text_ZanderPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (19)
### MtPyre_2F_Text_MemoriesOfSkitty
```
Memories of my darling SKITTY…\nMy eyes overflow thinking about it.$
```
### MtPyre_2F_Text_TumbledFromFloorAbove
```
Ooch, ouch… There are holes in the\nground here and there.\pI didn't notice and took a tumble from\nthe floor above.$
```
### MtPyre_2F_Text_MarkIntro
```
Hey! Are you searching for POKéMON?\nYou came along after me! You're rude!$
```
### MtPyre_2F_Text_MarkDefeat
```
Ayieeeeh!\nI'm sorry, forgive me, please!$
```
### MtPyre_2F_Text_MarkPostBattle
```
People don't come here often, so\nI thought there'd be rare POKéMON.$
```
### MtPyre_2F_Text_LukeIntro
```
LUKE: We're here on a dare.\pHeheh, if I show her how cool I am,\nshe'll fall for me. I know it!\pI know! I'll cream you and show her\nhow cool I am!$
```
### MtPyre_2F_Text_LukeDefeat
```
LUKE: Whoopsie!$
```
### MtPyre_2F_Text_LukePostBattle
```
LUKE: Well, we lost but that's okay!\nI'm right here by your side.\lWe'll make it through this dare!$
```
### MtPyre_2F_Text_LukeNotEnoughMons
```
LUKE: If you want to take me on,\nbring some more POKéMON.\pIf you don't, I won't be able to show\noff to my girl how cool I am!$
```
### MtPyre_2F_Text_DezIntro
```
DEZ: I came here on a dare with my\nboyfriend.\pIt's really scary, but I'm with my\nboyfriend. It's okay.\pI know! I'll get my boyfriend to look\ncool by beating you!$
```
### MtPyre_2F_Text_DezDefeat
```
DEZ: Waaaah! I'm scared!$
```
### MtPyre_2F_Text_DezPostBattle
```
DEZ: We're lovey-dovey, so we don't\ncare if we lose!$
```
### MtPyre_2F_Text_DezNotEnoughMons
```
DEZ: If you want to challenge us, you\nshould bring at least two POKéMON.\pMy boyfriend's strong.\nJust one POKéMON won't do at all.$
```
### MtPyre_2F_Text_LeahIntro
```
You are an unfamiliar sight…\nDepart before anything befalls you!$
```
### MtPyre_2F_Text_LeahDefeat
```
Hmm…\nYou're durable.$
```
### MtPyre_2F_Text_LeahPostBattle
```
Our family has been TRAINERS here\nsince my great-grandmother's time…\pIt is my duty to protect this\nmountain…$
```
### MtPyre_2F_Text_ZanderIntro
```
Kiyaaaaah!\nI'm terrified!$
```
### MtPyre_2F_Text_ZanderDefeat
```
Nooooooo!\nI lost my wits!$
```
### MtPyre_2F_Text_ZanderPostBattle
```
I get freaked out every time I see\nanything move…\pI shouldn't have come here to train…$
```

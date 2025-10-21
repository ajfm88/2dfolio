# LilycoveCity_House3

## Metadata
- **id**: `MAP_LILYCOVE_CITY_HOUSE3`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 3,4 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_House3_EventScript_GameBoyKid4` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 7,4 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_House3_EventScript_PokefanF` | `0` |
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 1,4 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_House3_EventScript_GameBoyKid2` | `0` |
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 2,5 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_House3_EventScript_GameBoyKid3` | `0` |
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_House3_EventScript_GameBoyKid1` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 7,5 | `MOVEMENT_TYPE_FACE_LEFT` | `LilycoveCity_House3_EventScript_Man` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_LILYCOVE_CITY` warp #10
- #1 (4,7) → `MAP_LILYCOVE_CITY` warp #10

## Referenced variables (3)
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_TEMP_1`

## Scripts (13)
### LilycoveCity_House3_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LilycoveCity_House3_OnTransition
```
### LilycoveCity_House3_OnTransition
```
random 4
copyvar VAR_TEMP_1, VAR_RESULT
end
```
### LilycoveCity_House3_EventScript_PokefanF
```
lock
faceplayer
msgbox LilycoveCity_House3_Text_LearnFromMasterOfPokeblocks, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LilycoveCity_House3_EventScript_DeclinePokeblockLearn
msgbox LilycoveCity_House3_Text_ExplainPokeblocks, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### LilycoveCity_House3_EventScript_DeclinePokeblockLearn
```
msgbox LilycoveCity_House3_Text_OhAreYouSure, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### LilycoveCity_House3_EventScript_Man
```
lock
faceplayer
msgbox LilycoveCity_House3_Text_HappyToHaveQuadruplets, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### LilycoveCity_House3_EventScript_GameBoyKid1
```
lock
faceplayer
switch VAR_TEMP_1
case 0, LilycoveCity_House3_EventScript_WereDoingMultiBattle
case 1, LilycoveCity_House3_EventScript_WereMixingRecords
case 2, LilycoveCity_House3_EventScript_WereBlendingBerries
case 3, LilycoveCity_House3_EventScript_WereDoingContest
end
```
### LilycoveCity_House3_EventScript_GameBoyKid2
```
lock
faceplayer
switch VAR_TEMP_1
case 0, LilycoveCity_House3_EventScript_WereDoingMultiBattle
case 1, LilycoveCity_House3_EventScript_WereMixingRecords
case 2, LilycoveCity_House3_EventScript_WereBlendingBerries
case 3, LilycoveCity_House3_EventScript_WereDoingContest
end
```
### LilycoveCity_House3_EventScript_GameBoyKid3
```
lock
faceplayer
switch VAR_TEMP_1
case 0, LilycoveCity_House3_EventScript_WereDoingMultiBattle
case 1, LilycoveCity_House3_EventScript_WereMixingRecords
case 2, LilycoveCity_House3_EventScript_WereBlendingBerries
case 3, LilycoveCity_House3_EventScript_WereDoingContest
end
```
### LilycoveCity_House3_EventScript_GameBoyKid4
```
lock
faceplayer
switch VAR_TEMP_1
case 0, LilycoveCity_House3_EventScript_WereDoingMultiBattle
case 1, LilycoveCity_House3_EventScript_WereMixingRecords
case 2, LilycoveCity_House3_EventScript_WereBlendingBerries
case 3, LilycoveCity_House3_EventScript_WereDoingContest
end
```
### LilycoveCity_House3_EventScript_WereDoingMultiBattle
```
msgbox LilycoveCity_House3_Text_GoingToWinMultiBattles, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_House3_EventScript_WereMixingRecords
```
msgbox LilycoveCity_House3_Text_LikeMixingAtRecordCorner, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_House3_EventScript_WereBlendingBerries
```
msgbox LilycoveCity_House3_Text_MakePokeblocksWithBerryBlender, MSGBOX_DEFAULT
release
end
```
### LilycoveCity_House3_EventScript_WereDoingContest
```
msgbox LilycoveCity_House3_Text_GoingToEnterContest, MSGBOX_DEFAULT
release
end
```

## Texts (8)
### LilycoveCity_House3_Text_LearnFromMasterOfPokeblocks
```
Oh, my, my! Are you traveling alone?\nBut you're so young! Good for you!\pI'm sure my kids could learn a thing\nor two from you!\pMe? I'm a master of {POKEBLOCK}S.\pIf I get serious just a little, why,\nI can concoct great {POKEBLOCK}S.\pWould you like to learn from me,\na master of {POKEBLOCK}S?$
```
### LilycoveCity_House3_Text_OhAreYouSure
```
Oh? Are you sure?\pYou shouldn't always try to do\neverything by yourself, dear!$
```
### LilycoveCity_House3_Text_ExplainPokeblocks
```
Oh, good! You're a smart soul!\nThis is a bit long, so listen up!\pAre you ready?\pIf you look at {POKEBLOCK}S, you should see\nthat they are rated on how they feel.\pThe lower the feel rating,\nthe better it is. Don't forget this!\pA good {POKEBLOCK} has a low feel\nrating and a high level.\pA POKéMON can eat more good\n{POKEBLOCK}S than ordinary ones, too.\pAnd this is important.\pIf you want to make smooth {POKEBLOCK}S,\nuse different kinds of BERRIES.\pDon't be stingy--the kinds of BERRIES\naffect the smoothness of {POKEBLOCK}S.\pAnd another thing.\pThe more people blending BERRIES,\nthe smoother the {POKEBLOCK}S.\pThat's why you should talk to other\npeople and make {POKEBLOCK}S together.\pThat's about all you need to know to\nmake good {POKEBLOCK}S.\pIf everyone had POKéMON they love,\nsmooth {POKEBLOCK}S, and a loving family,\lthe world would be a happier place.\pDon't give up, dear!$
```
### LilycoveCity_House3_Text_HappyToHaveQuadruplets
```
When my wife gave birth to quadruplets,\nyou bet I was shocked.\pBut, now, seeing them play together,\nit makes me happy.$
```
### LilycoveCity_House3_Text_GoingToWinMultiBattles
```
We're having MULTI BATTLES, but I know\nI'm going to win.$
```
### LilycoveCity_House3_Text_LikeMixingAtRecordCorner
```
We like mixing stuff at\nthe RECORD CORNER.\pBut what gets mixed up?$
```
### LilycoveCity_House3_Text_MakePokeblocksWithBerryBlender
```
We're going to make super {POKEBLOCK}S\nwith a BERRY BLENDER!$
```
### LilycoveCity_House3_Text_GoingToEnterContest
```
I want to brag about how tough my\nPOKéMON is, so we're going to enter\la CONTEST together.$
```

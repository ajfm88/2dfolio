# Route113_GlassWorkshop

## Metadata
- **id**: `MAP_ROUTE113_GLASS_WORKSHOP`
- **layout**: `LAYOUT_HOUSE4`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_ROUTE_113`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_1` | 2,3 | `MOVEMENT_TYPE_FACE_DOWN` | `Route113_GlassWorkshop_EventScript_GlassWorker` | `0` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 5,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `Route113_GlassWorkshop_EventScript_NinjaBoy` | `0` |

## Warps (2)
- #0 (3,8) → `MAP_ROUTE113` warp #0
- #1 (4,8) → `MAP_ROUTE113` warp #0

## Referenced flags (1)
- `FLAG_LANDMARK_GLASS_WORKSHOP`

## Referenced variables (9)
- `VAR_0x8004`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_0x800A`
- `VAR_1`
- `VAR_2`
- `VAR_ASH_GATHER_COUNT`
- `VAR_GLASS_WORKSHOP_STATE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_BagIsFull`
- `Common_EventScript_NoRoomForDecor`

## Scripts (34)
### Route113_GlassWorkshop_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route113_GlassWorkshop_OnTransition
```
### Route113_GlassWorkshop_OnTransition
```
setflag FLAG_LANDMARK_GLASS_WORKSHOP
call_if_eq VAR_GLASS_WORKSHOP_STATE, 1, Route113_GlassWorkshop_EventScript_ReenterWorkshopAfterSootSack
end
```
### Route113_GlassWorkshop_EventScript_ReenterWorkshopAfterSootSack
```
setvar VAR_GLASS_WORKSHOP_STATE, 2
return
```
### Route113_GlassWorkshop_EventScript_GlassWorker
```
lock
faceplayer
goto_if_ge VAR_GLASS_WORKSHOP_STATE, 10, Route113_GlassWorkshop_EventScript_GiveItemAfterNoRoom
goto_if_eq VAR_GLASS_WORKSHOP_STATE, 2, Route113_GlassWorkshop_EventScript_CheckCollectedAsh
goto_if_eq VAR_GLASS_WORKSHOP_STATE, 1, Route113_GlassWorkshop_EventScript_ExplainSootSack
msgbox Route113_GlassWorkshop_Text_GoCollectAshWithThis, MSGBOX_DEFAULT
giveitem ITEM_SOOT_SACK
setvar VAR_GLASS_WORKSHOP_STATE, 1
msgbox Route113_GlassWorkshop_Text_ExplainSootSack, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_ExplainSootSack
```
msgbox Route113_GlassWorkshop_Text_ExplainSootSack, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_CheckCollectedAsh
```
checkitem ITEM_SOOT_SACK
goto_if_eq VAR_RESULT, FALSE, Route113_GlassWorkshop_EventScript_SootSackNotInBag
msgbox Route113_GlassWorkshop_Text_LetsSeeCollectedAshes, MSGBOX_DEFAULT
goto_if_lt VAR_ASH_GATHER_COUNT, LOWEST_ASH_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAsh
message Route113_GlassWorkshop_Text_WhichGlassItemWoudYouLike
waitmessage
goto Route113_GlassWorkshop_EventScript_ChooseGlassItem
end
```
### Route113_GlassWorkshop_EventScript_SootSackNotInBag
```
msgbox Route113_GlassWorkshop_Text_HaventGotYourSootSack, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_ChooseGlassItem
```
setvar VAR_0x8009, 0
setvar VAR_0x8004, SCROLL_MULTI_GLASS_WORKSHOP_VENDOR
special ShowScrollableMultichoice
switch VAR_RESULT
case 0, Route113_GlassWorkshop_EventScript_BlueFlute
case 1, Route113_GlassWorkshop_EventScript_YellowFlute
case 2, Route113_GlassWorkshop_EventScript_RedFlute
case 3, Route113_GlassWorkshop_EventScript_WhiteFlute
case 4, Route113_GlassWorkshop_EventScript_BlackFlute
case 5, Route113_GlassWorkshop_EventScript_PrettyChair
case 6, Route113_GlassWorkshop_EventScript_PrettyDesk
case 7, Route113_GlassWorkshop_EventScript_CancelGlassItemSelect
case MULTI_B_PRESSED, Route113_GlassWorkshop_EventScript_CancelGlassItemSelect
end
```
### Route113_GlassWorkshop_EventScript_BlueFlute
```
setvar VAR_0x8008, ITEM_BLUE_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, BLUE_FLUTE_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, BLUE_FLUTE_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 10
subvar VAR_ASH_GATHER_COUNT, BLUE_FLUTE_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_YellowFlute
```
setvar VAR_0x8008, ITEM_YELLOW_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, YELLOW_FLUTE_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, YELLOW_FLUTE_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 11
subvar VAR_ASH_GATHER_COUNT, YELLOW_FLUTE_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_RedFlute
```
setvar VAR_0x8008, ITEM_RED_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, RED_FLUTE_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, RED_FLUTE_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 12
subvar VAR_ASH_GATHER_COUNT, RED_FLUTE_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_WhiteFlute
```
setvar VAR_0x8008, ITEM_WHITE_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, WHITE_FLUTE_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, WHITE_FLUTE_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 13
subvar VAR_ASH_GATHER_COUNT, WHITE_FLUTE_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_BlackFlute
```
setvar VAR_0x8008, ITEM_BLACK_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, BLACK_FLUTE_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, BLACK_FLUTE_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 14
subvar VAR_ASH_GATHER_COUNT, BLACK_FLUTE_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_PrettyChair
```
setvar VAR_0x8009, 1
setvar VAR_0x8008, DECOR_PRETTY_CHAIR
bufferdecorationname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, PRETTY_CHAIR_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, PRETTY_CHAIR_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 15
subvar VAR_ASH_GATHER_COUNT, PRETTY_CHAIR_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_PrettyDesk
```
setvar VAR_0x8009, 1
setvar VAR_0x8008, DECOR_PRETTY_DESK
bufferdecorationname STR_VAR_1, VAR_0x8008
setvar VAR_0x800A, PRETTY_DESK_PRICE
goto_if_lt VAR_ASH_GATHER_COUNT, PRETTY_DESK_PRICE, Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
msgbox Route113_GlassWorkshop_Text_IsThatTheItemForYou, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, Route113_GlassWorkshop_EventScript_ChooseDifferentItem
setvar VAR_GLASS_WORKSHOP_STATE, 16
subvar VAR_ASH_GATHER_COUNT, PRETTY_DESK_PRICE
goto Route113_GlassWorkshop_EventScript_MakeGlassItem
end
```
### Route113_GlassWorkshop_EventScript_CancelGlassItemSelect
```
msgbox Route113_GlassWorkshop_Text_AllThatAshButDontWantAnything, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_NotEnoughAsh
```
setvar VAR_0x800A, LOWEST_ASH_PRICE
subvar VAR_0x800A, VAR_ASH_GATHER_COUNT
buffernumberstring STR_VAR_1, VAR_0x800A
msgbox Route113_GlassWorkshop_Text_NotEnoughAshNeedX, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_NotEnoughAshForItem
```
subvar VAR_0x800A, VAR_ASH_GATHER_COUNT
buffernumberstring STR_VAR_2, VAR_0x800A
message Route113_GlassWorkshop_Text_NotEnoughAshToMakeItem
waitmessage
goto Route113_GlassWorkshop_EventScript_ChooseGlassItem
end
```
### Route113_GlassWorkshop_EventScript_ChooseDifferentItem
```
message Route113_GlassWorkshop_Text_WhichWouldYouLike
waitmessage
goto Route113_GlassWorkshop_EventScript_ChooseGlassItem
end
```
### Route113_GlassWorkshop_EventScript_MakeGlassItem
```
msgbox Route113_GlassWorkshop_Text_IllMakeItemForYou, MSGBOX_DEFAULT
closemessage
fadescreen FADE_TO_BLACK
playse SE_SELECT
delay 30
fadescreen FADE_FROM_BLACK
msgbox Route113_GlassWorkshop_Text_IveFinishedGlassItem, MSGBOX_DEFAULT
call_if_eq VAR_0x8009, 0, Route113_GlassWorkshop_EventScript_GiveGlassFlute
call_if_eq VAR_0x8009, 1, Route113_GlassWorkshop_EventScript_GiveGlassDecor
setvar VAR_GLASS_WORKSHOP_STATE, 2
release
end
```
### Route113_GlassWorkshop_EventScript_GiveGlassFlute
```
giveitem VAR_0x8008
goto_if_eq VAR_RESULT, FALSE, Route113_GlassWorkshop_EventScript_NoRoomForFlute
return
```
### Route113_GlassWorkshop_EventScript_GiveGlassDecor
```
givedecoration VAR_0x8008
goto_if_eq VAR_RESULT, FALSE, Route113_GlassWorkshop_EventScript_NoRoomForDecor
return
```
### Route113_GlassWorkshop_EventScript_NoRoomForFlute
```
call Common_EventScript_BagIsFull
msgbox Route113_GlassWorkshop_Text_NoRoomInBag, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_NoRoomForDecor
```
call Common_EventScript_NoRoomForDecor
msgbox Route113_GlassWorkshop_Text_NoRoomInPC, MSGBOX_DEFAULT
release
end
```
### Route113_GlassWorkshop_EventScript_GiveItemAfterNoRoom
```
switch VAR_GLASS_WORKSHOP_STATE
case 10, Route113_GlassWorkshop_EventScript_GiveBlueFlute
case 11, Route113_GlassWorkshop_EventScript_GiveYellowFlute
case 12, Route113_GlassWorkshop_EventScript_GiveRedFlute
case 13, Route113_GlassWorkshop_EventScript_GiveWhiteFlute
case 14, Route113_GlassWorkshop_EventScript_GiveBlackFlute
case 15, Route113_GlassWorkshop_EventScript_GivePrettyChair
case 16, Route113_GlassWorkshop_EventScript_GivePrettyDesk
end
```
### Route113_GlassWorkshop_EventScript_GiveBlueFlute
```
setvar VAR_0x8009, 0
setvar VAR_0x8008, ITEM_BLUE_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GiveYellowFlute
```
setvar VAR_0x8009, 0
setvar VAR_0x8008, ITEM_YELLOW_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GiveRedFlute
```
setvar VAR_0x8009, 0
setvar VAR_0x8008, ITEM_RED_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GiveWhiteFlute
```
setvar VAR_0x8009, 0
setvar VAR_0x8008, ITEM_WHITE_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GiveBlackFlute
```
setvar VAR_0x8009, 0
setvar VAR_0x8008, ITEM_BLACK_FLUTE
bufferitemname STR_VAR_1, VAR_0x8008
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GivePrettyChair
```
setvar VAR_0x8009, 1
setvar VAR_0x8008, DECOR_PRETTY_CHAIR
bufferdecorationname STR_VAR_1, DECOR_PRETTY_CHAIR
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_GivePrettyDesk
```
setvar VAR_0x8009, 1
setvar VAR_0x8008, DECOR_PRETTY_DESK
bufferdecorationname STR_VAR_1, DECOR_PRETTY_DESK
goto Route113_GlassWorkshop_EventScript_TryGiveItemAgain
end
```
### Route113_GlassWorkshop_EventScript_TryGiveItemAgain
```
msgbox Route113_GlassWorkshop_Text_IveFinishedGlassItem, MSGBOX_DEFAULT
call_if_eq VAR_0x8009, 0, Route113_GlassWorkshop_EventScript_GiveGlassFlute
call_if_eq VAR_0x8009, 1, Route113_GlassWorkshop_EventScript_GiveGlassDecor
setvar VAR_GLASS_WORKSHOP_STATE, 2
release
end
```
### Route113_GlassWorkshop_EventScript_NinjaBoy
```
msgbox Route113_GlassWorkshop_Text_FunToBlowGlassFlute, MSGBOX_NPC
end
```

## Texts (15)
### Route113_GlassWorkshop_Text_GoCollectAshWithThis
```
This area is covered in volcanic ash,\nhuff-puff!\pI'm specially gifted, huff-puff.\pI make glass out of volcanic ash\nand make items, huff-puff.\pGo collect ashes with this, huff-puff.$
```
### Route113_GlassWorkshop_Text_ExplainSootSack
```
Just take that SOOT SACK and walk\nthrough piles of ash, huff-puff.\pAnd it will fill up with the volcanic ash,\nhuff-puff.\pOnce you think you've collected a good\namount, come see me, huff-puff.$
```
### Route113_GlassWorkshop_Text_LetsSeeCollectedAshes
```
Have you collected ashes, huff-puff?\nLet me see, huff-puff.$
```
### Route113_GlassWorkshop_Text_NotEnoughAshNeedX
```
Hmmm…\nThere's not enough ash here, huff-puff.\lI can't make glass with this, huff-puff.\pLet's see… {STR_VAR_1} is the number of steps\nyou'll need to walk for me to make you\la BLUE FLUTE, huff-puff.$
```
### Route113_GlassWorkshop_Text_WhichGlassItemWoudYouLike
```
Oh!\nYou've got a lot of ashes, huff-puff!\pI'll make you a glass item, huff-puff!\nWhich one would you like, huff-puff?$
```
### Route113_GlassWorkshop_Text_IsThatTheItemForYou
```
A {STR_VAR_1}, huff-puff?\nIs that the one for you, huff-puff?$
```
### Route113_GlassWorkshop_Text_WhichWouldYouLike
```
Which one would you like, huff-puff?$
```
### Route113_GlassWorkshop_Text_IllMakeItemForYou
```
A {STR_VAR_1} it is, then, huff-puff!\pOkay! I'll make it for you, huff-puff.\nJust wait a little while, huff-puff.$
```
### Route113_GlassWorkshop_Text_NotEnoughAshToMakeItem
```
A {STR_VAR_1}, huff-puff?\pThere's not enough ash here to make\nthat, though, huff-puff.\pLet's see… {STR_VAR_2} is the number of steps\nyou'll need to walk through volcanic ash\lfor me to make that item, huff-puff.\pWhich item would you rather have me\nmake instead, huff-puff?$
```
### Route113_GlassWorkshop_Text_AllThatAshButDontWantAnything
```
You've collected all that ash, but you\ndon't want anything, huff-puff?$
```
### Route113_GlassWorkshop_Text_IveFinishedGlassItem
```
Ah, I've finished your {STR_VAR_1}.\nTake it, huff-puff.$
```
### Route113_GlassWorkshop_Text_NoRoomInBag
```
Oh?\nYou've no room in your BAG, huff-puff.\pI'll hold on to it, so come back later,\nhuff-puff.$
```
### Route113_GlassWorkshop_Text_NoRoomInPC
```
Oh?\nYou've no room in your PC, huff-puff?\pI'll hold on to it, so come back later,\nhuff-puff.$
```
### Route113_GlassWorkshop_Text_HaventGotYourSootSack
```
Hah? You haven't got your SOOT SACK\nwith you, huff-puff.\pYou have to keep it with you to collect\nvolcanic ash, huff-puff.$
```
### Route113_GlassWorkshop_Text_FunToBlowGlassFlute
```
It's fun to blow a glass flute while\nmy boss is talking.\pHuff-huff! Puff-puff!$
```

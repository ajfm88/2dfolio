# SlateportCity_OceanicMuseum_1F

## Metadata
- **id**: `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_1F`
- **layout**: `LAYOUT_SLATEPORT_CITY_OCEANIC_MUSEUM_1F`
- **music**: `MUS_OCEANIC_MUSEUM`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (14 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BEAUTY` | 7,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_OceanicMuseum_1F_EventScript_EntranceAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 18,5 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt3` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 12,2 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt4` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 2,8 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt2` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_F` | 3,4 | `MOVEMENT_TYPE_FACE_LEFT` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt1` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 14,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt5` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_BEAUTY` | 12,7 | `MOVEMENT_TYPE_FACE_LEFT` | `SlateportCity_OceanicMuseum_1F_EventScript_EntranceAttendant` | `0` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 8,3 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt6` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_WOMAN_5` | 4,2 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron1` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 10,2 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron2` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 17,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron3` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `` | `OBJ_EVENT_GFX_LITTLE_GIRL` | 18,8 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron4` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 9,4 | `MOVEMENT_TYPE_FACE_UP_LEFT_AND_RIGHT` | `SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGrunt` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_FAMILIAR_AQUA_GRUNT` |
| `` | `OBJ_EVENT_GFX_REPORTER_M` | 7,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_OceanicMuseum_1F_EventScript_Reporter` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |

## Warps (3)
- #0 (9,8) → `MAP_SLATEPORT_CITY` warp #5
- #1 (10,8) → `MAP_SLATEPORT_CITY` warp #7
- #2 (6,1) → `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_2F` warp #0

## Coord events / triggers (2)
- (9,7) → `SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFeeLeft` (if `VAR_SLATEPORT_MUSEUM_1F_STATE` == `0`)
- (10,7) → `SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFeeRight` (if `VAR_SLATEPORT_MUSEUM_1F_STATE` == `0`)

## BG events / signs (13)
- (2,7) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_WhirlpoolExperiment`
- (2,4) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_WaterfallExperiment`
- (9,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_OceanSoilDisplay`
- (12,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_BeachSandDisplay`
- (10,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_OceanSoilDisplay`
- (13,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_BeachSandDisplay`
- (15,4) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact1`
- (18,4) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact2`
- (18,7) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact3`
- (2,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_FossilDisplay`
- (3,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_FossilDisplay`
- (16,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_DepthMeasuringMachine`
- (17,1) [sign] → `SlateportCity_OceanicMuseum_1F_EventScript_DepthMeasuringMachine`

## Referenced flags (3)
- `FLAG_DELIVERED_DEVON_GOODS`
- `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_FAMILIAR_AQUA_GRUNT`
- `FLAG_RECEIVED_TM_THIEF`

## Referenced variables (3)
- `VAR_FACING`
- `VAR_RESULT`
- `VAR_SLATEPORT_MUSEUM_1F_STATE`

## Scripts (37)
### SlateportCity_OceanicMuseum_1F_EventScript_EntranceAttendant
```
msgbox SlateportCity_OceanicMuseum_1F_Text_PleaseEnjoyYourself, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFeeLeft
```
lockall
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
goto SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFee
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFeeRight
```
lockall
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
goto SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFee
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_PayEntranceFee
```
showmoneybox 0, 0
msgbox SlateportCity_OceanicMuseum_1F_Text_WouldYouLikeToEnter, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, SlateportCity_OceanicMuseum_1F_EventScript_CheckMoneyForFee
closemessage
hidemoneybox
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_1F_Movement_PushPlayerBackFromCounter
waitmovement 0
releaseall
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_CheckMoneyForFee
```
checkmoney 50
goto_if_eq VAR_RESULT, FALSE, SlateportCity_OceanicMuseum_1F_EventScript_NotEnoughMoney
playse SE_SHOP
removemoney 50
updatemoneybox
msgbox SlateportCity_OceanicMuseum_1F_Text_PleaseEnjoyYourself, MSGBOX_DEFAULT
setvar VAR_SLATEPORT_MUSEUM_1F_STATE, 1
hidemoneybox
releaseall
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_NotEnoughMoney
```
goto_if_unset FLAG_DELIVERED_DEVON_GOODS, SlateportCity_OceanicMuseum_1F_EventScript_AllowEntranceAnyway
msgbox SlateportCity_OceanicMuseum_1F_Text_NotEnoughMoney, MSGBOX_DEFAULT
closemessage
hidemoneybox
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_1F_Movement_PushPlayerBackFromCounter
waitmovement 0
releaseall
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_AllowEntranceAnyway
```
msgbox SlateportCity_OceanicMuseum_1F_Text_CatchUpWithYourGroup, MSGBOX_DEFAULT
setvar VAR_SLATEPORT_MUSEUM_1F_STATE, 1
hidemoneybox
releaseall
end
```
### SlateportCity_OceanicMuseum_1F_Movement_PushPlayerBackFromCounter
```
walk_down
step_end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt1
```
msgbox SlateportCity_OceanicMuseum_1F_Text_AquaExistForGoodOfAll, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt2
```
msgbox SlateportCity_OceanicMuseum_1F_Text_OurBossIsntHere, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt3
```
msgbox SlateportCity_OceanicMuseum_1F_Text_WouldStuffHereMakeMeRich, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt4
```
msgbox SlateportCity_OceanicMuseum_1F_Text_CanLearnForNefariousDeeds, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt5
```
msgbox SlateportCity_OceanicMuseum_1F_Text_RustboroBungled, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumGrunt6
```
msgbox SlateportCity_OceanicMuseum_1F_Text_DidntHaveMoney, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_WhirlpoolExperiment
```
msgbox SlateportCity_OceanicMuseum_1F_Text_WhirlpoolExperiment, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_WaterfallExperiment
```
msgbox SlateportCity_OceanicMuseum_1F_Text_WaterfallExperiment, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_OceanSoilDisplay
```
msgbox SlateportCity_OceanicMuseum_1F_Text_OceanSoilDisplay, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_BeachSandDisplay
```
msgbox SlateportCity_OceanicMuseum_1F_Text_BeachSandDisplay, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact1
```
msgbox SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact1, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact2
```
msgbox SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact2, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_OceanicMinifact3
```
msgbox SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact3, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FossilDisplay
```
msgbox SlateportCity_OceanicMuseum_1F_Text_FossilDisplay, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_DepthMeasuringMachine
```
msgbox SlateportCity_OceanicMuseum_1F_Text_DepthMeasuringMachine, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron1
```
msgbox SlateportCity_OceanicMuseum_1F_Text_LearnAboutSeaForBattling, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron2
```
msgbox SlateportCity_OceanicMuseum_1F_Text_SternIsRoleModel, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron3
```
msgbox SlateportCity_OceanicMuseum_1F_Text_MustBePokemonWeDontKnow, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_MuseumPatron4
```
msgbox SlateportCity_OceanicMuseum_1F_Text_WantSeaPokemon, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGrunt
```
lock
faceplayer
delay 8
playse SE_PIN
applymovement LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT, Common_Movement_Delay48
waitmovement 0
msgbox SlateportCity_OceanicMuseum_1F_Text_RememberMeTakeThis, MSGBOX_DEFAULT
giveitem ITEM_TM_THIEF
goto_if_eq VAR_RESULT, 0, SlateportCity_OceanicMuseum_1F_EventScript_NoRoomForThief
setflag FLAG_RECEIVED_TM_THIEF
msgbox SlateportCity_OceanicMuseum_1F_Text_HopeINeverSeeYouAgain, MSGBOX_DEFAULT
closemessage
goto_if_eq VAR_FACING, DIR_NORTH, SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitNorth
goto_if_eq VAR_FACING, DIR_SOUTH, SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitSouth
goto_if_eq VAR_FACING, DIR_WEST, SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitWestEast
goto_if_eq VAR_FACING, DIR_EAST, SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitWestEast
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitNorth
```
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_1F_Movement_PlayerWatchGruntExitNorth
applymovement LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT, SlateportCity_OceanicMuseum_1F_Movement_FamiliarGruntExitNorth
waitmovement 0
goto SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExited
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitSouth
```
applymovement LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT, SlateportCity_OceanicMuseum_1F_Movement_FamiliarGruntExit
waitmovement 0
goto SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExited
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExitWestEast
```
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_1F_Movement_PlayerWatchGruntExitWestEast
applymovement LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT, SlateportCity_OceanicMuseum_1F_Movement_FamiliarGruntExit
waitmovement 0
goto SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExited
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_FamiliarGruntExited
```
setflag FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_FAMILIAR_AQUA_GRUNT
playse SE_EXIT
removeobject LOCALID_OCEANIC_MUSEUM_FAMILIAR_GRUNT
release
end
```
### SlateportCity_OceanicMuseum_1F_EventScript_NoRoomForThief
```
msgbox SlateportCity_OceanicMuseum_1F_Text_YouHaveToTakeThis, MSGBOX_DEFAULT
release
end
```
### SlateportCity_OceanicMuseum_1F_Movement_PlayerWatchGruntExitNorth
```
delay_16
delay_8
delay_4
walk_in_place_faster_down
step_end
```
### SlateportCity_OceanicMuseum_1F_Movement_PlayerWatchGruntExitWestEast
```
delay_16
walk_in_place_faster_down
step_end
```
### SlateportCity_OceanicMuseum_1F_Movement_FamiliarGruntExit
```
face_down
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
delay_8
step_end
```
### SlateportCity_OceanicMuseum_1F_Movement_FamiliarGruntExitNorth
```
walk_fast_right
walk_fast_down
walk_fast_down
walk_fast_down
walk_fast_down
delay_8
step_end
```

## Texts (26)
### SlateportCity_OceanicMuseum_1F_Text_WouldYouLikeToEnter
```
Welcome to the OCEANIC MUSEUM.\pThe entrance fee is ¥50.\nWould you like to enter?$
```
### SlateportCity_OceanicMuseum_1F_Text_PleaseEnjoyYourself
```
Please enjoy yourself.$
```
### SlateportCity_OceanicMuseum_1F_Text_NotEnoughMoney
```
Oh? I'm sorry, but you don't seem to\nhave enough money.$
```
### SlateportCity_OceanicMuseum_1F_Text_CatchUpWithYourGroup
```
Oh? You're with that group that\nwent in earlier?\pYou're the only one who's late.\nYou'd better go catch up to them!$
```
### SlateportCity_OceanicMuseum_1F_Text_AquaExistForGoodOfAll
```
We, TEAM AQUA, exist for the good\nof all!$
```
### SlateportCity_OceanicMuseum_1F_Text_OurBossIsntHere
```
We were told to assemble here,\nso we did, but…\pOur BOSS, the linchpin, isn't here.$
```
### SlateportCity_OceanicMuseum_1F_Text_WouldStuffHereMakeMeRich
```
If I ripped off the stuff here,\nwould it make me rich?$
```
### SlateportCity_OceanicMuseum_1F_Text_CanLearnForNefariousDeeds
```
What I learn here, I can put to use on\nnefarious deeds…$
```
### SlateportCity_OceanicMuseum_1F_Text_RustboroBungled
```
If our goons didn't bungle things\nin RUSTBORO, we wouldn't be here!$
```
### SlateportCity_OceanicMuseum_1F_Text_DidntHaveMoney
```
I didn't have ¥50, so it took a long\ntime getting by the receptionist.$
```
### SlateportCity_OceanicMuseum_1F_Text_LearnAboutSeaForBattling
```
I want to learn about the sea and\nuse that knowledge for battling.$
```
### SlateportCity_OceanicMuseum_1F_Text_SternIsRoleModel
```
I get all giddy and gooey when\nI see the sea!\pFor me, CAPT. STERN is the number\none role model!$
```
### SlateportCity_OceanicMuseum_1F_Text_MustBePokemonWeDontKnow
```
The sea is vast without end, and\ninfinitely deep…\pThere must be many POKéMON that\nwe don't know about.$
```
### SlateportCity_OceanicMuseum_1F_Text_WantSeaPokemon
```
I want a sea POKéMON.\pI think it would feel cool and nice\nto hug.$
```
### SlateportCity_OceanicMuseum_1F_Text_RememberMeTakeThis
```
Aiyeeeh!\nWhat are you doing here?\pMe? I'm the TEAM AQUA member\nyou thumped before, remember?\lBack in RUSTURF TUNNEL?\pHere, take this!\nYou have to forgive me!$
```
### SlateportCity_OceanicMuseum_1F_Text_HopeINeverSeeYouAgain
```
That TM, it suits you more than it\ndoes me.\pHope I never see you again!\nWahahaha!$
```
### SlateportCity_OceanicMuseum_1F_Text_YouHaveToTakeThis
```
Awww, come on!\nYou have to take this and let me go!$
```
### SlateportCity_OceanicMuseum_1F_Text_WhirlpoolExperiment
```
A blue fluid is spiraling inside\na glass vessel.\p“This is an experiment to create a\nWHIRLPOOL artificially using wind.”$
```
### SlateportCity_OceanicMuseum_1F_Text_WaterfallExperiment
```
A red ball is bobbing up and down\ninside a glass vessel.\p“This is an experiment simulating a\nWATERFALL using the ball's buoyancy.”$
```
### SlateportCity_OceanicMuseum_1F_Text_OceanSoilDisplay
```
It's a sample of soil from the ocean\nfloor.\p“Over many years, the remains of\nlife-forms settle at the bottom of\lthe sea, making sedimentary layers.\p“By analyzing these layers, the\nancient past is revealed.”$
```
### SlateportCity_OceanicMuseum_1F_Text_BeachSandDisplay
```
It's a sample of beach sand.\p“Stones from mountains are washed\ndown by rivers where they are\lchipped and ground down.\p“They are reduced to grains and end\nup as sand on beaches.”$
```
### SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact1
```
“OCEANIC MINIFACT 1\nWhy is seawater blue?\p“Light is composed of many colors.\p“When light passes through water,\nmost kinds of light lose color.\p“However, blue light retains its\ncolor, making the sea appear blue.”$
```
### SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact2
```
“OCEANIC MINIFACT 2\nWhy is the sea salty?\p“Seawater contains dissolved salt in\nthe form of sodium and chlorine ions.\p“These ions leech out of rocks\nand are carried out to sea by rain.\p“The concentration of dissolved salt\nmakes the sea salty.”$
```
### SlateportCity_OceanicMuseum_1F_Text_OceanicMinifact3
```
“OCEANIC MINIFACT 3\nWhich is bigger? The sea or land?\p“The sea covers about 70% of\nthe planet, and the rest is land.\p“The sea is therefore more than twice\nthe size of land.”$
```
### SlateportCity_OceanicMuseum_1F_Text_FossilDisplay
```
It's a fossil with wavy ridges on it.\p“Soil on the ocean floor gets scoured\nby the tide.\p“The flowing seawater marks the soil\nwith small ridges and valleys.\p“If this soil becomes fossilized, it is\ncalled a ripple mark.”$
```
### SlateportCity_OceanicMuseum_1F_Text_DepthMeasuringMachine
```
A strange machine is rotating under\na glass dome.\pMaybe it's for measuring the depth\nof something…$
```

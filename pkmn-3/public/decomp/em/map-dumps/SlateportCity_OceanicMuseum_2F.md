# SlateportCity_OceanicMuseum_2F

## Metadata
- **id**: `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_2F`
- **layout**: `LAYOUT_SLATEPORT_CITY_OCEANIC_MUSEUM_2F`
- **music**: `MUS_OCEANIC_MUSEUM`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_OCEANIC_MUSEUM_2F_CAPT_STERN` | `OBJ_EVENT_GFX_SCIENTIST_1` | 13,6 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_OceanicMuseum_2F_EventScript_CaptStern` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_2F_CAPTAIN_STERN` |
| `LOCALID_OCEANIC_MUSEUM_2F_ARCHIE` | `OBJ_EVENT_GFX_ARCHIE` | 6,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_2F_ARCHIE` |
| `LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 6,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_2F_AQUA_GRUNT_1` |
| `LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 6,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_2F_AQUA_GRUNT_2` |
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 12,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron1` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 9,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron2` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron3` | `FLAG_HIDE_SLATEPORT_MUSEUM_POPULATION` |

## Warps (1)
- #0 (6,1) → `MAP_SLATEPORT_CITY_OCEANIC_MUSEUM_1F` warp #2

## BG events / signs (21)
- (18,4) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_WaterQualitySample1`
- (18,7) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_WaterQualitySample2`
- (4,3) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SubmersibleReplica`
- (4,4) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SubmersibleReplica`
- (3,3) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SubmarineReplica`
- (2,3) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SubmarineReplica`
- (3,4) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SubmarineReplica`
- (3,6) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSTidalReplica`
- (4,6) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSTidalReplica`
- (13,7) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSAnneReplica`
- (14,7) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSAnneReplica`
- (18,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SurfaceSeawaterDisplay`
- (19,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SurfaceSeawaterDisplay`
- (15,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_DeepSeawaterDisplay`
- (16,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_DeepSeawaterDisplay`
- (8,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_HoennModel`
- (9,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_HoennModel`
- (12,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_PressureExperiment`
- (13,1) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_PressureExperiment`
- (3,7) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSTidalReplica`
- (4,7) [sign] → `SlateportCity_OceanicMuseum_2F_EventScript_SSTidalReplica`

## Referenced flags (5)
- `FLAG_DELIVERED_DEVON_GOODS`
- `FLAG_HIDE_ROUTE_110_TEAM_AQUA`
- `FLAG_HIDE_ROUTE_116_DEVON_EMPLOYEE`
- `FLAG_HIDE_RUSTBORO_CITY_DEVON_CORP_3F_EMPLOYEE`
- `FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS`

## Referenced variables (5)
- `VAR_0x8004`
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_REGISTER_BIRCH_STATE`
- `VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_PlayerHandedOverTheItem`

## Scripts (31)
### SlateportCity_OceanicMuseum_2F_EventScript_CaptStern
```
lock
faceplayer
msgbox SlateportCity_OceanicMuseum_2F_Text_ThankYouForTheParts, MSGBOX_DEFAULT
closemessage
playbgm MUS_ENCOUNTER_AQUA, TRUE
addobject LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1, SlateportCity_OceanicMuseum_2F_Movement_FirstGruntEnter
waitmovement 0
addobject LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, SlateportCity_OceanicMuseum_2F_Movement_SecondGruntEnter
waitmovement 0
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1, SlateportCity_OceanicMuseum_2F_Movement_FirstGruntApproach
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, SlateportCity_OceanicMuseum_2F_Movement_SecondGruntApproach
waitmovement 0
call_if_eq VAR_FACING, DIR_SOUTH, SlateportCity_OceanicMuseum_2F_EventScript_PlayerFaceGrunts
call_if_eq VAR_FACING, DIR_EAST, SlateportCity_OceanicMuseum_2F_EventScript_PlayerFaceGrunts
msgbox SlateportCity_OceanicMuseum_2F_Text_WellTakeThoseParts, MSGBOX_DEFAULT
call_if_ne VAR_FACING, DIR_EAST, SlateportCity_OceanicMuseum_2F_EventScript_SternFaceGrunts
msgbox SlateportCity_OceanicMuseum_2F_Text_SternWhoAreYou, MSGBOX_DEFAULT
msgbox SlateportCity_OceanicMuseum_2F_Text_WereTeamAqua, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, SlateportCity_OceanicMuseum_2F_Movement_GruntApproachToBattle
waitmovement 0
call_if_eq VAR_FACING, DIR_SOUTH, SlateportCity_OceanicMuseum_2F_EventScript_PlayerApproachGruntSouth
call_if_eq VAR_FACING, DIR_WEST, SlateportCity_OceanicMuseum_2F_EventScript_PlayerApproachGruntWest
trainerbattle_no_intro TRAINER_GRUNT_MUSEUM_1, SlateportCity_OceanicMuseum_2F_Text_Grunt1Defeat
msgbox SlateportCity_OceanicMuseum_2F_Text_BossGoingToBeFurious, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, SlateportCity_OceanicMuseum_2F_Movement_GruntDefeated
waitmovement 0
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1, SlateportCity_OceanicMuseum_2F_Movement_GruntApproachToBattle
waitmovement 0
msgbox SlateportCity_OceanicMuseum_2F_Text_LetMeTakeCareOfThis, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_GRUNT_MUSEUM_2, SlateportCity_OceanicMuseum_2F_Text_Grunt2Defeat
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1, SlateportCity_OceanicMuseum_2F_Movement_GruntDefeated
waitmovement 0
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1, Common_Movement_WalkInPlaceFasterDown
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox SlateportCity_OceanicMuseum_2F_Text_MeddlingKid, MSGBOX_DEFAULT
closemessage
delay 35
addobject LOCALID_OCEANIC_MUSEUM_2F_ARCHIE
applymovement LOCALID_OCEANIC_MUSEUM_2F_ARCHIE, SlateportCity_OceanicMuseum_2F_Movement_ArchieEnter
applymovement LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2, SlateportCity_OceanicMuseum_2F_Movement_GruntMoveForArchie
waitmovement 0
msgbox SlateportCity_OceanicMuseum_2F_Text_CameToSeeWhatsTakingSoLong, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_OCEANIC_MUSEUM_2F_ARCHIE, SlateportCity_OceanicMuseum_2F_Movement_ArchieApproachPlayer
waitmovement 0
msgbox SlateportCity_OceanicMuseum_2F_Text_ArchieWarning, MSGBOX_DEFAULT
closemessage
savebgm MUS_DUMMY
fadedefaultbgm
fadescreen FADE_TO_BLACK
removeobject LOCALID_OCEANIC_MUSEUM_2F_ARCHIE
removeobject LOCALID_OCEANIC_MUSEUM_2F_GRUNT_1
removeobject LOCALID_OCEANIC_MUSEUM_2F_GRUNT_2
fadescreen FADE_FROM_BLACK
delay 30
setflag FLAG_HIDE_SLATEPORT_CITY_OCEANIC_MUSEUM_AQUA_GRUNTS
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
msgbox SlateportCity_OceanicMuseum_2F_Text_SternThankYouForSavingUs, MSGBOX_DEFAULT
setvar VAR_0x8004, ITEM_DEVON_GOODS
call Common_EventScript_PlayerHandedOverTheItem
msgbox SlateportCity_OceanicMuseum_2F_Text_SternIveGotToGo, MSGBOX_DEFAULT
closemessage
fadescreen FADE_TO_BLACK
playfanfare MUS_HEAL
waitfanfare
special HealPlayerParty
removeobject LOCALID_OCEANIC_MUSEUM_2F_CAPT_STERN
setflag FLAG_HIDE_ROUTE_110_TEAM_AQUA
call_if_eq VAR_REGISTER_BIRCH_STATE, 0, SlateportCity_OceanicMuseum_2F_EventScript_ReadyRegisterBirch
setflag FLAG_DELIVERED_DEVON_GOODS
clearflag FLAG_HIDE_ROUTE_116_DEVON_EMPLOYEE
setflag FLAG_HIDE_RUSTBORO_CITY_DEVON_CORP_3F_EMPLOYEE
setvar VAR_SLATEPORT_OUTSIDE_MUSEUM_STATE, 1
fadescreen FADE_FROM_BLACK
release
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_ReadyRegisterBirch
```
setvar VAR_REGISTER_BIRCH_STATE, 1
return
```
### SlateportCity_OceanicMuseum_2F_EventScript_PlayerFaceGrunts
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### SlateportCity_OceanicMuseum_2F_EventScript_SternFaceGrunts
```
applymovement LOCALID_OCEANIC_MUSEUM_2F_CAPT_STERN, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### SlateportCity_OceanicMuseum_2F_EventScript_PlayerApproachGruntSouth
```
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_2F_Movement_PlayerApproachGruntSouth
waitmovement 0
return
```
### SlateportCity_OceanicMuseum_2F_EventScript_PlayerApproachGruntWest
```
applymovement LOCALID_PLAYER, SlateportCity_OceanicMuseum_2F_Movement_PlayerApproachGruntWest
waitmovement 0
return
```
### SlateportCity_OceanicMuseum_2F_Movement_PlayerApproachGruntSouth
```
walk_left
walk_down
walk_in_place_faster_left
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_PlayerApproachGruntWest
```
walk_up
walk_left
walk_left
walk_down
walk_in_place_faster_left
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_Unused
```
walk_up
walk_left
walk_left
walk_left
walk_left
walk_left
walk_up
walk_up
walk_left
walk_left
walk_up
walk_up
delay_8
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_ArchieApproachPlayer
```
walk_right
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_ArchieEnter
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_GruntApproachToBattle
```
walk_right
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_FirstGruntEnter
```
walk_down
walk_right
walk_in_place_faster_down
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_FirstGruntApproach
```
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_GruntDefeated
```
lock_facing_direction
walk_left
unlock_facing_direction
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_SecondGruntEnter
```
walk_down
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_SecondGruntApproach
```
walk_down
walk_down
walk_down
walk_down
walk_right
walk_right
walk_right
walk_right
step_end
```
### SlateportCity_OceanicMuseum_2F_Movement_GruntMoveForArchie
```
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_16
delay_8
walk_fast_down
walk_in_place_faster_up
step_end
```
### SlateportCity_OceanicMuseum_2F_EventScript_WaterQualitySample1
```
msgbox SlateportCity_OceanicMuseum_2F_Text_WaterQualitySample1, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_WaterQualitySample2
```
msgbox SlateportCity_OceanicMuseum_2F_Text_WaterQualitySample2, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_PressureExperiment
```
msgbox SlateportCity_OceanicMuseum_2F_Text_PressureExperiment, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_HoennModel
```
msgbox SlateportCity_OceanicMuseum_2F_Text_HoennModel, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_DeepSeawaterDisplay
```
msgbox SlateportCity_OceanicMuseum_2F_Text_DeepSeawaterDisplay, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_SurfaceSeawaterDisplay
```
msgbox SlateportCity_OceanicMuseum_2F_Text_SurfaceSeawaterDisplay, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_SSTidalReplica
```
msgbox SlateportCity_OceanicMuseum_2F_Text_SSTidalReplica, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_SubmarineReplica
```
msgbox SlateportCity_OceanicMuseum_2F_Text_SubmarineReplica, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_SubmersibleReplica
```
msgbox SlateportCity_OceanicMuseum_2F_Text_SumbersibleReplica, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_SSAnneReplica
```
msgbox SlateportCity_OceanicMuseum_2F_Text_SSAnneReplica, MSGBOX_SIGN
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron1
```
msgbox SlateportCity_OceanicMuseum_2F_Text_RemindsMeOfAbandonedShip, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron2
```
msgbox SlateportCity_OceanicMuseum_2F_Text_DontRunInMuseum, MSGBOX_NPC
end
```
### SlateportCity_OceanicMuseum_2F_EventScript_MuseumPatron3
```
lock
faceplayer
msgbox SlateportCity_OceanicMuseum_2F_Text_WantToRideSubmarine, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```

## Texts (26)
### SlateportCity_OceanicMuseum_2F_Text_ThankYouForTheParts
```
Yes? If you're looking for STERN,\nthat would be me.\pAh! Those must be the parts I ordered\nfrom MR. STONE of DEVON.\pThank you! That's great!\nWe can prepare for our expedition now.$
```
### SlateportCity_OceanicMuseum_2F_Text_WellTakeThoseParts
```
Hehehe, hold it!\nWe'll take those parts!$
```
### SlateportCity_OceanicMuseum_2F_Text_SternWhoAreYou
```
CAPT. STERN: Wh-what?\nWho are you people?$
```
### SlateportCity_OceanicMuseum_2F_Text_WereTeamAqua
```
We're TEAM AQUA!\pOur BOSS wants those parts!\nShut your yap and fork them over!$
```
### SlateportCity_OceanicMuseum_2F_Text_Grunt1Defeat
```
Awaaaah!\nA kid beat me!$
```
### SlateportCity_OceanicMuseum_2F_Text_BossGoingToBeFurious
```
Oh, man, what a disaster…\nThe BOSS is going to be furious…$
```
### SlateportCity_OceanicMuseum_2F_Text_LetMeTakeCareOfThis
```
Humph, sniveling wimp!\nLet me take care of this!$
```
### SlateportCity_OceanicMuseum_2F_Text_Grunt2Defeat
```
What?!\nI lost, too!$
```
### SlateportCity_OceanicMuseum_2F_Text_MeddlingKid
```
Now what? If we don't get the parts,\nwe're in for it!\pArrgh, I didn't count on being meddled\nwith by some meddling kid!$
```
### SlateportCity_OceanicMuseum_2F_Text_CameToSeeWhatsTakingSoLong
```
I came to see what was taking so\nlong to snatch some parts, and you\lsimps are held up by a mere child?$
```
### SlateportCity_OceanicMuseum_2F_Text_ArchieWarning
```
We are TEAM AQUA,\nand we love the sea!\pAnd I am TEAM AQUA's leader,\nARCHIE!\pWhat makes you interfere with us?\p…No! You can't be!\nYou're not one of TEAM MAGMA?\pWait, that can't be right.\nYou're not dressed for the part.\p… … … … … …\n… … … … … …\pPOKéMON, people… All life depends on\nthe sea.\pSo, TEAM AQUA is dedicated to\nthe expansion of the sea.\pDon't you agree? What we are doing\nis a magnificent undertaking.\pAh, fine…\nYou're still too young to understand\lour noble objective.\pBut, I warn you, don't even consider\ninterfering with our plans again.\pThe consequences will cost you\ndearly!\pAnd don't you forget it!$
```
### SlateportCity_OceanicMuseum_2F_Text_SternThankYouForSavingUs
```
CAPT. STERN: You're…\nAh, okay, you're {PLAYER}{KUN}…\pAnyway, that was a tense situation!\nThank you for saving us!\pOh, yes, I almost forgot that you\neven brought the parts from DEVON!$
```
### SlateportCity_OceanicMuseum_2F_Text_SternIveGotToGo
```
CAPT. STERN: Whoops!\nThere's no time to lose!\pWe have to set out on our ocean-floor\nexpedition really soon.\pThanks again, but now I've got\nto go!\pFeel free to wander around and check\nout our facilities, though.$
```
### SlateportCity_OceanicMuseum_2F_Text_RemindsMeOfAbandonedShip
```
I saw a model of a ship here.\pIt reminded me of the ABANDONED SHIP\nnear DEWFORD TOWN…$
```
### SlateportCity_OceanicMuseum_2F_Text_DontRunInMuseum
```
Don't you dare run around inside\nthe MUSEUM!$
```
### SlateportCity_OceanicMuseum_2F_Text_WantToRideSubmarine
```
Wow, the submarine's awesome!\nI want to go for a ride!$
```
### SlateportCity_OceanicMuseum_2F_Text_WaterQualitySample1
```
“WATER QUALITY SAMPLE 1,” the\nlabel says.\pThe sea is all connected, but the\nwater seems to differ by region.$
```
### SlateportCity_OceanicMuseum_2F_Text_WaterQualitySample2
```
“WATER QUALITY SAMPLE 2,” the\nlabel says.\pDoes the saltiness of seawater differ\nby region, too?$
```
### SlateportCity_OceanicMuseum_2F_Text_PressureExperiment
```
A rubber ball is expanding and\nshrinking.\p“In the sea, the weight of water itself\nexerts pressure.\p“In shallow water, the pressure is not\nvery heavy.\p“However, in extremely deep water,\nthe pressure can reach even tens of\lthousands of tons on a small area.”$
```
### SlateportCity_OceanicMuseum_2F_Text_HoennModel
```
“MODEL OF HOENN REGION”\pIt's a miniature diorama of the\nHOENN region.\pWhere is LITTLEROOT TOWN on this?$
```
### SlateportCity_OceanicMuseum_2F_Text_DeepSeawaterDisplay
```
It's a display on the flow of seawater.\p“Near the bottom of the sea, water\nflows due to differences in such\lfactors as temperature and salinity.”$
```
### SlateportCity_OceanicMuseum_2F_Text_SurfaceSeawaterDisplay
```
It's a display on the flow of seawater.\p“Toward the surface, seawater flows\nas currents driven by the winds.”$
```
### SlateportCity_OceanicMuseum_2F_Text_SSTidalReplica
```
“THE FERRY S.S. TIDAL\p“A scale replica of the ship under\nconstruction at STERN'S SHIPYARD.”$
```
### SlateportCity_OceanicMuseum_2F_Text_SubmarineReplica
```
“SUBMARINE EXPLORER 1\p“A replica of the high-performance\nocean floor exploration submarine.”$
```
### SlateportCity_OceanicMuseum_2F_Text_SumbersibleReplica
```
“SUBMERSIBLE POD\p“A replica of a compact, unmanned\npod for seafloor exploration.”$
```
### SlateportCity_OceanicMuseum_2F_Text_SSAnneReplica
```
“S.S. ANNE\p“A replica of the luxury liner that\ncircles the globe.”$
```

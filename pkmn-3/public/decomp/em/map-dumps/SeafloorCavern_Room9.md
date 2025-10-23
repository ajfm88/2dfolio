# SeafloorCavern_Room9

## Metadata
- **id**: `MAP_SEAFLOOR_CAVERN_ROOM9`
- **layout**: `LAYOUT_SEAFLOOR_CAVERN_ROOM9`
- **music**: `MUS_MT_CHIMNEY`
- **region_map_section**: `MAPSEC_SEAFLOOR_CAVERN`
- **weather**: `WEATHER_FOG_HORIZONTAL`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `True`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_SEAFLOOR_CAVERN_KYOGRE` | `OBJ_EVENT_GFX_KYOGRE_FRONT` | 17,38 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_KYOGRE` |
| `LOCALID_SEAFLOOR_CAVERN_ARCHIE` | `OBJ_EVENT_GFX_ARCHIE` | 9,42 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_ARCHIE` |
| `LOCALID_SEAFLOOR_CAVERN_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 9,42 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAXIE` |
| `LOCALID_SEAFLOOR_CAVERN_GRUNT_1` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 8,41 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAGMA_GRUNTS` |
| `LOCALID_SEAFLOOR_CAVERN_GRUNT_2` | `OBJ_EVENT_GFX_MAGMA_MEMBER_F` | 8,42 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAGMA_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 14,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `SeafloorCavern_Room9_EventScript_ItemTMEarthquake` | `FLAG_ITEM_SEAFLOOR_CAVERN_ROOM_9_TM_EARTHQUAKE` |
| `LOCALID_SEAFLOOR_CAVERN_KYOGRE_SLEEPING` | `OBJ_EVENT_GFX_KYOGRE_ASLEEP` | 17,38 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_KYOGRE_ASLEEP` |

## Warps (1)
- #0 (5,4) → `MAP_SEAFLOOR_CAVERN_ROOM8` warp #0

## Coord events / triggers (1)
- (17,42) → `SeafloorCavern_Room9_EventScript_ArchieAwakenKyogre` (if `VAR_SEAFLOOR_CAVERN_STATE` == `0`)

## Referenced flags (19)
- `FLAG_HIDE_MAP_NAME_POPUP`
- `FLAG_HIDE_MOSSDEEP_CITY_STEVENS_HOUSE_STEVEN`
- `FLAG_HIDE_ROUTE_128_ARCHIE`
- `FLAG_HIDE_ROUTE_128_MAXIE`
- `FLAG_HIDE_SEAFLOOR_CAVERN_AQUA_GRUNTS`
- `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_ARCHIE`
- `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_KYOGRE`
- `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAGMA_GRUNTS`
- `FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAXIE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_ARCHIE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_GROUDON`
- `FLAG_HIDE_SOOTOPOLIS_CITY_KYOGRE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_MAN_1`
- `FLAG_HIDE_SOOTOPOLIS_CITY_MAXIE`
- `FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS`
- `FLAG_HIDE_SOOTOPOLIS_CITY_STEVEN`
- `FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN`
- `FLAG_LEGENDARIES_IN_SOOTOPOLIS`
- `FLAG_SYS_WEATHER_CTRL`

## Referenced variables (9)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_RESULT`
- `VAR_ROUTE128_STATE`
- `VAR_SEAFLOOR_CAVERN_STATE`
- `VAR_SOOTOPOLIS_CITY_STATE`
- `VAR_STEVENS_HOUSE_STATE`

## Scripts (12)
### SeafloorCavern_Room9_EventScript_ArchieAwakenKyogre
```
lockall
setvar VAR_0x8004, LOCALID_SEAFLOOR_CAVERN_ARCHIE
setvar VAR_0x8005, LOCALID_SEAFLOOR_CAVERN_MAXIE
setvar VAR_0x8006, LOCALID_SEAFLOOR_CAVERN_GRUNT_1
setvar VAR_0x8007, LOCALID_SEAFLOOR_CAVERN_GRUNT_2
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
applymovement LOCALID_PLAYER, SeafloorCavern_Room9_Movement_Delay32
waitmovement 0
playbgm MUS_ENCOUNTER_AQUA, FALSE
msgbox SeafloorCavern_Room9_Text_ArchieHoldItRightThere, MSGBOX_DEFAULT
closemessage
addobject VAR_0x8004
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
applymovement VAR_0x8004, SeafloorCavern_Room9_Movement_ArchieApproachPlayer
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieSoItWasYou, MSGBOX_DEFAULT
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieBeholdKyogre, MSGBOX_DEFAULT
applymovement VAR_0x8004, Common_Movement_FacePlayer
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieYouMustDisappear, MSGBOX_DEFAULT
trainerbattle_no_intro TRAINER_ARCHIE, SeafloorCavern_Room9_Text_ArchieDefeat
msgbox SeafloorCavern_Room9_Text_ArchieWithThisRedOrb, MSGBOX_DEFAULT
setweather WEATHER_NONE
doweather
special Script_FadeOutMapMusic
msgbox SeafloorCavern_Room9_Text_RedOrbShinesByItself, MSGBOX_DEFAULT
special WaitWeather
setvar VAR_RESULT, 1
playse SE_M_DETECT
dofieldeffectsparkle 16, 42, 0
waitfieldeffect FLDEFF_SPARKLE
closemessage
setvar VAR_RESULT, 0
playfanfare MUS_AWAKEN_LEGEND
playse SE_ORB
special DoOrbEffect
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterUp
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 150
removeobject LOCALID_SEAFLOOR_CAVERN_KYOGRE_SLEEPING
addobject LOCALID_SEAFLOOR_CAVERN_KYOGRE
waitstate
delay 60
applymovement LOCALID_SEAFLOOR_CAVERN_KYOGRE, SeafloorCavern_Room9_Movement_KyogreApproach
waitmovement 0
special FadeOutOrbEffect
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_SEAFLOOR_CAVERN_KYOGRE, SeafloorCavern_Room9_Movement_KyogreExit
waitmovement 0
removeobject LOCALID_SEAFLOOR_CAVERN_KYOGRE
delay 4
setvar VAR_0x8004, 2  @ vertical pan
setvar VAR_0x8005, 2  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
delay 30
setvar VAR_0x8004, LOCALID_SEAFLOOR_CAVERN_ARCHIE
setvar VAR_0x8005, LOCALID_SEAFLOOR_CAVERN_MAXIE
setvar VAR_0x8006, LOCALID_SEAFLOOR_CAVERN_GRUNT_1
setvar VAR_0x8007, LOCALID_SEAFLOOR_CAVERN_GRUNT_2
msgbox SeafloorCavern_Room9_Text_ArchieWhereDidKyogreGo, MSGBOX_DEFAULT
playse SE_PC_LOGIN
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieAMessageFromOutside, MSGBOX_DEFAULT
closemessage
applymovement VAR_0x8004, SeafloorCavern_Room9_Movement_ArchieListenMessage
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieWhatRainingTooHard, MSGBOX_DEFAULT
closemessage
playse SE_PC_OFF
delay 20
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieWhyDidKyogreDisappear, MSGBOX_DEFAULT
closemessage
addobject VAR_0x8005
addobject VAR_0x8006
addobject VAR_0x8007
applymovement VAR_0x8007, SeafloorCavern_Room9_Movement_MagmaGruntArrive
applymovement VAR_0x8006, SeafloorCavern_Room9_Movement_MagmaGruntArrive
applymovement VAR_0x8005, SeafloorCavern_Room9_Movement_MaxieArrive
waitmovement 0
applymovement VAR_0x8004, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
msgbox SeafloorCavern_Room9_Text_MaxieWhatHaveYouWrought, MSGBOX_DEFAULT
playse SE_PIN
applymovement VAR_0x8004, Common_Movement_ExclamationMark
waitmovement 0
applymovement VAR_0x8004, Common_Movement_Delay48
waitmovement 0
msgbox SeafloorCavern_Room9_Text_ArchieDontGetAllHighAndMighty, MSGBOX_DEFAULT
msgbox SeafloorCavern_Room9_Text_MaxieWeDontHaveTimeToArgue, MSGBOX_DEFAULT
closemessage
applymovement VAR_0x8005, SeafloorCavern_Room9_Movement_MaxieExit
applymovement VAR_0x8004, SeafloorCavern_Room9_Movement_ArchieExit
waitmovement 0
msgbox SeafloorCavern_Room9_Text_MaxieComeOnPlayer, MSGBOX_DEFAULT
setvar VAR_ROUTE128_STATE, 1
setvar VAR_SOOTOPOLIS_CITY_STATE, 1
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_STEVEN
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_ARCHIE
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_MAXIE
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_RESIDENTS
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_GROUDON
clearflag FLAG_HIDE_SOOTOPOLIS_CITY_KYOGRE
setflag FLAG_HIDE_SOOTOPOLIS_CITY_MAN_1
setflag FLAG_LEGENDARIES_IN_SOOTOPOLIS
clearflag FLAG_HIDE_ROUTE_128_ARCHIE
clearflag FLAG_HIDE_ROUTE_128_MAXIE
setflag FLAG_SYS_WEATHER_CTRL
setflag FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN
setflag FLAG_HIDE_MOSSDEEP_CITY_STEVENS_HOUSE_STEVEN
setvar VAR_STEVENS_HOUSE_STATE, 2
setvar VAR_SEAFLOOR_CAVERN_STATE, 1
setflag FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_ARCHIE
setflag FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAXIE
setflag FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_MAGMA_GRUNTS
setflag FLAG_HIDE_SEAFLOOR_CAVERN_ROOM_9_KYOGRE
setflag FLAG_HIDE_SEAFLOOR_CAVERN_AQUA_GRUNTS
setflag FLAG_HIDE_MAP_NAME_POPUP
warp MAP_ROUTE128, 38, 22
waitstate
releaseall
end
```
### SeafloorCavern_Room9_Movement_ArchieApproachPlayer
```
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
walk_right
step_end
```
### SeafloorCavern_Room9_Movement_Unused1
```
walk_left
walk_left
step_end
```
### SeafloorCavern_Room9_Movement_ArchieListenMessage
```
walk_left
delay_16
step_end
```
### SeafloorCavern_Room9_Movement_Unused2
```
walk_right
step_end
```
### SeafloorCavern_Room9_Movement_ArchieExit
```
face_up
lock_facing_direction
walk_down
unlock_facing_direction
walk_in_place_faster_right
step_end
```
### SeafloorCavern_Room9_Movement_KyogreApproach
```
delay_16
delay_16
walk_slow_down
delay_16
delay_16
delay_16
walk_slow_down
delay_16
delay_16
delay_16
step_end
```
### SeafloorCavern_Room9_Movement_KyogreExit
```
slide_up
slide_up
step_end
```
### SeafloorCavern_Room9_Movement_MaxieArrive
```
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
step_end
```
### SeafloorCavern_Room9_Movement_MaxieExit
```
walk_right
walk_right
step_end
```
### SeafloorCavern_Room9_Movement_MagmaGruntArrive
```
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
step_end
```
### SeafloorCavern_Room9_Movement_Delay32
```
delay_16
delay_16
step_end
```

## Texts (15)
### SeafloorCavern_Room9_Text_ArchieHoldItRightThere
```
ARCHIE: Hold it right there.$
```
### SeafloorCavern_Room9_Text_ArchieSoItWasYou
```
ARCHIE: Fufufu…\nSo it was you, after all.$
```
### SeafloorCavern_Room9_Text_ArchieBeholdKyogre
```
ARCHIE: Behold!\pSee how beautiful it is, the sleeping\nform of the ancient POKéMON KYOGRE!\pI have waited so long for this day to\ncome…$
```
### SeafloorCavern_Room9_Text_ArchieYouMustDisappear
```
ARCHIE: It surprises me, how you've\nmanaged to chase me here.\pBut that's all over now.\pFor the realization of my dream,\nyou must disappear now!$
```
### SeafloorCavern_Room9_Text_ArchieDefeat
```
What?!\nI lost to a mere child like you?!$
```
### SeafloorCavern_Room9_Text_ArchieWithThisRedOrb
```
ARCHIE: Fufufu…\pI commend you. I must recognize that\nyou are truly gifted.\pBut!\nI have this in my possession!\pWith this RED ORB, I can make KYOGRE…$
```
### SeafloorCavern_Room9_Text_RedOrbShinesByItself
```
The RED ORB suddenly began shining\nby itself!$
```
### SeafloorCavern_Room9_Text_ArchieWhereDidKyogreGo
```
ARCHIE: What?!\pI didn't do anything.\nWhy did the RED ORB…\pWhere did KYOGRE go?$
```
### SeafloorCavern_Room9_Text_ArchieAMessageFromOutside
```
ARCHIE: Hm? It's a message from our\nmembers outside…$
```
### SeafloorCavern_Room9_Text_ArchieWhatRainingTooHard
```
ARCHIE: Yes, what is it?\pHm…\nIt's raining heavily?\pGood… That should have happened.\nThat is why we awakened KYOGRE,\lto realize TEAM AQUA's vision of\lexpanding the sea.\pWhat?!\pIt's raining far harder than we\nenvisioned? You're in danger?\pThat can't be…\nThat's just not possible…\pHold your position and monitor\nthe situation!$
```
### SeafloorCavern_Room9_Text_ArchieWhyDidKyogreDisappear
```
ARCHIE: There's something wrong…\pThe RED ORB is supposed to awaken\nand control KYOGRE…\pBut… Why?\nWhy did KYOGRE disappear?\pWhy?!$
```
### SeafloorCavern_Room9_Text_MaxieWhatHaveYouWrought
```
MAXIE: What have you wrought?\pARCHIE… You've finally awoken KYOGRE,\nhaven't you?\pWhat will happen to the world if this\ndownpour continues for all eternity?\pThe world's landmass will drown in\nthe deepening sea…$
```
### SeafloorCavern_Room9_Text_ArchieDontGetAllHighAndMighty
```
ARCHIE: W-what?!\nDon't get all high and mighty with me!\pWasn't it you, TEAM MAGMA, that\ninfuriated GROUDON?\pSo long as I have this RED ORB,\nI should be able to control KYOGRE…\pI should be able to control it…$
```
### SeafloorCavern_Room9_Text_MaxieWeDontHaveTimeToArgue
```
MAXIE: We don't have the time to\nargue about it here!\pGet outside and see for yourself!\pSee if what you've wrought is the\nworld that we desired!$
```
### SeafloorCavern_Room9_Text_MaxieComeOnPlayer
```
MAXIE: {PLAYER}, come on, you have\nto get out of here, too!$
```

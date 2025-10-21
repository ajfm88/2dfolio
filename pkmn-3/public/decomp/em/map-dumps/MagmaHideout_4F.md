# MagmaHideout_4F

## Metadata
- **id**: `MAP_MAGMA_HIDEOUT_4F`
- **layout**: `LAYOUT_MAGMA_HIDEOUT_4F`
- **music**: `MUS_AQUA_MAGMA_HIDEOUT`
- **region_map_section**: `MAPSEC_MAGMA_HIDEOUT`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MAGMA_HIDEOUT_4F_GROUDON` | `OBJ_EVENT_GFX_GROUDON_FRONT` | 16,17 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_MAGMA_HIDEOUT_4F_GROUDON` |
| `LOCALID_MAGMA_HIDEOUT_4F_GRUNT_1` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 31,22 | `MOVEMENT_TYPE_FACE_RIGHT` | `MagmaHideout_4F_EventScript_Grunt11` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `LOCALID_MAGMA_HIDEOUT_4F_GRUNT_2` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 30,13 | `MOVEMENT_TYPE_FACE_LEFT` | `MagmaHideout_4F_EventScript_Grunt12` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `LOCALID_MAGMA_HIDEOUT_4F_GRUNT_3` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 26,13 | `MOVEMENT_TYPE_FACE_RIGHT` | `MagmaHideout_4F_EventScript_Grunt13` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `LOCALID_MAGMA_HIDEOUT_4F_TABITHA` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 22,4 | `MOVEMENT_TYPE_FACE_DOWN` | `MagmaHideout_4F_EventScript_Tabitha` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `LOCALID_MAGMA_HIDEOUT_4F_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 16,21 | `MOVEMENT_TYPE_FACE_UP` | `MagmaHideout_4F_EventScript_Maxie` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `LOCALID_MAGMA_HIDEOUT_4F_GROUDON_SLEEPING` | `OBJ_EVENT_GFX_GROUDON_ASLEEP` | 16,17 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_MAGMA_HIDEOUT_4F_GROUDON_ASLEEP` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 3,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `MagmaHideout_4F_EventScript_ItemMaxRevive` | `FLAG_ITEM_MAGMA_HIDEOUT_4F_MAX_REVIVE` |

## Warps (2)
- #0 (46,7) → `MAP_MAGMA_HIDEOUT_3F_1R` warp #0
- #1 (20,21) → `MAP_MAGMA_HIDEOUT_3F_3R` warp #1

## Referenced flags (4)
- `FLAG_GROUDON_AWAKENED_MAGMA_HIDEOUT`
- `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS`
- `FLAG_HIDE_SLATEPORT_CITY_CAPTAIN_STERN`
- `FLAG_HIDE_SLATEPORT_CITY_GABBY_AND_TY`

## Referenced variables (7)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_RESULT`
- `VAR_SLATEPORT_CITY_STATE`
- `VAR_SLATEPORT_HARBOR_STATE`

## Scripts (8)
### MagmaHideout_4F_EventScript_Maxie
```
lockall
playbgm MUS_ENCOUNTER_MAGMA, FALSE
msgbox MagmaHideout_4F_Text_MaxieAwakenGroudon, MSGBOX_DEFAULT
closemessage
delay 20
setvar VAR_RESULT, 1
playse SE_M_DETECT
dofieldeffectsparkle 18, 42, 0
waitfieldeffect FLDEFF_SPARKLE
setvar VAR_RESULT, 1
playfanfare MUS_AWAKEN_LEGEND
playse SE_ORB
special DoOrbEffect
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 150
removeobject LOCALID_MAGMA_HIDEOUT_4F_GROUDON_SLEEPING
addobject LOCALID_MAGMA_HIDEOUT_4F_GROUDON
waitstate
delay 60
applymovement LOCALID_MAGMA_HIDEOUT_4F_GROUDON, MagmaHideout_4F_Movement_GroudonApproach
waitmovement 0
special FadeOutOrbEffect
setvar VAR_0x8004, 1  @ vertical pan
setvar VAR_0x8005, 1  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
applymovement LOCALID_MAGMA_HIDEOUT_4F_GROUDON, MagmaHideout_4F_Movement_GroudonExit
waitmovement 0
removeobject LOCALID_MAGMA_HIDEOUT_4F_GROUDON
delay 4
setvar VAR_0x8004, 2  @ vertical pan
setvar VAR_0x8005, 2  @ horizontal pan
setvar VAR_0x8006, 8  @ num shakes
setvar VAR_0x8007, 5  @ shake delay
special ShakeCamera
waitstate
delay 30
applymovement LOCALID_MAGMA_HIDEOUT_4F_MAXIE, MagmaHideout_4F_Movement_MaxieLookAround
waitmovement 0
msgbox MagmaHideout_4F_Text_MaxieGroudonWhatsWrong, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
delay 30
applymovement LOCALID_MAGMA_HIDEOUT_4F_MAXIE, Common_Movement_FacePlayer
waitmovement 0
msgbox MagmaHideout_4F_Text_MaxieOhItWasYou, MSGBOX_DEFAULT
closemessage
trainerbattle_no_intro TRAINER_MAXIE_MAGMA_HIDEOUT, MagmaHideout_4F_Text_MaxieDefeat
msgbox MagmaHideout_4F_Text_MaxieImGoingAfterGroudon, MSGBOX_DEFAULT
closemessage
clearflag FLAG_HIDE_SLATEPORT_CITY_CAPTAIN_STERN
clearflag FLAG_HIDE_SLATEPORT_CITY_GABBY_AND_TY
setvar VAR_SLATEPORT_CITY_STATE, 1
setflag FLAG_GROUDON_AWAKENED_MAGMA_HIDEOUT
setvar VAR_SLATEPORT_HARBOR_STATE, 1
fadescreen FADE_TO_BLACK
removeobject LOCALID_MAGMA_HIDEOUT_4F_MAXIE
removeobject LOCALID_MAGMA_HIDEOUT_4F_GRUNT_1
removeobject LOCALID_MAGMA_HIDEOUT_4F_GRUNT_2
removeobject LOCALID_MAGMA_HIDEOUT_4F_GRUNT_3
removeobject LOCALID_MAGMA_HIDEOUT_4F_TABITHA
setflag FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS
fadescreen FADE_FROM_BLACK
releaseall
end
```
### MagmaHideout_4F_Movement_GroudonApproach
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
### MagmaHideout_4F_Movement_GroudonExit
```
slide_up
slide_up
step_end
```
### MagmaHideout_4F_Movement_MaxieLookAround
```
face_left
delay_16
face_right
delay_16
face_left
delay_16
face_right
delay_16
face_up
delay_16
delay_16
step_end
```
### MagmaHideout_4F_EventScript_Grunt11
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_11, MagmaHideout_4F_Text_Grunt11Intro, MagmaHideout_4F_Text_Grunt11Defeat
msgbox MagmaHideout_4F_Text_Grunt11PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_4F_EventScript_Grunt12
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_12, MagmaHideout_4F_Text_Grunt12Intro, MagmaHideout_4F_Text_Grunt12Defeat
msgbox MagmaHideout_4F_Text_Grunt12PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_4F_EventScript_Grunt13
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_13, MagmaHideout_4F_Text_Grunt13Intro, MagmaHideout_4F_Text_Grunt13Defeat
msgbox MagmaHideout_4F_Text_Grunt13PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_4F_EventScript_Tabitha
```
trainerbattle_single TRAINER_TABITHA_MAGMA_HIDEOUT, MagmaHideout_4F_Text_TabithaIntro, MagmaHideout_4F_Text_TabithaDefeat
msgbox MagmaHideout_4F_Text_TabithaPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (17)
### MagmaHideout_4F_Text_Grunt11Intro
```
I want to see GROUDON, too, but they\nwon't let me see even its tail…\pIt's got me feeling really frustrated.\pOh, no!\nI blabbed about GROUDON!$
```
### MagmaHideout_4F_Text_Grunt11Defeat
```
I guess it's impossible to win if one\ndoesn't have a calm mind…$
```
### MagmaHideout_4F_Text_Grunt11PostBattle
```
I wonder if GROUDON even has a tail?$
```
### MagmaHideout_4F_Text_Grunt12Intro
```
Fuhahaha!\nSoon! Very soon!\lOur grand objective will be achieved!$
```
### MagmaHideout_4F_Text_Grunt12Defeat
```
Grrr…\nI've come so far, but now this?$
```
### MagmaHideout_4F_Text_Grunt12PostBattle
```
MAXIE, sir!\nAn intruder is headed your way!$
```
### MagmaHideout_4F_Text_Grunt13Intro
```
You're not finished yet!\nYou're not getting by me easily!$
```
### MagmaHideout_4F_Text_Grunt13Defeat
```
Was I that easy to knock down?$
```
### MagmaHideout_4F_Text_Grunt13PostBattle
```
C-come on, one more match…$
```
### MagmaHideout_4F_Text_TabithaIntro
```
Hehehe!\nYou made it this far, so I'll tell you!\pThat's right!\nUp ahead, GROUDON is sleeping!\pMAXIE went to GROUDON just seconds\nago!\pIt's going to awaken real soon!\nHehe! Hehehe!$
```
### MagmaHideout_4F_Text_TabithaDefeat
```
Taken down again…\nHehe…$
```
### MagmaHideout_4F_Text_TabithaPostBattle
```
…And while you wasted time with me,\nMAXIE should have awakened GROUDON…$
```
### MagmaHideout_4F_Text_MaxieAwakenGroudon
```
MAXIE: GROUDON…\pNothing could awaken you from your\nsleep bathed in magma…\pThis BLUE ORB is what you sought.\nWasn't it?\pI have brought you the BLUE ORB.\nLet its shine awaken you!\pAnd show me…\nShow me the full extent of your power!$
```
### MagmaHideout_4F_Text_MaxieGroudonWhatsWrong
```
MAXIE: GROUDON!\nWhat's wrong?\pWasn't the BLUE ORB the key?\pGROUDON!\nWhere have you gone…$
```
### MagmaHideout_4F_Text_MaxieOhItWasYou
```
MAXIE: Oh, so it was you?\pI've seen you poking around uninvited\nhere and there…\pI get it now!\nYou must have pulled a cheap stunt!$
```
### MagmaHideout_4F_Text_MaxieDefeat
```
What makes you so adept at handling\nPOKéMON?$
```
### MagmaHideout_4F_Text_MaxieImGoingAfterGroudon
```
MAXIE: There has to be some reason\nwhy GROUDON fled…\pThat's what you're trying to say,\naren't you?\p… … … … … …\n… … … … … …\pHumph…\nYou think I didn't know that?\pWith GROUDON gone, there is no longer\nany need for this blasted volcano.\pI am going after GROUDON, so this\nis where we part!$
```

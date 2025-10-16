# AquaHideout_B2F

## Metadata
- **id**: `MAP_AQUA_HIDEOUT_B2F`
- **layout**: `LAYOUT_AQUA_HIDEOUT_B2F`
- **music**: `MUS_AQUA_MAGMA_HIDEOUT`
- **region_map_section**: `MAPSEC_AQUA_HIDEOUT`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_AQUA`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_AQUA_HIDEOUT_MATT` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 23,19 | `MOVEMENT_TYPE_FACE_LEFT` | `AquaHideout_B2F_EventScript_Matt` | `FLAG_HIDE_AQUA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 23,10 | `MOVEMENT_TYPE_WALK_SEQUENCE_UP_LEFT_DOWN_RIGHT` | `AquaHideout_B2F_EventScript_Grunt4` | `FLAG_HIDE_AQUA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 3,13 | `MOVEMENT_TYPE_LOOK_AROUND` | `AquaHideout_B2F_EventScript_ItemNestBall` | `FLAG_ITEM_AQUA_HIDEOUT_B2F_NEST_BALL` |
| `LOCALID_AQUA_HIDEOUT_SUBMARINE` | `OBJ_EVENT_GFX_SUBMARINE_SHADOW` | 19,20 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `FLAG_HIDE_AQUA_HIDEOUT_B2F_SUBMARINE_SHADOW` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_F` | 7,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `AquaHideout_B2F_EventScript_Grunt6` | `FLAG_HIDE_AQUA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 13,5 | `MOVEMENT_TYPE_FACE_LEFT` | `AquaHideout_B2F_EventScript_Grunt8` | `FLAG_HIDE_AQUA_HIDEOUT_GRUNTS` |

## Warps (10)
- #0 (18,1) → `MAP_AQUA_HIDEOUT_B1F` warp #1
- #1 (12,1) → `MAP_AQUA_HIDEOUT_B1F` warp #2
- #2 (3,3) → `MAP_AQUA_HIDEOUT_B1F` warp #3
- #3 (31,8) → `MAP_AQUA_HIDEOUT_B2F` warp #5
- #4 (8,8) → `MAP_AQUA_HIDEOUT_B2F` warp #8
- #5 (5,8) → `MAP_AQUA_HIDEOUT_B2F` warp #3
- #6 (18,13) → `MAP_AQUA_HIDEOUT_B2F` warp #7
- #7 (12,13) → `MAP_AQUA_HIDEOUT_B2F` warp #6
- #8 (31,17) → `MAP_AQUA_HIDEOUT_B2F` warp #4
- #9 (32,20) → `MAP_AQUA_HIDEOUT_B1F` warp #4

## Coord events / triggers (2)
- (28,17) → `AquaHideout_B2F_EventScript_MattNoticePlayer` (if `VAR_TEMP_1` == `0`)
- (28,16) → `AquaHideout_B2F_EventScript_MattNoticePlayer` (if `VAR_TEMP_1` == `0`)

## Referenced flags (2)
- `FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS`
- `FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE`

## Referenced variables (3)
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_TEMP_1`

## Scripts (12)
### AquaHideout_B2F_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, AquaHideout_B2F_OnTransition
```
### AquaHideout_B2F_OnTransition
```
call_if_set FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE, AquaHideout_B2F_EventScript_PreventMattNoticing
end
```
### AquaHideout_B2F_EventScript_PreventMattNoticing
```
setvar VAR_TEMP_1, 1
return
```
### AquaHideout_B2F_EventScript_MattNoticePlayer
```
lockall
setvar VAR_0x8008, LOCALID_AQUA_HIDEOUT_MATT
playse SE_PIN
applymovement VAR_0x8008, Common_Movement_ExclamationMark
waitmovement 0
applymovement VAR_0x8008, Common_Movement_FacePlayer
waitmovement 0
setvar VAR_TEMP_1, 1
releaseall
end
```
### AquaHideout_B2F_EventScript_Matt
```
trainerbattle_single TRAINER_MATT, AquaHideout_B2F_Text_MattIntro, AquaHideout_B2F_Text_MattDefeat, AquaHideout_B2F_EventScript_SubmarineEscape
msgbox AquaHideout_B2F_Text_MattPostBattle, MSGBOX_DEFAULT
release
end
```
### AquaHideout_B2F_EventScript_SubmarineEscape
```
setvar VAR_0x8008, LOCALID_AQUA_HIDEOUT_MATT
setvar VAR_0x8009, LOCALID_AQUA_HIDEOUT_SUBMARINE
applymovement VAR_0x8008, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
delay 20
applymovement VAR_0x8008, Common_Movement_FacePlayer
waitmovement 0
msgbox AquaHideout_B2F_Text_OurBossGotThroughHisPreparations, MSGBOX_DEFAULT
closemessage
applymovement VAR_0x8008, Common_Movement_WalkInPlaceFasterLeft
applymovement VAR_0x8009, AquaHideout_B2F_Movement_SumbarineDepartLeft
waitmovement 0
removeobject VAR_0x8009
delay 20
applymovement VAR_0x8008, Common_Movement_FacePlayer
waitmovement 0
msgbox AquaHideout_B2F_Text_MattPostBattle, MSGBOX_DEFAULT
setflag FLAG_TEAM_AQUA_ESCAPED_IN_SUBMARINE
setflag FLAG_HIDE_LILYCOVE_CITY_AQUA_GRUNTS
release
end
```
### AquaHideout_B2F_Movement_SumbarineDepartLeft
```
walk_left
walk_left
walk_left
walk_left
step_end
```
### AquaHideout_B2F_Movement_SumbarineDepartRight
```
walk_right
walk_right
walk_right
walk_right
step_end
```
### AquaHideout_B2F_EventScript_Grunt4
```
trainerbattle_single TRAINER_GRUNT_AQUA_HIDEOUT_4, AquaHideout_B2F_Text_Grunt4Intro, AquaHideout_B2F_Text_Grunt4Defeat, AquaHideout_B2F_EventScript_Grunt4Defeated
msgbox AquaHideout_B2F_Text_Grunt4PostBattle, MSGBOX_AUTOCLOSE
end
```
### AquaHideout_B2F_EventScript_Grunt4Defeated
```
msgbox AquaHideout_B2F_Text_Grunt4PostBattle, MSGBOX_DEFAULT
release
end
```
### AquaHideout_B2F_EventScript_Grunt6
```
trainerbattle_single TRAINER_GRUNT_AQUA_HIDEOUT_6, AquaHideout_B2F_Text_Grunt6Intro, AquaHideout_B2F_Text_Grunt6Defeat
msgbox AquaHideout_B2F_Text_Grunt6PostBattle, MSGBOX_AUTOCLOSE
end
```
### AquaHideout_B2F_EventScript_Grunt8
```
trainerbattle_single TRAINER_GRUNT_AQUA_HIDEOUT_8, AquaHideout_B2F_Text_Grunt8Intro, AquaHideout_B2F_Text_Grunt8Defeat
msgbox AquaHideout_B2F_Text_Grunt8PostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (13)
### AquaHideout_B2F_Text_MattIntro
```
Hehehe…\pGot here already, did you?\nWe underestimated you!\pBut this is it!\pI'm a cut above the GRUNTS you've seen\nso far.\pI'm not stalling for time.\nI'm going to pulverize you!$
```
### AquaHideout_B2F_Text_MattDefeat
```
Hehehe…\nSo, I lost, too…$
```
### AquaHideout_B2F_Text_OurBossGotThroughHisPreparations
```
Hehehe!\pWhile I was toying with you, our BOSS\ngot through his preparations!$
```
### AquaHideout_B2F_Text_MattPostBattle
```
Hehehe!\pOur BOSS has already gone on his way to\nsome cave under the sea!\pIf you're going to give chase, you'd\nbetter search the big, wide sea beyond\lLILYCOVE.\pBut will you find it then?\nHehehe!$
```
### AquaHideout_B2F_Text_Grunt4Intro
```
Wahahah, I grew weary of waiting!\nYou owe me a battle, too!$
```
### AquaHideout_B2F_Text_Grunt4Defeat
```
Tired of waiting…\nLost and dazed…$
```
### AquaHideout_B2F_Text_Grunt4PostBattle
```
BOSS…\nIs this good enough?$
```
### AquaHideout_B2F_Text_Grunt6Intro
```
Warp panels, the HIDEOUT's pride\nand joy!\pYou're clueless about where you are,\naren't you?\pFluster and tire out the enemy, then\nlower the boom! That's our plan!$
```
### AquaHideout_B2F_Text_Grunt6Defeat
```
What's wrong with you?\nYou're not tired at all!$
```
### AquaHideout_B2F_Text_Grunt6PostBattle
```
That reminds me… I can't remember\nwhere I put the MASTER BALL.\pIf I fail to guard it, our BOSS will\nchew me out…$
```
### AquaHideout_B2F_Text_Grunt8Intro
```
When I joined TEAM AQUA, the first\nthing I had to learn was how these\lwarp panels connected.$
```
### AquaHideout_B2F_Text_Grunt8Defeat
```
I was too occupied thinking about\nthe warp panels…$
```
### AquaHideout_B2F_Text_Grunt8PostBattle
```
I'll have to learn about how I can\nbattle more effectively…$
```

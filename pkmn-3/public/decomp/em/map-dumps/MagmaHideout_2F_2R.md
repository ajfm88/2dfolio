# MagmaHideout_2F_2R

## Metadata
- **id**: `MAP_MAGMA_HIDEOUT_2F_2R`
- **layout**: `LAYOUT_MAGMA_HIDEOUT_2F_2R`
- **music**: `MUS_AQUA_MAGMA_HIDEOUT`
- **region_map_section**: `MAPSEC_MAGMA_HIDEOUT`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (6 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 29,8 | `MOVEMENT_TYPE_FACE_LEFT` | `MagmaHideout_2F_2R_EventScript_Grunt8` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 25,11 | `MOVEMENT_TYPE_FACE_RIGHT` | `MagmaHideout_2F_2R_EventScript_Grunt7` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 21,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `MagmaHideout_2F_2R_EventScript_ItemMaxElixir` | `FLAG_ITEM_MAGMA_HIDEOUT_2F_2R_MAX_ELIXIR` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 8,9 | `MOVEMENT_TYPE_FACE_DOWN` | `MagmaHideout_2F_2R_EventScript_Grunt6` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_F` | 7,13 | `MOVEMENT_TYPE_FACE_RIGHT` | `MagmaHideout_2F_2R_EventScript_Grunt15` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 14,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `MagmaHideout_2F_2R_EventScript_ItemFullRestore` | `FLAG_ITEM_MAGMA_HIDEOUT_2F_2R_FULL_RESTORE` |

## Warps (2)
- #0 (10,22) → `MAP_MAGMA_HIDEOUT_2F_1R` warp #0
- #1 (36,4) → `MAP_MAGMA_HIDEOUT_1F` warp #2

## Scripts (4)
### MagmaHideout_2F_2R_EventScript_Grunt15
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_15, MagmaHideout_2F_2R_Text_Grunt15Intro, MagmaHideout_2F_2R_Text_Grunt15Defeat
msgbox MagmaHideout_2F_2R_Text_Grunt15PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_2F_2R_EventScript_Grunt6
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_6, MagmaHideout_2F_2R_Text_Grunt6Intro, MagmaHideout_2F_2R_Text_Grunt6Defeat
msgbox MagmaHideout_2F_2R_Text_Grunt6PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_2F_2R_EventScript_Grunt7
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_7, MagmaHideout_2F_2R_Text_Grunt7Intro, MagmaHideout_2F_2R_Text_Grunt7Defeat
msgbox MagmaHideout_2F_2R_Text_Grunt7PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_2F_2R_EventScript_Grunt8
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_8, MagmaHideout_2F_2R_Text_Grunt8Intro, MagmaHideout_2F_2R_Text_Grunt8Defeat
msgbox MagmaHideout_2F_2R_Text_Grunt8PostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (12)
### MagmaHideout_2F_2R_Text_Grunt15Intro
```
I don't have a bone to pick with you.\nI'm just following orders!$
```
### MagmaHideout_2F_2R_Text_Grunt15Defeat
```
I may have lost, but…$
```
### MagmaHideout_2F_2R_Text_Grunt15PostBattle
```
We dug up something beyond belief!\nAnd, we got the BLUE ORB!\pAll that's left is for our leader to…\nFufufu… Fwahahaha!$
```
### MagmaHideout_2F_2R_Text_Grunt6Intro
```
I can't stand heat. Maybe I should've\njoined TEAM AQUA instead…$
```
### MagmaHideout_2F_2R_Text_Grunt6Defeat
```
Yeah, I really may not be right for\nTEAM MAGMA…$
```
### MagmaHideout_2F_2R_Text_Grunt6PostBattle
```
Don't you get lonely for the sea\nbeing in a place like this?$
```
### MagmaHideout_2F_2R_Text_Grunt7Intro
```
You can hear tremors here sometimes.\pCould it be the volcano rattling?\nOr is it GROU…\pWhoops!\nNo, no, never mind!$
```
### MagmaHideout_2F_2R_Text_Grunt7Defeat
```
You're a fiery battler.\nJust like a volcano!$
```
### MagmaHideout_2F_2R_Text_Grunt7PostBattle
```
You just happened to win this time,\nbut that doesn't matter.\pTEAM MAGMA's goal is about to be\nreached!$
```
### MagmaHideout_2F_2R_Text_Grunt8Intro
```
One of our guys was freaking out that\nhe lost his MAGMA EMBLEM…\pWait a minute!\nWas it you who found it?$
```
### MagmaHideout_2F_2R_Text_Grunt8Defeat
```
I'm having trouble believing this…$
```
### MagmaHideout_2F_2R_Text_Grunt8PostBattle
```
I'm getting this feeling that our plan\nis going to end in failure…$
```

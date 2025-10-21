# MagmaHideout_3F_1R

## Metadata
- **id**: `MAP_MAGMA_HIDEOUT_3F_1R`
- **layout**: `LAYOUT_MAGMA_HIDEOUT_3F_1R`
- **music**: `MUS_AQUA_MAGMA_HIDEOUT`
- **region_map_section**: `MAPSEC_MAGMA_HIDEOUT`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_M` | 2,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `MagmaHideout_3F_1R_EventScript_Grunt9` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_MAGMA_MEMBER_F` | 21,21 | `MOVEMENT_TYPE_FACE_LEFT` | `MagmaHideout_3F_1R_EventScript_Grunt16` | `FLAG_HIDE_MAGMA_HIDEOUT_GRUNTS` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 9,16 | `MOVEMENT_TYPE_LOOK_AROUND` | `MagmaHideout_3F_1R_EventScript_ItemNugget` | `FLAG_ITEM_MAGMA_HIDEOUT_3F_1R_NUGGET` |

## Warps (3)
- #0 (7,21) → `MAP_MAGMA_HIDEOUT_4F` warp #0
- #1 (21,9) → `MAP_MAGMA_HIDEOUT_3F_2R` warp #0
- #2 (23,3) → `MAP_MAGMA_HIDEOUT_2F_1R` warp #2

## Scripts (2)
### MagmaHideout_3F_1R_EventScript_Grunt9
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_9, MagmaHideout_3F_1R_Text_Grunt9Intro, MagmaHideout_3F_1R_Text_Grunt9Defeat
msgbox MagmaHideout_3F_1R_Text_Grunt9PostBattle, MSGBOX_AUTOCLOSE
end
```
### MagmaHideout_3F_1R_EventScript_Grunt16
```
trainerbattle_single TRAINER_GRUNT_MAGMA_HIDEOUT_16, MagmaHideout_3F_1R_Text_Grunt16Intro, MagmaHideout_3F_1R_Text_Grunt16Defeat
msgbox MagmaHideout_3F_1R_Text_Grunt16PostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (6)
### MagmaHideout_3F_1R_Text_Grunt9Intro
```
What did I do to deserve this guard\nposting?\pMy left ear is burning up!$
```
### MagmaHideout_3F_1R_Text_Grunt9Defeat
```
I'm getting heat exhaustion…$
```
### MagmaHideout_3F_1R_Text_Grunt9PostBattle
```
Do you think it's odd that we're wearing\nhoods in this magma-filled volcano?$
```
### MagmaHideout_3F_1R_Text_Grunt16Intro
```
We joined so we can help our leader\nachieve his fantastic vision.\pI don't care if you're with TEAM AQUA\nor if you're just some kid passing by.\pNo one interferes with us and gets\naway with it!$
```
### MagmaHideout_3F_1R_Text_Grunt16Defeat
```
Oh, no!\nYou're not to be trusted at all!$
```
### MagmaHideout_3F_1R_Text_Grunt16PostBattle
```
Listen to me.\nTEAM MAGMA is right!\pDon't listen to TEAM AQUA.\nDon't believe their lies!$
```

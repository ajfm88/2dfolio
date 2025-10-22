# MtPyre_6F

## Metadata
- **id**: `MAP_MT_PYRE_6F`
- **layout**: `LAYOUT_MT_PYRE_6F`
- **music**: `MUS_MT_PYRE`
- **region_map_section**: `MAPSEC_MT_PYRE`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_HEX_MANIAC` | 6,3 | `MOVEMENT_TYPE_ROTATE_COUNTERCLOCKWISE` | `MtPyre_6F_EventScript_Valerie` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 6,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `MtPyre_6F_EventScript_ItemTMShadowBall` | `FLAG_ITEM_MT_PYRE_6F_TM_SHADOW_BALL` |
| `` | `OBJ_EVENT_GFX_PSYCHIC_M` | 10,3 | `MOVEMENT_TYPE_ROTATE_CLOCKWISE` | `MtPyre_6F_EventScript_Cedric` | `0` |

## Warps (2)
- #0 (2,1) → `MAP_MT_PYRE_5F` warp #0
- #1 (1,10) → `MAP_MT_PYRE_5F` warp #2

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (4)
### MtPyre_6F_EventScript_Valerie
```
trainerbattle_single TRAINER_VALERIE_1, MtPyre_6F_Text_ValerieIntro, MtPyre_6F_Text_ValerieDefeat, MtPyre_6F_EventScript_RegisterValerie
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MtPyre_6F_EventScript_RematchValerie
msgbox MtPyre_6F_Text_ValeriePostBattle, MSGBOX_DEFAULT
release
end
```
### MtPyre_6F_EventScript_RegisterValerie
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox MtPyre_6F_Text_ValerieRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_VALERIE_1
release
end
```
### MtPyre_6F_EventScript_RematchValerie
```
trainerbattle_rematch TRAINER_VALERIE_1, MtPyre_6F_Text_ValerieRematchIntro, MtPyre_6F_Text_ValerieRematchDefeat
msgbox MtPyre_6F_Text_ValeriePostRematch, MSGBOX_AUTOCLOSE
end
```
### MtPyre_6F_EventScript_Cedric
```
trainerbattle_single TRAINER_CEDRIC, MtPyre_6F_Text_CedricIntro, MtPyre_6F_Text_CedricDefeat
msgbox MtPyre_6F_Text_CedricPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (10)
### MtPyre_6F_Text_ValerieIntro
```
When I'm here…\nA curious power flows into me…$
```
### MtPyre_6F_Text_ValerieDefeat
```
The power is ebbing away…$
```
### MtPyre_6F_Text_ValeriePostBattle
```
Perhaps the power is from the spirits\nof POKéMON in fitful sleep here…$
```
### MtPyre_6F_Text_ValerieRegister
```
Fufufu… I lost the match, but…\nI have this little ability…\pWithout ever laying my hands on\nyour POKéNAV… Hiyah!$
```
### MtPyre_6F_Text_ValerieRematchIntro
```
Behind you…\nWhat is it…$
```
### MtPyre_6F_Text_ValerieRematchDefeat
```
Something faded away…$
```
### MtPyre_6F_Text_ValeriePostRematch
```
The POKéMON at rest here…\nSometimes, they play…$
```
### MtPyre_6F_Text_CedricIntro
```
Have you lost your bearings?\nHave no fear for I am here!$
```
### MtPyre_6F_Text_CedricDefeat
```
Weren't you lost?$
```
### MtPyre_6F_Text_CedricPostBattle
```
I had this feeling that a lost TRAINER\nwould be panicked and easy to beat.\pIt's dirty and I won't try it again…$
```

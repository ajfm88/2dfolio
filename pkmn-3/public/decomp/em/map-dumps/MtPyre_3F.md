# MtPyre_3F

## Metadata
- **id**: `MAP_MT_PYRE_3F`
- **layout**: `LAYOUT_MT_PYRE_3F`
- **music**: `MUS_MT_PYRE`
- **region_map_section**: `MAPSEC_MT_PYRE`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_PSYCHIC_M` | 1,4 | `MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT` | `MtPyre_3F_EventScript_William` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 11,4 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `MtPyre_3F_EventScript_Kayla` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 0,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `MtPyre_3F_EventScript_ItemSuperRepel` | `FLAG_ITEM_MT_PYRE_3F_SUPER_REPEL` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 6,4 | `MOVEMENT_TYPE_FACE_LEFT_AND_RIGHT` | `MtPyre_3F_EventScript_Gabrielle` | `0` |

## Warps (6)
- #0 (10,1) → `MAP_MT_PYRE_2F` warp #1
- #1 (2,1) → `MAP_MT_PYRE_4F` warp #1
- #2 (9,10) → `MAP_MT_PYRE_4F` warp #4
- #3 (1,12) → `MAP_MT_PYRE_4F` warp #5
- #4 (10,12) → `MAP_MT_PYRE_2F` warp #2
- #5 (6,12) → `MAP_MT_PYRE_2F` warp #3

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (5)
### MtPyre_3F_EventScript_William
```
trainerbattle_single TRAINER_WILLIAM, MtPyre_3F_Text_WilliamIntro, MtPyre_3F_Text_WilliamDefeat
msgbox MtPyre_3F_Text_WilliamPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_3F_EventScript_Kayla
```
trainerbattle_single TRAINER_KAYLA, MtPyre_3F_Text_KaylaIntro, MtPyre_3F_Text_KaylaDefeat
msgbox MtPyre_3F_Text_KaylaPostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_3F_EventScript_Gabrielle
```
trainerbattle_single TRAINER_GABRIELLE_1, MtPyre_3F_Text_GabrielleIntro, MtPyre_3F_Text_GabrielleDefeat, MtPyre_3F_EventScript_RegisterGabrielle
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MtPyre_3F_EventScript_RematchGabrielle
msgbox MtPyre_3F_Text_GabriellePostBattle, MSGBOX_DEFAULT
release
end
```
### MtPyre_3F_EventScript_RegisterGabrielle
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox MtPyre_3F_Text_GabrielleRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_GABRIELLE_1
release
end
```
### MtPyre_3F_EventScript_RematchGabrielle
```
trainerbattle_rematch TRAINER_GABRIELLE_1, MtPyre_3F_Text_GabrielleRematchIntro, MtPyre_3F_Text_GabrielleRematchDefeat
msgbox MtPyre_3F_Text_GabriellePostRematch, MSGBOX_AUTOCLOSE
end
```

## Texts (13)
### MtPyre_3F_Text_WilliamIntro
```
The rich atmosphere of the mountain\nhas elevated my psychic power!\pA mere child like you…\nYou dream of winning?$
```
### MtPyre_3F_Text_WilliamDefeat
```
I drown in self-pity…$
```
### MtPyre_3F_Text_WilliamPostBattle
```
My psychic powers have surely\ngrown several times, but…$
```
### MtPyre_3F_Text_KaylaIntro
```
Ahahahaha!\pThis is no place for children, least\nof all you!$
```
### MtPyre_3F_Text_KaylaDefeat
```
I lost that cleanly…$
```
### MtPyre_3F_Text_KaylaPostBattle
```
This means my training is still not\nenough…\pI've got to keep working toward the\nsummit…\pGo, me!$
```
### MtPyre_3F_Text_GabrielleIntro
```
Why have you come here?$
```
### MtPyre_3F_Text_GabrielleDefeat
```
That was amazing!\nYou're a very special TRAINER.$
```
### MtPyre_3F_Text_GabriellePostBattle
```
POKéMON no longer of this world.\nPOKéMON that are with you now.\pAnd the POKéMON that you will meet\nin the future…\pThey are all to be equally cherished.\nPlease remember that.$
```
### MtPyre_3F_Text_GabrielleRegister
```
I would like to see your POKéMON\nwhen they grow up some more…\pPlease, I need to see your POKéNAV.$
```
### MtPyre_3F_Text_GabrielleRematchIntro
```
Oh, it's you…\pHave you come to show me your grown\nPOKéMON?$
```
### MtPyre_3F_Text_GabrielleRematchDefeat
```
How amazing!\nYou are a special person.$
```
### MtPyre_3F_Text_GabriellePostRematch
```
POKéMON no longer of this world.\nPOKéMON that are with you now.\pAnd the POKéMON that you will meet\nin the future…\pThey are all to be equally cherished.\nI see that you've remembered that.$
```

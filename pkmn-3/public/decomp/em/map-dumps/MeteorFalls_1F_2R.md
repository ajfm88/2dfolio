# MeteorFalls_1F_2R

## Metadata
- **id**: `MAP_METEOR_FALLS_1F_2R`
- **layout**: `LAYOUT_METEOR_FALLS_1F_2R`
- **music**: `MUS_CAVE_OF_ORIGIN`
- **region_map_section**: `MAPSEC_METEOR_FALLS`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_UNDERGROUND`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_3` | 13,2 | `MOVEMENT_TYPE_FACE_DOWN` | `MeteorFalls_1F_2R_EventScript_Nicolas` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 6,12 | `MOVEMENT_TYPE_FACE_DOWN` | `MeteorFalls_1F_2R_EventScript_John` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 7,12 | `MOVEMENT_TYPE_FACE_DOWN` | `MeteorFalls_1F_2R_EventScript_Jay` | `0` |

## Warps (4)
- #0 (10,29) → `MAP_METEOR_FALLS_1F_1R` warp #2
- #1 (4,14) → `MAP_METEOR_FALLS_B1F_1R` warp #0
- #2 (7,20) → `MAP_METEOR_FALLS_B1F_1R` warp #1
- #3 (21,23) → `MAP_METEOR_FALLS_B1F_1R` warp #2

## BG events / signs (1)
- (9,58) [sign] → `0x0`

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (9)
### MeteorFalls_1F_2R_EventScript_Nicolas
```
trainerbattle_single TRAINER_NICOLAS_1, MeteorFalls_1F_2R_Text_NicolasIntro, MeteorFalls_1F_2R_Text_NicolasDefeat, MeteorFalls_1F_2R_EventScript_RegisterNicolas
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MeteorFalls_1F_2R_EventScript_RematchNicolas
msgbox MeteorFalls_1F_2R_Text_NicolasPostBattle, MSGBOX_DEFAULT
release
end
```
### MeteorFalls_1F_2R_EventScript_RegisterNicolas
```
special PlayerFaceTrainerAfterBattle
waitmovement 0
msgbox MeteorFalls_1F_2R_Text_NicolasRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_NICOLAS_1
release
end
```
### MeteorFalls_1F_2R_EventScript_RematchNicolas
```
trainerbattle_rematch TRAINER_NICOLAS_1, MeteorFalls_1F_2R_Text_NicolasRematchIntro, MeteorFalls_1F_2R_Text_NicolasRematchDefeat
msgbox MeteorFalls_1F_2R_Text_NicolasPostRematch, MSGBOX_AUTOCLOSE
end
```
### MeteorFalls_1F_2R_EventScript_John
```
trainerbattle_double TRAINER_JOHN_AND_JAY_1, MeteorFalls_1F_2R_Text_JohnIntro, MeteorFalls_1F_2R_Text_JohnDefeat, MeteorFalls_1F_2R_Text_JohnNotEnoughMons, MeteorFalls_1F_2R_EventScript_RegisterJohn
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MeteorFalls_1F_2R_EventScript_RematchJohn
msgbox MeteorFalls_1F_2R_Text_JohnPostBattle, MSGBOX_DEFAULT
release
end
```
### MeteorFalls_1F_2R_EventScript_RegisterJohn
```
msgbox MeteorFalls_1F_2R_Text_JohnRegister, MSGBOX_DEFAULT
register_matchcall TRAINER_JOHN_AND_JAY_1
release
end
```
### MeteorFalls_1F_2R_EventScript_RematchJohn
```
trainerbattle_rematch_double TRAINER_JOHN_AND_JAY_1, MeteorFalls_1F_2R_Text_JohnRematchIntro, MeteorFalls_1F_2R_Text_JohnRematchDefeat, MeteorFalls_1F_2R_Text_JohnRematchNotEnoughMons
msgbox MeteorFalls_1F_2R_Text_JohnPostRematch, MSGBOX_AUTOCLOSE
end
```
### MeteorFalls_1F_2R_EventScript_Jay
```
trainerbattle_double TRAINER_JOHN_AND_JAY_1, MeteorFalls_1F_2R_Text_JayIntro, MeteorFalls_1F_2R_Text_JayDefeat, MeteorFalls_1F_2R_Text_JayNotEnoughMons, MeteorFalls_1F_2R_EventScript_RegisterJay
specialvar VAR_RESULT, ShouldTryRematchBattle
goto_if_eq VAR_RESULT, TRUE, MeteorFalls_1F_2R_EventScript_RematchJay
msgbox MeteorFalls_1F_2R_Text_JayPostBattle, MSGBOX_DEFAULT
release
end
```
### MeteorFalls_1F_2R_EventScript_RegisterJay
```
msgbox MeteorFalls_1F_2R_Text_JohnRegister, MSGBOX_DEFAULT  @ John speaks for both during register
register_matchcall TRAINER_JOHN_AND_JAY_1
release
end
```
### MeteorFalls_1F_2R_EventScript_RematchJay
```
trainerbattle_rematch_double TRAINER_JOHN_AND_JAY_1, MeteorFalls_1F_2R_Text_JayRematchIntro, MeteorFalls_1F_2R_Text_JayRematchDefeat, MeteorFalls_1F_2R_Text_JayRematchNotEnoughMons
msgbox MeteorFalls_1F_2R_Text_JayPostRematch, MSGBOX_AUTOCLOSE
end
```

## Texts (24)
### MeteorFalls_1F_2R_Text_NicolasIntro
```
This is where we DRAGON users do our\ntraining.\pThe CHAMPION even visits.\nNow do you see how special it is here?$
```
### MeteorFalls_1F_2R_Text_NicolasDefeat
```
Urgh!\nI didn't expect you to be so strong!$
```
### MeteorFalls_1F_2R_Text_NicolasPostBattle
```
The road ahead remains long and harsh.\pWhen will my POKéMON and I become\nthe best?$
```
### MeteorFalls_1F_2R_Text_NicolasRegister
```
I want to know more about your power.\nLet me register you in my POKéNAV.$
```
### MeteorFalls_1F_2R_Text_NicolasRematchIntro
```
Since we met, we have trained hard\nwith our sights on number one.\pHelp us see how much stronger we've\nbecome!$
```
### MeteorFalls_1F_2R_Text_NicolasRematchDefeat
```
Urgh!\nI didn't expect you to be so strong!$
```
### MeteorFalls_1F_2R_Text_NicolasPostRematch
```
You've obviously kept up your\nPOKéMON training.\pSo long as you remain strong, I, too,\ncan become stronger!$
```
### MeteorFalls_1F_2R_Text_JohnIntro
```
JOHN: We've always battled POKéMON\ntogether as a twosome.\lWe've confidence in ourselves.$
```
### MeteorFalls_1F_2R_Text_JohnDefeat
```
JOHN: Oh, my.\nWe've lost, dear wife.$
```
### MeteorFalls_1F_2R_Text_JohnPostBattle
```
JOHN: We've been married for\nfifty years.\pCome to think of it, I've yet to beat\nmy dear wife in a battle.$
```
### MeteorFalls_1F_2R_Text_JohnNotEnoughMons
```
JOHN: Well, well, what a young TRAINER!\pWill you battle with us? If so, you'll\nhave to return with more POKéMON.$
```
### MeteorFalls_1F_2R_Text_JohnRegister
```
JOHN: Young TRAINER, if the chance\narises, will you battle with us again?$
```
### MeteorFalls_1F_2R_Text_JayIntro
```
JAY: We've been married for\nfifty years.\pThe bond we share as a couple could\nnever be broken.$
```
### MeteorFalls_1F_2R_Text_JayDefeat
```
JAY: Oh, dear.\nWe've lost, my dear husband.$
```
### MeteorFalls_1F_2R_Text_JayPostBattle
```
JAY: Fifty years of marriage…\pIf we ever argued, we always settled\nit with a POKéMON battle…$
```
### MeteorFalls_1F_2R_Text_JayNotEnoughMons
```
JAY: Well, well, aren't you a young\nTRAINER?\pIf you'd care to battle with us, you'll\nhave to come back with more POKéMON.$
```
### MeteorFalls_1F_2R_Text_JohnRematchIntro
```
JOHN: We've always battled POKéMON\ntogether as a twosome.\lWe've confidence in ourselves.$
```
### MeteorFalls_1F_2R_Text_JohnRematchDefeat
```
JOHN: Oh, my.\nWe've lost, dear wife.$
```
### MeteorFalls_1F_2R_Text_JohnPostRematch
```
JOHN: Married for fifty years…\pOn reflection, the dear wife and I,\nwe battled day in and day out…$
```
### MeteorFalls_1F_2R_Text_JohnRematchNotEnoughMons
```
JOHN: Well, well, what a young TRAINER!\pWill you battle with us? If so, you'll\nhave to return with more POKéMON.$
```
### MeteorFalls_1F_2R_Text_JayRematchIntro
```
JAY: We've been married for\nfifty years.\pWe've supported each other all that\ntime. We've made ourselves strong.$
```
### MeteorFalls_1F_2R_Text_JayRematchDefeat
```
JAY: Oh, dear.\nWe've lost, my dear husband.$
```
### MeteorFalls_1F_2R_Text_JayPostRematch
```
JAY: Fifty years of marriage…\nMany things have happened.\pI hope that we will continue to make\nhappy memories together.$
```
### MeteorFalls_1F_2R_Text_JayRematchNotEnoughMons
```
JAY: Well, well, aren't you a young\nTRAINER?\pIf you'd care to battle with us, you'll\nhave to come back with more POKéMON.$
```

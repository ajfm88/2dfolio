# BattleFrontier_Lounge7

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE7`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE2`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SAILOR` | 0,7 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge7_EventScript_Sailor` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 2,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge7_EventScript_LeftMoveTutor` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 6,5 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge7_EventScript_RightMoveTutor` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 8,3 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge7_EventScript_Gentleman` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #7

## Referenced flags (2)
- `FLAG_MET_FRONTIER_BEAUTY_MOVE_TUTOR`
- `FLAG_MET_FRONTIER_SWIMMER_MOVE_TUTOR`

## Referenced variables (10)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8008`
- `VAR_2`
- `VAR_RESULT`
- `VAR_TEMP_1`
- `VAR_TEMP_C`
- `VAR_TEMP_FRONTIER_TUTOR_ID`
- `VAR_TEMP_FRONTIER_TUTOR_SELECTION`

## Scripts (35)
### BattleFrontier_Lounge7_EventScript_LeftMoveTutor
```
lock
faceplayer
setvar VAR_TEMP_C, SCROLL_MULTI_BF_MOVE_TUTOR_1
goto_if_set FLAG_MET_FRONTIER_BEAUTY_MOVE_TUTOR, BattleFrontier_Lounge7_EventScript_AlreadyMetLeftTutor
msgbox BattleFrontier_Lounge7_Text_LeftTutorIntro, MSGBOX_DEFAULT
setflag FLAG_MET_FRONTIER_BEAUTY_MOVE_TUTOR
goto BattleFrontier_Lounge7_EventScript_ChooseLeftTutorMove
end
```
### BattleFrontier_Lounge7_EventScript_AlreadyMetLeftTutor
```
msgbox BattleFrontier_Lounge7_Text_LeftTutorWelcomeBack, MSGBOX_DEFAULT
goto BattleFrontier_Lounge7_EventScript_ChooseLeftTutorMove
end
```
### BattleFrontier_Lounge7_EventScript_ChooseLeftTutorMove
```
message BattleFrontier_Lounge7_Text_TeachWhichMove
waitmessage
special ShowBattlePointsWindow
setvar VAR_TEMP_FRONTIER_TUTOR_ID, 0
setvar VAR_0x8004, SCROLL_MULTI_BF_MOVE_TUTOR_1
setvar VAR_0x8006, 0
special ShowScrollableMultichoice
copyvar VAR_TEMP_FRONTIER_TUTOR_SELECTION, VAR_RESULT
switch VAR_RESULT
case 0, BattleFrontier_Lounge7_EventScript_Softboiled
case 1, BattleFrontier_Lounge7_EventScript_SeismicToss
case 2, BattleFrontier_Lounge7_EventScript_DreamEater
case 3, BattleFrontier_Lounge7_EventScript_MegaPunch
case 4, BattleFrontier_Lounge7_EventScript_MegaKick
case 5, BattleFrontier_Lounge7_EventScript_BodySlam
case 6, BattleFrontier_Lounge7_EventScript_RockSlide
case 7, BattleFrontier_Lounge7_EventScript_Counter
case 8, BattleFrontier_Lounge7_EventScript_ThunderWave
case 9, BattleFrontier_Lounge7_EventScript_SwordsDance
case 10, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
case MULTI_B_PRESSED, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
end
```
### BattleFrontier_Lounge7_EventScript_ChooseNewLeftTutorMove
```
message BattleFrontier_Lounge7_Text_TeachWhichMove
waitmessage
setvar VAR_TEMP_FRONTIER_TUTOR_ID, 0
setvar VAR_0x8004, SCROLL_MULTI_BF_MOVE_TUTOR_1
setvar VAR_0x8006, 1
special ShowScrollableMultichoice
copyvar VAR_TEMP_FRONTIER_TUTOR_SELECTION, VAR_RESULT
switch VAR_RESULT
case 0, BattleFrontier_Lounge7_EventScript_Softboiled
case 1, BattleFrontier_Lounge7_EventScript_SeismicToss
case 2, BattleFrontier_Lounge7_EventScript_DreamEater
case 3, BattleFrontier_Lounge7_EventScript_MegaPunch
case 4, BattleFrontier_Lounge7_EventScript_MegaKick
case 5, BattleFrontier_Lounge7_EventScript_BodySlam
case 6, BattleFrontier_Lounge7_EventScript_RockSlide
case 7, BattleFrontier_Lounge7_EventScript_Counter
case 8, BattleFrontier_Lounge7_EventScript_ThunderWave
case 9, BattleFrontier_Lounge7_EventScript_SwordsDance
case 10, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
case MULTI_B_PRESSED, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
end
```
### BattleFrontier_Lounge7_EventScript_Softboiled
```
setvar VAR_0x8008, 16
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_SeismicToss
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_DreamEater
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_MegaPunch
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_MegaKick
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_BodySlam
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_RockSlide
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_Counter
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_ThunderWave
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_SwordsDance
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_RightMoveTutor
```
lock
faceplayer
setvar VAR_TEMP_C, SCROLL_MULTI_BF_MOVE_TUTOR_2
goto_if_set FLAG_MET_FRONTIER_SWIMMER_MOVE_TUTOR, BattleFrontier_Lounge7_EventScript_AlreadyMetRightTutor
msgbox BattleFrontier_Lounge7_Text_RightTutorIntro, MSGBOX_DEFAULT
setflag FLAG_MET_FRONTIER_SWIMMER_MOVE_TUTOR
goto BattleFrontier_Lounge7_EventScript_ChooseRightTutorMove
end
```
### BattleFrontier_Lounge7_EventScript_AlreadyMetRightTutor
```
msgbox BattleFrontier_Lounge7_Text_RightTutorWelcomeBack, MSGBOX_DEFAULT
goto BattleFrontier_Lounge7_EventScript_ChooseRightTutorMove
end
```
### BattleFrontier_Lounge7_EventScript_ChooseRightTutorMove
```
message BattleFrontier_Lounge7_Text_TeachWhichMove
waitmessage
special ShowBattlePointsWindow
setvar VAR_TEMP_FRONTIER_TUTOR_ID, 1
setvar VAR_0x8004, SCROLL_MULTI_BF_MOVE_TUTOR_2
setvar VAR_0x8006, 0
special ShowScrollableMultichoice
copyvar VAR_TEMP_FRONTIER_TUTOR_SELECTION, VAR_RESULT
switch VAR_RESULT
case 0, BattleFrontier_Lounge7_EventScript_DefenseCurl
case 1, BattleFrontier_Lounge7_EventScript_Snore
case 2, BattleFrontier_Lounge7_EventScript_MudSlap
case 3, BattleFrontier_Lounge7_EventScript_Swift
case 4, BattleFrontier_Lounge7_EventScript_IcyWind
case 5, BattleFrontier_Lounge7_EventScript_Endure
case 6, BattleFrontier_Lounge7_EventScript_PsychUp
case 7, BattleFrontier_Lounge7_EventScript_IcePunch
case 8, BattleFrontier_Lounge7_EventScript_ThunderPunch
case 9, BattleFrontier_Lounge7_EventScript_FirePunch
case 10, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
case MULTI_B_PRESSED, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
end
```
### BattleFrontier_Lounge7_EventScript_ChooseNewRightTutorMove
```
message BattleFrontier_Lounge7_Text_TeachWhichMove
waitmessage
setvar VAR_TEMP_FRONTIER_TUTOR_ID, 1
setvar VAR_0x8004, SCROLL_MULTI_BF_MOVE_TUTOR_2
setvar VAR_0x8006, 1
special ShowScrollableMultichoice
copyvar VAR_TEMP_FRONTIER_TUTOR_SELECTION, VAR_RESULT
switch VAR_RESULT
case 0, BattleFrontier_Lounge7_EventScript_DefenseCurl
case 1, BattleFrontier_Lounge7_EventScript_Snore
case 2, BattleFrontier_Lounge7_EventScript_MudSlap
case 3, BattleFrontier_Lounge7_EventScript_Swift
case 4, BattleFrontier_Lounge7_EventScript_IcyWind
case 5, BattleFrontier_Lounge7_EventScript_Endure
case 6, BattleFrontier_Lounge7_EventScript_PsychUp
case 7, BattleFrontier_Lounge7_EventScript_IcePunch
case 8, BattleFrontier_Lounge7_EventScript_ThunderPunch
case 9, BattleFrontier_Lounge7_EventScript_FirePunch
case 10, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
case MULTI_B_PRESSED, BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
end
```
### BattleFrontier_Lounge7_EventScript_DefenseCurl
```
setvar VAR_0x8008, 16
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_Snore
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_MudSlap
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_Swift
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_IcyWind
```
setvar VAR_0x8008, 24
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_Endure
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_PsychUp
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_IcePunch
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_ThunderPunch
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_FirePunch
```
setvar VAR_0x8008, 48
goto BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
end
```
### BattleFrontier_Lounge7_EventScript_ExitTutorMoveSelect
```
special CloseBattleFrontierTutorWindow
special CloseBattlePointsWindow
msgbox BattleFrontier_Lounge7_Text_YouDontWantTo, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge7_EventScript_CancelChooseMon
```
msgbox BattleFrontier_Lounge7_Text_YouDontWantTo, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge7_EventScript_ConfirmMoveSelection
```
copyvar VAR_0x8004, VAR_TEMP_FRONTIER_TUTOR_SELECTION
copyvar VAR_0x8005, VAR_TEMP_FRONTIER_TUTOR_ID
special BufferBattleFrontierTutorMoveName
buffernumberstring STR_VAR_2, VAR_0x8008
copyvar VAR_0x8004, VAR_TEMP_C
msgbox BattleFrontier_Lounge7_Text_MoveWillBeXBattlePoints, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_Lounge7_EventScript_ChooseNewMove
specialvar VAR_TEMP_1, GetFrontierBattlePoints
goto_if_ge VAR_TEMP_1, VAR_0x8008, BattleFrontier_Lounge7_EventScript_TeachTutorMove
msgbox BattleFrontier_Lounge7_Text_HaventGotEnoughPoints, MSGBOX_DEFAULT
goto BattleFrontier_Lounge7_EventScript_ChooseNewMove
end
```
### BattleFrontier_Lounge7_EventScript_TeachTutorMove
```
msgbox BattleFrontier_Lounge7_Text_TeachMoveToWhichMon, MSGBOX_DEFAULT
special GetBattleFrontierTutorMoveIndex
fadescreen FADE_TO_BLACK
special CloseBattlePointsWindow
special CloseBattleFrontierTutorWindow
special ChooseMonForMoveTutor
goto_if_eq VAR_RESULT, FALSE, BattleFrontier_Lounge7_EventScript_CancelChooseMon
msgbox BattleFrontier_Lounge7_Text_IllTakeBattlePoints, MSGBOX_DEFAULT
copyvar VAR_0x8004, VAR_0x8008
special TakeFrontierBattlePoints
release
end
```
### BattleFrontier_Lounge7_EventScript_ChooseNewMove
```
goto_if_eq VAR_TEMP_FRONTIER_TUTOR_ID, 0, BattleFrontier_Lounge7_EventScript_ChooseNewLeftTutorMove
goto BattleFrontier_Lounge7_EventScript_ChooseNewRightTutorMove
end
```
### BattleFrontier_Lounge7_EventScript_Sailor
```
msgbox BattleFrontier_Lounge7_Text_ThinkLadiesDontGetAlong, MSGBOX_NPC
end
```
### BattleFrontier_Lounge7_EventScript_Gentleman
```
msgbox BattleFrontier_Lounge7_Text_LadiesWereStrongAndBeautiful, MSGBOX_NPC
end
```

## Texts (32)
### BattleFrontier_Lounge7_Text_LeftTutorIntro
```
Buhahaha!\pYou couldn't tell it from looking now,\nbut I used to be one tough TRAINER.\pI had a reputation as the toughest\nBEAUTY around, I tell you!\p… … … … … …\pWhat is it now?\nYou don't believe me.\pI'm not like that blowhard woman over\nthere. I'm actually talented!\pLet me prove it to you.\nI can teach your POKéMON special and\lyet cute moves.\pBut my lessons don't come free.\nHow about paying for the moves I teach\lwith a wee bit of Battle Points?$
```
### BattleFrontier_Lounge7_Text_LeftTutorWelcomeBack
```
Buhahaha!\pAre you back to learn special and\nyet cute POKéMON moves?$
```
### BattleFrontier_Lounge7_Text_TeachWhichMove
```
Fine, fine, look here!\nWhich move should I teach?$
```
### BattleFrontier_Lounge7_Text_MoveWillBeXBattlePoints
```
The move {STR_VAR_1}, is it?\nThat will be {STR_VAR_2} Battle Points, okay?$
```
### BattleFrontier_Lounge7_Text_TeachMoveToWhichMon
```
Fine, fine, now pick the POKéMON\nI should teach the move to.$
```
### BattleFrontier_Lounge7_Text_HaventGotEnoughPoints
```
What the…\nYou haven't got enough Battle Points!$
```
### BattleFrontier_Lounge7_Text_IllTakeBattlePoints
```
Do you see how skilled I am now?\nI'll take your Battle Points, thanks!$
```
### BattleFrontier_Lounge7_Text_YouDontWantTo
```
What's that?\nYou don't want to…\pIf you want to see how skilled I am,\nyou come see me anytime!$
```
### BattleFrontier_Lounge7_Text_RightTutorIntro
```
Ihihihi!\pI know it's hard to see now, but I used\nto be one fantastic TRAINER.\pI had a reputation as the most\ninvincible SWIMMER around, I tell you!\p… … … … … …\pWhat's wrong?\nYou don't believe me.\pI'm not like that buffoonish woman over\nthere. I'm actually experienced!\pI can prove it to you.\nI can teach your POKéMON hard and\lyet pretty moves.\pBut my lessons don't come free.\nHow about paying for the moves I teach\lwith a wee bit of Battle Points?$
```
### BattleFrontier_Lounge7_Text_RightTutorWelcomeBack
```
Ihihihi!\pHave you come to learn hard and\nyet pretty POKéMON moves?$
```
### BattleFrontier_Lounge7_Text_ThinkLadiesDontGetAlong
```
Those ladies, the way they bad-mouth\neach other, you probably think that\lthey don't get along.\pBut if that were true, they wouldn't\nstay out here together, would they?$
```
### BattleFrontier_Lounge7_Text_LadiesWereStrongAndBeautiful
```
When I was just a wee YOUNGSTER,\nthose ladies were strong and beautiful.\pThey were idols among us TRAINERS.\pEven now, age hasn't dulled their\nabilities.\pIn fact, their POKéMON moves have\ngrown even more polished.\pBut… For some reason, I can't help\nbut feel this…\pTime is so cruel…$
```
### BattleFrontier_Lounge7_Text_SoftboiledDesc
```
Recovers up to\nhalf the user's\nmaximum HP.$
```
### BattleFrontier_Lounge7_Text_SeismicTossDesc
```
Inflicts damage\nidentical to the\nuser's level.$
```
### BattleFrontier_Lounge7_Text_DreamEaterDesc
```
Recovers half the\ndamage inflicted\non a sleeping foe.$
```
### BattleFrontier_Lounge7_Text_MegaPunchDesc
```
A strong punch\nthrown with\nincredible power.$
```
### BattleFrontier_Lounge7_Text_MegaKickDesc
```
An extremely\npowerful kick with\nintense force.$
```
### BattleFrontier_Lounge7_Text_BodySlamDesc
```
A full-body slam\nthat may cause\nparalysis.$
```
### BattleFrontier_Lounge7_Text_RockSlideDesc
```
Large boulders\nare hurled. May\ncause flinching.$
```
### BattleFrontier_Lounge7_Text_CounterDesc
```
Retaliates any\nphysical hit with\ndouble the power.$
```
### BattleFrontier_Lounge7_Text_ThunderWaveDesc
```
A weak jolt of\nelectricity that\nparalyzes the foe.$
```
### BattleFrontier_Lounge7_Text_SwordsDanceDesc
```
A fighting dance\nthat sharply\nraises ATTACK.$
```
### BattleFrontier_Lounge7_Text_DefenseCurlDesc
```
Curls up to con-\nceal weak spots\nand raise DEFENSE.$
```
### BattleFrontier_Lounge7_Text_SnoreDesc
```
A loud attack\nthat can be used\nonly while asleep.$
```
### BattleFrontier_Lounge7_Text_MudSlapDesc
```
Hurls mud in the\nfoe's face to re-\nduce its accuracy.$
```
### BattleFrontier_Lounge7_Text_SwiftDesc
```
Sprays star-\nshaped rays\nthat never miss.$
```
### BattleFrontier_Lounge7_Text_IcyWindDesc
```
A chilling attack\nthat lowers the\nfoe's SPEED.$
```
### BattleFrontier_Lounge7_Text_EndureDesc
```
Endures any at-\ntack for 1 turn,\nleaving 1HP.$
```
### BattleFrontier_Lounge7_Text_PsychUpDesc
```
Copies the foe's\neffect(s) and\ngives to the user.$
```
### BattleFrontier_Lounge7_Text_IcePunchDesc
```
An icy punch\nthat may\nfreeze the foe.$
```
### BattleFrontier_Lounge7_Text_ThunderPunchDesc
```
An electrified\npunch that may\nparalyze the foe.$
```
### BattleFrontier_Lounge7_Text_FirePunchDesc
```
A fiery punch\nthat may burn\nthe foe.$
```

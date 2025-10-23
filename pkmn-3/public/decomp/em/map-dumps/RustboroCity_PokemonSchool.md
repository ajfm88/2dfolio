# RustboroCity_PokemonSchool

## Metadata
- **id**: `MAP_RUSTBORO_CITY_POKEMON_SCHOOL`
- **layout**: `LAYOUT_RUSTBORO_CITY_POKEMON_SCHOOL`
- **music**: `MUS_SCHOOL`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (7 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 8,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_PokemonSchool_EventScript_GameboyKid1` | `0` |
| `` | `OBJ_EVENT_GFX_GAMEBOY_KID` | 9,6 | `MOVEMENT_TYPE_FACE_LEFT` | `RustboroCity_PokemonSchool_EventScript_GameboyKid2` | `0` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 3,8 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_PokemonSchool_EventScript_RichBoy` | `0` |
| `` | `OBJ_EVENT_GFX_LASS` | 10,8 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_PokemonSchool_EventScript_Lass` | `0` |
| `` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 3,6 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_PokemonSchool_EventScript_SchoolKidM` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 5,3 | `MOVEMENT_TYPE_FACE_DOWN` | `RustboroCity_PokemonSchool_EventScript_Teacher` | `0` |
| `` | `OBJ_EVENT_GFX_SCOTT` | 0,10 | `MOVEMENT_TYPE_FACE_UP` | `RustboroCity_PokemonSchool_EventScript_Scott` | `FLAG_HIDE_RUSTBORO_CITY_POKEMON_SCHOOL_SCOTT` |

## Warps (2)
- #0 (5,10) → `MAP_RUSTBORO_CITY` warp #4
- #1 (6,10) → `MAP_RUSTBORO_CITY` warp #4

## BG events / signs (5)
- (5,2) [sign] → `RustboroCity_PokemonSchool_EventScript_Blackboard`
- (4,2) [sign] → `RustboroCity_PokemonSchool_EventScript_Blackboard`
- (6,2) [sign] → `RustboroCity_PokemonSchool_EventScript_Blackboard`
- (7,2) [sign] → `RustboroCity_PokemonSchool_EventScript_Blackboard`
- (3,5) [sign] → `RustboroCity_PokemonSchool_EventScript_StudentNotebook`

## Referenced flags (4)
- `FLAG_BADGE01_GET`
- `FLAG_MET_SCOTT_AFTER_OBTAINING_STONE_BADGE`
- `FLAG_MET_SCOTT_RUSTBORO`
- `FLAG_RECEIVED_QUICK_CLAW`

## Referenced variables (4)
- `VAR_FACING`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_SCOTT_STATE`

## Scripts (26)
### RustboroCity_PokemonSchool_EventScript_Blackboard
```
lockall
msgbox RustboroCity_PokemonSchool_Text_BlackboardListsStatusChanges, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
```
message RustboroCity_PokemonSchool_Text_ReadWhichTopic
waitmessage
multichoicegrid 8, 1, MULTI_STATUS_INFO, 3, FALSE
switch VAR_RESULT
case 0, RustboroCity_PokemonSchool_EventScript_Poison
case 1, RustboroCity_PokemonSchool_EventScript_Paralysis
case 2, RustboroCity_PokemonSchool_EventScript_Sleep
case 3, RustboroCity_PokemonSchool_EventScript_Burn
case 4, RustboroCity_PokemonSchool_EventScript_Freeze
case 5, RustboroCity_PokemonSchool_EventScript_ExitTopicSelect
case MULTI_B_PRESSED, RustboroCity_PokemonSchool_EventScript_ExitTopicSelect
end
```
### RustboroCity_PokemonSchool_EventScript_Poison
```
msgbox RustboroCity_PokemonSchool_Text_ExplainPoison, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_Paralysis
```
msgbox RustboroCity_PokemonSchool_Text_ExplainParalysis, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_Sleep
```
msgbox RustboroCity_PokemonSchool_Text_ExplainSleep, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_Burn
```
msgbox RustboroCity_PokemonSchool_Text_ExplainBurn, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_Freeze
```
msgbox RustboroCity_PokemonSchool_Text_ExplainFreeze, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_ChooseBlackboardTopic
end
```
### RustboroCity_PokemonSchool_EventScript_ExitTopicSelect
```
releaseall
end
```
### RustboroCity_PokemonSchool_EventScript_GameboyKid1
```
msgbox RustboroCity_PokemonSchool_Text_TradingRightNow, MSGBOX_NPC
end
```
### RustboroCity_PokemonSchool_EventScript_GameboyKid2
```
msgbox RustboroCity_PokemonSchool_Text_AlwaysWantedSeedot, MSGBOX_NPC
end
```
### RustboroCity_PokemonSchool_EventScript_RichBoy
```
msgbox RustboroCity_PokemonSchool_Text_PokemontCantUseManMadeItems, MSGBOX_NPC
end
```
### RustboroCity_PokemonSchool_EventScript_Lass
```
msgbox RustboroCity_PokemonSchool_Text_ConfusedPokemonAttacksItself, MSGBOX_NPC
end
```
### RustboroCity_PokemonSchool_EventScript_SchoolKidM
```
msgbox RustboroCity_PokemonSchool_Text_PokemonHealItselfWithBerry, MSGBOX_NPC
end
```
### RustboroCity_PokemonSchool_EventScript_StudentNotebook
```
msgbox RustboroCity_PokemonSchool_Text_StudentsNotes, MSGBOX_SIGN
end
```
### RustboroCity_PokemonSchool_EventScript_Teacher
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_QUICK_CLAW, RustboroCity_PokemonSchool_EventScript_GaveQuickClaw
call_if_eq VAR_FACING, DIR_EAST, RustboroCity_PokemonSchool_EventScript_TeacherCheckOnStudentsEast
call_if_eq VAR_FACING, DIR_WEST, RustboroCity_PokemonSchool_EventScript_TeacherCheckOnStudentsWest
msgbox RustboroCity_PokemonSchool_Text_StudentsWhoDontStudyGetQuickClaw, MSGBOX_DEFAULT
giveitem ITEM_QUICK_CLAW
goto_if_eq VAR_RESULT, 0, Common_EventScript_ShowBagIsFull
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
setflag FLAG_RECEIVED_QUICK_CLAW
release
end
```
### RustboroCity_PokemonSchool_EventScript_TeacherCheckOnStudentsEast
```
applymovement VAR_LAST_TALKED, RustboroCity_PokemonSchool_Movement_TeacherCheckOnStudentsEast
waitmovement 0
return
```
### RustboroCity_PokemonSchool_EventScript_TeacherCheckOnStudentsWest
```
applymovement VAR_LAST_TALKED, RustboroCity_PokemonSchool_Movement_TeacherCheckOnStudentsWest
waitmovement 0
return
```
### RustboroCity_PokemonSchool_EventScript_GaveQuickClaw
```
msgbox RustboroCity_PokemonSchool_Text_ExplainQuickClaw, MSGBOX_DEFAULT
closemessage
applymovement VAR_LAST_TALKED, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
release
end
```
### RustboroCity_PokemonSchool_Movement_TeacherCheckOnStudentsWest
```
walk_left
walk_down
walk_down
walk_right
walk_in_place_faster_down
delay_16
delay_16
delay_16
walk_down
walk_in_place_faster_left
delay_16
delay_16
walk_right
delay_16
delay_16
delay_8
walk_up
walk_left
walk_left
walk_up
walk_up
walk_right
step_end
```
### RustboroCity_PokemonSchool_Movement_TeacherCheckOnStudentsEast
```
walk_right
walk_right
walk_down
walk_down
walk_left
walk_left
walk_in_place_faster_down
delay_16
delay_16
delay_16
walk_down
walk_in_place_faster_left
delay_16
delay_16
walk_right
delay_16
delay_16
delay_8
walk_up
walk_right
walk_up
walk_up
walk_left
walk_left
step_end
```
### RustboroCity_PokemonSchool_EventScript_Scott
```
lock
faceplayer
goto_if_set FLAG_MET_SCOTT_AFTER_OBTAINING_STONE_BADGE, RustboroCity_PokemonSchool_EventScript_ScottWatchStudents
goto_if_set FLAG_MET_SCOTT_RUSTBORO, RustboroCity_PokemonSchool_EventScript_ScottSpokeAlready
goto_if_set FLAG_BADGE01_GET, RustboroCity_PokemonSchool_EventScript_ScottGreetHasBadge
msgbox RustboroCity_PokemonSchool_Text_ScottMetAlreadyCut, MSGBOX_DEFAULT
addvar VAR_SCOTT_STATE, 1
setflag FLAG_MET_SCOTT_RUSTBORO
release
end
```
### RustboroCity_PokemonSchool_EventScript_ScottSpokeAlready
```
goto_if_set FLAG_BADGE01_GET, RustboroCity_PokemonSchool_EventScript_ScottNoticeBadge
msgbox RustboroCity_PokemonSchool_Text_StudentTalentLevelUnknown, MSGBOX_DEFAULT
release
end
```
### RustboroCity_PokemonSchool_EventScript_ScottGreetHasBadge
```
msgbox RustboroCity_PokemonSchool_Text_ScottMetAlreadyStoneBadge, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_MetScottAfterBadge
end
```
### RustboroCity_PokemonSchool_EventScript_ScottNoticeBadge
```
msgbox RustboroCity_PokemonSchool_Text_ScottStoneBadge, MSGBOX_DEFAULT
goto RustboroCity_PokemonSchool_EventScript_MetScottAfterBadge
end
```
### RustboroCity_PokemonSchool_EventScript_MetScottAfterBadge
```
addvar VAR_SCOTT_STATE, 1
setflag FLAG_MET_SCOTT_AFTER_OBTAINING_STONE_BADGE
release
end
```
### RustboroCity_PokemonSchool_EventScript_ScottWatchStudents
```
msgbox RustboroCity_PokemonSchool_Text_StudentTalentLevelUnknown, MSGBOX_DEFAULT
release
end
```

## Texts (19)
### RustboroCity_PokemonSchool_Text_BlackboardListsStatusChanges
```
The blackboard lists status changes\nthat may affect POKéMON in battle.$
```
### RustboroCity_PokemonSchool_Text_ReadWhichTopic
```
Which topic do you want to read?$
```
### RustboroCity_PokemonSchool_Text_ExplainPoison
```
If a POKéMON is poisoned, it will\nsteadily lose HP.\pThe effects of poison remain after\na battle.\pA poisoned POKéMON's HP will drop\nwhile it is traveling.\pHeal a poisoning using an ANTIDOTE.$
```
### RustboroCity_PokemonSchool_Text_ExplainParalysis
```
If a POKéMON becomes paralyzed,\nits SPEED drops.\pIt may also not be able to move while\nit is in battle.\pParalysis remains after battle.\nCure it using a PARLYZ HEAL.$
```
### RustboroCity_PokemonSchool_Text_ExplainSleep
```
If a POKéMON falls asleep, it will be\nunable to attack.\pA POKéMON may wake up on its own,\nbut if a battle ends while it is\lsleeping, it will stay asleep.\pWake it up using an AWAKENING.$
```
### RustboroCity_PokemonSchool_Text_ExplainBurn
```
A burn reduces ATTACK power, and it\nsteadily reduces the victim's HP.\pA burn lingers after battle.\nCure a burn using a BURN HEAL.$
```
### RustboroCity_PokemonSchool_Text_ExplainFreeze
```
If a POKéMON is frozen, it becomes\ncompletely helpless.\pIt will remain frozen after battle.\nThaw it out using an ICE HEAL.$
```
### RustboroCity_PokemonSchool_Text_StudentsWhoDontStudyGetQuickClaw
```
Students who don't study get a little\ntaste of my QUICK CLAW.\pWhether or not you are a good student \nwill be evident from the way you use\lthis item.$
```
### RustboroCity_PokemonSchool_Text_ExplainQuickClaw
```
A POKéMON holding the QUICK CLAW will\noccasionally speed up and get to move\lbefore its opponent.\pThere are many other items that are\nmeant to be held by POKéMON.\pJust those alone will give you many\ntopics to study!$
```
### RustboroCity_PokemonSchool_Text_TradingRightNow
```
I'm trading POKéMON with my friend\nright now.$
```
### RustboroCity_PokemonSchool_Text_AlwaysWantedSeedot
```
I always wanted a SEEDOT, and\nI'm finally getting one!$
```
### RustboroCity_PokemonSchool_Text_PokemontCantUseManMadeItems
```
POKéMON can hold items, but they\ndon't know what to do with man-made\litems like POTION and ANTIDOTE.$
```
### RustboroCity_PokemonSchool_Text_ConfusedPokemonAttacksItself
```
You know how some POKéMON moves can\nconfuse a POKéMON?\pA confused POKéMON will sometimes\nattack itself without meaning to.\pBut once it leaves battle, it will\nreturn to normal.$
```
### RustboroCity_PokemonSchool_Text_PokemonHealItselfWithBerry
```
A POKéMON holding a BERRY will heal\nitself…\pThere are many kinds of items that\nPOKéMON can hold…\pBoy, it sure is hard taking notes\ndown…$
```
### RustboroCity_PokemonSchool_Text_StudentsNotes
```
It's this student's notebook…\pPOKéMON are to be caught using\nPOKé BALLS.\pUp to six POKéMON can accompany\na TRAINER.\pA TRAINER is someone who catches\nPOKéMON, raises them, and battles\lwith them.\pA TRAINER's mission is to defeat\nthe strong TRAINERS who await\lchallengers in POKéMON GYMS.$
```
### RustboroCity_PokemonSchool_Text_ScottMetAlreadyCut
```
Hello? Didn't we meet before?\nI think back in PETALBURG CITY.\pLet me introduce myself.\nMy name's SCOTT.\pI've been traveling everywhere in\nsearch of outstanding TRAINERS.\pMore specifically, I'm looking for\nPOKéMON battle experts.\pSo, what brings you to this SCHOOL?\nAre you a TRAINER, too?\pThe first thing you should do is to\nhave a POKéMON learn the move CUT.\pIf I remember correctly, someone in\nthis town has CUT.$
```
### RustboroCity_PokemonSchool_Text_StudentTalentLevelUnknown
```
SCOTT: Hmm…\pThe talent levels of the students here\nare unknown. The potential's there.$
```
### RustboroCity_PokemonSchool_Text_ScottStoneBadge
```
SCOTT: Oh, what's that?\pIt's a STONE BADGE, isn't it?\nThat's pretty impressive, I'd say.\pBut, you know, I would've loved to see\nyou in battle.\pIt's hard to tell what you're like as\na TRAINER from a LEAGUE BADGE.$
```
### RustboroCity_PokemonSchool_Text_ScottMetAlreadyStoneBadge
```
Hello? Didn't we meet before?\nI think back in PETALBURG CITY.\pLet me introduce myself.\nMy name's SCOTT.\pI've been traveling everywhere in\nsearch of outstanding TRAINERS.\pMore specifically, I'm looking for\nPOKéMON battle experts.\pOh, what's that?\nIt's a STONE BADGE, isn't it?\pThat's pretty impressive, I'd say, for\na starting TRAINER like yourself.\pBut, you know, I would've loved to see\nyou in battle.\pIt's hard to tell what you're like as\na TRAINER from a LEAGUE BADGE.$
```

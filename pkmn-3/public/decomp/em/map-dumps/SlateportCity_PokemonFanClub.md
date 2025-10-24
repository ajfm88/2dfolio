# SlateportCity_PokemonFanClub

## Metadata
- **id**: `MAP_SLATEPORT_CITY_POKEMON_FAN_CLUB`
- **layout**: `LAYOUT_SLATEPORT_CITY_POKEMON_FAN_CLUB`
- **music**: `MUS_SLATEPORT`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (9 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_1` | 11,4 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_PokemonFanClub_EventScript_Man` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 1,5 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `SlateportCity_PokemonFanClub_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_REPORTER_F` | 11,5 | `MOVEMENT_TYPE_FACE_UP` | `SlateportCity_PokemonFanClub_EventScript_Reporter` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 6,2 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_PokemonFanClub_EventScript_SootheBellWoman` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 6,5 | `MOVEMENT_TYPE_FACE_DOWN` | `SlateportCity_PokemonFanClub_EventScript_Chairman` | `0` |
| `` | `OBJ_EVENT_GFX_ZIGZAGOON_2` | 3,9 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_PokemonFanClub_EventScript_Zigzagoon` | `0` |
| `` | `OBJ_EVENT_GFX_SKITTY` | 8,3 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_PokemonFanClub_EventScript_Skitty` | `0` |
| `` | `OBJ_EVENT_GFX_AZUMARILL` | 10,8 | `MOVEMENT_TYPE_LOOK_AROUND` | `SlateportCity_PokemonFanClub_EventScript_Azumarill` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_4` | 11,8 | `MOVEMENT_TYPE_FACE_LEFT` | `SlateportCity_PokemonFanClub_EventScript_SwaggerTutor` | `0` |

## Warps (2)
- #0 (6,10) → `MAP_SLATEPORT_CITY` warp #4
- #1 (7,10) → `MAP_SLATEPORT_CITY` warp #4

## Referenced flags (8)
- `FLAG_ENTERED_CONTEST`
- `FLAG_MET_SLATEPORT_FANCLUB_CHAIRMAN`
- `FLAG_RECEIVED_BLUE_SCARF`
- `FLAG_RECEIVED_GREEN_SCARF`
- `FLAG_RECEIVED_PINK_SCARF`
- `FLAG_RECEIVED_RED_SCARF`
- `FLAG_RECEIVED_SOOTHE_BELL`
- `FLAG_RECEIVED_YELLOW_SCARF`

## Referenced variables (6)
- `VAR_1`
- `VAR_LAST_TALKED`
- `VAR_RESULT`
- `VAR_SLATEPORT_FAN_CLUB_STATE`
- `VAR_TEMP_1`
- `VAR_TEMP_2`

## Scripts (35)
### SlateportCity_PokemonFanClub_EventScript_Chairman
```
lock
faceplayer
goto_if_unset FLAG_ENTERED_CONTEST, SlateportCity_PokemonFanClub_EventScript_ChairmanNotEnteredContest
call_if_unset FLAG_MET_SLATEPORT_FANCLUB_CHAIRMAN, SlateportCity_PokemonFanClub_EventScript_MeetChairman
switch VAR_SLATEPORT_FAN_CLUB_STATE
case 0, SlateportCity_PokemonFanClub_EventScript_ChairmanFirstAssessment
case 1, SlateportCity_PokemonFanClub_EventScript_ChairmanTryAssessPokemon
case 2, SlateportCity_PokemonFanClub_EventScript_NoMoreScarves
release
end
```
### SlateportCity_PokemonFanClub_EventScript_ChairmanFirstAssessment
```
setvar VAR_SLATEPORT_FAN_CLUB_STATE, 1
msgbox SlateportCity_PokemonFanClub_Text_AllowMeToExamineYourPokemon, MSGBOX_DEFAULT
goto SlateportCity_PokemonFanClub_EventScript_ChairmanAssessLeadMon
end
```
### SlateportCity_PokemonFanClub_EventScript_ChairmanTryAssessPokemon
```
setvar VAR_TEMP_2, 0
call_if_set FLAG_RECEIVED_YELLOW_SCARF, SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
call_if_set FLAG_RECEIVED_GREEN_SCARF, SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
call_if_set FLAG_RECEIVED_PINK_SCARF, SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
call_if_set FLAG_RECEIVED_BLUE_SCARF, SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
call_if_set FLAG_RECEIVED_RED_SCARF, SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
call_if_eq VAR_TEMP_2, CONTEST_CATEGORIES_COUNT, SlateportCity_PokemonFanClub_EventScript_ReceivedAllScarves
goto_if_eq VAR_SLATEPORT_FAN_CLUB_STATE, 2, SlateportCity_PokemonFanClub_EventScript_NoMoreScarves
msgbox SlateportCity_PokemonFanClub_Text_HowIsYourPokemonGrowing, MSGBOX_DEFAULT
goto SlateportCity_PokemonFanClub_EventScript_ChairmanAssessLeadMon
end
```
### SlateportCity_PokemonFanClub_EventScript_NoMoreScarves
```
msgbox SlateportCity_PokemonFanClub_Text_NothingElseToGiveYou, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_ChairmanAssessLeadMon
```
msgbox SlateportCity_PokemonFanClub_Text_HmHmISee, MSGBOX_DEFAULT
setvar VAR_TEMP_1, 0
call_if_unset FLAG_RECEIVED_YELLOW_SCARF, SlateportCity_PokemonFanClub_EventScript_CheckMonTough
call_if_unset FLAG_RECEIVED_GREEN_SCARF, SlateportCity_PokemonFanClub_EventScript_CheckMonSmart
call_if_unset FLAG_RECEIVED_PINK_SCARF, SlateportCity_PokemonFanClub_EventScript_CheckMonCute
call_if_unset FLAG_RECEIVED_BLUE_SCARF, SlateportCity_PokemonFanClub_EventScript_CheckMonBeauty
call_if_unset FLAG_RECEIVED_RED_SCARF, SlateportCity_PokemonFanClub_EventScript_CheckMonCool
bufferleadmonspeciesname STR_VAR_1
switch VAR_TEMP_1
case 0, SlateportCity_PokemonFanClub_EventScript_NoHighConditions
case 1, SlateportCity_PokemonFanClub_EventScript_GiveRedScarf
case 2, SlateportCity_PokemonFanClub_EventScript_GiveBlueScarf
case 3, SlateportCity_PokemonFanClub_EventScript_GivePinkScarf
case 4, SlateportCity_PokemonFanClub_EventScript_GiveGreenScarf
case 5, SlateportCity_PokemonFanClub_EventScript_GiveYellowScarf
release
end
```
### SlateportCity_PokemonFanClub_EventScript_ReceivedAllScarves
```
setvar VAR_SLATEPORT_FAN_CLUB_STATE, 2
return
```
### SlateportCity_PokemonFanClub_EventScript_CountReceivedScarf
```
addvar VAR_TEMP_2, 1
return
```
### SlateportCity_PokemonFanClub_EventScript_NoHighConditions
```
msgbox SlateportCity_PokemonFanClub_Text_GiveMonMorePokeblocks, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GiveRedScarf
```
checkitemspace ITEM_RED_SCARF
goto_if_eq VAR_RESULT, FALSE, SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
msgbox SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_RED_SCARF
giveitem ITEM_RED_SCARF
msgbox SlateportCity_PokemonFanClub_Text_ExplainRedScarf, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GiveBlueScarf
```
checkitemspace ITEM_BLUE_SCARF
goto_if_eq VAR_RESULT, FALSE, SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
msgbox SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_BLUE_SCARF
giveitem ITEM_BLUE_SCARF
msgbox SlateportCity_PokemonFanClub_Text_ExplainBlueScarf, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GivePinkScarf
```
checkitemspace ITEM_PINK_SCARF
goto_if_eq VAR_RESULT, FALSE, SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
msgbox SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_PINK_SCARF
giveitem ITEM_PINK_SCARF
msgbox SlateportCity_PokemonFanClub_Text_ExplainPinkScarf, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GiveGreenScarf
```
checkitemspace ITEM_GREEN_SCARF
goto_if_eq VAR_RESULT, FALSE, SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
msgbox SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_GREEN_SCARF
giveitem ITEM_GREEN_SCARF
msgbox SlateportCity_PokemonFanClub_Text_ExplainGreenScarf, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GiveYellowScarf
```
checkitemspace ITEM_YELLOW_SCARF
goto_if_eq VAR_RESULT, FALSE, SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
msgbox SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_YELLOW_SCARF
giveitem ITEM_YELLOW_SCARF
msgbox SlateportCity_PokemonFanClub_Text_ExplainYellowScarf, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_NoRoomForScarf
```
msgbox SlateportCity_PokemonFanClub_Text_NoSpaceForReward, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_CheckMonCool
```
specialvar VAR_RESULT, CheckLeadMonCool
call_if_eq VAR_RESULT, TRUE, SlateportCity_PokemonFanClub_EventScript_SetMonCool
return
```
### SlateportCity_PokemonFanClub_EventScript_SetMonCool
```
setvar VAR_TEMP_1, 1
return
```
### SlateportCity_PokemonFanClub_EventScript_CheckMonBeauty
```
specialvar VAR_RESULT, CheckLeadMonBeauty
call_if_eq VAR_RESULT, TRUE, SlateportCity_PokemonFanClub_EventScript_SetMonBeauty
return
```
### SlateportCity_PokemonFanClub_EventScript_SetMonBeauty
```
setvar VAR_TEMP_1, 2
return
```
### SlateportCity_PokemonFanClub_EventScript_CheckMonCute
```
specialvar VAR_RESULT, CheckLeadMonCute
call_if_eq VAR_RESULT, TRUE, SlateportCity_PokemonFanClub_EventScript_SetMonCute
return
```
### SlateportCity_PokemonFanClub_EventScript_SetMonCute
```
setvar VAR_TEMP_1, 3
return
```
### SlateportCity_PokemonFanClub_EventScript_CheckMonSmart
```
specialvar VAR_RESULT, CheckLeadMonSmart
call_if_eq VAR_RESULT, TRUE, SlateportCity_PokemonFanClub_EventScript_SetMonSmart
return
```
### SlateportCity_PokemonFanClub_EventScript_SetMonSmart
```
setvar VAR_TEMP_1, 4
return
```
### SlateportCity_PokemonFanClub_EventScript_CheckMonTough
```
specialvar VAR_RESULT, CheckLeadMonTough
call_if_eq VAR_RESULT, TRUE, SlateportCity_PokemonFanClub_EventScript_SetMonTough
return
```
### SlateportCity_PokemonFanClub_EventScript_SetMonTough
```
setvar VAR_TEMP_1, 5
return
```
### SlateportCity_PokemonFanClub_EventScript_ChairmanNotEnteredContest
```
goto_if_set FLAG_MET_SLATEPORT_FANCLUB_CHAIRMAN, SlateportCity_PokemonFanClub_EventScript_ChairmanEnterContest
msgbox SlateportCity_PokemonFanClub_Text_MeetChairman, MSGBOX_DEFAULT
setflag FLAG_MET_SLATEPORT_FANCLUB_CHAIRMAN
release
end
```
### SlateportCity_PokemonFanClub_EventScript_ChairmanEnterContest
```
msgbox SlateportCity_PokemonFanClub_Text_LikeToSeeEnteredContestPokemon, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_MeetChairman
```
msgbox SlateportCity_PokemonFanClub_Text_MeetChairman, MSGBOX_DEFAULT
setflag FLAG_MET_SLATEPORT_FANCLUB_CHAIRMAN
return
```
### SlateportCity_PokemonFanClub_EventScript_SootheBellWoman
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_SOOTHE_BELL, SlateportCity_PokemonFanClub_EventScript_ReceivedSootheBell
msgbox SlateportCity_PokemonFanClub_Text_ShowMePokemonThatLoveYou, MSGBOX_DEFAULT
specialvar VAR_RESULT, GetLeadMonFriendshipScore
goto_if_ge VAR_RESULT, FRIENDSHIP_150_TO_199, SlateportCity_PokemonFanClub_EventScript_GiveSootheBell
release
end
```
### SlateportCity_PokemonFanClub_EventScript_GiveSootheBell
```
playse SE_PIN
applymovement VAR_LAST_TALKED, Common_Movement_ExclamationMark
waitmovement 0
applymovement VAR_LAST_TALKED, Common_Movement_Delay48
waitmovement 0
msgbox SlateportCity_PokemonFanClub_Text_PokemonAdoresYou, MSGBOX_DEFAULT
giveitem ITEM_SOOTHE_BELL
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_SOOTHE_BELL
release
end
```
### SlateportCity_PokemonFanClub_EventScript_ReceivedSootheBell
```
msgbox SlateportCity_PokemonFanClub_Text_TreatPokemonWithLove, MSGBOX_DEFAULT
release
end
```
### SlateportCity_PokemonFanClub_EventScript_Man
```
msgbox SlateportCity_PokemonFanClub_Text_PokemonDontLikeFainting, MSGBOX_NPC
end
```
### SlateportCity_PokemonFanClub_EventScript_Twin
```
msgbox SlateportCity_PokemonFanClub_Text_MonEnjoyedProtein, MSGBOX_NPC
end
```
### SlateportCity_PokemonFanClub_EventScript_Skitty
```
lock
faceplayer
waitse
playmoncry SPECIES_SKITTY, CRY_MODE_NORMAL
msgbox SlateportCity_PokemonFanClub_Text_Skitty, MSGBOX_DEFAULT
waitmoncry
release
end
```
### SlateportCity_PokemonFanClub_EventScript_Zigzagoon
```
lock
faceplayer
waitse
playmoncry SPECIES_ZIGZAGOON, CRY_MODE_NORMAL
msgbox SlateportCity_PokemonFanClub_Text_Zigzagoon, MSGBOX_DEFAULT
waitmoncry
release
end
```
### SlateportCity_PokemonFanClub_EventScript_Azumarill
```
lock
faceplayer
waitse
playmoncry SPECIES_AZUMARILL, CRY_MODE_NORMAL
msgbox SlateportCity_PokemonFanClub_Text_Azumarill, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (22)
### SlateportCity_PokemonFanClub_Text_MeetChairman
```
Er-hem! I am the CHAIRMAN of the\nPOKéMON FAN CLUB!\pBeing the CHAIRMAN, I am naturally\nthe most important!\pNo one can best me when it comes\nto raising POKéMON. No one!\pWell, let me tell you about\nPOKéMON CONTESTS.\pThey're events where one can show off\nPOKéMON for the world to see!\pHowever, they're held in far-off towns,\nso I cannot participate often enough.\pThat is why we gather here to show\noff our POKéMON, and have others\lshow us theirs.$
```
### SlateportCity_PokemonFanClub_Text_LikeToSeeEnteredContestPokemon
```
The POKéMON of a TRAINER who has\nentered a POKéMON CONTEST…\lThat, I would like to see.$
```
### SlateportCity_PokemonFanClub_Text_AllowMeToExamineYourPokemon
```
Er-hem! I see you've participated in\na POKéMON CONTEST!\pPlease! Allow me to examine how you\nhave raised your POKéMON.\pIt delights me no end to see POKéMON\nraised by other TRAINERS.\pThe happy expressions of POKéMON\nraised with proper care…\pThe kindly eyes of the TRAINER that\nnurtured and raised the POKéMON…\pThe very thought fills my heart to\noverwhelming with joy.\pOh! I do beg your pardon!\nForgive me for prattling on so!\pPlease! Allow me to examine how much\nyour POKéMON has grown!$
```
### SlateportCity_PokemonFanClub_Text_HowIsYourPokemonGrowing
```
How is your POKéMON growing?\nAllow me to examine it.$
```
### SlateportCity_PokemonFanClub_Text_HmHmISee
```
Hm, hm…\nI see…$
```
### SlateportCity_PokemonFanClub_Text_GiveMonMorePokeblocks
```
Hmmm… It's not bad, but it's not\ngood, either…\pYou, the TRAINER, must put more\neffort into raising this POKéMON!\pFor instance, may I suggest that\nyou give it more {POKEBLOCK}S?$
```
### SlateportCity_PokemonFanClub_Text_NoSpaceForReward
```
Oh, my…\pYour POKéMON is growing quite well,\nso you deserve a reward.\pUnfortunately, you have no space for\nthis in your BAG.$
```
### SlateportCity_PokemonFanClub_Text_MonMostImpressiveGiveItThis
```
Your {STR_VAR_1}, it is growing in\na most impressive manner!\lIt is one fine specimen!\pBut! If you were to give it this,\nit would grow even better! Indeed!$
```
### SlateportCity_PokemonFanClub_Text_ExplainRedScarf
```
Let a POKéMON hold that RED SCARF.\pEveryone will recognize the coolness\nof that POKéMON!$
```
### SlateportCity_PokemonFanClub_Text_ExplainBlueScarf
```
Let a POKéMON hold that BLUE SCARF.\pIts beauty will be accentuated much\nmore than now!$
```
### SlateportCity_PokemonFanClub_Text_ExplainPinkScarf
```
Let a POKéMON hold that PINK SCARF.\pIt will draw out the cuteness of\nthe POKéMON some more!$
```
### SlateportCity_PokemonFanClub_Text_ExplainGreenScarf
```
Let a POKéMON hold that GREEN SCARF.\pThat will enhance the\nsmartness of POKéMON!$
```
### SlateportCity_PokemonFanClub_Text_ExplainYellowScarf
```
Let a POKéMON hold that YELLOW SCARF.\pIt will bolster your POKéMON's\ntoughness so much more!$
```
### SlateportCity_PokemonFanClub_Text_NothingElseToGiveYou
```
I'm sorry, but I've nothing else to\ngive you! None at all!\pAfter all, you're blessed with the gift\nof raising POKéMON without resorting\lto any items!$
```
### SlateportCity_PokemonFanClub_Text_ShowMePokemonThatLoveYou
```
I love seeing POKéMON that love\ntheir TRAINERS.\pPOKéMON are very sensitive to\nthe feelings of their TRAINERS.\pIf you treat your POKéMON with love\nand care, they'll love you back.\pWhen your POKéMON grow to love you,\nplease come show me.$
```
### SlateportCity_PokemonFanClub_Text_PokemonAdoresYou
```
Your POKéMON really adores you.\pFor you, a most compassionate\nTRAINER, a gift from the FAN CLUB!$
```
### SlateportCity_PokemonFanClub_Text_TreatPokemonWithLove
```
POKéMON are very sensitive to\nthe feelings of their TRAINERS.\pIf you treat your POKéMON with love\nand care, they'll love you back.$
```
### SlateportCity_PokemonFanClub_Text_PokemonDontLikeFainting
```
If you keep letting a POKéMON faint\nin battle, it'll come to resent it.\pSoon, it will become less trusting\nof the TRAINER.\pIn other words, it certainly won't\nlike you very much.$
```
### SlateportCity_PokemonFanClub_Text_MonEnjoyedProtein
```
Do POKéMON enjoy having items used\non them?\pMine acted really happy when I gave\nit some PROTEIN.$
```
### SlateportCity_PokemonFanClub_Text_Skitty
```
SKITTY: Fffnyaaaah…$
```
### SlateportCity_PokemonFanClub_Text_Zigzagoon
```
ZIGZAGOON: Kyuuu…$
```
### SlateportCity_PokemonFanClub_Text_Azumarill
```
AZUMARILL: Marimari?$
```

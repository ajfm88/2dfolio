# PacifidlogTown_House2

## Metadata
- **id**: `MAP_PACIFIDLOG_TOWN_HOUSE2`
- **layout**: `LAYOUT_PACIFIDLOG_TOWN_HOUSE2`
- **music**: `MUS_LILYCOVE`
- **region_map_section**: `MAPSEC_PACIFIDLOG_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 3,5 | `MOVEMENT_TYPE_FACE_DOWN` | `PacifidlogTown_House2_EventScript_FanClubYoungerBrother` | `0` |
| `` | `OBJ_EVENT_GFX_AZURILL` | 8,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `PacifidlogTown_House2_EventScript_HappyAzurill` | `0` |
| `` | `OBJ_EVENT_GFX_AZURILL` | 1,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `PacifidlogTown_House2_EventScript_UnhappyAzurill` | `0` |

## Warps (2)
- #0 (4,8) → `MAP_PACIFIDLOG_TOWN` warp #2
- #1 (5,8) → `MAP_PACIFIDLOG_TOWN` warp #2

## Referenced flags (2)
- `FLAG_MET_FANCLUB_YOUNGER_BROTHER`
- `FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK`

## Referenced variables (2)
- `VAR_1`
- `VAR_RESULT`

## Scripts (11)
### PacifidlogTown_House2_EventScript_FanClubYoungerBrother
```
lock
faceplayer
dotimebasedevents
call PacifidlogTown_House2_EventScript_UpdateFanClubTMFlag
goto_if_set FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK, PacifidlogTown_House2_EventScript_ComeBackInXDays
call_if_set FLAG_MET_FANCLUB_YOUNGER_BROTHER, PacifidlogTown_House2_EventScript_MonAssessment
call_if_unset FLAG_MET_FANCLUB_YOUNGER_BROTHER, PacifidlogTown_House2_EventScript_FirstMonAssessment
setflag FLAG_MET_FANCLUB_YOUNGER_BROTHER
specialvar VAR_RESULT, GetLeadMonFriendshipScore
goto_if_ge VAR_RESULT, FRIENDSHIP_150_TO_199, PacifidlogTown_House2_EventScript_GiveReturn
specialvar VAR_RESULT, GetLeadMonFriendshipScore
goto_if_ge VAR_RESULT, FRIENDSHIP_50_TO_99, PacifidlogTown_House2_EventScript_PutInEffort
goto PacifidlogTown_House2_EventScript_GiveFrustration
end
```
### PacifidlogTown_House2_EventScript_UpdateFanClubTMFlag
```
goto_if_unset FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK, Common_EventScript_NopReturn
specialvar VAR_RESULT, GetDaysUntilPacifidlogTMAvailable
call_if_eq VAR_RESULT, 0, PacifidlogTown_House2_EventScript_ClearReceivedFanClubTM
return
```
### PacifidlogTown_House2_EventScript_MonAssessment
```
msgbox PacifidlogTown_House2_Text_AhYourPokemon, MSGBOX_DEFAULT
return
```
### PacifidlogTown_House2_EventScript_FirstMonAssessment
```
msgbox PacifidlogTown_House2_Text_ChairmansYoungerBrotherOnVacation, MSGBOX_DEFAULT
msgbox PacifidlogTown_House2_Text_AhYourPokemon, MSGBOX_DEFAULT
return
```
### PacifidlogTown_House2_EventScript_ClearReceivedFanClubTM
```
clearflag FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK
return
```
### PacifidlogTown_House2_EventScript_GiveReturn
```
msgbox PacifidlogTown_House2_Text_AdoringPokemonTakeThis, MSGBOX_DEFAULT
giveitem ITEM_TM_RETURN
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK
special SetPacifidlogTMReceivedDay
msgbox PacifidlogTown_House2_Text_ExplainReturnFrustration, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House2_EventScript_PutInEffort
```
msgbox PacifidlogTown_House2_Text_PutInSomeMoreEffort, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House2_EventScript_GiveFrustration
```
msgbox PacifidlogTown_House2_Text_ViciousPokemonTakeThis, MSGBOX_DEFAULT
giveitem ITEM_TM_FRUSTRATION
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_FANCLUB_TM_THIS_WEEK
special SetPacifidlogTMReceivedDay
msgbox PacifidlogTown_House2_Text_ExplainReturnFrustration, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House2_EventScript_ComeBackInXDays
```
specialvar VAR_RESULT, GetDaysUntilPacifidlogTMAvailable
buffernumberstring STR_VAR_1, VAR_RESULT
msgbox PacifidlogTown_House2_Text_GetGoodTMInXDays, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House2_EventScript_HappyAzurill
```
lock
faceplayer
waitse
playmoncry SPECIES_AZURILL, CRY_MODE_NORMAL
msgbox PacifidlogTown_House2_Text_Rurii, MSGBOX_DEFAULT
waitmoncry
msgbox PacifidlogTown_House2_Text_VeryFriendlyWithTrainer, MSGBOX_DEFAULT
release
end
```
### PacifidlogTown_House2_EventScript_UnhappyAzurill
```
lock
faceplayer
waitse
playmoncry SPECIES_AZURILL, CRY_MODE_ENCOUNTER
msgbox PacifidlogTown_House2_Text_Rururi, MSGBOX_DEFAULT
waitmoncry
msgbox PacifidlogTown_House2_Text_DoesntLikeTrainerVeryMuch, MSGBOX_DEFAULT
release
end
```

## Texts (11)
### PacifidlogTown_House2_Text_ChairmansYoungerBrotherOnVacation
```
Er-hem!\pI am the POKéMON FAN CLUB's most\nimportant person, the CHAIRMAN's\lyounger brother.\pI'm here enjoying my vacation with\nPOKéMON, yes, indeed.$
```
### PacifidlogTown_House2_Text_AhYourPokemon
```
Ah!\nYour POKéMON…$
```
### PacifidlogTown_House2_Text_AdoringPokemonTakeThis
```
It clearly likes you very much.\pA POKéMON that adoring and adorable\ndeserves a TM like this, no?$
```
### PacifidlogTown_House2_Text_PutInSomeMoreEffort
```
Hmm…\nIt's not bad, but it's also not good.\pYou, as the TRAINER, need to put in\nsome more effort.$
```
### PacifidlogTown_House2_Text_ViciousPokemonTakeThis
```
It has a vicious look to it.\pA frightening POKéMON like that\ndeserves a TM like this.$
```
### PacifidlogTown_House2_Text_ExplainReturnFrustration
```
If a POKéMON likes you a lot, RETURN's\npower is enhanced.\pIf it doesn't like you, FRUSTRATION's\npower goes up.$
```
### PacifidlogTown_House2_Text_GetGoodTMInXDays
```
Oh, yes. In about {STR_VAR_1} or so days,\nI should be getting a good TM or two.\pYou should come see me then.\nI'll give you a TM that's suitable for\lyour POKéMON.$
```
### PacifidlogTown_House2_Text_Rurii
```
AZURILL: Rurii.$
```
### PacifidlogTown_House2_Text_VeryFriendlyWithTrainer
```
It appears to be very friendly with the\nTRAINER.$
```
### PacifidlogTown_House2_Text_Rururi
```
AZURILL: Rururi!$
```
### PacifidlogTown_House2_Text_DoesntLikeTrainerVeryMuch
```
It doesn't appear to like the TRAINER\nvery much.$
```

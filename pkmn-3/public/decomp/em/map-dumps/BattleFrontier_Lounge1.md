# BattleFrontier_Lounge1

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE1`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE2`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 0,6 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge1_EventScript_Breeder` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_3` | 7,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge1_EventScript_Boy1` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_2` | 5,4 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge1_EventScript_Boy2` | `0` |

## Warps (1)
- #0 (4,9) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #5

## Referenced flags (1)
- `FLAG_MET_BATTLE_FRONTIER_BREEDER`

## Referenced variables (5)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_0x8007`
- `VAR_RESULT`

## Scripts (26)
### BattleFrontier_Lounge1_EventScript_Breeder
```
lock
faceplayer
call_if_unset FLAG_MET_BATTLE_FRONTIER_BREEDER, BattleFrontier_Lounge1_EventScript_BreederIntro
call_if_set FLAG_MET_BATTLE_FRONTIER_BREEDER, BattleFrontier_Lounge1_EventScript_AlreadyMetBreeder
setflag FLAG_MET_BATTLE_FRONTIER_BREEDER
goto BattleFrontier_Lounge1_EventScript_ChooseMonToShowBreeder
end
```
### BattleFrontier_Lounge1_EventScript_ChooseMonToShowBreeder
```
special ChoosePartyMon
goto_if_ne VAR_0x8004, PARTY_NOTHING_CHOSEN, BattleFrontier_Lounge1_EventScript_ShowMonToBreeder
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, BattleFrontier_Lounge1_EventScript_CancelMonSelect
end
```
### BattleFrontier_Lounge1_EventScript_BreederIntro
```
msgbox BattleFrontier_Lounge1_Text_PokemonBreederIntro, MSGBOX_DEFAULT
return
```
### BattleFrontier_Lounge1_EventScript_AlreadyMetBreeder
```
msgbox BattleFrontier_Lounge1_Text_LetsLookAtYourPokemon, MSGBOX_DEFAULT
return
```
### BattleFrontier_Lounge1_EventScript_ShowMonToBreeder
```
specialvar VAR_RESULT, ScriptGetPartyMonSpecies
goto_if_eq VAR_RESULT, SPECIES_EGG, BattleFrontier_Lounge1_EventScript_ShowEggToBreeder
special BufferVarsForIVRater
goto_if_le VAR_0x8005, 90, BattleFrontier_Lounge1_EventScript_AverageTotalIVs       @ Average of 15
goto_if_le VAR_0x8005, 120, BattleFrontier_Lounge1_EventScript_AboveAverageTotalIVs @ Average of 20
goto_if_le VAR_0x8005, 150, BattleFrontier_Lounge1_EventScript_HighTotalIVs         @ Average of 25
goto_if_ge VAR_0x8005, 151, BattleFrontier_Lounge1_EventScript_VeryHighTotalIVs     @ Average of > 25
end
```
### BattleFrontier_Lounge1_EventScript_ShowEggToBreeder
```
msgbox BattleFrontier_Lounge1_Text_EvenICantTell, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_ChooseMonToShowBreeder
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVStat
```
goto_if_eq VAR_0x8006, STAT_HP, BattleFrontier_Lounge1_EventScript_HighestIVHP
goto_if_eq VAR_0x8006, STAT_ATK, BattleFrontier_Lounge1_EventScript_HighestIVAtk
goto_if_eq VAR_0x8006, STAT_DEF, BattleFrontier_Lounge1_EventScript_HighestIVDef
goto_if_eq VAR_0x8006, STAT_SPEED, BattleFrontier_Lounge1_EventScript_HighestIVSpeed
goto_if_eq VAR_0x8006, STAT_SPATK, BattleFrontier_Lounge1_EventScript_HighestIVSpAtk
goto_if_eq VAR_0x8006, STAT_SPDEF, BattleFrontier_Lounge1_EventScript_HighestIVSpDef
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVValue
```
goto_if_le VAR_0x8007, 15, BattleFrontier_Lounge1_EventScript_HighestIVLow
goto_if_le VAR_0x8007, 25, BattleFrontier_Lounge1_EventScript_HighestIVMid
goto_if_le VAR_0x8007, 30, BattleFrontier_Lounge1_EventScript_HighestIVHigh
goto_if_ge VAR_0x8007, 31, BattleFrontier_Lounge1_EventScript_HighestIVMax
end
```
### BattleFrontier_Lounge1_EventScript_EndBreederComments
```
release
end
```
### BattleFrontier_Lounge1_EventScript_AverageTotalIVs
```
msgbox BattleFrontier_Lounge1_Text_AverageAbility, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVStat
end
```
### BattleFrontier_Lounge1_EventScript_AboveAverageTotalIVs
```
msgbox BattleFrontier_Lounge1_Text_BetterThanAverageAbility, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVStat
end
```
### BattleFrontier_Lounge1_EventScript_HighTotalIVs
```
msgbox BattleFrontier_Lounge1_Text_ImpressiveAbility, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVStat
end
```
### BattleFrontier_Lounge1_EventScript_VeryHighTotalIVs
```
msgbox BattleFrontier_Lounge1_Text_OutstandingAbility, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVStat
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVHP
```
msgbox BattleFrontier_Lounge1_Text_BestAspectHP, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVAtk
```
msgbox BattleFrontier_Lounge1_Text_BestAspectAtk, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVDef
```
msgbox BattleFrontier_Lounge1_Text_BestAspectDef, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVSpeed
```
msgbox BattleFrontier_Lounge1_Text_BestAspectSpeed, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVSpAtk
```
msgbox BattleFrontier_Lounge1_Text_BestAspectSpAtk, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVSpDef
```
msgbox BattleFrontier_Lounge1_Text_BestAspectSpDef, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_HighestIVValue
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVLow
```
msgbox BattleFrontier_Lounge1_Text_StatRelativelyGood, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_EndBreederComments
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVMid
```
msgbox BattleFrontier_Lounge1_Text_StatImpressive, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_EndBreederComments
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVHigh
```
msgbox BattleFrontier_Lounge1_Text_StatOutstanding, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_EndBreederComments
end
```
### BattleFrontier_Lounge1_EventScript_HighestIVMax
```
msgbox BattleFrontier_Lounge1_Text_StatFlawless, MSGBOX_DEFAULT
goto BattleFrontier_Lounge1_EventScript_EndBreederComments
end
```
### BattleFrontier_Lounge1_EventScript_CancelMonSelect
```
msgbox BattleFrontier_Lounge1_Text_NoTimeForMyAdvice, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge1_EventScript_Boy1
```
msgbox BattleFrontier_Lounge1_Text_SaidMyMonIsOutstanding, MSGBOX_NPC
end
```
### BattleFrontier_Lounge1_EventScript_Boy2
```
msgbox BattleFrontier_Lounge1_Text_DidntDoAnythingSpecialRaisingIt, MSGBOX_NPC
end
```

## Texts (21)
### BattleFrontier_Lounge1_Text_PokemonBreederIntro
```
For 70 years I have raised POKéMON!\nI am the man they revere as\lthe legendary top POKéMON BREEDER!\pIf you ever become as seasoned as me,\nyou'll see the abilities of POKéMON\lat a glance.\pYou're a TRAINER. Doesn't it interest\nyou to know your own POKéMON's\labilities?\pHere!\nLet's have a look at your POKéMON!$
```
### BattleFrontier_Lounge1_Text_AverageAbility
```
…Hmm…\pThis one, overall, I would describe\nas being of average ability.$
```
### BattleFrontier_Lounge1_Text_BetterThanAverageAbility
```
…Hmm…\pThis one, overall, I would describe as\nhaving better-than-average ability.$
```
### BattleFrontier_Lounge1_Text_ImpressiveAbility
```
…Hmm…\pThis one, overall, I would say is\nquite impressive in ability!$
```
### BattleFrontier_Lounge1_Text_OutstandingAbility
```
…Hmm…\pThis one, overall, I would say is\nwonderfully outstanding in ability!$
```
### BattleFrontier_Lounge1_Text_BestAspectHP
```
Incidentally, the best aspect of it,\nI would say, is its HP…$
```
### BattleFrontier_Lounge1_Text_BestAspectAtk
```
Incidentally, the best aspect of it,\nI would say, is its ATTACK…$
```
### BattleFrontier_Lounge1_Text_BestAspectDef
```
Incidentally, the best aspect of it,\nI would say, is its DEFENSE…$
```
### BattleFrontier_Lounge1_Text_BestAspectSpAtk
```
Incidentally, the best aspect of it,\nI would say, is its SPECIAL ATTACK…$
```
### BattleFrontier_Lounge1_Text_BestAspectSpDef
```
Incidentally, the best aspect of it,\nI would say, is its SPECIAL DEFENSE…$
```
### BattleFrontier_Lounge1_Text_BestAspectSpeed
```
Incidentally, the best aspect of it,\nI would say, is its SPEED…$
```
### BattleFrontier_Lounge1_Text_StatRelativelyGood
```
That stat is relatively good.\n…Hm… That's how I call it.$
```
### BattleFrontier_Lounge1_Text_StatImpressive
```
That stat is quite impressive.\n…Hm… That's how I call it.$
```
### BattleFrontier_Lounge1_Text_StatOutstanding
```
That stat is outstanding!\n…Hm… That's how I call it.$
```
### BattleFrontier_Lounge1_Text_StatFlawless
```
It's flawless! A thing of perfection!\n…Hm… That's how I call it.$
```
### BattleFrontier_Lounge1_Text_NoTimeForMyAdvice
```
What?\nYou have no time for my advice?\pYou should always be eager to learn\nfrom the experiences of your elders!$
```
### BattleFrontier_Lounge1_Text_HaveBusinessNeedsTending
```
Yes, what is it now?\pI have business that needs tending!\nSave it for next time!$
```
### BattleFrontier_Lounge1_Text_LetsLookAtYourPokemon
```
Ah, youngster! Do your POKéMON's\nabilities intrigue you?\pHere, here!\nLet's have a look at your POKéMON!$
```
### BattleFrontier_Lounge1_Text_EvenICantTell
```
An expert I am, but even I can't tell\nanything about an unhatched POKéMON!\pShow me a POKéMON!\nA POKéMON is what I need to see!$
```
### BattleFrontier_Lounge1_Text_SaidMyMonIsOutstanding
```
He said my POKéMON is outstanding!\nI'm glad I raised it carefully!$
```
### BattleFrontier_Lounge1_Text_DidntDoAnythingSpecialRaisingIt
```
He said my POKéMON is outstanding!\nBut I didn't do anything special\lraising it…$
```

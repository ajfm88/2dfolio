# BattleFrontier_Lounge2

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE2`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE1`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_BATTLE_FRONTIER`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (5 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MANIAC` | 8,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge2_EventScript_FrontierManiac` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 10,4 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge2_EventScript_Maniac1` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 10,3 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge2_EventScript_Maniac2` | `0` |
| `` | `OBJ_EVENT_GFX_RUNNING_TRIATHLETE_F` | 4,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge2_EventScript_TriathleteF` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 10,5 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge2_EventScript_Maniac3` | `0` |

## Warps (2)
- #0 (1,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #3
- #1 (2,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_WEST` warp #3

## Referenced flags (1)
- `FLAG_MET_BATTLE_FRONTIER_MANIAC`

## Referenced variables (2)
- `VAR_1`
- `VAR_FRONTIER_MANIAC_FACILITY`

## Scripts (19)
### BattleFrontier_Lounge2_EventScript_FrontierManiac
```
lock
faceplayer
goto_if_set FLAG_MET_BATTLE_FRONTIER_MANIAC, BattleFrontier_Lounge2_EventScript_AlreadyMetManiac
setflag FLAG_MET_BATTLE_FRONTIER_MANIAC
msgbox BattleFrontier_Lounge2_Text_FrontierManiacIntro, MSGBOX_DEFAULT
goto BattleFrontier_Lounge2_EventScript_GiveAdvice
end
```
### BattleFrontier_Lounge2_EventScript_AlreadyMetManiac
```
msgbox BattleFrontier_Lounge2_Text_SwingByForTheLatestWord, MSGBOX_DEFAULT
goto BattleFrontier_Lounge2_EventScript_GiveAdvice
end
```
### BattleFrontier_Lounge2_EventScript_GiveAdvice
```
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_TOWER_SINGLES, BattleFrontier_Lounge2_EventScript_BufferSingle
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_TOWER_DOUBLES, BattleFrontier_Lounge2_EventScript_BufferDouble
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_TOWER_MULTIS, BattleFrontier_Lounge2_EventScript_BufferMulti
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_TOWER_LINK, BattleFrontier_Lounge2_EventScript_BufferMultiLink
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_DOME, BattleFrontier_Lounge2_EventScript_BufferBattleDome
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_FACTORY, BattleFrontier_Lounge2_EventScript_BufferBattleFactory
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_PALACE, BattleFrontier_Lounge2_EventScript_BufferBattlePalace
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_ARENA, BattleFrontier_Lounge2_EventScript_BufferBattleArena
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_PIKE, BattleFrontier_Lounge2_EventScript_BufferBattlePike
call_if_eq VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_PYRAMID, BattleFrontier_Lounge2_EventScript_BufferBattlePyramid
call_if_le VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_TOWER_LINK, BattleFrontier_Lounge2_EventScript_BattleTowerNews
call_if_ge VAR_FRONTIER_MANIAC_FACILITY, FRONTIER_MANIAC_DOME, BattleFrontier_Lounge2_EventScript_FacilityNews
special ShowFrontierManiacMessage
waitmessage
waitbuttonpress
release
end
```
### BattleFrontier_Lounge2_EventScript_BattleTowerNews
```
msgbox BattleFrontier_Lounge2_Text_BattleTowerIsHottest, MSGBOX_DEFAULT
return
```
### BattleFrontier_Lounge2_EventScript_FacilityNews
```
msgbox BattleFrontier_Lounge2_Text_FacilityIsHottest, MSGBOX_DEFAULT
return
```
### BattleFrontier_Lounge2_EventScript_BufferSingle
```
bufferstdstring STR_VAR_1, STDSTRING_SINGLE
return
```
### BattleFrontier_Lounge2_EventScript_BufferDouble
```
bufferstdstring STR_VAR_1, STDSTRING_DOUBLE
return
```
### BattleFrontier_Lounge2_EventScript_BufferMulti
```
bufferstdstring STR_VAR_1, STDSTRING_MULTI
return
```
### BattleFrontier_Lounge2_EventScript_BufferMultiLink
```
bufferstdstring STR_VAR_1, STDSTRING_MULTI_LINK
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattleDome
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_DOME
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattleFactory
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_FACTORY
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattlePalace
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_PALACE
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattleArena
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_ARENA
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattlePike
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_PIKE
return
```
### BattleFrontier_Lounge2_EventScript_BufferBattlePyramid
```
bufferstdstring STR_VAR_1, STDSTRING_BATTLE_PYRAMID
return
```
### BattleFrontier_Lounge2_EventScript_Maniac1
```
lock
msgbox BattleFrontier_Lounge2_Text_NewsGatheringPower, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge2_EventScript_Maniac2
```
lock
msgbox BattleFrontier_Lounge2_Text_AmazingPowersOfObservation, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge2_EventScript_Maniac3
```
lock
msgbox BattleFrontier_Lounge2_Text_AmazingPowerOfPersuasion, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge2_EventScript_TriathleteF
```
msgbox BattleFrontier_Lounge2_Text_ThisPlaceIsScaringMe, MSGBOX_NPC
end
```

## Texts (35)
### BattleFrontier_Lounge2_Text_FrontierManiacIntro
```
Howdy! When it comes to news about\nthe BATTLE FRONTIER, I'm no. 1.\pYou can think of me as\nthe FRONTIER MANIAC.\pJust checking, but you are a TRAINER,\nisn't that right?\pI'll happily share the hottest news\nI gathered about the BATTLE FRONTIER.$
```
### BattleFrontier_Lounge2_Text_SwingByForTheLatestWord
```
Howdy! Did you swing by to grill me\nabout the latest word? Oh, all right!$
```
### BattleFrontier_Lounge2_Text_MyInformationsBeenUsefulRight
```
Well? Well? Well?\pI'm sure my information's been\nseriously useful to you, right?$
```
### BattleFrontier_Lounge2_Text_FacilityIsHottest
```
Let's see now…\pIt sounds like the {STR_VAR_1}\nis the hottest place going.$
```
### BattleFrontier_Lounge2_Text_BattleTowerIsHottest
```
Let's see now…\pIt sounds like BATTLE TOWER\n{STR_VAR_1} is the hottest.$
```
### BattleFrontier_Lounge2_Text_SalonMaidenIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this mysterious TRAINER called\nthe SALON MAIDEN that runs the place.$
```
### BattleFrontier_Lounge2_Text_SalonMaidenSilverMons
```
Have you battled the SALON MAIDEN?\pWhen she's measuring up her opponent,\nshe apparently uses these POKéMON:\pA PSYCHIC-type PSI POKéMON,\na FIRE-type VOLCANO POKéMON,\land a NORMAL-type SLEEPING POKéMON.$
```
### BattleFrontier_Lounge2_Text_SalonMaidenGoldMons
```
Have you battled the SALON MAIDEN\nwhen she's serious?\pWhen she's battling flat out,\nshe apparently uses these POKéMON:\pA DRAGON & PSYCHIC EON POKéMON,\nan ELECTRIC-type THUNDER POKéMON,\land a NORMAL-type SLEEPING POKéMON.$
```
### BattleFrontier_Lounge2_Text_DomeAceIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this flamboyant TRAINER called\nthe DOME ACE that runs the place.$
```
### BattleFrontier_Lounge2_Text_DomeAceSilverMons
```
Have you battled the DOME ACE?\pWhen he's treating the opponent\nlightly, he uses these three POKéMON:\pA DRAGON & FLYING DRAGON POKéMON,\na WATER & GROUND MUD FISH POKéMON,\land a FIRE & FLYING FLAME POKéMON.$
```
### BattleFrontier_Lounge2_Text_DomeAceGoldMons
```
Have you battled the DOME ACE\nwhen he's serious?\pWhen he's demonstrating his strategy,\nhe uses these three POKéMON:\pA DRAGON & FLYING EON POKéMON,\na WATER & GROUND MUD FISH POKéMON,\land a STEEL- & PSYCHIC-type IRON LEG\lPOKéMON.$
```
### BattleFrontier_Lounge2_Text_FactoryHeadIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this freaky TRAINER called\nthe FACTORY HEAD that runs the place.$
```
### BattleFrontier_Lounge2_Text_FactoryHeadSilverMons
```
Have you battled the FACTORY HEAD\nalready?\pLet me think… When he goes to battle,\nhe just gets three rental POKéMON.\pHe battles under pretty much the same\nconditions as you.$
```
### BattleFrontier_Lounge2_Text_FactoryHeadGoldMons
```
Have you battled the FACTORY HEAD\nwhen he's serious?\pWhen he goes seriously to battle,\nhe still gets three rental POKéMON.\pHe battles under virtually the same\nconditions as you.$
```
### BattleFrontier_Lounge2_Text_PikeQueenIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this scary TRAINER called\nthe PIKE QUEEN that runs the place.$
```
### BattleFrontier_Lounge2_Text_PikeQueenSilverMons
```
Have you battled the PIKE QUEEN\nbefore?\pWhen she's in a good mood, they say\nshe uses these three POKéMON:\pA POISON-type FANG SNAKE POKéMON,\na BUG & ROCK MOLD POKéMON,\land a WATER-type TENDER POKéMON.$
```
### BattleFrontier_Lounge2_Text_PikeQueenGoldMons
```
Have you battled the PIKE QUEEN\nwhen she's serious?\pWhen she's seriously annoyed, they say\nshe uses these three POKéMON:\pA POISON-type FANG SNAKE POKéMON,\na STEEL & GROUND IRON SNAKE POKéMON,\land a WATER- & FLYING-type ATROCIOUS\lPOKéMON.$
```
### BattleFrontier_Lounge2_Text_ArenaTycoonIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this cute TRAINER called\nthe ARENA TYCOON that runs the place.$
```
### BattleFrontier_Lounge2_Text_ArenaTycoonSilverMons
```
Have you battled the ARENA TYCOON\nbefore?\pWhen she's assessing the foe's ability,\nshe supposedly uses these POKéMON:\pA BUG & FIGHTING SINGLE HORN POKéMON,\na DARK-type MOONLIGHT POKéMON,\land a BUG & GHOST SHED POKéMON.$
```
### BattleFrontier_Lounge2_Text_ArenaTycoonGoldMons
```
Have you battled the ARENA TYCOON\nwhen she's serious?\pWhen she battles for keeps,\nshe supposedly uses these POKéMON:\pA DARK-type MOONLIGHT POKéMON,\na GHOST & POISON SHADOW POKéMON\land a GRASS- & FIGHTING-type\lMUSHROOM POKéMON.$
```
### BattleFrontier_Lounge2_Text_PalaceMavenIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this sinister TRAINER called\nthe PALACE MAVEN that runs the place.$
```
### BattleFrontier_Lounge2_Text_PalaceMavenSilverMons
```
Have you battled the PALACE MAVEN\nbefore?\pWhen he's testing the opponent's\nspirit, he's said to use these POKéMON:\pA POISON & FLYING-type BAT POKéMON,\na NORMAL-type LAZY POKéMON, and a\lWATER- & ICE-type TRANSPORT POKéMON.$
```
### BattleFrontier_Lounge2_Text_PalaceMavenGoldMons
```
Have you battled the PALACE MAVEN\nwhen he's serious?\pWhen he throws his entire might into\nbattle, he's said to use these POKéMON:\pA FIRE-type LEGENDARY POKéMON,\na NORMAL-type LAZY POKéMON,\land a WATER-type AURORA POKéMON.$
```
### BattleFrontier_Lounge2_Text_PyramidKingIsThere
```
Bet you didn't know this!\pOne of those top TRAINERS that SCOTT\ncalls the FRONTIER BRAINS is there.\pIt's this fiery-hot TRAINER called\nthe PYRAMID KING that runs the place.$
```
### BattleFrontier_Lounge2_Text_PyramidKingSilverMons
```
Have you battled the PYRAMID KING\nbefore?\pWhen he's checking the foe's power,\nhe apparently uses these POKéMON:\pA ROCK-type ROCK PEAK POKéMON,\nan ICE-type ICEBERG POKéMON,\land a STEEL-type IRON POKéMON.$
```
### BattleFrontier_Lounge2_Text_PyramidKingGoldMons
```
Have you battled the PYRAMID KING\nwhen he's serious?\pWhen he's pumped with hot power,\nhe apparently uses these POKéMON:\pAn ICE & FLYING FREEZE POKéMON, an\nELECTRIC & FLYING ELECTRIC POKéMON,\land a FIRE- & FLYING-type FLAME\lPOKéMON.$
```
### BattleFrontier_Lounge2_Text_DoubleBattleAdvice1
```
Sure, there are several places where\nyou can enter DOUBLE BATTLES.\pBut the DOUBLE BATTLE ROOMS of\nthe BATTLE TOWER are, like, basic!\pThey're where you should learn about\nhow DOUBLE BATTLES are played here\lin the BATTLE FRONTIER.$
```
### BattleFrontier_Lounge2_Text_DoubleBattleAdvice2
```
Watch yourself in the battles here.\pI hear there are TRAINERS that have\nstrategies they developed just for\lDOUBLE BATTLES.$
```
### BattleFrontier_Lounge2_Text_DoubleBattleAdvice3
```
Once you're confident and comfortable\nwith DOUBLE BATTLES here, you should\lthink about challenging other places\loffering DOUBLE BATTLES.$
```
### BattleFrontier_Lounge2_Text_MultiBattleAdvice
```
All sorts of TRAINERS gather in\nthe BATTLE SALON.\pJust think--you may run into your\nfriends or followers!\lYou should look carefully!$
```
### BattleFrontier_Lounge2_Text_LinkMultiBattleAdvice
```
If you're with a friend, head for the\nLINK MULTI BATTLE ROOM.\pIf you play with a strong friend,\nyou can expect to see tough foes!$
```
### BattleFrontier_Lounge2_Text_NewsGatheringPower
```
What amazing news-gathering power!\nMy mentor's like none other!$
```
### BattleFrontier_Lounge2_Text_AmazingPowersOfObservation
```
What amazing powers of observation!\nMy mentor's like none other!$
```
### BattleFrontier_Lounge2_Text_AmazingPowerOfPersuasion
```
What amazing power of persuasion!\nMy mentor's like none other!$
```
### BattleFrontier_Lounge2_Text_ThisPlaceIsScaringMe
```
…What is this place?\nIt's scaring me…$
```

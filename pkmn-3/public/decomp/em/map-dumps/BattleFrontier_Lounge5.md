# BattleFrontier_Lounge5

## Metadata
- **id**: `MAP_BATTLE_FRONTIER_LOUNGE5`
- **layout**: `LAYOUT_BATTLE_FRONTIER_LOUNGE1`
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
| `` | `OBJ_EVENT_GFX_LITTLE_GIRL` | 12,4 | `MOVEMENT_TYPE_FACE_LEFT` | `BattleFrontier_Lounge5_EventScript_NatureGirl` | `0` |
| `` | `OBJ_EVENT_GFX_GENTLEMAN` | 0,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `BattleFrontier_Lounge5_EventScript_Gentleman` | `0` |
| `` | `OBJ_EVENT_GFX_BLACK_BELT` | 6,5 | `MOVEMENT_TYPE_WANDER_AROUND` | `BattleFrontier_Lounge5_EventScript_BlackBelt` | `0` |
| `` | `OBJ_EVENT_GFX_LITTLE_BOY` | 11,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `BattleFrontier_Lounge5_EventScript_LittleBoy` | `0` |

## Warps (2)
- #0 (1,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #7
- #1 (2,7) → `MAP_BATTLE_FRONTIER_OUTSIDE_EAST` warp #7

## Referenced variables (2)
- `VAR_0x8004`
- `VAR_RESULT`

## Scripts (6)
### BattleFrontier_Lounge5_EventScript_NatureGirl
```
lock
faceplayer
msgbox BattleFrontier_Lounge5_Text_NatureGirlGreeting, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, BattleFrontier_Lounge5_EventScript_NatureGirlNoneShown
special ChoosePartyMon
lock
faceplayer
goto_if_eq VAR_0x8004, PARTY_NOTHING_CHOSEN, BattleFrontier_Lounge5_EventScript_NatureGirlNoneShown
specialvar VAR_RESULT, ScriptGetPartyMonSpecies
goto_if_eq VAR_RESULT, SPECIES_EGG, BattleFrontier_Lounge5_EventScript_NatureGirlEgg
special ShowNatureGirlMessage
waitmessage
waitbuttonpress
release
end
```
### BattleFrontier_Lounge5_EventScript_NatureGirlEgg
```
msgbox BattleFrontier_Lounge5_Text_NatureGirlEgg, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge5_EventScript_NatureGirlNoneShown
```
msgbox BattleFrontier_Lounge5_Text_NatureGirlNoneShown, MSGBOX_DEFAULT
release
end
```
### BattleFrontier_Lounge5_EventScript_Gentleman
```
msgbox BattleFrontier_Lounge5_Text_LadyClaimsSheUnderstandsPokemon, MSGBOX_NPC
end
```
### BattleFrontier_Lounge5_EventScript_BlackBelt
```
msgbox BattleFrontier_Lounge5_Text_GirlSayingSomethingProfound, MSGBOX_NPC
end
```
### BattleFrontier_Lounge5_EventScript_LittleBoy
```
msgbox BattleFrontier_Lounge5_Text_GirlPlaysAtRedHouseALot, MSGBOX_NPC
end
```

## Texts (28)
### BattleFrontier_Lounge5_Text_NatureGirlGreeting
```
Ehehe!\nI can tell what POKéMON are thinking!\pPlease!\nCan I see your POKéMON?$
```
### BattleFrontier_Lounge5_Text_NatureGirlNoneShown
```
Boo!\nCheapie!$
```
### BattleFrontier_Lounge5_Text_NatureGirlHardy
```
Hmhm…\pThis one says it likes to battle!\nIt will battle even if it has a lot\lof ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlLonely
```
Hmhm…\pThis one says it likes to be sneaky!\nBut if it gets enough ouchies,\lit will hit back!$
```
### BattleFrontier_Lounge5_Text_NatureGirlBrave
```
Hmhm…\pThis one says it likes to battle!\nBut if it gets enough ouchies,\lit will worry about itself!$
```
### BattleFrontier_Lounge5_Text_NatureGirlAdamant
```
Hmhm…\pThis one says it likes to battle!\nIt will battle even if it has a lot\lof ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlNaughty
```
Hmhm…\pThis one says it looks after itself!\nBut if it gets enough ouchies,\lit will hit back!$
```
### BattleFrontier_Lounge5_Text_NatureGirlBold
```
Hmhm…\pThis one says it likes to be sneaky!\nBut if it gets enough ouchies,\lit will worry about itself!$
```
### BattleFrontier_Lounge5_Text_NatureGirlDocileNaiveQuietQuirky
```
Hmhm…\pThis one says it likes to battle!\nIt will battle even if it has a lot\lof ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlRelaxed
```
Hmhm…\pThis one says it likes to be sneaky!\nBut if it gets enough ouchies,\lit will hit back!$
```
### BattleFrontier_Lounge5_Text_NatureGirlImpish
```
Hmhm…\pThis one says it likes to battle!\nBut if it gets enough ouchies,\lit will worry about itself!$
```
### BattleFrontier_Lounge5_Text_NatureGirlLax
```
Hmhm…\pThis one says it likes to be sneaky!\nIt says it likes to be sneaky even\lif it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlTimid
```
Hmhm…\pThis one says it likes to battle!\nBut if it gets enough ouchies,\lit will turn sneaky!$
```
### BattleFrontier_Lounge5_Text_NatureGirlHasty
```
Hmhm…\pThis one says it likes to battle!\nIt will battle even if it has a lot\lof ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlSerious
```
Hmhm…\pThis one says it likes to be sneaky!\nIt says it likes to be sneaky even\lif it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlJolly
```
Hmhm…\pThis one says it likes to be sneaky!\nBut if it gets enough ouchies,\lit will worry about itself!$
```
### BattleFrontier_Lounge5_Text_NatureGirlModest
```
Hmhm…\pThis one says it looks after itself!\nIt says it worries about itself whether\lor not it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlMild
```
Hmhm…\pThis one says it looks after itself!\nBut if it gets enough ouchies,\lit will turn sneaky!$
```
### BattleFrontier_Lounge5_Text_NatureGirlBashful
```
Hmhm…\pThis one says it looks after itself!\nIt says it worries about itself even\lif it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlRash
```
Hmhm…\pThis one says it likes to be sneaky!\nIt says it likes to be sneaky even\lif it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlCalm
```
Hmhm…\pThis one says it looks after itself!\nIt says it worries about itself even\lif it has a lot of ouchies!$
```
### BattleFrontier_Lounge5_Text_NatureGirlGentle
```
Hmhm…\pThis one says it looks after itself!\nBut if it gets enough ouchies,\lit will hit back!$
```
### BattleFrontier_Lounge5_Text_NatureGirlSassy
```
Hmhm…\pThis one says it likes to battle!\nBut if it gets enough ouchies,\lit will turn sneaky!$
```
### BattleFrontier_Lounge5_Text_NatureGirlCareful
```
Hmhm…\pThis one says it looks after itself!\nBut if it gets enough ouchies,\lit will turn sneaky!$
```
### BattleFrontier_Lounge5_Text_NatureGirlEgg
```
That's silly! An EGG is asleep!\nI can't talk to it!$
```
### BattleFrontier_Lounge5_Text_LadyClaimsSheUnderstandsPokemon
```
How charming!\nThat little lady claims she can\lunderstand POKéMON!$
```
### BattleFrontier_Lounge5_Text_GirlSayingSomethingProfound
```
I have this feeling that the little girl\nis saying something profound.$
```
### BattleFrontier_Lounge5_Text_GirlPlaysAtRedHouseALot
```
I know something!\pThat little girl plays at the red house\na lot!$
```

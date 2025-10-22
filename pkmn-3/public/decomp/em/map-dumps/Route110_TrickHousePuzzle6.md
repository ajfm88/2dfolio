# Route110_TrickHousePuzzle6

## Metadata
- **id**: `MAP_ROUTE110_TRICK_HOUSE_PUZZLE6`
- **layout**: `LAYOUT_ROUTE110_TRICK_HOUSE_PUZZLE6`
- **music**: `MUS_TRICK_HOUSE`
- **region_map_section**: `MAPSEC_ROUTE_110`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_PICNICKER` | 7,9 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route110_TrickHousePuzzle6_EventScript_Sophia` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_5` | 11,10 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route110_TrickHousePuzzle6_EventScript_Benny` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 4,5 | `MOVEMENT_TYPE_FACE_UP` | `Route110_TrickHousePuzzle6_EventScript_Sebastian` | `0` |
| `` | `OBJ_EVENT_GFX_ITEM_BALL` | 11,21 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route110_TrickHousePuzzle6_EventScript_ItemGlitterMail` | `FLAG_ITEM_TRICK_HOUSE_PUZZLE_6_GLITTER_MAIL` |

## Warps (3)
- #0 (0,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #1 (1,21) → `MAP_ROUTE110_TRICK_HOUSE_ENTRANCE` warp #2
- #2 (13,1) → `MAP_ROUTE110_TRICK_HOUSE_END` warp #0

## BG events / signs (1)
- (0,10) [sign] → `Route110_TrickHousePuzzle6_EventScript_Scroll`

## Referenced variables (2)
- `VAR_TEMP_0`
- `VAR_TRICK_HOUSE_PUZZLE_6_STATE`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Route110_TrickHousePuzzle_EventScript_FoundScroll`
- `Route110_TrickHousePuzzle_EventScript_ReadScrollAgain`

## Scripts (9)
### Route110_TrickHousePuzzle6_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route110_TrickHousePuzzle6_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, Route110_TrickHousePuzzle6_OnWarp
```
### Route110_TrickHousePuzzle6_OnTransition
```
special RotatingGate_InitPuzzle
end
```
### Route110_TrickHousePuzzle6_OnWarp
```
map_script_2 VAR_TEMP_0, VAR_TEMP_0, Route110_TrickHousePuzzle6_EventScript_InitPuzzle
```
### Route110_TrickHousePuzzle6_EventScript_InitPuzzle
```
special RotatingGate_InitPuzzleAndGraphics
end
```
### Route110_TrickHousePuzzle6_EventScript_Scroll
```
lockall
goto_if_eq VAR_TRICK_HOUSE_PUZZLE_6_STATE, 0, Route110_TrickHousePuzzle6_EventScript_FoundScroll
goto Route110_TrickHousePuzzle_EventScript_ReadScrollAgain
end
```
### Route110_TrickHousePuzzle6_EventScript_FoundScroll
```
setvar VAR_TRICK_HOUSE_PUZZLE_6_STATE, 1
goto Route110_TrickHousePuzzle_EventScript_FoundScroll
end
```
### Route110_TrickHousePuzzle6_EventScript_Sophia
```
trainerbattle_single TRAINER_SOPHIA, Route110_TrickHousePuzzle6_Text_SophiaIntro, Route110_TrickHousePuzzle6_Text_SophiaDefeat
msgbox Route110_TrickHousePuzzle6_Text_SophiaPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route110_TrickHousePuzzle6_EventScript_Benny
```
trainerbattle_single TRAINER_BENNY, Route110_TrickHousePuzzle6_Text_BennyIntro, Route110_TrickHousePuzzle6_Text_BennyDefeat
msgbox Route110_TrickHousePuzzle6_Text_BennyPostBattle, MSGBOX_AUTOCLOSE
end
```
### Route110_TrickHousePuzzle6_EventScript_Sebastian
```
trainerbattle_single TRAINER_SEBASTIAN, Route110_TrickHousePuzzle6_Text_SebastianIntro, Route110_TrickHousePuzzle6_Text_SebastianDefeat
msgbox Route110_TrickHousePuzzle6_Text_SebastianPostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (10)
### Route110_TrickHousePuzzle6_Text_WroteSecretCodeLockOpened
```
{PLAYER} wrote down the secret code\non the door.\p“TRICK MASTER is my life.”\n… … … … … … … …\pThe lock clicked open!$
```
### Route110_TrickHousePuzzle6_Text_SophiaIntro
```
When I heard there was a strange\nhouse, I had to check it out.$
```
### Route110_TrickHousePuzzle6_Text_SophiaDefeat
```
I've discovered a tough TRAINER!$
```
### Route110_TrickHousePuzzle6_Text_SophiaPostBattle
```
I'm sure having a good time checking\nthis place out.\pIt's a challenge I've found worth\nrepeating!$
```
### Route110_TrickHousePuzzle6_Text_BennyIntro
```
Maybe I could get my BIRD POKéMON\nto fly over the wall…$
```
### Route110_TrickHousePuzzle6_Text_BennyDefeat
```
Gwaaah! I blew it!$
```
### Route110_TrickHousePuzzle6_Text_BennyPostBattle
```
Ehehehe… I guess I lost because\nI was trying to cheat.$
```
### Route110_TrickHousePuzzle6_Text_SebastianIntro
```
I'm getting dizzy from these rotating\ndoors…$
```
### Route110_TrickHousePuzzle6_Text_SebastianDefeat
```
Everything's spinning around and\naround. I can't take this anymore…$
```
### Route110_TrickHousePuzzle6_Text_SebastianPostBattle
```
You don't seem to be affected at all.\nOr do you have your poker face on?$
```

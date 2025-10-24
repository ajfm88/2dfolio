# SlateportCity_BattleTentBattleRoom

## Metadata
- **id**: `MAP_SLATEPORT_CITY_BATTLE_TENT_BATTLE_ROOM`
- **layout**: `LAYOUT_BATTLE_TENT_BATTLE_ROOM`
- **music**: `MUS_B_TOWER_RS`
- **region_map_section**: `MAPSEC_SLATEPORT_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_SCIENTIST_1` | 1,4 | `MOVEMENT_TYPE_FACE_RIGHT` | `0x0` | `0` |
| `LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT` | `OBJ_EVENT_GFX_VAR_0` | 5,1 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `LOCALID_SLATEPORT_TENT_BATTLE_PLAYER` | `OBJ_EVENT_GFX_VAR_1` | 4,8 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `0` |

## Referenced variables (7)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8006`
- `VAR_OBJ_GFX_ID_1`
- `VAR_RESULT`
- `VAR_TEMP_0`
- `VAR_TEMP_1`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gStringVar4`

## Scripts (14)
### SlateportCity_BattleTentBattleRoom_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, SlateportCity_BattleTentBattleRoom_OnTransition
map_script MAP_SCRIPT_ON_WARP_INTO_MAP_TABLE, SlateportCity_BattleTentBattleRoom_OnWarp
map_script MAP_SCRIPT_ON_FRAME_TABLE, SlateportCity_BattleTentBattleRoom_OnFrame
```
### SlateportCity_BattleTentBattleRoom_OnTransition
```
call SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfx
end
```
### SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfx
```
checkplayergender
goto_if_eq VAR_RESULT, MALE, SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfxMale
goto_if_eq VAR_RESULT, FEMALE, SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfxFemale
return
```
### SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfxMale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_BRENDAN_NORMAL
return
```
### SlateportCity_BattleTentBattleRoom_EventScript_SetPlayerGfxFemale
```
setvar VAR_OBJ_GFX_ID_1, OBJ_EVENT_GFX_RIVAL_MAY_NORMAL
return
```
### SlateportCity_BattleTentBattleRoom_OnWarp
```
map_script_2 VAR_TEMP_1, 0, SlateportCity_BattleTentBattleRoom_EventScript_SetUpObjects
```
### SlateportCity_BattleTentBattleRoom_EventScript_SetUpObjects
```
setvar VAR_TEMP_1, 1
hideobjectat LOCALID_PLAYER, MAP_FALLARBOR_TOWN_BATTLE_TENT_BATTLE_ROOM
hideobjectat LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT, MAP_SLATEPORT_CITY_BATTLE_TENT_BATTLE_ROOM
end
```
### SlateportCity_BattleTentBattleRoom_OnFrame
```
map_script_2 VAR_TEMP_0, 0, SlateportCity_BattleTentBattleRoom_EventScript_EnterRoom
```
### SlateportCity_BattleTentBattleRoom_EventScript_EnterRoom
```
applymovement LOCALID_SLATEPORT_TENT_BATTLE_PLAYER, SlateportCity_BattleTentBattleRoom_Movement_PlayerEnter
waitmovement 0
factory_setopponentgfx
setobjectxyperm LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT, 5, 1
removeobject LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT
addobject LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT
applymovement LOCALID_SLATEPORT_TENT_BATTLE_OPPONENT, SlateportCity_BattleTentBattleRoom_Movement_OpponentEnter
waitmovement 0
battletent_getopponentintro
lockall
msgbox gStringVar4, MSGBOX_DEFAULT
waitmessage
closemessage
special HealPlayerParty
setvar VAR_0x8004, SPECIAL_BATTLE_FACTORY
setvar VAR_0x8005, 0
special DoSpecialTrainerBattle
switch VAR_RESULT
case 1, SlateportCity_BattleTentBattleRoom_EventScript_DefeatedOpponent
```
### SlateportCity_BattleTent_EventScript_WarpToLobbyLost
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_LOST
special LoadPlayerParty
warp MAP_SLATEPORT_CITY_BATTLE_TENT_LOBBY, 6, 6
waitstate
```
### SlateportCity_BattleTentBattleRoom_EventScript_DefeatedOpponent
```
frontier_get FRONTIER_DATA_BATTLE_NUM
addvar VAR_RESULT, 1
frontier_set FRONTIER_DATA_BATTLE_NUM, VAR_RESULT
switch VAR_RESULT
case 3, SlateportCity_BattleTentBattleRoom_EventScript_WarpToLobbyWon
setvar VAR_0x8006, 1
warp MAP_SLATEPORT_CITY_BATTLE_TENT_CORRIDOR, 2, 3
waitstate
```
### SlateportCity_BattleTentBattleRoom_EventScript_WarpToLobbyWon
```
frontier_set FRONTIER_DATA_CHALLENGE_STATUS, CHALLENGE_STATUS_WON
special LoadPlayerParty
warp MAP_SLATEPORT_CITY_BATTLE_TENT_LOBBY, 6, 6
waitstate
```
### SlateportCity_BattleTentBattleRoom_Movement_PlayerEnter
```
walk_up
walk_up
walk_up
walk_in_place_faster_right
step_end
```
### SlateportCity_BattleTentBattleRoom_Movement_OpponentEnter
```
walk_down
walk_down
walk_down
walk_down
walk_in_place_faster_left
step_end
```

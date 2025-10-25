# VerdanturfTown

## Metadata
- **id**: `MAP_VERDANTURF_TOWN`
- **layout**: `LAYOUT_VERDANTURF_TOWN`
- **music**: `MUS_VERDANTURF`
- **region_map_section**: `MAPSEC_VERDANTURF_TOWN`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_TOWN`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- up (offset -80) → `MAP_ROUTE116`
- right (offset 0) → `MAP_ROUTE117`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_MAN_2` | 4,17 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `VerdanturfTown_EventScript_Man` | `0` |
| `LOCALID_VERDANTURF_TWIN` | `OBJ_EVENT_GFX_TWIN` | 9,2 | `MOVEMENT_TYPE_FACE_LEFT` | `VerdanturfTown_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_BOY_1` | 7,11 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `VerdanturfTown_EventScript_Boy` | `0` |
| `` | `OBJ_EVENT_GFX_CAMPER` | 7,6 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `VerdanturfTown_EventScript_Camper` | `0` |

## Warps (7)
- #0 (3,7) → `MAP_VERDANTURF_TOWN_BATTLE_TENT_LOBBY` warp #0
- #1 (12,3) → `MAP_VERDANTURF_TOWN_MART` warp #0
- #2 (16,3) → `MAP_VERDANTURF_TOWN_POKEMON_CENTER_1F` warp #0
- #3 (10,14) → `MAP_VERDANTURF_TOWN_WANDAS_HOUSE` warp #0
- #4 (8,1) → `MAP_RUSTURF_TUNNEL` warp #1
- #5 (1,14) → `MAP_VERDANTURF_TOWN_FRIENDSHIP_RATERS_HOUSE` warp #0
- #6 (17,15) → `MAP_VERDANTURF_TOWN_HOUSE` warp #0

## BG events / signs (8)
- (14,3) [sign] → `Common_EventScript_ShowPokemartSign`
- (14,6) [sign] → `VerdanturfTown_EventScript_TownSign`
- (17,3) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (7,14) [sign] → `VerdanturfTown_EventScript_WandasHouseSign`
- (13,3) [sign] → `Common_EventScript_ShowPokemartSign`
- (18,3) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (1,8) [sign] → `VerdanturfTown_EventScript_BattleTentSign`
- (7,3) [sign] → `VerdanturfTown_EventScript_RusturfTunnelSign`

## Referenced flags (2)
- `FLAG_RUSTURF_TUNNEL_OPENED`
- `FLAG_VISITED_VERDANTURF_TOWN`

## Referenced variables (1)
- `VAR_CONTEST_HALL_STATE`

## Scripts (12)
### VerdanturfTown_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, VerdanturfTown_OnTransition
```
### VerdanturfTown_OnTransition
```
setflag FLAG_VISITED_VERDANTURF_TOWN
setvar VAR_CONTEST_HALL_STATE, 0
end
```
### VerdanturfTown_EventScript_Twin
```
lock
faceplayer
goto_if_set FLAG_RUSTURF_TUNNEL_OPENED, VerdanturfTown_EventScript_TwinTunnelOpen
msgbox VerdanturfTown_Text_ManTryingToDigTunnel, MSGBOX_DEFAULT
applymovement LOCALID_VERDANTURF_TWIN, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### VerdanturfTown_EventScript_TwinTunnelOpen
```
msgbox VerdanturfTown_Text_ManDugTunnelForLove, MSGBOX_DEFAULT
applymovement LOCALID_VERDANTURF_TWIN, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### VerdanturfTown_EventScript_Man
```
msgbox VerdanturfTown_Text_AirCleanHere, MSGBOX_NPC
end
```
### VerdanturfTown_EventScript_Camper
```
msgbox VerdanturfTown_Text_MakeBattleTentDebut, MSGBOX_NPC
end
```
### VerdanturfTown_EventScript_Boy
```
lock
faceplayer
goto_if_set FLAG_RUSTURF_TUNNEL_OPENED, VerdanturfTown_EventScript_BoyTunnelOpen
msgbox VerdanturfTown_Text_GuyTryingToBustThroughCave, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_EventScript_BoyTunnelOpen
```
msgbox VerdanturfTown_Text_EasyToGetToRustboroNow, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_EventScript_TownSign
```
msgbox VerdanturfTown_Text_TownSign, MSGBOX_SIGN
end
```
### VerdanturfTown_EventScript_WandasHouseSign
```
msgbox VerdanturfTown_Text_WandasHouse, MSGBOX_SIGN
end
```
### VerdanturfTown_EventScript_BattleTentSign
```
msgbox VerdanturfTown_Text_BattleTentSign, MSGBOX_SIGN
end
```
### VerdanturfTown_EventScript_RusturfTunnelSign
```
msgbox VerdanturfTown_Text_RusturfTunnelSign, MSGBOX_SIGN
end
```

## Texts (10)
### VerdanturfTown_Text_ManTryingToDigTunnel
```
My papa told me.\pHe says this tunnel is full of\ntimid POKéMON.\pThey get all scared of loud noise and\nmake a big uproar.\pSo they had to stop the big tunnel\nproject.\pBut there's one man. He's trying to dig\nthe tunnel by himself!$
```
### VerdanturfTown_Text_ManDugTunnelForLove
```
There was a man who dug a tunnel for\na lady he loved.\pI don't really get it, but hey!$
```
### VerdanturfTown_Text_AirCleanHere
```
The way the winds blow, volcanic ash\nis never blown in this direction.\pThe air is clean and delicious here.\nLiving here should do wonders for even\lfrail and sickly people.$
```
### VerdanturfTown_Text_MakeBattleTentDebut
```
My POKéMON and I, we've been riding\na hot winning streak.\pSo I decided to make my BATTLE TENT\ndebut in this town.$
```
### VerdanturfTown_Text_GuyTryingToBustThroughCave
```
Did you see the cave next to the\nPOKéMON MART?\pThere's a guy in there who's trying to\nbust up boulders so he can bust out\lthrough to the other side.\pIt'd be great if we could go through…\nIt'll make it easy to visit RUSTBORO.$
```
### VerdanturfTown_Text_EasyToGetToRustboroNow
```
That cave next to the POKéMON MART\nis now a tunnel to the other side.\pIt's great--it's easy to go shop for\nnew DEVON products in RUSTBORO now.$
```
### VerdanturfTown_Text_TownSign
```
VERDANTURF TOWN\p“The windswept highlands with the\nsweet fragrance of grass.”$
```
### VerdanturfTown_Text_WandasHouse
```
WANDA'S HOUSE$
```
### VerdanturfTown_Text_BattleTentSign
```
BATTLE TENT VERDANTURF SITE\n“Feast Your Eyes on Battles!”$
```
### VerdanturfTown_Text_RusturfTunnelSign
```
RUSTURF TUNNEL\n“Linking RUSTBORO and VERDANTURF\p“The tunnel project has been\ncanceled.”$
```

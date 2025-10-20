# LavaridgeTown_Mart

## Metadata
- **id**: `MAP_LAVARIDGE_TOWN_MART`
- **layout**: `LAYOUT_MART`
- **music**: `MUS_POKE_MART`
- **region_map_section**: `MAPSEC_LAVARIDGE_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_LAVARIDGE_MART_CLERK` | `OBJ_EVENT_GFX_MART_EMPLOYEE` | 1,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `LavaridgeTown_Mart_EventScript_Clerk` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 4,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_Mart_EventScript_ExpertM` | `0` |
| `` | `OBJ_EVENT_GFX_OLD_WOMAN` | 9,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `LavaridgeTown_Mart_EventScript_OldWoman` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_LAVARIDGE_TOWN` warp #2
- #1 (4,7) → `MAP_LAVARIDGE_TOWN` warp #2

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `gText_PleaseComeAgain`

## Scripts (4)
### LavaridgeTown_Mart_EventScript_Clerk
```
lock
faceplayer
message gText_HowMayIServeYou
waitmessage
pokemart LavaridgeTown_Mart_Pokemart
msgbox gText_PleaseComeAgain, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_Mart_Pokemart
```
pokemartlistend
```
### LavaridgeTown_Mart_EventScript_ExpertM
```
msgbox LavaridgeTown_Mart_Text_XSpeedFirstStrike, MSGBOX_NPC
end
```
### LavaridgeTown_Mart_EventScript_OldWoman
```
msgbox LavaridgeTown_Mart_Text_LocalSpecialtyOnMtChimney, MSGBOX_NPC
end
```

## Texts (2)
### LavaridgeTown_Mart_Text_XSpeedFirstStrike
```
Use X SPEED to add to a POKéMON's\nSPEED in battle.\pThat will help it get in the first\nstrike--a decided advantage!$
```
### LavaridgeTown_Mart_Text_LocalSpecialtyOnMtChimney
```
On MT. CHIMNEY's peak, there's a local\nspecialty that you can buy only there.\pGive it to a POKéMON--it will be elated.$
```

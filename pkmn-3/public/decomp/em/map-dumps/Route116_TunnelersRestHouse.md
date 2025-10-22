# Route116_TunnelersRestHouse

## Metadata
- **id**: `MAP_ROUTE116_TUNNELERS_REST_HOUSE`
- **layout**: `LAYOUT_ROUTE116_TUNNELERS_REST_HOUSE`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_ROUTE_116`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (3 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 6,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `Route116_TunnelersRestHouse_EventScript_Tunneler1` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 3,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `Route116_TunnelersRestHouse_EventScript_Tunneler3` | `0` |
| `` | `OBJ_EVENT_GFX_POKEFAN_M` | 7,2 | `MOVEMENT_TYPE_FACE_UP` | `Route116_TunnelersRestHouse_EventScript_Tunneler2` | `0` |

## Warps (2)
- #0 (4,8) → `MAP_ROUTE116` warp #1
- #1 (5,8) → `MAP_ROUTE116` warp #1

## Referenced flags (2)
- `FLAG_LANDMARK_TUNNELERS_REST_HOUSE`
- `FLAG_RUSTURF_TUNNEL_OPENED`

## Scripts (6)
### Route116_TunnelersRestHouse_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, Route116_TunnelersRestHouse_OnTransition
```
### Route116_TunnelersRestHouse_OnTransition
```
setflag FLAG_LANDMARK_TUNNELERS_REST_HOUSE
end
```
### Route116_TunnelersRestHouse_EventScript_Tunneler1
```
msgbox Route116_TunnelersRestHouse_Text_WeHadToStopBoring, MSGBOX_NPC
end
```
### Route116_TunnelersRestHouse_EventScript_Tunneler2
```
msgbox Route116_TunnelersRestHouse_Text_ManDiggingHisWayToVerdanturf, MSGBOX_NPC
end
```
### Route116_TunnelersRestHouse_EventScript_Tunneler3
```
lock
faceplayer
goto_if_set FLAG_RUSTURF_TUNNEL_OPENED, Route116_TunnelersRestHouse_EventScript_TunnelOpened
msgbox Route116_TunnelersRestHouse_Text_GetToVerdanturfWithoutTunnel, MSGBOX_DEFAULT
release
end
```
### Route116_TunnelersRestHouse_EventScript_TunnelOpened
```
msgbox Route116_TunnelersRestHouse_Text_TunnelHasGoneThrough, MSGBOX_DEFAULT
release
end
```

## Texts (4)
### Route116_TunnelersRestHouse_Text_WeHadToStopBoring
```
That RUSTURF TUNNEL there…\pAt first, we had a huge work crew boring\nthrough rock with the latest machinery.\lBut, we had to stop.\pIt turns out that we would have had\na negative effect on wild POKéMON in\lthe area.\pSo, we've got nothing to do but loll\naround here doing nothing.$
```
### Route116_TunnelersRestHouse_Text_ManDiggingHisWayToVerdanturf
```
There's a man digging his way to\nVERDANTURF all by his lonesome.\lHe's desperate to get through.\pHe says that if he digs little by little\nwithout using machines, he won't\ldisturb POKéMON, and he'll avoid\lharming the natural environment.\pI wonder if he made it through yet.$
```
### Route116_TunnelersRestHouse_Text_GetToVerdanturfWithoutTunnel
```
To get to VERDANTURF without using\nthis TUNNEL, you'd have to cross the\lsea to DEWFORD, sail on to SLATEPORT,\lthen travel through MAUVILLE.$
```
### Route116_TunnelersRestHouse_Text_TunnelHasGoneThrough
```
Did you hear? The TUNNEL to VERDANTURF\nhas gone through!\pSometimes, if you hope strongly enough,\ndreams do come true.$
```

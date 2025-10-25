# VerdanturfTown_FriendshipRatersHouse

## Metadata
- **id**: `MAP_VERDANTURF_TOWN_FRIENDSHIP_RATERS_HOUSE`
- **layout**: `LAYOUT_HOUSE2`
- **music**: `MUS_VERDANTURF`
- **region_map_section**: `MAPSEC_VERDANTURF_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (2 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 3,4 | `MOVEMENT_TYPE_FACE_DOWN` | `VerdanturfTown_FriendshipRatersHouse_EventScript_FriendshipRater` | `0` |
| `` | `OBJ_EVENT_GFX_PIKACHU` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN` | `VerdanturfTown_FriendshipRatersHouse_EventScript_Pikachu` | `0` |

## Warps (2)
- #0 (3,7) → `MAP_VERDANTURF_TOWN` warp #5
- #1 (4,7) → `MAP_VERDANTURF_TOWN` warp #5

## Referenced variables (1)
- `VAR_RESULT`

## Scripts (9)
### VerdanturfTown_FriendshipRatersHouse_EventScript_FriendshipRater
```
lock
faceplayer
msgbox VerdanturfTown_FriendshipRatersHouse_Text_SeeHowMuchPokemonLikesYou, MSGBOX_DEFAULT
specialvar VAR_RESULT, GetLeadMonFriendshipScore
switch VAR_RESULT
case FRIENDSHIP_NONE, VerdanturfTown_FriendshipRatersHouse_EventScript_DetestsYou
case FRIENDSHIP_1_TO_49, VerdanturfTown_FriendshipRatersHouse_EventScript_VeryWary
case FRIENDSHIP_50_TO_99, VerdanturfTown_FriendshipRatersHouse_EventScript_NotUsedToYou
case FRIENDSHIP_100_TO_149, VerdanturfTown_FriendshipRatersHouse_EventScript_GettingUsedToYou
case FRIENDSHIP_150_TO_199, VerdanturfTown_FriendshipRatersHouse_EventScript_LikesYouQuiteALot
case FRIENDSHIP_200_TO_254, VerdanturfTown_FriendshipRatersHouse_EventScript_VeryHappy
case FRIENDSHIP_MAX, VerdanturfTown_FriendshipRatersHouse_EventScript_AdoresYou
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_DetestsYou
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_DetestsYou, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_VeryWary
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_VeryWary, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_NotUsedToYou
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_NotUsedToYou, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_GettingUsedToYou
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_GettingUsedToYou, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_LikesYouQuiteALot
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_LikesYouQuiteALot, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_VeryHappy
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_VeryHappy, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_AdoresYou
```
msgbox VerdanturfTown_FriendshipRatersHouse_Text_AdoresYou, MSGBOX_DEFAULT
release
end
```
### VerdanturfTown_FriendshipRatersHouse_EventScript_Pikachu
```
lock
faceplayer
waitse
playmoncry SPECIES_PIKACHU, CRY_MODE_NORMAL
msgbox VerdanturfTown_FriendshipRatersHouse_Text_Pikachu, MSGBOX_DEFAULT
waitmoncry
release
end
```

## Texts (9)
### VerdanturfTown_FriendshipRatersHouse_Text_SeeHowMuchPokemonLikesYou
```
Let me see your POKéMON.\nI'll check to see how much it likes you.\pOh.\nYour POKéMON…$
```
### VerdanturfTown_FriendshipRatersHouse_Text_AdoresYou
```
It adores you.\nIt can't possibly love you any more.\lI even feel happy seeing it.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_VeryHappy
```
It seems to be very happy.\nIt obviously likes you a whole lot.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_LikesYouQuiteALot
```
It likes you quite a lot.\nIt seems to want to be babied a little.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_GettingUsedToYou
```
It's getting used to you.\nIt seems to believe in you.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_NotUsedToYou
```
It's not very used to you yet.\nIt neither loves nor hates you.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_VeryWary
```
It's very wary.\nIt has scary viciousness in its eyes.\lIt doesn't like you much at all.$
```
### VerdanturfTown_FriendshipRatersHouse_Text_DetestsYou
```
This is a little hard for me to say…\pYour POKéMON simply detests you.\nDoesn't that make you uncomfortable?$
```
### VerdanturfTown_FriendshipRatersHouse_Text_Pikachu
```
PIKACHU: Pika pika!$
```

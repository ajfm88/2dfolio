# LilycoveCity_LilycoveMuseum_1F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_1F`
- **layout**: `LAYOUT_LILYCOVE_CITY_LILYCOVE_MUSEUM_1F`
- **music**: `MUS_LILYCOVE_MUSEUM`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (10 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_BEAUTY` | 5,12 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Greeter` | `0` |
| `LOCALID_MUSEUM_1F_CURATOR` | `OBJ_EVENT_GFX_GENTLEMAN` | 16,2 | `MOVEMENT_TYPE_FACE_DOWN` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Curator` | `FLAG_HIDE_LILYCOVE_MUSEUM_CURATOR` |
| `` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 13,7 | `MOVEMENT_TYPE_FACE_RIGHT` | `LilycoveCity_LilycoveMuseum_1F_EventScript_SchoolKidM` | `0` |
| `` | `OBJ_EVENT_GFX_ARTIST` | 13,10 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Artist1` | `0` |
| `` | `OBJ_EVENT_GFX_NINJA_BOY` | 2,8 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_LilycoveMuseum_1F_EventScript_NinjaBoy` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_4` | 3,8 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Woman1` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 11,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Woman2` | `FLAG_HIDE_LILYCOVE_MUSEUM_PATRON_1` |
| `LOCALID_MUSEUM_1F_ARTIST_2` | `OBJ_EVENT_GFX_ARTIST` | 19,3 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_LilycoveMuseum_1F_EventScript_Artist2` | `FLAG_HIDE_LILYCOVE_MUSEUM_PATRON_4` |
| `` | `OBJ_EVENT_GFX_FAT_MAN` | 2,2 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_1F_EventScript_FatMan` | `FLAG_HIDE_LILYCOVE_MUSEUM_TOURISTS` |
| `` | `OBJ_EVENT_GFX_PSYCHIC_M` | 6,2 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_1F_EventScript_PsychicM` | `FLAG_HIDE_LILYCOVE_MUSEUM_PATRON_3` |

## Warps (3)
- #0 (9,13) → `MAP_LILYCOVE_CITY` warp #3
- #1 (10,13) → `MAP_LILYCOVE_CITY` warp #13
- #2 (16,1) → `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F` warp #0

## BG events / signs (16)
- (1,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_FantasyPainting`
- (2,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_FantasyPainting`
- (5,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_BerryPainting`
- (6,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_BerryPainting`
- (9,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_OldPainting`
- (3,6) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_WomanPainting`
- (2,6) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_WomanPainting`
- (15,12) [sign] → `LilycoveCity_LilycoveMuseum_EventScript_BirdSculpture`
- (11,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_OldPainting`
- (6,6) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_GrassPokemonPainting`
- (17,9) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_StoneTablet`
- (19,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_LegendaryPokemonPainting`
- (20,1) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_LegendaryPokemonPainting`
- (18,9) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_StoneTablet`
- (18,11) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_PokeBallSculpture`
- (16,9) [sign] → `LilycoveCity_LilycoveMuseum_1F_EventScript_StoneTablet`

## Referenced variables (2)
- `VAR_FACING`
- `VAR_RESULT`

## Scripts (30)
### LilycoveCity_LilycoveMuseum_1F_EventScript_Greeter
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_WelcomeToLilycoveMuseum, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_Curator
```
lockall
applymovement LOCALID_MUSEUM_1F_CURATOR, Common_Movement_FacePlayer
message LilycoveCity_LilycoveMuseum_1F_Text_ImCuratorHaveYouViewedOurPaintings
waitmessage
multichoice 20, 8, MULTI_VIEWED_PAINTINGS, TRUE
goto_if_eq VAR_RESULT, 0, LilycoveCity_LilycoveMuseum_1F_EventScript_SawPaintings
goto_if_eq VAR_RESULT, 1, LilycoveCity_LilycoveMuseum_1F_EventScript_NotYet
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_NotYet
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_NotDisturbYouTakeYourTime, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_SawPaintings
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_HaveYouAnInterestInPaintings, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LilycoveCity_LilycoveMuseum_1F_EventScript_NotInterested
goto_if_eq VAR_RESULT, YES, LilycoveCity_LilycoveMuseum_1F_EventScript_InterestedInPaintings
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_NotInterested
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_HonoredYoudVisitInSpiteOfThat, MSGBOX_SIGN
releaseall
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_InterestedInPaintings
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_ExcellentCanYouComeWithMe, MSGBOX_SIGN
applymovement LOCALID_MUSEUM_1F_CURATOR, LilycoveCity_LilycoveMuseum_1F_Movement_CuratorEnterStairs
waitmovement 0
removeobject LOCALID_MUSEUM_1F_CURATOR
switch VAR_FACING
case DIR_NORTH, LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorNorth
case DIR_WEST, LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorWest
case DIR_EAST, LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorEast
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorNorth
```
lockall
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorNorth
waitmovement 0
warp MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F, 11, 8
waitstate
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorWest
```
lockall
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorWest
waitmovement 0
warp MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F, 11, 8
waitstate
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_FollowCuratorEast
```
lockall
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorEast
waitmovement 0
warp MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F, 11, 8
waitstate
end
```
### LilycoveCity_LilycoveMuseum_1F_Movement_CuratorEnterStairs
```
walk_up
step_end
```
### LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorWest
```
walk_left
walk_up
step_end
```
### LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorEast
```
walk_right
walk_up
step_end
```
### LilycoveCity_LilycoveMuseum_1F_Movement_FollowCuratorNorth
```
walk_up
walk_up
step_end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_OldPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_VeryOldPainting, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_FantasyPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_OddLandscapeFantasticScenery, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_WomanPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfBeautifulWoman, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_LegendaryPokemonPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfLegendaryPokemon, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_GrassPokemonPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfGrassPokemon, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_BerryPainting
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfBerries, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_EventScript_BirdSculpture
```
msgbox LilycoveCity_LilycoveMuseum_Text_BirdPokemonSculptureReplica, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_PokeBallSculpture
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_BigPokeBallCarvedFromStone, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_StoneTablet
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_StoneTabletWithAncientText, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_SchoolKidM
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_MustntForgetLoveForFineArts, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_Artist1
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_ThisMuseumIsInspiration, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_NinjaBoy
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_ThisLadyIsPretty, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_Woman1
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_ThisPokemonIsAdorable, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_Woman2
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_HeardMuseumGotNewPaintings, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_PsychicM
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_CuratorHasBeenCheerful, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_Artist2
```
lock
faceplayer
msgbox LilycoveCity_LilycoveMuseum_1F_Text_AimToSeeGreatPaintings, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_MUSEUM_1F_ARTIST_2, Common_Movement_FaceOriginalDirection
waitmovement 0
release
end
```
### LilycoveCity_LilycoveMuseum_1F_EventScript_FatMan
```
msgbox LilycoveCity_LilycoveMuseum_1F_Text_MuseumTouristDestination, MSGBOX_NPC
end
```

## Texts (24)
### LilycoveCity_LilycoveMuseum_1F_Text_WelcomeToLilycoveMuseum
```
Welcome to LILYCOVE MUSEUM.\pPlease take the time to enjoy our\ncollection of fantastic artwork\lfeaturing POKéMON.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_ImCuratorHaveYouViewedOurPaintings
```
I'm the CURATOR of this MUSEUM of\nfine arts.\pIt's heartening to see someone so\nyoung as you in our MUSEUM.\pHave you viewed our collection of\npaintings already?$
```
### LilycoveCity_LilycoveMuseum_1F_Text_NotDisturbYouTakeYourTime
```
Ah, then let me not disturb you.\nPlease, do take your time.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_HaveYouAnInterestInPaintings
```
Oh? I do believe that you seem to\nbe a POKéMON TRAINER.\pHave you an interest in paintings,\ntoo?$
```
### LilycoveCity_LilycoveMuseum_1F_Text_HonoredYoudVisitInSpiteOfThat
```
I see…\pI'm honored that you would visit\nus in spite of that.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_ExcellentCanYouComeWithMe
```
Ah, excellent!\nYou do like paintings!\pThen, may I ask you to come with me?$
```
### LilycoveCity_LilycoveMuseum_1F_Text_VeryOldPainting
```
It's a very old painting.\nThe paint is peeling here and there.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_OddLandscapeFantasticScenery
```
It's an odd landscape with bizarre\nand fantastic scenery.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfBeautifulWoman
```
It's a painting of a beautiful, smiling\nwoman with a POKéMON on her lap.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfLegendaryPokemon
```
It's a painting of a legendary POKéMON\nfrom long ago.\pThe artist painted this from\nimagination.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfGrassPokemon
```
It's a painting of GRASS POKéMON\nswaying in a breeze.\pThey appear to be enjoying the wind's\ngentle caress.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_PaintingOfBerries
```
It's a delicious-looking painting\nof BERRIES.\pThis painting could make you hungry!$
```
### LilycoveCity_LilycoveMuseum_Text_BirdPokemonSculptureReplica
```
It's a replica of a famous sculpture.\pIt depicts an ancient BIRD POKéMON.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_BigPokeBallCarvedFromStone
```
It's a big POKé BALL carved from\na black stone.\pIt was apparently used in festivals\nin the olden days.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_StoneTabletWithAncientText
```
It's a huge stone tablet inscribed\nwith POKéMON and dense text in the\lsmall characters of an ancient,\lunreadable language.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_WorksOfMagnificence
```
Hmmm…\nWhat works of great magnificence…$
```
### LilycoveCity_LilycoveMuseum_1F_Text_MustntForgetLoveForFineArts
```
Battling with POKéMON is fun,\nI'll grant you that.\pBut one mustn't forget our love for\nthe fine arts.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_ThisMuseumIsInspiration
```
This ART MUSEUM… Well, you could\nsee many fantastic paintings.\pAnd the CURATOR is a wonderful person.\pAmong artists like myself, this MUSEUM\nis an inspiration.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_ThisLadyIsPretty
```
This lady is pretty!\nShe's like Mommy!$
```
### LilycoveCity_LilycoveMuseum_1F_Text_ThisPokemonIsAdorable
```
This POKéMON is adorable!\nJust like our little boy!$
```
### LilycoveCity_LilycoveMuseum_1F_Text_HeardMuseumGotNewPaintings
```
I'd heard that this ART MUSEUM got\nin some new paintings.\pSo, naturally I hurried over.\pAre the new paintings up on\nthe second floor?$
```
### LilycoveCity_LilycoveMuseum_1F_Text_CuratorHasBeenCheerful
```
Lately, the CURATOR has been\nunusually cheerful.\pI bet something good happened for him.\nDefinitely.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_AimToSeeGreatPaintings
```
I aim to see many great paintings\nhere and learn from them.\pI have this dream of one day having\nmy artwork exhibited here.$
```
### LilycoveCity_LilycoveMuseum_1F_Text_MuseumTouristDestination
```
The ART MUSEUM has become a favorite\ntourist destination.\pIt's great for LILYCOVE…\nNo, great for the HOENN region!\pThis is what I've heard--a lone TRAINER\nprocured all the paintings upstairs.$
```

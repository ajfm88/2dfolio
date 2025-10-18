# DewfordTown_Hall

## Metadata
- **id**: `MAP_DEWFORD_TOWN_HALL`
- **layout**: `LAYOUT_DEWFORD_TOWN_HALL`
- **music**: `MUS_DEWFORD`
- **region_map_section**: `MAPSEC_DEWFORD_TOWN`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (9 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_GIRL_2` | 4,6 | `MOVEMENT_TYPE_FACE_UP` | `DewfordTown_Hall_EventScript_Girl` | `0` |
| `` | `OBJ_EVENT_GFX_WOMAN_2` | 1,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `DewfordTown_Hall_EventScript_Woman` | `0` |
| `` | `OBJ_EVENT_GFX_MAN_1` | 5,4 | `MOVEMENT_TYPE_FACE_LEFT` | `DewfordTown_Hall_EventScript_Man` | `0` |
| `LOCALID_DEWFORD_HALL_EXPERT_M` | `OBJ_EVENT_GFX_EXPERT_M` | 9,3 | `MOVEMENT_TYPE_FACE_UP` | `DewfordTown_Hall_EventScript_ExpertM` | `0` |
| `LOCALID_DEWFORD_HALL_TWIN` | `OBJ_EVENT_GFX_TWIN` | 5,2 | `MOVEMENT_TYPE_FACE_UP` | `DewfordTown_Hall_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_LITTLE_BOY` | 14,7 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `DewfordTown_Hall_EventScript_LittleBoy` | `0` |
| `LOCALID_DEWFORD_HALL_SCHOOL_KID_M` | `OBJ_EVENT_GFX_SCHOOL_KID_M` | 12,3 | `MOVEMENT_TYPE_FACE_RIGHT` | `DewfordTown_Hall_EventScript_SchoolKidM` | `0` |
| `LOCALID_DEWFORD_HALL_PSYCHIC_M` | `OBJ_EVENT_GFX_PSYCHIC_M` | 15,3 | `MOVEMENT_TYPE_FACE_LEFT` | `DewfordTown_Hall_EventScript_PsychicM` | `0` |
| `` | `OBJ_EVENT_GFX_MANIAC` | 8,6 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `DewfordTown_Hall_EventScript_SludgeBombMan` | `FLAG_HIDE_DEWFORD_HALL_SLUDGE_BOMB_MAN` |

## Warps (2)
- #0 (5,8) → `MAP_DEWFORD_TOWN` warp #0
- #1 (6,8) → `MAP_DEWFORD_TOWN` warp #0

## BG events / signs (2)
- (0,1) [sign] → `DewfordTown_Hall_EventScript_Bookshelf`
- (7,1) [sign] → `DewfordTown_Hall_EventScript_Painting`

## Referenced flags (1)
- `FLAG_RECEIVED_TM_SLUDGE_BOMB`

## Referenced variables (3)
- `VAR_0x8008`
- `VAR_FACING`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_BufferTrendyPhrase`

## Scripts (36)
### DewfordTown_Hall_EventScript_Girl
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
special IsTrendyPhraseBoring
goto_if_eq VAR_RESULT, TRUE, DewfordTown_Hall_EventScript_GirlBoredOfTrend
msgbox DewfordTown_Hall_Text_CantImagineLifeWithoutTrend, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_GirlBoredOfTrend
```
msgbox DewfordTown_Hall_Text_GettingBoredOfTrend, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_Woman
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
msgbox DewfordTown_Hall_Text_TeachingMonAboutTrend, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_Man
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
special BufferDeepLinkPhrase
msgbox DewfordTown_Hall_Text_DeepLinkBetweenXAndY, MSGBOX_YESNO
goto_if_eq VAR_RESULT, YES, DewfordTown_Hall_EventScript_ConfirmTrendLink
goto_if_eq VAR_RESULT, NO, DewfordTown_Hall_EventScript_RejectTrendLink
end
```
### DewfordTown_Hall_EventScript_ConfirmTrendLink
```
msgbox DewfordTown_Hall_Text_MyHunchWasRight, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_RejectTrendLink
```
msgbox DewfordTown_Hall_Text_NotEasyToKeepUp, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_ExpertM
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
msgbox DewfordTown_Hall_Text_TVShowAboutTrend, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DEWFORD_HALL_EXPERT_M, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
release
end
```
### DewfordTown_Hall_EventScript_Twin
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
msgbox DewfordTown_Hall_Text_IsTrendMorePopularAcrossSea, MSGBOX_DEFAULT
closemessage
applymovement LOCALID_DEWFORD_HALL_TWIN, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
release
end
```
### DewfordTown_Hall_EventScript_LittleBoy
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
msgbox DewfordTown_Hall_Text_CollectTrendMerchandise, MSGBOX_DEFAULT
release
end
```
### DewfordTown_Hall_EventScript_Bookshelf
```
lockall
call Common_EventScript_BufferTrendyPhrase
msgbox DewfordTown_Hall_Text_BooksAboutTrend, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_Painting
```
lockall
call Common_EventScript_BufferTrendyPhrase
special GetDewfordHallPaintingNameIndex
switch VAR_RESULT
case 0, DewfordTown_Hall_EventScript_ScreamTitle
case 4, DewfordTown_Hall_EventScript_ScreamTitle
case 1, DewfordTown_Hall_EventScript_SmileTitle
case 5, DewfordTown_Hall_EventScript_ScreamTitle
case 2, DewfordTown_Hall_EventScript_LastTitle
case 6, DewfordTown_Hall_EventScript_LastTitle
case 3, DewfordTown_Hall_EventScript_BirthTitle
case 7, DewfordTown_Hall_EventScript_LastTitle
end
```
### DewfordTown_Hall_EventScript_ScreamTitle
```
msgbox DewfordTown_Hall_Text_TrendsScream, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_SmileTitle
```
msgbox DewfordTown_Hall_Text_TrendsSmile, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_LastTitle
```
msgbox DewfordTown_Hall_Text_LastTrend, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_BirthTitle
```
msgbox DewfordTown_Hall_Text_BirthOfTrend, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_SchoolKidM
```
lockall
setvar VAR_0x8008, 0
goto DewfordTown_Hall_EventScript_DoTrendDebate
end
```
### DewfordTown_Hall_EventScript_PsychicM
```
lockall
setvar VAR_0x8008, 1
goto DewfordTown_Hall_EventScript_DoTrendDebate
end
```
### DewfordTown_Hall_EventScript_DoTrendDebate
```
call Common_EventScript_BufferTrendyPhrase
special GetDewfordHallPaintingNameIndex
switch VAR_RESULT
case 0, DewfordTown_Hall_EventScript_TrendDebate1
case 1, DewfordTown_Hall_EventScript_TrendDebate1
case 2, DewfordTown_Hall_EventScript_TrendDebate2
case 3, DewfordTown_Hall_EventScript_TrendDebate2
case 4, DewfordTown_Hall_EventScript_TrendDebate3
case 5, DewfordTown_Hall_EventScript_TrendDebate3
case 6, DewfordTown_Hall_EventScript_TrendDebate4
case 7, DewfordTown_Hall_EventScript_TrendDebate5
end
```
### DewfordTown_Hall_EventScript_TrendDebate1
```
call DewfordTown_Hall_EventScript_DebateReact1
msgbox DewfordTown_Hall_Text_SawTrendCoolestThing, MSGBOX_DEFAULT
call DewfordTown_Hall_EventScript_DebateReact2
msgbox DewfordTown_Hall_Text_AllegedTrendNotAuthentic, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_TrendDebate2
```
call DewfordTown_Hall_EventScript_DebateReact1
msgbox DewfordTown_Hall_Text_ComposedTrendThemeSong, MSGBOX_DEFAULT
call DewfordTown_Hall_EventScript_DebateReact2
msgbox DewfordTown_Hall_Text_WorkOnYourSinging, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_TrendDebate3
```
call DewfordTown_Hall_EventScript_DebateReact1
msgbox DewfordTown_Hall_Text_OrganizeTrendParty, MSGBOX_DEFAULT
call DewfordTown_Hall_EventScript_DebateReact2
msgbox DewfordTown_Hall_Text_BrilliantIndeed, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_TrendDebate4
```
call DewfordTown_Hall_EventScript_DebateReact1
msgbox DewfordTown_Hall_Text_TrendHasBecomePartOfLife, MSGBOX_DEFAULT
call DewfordTown_Hall_EventScript_DebateReact2
msgbox DewfordTown_Hall_Text_TrendWeighsHeavilyOnMind, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_TrendDebate5
```
call DewfordTown_Hall_EventScript_DebateReact1
msgbox DewfordTown_Hall_Text_IfWeTeamUpWellBeInvincible, MSGBOX_DEFAULT
call DewfordTown_Hall_EventScript_DebateReact2
msgbox DewfordTown_Hall_Text_WellBeTrendDuo, MSGBOX_DEFAULT
releaseall
end
```
### DewfordTown_Hall_EventScript_DontMovePlayer1
```
return
```
### DewfordTown_Hall_EventScript_DebateReact1
```
applymovement LOCALID_DEWFORD_HALL_PSYCHIC_M, DewfordTown_Hall_Movement_PsychicWalkInPlaceLeft
waitmovement 0
goto_if_eq VAR_0x8008, 0, DewfordTown_Hall_EventScript_PlayerReactWest
goto_if_eq VAR_0x8008, 1, DewfordTown_Hall_EventScript_DontMovePlayer2
end
```
### DewfordTown_Hall_EventScript_PlayerReactWest
```
goto_if_eq VAR_FACING, DIR_EAST, DewfordTown_Hall_EventScript_DontMovePlayer1
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### DewfordTown_Hall_EventScript_DontMovePlayer2
```
return
```
### DewfordTown_Hall_EventScript_DebateReact2
```
applymovement LOCALID_DEWFORD_HALL_SCHOOL_KID_M, DewfordTown_Hall_Movement_SchoolKidWalkInPlaceRight
waitmovement 0
goto_if_eq VAR_0x8008, 0, DewfordTown_Hall_EventScript_PlayerReactNorthSouth
goto_if_eq VAR_0x8008, 1, DewfordTown_Hall_EventScript_PlayerReactEast
end
```
### DewfordTown_Hall_EventScript_PlayerReactNorthSouth
```
call_if_eq VAR_FACING, DIR_NORTH, DewfordTown_Hall_EventScript_PlayerWalkInPlaceUp
call_if_eq VAR_FACING, DIR_SOUTH, DewfordTown_Hall_EventScript_PlayerWalkInPlaceDown
return
```
### DewfordTown_Hall_EventScript_PlayerWalkInPlaceUp
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
return
```
### DewfordTown_Hall_EventScript_PlayerWalkInPlaceDown
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
return
```
### DewfordTown_Hall_EventScript_PlayerReactEast
```
goto_if_eq VAR_FACING, DIR_WEST, DewfordTown_Hall_EventScript_DontMovePlayer1
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### DewfordTown_Hall_Movement_PsychicWalkInPlaceLeft
```
walk_in_place_left
step_end
```
### DewfordTown_Hall_Movement_SchoolKidWalkInPlaceRight
```
walk_in_place_right
step_end
```
### DewfordTown_Hall_EventScript_SludgeBombMan
```
lock
faceplayer
call Common_EventScript_BufferTrendyPhrase
goto_if_set FLAG_RECEIVED_TM_SLUDGE_BOMB, DewfordTown_Hall_EventScript_ReceivedSludgeBomb
msgbox DewfordTown_Hall_Text_GiveYouSludgeBomb, MSGBOX_DEFAULT
giveitem ITEM_TM_SLUDGE_BOMB
goto_if_eq VAR_RESULT, FALSE, Common_EventScript_ShowBagIsFull
setflag FLAG_RECEIVED_TM_SLUDGE_BOMB
release
end
```
### DewfordTown_Hall_EventScript_ReceivedSludgeBomb
```
msgbox DewfordTown_Hall_Text_LoveSludgeBombButTrendInToo, MSGBOX_DEFAULT
release
end
```

## Texts (26)
### DewfordTown_Hall_Text_CantImagineLifeWithoutTrend
```
What's in vogue? Why, it has to be\n“{STR_VAR_1}”!\pI can't imagine what life would be like\nwithout “{STR_VAR_1}”!$
```
### DewfordTown_Hall_Text_GettingBoredOfTrend
```
What's in vogue? Why, it has to be\n“{STR_VAR_1}”!\pBut I'm getting kind of bored with it.\pI should look for the next big thing.$
```
### DewfordTown_Hall_Text_TeachingMonAboutTrend
```
I'm teaching my POKéMON about\n“{STR_VAR_1},”\lbut it's not going well.\pIt's a bit too much, I think.$
```
### DewfordTown_Hall_Text_DeepLinkBetweenXAndY
```
I'm studying up on the hip and trendy\n“{STR_VAR_1}” now.\pIs it true that there's a deep link\nbetween “{STR_VAR_1}”\land “{STR_VAR_2}”?$
```
### DewfordTown_Hall_Text_MyHunchWasRight
```
Oh!\nSo, my hunch was right!\pI'm one step closer to being hip and\nhappening, yowza!$
```
### DewfordTown_Hall_Text_NotEasyToKeepUp
```
What?!\nIs that so?!\pIt's not easy for an older fellow like\nme to keep up with trends!$
```
### DewfordTown_Hall_Text_TVShowAboutTrend
```
This whole business about\n“{STR_VAR_1}”…\lIsn't there a TV show on it?$
```
### DewfordTown_Hall_Text_IsTrendMorePopularAcrossSea
```
Across the sea…\pIs “{STR_VAR_1}”\neven more popular?$
```
### DewfordTown_Hall_Text_CollectTrendMerchandise
```
I collect official\n“{STR_VAR_1}”\llicensed merchandise.\pI have official\n“{STR_VAR_1}” DOLLS…\pOfficial “{STR_VAR_1}”\nbrand clothing…\pAnd officially licensed\n“{STR_VAR_1}”\lpicture books.\pHeheh, I own!\nI'm not sharing anything with you!$
```
### DewfordTown_Hall_Text_BooksAboutTrend
```
IDENTIFYING GOOD\n“{STR_VAR_1}” &\lBAD “{STR_VAR_1}”…\pTHE LINK BETWEEN\n“{STR_VAR_1}” AND\lPOKéMON…\pUSEFUL\n“{STR_VAR_1}”…\pIt's neatly jammed with books about\n“{STR_VAR_1}.”$
```
### DewfordTown_Hall_Text_TrendsScream
```
“{STR_VAR_1}'S\nSCREAM” is the title.$
```
### DewfordTown_Hall_Text_TrendsSmile
```
“{STR_VAR_1}'S\nSMILE” is the title.$
```
### DewfordTown_Hall_Text_LastTrend
```
It's titled “THE LAST\n{STR_VAR_1}”.$
```
### DewfordTown_Hall_Text_BirthOfTrend
```
It's titled “THE BIRTH OF\n{STR_VAR_1}”.$
```
### DewfordTown_Hall_Text_SawTrendCoolestThing
```
I saw “{STR_VAR_1}”!\nCool, huh?\pIt's, like, the coolest thing going!\pIt was awesome!\nIt was the real thing, oh yeah!$
```
### DewfordTown_Hall_Text_AllegedTrendNotAuthentic
```
Oh, no, no, no.\pThat alleged\n“{STR_VAR_1}”\lyou claim to have seen--it's not.\pThe authentic article is much…\nHow should I say it?\lSharper, yet more mellow!\pAh, no matter. It's astonishing!$
```
### DewfordTown_Hall_Text_ComposedTrendThemeSong
```
Hey, listen, I composed a theme song\nfor “{STR_VAR_1}.”\p“{STR_VAR_1}”\nis really popular right now.\pOkay, listen!\n… …\pOh!\n{STR_VAR_1}!\pWonderful\n{STR_VAR_1}!$
```
### DewfordTown_Hall_Text_WorkOnYourSinging
```
… …\pI dare say, chap, it would pay for you\nto work on your singing before you\ltrifle yourself with\l“{STR_VAR_1}.”$
```
### DewfordTown_Hall_Text_OrganizeTrendParty
```
Anyway, as I was saying earlier, we\nshould get together and organize a\l“{STR_VAR_1}” party\lon the island.$
```
### DewfordTown_Hall_Text_BrilliantIndeed
```
Oh, a smashing good idea!\pIt will settle once and for all\nwho is the best at\l“{STR_VAR_1}.”\lBrilliant, indeed!\pStarting today, our lives will revolve\naround “{STR_VAR_1}”!$
```
### DewfordTown_Hall_Text_TrendHasBecomePartOfLife
```
I was thinking, though…\pWouldn't you agree that\n“{STR_VAR_1}” has\lgrown from being something trendy to\lbeing a part of our daily lives?$
```
### DewfordTown_Hall_Text_TrendWeighsHeavilyOnMind
```
Beg pardon?\nThat much, what?\pHowever, it's true that\n“{STR_VAR_1}”\lweighs heavily on your mind, whether\lyou're awake or asleep.\pAbsolutely, you're the\n“{STR_VAR_1}”\lPROFESSOR, old sport!$
```
### DewfordTown_Hall_Text_IfWeTeamUpWellBeInvincible
```
If you and me team up as a combo,\nwe'll be invincible when it comes to all\lthings “{STR_VAR_1}”!$
```
### DewfordTown_Hall_Text_WellBeTrendDuo
```
Spot on, my friend!\pWe shall be the\n“{STR_VAR_1}” DUO!\pIsn't that a ripe image?\nHahahah!$
```
### DewfordTown_Hall_Text_GiveYouSludgeBomb
```
For me, SLUDGE BOMB is at the peak\nof popularity. It's the one.\pHunh? You're telling me that you don't\nknow about SLUDGE BOMB?\pThat's outright pitiful.\nI'll give you one.$
```
### DewfordTown_Hall_Text_LoveSludgeBombButTrendInToo
```
I love SLUDGE BOMB.\pBut POKéMON with the move\n“{STR_VAR_1}”\lare in, too.$
```

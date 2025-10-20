# LavaridgeTown

## Metadata
- **id**: `MAP_LAVARIDGE_TOWN`
- **layout**: `LAYOUT_LAVARIDGE_TOWN`
- **music**: `MUS_OLDALE`
- **region_map_section**: `MAPSEC_LAVARIDGE_TOWN`
- **weather**: `WEATHER_SUNNY`
- **map_type**: `MAP_TYPE_TOWN`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Connections
- right (offset -40) → `MAP_ROUTE112`

## Object events (9 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 8,7 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_EventScript_ExpertF` | `0` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 5,1 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_EventScript_ExpertM` | `0` |
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 5,8 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_EventScript_OldMan` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 10,13 | `MOVEMENT_TYPE_WANDER_UP_AND_DOWN` | `LavaridgeTown_EventScript_Twin` | `0` |
| `` | `OBJ_EVENT_GFX_HOT_SPRINGS_OLD_WOMAN` | 4,4 | `MOVEMENT_TYPE_FACE_DOWN_AND_RIGHT` | `LavaridgeTown_EventScript_HotSpringsOldWoman1` | `0` |
| `` | `OBJ_EVENT_GFX_HOT_SPRINGS_OLD_WOMAN` | 5,4 | `MOVEMENT_TYPE_FACE_DOWN_AND_LEFT` | `LavaridgeTown_EventScript_HotSpringsOldWoman2` | `0` |
| `LOCALID_LAVARIDGE_RIVAL_ON_BIKE` | `OBJ_EVENT_GFX_VAR_3` | 6,16 | `MOVEMENT_TYPE_FACE_LEFT` | `0x0` | `FLAG_HIDE_LAVARIDGE_TOWN_RIVAL_ON_BIKE` |
| `LOCALID_LAVARIDGE_RIVAL` | `OBJ_EVENT_GFX_VAR_0` | 12,15 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `FLAG_HIDE_LAVARIDGE_TOWN_RIVAL` |
| `` | `OBJ_EVENT_GFX_EXPERT_F` | 4,7 | `MOVEMENT_TYPE_FACE_DOWN` | `LavaridgeTown_EventScript_EggWoman` | `0` |

## Warps (6)
- #0 (12,15) → `MAP_LAVARIDGE_TOWN_HERB_SHOP` warp #0
- #1 (5,15) → `MAP_LAVARIDGE_TOWN_GYM_1F` warp #0
- #2 (15,5) → `MAP_LAVARIDGE_TOWN_MART` warp #0
- #3 (9,6) → `MAP_LAVARIDGE_TOWN_POKEMON_CENTER_1F` warp #0
- #4 (16,15) → `MAP_LAVARIDGE_TOWN_HOUSE` warp #0
- #5 (9,2) → `MAP_LAVARIDGE_TOWN_POKEMON_CENTER_1F` warp #3

## Coord events / triggers (1)
- (6,3) → `LavaridgeTown_EventScript_HotSpringsTrigger` (if `TRIGGER_RUN_IMMEDIATELY` == `0`)

## BG events / signs (8)
- (14,16) [sign] → `LavaridgeTown_EventScript_HerbShopSign`
- (7,15) [sign] → `LavaridgeTown_EventScript_GymSign`
- (17,5) [sign] → `Common_EventScript_ShowPokemartSign`
- (13,8) [sign] → `LavaridgeTown_EventScript_TownSign`
- (10,6) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (16,5) [sign] → `Common_EventScript_ShowPokemartSign`
- (11,6) [sign] → `Common_EventScript_ShowPokemonCenterSign`
- (4,5) [hidden_item] → ``

## Referenced flags (8)
- `FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY`
- `FLAG_HIDE_LAVARIDGE_TOWN_RIVAL`
- `FLAG_HIDE_MAP_NAME_POPUP`
- `FLAG_HIDE_MT_CHIMNEY_TRAINERS`
- `FLAG_RECEIVED_GO_GOGGLES`
- `FLAG_RECEIVED_LAVARIDGE_EGG`
- `FLAG_VISITED_LAVARIDGE_TOWN`
- `FLAG_WHITEOUT_TO_LAVARIDGE`

## Referenced variables (6)
- `VAR_0x8004`
- `VAR_0x8005`
- `VAR_0x8008`
- `VAR_0x8009`
- `VAR_LAVARIDGE_TOWN_STATE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### data/scripts/rival_graphics.inc
- `Common_EventScript_SetupRivalGfxId`
- `Common_EventScript_SetupRivalOnBikeGfxId`

## Scripts (41)
### LavaridgeTown_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, LavaridgeTown_OnTransition
map_script MAP_SCRIPT_ON_FRAME_TABLE, LavaridgeTown_OnFrame
```
### LavaridgeTown_OnTransition
```
setflag FLAG_VISITED_LAVARIDGE_TOWN
call_if_set FLAG_WHITEOUT_TO_LAVARIDGE, LavaridgeTown_EventScript_ClearLavaridgeWhiteOut
call_if_set FLAG_DEFEATED_EVIL_TEAM_MT_CHIMNEY, LavaridgeTown_EventScript_ShowMtChimneyTrainers
call Common_EventScript_SetupRivalGfxId
call Common_EventScript_SetupRivalOnBikeGfxId
call_if_eq VAR_LAVARIDGE_TOWN_STATE, 1, LavaridgeTown_EventScript_CheckSetRivalPos
call_if_eq VAR_LAVARIDGE_TOWN_STATE, 1, LavaridgeTown_EventScript_HideMapNamePopup
end
```
### LavaridgeTown_EventScript_ClearLavaridgeWhiteOut
```
clearflag FLAG_WHITEOUT_TO_LAVARIDGE
return
```
### LavaridgeTown_EventScript_CheckSetRivalPos
```
getplayerxy VAR_0x8004, VAR_0x8005
goto_if_eq VAR_0x8004, 9, LavaridgeTown_EventScript_SetRivalPos
return
```
### LavaridgeTown_EventScript_SetRivalPos
```
setobjectxyperm LOCALID_LAVARIDGE_RIVAL, 11, 9
setobjectxyperm LOCALID_LAVARIDGE_RIVAL_ON_BIKE, 9, 8
setobjectmovementtype LOCALID_LAVARIDGE_RIVAL_ON_BIKE, MOVEMENT_TYPE_FACE_UP
clearflag FLAG_HIDE_LAVARIDGE_TOWN_RIVAL
return
```
### LavaridgeTown_EventScript_ShowMtChimneyTrainers
```
clearflag FLAG_HIDE_MT_CHIMNEY_TRAINERS
return
```
### LavaridgeTown_EventScript_HideMapNamePopup
```
setflag FLAG_HIDE_MAP_NAME_POPUP
return
```
### LavaridgeTown_OnFrame
```
map_script_2 VAR_LAVARIDGE_TOWN_STATE, 1, LavaridgeTown_EventScript_RivalGiveGoGoggles
```
### LavaridgeTown_EventScript_RivalGiveGoGoggles
```
lockall
getplayerxy VAR_0x8008, VAR_0x8009
call_if_eq VAR_0x8008, 9, LavaridgeTown_EventScript_RivalNoticePlayer
call_if_ne VAR_0x8008, 9, LavaridgeTown_EventScript_RivalExitHerbShop
delay 20
checkplayergender
call_if_eq VAR_RESULT, MALE, LavaridgeTown_EventScript_PlayMayMusic
call_if_eq VAR_RESULT, FEMALE, LavaridgeTown_EventScript_PlayBrendanMusic
call_if_eq VAR_0x8008, 9, LavaridgeTown_EventScript_RivalApproachPlayer1
call_if_ne VAR_0x8008, 9, LavaridgeTown_EventScript_RivalApproachPlayer2
checkplayergender
goto_if_eq VAR_RESULT, MALE, LavaridgeTown_EventScript_MayGiveGoGoggles
goto_if_eq VAR_RESULT, FEMALE, LavaridgeTown_EventScript_BrendanGiveGoGoggles
end
```
### LavaridgeTown_EventScript_MayGiveGoGoggles
```
msgbox LavaridgeTown_Text_MayNiceBadgesTakeThis, MSGBOX_DEFAULT
giveitem ITEM_GO_GOGGLES
setflag FLAG_RECEIVED_GO_GOGGLES
msgbox LavaridgeTown_Text_MayExplainGoGogglesChallengeDad, MSGBOX_DEFAULT
goto LavaridgeTown_EventScript_RivalExit
end
```
### LavaridgeTown_EventScript_BrendanGiveGoGoggles
```
msgbox LavaridgeTown_Text_BrendanNiceBadgesTakeThis, MSGBOX_DEFAULT
giveitem ITEM_GO_GOGGLES
setflag FLAG_RECEIVED_GO_GOGGLES
msgbox LavaridgeTown_Text_BrendanExplainGoGogglesChallengeDad, MSGBOX_DEFAULT
goto LavaridgeTown_EventScript_RivalExit
end
```
### LavaridgeTown_EventScript_RivalExit
```
closemessage
removeobject LOCALID_LAVARIDGE_RIVAL
addobject LOCALID_LAVARIDGE_RIVAL_ON_BIKE
delay 30
call_if_eq VAR_0x8008, 9, LavaridgeTown_EventScript_RivalExit1
call_if_ne VAR_0x8008, 9, LavaridgeTown_EventScript_RivalExit2
removeobject LOCALID_LAVARIDGE_RIVAL_ON_BIKE
setvar VAR_LAVARIDGE_TOWN_STATE, 2
clearflag FLAG_HIDE_MAP_NAME_POPUP
savebgm MUS_DUMMY
fadedefaultbgm
releaseall
end
```
### LavaridgeTown_EventScript_PlayMayMusic
```
playbgm MUS_ENCOUNTER_MAY, TRUE
return
```
### LavaridgeTown_EventScript_PlayBrendanMusic
```
playbgm MUS_ENCOUNTER_BRENDAN, TRUE
return
```
### LavaridgeTown_EventScript_RivalNoticePlayer
```
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
playse SE_PIN
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_Delay48
waitmovement 0
return
```
### LavaridgeTown_EventScript_RivalExitHerbShop
```
opendoor 12, 15
waitdooranim
addobject LOCALID_LAVARIDGE_RIVAL
applymovement LOCALID_LAVARIDGE_RIVAL, LavaridgeTown_Movement_RivalExitHerbShop
waitmovement 0
closedoor 12, 15
waitdooranim
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
playse SE_PIN
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_LAVARIDGE_RIVAL, Common_Movement_Delay48
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### LavaridgeTown_EventScript_RivalApproachPlayer1
```
applymovement LOCALID_LAVARIDGE_RIVAL, LavaridgeTown_Movement_RivalApproachPlayer1
waitmovement 0
return
```
### LavaridgeTown_EventScript_RivalApproachPlayer2
```
applymovement LOCALID_LAVARIDGE_RIVAL, LavaridgeTown_Movement_RivalApproachPlayer2
waitmovement 0
return
```
### LavaridgeTown_EventScript_RivalExit1
```
applymovement LOCALID_PLAYER, LavaridgeTown_Movement_PlayerWatchRivalExit
applymovement LOCALID_LAVARIDGE_RIVAL_ON_BIKE, LavaridgeTown_Movement_RivalExit1
waitmovement 0
return
```
### LavaridgeTown_EventScript_RivalExit2
```
applymovement LOCALID_LAVARIDGE_RIVAL_ON_BIKE, LavaridgeTown_Movement_RivalExit2
waitmovement 0
return
```
### LavaridgeTown_Movement_RivalExit2
```
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
walk_fast_up
step_end
```
### LavaridgeTown_Movement_PlayerWatchRivalExit
```
delay_16
delay_8
walk_in_place_faster_right
step_end
```
### LavaridgeTown_Movement_RivalExit1
```
walk_fast_down
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
walk_fast_right
step_end
```
### LavaridgeTown_Movement_RivalApproachPlayer2
```
walk_left
walk_left
walk_left
walk_left
walk_left
walk_left
step_end
```
### LavaridgeTown_Movement_RivalApproachPlayer1
```
walk_left
walk_left
walk_up
step_end
```
### LavaridgeTown_Movement_RivalExitHerbShop
```
walk_down
step_end
```
### LavaridgeTown_EventScript_HotSpringsTrigger
```
specialvar VAR_RESULT, GetPlayerFacingDirection
goto_if_eq VAR_RESULT, DIR_SOUTH, LavaridgeTown_EventScript_EnteredHotSprings
end
```
### LavaridgeTown_EventScript_EnteredHotSprings
```
incrementgamestat GAME_STAT_ENTERED_HOT_SPRINGS
end
```
### LavaridgeTown_EventScript_ExpertM
```
msgbox LavaridgeTown_Text_HotSpringsNeverRunDry, MSGBOX_NPC
end
```
### LavaridgeTown_EventScript_OldMan
```
msgbox LavaridgeTown_Text_PokemonNippedBackside, MSGBOX_SIGN
end
```
### LavaridgeTown_EventScript_Twin
```
msgbox LavaridgeTown_Text_BatheInHotSpringsEveryDay, MSGBOX_NPC
end
```
### LavaridgeTown_EventScript_HotSpringsOldWoman1
```
msgbox LavaridgeTown_Text_IfPokemonInHotSprings, MSGBOX_NPC
end
```
### LavaridgeTown_EventScript_HotSpringsOldWoman2
```
msgbox LavaridgeTown_Text_HotSpringsClaims, MSGBOX_NPC
end
```
### LavaridgeTown_EventScript_ExpertF
```
msgbox LavaridgeTown_Text_OhYouLikeHotSprings, MSGBOX_NPC
end
```
### LavaridgeTown_EventScript_EggWoman
```
lock
faceplayer
goto_if_set FLAG_RECEIVED_LAVARIDGE_EGG, LavaridgeTown_EventScript_ReceivedEgg
msgbox LavaridgeTown_Text_HaveEggWillYouTakeIt, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, LavaridgeTown_EventScript_DeclineEgg
getpartysize
goto_if_eq VAR_RESULT, PARTY_SIZE, LavaridgeTown_EventScript_NoRoomForEgg
msgbox LavaridgeTown_Text_HopeYoullWalkPlentyWithEgg, MSGBOX_DEFAULT
setflag FLAG_RECEIVED_LAVARIDGE_EGG
playfanfare MUS_OBTAIN_ITEM
message LavaridgeTown_Text_ReceivedTheEgg
waitfanfare
giveegg SPECIES_WYNAUT
release
end
```
### LavaridgeTown_EventScript_ReceivedEgg
```
msgbox LavaridgeTown_Text_EverySoOftenEggFoundAtDayCare, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_EventScript_NoRoomForEgg
```
msgbox LavaridgeTown_Text_NoRoomForThisEgg, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_EventScript_DeclineEgg
```
msgbox LavaridgeTown_Text_AsYouWishThen, MSGBOX_DEFAULT
release
end
```
### LavaridgeTown_EventScript_TownSign
```
msgbox LavaridgeTown_Text_TownSign, MSGBOX_SIGN
end
```
### LavaridgeTown_EventScript_GymSign
```
msgbox LavaridgeTown_Text_GymSign, MSGBOX_SIGN
end
```
### LavaridgeTown_EventScript_HerbShopSign
```
msgbox LavaridgeTown_Text_HerbShopSign, MSGBOX_SIGN
end
```

## Texts (19)
### LavaridgeTown_Text_MayNiceBadgesTakeThis
```
MAY: {PLAYER}{KUN}! Long time no see!\pOh? While I visited the hot springs,\nyou got the LAVARIDGE GYM BADGE.\pYou must have collected\ngood POKéMON…\lNo, I believe you raised some.\pI guess it would be okay for you to\nhave this.$
```
### LavaridgeTown_Text_MayExplainGoGogglesChallengeDad
```
MAY: With those GO-GOGGLES, you'll\nhave no trouble getting through the\ldesert near ROUTE 111.\pBut, wow, {PLAYER}{KUN}…\nChallenging GYMS…\pYou're trying hard because you don't\nwant to lose to me, I bet!\p{PLAYER}{KUN}, I think I should challenge\nyour dad in PETALBURG GYM.\pSee you again!$
```
### LavaridgeTown_Text_BrendanNiceBadgesTakeThis
```
BRENDAN: {PLAYER}, hey, it's been a while.\nHow's it going?\pHmm…\nThat's a decent collection of BADGES.\pAll right, then.\nYou may as well have this.$
```
### LavaridgeTown_Text_BrendanExplainGoGogglesChallengeDad
```
BRENDAN: Keep those with you if you're\nplanning on going into that desert near\lROUTE 111.\pThere should be some POKéMON that\nare exclusively desert-dwellers.\lYou might look around for those.\pAs for me…\nI'm considering challenging NORMAN,\lthe GYM LEADER of PETALBURG.\pUnlike you, {PLAYER}, your dad looks like\nhe really is tough.\pSee you around!$
```
### LavaridgeTown_Text_HaveEggWillYouTakeIt
```
I have here an EGG.\pI'd hoped to hatch it by covering it in\nhot sand by the hot springs.\lBut that doesn't seem to be enough…\pI've heard it would be best if it were\nkept together with POKéMON and\lcarried about.\pYou are a TRAINER, yes?\nAnd your POKéMON radiate vitality.\pSo, what say you?\nWill you take this EGG to hatch?$
```
### LavaridgeTown_Text_HopeYoullWalkPlentyWithEgg
```
Good! I hope you'll walk plenty with\nthis here EGG!$
```
### LavaridgeTown_Text_ReceivedTheEgg
```
{PLAYER} received the EGG.$
```
### LavaridgeTown_Text_NoRoomForThisEgg
```
Oh? You've too many POKéMON.\nThere's no room for this EGG…$
```
### LavaridgeTown_Text_AsYouWishThen
```
As you wish, then…\pIf you have a change of heart about\nhatching this EGG, I will be here.$
```
### LavaridgeTown_Text_EverySoOftenEggFoundAtDayCare
```
Every so often, an EGG will be found at\nthe POKéMON DAY CARE.\pOr at least that's how the rumor goes.$
```
### LavaridgeTown_Text_HotSpringsNeverRunDry
```
We draw as much hot water as we need,\nand yet the hot springs never run dry.\pIsn't it magical?\pThese hot springs appear near active\nvolcanoes. Veins of water under the\lground are heated by magma to well up\las hot springs.$
```
### LavaridgeTown_Text_PokemonNippedBackside
```
Being buried in this hot sand is…\nSigh…\pSo warm and heavenly…\pEh? Gyaah! Ouch!\pA POKéMON nipped my backside!$
```
### LavaridgeTown_Text_OhYouLikeHotSprings
```
Oh, you like hot springs, do you?\pThat's surprising for one as young\nas you.$
```
### LavaridgeTown_Text_BatheInHotSpringsEveryDay
```
I bathe in the hot springs every day.\pI want to become a beautiful and strong\nGYM LEADER like FLANNERY.$
```
### LavaridgeTown_Text_IfPokemonInHotSprings
```
If people put POKéMON in hot springs,\nit might be seriously strange.\pWhy, it might be an electric bath, or\na bubble bath, or even a lava bath…$
```
### LavaridgeTown_Text_HotSpringsClaims
```
They're claiming that these hot springs\nare good for calming nervous tension,\lrelieving aching muscles, solving\lromantic problems, and attracting\lmoney…$
```
### LavaridgeTown_Text_TownSign
```
LAVARIDGE TOWN\p“POKéMON CENTER HOT SPRINGS\nAn excellent place for relaxing!”$
```
### LavaridgeTown_Text_GymSign
```
LAVARIDGE TOWN POKéMON GYM\nLEADER: FLANNERY\l“One with a fiery passion that burns!”$
```
### LavaridgeTown_Text_HerbShopSign
```
POKéMON HERB SHOP\n“Bitter taste--better cure!”$
```

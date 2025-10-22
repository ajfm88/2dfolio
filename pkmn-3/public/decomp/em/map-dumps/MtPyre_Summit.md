# MtPyre_Summit

## Metadata
- **id**: `MAP_MT_PYRE_SUMMIT`
- **layout**: `LAYOUT_MT_PYRE_SUMMIT`
- **music**: `MUS_MT_PYRE_EXTERIOR`
- **region_map_section**: `MAPSEC_MT_PYRE`
- **weather**: `WEATHER_FOG_HORIZONTAL`
- **map_type**: `MAP_TYPE_ROUTE`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `True`
- **allow_cycling**: `True`
- **allow_running**: `True`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_OLD_MAN` | 22,5 | `MOVEMENT_TYPE_FACE_DOWN` | `MtPyre_Summit_EventScript_OldMan` | `0` |
| `LOCALID_MT_PYRE_SUMMIT_ARCHIE` | `OBJ_EVENT_GFX_ARCHIE` | 23,6 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_MT_PYRE_SUMMIT_ARCHIE` |
| `LOCALID_MT_PYRE_SUMMIT_OLD_LADY` | `OBJ_EVENT_GFX_EXPERT_F` | 23,5 | `MOVEMENT_TYPE_FACE_DOWN` | `MtPyre_Summit_EventScript_OldLady` | `0` |
| `LOCALID_MT_PYRE_SUMMIT_GRUNT_1` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 21,15 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtPyre_Summit_EventScript_Grunt1` | `FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA` |
| `LOCALID_MT_PYRE_SUMMIT_GRUNT_2` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 25,18 | `MOVEMENT_TYPE_FACE_LEFT` | `MtPyre_Summit_EventScript_Grunt2` | `FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA` |
| `LOCALID_MT_PYRE_SUMMIT_GRUNT_3` | `OBJ_EVENT_GFX_AQUA_MEMBER_M` | 21,11 | `MOVEMENT_TYPE_FACE_RIGHT` | `MtPyre_Summit_EventScript_Grunt3` | `FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA` |
| `LOCALID_MT_PYRE_SUMMIT_GRUNT_4` | `OBJ_EVENT_GFX_AQUA_MEMBER_F` | 25,11 | `MOVEMENT_TYPE_FACE_LEFT` | `MtPyre_Summit_EventScript_Grunt4` | `FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA` |
| `LOCALID_MT_PYRE_SUMMIT_MAXIE` | `OBJ_EVENT_GFX_MAXIE` | 23,6 | `MOVEMENT_TYPE_FACE_UP` | `0x0` | `FLAG_HIDE_MT_PYRE_SUMMIT_MAXIE` |

## Warps (3)
- #0 (22,31) → `MAP_MT_PYRE_EXTERIOR` warp #1
- #1 (23,31) → `MAP_MT_PYRE_EXTERIOR` warp #1
- #2 (24,31) → `MAP_MT_PYRE_EXTERIOR` warp #1

## Coord events / triggers (6)
- (22,7) → `MtPyre_Summit_EventScript_TeamAquaTrigger0` (if `VAR_MT_PYRE_STATE` == `0`)
- (23,7) → `MtPyre_Summit_EventScript_TeamAquaTrigger1` (if `VAR_MT_PYRE_STATE` == `0`)
- (24,7) → `MtPyre_Summit_EventScript_TeamAquaTrigger2` (if `VAR_MT_PYRE_STATE` == `0`)
- (22,9) → `MtPyre_Summit_EventScript_ArchieMaxieTrigger0` (if `VAR_MT_PYRE_STATE` == `2`)
- (23,9) → `MtPyre_Summit_EventScript_ArchieMaxieTrigger1` (if `VAR_MT_PYRE_STATE` == `2`)
- (24,9) → `MtPyre_Summit_EventScript_ArchieMaxieTrigger2` (if `VAR_MT_PYRE_STATE` == `2`)

## BG events / signs (2)
- (9,25) [hidden_item] → ``
- (37,7) [hidden_item] → ``

## Referenced flags (7)
- `FLAG_HIDE_JAGGED_PASS_MAGMA_GUARD`
- `FLAG_HIDE_MT_PYRE_SUMMIT_ARCHIE`
- `FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA`
- `FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN`
- `FLAG_RECEIVED_RED_OR_BLUE_ORB`
- `FLAG_RETURNED_RED_OR_BLUE_ORB`
- `FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE`

## Referenced variables (3)
- `VAR_0x8008`
- `VAR_MT_PYRE_STATE`
- `VAR_RESULT`

## Scripts (59)
### MtPyre_Summit_MapScripts
```
map_script MAP_SCRIPT_ON_TRANSITION, MtPyre_Summit_OnTransition
```
### MtPyre_Summit_OnTransition
```
call_if_eq VAR_MT_PYRE_STATE, 2, MtPyre_Summit_EventScript_SetArchieMaxiePositions
end
```
### MtPyre_Summit_EventScript_SetArchieMaxiePositions
```
setobjectxyperm LOCALID_MT_PYRE_SUMMIT_MAXIE, 23, 6
setobjectxyperm LOCALID_MT_PYRE_SUMMIT_ARCHIE, 22, 6
end
```
### MtPyre_Summit_EventScript_TeamAquaTrigger0
```
lockall
setvar VAR_0x8008, 0
goto MtPyre_Summit_EventScript_TeamAquaExits
end
```
### MtPyre_Summit_EventScript_TeamAquaTrigger1
```
lockall
setvar VAR_0x8008, 1
goto MtPyre_Summit_EventScript_TeamAquaExits
end
```
### MtPyre_Summit_EventScript_TeamAquaTrigger2
```
lockall
setvar VAR_0x8008, 2
goto MtPyre_Summit_EventScript_TeamAquaExits
end
```
### MtPyre_Summit_EventScript_TeamAquaExits
```
playbgm MUS_ENCOUNTER_AQUA, FALSE
applymovement LOCALID_PLAYER, Common_Movement_FaceUp
waitmovement 0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, Common_Movement_WalkInPlaceFasterDown
waitmovement 0
delay 50
call_if_eq VAR_0x8008, 0, MtPyre_Summit_EventScript_ArchieFacePlayer0
call_if_eq VAR_0x8008, 1, MtPyre_Summit_EventScript_ArchieFacePlayer1
call_if_eq VAR_0x8008, 2, MtPyre_Summit_EventScript_ArchieFacePlayer2
msgbox MtPyre_Summit_Text_ArchieWeGotTheOrbLetsGo, MSGBOX_DEFAULT
closemessage
fadescreen FADE_TO_BLACK
removeobject LOCALID_MT_PYRE_SUMMIT_ARCHIE
removeobject LOCALID_MT_PYRE_SUMMIT_GRUNT_1
removeobject LOCALID_MT_PYRE_SUMMIT_GRUNT_2
removeobject LOCALID_MT_PYRE_SUMMIT_GRUNT_3
removeobject LOCALID_MT_PYRE_SUMMIT_GRUNT_4
setflag FLAG_HIDE_MT_PYRE_SUMMIT_ARCHIE
setflag FLAG_HIDE_MT_PYRE_SUMMIT_TEAM_AQUA
fadedefaultbgm
fadescreen FADE_FROM_BLACK
delay 20
setvar VAR_MT_PYRE_STATE, 1
call_if_eq VAR_0x8008, 0, MtPyre_Summit_EventScript_OldLadyApproachPlayer0
call_if_eq VAR_0x8008, 1, MtPyre_Summit_EventScript_OldLadyApproachPlayer1
call_if_eq VAR_0x8008, 2, MtPyre_Summit_EventScript_OldLadyApproachPlayer2
msgbox MtPyre_Summit_Text_BothOrbsTakenMagmaLeftThis, MSGBOX_DEFAULT
giveitem ITEM_MAGMA_EMBLEM
setflag FLAG_RECEIVED_RED_OR_BLUE_ORB
setflag FLAG_HIDE_JAGGED_PASS_MAGMA_GUARD
releaseall
end
```
### MtPyre_Summit_EventScript_ArchieFacePlayer0
```
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieFacePlayer0
waitmovement 0
return
```
### MtPyre_Summit_EventScript_ArchieFacePlayer1
```
return
```
### MtPyre_Summit_EventScript_ArchieFacePlayer2
```
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieFacePlayer2
waitmovement 0
return
```
### MtPyre_Summit_EventScript_OldLadyApproachPlayer0
```
applymovement LOCALID_MT_PYRE_SUMMIT_OLD_LADY, MtPyre_Summit_Movement_OldLadyApproachPlayer0
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### MtPyre_Summit_EventScript_OldLadyApproachPlayer1
```
applymovement LOCALID_MT_PYRE_SUMMIT_OLD_LADY, MtPyre_Summit_Movement_OldLadyApproachPlayer1
waitmovement 0
return
```
### MtPyre_Summit_EventScript_OldLadyApproachPlayer2
```
applymovement LOCALID_MT_PYRE_SUMMIT_OLD_LADY, MtPyre_Summit_Movement_OldLadyApproachPlayer2
waitmovement 0
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterLeft
waitmovement 0
return
```
### MtPyre_Summit_Movement_OldLadyApproachPlayer0
```
walk_down
walk_down
walk_in_place_faster_left
step_end
```
### MtPyre_Summit_Movement_OldLadyApproachPlayer1
```
walk_down
step_end
```
### MtPyre_Summit_Movement_OldLadyApproachPlayer2
```
walk_down
walk_down
walk_in_place_faster_right
step_end
```
### MtPyre_Summit_Movement_ArchieFacePlayer0
```
walk_left
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_Movement_ArchieFacePlayer2
```
walk_right
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_EventScript_OldMan
```
lock
faceplayer
goto_if_set FLAG_SOOTOPOLIS_ARCHIE_MAXIE_LEAVE, MtPyre_Summit_EventScript_OldManAfterRayquaza
msgbox MtPyre_Summit_Text_WillYouHearOutMyTale, MSGBOX_YESNO
call_if_eq VAR_RESULT, YES, MtPyre_Summit_EventScript_OldManTale
call_if_eq VAR_RESULT, NO, MtPyre_Summit_EventScript_DeclineOldManTale
release
end
```
### MtPyre_Summit_EventScript_OldManAfterRayquaza
```
msgbox MtPyre_Summit_Text_HearTheNewLegendOfHoenn, MSGBOX_YESNO
call_if_eq VAR_RESULT, YES, MtPyre_Summit_EventScript_OldManNewTale
call_if_eq VAR_RESULT, NO, MtPyre_Summit_EventScript_DeclineOldManTale
release
end
```
### MtPyre_Summit_EventScript_OldManTale
```
msgbox MtPyre_Summit_Text_GroudonKyogreTale, MSGBOX_DEFAULT
return
```
### MtPyre_Summit_EventScript_DeclineOldManTale
```
msgbox MtPyre_Summit_Text_WellThatTooIsFine, MSGBOX_DEFAULT
return
```
### MtPyre_Summit_EventScript_OldManNewTale
```
msgbox MtPyre_Summit_Text_HoennTrioTale, MSGBOX_DEFAULT
return
```
### MtPyre_Summit_EventScript_OldLady
```
lock
faceplayer
goto_if_set FLAG_RETURNED_RED_OR_BLUE_ORB, MtPyre_Summit_EventScript_OldLadyAfterOrbsReturned
call_if_ge VAR_MT_PYRE_STATE, 3, MtPyre_Summit_EventScript_OldLadyOrbsReturned
goto_if_set FLAG_KYOGRE_ESCAPED_SEAFLOOR_CAVERN, MtPyre_Summit_EventScript_OldLadyLegendariesAwake
msgbox MtPyre_Summit_Text_OrbsHaveBeenTaken, MSGBOX_DEFAULT
release
end
```
### MtPyre_Summit_EventScript_OldLadyOrbsReturned
```
msgbox MtPyre_Summit_Text_ThoseTwoMenReturnedOrbs, MSGBOX_DEFAULT
setflag FLAG_RETURNED_RED_OR_BLUE_ORB
release
end
```
### MtPyre_Summit_EventScript_OldLadyLegendariesAwake
```
msgbox MtPyre_Summit_Text_GroudonKyogreAwakened, MSGBOX_DEFAULT
release
end
```
### MtPyre_Summit_EventScript_OldLadyAfterOrbsReturned
```
msgbox MtPyre_Summit_Text_SuperAncientPokemonTaughtUs, MSGBOX_DEFAULT
release
end
```
### MtPyre_Summit_EventScript_ArchieMaxieTrigger0
```
lockall
setvar VAR_0x8008, 0
goto MtPyre_Summit_EventScript_ArchieMaxieReturnOrbs
end
```
### MtPyre_Summit_EventScript_ArchieMaxieTrigger1
```
lockall
setvar VAR_0x8008, 1
goto MtPyre_Summit_EventScript_ArchieMaxieReturnOrbs
end
```
### MtPyre_Summit_EventScript_ArchieMaxieTrigger2
```
lockall
setvar VAR_0x8008, 2
goto MtPyre_Summit_EventScript_ArchieMaxieReturnOrbs
end
```
### MtPyre_Summit_EventScript_ArchieMaxieReturnOrbs
```
applymovement LOCALID_PLAYER, Common_Movement_WalkInPlaceFasterUp
waitmovement 0
delay 60
call_if_eq VAR_0x8008, 0, MtPyre_Summit_EventScript_ArchieMaxieBeginExit0
call_if_eq VAR_0x8008, 1, MtPyre_Summit_EventScript_ArchieMaxieBeginExit1
call_if_eq VAR_0x8008, 2, MtPyre_Summit_EventScript_ArchieMaxieBeginExit2
playse SE_PIN
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, Common_Movement_ExclamationMark
waitmovement 0
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, Common_Movement_Delay48
waitmovement 0
delay 30
call_if_eq VAR_0x8008, 0, MtPyre_Summit_EventScript_MaxieApproachPlayer0
call_if_eq VAR_0x8008, 1, MtPyre_Summit_EventScript_MaxieApproachPlayer1
call_if_eq VAR_0x8008, 2, MtPyre_Summit_EventScript_MaxieApproachPlayer2
msgbox MtPyre_Summit_Text_MaxieSilence, MSGBOX_DEFAULT
closemessage
call_if_eq VAR_0x8008, 0, MtPyre_Summit_EventScript_MaxieApproachArchie0
call_if_eq VAR_0x8008, 1, MtPyre_Summit_EventScript_MaxieApproachArchie1
call_if_eq VAR_0x8008, 2, MtPyre_Summit_EventScript_MaxieApproachArchie2
delay 30
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieExit
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieExit
waitmovement 0
removeobject LOCALID_MT_PYRE_SUMMIT_ARCHIE
removeobject LOCALID_MT_PYRE_SUMMIT_MAXIE
setvar VAR_MT_PYRE_STATE, 3
releaseall
end
```
### MtPyre_Summit_EventScript_ArchieMaxieBeginExit0
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieExit
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieExit
waitmovement 0
return
```
### MtPyre_Summit_EventScript_ArchieMaxieBeginExit1
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit1
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieExit
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieExit
waitmovement 0
return
```
### MtPyre_Summit_EventScript_ArchieMaxieBeginExit2
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit2
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieExit
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieExit
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachPlayer0
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerFaceMaxie0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachPlayer0
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachPlayer1
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerFaceMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachPlayer1
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachPlayer2
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerFaceMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, MtPyre_Summit_Movement_ArchieWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachPlayer2
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachArchie0
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachArchie0
waitmovement 0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachArchie1
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachArchie1
waitmovement 0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### MtPyre_Summit_EventScript_MaxieApproachArchie2
```
applymovement LOCALID_PLAYER, MtPyre_Summit_Movement_PlayerWatchMaxie
applymovement LOCALID_MT_PYRE_SUMMIT_MAXIE, MtPyre_Summit_Movement_MaxieApproachArchie2
waitmovement 0
applymovement LOCALID_MT_PYRE_SUMMIT_ARCHIE, Common_Movement_WalkInPlaceFasterRight
waitmovement 0
return
```
### MtPyre_Summit_Movement_PlayerFaceMaxie0
```
delay_16
delay_16
walk_in_place_faster_right
step_end
```
### MtPyre_Summit_Movement_PlayerFaceMaxie
```
delay_16
delay_16
walk_in_place_faster_left
step_end
```
### MtPyre_Summit_Movement_ArchieExit
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtPyre_Summit_Movement_MaxieExit
```
walk_down
walk_down
walk_down
walk_down
walk_down
walk_down
step_end
```
### MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit0
```
delay_16
delay_8
walk_left
walk_in_place_faster_right
delay_16
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit1
```
delay_16
delay_8
walk_right
walk_in_place_faster_left
delay_16
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_Movement_PlayerWatchArchieMaxieExit2
```
delay_16
delay_8
walk_in_place_faster_left
delay_16
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_Movement_MaxieApproachPlayer0
```
walk_up
walk_up
walk_up
walk_left
step_end
```
### MtPyre_Summit_Movement_MaxieApproachPlayer1
```
walk_up
walk_up
walk_up
walk_in_place_faster_right
step_end
```
### MtPyre_Summit_Movement_MaxieApproachPlayer2
```
walk_up
walk_up
walk_up
walk_in_place_faster_right
step_end
```
### MtPyre_Summit_Movement_ArchieWatchMaxie
```
delay_16
walk_in_place_faster_up
step_end
```
### MtPyre_Summit_Movement_PlayerWatchMaxie
```
delay_16
walk_in_place_faster_down
step_end
```
### MtPyre_Summit_Movement_MaxieApproachArchie0
```
walk_down
walk_right
walk_down
walk_down
walk_in_place_faster_left
step_end
```
### MtPyre_Summit_Movement_MaxieApproachArchie1
```
walk_down
walk_down
walk_down
walk_in_place_faster_left
step_end
```
### MtPyre_Summit_Movement_MaxieApproachArchie2
```
walk_down
walk_down
walk_down
walk_in_place_faster_left
step_end
```
### MtPyre_Summit_EventScript_Grunt1
```
trainerbattle_single TRAINER_GRUNT_MT_PYRE_1, MtPyre_Summit_Text_Grunt1Intro, MtPyre_Summit_Text_Grunt1Defeat
msgbox MtPyre_Summit_Text_Grunt1PostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_Summit_EventScript_Grunt2
```
trainerbattle_single TRAINER_GRUNT_MT_PYRE_2, MtPyre_Summit_Text_Grunt2Intro, MtPyre_Summit_Text_Grunt2Defeat
msgbox MtPyre_Summit_Text_Grunt2PostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_Summit_EventScript_Grunt3
```
trainerbattle_single TRAINER_GRUNT_MT_PYRE_3, MtPyre_Summit_Text_Grunt3Intro, MtPyre_Summit_Text_Grunt3Defeat
msgbox MtPyre_Summit_Text_Grunt3PostBattle, MSGBOX_AUTOCLOSE
end
```
### MtPyre_Summit_EventScript_Grunt4
```
trainerbattle_single TRAINER_GRUNT_MT_PYRE_4, MtPyre_Summit_Text_Grunt4Intro, MtPyre_Summit_Text_Grunt4Defeat
msgbox MtPyre_Summit_Text_Grunt4PostBattle, MSGBOX_AUTOCLOSE
end
```

## Texts (24)
### MtPyre_Summit_Text_Grunt1Intro
```
No! Those TEAM MAGMA goons got\nhere ahead of us!\pWe can't fall behind!$
```
### MtPyre_Summit_Text_Grunt1Defeat
```
I thought you were one of the MAGMAS\nwho happened to come back…$
```
### MtPyre_Summit_Text_Grunt1PostBattle
```
Yeah, so you are strong…\nBut there're a lot of us!$
```
### MtPyre_Summit_Text_Grunt2Intro
```
Hah!\nToo bad for you!\pIf you came earlier, you only would've\nhad to battle the wimpy TEAM MAGMA.\pBut since you arrived now, you have\nto take on us toughies!$
```
### MtPyre_Summit_Text_Grunt2Defeat
```
Urgh… I should've let you take on\nTEAM MAGMA first…$
```
### MtPyre_Summit_Text_Grunt2PostBattle
```
You don't know anything!\nSo why are you messing with us?$
```
### MtPyre_Summit_Text_Grunt3Intro
```
You…\nWe saw you at MT. CHIMNEY.\pYou don't belong to either TEAM,\nso why would you be here?$
```
### MtPyre_Summit_Text_Grunt3Defeat
```
If you're going to mess with anyone,\nlet it be TEAM MAGMA…$
```
### MtPyre_Summit_Text_Grunt3PostBattle
```
Heh, it doesn't matter!\nWe bought ourselves some time!\pThe BOSS should have snatched what\nhe was after!$
```
### MtPyre_Summit_Text_Grunt4Intro
```
Oh, I know!\nYou tried to join TEAM MAGMA,\lbut they wouldn't have you!\pWell, don't think that we'll let you\njoin our TEAM AQUA!$
```
### MtPyre_Summit_Text_Grunt4Defeat
```
If you want to join TEAM AQUA that\nbadly, we can consider it…$
```
### MtPyre_Summit_Text_Grunt4PostBattle
```
We have a great combination going\nwith us members and our leader.$
```
### MtPyre_Summit_Text_ArchieWeGotTheOrbLetsGo
```
ARCHIE: TEAM MAGMA's MAXIE got ahead\nof us, but we also got what we wanted.\pThe RED ORB preserved at MT. PYRE…\nI, ARCHIE, now have it in my possession!\pFufufu… Now we can bring our ultimate\nobjective to fruition!\pOkay, TEAM!\nWe're pulling out!$
```
### MtPyre_Summit_Text_BothOrbsTakenMagmaLeftThis
```
Oh, no…\nThis cannot happen…\pNot only the BLUE ORB, but even\nthe RED ORB has been taken…\pThe BLUE ORB and RED ORB must never\nbe separated. They belong together.\pWhat are those men trying to do with\nthe two ORBS?\p… … … … … …\n… … … … … …\pOh, yes. Was it TEAM MAGMA who came\nand took the BLUE ORB first?\pWell, in their haste, they left this\nbehind.\pI couldn't imagine what exactly it\ncould be.\pI would like you to have it.\nPerhaps it will be useful in some way.$
```
### MtPyre_Summit_Text_OrbsHaveBeenTaken
```
The BLUE ORB and RED ORB taken by\nthose sinister men…\pThey must never be apart…\nI fear something terrible will happen…$
```
### MtPyre_Summit_Text_GroudonKyogreAwakened
```
Oh, my goodness…\pYou say that both GROUDON and KYOGRE\nhave been awakened?\pIt is said that the BLUE ORB and\nthe RED ORB quelled the rage of\lthe two POKéMON…\pIt is also said that the true owner\nof the ORBS still exists.\pHowever, no one knows who, or what\nexactly, the ORBS belong to.\pIt could be a human, or perhaps\na POKéMON, but no one knows.$
```
### MtPyre_Summit_Text_ThoseTwoMenReturnedOrbs
```
The two men who took the ORBS came\nback to return them on their own.\pThose men…\nPerhaps they are not so evil after all…$
```
### MtPyre_Summit_Text_SuperAncientPokemonTaughtUs
```
The embodiments of the land, sea,\nand the sky…\pThat is said to be the identities of\nthe super-ancient POKéMON…\pIn the same way that we humans and\nPOKéMON have life, our world, too,\lis alive…\pThe super-ancient POKéMON have\ntaught us that…$
```
### MtPyre_Summit_Text_WillYouHearOutMyTale
```
MT. PYRE is where we calm the spirits\nof POKéMON that have passed on…\pThis is a high place where one can\nsee all of HOENN…\pThe disembodied spirits of POKéMON\nmust find solace here…\pIs it coincidence that you are here…\pWill you hear out my tale? A tale long\ntold in the HOENN region?$
```
### MtPyre_Summit_Text_GroudonKyogreTale
```
It happened long, long ago…\pThe world was wracked by a ferocious\nclash between the POKéMON of the land\land the POKéMON of the sea…\pThe POKéMON of the land raised\nmountains and created continents…\pThe POKéMON of the sea raised huge\nwaves and carved out oceans…\pTheir fierce duel raged without end.\pThe world was engulfed in massive\ninfernos and vicious storms.\pThe BLUE ORB and the RED ORB brought\nan end to the calamity.\pLight poured from the two ORBS and\nbecalmed the enraged adversaries.\pThe pair, made docile, dove deep into\nthe sea where eventually they\ldisappeared…$
```
### MtPyre_Summit_Text_WellThatTooIsFine
```
I see…\nWell, that, too, is fine…$
```
### MtPyre_Summit_Text_MaxieSilence
```
MAXIE: {PLAYER}…\p… … … … … …\n… … … … … …$
```
### MtPyre_Summit_Text_HearTheNewLegendOfHoenn
```
It is my role to pass on the legends\nof HOENN to future generations.\pAnd the crisis that just ended in\nSOOTOPOLIS rewrote a legend…\pHave you the time to hear the new\nlegend of HOENN?$
```
### MtPyre_Summit_Text_HoennTrioTale
```
It happened long, long ago…\pThe world was wracked by a ferocious\nclash between the POKéMON of the land\land the POKéMON of the sea…\pThe POKéMON of the land raised\nmountains and created continents…\pThe POKéMON of the sea raised huge\nwaves and carved out oceans…\pTheir fierce duel raged without end.\pThe world was engulfed in massive\nfires and vicious storms.\pIt was then that the POKéMON of\nthe sky descended from a storm.\pThe POKéMON, shining a vivid green,\nbecalmed the two enraged POKéMON.\pThen, its duty done, the green POKéMON\nflew off into the wild blue yonder…$
```

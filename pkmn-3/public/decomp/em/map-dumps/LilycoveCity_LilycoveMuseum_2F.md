# LilycoveCity_LilycoveMuseum_2F

## Metadata
- **id**: `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F`
- **layout**: `LAYOUT_LILYCOVE_CITY_LILYCOVE_MUSEUM_2F`
- **music**: `MUS_LILYCOVE_MUSEUM`
- **region_map_section**: `MAPSEC_LILYCOVE_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (4 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `LOCALID_MUSEUM_2F_CURATOR` | `OBJ_EVENT_GFX_GENTLEMAN` | 10,8 | `MOVEMENT_TYPE_FACE_UP` | `LilycoveCity_LilycoveMuseum_2F_EventScript_Curator` | `0` |
| `` | `OBJ_EVENT_GFX_GIRL_2` | 19,10 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_2F_EventScript_Girl` | `FLAG_HIDE_LILYCOVE_MUSEUM_PATRON_2` |
| `` | `OBJ_EVENT_GFX_EXPERT_M` | 7,3 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_2F_EventScript_ExpertM` | `FLAG_HIDE_LILYCOVE_MUSEUM_TOURISTS` |
| `` | `OBJ_EVENT_GFX_RICH_BOY` | 14,6 | `MOVEMENT_TYPE_WANDER_AROUND` | `LilycoveCity_LilycoveMuseum_2F_EventScript_RichBoy` | `FLAG_HIDE_LILYCOVE_MUSEUM_TOURISTS` |

## Warps (1)
- #0 (13,1) → `MAP_LILYCOVE_CITY_LILYCOVE_MUSEUM_1F` warp #2

## BG events / signs (12)
- (14,10) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_CutePainting`
- (15,10) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_CutePainting`
- (3,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_ToughPainting`
- (2,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_ToughPainting`
- (10,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_CoolPainting`
- (11,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_CoolPainting`
- (19,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_BeautyPainting`
- (18,6) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_BeautyPainting`
- (6,10) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_SmartPainting`
- (7,10) [sign] → `LilycoveCity_LilycoveMuseum_2F_EventScript_SmartPainting`
- (11,2) [sign] → `LilycoveCity_LilycoveMuseum_EventScript_BirdSculpture`
- (15,2) [sign] → `LilycoveCity_LilycoveMuseum_EventScript_BirdSculpture`

## Referenced flags (6)
- `FLAG_BEAUTY_PAINTING_MADE`
- `FLAG_COOL_PAINTING_MADE`
- `FLAG_CUTE_PAINTING_MADE`
- `FLAG_RECEIVED_GLASS_ORNAMENT`
- `FLAG_SMART_PAINTING_MADE`
- `FLAG_TOUGH_PAINTING_MADE`

## Referenced variables (3)
- `VAR_0x8004`
- `VAR_LILYCOVE_MUSEUM_2F_STATE`
- `VAR_RESULT`

## External labels called (resolved via _common.json or orphans)
### UNRESOLVED
- `Common_EventScript_NoRoomForDecor`

## Scripts (34)
### LilycoveCity_LilycoveMuseum_2F_MapScripts
```
map_script MAP_SCRIPT_ON_LOAD, LilycoveCity_LilycoveMuseum_2F_OnLoad
map_script MAP_SCRIPT_ON_FRAME_TABLE, LilycoveCity_LilycoveMuseum_2F_OnFrame
```
### LilycoveCity_LilycoveMuseum_2F_OnLoad
```
goto_if_set FLAG_COOL_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_SetCoolPainting
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckBeautyPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CheckBeautyPainting
```
goto_if_set FLAG_BEAUTY_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_SetBeautyPainting
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckCutePainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CheckCutePainting
```
goto_if_set FLAG_CUTE_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_SetCutePainting
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckSmartPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CheckSmartPainting
```
goto_if_set FLAG_SMART_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_SetSmartPainting
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckToughPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CheckToughPainting
```
goto_if_set FLAG_TOUGH_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_SetToughPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SetCoolPainting
```
setmetatile 10, 6, METATILE_LilycoveMuseum_Painting2_Left, TRUE
setmetatile 11, 6, METATILE_LilycoveMuseum_Painting2_Right, TRUE
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckBeautyPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SetBeautyPainting
```
setmetatile 18, 6, METATILE_LilycoveMuseum_Painting1_Left, TRUE
setmetatile 19, 6, METATILE_LilycoveMuseum_Painting1_Right, TRUE
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckCutePainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SetCutePainting
```
setmetatile 14, 10, METATILE_LilycoveMuseum_Painting3_Left, TRUE
setmetatile 15, 10, METATILE_LilycoveMuseum_Painting3_Right, TRUE
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckSmartPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SetSmartPainting
```
setmetatile 6, 10, METATILE_LilycoveMuseum_Painting0_Left, TRUE
setmetatile 7, 10, METATILE_LilycoveMuseum_Painting0_Right, TRUE
goto LilycoveCity_LilycoveMuseum_2F_EventScript_CheckToughPainting
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SetToughPainting
```
setmetatile 2, 6, METATILE_LilycoveMuseum_Painting4_Left, TRUE
setmetatile 3, 6, METATILE_LilycoveMuseum_Painting4_Right, TRUE
end
```
### LilycoveCity_LilycoveMuseum_2F_OnFrame
```
map_script_2 VAR_LILYCOVE_MUSEUM_2F_STATE, 0, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowExhibitHall
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowExhibitHall
```
lockall
applymovement LOCALID_MUSEUM_2F_CURATOR, Common_Movement_FacePlayer
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_2F_Movement_PlayerWalkInPlaceLeft
waitmovement 0
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ThisIsExhibitHall, MSGBOX_SIGN
applymovement LOCALID_MUSEUM_2F_CURATOR, LilycoveCity_LilycoveMuseum_2F_Movement_FaceExhibitHall
waitmovement 0
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_2F_Movement_FaceExhibitHall
waitmovement 0
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ExplainExhibitHall, MSGBOX_SIGN
applymovement LOCALID_MUSEUM_2F_CURATOR, Common_Movement_FacePlayer
waitmovement 0
applymovement LOCALID_PLAYER, LilycoveCity_LilycoveMuseum_2F_Movement_PlayerWalkInPlaceLeft
waitmovement 0
msgbox LilycoveCity_LilycoveMuseum_2F_Text_PleaseObtainPaintingsForExhibit, MSGBOX_SIGN
#ifdef UBFIX
setvar VAR_LILYCOVE_MUSEUM_2F_STATE, 1
#else
copyvar VAR_LILYCOVE_MUSEUM_2F_STATE, 1, warn=FALSE
#endif
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_Movement_PlayerWalkInPlaceLeft
```
walk_in_place_faster_left
step_end
```
### LilycoveCity_LilycoveMuseum_2F_Movement_FaceExhibitHall
```
face_up
delay_16
step_end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_Curator
```
lockall
goto_if_set FLAG_RECEIVED_GLASS_ORNAMENT, LilycoveCity_LilycoveMuseum_2F_EventScript_ReceivedGlassOrnament
specialvar VAR_0x8004, CountPlayerMuseumPaintings
switch VAR_0x8004
case 1, LilycoveCity_LilycoveMuseum_2F_EventScript_AddedPainting
case 2, LilycoveCity_LilycoveMuseum_2F_EventScript_AddedPainting
case 3, LilycoveCity_LilycoveMuseum_2F_EventScript_AddedPainting
case 4, LilycoveCity_LilycoveMuseum_2F_EventScript_AddedPainting
case 5, LilycoveCity_LilycoveMuseum_2F_EventScript_ThankPlayer
msgbox LilycoveCity_LilycoveMuseum_2F_Text_WishToFillExhibit, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_AddedPainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ThanksAddedNewPainting, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ThankPlayer
```
applymovement LOCALID_MUSEUM_2F_CURATOR, Common_Movement_FacePlayer
waitmovement 0
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsYouPlayer, MSGBOX_DEFAULT
applymovement LOCALID_MUSEUM_2F_CURATOR, LilycoveCity_LilycoveMuseum_2F_Movement_FaceExhibitHall
msgbox LilycoveCity_LilycoveMuseum_2F_Text_PaintingsAttractedMoreGuests, MSGBOX_DEFAULT
goto LilycoveCity_LilycoveMuseum_2F_EventScript_GiveGlassOrnament
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_GiveGlassOrnament
```
applymovement LOCALID_MUSEUM_2F_CURATOR, Common_Movement_FacePlayer
msgbox LilycoveCity_LilycoveMuseum_2F_Text_TokenOfGratitude, MSGBOX_DEFAULT
givedecoration DECOR_GLASS_ORNAMENT
goto_if_eq VAR_RESULT, FALSE, LilycoveCity_LilycoveMuseum_2F_EventScript_NoRoomForGlassOrnament
setflag FLAG_RECEIVED_GLASS_ORNAMENT
closemessage
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_NoRoomForGlassOrnament
```
call Common_EventScript_NoRoomForDecor
msgbox LilycoveCity_LilycoveMuseum_2F_Text_KeepThisForYou, MSGBOX_DEFAULT
closemessage
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ReceivedGlassOrnament
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_HonorToHaveYouVisit, MSGBOX_NPC
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CutePainting
```
lockall
goto_if_set FLAG_CUTE_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowCutePainting
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPinkPictureFrame, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ToughPainting
```
lockall
goto_if_set FLAG_TOUGH_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowToughPainting
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsYellowPictureFrame, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_CoolPainting
```
lockall
goto_if_set FLAG_COOL_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowCoolPainting
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsRedPictureFrame, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_BeautyPainting
```
lockall
goto_if_set FLAG_BEAUTY_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowBeautyPainting
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsBluePictureFrame, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_SmartPainting
```
lockall
goto_if_set FLAG_SMART_PAINTING_MADE, LilycoveCity_LilycoveMuseum_2F_EventScript_ShowSmartPainting
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsGreenPictureFrame, MSGBOX_SIGN
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_Girl
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_NewPaintingsSurprisedMe, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ExpertM
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_NewPaintingsRatherAmusing, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_RichBoy
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ThesePaintingsOfYourPokemon, MSGBOX_NPC
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowCoolPainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon, MSGBOX_SIGN
fadescreen FADE_TO_BLACK
showcontestpainting CONTEST_WINNER_MUSEUM_COOL
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowBeautyPainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon, MSGBOX_SIGN
fadescreen FADE_TO_BLACK
showcontestpainting CONTEST_WINNER_MUSEUM_BEAUTY
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowCutePainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon, MSGBOX_SIGN
fadescreen FADE_TO_BLACK
showcontestpainting CONTEST_WINNER_MUSEUM_CUTE
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowSmartPainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon, MSGBOX_SIGN
fadescreen FADE_TO_BLACK
showcontestpainting CONTEST_WINNER_MUSEUM_SMART
releaseall
end
```
### LilycoveCity_LilycoveMuseum_2F_EventScript_ShowToughPainting
```
msgbox LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon, MSGBOX_SIGN
fadescreen FADE_TO_BLACK
showcontestpainting CONTEST_WINNER_MUSEUM_TOUGH
releaseall
end
```

## Texts (19)
### LilycoveCity_LilycoveMuseum_2F_Text_ThisIsExhibitHall
```
This is our special exhibit hall.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ExplainExhibitHall
```
As you can plainly see, there is not\na single painting on exhibit.\pHere, I don't wish to exhibit works of\nso-called classical art.\pSuch classical works you can see on\nour ground floor.\pI wish to exhibit work that is far\ndifferent from the classics.\pArt, after all, is not restricted to old,\nfamous works!\pThis exhibit hall, I wish to fill it with…\pModern and vibrant artworks of\nPOKéMON seemingly ready to spring\lforth into glorious life!$
```
### LilycoveCity_LilycoveMuseum_2F_Text_PleaseObtainPaintingsForExhibit
```
I beg your pardon. I didn't intend\nto monopolize the conversation.\pNow, as you are young, and yet\nobviously well traveled…\pYou must encounter lively POKéMON\nand works of art depicting them.\pIf you were to come across such\na painting, may we ask you to obtain\lthe artist's permission to exhibit\lit here?$
```
### LilycoveCity_LilycoveMuseum_2F_Text_WishToFillExhibit
```
I wish to fill this exhibit hall with\nmodern and vibrant paintings of\lPOKéMON.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ThanksAddedNewPainting
```
Thanks to you, we've added a new\npainting to our collection!\pI've heard it depicts your POKéMON.\nTruly magnificent!\pThank you so very, very much!$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsYouPlayer
```
Ah! It's you!\n{PLAYER}!$
```
### LilycoveCity_LilycoveMuseum_2F_Text_PaintingsAttractedMoreGuests
```
Isn't this marvelous?\nThis collection of paintings!\pEach one of them flawless!\nNone better than another!\pThese paintings have attracted\nmore guests to our ART MUSEUM.\pSincerely, I thank you, {PLAYER}.\nThis is my dream come true!$
```
### LilycoveCity_LilycoveMuseum_2F_Text_TokenOfGratitude
```
This is merely a token of my gratitude.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_KeepThisForYou
```
I will keep this for you until we\nmeet again.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_HonorToHaveYouVisit
```
Ah, so good to see you, {PLAYER}!\pIt's an honor to have you visit us\non your busy journeys.\pPlease, relax and do enjoy your\nvisit with us.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsPinkPictureFrame
```
It's a picture frame with pink-colored\nadornments.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsYellowPictureFrame
```
It's a picture frame with\nyellow-colored adornments.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsBluePictureFrame
```
It's a picture frame with\nblue-colored adornments.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsRedPictureFrame
```
It's a picture frame with\nred-colored adornments.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsGreenPictureFrame
```
It's a picture frame with\ngreen-colored adornments.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ItsPaintingOfPokemon
```
It's a painting of POKéMON.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_NewPaintingsSurprisedMe
```
I've been away awhile, so the new\npaintings up here surprised me.\pI wish someone would paint my POKéMON\nthis pretty.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_NewPaintingsRatherAmusing
```
Well… So this is where they show\nthe topical POKéMON paintings.\pI see, these new paintings are indeed\nrather amusing.$
```
### LilycoveCity_LilycoveMuseum_2F_Text_ThesePaintingsOfYourPokemon
```
Wow, is that right?\nThese paintings are of your POKéMON.\pIsn't that just the ultimate joy for\na TRAINER?$
```

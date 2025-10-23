# RustboroCity_Flat1_2F

## Metadata
- **id**: `MAP_RUSTBORO_CITY_FLAT1_2F`
- **layout**: `LAYOUT_RUSTBORO_CITY_FLAT1_2F`
- **music**: `MUS_RUSTBORO`
- **region_map_section**: `MAPSEC_RUSTBORO_CITY`
- **weather**: `WEATHER_NONE`
- **map_type**: `MAP_TYPE_INDOOR`
- **battle_scene**: `MAP_BATTLE_SCENE_NORMAL`
- **show_map_name**: `False`
- **allow_cycling**: `False`
- **allow_running**: `False`

## Object events (8 NPCs)
| local_id | gfx | x,y | mvmt | script | flag |
|---|---|---|---|---|---|
| `` | `OBJ_EVENT_GFX_POKEFAN_F` | 4,6 | `MOVEMENT_TYPE_WANDER_LEFT_AND_RIGHT` | `RustboroCity_Flat1_2F_EventScript_WaldasMom` | `0` |
| `` | `OBJ_EVENT_GFX_TWIN` | 9,5 | `MOVEMENT_TYPE_FACE_DOWN` | `0x0` | `0` |
| `` | `OBJ_EVENT_GFX_SKITTY_DOLL` | 9,4 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_Flat1_2F_EventScript_PokeDoll` | `0` |
| `` | `OBJ_EVENT_GFX_TREECKO_DOLL` | 10,5 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_Flat1_2F_EventScript_PokeDoll` | `0` |
| `` | `OBJ_EVENT_GFX_TORCHIC_DOLL` | 10,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_Flat1_2F_EventScript_PokeDoll` | `0` |
| `LOCALID_WALDAS_DAD` | `OBJ_EVENT_GFX_MAN_1` | 8,5 | `MOVEMENT_TYPE_FACE_RIGHT` | `RustboroCity_Flat1_2F_EventScript_WaldasDad` | `0` |
| `` | `OBJ_EVENT_GFX_MUDKIP_DOLL` | 8,6 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_Flat1_2F_EventScript_PokeDoll` | `0` |
| `` | `OBJ_EVENT_GFX_PIKACHU_DOLL` | 9,7 | `MOVEMENT_TYPE_LOOK_AROUND` | `RustboroCity_Flat1_2F_EventScript_PokeDoll` | `0` |

## Warps (1)
- #0 (2,1) → `MAP_RUSTBORO_CITY_FLAT1_1F` warp #2

## Referenced variables (2)
- `VAR_0x8004`
- `VAR_RESULT`

## Scripts (12)
### RustboroCity_Flat1_2F_EventScript_WaldasDad
```
lock
faceplayer
specialvar VAR_RESULT, TryBufferWaldaPhrase
goto_if_eq VAR_RESULT, FALSE, RustboroCity_Flat1_2F_EventScript_WaldasDadFirstPhrase
goto_if_eq VAR_RESULT, TRUE, RustboroCity_Flat1_2F_EventScript_WaldasDadNewPhrase
```
### RustboroCity_Flat1_2F_EventScript_GivePhrase
```
special DoWaldaNamingScreen
goto_if_eq VAR_0x8004, 1, RustboroCity_Flat1_2F_EventScript_CancelGivePhrase
goto_if_eq VAR_0x8004, 2, RustboroCity_Flat1_2F_EventScript_CancelGiveFirstPhrase
specialvar VAR_RESULT, TryGetWallpaperWithWaldaPhrase
goto_if_eq VAR_RESULT, TRUE, RustboroCity_Flat1_2F_EventScript_WaldaLikesPhrase
goto_if_eq VAR_RESULT, FALSE, RustboroCity_Flat1_2F_EventScript_WaldaDoesntLikePhrase
end
```
### RustboroCity_Flat1_2F_EventScript_WaldasDadFirstPhrase
```
msgbox RustboroCity_Flat1_2F_Text_HelloDoYouKnowFunnyPhrase, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_Flat1_2F_EventScript_DeclineGivePhrase
msgbox RustboroCity_Flat1_2F_Text_WonderfulLetsHearSuggestion, MSGBOX_DEFAULT
goto RustboroCity_Flat1_2F_EventScript_GivePhrase
```
### RustboroCity_Flat1_2F_EventScript_WaldasDadNewPhrase
```
msgbox RustboroCity_Flat1_2F_Text_BeenSayingXDoYouKnowBetterPhrase, MSGBOX_YESNO
goto_if_eq VAR_RESULT, NO, RustboroCity_Flat1_2F_EventScript_DeclineGivePhrase
msgbox RustboroCity_Flat1_2F_Text_WonderfulLetsHearSuggestion, MSGBOX_DEFAULT
goto RustboroCity_Flat1_2F_EventScript_GivePhrase
```
### RustboroCity_Flat1_2F_EventScript_DeclineGivePhrase
```
msgbox RustboroCity_Flat1_2F_Text_OhIsThatRight, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Flat1_2F_EventScript_CancelGivePhrase
```
msgbox RustboroCity_Flat1_2F_Text_OhYouDontKnowAny, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Flat1_2F_EventScript_CancelGiveFirstPhrase
```
msgbox RustboroCity_Flat1_2F_Text_ThinkOfMyOwnPhrase, MSGBOX_DEFAULT
call RustboroCity_Flat1_2F_EventScript_WaldasDadFaceWalda
msgbox RustboroCity_Flat1_2F_Text_ShesNotSmilingAtAll2, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Flat1_2F_EventScript_WaldaLikesPhrase
```
msgbox RustboroCity_Flat1_2F_Text_LetsGiveItATry2, MSGBOX_DEFAULT
call RustboroCity_Flat1_2F_EventScript_WaldasDadFaceWalda
msgbox RustboroCity_Flat1_2F_Text_OhShesLaughing, MSGBOX_DEFAULT
applymovement LOCALID_WALDAS_DAD, Common_Movement_FacePlayer
waitmovement 0
msgbox RustboroCity_Flat1_2F_Text_ThankYouIllGiveYouWallpaper, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Flat1_2F_EventScript_WaldaDoesntLikePhrase
```
msgbox RustboroCity_Flat1_2F_Text_LetsGiveItATry, MSGBOX_DEFAULT
call RustboroCity_Flat1_2F_EventScript_WaldasDadFaceWalda
msgbox RustboroCity_Flat1_2F_Text_ShesNotSmilingAtAll, MSGBOX_DEFAULT
release
end
```
### RustboroCity_Flat1_2F_EventScript_WaldasDadFaceWalda
```
turnobject LOCALID_WALDAS_DAD, DIR_EAST
return
```
### RustboroCity_Flat1_2F_EventScript_WaldasMom
```
msgbox RustboroCity_Flat1_2F_Text_ComingUpWithMealsIsHard, MSGBOX_NPC
end
```
### RustboroCity_Flat1_2F_EventScript_PokeDoll
```
msgbox RustboroCity_Flat1_2F_Text_ItsAPokemonPlushDoll, MSGBOX_SIGN
end
```

## Texts (14)
### RustboroCity_Flat1_2F_Text_ComingUpWithMealsIsHard
```
Oh, it's so hard every day…\pWhat's hard?\nYou need to ask?\pIt's trying to figure out what to\nmake for meals every day.\pIt really isn't easy coming up with\nmeals every day.$
```
### RustboroCity_Flat1_2F_Text_HelloDoYouKnowFunnyPhrase
```
Oh, hello!\nWelcome to the PEPPER household.\pI have a question for you.\nHave you ever baby-sat?\pYou see, I'm a new father, so raising\na child is all new to me.\pAnd I have a problem. My daughter\nWALDA doesn't laugh enough.\pI think she'd laugh for me if I told\nher something funny.\pDo you know of a funny word or\nphrase you can tell me?$
```
### RustboroCity_Flat1_2F_Text_BeenSayingXDoYouKnowBetterPhrase
```
I've been saying “{STR_VAR_1}”\nto amuse her lately.\pDo you know of a better word or\na phrase that might work?$
```
### RustboroCity_Flat1_2F_Text_WonderfulLetsHearSuggestion
```
Oh, that's wonderful.\nSo, let's hear it, your suggestion.$
```
### RustboroCity_Flat1_2F_Text_OhIsThatRight
```
Oh, is that right?\pWell, if you come up with a good\nsuggestion, I'm all ears.$
```
### RustboroCity_Flat1_2F_Text_LetsGiveItATry2
```
Ah, I see.\nWell, let's give it a try, shall we?$
```
### RustboroCity_Flat1_2F_Text_OhShesLaughing
```
{STR_VAR_1}.\n{STR_VAR_1}.\pOh, yes! She's laughing!\nOh, I am as delighted as she!$
```
### RustboroCity_Flat1_2F_Text_LetsGiveItATry
```
Ah, I see.\nWell, let's give it a try, shall we?$
```
### RustboroCity_Flat1_2F_Text_ShesNotSmilingAtAll
```
{STR_VAR_1}.\n{STR_VAR_1}.\pHmmm… She's not smiling at all.\nMaybe WALDA is one serious child…$
```
### RustboroCity_Flat1_2F_Text_ThinkOfMyOwnPhrase
```
Oh, so you don't know any good words.\nI'd better think for myself, then.\pHmm…\nHow about “{STR_VAR_1}”?\lLet's see if that will work.$
```
### RustboroCity_Flat1_2F_Text_ShesNotSmilingAtAll2
```
{STR_VAR_1}.\n{STR_VAR_1}.\pHmmm… She's not smiling at all.\nMaybe WALDA is one serious child…$
```
### RustboroCity_Flat1_2F_Text_OhYouDontKnowAny
```
Oh, so you don't know any good words.\nI guess I'll try to amuse her with\lthe saying I used before.\pAnyways, if you have a good suggestion,\ndon't hesitate in telling me, okay?$
```
### RustboroCity_Flat1_2F_Text_ThankYouIllGiveYouWallpaper
```
Thank you!\pThanks to you, my darling WALDA\nlaughed for me!\pActually, I may not look all that\nspecial, but I'm one of DEVON\lCORPORATION's top researchers.\pSo, how about I do something in return\nfor you?\pI know, I'll add some new wallpaper\npatterns for the BOXES in the PC\lPOKéMON Storage System.\pIn the wallpaper pattern menu,\nselect “FRIENDS.”\pThat will give you access to the new\nwallpaper patterns.$
```
### RustboroCity_Flat1_2F_Text_ItsAPokemonPlushDoll
```
It's a POKéMON plush DOLL!$
```

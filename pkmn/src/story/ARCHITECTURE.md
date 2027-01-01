# Story & Script System Architecture

## Event Flags

- **Storage** (`src/events.ts`): `Set<string>`, persisted in save data
- **Key flags**: `OAK_APPEARED_IN_PALLET`, `FOLLOWED_OAK_INTO_LAB`, `GOT_STARTER`, `OAK_ASKED_TO_CHOOSE_MON`, `BATTLED_RIVAL_IN_OAKS_LAB`, `GOT_POTION_SAMPLE`, `SS_ANNE_LEFT`, `STARTED_WALKING_OUT_OF_DOCK`, `WALKED_OUT_OF_DOCK`, `WALKED_PAST_GUARD_AFTER_SS_ANNE_LEFT`, `HIDDEN_ITEM_*` (per hidden item)
- **Status byte** (`events.ts`, `wStatusFlags1`, C1 checkpoint-01): one saved byte of bits behind `isStatusFlag1` / `setStatusFlag1` / `restoreStatusFlags1`. Bit 6 is `BIT_GAVE_SAFFRON_GUARDS_DRINK`; bit 3 is `BIT_GOT_OLD_ROD` (C1); F1 checkpoint-03 adds bit 4 (`BIT_GOT_GOOD_ROD`); E1 checkpoint-04 adds bit 5 (`BIT_GOT_SUPER_ROD`) to the same byte. `SaveDataV2.statusFlags1` is optional: absent loads as 0, no version bump.
- **Story triggers**: Pallet Town north exit -> Oak grass script; OaksLab entry -> lab intro; Route 1 -> free Potion NPC; Viridian City (19,9) / (32,8) -> the old men and the Gym door

## Map Script State (V1e)

- **Storage** (`src/events.ts`): each map's resting `w<Map>CurScript`, via `getMapScript()` / `setMapScript()`, saved as `mapScripts`; cleared by a new game. Only resting states are stored: the ASM's other states run with input locked and are one command list each (`setMapScript` command at their end).
- **Viridian City** (`viridian_city.ts`): `viridianCityStep()` says which check fires per state; the Gym-door push-back leaves the city in `POST_CATCH_TRAINING`, which disables the (19,9) check (a Gen 1 quirk kept on purpose, DECISIONS #34).

## Script Engine Commands

Commands available in `ScriptCommand` (from `src/script/types.ts`):
`displayOpen`, `printText`, `displayHide`, `displayClose`, `displayCloseInPlace`,
`whiteOut`, `townMap`, `monSpritePopup`, `pokemart`, `pc`, `menuBox`, `moneyBox`, `coinBox`, `ifEnoughMoney`, `ifHasItem`, `ifCoins`, `subtractMoney`, `addCoins`, `menuInput`, `restoreSavedScreen`,
`yesNoChoice`, `emotionBubble`, `healJingle`, `restoreMapMusic`, `sound`, `textButtonWait`,
`hideObject`, `showObject`, `overworldLoop`, `joyIgnore`, `npcMovementScript`,
`setSpritePosition1`, `restoreSpritePosition2`, `moveNpc`, `movePlayer`, `pushPlayer`, `tryPikachuMovement`, `faceNpc`,
`facePlayer`, `wait`, `setFlag`, `clearFlag`, `setMapScript`, `addPokemon`, `showNpc`,
`hideNpc`, `unhideNpc`, `callback`, `warp`, `catchDemo`, `moveParallel`, `awaitInteraction`,
`startBattle`, `healParty`, `healingMachine`, `pikachuToNurse`, `hidePikachu`, `showPikachu`,
`pikachuStandDown`, `updateSprites`, `pikachuFacing`, `reconcilePikachuParty`, `ifStarterPikachu`, `fadeOut`,
`fadeIn`, `giveItem`, `removeItem`, `setTrainerBeaten`. `pushPlayer` simulates one joypad step, with collision/ledges. `setTrainerBeaten` sets a trainer's live `defeated` bit and the saved key, and does not turn them (V3 checkpoint-05). `moneyBox` draws `DisplayMoneyBox` through `moneyBoxLayout` (the Mart's box and `PrintBCDNumber` flags). `ifEnoughMoney` takes yes when money is at least the amount (`HasEnoughMoney`: equal is enough). `subtractMoney` subtracts that amount and throws if it was not checked first (`SubBCDPredef`).

`coinBox` draws the Game Corner's money and coin count; `ifCoins` branches on an exact value or a minimum, and `addCoins` clamps `wPlayerCoins` at 9999. Coins are an optional save field so a pre-D4 save restores 0.

Talk interaction queues the shared `BIT_FACE_PLAYER` request on the NPC. `BIT_NO_NPC_FACE_PLAYER` in `events.ts` gates the
NPC update that services it: while set, the request stays pending and the NPC keeps its current direction. `EnterMap`
clears the gate; the Captain room's map script sets it again until `GOT_HM01`. The Captain's rub handler clears it only
after the `pkmnhealed` channel wait and ship-music restart, so the pending turn is serviced by the next NPC sprite
update. This is a shared map/status behavior, not a Captain-specific NPC rule.

Retained blocking routines used by pickups (A1b, migrated in A5b4; legacy retirement A5b7g1):

| Command | Behavior |
|---|---|
| `printText` | Runs a named program and returns on `TextBox.isComplete`, retaining the display |
| `sound` | Plays once and waits for `isSoundFinished()` by default; `waitForCurrent` waits before playing too, and `waitForFinish:false` returns after the request |
| `textButtonWait` | Silent A/B wait, no arrow; requires an active DisplayTextID session, otherwise throws without reading input |
| `displayClose` | Optional outer silent wait, Hold while A is down, then the map's `5 + 2W` close and trailing UpdateSprites |
| `hideObject` | Writes the toggle's flag by global index, then hides the current map's NPC in that object place and refreshes collision |
| `showObject` | Resets the flag, unhides the current map's NPC and runs `updateSprites` |

Button waits and Hold read Joypad; sound waits and close copies do not. They freeze
the world. Returning from these routines runs the next command in the same frame.
The Dock departure uses `wait {native:true}` for source `DelayFrames` counts and
`sound {waitForCurrent:true,waitForFinish:false}` for `PlaySoundWaitForCurrent`:
the previous SFX can finish before the horn request, while the new horn does not
hold the script open.
Retained text continues through `giveItem`/`setFlag` immediately, preserving the
73/181-update jingle traces. A script ending with a retained display dismisses it
as a guard. Script `text`/`closeText`, the non-display button-wait fallback and
unused `commandState`/`isCommandDone` scaffolding were retired in A5b7g1.
Terminators and paging belong to the source program/printer; battle text is a
separate union and remains A5c.

## Handler dispatch and retained displays (A5b5a–c)

`text_handlers.ts` registers `(mapName, textId)` handlers with live flag/bag/party,
owned-count, facing/step, live NPC lookup and nurse-only heal-callback context. The controller dispatches
generated `handler` calls to the registry; missing entries retain their existing
path. Generated `script` calls use `registerTextScript`/`getTextScript` by script
kind; `pokecenterNurse` is registered, without an NPC-id dispatch check.
`displayTextID(body, {autoBox, outerWait})` emits the opening, body and
closing envelope. The registry covers Mom, Daisy, Route 1 and Viridian's gambler,
caterpillar youngster, girl and three old men, Pallet Oak and Lab rival/ball/Oak.
Mom's TV uses text ID 2; its hidden
event at (3,1) routes to this handler, which reads the player's facing.
`small_text_handlers.ts` contains branches and source program names; migrated
builders contain no legacy text commands or hand-written game text.
`museum2FHikerText` (V3 checkpoint-02b) is Museum 2F text 5: no living starter is text 1; happiness under 101 is text 2; 101 or more is text 3.

D4 checkpoint-06a registers the Hideout elevator's panel handler: `RocketHideoutElevator` checks `LIFT_KEY`; without it the extracted “It appears to need a key” program owns its button wait, and with it `_WhichFloorText` opens the three-row B1F/B2F/B4F menu. `rocket_hideout_b4f.ts` ports checkpoint-06b's story commands: the Jessie & James text 11 reaction, show/walk order, text 12 and `$2b` ROCKET battle; the win fade and persistent `EVENT_6A0`; and the shared loss reset that checks that event before hiding both sprites. Giovanni text 1 prints his opener, starts `meeteviltrainer` after the print and before the outer A/B wait, then starts GIOVANNI party 0. His win text 10 waits for input, then the black fade hides Giovanni and reveals the Scope before fade-in. Text IDs 2 and 3 retain the empty text display behavior.

`displayOpen` opens in the dispatch tick, `printText` runs a named program with
bindings, and `displayClose` owns outer wait/Hold/the exact close. Every PrintText
clears and adds three frames; direct prints use `box: 'keep'`. `yesNoChoice` opens
over the retained display on the text's return tick, without another message or
dismissal, and owns its Joypad reads. Its optional Pokécenter layout is HEAL/CANCEL
at (11,6), with the blank first row specified by the cartridge. Legacy script
yesNo is retired; the notebook now uses yesNoChoice too (A5b6).

`emotionBubble` uses A1c's 61-frame counter for player or NPC while retaining the
display; no input/world updates until its trailing font-loaded sprite update.
Pallet and the Lab now use this bubble command. `healJingle` waits for the
music load and CHAN1's final sound_ret, then restores map music. The audio facade's
read-only `isMusicChannelActive(1)` matches Mom's wChannelSoundIDs poll; the
engine's isPlaying latch remains enabled after finite tracks and is unsuitable
for this wait. No audio engine/interpreter/synthesizer change.

Once a script has opened a migrated display, DelayFrames returns into its next
command on the last tick and does not sync input. Instantaneous migrated side
effects also return into their next command in that CPU tick. Pre-display and legacy movement
waits retain their verified timing. START and text close update the same map plus
script NPC list (A5b4 N-2). Current prof_script/prof_enter/prof_desk are removed by
hideNpc before their scenes finish; no current script NPC persists afterward.

Mom heals after rest text and plays the real jingle, preserving the existing
blackout destination (note 33 N-1). Only the nurse calls SetLastBlackoutMap.
Mom's ReloadMapData after the white-out fade is not modelled; the map remains
loaded, so it has no visible effect today (note 33 N-2). Mart's first sprite
update retains the existing map-entry timing (note 33 N-3).
Daisy gives/hides/prints/flags
in source order; Route 1 sets its sample flag before give even if full; Mart has
two direct displays, LEFT/UP/UP, Delay3, then gives after the parcel program and
close. Viridian's Gen 1 state quirks and movement paths remain. School/Town Map and shop/PCs now use their A5b6/A5b7 retained paths.

`pokecenter.ts` owns the nurse's one display and five source programs. Welcome
returns before setting saved `USED_POKECENTER` (wStatusFlags4 BIT_USED_POKECENTER);
ShallWeHeal runs only on the first visit, including when that visit is declined.
Both answers update sprites with the actual box coverage, then YES alone records
the blackout destination. The box hides for Pikachu's walk and for the 40-frame
bow, while the same display remains active; PrintText restores its border with
Delay3. NeedYourPokemon stays up through the machine. The extracted pauses in
ShallWeHeal/Farewell cost 30 frames unless A/B is held. Farewell then updates
sprites and uses the outer wait/Hold/17-frame close. Saved Pikachu live facing
is restored at close start; its image waits for the trailing update. A6e paths,
waits and fainted-slot behavior remain.

Healing-machine CP3 ports `AnimateHealingMachine` as `overworld/healing_machine.ts`: monitor H+2,
balls/SFX H+41+30(k−1) (visible one frame later), jingle/four colour-swap flashes at J=H+41+30n,
CHAN1 wait then 32, done J+168. The controller returns through updateSprites → healParty →
restoreMapMusic in that tick. OAM remains drawn through J+169 and is gone at J+170; cleanup advances
once per outer frame, never during same-frame command returns. Machine input consumes no Joypad.
The old machine command, silent jingle timer, private heal copy and alpha dim are deleted.
Note 56 N-2's TV routing is now tested through the actual overworld dispatch.
CP4 verified the Viridian nurse through overworld A interaction and HEAL with one and six
Pokémon (note 59 §15). Browser screenshots show the monitor alone, successive balls,
the $c8/$e0 colour swap and the restored map at J+170; the retained NeedYourPokemon box
stays up throughout the machine. Hurt/fainted/status/PP fixtures remain unhealed until
J+168, then heal before the map-music restart; both nurse scripts return to the overworld.
Normal browser clocks matched the controlled-frame anchors. The user independently
play-tested the machine and reports that it all works well; Claude closed the slice 2026-10-16.
The Pewter LooksContent
branch is deliberately absent, guarded by a map-existence tripwire. Cable club
receptionist/link features need a user decision. `textButtonWait` remains for
the hidden-item full-bag path; `closeText` has been retired.
`exclamation` and `uiEntryUpdates` commands have been removed.

A5b7d moves RED_PC/POKECENTER_PC hidden events onto retained display scripts.
`pc` enters the same MenuSession slot as `pokemart`; ScriptDeps supplies item
storage plus party/boxes/current-box bridge callbacks. Both entries close without
an outer wait. The PC host selects today's Bill screen while its `fullScreen`
flag is set; returning resumes this display. See menus/ARCHITECTURE.md for timing.

## School and Town Map handlers (A5b6)

`hidden_events.ts` owns the notebook and blackboard on one DisplayTextID each,
first glyph +23 and Hold/13-frame close without an outer wait. The notebook's
three TurnPageText returns open yesNoChoice (+3 read, 15-frame answer tail);
NO ends reading, YES reaches page 4 and the girl's arrow-less button wait.
The blackboard loops through `menuBox`, instant Text2, then `menuInput` (+6
from loop start). LEFT/RIGHT re-loop in either column; rows do not wrap.
All five headings come from programs. B/QUIT `restoreSavedScreen`, then close.

HOUSE wall maps dispatch TOWN_MAP_TEXT to `buildTownMapSignScript`: direct
TownMapText +20, promptButton arrow/beep, white-out 3 + font copy 17,
the `townMap` action, `displayCloseInPlace`, then Hold and full-reload
`displayClose`. Two closes and two trailing updates: Blue's House 9/14,
Route 2 trade house 11/17, Nickname House 13/22. Main suppresses an opening
sprite update on the Town Map's return. Its own screen internals remain deferred.

Pallet's HEY_WAIT retains its box across DelayFrames 10 and the player bubble;
it closes without an outer wait. Greeting/Whew wait; ComeWithMe is direct.
Its existing movement geometry and catch demo are preserved. Map-script callback
prefixes that reach a display start in their dispatch tick; async and movement
prefixes keep their existing boundaries.

`lab_text_handlers.ts` selects the rival's three branches and Oak's ordered
owned-count/bag/flag branches at talk time. Ordinary Lab displays disable the
automatic border: opening takes 20 frames, inner PrintText draws it and adds 3.
The ball bubble stays borderless for 61 frames, then closes in 15. The snatch
has five PrintTexts inside one display; the gift has two, waits for the actual
key-item jingle, then adds Pikachu, hides its follower and flags GOT_STARTER.
There is no automatic advice afterward. Follower drawing remains disabled in
the Lab until the existing post-rival escape callback at the first dislike-text
close. Battle strings still use the legacy renderer; source program names are
flattened only at that boundary until A5c.

During the Lab's retained `awaitInteraction`, `guardProgram` is required. Other NPCs run nested registered
handlers or source-program displays and return to the same await. The guard
prints, closes, forces one UP, and waits three frames. The target's A press
starts the ball display in that tick. Every current free-move NPC resolves to a
handler/plain call (tripwired); an unresolved NPC throws instead of falling back
to legacy text. The guard always follows its step with Delay3. Hidden-event and
bookshelf strings still use DisplayTextID until g2, with automatic borders enabled
as their cartridge routines request (A5b7g1 F-1). They return to the same await;
script-id hidden events remain g2's shared-builder work. The temporary prof_desk uses text ID 3.
The parcel's grouped program removes the parcel before its outer wait; the
subsequent seven direct Pokédex displays explicitly enable automatic borders,
first write at +20, and retain the source DelayFrame/Delay3 calls. Flags and
Viridian map state change after the final display. Existing A6 paths remain.

Approved gap: Oak's rating branch prints its lead-in and closes without a
rating screen. PrintText's own sprite update remains J2.

Saved object toggles are separate from event flags (`toggleableObjectFlags`, `overworld/toggleable_objects.ts`); the five deciding events carry theirs as `setFlag` `hide` / `show` (note 93 §16.1). `hideNpc` remains transient.

V2b CP2 provides the native movement primitives used by CP3's `pewter_city.ts`.
`npcMovementScript` starts in step and consumes its first simulated entry in the
dispatching pass; Done ends the route and continues on the pass after the last input.
`overworldLoop` explicitly waits two frames and resets main's pass clock, optionally
running the current no-input sprite update first (east-triggered text return).
Its terminal `resumeInput:true` form ends the script into main's ordinary joypad/read
and rest of the current pass (RESET); it does not replace held input with NO_INPUT.
`moveNpc {inPass:true}` likewise starts its no-input update now and continues in the
completion pass; its `options` select MoveSprite's preserved status and STAY/NONE bytes.
These timing options leave existing Pallet/A6/A1c command paths unchanged.

`showObject` resets the flag, unhides the live NPC and performs full
UpdateSprites. A native caller adds `updateSprites {fontLoaded:false}` explicitly. The default remains font-loaded.
`joyIgnore {mask:'controls'}` masks SELECT, START and D-pad while retaining A/B.
`restoreMapMusic {waitForCurrent:true}` polls only SFX completion, then restores and
continues in that tick without playing a sound. `faceNpc {write:'live'|'image'}`
separates facing from the standing image; `restoreAtClose:true` saves the live byte
before the write and restores it without repainting before the close update.
`displayOpen {spriteUpdate:false}` suppresses exactly one opening update.

`pewter_city.ts` registers PewterCity:3 (museum YES/NO) and :5 (Youngster). Its DEFAULT
map-script branch resets Museum1F's script and ticket event before checking BEAT_BROCK
and the four east tiles. East sets SELECT|START|D-pad and enters the same Youngster
display without a talk-facing/ordinary sprite update. The guide is saved and the
transient SHOWS state is armed only after the initial program returns. Museum YES
closes without arming an escort.

The source's six locked states execute as one command chain after the initial close;
the module tracks their cursor and saved map position, neither of which is serialized.
`overworldLoop` keeps the two-frame initial handoff, with the east-only extra update.
The museum's Done writes live UP, waits six frames, then writes its image; the gym
writes image LEFT while retaining/restoring live RIGHT. Both wait for SFX before
map-music restoration and suppress the end-display opening update. Their direct end
program starts at +20. The native exit preserves status, writes STAY/NONE, then HIDE
and RESET include their real sprite updates; RESET resumes ordinary input that tick.
The Youngster turns randomly afterwards and reloads STAY/DOWN from object data.
`museum_1f.ts` (V3 checkpoint-02a) is Museum 1F's map script and the ticket scientist. DEFAULT on (9,4) or (10,4) runs the same body as text 1. Behind the counter, (13,4) or (12,3), is the amber question. On row 4 with no ticket, `moneyBox` and YES/NO: ¥50 buys the ticket (`subtractMoney`, `SFX_PURCHASE`, script NOOP); NO or too little money says "Come again", then one `pushPlayer` down after the close. Off row 4, the other-side line or "plenty of time". Pewter's own script still clears the ticket on every city pass. Text 3 (checkpoint-02b) is the Old Amber scientist: with `GOT_OLD_AMBER`, "get it checked"; otherwise `giveItem OLD_AMBER`, then the flag, `hideObject` of `old_amber`, `updateSprites` and the received text, or only the no-space text when the bag is full.
`pewter_tripwire.test.ts` blocks a new BEAT_BROCK setter until Pewter has an east Route3
connection. CP4 verified all museum/gym/east approaches, walk-offs/guide returns, Pikachu,
the east block, and the Youngster's random turns versus DOWN after a map reload. Viridian's
walkers and the Forest's STAY turners/fixed trainer also passed the browser glance
(note 61 §10.19–§10.21). Awaiting Claude's check and the user's play-test.

Museum 1F's hidden fossil events (V3 checkpoint-02c) are (2,3) `AERODACTYL_FOSSIL` and (2,6) `KABUTOPS_FOSSIL`, with no facing restriction because their routines never read the argument. `hidden_events.ts` runs `monSpritePopup` before an automatic-box display of `AerodactylFossilText` or `KabutopsFossilText`. `script/mon_sprite_popup.ts` ports `DisplayMonFrontSpriteInBox`: dispatch at T, Delay3, box (6,4)–(14,13) and sprite update at T+3, seven-frame picture copy with automatic transfer off, then picture cells at (7,5) and the A/B wait at T+10. Dimensions $77/$66 use floor centring and bottom alignment. No arrow; held A does not close. After a new A/B press P, the screen restores by thirds and the text display opens at P+3. The player, covered NPCs and Pikachu stay hidden until that opening sprite update; picture loading is for rendering and does not change the frame count.

## Story Script Pattern

Each map's story script is a builder function (e.g., `buildOaksLabIntroScript()`) that returns a `ScriptCommand[]` array. Scripts are started via `initScript(commands)` and executed frame-by-frame by the script controller (`src/script/script_controller.ts`).

Exported builder functions (from `story/index.ts`):
- `buildOakGrassScript()` — Pallet Town Oak grass encounter
- `buildOaksLabIntroScript()` — Oak's Lab intro cutscene
- `buildOaksLabPokedexScript()` — Oak's Lab Pokedex delivery scene
- `buildViridianMartParcelScript()` — Viridian Mart parcel delivery event

## Special NPC Patterns

The S.S. Anne 2F cabins' Gentleman3 handler prints `_SSAnne2FRoomsGentleman3Text`, restores the field view,
then opens Snorlax's Pokédex entry (`SNORLAX`, internal species `$84`). The port represents screen-buffer restore
with `displayHide` before `displayPokedex`; the field Pokédex path sets the Seen flag only after the page closes
and ten map frames elapse (`main.ts`, `field_pokedex_return`).


- **Mom healing**: RedsHouse1F text ID 1 selects wake or rest/heal/jingle/looking-great at talk time
- **Pokecenter nurse**: generated `pokecenterNurse` script dispatches to `pokecenter.ts`; one display, first-use prompt, HEAL/CANCEL, A6e movement/machine/bow, farewell and outer close. Assembly: `engine/events/pokecenter.asm`.
- **RedsHouse1F TV**: hidden-event coordinates route text ID 2; the handler selects front/back from live facing
- **Oak visibility**: Always hidden in PalletTown via `applyStoryNpcState()`
- **Script NPCs**: Dynamic NPCs in `scriptNpcs[]`, separate from map NPCs, cleared on map change
- **New game start**: RedsHouse2F at tile (6,4), no Pokemon, no items
- **Saffron gate guards (C1 checkpoint-01, C1 checkpoint-02, D3 checkpoint-01)**: `saffron_gate.ts` shares the guard's saved drink bit and first matching `GUARD_DRINKS` removal across four gate rows. Route5Gate triggers at (3,3)/(4,3), turns LEFT and pushes UP; Route6Gate at (3,2)/(4,2) turns RIGHT and pushes DOWN; Route7Gate at (3,3)/(3,4) turns UP and pushes LEFT; Route8Gate at (2,3)/(2,4) turns UP and pushes RIGHT. Route 5 and 7 set the bit after GiveDrink's text; Route 6 and 8 set it before. A refusal trigger uses that gate's own push. The shared text-1 talk retains the Route5Gate UP-push/state quirk for every gate, including the 3-frame end only on Route5Gate's own pass. Before the bit is set, the two new gates' reachable no-drink paths push the player away from the guard counter; the thanks talk appears after a drink. Route 7's `wCurMapScript` clear has no separate visible state in the port; the local gate script ends after its push. The new underground entrance NPCs are ordinary extracted text: Route 7's middle-aged man and Route 8's girl.
- **Machine gifts**: `machine_gifts.ts` registers Route2Gate text 1 and ViridianCity text 6. The Aide checks the saved distinct-owned count against 10 after YES, gives HM05 only when the bag has room, and sets `GOT_HM05` before Flash explanation. The fisherman gives TM42 and sets `GOT_TM42` only on success. Both retry after a full bag; repeat talks use the saved event. Their received-text programs own the item sounds.
- **Celadon gifts**: `celadon_gifts.ts` ports the City gramps' TM41 and the Diner Gym Guide's COIN CASE. TM41's flag follows its received text; COIN CASE's flag precedes its key-item received text. Both retry on a full bag and switch to their explanation after success. Poliwrath prints its line then plays internal species `$6f`'s cry. The Center uses the shared nurse script; its receptionist remains a deferred link-club stub. The Hotel uses the POKECENTER tileset only and has no nurse, PC or blackout landing behavior.
- **Pokemon Fan Club**: `pokemon_fan_club.ts` owns the saved 0/1 map script, first-entry Pikachu run, 10% later-entry roll, cross-wired fan boasts, both cries, the Bike Voucher branches and the printer-free photo party choice. `hidden_events.ts` runs the two wall-picture sprite popups. The Vermilion City return clears Pikachu's map-script active bit; map-specific Joy2/Love2 expressions live in `pikachu/`.
- **S.S. Anne Kitchen**: `ss_anne_kitchen.ts` registers Cook7 text 7. It reads the current `hRandomAdd` bits for the source's three main-course branches without drawing Random; `hidden_events.ts` shares `PRINT_TRASH_TEXT` between the kitchen and Vermilion Gym.
- **S.S. Anne Dock**: `ss_anne.ts` ports `VermilionDock_Script`'s HM01/destination-warp guard, ship departure, simulated UP walk-out and later `WALKED_OUT_OF_DOCK` event. Vermilion City's `curMapLoaded2` callback takes over the walk after the gangplank warp; 05a leaves its drawing work for 05b.
- **Vermilion Gym**: `vermilion_gym.ts` registers Lt. Surge text ID 1, his battle and reward path, and Guide text ID 5; the Guide selects the challenge line until `BADGE_3`. `hidden_events.ts` binds the two up-facing statues to `GymStatueText1/2` with VERMILION CITY / LT.SURGE and dispatches all fifteen indexed cans to `vermilion_gym_trash.ts`; the separate plain can always prints `VermilionGymTrashText`. The handler preserves Yellow's count-three full-byte sampler bug, carry-dependent re-roll and saved pair. It sets lock flags and the Gym map-loaded callback before result text, then waits around each source SFX.

## Lavender Town Little Girl (D1 checkpoint-02)

`small_text_handlers.ts` registers LavenderTown text ID 1 as one `DisplayTextID`. It prints the ghost question, then opens YES/NO: YES (menu item 0) prints the believers line; NO and B print the cartridge's two-paragraph Ha-ha response. The map keeps her WALK / ANY_DIR movement from the ROM.

## Lavender Town buildings and Name Rater (D2 checkpoint-01)

The five Lavender Town doors enter their extracted Center, Mart, Mr. Fuji and Cubone houses, and Name Rater house. small_text_handlers.ts and name_rater.ts own the map people; both the Mr. Fuji house and Cubone's girl, plus the Mart Cooltrainer, read RESCUED_MR_FUJI. The flag remains unset here. Mr. Fuji's row 5 stays deferred to D5, and the Center receptionist stays deferred pending the user decision. The Pokedex, magazine shelves, Pokecenter bench and Pokemon cries use their extracted programs and handlers.

D3 checkpoint-02 adds Celadon's five runtime maps and Route 16. The buildings preserve Celadon as their LAST_MAP parent; only the Pokecenter owns the nurse, Chansey, PC, bench and blackout landing. The Hotel shares its tileset but has no Center interaction. `celadon_gifts.ts` preserves the source order around TM41 and COIN CASE flag writes, while the full item-name text programs own both reward sounds. E1 checkpoint-01 adds `route16.ts` and shared `snorlax.ts`; Route 16's script and map connection are now live.

## Route 16 Snorlax (E1 checkpoint-01)

`route16.ts` supplies the Route 16 flags, text IDs and toggle to the shared `snorlax.ts` reader used later by Route 12. The default branch checks BEAT first; while unbeaten it clears FIGHT on every ordinary pass, then the flute-triggered FIGHT branch prints the woke text, hides toggle `$22`, runs HideObject's UpdateSprites plus Route 16's explicit second UpdateSprites, and starts wild SNORLAX at level 30. The map stays in state 3 until battle return. `wIsInBattle == LOST_BATTLE` resets joy-ignore and the map script without setting BEAT, leaving the hidden toggle in place. Otherwise the script updates sprites, reads raw `wBattleResult`, skips returned-to-mountains text for result 2, sets BEAT, waits Delay3 and returns to state 0. Yellow writes result 2 for both successful RUN and capture, so both skip that text; result 0 (win) displays it. A blackout resets the result byte to 0 in `main.ts` after the lost-battle branch, matching `engine/events/black_out.asm:6`.

## Route 16 Gate (E1 checkpoint-02)

`route16_gate.ts` ports `scripts/Route16Gate1F.asm:1-84` with states DEFAULT, PLAYER_MOVING_UP, GUARD and PLAYER_MOVING_RIGHT. Without BICYCLE in the bag, DEFAULT triggers only on (4,7)–(4,10), prints the wait-up text, then moves `y - 7` squares up. The (4,7) row goes straight to GUARD with no D-pad mask; other rows set the D-pad mask after the UP movement. GUARD chooses the cycling explanation or no-pedestrians text from the live bag and always pushes RIGHT. The final state clears the mask and returns to DEFAULT. Its shared `cyclingRoadGate1FScript` takes a map name, stop rows, excuse text ID/program and two guard programs; `route18_gate.ts` configures (4,3)–(4,6), text 2 and Route 18's guard texts. Both clear `BIT_ALWAYS_ON_BIKE` on every dispatch. The west-door case still lets a player arrive without BICYCLE and pushes them to the east counter row.

The gate's map-script state byte is included in save data; CONTINUE resumes from the saved stable gate positions. Route16Gate2F's boy and girl handlers use the extracted wrapped text programs. The floor disables automatic text-box drawing, and the shared `gate_upstairs.ts` helper ports `GateUpstairsScript_PrintIfFacingUp` (`scripts/Route12Gate2F.asm:68-80`): only UP prints the retained no-border binocular program and performs the normal button wait; other facings return without a box, wait or sound. Route16Gate2F registers both binocular signs through this shared helper, so the later upstairs gates can use the same source behavior.

Route18Gate2F disables automatic text-box drawing, registers the Cook's trade at SPIKE index 5, and routes both binoculars through the same helper. The Cook trades TANGELA for PARASECT nicknamed SPIKE. Route18Gate1F retains the same state transitions and movement as Route16 while using its own four stop rows and source text IDs.

## Route 12 Snorlax and Gate 2F gift (E1 checkpoint-03)

`route12.ts` supplies Route 12's flags, text IDs and toggle `$1e` to the existing `snorlax.ts` map script. Ordinary unbeaten passes clear FIGHT; the flute sets FIGHT, prints the wake text and hides object 1. Route 12 sets `explicitUpdateSpritesAfterHide: false` because HideObject already calls UpdateSprites; the wake path therefore has one sprite refresh before the level-30 wild SNORLAX battle. On loss the shared script resets its script state and FIGHT without setting BEAT, leaving the hidden object and allowing the flute to start another encounter. On win it prints the returned-to-mountains text; successful capture and run (raw result 2) omit that text. Non-loss outcomes set BEAT and end in state 0. Route 12 does not modify the shared script or Route 16's configuration.

`route12_gate.ts` registers the Gate 2F girl and both binocular texts. The girl prints the `<PROMPT>` gift intro, gives TM39, plays the extracted get-item sound in the received text, and writes `GOT_TM39` only after the bag accepts the item. A full bag prints the refusal and leaves the flag clear; later talks print the TM explanation. The binocular signs use `gate_upstairs.ts`: facing UP opens their no-border text, and other facings return without opening a box. Gate 2F disables automatic text-box drawing, and Gate 1F's guard remains a direct extracted text call.

`route12_super_rod_house.ts` handles the Fishing Guru's brother at Route 12's `$BD` house. Bit 5 of `wStatusFlags1` selects the repeat fishing advice. The initial YES branch gives one SUPER ROD; a successful bag insertion sets the bit before the two-part received text and its `get_item1` sound, while NO and a full bag leave the bit clear. The handler follows the Old Rod gift pattern, and using SUPER ROD remains in the E2 fishing gap.

D3 checkpoint-03 ports the Mansion's five maps and scripts in `celadon_mansion.ts`. The granny always prints Text 2; only a living party Pikachu with the player's OT name and ID gets Text 6 and the six happiness ranges from `scripts/CeladonMansion1F_2.asm:34-50`. At happiness 251+, she waits 50 frames and runs clip 23 even if that Pikachu is fainted or boxed (`scripts/CeladonMansion1F.asm:20-30`). The 3F Programmer and Writer switch at 150 owned; the Graphic Artist and Game Designer keep their first text here, with the completed-Dex diploma flow deferred to J2. The three PC monitors and sign are background events. The 2F PC uses the shared generic PC; the Roof House blackboard keeps its A/B-only cursor between headings, and the notebook uses `TMNotebook`'s own wait. Eevee is internal species `$66`, level 25; its toggle `$45` hides on party or box carry and remains visible on a full box path.

name_rater.ts checks the selected Pokemon's full 11-byte OT name and 2-byte ID, treating an empty legacy OT name as the player's encoded name. It keeps NO, B, traded Pokemon and empty-name exits on the cartridge text path, changes only the selected slot, and prints the chosen name through wBuffer. Its naming-screen header uses the species name and icon. Both returns use restoreFieldScreen with the ordinary party or naming UI; gift naming remains on its existing path.

## Pokemon Tower (D2 checkpoint-02)

PokemonTower1F's receptionist has the cartridge's `SPRITE_LINK_RECEPTIONIST` picture and ordinary text pointer. She uses no link handler. The 2F rival text handler prints the encounter line, selects trainer class RIVAL2 and party index `rivalStarter + 1` in cartridge terms (the port's zero-based party index is the starter value), and supplies the cartridge win/loss labels. A missing starter uses the Flareon team without writing the save. The map state machine owns the trigger, six-frame facing delay, loss reset, post-win text, Pikachu step-aside, stair walk and hide (`scripts/PokemonTower1F.asm:5-31`, `scripts/PokemonTower2F.asm:20-125,132-177`).

`pokemon_tower_5f.ts` owns the four-square purified zone at (10,8), (11,8), (10,9), and (11,9). First entry sets `IN_PURIFIED_ZONE`, masks the D-pad, sets `NO_BATTLES`, heals HP/PP/status, fades white for 24 frames, holds white for six frames, fades in for 24 frames, and displays text 7 before clearing the mask. While the flag remains set, passes inside return without a trainer check or a repeat heal; any outside pass clears both zone flags before checking trainers. The map script deliberately waits until after the step's encounter roll to set `NO_BATTLES` (`scripts/PokemonTower5F.asm:16-50`).

`pokemon_tower_6f.ts` checks the (10,16) trigger and starts `RESTLESS_SOUL` (internal `$91`) at level 30 after text 6. The return branch follows `wBattleResult`: 0 sets `BEAT_GHOST_MAROWAK` and prints both halves of text 7 with the ghost cry and 30-frame wait; this intentionally keeps the cartridge's POKÉ DOLL skip. RUN (2) sets state 3 and simulates one RIGHT step to (11,16), then waits `Delay3` and resets to state 0. It is an ordinary simulated step: no step count, poison or encounter. A lost-battle state resets the map script and joypad mask; blackout-pass hold-backs for the 5F and 6F triggers are recorded under J2 (`scripts/PokemonTower6F.asm:25-97`).

On 6F with the SILPH SCOPE, the existing result-0 story branch is now reachable after the battle intro unveils the ghost as MAROWAK. The win still sets the same flag before printing the departed text, waits for `RESTLESS_SOUL`'s cry and 30 frames, and keeps the trigger off after a save and CONTINUE. A scoped loss uses the existing blackout reset path; a scoped RUN still takes the existing push-right branch.

## Route 5 Daycare (E2 checkpoint-03)

`small_text_handlers.ts` registers `daycareGentlemanText` for Daycare text 1. It wraps the extracted scripts in one `DisplayTextID`; the All right then root contains both far texts, preserving the cartridge's “All right then. Come again.” continuation in one print. Deposit uses the field party picker, has no fainted-HP gate, rejects HMs, copies the selected mon into the optional Daycare record, then removes it from the party. The party reconciliation command hides a starter Pikachu follower when deposit leaves no eligible Pikachu in the party.

Withdrawal updates the box level before the party, money and payment branches, and restores the start level whenever the mon stays in care. EXP determines the new level up to 100; at/above 100 it rewrites EXP to the exact level-100 threshold. Fee is BCD-equivalent ¥100 × (levels grown + 1), capped at ¥9999. Payment appends the mon, learns only level moves above the saved start level using `wLearningMovesFromDayCare`, shifts move PP with moved slots and gives newly learned moves base PP, then heals HP. The returned starter Pikachu stores spawn state LEFT and plays clip 35. The source loads `SchedulePikachuSpawnForAfterText` into HL and then overwrites HL with `Bankswitch` without calling it, but that call isn't what places him: `GotMonBackText`'s `PrintText` runs `UpdateSprites` (`home/window.asm:287`), and `TrySpawnPikachu` spawns him from LEFT, one step left of the player and facing the player's way, clearing the state. On deposit, the same `UpdateSprites` in `ComeSeeMeInAWhileText` hides him, so he stays on screen through clip 28. The script models each as a `reconcilePikachuParty` command just before that `printText`: reconcile the party, then the font-loaded sprite update, as the PC's storage return does (note 355 §19–§20). The live Daycare record is optional save data; absent fields restore an empty record without changing the save version.

## Key Files

| File | LOC | Purpose |
|------|-----|---------|
| `oaks_lab.ts` | 188 | Lab source-program displays and retained A6 movement paths |
| `lab_text_handlers.ts` | 32 | Live rival, ball and Oak branches |
| `pallet_town.ts` | 128 | Oak's grass encounter and phase-selected handler |
| `viridian_mart.ts` | 45 | Parcel delivery event |
| `saffron_gate.ts` | — | Shared Route 5, 6, 7 and 8 gate rows: drink removal, trigger squares, push-back and shared talk outcomes |
| `vermilion_city.ts` | 86 | Vermilion City's text handlers (C1 checkpoint-03): Gambler1, the west sailor's ticket check and greeting, Machop's cry and two texts, and Officer Jenny's Squirtle at level 10 after BADGE_3 |
| `ss_anne_kitchen.ts` | — | S.S. Anne Kitchen Cook7 text 7: two text programs selected from the current `hRandomAdd`, with no new random draw (C2 checkpoint-01) |
| `vermilion_small_houses.ts` | 60 | The Vermilion Pidgey house's Pidgey (text, then its cry) and the Old Rod house's fishing guru (BIT_GOT_OLD_ROD set before TakeThis, with the bag-full branch); the youngster, the letter and the gentleman are plain text (C1 checkpoint-04) |
| `route12_super_rod_house.ts` | — | Route 12's Fishing Guru's brother: status-byte bit 5, the SUPER ROD gift, and the source-ordered received text (E1 checkpoint-04) |
| `vermilion_gym.ts` | — | Lt. Surge's battle, Thunder Badge/TM24 reward branches and Guide text (C3 checkpoint-05) |
| `vermilion_gym_trash.ts` | — | GymTrashScript's two locks, sampled pair, result texts, SFX waits and map-loaded callback (C3 checkpoint-05) |
| `machine_gifts.ts` | — | Oak's Aide HM05 and Viridian City fisherman TM42 gifts (A2 checkpoint-05) |
| `pokemon_fan_club.ts` | — | Fan Club Pikachu run, fan and chairman handlers; the printer session remains J2 |
| `viridian_city.ts` | 230 | Viridian City's map script: the three old men, the catch demos, the Gym door (V1e) |
| `pewter_city.ts` | — | Pewter's default/east check, both guides and six transient native escort states (V2b CP3) |
| `pewter_gym.ts` | — | Pewter Gym's guide (V3 checkpoint-03a, text 3): the badge line, or YES/NO with the Pikachu branch on YES only; NO is the free-service line. Brock (checkpoint-03b, text 1): pre-battle speech, male-trainer meet music, state 3, then BROCK party 0 as gym leader 1; both end labels use the Boulder Badge text. Checkpoint-05: a win runs `PewterGymBrockPostBattle` (TM34, BEAT_BROCK, BADGE_1, hide the gym guy and Route 22's first rival, clear both Route 22 events, `setTrainerBeaten` on the Jr. Trainer). A full bag skips GOT_TM34; talking later gives the TM or his advice |
| `museum_1f.ts` | — | Museum 1F's ticket map script and both scientists (V3 checkpoint-02a/02b): the ¥50 ticket; text 3 gives OLD AMBER, hides the display, or says the bag is full |
| `small_text_handlers.ts` | — | Museum 2F's hiker (V3 checkpoint-02b, text 5): no living starter is text 1; happiness under 101 is text 2; 101 or more is text 3 |
| `daycare.ts` | — | Route 5 Daycare deposit/withdrawal handler, money and move-learning branches, and starter Pikachu clips (E2 checkpoint-03) |
| `../daycare_state.ts` | — | Optional in-use mon and exact three-byte EXP step increment with the `$50` high-byte clamp (E2 checkpoint-03) |
| `hidden_events.ts` | — | Scripted hidden events, including Museum 1F fossil pop-ups, Pewter/Cerulean/Vermilion Gym statues, Vermilion Gym indexed trash cans, and shared S.S. Anne Kitchen / Gym trash text |
| `../script/mon_sprite_popup.ts` | — | Fossil picture box, seven-frame transfer, screen thirds, new A/B wait and three-frame restore (V3 checkpoint-02c) |
| `../script/` | 880 | Script types, engine (createScript, advanceScript), controller (updateScript, render helpers); `moneyBox`, `ifEnoughMoney`, `subtractMoney` (V3 checkpoint-02a) |
| `../overworld/story_state.ts` | 126 | NPC visibility, shop availability and defeated tracking |

## Celadon Dept Store scripts (D3 checkpoint-04)

`celadon_mart.ts` registers the 3F TM18 clerk, the roof girl and the roof vending script. The TM18
flag is set before receipt text and remains clear on a full bag; his explanation prints only on later
talks. The girl lists only carried drinks;
she removes the selected drink before the TM bag check and sets that TM's flag after receipt text.
The vending menu always checks ¥200, gives the drink before charging, runs sixty two-frame
`push_boulder` starts, prints the drink name, then clamps the charge at zero and redraws the money box.
The machine's menu draws over the money box through the script menu overlay path documented in
`menus/ARCHITECTURE.md`. The existing `GUARD_DRINKS` route accepts Fresh Water bought at the machine.

Checkpoint-05 registers `CeladonMartElevator` text 1 in `celadon_mart.ts`: `_WhichFloorText` is
printed without delay, then the script yields to the elevator's special list menu. Floor selection
updates both mats and arms the following map-script shake; CANCEL and B leave the mats unchanged.


## Celadon Gym (D3 checkpoint-06)

`celadon_gym.ts` handles Erika's object text. `scripts/CeladonGym.asm:130-133` calls `EngageMapTrainer` before writing `wGymLeaderNo = 4`. `home/trainers.asm:381-423` therefore selects meeting music while Erika is still the engaged class; `OPP_ERIKA` ($25) is in neither list in `data/trainers/encounter_types.asm:1-17`, so the male-trainer meeting tune plays. The port then starts Erika party 0 as a Gym-leader battle. Both battle end labels use the same received-Rainbow-Badge text, as the script does on win and loss. A loss follows the controller's reset path without reward flags.

On a win the handler shows Rainbow Badge info, sets `BEAT_ERIKA`, attempts TM21, shows received or no-room text, sets `GOT_TM21` only after successful receipt, then awards `BADGE_4`, marks all seven object-order trainers beaten, and releases the joypad and Gym script. Re-talking after a full bag repeats the reward script inside the outer dialogue; after `GOT_TM21`, Erika gives advice. Each standard trainer has its own persistent NPC ID so the seven source event bits remain independent across saves. The two statues select text from `BADGE_4` and bind CELADON CITY / ERIKA.

## Game Corner coins (D4 checkpoint-01)

`game_corner.ts` ports GameCorner text IDs 2, 5, 7, 9 and 10. The clerk draws the coin box, asks YES/NO, then checks for COIN CASE, room below 9990, and ¥1000 in that order. A purchase subtracts ¥1000 and adds 50, capped at 9999, before redrawing the box. The three one-time gifts are 10 (`GOT_10_COINS`), 20 (`GOT_20_COINS_2`) and 20 (`GOT_20_COINS`); the second guru deliberately checks equality with 9990, preserving Yellow's bug. The first guru closes its reward text without a second outer button wait. The guide selects its text from `BEAT_ERIKA`.

`HIDDEN_COINS` rows 36–47 use `HIDDEN_COINS_0` through `_11`, based on their original ROM row order. The player must carry COIN CASE; collection adds coins and sets the flag before its text. The (11,7) `COIN+40` event pays 20 because `HiddenCoins` routes its 40 case to `.bcd20`; 9999 selects the dropped-coins text after the addition. Working slot rows expose only the refusal checks in this checkpoint: left/right facing, COIN CASE and a nonzero balance. The three broken-machine texts work from any facing. The lucky index is held in `OverworldState`, drawn from one `Random` result on the map-loaded-2 callback; slot play remains checkpoint 03. The poster/Rocket story and switch remain deferred.

`overworld/game_corner.test.ts` pins the extracted map and entry paths, and `story/game_corner.test.ts` drives visible coin-box/text output and the real text sound IDs. The tests cover all three clerk outcomes, giver branches, ordinary hidden-coin values, the (11,7) typo, the dropped-coins paragraph, and the slot refusals. `debug.ts` includes a front-door Game Corner destination for short play checks.

## Prize Room (D4 checkpoint-02)

`game_corner_prize_room.ts` registers the `$F7` `prizeVendor` script. The bg-event text ID minus 3 selects one of the two Pokémon windows or the TM window. Missing COIN CASE prints its required text and closes without an outer wait. Otherwise the script prints the exchange text, draws the Prize Room COIN box and prize window, then reads A/B at rows 4, 6, 8 and NO THANKS at 10. B and NO THANKS return without a selection; a selected prize asks YES/NO, checks the live balance with `ifCoins(atLeast)`, then uses `giveItem` or `givePokemon`.

TM bag failure prints its no-room text without subtracting coins. Pokémon use the shared GivePokemon generator and its ROM level; anything not added to the party waits on its result text. Only a successful item grant or GivePokemon carry subtracts coins and redraws the smaller coin box. `subtractCoins` rejects negative/non-integer prices or an unchecked underflow. The Prize Room integration test drives visible text and actual inputs for COIN CASE, B, NO THANKS, decline, one coin short, exact-price purchase, full bag, party grant, boxed grant and party-plus-box full; it also checks the Pokedex mark and save/continue result.

## Slot machine entry and session (D4 checkpoint-03a)

`game_corner.ts`'s working-machine path retains the cartridge's facing, COIN CASE and balance refusals. It sets the 7/BAR chance to 250 only when `ctx.eventIndex + 1` matches the loaded-map lucky index, then asks the `main.ts` slot state to run; the other working machines use 253. The session ports the bet, balls, SetFlags and spin/stop logic. After every spin it follows the cartridge `.noMatch` path with “Not this time!”; match checks, wheel-3 rerolls, awards and payout are checkpoint-03b. A completed wager updates the saved `playerCoins` value, and the main integration test saves and continues with the post-round balance.

## Game Corner guard and poster switch (D4 checkpoint-04)

`game_corner.ts` runs the guard's `PrintText`, then the Rocket meet tune, party-7 battle and end text. A loss resets the map script. On a win it prints the after-battle line, selects the direct five-step exit at player Y=6 or X=8, otherwise tries Pikachu's byte program before the eight-step walk-around, then waits for the Rocket to leave and saves its hidden toggle. The exit sets both loaded-map bits, so the next map pass redraws the closed wall and rolls the next lucky-slot index. A CONTINUE in script state 1 resumes the win route; state 2 completes the exit and hides the guard. Neither state has a recovery guard in the cartridge.

`GameCornerPosterText` is a blank bg-event sign whose text handler displays the two paragraphs, waits for SWITCH `$9d` to finish, then requests GO_INSIDE `$ad` and waits before setting `EVENT_FOUND_ROCKET_HIDEOUT` and replacing block (8,2). The handler intentionally does not test the flag, so later reads replay both sounds. The four adjacent squares are tested against map collision: the three above and beside the poster are tile-blocked; (9,5) is the only walkable approach, held by the Rocket until he is hidden. This block lies just beyond the camera edge at all four nominal approaches, so it is updated immediately without `RedrawMapView`; visible block replacements use the shared frame-level redraw path.

## Pokémon Tower 7F (D5 checkpoint-02)

`pokemon_tower_7f.ts` ports `scripts/PokemonTower7F.asm:39-320`. The default map script checks Y=12, clears `EVENT_POKEMONTOWER_7_JESSIE_JAMES_ON_LEFT`, then accepts X=10 or sets the side bit for X=11. It plays `meetjessiejames`; Jessie is shown before James, each with UpdateSprites and Delay3, then text 4 prints without an outer wait, delays ten frames, turns the player up, shows the exclamation bubble and delays twenty more. The left/down-fast movement list is one command and falls through to the three-command right list: Jessie walks 3/4 squares for the X=10/11 sides and stops at (10,11)/(10,12); James uses the complementary 4/3 steps and stops at (11,12)/(11,11). Jessie faces down/right and James faces left/down.

Text 5's paragraphs and continuations scroll with button prompts, then DisplayTextID's outer wait is acknowledged before ROCKET party index 43 (trainer number `$2c`, Meowth/Arbok/Weezing at level 27). Script 7 clears joypad ignore before starting the battle. Both outcomes share the same end text. Loss resets state and joypad ignore only; Jessie and James stay visible, their map objects are not marked defeated, and the next trigger can run. On a win, text 6 prints without an outer wait; its `cont` prompt scrolls, then the native 64-frame delay finishes before the theme replays. The pair is hidden during the black fade, then `pokemontower` is restored and `EVENT_BEAT_POKEMONTOWER_7_JESSIE_JAMES` is set.

Mr. Fuji's text 3 calls PrintText on a `done`-terminated rescue string; after the nested print returns, the handler sets `RESCUED_MR_FUJI` and `RESCUED_MR_FUJI_2`, shows the house's Fuji toggle, hides Saffron E and shows Saffron F. DisplayTextID then owns its outer wait. Script 11 hides Tower Fuji, turns the player up, sets `wLastMap` to Lavender Town, and warps to Mr. Fuji's House destination index 1, at (3,7). The house's two LAST_MAP exits resolve to LavenderTown. Lavender Mart and Cubone House check the exact `RESCUED_MR_FUJI` flag (`scripts/LavenderMart.asm:14-36`, `scripts/LavenderCuboneHouse.asm:20-36`). Checkpoint-03 registers the house's text 5 gift flow below. The main-loop coverage is in `overworld/pokemon_tower_7f.test.ts`.

## Mr. Fuji gives the POKé Flute (D5 checkpoint-03)

`small_text_handlers.ts` registers Mr. Fuji's house text 5. Before `EVENT_GOT_POKE_FLUTE`, it waits at his quest prompt, attempts one POKé FLUTE, then prints the full-bag line without setting the event or, on success, prints the combined `MrFujisHouseMrFujiText.ReceivedPokeFluteText` as one PrintText (received line, `get_key_item`, then the explanation, whose opening `<PARA>` waits with the received line still up), and only then sets the event. Later talks print “Has my FLUTE helped you?” The main test covers bag failure/retry, sound wait, post-explanation flag timing, save/CONTINUE and the repeat line.

## Route 11 gate (F1 checkpoint-01)

`route11_gate.ts` registers Route11Gate2F text 1 as trade row 0 (GURIO), text 2 as Oak's ITEMFINDER aide, and texts 3?4 as the left and right upstairs binoculars. The trade caller stays the exact `tradeDialogue(0, ctx.party)` adapter expected by `trade_callers.test.ts`. The left binoculars select the Snorlax or open-road program from `EVENT_BEAT_ROUTE12_SNORLAX`; both signs use the shared facing-up gate helper and remain silent when Red faces away.

`oaksAideGift` is shared by Route 2 and Route 11. It takes the owned-Pok?dex requirement, item, success flag and repeat explanation. The flag is set only by the successful `giveItem` branch, so a full bag can retry. Route 11 requires exactly 30 species and gives ITEMFINDER; Route 2 retains its existing HM05 behavior.

## Route 15 gate stories (F1 checkpoint-02)

`route15_gate.ts` registers Route15Gate2F text 1 through the shared `oaksAideGift` helper with the cartridge's 50 owned species, EXP_ALL, `EVENT_GOT_EXP_ALL` and `Route15Gate2FOaksAideText.ExpAllText`. The helper sets the flag only after a successful item grant; the full-bag branch leaves it clear. Route2 and Route11 retain their existing helper arguments. Text 2 uses `registerGateUpstairsBinoculars`, which only prints the right binocular program while facing up.

The left binocular is the hidden `ROUTE15_GATE_LEFT_BINOCULARS` event in `hidden_events.ts`. When facing up it opens the DisplayTextID session and prints `Route15UpstairsBinocularsText`; the paragraph break and DisplayTextID A/B wait finish before `displayClose` restores the clean map. ARTICUNO's cry then completes before the existing `MonSpritePopup` opens over that map with `/gfx/sprites/front/144.png` at dimensions `$66`. The popup owns its own A/B wait, and the script clears the automatic background transfer flag after it returns. Other facings return silently. The integration test checks rendered dialogue, map pixels during the cry, cry completion before the popup, and ARTICUNO's rendered sheet tiles with no dialogue box behind the popup.

## Fuchsia City and Good Rod (F1 checkpoint-03)

`fuchsia.ts` registers Fuchsia City text IDs 19–23 as the five Pokémon signs: each prints its extracted sign line, hides the text window, then calls `displayPokedex` with the cartridge's internal species ID. The field page is drawn by the main render branch; returning redraws the map, lets the no-extra-wait close finish, then marks the entry seen. Text ID 24 preserves Yellow's fossil swap: DOME → OMANYTE, HELIX → KABUTO, and no fossil → text only. The six display objects keep their shared plain `FuchsiaCityPokemonText` pointer.

The Good Rod guru uses status-byte bit 4. A successful `giveItem` sets it before the received text, whose extracted program includes `get_item1`; NO and a full bag leave it clear, and a later conversation uses the fish advice. The save layout is unchanged. Fuchsia Pokécenter Chansey reuses the same `NurseChanseyText` and Chansey cry handler as the other centers.
# Fuchsia Gym / Koga (F1 checkpoint-05)

`fuchsia_gym.ts` registers Koga at text 1 and the guide at text 8. The unbeaten Koga path prints his pre-battle text, starts `meetmaletrainer`, sets map script 5 and starts class KOGA, party 0, Gym leader 5. The post-battle map pass resets directly on loss with no reward flags. A win prints the Soul Badge information, sets `BEAT_KOGA`, then gives TM06; the success branch prints the key-item text and explanation before setting `GOT_TM06`, while a full bag leaves it clear. The win then sets `BADGE_5`, marks all six ordinary Gym trainers beaten, and resets the map script. Beaten retalk runs the reward inside Koga's open display while TM06 is missing; after receipt it selects advice.

The reward stays local to Fuchsia. Celadon Erika's implementation and call path remain unchanged because Koga uses different battle class, leader number, flags, map script state, item and text sequence. Both Gym guides use their own badge/event flag. Fuchsia's two hidden statue events bind `FUCHSIA CITY` and `KOGA`, and switch from `GymStatueText1` to `GymStatueText2` on `BADGE_5`.

## Safari Zone gate and game (F2 checkpoint-01)

`safari_zone.ts` ports all seven `SafariZoneGate` script states and registers both workers. Worker 1 handles the coordinate-triggered join, the $500 admission, Yellow's low-cost admission, the four zero-money refusals, and the early-exit / game-over return paths. Admission initializes `wSafariSteps` to 502. On paid, low-cost and free entry, the first two UP steps complete; the second ends at Gate (4,0), where `wJoyIgnore` masks the simulated input at `CheckWarpsNoCollision`'s Joypad re-read. The third UP collides on the edge and warps to Center (15,25), arriving at 500 steps (`SafariZoneGate_2.asm:63-65`, `home/overworld.asm:394-405`). `SafariZoneCheckSteps` tests for zero before decrementing, so the next completed step after reaching zero starts game over. The source's good-haul double write to the first byte of `wSafariSteps` is retained.

Low-cost Text1 prints into the existing insufficient-money box, and the fourth zero-money refusal prints Text8 then the free-ball text into that same box. The low-cost quotient increments before capping at 29, though at most 22 balls are reachable from ¥1–¥499. The early-exit NO stores next script 5 and leaves current script 6 until the next Gate visit; after CONTINUE in the Center, transient next script is 0, so Gate script 6 copies 0 and the still-in-zone default worker trigger runs. The (3,2) trigger sets `PAD_CTRL_PAD` before its right push. TELEPORT clears `BIT_NO_BATTLES` but does not reset Safari state; DIG and the Escape Rope share `ItemUseEscapeRope` and do reset balls, the in-zone event and current Gate script (`start_sub_menus.asm:236-258`, `item_effects.asm:1630-1659`).

The frame check starts game over after the last Safari Ball is thrown. The PA command stops music, starts `safari_zone_pa` as a music effect, and waits for the source channel-5 sound ID before the Times Up / Game Over text and warp. Blackout clears the full `$49` event byte and Safari steps/balls while leaving `wSafariZoneGameOver` alone. Escape Rope and DIG clear the in-zone bit, balls and current gate script while preserving the steps and adjacent game-over bit, matching their separate source paths; TELEPORT has no Safari reset. The new optional save values and the gate's ordinary map script persist; the next gate script is transient and NEW GAME resets the Safari state.

## Safari Zone area maps and HM03 (F2 checkpoint-02)

`maps.ts` now extracts East, North, West, the four rest houses and the Secret House from their existing ROM headers, text tables, objects, signs and hidden item coordinates. The seven previously unresolved Center destinations resolve to those maps with their original destination warp indices. Each new area and house loads the Safari song and Fuchsia palette. The ten item balls use the already present `$C8-$D1` toggle rows; the hidden West REVIVE uses `HIDDEN_ITEM_SAFARI_ZONE_WEST_REVIVE` at `(6,5)`. The existing step logic classifies the `FOREST`, `GATE` and `LAB` tilesets correctly, and wild/fishing rows already cover East, North and West.

`safari_zone_secret_house.ts` registers the Guru's text 1. The first path prints the win text, attempts HM03, and sets `GOT_HM03` only after `GiveItem` succeeds and the received text has run. A full bag prints the no-room line and leaves the flag clear for retry. Later conversations select the explanation text. Main integration coverage exercises the handler, item order, each branch and save/continue; map tests cover the new doors, texts, pickups and Safari status across all forest maps and houses.

The handler follows `scripts/SafariZoneSecretHouse.asm`: the win text precedes `GiveItem HM_SURF`, successful receipt precedes `EVENT_GOT_HM03`, and either no-room or already-got text leaves the reward unchanged. Its four text roots alias the script's local labels and FAR children from `text/SafariZoneSecretHouse.asm`; the ROM-backed text test checks each source body and symbol address. The Secret House is reachable through West's existing warp network, while the four rest houses retain plain extracted NPC text.

## Warden's House and HM04 (F2 checkpoint-03)

`wardens_house.ts` follows `scripts/WardensHouse.asm`: `GOT_HM04` selects the explanation first, GOLD TEETH selects the trade next, and `GAVE_GOLD_TEETH` selects the thanks path before the initial gibberish. The trade's single text program includes both FAR children with `sound get_item1` between them; the source bytes have no text terminator after the sound. The teeth are removed and `GAVE_GOLD_TEETH` is set after that text. `GiveItem HM_STRENGTH` sets `GOT_HM04` only after the received-item text; no room leaves it clear, so the thanks branch can retry. Live tests cover the YES/NO/B choices, full bag, save/continue retry, and explanation.

## Route 16 Fly House and HM02 (F2 checkpoint-05)

`route16_fly_house.ts` registers the brunette girl as text 1 and Fearow as text 2. The girl checks `GOT_HM02` first. Before receipt, she prints the retreat text and attempts HM02; a full bag prints the no-room text without setting the flag. Success sets `GOT_HM02` before the received-item text, whose extracted program plays `get_key_item`. Later talks select the explanation. Fearow prints its extracted text, plays species `$23`'s cry and waits for the cry through the shared script controller. The extracted `Route16FlyHouse` map uses the Route 16 return warp and the celadon song.

## Saffron stories (G1 checkpoint-01)

`saffron.ts` registers Pidgeot and Pidgey with their extracted child text in a retained box, followed by one `playCry` for PIDGEOT `$97` or PIDGEY `$24`. `handlerAction`'s generic `cry` tail detection routes these entries through the handler, so the parent's extracted cry operation does not run a second time. The shared script controller waits for the cry before the ordinary display close and input wait.

Mr. Psychic's handler checks `GOT_TM29`, prints the initial prompt, then tries to give TM29. Success runs the receipt text and sets the flag afterward; a full bag prints the no-room line and leaves the flag clear for retry. `hidden_events.ts` selects the Saffron Center bench's first or second extracted text from `EVENT_BEAT_SILPH_CO_GIOVANNI`, using a new text box. The Saffron Center registers the same Chansey cry handler used by the other Centers.

## Silph Co story handlers (G1 checkpoint-02a)

`silph_co.ts` registers the 2F, 3F, 4F and 5F worker texts. The three post-Giovanni workers choose between their two extracted texts using `EVENT_BEAT_SILPH_CO_GIOVANNI`. The 2F worker prompts for TM36, gives it once, sets `GOT_TM36` before the received-item text, and leaves the flag clear when the bag has no room. `silphCo1FScript` runs on every 1F pass, as `SilphCo1F_Script` does: once Giovanni is beaten it shows the receptionist one time, in the toggle and the live NPC, and ends in `updateSprites` like `ShowObject`. `story/silph_co.test.ts` checks the gift branches and worker text selection, while `main_silph.test.ts` checks receptionist visibility and interaction through the game loop.

G1 checkpoint-03 adds the ten 6F-10F worker text pairs and the 7F LAPRAS, 9F nurse and elevator handlers. LAPRAS gives internal species `$13` at level 15; the description comes before `GOT_LAPRAS`, a gift sent to the box waits for a button before the description, and with the party and box both full only `BoxIsFullText` prints. All three paths share `displayTextID`'s one close, which always waits for a button: this script calls `EnableAutoTextBoxDrawing` after GivePokemon. The nurse heals in the same script pass before a 24-frame white fade, three held-white frames and a 24-frame fade-in, then prints the second line. The handler switches to the thank-you line alone after Giovanni. The elevator handler prints `_WhichFloorText` without delay and lets `elevatorPanel` own floor selection. `story/silph_co.test.ts` checks each branch's exact command order; `main_silph_upper.test.ts` checks live gifts, worker interactions and the nurse frame trace through `main.ts`.

G1 checkpoint-04 adds the 11F handlers. The president's text comes before the MASTER BALL, and `EVENT_GOT_MASTER_BALL` is set after the receipt text, unlike TM36's flag. A full bag prints `NoRoomText` and leaves the gift for later; after the gift he explains it. `silphCo11FJessieJamesText` is the pair's shared text: the line, 10 frames, the player turns down, the bubble, 20 frames. The scene uses it as text 8, without the closing button wait; texts 4 and 6 are the same with it, and nobody can reach them in play. `story/silph_co.test.ts` checks the commands and `main_silph_11f.test.ts` the live branches.

## Copycat's House and Fighting Dojo (G2 checkpoint-01)

`copycats_house.ts` registers Chansey, Copycat and the 2F PC text handlers. Copycat gives TM31 before removing one POKé DOLL, so a full bag preserves both the flag and the doll and remains retryable. The no-doll, full-bag, successful gift and already-got branches retain their distinct outer waits. Chansey's text stays in its box through the cry.

`fighting_dojo.ts` gives the Master text 1 and both prize-ball scripts. The Master callback stops music, starts `meetmaletrainer`, and advances map script 3 before closing and starting trainer class BLACKBELT, party index 0. The post-battle map script resets on loss; on win it marks the Master and each Blackbelt beaten before text 8. HITMONLEE hides its ball before the two events; HITMONCHAN sets the events before hiding its ball. Both species are seen by `displayPokedex` before the ball text and YES/NO. A party receipt closes without an outer button wait, while box transfer and box full keep one.

The `main.ts` trainer callback is shared by script-state and display-open entry. The field Pokédex return picture skips actor drawing during its ten cartridge delay frames, then returns to normal rendering. The Fuchsia sign loop shares that return state and is covered by `main_fighting_dojo.test.ts` alongside the Dojo gift page.

## Sabrina, the MARSHBADGE and TM46 (G2 checkpoint-02)

`saffron_gym.ts` registers Sabrina and the guide. Sabrina's first talk retains her text box, switches to `meetmaletrainer`, sets map script state 3 and starts trainer class SABRINA at party index 0 with Gym leader number 6. State 3 releases the input lock and resets to default after a loss. After a win it locks D-pad input while showing Marsh Badge information, sets `BEAT_SABRINA`, and gives TM46. A successful receipt runs text 11 before setting `GOT_TM46`; a full bag runs text 12 and leaves the flag clear for a later retry. `BADGE_6` and all seven trainer beaten states are set in both reward outcomes before control returns. The guide reads `BEAT_SABRINA`; the Gym statue reads `BADGE_6`.

`story/saffron_gym.test.ts` checks the handler branches and command order. `main_saffron_gym.test.ts` checks Sabrina's win and loss through `main.ts`, full-bag retry, trainer state, dialogue, battle sound and frame trace, and the guide/statue before and after the badge.

## Giovanni, the EARTHBADGE and TM27 (I1 checkpoint-01)

`viridian_gym.ts` registers Giovanni and the Gym guide. Giovanni's pre-battle text starts `meeteviltrainer` before the script-3 battle handoff (GIOVANNI party index 2, Gym leader number 8). A loss returns the Gym script and joypad to default without reward flags. A win prints the badge explanation, sets `BEAT_VIRIDIAN_GYM_GIOVANNI`, and offers literal TM27; only a successful receipt sets `GOT_TM27`. Both gift outcomes set `BADGE_8`, mark trainers 2–9 beaten, show Route 22's second rival and set its two encounter flags. With a full bag, retalking runs the reward inside the open box and has no outer closing wait. With TM27, the farewell text stays over the 32-tick fade out, hidden sprite update, three-tick delay and 32-tick fade in, then closes without another press. The statues select their text from `BADGE_8`; the guide selects from Giovanni's beaten flag.

`story/viridian_gym.test.ts` checks the map data and Giovanni's command branches. `main_viridian_gym.test.ts` checks the spinner routes and timing, real movement and battles, reward and retry, the farewell canvas and save persistence, guide/statues, and Escape Rope/DIG refusal through `main.ts`.

## Summer Beach House (H1 checkpoint-01)

`summer_beach_house.ts` registers the non-surfing-Pikachu branches for the Surfin' Dude, Pikachu, three posters and printer. It reuses `displayTextID` for extracted text, keeps Pikachu's box open through `playCry(0x54)`, and disables the printer's outer button wait because its extracted text ends with its own wait. `main_summer_beach_house.test.ts` checks both door approaches and mats, all text facing squares, the measured FAST text and cry frames, and one press to close each message.

## ARTICUNO and standing wild Pokemon (H1 checkpoint-03, notes/414 §19.5)

`standing_pokemon.ts` holds the rows for wild Pokemon that stand on a map with a trainer header (`STANDING_POKEMON`;
ARTICUNO and MOLTRES are the rows). A row names the map, the object, the species and level, the event, the toggle, the text
program and the map script that waits for the result. `standingTalkScript(row)` is the talk: the text
(`SeafoamIslandsB4FArticunoBattleText`, "Gyaoo!"), then the cry (`playCry` with the species' dex-order number), then a
callback that stops the music, plays the trainer's music while the box waits (`meetMusicFor` of the species name, as
EngageMapTrainer reads it, which gives `meetmaletrainer`), sets B4F's script to 4 and leaves the battle pending.
`standingBattleAction(map)` starts the wild battle as the box closes, ARTICUNO at level 50: `main.ts` calls it when the
talk's script ends, as `.checkForOpponent` follows `DisplayTextID` in the same pass (home/overworld.asm:112-122). That is
the frame a talked-to trainer's battle starts on too. Script 4 is the result, in
`seafoamB4FTable`. Not lost: `standingBattleWon` sets EVENT_BEAT_ARTICUNO, hides toggle $EB and its sprite with
`UpdateSprites`, then input comes back, the presses are discarded and the script is 0. Lost: input comes back and the
script is 0, and ARTICUNO stays. A won, caught or run-away battle takes the same path (EndTrainerBattle runs on any
result that is not a loss). ARTICUNO's sprite is solid before the battle, so the player cannot walk through it.
- **MOLTRES (I1 checkpoint-04b, notes/442 §25).** The second row: `VictoryRoad2F`, object 6, dex 146, level 50, `EVENT_BEAT_MOLTRES`, `TOGGLE.MOLTRES` (`$5b`), text 6 (`VictoryRoad2FMoltresBattleText`, "Gyaoo!"), result script 2. It is a trainer-header object, so the battle's result is the trainer map's script 2 too: `standingBattleAction` remembers the row it starts (`fought`), `victoryRoadBattleResult` hands it out once with `takeFoughtStandingPokemon(mapName)` and calls `standingBattleWon` only when the battle was not lost, then `trainerMapScript` runs as always. `clearStandingBattle` forgets the remembered row. A lost fight leaves MOLTRES (event clear), and a trainer beaten on 2F never gets MOLTRES' row. Tests: `main_victory_road_fall.test.ts` (items 11 and 12), `overworld/victory_road.test.ts` (the row against pret's object, header, text and toggle) and `story/standing_pokemon.test.ts`.
- **Tests.** `main_articuno.test.ts` (the text, the cry, the music, the battle, a second A press, the four results with
  CONTINUE, the lost reset and the solid sprite) and `story/standing_pokemon.test.ts` (the row, the talk's commands, the
  battle action, a won result and a started battle).

## Cinnabar Island's locked Gym door (H2 checkpoint-01)

- **`cinnabar_island.ts`** is `CinnabarIsland_Script`. Every pass clears `EVENT_MANSION_SWITCH_ON` and
  `EVENT_LAB_STILL_REVIVING_FOSSIL`, before anything else is looked at. Then, with no SECRET KEY in the bag and the player on (18,4), it
  shows `CinnabarIslandDoorIsLockedText`, moves the player one step down and waits three frames.
- **The turn.** The cartridge faces the player up before the text (Viridian's locked Gym doesn't), so the text uses `playerFacing: 'up'`,
  which turns the player as the box opens. A `facePlayer` before it would delay the box by two frames.
- **What it leaves out.** The cartridge's second script state (`SCRIPT_CINNABARISLAND_PLAYER_MOVING`) is the step and the wait inside the
  one script, so no number is saved. `BIT_CUR_MAP_LOADED_1` is read by the Mansion's and the Gym's own scripts.
- **Tests.** `main_cinnabar.test.ts` (the three sides, the BICYCLE, the frames, Pikachu, the key in the bag and in the PC) and
  `overworld/cinnabar.test.ts` (the commands).

## Cinnabar Lab (H2 checkpoint-02)

`cinnabar_lab.ts` registers the Metronome Room scientist's TM35 gift and the Fossil Room scientist's three-event fossil flow. TM35's event is set after the receipt text. The fossil list filters the bag in fixed DOME, HELIX, OLD AMBER order, stores the chosen internal species byte before YES/NO, removes the item after the separate handed-over text, and sets the two waiting events after the go-for-a-walk text. A pass on Cinnabar Island clears the waiting event; corridor visits do not. The ready branch sets the handoff event before the level-30 `givePokemon`, clears all three events on party or box success, and leaves the first and third set when the party and current box are full. Party receipt closes without a button; box receipt and refusal wait for one.

**Button presses.** The script has no waits of its own. A text that ends in `prompt` waits inside `printText`; one that ends in `done` goes straight on, so YES/NO opens by itself after "live again!"; and `displayTextID`'s closing wait is the last press. Adding a `textButtonWait` after a `prompt` makes the player press A twice, the second time with no arrow on the screen. `main_cinnabar_lab.test.ts` pins every stop of all eleven conversations.

`events.ts` stores `wFossilMon` as one masked byte. `save.ts` has optional `fossilMon`, defaulting to zero for old saves without a save-version change; `main.ts` saves/restores it and clears it for NEW GAME. `small_text_handlers.ts` registers the Lab's rows 7 and 8 and Fossil Room row 3. The four new map rooms and their text symbols are documented in `overworld/ARCHITECTURE.md`.

`main_cinnabar_lab.test.ts` checks both sides of the door warps and their sounds, Lab texts/PCs/bookshelves, TM35 retry/event timing, fossil list ordering, the drawn arrow and frame delays, cancellation, each fossil handoff, the whole walking round trip, party and alternate-box collection, two full-box refusals, CONTINUE from the room and island, missing-byte migration, NEW GAME reset, all three trade movies/refusals/repeats, and BICYCLE/ESCAPE ROPE/DIG plus field moves in the new interiors. `overworld/cinnabar_lab.test.ts` checks the extracted data and runtime map wiring.

## Pokémon Mansion switch (H2 checkpoint-03a)

`story/pokemon_mansion.ts` holds the four switch scripts (`MANSION_1F_SWITCH` text 4, `MANSION_2F_SWITCH` 5, `MANSION_3F_SWITCH` 6, `MANSION_B1F_SWITCH` 9). The facing check is the hidden event's own (`player.ts`). The text is "A secret switch! Press it?" with its YES/NO box opening by itself. YES: `onMapLoaded1` sets the door pass, "Who wouldn't?" prints, go_inside plays without waiting, EVENT_MANSION_SWITCH_ON flips, and the box closes with no outer wait. NO or B prints "Not quite yet!" and closes on the press. 1F's switch uses the 1F programs; the other three use the 2F programs. The island's script clears the event on every pass (`cinnabar_island.ts`).
- **Tests.** `src/main_mansion.test.ts`: the five switches (YES on and off, NO, and B: presses, programs, event, sound, the doors before and after the box), the switch from the side, and the way to the SECRET KEY.

## Cinnabar Gym: the quiz, the trainers and Blaine (H2 checkpoint-04)

`cinnabar_gym.ts`. The six machines are hidden events (`CINNABAR_QUIZ`) with the cartridge's argument byte, `(right menu item << 4) | gate`. Intro, question and YES/NO run in one `displayTextID` with no outer wait; B is NO. A right answer sets `curMapLoaded1` before its text, sounds `go_inside` only for a gate that was shut, redraws inside the box, and the next pass redraws again. A wrong one buzzes, and if the gate's trainer is unbeaten sets the opponent and the wrong-answer bit for the map script, even when the gate is already open. A talked-to trainer (text IDs 2 to 8) gives his after-battle text, or the gate's hint, or fights; `startBattle` carries `engaged`, so a beaten one looks about. Blaine has no meeting music; his TM38 is offered again, inside his own box, until the bag has room.

## Route 22 rival and Oak's Poké Balls (I1 checkpoint-02)

`route22.ts` registers Route 22 text IDs 1 and 2 for direct talk; each selects its before/after text from that rival's BEAT event and never starts a battle. `overworld/route22.ts` owns script states 0 through 7, including the two coordinate-triggered battles, their losses, the starter-dependent RIVAL2 party, the two exits, and the terminal no-op. The player's facing goes to the text's `displayOpen`, because the cartridge's `wPlayerMovingDirection` shows only at the text's opening `UpdateSprites`; the first battle's lower square writes none. `main_route22_rival.test.ts` asserts both approach rows, their exact squares and ticks, both battle labels and exits, repeated losses, the rival music starts, and Route 22's restored song.

`buildOaksLabPokedexScript` arms the first Route 22 rival, clears the second-battle event, shows the first rival and releases input together after its map-music restore. `labOakText` checks owned count and bag contents before the first-battle BEAT event; inside his text it sets `GOT_POKEBALLS_FROM_OAK`, calls `GiveItem` for five balls and prints the same text regardless of whether the bag accepted them. This keeps the full-bag loss from the cartridge. The tests in `main_route22_rival.test.ts` and `oaks_lab.test.ts` cover those branches and the route-on event/toggle.

## Route 22 Gate and Route 23 (I1 checkpoint-03, notes/442 §16)

`route22_gate.ts` registers the gate guard's text 1 and dispatches its row trigger at (4,2)/(5,2). A row step turns the guard LEFT before DisplayTextID; talking does not turn him. The text checks `BADGE_1` each time. Without it, the two refusal programs share one box around `SFX_DENIED`, then the gate's saved script state 1 pushes DOWN, releases the D-pad mask and waits three frames before returning to 0. With it, the program owns its item jingle and state 2 stays saved, so crossing the row does not ask again. `maps.ts` resolves the north LAST_MAP doors to Route23 and the south doors to Route22.

`route23.ts` keeps the seven row checks in Route23.asm order. The map script's automatic check uses each passed event, with the x < 14 exception on row 35; the seven text handlers always check their badge, bind its cartridge name in `nameBuffer`, and set the event only after the approved text. State 2 goes back to 0 on the next pass without a scene, so that pass still reads the joypad. Refusal plays the denied sound before the closing press and pushes DOWN without the gate's three-frame delay. The route reset consumes `curMapLoaded2` before door step-out, clears the four Victory Road boulder events, shows toggle `$7C`, hides `$60`, and updates sprites after each object call. `main.ts` also sets `curMapLoaded2` on a lost Route23 battle, matching the existing battle-return path. Indigo Plateau outdoors has its two UP-facing HQ hidden events; its lobby doors and Route23's Victory Road doors remain ordinary floor in this checkpoint.

`main_route23.test.ts` covers the live gate, the seven checks, warp paths, reset entries, wild battle result, full route, sign and hidden items. `story/route23.test.ts` pins extraction data and the Route23.asm badge row mapping.

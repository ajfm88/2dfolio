# Overworld Architecture

## Repel

`repel.ts` owns the transient step counter, reset on New Game and Continue and retained across maps and battles. The encounter stage applies NewBattle and TryDoWildEncounter guards before decrementing; expiry displays the extracted text and resumes at warp, while a positive counter filters the selected encounter against party slot 1's level. The counter is outside the save schema.

## Walking poison (A3 checkpoint-03, live)

`walking_poison.ts` is `ApplyOutOfBattlePoisonDamage`'s HP rule (`engine/events/poison.asm`). `walkingPoisonSteps` damages one living PSN member per resume and yields before the next member, so a later slot is unchanged during the earlier faint text. `applyWalkingPoison` still drains that iterator. On a normal step, `step_end.ts` runs `count → pikachu → poison → encounter → warp → connection`. Walking happiness stays in the Pikachu stage, before poison. Simulated steps, including scripted movement and each ledge-hop half, stay `warp → connection`.

`main.ts` state `walking_poison` is the frame program. Each faint opens `PokemonFaintedText` (`nameBuffer` = nickname, `wJoyIgnore` cleared) and waits for the full close. `isFieldStatusStarter` then plays clip 4 and `PSNFNT` (tiers -5/-5/-10, mood `min(mood, $62)`). Any remaining PSN inverts BG and window-priority grass for five frames (`rBGP` `$e4` → `$1b`) and then plays `poisoned`. Sprites stay on their OBJ palettes. All-party blackout shows `PlayerBlackedOutText` and then the shared money/heal reset plus `handleBlackoutWarp`, without `endTrainerBattle`. Otherwise the pass continues at encounter in that same tick. A Pikachu map script cannot reach this stage: `movementActive` blocks the pass. The link guard and Safari rules remain absent; forced Cycling Road rules are live. Daycare EXP is now applied in the preceding `pikachu` stage. Detail is in `notes/143-a3-plan.md`.

## Daycare EXP (E2 checkpoint-03)

`daycare_state.ts` stores the optional live Daycare record. `handleStepComplete` calls `incrementDaycareMonExp()` only in the `pikachu` stage, after the Pikachu-map-script and non-empty-party checks and before walking happiness. Simulated movement does not enter this stage; the port has no link connection. The increment wraps the three EXP bytes and applies the ASM's high-byte `$50` clamp, including its low-byte preservation behavior on an increment from `$50ffff`. Level and stats stay unchanged until withdrawal.

V5g3 checkpoint-01 (note 106; user-verified): the warp's door sound is `PlayMapChangeSound` by the tile under the player (`map_change_sound.ts`), not the destination; `$0B` plays GO_INSIDE except in FACILITY/CEMETERY, otherwise GO_OUTSIDE.

## S.S. Anne maps (C2 checkpoints 01–05a)

`overworld_controller.ts` dispatches the Dock script. A pre-existing `STARTED_WALKING_OUT_OF_DOCK` takes the source's
walk-out completion branch first; otherwise the `GOT_HM01` guard and `wDestinationWarpID == 1` are required. On warp 1,
if `SS_ANNE_LEFT` is clear the script runs the departure; if it is set the script skips departure and starts the
three-UP walk-out. A different arrival warp does nothing. The departure ports the ship's
music change, command waits, horn calls and 1,024-frame scroll interval, then
decrements `GameMap`'s active warp count so the departed ship entrance is unavailable. Sprite updates are gated from
the scroll interval through ship erasure, including the Pikachu follower; map entry and Continue restore updates.
Checkpoint-05a changes timing and game state only. Drawing smoke, water, ship movement/erasure and the standing image
is the 05b seam.

The Dock queues three simulated UP presses after departure. The first two move from (14,2) onto the (14,0) gangplank
warp, but the end-step Joypad re-read is masked by `wJoyIgnore = PAD_BUTTONS | PAD_CTRL_PAD`, so neither press warps.
The third UP collides at the edge and takes `CheckWarpsCollision` into Vermilion at (18,31). The `curMapLoaded2`
callback then starts Vermilion's own two UP presses to (18,29); there is no pending Dock press after the collision
warp. The later Dock visit sets `WALKED_OUT_OF_DOCK`; departure itself never sets that event
(`VermilionDock.asm:12-27,39-46`, `VermilionCity.asm:38-46,101-123`).

`wDestinationWarpID` is stored with the main-data save fields. A warp writes its destination warp index, a connection
retains the previous value, and special loads such as battle return and blackout use `$ff`; Continue restores the
saved index, while older saves default it to 0. `curMapLoaded2` is set on `EnterMap` paths, including normal warps and
battle return, but not by connection crossings. Its two readers are Route 25's `route25ToggleBillsScript` and
Vermilion City's `VermilionCityLeftSSAnneCallbackScript`; each consumes the bit. `ExtraWarpCheck` gates both warp
paths. Function 1, `IsPlayerFacingEdgeOfMap`, applies to every non-OVERWORLD, non-SHIP, non-SHIP_PORT and non-PLATEAU
tileset, plus `SSAnne3F`, except Rocket Hideout B1F/B2F/B4F and Rock Tunnel 1F (the later function-2 maps). It passes
only at the matching map edge while facing outward. OVERWORLD and PLATEAU keep their coordinate-only approximation.
SHIP and SHIP_PORT use function 2, `IsWarpTileInFrontOfPlayer`: the tile one step ahead against the per-facing carpet lists of
`WarpTileListPointers` (`warp_carpet_tile_ids.asm`; down `$01,$12,$17,$3D,$04,$18,$33`, up `$01,$5C`, left `$1A,$4B`,
right `$0F,$4E`), not the standing-tile lists of `WarpTileIDPointers`. `SSAnneBow` checks only tile `$15` in front,
regardless of facing. A non-instant warp on a function-1 map fires at the end of an outward step when a real direction
is held; a collision warp requires the same outward facing. The simulated-step shortcut stays on the existing ship
paths. `GameMap.usesExtraWarpCheck()` remains ship-specific because the carried `BIT_STANDING_ON_WARP` depends on that
set; `usesFunction1WarpCheck()` selects the new edge predicate independently.
`CheckWarpsNoCollision` warps at once on a door or standing warp tile; otherwise it requires the map's `ExtraWarpCheck`
predicate and a held D-pad. This lets holding an exit direction onto a gangplank warp leave at the end of that step.
`CheckWarpsCollision` warps on a bump only when the same map predicate passes (`home/overworld.asm:211-221`), so a
side-wall bump on a warp does nothing. Function-1 step warps require a real held direction; the ship path alone keeps
the `stepWasSimulated` exception. The function-1 census test pins every non-instant exit to an edge. Between two ship maps the player arrives with the cartridge's own
`BIT_STANDING_ON_WARP` (`OverworldState.warpStandingBit`, applied in `main.ts` `handleWarpLoad`). `CheckWarpsNoCollision`
sets it, then `IsPlayerStandingOnDoorTileOrWarpTile` clears it for a non-door warp tile (`$37,$39,$4A`) but not a door
(`$1E`) or an extra-check tile; `CheckWarpsCollision` keeps it; only the next step's check clears it after that
(`home/overworld.asm:266-267`). So the stairs (2F ↔ 3F, 1F ↔ B1F, 1F ↔ 2F) land with it clear and a bump does
nothing, while a cabin door carries it onto the cabin mat. A door landing's step-out clears it (note 251 §18).

Checkpoint-05's live edge coverage also walks out the top and bottom Route 5 and Route 6 gate warps. Indoor door
coverage enters Vermilion's Mart, Pokécenter, Gym and Pidgey house, tests Pikachu bumps, and confirms the Gym's two
doormats accept the held outward step without a second bump.

Checkpoint-03 extracts SSAnne2F, SSAnne2FRooms, SSAnne3F and SSAnneBow; the 1F stairs now resolve to 2F. The new maps
use SSAnne1F as their last-map parent. SSAnne2FRooms and SSAnneBow join `TRAINER_MAPS`; the rival object is present
but initially hidden by its OFF toggle.

Checkpoint-04 adds `SSAnneCaptainsRoom` (`$65`, SHIP, 3×4 blocks) and the saved 2F rival scene. `ssAnne2FScript`
ports states 0 DEFAULT, 1 START_BATTLE, 2 AFTER_BATTLE, 3 EXIT and 4 NOOP from `scripts/SSAnne2F.asm:13-22`:
state 0 checks (36,8)/(37,8), shows the rival, ignores the D-pad, moves him down three/four steps, then stores state 1;
state 1 waits for movement, faces and introduces the rival, then starts RIVAL2 party 1 and stores state 2. State 2
resets to 0 on loss without hiding him; RIVAL2's saved victory text is not printed by `HandlePlayerBlackOut`, which
prints that trainer text only for RIVAL1. On a win, the rival's Cut Master text precedes the x=37 four-DOWN path or
the x=36 RIGHT plus five-DOWN path. The alternate track begins after the movement (`SSAnne2F.asm:107-145`), then
state 3 restores default music, hides the rival and stores terminal state 4 (`:147-159`). The trigger's approach at
(36,5) reaches the Captain warp at (36,4) without crossing y=8.

The Captain room door joins `SSAnne2F` (36,4) and `SSAnneCaptainsRoom` (0,7) through the existing SHIP warp path.
The source/landing feet tiles are `$39`/`$37`, so both instant warps clear the carried bit and neither arrival bumps
back. `BIT_NO_NPC_FACE_PLAYER` is shared in `events.ts`: EnterMap clears it, then the Captain map script sets it on
each pass until HM01. A talk request stays pending in `Npc` while the bit is set; the rub handler clears it after the
`pkmnhealed` wait and ship-music restart, so the next sprite update services the turn. A full bag still records the
rub event and allows another rub, but leaves `GOT_HM01` clear. The room uses Vermilion palette and `ssanne` music;
its `$37` and `$39` door tiles play GO_OUTSIDE under `PlayMapChangeSound`.

## Bicycle (C1 checkpoint-06)

`bicycle.ts` owns the three values of `wWalkBikeSurfState` (0 walking, 1 biking, 2 surfing), its
five bike tilesets, the Route 23 / Indigo Plateau map exceptions and the five
no-bike-music maps. `save.ts` persists the riding byte as an optional field, so old
saves load walking. Map loads silently clear biking on unsupported tilesets and surfing when tile animation is absent; supported
connections keep it. `BagSession` bypasses USE/TOSS for BICYCLE and delegates the
mount/dismount and GotOn temporary walking state to `main.ts`. `Player` selects the
extracted `red_bike.png`; the pace adds a second 2 px advance on ordinary passes,
but skips ledges and NPC movement scripts. Each completed 16 px step still runs the
existing count, happiness, encounter, warp and connection checks once.

Pikachu remains eligible in storage while hidden by the bike state. Getting off
resets the spawn state to default and places the follower on the player's tile;
unsupported-map dismounts use the destination map's ordinary warp spawn.

F1 checkpoint-04a adds `BIT_ALWAYS_ON_BIKE` as a separate persistent status bit. The
eight `ForcedBikeOrSurfMaps` rows stay in cartridge order; checkpoint-04b extracts
Route18's two `(33,8)/(33,9)` bike rows from the existing table. `CheckForceBikeOrSurf`
runs after map-entry coordinates are loaded on normal warps, battle return, Continue,
blackout and Escape Rope loads. A clear bit plus Route16 `(17,10)` or `(17,11)` sets
the bit and bike state, reloads the bike sheet, hides the follower through the bike
visibility rule, and requests default music. A set bit suppresses every later row.
The optional save field keeps the bit across Continue and defaults clear in older
saves. MainMenu loads it from a valid version-2 save before either menu choice, so
NEW GAME without `Init` retains a saved set bit through `PrepareOakSpeech`.

Route16Gate1F clears the bit on each script dispatch. DIG and TELEPORT clear it when
the field warp starts, Escape Rope clears it before its departure animation, and
both walking and battle blackouts clear it in the shared reset. Route17's idle
`ForceBikeDown` runs after the joypad read and injects only held DOWN when no D-pad,
A or B button is held and no trainer approach is active. Its held DOWN does not erase
the real `hJoyPressed` edge. On Route17 the second bike advance is skipped while UP,
LEFT or RIGHT is held. The BICYCLE item checks the status bit first and prints
`CannotGetOffHereText`, then resumes the item loop.

Route17 (`$1c`) is a 10×72 block OVERWORLD map joined north to Route16 and south to
Route18. Route18 (`$1d`) is 25×9 blocks with its east edge joined to Fuchsia City;
Fuchsia's west connection is offset +4 blocks. Route18 uses the Cycling Road sprite
set west of x=34 and Fuchsia's set from x=34 onward, ROUTE palette and `routes3`
walking music; the bike override requests `bikeriding`. Its two west-door squares
force the bike through the existing table. It has three Bird Keepers, two signs and
the extracted grass table. Gate 1F shares Route16's parameterized guard script; Gate
2F registers SPIKE and both up-facing binocular signs. Reachability and live frame
coverage for Route 18 and the Fuchsia west edge are pinned in `route18.test.ts`,
`main_route18.test.ts` and `main_fuchsia.test.ts`.

## Random

`main.ts` installs its page-lifetime `sessionRandom` (`BattleRandomState`) through
`overworld_random.ts`. It owns `hRandomAdd` / `hRandomSub` across overworld play and battles.
Outside battle, `random(carryIn)` runs the cartridge's ADC/SBC with the existing `RANDOM_CYCLES`
accounting, returns Add, and exposes SBC's exit borrow as `carry`. A battle attaches the bytes
to BattleState and returns them on detach; direct owner draws throw while attached. Before
main installs it, module tests get a lazy zero-HRAM owner with an incrementing stand-in DIV.

VBlank's Random runs first in `gameTick` after the page frame increments, before game-state
dispatch, unless a battle owns the bytes. It receives carry 1 while the existing play-time
predicate counts, 0 otherwise (`home/vblank.asm:43`, `home/play_time.asm`). Encounters draw
nothing: they compare Add to the rate and use Sub for the slot; the existing clamp remains.

Call-site carries follow the ASM (note 74 §1): NPC direction and every movement-rest path 0;
Pikachu glance 1 from `CP $5`, antic 0 from `JR NC`; walking happiness 0 from `AND A`.
The gift uses two calls: first with 0 for Speed/Special, second with the first call's SBC
borrow for Attack/Defense. `createPokemon` draws nothing and defaults omitted DVs to zero.
Production code never calls `Math.random`; tests pin the owner with `pinOverworldRandom(byte)`.

Accepted approximations: the cartridge's main-menu LoadSAV may set the timer-counting bit
before Continue is chosen, while the port uses its existing play-time predicate; the
255-hour maximum is not modelled because port play time has no cap; DIV remains the frame
model `floor((70224 * frame + cycles) / 256)`, not the real boot clock. Battle frames skip
the VBlank call because that engine does not yet model it; note 57 backlogs it separately.
The player ID and other unreachable Random callers remain with their feature backlogs.

A5d CP4 wires `transition_screen.ts`, `battle_transition.ts`, `battle_transition_tables.ts` and
`transition_screen_render.ts` (note 65 §10.13). The logical/shown cells, window/OAM DMA, palette bytes and inherited
BG thirds follow the checked CP1 frames. Captured origin IDs 0–359 are distinct from FF/blank sentinels.
Prime at entry; thereafter call screen.vblank(), resume the CPU generator, then render. The prologue is 8 frames,
the tail 9; all eight transitions are present, including both spiral bugs. Capture takes map-only pixels plus
bound actor callbacks and preloaded raw sheets, using each NPC's cartridge textId as its slot. Raw frames and
positions freeze; BGP shades only the map before independent OBJ mapping. Rendering never ticks. Main's shared
battle entry stops at E, resumes PlayBattleMusic at E+1 and captures/primes at E+2. It owns the shared clock
in this state, retains black through Battle.init or catch-demo asset readiness, then hands off. Raw sheets
are already cached by awaited loadSprite; capture uses the synchronous getLoadedRawImageData accessor.
The ROM object count fills missing/filtered slots as hidden, leaving only slots beyond the count unused.
Script aliases use Pallet Oak slot 1, entering Lab Oak slot 6 and desk Oak slot 3. The old plural module is gone.

A5d CP2 prepares `battle_transition_choice.ts`: standalone data loader, the three-bit choice,
first-living-lead/last-trainer-member levels, the approved Oak empty-party name-byte model, and OAM rank/cap
helpers. CP4 loads its data at startup and uses these helpers for every main battle entry.
`sprite_index.ts` tracks the single hTextID/hSpriteIndex byte at actual writes: land collision after the mask,
A after hidden events/bookshelves, START, sight-trainer display, Pikachu display/return, and explicit script
metadata. Turns and no-collision scripted movement retain it. Metadata on ScriptCommand has no frame cost.
Use cartridge IDs for the future capture; the Lab's runtime NPC array is reordered. Note 65 §10.11.

Healing-machine CP3: `healing_machine.ts` owns the machine's OAM scanout, OBP1 palette swaps
and blocking frame sequence (note 59). `GameMap.load` awaits both palette variants for POKECENTER
tilesets before gameplay, ensuring the first monitor render does not wait on a cold image request.
The nurse's script owns the following sprite update, healing and map-music restart.

## Map System

Maps are JSON files in `data/maps/`. A map references a tileset (e.g., `"OVERWORLD"`) which determines:
- **Tileset image**: `TILESET_FILES` mapping in `map.ts` (e.g., `OVERWORLD -> overworld.png`)
- **Blockset**: `TILESET_BLOCKSET` mapping -> `blockset_*.json` (4x4 tile patterns per block)
- **Collision tiles**: `COLLISION_NAMES` mapping -> `collision_tiles.json` (walkable tile IDs per tileset)
- **Grass tiles**: `GRASS_TILES` mapping in `map.ts` (for wild encounter triggering)

Walkability check: `isWalkable(tileX, tileY)` checks tile at `(tileX, tileY + 1)`, the bottom-left tile of the player's 2x2 sprite area. An out-of-bounds step is rejected when that edge has no extracted connection. Route 10 south connects to Lavender Town at offset 0, and Lavender's west edge connects to Route 8 at offset 0; Lavender's south edge stays shut.

D1 checkpoint-01 adds Route 9, Route 10 and Rock Tunnel Pokecenter. Cerulean east joins Route 9 at offset 4; Route 9 and Route 10 join at offset 0. D1 checkpoint-02 adds RockTunnel1F and RockTunnelB1F, including both Route 10 doors, eight reciprocal ladder warps, and the south exit. `resolveLastMap` returns Route10 for both floors, preserving the Center's LAST_MAP doors and the blackout/field-warp landing. Both floors are trainer maps, use the CAVE palette and `dungeon3` music, and keep their cartridge wild encounters.

D3 checkpoint-02 adds Celadon City and the Center, Diner, Chief's house and Hotel. Route 7's west edge connects into Celadon at offset -4. Celadon's west connection joins playable Route 16 at offset +4; the reverse connection is extracted on Route 16. Connected-map blocks remain scenery, while the player's movement crosses only edges with a map connection. From Celadon, Route 16's reachable row is (27,10) through (39,10). Route 16 loads its own Snorlax and six Bikers and participates in the ordinary wild encounter loop. Its Snorlax's text ID 7 dispatches the existing `Route16_TextPointers` program even though the extracted NPC dialogue field is empty.

E1 checkpoint-02 extracts `Route16Gate1F` (`$BA`) and `Route16Gate2F` (`$BB`). Route16's eight gate warps at (17,10–11), (24,10–11), (17,4–5) and (24,4–5) enter the matching Route16Gate1F door; each gate door returns through its corresponding `LAST_MAP` warp. The stairs at Gate1F (6,12) and Gate2F (7,7) connect both floors. Route16's Fly House warp at (7,5) still targets unextracted `$BC`, and the warp failure keeps the player on Route16.

`home/overworld.asm:700–728` selects `IsWarpTileInFrontOfPlayer` for every OVERWORLD, SHIP, SHIP_PORT and PLATEAU map, plus Rocket Hideout B1F/B2F/B4F and Rock Tunnel 1F. `map.ts` now uses that function-2 carpet test for those whole tilesets and named maps. The earlier port used the function-1 edge test for OVERWORLD, so Route16's door carpet was blocked despite the matching warp event. The Route16 door checks now use the actual directional carpet lists (`$0F/$4E` to the right and `$1A/$4B` to the left); bike-backed live steps cross all four lower-door directions.

The Route16 CUT swaps are `$60 → $6E` and `$0B → $0A`. With no CUT, the east-side reachable set is only (27,10)–(39,10). A live CUT from (34,10) changes Route16 block (17,4), then reaches (25,4) and the upper door at (24,4), entering Gate1F at (7,2). From the east-side start, the exact post-CUT reachable rows are `2:24–35`, `3:24–35`, `4:25–35`, `5:25–35`, `6:24–35`, `7:24–35`, `8:24–34`, `9:34`, and `10:27–39`; the upper corridor and north-east grass open. From the west door's landing at (17,10), Route16's reachable rows are `10:1–5,7–17`, `11:1–8,10–16`, `12:1–2,4–10,12–16,18–23`, `13:1–13,15–23`, `14:1–11`, `15:1–11`, `16:1–11`, and `17:1–4,6–11`. Route16's south edge now enters Route17, whose own south edge remains a border.

D3 checkpoint-03 adds Celadon Mansion 1F, 2F, 3F, Roof and Roof House (`$80`–`$84`). The three Mansion doors in Celadon City are now open; the back alley is reachable from the north city lane without Cut. Every floor resolves `LAST_MAP` to Celadon City and uses Celadon's palette and music. The back stair branch from 1F through 2F and 3F reaches the Roof House; the front branch stays separate from that gift path. The Mansion 1F remains in `PikachuSpawnDelayedMapList`, so the back entry places Pikachu on the player tile before its normal door step.

`PlayerStepOutFromDoor` now sends a collision-checked simulated DOWN through `Player.update`. The simulated input is cleared before the ordinary sprite and terrain checks; a blocked landing turns the player down, plays the usual collision sound once, and returns control without moving. Other `forceStep` callers and open door steps are unchanged. The committed blocked landing set is the five Mansion staircase landings plus Cerulean City's (27,11), where Guard 2 blocks the step.

LavenderTown is an outdoor OVERWORLD map. All six doors open: five buildings (D2 checkpoint-01) and PokemonTower1F (checkpoint-02). The north edge connects to Route 10; unsupported south and west edges remain closed.

### Lavender Town buildings (D2 checkpoint-01)

The five extracted interiors use LavenderTown as their LAST_MAP parent and its LAVENDER palette. The Escape Rope and shared field-warp destination row lands at (3,6) facing down. The Center and Mart use pokecenter, Mr. Fuji and Cubone houses share lavender without restarting it, and Name Rater's house uses cities2.

### Routes 7 and 8, Saffron gates and Underground Path (D3 checkpoint-01)

Route 7, Route 8, both gate maps and all three Underground Path maps are extracted. Route 8 joins Lavender Town at offset 0; this is the only open edge among these two route maps. Route 7's route edges and Route 8's west edge remain closed. Both routes use the ROUTE palette and `routes3`; the gates and their short entrance buildings use `cities1`, and the west-east tunnel uses `routes1`. Route 8 is a trainer map with its nine cartridge trainers and route wild table; both routes load their cartridge grass tables. The two Cut trees at Route 8 (29,12) and (41,10) are the only paths into its fenced grass. Its road to Lavender stays passable without Cut.

Route 7's sprite split is x=17 (Celadon/Saffron); Route 8's is x=3 (Saffron/Lavender). Route 7's entrance building resolves LAST_MAP to Route 7, and Route 8's entrance building resolves it to Route 8. The west-east tunnel's two doors lead to their corresponding short buildings; hidden NUGGET (12,2) and ELIXER (21,5) use persistent item flags. The guards share the existing Saffron drink bit and talk handler; their trigger rows preserve their distinct push directions and bit/text order (see `story/ARCHITECTURE.md`).

### Pokemon Tower 1F through 7F (D2 checkpoints 02–04, D5 checkpoint-02)

PokemonTower1F through PokemonTower7F are the extracted 10x9 CEMETERY floors. All use the GRAYMON palette and `pokemontower` music, resolve LAST_MAP to LavenderTown, and use GO_OUTSIDE on every source-CEMETERY warp. Floors 3F–6F join `TRAINER_MAPS`; 5F, 6F and 7F dispatch through their own map scripts first. The 3F/4F wild tables have rate 10 and Gastly/Haunter slots; 5F/6F have rate 15 with the source Cubone slot (level 20 on 5F, 22 on 6F). Toggle rows 58–64 are the 3F Escape Rope, 4F Elixer/Awakening/HP Up, 5F Nugget, and 6F Rare Candy/X Accuracy. The 7F map `$94` uses its existing rate-20 Gastly/Cubone/Haunter table and toggle rows `$41`–`$43` for Jessie, James and Mr. Fuji. The 1F–7F stairs now connect both ways, including 6F's former `$94` destination. The two 1F door mats return to Lavender. Lavender's Tower approach is GO_OUTSIDE because its source tile is not `$0B`; the destination does not choose this sound (`home/overworld.asm`, `PlayMapChangeSound`).

The 2F rival's map-script state machine is in `pokemon_tower_2f.ts`. It triggers at (15,5) or (14,6), records which side he is on, writes the live facings, waits six frames, then opens the text. A lost battle returns to the default state and keeps him visible. A win sets the beaten event and D-pad mask, prints the second text, runs Pikachu's right-side movement only when ON_LEFT is clear, then starts the rival's all-button-masked walk to the stairs. When movement ends, the script hides toggle row 57, clears the mask, restores map music and returns to state 0 (`scripts/PokemonTower2F.asm:20-125`, `scripts/PokemonTower2F_2.asm:1-12`).

`pokemon_tower_5f.ts` checks the four purified-zone coordinates on each default pass. The first inside pass sets `IN_PURIFIED_ZONE` and `NO_BATTLES`, restores party HP, PP and status, then runs the three 8-frame white palette steps, two 3-frame delays on white, the three fade-in steps, and text 7. Further passes inside return without a trainer check or another heal; an outside pass clears both flags before the trainer check. A step into the zone can still roll its encounter before the next map-script pass. A lost-battle pass holds the zone event for J2 because the blackout host accepts only `trainerEngage` actions.

`pokemon_tower_6f.ts` triggers the fixed internal wild species `$91` at level 30 on (10,16). Result 0 sets `BEAT_GHOST_MAROWAK` and prints text 7 around the species cry and 30-frame wait; this preserves the cartridge's POKÉ DOLL result-zero skip. RUN (result 2) pushes RIGHT to (11,16) with one `pushPlayer` press (`releaseJoyIgnore`: the mask clears when the press runs out). Like every simulated step it counts no step, poison or encounter, and Pikachu swaps places as usual. It then waits three frames and resets state 3 to 0. Lost battles reset state and the joypad mask; both 5F/6F trigger hold-backs on blackout passes remain J2 (`scripts/PokemonTower5F.asm:16-50`, `scripts/PokemonTower6F.asm:25-97`).

`pokemon_tower_7f.ts` follows `scripts/PokemonTower7F.asm`. On Y=12 it clears the inverted ON_LEFT event before selecting X=10/11, starts `meetjessiejames`, shows Jessie then James with a three-frame update gap, and runs text 4's ten-frame delay, up-facing turn, player exclamation and twenty-frame delay. Jessie moves first; the one-step left table falls through the three-step right table, so Jessie/James stop at (10,11)/(11,12) for X=10 and (10,12)/(11,11) for X=11. Text 5's final page and DisplayTextID wait are acknowledged before ROCKET party `$2c` (party index 43); both battle results use the same end text. A loss resets state and joypad ignore but leaves both sprites visible and the beat flag clear, so the next encounter can run. A win displays text 6, waits its 64 frames, replays the theme, fades the pair out, restores Tower music and sets the beat flag. Text 3's Fuji rescue sets both rescue flags and toggles the house Fuji on and Saffron E/F off; the follow-up warp uses Mr. Fuji's House destination index 1, landing at (3,7) facing up. Its LAST_MAP exit returns to LavenderTown. `pokemon_tower_7f.test.ts` drives those paths through `main.ts` and checks the dialogue waits, side positions/facings, music, fades, blackout, reentry, house arrival, Lavender toggles and saved results. `lavender_buildings.test.ts` covers the Lavender text branches reading `RESCUED_MR_FUJI`; house Fuji's own text pointer remains unregistered until checkpoint 03.

With the SILPH SCOPE, the fixed encounter goes through the normal wild intro: GHOST, `UnveiledGhostText`, the OBJ/BG `MarowakAnim` handoff, then MAROWAK and the battle sound. Its animation runs eight OBP1 flashes, three fade-out steps and four fade-in steps; transfer is disabled only around the picture swap. Scoped ordinary Tower wild battles keep their species name, front picture and cry. On a 6F Master Ball attempt, the battle item checks map `$93` plus `RESTLESS_SOUL` after `IsGhostBattle` has allowed the throw, then returns the `$10` missed-ball branch and consumes the ball. A win follows the existing departed cry/30-frame branch and persists `BEAT_GHOST_MAROWAK` through CONTINUE.

## Map sprite sets (A5b2 data, A5b4 runtime)

`data/map_sprite_sets.json` (mirrored in `static/`) is the cartridge's sprite-set
tables. `sprite_sets.ts` loads it once at startup and computes text/START close
costs from the current map and player step position. Additive `mapObjects` lists
all cartridge object pictures before NPC filtering, including hidden, dropped
and duplicate objects; Red's 2F correctly has an empty list.

Outdoor maps (id below `$25`) use `MapSpriteSets`: a value 1–10 is that set, and
`$f1`–`$fc` is a `SplitMapSpriteSets` row. A coordinate below the divider takes
the first set; equality takes the second. Route 20's selector is `$f8`, and that
linear row stays in the file, but `GetSplitMapSpriteSetID` does not use it. Its
branch cuts X at 43, 55 and 62. Between 43 and 54 the Y cut is 13; between 55
and 61 it is 8. Below the cut is set 10, at or above it is set 1. West of 43 is
set 1; at or east of 62 is set 10.

Indoor maps do not use those rows. `LoadSpriteSetFromMapHeader` fills 11 slots
from the live picture ids: Pikachu (`$3d`) is reserved in slot 0 and stays a
walking picture, slots 0–8 are walking, slots 9–10 are still (picture id ≥ `$47`).
The scan is 14 NPC slots. The same picture id occupies one slot. Overflow is
dropped. A walking picture is 12 tiles per copy; a still picture is 4. The size
comes from the sheet table's length byte with its nibbles swapped, not from a PNG.

`pictureIdsBySprite` is the canonical engine-name registry (`prof` is Oak).
Alias ids stay separate pictures. One copy of N tiles costs floor(N / 8) + 1
frames. On a normal walking close only slots 0–8 copy, so the close is
5 + 2 × W frames. The runtime helpers are tested against independently parsed
ASM and all current map fixtures. Bike state uses the same two 12-tile player copies
as walking, so it keeps the 5 + 2 × W frame cost; Surf still asserts until that
mechanic exists.
Text/START closing freezes the world, hides the window after its first frame,
retains UI coverage, and ends with one real UpdateSprites. START uses the
`menu_closing` state and does not synchronize Joypad during the copies.

## Bookshelf Interaction

`getBookshelfPredef(tileX, tileY)` matches `BookshelfTileIDs` (tileset, tile, predef). `PrintBookshelfText` runs only when the player faces up, and only on the one tile directly above the player's step (screen (8,7)). The Town Map shelf uses that same gate.

`Player.checkInteraction` uses `OverworldLoop`'s order (A1b): hidden events →
bookshelf only when no hidden event matched → signs → NPCs. Since V5c checkpoint-06 a
hidden event matches by coordinates only, the first row on the step in front of the
player. A routine's own facing test (`HiddenEvent.facing`) that the player does not
meet ends the interaction: no bookshelf, sign or sprite. The caller supplies the
hidden-item flag test; a found hidden item skips the bookshelf and falls through to
signs/NPCs. A person two steps away answers only over one of the tileset's counter tiles (`COUNTER_TILES` in `map.ts`, from `tileset_headers.asm`).

## Item pickups (A1b, DECISIONS #41)

`item_pickup.ts` builds pure command lists from `PickUpItem`, `HiddenItems` and
`Route1PrintYoungster1Text` (`notes/18-a1b-plan.md`):

- NPCs with extracted `item`: open DisplayTextID at T, give and hide at T+20,
  then PrintText `FoundItemText` begins writing at T+23. Its program plays
  `get_item1`; Hold and the map's close follow its return.
  A full bag prints the no-room text and waits silently for A/B; the ball stays.
- Hidden items: open at T, print `FoundHiddenItemText` directly at T+20 with
  `nameBuffer`, then give; success sets the event flag and
  waits for current SFX before `get_item2`. A full bag keeps the flag clear, waits
  silently, then replaces the text with its `cont` failure and a final silent wait.
- Route 1's sample: set the flag first, show the sample with a protected `prompt`,
  give, then show the success/jingle or failure and wait silently before closing.
  A full bag permanently loses the sample, as on the cartridge.

The cartridge's toggle model is live since V5c checkpoint-03b: `toggleable_objects.ts` owns 32 flag bytes, saved as `toggleableObjectFlags`; older saves migrate from `hiddenObjects` and event flags. `hideObject` / `showObject` take a `TOGGLE` index. Hide refreshes the collision mask; show runs `updateSprites`. The bag's 99-per-slot and first-overflow rules live in `items.ts`; duplicate ids are valid.

## Tileset Sharing (important for adding new maps)

- `DOJO` and `GYM` share `gym.png`, `blockset_gym.json`, collision `'Gym'`
- `REDS_HOUSE_1` and `REDS_HOUSE_2` share collision `'RedsHouse2'`
- `MART` and `POKECENTER` share `pokecenter.png`, `pokecenter.bst`, collision `'Pokecenter'`
- `FOREST_GATE`, `MUSEUM`, `GATE` share `gate.png`, `gate.bst`, collision `'Gate'`

## Frame Rate Control

- Adjustable FPS via `-`/`+` keys (steps of 5, range 10-200, plus the Game Boy rate as a stop between 55 and 60; default the Game Boy's 59.7275 Hz since 2026-09-25, `core/tick_clock.ts`, DECISIONS #33)
- Persisted in localStorage key `p151-f`
- Toast overlay shows new value for ~2 seconds on change

## Pace: the overworld pass (A6a, DECISIONS #36)

The ASM's `OverworldLoop` calls `DelayFrame` twice per pass, so **everything that moves in
the overworld advances once every two frames**. Text, script `wait`s, fades, audio and
battles still count frames. `walk_pace.ts` (pure, tested in `walk_pace.test.ts`) holds
the state machines; `Player`, `Npc` and `PikachuFollower` run them.

- **`PassClock`** (`main.ts`): the states `overworld` and `script` run
  a pass on every second tick (`emotion_bubble`, A1c, counts frames and runs none). Entering them from anything else restarts the pair, as
  `jp OverworldLoop` does. A6d uses `delay(1)` after the extra landing pass, so its continuation is
  three frames after the landing update.
  While Pikachu's scripted movement runs (`pikachuFollower.movementActive`, A6e) no pass
  runs and the pair restarts, so the next pass comes two frames after the call returns.
- **The player** (`PlayerWalk`): 2 px a pass, 8 passes (16 frames) a step. A step's first
  2 px move in the pass it starts. **The next step starts in the pass after one ends**
  (no gap), so step triggers run before a held direction carries the player on. That
  fixed the held-key trigger bugs, and Viridian's `cancelMovement` workaround is gone.
  - **Turning** costs one pass, only when `wCheckFor180DegreeTurn` is set (a pass with
    nothing pressed sets it; a turn clears it, and so does any key a menu reads,
    `input/turn_check.ts`) and the direction isn't the last stop direction. The turning pass skips `UpdateSprites`, and the sprite shows the new
    facing at the next one.
  - **Bumps** walk in place and replay `collision` only when it isn't already playing.
  - **A ledge hop:** a collision pass, then 16 passes over 32 px with
    `PlayerJumpingYScreenCoords`, then a landing pass with one extra player animation
    tick and `UpdateSprites`. `isLanding` blocks map scripts, input and interactions;
    `isMoving` is false there. A 1-frame hold plus the normal pair places the continuation
    at armed+37 (landing at +34). `finishLanding()` clears the ledge flag before input,
    or before a script push advances to text. `startedFollowStep` reports both halves
    (passes 1 and 9), while `justStartedStep` retains its existing start meaning.
  - **Hop map-script boundary** (V4 checkpoint-03): `mapScriptBoundary` is true at rest, while a hop is armed, and when a moving hop's progress is exactly 16px. It is false on the other moving passes and during the landing continuation. `isBusy` stays true at that midpoint. Ordinary map scripts dispatch there.
  - **Interrupted hop** (V4 checkpoint-04, note 89 §16): `PlayerWalk` keeps what the cartridge keeps apart. `hopping` is HandleMidJump's table, ticked once per pass by `preparePass()` (main calls it before RunMapScript, so a spotting at pass 9 sees jump Y `$31`; `cancelPrepared()` hands the tick back when a script takes the pass). `simActive`/`simIndex`/`simSlot0` are the ledge's two simulated presses (index 2 armed, 1 after the first read, 0 after the second). `simMove` marks the hop's two 16 px halves. `jumpFinished` waits for a zero walk counter before `landingPending`, decided at the top of the pass (`preparePass`): pass 16 is `_HandleMidJump`'s `cp $10` pass. A nonadjacent trainer's walk-up (`startTrainerWalkUp(…, player)`) calls `zeroPendingSimulatedPress()` (MoveSprite_ zeroing slot 0): at pass 9 the zero entry is a valid read that presses nothing (no second half, no follow command, walk counter stays zero, `simulating` stays true), the next zero-counter read exhausts the cursor (`simExhausted`: Player clears `wJoyIgnore`, that pass presses nothing) and the ledge flag survives. From pass 11 the physical pad can start an ordinary step (the flag skips land collision, `stepWasSimulated` is false, the follow command still carries the ledge flag); the arc finishes on its own clock and the landing needs the walk counter at zero (pass 16 idle, pass 17 for the uninterrupted hop whose counter is still 1 on pass 16, pass 19 after a step from pass 11). `restOfPass` always ends the preparation, so a pass that returns early (START suppressed by trainer sight, a refused interaction) still gives the next pass its own jump tick; only the bubble's suspension carries a prepared pass over. An adjacent trainer never zeroes slot 0, so the hop completes and the text opens after the landing hold. `isBusy` includes `simActive`. `readJoypad(masked)` runs on every zero-counter pass and keeps raw history while the ledge's wJoyIgnore masks the report, so START held from the midpoint read has no fresh edge at landing. `collisionSprite().y` carries the jump Y (DetectCollisionBetweenSprites reads wSpritePlayerStateData1YPixels). Warps, CONTINUE and a new game call `cancelMovement()`.
- **NPCs** (`NpcWalk`, `UpdateNPCSprite`'s statuses): a normal step is a start pass plus
  16 × 1 px (34 frames). Yellow's fast codes `$04`–`$07` are a start pass plus 8 × 2 px
  (18 frames). `moveNpc` `modes` and `moveParallel` `npcModes` choose per step.
  - **In step** (`DoScriptedNPCMovement`, `moveParallel` `npcInStep`, Oak's walk to the
    lab): an init pass, then 2 px a pass.
  - **Starting a step** can't happen while the player is mid-step.
  - **Wanderers** rest 1–256 passes between steps.
  - **A scripted walk** defaults to one resting pass and ends one pass after its last pixel.
    `startScript(..., { keepStatus: true, bytesToFF: true })` opts into MoveSprite's
    preserved status/delay and STAY/NONE write. Existing callers retain their defaults.
- **Walk animation** (`WalkAnim`, `AdvanceScriptedNPCIntraAnimFrameCounter`): the frame advances every 4 updates. Frames
  0–3 are stand, walk, stand, walk, with the last one x-flipped facing up or down
  (`WalkingDown2`/`WalkingUp2`), so the feet alternate. Pikachu's frame advances every 2
  updates, or every 5 below happiness 80.
- **`UpdateSprites`** is `sprites.ts` `updateSprites()`. `PlayerWalk.pass` calls it where
  the ASM's loop does, so Pikachu, whose follow command is appended after `UpdateSprites`,
  moves one pass behind the player.
- **The joypad** (`input.ts` `readJoypad`): the overworld reads it on standing passes, and
  a button counts as pressed when it is down at a read and wasn't at the one before.
  Menus synchronize it every frame. Since A5a the text printer reads it only where
  Joypad runs (not during opening, ProtectedDelay3, scroll or sound waits). START held across a
  step opens the menu when the step ends, and a tap released between reads is lost, as on
  the Game Boy.

## Pass order, encounters and NPC visibility (A6b)

`main.ts` calls `runMapScript` before reading the joypad on every standing overworld
pass. Pallet, Viridian, Pewter (V2b CP3) and the lab triggers run there, and since A1c trainer sight
(*Trainer sight* below). `step_end.ts` defines the pure check order: count → Pikachu happiness
and mood → encounter → warp → connection. Turns roll without counting. Each ledge
hop half and door exit is simulated and only checks transitions.

Since V5c checkpoint-05, Blue's House's and Pallet Town's resting scripts run on every
zero-counter pass, ahead of the `doorExitStep` guard. Blue's House sets `ENTERED_BLUES_HOUSE`
on each of those passes. Pallet runs `palletTownScript`: the Poké Ball preamble in every state,
then the Daisy body only while `FOLLOWED_OAK_INTO_LAB` stands in for `wPalletTownCurScript`
= `SCRIPT_PALLETTOWN_DAISY`. The swap hides sitting Daisy and shows walking Daisy, and each
of those calls `updateSprites` (`HideObject`'s and `ShowObject`'s `jp UpdateSprites`). A save
that already holds `GOT_TOWN_MAP` sets `ENTERED_BLUES_HOUSE` at load.

The byte step counter and post-battle cooldown live in `OverworldState`. Every
`EnterMap` (warps, loading a save, battle returns) resets the step counter and rearms
an active cooldown to 3. Seamless connections bypass EnterMap and preserve them.
Ordinary steps decrement before encounters, making the first two steps calm and
the third eligible. The 256-step happiness coin flip only awards a healthy party
Pikachu; walking moves mood exactly one unit toward 128 (nonempty party only).

`EncounterContext` models the implemented NewBattle/TryDoWildEncounter gates.
Indoor map classification follows FIRST_INDOOR_MAP, with FOREST's grass-only
exception. Grass/water tests use the bottom-left tile. Repel stays in A3.

NPC availability uses stable player map coordinates, the 4/5-step window, and a
standing image refresh, with scripted sprites exempt from the window. Oak's in-step
engine separately refreshes its animation while the player moves. `captureUi`
renders UI once to a transparent Canvas, recording boxes in `ui_tiles.ts` before
NPC rendering: any of a sprite's four footprint tiles under UI hides it whole.

Talk-facing is retained. `requestFacePlayer()` records the shared `BIT_FACE_PLAYER` request; `UpdateNPCSprite` keeps
it pending while `BIT_NO_NPC_FACE_PLAYER` is set, then turns the NPC away from the player's direction on its next
update. Fixed-facing STAY sprites use NpcWalk's ready/resting
cycle, with a random 0–127 delay (0 = 256); the next fixed turn waits for a standing
player. A6c (below) generalized that cycle to every ordinary sprite.

## NPC movement and sprite collisions (A6c, `notes/10-a6c-plan.md`)

**Live movement bytes.** `NpcWalk` keeps `movement1` (STAY / WALK) and `movement2` (a
fixed facing, NONE / ANY, UP_DOWN, LEFT_RIGHT) apart from `NpcData`: `direction` → fixed,
else `walkDir` → the axis, else NONE (STAY) / ANY (WALK). Since V5c checkpoint-04 those
two fields are the cartridge movement bytes, and the map's NPC array is `object_event`
order, so sprite slot n is object n. A script's terminator sets
`movement1` to STAY without a random byte and leaves the sprite ready; a beaten trainer
gets STAY/NONE (below). A map load rebuilds both bytes from the data.

**A try** (ready, player standing; `UpdateNPCSprite .randomMovement`): one random byte
picks the direction (`npcDirection`: 00–3f / 40–7f / 80–bf / c0–ff, axes folded per the
table in `walk_pace.ts`), drawn even for STAY and fixed facings. The facing and unit step
vector are written first, so a blocked try still turns. STAY always fails; WALK checks, in
order, the destination's lower-left terrain, the screen edge, the collision mask and the
displacement bytes. A failure draws a second byte, `& $7f` → the delay (0 waits 256), and
clears the vector. An ordinary step draws its delay on its last pixel. So NONE STAY sprites
turn in place at random and fixed ones return to their facing. **The picture of a failed try comes
one update later** (`Npc.update`): `CheckSpriteAvailability` draws before the try, and `TryWalking`
draws only a step that starts. It matters when no update follows: a rival turned by the box's closing
update goes into the battle, and through the whole fade after it, with his old picture (I1 checkpoint-02).

**Displacement bytes** (`npcDisplacement`): 8 and 8 at `InitializeSpriteStatus` (the
`Npc` constructor stands in for `EnterMap`'s UpdateSprites); up/left fail at zero,
down/right add as bytes (255 → 0). Yellow dropped Red/Blue's limit, so there is no origin
box. Scripted steps never touch them. A sprite that walked in step with the player
(`DoScriptedNPCMovement`) holds afterwards, as `UpdateNonPlayerSprite` keeps routing it there.
Its `mapStepX/Y` freeze at the initial map position while drawn/collision pixels move.
`endInStep()` removes that route without changing the saved status, delay or movement bytes;
Pallet's Oak retains his old route and never calls it.

**Explicit placement** (V2b CP2): `setSpritePosition1(mapStep, screenDx, screenDy)` keeps
map and drawn positions separate. A normal ready update with the player standing
recomputes pixels from map coordinates before starting a step. Resting/moving updates
do not recompute. This makes Pewter's gym offset last exactly one pass if resting,
zero if ready. `restoreSpritePosition2(saved)` restores map-derived pixels: the saved
position is off-window at RESET and cannot reveal stale screen bytes. `setLiveFacing`
and `showStandingImage` write separate facing/image state; ordinary `faceDirection` writes both.

**Simulated joypad** (`simulated_joypad.ts`, V2b CP2): DecodeRLEList includes/counts its
sentinel; PewterGuys overwrites the last real byte after the caller's decrement.
`SimulatedJoypad.next()` reads backwards and enables collision only after index reaches
zero. `Player.simulatedPass` bypasses turning and, at a nonzero index, all land collision.
Null consumes one standing pass and still updates sprites. The controller records
Pikachu's command after those updates. Completed simulated steps reach main's ordinary
warp/connection checks. The four literal RLE lists and both coordinate tables are
checked independently against ASM and symbol-addressed ROM bytes.

**Screen basis** (`sprite_collision.ts`): a sprite's `XPIXELS/YPIXELS` are its world pixels
minus the player's plus ($40, $3c), as bytes. The camera is unchanged (A6b F-1 stays
separate). Edge test: `u8(Y + 4 + dy) < $80` and `u8(X + dx) < $90`, unit deltas.

**Collisions** (`collisionMask`, `DetectCollisionBetweenSprites`): each axis coordinate is
snapped to its 16 px block and tagged 0 still / 7 forward / 9 backward; an axis overlaps
when the unsigned difference is at most the two half-widths (7 still, 9 moving). The bit
is X when the sprite's own Y half-width is smaller, else Y. Unavailable sprites (hidden,
off the window, image $ff) never block. Pikachu never enters the player's mask.

**Order** (`sprites.ts`): `spriteTable` builds slot 0 (the player, at $40/$3c), NPCs from 1
in map order and Pikachu at 15, from the live objects. `updateSprites` takes the player's
mask first (`Player.detectSpriteCollisions`), then updates the NPCs in order — earlier
slots already moved, later ones not — then Pikachu. A pressed direction is in the
player's vector before UpdateSprites (`PlayerWalk.vx/vy`); nothing pressed, it is zero.

**The player's check** (`Player.checkStep`, `CollisionCheckOnLand`): the stored mask, then
the first available sprite exactly 16 px ahead (`spriteInFront`, after the sprite
updates), then terrain and ledges. Pikachu there goes through `pikachuInFront`: B held or
a zero counter passes; otherwise the counter counts down and blocks until it reaches zero.
`PlayerWalk.pikachuCollisionCounter`: a real turn sets 8, a pass with nothing pressed and
every moving pass clear it — seven blocked checks, then the step. Script callers pass no
sprite table, so Pikachu never blocks a scripted push.

**Beaten trainers** (`main.ts` battle finish, `home/trainers.asm` `PrintEndBattleText`): a
won map-trainer battle calls `Npc.stayAndFaceAnyDirection(map)` on the live sprite — never
RIVAL1–3, never on Pokémon Tower 7F. Nothing is saved: re-entering the map restores the
original bytes, and talking to the beaten trainer only prints its after text.

## Overworld movement pitfalls

- **Everything that moves counts passes, not frames** (A6a): the player 2 px a pass
  (16 frames a step), NPCs 1 px after a start pass (34), Yellow's fast NPC codes 18.
  New movement code goes through `PlayerWalk` / `NpcWalk`, never a per-frame speed.
- **Turning** takes one pass, only while `wCheckFor180DegreeTurn` is set (a pass with
  nothing pressed sets it; a turn or a key read by a menu clears it) and toward a direction
  other than the last stop direction. The turning pass skips `UpdateSprites`.
- **Wall bump**: walk-in-place animation every pass; `collision` replays only when it
  isn't already playing (`isSfxPlaying('collision')`).
- **Land tile pairs** (V5d checkpoint-01): `tile_pair_collision.ts` holds all eleven `TilePairCollisionsLand` rows; `Player.checkStep` checks them symmetrically after the sprite gates and before passability. The cartridge's pointer slip scans as far as 00:0b84, but the ROM test proves the symmetric table yields the same answers. No FOREST row fires in Viridian Forest. The water table and boulder check stay with F2; noclip still returns first.
- **Map connections fire mid-step.** `performMapConnection` must call
  `player.cancelMovement()` after repositioning, or the next `update()`
  interpolates from the old map's target and snaps the player to a wrong spot.
- **Scripted movement**: `startScriptedMove` cancels in-progress movement. ASM
  `SimulateJoypadStates` goes through the full overworld engine (collision +
  connections); our `updateScriptedMove` moves directly without collision — don't
  copy ASM joypad paths that go off-map.
- **One-step push-backs are `pushPlayer`, not `movePlayer`** (V1e, DECISIONS #34):
  `pushPlayer` runs `player.update` with a simulated direction, so the step collides,
  hops ledges (the Viridian Gym door hops the ledge below it) and takes no turning
  frame, as `StartSimulatingJoypadStates` does.
- **Non-instant warp extra checks read current held input**: after `ExtraWarpCheck`
  succeeds, `CheckWarpsNoCollision` accepts `BIT_FORCED_WARP` or calls `Joypad` and
  requires a held direction (`home/overworld.asm:394-405`). The port does not model
  `BIT_FORCED_WARP`; `joyHeld()` is the current hardware state after `wJoyIgnore`
  masks it (`engine/joypad.asm:60-71`). A `pushPlayer` simulation by itself does not
  satisfy the check. Door/instant warps still fire immediately. On Safari entry,
  the second UP completes at Gate (4,0), but the all-input mask makes the extra check
  fail; the third UP collides and warps to Center (15,25), with the count at 500.
  The Dock departure follows the same ordering: its first two UP steps complete
  under the all-input mask, then the third collides into Vermilion. The City's entry
  script starts its own movement after that warp. Both collision paths are pinned by
  real-main traces (`SafariZoneGate_2.asm:63-65`, `VermilionDock.asm:39-46`,
  `VermilionCity.asm:38-46,101-123`).
- **A warp may cancel the rest of a scripted push sequence**: a warp during a
  `pushPlayer` stream leaves later consecutive pushes cancelled on a non-door
  arrival, while the script continues after them. Door arrivals run
  `PlayerStepOutFromDoor` and continue the stream (`engine/overworld/auto_movement.asm:1-28`).
- **Trainer sight is a map script** (A1c): never put it back at step end. It runs from
  `runMapScript`, so it sees the latched sprite images (`available`) and the landing.
- **Step triggers vs. a held key** — fixed by A6a: a held direction starts the next step
  on the pass after one ends. A6b moves the map triggers into `runMapScript`, before
  `readJoypad` on every standing pass, including returns from text/battles/warps. The
  old take-the-step-back workaround (`forgetPlayerStep`) is gone.
- **Sprite blocking is pixel geometry, not tile claims** (A6c): `sprite_collision.ts` in
  the Game Boy screen basis, the player's mask taken before NPCs move, NPCs in slot order,
  the exact-front check after. Don't reintroduce `claimedTile` reservations or an origin
  box; wanderers are bounded by the displacement bytes and the screen edge.
- **Pikachu has three update paths**: `updateSprite(ctx)` from `updateSprites` (idles,
  antics), `fontLoadedUpdate(ctx)` once per UI opening (`overworld/ui_entry.ts`, from
  `main.ts` `checkUiEntry`), and `startMovement` / `tickMovement` for Yellow's movement
  interpreter (A6e; never idles). New cutscene code that moves Pikachu runs one of its
  byte programs (extract it into `pikachu_movement.json`), never pixel paths; a map
  script's call is `tryPikachuMovement` (guard + refresh), a direct call has neither.
  New UI states that draw over the map belong in `ui_entry.ts`'s list.
- **Pikachu's map position is its own state** (A6e): `mapStepX/Y` are MAPX/MAPY, not
  rounded pixels. Follow commands move it as they start, the interpreter as each absolute
  command ends; a call blocks the script, holds the pass clock and draws Pikachu in slot 0.
- **Pikachu follows the native command buffer (A6d)** (`pikachu/follow_buffer.ts`):
  `recordStepForPikachu` uses `startedFollowStep` after UpdateSprites, including both
  halves of a hop. The newest entry stays retained; follow hops move two tiles without
  an arc on the next player step.
- **Map script state** (`w<Map>CurScript`): keep a map's resting state with
  `getMapScript` / `setMapScript` (`events.ts`, saved as `mapScripts`). Viridian City
  is the first user (`story/viridian_city.ts`).

## Screen Fade Transitions

Ordinary warps use the cartridge black fade-out, then reveal the loaded map at full colour:
- `warpToMap()` owns the `fade -> loading -> dark` transition. `FADE_TO_BLACK` holds each of its four BG/OBJ palette triples for eight serviced frames (32 total). The first render draws step 4.
- During the fade, the initial player/NPC/Pikachu sprites remain frozen, while the BG map view is captured again for every render. This keeps animated water and flowers current. The player capture uses the sheet currently shown (`Player.sheetName`): `red`, `red_bike`, `seel` or `surfing_pikachu`. Battle transitions and warp fades never reload it.
- The load draws solid palette colour 3, and so does the tick after it. `OverworldLoop`'s second delay ends on the next tick, which runs the map-entry scripts and the first pass and draws the map. With a load that costs no frame that is 10 black pictures from `FadePal1` on (8 + 2), the cartridge's count; a test pins it (note 287 §14). There is no ordinary warp fade-in.
- The ordinary warp input lock starts after map loading. Its 30 serviced-frame count accounts for the three palette-command service frames and four player graphics-copy frames in the remaining 23. Those load frames themselves stay with J2. The counter is separate from `wJoyIgnore` and masks real input without losing raw button history.
- `handleWarpLoad()` remains a map-state load only. Unknown `UnknownMap_*` destinations leave the source map in control with no entry scripts, music request, or input lock.

Warp pads and the white field-warp fades use the Yellow animation path (`home/overworld.asm:480-517`, `engine/overworld/player_animations.asm:1-124`):
- `GameMap.isWarpPad(tileX, tileY)` checks the player's lower-left tile (`tileY + 1`): FACILITY `$20` and INTERIOR `$55`. It has no map or coordinate exceptions; FACILITY `$11` and CAVERN `$22` remain holes. The 19 extracted Silph pads and their eight reciprocal working pairs are exercised through the live controller in `main_warp_pad.test.ts`.
- The pad's own warp reuses `EscapeRopeAnimation` in `escape_rope` state. Its finishing step immediately begins the 16-pixel rise and `teleport_exit1`; the next rises are two frames apart. The retained outgoing capture has the people but omits the off-screen player and hidden Pikachu; the map view under it is captured again for every render, as in the black fade, so water and flowers keep moving. The palette triples are `[0x90,0x80,0x90]`, `[0x40,0x40,0x40]`, `[0,0,0]`, held eight frames each. On the 24th tick the state is already `load`, so the retained fade registers cover 23 frames and solid white covers the load frame. `render()` lays `fadeAlpha` over every state, so `tickEscapeRope` sets it only for the solid white, never during a fade; and nothing is drawn under the solid white, because while the load runs the old map's tiles are already paired with the new map's palette (`remapBgShades` would throw). `main_warp_pad.test.ts` draws and checks every retained fade frame.
- After loading, a pad has 12 white ticks, then the three `[0x40,0x40,0x40]`, `[0x90,0x80,0x90]`, `[0xe4,0xd0,0xe0]` palettes for eight frames each. The incoming capture has no actor sprites: no one has a picture before `EnterMap`'s second `UpdateSprites`. The fall begins on fade-in frame 25, plays `teleport_enter1` with its first step, then `teleport_enter2` with the last. Pad landing restores the approach facing and Pikachu on the player's tile. `main_warp_pad.test.ts` checks the T+32..78 trace, the landing's one `updateSprites`, and `BIT_NO_BATTLES` clearing. Missing destinations restore the source-facing, image override, Pikachu location/visibility and palette, and return control with no music request.
- Ordinary Escape Rope, Dig and Teleport keep their departure spin and 10-frame wait. Their white fades now use the exact palette triples above through retained actor captures. The first fall is on fade-in frame 25 because `EnterMapAnim` plays `teleport_enter1` after `GBFadeInFromWhite` finishes. `escape_rope_animation.test.ts` pins the class timing and `main_map_palette.test.ts` checks the registers after each draw.

Walking across a map edge has no fade. D1 checkpoint-04 (`map_palette.ts`, note 287 §15) keeps the saved map selector
(`wMapPalOffset`, 0/6) separate from the displayed BGP/OBP registers. `LoadGBPal` runs before each overworld pass
and after text closes. Outside→Rock Tunnel 1F sets 6 at tick 0, starts the ordinary 32-frame fade without its door
sound, then plays that sound and loads at tick 32. A dark ladder or exit starts the load and sound at tick 0 while
holding the captured old picture; tick 1 shows the loaded map under the existing dark registers, and tick 2 runs its
first pass. A successful exit clears the selector only after load; a failed load restores it. Lit warps and edge
connections keep their existing timing.

FadePal2 shades map, text and opaque sprites: BGP `$FE`, OBP0 `$FE`, OBP1 `$F8`. Battle entry keeps those registers
until the transition reaches black; battle return restores them after ten white frames and skips the ordinary white
fade. Poison inverts the current BGP for five frames. FLASH clears the selector when chosen, while Escape Rope/DIG
clear it without reloading registers during the spin; the first white-fade frame is lit. Field blackout begins with
FadePal4. Save Continue restores only offset 6 as dark; old saves and New Game start lit. See `renderer/ARCHITECTURE.md`
for pixel remapping and `menus/ARCHITECTURE.md` for the dark-screen list.

Blackout has its own program in `main.ts`: the four `FadePal4` through `FadePal1` BG/OBJ triples, eight frames each; audio fade and stop; the money/heal reset; then SpecialEnterMap's twenty-frame wait and the town's `FlyWarpData` coordinate. Following is re-enabled on loading the map. The destination remains dark for two ticks after the load before the palette is restored and input resumes: one tick longer than the cartridge (`notes/57`, J2). It does not run an entry animation or generic fade-in. An eligible starter is placed on the player's landing tile, and the next step can immediately check a warp. A battle loss invokes the current map script first; a wild loss may trigger trainer sight and its emotion bubble before blackout. Field poison does not run the map script. See note 143 checkpoint-06.

Battle end keeps its instant white-out and fade-in (`GBPalWhiteOut` -> `GBFadeInFromWhite`). Script `fadeOut` / `fadeIn` / `gbFade`, Escape Rope, Dig, Teleport, CONTINUE, NEW GAME, intro exit, START menu, bag whites, and battle return keep their own transitions.

## Battle Transitions

Since A5d (user-verified 2026-10-18) every battle start runs `engine/battle/battle_transitions.asm`: the
cartridge's 3-bit choice (`battle_transition_choice.ts`) picks one of all 8 transitions, which run as frame
programs (`battle_transition.ts`) on `TransitionScreen` (`transition_screen.ts`, drawn by
`transition_screen_render.ts`). The detail is at the top of this file and in note 65 §6 and §10. Upstream's
two-transition `battle_transitions.ts` is gone.

## Story State

`story_state.ts` — stateless functions for NPC state based on story progression:
- `applyStoryNpcState(mapName, npcs)`: sets each toggled NPC's `hidden` from `IsObjectHidden`; the rival's post-starter place is the one remaining rule
- `applyDefeatedTrainers(mapName, npcs, defeated)`: marks defeated trainers
- `recordDefeated(mapName, npcId, defeated)`: records a defeat — called only when a
  battle against that trainer ends without a loss (`EndTrainerBattle`, V1c)

## Map Transitions

`map_transitions.ts` — async map loading for warps and connections:
- `performWarpLoad(...)`: loads destination map, repositions player and Pikachu, returns `WarpLoadResult`
- `performMapConnection(...)`: loads connected map (walked off edge), returns new NPC list
- **Ordinary warps keep the player's facing** (V1b). They do not call `ResetPlayerSpriteData`:
  you enter a building still facing up and leave a gate northward still facing north. A door
  step (landing on a door tile) then walks the player down, as `PlayerStepOutFromDoor` does.
  Continue/new game and `SpecialEnterMap` do reset the sprite data (`main_menu.asm:161-176`,
  `reset_player_sprite.asm:1-15`).
  After that reset, `EnterMap`'s `UpdateSprites` (`home/overworld.asm:23`, `:36`) turns the player the way
  `wPlayerMovingDirection` says, if a press is still there. `player.faceAfterSpecialWarp()` is that rule, for CONTINUE, a blackout, a fall,
  FLY, Dig, Teleport and Escape Rope (O-61, O-62): facing down after standing still, the pressed direction straight
  after a press (START during a step opens the menu before the byte is cleared). The save keeps the byte. Animations
  turn the picture with `showFacing`; a script that writes the byte uses `setMovingDirection`.
- **Pikachu** is placed by Yellow's spawn states (`src/pikachu/pikachu_spawn.ts`), chosen
  from the source and destination maps and the facing the warp fired with.
- **Dig, Teleport and Escape Rope** share `escape_rope.ts`'s last-center
  `FlyWarpData` position and `EscapeRopeAnimation`; Dig uses the Escape Rope location
  gate but consumes nothing. Their close skips the four player-graphics copies because
  `BIT_FLY_WARP` is set. `EscapeRopeAnimation` includes the two `OverworldLoop` frames
  before `HandleFlyWarpOrDungeonWarp`, the 2-frame-per-step rise/fall, the standing-DOWN
  movement bug, the 32 white arrival frames, and the DOWN entry spin. The special loader
  reloads even when the destination is the current map, so cut blocks regrow. Arrival sets
  both `curMapLoaded` callbacks and clears `BIT_NO_NPC_FACE_PLAYER`; Vermilion's first
  trash-can roll therefore runs after all three moves and blackout. Bicycle riding continues
  through departure and dismounts on arrival. Neither field move heals or changes money;
  the bag still waits 30 frames and consumes one Escape Rope.
- On a warp pad, Escape Rope and Dig use the same class with the five prelude ticks intact;
  tick five starts the rise and `teleport_exit1`. The pad path skips music fade/stop, the
  exit spin and the extra 10-frame wait. Dig still suppresses sprites for its two setup
  frames. Its town landing remains the ordinary 32-white-frame path with the entry spin;
  the Silph song continues until one `playDefaultMapMusic` call, with no `updateMusic6Times`
  pass. `main_warp_pad.test.ts` checks the sound/music trace and control return for Escape
  Rope and Dig, then checks the ordinary departure one square off the pad.
- `handleOverworldAction` recognizes a pad only from the lower-left tile and routes it
  through the shared animation. `handleWarpLoad` can omit the queued map-music request for
  this path. A pad's landing then runs the rest of `EnterMap`: it clears `BIT_NO_BATTLES`, does the
  bike/surf and NPC-facing steps, and calls `updateSprites` once (see the next entry);
  `justWarped` remains set. Missing destinations do not run the landing branch, leave the
  song untouched and restore control on the source pad. The eleven failed pads, including
  save/CONTINUE and step-off, are checked item by item in `main_warp_pad.test.ts`.
- **When people first appear after an arrival.** A sprite's first `UpdateSprites` only initialises it and leaves it
  invisible (`InitializeSpriteStatus`, `movement.asm:397-409`); the second gives it a picture. The `Npc` constructor
  stands in for the first. An ordinary warp's `EnterMap` calls `UpdateSprites` once (`home/overworld.asm:36`), so the port
  must **not** call `updateSprites` as the black ends: on the stairs into 5F nobody is on screen until the doors have
  redrawn. A pad, the Escape Rope, DIG, TELEPORT and FLY call it twice (`:23` and `:36`), so a pad's landing calls the
  port's `updateSprites` once, and 5F's people are there before its doors redraw. The other four still lack that call
  (backlog, J2). `main_warp_pad.test.ts` checks both arrivals.
- **A warp to a map that isn't extracted** fails gracefully: the player stays put (see
  the Diglett's Cave entrance before V4). Before the catch, `performWarpLoad` selects the destination palette and reloads the text border; on failure it restores the captured active palette and awaits `reloadBorderTiles` before returning null (V4 checkpoint-02). That is the port's missing-map support, used by DiglettsCaveRoute11's two Route11 exits. **A connection to one would hang**, because
  `performMapConnection` doesn't catch the load error — so the extractor never emits one.
  Pewter's east connection to Route3 (offset 4) and Route3's west connection to PewterCity
  (offset -4) are extracted (V3 checkpoint-04). Route3's cartridge north connection is
  Route4 at offset 25. Route4 stays unextracted and unnamed in `MAP_ID_TO_NAME`, so no
  north connection is emitted. Border block $2C is sixteen copies of tile $11, and
  `Overworld_Coll` does not list $11, so the north edge is the existing tree border.

## Overworld Controller

`overworld_controller.ts` — per-pass overworld update logic, extracted from main.ts:
- `updateOverworld(deps, state)`: runs one pass of overworld logic (door exits, interactions, movement, warps, encounters), after `main.ts` has run `runMapScript` (story triggers, trainer sight) and read the joypad
- Returns `OverworldAction` union for state transitions (script, battle, warp, shop, etc.) — main.ts handles the action
- `OverworldState`: mutable state tracked across frames (doorExitStep, justWarped, standingOnWarp, etc.)
- `OverworldDeps`: read-only references passed each frame (player, gameMap, npcs, etc.)
- Text handlers/scripts live in `story/`: Mom/TV and small handlers, Lab handlers,
  and `pokecenter.ts`'s nurse. The controller dispatches generated call kinds. A6e tests import
  buildNurseScript directly from story/pokecenter and run its real retained session
  (A5b7g1); the compatibility re-export has been removed.

ROM-backed NPC/sign JSON carries optional `textId`. `map_text_calls.ts` resolves
its generated TextPointers entry: direct `text` starts at T+20, `printText` at
T+23. Registered handlers/scripts run their source programs on retained displays;
excluded entries keep their existing paths. Lab and Mart alternate
tables follow their cartridge event flags; bookshelves stay direct. The Town Map
sign dispatches TOWN_MAP_TEXT with its prompt/beep, white-out and double close (A5b6). Pickup commands
use named programs and RAM bindings; Route 1's sample and current story handlers
are migrated. Main dispatches `displayOpen` in the interaction's own tick.

### Trainer encounters (V1c, `home/trainers.asm`)

- Talking to an unbeaten trainer returns `{ type: 'talkToTrainer', npc }`; a beaten one
  shows `afterBattleText`. `main.ts` `engageTrainer(npc, seen)` shows the before-battle
  text (`dialogue`) through `MapDialogue` / DisplayTextID (A5a), with TalkToTrainer's
  nested three-frame PrintText delay. When talked to, `meetMusicFor(class)` starts
  from the text-completion callback after the last letter's delay — the ASM text
  ends with `done`, so `EngageMapTrainer` runs before the silent fresh A/B wait.
  A release and the full map-dependent close precede battle (11 frames in the
  Forest), with one trailing UpdateSprites. Both talk and sight use this path.
- The sight path (*Trainer sight* below) calls `engageTrainer(npc, true)`: the same text, no
  music there, because it started at spotting.
- `main.ts` keeps the engaged trainer and flags it beaten in the battle-finish handler
  unless the battle was lost.

## Trainer sight (A1c, `notes/20-a1c-plan.md`, DECISIONS #43)

A map with trainer headers (`map_trainers.ts` `TRAINER_MAPS`: Viridian Forest, Pewter Gym, Cerulean Gym, Vermilion Gym, Route 3, and the later listed routes and S.S. Anne maps) runs the ASM's
script trio as its `w<Map>CurScript` (`getMapScript`/`setMapScript`), from `runMapScript` on
every standing pass, before the joypad read:

- **0 `CheckFightingMapTrainers`:** `trainer_sight.ts` (pure) ports `TrainerEngage` in screen
  bytes. It reads the sprite table's `available` (the image latch), the facing, and
  `sightRange << 4`. The $fc quirk (facing down, it can't see 4 steps) and the pop-in quirk
  (at the window's 4-step edge a walking player is spotted one step closer) fall out of it.
Header order is slot order, and the first trainer that engages wins. SSAnne2FRooms and SSAnneBow use this same
header path, including the Bow's `def_trainers 4` headers for object slots 4 and 5. On a hit, the script
  goes to 1 and `ow.seenByTrainer` / `ow.engagedNpc` are set; it returns `trainerEngage`.
- **The spotting pass** (`main.ts`):
  1. the meet music starts;
  2. state `emotion_bubble` holds 61 frames (`emotion_bubble.ts`). "!" is drawn over every
     sprite on the 61 renders from the spotting tick on, and nothing moves;
  3. then `finishTrainerEngage` runs EmotionBubble's `UpdateSprites` and the walk-up
     (`startTrainerWalkUp`: `MoveSprite_`, keeping the trainer's movement status; collisions
     off);
  4. the rest of the pass runs (`restOfPass`) under the joypad mask.
- **The joypad mask** is `input/joy_ignore.ts` (`wJoyIgnore`): the d-pad when the trainer is
  adjacent, every button while it walks. The edge stays raw.
- **`BIT_SEEN_BY_TRAINER`** gates START, signs, sprites and Pikachu: `.displayDialogue`'s
  `UpdateSprites` runs, then nothing opens. Hidden events and bookshelves (`preDialogue`) come
  before that gate.
- **1 `DisplayEnemyTrainerTextAndStartBattle`:** waits for the walk's terminator, then clears
  the mask and returns `trainerText` → `engageTrainer(npc, true)`. The script is set to 2, as
  `StartTrainerBattle` does. Talking to an unbeaten trainer also sets 2 (`trainerTalkedTo`).
- **2 `EndTrainerBattle`:** the first pass after the battle clears the seen state and returns
  to 0, with no sight check that pass. A battle blackout runs the current map script (`AllPokemonFainted`); on a wild loss that may be the default sight check rather than `EndTrainerBattle`.
- **Vermilion Gym door callbacks:** the map script consumes `curMapLoaded2` before this trainer trio. The entry block is open in map data; the first loaded pass overlays the closed block. At y ≤ 9, `VermilionGymDoorRedraw` holds tile animation and BG transfer, performs the palette wait, then copies nine two-row bands with no joypad read; at y ≥ 10 it updates the loaded block without a redraw. Second-lock success sets `curMapLoaded2` before its text, so the callback opens the door after the box closes and requests `go_inside` a second time. A lost Gym battle reasserts `curMapLoaded2` before `RunMapScript`; the lost-battle callback updates the block synchronously and never requests the redraw. Trainer battles rearm both loaded bits, so ordinary returns run the Gym callback twice; the map JSON blocks remain unchanged.
- **Every battle return that isn't a blackout** runs `EnterMap`'s `UpdateSprites`
  (`enterMapAfterBattle`). A trainer that came into view on the battle step can spot you on
  the first pass back.
- **A trainer at a hop's midpoint** is built (V4 checkpoint-04): `runMapScript` calls `trainerMapScript`
  at the zero-counter boundary with no busy guard. `trainer_tripwires.test.ts` keeps only the census
  cases (`TRAINER_MAPS` against pret's scripts; every sight trainer on a trainer map); the old outdoor-sight
  tripwire (a) is retired. `route3.test.ts` still enumerates all 36 ledge pairs, and the only midpoint
  sight is already seen at its source. `hop_trainer_interruption.test.ts` builds the midpoint cases
  from an in-memory copy of youngster2 on row 7, because no committed map reaches one.

## Pikachu Follower & Happiness

Pikachu code has been moved to `src/pikachu/`. See `src/pikachu/ARCHITECTURE.md`.

## Ledge Hopping

`isLedge(tileX, tileY, dir)` in `map.ts` checks if the player is standing on a ledge source tile and facing a ledge destination tile. Ledges only exist on the OVERWORLD tileset (from `data/tilesets/ledge_tiles.asm`). The player hops down/left/right over impassable ledge tiles — no upward ledges exist.

The hop's timing includes A6d's landing update (see *Pace*). `ledgeHopFlag` stays set
from arming through the landing hold; cancellation clears it. `renderLedgeShadow` loads
the extracted 8x8 ROM tile (`/gfx/overworld/shadow.png`) with OBP0, mirrors it into 16x8,
and draws at player minus camera plus (0, 8). It runs after the player's grass overlay;
`destination-out` punches the current player frame out of the shadow, preserving OAM
priority even where grass hides the player's opaque pixels. Pikachu's native command
buffer waits on takeoff and crosses in one flat two-tile move on the next step. V5g3
checkpoint-03 (note 108 §10, reviewed) plays `SFX_LEDGE` through `Player.update` on `walk.armedHop`,
the arming pass only, with no collision sound or repeat during the hop or landing. Timing is unchanged. `RunMapScript` runs at the hop's midpoint (V4 checkpoint-03/04, DECISIONS #43, #108).

## GameMap Public API

Beyond `load()`, `render()`, `isWalkable()`, and the getters (`width`, `height`, `widthPx`, `heightPx`, `widthTiles`, `heightTiles`), GameMap exposes:

- `getBlock(bx, by)` — get block ID at block coordinates (border block for out-of-bounds)
- `getTileAt(tx, ty)` — get tile ID at tile coordinates (checks connected maps for OOB)
- `getSignAt(stepX, stepY)` — find sign text at step position
- `getBookshelfPredef(tileX, tileY)` — bookshelf predef label for this tile, or null
- `getHiddenEventAt(stepX, stepY)` — the first hidden event at that step; facing is not a filter
- `getHiddenEventIndexAt(stepX, stepY)` — the first hidden-event row's original zero-based index
- `getWarpAt(tileX, tileY)` — find warp at tile position (converts to step coords internally)
- `getWarpByIndex(index)` — get warp by its array index
- `isInBounds(tileX, tileY)` — check if tile coords are within map bounds
- `getConnection(dir)` — get `MapConnection` by direction (`'north'|'south'|'east'|'west'`)
- `isGrassTile(tileX, tileY)` — check if tile is a grass tile (for wild encounters)
- `renderGrassOverlay(spriteX, spriteY, cameraX, cameraY)` — redraw grass on top of sprite's bottom half (OAM priority)
- `isLedge(tileX, tileY, dir)` — check if player can ledge-hop in the given direction
- `isDoorTile(tileX, tileY)` — check if tile is a door (for auto-step-out after warp)
- `isInstantWarpTile(tileX, tileY)` — check if tile triggers a warp immediately when stepped on
- `usesFunction1WarpCheck()` / `isFacingOutOfMap(tileX, tileY, direction)` — select function 1 and test its edge/facing condition

## Key Files

| File | LOC | Purpose |
|------|-----|---------|
| `map.ts` | 478 | Map loading, tileset, collision, grass tiles, ledges, bookshelf |
| `map_block_redraw.ts` | — | `ReplaceTileBlock`'s linear address window and five-frame palette wait plus nine two-row view copies |
| `tile_pair_collision.ts` | — | Land tile-pair table and symmetric collision check |
| `walk_pace.ts` | — | The pass, `PlayerWalk`, `NpcWalk`, `WalkAnim`, the jump table (A6a); the direction byte and displacement rules (A6c). Pure |
| `simulated_joypad.ts` | — | Raw RLE decoding, PewterGuys prefix overwrite, backwards input and independent NPC encoding (V2b CP2). Pure |
| `sprite_collision.ts` | — | Screen basis, collision mask, screen edge, sprite in front, the Pikachu counter rule (A6c, pure) |
| `sprites.ts` | — | `spriteTable()`, `updateSprites()` in slot order, `recordStepForPikachu()` (A6a, A6c) |
| `ui_entry.ts` | — | A text box or menu opening over the map: `overworldUiOpen()`, `UiEntry`, `fontLoadedUpdateSprites()` (DisplayTextIDInit's UpdateSprites; A6c review R-2). Each NPC in the window gets its picture there too, with its live facing (`Npc.fontLoadedUpdate`), so a script's `faceNpc` with `write: 'live'` shows when the box opens, and so does someone the player's last step brought into view (note 398 §28.2) |
| `sprite_visibility.ts` | — | The sprite window, NPC and Pikachu UI footprints (`spriteCovered`, `pikachuCovered`), the image latch |
| `player.ts` | — | Player input, collision, rendering; movement via `PlayerWalk` |
| `npc.ts` | — | NPC sprites, dialogue, trainer detection, the beaten-trainer hook; movement via `NpcWalk` |
| `trainer_sight.ts` | — | `TrainerEngage`, `CheckForEngagingTrainers`' order, `TrainerWalkUpToPlayer` (A1c, pure) |
| `map_trainers.ts` | — | The trainer script trio, `TRAINER_MAPS`, the seen state and the walk-up (A1c) |
| `vermilion_gym_door.ts` | — | The open/closed door block and visible palette plus nine-band redraw (C3 checkpoint-04) |
| `emotion_bubble.ts` | — | EmotionBubble's 61-frame hold (A1c) |
| `story_state.ts` | 182 | NPC visibility/dialogue based on story flags |
| `battle_transition_choice.ts` | 109 | The 3-bit transition choice, dungeon/map-ID data, levels, OAM survivors (A5d) |
| `battle_transition.ts` | 209 | The prologue, all 8 transitions and the tail as frame programs (A5d) |
| `battle_transition_tables.ts` | 19 | ROM tables: the flash palettes, circle and half-circle data (A5d) |
| `transition_screen.ts` | 66 | `TransitionScreen`: the captured tilemap, window, OAM and palette registers (A5d) |
| `transition_screen_render.ts` | 121 | Draws `TransitionScreen`: BGP on the map only, frozen OBJ sprites (A5d) |
| `map_transitions.ts` | 175 | Async warp/connection map loading |
| `overworld_controller.ts` | 539 | Per-frame overworld update logic, interaction handling |
| `item_pickup.ts` | — | Item-ball, hidden-item and Route 1 sample command builders (A1b) |
| `vermilion_city.ts` | 94 | Vermilion City's map script (C1 checkpoint-03): the trash-can roll on BIT_CUR_MAP_LOADED_1, the S.S. Anne callback on BIT_CUR_MAP_LOADED_2, the Fan Club leave flag, and the ticket-square state table (ALLOWED_TO_PASS, the sailor's push-up) |
| `gym_trash_cans.ts` | — | Loads the 585-byte GymTrashCans3c window, including bytes reachable through the three-choice sampler bug |
| `vermilion_gym.test.ts` | — | Vermilion Gym's extracted map, live trash puzzle and saves, door redraw/loss path and trainer paths (C3 checkpoint-05) |

## Tile animation (checkpoint-01, note 245 §1)

`tile_animation.ts` ports `UpdateMovingBgTiles`: the tileset header flag, HRAM counter1, page-lifetime WRAM counter2,
and live 2bpp bytes for tiles `$03` / `$14`. `GameMap.load` reads extracted byte-11 animation flags and flower
frames, gets the two base tiles from the raw grayscale tileset, and applies the header/reset behavior. Map entry
loads the animation header and resets counter1; `reloadTilePatterns()` mirrors `ReloadMapData` and
`ReloadTilesetTilePatterns` by restoring only the ROM tile pixels, leaving both counters and the flag alone.
Main services it beside VBlank Random only on a serviced VBlank; battle entry keeps it through the
captured transition, then battle init clears it. START remains animated. Every party list (`PartyMenu`'s
DisplayPartyMenu/GoBackToPartyMenu pair: START, field item uses, TM, the script party choice), status, trainer card,
and Pokédex data pages save/clear/restore the flag; the START party submenu and the item-use text after a choice run
live, as the ASM's pops order it (menus/ARCHITECTURE.md). Evolution restores on every path. PC, bag and text remain live. The in-game trade RedrawMapView rows suspend and restore the flag in the shared FieldScreenDisplay. Name Rater party and naming returns share the short restoreFieldScreen sequence; trade calls that same base and keeps its tileset reload, extra waits and wild-data reload.

## Vermilion Dock departure (checkpoint-05b)

`dock_departure_overlay.ts` models BG0/BG1, the 20×18 `wTileMap`, scanline SCX, WY, OBP1 and the raw OAM bytes.
`ss_anne.ts` advances it from callbacks on the existing native waits, preserving checkpoint-05a's frame sequence.
The three-frame screen copy and three-frame water transfer each move six rows per frame; the 1,024-frame scroll
does sixteen eight-frame drifts for each of eight east-column redraws. `dock_departure_render.ts` composes that
state, then returns to normal map drawing with the ship's four lower blocks replaced by the SHIP_PORT water block.

VermilionDock has no map NPCs. PrepareOAMData emits player entries 0–3, then Pikachu's entries 4–7; the script's
WriteOAMBlock at index 1 replaces Pikachu with the smoke. The drift updates X bytes from OAM entry 4 at four-byte
strides. After OAM entry 39 it spills into `wTileMap` and, on the last puffs, two bytes in the following WRAM
union. The lower-map redraws read columns 18–19, so the corrupted column-0 bytes are not used; the union spill
does not appear on screen. The renderer preserves the live animated SHIP_PORT tile canvas during the scroll.
OBP1 is set to `$00` before the first horn and is not restored by `LoadPlayerSpriteGraphics`, the walk-out, or
`SetPal_Overworld` on the next map load; it stays zero until another routine explicitly writes `rOBP1`. The smoke
asset is loaded through `dmgShadeMapping(0)`, while the player continues to use the ordinary OBP0 path.

## Cut (C3 checkpoint-02)

`cut.ts` reads the committed `CutTreeBlockSwaps` and `CutAnimationOffsets` JSON. `replaceFacedCutBlock`
looks up the block containing the faced tile, including a connected map's edge. `GameMap` stores replacements
by block coordinate in a per-load overlay; `getBlock` and `getTileAt` consult it before cached map data.
Rendering, collision, grass, warps and the facing-tile lookup all use `getTileAt`. The cached `blocks`
arrays remain untouched. `GameMap.load` clears the overlay when it installs map data, including warps,
connections and Continue; a missing destination fails before that assignment and keeps the cut.
`battleReturnProgram` clears it at EnterMap's map rebuild on both resume paths. Checkpoint-04's Gym door
can call `replaceBlock` directly.

`CutSequence` runs the accepted field effect from U through `CloseSequence`: U+1..40 white,
U+41..43 map, U+44 `PrintText` for the nickname, then the prompt. After P it copies two frames for
a tree or four for grass, swaps the block at P+c, the frame the last copy returns, runs the first 14-frame redraw, animates for
8 or 32 frames, plays `cut` at E, runs the second 14-frame redraw, and closes. The two palette
commands hold VBlank for two frames each; tile animation is suspended during each redraw.
The program exposes `age`, `postAge`, `phase`, the old block and the three still-old BG portions.
`textBgTransfer` ticks every enabled, non-held VBlank, including whiteout and text; TextBox owns its
own text ticks. Its portion is never reset for Cut. The first animation frame transfers that portion,
so the old block and box disappear by whichever thirds the counter selects.

`cut_picture.ts` computes shadow OAM 36–39 from the committed offsets, facing and post-age.
The tree uses four Overworld tiles and alternating OBP1 ($E4/$80); the grass uses four copies
of leaf tile 6, X/Y flips, pair swaps and Y shifts, all with OBP0 $D0. The last move stays
through E+3 and disappears at E+4, because VBlank's OAM DMA runs before `PrepareOAMData`. `cut_picture_render.ts` preloads the committed PNGs in
OBJ mappings and draws slots 39 to 36 between the BG and the ordinary field actors. During
U+41..44 there are no actors. From U+45, `uiTiles` keeps bystanders under the box hidden
until E+4, even after the box's bottom third has transferred. The old block is redrawn only
inside the still-old screen thirds, clipped at y=44 and y=92 (the field is drawn 4 px above the cartridge's).

## Celadon Dept Store (D3 checkpoint-04)

`maps.ts` extracts CeladonMart1F–5F and CeladonMartRoof as six LOBBY maps. Their City doors,
paired floor stairs, roof stair, shop counters, signs and warps come from the ROM headers and object
tables. All six use Pokecenter music and the Celadon palette, and `resolveLastMap` sends them back to
Celadon City. Checkpoint-05 extracts the elevator's `$7f` row separately. The City back-door warp at
(39,19) now names 5F; collision still blocks that warp tile. The approach at (39,20) is reachable from
(41,10) after the specified tree replacements, so the checkpoint brief's claim that the approach is
unreachable is corrected by the walking test.

## Celadon Dept Store elevator (D3 checkpoint-05)

`maps.ts` extracts `CeladonMartElevator` as a 2×2 LOBBY map with one panel sign and no people. Its
first row of `wWarpEntries` is a per-load override in `GameMap`, kept outside the shared cached map
data and cleared on every `load`. `WarpFound2` supplies the previous walking warp as a zero-based
source index; a debug placement has no source and uses the extracted 1F destination. CONTINUE saves
the source as one optional `warpOrigin` value, and the elevator's loaded-map pass restores the return
destination. Older saves without that value use the 1F fallback.

Both mats change together: `scripts/CeladonMartElevator.asm:17-30` and `engine/events/elevator.asm:40-51`
each call their write once and then fall through into it again, so both destination pairs in
`wWarpEntries` are written, on entering and after a panel choice. The panel uses the `special` `ListMenu` with 1F–5F and its built-in CANCEL row, starts at 1F,
and restores the prior list scroll offset on close. B/CANCEL leave the mats as they were; choosing
any floor updates both rows and arms the next map-script pass, even when the selected floor is current.

`ElevatorShake` services the nine-frame redraw prelude, then stops music and, on the same frame, starts 100 collision SFX
requests two frames apart with alternating SCY offsets −1/+1. `renderElevatorScene` applies that
offset to the background only. It restores SCY, stops music, requests bank-$02 `safari_zone_pa` via
PlayMusic, waits for channel 5 to release `$b9`, updates sprites, and restarts the current map song.
`elevator.test.ts` exercises the floor doors, button menu, save/continue path, frame schedule, audio
request and background-only scroll.

## Celadon Gym (D3 checkpoint-06)

`CeladonGym` is map `$86`: a 5?9 `GYM` map with the CELADON palette and `gym` music. It resolves `LAST_MAP` to Celadon City and joins `TRAINER_MAPS`; the seven standard trainers use the shared header sight and battle path. Erika's object uses the custom story handler documented in `story/ARCHITECTURE.md`. The two up-facing statues use the shared Gym statue handler with Celadon City / Erika name bindings.

The three gym trees are blocks `$3c`, `$3d` and `$3f`, each exposing `$50` at its bottom-left cut tile. On `GYM`, `canCutTile()` accepts `$50` only; the existing OVERWORLD `$3d` and `$52` rules stay scoped to that tileset. Each tree is an independent alternative route to the square in front of Erika: from (4,16), no cut reaches (4,4); replacing any one tree block makes it reachable. None of the individual trees is required if either of the other two is cut. Their overlays clear on the next `GameMap.load`, like other cut trees.

Two headers declare sight 4, but their down-facing sprites occupy screen Y `$fc` when the player is four steps below. `TrainerEngage` measures that as 192 pixels, beyond the 64-pixel header distance, so these two trainers actually spot at three steps. The live gym test pins both this source quirk and the stored sight value 4; the other five trainers spot at their header distance and not one step farther.

Pikachu has no Celadon Gym special warp row. Entering from outside uses the default right-of-player placement; exiting to Celadon City uses the generic delayed/back-outside placement. The Gym warp test checks both placements and the visible follower.

## Game Corner and coins (D4 checkpoint-01)

`GameCorner` (`$87`) is extracted as a 10×9 LOBBY map with 11 ROM-ordered objects and 48 hidden rows: 36 slot-machine rows followed by 12 hidden-coin rows. Its town-map position and parent are Celadon City; it uses Celadon's palette and `gamecorner` music. The (28,19) City doorway remains `UnknownMap_135` in the immutable extracted City JSON, so `GameMap.load('CeladonCity')` installs a single runtime warp override to Game Corner warp 0. The debug panel's Game Corner destination also lands at warp 0, inside the entrance mat. The two Game Corner mats return through Celadon City warp 7. The poster is extracted as blank sign text 12 at (9,4); after Rocket 11 leaves, its handler plays SWITCH then GO_INSIDE, sets the found-hideout flag, and replaces (8,2) with stair block `$43`. The map's tile collision leaves (9,5) as the only walkable poster approach; Rocket occupies it until hidden. The ROM's Game Corner warp now resolves to B1F, and B1F warp 2 returns to this map.

`RunMapScript` consumes Game Corner's loaded-map-2 bit once to call `Random` and hold the lucky slot index; ordinary steps and connections do not draw it. The loaded-map-1 callback replaces block (8,2) with `$2a` unless `EVENT_FOUND_ROCKET_HIDEOUT` is set. It uses `MapBlockRedraw`, which follows `ReplaceTileBlock`'s linear address window and can hold for 14 frames even when the block falls outside the 20×18 screen rectangle. Lucky Slot runs before the wall callback; after the redraw, `RunMapScript` continues before the joypad read in that same pass. Entry from the front door can place the wall before the view pointer, taking the immediate path. Closing a menu never reruns it: `ReloadMapData` sets no map-loaded bit, and `SetMapSpecificScriptFlagsOnMapReload` (`Bit5Maps`) is only reached from the printer and the Surfing minigame, neither of them ported (note 398 §13).

`Player.checkInteraction` attaches the original hidden-event row index to Game Corner events. The 12 hidden coins use that index for their saved flags and require COIN CASE; a missing case or a found flag falls through to the ordinary sign/sprite checks. Other hidden-item maps retain their existing event behavior. Story handlers implement the clerk, three gifts, guide, hidden-coin text, slot-machine refusals, the Rocket talk-only battle, walk-off and poster switch. Rocket's saved map script handles losses, the direct and walk-around routes, the guarded Pikachu step, and the exit's saved toggle plus both loaded-map callback bits.

## Rocket Hideout B1F (D4 checkpoint-04)

`RocketHideoutB1F` (`$C7`) is a 15×14 FACILITY map with five ROM-order Rockets, two toggle-backed item balls and the PP UP hidden row. It uses `dungeon1`, Celadon's palette and LAST_MAP entry; its battles use the ordinary trainer transition because the ROM omits all Hideout maps from `DungeonMaps1/2`. FACILITY permits Dig and Escape Rope. The B1F return warp uses destination ID `$87`, which the cartridge map table names `GameCorner`. Mapping that ID is required for reciprocal stair movement; it also resolves Game Corner's `$C7` destination to this B1F.

The four B2F/elevator warps remain unknown and fail back to B1F. `ExtraWarpCheck` uses function 2 on B1F: every warp accepts the carpet in front of the player when facing UP or DOWN, and rejects LEFT or RIGHT. The actual front tiles are pinned from the map blocks against `warp_carpet_tile_ids.asm`. Game Corner's new stairs block is an instant warp tile, so movement onto it enters B1F warp 2 from all four sides without the function-2 carpet test.

The B1F loaded-map callback reproduces `RocketHideoutB1FDoorCallbackScript`: replace block (12,8) with `$54` unless either the entered-hideout event or Rocket 5's end-text flag selects floor `$0e`. The assembly's `CheckEventHL` typo stays in place, so GO_INSIDE `$ad` is requested on each qualifying load without waiting; B1F music can start on return from the battle while the door sound plays. `MapBlockRedraw` applies the ASM's linear address-window test; in-range blocks run the normal five palette-command frames and nine two-row copies, while out-of-range blocks return immediately. Closing a menu does not rerun the callback.

## Game Corner slot entry (D4 checkpoint-03a)

`Player.checkInteraction` also returns the zero-based index of the selected working slot row. `StartSlotMachine` compares `wHiddenEventIndex + 1` against the map-load lucky index, so `game_corner.ts` adds one before selecting the 250 threshold; other playable machines use 253. YES stops sprite updates, shows the extracted happy bubble, then enters the full-screen slot state. The slot exit restores map tiles, sprite patterns, palette and updates before advancing the retained Game Corner script. The (12,15) row is still the earlier slot event, so the covered coin row remains unreachable.

## Prize Room (D4 checkpoint-02)

`GameCornerPrizeRoom` (`$89`) is extracted as a 5×4 LOBBY map with its two return warps, three blank bg-event signs (text IDs 3–5), and two plain objects. Its LAST_MAP resolves to Celadon City; the room uses Celadon's palette, town-map entry and `celadon` track. The extracted `CeladonCity.json` remains byte-for-byte unchanged: `GameMap.load` replaces only its (33,19) `UnknownMap_137` destination with Prize Room warp 0. The return mats use Celadon warp 9. The city's (39,19) Dept Store door remains shut. The debug warp lands inside the room.

`Player.checkInteraction` returns a blank sign's text ID, and `overworld_controller.ts` passes that ID through the registered `$F7` `prizeVendor` handler. IDs 3–5 select the first Pokémon, second Pokémon and TM windows. Both maps request `celadon`; the existing audio same-song rule makes an unchanged request a no-op (`audio/index_map_music.test.ts`). The integration test walks through the city door and back through a room mat, checks Pikachu's visibility, and dispatches all three signs.

## Rocket Hideout spinners (D4 checkpoint-05)

B2F (`$c8`) and B3F (`$c9`) use map script 0 to look up the player's current map-step coordinate in the extracted spinner table. `dbmapcoord` writes `y,x` (`macros/coords.asm:111-114`); the script loads B and C from player Y and X before `DecodeArrowMovementRLE` (`RocketHideoutB2F.asm:17-25`, `RocketHideoutB3F.asm:17-25`). On a match, `DecodeRLEList` expands the direction/count pairs and appends `$ff`; `StartSimulatingJoypadStates` indexes `count - 1`, and `GetSimulatedInput` decrements before reading, so Movement3's stored UP×4 then RIGHT×4 runs RIGHT×4 then UP×4 (`home/map_objects.asm:254-278`, `home/overworld.asm:1638-1658`).

While spinning, each simulated step still runs through the ordinary player pass. `IsSpinning` calls `LoadSpinnerArrowTiles` before `UpdateSprites` and `AdvancePlayerSprite` (`home/overworld.asm:232-240,2128-2132`). That loader rotates the image direction through `[left,right,up,down]` indexed by `[down,up,left,right]` and copies four one-tile patterns; odd indices use the animated arrow, even indices restore FACILITY art (`engine/overworld/spinners.asm:1-41,54-62`; `home/copy2.asm:41-80`). Each one-tile `CopyVideoData` waits one frame, so the port finishes all four copy frames before resuming the player pass. A normal 16-pixel step is eight passes × two frames = 16; Movement3's first step costs `16 + 7 × 4 = 44`, each of the next seven costs `16 + 8 × 4 = 48` (seven moving loads plus the standing script load), and the final zero-input pass costs two frames. The real-loop test observes all 63 loader calls and `44 + 7 × 48 + 2 = 382` frames. It also checks that every moving tile load is four frames before `Player.update`, plus each square and the tile pixels on the tileset and screen (`rocket_hideout_b2f_b3f.test.ts`).

The player keeps the spinner's rotating image direction separate from the simulated step direction while `BIT_SPINNING` is set (`player.ts`). From a standing-down image, an UP step's seven moving loads show left, up, right, down, left, up, right. After a RIGHT step, the standing script load rotates right to down, so the next step's seven moving loads start at left. Script 3 clears `BIT_SPINNING` before the final zero-input pass updates sprites, which shows the last movement direction (`RocketHideoutB2F.asm:260-268`, `RocketHideoutB3F.asm:117-125`). Pikachu copies the player's spinner image direction and uses its standing frame during that pass (`engine/pikachu/pikachu_follow.asm:982-1000`; `sprites.ts`, `pikachu_follower.ts`). Physical buttons stay ignored until the final simulated-input completion pass has cleared held input. Since the last loader index is even, the FACILITY base tiles remain visible at the end.

The source rows contain no route ending on another spinner row, and none ends on a Rocket sight square. Thus these two floors have no natural chained spin and no natural spinner-end sight encounter. Script 0 checks trainer sight only after a coordinate lookup misses; it is not run during script 3. The endpoint test includes all sight squares, including B2F (20,16) and B3F (11,22), and the integration test places a Rocket in range during a spin to verify no battle starts. B2F uses the function-2 carpet warp check; B3F uses function 1. B2F's use is listed in `FUNCTION_2_WARP_MAPS`, while B3F is omitted (`map.ts`, `ExtraWarpCheck` in `home/overworld.asm:700-728`).

I1 checkpoint-01 adds Viridian Gym to the same runtime using its own `$1D` movement table and `gym` arrow transfers. The GYM tileset contributes its original four arrow underlays; Rocket's FACILITY table and the spinner loop stay unchanged. Gym script 0 starts script 4 on a spinner, and script 4 clears the spinner flag and returns to 0 after the simulated presses. Its twelve rows are measured at `48 × squares − 4` ticks from the first spinner pass through the last, and the integration test checks each landing, arrow sound, held-input blocking and Pikachu's one-square trail (`main_viridian_gym.test.ts`).

## Rocket Hideout B4F and elevator (D4 checkpoints-06a/06b)

`RocketHideoutB4F` (`$CA`) has separate west and east sections. The B3F stair opens into the west section with the Rocket, LIFT KEY, HP UP, TM02 and IRON. The east elevator doors open by Giovanni, the off Jessie/James objects and trigger squares, the off SILPH SCOPE, and the hidden SUPER POTION. The hidden item is found while standing at (25,2), facing north; Giovanni does not need to leave. B4F's three ExtraWarpCheck warps use function 2: their down/up carpet sides pass, their left/right sides fail, and the stair landing squares are (19,10) from B3F and (19,19) back on B3F.

The down-facing Rocket at (11,2) has sight 1 and the ordinary trainer battle path. Its win end-text continuation sets `EVENT_BEAT_ROCKET_HIDEOUT_4_TRAINER_2`, sets `EVENT_ROCKET_DROPPED_LIFT_KEY`, and shows global toggle `TOGGLE_ROCKET_HIDEOUT_B4F_ITEM_5` at (10,2). The B4F dispatch in `rocket_hideout_b4f.ts` checks Jessie & James at y=14 before the generic trainer check; the Rocket cannot see row 14, so at most one action is returned. The `ON_LEFT` event flag keeps its cartridge inversion: x=25 sets it, x=24 clears it. The scripts show James then Jessie after text 11, walk James then Jessie to the sides recorded in `rocket_hideout_b4f_events.test.ts`, and run party `$2b` (zero-based index 42). A loss resets `EVENT_6A0` and hides both; a win leaves `EVENT_6A0` set and marks the pair beaten after text 13 and the fade.

Giovanni's text handler starts his evil meet tune after the opening text and before `DisplayTextID`'s outer wait, then starts party 0. A win prints the ordinary end text, fades out, hides Giovanni, shows the Scope, and fades in. If the player talks from (25,2), the Scope appears under the player (NPCs and Pikachu draw before player slot 0); stepping to Giovanni's old square allows the ordinary item pickup. The empty James/Jessie text pointers still open and close an empty display.

`RocketHideoutElevator` (`$CB`) rewrites both return mats from `warpOrigin` on entry. Its rows select B1F warp index 4, B2F index 4 and B4F index 2; Hideout rides use a 12-frame shake prelude while Celadon's elevator keeps its nine-frame prelude. The selected rows land on (25,19) in B1F/B2F or (25,15) in B4F. Walking back out without a ride returns to the exact entering door mat on each floor. The shake requests `collision` and `safari_zone_pa` from bank `$02`.

The eight B4F toggle rows are inserted at global index `$85`. A save row count distinguishes the current 239-row layout from pre-06a 231-row saves; migration shifts old indices `$85` and above by eight and initializes the inserted B4F flags from their ROM defaults. `repairTwiceMigratedFlags` then undoes a second conversion of the same save (note 398 §28): it hid Silph Co 2F's scientists, 3F's scientist and 3F's HYPER POTION. The 32-byte flag storage stays the same size.

## Route 12 (E1 checkpoint-03/04)

`Route12` (`$17`) is the 10×54 OVERWORLD map. Lavender Town's south connection enters it at offset 0; Route 12's west/south Route 11 and Route 13 connections are omitted, leaving those edges as borders. The north-south road crosses `Route12Gate1F` (`$57`), and its stairs lead to `Route12Gate2F` (`$c3`). The gate's three Route 12-side exits and both stair directions are live. Route 12 has no ledge-hop blocks, so no trainer sight check can begin at a hop midpoint.

The route has seven trainers and TM PAY DAY and IRON item objects. The south-door warp at (11,77) now enters `Route12SuperRodHouse` (`$bd`, 4×4 HOUSE, `celadon` music); both house doors return to Route 12 warp 4. The brother's status-byte gift is registered in `route12_super_rod_house.ts`. The house is not a special Pikachu spawn map, so ordinary follower spawning applies.

The four northern Fishers have live land approach squares at (10,31), (5,35), (8,40), and (13,52); each is reachable from Lavender without crossing Snorlax. The Super Nerd at (14,76) faces up for range 4, covering (14,72)–(14,75); the road can pass on x=15, while a walk through that sight starts his battle. The down-facing Fisher 5 at (6,87) has range 1 and sees (6,88). Its grass encounter rate is 15, with ODDISH L25 in slot 0. The extracted water rate is 3, but the route has no Surf interaction or runtime access to water.

The main-loop reachability walk from Lavender counts 293 Route 12 step squares while Snorlax blocks (10,62), and 495 after the beaten toggle hides it. Only flute approaches (10,61) and (11,62) are reachable before the battle. The hidden HYPER POTION at (2,63) has no reachable adjacent land square until after the road opens; then (1,63) and (3,63) are reachable, and the live pickup test collects it from (1,63).

After BEAT, the first two CUT blocks face from (8,88) left (`$35→$4c`) and (10,99) left (`$33→$6c`). The eight `$0b→$0a` grass blocks at block columns 2–3, rows 50–53 become faceable along their east edge after those cuts. Each is cut separately through the field menu. Fisher 5 does not see the player standing at (8,88) during the first cut; walking onto (6,88) afterward does engage him. A battle re-enters the map and reloads its ROM block map, so Fisher 5's battle restores `$35`; (7,88) becomes impassable while the player can step left from (6,88). The live path tests this reset, re-cuts `$35` from (6,88) right, then continues. Cooltrainer M's battle restores both `$35` and `$33`; the test walks back north and re-cuts each. A wild grass battle reloads those road blocks again, and its separate live case asserts both resets. The final 550-square 20×108 reachable set after the ten unique block swaps is pinned in `main_route12.test.ts` and notes §18. The rate/slot-0 encounter is proven from a reachable grass square after opening the two road trees and before cutting the eight grass blocks; those grass swaps clear the encounter grass.

`route12.test.ts` pins the extracted maps, encounter rows, event order, and toggle rows; `main_route12.test.ts` exercises the crossings, trainer sight, item interactions, live cuts, and reachable sets.

## Field fishing (E2 checkpoint-01)

`field_fishing.ts` owns the pure `IsNextTileShoreOrWater` predicate, the Old/Good/Super Rod draw order, the raw `FishingRodOAM` rows, and `FishingAnim`'s 10/100-frame waits, ten three-frame shakes and 61-frame bubble. `main.ts` supplies the current map, the lower tile in front of the player and the sole overworld Random port. Fishing temporarily clears the walk/bike/surf byte, sets the fishing movement lock while Red's fishing tiles are shown, then restores the byte and the correct sprite sheet when the response text closes. A bite is handed off after START closes to the ordinary wild battle path; the animation itself does not start a battle.

`fishing_visual.ts` overlays the extracted front/back/side fishing tiles onto Red's walking sheet and draws the extracted rod at OAM slot 39; facing right uses X flip, and facing up moves the rod to raw Y=160 during `EmotionBubble` before restoring Y=$44. Reachable shore squares are checked from map connections or warps in `main_fishing.test.ts`; arbitrary debug placements do not count as reachability evidence.

## Fuchsia City connections and reachability (F1 checkpoint-03)

Fuchsia City's source header has south, west and east connections, but only Route 15 is in this checkpoint. The runtime city therefore exposes east Route 15 at offset +4, reciprocated by Route 15 west at −4; its south and west edges remain borders. A collision-aware flood from both walkable east-edge arrival squares covers 587 foot squares. Replacing all 19 Fuchsia CUT blocks adds 16 squares (603 total) but does not reach the six display objects or expose a valid fishing-facing square. The five Pokémon signs and fossil sign remain reachable, and the regular city visitors stay on the foot set. See `main_fuchsia.test.ts` for the exact approach squares and fishing predicate.

## Route 11 and its gate (F1 checkpoint-01)

Route11 (`$16`) connects west to Vermilion at offset ?4 and east to Route12 at ?27; the reciprocal edge offsets are 4 and 27. Its ten ROM-order trainers use the standard trainer map script. The no-Cut step-square walk from either edge reaches the same set; the hidden Escape Rope at (48,5) has a reachable facing square at (48,6). Route11 has no toggleable object rows or cut-tree blocks. DiglettsCaveRoute11's exterior door is now live and resolves its LAST_MAP destination to Route11.

Route11Gate1F (`$54`) uses Route11 as LAST_MAP and connects both road doors to Route11's four carpet warps. Its stairs lead to Gate2F (`$56`), whose return stair lands back on 1F. Gate2F disables auto text boxes for its four registered text pointers. Route 11 and both floors are in the debug warp list; Route11Gate1F is already in Pikachu's spawn-below list.

## Routes 13-15 and Route 15 gate (F1 checkpoint-02)

Route13 (`$18`), Route14 (`$19`) and Route15 (`$1a`) are extracted as 30x9 block OVERWORLD maps. Route12 south connects to Route13 north at offsets -20/+20; Route13 west connects to Route14 east at 0; Route14 west connects to Route15 east at +18/-18. Route15 has no west connection while Fuchsia is unextracted. All thirty route trainers use the ordinary trainer-map script and retain their ROM header order, party indices and sight ranges. The three routes use `routes4`; both Route15 gate floors use `cities1`.

Route15Gate1F (`$b8`) resolves LAST_MAP to Route15. Its four road doors use Route15 warps 0-3, and its stair at (6,8) reaches Gate2F (`$b9`); the return stair is Gate2F warp 0 at (7,7). Route15Gate1F is a Pikachu spawn-below map. Route15's west edge remains a border. The live gate-entry test follows the connected east-side carpet at Route15 (14,8), stepping left from (15,8), then checks Pikachu below the player on Gate1F.

`route13_15.test.ts` pins extracted maps, signs, hidden items, object IDs, trainer headers, the two gate warp tables and the hidden binocular event. `main_route13_15.test.ts` walks every connected edge both ways, checks the west border, crosses both gate doors and stairs, reads live signs, collects both hidden items and TM RAGE, tests the aide and both binoculars, and computes connected-edge reachability with and without every CUT block replaced. On foot, individual edge sets contain Route13 north 250 / west 354, Route14 west 549 / east 534, and Route15 east 632 squares. With CUT, these become 324 / 428, 595 / 589, and 632. The unions are Route13 354 / 428, Route14 597 / 643, and Route15 632 / 632 (on foot / with CUT). All trainer approach squares are in the foot sets. Route13 PP UP at (1,14) is picked up from (1,13), facing down; CALCIUM at (16,13) is picked up from (17,13), facing left. TM RAGE at (18,5) is picked up from (18,6), facing up.
# Fuchsia Gym map and main-loop integration (F1 checkpoint-05)

`FuchsiaGym` is map constant `$9D`, a 5x9 GYM map with two south door warps back to Fuchsia City. The extractor preserves its block collision, seven visible objects plus Koga, both hidden statue events and eleven text pointers. The gym music is `gym`, the palette is FUCHSIA, and the ordinary door path plays `go_inside`/`go_outside` for both door tiles.

All six trainer headers use the standard trainer-map script and retain ROM slot order. The Gym route planner/test treats map collision and tile-pair collision as separate movement checks; block IDs `$2D`-`$32` contain the floor-looking blocked squares. Koga is the custom map-script state 5 after battle, while loss returns to the ordinary reset path. SURF with `BADGE_5` reaches the tile check and refuses on the Gym's dry floor.

## Field SURF (F2 checkpoint-04a)

`main.ts` applies the Soul Badge and `IsSurfingAllowed` gates before `ItemUseSurfboard`, then queues its single simulated press. The overworld controller runs that press without water collision, keeps physical input masked during the step, and still runs Safari, warp and connection checks. `player.ts` uses the separate water tile-pair table, shore/water predicate and land passability to ride or walk off; a water collision never takes a collision warp. A walk-off updates sprites, copies the walking sheet for four frames, waits for sound, requests map music and then advances 2 px. The party menu's failed start returns to the party list; a failed get-off prints its text and closes to the map.

`Player` selects SEEL or the extracted surfing Pikachu sheet from `wPlayerState`, including the forced-surf fallback for a party Pikachu that knows SURF. `save.ts` stores the movement and player-state bytes as optional fields, with zero defaults for older saves. A map with no tile animation resets surfing to walking at sprite reload. The field music is always `surfing`; the menu and walk-off wait for the current sound to finish before requesting it.

## Safari Zone maps and step checks (F2)

The extractor includes all ten Safari maps (160 maps before checkpoint-03). Fuchsia City's Safari door resolves to the Gate; the Center's other seven destinations resolve to East, North, West and the Center Rest House. All nine non-gate area and house maps are available from the debug warp list and use `safarizone` music with the Fuchsia palette. The gate retains its `cities2` music and Fuchsia palette. All 10 area item balls use the existing toggle rows `$C8-$D1`; the Center Nugget remains `$D2`.

`step_end.ts` runs the Safari check for ordinary and simulated completed steps. Its position preserves the source ordering, and `main.ts` runs the standing-frame ball check after the joypad read. Gate entry counts only the first two UP steps; the third collides at the edge and warps without decrementing. The standing-frame check starts the PA after the last ball is spent. Escape Rope/DIG use the Fuchsia City FlyWarpData row and reset the live Safari fields; TELEPORT does not.

Checkpoint-02 coverage walks every extracted warp from both sides and checks the exact landing, map music, palette, follower visibility and restored input state. The route test runs the port's collision and tile-pair rules over all eight maps: the Center Rest House approach costs 8, the ten item stands cost 61–278, the hidden West REVIVE costs 279, and the Secret House entrance costs 287 from the Center arrival square. The Center's exits to East at (29,10) and (29,11) cost 29 and 28. The live round trip starts with 500 steps, reaches the Secret House door in 287 and the Guru in 291, receives HM03, and starts the PA at `SafariZoneEast (10,9)` before the next return step; the completed game-over warp lands at Gate `(4,3)`.

Going in and coming out of a Safari house differ. Going in, the landing (2,7) isn't a door tile: GATE's is `$3B` and the mat is `$14`; LAB's is `$34` and the mat is `$37`. Nothing is simulated, so entry costs one step. Coming out, the player lands on the FOREST door tile `$3A`, so `PlayerStepOutFromDoor` walks one step down, and `SafariZoneCheckSteps` counts it. From (3,6), leaving costs two steps: one onto the mat and the forced one.

The area maps use the FOREST field-action and bike rules; all four GATE houses and the LAB Secret House disallow Escape Rope/DIG and biking. Source wild tables provide Safari encounters on Center/East/North/West, and only those four maps receive the Safari battle type. Super Rod slots exist for those same four areas, while the houses have no encounter or rod row.

## Warden's House and generic boulder pushing (F2 checkpoint-03)

The Fuchsia doorway resolves to `WardensHouse` (`$9B`), bringing the extracted map count to 161. The two south doors return through `LAST_MAP` to the original Fuchsia warp; the house uses `cities2` music and Fuchsia's palette. The generic map extractor preserves unusual STAY movement byte 2 values in optional `NpcData.movementByte2`; boulder eligibility checks for `$10` and contains no map or sprite-name special case.

`story/wardens_house.ts` follows the Warden script order: HM04 explanation after receipt, teeth trade, gave-teeth follow-up, then gibberish and YES/NO. The combined teeth program includes both FAR text children around `sound get_item1`, matching the ROM's missing terminator between them. The reward flag is set only after the received-item text; a full-bag result leaves the player able to retry.

`overworld/boulder.ts` runs once at the start of each `RunMapScript`, before the standing-pass joypad read; continuations after a redraw or dust animation resume without trying a second time. The first eligible pass sets the tried flag; a later pass checks held directions, two-ahead terrain, the player-to-destination land pair, stairs, then every map sprite's map coordinates, including hidden item balls. Pikachu is part of the front-sprite lookup but not the collision list, matching `wNumSprites`. A successful push moves the boulder one square and plays the push sound. Dust holds sprite updates for 32 frames: four smoke-tile loads with no smoke visible, eight three-frame OAM steps, then four player-sprite-load frames with the last smoke still visible. The smoke is OAM 36-39, so `main.ts` draws it through `beforeActors`: over the map, behind the boulder. It then discards button presses, restores movement byte 2 to `$10`, and plays the cut sound. A map reload restores the boulder's starting position; the candy toggle persists.

## Town visits and FLY (F2 checkpoint-05)

`town_visited.ts` owns the cartridge's eleven town IDs, ordered Pallet through Saffron, in one 11-bit field. `map_transitions.ts` marks a town only after `GameMap.load` succeeds for a warp or connection. CONTINUE restores the optional `SaveData.townVisitedFlags` field, or infers old-save visits from that save's map, warp origin, trainer map keys, blackout destination, item-ball toggles, hidden-item events, town event flags and rod bits. A present zero is authoritative. The successful CONTINUE map is then marked; NEW GAME clears the field and Red's house marks no town. The migration groups interior town-map labels for S.S. Anne, Pokémon Tower, Rocket HQ and Safari Zone with their owning town.

`fly_warps.ts` is the shared 13-row `FlyWarpData` table used by FLY and Escape Rope. `FlyAnimation` models departure, the delayed coordinate writes in `DoFlyAnimation`, the 40-frame crossing, fade, destination load and landing. Player offsets are relative to the normal screen position; each coordinate is applied after its three-frame picture wait. Tall grass is drawn over the bird while its tiles load and during the stationary flap, until it moves. `StopBikeSurf` is represented at the destination load, after take-off, so biking or surfing remains active until then. The landing plays `SFX_FLY` through the existing sound engine, keeps the player facing left through the sound tail, then faces down and restores control and Pikachu.

## Saffron City maps (G1 checkpoint-01)

The map extractor now names Saffron City and its Pokecenter, Mart, Pidgey House and Mr. Psychic's House. Route 5–8 provide the reciprocal connection rows directly from their headers; the four unimplemented city destinations retain their `UnknownMap_*` names. `resolveLastMap` sends the four ordinary buildings back to Saffron City. Existing toggle rows produce the three city populations without map-specific loading code; Rocket 9's `$19` row remains unmatched because Yellow has no object 15.

`handlerAction` recognizes a text pointer program containing either an `asm` or `cry` operation and dispatches its registered handler. That is a program-content check and is shared by every map; Saffron has no special branch in the overworld engine. New integration coverage checks the route edges, gate arrivals, each visibility state, the live doors, the four unimplemented doors, all signs and the Saffron town visit bit.

## Silph Co floors and CARD KEY doors (G1 checkpoint-02a)

`silph_co_doors.ts` is the single table for the nine doors on 2F through 5F: map, block coordinates, closed block, event flag and every interaction square. `handleInteraction` checks that table before using the CARD KEY, clears only the player's current moving direction, keeps the key, shows the success text and redraws the opened block. `soundAfter` plays GO_INSIDE after the final visible redraw frame; off-view block replacement plays it immediately.

The map callback consumes the opened door on the next loaded-map pass, sets only its flag and queues the still-locked doors for that floor in table order. It redraws in-view doors one at a time and replaces off-view blocks immediately. Battle-loss passes skip the callback, preserving the blackout path. Closing a menu does not rerun the callback, the Trainer Card included. 1F has no CARD KEY door callback. Arrival redraw ranges and the back-to-back pass spacing are covered through `main.ts` in `main_silph.test.ts`; table/data and command tests live in `silph_co.test.ts`.

G1 checkpoint-03 adds the extracted 6F-10F object and warp rows, and appends the ten upper-floor doors to this same table without changing the callback. The ordinary trainer loop covers all fifteen new header trainers. 7F checks `(3,2)` and `(3,3)` before `trainerMapScript`; its three map-script states own the rival's approach, RIVAL2 battle, post-win walk and HideObject, while a loss to him resets to state 0 with the object visible. A loss to one of the floor's ordinary trainers is in script 2 and goes through `trainerMapScript`, like every other floor's. The shared Silph elevator config rewrites both mats. `main_silph_upper.test.ts` drives the stair route, trainers, pickups, rival and elevator through `main.ts`; `overworld/silph_co.test.ts` pins the extracted object and door rows and `elevator.test.ts` checks every elevator row and landing.

G1 checkpoint-04 adds 11F as map 179 and the last row of `SILPH_CO_DOORS`. That door opens to block `$03` (the row's `openBlock`; `$0e` when absent), and only on 11F does tile `$5e` count as a CARD KEY door. `silph_co_11f.ts` follows `SilphCo11F_ScriptPointers` one pass at a time, as `silph_co_7f.ts` does: a state that waits for a walk returns `null` until it ends. One long script with `moveNpc`, `restNpc` or a leading `joyIgnore` runs 4 to 10 frames late here. The default state checks Jessie & James first, then `EVENT_782`, then Giovanni's flag and his two squares, then the trainer header. `EVENT_782` stays set after a loss to the pair, so ROCKET 40 ignores the player until they are beaten; that is the cartridge. Giovanni's win hides the 41 rows of `SilphCo11FTeamRocketLeavesScript` and shows Saffron's six townspeople, in its order. `main_silph_11f.test.ts` holds the frame tables for both scenes, the losses, the aftermath and the walk from 7F's pad.

`OverworldState.standingOnWarp` (`BIT_STANDING_ON_WARP`) is saved, because `wMovementFlags` is inside the cartridge's saved block: after CONTINUE on a mat, holding its exit walks straight out. Saves without the field load it as `false`. `main_silph_11f.test.ts` checks four mats.

## Copycat's House and Fighting Dojo (G2 checkpoint-01)

`maps.ts` extracts Copycat's House 1F (`$AF`), 2F (`$B0`) and Fighting Dojo (`$B1`) with their original warp, object, sign and hidden-event order. The houses resolve `LAST_MAP` to Saffron City; the Dojo's two mats return to the city's door. The city rows previously named `UnknownMap_175` and `UnknownMap_177` now resolve to the house and Dojo. These maps use Saffron's `cities1` song and palette, have no wild encounter rows, and reject Escape Rope / DIG through the existing tileset rules.

The two prize balls use toggle rows `$4A` and `$4B`. Copycat's upstairs NUGGET is a hidden item at `(1,1)`, found while facing up from `(1,2)`. The Dojo's two statue text routines and two wall texts are hidden-event programs in ROM order. Its four ordinary Blackbelts use the shared trainer map script. `fightingDojoScript` runs immediately after the Silph Co 11F branch: state 0 checks the completed-dojo flag, trainer sight, then the Master square; states 1 and 2 use the shared trainer script; state 3 clears the Master lock and resets after loss or, after a win, marks the Master and all four Blackbelts beaten.

A beaten Blackbelt stays where he walked to, as every trainer does. Met from (7,4), Blackbelt 1 ends on (6,4) and closes that row; the way round is through column 4. `main_fighting_dojo.test.ts` walks straight up that column: Blackbelts 4, 2, 3 and 1, the Master, then HITMONLEE.

## Sabrina's Gym (G2 checkpoint-02)

`maps.ts` extracts Saffron Gym as map `$B2`, with the two city exit mats, all 30 same-map pad warps, nine objects and the `(9,15)` statue event. It returns `LAST_MAP` to Saffron City and uses the gym song and Saffron palette. The shared pad machinery preserves facing and takes 76 frames; the Gym's tile set also permits Escape Rope and DIG. `main_saffron_gym.test.ts` checks every pad, the walk to Sabrina and back out of her room, and the Escape Rope and DIG landings; `main_saffron.test.ts` checks both exits and CONTINUE on (8,17), on the pad (15,5) and on (9,9).

`SaffronGym` is in `TRAINER_MAPS`; the shared trainer sight logic handles its seven regular trainers. The map-script branch in `overworld_controller.ts` dispatches Sabrina's state 3 to the story reward after a win and resets state on a loss. Live coverage checks trainer sight, all trainer text, the post-battle lock interval, the Sabrina battle and reward, plus the guide and statue flags.

## Route 19, Route 20 and the Summer Beach House (H1 checkpoint-01)

`maps.ts` extracts Route 19, Route 20 and the Summer Beach House with the reciprocal Fuchsia and route seam connections, Route 20's east-only filter, and the house's `LAST_MAP` return to Route 19. The existing trainer map script owns all twenty route trainers; the shared water, shore, fishing, bicycle, Escape Rope, Surf, warp and CONTINUE code remains unchanged. `main_sea_routes.test.ts` covers live edges, ledges, seam collisions, trainer ranges, battles, water encounters, rods, cave doors, field items and a continuous trip through the house. The seam is open at y 40 to 52 of Route 19 (4 to 16 of Route 20); Route 19's west column is rock above that, and row 53 is rock on both sides. The house dialogue and printer wait are implemented in `story/summer_beach_house.ts`.

## Seafoam Islands floors and Route 20 (H1 checkpoint-02a, notes/414 §9, notes/417)

- **Files.** `seafoam_islands.ts` holds the floor table (`seafoamFloorScript`) and Route 20's reset
  (`route20SeafoamReset`), called from `runMapScript` after the generic boulder check and before the GameCorner and
  door-exit code. `events.ts` adds `takePushedBoulder()`, which reads and clears only BIT_PUSHED_BOULDER. `boulder.ts`
  keeps `wBoulderSpriteIndex` (`setSpriteIndex` in `boulderInFront`, restored in `finishBoulderPushDust`).
  `main.ts`'s `battleReturnProgram` calls `discardButtonPresses()` before the overworld resumes (home/overworld.asm:277-278).
- **The bit.** `TryPushingBoulder` returns early while BIT_BOULDER_DUST is set, so `hSpriteIndex` keeps the boulder
  that started the dust. Each Seafoam floor's script tests then clears BIT_PUSHED_BOULDER on every pass, so a push
  is seen once. `resetMiscFlags` clears the whole byte; `takePushedBoulder` clears that bit alone.
- **Drops.** A pushed boulder on a hole square (1F (17,6), (24,6); B1F (18,6), (23,6); B2F (19,6), (22,6); B3F (3,16),
  (6,16)) sets its EVENT, hides the switch of the boulder on that square, redraws, shows the switch of the boulder below,
  and redraws again. A switch changes only its own map's sprite; the other floors see the flag and the next visit
  shows them. The toggle rows are in `toggleable_objects.ts` (`SEAFOAM_ISLANDS_*`, $DF-$EB); their starting states are
  `data/maps/toggleable_objects.asm:408-429`: 1F $DF/$E0 on, B1F $E1/$E2 off, B2F $E3/$E4 off, B3F $E5/$E6 on
  (objects 2 and 3), $E7/$E8 off, B4F $E9/$EA off, ARTICUNO $EB on.
- **Route 20's reset.** `EVENT_IN_SEAFOAM_ISLANDS` is set on every 1F pass. The first Route 20 pass after one clears it
  and, for each pair of SEAFOAM3 (B2F) or SEAFOAM4 (B3F) events that is not both set, puts its switches back to the start.
  The events are never cleared, so two visits can finish a pair. The Escape Rope and DIG use `ItemUseEscapeRope`'s
  BIT_ESCAPE_WARP path, which leaves for `wLastBlackoutMap` (only a Pokemon Center heal sets it), not Route 20, so their
  exit runs no reset and changes no switch.
- **Route 23's reset (I1 checkpoint-03).** `route23VictoryRoadReset` follows this reset call and still runs before `doorExitStep`. It consumes `curMapLoaded2`, clears the four Victory Road switch events, shows the 3F boulder at `$7C`, hides the 2F boulder at `$60`, and calls `updateSprites` after each object command. A connection walk leaves the map-loaded bit clear; FLY/CONTINUE and battle returns set it. `main.ts` sets the bit after a lost Route23 battle as it already does for Vermilion Gym. The state changes are tested in `main_route23.test.ts` without implementing either Victory Road floor.
- **Tests.** `src/main_seafoam.test.ts` (the floors, the drops, the reset, the warps, the hidden items, the signs and
  ARTICUNO, the saved floors, the battle return) and `src/overworld/seafoam_islands.test.ts` (the data).

## Dungeon warps (H1 checkpoint-02b, notes/414 §14)

A step onto one of the eight Seafoam holes (1F, B1F, B2F, B3F) starts a dungeon warp: the cartridge's `HandleFlyWarpOrDungeonWarp` with `LeaveMapThroughHoleAnim`, a load, `EnterMapAnim`'s dungeon branch and the landing. Pokemon Mansion 3F (H2) and Victory Road 3F (I1) will use the same module and table.

- **Files.** `dungeon_warp.ts` holds `DUNGEON_WARPS` (the twelve rows of `DungeonWarpList` and `DungeonWarpData`), `dungeonWarpSquare(destMap, which)`, `playerOnDungeonWarp(holes, x, y)` (one-based, 0 off a hole) and the `dungeonWarp` action. `seafoam_islands.ts`'s `holeFall` returns that action on a hole when no boulder was pushed, and nothing when `battleLost` is set (a guard: no battle can start on a hole). `escape_rope_animation.ts` has a fourth departure, `'hole'`: `holeWait`, `holeHalf`, the shared fade and white, `holeEnterWait` with `teleport_enter1`, then `fall`. The other three departures are unchanged.
- **Driver.** `main.ts`: `beginDungeonWarp` reads the joypad, clears BIT_ALWAYS_ON_BIKE, saves the palette offset, cancels pending map music and starts the animation. `loadDungeonWarpDestination` ends a ride (with the map's music), runs `performWarpLoad` on the table's square, clears STRENGTH, faces down and hides Pikachu. The player drops facing down; on the landing's frame `EscapeRopeAnimation` gives back the direction walked onto the hole, and holds it through the surf copy (O-61). `landDungeonWarp` sets Pikachu to spawn state 0, turns battles back on, runs the forced bike or surf check (surf takes four frames to copy the sheet), discards button presses and asks for no map music. A failed load holds the player on the hole until they step off (`dungeonWarpHeld`; every Seafoam destination exists).
- **Drawing.** `renderHoleScene` draws the half picture with `Player.render(..., upperHalfOnly)` 8 px lower. `renderer.drawSprite` takes a `rows` argument.
- **Encounters.** No wild battle starts on a hole: the hole tile is CAVERN `$22`, a warp tile for `TryDoWildEncounter` (`data/tilesets/warp_tile_ids.asm:69-70`, `engine/battle/wild_encounters.asm:3-15`), and the port's `INSTANT_WARP_TILES` has it too. The encounter roll ends the step; the fall starts on the pass after it.
- **Tests.** `src/overworld/dungeon_warp.test.ts` (the table) and `src/main_seafoam_fall.test.ts` (the eight falls, the frames, the picture, the music, the surf landing, held buttons, the way back, a push, CONTINUE and a lost battle on a hole).
- **Pokémon Mansion 3F (H2 checkpoint-03b, notes/428 §18).** `pokemon_mansion.ts`'s `pokemonMansion3FHoleFall` gives the action on (16,14), (17,14) or (19,14) in script 0 only, after the doors and before the trainers (`overworld_controller.ts`). A battle lost on a hole calls `handleBlackoutWarp(true, action)`: the blackout's `entry` ends in `beginBlackoutHoleFall`, a `'hole-blackout'` departure that starts in `load`, waits 12 ticks and is dark until the fade in's first tick (`EscapeRopeAnimation.dark`). The player wakes on the hole's floor. The blackout's is the only music request, unless the load fails: then `loadDungeonWarpDestination`'s failure branch asks again.
- **Mansion tests.** `src/main_mansion_fall.test.ts` (the falls, the wins and losses, the picture, the held keys, the failed loads, CONTINUE); `main_mansion.test.ts`'s SECRET KEY route steps onto (16,14) for real.
- **Frames.** Notes/414 §14.3 has the table; `main_seafoam_fall.test.ts` checks it on the canvas. An animation phase's name changes on the tick that draws the last frame of the one before it, so measure the picture, not the phase.

## The current and simulated walks (H1 checkpoint-03, notes/414 §19)

- **Walks without a spinner.** `player.ts` has `startSimulatedWalk(list)` (DecodeRLEList: the list is stored in ASM
  order and read from the end, so `DOWN 6, RIGHT 5, DOWN 3` walks down 3, right 5, down 6), `nextSimulatedWalkInput()`
  (GetSimulatedInput, one press per standing pass; `collide` only on the last press, as `SimulatedJoypad.next()` says),
  `endSimulatedWalk()` (the empty pass AreInputsSimulated takes once the presses run out) and `simulatedWalkIndex`
  (`wSimulatedJoypadStatesIndex`, which the scripts test). A walk has no spinning, no arrow tiles and no `wJoyIgnore`
  change; `startSpinner` sits on the same joypad for the spinners. `updateOverworld`'s branch
  `player.isSimulatedWalk && !player.isMoving` feeds the presses. On water `collide` is off (CollisionCheckOnWater returns
  at once), and the walk clears `surfClearPass` when it starts. Without that clear the flag would reach the walk's first
  moving pass, where `updateOverworld`'s clear branch consumes it; the only difference is a `setJoyIgnore('none')` that is
  already in effect during a walk, so the clear is kept for the flag's meaning and the mutant is equivalent (notes/414 §20).
- **Frames after a walk.** The walk's empty pass (AreInputsSimulated `.doneSimulating`) takes the no-direction branch and
  saves the last stop direction (home/overworld.asm:125-141). The first read then finds the same direction and walks on
  its pass (18 frames from the last step's square change to the next one), or a new direction, which turns with no move
  first (home/overworld.asm:185-199, 20 frames). `main_seafoam_current.test.ts` pins both.
- **Step counting.** A walk's steps are not counted, nor do they count down an encounter: `handleStepComplete` is called
  with `simulated` set for every step of a walk (`player.stepWasSimulated || player.isSimulatedWalk`). StepCountCheck
  returns at once while BIT_SCRIPTED_MOVEMENT_STATE is set (home/overworld.asm:298-316), and the walk keeps that bit set
  until its empty pass. `stepWasSimulated` alone covers only the pass that starts a step. Spinners never set
  `isSimulatedWalk`, so their steps are unchanged.
- **The current.** `seafoam_islands.ts` holds the walk lists (`B3F_FROM_STAIRS`, `B3F_NEAR_LEFT_BOULDER`,
  `B3F_NEAR_RIGHT_BOULDER`, `B4F_UP_TWO`, `B4F_UP_ONE`, `B4F_NEAR_LEFT_BOULDER`, `B4F_NEAR_RIGHT_BOULDER`), the two floor
  tables `seafoamB3FTable` (scripts 0-3) and `seafoamB4FTable` (scripts 0-4), and `startCurrentWalk(player, ow, list,
  forced)`. `runMapScript` calls B3F's table only after a drop or a pass with no push and no fall (the table is skipped
  on the pass that starts a fall, `ret nz`, and after a push that missed, `ret nc`); B4F's table runs on every pass. Both
  tables return at once on the blackout's pass, except B4F's script 4 (its LOST_BATTLE reset).
- **Script numbers.** `checkForceBikeOrSurf` (`bicycle.ts`) writes B3F's script to 2 on every matching row, Cycling
  Road's four included, and B4F's script to 2 on every matching row that is not on B3F (player_state.asm:50-66). It runs
  on EnterMap and on the fall's landing (`landDungeonWarp` → `checkForcedBikeOrSurfState`), not on every pass.
- **Forced warp.** `bicycle.ts` holds `forcedWarp` (`isForcedWarp`, `setForcedWarp`, `clearForcedWarp`). It is set by
  B3F's scripts (SeafoamIslandsB3F.asm:76, :118) and cleared by B4F's script 0 (SeafoamIslandsB4F.asm:53) and by Init
  (main.ts clears it with `clearAlwaysOnBike`). The disassembly has no other `res BIT_FORCED_WARP` (a grep), and the port has no clear on a map load either.
  `checkWarp` takes a warp that passes ExtraWarpCheck when `isForcedWarp()` or a direction is held (CheckWarpsNoCollision,
  home/overworld.asm:396-405). Standing on a door or warp tile skips the check (WarpFound1).
- **The end of the surfing on B4F.** B4F script 3 at index 1 calls `player.beginForcedSurfEnd()` (wWalkBikeSurfState 0,
  `surfPlayerState` 0, the sprite synced, `forcedSurfCopyPending`) and places Pikachu at spawn state 0 on the player. The
  cartridge's `UpdateSprites` runs `SpawnPikachu_` on the Pikachu sprite (sprite_collisions.asm:31), which computes the same
  square for state 0 (`CalculatePikachuPlacementCoords`); the port places it in the table instead. `main.ts`'s
  `runOverworldFrame` takes the copy request, sets `surfWalkOffMusicPending` and defers the pass by four frames
  (`deferSpinnerPass(4, …)`), so the cave song plays before the last press (ForceBikeOrSurf, home/overworld.asm:2113).
- **Blackout.** The blackout's map-script pass (`battleLost`) runs none of the walks (notes/414 §19.1 trap 12, left to J2
  in notes/57).
- **Tests.** `src/main_seafoam_current.test.ts` (the walks, their frames, the forced warp, the script numbers, the end of
  the surfing, CONTINUE, the step counting) and `src/story/standing_pokemon.test.ts` (the rows).

## Cinnabar Island (H2 checkpoint-01)

- **The script's place.** `runMapScript` calls `cinnabarIslandScript` right after `route20SeafoamReset`, on every pass, so the two event
  resets also run on the pass that puts the player on a door. It returns commands only at the locked Gym door
  (`story/ARCHITECTURE.md`).
- **The seams.** Route 21's south edge and Route 20's west edge both meet the island at offset 0. At Route 21's x 12-13 and Route 20's rows
  4-13 the route's side is water and the island's is land: SURF ends going to the island, and has to be used again to leave.
- **Doors.** The Lab (6,9) enters `CinnabarLab` and uses its source `go_inside` sound; the Mansion (6,3) enters `PokemonMansion1F` and the
  Gym (18,3) enters `CinnabarGym`.
- **Tests.** `src/main_cinnabar.test.ts` (the seams, SURF, the doors, both buildings, FLY, fishing, CONTINUE and the walk) and
  `overworld/cinnabar.test.ts` (the island data and script commands), `overworld/cinnabar_lab.test.ts` (the four Lab map headers,
  objects, signs, hidden events, music and palette), and `src/main_cinnabar_lab.test.ts` (Lab doors and live interactions).

## Pokémon Mansion doors (H2 checkpoint-03a)

`pokemon_mansion.ts` is the Mansion{1F,2F,3F,B1F}CheckReplaceSwitchDoorBlocks routines (scripts/PokemonMansion*.asm). On the first map-script pass after `curMapLoaded1` is set (a map load, a battle's return, or the switch's YES), the callback queues every door of the floor in the ASM's order, unchanged ones too: `MANSION_DOORS` gives each door's off and on block (`$0e` is the open floor; the other values are the gates). A block near the player goes out as a `mapBlockRedraw` action, which waits for `resume: 'mapScript'`; the rest are written unseen. The callback runs after the silph gate and before `doorExitStep` and the trainers (trap 3), and a lost battle writes its queue silently and returns nothing. The 3F holes are checkpoint-03b (the Dungeon warps section above).
- **Tests.** `overworld/pokemon_mansion.test.ts` (floor data, warps, objects, hidden events, the door table against the ASM) and `src/main_mansion.test.ts` (every door row with the switch on and off, the stairs, the switches, the trainers, the items and diaries, the battles, CONTINUE and the escape items).

## Cinnabar Gym's script and the several-block redraw (H2 checkpoint-04)

`cinnabar_gym.ts` is `CinnabarGym_Script`, called from `runMapScript` after the Mansion's doors and holes and before the `TRAINER_MAPS` line (the Gym's trainers don't see the player). On a pass with `curMapLoaded1` set it first returns `mapBlocksRedraw`: all six gate blocks, from gate 6 down to gate 1, and one redraw; the script runs on the next pass. The map's own data has all six gates open (`$0e`), so read `gameMap.getBlock`, not `mapData.blocks`. Then the four scripts of `wCinnabarGymCurScript`: 0 sends the trainer of a wrong answer (the player turns, Pikachu steps aside, `moveNpc`), 1 opens his text, 2 opens the gate after a trainer's battle, 3 is Blaine's prize. A lost battle resets the script and returns null before the map bit is looked at. The opponent, the wrong-answer bit and the talked-to trainer are module variables in `story/cinnabar_gym.ts`: the next pass always uses them up, so they aren't saved.

`MapBlockRedraw` has a second form, `{ blocks }`: every block is written, in range or not, under one `RedrawMapView`, with no sound. It is the `mapBlocksRedraw` action and the `redrawBlocks` script command; `drawUiLayer` keeps a text box on the screen during the redraw.

**Tests.** `cinnabar_gym.test.ts` (data, parties, the block list) and `src/main_cinnabar_gym.test.ts` (the whole Gym through `main.ts`).

## Route 22's rival (I1 checkpoint-02)

`route22.ts` runs before generic trainer checks on the outdoor Route 22 map. It preserves the cartridge's 1-based coordinate-array result: the upper trigger `(29,4)` is index 1 and gets all four steps right, to `(29,5)` below the player; the lower `(29,5)` is index 2 and gets three, to `(28,5)` beside them. (The ASM's label `.skip_first_right` says the opposite: index 1 jumps over the `inc de`.) Script states 0–3 cover the first meeting and states 4–7 cover the second. A loss returns to 0 with input free and no BEAT event, and he waits at `(25,5)` again; wins set their BEAT event before selecting the after text, then the matching object leaves and is hidden. The first win changes rival FLAREON to JOLTEON, while the second battle uses the matching RIVAL2 party row. `main_route22_rival.test.ts` runs the trigger, battles, exits, losses, music and direct talk through `main.ts`.

## Victory Road's floors (I1 checkpoint-04a, notes/442 §21–§22)

`victory_road.ts` holds the three floors' switches, doors and door queue. `runMapScript` calls `victoryRoadDoorCallback` after the Mansion's door call and before `doorExitStep`. It calls `victoryRoadSwitchPass` before the trainers, only while the floor's script is the default one, so a switch pass that returns true ends the pass with no trainer check (trap 8: a boulder left on a set switch does this too).

- Switches, read from the last touched object (`pushedBoulder` in `boulder.ts`): 1F (17,13); 2F (1,16) and (9,16); 3F (3,5). 1F and 2F set their event on the push's first pass, 3F only once `takePushedBoulder()` reports the dust done.
- Doors: 1F (4,6) becomes `$1d`; 2F (3,4) becomes `$15` and (11,7) becomes `$1d`; 3F (3,5) becomes `$1d`. A write out of the redraw's range is made at once, the rest are drawn as `mapBlockRedraw`.
- Entering 2F clears 1F's event: `EnterMap` sets both load bits on every entry (home/overworld.asm:38-39), so this includes the entry from Route 23. Route 23's `route23VictoryRoadReset` clears the 2F and 3F events and toggles `$7c` shown and `$60` hidden.
- A lost battle writes the door queue silently and returns no action, so nothing is drawn on the blackout's pass.
- The player (slot 0) never presses a switch, though every land step leaves `hSpriteIndex` at 0: only `ResetPlayerSpriteData` writes the player's MAPY and MAPX in `wSpriteStateData2`, with zeroes, so `CheckBoulderCoords` compares (-4,-4). Pikachu's slot 15 is excluded by the scripts.
- **3F's hole (I1 checkpoint-04b, notes/442 §25).** Script 0 on 3F, in the ASM's order: a pushed boulder on (3,5) as in 04a; a pushed boulder on (23,15) with `EVENT_VICTORY_ROAD_3_BOULDER_ON_SWITCH2` clear sets it, hides `$7c` and shows `$60` (`victoryRoadSwitchPass`, `setSwitch`), and the pass ends with no player check; with the event set the boulder just stays. The player on (23,15) gets `{ type: 'dungeonWarp', destMap: 'VictoryRoad2F', which: 2 }` (`victoryRoad3FHoleCheck`, `playerOnDungeonWarp([[3, 5], [23, 15]])`), held after a failed load until stepped off; on (3,5) nothing; elsewhere the trainers. The check runs in script 0 only. No wild battle starts on the hole: its tile is CAVERN `$22`, a warp tile for `TryDoWildEncounter`.

## Indigo Plateau lobby and the first three Elite Four rooms (I2 checkpoint-01)

`maps.ts` extracts `IndigoPlateauLobby` (`$AE`) and `LoreleisRoom`–`AgathasRoom` (`$F5`–`$F7`). The plateau's two north doors enter the lobby at its paired south warps; the lobby uses `IndigoPlateau` for LAST_MAP and has its PC, nurse, guide, girl, clerk, receptionist and Chansey. Lorelei, Bruno and Agatha are ordinary trainer-map headers in `TRAINER_MAPS`, so script 0 handles the room entrance first and hands off to the shared trainer code elsewhere.

`elite_four.ts` holds one row per room. On `curMapLoaded1`, the room callback writes block `(2,0)` from that row's beaten event; only Lorelei sets `STARTED_ELITE_4`. Script 0 runs the first six-UP entrance walk once, then the entrance voice and one-UP walk on later visits. Script 1 and 2 delegate the battle to `map_trainers.ts`; a win sets the room event and displays its after text, while Agatha also sets `ChampionsRoom` script 1. Script 3 uses `Player.addFrameDelay(3)` for the post-walk `Delay3`. The voice is a plain `text_far` entry, printed with `box: 'keep'` (no `Delay3`); the after text is `text_asm` → `TalkToTrainer` → `PrintText`, so it has the new box and its `Delay3`. Both scripts end with `overworldLoop` + `resumeInput`, because `JoypadOverworld` runs the map script before it reads the joypad: the voice's simulated UP starts in the pass the box closes in.

On lobby `curMapLoaded2`, the script always clears Victory Road 1F's switch and resets the three-room challenge only when `STARTED_ELITE_4` is set. That reset clears each beaten and walked event and its `<Map>:<npc id>` key. `applyDefeatedTrainers` also assigns each cached trainer's defeated state from that key set, allowing NEW GAME to clear a stale cached trainer without a save-schema field. Escape Rope and DIG remain refused in all four maps; Agatha's CEMETERY tileset is excluded by map name.

**Tests.** `overworld/elite_four.test.ts` pins the room table, and `src/main_elite_four.test.ts` drives the maps, walks, dialogue, battles, blackout, CONTINUE, NEW GAME, lobby interactions and escape-item refusals through `main.ts`.

## Lance's room and the Champion's room (I2 checkpoint-02, notes/456 §11)

`maps.ts` extracts `LancesRoom` ($71, 13×13 blocks) and `ChampionsRoom` ($78, 4×4), so the runtime map count is 216. The files: `lances_room.ts` (the entrance block callback, the default script, Lance's walk, lock and battle end), `champions_room.ts` (the Champion's script, states 1–10), `story/champions_room.ts` (`EVENT_BEAT_CHAMPION_RIVAL`, the rival's text handler), `audio/rival_start.ts` (`cities1AlternateTempo`) and `script/script_controller.ts` (`abandonActiveScript`).

**Dispatch.** `runMapScript` runs `lancesRoomBlockCallback` on every pass, first. Unless `ow.doorExitStep` is set, it then runs `lancesRoomScript(deps, ow, battleLost)`. ChampionsRoom runs `championsRoomScript(deps, battleLost)`.

**Lance's room.** Steps, not blocks. (5,1) and (6,2) are TalkToTrainer: Lance's before text and his battle, with no A press, bubble or turn. (5,11) and (6,11) close the door once: `go_inside` plays once, `EVENT_LANCES_ROOM_LOCK_DOOR` is set, and the locked pair is queued. (24,16) is the warp square of the walk: input and the pad are ignored, and the player walks 38 steps to (6,10) in the ROM's order (`LancesRoomDefaultScript`, WalkToLance), then input returns after Delay3. The entrance blocks (2,6) and (3,6) are 0x31/0x32 open and 0x72/0x73 locked. Each write goes through the redraw queue: one per pass when the block is in view, at once otherwise. A load or a battle return rewrites the entrance from the lock flag; a lost battle writes straight through, as `victory_road.ts` does.

Lance's battle end (`LancesRoomLanceEndBattleScript`): EndTrainerBattle runs first. A loss sets nothing. A win sets `EVENT_BEAT_LANCES_ROOM_TRAINER_0`, then shows `LancesRoomLanceAfterBattleText` with `EVENT_BEAT_LANCE` set inside the box, after the text and before the close. Once beaten, the default script does nothing, and A at Lance shows the rematch text.

**The Champion's room.** The states, in the ASM's order (`scripts/ChampionsRoom.asm`):
- 1 PLAYER_ENTERS walks UP 1, RIGHT 1, UP 3 to (4,3). Agatha's win arms it.
- 2 RIVAL_READY waits for the walk, then Delay3, input off, the rival's intro, and the RIVAL3 battle. The trainer number is the rival's starter position (1–3, the party index from `rivalStarterPartyIndex` plus one), and 2 with no starter. The ROM's `res BIT_BATTLE_ANIMATION` (`ChampionsRoom.asm:58`) turns the battle animations ON: the port does it through `setBattleAnimationOn`.
- 3 RIVAL_DEFEATED sets `EVENT_BEAT_CHAMPION_RIVAL`, shows the after text with A allowed, and moves the rival out of the way. A loss resets to script 0 with input back and sets no event.
- 4 OAK_ARRIVES fades out at 10, waits 100, plays `cities1` on the alternate tempo (the music bridge, below), shows text 2, then walks OAK five UPs while hidden and shows him. `ChampionsRoomOakArrivesScript` runs `MoveSprite` before `ShowObject`.
- 5 to 7 OAK_CONGRATULATES, OAK_DISAPPOINTED and OAK_COME_WITH_ME: each turn is `faceNpc` with the default write plus a six-frame wait, as `SetSpriteFacingDirectionAndDelay` does (`home/map_objects.asm:130–133`). Text 3 names PIKACHU whatever the lead is (`speciesDisplayName({ id: 25 })`). State 7 walks OAK two UPs.
- 8 OAK_EXITS hides OAK. 9 PLAYER_FOLLOWS_OAK walks UP 4, LEFT 1 with the pad ignored. 10 CLEANUP returns input to the player at script 0.

The turn fix: `turn()` previously wrote the image only, so the walk facing stayed stale. SetSpriteFacingDirection writes the facing byte, which the default `faceNpc` write does.

**The music bridge.** The ROM's `Music_Cities1AlternateTempo` (`audio/alternate_tempo.asm:39–52`) fades with counter 10 and stop-after-fade, waits 100, plays cities1, then overwrites CH1 with its tempo-232 stream. Our state 4 calls `fadeOutAndStopMusic(10)`, waits 100, and `playMusic('cities1', 'cities1AlternateTempo')`. `rival_start.ts` builds that stream from a copy: channel 1's leading `tempo 144` becomes 232, and every other command is copied. The cached ordinary song is not changed, so the next ordinary cities1 still opens at 144 (the copy test pins it). The victory sets the session's `BIT_NO_MAP_MUSIC` (`wStatusFlags7` bit 1, value 2) before the fade; `main.ts` copies it to `setNoMapMusic(true)` at the session's end. A loss sets neither.

**OAK's toggle.** `TOGGLE.CHAMPIONS_ROOM_OAK` is 0xde. Its key, `ChampionsRoom:oak`, is not added to the legacy table. `toggleable_objects.test.ts` pins its owner and his hidden start.

**The unknown exit.** The two north mats, (3,0) and (4,0), are warps to `UnknownMap_118` 0 (map $76, the Hall of Fame, which belongs to checkpoint 03). The warp fades, then its load returns at once (`main.ts` near the `UnknownMap_*` comment): no lock, entry script or music request. The player stays on (3,0) with input back at script 0, and a step south to (3,1) works.

**Scripted battles and blackout.** On a blackout the suspended script used to remain at its battle command after the map changed. The blackout branch in `main.ts` now calls `abandonActiveScript()` to clear the pending battle and release the script before running the losing map's script. A loss that continues without a blackout, such as the first rival battle in Oak's Lab, still resumes its scene.

**Tests.** `overworld/lances_room.test.ts` (the block callback, triggers, the walk, the lock and the battle end, with fake objects), `overworld/champions_room.test.ts` (each state, the turns and facing waits, the OAK order, the starter-to-trainer map), `audio/rival_start.test.ts` (the copy and the tempo) and `main_lances_room.test.ts` (the real game loop: the walk-in, the door, the triggers, Lance's loss and the replay, the Champion's win and loss, and the starter variants).

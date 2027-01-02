# PROJECT — what we're building and why

**A local-only, 1:1 replica of vanilla Pokemon Yellow in TypeScript/JavaScript.**

This is a port — a remake of the original game for the browser. We are not
designing a game. Gameplay, balance, text, maps, mechanics, sprites and Gen 1 bugs
are all reproduced as they are; the repos in `refs/` are how we get them right.
Personal hobby project, never distributed, runs on `127.0.0.1`.

**It is a real TypeScript implementation, not an emulator.** The game must run
with **no ROM at all** — no upload screen, no ROM file, no emulation layer. The
cartridge dump exists purely as a development-time reference and asset source: we
extract from it, commit the output, and the shipped game loads plain static JSON
and PNG. Anything the game needs at runtime must be a committed file.
(Invariant #1 in `ARCHITECTURE.md`; DECISIONS #2, #14, #18.)

We build on **`gididaf/pokemon-yellow-typescript`** (copied into `game/`) because
that author already did so much of the work: battle, menus, overworld, audio,
save/load, Pikachu follower and the initial playable world. We maintain that copy, expand the world and port
behavior from the disassembly wherever fidelity requires it; A5c replaced its battle engine with ASM-backed ports.

**Sprites are vanilla Yellow**, extracted from the ROM to
`/gfx/sprites/front/<dex>.png`. That already works and it is what the game uses
for the entire build. `pkmn-sprites/` is not needed for any of it.

**Scale.** Deliberately ambitious — realistically **one to two years and on the
order of 700–800 sessions.** The 36 milestones in `PLAN.md` are not sessions;
each subdivides many times over. Nobody expects a Yellow port in two
weeks, and no session should feel behind for finishing one small verified thing.

## The randomizer is a year-two idea

Eventually we want one deviation from vanilla: battle sprites rolled per
encounter from six art sets (Gen 1 red-blue/red-green/yellow, Gen 2
gold/silver/crystal, first 151 only) — see a Rattata, get one of its six looks.

**It is Phase X1: dead last**, after the game is beatable (I2) and audited (J2).
Do not start it, do not design engine work around it, do not let it justify any
change to how sprites load today. The research is banked in DECISIONS #21–#23 and
`ARCHITECTURE.md` so the eventual session is cheap; until then it is a footnote.

During development the ROM (`pokeyellow.gbc`, from the user's own cartridge) is
used to extract game data via `npm run setup pokeyellow.gbc`. The extracted JSON +
PNG output is committed to the repo so the final product needs no ROM at all.

**Current priority:** **I2** (the Elite Four, the Champion, the Hall of Fame and the credits), the last milestone of the main story, planned in note 456 (approved, DECISIONS #239); checkpoints 01 and 02 are closed (216 maps), 03 is next. **I1 (Viridian Gym to Victory Road) is complete** (note 442, DECISIONS #238); 210 maps. **Phase H is complete:** H2 (Cinnabar; note 428, DECISIONS #231); 203 maps. **H1 (Routes 19–20, the Summer Beach House, the Seafoam Islands) is complete** (note 414, DECISIONS #228); 191 maps. **Phase G is complete:** G2 (Copycat's House, the Fighting Dojo, Sabrina's Gym; note 409, DECISIONS #225); 183 maps. **G1 (Saffron City + Silph Co) is complete** (note 398, DECISIONS #223); 179 maps. **Phase F is complete:** F2 (the Safari Zone + HMs; note 381, DECISIONS #221) and F1 (Routes to Fuchsia + Koga; note 368, DECISIONS #218); 162 maps. **Phase E is complete:** E2 (fishing, evolution, the Daycare, field PP UP; note 355, DECISIONS #216) and E1 (key items + Snorlax; note 346, DECISIONS #214). **Phase D is complete:** D5 (the Tower endgame; note 337, DECISIONS #212), D4 (the Rocket Hideout; note 318, DECISIONS #210), D3 (Routes 7–8 and Celadon; note 305, DECISIONS #208), D2 (Lavender's buildings and the Pokémon Tower; note 296, DECISIONS #205), D1 (Routes 9–10 and Rock Tunnel; note 287, DECISIONS #203), C3 (Cut + Lt. Surge), C2 (the S.S. Anne), C1 (Vermilion), B2 (Cerulean), B1 (Mt. Moon), the attack move animations, A2–A4, the battle-mechanics audit and Phases R and V are complete. The remaining opening timing work is parked until after the main game (DECISIONS #171/#174). The live queue is in `STATUS.md`.
**Deferred:** sprite randomizer (X1), Netlify (X2). **Dead last:** deploy.

Live status: `STATUS.md`. Roadmap: `PLAN.md`.

## State as of 2026-12-31 — I1 complete (31/36 milestones)

- **I1 (Viridian Gym to Victory Road) is done** (note 442, #232–#238): Viridian Gym with its spinning arrows, Giovanni, the EARTHBADGE and TM27; both of the rival's battles on Route 22; Route 22 Gate and Route 23 with eight badge checks; Victory Road's three floors with boulders that open doors, the hole the boulder and the player fall through, eleven trainers, and MOLTRES; Indigo Plateau outdoors, with the lobby's doors shut until I2. Three faults in older shared code were repaired on the way: the facing after falls, blackouts, CONTINUE and the warp moves, and an extra turn after every menu. 210 runtime-wired maps. Closing walkthrough passed 2026-12-31.
- **H2 (Cinnabar) is done** (note 428, #229–#231): Cinnabar Island joined to Routes 20 and 21, with its Pokécenter and Mart; the Lab with three in-game trades, TM35 and the fossils brought back to life; Pokémon Mansion's four floors, one switch for thirteen doors, the diaries, the SECRET KEY and the falls through 3F's holes, with the cartridge's odd wake-up after a battle lost on one; Blaine's Gym with six quiz machines, the VOLCANOBADGE and TM38. 203 runtime-wired maps. Closing walkthrough passed 2026-12-30.
- **H1 (the sea routes and the Seafoam Islands) is done** (note 414, #226–#228): Routes 19 and 20 with twenty trainers, the Summer Beach House, the five Seafoam floors with eight boulders that drop from floor to floor, the player's own fall, Route 20's reset, the current that carries the player, and ARTICUNO. The falls and the standing Pokémon are shared modules for later maps. 191 runtime-wired maps. Closing walkthrough passed 2026-12-29.
- **G2 (Copycat's House, the Fighting Dojo, Sabrina's Gym) is done** (note 409, #224, #225): TM31 for a POKé DOLL and the hidden NUGGET; the Karate Master, four Blackbelts and the choice of HITMONLEE or HITMONCHAN; Sabrina's Gym with its 30 pads, seven trainers, the MARSHBADGE with the cartridge's odd badge sound, and TM46. 183 runtime-wired maps. Closing walkthrough passed 2026-12-28.
- **G1 (Saffron City + Silph Co) is done** (note 398, #222, #223): Saffron City with its Pokécenter, Mart, Pidgey House and Mr. Psychic's House (TM29); Silph Co's eleven floors and elevator, the CARD KEY's twenty doors, the warp pads with their own animation, 29 trainers, TM36, the 9F nurse, the rival, LAPRAS, Jessie & James, Giovanni, the MASTER BALL, and Team Rocket leaving Silph Co and Saffron. Also fixed for every map: black fades stay black, CONTINUE on a door mat, and people showing as a scene's first text opens. 179 runtime-wired maps. Closing walkthrough passed 2026-12-28.
- **F2 (the Safari Zone + HMs) is done** (note 381, #219–#221): the Safari game with its steps, balls, BAIT and ROCK; the gate, four areas, four rest houses and the Secret House with HM03; the Warden's House with the GOLD TEETH and HM04; Route 16's Fly House with HM02; field STRENGTH with boulder pushing, SURF with water movement, encounters and the surfing Pikachu, FLY with its town map and town-visited flags, and field SOFTBOILED with TM41. 162 runtime-wired maps. Closing walkthrough passed 2026-12-26.
- **F1 (Routes to Fuchsia + Koga) is done** (note 368, #217, #218): Routes 11, 13–15, 17 (Cycling Road, with the forced bicycle) and 18, the gates of Routes 11, 15 and 18, Fuchsia City with its Mart, Pokécenter, Bill's Grandpa's House, Meeting Room and Good Rod House, GURIO and SPIKE, the ITEMFINDER and EXP.ALL aides, the GOOD ROD, and Koga's Gym with the Soul Badge and TM06. 150 runtime-wired maps. Closing walkthrough passed 2026-12-24.
- **E2 (fishing, evolution, the Daycare, field PP UP) is done** (note 355, #215, #216): the OLD, GOOD and SUPER RODs' USE with `FishingAnim` and the Super Rod tables; one ported evolution screen for battle, stones, Rare Candy and in-game trades (upstream's stand-in deleted); the Route 5 Daycare with its gentleman, step EXP and the starter Pikachu's cases; field PP UP. Item uses that reload the map view now clear the menus. 131 runtime-wired maps. Closing walkthrough passed 2026-12-23.
- **E1 (key items + Snorlax) is done** (note 346, #213, #214): Routes 16 and 12 with both sleeping Snorlax woken by the POKé FLUTE (win, run, catch and the loss quirk); Route 16's gate with CUT, the bicycle guard and the shared upstairs binoculars; Route 12's gate with TM39, Lavender's south edge, and the Super Rod house; the warp carpet check now follows `ExtraWarpCheck` for every OVERWORLD map; cut trees regrow after battles, as on the cartridge. 130 runtime-wired maps. Closing walkthrough passed 2026-12-22.


- **D5 (the Tower endgame) is done** (note 337, #211, #212): the SILPH SCOPE unveils Tower 6F's ghost Marowak; Tower 7F with its wild Pokémon, Jessie & James and Mr. Fuji's rescue; Mr. Fuji's house and the POKé FLUTE, its field use with the extracted tune, and Pewter's sleeping Pikachu woken by it; 124 runtime-wired maps. Route 12/16's Snorlax branches are written but unreachable (E1). Closing walkthrough passed 2026-12-21.

- **D4 (the Rocket Hideout) is done** (note 318, #209, #210): the Game Corner with coins, the clerk, the coin gifts, the hidden coins and the slot machines; the Prize Room; the Rocket guard, the poster and the hidden stairs; Hideout B1F–B4F with the spinners, the LIFT KEY, the elevator, Jessie & James and Giovanni with the SILPH SCOPE; 123 runtime-wired maps. Closing walkthrough passed 2026-12-20, after two fixes (the Prize Room's silent NPCs, Hyper Beam's sound running about 6 s long). The Scope's Tower 6F crash is D5's.

- **D3 (Routes 7–8 and Celadon) is done** (note 305, #206–#208): Routes 7–8 with their gates and the Underground Path, Celadon City and its Pokémon Center, Diner, Chief's house and Hotel, Route 16's strip as scenery, the Mansion and Eevee, the Dept Store with its vending machines, the thirsty girl and the elevator, and Erika's Gym with the Rainbow Badge and TM21; 114 runtime-wired maps. Closing walkthrough passed 2026-12-17, after three fixes (the sweep after the elevator, the battle-bag swap, SFX duty patterns).

- **D2 (Lavender's buildings, Pokémon Tower 1F–6F) is done** (note 296, #204, #205): Lavender's five buildings with the Name Rater, the Tower's rival, Channelers and ghost battles, the purified zone and the ghost Marowak; 89 runtime-wired maps. Closing walkthrough passed 2026-12-15.

- **D1 (Routes 9–10 + Rock Tunnel) is done** (note 287, #202, #203): Routes 9–10, the Rock Tunnel Pokémon Center, both tunnel floors with their darkness and FLASH, Lavender outdoors, the town map's real positions, and the warp's fade to black for every door; 78 runtime-wired maps. Closing walkthrough passed 2026-12-14.
  Lavender's music was fixed and user-verified 2026-12-14.

- **C3 (Cut + Lt. Surge) is done** (note 268, #200, #201): the field-move menu, Cut, Dig/Teleport/Flash, Vermilion Gym with its trash cans and door, Lt. Surge's Thunder Badge and TM24; 72 runtime-wired maps. Closing walkthrough passed 2026-12-13.

- **C2 (the S.S. Anne) is done** (note 251, #197, #199): the Dock, every deck and cabin, the rival on 2F, the
  Captain and HM01, and the ship's departure; 71 runtime-wired maps. Closing walkthrough passed 2026-12-10.

- **C1 (Vermilion) is done** (note 231, #194): Routes 5–6 with their Saffron gates, the Underground Path, Vermilion
  City with its Pokécenter, Mart, three houses and the Fan Club (Bike Voucher), the RICKY trade, Officer Jenny's
  Squirtle, the Old Rod, and the Bicycle; 60 runtime-wired maps. Closing walkthrough passed 2026-12-08.

- **B2 (Cerulean) is done** (note 182, #187): 46 runtime-wired maps; Misty's Cascade Badge, Nugget Bridge, Bill's event
  and the S.S. Ticket; closing walkthrough passed 2026-12-05.

- **B1 (Mt. Moon) is done** (note 151, #182): Route 4, the Mt. Moon Pokécenter, all three floors, the fossil choice,
  Jessie & James, ROM item prices/key flags and the B1 items' field uses; closing walkthrough passed 2026-12-02.
- **R1, V1, A6, A1, A2, A3, A4, V2, A5, V3, V4 and V5 are done (12/36 milestones); Phase V is complete** (DECISIONS #139, note
  109 §10). The game runs with no ROM from 35 runtime-wired maps (Route 4 and the Mt. Moon Pokécenter since B1 checkpoint-01, Mt. Moon 1F/B1F since checkpoint-03, Mt. Moon B2F since checkpoint-04), Pallet Town through Pewter, Route 3 and Diglett's
  Cave, with Brock's badge and TM34 and the ASM-ported battle engine.
- **No ROM at runtime.** 295 committed JSON files and their static mirror, 545 PNGs and 8 tilemaps (1,143 generated
  files total). Vanilla art, local play, no remote and no push. The intro movie's JSON, PNGs and tilemaps are extracted and unused until checkpoints 11–14.
- **V5, the recovered fixes, all reviewed and, where a player sees or hears the change, user-verified:**
  V5a the type chart's Psychic rows pinned (note 91); V5b the battle return (note 92); V5c the map-object audit
  (note 93); V5d the land tile pairs (note 94); V5e species names and nicknames (note 95); V5f the CGB
  palette-command hold in every menu host (notes 96–100); the battle chooser's prompt (note 102); V5g the SFX
  catch-up: the bank-aware `SFX_FILES` lookup with Audio 3's copies and the battle's text sounds (notes 101,
  103, 104), the field's priority and two SFX at once (note 105), and the call sites: the door sound by tile, the
  ledge hop, the Town Map's tinks, the field's text sounds (notes 106–109).
- **Pokémon cries are live** in battle, Oak's speech, named field scenes, status,
  Pokédex and Bill's PC; the five-checkpoint slice closed 2026-11-23 (note 140).
  The battle-mechanics audit closed through checkpoint-11: damage/hit/Counter
  (`17651c7`), turn/status/residual (`08b014d`), effect dispatch/status handlers
  (`3a2d4ae`), stat effects (`e39878f`), turn effects (`2734993`), HP/copy
  effects (`8f8461a`), stat arithmetic/names/loaders (`238272a`), and trainer AI
  (`2be1c48`), and items/catch plus faint/EXP/end (`36b2efe`, `5baa462`). See
  `notes/141-battle-mechanics-audit-plan.md`. Checkpoint-10a (`1d27f50`) adds
  battle VBlank `Random`; checkpoint-10b re-recorded its RNG ledger, reconciled
  the full failure census, and passed independent review. Checkpoint-11 closed
  the bounded audit after a move census and glitch triage; unreachable glitch
  paths remain at J2. Attack
  move animations (#94) and the evolution screen port (note 57)
  are separate work.
- **A2–A3:** TM/HM teaching and gifts, walking poison, Repel, Escape Rope and
  whiteout are complete and player-verified (notes 142–143).
- **A4:** checkpoints 01–04 and 05a–d added trade dialogue, ten ROM rows, the
  cartridge player ID, transaction, party-choice host, movie assets, trade-ball
  effects, 16-function movie and return/evolution seam. Route 2's live integration
  is reviewed and player-verified. Checkpoint-06 audited all ten rows, three
  dialogue sets and seven ROM callers; the six later NPCs are registered with
  their maps (C1, F1, H2), enforced by a tripwire test. **A4 is complete.**
- **B2 (complete, note 182):** checkpoints 01–07c bring the runtime to 46 maps, Bill's whole event and his PC's Eevee list (Cerulean City, its Pokécenter,
  Mart, Trashed House, Badge House, Bike Shop, Melanie's house and Gym, Routes 24–25 and Bill's house), 295 committed JSON files.
- **Tests:** last full green ROM **12,081/12,081**, no-ROM **11,284 pass / 797 skip**, 559 files
  (2026-12-31, I1 closed; the live count is in `STATUS.md`). Typecheck and build pass.
- **Opening:** 07b/08b reviews and notes 134–137 are closed. The development preview exercises the reusable
  foreground program with an original geometric cutscene. The game still reaches the title after the shooting star.
  The original 2c3 timing, live unit 3 integration, combined unit 4 audit, and O-59 remain open.
  `STATUS.md` holds the next task and the verified build hash.

## Goals

1. Run the dev server (`npx vite --host 127.0.0.1 --port 5173 --strictPort`), click, play — no ROM, no emulator, no upload screen. ✅ (R1b)
2. All game data committed to the repo — no ROM in the final product. ✅ (R1c)
3. Preserve the authoritative extractor data contract (same JSON shapes) while porting game behavior faithfully. ✅
4. Full test suite green against generated data. ✅ (live counts in `STATUS.md`)
5. Get back to the lost 30-map state (Phase V), then expand to **all of Kanto,
   1:1 with vanilla Yellow** (B–I phases, then J).
6. Any agent can pick this up mid-stream and make progress in one sitting.
7. *(Someday, after all of the above: the sprite randomizer — X1, dead last.)*

## Non-goals

- Distribution/publishing — personal hobby project only. Local play on `127.0.0.1`.
- **Any change to the game itself.** No rebalancing, no "improvements", no new
  content, no quality-of-life additions. Gen 1 bugs are reproduced deliberately.
  If it isn't in the original, it doesn't go in — the *only* exception is the
  sprite randomizer (DECISIONS #21).
- Full Kanto in one session — expand in story-order slices.
- Pushing the repo anywhere — it is local-only (DECISIONS #24).
- Gen 2 *content* — Johto dex, Unown, Gen 2 mechanics. (Gen 2 *art* is in the
  randomizer pool, skins for the 151 only — DECISIONS #23.)
- Shinies; Crystal animated GIFs (open question O-2).
- Deploy/hosting until the user says the product is fully working.

## Core user flow

Today (vanilla upstream's content, running ROM-free since R1b):

1. Open **`http://127.0.0.1:5173/`** (prefer this host for saves) → "Click to
   start" (unlocks browser audio) → title screen. No ROM prompt.
2. NEW GAME or CONTINUE. NEW GAME asks upstream's (non-vanilla) "Skip intro?" —
   yes starts in Red's room as YELLOW/BLUE, no plays the Oak intro + naming.
3. Pallet → Oak's Lab (Pikachu) → Route 1 → Viridian (Pokécenter, Mart parcel
   quest, school, nickname house) → back to Oak → Pokédex. Route 22 is walkable.
4. North of Viridian: the old man's catch demo (Yellow's, since V1e), then Route 2 →
   Viridian Forest → its north gate → Pewter City (V2a): Pokécenter, Mart, two houses.
   The guides and Jigglypuff's sleeping-Pikachu scene work (V2b/V2c). The Museum and Gym
   doors open since V3 checkpoint-01; Route 3 is V3 checkpoint-04 (DECISIONS #106).

After Phase V: … → Route 2 / Forest → Pewter (Brock → BADGE_1, Museum) →
Diglett's Cave → Route 3, the point the lost copy had reached.

## Success criteria

1. `npm run typecheck` + full `npm test` green. ✅ (live counts in `STATUS.md`)
2. Fresh browser: play without a ROM upload. ✅ (R1b, user-verified)
3. Save/load works on the same origin (`127.0.0.1`). ✅ (save → reload → CONTINUE
   re-tested in R1c from a fresh clone)
4. Game works from committed files with no setup step. ✅ (R1c = Phase R gate)
5. Keep expanding maps until the vanilla path feels complete. 🔨 (V, then B–I)
6. **The end state:** start a new game, play Pallet Town → Elite Four → credits
   → postgame, and have it match the original throughout, vanilla sprites and
   all. 🔨 (I2 gate, then J2 audit). Everything after that is optional.

## Background (historical)

Originally planned as ASM-from-pret generators (no dump). The user later dumped
their own Yellow cartridge (DECISIONS #14) and that became the build-time source.
On 2026-08-04 the user decided to commit all extracted data so the final product
is ROM-free (DECISIONS #18). The ROM is still used during development for
extraction. On 2026-09-22 the modified code from those sessions turned out to be
lost; the project restarted from vanilla upstream with the knowledge intact
(DECISIONS #26).

# PLAN — 36 milestones to a complete ROM-free Pokemon Yellow

Status legend: ✅ done · 🔨 in progress · ⬜ pending

**Live status is not here.** This file is the map. What is actually done, in
progress, and next lives in `STATUS.md` — read that first.

**Opening handoff, 2026-11-21:** 07b, 08b, 12b2c2-2c2, and notes 134–137 are reviewed. Note 137 delivered the
development preview and its Start/Replay pacing fix. The next small follow-up is the permanent pacing regression
in `STATUS.md`. The original 2c3 foreground timing, unit 3 live integration, and unit 4 combined audit remain open.
Audit preparation is in `notes/136-unit4-audit-prep/`. Broader O-59 audio and clip work remains before checkpoint 15.

## ⚠ These are milestones, not sessions (2026-09-05)

The user's stated expectation is **one to two years, on the order of 700–800
sessions** (DECISIONS #21), all of it on vanilla Yellow sprites. Read the 36
below as the _shape_ of the work (the ordered list of gates that make a 1:1
Yellow), not as 36 sittings.

A slice like **D4 (Rocket Hideout)** is a whole area: four floors, spinner tiles,
a Lift Key, an elevator, a Giovanni fight. That is many sessions. **Split freely**
with letter suffixes (`D4a`, `D4b`, `D4c`…), log each split in `STATUS.md`, and
don't treat a milestone as failed because it took ten sittings — that is the
expected rate. What matters is that every session ends with something verifiable,
**committed locally**, and logged.

So: a **session** is one focused sitting, atomic — claim one unit of work, finish
it, commit it, log it, stop. A **slice/milestone** below is a gate you may need
many sessions to reach.

**History of this plan:** 90 slices (2026-08-02) → 28 (2026-08-04, R1–X2) → 33
(2026-09-22): the July–August code was lost, so **Phase V** (5 slices) was added
to rebuild it, and R1 was split into R1a–c (DECISIONS #26). The docs said "29"
and then "34"; both were one too many (R1 + 27 rows A1–X2 = 28), corrected
2026-09-22. Count R1 once — its three slices are one milestone. The same day the
V1 plan added **A4 in-game trades**, which makes **34** (DECISIONS #29). The V1c
plan added **A5 battle presentation** on 2026-09-23: **35** (DECISIONS #31). The A1 plan
added **A6 overworld pace** on 2026-09-27: **36** (DECISIONS #35).

---

## Starting point (2026-09-22)

`game/` is **vanilla** `gididaf/pokemon-yellow-typescript` @ `05faa114`:
12 maps (Pallet, Reds/Blues houses, Oak's Lab, Route 1, Route 22, Viridian City

- 4 buildings), typecheck clean, **375/375** tests, and a **ROM upload gate** —
  the browser still extracts everything from the ROM at runtime. Full audit in
  `STATUS.md` → _What the game has today_. Baseline commit `9bf2d7d`.

The earlier work that reached 30 maps is gone; it is listed, with where each
piece gets rebuilt, in `HISTORY.md` → _Prior work — code lost_.

---

## Phase map

| Phase    | Slices   | Theme                                      | Gate                                                                                                              |
| -------- | -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **R** ✅ | R1 (a–c) | Commit extracted data — permanent ROM-free | a fresh clone plays with no ROM and no setup — **passed 2026-09-22**                                              |
| **V**    | V1–V5    | Rebuild the lost work                      | 30 maps, Brock beatable, Psychic fix + SFX back                                                                   |
| **A**    | A1–A6    | Core systems the upstream engine lacks     | item balls, trainer sight, TMs, field effects, in-game trades, battle transitions, the overworld at Game Boy pace |
| **B**    | B1–B2    | Mt. Moon → Cerulean                        | Misty beaten, S.S. Ticket obtained                                                                                |
| **C**    | C1–C3    | Vermilion                                  | have Cut, Lt. Surge beaten                                                                                        |
| **D**    | D1–D5    | Lavender + Celadon                         | have Silph Scope, Erika beaten, Poke Flute                                                                        |
| **E**    | E1–E2    | Systems catch-up                           | PC/fishing/evolution/Snorlax work                                                                                 |
| **F**    | F1–F2    | Fuchsia + Safari Zone                      | Koga beaten, have Surf/Strength/Fly                                                                               |
| **G**    | G1–G2    | Saffron                                    | Silph Co cleared, Sabrina beaten                                                                                  |
| **H**    | H1–H2    | Sea routes + Cinnabar                      | Articuno, Blaine beaten, 7 badges                                                                                 |
| **I**    | I1–I2    | Victory Road + Champion                    | credits roll — game beatable                                                                                      |
| **J**    | J1–J2    | Postgame + polish                          | Mewtwo, Zapdos, full audit                                                                                        |
| **X**    | X1–X2    | Extras: randomizer + deploy                | DEAD LAST — optional, may never happen                                                                            |

**Critical path:** R makes the game ROM-free. V gets back to where the lost work
was. A adds the core systems every later area needs. B–I follow the story in
order. J is postgame. **The game is done at J2** — on vanilla ROM sprites. X is
optional year-two extras that may never happen.

---

## Phase R — Commit Extracted Data (1 milestone, 3 slices)

Goal: make the game permanently ROM-free. The ROM (`game/pokeyellow.gbc`) is used
during development to extract; the output is committed so the product needs no
ROM at all. Upstream extracts **in the browser** from an uploaded ROM, and its
`npm run setup` wrote JSON only — no PNG existed on disk. That is why R1 is three
slices. **✅ Phase R done 2026-09-22** — setup writes `static/`, the browser loads
only those files (ROM gate deleted), the data is committed, and a fresh clone
with no ROM installs, tests, builds and plays (incl. save → CONTINUE). Also: the
game keeps running in background tabs (DECISIONS #27). 381 tests.

| ID     | Slice                                                                                                                                                                                                                                                  | Verify                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1a ✅ | **Export graphics** (extraction side only) — `npm run setup` also writes `static/`: call the browser's own `extractRom()` from Node, write every `ImageData` as a lossless PNG at its exact URL key, `.tilemap` binaries verbatim, mirror `data/` JSON | test: every PNG decodes pixel-identical to its `ImageData`; setup twice → byte-identical; typecheck + 375                                                 |
| R1b ✅ | **Browser runs from files** (engine side only) — `vite.config.ts` `publicDir: 'static'`, `base: '/'`; delete the ROM gate in `main.ts` `init()`; tab title PKMN. `src/rom/` stays                                                                      | `127.0.0.1:5173`: title → Oak intro → Pallet → Pikachu → Route 1 battle → Viridian → heal → save → reload → CONTINUE, zero failed requests, no ROM prompt |
| R1c ✅ | **Commit the data** — un-ignore `data/` + `static/` in `game/.gitignore`; root `.gitattributes` (`*.png binary`, `*.tilemap binary`, `*.sh text eol=lf`); commit                                                                                       | `git clone` the local repo to scratch → `npm install` → `npm test` (no `ROM_PATH`) → `npx vite` plays. **Phase R gate**                                   |

### R-phase notes

- `src/rom/` stays as the extraction system and schema authority (Hard rule #6,
  DECISIONS #4). Since R1b the browser no longer imports its runtime files
  (`upload_ui.ts`, `rom_cache.ts`, `data_provider.ts`).
- `data/` stays the vitest source; `static/` is the Vite `publicDir` (DECISIONS #16).
- The ROM itself stays ignored (`*.gbc`, `*.gb`).

---

## Phase V — Rebuild the lost work (5 slices)

Goal: get back to where the lost July–August code was (30 maps, Brock, SFX,
Psychic fix), on the committed-data pipeline from Phase R. Comes **before** A
because A's verify steps need Route 2, the Forest and Brock. The exception is A1,
which runs right after V1 (DECISIONS #29). Each slice is likely several sessions —
split freely.

| ID    | Slice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Verify                                                                                                                                  |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| V1 ✅ | **Route 2 + Viridian Forest** — Route2, Route2Gate, Route2TradeHouse, DiglettsCaveRoute2, ViridianForest, ViridianForestSouthGate/NorthGate; Viridian north connection; replace the upstream demo gate (Viridian old man, "as far as the demo goes") with the real ASM behavior; Forest trainers battle when talked to; music + debug warps. **Five slices (DECISIONS #29, detail in `notes/02-v1-plan.md`):** V1a ✅ (2026-09-22) extract the maps + trainer data → V1b ✅ (2026-09-22) make them playable (music, palettes, warps, Pikachu spawn states, facing kept through warps; Oak's Aide moved to A2) → V1c ✅ (2026-09-23) trainer battles per `home/trainers.asm` (text, meet music, the win sequence, beaten only on a win, after-battle text, the Oak's Lab loss; DECISIONS #31) → V1d ✅ (2026-09-24) the catch demo shared by the old man and Oak's Pikachu catch (the ASM's simulated menu, both outcomes; DECISIONS #32) → V1e ✅ (2026-09-25) the real old men per `scripts/ViridianCity.asm`, both demo gates removed, the city's script state saved (DECISIONS #34); user-verified                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | walk Viridian → Route 2 → Forest → north gate; battle a Bug Catcher                                                                     |
| V2 ✅ | **Pewter City** (after the Pokécenter healing-machine slice, DECISIONS #50, done 2026-10-16, note 59; moved up before A5c–A5f, #55; extract the `script_mart` inventories; planned in `notes/60-v2-plan.md` as V2a → V2b → V2c, DECISIONS #64; **V2a, V2b (note 61, #65) and V2c (note 62, #66) ✅ user-verified 2026-10-17 — **V2 done\*\*) — PewterCity, PewterPokecenter, PewterMart, PewterNidoranHouse, PewterSpeechHouse; Route 2 ↔ Pewter connection; city scripts per ASM                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | enter Pewter from the Forest; heal; shop; talk to every NPC                                                                             |
| V3 ✅ | **Pewter Gym + Museum** — PewterGym (Jr. Trainer, Brock; BADGE_1 on win, gym-leader music), Museum1F/2F (admission, Old Amber per ASM)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | beat Brock → BADGE_1 on the trainer card; ATK boost applies in the next battle                                                          |
| V4 ✅ | **Diglett's Cave + the rest of Route 3** — DiglettsCave, DiglettsCaveRoute11 (entrance building; Route 11 outdoors is F1), the hop-midpoint `RunMapScript` and trainer interruption. Route3, its trainers and Pewter's east exit landed in V3 (#106). Checkpoints 01–04 reviewed; Route 3 and cave play-tests passed, **V4 closed 2026-11-10** (note89 §21)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | walk the cave end to end — user-verified                                                                                                |
| V5 ✅ | **Recovered fixes** — seven sub-slices, in order (DECISIONS #110, `notes/90-v5-plan.md`): **complete 2026-11-15 (DECISIONS #139, note 109 §10): V5a–V5g all reviewed and, where a player sees or hears the change, user-verified; Phase V done**V5g1 ✅**; V5g2 user-verified (note 105 §11): **V5g2 ✅**; V5g3 split in four, checkpoint-01 (the door sound) user-verified (note 106 §11); checkpoint-02 (`SFX_LEDGE`'s data) reviewed and closed (note 107 §9, #136); checkpoint-03 (the ledge hop, the Town Map) user-verified (note 108 §11); checkpoint-04 (the field's text sounds), the last, reviewed (note 109 §9, #138); V5 close-out is next; V5 close-out follows review** (V5d: note 94, #121: the land tile-pair table; the two "!" bubbles were already done in A5b5b). **V5a** type-chart closure (the PSYCHIC bug left with the old engine, so this is pins through the real loaders plus doc corrections; #10's post-processing is withdrawn, #111) → **V5b** the battle return (10 frames, `EnterMap` with input ignored, the blocking 24-frame fade before the first map script) → **V5c** the map-object audit (sprite slots in ROM object order, OAK2 and walking Daisy, A6c's metadata findings, the hidden-event facing filter, Red's first facing, three dead text keys) → **V5d** overworld leftovers (FOREST land tile pairs; Pallet's and the Lab's "!" on `EmotionBubble`) → **V5e** species display names with a save migration (#86) → **V5f** the CGB palette-command hold on the frame-exact menu ports (#73) → **V5g** the SFX catch-up (g1 bank-aware data and lookup, g2 concurrent SFX and priority, g3 call sites per ASM). Moved out (#112): the `DisableLCD` audit (warp-timing slice), the party list on tiles (J2), the tileset trim (deferred). ~~O-5 sim FPS~~ done 2026-09-25 (#33) | each sub-slice's own gate; Bug move vs Psychic mon is super effective through the real loaders; each wired SFX plays at its ASM trigger |

---

## Phase A — Core systems (6 slices)

**A5 is complete:** A5e closed 2026-11-06 (note 85); A5f closed 2026-11-07 (note 87 §27). Attack move animations remain a separate later slice (#94). The rows below are milestones.

Re-scoped 2026-09-22 against what upstream **already has**: whiteout
(`handleBlackoutWarp`), badge stat boosts, hidden-item pickup, the trainer
line-of-sight engine and `trainer_approach` state all work (A1c replaced the last two with the ASM's). What's missing:

**A5 order approved 2026-10-06** (DECISIONS #44, `notes/21-a5-plan.md`):
A5a printer/map texts → A5b script/menu texts → A5c battle text → A5d transitions →
A5e intros/pic positions → A5f wild catch. **A5a done: Claude-reviewed and
user-verified.** A5b's detailed proposal is `notes/23-a5b-plan.md`: seven ordered
increments, approved as DECISIONS #45 (Claude implements, Sol reviews). Species display names move to V5.
**A5b1–A5b5 done** (A5b5c user-verified 2026-10-12); since A5b4 Sol implements and Claude reviews. A5b6
(school notebook, Town Map, Oak's speech) is done (`notes/38-a5b6-review.md`, passed; user-approved 2026-10-14).
A5b7 is approved as seven slices A5b7a–g (`notes/39-a5b7-plan.md`, DECISIONS #52); A5b7a is done (`notes/40-a5b7a-review.md`, user-verified 2026-10-14); A5b7b (the Mart) is done (`notes/42-a5b7b-review.md`, user-verified 2026-10-14); A5b7c (the bag, toss, field medicine) is done (`notes/44-a5b7c1-review.md`, `notes/46-a5b7c2-review.md`, user-verified 2026-10-15); A5b7d (the item and Pokécenter PCs) is done (`notes/47-a5b7d-plan.md`, `notes/48-a5b7d-review.md`, user-verified 2026-10-15; 1436/1436 tests); A5b7e (Bill's PC) is done (`notes/49-a5b7e-plan.md`, `notes/51-a5b7e-review.md`, user-verified 2026-10-15; 1499/1499 tests); A5b7f (START and SAVE) is done (`notes/52-a5b7f-plan.md`, `notes/53-a5b7f-review.md`, user-verified 2026-10-15; 1563/1563 tests); A5b7g is done (`notes/54-a5b7g-plan.md`, reviews `55`/`56`, user-verified 2026-10-16; 1604/1604 tests). **A5b is complete.** Two Phase A slices outside the milestones followed it, before V2: the StatusScreen port
(note 58, DECISIONS #62) and the Pokécenter healing machine (note 59, DECISIONS #50/#63), both user-verified 2026-10-16.
Each later slice gets a detailed plan before implementation; the milestone remains open.

| ID    | Slice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Verify                                                                                                                                                                                                                             |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 ✅ | **Item balls + trainer sight data** — **runs right after V1 and A6, before V2** (DECISIONS #29, #35). **Three slices** (`notes/07-a1-plan.md`): A1a ✅ (2026-10-06, user-verified) music-mode SFX and the two item jingles, with the shared interpreter's ASM rules (`notes/16-a1a-plan.md`, DECISIONS #40) → A1b ✅ (2026-10-06, user-verified; `notes/18-a1b-plan.md`, review `19-a1b-review.md`, DECISIONS #41): item balls + hidden-item pickup, Route 1's sample, 99-per-slot bag rule, saved `hiddenObjects` → A1c ✅ (2026-10-06, implemented by Claude, user-verified; `notes/20-a1c-plan.md`, DECISIONS #43): trainer sight as the Forest's map script, on A6's loop (the $fc quirk, sprite pop-in), the meet music at spotting, EmotionBubble, the `MoveSprite` walk-up; the hop-midpoint `RunMapScript` moved to V4. Visible item balls become collectible and stay gone once taken (V1a already emits each ball's `item`). Populate each trainer's `sightRange` from the trainer header V1a already parses, and check the existing sight engine against `engine/overworld/trainer_sight.asm`. Since V1c the sight path already shows the before-battle text and counts the trainer as beaten only after a win; A1 adds the meet music **at spotting** (`TrainerEngage` → `EngageMapTrainer`) and the "!" bubble (`notes/04-v1c-plan.md` §1.4) | pick up an item ball in Viridian Forest; step into a Bug Catcher's line of sight → approach + battle                                                                                                                               |
| A2 ✅ | **Gym rewards + TM/HM teaching** — TM/HM items in the bag (machine names via `GetMachineName`, the `TechnicalMachines` table, HMs untossable); TM gifts after gym wins (Brock → TM34); teach TMs/HMs from the bag with ASM compatibility checks; USEDTMHM Pikachu happiness. **Plus Oak's Aide** in Route2Gate (HM05 for 10 owned, `OaksAideScript` — reusable for the later aides; moved here from V1b, DECISIONS #30)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | beat Brock → receive TM34; teach it to a compatible mon; incompatible refused; Oak's Aide gives HM05 with 10 owned and refuses with fewer                                                                                          |
| A3 ✅ | **Field effects** — overworld poison damage per `engine/events/poison.asm` (+ PSNFNT happiness), Repel step counter, Escape Rope; re-verify whiteout                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | poisoned mon loses HP while walking; Repel suppresses weaker encounters; Escape Rope exits the Forest/cave                                                                                                                         |
| A4 ⬜ | **In-game trades** (DECISIONS #29) — `DoInGameTradeDialogue` (`engine/events/in_game_trades.asm`, table `data/events/trades.asm`): the dialogue sets, choosing a party mon, the trade animation, and the received mon's nickname and OT. Yellow uses 7 trades: Route 2 trade house (Clefairy → Mr. Mime "MILES"), Route 11 gate 2F, Underground Path Route 5, Route 18 gate 2F, and 3 in the Cinnabar Lab. Must land before B1, the first point where the player can have a Clefairy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | trade a Clefairy in the Route 2 trade house → receive "MILES"; talking again gives the after-trade text; the wrong species is refused                                                                                              |
| A5 ✅ | **ASM battle/text presentation. Done 2026-11-07.** A5a/b/c/d complete (notes 21–72). **A5e complete 2026-11-06** (notes 75–85: the silhouette intro, the live poof, the picture cues, the closeout census). **A5f complete 2026-11-07** (note 87, #105): the ball animations live, the catch demos as real battles, the old renderer retired; each checkpoint reviewed and play-tested. Parent scope note65; attack move animations are a separate slice (#94)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source-derived intro/palettes/head OAM, text/menu flow, send-outs and catching composed in real wild/trainer battles; explicit timing/ledger audits; user play-test for each visible slice. Do not implement from this roadmap row |
| A6 ✅ | **Overworld pace per the ASM** (DECISIONS #35) — **runs first in Phase A, before A1a.** The ASM's overworld loop takes two frames per pass (`home/overworld.asm` `OverworldLoop`): the player moves 2 px per pass (16 frames per step), NPCs 1 px per `UpdateSprites` after a start pass (34 frames per step). Upstream moves both 2 px per tick, so since DECISIONS #33 the player and Pikachu walk at 2× and NPCs at 4×. **Five slices** (DECISIONS #36, #37, #38, `notes/08-a6-plan.md`): A6a ✅ (2026-10-01, user-verified) the pace on 2-frame passes (player, Pikachu, the three NPC walking modes, walk animations, the ledge jump table, every cutscene walk) → A6b ✅ (2026-10-01, user-verified) the order inside a pass, sprite pop-in, NPC facing after a talk, the turn encounter roll and the 3-step cooldown → A6c ✅ (2026-10-04, user-verified) NPC wandering and turning, Pikachu's idle behavior → A6d ✅ (2026-10-04, user-verified) the ledge-hop shadow, landing pass and native follow buffer → A6e ✅ (2026-10-05, user-verified) scripted Pikachu movement (`ApplyPikachuMovementData`, `notes/14-a6e-plan.md`, DECISIONS #39). Text, battles, audio and script waits keep counting real frames. Found in `notes/07-a1-plan.md` §1.6                                                                                             | walking one step takes 16 frames (≈ 3.7 steps/s), an NPC step 34; Pikachu keeps pace with the player; ledge hops, door steps and every scripted walk (Oak, the old man, the nurse's Pikachu) still line up                         |

**A4 handoff (2026-11-26):** checkpoints 01-03 are complete and reviewed. Plan checkpoint-04 from pret and `notes/144-a4-plan.md` before wiring the Route 2 dialogue and party menu. Checkpoints 05-06 remain; `context/STATUS.md` is the live queue.

## Current bridge before Phase B — battle-mechanics audit (#70)

Phase V and Pokémon cries are complete. The audit started 2026-11-24; its live
inventory, checkpoint sequence and evidence are in `notes/141-battle-mechanics-audit-plan.md`.
Checkpoints 01–05 are reviewed and committed (`17651c7`, `08b014d`, `3a2d4ae`,
`e39878f`, `2734993`). **Next is checkpoint-06, HP and copy effects.** The current plan has eleven
checkpoints, with roughly 15–25 focused sessions of effort; these are different
counts, and broad later checkpoints may split. VBlank `Random` in battle and its
ledger re-recording are checkpoint-10. Unreachable glitch paths are triaged at
checkpoint-11 with J2's existing parking preserved. After the audit, plan A2,
A3, A4 and B1 against the queue in `STATUS.md`; A4 must precede B1.

## Phase B — Mt. Moon → Cerulean (2 slices)

| ID    | Slice                                                                                                                               | Verify                                                                 |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| B1 ⬜ | **Mt. Moon** — Route 4, Mt Moon 1F/B1F/B2F; cave trainers, items, Rockets, fossil choice event                                      | enter Mt Moon; battle trainers; choose Dome or Helix Fossil; exit east |
| B2 ⬜ | **Cerulean City** — city + buildings, Misty (Cascade Badge + TM11), Route 24 Nugget Bridge, Route 25 + Bill → S.S. Ticket, BikeShop | beat Misty; cross Nugget Bridge; help Bill → S.S. Ticket               |

## Phase C — Vermilion (3 slices)

| ID    | Slice                                                                                                                                   | Verify                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| C1 ⬜ | **Travel + city** — Routes 5/6, Underground Path, Saffron gates (locked), Vermilion City + buildings, Fan Club                          | walk Cerulean → underground → Vermilion; all buildings; get Bike Voucher |
| C2 ⬜ | **S.S. Anne** — all floors + NPCs, Rival battle on 2F, Captain → HM01 Cut; ship departs                                                 | board with ticket; beat Rival; receive HM01                              |
| C3 ⬜ | **Cut + Lt. Surge** — field Cut mechanic (badge-gated), tree cutting in overworld; Vermilion Gym trash can puzzle, Thunder Badge + TM24 | teach Cut; cut tree; solve trash cans; beat Surge → badge + TM           |

## Phase D — Lavender + Celadon (5 slices)

| ID    | Slice                                                                                                                       | Verify                                                         |
| ----- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| D1 ⬜ | **Routes + Rock Tunnel** — Routes 7-10, HM Flash (cave darkness + badge-gated), Rock Tunnel 1F + B1F, arrive Lavender       | walk east from Cerulean; Flash in cave; exit to Lavender       |
| D2 ⬜ | **Pokemon Tower** — Lavender Town + buildings, Tower 1F-6F: Rival on 2F, ghost floors, channelers                           | enter Tower; beat Rival; ghosts unbeatable without Silph Scope |
| D3 ⬜ | **Celadon City + Gym** — Routes 7-8, city + buildings, Dept Store (6 floors), Mansion + Eevee, Erika (Rainbow Badge + TM21) | buy Fresh Water; get Eevee; cut tree to gym; beat Erika        |
| D4 ⬜ | **Rocket Hideout** — Game Corner, prize room; Hideout B1F-B4F (spinner tiles, Lift Key, elevator); Giovanni → Silph Scope   | navigate spinners; beat Giovanni → Silph Scope                 |
| D5 ⬜ | **Tower endgame** — Tower 7F: Silph Scope reveals ghosts, Marowak battle, Rockets, Mr. Fuji rescue → Poke Flute             | use Scope; beat Marowak ghost; rescue Fuji → Poke Flute        |

## Phase E — Systems Catch-Up (2 slices)

| ID    | Slice                                                                                                                                                                                                                                                                    | Verify                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| E1 ⬜ | **Key items + Snorlax** — Silph Scope ghost reveal, Poke Flute wakes Snorlax on Routes 12 and 16. The in-battle flute (`audio/poke_flute.asm`) is code, not a track: today's `pokefluteinbattle.json` is garbage (`STATUS.md` → _Found during the 2026-10-06 code read_) | use Flute on Snorlax → battle; road clears   |
| E2 ⬜ | **Fishing + evolution + misc** — fishing rods (Old/Good/Super), stone + trade evolution (level-up evolution already works), Daycare, Name Rater. (Bill's PC and DEPOSITED happiness moved to A5b7e, DECISIONS #58.)                                                      | fish on water; evolve Eevee with Water Stone |

## Phase F — Fuchsia + Safari Zone (2 slices)

| ID    | Slice                                                                                                                                                                                | Verify                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| F1 ⬜ | **Routes to Fuchsia + Koga** — Routes 11-18 (both east and west paths; Route 11 also opens the Diglett's Cave east exit from V4), Fuchsia City + buildings, Koga (Soul Badge + TM06) | walk both paths to Fuchsia; navigate invisible walls; beat Koga  |
| F2 ⬜ | **Safari Zone + HMs** — Safari mechanics (500¥, 30 balls, 600 steps, Bait/Rock), all 4 areas, Gold Teeth → HM04 Strength, Secret House → HM03 Surf, Route 16 → HM02 Fly              | enter Safari; find HMs; Surf on water; push boulder; Fly to city |

## Phase G — Saffron (2 slices)

| ID    | Slice                                                                                                                                                                   | Verify                                                                      |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| G1 ⬜ | **Silph Co** — Saffron City + buildings (guards cleared), Silph Co all 11 floors: Card Key, warp tiles, Rockets, Rival, Giovanni → Master Ball + Lapras gift            | navigate warp tiles; beat Rival + Giovanni → Master Ball; talk NPC → Lapras |
| G2 ⬜ | **Sabrina + Fighting Dojo** — Sabrina's Gym (teleporter puzzle), Marsh Badge + TM46; Fighting Dojo (5 trainers, Hitmonlee/Hitmonchan choice); Copycat → Poke Doll trade | navigate teleporters; beat Sabrina; choose fighting Pokemon                 |

## Phase H — Sea Routes + Cinnabar (2 slices)

| ID    | Slice                                                                                                                                                             | Verify                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| H1 ⬜ | **Sea routes + Seafoam** — Routes 19-20 (Surf south from Fuchsia), swimmers; Seafoam Islands all floors, Strength boulder puzzles, Articuno                       | Surf south; push boulders; battle/catch Articuno |
| H2 ⬜ | **Cinnabar** — Route 21, Cinnabar Island + buildings, Pokemon Mansion (4 floors, switch puzzles, Secret Key), Blaine (Volcano Badge + TM38), Fossil Lab (revival) | find Secret Key; beat Blaine; revive fossil      |

## Phase I — Victory Road + Champion (2 slices)

| ID    | Slice                                                                                                                                                              | Verify                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| I1 ⬜ | **Victory Road** — Viridian Gym (Giovanni, Earth Badge + TM27), Route 22 (real Rival battle) + Route22Gate, Route 23 (8 badge gates), Victory Road 1F-3F + Moltres | beat Giovanni → 8th badge; pass gates; catch Moltres |
| I2 ⬜ | **Elite Four + Champion** — Lorelei, Bruno, Agatha, Lance (continuous gauntlet, no Pokecenter); Champion Rival; Hall of Fame + credits                             | beat all four + Champion → credits → THE END         |

## Phase J — Postgame + Polish (2 slices)

| ID    | Slice                                                                                                                                                                                                                                                                                                                                                                                                | Verify                                           |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| J1 ⬜ | **Legendary caves** — Cerulean Cave (3 floors, unlocked after Champion), Mewtwo; Power Plant (Surf from Route 10), Zapdos                                                                                                                                                                                                                                                                            | enter caves; battle/catch Mewtwo and Zapdos      |
| J2 ⬜ | **Full audit** — Town Map location tracking, Pokedex area/rating, Options menu (Pokémon cries moved to their own slice right after the opening, DECISIONS #141); decide with the user which of upstream's non-vanilla additions stay (Skip-intro prompt, FPS keys, debug overlay, touch controls — `STATUS.md` → _Notes for later_); full playthrough Pallet → credits → postgame; document any gaps | play start to finish; every gap logged and fixed |

## Phase X — Extras (1 slice, DEAD LAST — optional, year two)

Neither of these is part of the deliverable. The game is **done** when I2 rolls
the credits and J2 finds no gaps — on vanilla ROM sprites, playing locally. X1 and
X2 are things the user may want afterwards, and it is fine if they never happen.
Do not start either, and do not shape earlier work around them.

| ID    | Slice                                                                                                                                                                                                                                                                                                                                                                              | Verify                                                                                                                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| X1 ⬜ | **Sprite randomizer** _(optional; the one deviation from vanilla we'd eventually like)_. Pool = 6 sets (Gen1 red-blue/red-green/yellow + Gen2 gold/silver/crystal, dex 0001–0151). **Roll per battle encounter, not per save** — no seed persisted. Full-color bypass path in `loadPokemonSprites`, cache re-keyed to include the variant, 48×48 Gen2 backs handled, debug overlay | same Rattata looks different across encounters; toggle shows real/randomized; battle logic unaffected. DECISIONS #21–#23 |

---

## Sequencing notes

- **Phase R** makes the game ROM-free in three slices: export files (R1a), run
  from files (R1b), commit them (R1c). After R1c a fresh clone needs no ROM and
  no setup.
- **Phase V** rebuilds the lost 30-map state before Phase A, because A's verify
  steps use Route 2, the Forest and Brock.
- **Phase A** adds only what upstream lacks. V1, A6, A1, A5, V2, V3–V5 and
  Pokémon cries are complete. The battle-mechanics audit is active with
  checkpoints 01–05 reviewed (note 141); checkpoint-06 is next. The simple
  opening and PCM crackle are parked to after the main game/J2 (#171–#174).
  After the audit, sequence A2, A3, A4 and B1 with `STATUS.md` as the live queue.
  A4 (trades) must land before B1, the first route to Clefairy. Read the relevant
  ASM before claiming that an upstream body already matches it.
- **Phases B–I follow the game's story order.** Each area depends on items and
  events from the previous one.
- **Map expansion pattern (V, B–I):** add the map to `EXTRACTABLE_MAPS` +
  `MAP_METADATA` in `src/rom/extractors/maps.ts` and `MAP_TEXT_PTRS` in
  `src/rom/rom_offsets.ts`; re-run `npm run setup pokeyellow.gbc` (rewrites `data/` +
  `static/`); add `MAP_MUSIC` in `main.ts` (towns and routes are already in `overworld/map.ts`'s
  `OUTDOOR_MAPS`), a debug warp in `debug.ts`; wire scripts/events; verify;
  commit the new extracted output with the code.
- **D5 depends on D4.** Pokemon Tower endgame requires Silph Scope from
  Rocket Hideout. Do D1-D4, then D5.
- **Phase E is a system catch-up.** PC, fishing, evolution positioned here
  because the story now requires them.
- **Phase F unlocks the late game.** Surf, Strength, Fly from Safari Zone
  open water routes, boulder puzzles, and fast travel.
- **Phase X is DEAD LAST and optional.** User directive, reaffirmed 2026-09-06:
  build the whole game on vanilla Yellow sprites first — "we can just start with
  yellow sprites and work on those for 700 or 800 slices". The randomizer is a
  year-two idea; deploy waits until the user says the product is done. Nothing
  before X may be shaped around either.
- **When a slice exceeds one session,** split it with a letter suffix (`D4a`,
  `D4b`), log the split in the tracker, and note it in `DECISIONS.md`.

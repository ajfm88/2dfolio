# CONVENTIONS — how to work on this project

Applies to every agent — Claude, Grok, GPT, whoever is next. This project is
built in **small paid increments across many sessions by different agents**. The
rules below exist so a session is never wasted re-deriving what the last one
already knew.

## The session contract

1. **Read `STATUS.md` first.** It is the live handoff log: current phase, the
   ordered queue, open questions, session history. Skim `PLAN.md` to see where
   your slice sits in the roadmap.
2. **Claim one slice** from the *Next Up — Queue* table in `STATUS.md`. Note it
   under *In progress* with your model name and the date.
3. **Do that slice and only that slice.** Do not opportunistically start the next
   one because you have room left. One slice per session — don't batch.
4. **Verify** (see below).
5. **Update `STATUS.md`**: move the slice to *Completed* with a one-line result
   and the commit hash, refresh *Next up*, and add a *Session log* entry saying
   exactly where you stopped and what the next agent should do.
   **Don't grow root `CLAUDE.md`** (DECISIONS #42). Claude Code loads it into every
   session and warns past 40k characters. A slice changes it only for the test
   baseline, plus a milestone's line in *Where things stand* when one finishes. Put the
   detail where it belongs: the result in STATUS.md, engine facts in `ARCHITECTURE.md`
   or the subsystem's `ARCHITECTURE.md`, and new tests in *The test suite* below.
6. **Commit locally — last step, every slice** (user standing instruction,
   2026-09-22; DECISIONS #26). From the root: check `git status` (the ROM must
   never appear), `git add` the slice's files including `STATUS.md`, commit with a
   message naming the slice and ending with the co-author line. **Never push** —
   no remote exists and none may be added (Hard rule #9). If a slice is split
   mid-way, commit what is verified and say so in the log.

**Checkpoint naming (DECISIONS #76).** A slice's checkpoints are `checkpoint-01`, `checkpoint-02`, … in every new
note, STATUS entry, commit message and prompt. Don't abbreviate them "CP"; older text keeps its spelling.

**Keep STATUS.md short (DECISIONS #61).** Log a session in a few lines; put the detail in the slice's `notes/`
file. If STATUS.md passes ~40 KB, move the oldest session entries verbatim to `HISTORY.md` → *Recent session
archive* in a docs-only commit. Findings for later slices go in `notes/57-findings-backlog.md`.

An unlogged session is a lost session. Treat the log and the commit as part of
the slice, not as optional paperwork. (The July–August code was never committed
to this repo, and none of it survived — DECISIONS #26.)

## Approach

**V5f checkpoint-03a assignment (standing workflow, 2026-11-14; decision #126):** Codex plans/spikes and
restores source; Grok implements note 98 §6; Nemotron independently reviews §7 and adds a mutation; the user
play-tests afterward. **03a is closed and user-verified** (note 98 §11). Next is 03b planning; redraw and StatusScreen remain 03b/03c.

**V5f checkpoint-02 assignment (user, 2026-11-14; decision #125):** Codex plans/spikes and restores source;
Grok implements note 97 §6; Nemotron independently reviews §7 and adds a mutation. The user's visible play-test
follows. Checkpoint-03 is not started. This supersedes earlier role assignments for this checkpoint only.

**Current A5f assignment (user, 2026-11-06; decision #105):** Claude plans, spikes and reviews; the user names the
implementer per checkpoint (Grok ran 01–02, Codex 03). Visible checkpoints end with the user's play-test.

**Screen-model merge assignment (user, 2026-11-06; decision #104):** Claude planned and reviewed; Grok implemented.

**A5e checkpoint-09 assignment (user, 2026-11-06; decision #103):** Claude planned and reviewed; Codex implemented.

**Checkpoint-08c assignment (user, 2026-11-05; decision #102):** Codex prepares/spikes and reviews;
Grok implements the written brief in note84. Codex reviews the actual commit, re-runs gates and adds a mutation;
the user's visible play-test follows. 08c is closed: code review passed and the user's play-test passed 2026-11-06 (note84 §9–§10).

**Earlier A5e assignment (user, 2026-11-04; DECISIONS #95, #98):** Claude plans, reads the ASM, spikes and briefs;
the implementer the user names (Codex for 04, Grok for 05) implements one briefed checkpoint, then Claude
independently reviews source and gates and adds a mutation.
The earlier assignment ran through checkpoint-08b; checkpoint-08c closed 2026-11-06. Checkpoint-09's roles are the user's to assign. A note75 §4 roadmap row is never
authorization by itself: only a written brief is.
02/03a/03b followed the earlier Codex-plans/Sonnet-implements assignment (#93).

Spec-driven, not improvised. The context files define what to build and the
extractor interfaces define the exact output shape. Implement against those
specs — do not infer behavior from memory of how Pokemon games work, and do not
guess a JSON shape. Open the extractor.

- The schema is the spec. Before adding data or maps, open the matching
  `src/rom/extractors/<name>.ts` and its consumer, and match the shape exactly.
  Do not invent fields, rename keys, or "improve" the format.
- Fix root causes. If extracted data does not load, the extractor or the engine
  wiring is wrong — do not work around it.
- Small, verifiable steps. Extract one JSON file, eyeball a hard entry, move on.

## Scoping rules

- One unit of work per session. `PLAN.md` slices are milestones — split them
  (`V1a`, `V1b`…) whenever one won't fit a sitting.
- Prefer small verifiable increments to large speculative ones.
- Do not mix an extractor change with an engine change in the same step.
- If a change cannot be verified end to end quickly, the scope is too broad — split it.

**Split a slice if it combines:** more than two unrelated output files;
extraction work *and* engine wiring; or anything not clearly specified in the
context files. Split with a letter suffix (`D4a`, `D4b`), log the split in
`STATUS.md`, and note it in `DECISIONS.md`.

## Handling missing requirements

- Do not invent game behavior, text, or data shapes. The disassembly is the source
  of truth; the extractors are the schema of truth.
- **Which reference to consult** (all in `refs/`, see `ARCHITECTURE.md` for the
  full table): `pokeyellow/` for anything cartridge-shaped — maps, text, data
  layout, engine behavior. `engine/` for battle mechanics, `dmg/` for a single
  damage calculation. `gen1recomp/` (branch `dev`) and `oldamber/` when you want to
  see a complete working implementation of something we haven't built yet.
  Where they disagree, **`pokeyellow/` wins** — it is the cartridge; the rest are
  implementations of it.
- If a requirement is ambiguous, resolve it in the relevant context file *before*
  implementing, so the resolution survives the session.
- If something is genuinely undecided, add it to *Open questions* in `STATUS.md`
  and work around it. Do not silently pick and move on.
- Record decisions in `DECISIONS.md`, numbered and dated. Do not relitigate an
  existing entry without new evidence — but *do* say so loudly when you find some.

## Protected files

**Never modify:**

- `refs/**` — read-only clones of the five reference repos. Gitignored by design.
  Never edit, never commit, never push. To update one, run `./pull-refs.sh` from
  the root; it checks out each repo's **pinned branch** (`pokeyellow` → `master`,
  `gen1recomp` → **`dev`**, `oldamber`/`engine`/`dmg` → `main`). Never assume
  `origin/master`.
- `pkmn-sprites/**` — the user's curated source art.

**Free to write:** `notes/` — our own spec notes, comparisons and probe results. **Name each new file with the next sequence number**, oldest first: `NN-<slice>-<kind>.md` (`18-a1b-plan.md`, then `19-a1b-review.md`). Never renumber an existing file.
Put anything you learn from `refs/` here rather than in the clone.

**Touch carefully (with a claimed slice + tests):**

- `src/rom/**` — schema authority **and** extraction code. Prefer additive changes
  (e.g. adding maps to `EXTRACTABLE_MAPS`); do not delete or restructure.
- Engine `src/**` — allowed when the slice requires it (item pickup, trainer
  sight, gym rewards, etc.). Prefer minimal surface area; record a DECISIONS entry
  if the change is architectural.

## TypeScript

- Strict mode, with `noUnusedLocals` and `noUnusedParameters`. `npm run typecheck`
  must be clean before you stop working — no exceptions.
- No `any` in committed code. Model data with explicit interfaces.
- Pixel-perfect ASM fidelity is the house rule of the engine — read root
  `CLAUDE.md` → *Engine reference* before touching anything in `src/`.
  **Gen 1 bugs are features; do not fix them.**

## Schema fidelity

- `src/rom/extractors/*.ts` interfaces are the contract. All game data must match
  these shapes exactly (key names, array-index-0-null patterns, string constant
  styles). When in doubt, read the extractor and its consumers
  (`src/battle/data.ts`, `src/rom/__tests__/extraction.test.ts`), not memory.
- Extractors are idempotent: running twice produces identical bytes. Write output
  with `JSON.stringify(data, null, 2) + '\n'`.
- There is no exception: `type_chart.json` is the ROM's table (DECISIONS #111).
  Deviations require a DECISIONS entry — never an undocumented judgment call.

## Map expansion workflow

Adding new maps (Phases V, B–I) follows this pattern:

1. Add the map to `EXTRACTABLE_MAPS` + `MAP_METADATA` in
   `src/rom/extractors/maps.ts` and `MAP_TEXT_PTRS` in `src/rom/rom_offsets.ts`
   (`MAP_METADATA` holds hand-curated NPC ids and ordering — DECISIONS #13).
2. Re-run `npm run setup pokeyellow.gbc` (rewrites `data/` and `static/`).
3. Engine side: `MAP_MUSIC` (from `data/maps/songs.asm`); a debug warp in `debug.ts` `WARP_DESTINATIONS`
   (towns and routes are already outdoor in `overworld/map.ts`'s `OUTDOOR_MAPS`; the door sound reads tiles);
   connections, scripts and events per the ASM.
4. Verify: typecheck + tests + play-test.
   If the map is OVERWORLD with ledges, check its triggers and trainer lines against a
   hop's midpoint: `RunMapScript` there isn't built yet (`notes/20-a1c-plan.md` §1.8;
   `trainer_tripwires.test.ts` fails for a sight trainer on an OVERWORLD map).
5. Commit the extracted output together with the code that uses it.

Two things learned planning V1 (`notes/02-v1-plan.md`):

- **Offsets come from pret's sym file**, which is already fetched in the clone:
  `git -C refs/pokeyellow show origin/symbols:pokeyellow.sym > <scratchpad>/pokeyellow.sym`.
  `git show` doesn't write to `refs/`. It matches our ROM (checked against the
  offsets upstream already hardcodes).
- **Never find a ROM address by searching for its bytes.** Identical data repeats across
  maps (A6e: Viridian's Pikachu program also appears at 3c:5e2b, while the game reads
  3c:5a0a). Take the label from the sym file, and when a routine loads it, confirm with
  its `ld hl, …` operand in the ROM.
- **Never trust the NPC-text fallback for `text_asm` handlers.** `readMapText()`
  grabs the first `text_far` within 80 bytes, which for V1 gave the wrong line to
  all five Forest trainers and to Oak's Aide. Check every NPC's text against the ASM;
  read trainer texts from the trainer header (`text_asm; ld hl, <header>`).

## Naming traps (learned the hard way — trust these)

- **PSYCHIC family**: species types use `PSYCHIC` (`pokemon.ts` converts); move
  `type` fields use `PSYCHIC_TYPE`; the *move* named Psychic is keyed `PSYCHIC_M`
  in `moves.json`. The chart has `PSYCHIC_TYPE` on both sides and stays that way;
  the battle converts both spellings to byte 24 (DECISIONS #111).
- **Species specials** (ASM filename → display name): `nidoranm`→`Nidoran-M`,
  `nidoranf`→`Nidoran-F`, `mrmime`→`Mr. Mime`, `farfetchd`→`Farfetch'd`. gfx
  filenames differ again: `nidoranm.png`, `mr.mime.png`, `farfetchd.png`.
- **Back sprite files** in pret carry a `b` suffix: `bulbasaurb.png`, `pikachub.png`.
- **Pokemon sprite paths use dex numbers** (`/gfx/sprites/front/25.png`), never
  species names.
- **Accuracy**: ASM `move` macro takes percent directly (`100`), ROM stores ×255/100
  — the ROM extractors handle this conversion.
- **Trainer parties**: default format `db level, MON, MON, 0`; leading `$FF`
  switches to `db $FF, lvl, MON, lvl, MON, ..., 0` (rivals/leaders). Classes that
  share a data pointer with a later class have zero parties.
- **Tileset PNG width is load-bearing**: `drawTile()` derives tiles-per-row from
  image width. 128 px = 16 tiles. Change the width and every map silently scrambles.
- **Tileset ids share files**: MART→`pokecenter`, DOJO→`gym`, MUSEUM→`gate`,
  REDS_HOUSE_1/2→`reds_house`. Mappings are in `src/overworld/map.ts`.
- **An item flag doesn't make an item ball.** Yellow's Blue's house Daisy and Town
  Map objects end in a stray `, 0` (`objects/BluesHouse.asm`), so they are
  item-flagged with item 0. An item ball is an item-flagged object whose
  TextPointers entry is `PickUpItemText` (00:23ef). V1a nearly blanked Daisy's text
  over this; the regenerated-data diff caught it.
- **Diff the regenerated data after any extractor change** (`git diff --stat --
  game/data`). The tests compare the extractor with `data/`, which setup just
  rewrote, so only the diff shows an unintended change to an existing map.
- **pret text tokens are already engine tokens**: `<PLAYER>`, `<RIVAL>` appear
  literally in the ASM source, and `#` means `POKé`. Don't invent a substitution layer.
- **Text widths count glyph tiles, not string characters.** The seven apostrophe
  contractions are single tiles. Map extraction preserves `<PROMPT>` and exceptional
  cursor controls; do not strip them in TextBox's DisplayTextID mode or add word wrap.
  A leading $00 in a map text is TX_START, not a glyph; unknown bytes inside strings throw.
- **Printer waits own Joypad reads.** Don't synchronize input globally during
  ProtectedDelay3, scroll delays or sound waits. A release/press entirely between
  reads produces no new edge. Retained script text still needs one BG transfer per frame.
- Evolution targets in ASM are plain tokens; nothing evolves into a special-named
  species, so simple TitleCase suffices there.
- **Species names come in three spellings.** `trainers.json` and `wild/*.json` use pret
  constants (`NIDORAN_F`, `MR_MIME`, `FARFETCHD`); `pokemon.json` uses display names
  (`Nidoran-F`, `Mr. Mime`, `Farfetch'd`). Always resolve through `getSpecies()`, which
  compares without case or punctuation since V1c. Before that, the Forest Lass's
  Nidoran hung the game and Route 22's wild Nidorans silently never appeared.
  `monster_names.json` adds the cartridge's spelling (`NIDORAN♀`, `MR.MIME`, `PIKACHU`),
  indexed by internal ID. `speciesDisplayName` is the only way to print a species name;
  a mon's nickname is its record's name, `MonsterNames`' entry by default, held and printed
  exactly (V5e checkpoint-02, DECISIONS #123; #86 is retired). Trainer species keys stay
  based on `pokemon.json`, because stripping punctuation from the cartridge's Nidoran names
  makes both keys `NIDORAN`.
- **Trainer pics come from `trainers.json`'s `pic`** (extracted `TrainerPicAndMoneyPointers`, CHIEF on `scientist.png`) through `trainerPicName(state)` in `battle/battle_trainer_party.ts`.
  A missing pic still holds the transition black in `battle_transition` — no error on screen, only in the console.

## File organization

- `scripts/extract_dev_data.ts` — the setup runner (`npm run setup pokeyellow.gbc`).
  Upstream's only script. (The lost copy also had `_extract_maps_only.ts`,
  `smoke_p5_3.mjs` and parked ASM generators in `scripts/gen/` — none exist now.)
- `data/` — extracted JSON output (committed; regenerate, never hand-edit).
- `static/` — Vite `publicDir` for the browser (JSON mirror + gfx; committed;
  regenerate, never hand-edit).
- `pokeyellow.gbc` — ROM, gitignored (`*.gbc`), development only.
- Scratch files, experiments, one-off probes — session scratchpad, never the repos.
- `pkmn/` root is the git repo (branch `master`, local-only). Commit at the end of
  every slice (session contract step 6); never push.

## Verification (before you call a slice done)

1. `npm run typecheck` — must be clean.
2. `ROM_PATH=pokeyellow.gbc npm test` - **last full green baseline 12,081/12,081** as of 2027-01-01 (I2 02 closed). No-ROM **11,284 pass / 797 skip**, 559 files. Run both full suites with `--maxWorkers=8` (measured 2026-12-13 on this PC, no-ROM: 2 workers 109 s, 4 64 s, 8 42 s, 16 30 s), once each on the final code; use focused tests before that; typecheck and build passed. `STATUS.md` holds the live count. Anything less is a regression; new tests raise the
   baseline — record the new number in `STATUS.md`. If the *whole* suite dies at
   once, `data/` is missing: run `npm run setup pokeyellow.gbc`.
3. For anything visible: `npx vite --host 127.0.0.1 --port 5173 --strictPort` at **`http://127.0.0.1:5173/`** (the save
   origin) and play the path the slice touches. Today that is Pallet → Viridian →
   Route 2 → Viridian Forest (the north opens after the old man's demo, V1e). Debug
   overlay: backtick key, with warps to every extracted map — add one for each new
   map. When the user play-tests, remind them the A button is **X** (Z is B; DECISIONS #71).
4. Spot-check hard entries when comparing generated JSON against expectations —
   Nidoran-F, Farfetch'd, Eevee's three item evolutions, Kadabra's trade
   evolution, a `$FF`-format trainer party — not just Bulbasaur.
5. No invariant in `ARCHITECTURE.md` was violated.
6. `STATUS.md` reflects reality — completed, next up, open questions, session log.
7. Committed locally; `git status` clean apart from ignored files; nothing pushed.

## The test suite

I2 checkpoint-02 adds `main_lances_room.test.ts` for the live League battles, blackout, replay and OAK scene.
`overworld/lances_room.test.ts` and `overworld/champions_room.test.ts` check the room scripts. The alternate
Cities 1 tempo and cache isolation are covered by `audio/rival_start.test.ts`.

**A4 current gate (notes 144–149, checkpoint-05d).** `rom/__tests__/trade_dialogue_assets.test.ts` pins the trade text roots and children; `rom/__tests__/trades.test.ts` checks all ten rows and seven Yellow caller indices. `core/player_id.test.ts`, `main_player_id.test.ts`, `in_game_trades.test.ts` and `main_save_records.test.ts` cover ID creation, save/Continue, flags, transaction, OT bytes and evolution. `story/small_text_handlers.test.ts` checks Route 2 dispatch and refusal/cancel/wrong/repeat branches. `main_trade.test.ts` drives the live movie/return host, MILES and forced RICKY, the retained window through every redraw frame, and save/Continue. `battle/trade_movie_surface.test.ts` pins all three incoming BG transfer phases. ROM 8,184/8,184; no-ROM 7,778 pass / 406 skip across 332 files, two workers; typecheck/build clean. The user verified the Route 2 trade in the browser 2026-11-28.

**A4 checkpoint-06 (note 150, 2026-11-29)** adds 11 cases (ROM 8,195/8,195; no-ROM 7,788 pass / 407 skip, 334 files). `rom/__tests__/trade_callers.test.ts` (ROM-gated) pins all seven callers' text-pointer entries and full handler bytes, the shared predef `$54` → `1c:5b86`, the Cinnabar shared tail, RICKY's bare `text_end`, and no caller for rows 2/4/6. `story/trade_callers.test.ts` binds all ten rows to their dialogue set and MonsterNames, and is **the future-map tripwire**: an absent map must have no trade handler, and an extracted caller map must register `tradeDialogue(index)` at its source text ID, or the test fails naming the line to add. `story/small_text_handlers.test.ts` drives BUFFY (set 2) and CEZANNE (set 3) through the real script host. `in_game_trades.test.ts` adds all ten successful transactions, the one-member and starter-Pikachu cases and the trade-evolution table pin. `battle/trade_movie.test.ts` runs the movie for all seven used rows. `main_trade.test.ts` round-trips flag words `0x03ff` and `1 << 9` through `writeSave` → Continue.

**B1 checkpoint-01 (note 151, 2026-11-29)** adds 22 cases (ROM 8,217/8,217; no-ROM 7,806 pass / 411 skip, 335 files). `overworld/route4.test.ts` (18): Route 4 and the Mt. Moon Pokécenter's data and pointers, object order, the Lass's sight 3 and battle, TM04 and the hidden Great Ball through the real pickups, the Route 3 ↔ Route 4 connection both ways, ledge sight, both unextracted Mt. Moon doors failing safely, music/palette/debug warps, whiteout and Escape Rope landing at Route 4 (11,6) after a Mt. Moon heal, the unregistered Magikarp salesman (checkpoint-02 flips this guard), and the three-centre interaction test (Viridian, Pewter, Mt. Moon: receptionist, nurse, Chansey through the real overworld path). `rom/__tests__/extraction.test.ts` adds four ROM-gated pointer/handler-opcode cases. Map census tests across the suite now count 32 maps. The extractor names item-ball bytes `$C9`–`$FA` as TM01–TM50.

**B1 checkpoint-02a (note 151 §8–§10, 2026-11-29)** adds `rom/__tests__/gift_text_assets.test.ts` (6 cases; ROM 8,223/8,223; no-ROM 7,807 pass / 416 skip, 336 files): the four Magikarp-salesman roots, `GotMonText` (far child, then `sound_get_item_1`), `SentToBoxText`, `BoxIsFullText` and `AddedPartyMonDummyText`, with their ROM pointers, decoded strings and operand order (`_SentToBoxText`: `caughtMonNick` then `stringBuffer`; `$de05` keeps its single binding name), plus mirror equality. The salesman guard lives in `overworld/route4.test.ts`.

**B1 checkpoint-02b (note 151 §12–§15, 2026-11-29)** adds `story/magikarp_salesman.test.ts` (31 cases; ROM 8,254/8,254; no-ROM 7,838 pass / 416 skip, 337 files), all through the real main interaction, text box, YES/NO, naming screen and save/Continue: NO/B, ¥0/¥499/exactly ¥500, no refunds, a purchase with the nickname declined, typed and empty (program order, pinned Random draws and carries, stats, Splash 40/40, EXP, owned/seen, ¥500, event, `outerWait:false`), party full into boxes 1/9/10/12 (box string, front insertion, carry-1 draws, `outerWait:true`), box full (no change at all), save/Continue for party and box, direct `givePokemon` generator cases (another species, fail-loud species/level/box/party), and `addFieldPartyMon`'s location-0 naming versus the trade path's `$80`. `route4.test.ts`, `gift_text_assets.test.ts` and the `small_text_handlers` census now require the live salesman.

**B1 checkpoint-03 (note 151 §16–§19, 2026-11-29)** adds `overworld/mt_moon.test.ts` (24 cases; ROM 8,280/8,280; no-ROM 7,861 pass / 419 skip, 338 files): both floors' structure and ROM pointers, the seven 1F trainer headers (Hiker sight 2, the rest 3) with live sight battles at both ranges, the six pickups including TM12, Route 4 ↔ 1F ↔ B1F ↔ Route 4 east travel, four guards that B1F's B2F ladders stay put (checkpoint-04 flips them), music/palette/wild data/dungeon transition/debug rows, Escape Rope and whiteout. Two `route4.test.ts` door cases flipped to live entry; 19 map-wide census tests count 34 maps.

**B1 checkpoint-04 (note 151 §20–§23, 2026-11-29)** extends `overworld/mt_moon.test.ts` (ROM 8,302/8,302; no-ROM 7,882 pass / 420 skip, 338 files): B2F's structure and ROM pointers, object order and toggles (Jessie/James OFF), the three Rocket headers (sight 4, parties 2/3/1, bound by header bytes) through live sight battles, **the fossil gate** (with a fossil event set, sight does not engage but talking battles), HP Up and TM01 pickups, the hidden Moon Stone and Ether across Continue, the four B1F ↔ B2F ladders both ways (checkpoint-03's guards flipped), the full Route 4 → Route 4 east walk, and inert-hook guards for the Super Nerd, both fossils, the Jessie trigger and `BIT_NO_BATTLES`. Grok's review found the (13,8) early-return test too weak: no Rocket sees that tile, so a fall-through mutation survived. Checkpoint-05 must pin it first.

**B1 checkpoint-05a (note 151 §26, §28–§29, 2026-11-30)** adds `rom/__tests__/mt_moon_fossil_text_assets.test.ts` (8 cases, 6 ROM-gated; ROM 8,311/8,311; no-ROM 7,885 pass / 426 skip, 339 files). It checks:
- the eight Super Nerd/fossil roots and their far children against the sym file and the ROM pointer bytes;
- exact decoded strings and terminators;
- `ReceivedFossil`'s `stringBuffer` → `get_key_item` → `waitButton` order;
- texts 1/7/8 still `text_asm`;
- mirror equality.

`pikachu/pikachu_movement.test.ts` pins the two avoidance programs (`$33`/`$34` = hop up-left/up-right).

**B1 checkpoint-05b (note 151 §27.2, §30–§32, 2026-11-30)** adds two test files (ROM 8,329/8,329; no-ROM 7,903 pass / 426 skip, 341 files):
- `overworld/mt_moon_b2f.test.ts` (11 cases):
  - the (13,8) pin: `trainerMapScript` is not called there; (13,7) is the control;
  - the blackout-pass hold-back;
  - the `BIT_NO_BATTLES` tail over exactly the 16 tiles, for every script index;
  - script 3's win order and loss reset, including the `EVENT_57E` hide;
  - no wild encounter in the area, with encounters at (10,8)/(15,8).
- `overworld/mt_moon_super_nerd.test.ts` (7 rig cases):
  - the trigger and talk battle (SUPER_NERD set 2, meet music);
  - the three talk states;
  - loss → rematch;
  - a win setting the flag in the same pass;
  - the flag across save/Continue.

Elsewhere: `escape_rope.test.ts` pins the flag's clear, `encounter.test.ts` adds `noBattles` to the guard list, and three checkpoint-04 guards flipped (fossils stay inert until 05c). Mutation e1, which forces `noBattles: false` at `checkEncounter`'s call site, survives: nothing pins the controller wiring.

**B1 checkpoint-05c (note 151 §27.3, §33–§35, 2026-11-30)** adds three test files (ROM 8,366/8,366; no-ROM 7,940 pass / 426 skip, 344 files):
- `story/mt_moon_b2f.test.ts` (9 command-level cases):
  - texts 7/8: YES/NO, success and no-room command lists, `stringBuffer` = the item name;
  - script 4's paths and the order helper → `setMapScript 5` → `moveNpc`;
  - the inverted `.got_helix_fossil` label;
  - script 5's order.
- `overworld/mt_moon_fossils.test.ts` (13 rig cases):
  - Dome and Helix YES with the nerd's walk and the other fossil hidden; NO; a full bag;
  - the Pikachu step-aside, on the correct side only, with no follow refresh;
  - the Cinnabar talk;
  - the exit corridor walked to B1F;
  - save and Continue.
- `overworld/mt_moon_fossil_area_walk.test.ts` (2 rig cases): it loads B2F's wild data and paces x 11–14 on row 7. Unbeaten, the walk meets a battle; beaten, it meets none. This pins 05b's mutation e1.

`overworld/mt_moon_b2f.test.ts` gains 13 dispatch cases for scripts 4/5. The fossil inert-talk guard flipped to a live question, and the `small_text_handlers` census drops MtMoonB2F 7 and 8. **Rig trap:** `world()` doesn't load wild data. A walk test that expects encounters must call `loadWildEncounters(map)` first, or it passes vacuously.

**B1 checkpoint-06a (note 151 §36–§39, 2026-11-30)** adds `rom/__tests__/mt_moon_jessie_james_assets.test.ts` (14 cases, 6 ROM-gated; ROM 8,380/8,380; no-ROM 7,948 pass / 432 skip, 345 files). It pins:
- the `meetjessiejames` theme: data/static equality, `$9c`/`$20` identity, header bytes, and every channel command for command against pret's `.asm`, with absolute loop targets;
- the end-battle text (`12:6009` → `26:4aa4`, `<PROMPT>`);
- texts 12–14;
- the `$2a` Rocket party (EKANS/MEOWTH/KOFFING L14) and its pic override;
- Jessie and James OFF.

`static_export.test.ts`'s JSON count moves 277 → 278.

**B1 checkpoint-06b (note 151 §40–§43, 2026-11-30)** adds three test files (ROM 8,405/8,405; no-ROM 7,973 pass / 432 skip, 348 files):
- `overworld/mt_moon_jessie_james_script.test.ts` (14 unit cases):
  - the trigger only on (3,5), also with either fossil taken (§24.2, review mutation g);
  - the command order label by label;
  - Jessie ×6 and James ×5 LEFT_FAST;
  - the 7→12 and 10→12 fall-throughs;
  - scripts 13–15, win and loss.
- `overworld/mt_moon_jessie_james.test.ts` (6 rig cases):
  - the walks and battle (ROCKET `$2a`, the pic, no meet music);
  - no wild roll on the simulated step, with wild data loaded and a control;
  - win, loss and save/Continue.
- `overworld/gb_fade.test.ts` (5 cases): FadePal4..1 at 8 frames each.

The earlier Jessie-trigger guards flipped, and the fossil exit-walk test sets the Jessie & James event, because every route to the exit passes (3,5).

**B2 checkpoint-01 (note 182 §4–§7, 2026-12-02)** adds `overworld/cerulean_city.test.ts` and the ROM-gated `rom/__tests__/cerulean_extraction.test.ts` (ROM 8,502/8,502; no-ROM 8,061 pass / 441 skip, 357 files). They pin: the three maps' headers, warps, objects, signs, hidden events, text-pointer opcodes and the Mart's eight items; Route 4 ↔ Cerulean (Route 4's only data change is east −4); the five Cerulean toggle rows and old-save defaults; Cooltrainer F1/Electrode's direct `hRandomAdd` read at every threshold; **the inert-Rocket/rival guards that checkpoint-03 flips** (no trigger at (30,7), (30,9), (20,6), (21,6); no battle; not in `TRAINER_MAPS`); the Cerulean heal → Escape Rope/whiteout at (19,18); the hidden Rare Candy across Continue (staged; the pocket is reached through the Badge House, checkpoint-02); the unextracted doors; music, palette, debug warps. Map census tests count 38 maps; the static mirror holds 283 JSON.

**B2 checkpoint-02a (note 182 §9–§13, 2026-12-02)** adds `overworld/cerulean_houses.test.ts` (ROM 8,526/8,526; no-ROM 8,082 pass / 444 skip, 359 files). It pins: both houses' data, warp **indices** (the hole ↔ the city's (27,9), the Badge House north ↔ (9,9)) and Pikachu spawn states; the guru's bag-only TM28 check, including **a TM28 seeded into the real item PC through a save and talked to live**; the Badge House loop (ROM badge list and text pointers, cursor/scroll carry-over, B/CANCEL, SELECT inert, no auto box, Cities1); `ListMenu`'s new `'special'` kind (SPECIALLISTMENU); the Rare Candy through the real Badge House path and Continue; the Rocket's yard with the inert Rocket; and the edge stop in `GameMap.isWalkable` (backlogged, note 57). Map census tests count 40; the mirror holds 285 JSON.

**B2 checkpoint-02b (note 182 §14–§18, 2026-12-02)** adds `story/cerulean_small_buildings.test.ts` and `rom/__tests__/cerulean_small_buildings_extraction.test.ts` (ROM 8,543/8,543; no-ROM 8,096 pass / 447 skip, 361 files). They pin: the clerk's ROM menu and its no-delay question, CantAfford even at ¥999999, normal delay after the menu, a voucher in the PC counted as absent, and the exchange; Melanie's happiness boundary, NO/YES and the full-box outer wait; and, through the live overworld, the four `text_far` + `text_asm` cries (with Pewter's Nidoran) and the Bike Shop woman's `printText` handler. Map census tests count 42; the mirror holds 287 JSON.

**B2 checkpoint-03 (note 182 §19–§23, 2026-12-02)** adds `overworld/cerulean_city_event.test.ts` and `rom/__tests__/cerulean_city_event_assets.test.ts` (ROM 8,566/8,566; no-ROM 8,117 pass / 449 skip, 363 files). They pin `CeruleanCity_Script`'s five states: both rival columns (start x, walk, party 3, the exit path per column, the alternate-start music, the Bill text read after the event), both Rocket tiles and facings, party 5, the TM28 gift with no outer wait, `CeruleanHideRocket`'s fade and guard swap, the full-bag retry, the blackout pass's `ClearScripts`, and Continue.

**B2 checkpoint-04 (note 182 §24–§27, 2026-12-03)** adds `overworld/cerulean_gym.test.ts` and `rom/__tests__/cerulean_gym_assets.test.ts` (ROM 8,584/8,584; no-ROM 8,132 pass / 452 skip, 365 files). They pin Cerulean Gym's door, music, statues and Pikachu; both sight trainers and their meet music; Misty's `meetmaletrainer` before `gymLeaderNo` 2; the reward order (text 5, then 6 or 7); both `GiveItem` results and the nested re-talk with no outer wait; both trainers beaten after the win; the synchronous loss reset; Cascade's obedience cap and no stat boost; and Continue.

**B2 checkpoint-07c (note 182 §44–§47, 2026-12-04)** adds `story/bills_house_eevee_list.test.ts` and extends `main.test.ts` and `overworld/bills_house.test.ts` (ROM 8,675/8,675; no-ROM 8,212 pass / 463 skip, 375 files). They pin `BillsHousePokemonList`: the facing-up test and branch order, Text1 then the 11×12 list box and Text2 with no delay, species = item + `$66` (internal order, not Pokédex order), the cursor carried back to the viewed item, Buffer2 restored after each page and on CANCEL/B, the close with no outer wait, and `_DisplayPokedex`'s order (white-out, page, bare map for 10 frames, then SEEN).

**B2 checkpoint-07b (note 182 §40–§43, 2026-12-04)** adds `story/bills_house_event.test.ts` and `overworld/route25_bills_toggle.test.ts`, and extends `overworld/bills_house.test.ts` (ROM 8,665/8,665; no-ROM 8,202 pass / 463 skip, 374 files; one live test added at the player gate draws Bill-Pokémon during Pikachu's entry). They pin `BillsHouse_CheckMetBill` and scripts 0–9 in order, the state the selector reads at each of Pikachu's three faces (0, 3, 5), the inverted separator programs, both Bill routes and WatchPlayer's guard, the PC's cell-separator frames and sounds, the S.S. Ticket's give/full-bag/already-got paths and guard swap, Bill 2's text, `Route25ToggleBillsScript`'s per-run reset and once-per-load branches, the saved `wPikachuMapScriptFlags` (and its poison/mood guard, Pewter included), the question emote and the Reset Bill's event button (the button and its test were removed 2026-12-24, with the debug panel's other story resets).

**B2 checkpoint-07a (note 182 §36–§39, 2026-12-04)** adds `pikachu/bills_house_emotions.test.ts` and `rom/__tests__/bills_house_pikachu_assets.test.ts` (ROM 8,645/8,645; no-ROM 8,183 pass / 462 skip, 372 files). They pin the six Bill's-house Pikachu movement programs (bytes and run ends), emotions 23/27/31/32 (cry, dummy2, subcommands, Confused/Surprised frame lists and durations), the Bill's-house emotion choice (only with following disabled, before the status checks), `CHECKBILLSHOUSE` (31 in Bill's house only), the four face graphics, clips 9/19/26 and the `switch` SFX's bank lookup.

**Lavender's wave (2026-12-14)** adds four cases. `audio/sound_channel.test.ts`: Lavender and Pokémon Tower play on their own waves, and every song's wave notes find their pattern (a missing one fails silently). `rom/__tests__/extraction.test.ts`: the ROM's wave pointer table and `.wave5`'s values.

**D1 checkpoint-02 (note 287 §7–§10, 2026-12-13)** extends `overworld/d1_checkpoint.test.ts` to both Rock Tunnel floors and Lavender outdoors (the whole walk, every ladder, trainers, shut doors and edges, the Little Girl) and adds `rom/__tests__/town_map_entries.test.ts` (ROM-gated: every map's town map position and name, and the 47 order rows). ROM 9,605/9,605; no-ROM 8,993 pass / 612 skip, 419 files.

**E2 checkpoint-04 (note 355 §21–§24, 2026-12-22)** adds `main_field_pp.test.ts` (field PP UP through the real `main.ts`: the bonus on one move, the maxed-out loop, B at each menu, the save, the Max Ether bug; the PP UP and Ether prompts kept on screen under the move menu, from rendered pixels) and extends `menus/field_pp.test.ts` and the battle bag's refusal (ROM 10,580/10,580; no-ROM 9,875 pass / 705 skip, 483 files).

**E2 checkpoint-03 (note 355 §17–§20, 2026-12-22)** adds `daycare_main.test.ts` (the live Route 5 door, both exits, A on foot, the follower around clips 28 and 35), `daycare_state.test.ts`, `pokemon_transfers_daycare.test.ts`, `story/daycare.test.ts` and the ROM-gated `rom/__tests__/daycare_assets.test.ts` (ROM 10,567/10,567; no-ROM 9,862 pass / 705 skip, 482 files). They pin every deposit and withdrawal branch with "All right then, Come again." in one box, no fainted check, the level-100 EXP rewrite, the box level written before the checks, the ¥9999 cap, Daycare move learning with the PP shift, the step EXP's guards, order and `$50` cap, the returned starter's spawn one step left, the stored OT and returned status, and the optional save.

**E2 checkpoint-02b (note 355 §13–§16, 2026-12-22)** adds `main_field_evolution_screen.test.ts` (a real raster) and `main_evolution_tripwire.test.ts`, extends `main.test.ts` and `main_trade.test.ts`, and deletes `battle/evolution.test.ts` with the stand-in (ROM 10,539/10,539; no-ROM 9,835 pass / 704 skip, 477 files). They pin the stone (each of Eevee's three), Rare Candy (with a move, cancelled, not evolving) and Ricky's trade through `TryEvolvingMon`; the rendered field screen (top 12 rows blank around the picture during the movie, all 18 after `ClearScreen`, the picture drawn); one owner of the party, Pokédex and item writes; the one-frame field tileset reload and the map music; Continue with OT, moves and PP; and no stand-in strings in the source.

**E2 checkpoint-02a (note 355 §9–§12, 2026-12-22)** adds `battle/evolution_after_battle.test.ts` and real-battle cases in `main_battle_return.test.ts` (ROM 10,558/10,558; no-ROM 9,854 pass / 704 skip, 476 files). They pin `EvolveMon`'s frame schedule with the whole-screen palette's two held frames, the 72 B reads and 73 tile-offset writes, B against a held B, the forced stone, the old-list walk, a flagged fainted mon, the cancel's push/pop, and in a real battle the sounds, music, palettes, flipped pictures, the learned move and Pikachu's mood after the evolution.

**E2 checkpoint-01 (note 355 §5–§8, 2026-12-22)** adds `overworld/field_fishing.test.ts`, `main_fishing.test.ts` and the ROM-gated `rom/__tests__/fishing_data.test.ts` (ROM 10,545/10,545; no-ROM 9,841 pass / 704 skip, 475 files). They pin `IsNextTileShoreOrWater` for every tileset, the three rods' draws with their carry-ins and the Super Rod's thresholds, the no-row path with no `Random`, `FishingAnim`'s frames, the rod's OAM rows against the ROM's own bytes, the rendered rod (behind Red, 4 px up with the field) and Red's 1 px shake, the reachable shores, the bicycle case, the refusals and the hooked battle.

**D3 checkpoint-03 (note 305 §12–§14, 2026-12-16)** adds `overworld/celadon_mansion.test.ts`, `story/celadon_mansion.test.ts` and the ROM-gated `rom/__tests__/celadon_mansion_assets.test.ts` (ROM 9,962/9,962; no-ROM 9,299 pass / 663 skip, 438 files). They pin both halves of the Mansion on foot, the blocked door landings (derived from every committed map), Eevee, the old woman, the blackboard and the notebook by button, and every tileset's counter tiles.

**D3 checkpoint-04 (note 305 §15–§17, 2026-12-17)** adds `overworld/celadon_mart.test.ts`, `story/celadon_mart.test.ts` and the ROM-gated `rom/__tests__/celadon_mart_assets.test.ts` (ROM 10,043/10,043; no-ROM 9,372 pass / 671 skip, 441 files). They pin the doors, stairs and clerks on foot, the five stocks, the vending machine (money, the two boxes and row 12, 60 sounds 2 frames apart), the girl's three trades, TM18 and the Route 7 guard. `audio/sound_ids.test.ts` now fails if a preloaded sound has no PlaySound id.

**D3 checkpoint-06 (note 305 §21–§24, 2026-12-17)** adds `overworld/celadon_gym.test.ts`, `story/celadon_gym.test.ts` and the ROM-gated `rom/__tests__/celadon_gym_assets.test.ts` (ROM 10,104/10,104; no-ROM 9,429 pass / 675 skip, 446 files). They pin the walk from the cut city tree around the Gramps into the Gym, leaving over both Gym warp tiles, the three GYM `$50` trees and their regrowth, all seven trainers' sight (two engage at three steps, the `CalcDifference` quirk), Erika's win, full-bag retry and loss with music, flags and Pikachu's event-4 happiness, and the statues on `BADGE_4`. The level-50 cap stays in `battle_obedience.test.ts`.

**D3 checkpoint-05 (note 305 §18–§20, 2026-12-17)** adds `overworld/elevator.test.ts` and the ROM-gated `rom/__tests__/celadon_mart_elevator_assets.test.ts` (ROM 10,071/10,071; no-ROM 9,398 pass / 673 skip, 443 files). They pin the walk in and out of all five floors with Pikachu, both mats (on entering, after a choice, leaving over either mat), the panel by button (four rows, B and CANCEL, the restored list offset), the shake (stop and first bump on frame 9, 100 bumps 2 frames apart, background only, the announcement, the song from its start), save and CONTINUE, and the recorded warp.

**D3 checkpoint-02 (note 305 §8–§11, 2026-12-16)** adds `overworld/celadon_city.test.ts`, `story/celadon_gifts.test.ts` and the ROM-gated `rom/__tests__/celadon_city_assets.test.ts` (ROM 9,916/9,916; no-ROM 9,260 pass / 656 skip, 435 files). They pin Celadon and its four buildings on foot and by button, the shut doors, the west edge (Route 16 as scenery), the landing (41,10), TM41's island and both gifts. `test/route7_route8_test_helpers.ts` holds the shared held-input walking helpers.

**D1 checkpoint-01 (note 287 §3–§6, 2026-12-13)** adds `overworld/d1_checkpoint.test.ts` (ROM 9,568/9,568; no-ROM 8,961 pass / 607 skip, 418 files). It pins Routes 9–10 and the Rock Tunnel Pokémon Center: connections walked both ways, the fifteen trainers, the Cut tree, TM30 and the hidden items, the shut doors, the landing at (11,20) and the town map positions.

**B2 checkpoint-06 (note 182 §32–§35, 2026-12-04)** adds `overworld/route25.test.ts`, `overworld/bills_house.test.ts` and `rom/__tests__/route25_assets.test.ts` (ROM 8,629/8,629; no-ROM 8,170 pass / 459 skip, 370 files). They pin Route 25's map and its west connection (Route 24's east edge now opens), the nine header trainers' classes, parties and sights (2/3/4), both hidden items, TM19, the all-ledge sight scan, Bill's house map and toggles, Bill-as-Pokémon's two answers (state 2, outer wait), every `BillsHousePC` branch in ASM order (the two checkpoint-07 branches return no action), all of Bill's extracted texts (text 4 unused), Escape Rope's refusal and the door round trip with Pikachu.

**B2 checkpoint-05 (note 182 §28–§31, 2026-12-03)** adds `overworld/route24.test.ts` and `rom/__tests__/route24_assets.test.ts` (ROM 8,606/8,606; no-ROM 8,151 pass / 455 skip, 367 files). They pin Route 24's map, the Cerulean north connection (the east edge stays a border), the six header trainers' classes, parties and sight (4 for the grass Jr. Trainer M), the Rocket's Nugget-before-battle order with both jingles, the full-bag push-back and state 4, the (10,15) trigger gated on `GOT_NUGGET`, the loss (Nugget kept, no rematch) and the win, Damian's outer waits (unlike Melanie's) and all four gift branches, TM45, and Continue.

**Current battle audit (note 141, 2026-11-24).** Checkpoint-01 added ten
both-actor fixed-damage and Counter immunity cases in
`battle/battle_execute.test.ts` (`17651c7`). Checkpoint-02 added a live
sleep → Leech Seed → enemy attack → poison turn with intermediate HP and
used-move assertions in `battle/battle_turn.test.ts` (`08b014d`). Checkpoint-03
added two live Leech Seed Grass/Substitute failure cases in
`battle/battle_effects_composed.test.ts` (`3a2d4ae`). Each had an independent
review PASS. These were test-only checkpoints: no runtime behavior or data changed.

Checkpoint-04 added two live Haze dispatch cases in `battle/battle_execute.test.ts`
(`e39878f`), independently reviewed. They pin both acting sides' target-only
freeze cure, selected-move cancellation, stage resets, no RNG, text/animation
order and yielded frames. No production behavior or data changed.

Checkpoint-05 added `battle/battle_effects_turn_continuation.test.ts` with two
Bide initializer-to-release cases (`2734993`), independently reviewed. They pin
both acting sides' duration draw, effect-byte clear, big-endian carry, release
damage/move and enemy level swap. No production behavior or data changed.

Checkpoint-06 added two Disable producer/consumer cases in
`battle/battle_effects_hp.test.ts` (`8f8461a`), independently reviewed. They pin
both acting sides' pointer dispatch, exact hit/slot/duration draws, opposing
selected-move block and expiry. No production behavior or data changed.

Checkpoint-07 added `battle/battle_checkpoint_07.test.ts` (`238272a`),
independently reviewed. It pins a trained Rhydon's >255 Attack across CalcStats,
party loading, burn, badge boosts and stage recalculation while preserving the
stored party word. No production behavior or data changed.

Checkpoint-08 added one Lorelei selection/action case in
`battle/battle_trainer_ai.test.ts` (`2be1c48`), independently reviewed. It pins
the type-row BattleRandom draw, rejected slot and chosen Thunderbolt, then a
separate Random draw and Super Potion HP/item/count result. No production
behavior or data changed.

Checkpoint-10a added `battle/battle_vblank_random.test.ts` to pin the battle
VBlank RNG owner, carry and frame kinds. Checkpoint-10b re-recorded the Route 1
ledger in `battle_session.test.ts.snap` and updated six affected test files after
the full failure census. Luna independently reviewed the ledger and reran the
affected files, 170/170. **Verified current baseline:** ROM 7,956/7,956;
no-ROM 7,571 pass / 385 skip across 307 files. Checkpoint-11 adds a loaded
move-record census in `battle/battle_move_data.test.ts`; its full baseline is
ROM 7,957/7,957 and no-ROM 7,572 pass / 385 skip across 307 files (note 141).

**A2 checkpoint-01** adds `rom/__tests__/machines.test.ts`: the committed
`machine_data.json` and static mirror, 55 TM/HM move IDs, 50 source price
nybbles, and ROM table addresses/terminator. `static_export.test.ts` now expects
263 JSON files. Terra and Luna independently passed typecheck, focused ROM
12/12 and both full suites: ROM 7,959/7,959; no-ROM 7,573 pass / 386 skip
across 308 files. The generated manifest/checker is in note 142.

Pokémon cries (note 140) added or changed the following test files under `game/src/`.

- **Checkpoint-01 and bank-comparison repair:** `audio/sfx_jingles.test.ts` and
  `rom/__tests__/{cries_data,static_export}.test.ts`.
- **Checkpoint-02:** `audio/{cries,low_health_alarm}.test.ts`,
  `battle/{battle_audio,battle_move_anim,battle_session,battle_start}.test.ts`, and
  `rom/__tests__/cries_data.test.ts`.
- **Checkpoint-03:** `audio/pikachu_clip.test.ts`,
  `battle/{battle_audio,battle_end_helpers,battle_init,battle_intro_live,battle_intro_program,battle_pictures,battle_send_out,battle_session,battle_session_core,battle_session_trainers,battle_start,battle_trainer_ai,battle_world_composed}.test.ts`,
  `main.test.ts`, and `rom/__tests__/pikachu_pcm.test.ts`.
- **Checkpoint-04:** `audio/pikachu_clip.test.ts`,
  `battle/{battle_party_menu,battle_party_refresh,battle_session,battle_session_core,battle_session_joypad}.test.ts`,
  `{main,main_battle_stats_name,main_intro,native_dispatch}.test.ts`,
  `menus/{bills_pc,oak_speech,pokedex,status_screen}.test.ts`,
  `rom/__tests__/{pikachu_pcm,static_export}.test.ts`, and `story/{pc,small_text_handlers}.test.ts`.
  The ROM suite also updated `rom/__tests__/fixtures/later_map_text.ts`.
- **Checkpoint-05, tests recorded in §8.30 and §8.32:** `menus/bills_pc.test.ts` covers silent YES,
  the pre-cry wait, and the ordinary deposit, withdraw and release waits for two OT mismatch cases.
  `pokemon_storage.test.ts` pins the boxed species, OT ID and five-byte OT-name checks. The
  sleeping-starter check in `main.test.ts` supplies the current player's OT name.
  `menus/pokedex.test.ts` restores the side-menu hollow cursor, the seen-only data page's unknown
  measurements and hidden description, and AREA UNKNOWN.

Note 137 adds 12 host tests in `menus/foreground_preview.test.ts`. They cover pacing, visible OAM after DMA,
input, replay, stale callbacks and production isolation. Nemotron passed review with the pacing fix in `c018e7ce`.
Historical note 137 baseline: ROM 7799/7799 and no-ROM 7431 pass / 368 skip across 299 files. Build
`index-CkYsZcLD.js`, 694,681 bytes. The standalone preview is absent from that build. Use the
current battle-audit baseline above for new work.

Notes 134–136 cover the foreground runner and synthetic fixture, exact-dot OAM DMA, and the reusable program
with VBlank predictor selection. The note 136 closeout regression verifies that an already-sampled read stays
in the trace when a later dot in the same instruction faults. Keep elapsed dots and observable event order in
these tests.

Opening checkpoint-12b2c2-2c2 (note 133) adds 23 no-ROM helper-stream cases. ROM 7657/7657 and no-ROM 7289 pass / 368 skip across 294 files. The bundle stayed `index-11CGaehg.js` (694660 bytes). Ten mutations were killed by assertions. Nemotron's review passed in `b32bc2df`.

Opening checkpoint-12b2c2-2c1 (note 132) adds 85 no-ROM setup audio cases. ROM 7634/7634 and no-ROM 7266 pass / 368 skip across 293 files. The bundle changed to `index-11CGaehg.js` (694660 bytes) as expected. All 43 mutations were killed at the planned assertion counts. Grok's review PASS (`5d6919c0`).

Opening checkpoint-12b2c2-2b (note 131) adds 22 no-ROM handler timing cases. ROM 7549/7549 and no-ROM 7181 pass / 368 skip across 292 files. The bundle matched byte for byte. All 35 mutations were killed at the planned assertion counts. Grok passed the independent review in `48e4904f`.

Opening checkpoint-12b2c2-2a (note 130) adds 113 no-ROM CPU-control cases. ROM 7527/7527 and no-ROM 7159 pass / 368 skip across 291 files. The bundle hash matches the baseline, and all 29 mutations were killed at the planned assertion counts. Grok passed the independent review in `2b968cf4`.

Opening checkpoint-12b2c2-1 (Sonnet `d09c218f`, Grok PASS `64afc3ce`, note129 review) adds **344 no-ROM cases**
in `menus/intro_display_clock.test.ts`, backed by a byte-copied independent CPU/LCD capture. Full baseline:
ROM7414/7414; no-ROM7046 pass/368 skip; 290 files; unchanged bundle. Fresh reviewer execution killed all48
faults at the implementation's exact assertion counts; independent acknowledge-both-bits failed1 and was
restored. The clock has no runtime caller or play-test.

**Mutation-run handoff:** bound synchronous test loops; vitest's per-test timeout cannot interrupt an infinite
synchronous loop. Keep the runner's90-second child bound and process-tree cleanup; timeout/crash is not a kill.
Review independently with a byte-copied runner in a sibling review directory/fresh cache and separate logs;
the committed implementation caches are not fresh execution. Preserve source/test/fault hashes and restore
bytes before clean/full gates. Do not overlap mutation runs with other verification. Unit1's corrected runner
and raw68-second fresh census are in `notes/129-opening-checkpoint-12b2c2-1-review/`.

Opening checkpoint-12b2c1 (note 127 §9) adds 45 no-ROM cases: 28 in `audio/intro_music_timing.test.ts` and 17 in `menus/intro_movie_clock.test.ts`. The music helper forecasts `Audio1_UpdateMusic` for the movie's three-channel song and advances the real engine once. The clock takes an explicit 144-line edge profile and charges no handler time. Native evidence is 1309 song/idle updates, 16 vibrato branches, and six histories / 1748 object calls / 475 slices. A1–A7 fail 25, 25, 3, 2, 2, 12 and 6 of 45. C1–C9 fail 2, 10, 1, 2, 1, 1, 1, 7 and 1 of 45. Each exits 1 with only AssertionError. Files are restored. Gates: ROM 7070/7070; no-ROM 6702 pass / 368 skip, 289 files. The bundle is unchanged. Nemotron review PASS 961e1dec closes c1. There is no play-test. Parent 12b2c stays open.

Opening checkpoint-12b2b (note 126 §8) adds 60 no-ROM cases in `menus/intro_object_cpu_timing.test.ts` and names the unused instruction-cost module in the object-engine ownership census. Each step is one native instruction: its machine-cycle cost, and a store mark only on a real shadow-OAM byte store. The native fixture checks 37 streams, 5,946,600 instructions, 433,080 stores and 2,719 returns, and the same replay matches `introObjectWriteTimes`. I1–I9 each exit 1 with only AssertionError, failing 41, 37, 57, 4, 1, 34, 34, 4 and 3 of 60. Files are restored. Gates: ROM 7025/7025; no-ROM 6657 pass / 368 skip, 287 files. The bundle is unchanged. Nemotron PASS 43b56cb6 closes this checkpoint (note 126 §9). There is no play-test.

Opening checkpoint-12b2a (note 125 §8–§9) adds 45 no-ROM cases in `menus/intro_object_timing.test.ts` and updates the object-engine ownership census. They compare `introObjectWriteTimes` with a native timing fixture: 37 streams, 433,080 stores and 2,719 returns. The old traces and the 111-store kick prefix stay unchanged. D1–D10 each exit 1 with only AssertionError, failing 43, 2, 8, 4, 36, 10, 14, 2, 2 and 4 of 45. Files are restored. Gates: ROM 6965/6965; no-ROM 6597 pass / 368 skip, 286 files. The bundle is unchanged. Nemotron passed review in `63e85c8e`; independent REVIEW-XFLIP detected two AssertionError failures and was restored. The checkpoint is closed. There is no play-test.

Opening checkpoint-12b1 (note 124) is independently reviewed: 44 new resumable-write cases, 37 native streams / 433080 stores, unchanged complete-update witnesses. Reviewed baseline 6920; no-ROM 6552/368, 285 files. Timing lookahead is checkpoint-12b2a (note 125).

Opening checkpoint-12a (note 123 §8) adds 19 no-ROM cases: 11 in `audio/counted_music.test.ts` and eight in `menus/intro_movie_assets.test.ts`. One existing object-engine census case now names the unused loader. B1–B10 each exit 1 with only AssertionError, failing 1, 10, 7, 7, 3, 1, 3, 1, 1 and 1 of 19. Files are restored. Gates: ROM 6876/6876; no-ROM 6508 pass / 368 skip, 284 files. Bundle `index-DSqCF7ZE.js`, 694,404 bytes. Generated files and snapshots are unchanged. Nemotron passed review in `c8170b3a` (note 123 §9). There is no play-test.

Opening checkpoint-11 (note 122 §8) adds 53 no-ROM cases in `menus/intro_objects.test.ts`: 36 native traces, five sine sweeps and twelve named ownership tests. They compare the pure engine with a frozen cartridge oracle (36 traces, 1,280 sine calls) and do not change generated files or snapshots. A1–A12 each exit 1 with only AssertionError, failing 38, 3, 2, 3, 5, 9, 8, 2, 39, 6, 1 and 5 of 53. Files are restored. Gates: ROM 6857/6857; no-ROM 6489 pass / 368 skip, 282 files. The bundle is unchanged. Nemotron passed review in `4236ac00` (note 122 §9). There is no play-test.

Opening checkpoint-10 (note 121 §8) adds 48 cases in `rom/__tests__/yellow_intro.test.ts` (43 no-ROM, five ROM-gated) and updates two static-export inventory cases. They pin every spawn row, frameset, OAM body, auxiliary table, source PNG and cloud tilemap, both extraction paths, and three rejected pointer or count inputs. D1–D7 on the 58-case ROM target exit 1 with only AssertionError, failing 1, 3, 2, 2, 2, 3 and 2. D8's setup exits 0 after writing 218 files while the stale mirror still has 219 JSON, and the runner detects that count. Files are restored. Gates: ROM 6804/6804; no-ROM 6436 pass / 368 skip, 281 files. The bundle is unchanged. Nemotron passed review in `eef4d92c` (note 121 §9). There is no play-test.

Opening checkpoint-09 (note 120 section 9) adds 18 cases: 13 in `shooting_star.test.ts` for the cartridge's frame
digest, bars/tiles, OAM/palette waypoints, eight skip cases, hJoyLast reset and LCDC restoration; two in main for the
channel-5 SFX and a skip; three ROM cases for the OAM tables, waves and tiles. The copyright now lasts 180 frames;
Boot/main counts become 593 ticks and third 2, and audio lists include shooting_star. W1-W18 with ROM each exit 1
with AssertionError only, failing exactly 11/29/8/7/6/6/1/1/2/2/3/2/1/1/10/14/6/2 of 116 cases; files restored
byte for byte. Gates: ROM 6756/6756; no-ROM 6393 pass / 363 skip, 280 files. Grok review and the user's play-test
are pending.

Opening checkpoint-08b (note 119 §9) adds four `menus/shooting_star.test.ts` cases for the copyright's timing,
palettes/attributes, Init's cleared tilemap, the 30-tile copy span and every scanout pixel; three ROM-gated cases
pin the attribute table, palette packet/colours and string/span. Boot and main tests move to the 264-tick table,
including the two held frames and title's third-1 start; main's battle-boot comment moves too. V1–V14 with ROM
all exit 1, failing exactly 7/17/16/2/2/3/3/16/5/3/2/1/16/14 of 52 cases: AssertionError only except V14's own
`Boot.start before load` Error. Files restored byte for byte. ROM 6738/6738; no-ROM 6378 pass / 360 skip,
280 files. Grok review and the user's play-test are pending.

Opening checkpoint-08a (note 118 section 9) adds three `menus/boot.test.ts` cases for the 66-tick table, LCD state,
StopAllSounds at tick 10, transfer phase and prior-picture rendering; moves five existing main cases to the boot
path and adds one real-tick case in `main_title.test.ts` (10 dark, 53 serviced, 3 dark). U1-U11 with ROM each exit 1
with AssertionError only, failing exactly 14/14/14/2/4/1/1/2/1/2/1 of 39 cases; files restored byte for byte.
ROM 6731/6731; no-ROM 6374 pass / 357 skip, 279 files. Review and the user's play-test are pending.

Opening checkpoint-07b (note 117 section 9) adds six `menus/clear_save_dialogue.test.ts` cases for the palette hold,
LCD-on copies, text speeds and NO/YES flow; replaces main's interim chord case with four real-tick cases for entry,
both answers through Init and BIT_FAST_TEXT_DELAY; and adds the PAD_B-only mask case. T1-T17 with ROM each exit 1
with AssertionError only, failing exactly 2/1/2/1/1/5/1/2/3/2/2/1/2/2/2/1/5 of 40 cases; files restored byte for byte.
ROM 6727/6727; no-ROM 6370 pass / 357 skip, 278 files. Independent review and the user's play-test are pending.

Opening checkpoint-07a (note 116 section 9) adds one committed-data case in `rom/__tests__/title_screen_data.test.ts` for `ClearSaveDataText`, its child, the static mirror and the two symbol rows; the fixture lists both new labels to preserve the frozen census scope, and D1-D3 with ROM each exit 1 with AssertionError only, failing exactly 6/4/6 of 78 cases with files restored byte for byte.

Opening checkpoint-05 (note 114 §9) moves five census/id cases and adds 37 cases: 13 in `menus/opening_screen.test.ts`, 14 in `menus/title_screen.test.ts`, five ROM cases in `rom/__tests__/title_screen_data.test.ts`, and five in `main_title.test.ts`. They pin VRAM addressing/copies, maps and attributes, pure scanout and OAM priority, the build's frame table and pixel hashes, blink/DMA timing, and the real main/audio path through dark, held and 46 frozen ticks. Q1–Q20 with ROM each exit 1 with AssertionError only, failing exactly 12/2/12/4/2/3/2/2/2/2/4/7/1/1/2/2/1/2/2/2 of 48 cases; source restored byte for byte. ROM 6706/6706; no-ROM 6349 pass / 357 skip, 277 files. Reviewed and user-verified (note 114 §10–§11).

Opening checkpoint-06 (note 115 §6.1) removes one interim title case, rewrites two, and adds ten: six in `menus/title_screen.test.ts` (the `hJoyHeld` exits over twelve chords, A held through the build, the exit frame by frame and its pixels, the idle reset's 3,071 frames and spin, `display()` against `start()`), four in `main_title.test.ts` on main's real tick (Up+Select+B, B from the main menu with clip 1's 46 frozen ticks under the playing song, the click as `Init`, the idle reset's 104-frame fade and `Init`), and one `joyHeld` case in `input/joy_ignore_controls.test.ts`. `main_save_records.test.ts`'s `titleMenu()` holds START through the exit. R1–R23 with ROM each exit 1 with AssertionError only, failing exactly 2/2/1/1/1/7/2/1/2/2/1/2/2/2/2/2/2/1/1/3/1/1/4 of 34 cases. ROM 6716/6716; no-ROM 6359 pass / 357 skip, 277 files.

Opening checkpoint-04 (note 113 §9) moves the runtime-reader census and adds 33 cases: 3 in `core/cpu_freeze.test.ts`, 13 in `audio/pikachu_pcm.test.ts`, 11 in `audio/pikachu_clip.test.ts`, and 6 in `main_cpu_freeze.test.ts`. They cover the source-derived 45-cycle bit stream, decoding, synthesizer playback, facade register effects and waits, and real-main frozen ticks/input/play time. P1–P22 with ROM each exit 1 with AssertionError only, failing exactly 17/14/1/7/1/9/9/1/1/1/1/1/1/1/4/4/3/4/1/3/1/1 of 53 cases; source restored byte for byte. ROM 6669/6669; no-ROM 6317 pass / 352 skip, 273 files. Reviewed (note 113 §10; Grok's own mutation, reading the bit after advancing, failed 8 of 53); the user's listening test passed 2026-11-17.

Opening checkpoint-03 (note 112 §8) moves one JSON census case and adds 20 cases: six no-ROM cases check files, mirrors, shape and absence of runtime readers; 14 ROM cases check pointers, lengths, extraction and WAV bits against pret. C1–C8 with ROM fail 14/9/5/9/2/9/5/2 cases respectively, AssertionError only; files restored. ROM 6636/6636; no-ROM 6284 pass / 352 skip, 269 files. Review pending.

Opening checkpoint-02 (note 111 §8) moves one image census case and adds nine ROM cases: six compare the new images with pret, and three pin the copyright run, Game Freak layout and star tiles. P1–P7 with ROM fail 3/3/2/2/3/1/1 cases respectively, AssertionError only; files restored. ROM 6616/6616; no-ROM 6278 pass / 338 skip, 268 files. Review pending.

Opening checkpoint-01 (note 110 §13) moves three census cases and adds 17: 13 ROM cases verify the three Audio 3 headers, IDs, pointers, decoded ASM commands and return updates, and four no-ROM cases verify channel, return and absence from preload and IDs. O1–O6, with ROM, fail 5/7/2/1/4/1 cases respectively, AssertionError only; files restored. ROM 6607/6607; no-ROM 6278 pass / 329 skip, 268 files. Review pending.

V5g3 checkpoint-04 (note 109 §8) adds two no-ROM cases in `audio/index_map_music.test.ts`: `caught_mon` resolves to Audio 2's jingle or Audio 1's `turn_off_pc` by the current bank, with CHAN5 holding `$9A`; `dex_page_added` resolves to its Audio 2 file or plays nothing in a town with one unmapped-pair warning. Requests await the first fetch and use bounded activity waits because battle drums keep CHAN8 busy. No existing cases move. S1–S2 each exit 1 with only AssertionError, failing exactly 2 and 1 of 35 cases; source restored. ROM 6590/6590; no-ROM 6274 pass / 316 skip, 268 files. Data and snapshots unchanged. Reviewed (note 109 §9). No play-test.

V5g3 checkpoint-03 (note 108 §9) moves four census/id cases and adds seven: four in new `menus/town_map.test.ts` pin silence, A/B's tink and close, Up/Down's tink and wrapping, and directional priority with A/B; two in `overworld/simulated_player.test.ts` pin one ledge sound on the arming pass, no collision or repeat through landing, and a plain wall's collision sound; one in `audio/sound_ids.test.ts` pins both ids' bank rows. R1–R9 run with the ROM on 199 cases, each exit 1 with only AssertionError, failing exactly 1/1/1/1/3/6/3/1/2. Baseline ROM 6588/6588; no-ROM 6272 pass / 316 skip, 268 files. Data and snapshots unchanged. Reviewed (note 108 §10); the user's play-test is pending.

V5g3 checkpoint-02 (note 107 §8) moves two census cases (211 JSON; `ledge` is unused) and adds six: four ROM cases pin the header/id/pointers, both banks' decode, every ASM command and update-17 return; two no-ROM cases pin channel 5, the return and absence from preload/ids. Q1–Q6 run with the ROM and each exit 1 with only AssertionError, failing exactly 5, 5, 2, 1, 4 and 1 cases. Setup adds only `ledge.json` and its static mirror (211 JSON, 952 generated files); both hashes match the manifest. ROM 6581/6581; no-ROM 6265 pass / 316 skip, 267 files. Bundle and snapshots unchanged. Reviewed (note 107 §9). No play-test.

V5g3 checkpoint-01 (note 106 §5, §9) adds `overworld/map_change_sound.test.ts`: two cases pin tile $0B, FACILITY/CEMETERY exceptions and all 83 committed warps through real `GameMap` tiles (19 doors; the 18 former destination-guess mismatches now GO_OUTSIDE). Four new main cases exercise warp dispatch through the test-only `mainTest.handleOverworldAction` binding. Two existing outdoor-classification cases now read the unchanged `map.ts` set. H1–H5 each exit 1 with only AssertionError, failing 3, 1, 1, 1 and 6 of 109 cases. Baseline ROM 6575/6575; no-ROM 6263 pass / 312 skip, 267 files (one new file). Data/snapshots unchanged. Reviewed (note 106 §10); the user's play-test is pending.

V5g2 (note 105 §5, §9) moves three facade cases to spy on `installSfx` and lets each PC sound finish before the next priority request. Eight new no-ROM cases pin START plus A on separate channels, same-channel lower/equal priority and restart, CHAN8 priority, reverse-walk partial clear, named collision activity and music-request id clearing (six facade cases), plus the shared empty-channel/id and CHAN8 drum-boundary rules (two cases). G1–G9 each exit 1 with only AssertionError, failing 3, 8, 1, 4, 3, 1, 1, 3 and 6 of 74 cases. Baseline ROM 6569/6569; no-ROM 6257 pass / 312 skip, 266 files. Battle ledgers, snapshots and data unchanged. Reviewed (note 105 §10); the user's play-test is pending.

V5g1 checkpoint-03 (note 104 §5, §9) retires two tests of the removed battle text-sound methods, moves three cases to the shared id/table domain, and adds three: a real-runner/owner case for command id versus bank body and missing/inherited inputs; a refs-derived `TextCommandSounds` id table; own-key lookup and the bank-$08-only $98 row. D1–D8 run with the ROM on 176 cases and fail 1, 5, 6, 1, 3, 3, 1 and 8 cases respectively; only D2 allows both AssertionError and Error, because the changed beep also mismatches an existing whole-battle snapshot without writing it. All other errors are AssertionError. Baseline ROM 6561/6561; no-ROM 6249 pass / 312 skip, 266 files. Snapshots/data unchanged. Reviewed (note 104 §10); the user's play-test is pending.

V5g1 checkpoint-02 (note 103 §5, §9) moves four existing cases and adds eight: four no-ROM cases for bank-specific SFX lookup, Audio 4 default and committed table entries; three real-facade cases for preloaded Audio 3 SAVE at update 37 versus Audio 1 at 40, the PC copies/shared sounds and unmapped pairs warning once without playback; one ROM case recomputes the complete `SFX_FILES` table. C1–C11 run with the ROM on 198 cases and each exit 1 with only AssertionError, failing 7, 2, 3, 1, 1, 4, 4, 2, 1, 3 and 4 cases. Baseline ROM 6560/6560; no-ROM 6248 pass / 312 skip, 266 files. No data or snapshot change. Reviewed (note 103 §10); the user's SAVE play-test is pending.

The battle-prompt checkpoint (note 102 §5, §9) moves one existing options assertion and adds five no-ROM cases across `battle_party_menu.test.ts`, `battle_send_out.test.ts` and `battle_party_refresh.test.ts`: the typed menu message in the opening, redraw and retained prompt; reset by `show()`/field `open()`; PKMN overriding a stale BATTLE byte, including the state-backed $D07C binding; faint replacement and SHIFT printing `PartyMenuBattleText` through retries. Full opening remains C+24 and GoBack R+18. B1–B13 each exit 1 with only AssertionError, failing 2, 2, 1, 1, 1, 3, 2, 1, 2, 5, 1, 2 and 1 cases. Baseline ROM 6552/6552; no-ROM 6241 pass / 311 skip, 266 files. No snapshot or data change. Reviewed (note 102 §10); the user's play-test is pending.

V5g1 checkpoint-01 (note 101 §4, §8) moves two existing cases (the unused-SFX census and 210-file static JSON census) and adds 21: thirteen ROM cases pin Audio 3's three differing headers, channel pointers, decoded ASM bodies, committed JSON, return updates and the complete set of differences; seven no-ROM cases pin the three pairs' real-rig timing/channels and their absence from preload/ids; one no-ROM witness pins both extractor name lists. P1–P9 run with the ROM and each exit 1 with only AssertionError, failing 5, 7, 5, 7, 2, 1, 5, 1 and 4 cases. Six generated files match their manifest and reproduce on a second setup. Baseline ROM 6547/6547; no-ROM 6236 pass / 311 skip, 266 files. Bundle unchanged; data only. Reviewed (note 101 §9).

V5f checkpoint-03c (note 100 §5, §9) retimes 43 existing cases across six test files and adds four no-ROM cases in `menus/status_screen.test.ts`: three BG portions pin battle-owned S+15..16 held frames, S+29 read and an unarmed field counter; the fourth pins field ownership ignoring the caller's `held` argument. The host cases cover START's party, Bill's PC under the actual script dispatch and battle PKMN, including one palette command and its installed palette names. No snapshots change. N1–N14 each exit 1 with only AssertionError, failing 10, 20, 1, 9, 46, 6, 7, 4, 4, 4, 7, 3, 10 and 1 cases. Baseline ROM 6526/6526; no-ROM 6228 pass / 298 skip, 266 files. Reviewed (note 100 §10); the user's play-test is pending. 03b's play-test is still unrecorded.

V5f checkpoint-03b (note 99 §5, §9) retimes seven existing cases and adds six no-ROM cases in `battle_party_menu.test.ts` and `battle_send_out.test.ts`: each of the three BG portions pins GoBack's two held frames at R+5..6 and first read at R+18, shared palette ownership, retained refusal text, prompt timing and faint-replacement retries. No snapshots change. M1–M11 each exit 1 with only AssertionError, failing 9, 3, 3, 12, 13, 9, 9, 11, 6, 7 and 19 cases. Baseline ROM 6522/6522; no-ROM 6224 pass / 298 skip, 266 files. Reviewed (note 99 §10); the user's play-test is pending.

V5f checkpoint-03a (note 98 §4–§5) retimes the full party opening to reveal C+21 and first read C+24 in START, field medicine, battle PKMN, SHIFT/faint and the existing battle-medicine hold. Twelve new no-ROM cases: six battle-owned openings in `party_menu_opening.test.ts`, three medicine phase cases in `battle_item_medicine_env.test.ts`, and three send-out phase cases in `battle_send_out.test.ts`. Nine existing whole-battle snapshots each gain one pair of held frames; payloads, audio and final state are unchanged. L1–L15 each exit 1 with only AssertionError, failing 12, 11, 31, 24, 9, 9, 7, 21, 3, 3, 7, 3, 4, 9 and 4 cases. Baseline ROM 6516/6516; no-ROM 6218 pass / 298 skip, 266 files.

V5f checkpoint-02 (note 97 §4) moves two cases in `menus/bag.test.ts` (the USE/TOSS B list from R+11 to R+16, and the Town Map return's border to R+5) and adds 27 no-ROM cases: 24 in `menus/bag.test.ts` (eight ordinary returns times three starting portions) and 3 in `main.test.ts` (idle offsets through START, ITEM, USE/TOSS, then B). K1–K12 each exit 1 with only AssertionError, failing 27, 28, 29, 25, 4, 30, 29, 27, 4, 4, 15 and 1 cases. Baseline ROM 6504/6504; no-ROM 6206 pass / 298 skip, 266 files.

V5f checkpoint-01 (note 96 §5) adds `core/vblank_hold.test.ts` (3 cases: exactly two held frames,
non-consuming peeks/restart, and reset). Seventeen existing cases move in six files:
`menus/start_menu.test.ts` (2), `main.test.ts` (7), `menus/bills_pc.test.ts` (2),
`story/pc.test.ts` (3), `menus/field_medicine.test.ts` (2), and
`menus/field_medicine_input.test.ts` (1). J1–J17 witness the hold, VBlank/Random suppression,
return waits and transfer thresholds (§6). The review adds one `main.test.ts` case: a held frame still adds wall-clock play time (note 96 §11).

V5e checkpoint-02 (note 95 §17) adds 36 cases: `battle/species_display_name.test.ts` (1),
`battle/evolution.test.ts` (8), `battle/battle_live.test.ts` (2), `menus/field_medicine.test.ts` (1),
`main.test.ts` (7), `menus/party_menu.test.ts` (4), `menus/status_screen.test.ts` (3),
`menus/bills_pc.test.ts` (1), `pokemon_transfers.test.ts` (6), and `save_records.test.ts` (3).
Sixteen existing cases are adjusted in eight files: `main_battle_stats_name.test.ts`,
`save_records.test.ts`, `battle/{battle_live,battle_live_sessions,battle_monster_names,evolution}.test.ts`,
and `menus/{field_medicine,list_menu}.test.ts` (§17.1). K1–K23 witness defaults, record boundaries,
evolution names, menu printing and version-1 migration (§18). The review adds one `save_records.test.ts` case: a version-1 nickname of `''` stays empty in the party and the box (note 95 §23).

`battle/species_display_name.test.ts` (V5e checkpoint-01, note 95 §5) adds five cases for all 151 names, the three differences, invalid dex ids, the shared frozen table and once-only loading. Four added cases cover the Pokédex and field status page 2; six existing files are adjusted as listed in §5.1. H1–H10 are the mutation witnesses.

`overworld/tile_pair_collision.test.ts` (V5d checkpoint-01, note 94 §4): 36 cases, 33 no-ROM and 3 ROM-gated, pin the eleven rows and symmetric collisions, exhaustive ROM routine equivalence and its pointer slip, real-main movement and tile placement, and the absence of `$2E` in Viridian Forest. G1–G11 are the mutation witnesses.

`overworld/hidden_event_facing.test.ts` (V5c checkpoint-06, note 93 §26 and §28): 11 no-ROM cases. The review adds a first-row witness for duplicate coordinates (review mutation R1). Three pin every ROM hidden event on today's maps at pret's coordinates and in pret's order, `facing` only on the rows whose routine reads the player's facing, and the TV's two rows with no facing. Seven, on the real maps and collision, pin Red's PC from any facing; Blue's House bookcases from below, from the right and from the left; Oak's e-mail from the side returning nothing even with a sprite on that step, and that sprite answering where no event is in front; the Pokécenter PC and the Gym statues answering facing up only; both bench guys from the right with no other standable side; the TV from every side. `main_intro.test.ts` expects `'up'` on both New Game paths. `extraction.test.ts` expects the three catch-demo keys absent. `text_decoder.test.ts` puts those three keys back before hashing the pre-A5a baseline and asserts they are absent. E1–E8 are the mutation witnesses. Baseline: ROM **6388/6388**; no-ROM **6093 pass / 295 skip**, 263 files.

The checkpoint-05 review (note 93 §24) added an eighth `main_daisy.test.ts` case: passes inside Blue's House and on Route 1 with the Town Map swap nothing (reviewer mutation R1). Baseline ROM **6377/6377**; no-ROM **6082 pass / 295 skip**, 262 files.

`story/pallet_daisy.test.ts` (V5c checkpoint-05, note 93 §22): 8 no-ROM cases pin the swap's order (event, hide, `UpdateSprites`, show, `UpdateSprites`) and that a second pass does nothing; four rows that do nothing (no Town Map, never entered Blue's House, neither, the Oak scene not over); `DAISY_WALKING` already set; the preamble in any state and `.next` only in the Daisy state; the swap pass skipping `.next`. `main_daisy.test.ts`: 7 no-ROM cases through the real main pin the entry event set by the first pass in the house and not by the load or by Pallet; the scripts running with a door step pending and not on a moving pass; leaving with the map swaps on the arrival pass; leaving without the map; the house afterwards; save and CONTINUE; a pre-05 save with and without the map. D1–D16 are the mutation witnesses. Baseline: ROM **6376/6376**; no-ROM **6081 pass / 295 skip**, 262 files.

`overworld/toggleable_objects.test.ts` (V5c checkpoint-03a/03b, note93 §12/§16): 11 no-ROM cases pin pret's toggle constants, New Game's 32 bytes, bit layout, map lists and lookup, save byte validation and round-trip, and migration against a frozen copy of the prior story rules for all 128 event combinations. `story/story_toggles.test.ts` adds two cases checking flags after every real story command; `main_toggles.test.ts` adds six cases for startup, New Game, save, CONTINUE and migration. S1–S18 are mutation witnesses. The 03b review added one `oaks_lab.test.ts` case: a hidden rival is not moved to the post-starter place (R1). Baseline after checkpoint-04: ROM **6361/6361**; no-ROM **6066 pass / 295 skip**, 260 files.

`rom/__tests__/map_object_ids.test.ts` (V5c checkpoint-02, extended in checkpoint-04, note93 §9/§19): six no-ROM
cases compare all 106 NPCs on 30 maps with pret's `object_event` lists, in ROM order, including movement bytes.
The four objects that checkpoint-02 dropped (`prof2`, `daisy_walking`, `rival1`, `rival2`) are present and start
hidden. A bad WALK/STAY combination throws with the map and object number. O1–O3 covered the checkpoint-02
extractor. Baseline: ROM **6361/6361**; no-ROM **6066 pass / 295 skip**, 260 files. The toggle model reads `objectId`.

`rom/__tests__/toggleable_objects_data.test.ts` (V5c checkpoint-01, note93): four cases,
two no-ROM and two ROM-only, pin all 239 rows against pret's ASM, map-first indices,
the four named maps and unused copies, the static mirror, ROM reproduction and fail-loud
state/object/terminator/pointer checks. N1–N6 cover ON/OFF, null pointers, truncation,
object zero, state validation and row alignment. Baseline: ROM **6333/6333**; no-ROM
**6039 pass / 294 skip**, 256 files. The new JSON has no runtime reader. The review added a fifth, ROM-only
case: a map pointer on another map's row throws (reviewer mutation R1). ROM **6334/6334**; no-ROM 6039 / 295.

`main_battle_return.test.ts` (V5b checkpoint-01, note 92): six no-ROM cases pin ten white
frames, three eight-frame palette steps, the map song at D+10, sprite refresh at D+34,
first joypad pass at D+36, held-direction blocking, drawn shades and script resumption.
M1–M8 cover timing, palette selection, music order, sprites, script continuation, shading
and input reads. The three map-music cases in `main.test.ts`, three return cases in
`main_battle_switch.test.ts` and the three catch-demo cases' shared helper now wait out
the return, as listed in note92 §4.2. Baseline: ROM **6329/6329**; no-ROM **6037 pass /
292 skip**, 255 files.

`battle/battle_type_chart_live.test.ts` (V5a checkpoint-01, note 91): six no-ROM cases
pin the four Psychic-defender rows, all 14 Psychic species headers, wild Abra, trainer
Slowpoke, player Alakazam and the AI lookup, plus both Ground → Fire/Rock rows.
M1–M5 cover the two type conversions, defender lookup, damage-loop continuation and AI matching.
Baseline: ROM **6323/6323**; no-ROM **6031 pass / 292 skip**, 254 files.

`overworld/overworld_random.test.ts` pins the page owner's ADC/SBC, exit borrow, battle
attachment boundary and absence of production `Math.random`. Overworld/main/story tests use
`pinOverworldRandom(byte)` from `src/test/overworld_random_pin.ts`: every call returns that byte
and both retained bytes equal it. Global setup unpins after each case. Battle no-Math.random
spies remain. Injected movement callbacks accept `(carryIn: 0 | 1) => number`.

**Timing rule (#90, note 73):** one 30 s timeout in `vitest.config.ts`; never a per-test,
per-suite or per-hook timeout; a wall-clock assertion takes the best of N samples. Each full
gate runs once at default workers. A timeout or wall-clock failure stops the slice; note 72
§11.16's re-run-alone fallback is retired.

`suite_timeouts.test.ts` pins the running task's 30,000 ms default and scans every test file's
AST for local timeout arguments/options, including chained cases, suites and hooks. The cached
render case retains its 1 ms budget and title, using the best of ten renders after warm-up.

`renderer/screen_model.test.ts` (screen-model merge checkpoint-01, note 86): 18 no-ROM cases for the unused shared core. `TileMap` covers both copies, bounds, `fill`/`fillShown`, a disabled transfer, each third without a tick, and the destination writer. `VideoCopyQueue` covers frame counts 49, 30, 3 and 8, both restore values, the LCD-off path and the busy guard. `captureTextBox` covers the no-op cases and the border/interior cells. Nothing imports `screen_model.ts` until checkpoint-02. Eight mutations (`notes/86-screen-model-merge-checkpoint-01/grok-mutation-M*.log`) each failed as an AssertionError and were restored. Totals: ROM **6149/6149**, 244 files; no-ROM **5872 pass / 277 skip** (231 passed / 13 skipped files). Bundle unchanged, `index-CW6CErI9.js`, 670,718 bytes.

`battle/battle_run.test.ts`:15 odds/session cases cover draw-free escapes, one BattleRandom
compare, pinned worked/equality/failure examples, attempt256, no Math.random and the exact
post-failed-RUN enemy stream. `battle/run_retirement.test.ts`: two cases record all11 old
run.test.ts rows (verified before deletion), require old files/wrapper absent and enabled
named replacements. Five mutations fail plainly; note72 §10.28. Old snapshots are unchanged.

`main_battle_stats_name.test.ts`: six no-ROM real-main/raster cases cover default Nidoran♀/♂
STATS names, GetMonName WRAM/tail and page2-only timing, a nickname, unchanged field START,
and a complete-battle control with pending Pay Day42. Four mutations fail plain assertions;
the control masks only CD6D–CD77/D11D and proves every other WRAM cell/frame unchanged.
No old snapshots change. Evidence: note72 §10.27.

`main_move_names.test.ts` and `battle/move_names_format.test.ts`: four no-ROM cases cover
the user's real-main/raster FIGHT entry, all165 MoveNames glyphs and ledger-host names,
FormatMovesString's GetName/WRAM writes, and real SELECT swap/redraw. Four mutations fail
plain assertions. The52 existing snapshot updates are audited as permitted WRAM only,
with identical frames/rolls/audio/screens/outcomes; note72 §10.26 lists every snapshot.

`main_follower_palette.test.ts`: four no-ROM cases use real main map entry and the real renderer
with the raster canvas. They check the player's and follower's drawn palette colours after
Route2 → Pewter connection, Pewter → Pokécenter warp, CONTINUE in Pewter, and NEW GAME.
The connection's omitted follower reload fails a plain pixel assertion (note72 §10.25).

`battle/battle_session_catch.test.ts`:12 no-ROM cases drive start/tick with two-frame presses
and output mocks. They cover both not-loaded homes before the separate loader, its exact
fetch/asset census and shared page, new/owned catches, exact11-byte typed/NO/empty names,
both Bill transfer messages, audio/flags/palettes, and abort during naming/dex/STATS.
An explicit nonzero animation seed at the battle menu makes the dex pop observable before
EndOfBattle restores the map value. All14 catch mutations fail plain assertions; the one
added naming-screen re-show case catches08e's counter-reset escape. Note72 §10.17.

`menus/naming_screen.test.ts` and `menus/pokedex.test.ts`:21 no-ROM cases, authored on the
pre-edit tree. Ten old-mode cases pin labels, caps, keys, sounds, list/side/data/area exits
and three full-trace SHA256 values; eleven new-entry cases cover the nickname buffer/header,
caller sound and single-species ownership/load/close/reset contracts. The complete files are
unchanged after screen edits. PKMN_SCREEN_BASELINE=1 defers only new API cases for the recorded
old-tree run; ordinary runs execute all21. `battle/battle_session_stand_ins.test.ts`:two cases
close08d's abort-detach and bag-write gaps. All15 mutations fail plain assertions. Note72 §10.16.

`battle/battle_session.test.ts`:18 no-ROM cases through the unused session API and real input,
frame/HRAM and injected real audio engines. Win pins Tackle123/EXP8024 and the audited counted-DIV ledger;
blackout, RUN, random retention, exact-owner teardown, engine-clock and108-frame animation controls,
finish guard and session-level text sounds. Real TrainerAI returns zero-frame/carryfalse on every
wild call; the permitted replacement trainer case runs Misty's X Defend in a real battle, pinning
its counter decrement, DEFENSE stage, text and live environment. First load with main ready
pins45 fetches (including08d's flute) and358 image decodes, each once. B-only scroll confirmation, all three printer
speeds, host waits, victory stop order and exact restored map bytes close08a's check gaps.
`battle/battle_session_core.test.ts`:eight no-ROM cases pin cycle-counted DIV, reset/replay,
the bounded frozen-clock damage retry, node-import census, all24 committed maps and unknown
tileset rejection, plus53 once-only fetches on cold startup (A5f checkpoint-03 adds ball_toss and tink). The session suite also bounds an
actual old-clock battle in randomizeDamage and proves its counted-clock replacement finishes.
08a's18 mutation proofs are in note72 §10.12;08b's12 plain proofs and snapshot audit are in §10.13.
`battle/battle_session_trainers.test.ts`:10 no-ROM cases and one ROM case cover the world-keyed
adapter, SET/SHIFT Forest wins, NO at the real switch prompt, rival loss/win, end-text bit and
sound-wait ordering, the pure saved-label selector, SaveTrainerName's @-bounded copy and all47
ROM name-pointer rows. The8 required08c mutations plus08a's carry-false-stub mutation fail plain
assertions; evidence in note72 §10.14.5 onward. No snapshots changed.
`main_battle_pics.test.ts`:12 no-ROM cases drive real main/session input with the raster rig.
They pin send-out stages and waits, back/front pic pixel hashes, flipped columns, both slide-offs,
ball hide/show and transfer timing, toss selection and trainer block sound order. Outcome-sensitive
cases own a fixed frame4 DIV clock. Note72 §10.24 records the mutation proof and ledger controls.
A5f checkpoint-03 updates exactly section 16.4's seven cases in three files: Master Ball 264 frames,
breakout 318, Great Ball 94, trainer block 76, and the ghost's deliberate throw after 37 frames.
Shakes consume wNumShakes to 0; final POOF needs a VBlank before the picture hash. Cue/sound order
is pinned. The session loader expects ball_toss and tink; cold startup is 53 fetches. Counts stay
6169 ROM / 5887 no-ROM + 282 skipped, 245 files. X1-X3 each caught by an AssertionError
and restored (note87 section 17); bundle index-acc-zS92.js, 671,418 bytes, SHA256
cc506c53907b1160fc51be5517a46d5e01ecccdccc57914275298312066931b4. Awaiting Claude's review.

**A5f checkpoint-04** (note 87 §20) makes the catch demos run as real battles: `battle_bridge.ts` gains
`battleType` in `BattleWorld` and writes `wBattleType`; `battle_live.ts` adds a `demo` encounter kind;
`script_controller.ts` sets `scriptBattlePending` for the `catchDemo` command; `main.ts` builds the
demo encounter and calls `beginBattleEntry` with it, starting a real session. New tests:
`battle_live.test.ts` gains one case (demo worlds, unknown species throws, bridge writes 4, 1, 0);
`main_catch_demo_battle.test.ts` (new, 3 no-ROM cases) drives Oak's demo (empty party, caught,
nothing kept, script resumes) and the old man's demo (with/without `INITIAL_CATCH_TRAINING`,
`ItemUseBallText04`/`05`, party/box/bag unchanged, seen gains enemy, owned doesn't, `wBattleResult = 2`,
script resumes once). `main_battle_transition.test.ts` changes its four demo rows to take the normal
battle path (state `battle` at last transition tick, session already started, `frame - e = duration + 2`,
no `loadBattleSprite` calls). No snapshot changes. Totals: 6173 ROM / 5891 no-ROM + 282 skipped, 246
files. Bundle `index-CNkqeDax.js`, 669,177 bytes, SHA256 `81bc7f4fd765001e597cd91841b1810ce9a4099b98c20fb881931290dae19fb6`. Y1–Y4 each caught by an AssertionError and restored (note 87 §20.6).

`battle/battle_session_menus.test.ts`:16 no-ROM cases use start/tick and two-frame key holds,
with renderer/menu_render/party_icons output mocks. Item0 pins full-length end-name decoding
and exact Misty handoffs. Cases cover Potion, fresh bag bytes/reopening, two uses and successive
sessions, Ether, X ATTACK, flute, voluntary/forced switch, STATS, own-owner AlreadyOutText beep,
abort lifecycle/cleanup and the08f ball stop. All10 menu mutations plus both item0 mutations
fail plain assertions. Evidence and gate timing fallback: note72 §10.15.
`text/textbox_sound_owner.test.ts`:two default-port compatibility cases pin
facade sound/wait/beep behavior; existing text/menu/overworld suites remain unedited.

`battle/battle_item_medicine_env.test.ts` also pins08a item0: a stale reserve row must
freeze byte-authoritative HP/status/pixels before the inner menu's own refresh. Its row override
assertion catches07c mutationg (SLP/43px versus null/12px). Note72 §10.12 records the failing-first
mutation proof and the separate, uncommitted-as-test text/audio boundary probe.

`battle/battle_party_refresh.test.ts`: 21 no-ROM cases for the in-place, changed-field-only party
cache refresh, unchanged RAM/RNG, error propagation and low-level import census; byte-first EXP,
medicine, PP, move-learning and catch writers; send-out, both use-item entries and the state-aware
party binder, including defrost/flute and STATS. Pidgey selection pins internal$24 on SWITCH,
STATS, AlreadyOut and NoWill. `battle_world_composed.test.ts` also pins Route1's cached EXP8024
and full decoded-record equality. Note72 §10.11 holds the 14 plain-assertion mutation proofs and
the audited26 mirror-only golden updates with their old-writer control proof.

`battle/battle_whole_trainer_ai.test.ts`: 14 real-loop trainer histories (T1–T7) and own reviewed snapshots.
RIVAL2 Potion/cap/threshold/count-zero, BROCK Full Heal/no-post-wait/retained speed, JUGGLER switch/write-back/
SHIFT/FF reload, MISTY X Defend, thrash gates, LORELEI Dewgong scoring/encouragement and stale Counter with its
control. Explicit text, tagged RNG, counts, animation, WRAM, Delay3 and end-reset assertions run independently
of snapshots; `PKMN_SKIP_SNAPSHOTS=1` bypasses only this new suite's comparisons for mutation audits.

`battle/a5c3e_retirement.test.ts`: four executable manifest checks for all 8 legacy catch and 10 trainer-AI
cases, the six stale math titles, and the exact non-test importer/barrel census (AST, resolving aliases and
namespace access). Records A5c3f's dispositions; retires nothing. Class-data getters survive;
checkpoint-11e removes the obsolete `TrainerMoveSelection` type/import rows. Replacement titles must be unique and enabled. Note71 §10.19.

**A5c3f checkpoint-11e** adds one `battle_screen.test.ts` palette pin: party palette names/colours
installed before the first yield, 2 held + 3 serviced frames, and no LCD-off yields. Ten tests of
retired code are removed under note 72 §11.94; §10.32 lists them and all four caught mutations.

**A5e checkpoint-02** adds `battle/battle_intro.test.ts` (6 plain-assertion cases) for the unused `prepareSilhouetteBackground`
helper (LCD-off HUD load + 32-stride BG0 copy; note 75 §5). Six mutations, each caught by an AssertionError
(`notes/75-a5e-checkpoint-02/check-mutations.ps1`). Baseline after it: 5990 ROM / 5733 no-ROM + 257 skip.

**A5e checkpoint-03a** adds `battle/battle_intro_scroll.test.ts` (8 plain pixel-assertion cases) for the renderer's new
default-null `scxAfterSplit` lower-band scroll (three-band scanout; note 76). Seven mutations, each an AssertionError
(`notes/76-a5e-checkpoint-03a/check-mutations.ps1`). Codex checked it independently, including an eighth mutation
of the body band's LY95 endpoint (note76 §7). Baseline: 5998 ROM / 5741 no-ROM + 257 skip.

**A5e checkpoint-03b** adds `battle/battle_intro_program.test.ts` (21 plain-assertion cases) for the unused
`battleSilhouetteIntro` Program and `BattleIntroTiming` raster barriers (note 77). Eighteen mutations, each an AssertionError
(`notes/77-a5e-checkpoint-03b/check-mutations.ps1`). Codex checked both commits, all18 mutations and an additional
omitted hSCY reset (note77 §9). Baseline after 03b: 6019 ROM / 5762 no-ROM + 257 skip.

**A5e checkpoint-04a** adds `battle/battle_intro_raster.ts` and `battle/battle_intro_live.test.ts` (14 cases) and amends exactly 7 of the 21 cases in `battle_intro_program.test.ts` (note 79 §4.5): DisableLCD's deferred VBlank is one serviced frame, the 72-iteration case is 97 serviced, and the picture cases are 99 (type 4) and 96. Nine mutations, each an AssertionError (`notes/79-a5e-checkpoint-04a/codex-mutation-*.log`), restored byte-for-byte. `BattleHost.bindRaster` is on the live host and has no production caller. The timing module and the capture stay off the bundle. Baseline: 6033 ROM / 5776 no-ROM + 257 skip, 239 files. Bundle `index-pI5Lpy08.js`, 655,527 bytes, SHA256 `a0def68851987c469f8e45945800ccfe2805f8ace56289c2f624cb9f2fd46106`. No visible intro play-test. Accepted by Claude with independent gates (note 79 §7).

**A5e checkpoint-04b** (note79 §9): five new cases cover dark host boundaries (bound/unbound), timing
refusals, LCD-off/blank capture, the exact two-dark-frame Program span and production session composition.
The production case pins raster lifetime, two dark ticks, three white presentations and the last slide's
captured upper rows. Intro pixel comparisons report the first differing byte. Init/start/Route1/opening
snapshots were updated only after passing audits; seven mutations have plain AssertionError witnesses.
The session inherits the transition's black registers (§8.14), and ImageData gets an ArrayBuffer copy
(§8.13). Final gates: 6038/6038 ROM; 5781 pass / 257 skip no-ROM; 239 files, default workers.
Awaiting Claude's review and the user's play-test.

**A5e checkpoint-05** adds `rom/__tests__/battle_animations_data.test.ts` (14 cases; 3 without the ROM) and changes `rom/__tests__/battle_end_data.test.ts` (`ball_poof` joins `sounds`, +2 ROM cases), `rom/__tests__/static_export.test.ts` (196 → 198 JSON) and `audio/sfx_jingles.test.ts` (`ball_poof` joins the unused list). Data only: `battle_animations.json` and `audio/sfx/ball_poof.json`. Six mutations, each an AssertionError (`notes/80-a5e-checkpoint-05/grok-mutation-M*.log`), restored byte-for-byte. Totals: 6054/6054 ROM; no-ROM 5784 pass / 270 skip; 240 files. Bundle unchanged (`index-JN4Ut5jo.js`, 659,202 bytes). Accepted by Claude (note 80 §6). No play-test.

**A5e checkpoint-06a** adds 3 ROM fail-loud cases to `rom/__tests__/battle_animations_data.test.ts` (an empty sub-animation header, a pointer outside the bank, a 41-tile frame block) and changes only the title of the unused-SFX case in `audio/sfx_jingles.test.ts`. Each sub-animation gains `pointer` and `address`. Five mutations, each an AssertionError (`notes/81-a5e-checkpoint-06/06a-mutation-N*.log`), restored byte-for-byte. Totals: 6057/6057 ROM; no-ROM 5784 pass / 273 skip; 240 files. Bundle unchanged. Accepted by Claude (note 81 §7). No play-test.

**A5e checkpoint-06b** adds `battle/battle_subanimation.test.ts` (27 no-ROM cases). The player is unused, and no existing test changes. Ten mutations, each an AssertionError (`notes/81-a5e-checkpoint-06/06b-mutation-P*.log`), restored byte-for-byte. Totals: 6084/6084 ROM; no-ROM 5811 pass / 273 skip; 241 files. Bundle unchanged. Accepted by Claude (note 81 §10; reviewer mutation R2 caught). No play-test.

**A5e checkpoint-07** wires `moveAnimation`'s ON branch to that player for `POOF_ANIM` only. `battle_move_anim.test.ts` renames the Amnesia snapshot (the value is unchanged) and adds the Rest, ON poof, OFF poof, and stale-type cases. `battle_session.test.ts` adds the ON Route 1 send-out against OFF. The cold-start census goes from 49 fetches to 51 (`battle_animations.json`, `audio/sfx/ball_poof.json`); session decodes go from 358 to 359 (`gfx/battle/move_anim_0.png`). Eight mutations (`notes/82-a5e-checkpoint-07/07-mutation-Q*.log`), restored byte-for-byte. Q1's Route 1 session failure is a snapshot mismatch; every other failure is an AssertionError. Totals: 6089/6089 ROM; no-ROM 5816 pass / 273 skip; 241 files. Bundle `index-KIV9XXwR.js`, 664,311 bytes, SHA256 `7f35ecdda3d7b509bc4642557393030b7716b7ea05f79ff89ae55d6e1d34e421`. Accepted by Claude (note 82 §8; reviewer mutation R1 caught). User play-test passed 2026-11-05 (note 82 §9).

**A5e checkpoint-08a** adds `minimizedMonSprite` to `battle_animations.json`: the five `MinimizedMonSprite` rows `[24, 60, 126, 60, 36]`. `battle_animations_data.test.ts` pins the key and the value without the ROM, and adds four ROM cases (one pin, three fail-loud guards). Six mutations (`notes/83-a5e-checkpoint-08/08a-mutation-M*.log`), restored byte-for-byte. M5 and M6 also surface the extractor's own `Error`. Totals: 6093/6093 ROM; no-ROM 5816 pass / 277 skip; 241 files. Bundle `index-ZrEHQMBj.js`, 664,949 bytes, SHA256 `88c6c91aaab26c07264dc9016d0daa1a8583f8fa02483f7f3a5798738ca7f08b`. Accepted by Claude (note 83 §7; reviewer mutation R1 caught). No play-test.

**A5e checkpoint-08b** adds unused `battle_pic_variants.ts` (the doll, the blob, Transform, hide/reshow, and the substitute breaking) and 21 no-ROM cases in `battle_pic_variants.test.ts`. `battle_init.ts` only gains `export` on `placePicture`. Ten mutations (`notes/83-a5e-checkpoint-08/08b-mutation-V*.log`), restored byte-for-byte; every failure is an AssertionError. Totals: 6114/6114 ROM; no-ROM 5837 pass / 277 skip; 242 files. Bundle unchanged, `index-ZrEHQMBj.js`, 664,949 bytes, SHA256 `88c6c91aaab26c07264dc9016d0daa1a8583f8fa02483f7f3a5798738ca7f08b`. Accepted by Claude (note 83 §10; reviewer mutations R1, R2 caught). No play-test.

**A5e checkpoint-08c** wires those helpers through the session and adds the debug move editor. `battle_session_variants.test.ts` has 15 no-ROM cases. `debug_battle_view.test.ts` adds 2 no-ROM cases. `battle_session.test.ts` changes only the loader census, 359 to 360 (`monster.png`). Twelve mutations (`notes/84-a5e-checkpoint-08c/grok-mutation-W*.log`), restored byte-for-byte; every failure is an AssertionError. Totals: 6131/6131 ROM; no-ROM 5854 pass / 277 skip; 243 files. Bundle `index-CW6CErI9.js`, 670,718 bytes, SHA256 `0f66990479c1be52952236a1345155e1ce2d93ff28601ec8ba9c5dee582d2bca`. Code review passed; reviewer mutation R1 caught and restored. User play-test pending (note 84 §9). No play-test.

**A5f checkpoint-01** adds five ROM-only cases in `rom/__tests__/battle_end_data.test.ts`: `ball_toss` and `tink` join `sounds` (two cases each) and one case pins `SFX_Tink_1` = `SFX_Tink_2`. `battle_animations_data.test.ts` pins all six TossBallAnimation IDs. `battle_subanimation.test.ts` finds POOF by ID 10. `sfx_jingles.test.ts` lists `ball_toss` and `tink` as unused. `static_export.test.ts` expects 200 JSON. Five mutations (`notes/87-a5f-checkpoint-01/grok-mutation-M*.log`), each an AssertionError, restored byte-for-byte. Totals: 6154/6154 ROM; no-ROM 5872 pass / 282 skip; 244 files. Bundle unchanged, `index-BOisyFSK.js`, 670,274 bytes, SHA256 `886fa0103aa8f102924494435d35de6c8dda4c1af71a24d3d0079e076b6d2742`. Awaiting Claude's review. No play-test.

**A5f checkpoint-02** adds `battle/battle_subanimation_ball.test.ts` (15 no-ROM cases) for the toss and shake special effects. They stay unused until checkpoint-03; `BLOCKBALL_ANIM` has none, and no existing test changes. Ten mutations (`notes/87-a5f-checkpoint-02/grok-mutation-W*.log`), each an AssertionError, restored byte-for-byte. W6's log also shows the subentry guard's `BattleUnsupportedState`. Totals: 6169/6169 ROM; no-ROM 5887 pass / 282 skip; 245 files (232 passed / 13 skipped). Bundle `index-hN_k_3SH.js`, 671,318 bytes, SHA256 `5c1cc152c3209ea10dfb655a4f0c8a2985df253c5b2cfa24f342aefcc90f0439`. Awaiting Claude's review. No play-test.

**A5f checkpoint-04** adds the catch demos as real battles: `battle_bridge.ts` (writes `wBattleType`), `battle_live.ts` (`demo` encounter kind), `script_controller.ts` (sets `scriptBattlePending`), `main.ts` (builds demo encounter, calls `beginBattleEntry`). New test `battle_live.test.ts` case; new file `main_catch_demo_battle.test.ts` (3 no-ROM cases); `main_battle_transition.test.ts` changes 4 demo rows. Totals: 6173 ROM / 5891 no-ROM + 282 skip; 246 files. Bundle `index-CNkqeDax.js`, 669,177 bytes. Y1–Y4 mutations caught.

**A5f checkpoint-05** (note 87 §24) retires the old catch-demo renderer: deletes `battle/catch_demo_screen.ts` (626 lines), `battle/catch_demo.ts` (111), `battle/catch_demo.test.ts` (11 cases); moves `CatchDemoBattleType` to `script/types.ts`; removes `catch_demo` state and its update/render branches from `main.ts`; shrinks `battle_ui.ts` to ~130 lines (evolution/Pokédex sprites and text only); removes `battleTextPages` from `trainer_flow.ts` (its last caller). `end_retirement.test.ts` row 61 becomes `replace` → `text_printer.test.ts` (ASM rule: `para` clears four rows, holds 20 frames, starts row 14); snapshot loses three `catch_demo.ts` rows; `text_census.test.ts` removes `catch_demo_screen.ts` from approved `getText` callers; `battle_menu.test.ts` inlines four frame constants from `catch_demo.ts` as literals (ASM: `core.asm .doSimulatedMenuInput` `ld c, 20`, `home/list_menu.asm DisplayListMenuID` 10 frozen + `Delay3`, `DisplayListMenuIDLoop` 20 on first entry when `wBattleType ≠ 0`). Totals: 6160 ROM / 5878 no-ROM + 282 skip; 245 files. Bundle `index-DdDyee21.js`, 660,489 bytes. Z1–Z3 mutations caught.

**V3 checkpoint-01** (note 88 §7) adds the three Pewter maps: Museum 1F, Museum 2F, Pewter Gym. Extractor changes: `MAP_ID_TO_NAME` gains Museum2F (`$35`), `SPRITE_NAMES` gains `$4F` `old_amber`, `MAP_METADATA` for the three maps (Museum 1F/2F signs and NPCs; Gym keeps only GYM_GUIDE via `NPC_INDEX_FILTER`), `MAP_TEXT_PTRS` for the three `_TextPointers` tables (5, 7, 6 entries), `TEXT_PROGRAM_SYMBOLS` gains 25 programs, `EXTRACTABLE_MAPS` and `resolveLastMap` updated. `main.ts` `MAP_MUSIC` gains Museum1F/2F `cities1`, PewterGym `gym`; `palettes.ts` PEWTER for all three; `auto_text_box.ts` adds Museum1F to no-auto-text-box set; `debug.ts` three warps. Tests: map counts 24 → 27 in 5 files; `map_sprite_sets.test.ts` `CURRENT_MAPS` +3, `INDOOR_OBJECTS` +3, `EXPECTED_W` Museum1F 3, Museum2F 6, PewterGym 4, `ENGINE_SPRITE_CONSTANTS` gains `old_amber`, `NPC_INDEX_FILTER` `PewterGym: [2]`; `small_text_handlers.test.ts` 38 → 42 seen, four deferrals (Museum1F:1,3; Museum2F:5; PewterGym:3); `trainer_tripwires.test.ts` filters PewterGym; `hidden_event_programs.test.ts` skips Museum1F fossils and Gym statues; `auto_text_box.test.ts` adds Museum and Gym runtime table cases; `extraction.test.ts` "should extract all 27 maps", "extracts Museum/Gym since V3"; `static_export.test.ts` 200 → 203 JSON; `battle_text_data.test.ts` programs 999 → 999+25, textPointers drops 3 tables; `battle_item_data.test.ts` and `battle_end_data.test.ts` use `LATER_MAP_PROGRAMS`/`LATER_MAP_TABLES` fixture. No snapshot changes. Totals: 6167 ROM / 5881 no-ROM + 286 skip; 245 files. Bundle `index-D-LGHgHY.js`, 660,743 bytes. W1–W6 mutations caught.

**V3 checkpoint-01 fix** (note 88 §11) adds three no-ROM cases to `overworld/item_pickup.test.ts`: Museum 1F's objects 2, 4 and 5 (the gambler, the back-room scientist, the Old Amber display) talk through the controller as borderless `printText` calls of their farcalled programs, though the extractor has no string for them. Totals 6170 ROM / 5884 no-ROM + 286 skipped, 245 files.

**V3 checkpoint-02a** (note 88 §16) adds `story/museum_1f.test.ts` (12 no-ROM cases): the MONEY box layout, the scientist's branches, the trigger squares and NOOP, and the YES / NO / ¥50 / ¥30 paths through main. `small_text_handlers.test.ts` drops `Museum1F:1` from the deferrals (the other three are renamed 02b/03). Totals: 6182 ROM / 5896 no-ROM + 286 skip; 246 files. Bundle `index-BDiKPiKT.js`, 662,542 bytes. T1–T6 mutations caught.

**V3 checkpoint-02a fix** (note 88 §20) adds one no-ROM case to `story/museum_1f.test.ts`: "MONEY" replaces the border tiles at (13,0)–(17,0) and the border resumes on both sides. `story/school.test.ts`'s `menu_render` mock gains `drawScreenTile: vi.fn()`. Totals: 6183 ROM / 5897 no-ROM + 286 skip; 246 files. Bundle `index-0MnhvVCI.js`, 662,569 bytes. U1–U2 mutations caught.

**V3 checkpoint-02b** (note 88 §24) adds 10 no-ROM cases to `story/museum_1f.test.ts` (the Old Amber scientist and the 2F hiker): the gift's command order, the after-gift line, the flag, bag and hide through main, the full bag, and the hiker at happiness 100, 101, 255 and 0, with no starter, another species, a fainted starter, and the talk path. `small_text_handlers.test.ts` drops `Museum1F:3` and `Museum2F:5` from the deferrals. Totals: 6193 ROM / 5907 no-ROM + 286 skip; 246 files. Bundle `index-Bq8X1tp7.js`, 663,122 bytes. V1–V7 mutations caught.

**V3 checkpoint-05** (note 88 §45) replaces pewter_gym's "a win gives no badge" case and adds nine cases (net +8): the reward commands, a win through main, a full bag, the advice, the nested command shape, TM34 at last through main, the next battle's Attack boost, Pewter's guide gone and the east trigger silent, and GIOVANNI outside his Gym. `textbox.test.ts` +2, `items.test.ts` +1, `battle_effects_stats.test.ts` +1, `battle_music.test.ts` +1 row and one refs assertion, `simulated_joypad.test.ts` +1 ROM-gated case and the throw's text, `mart.test.ts` adds OLD_AMBER to the key-item census. `pewter_tripwire.test.ts` is unchanged and passes because the connection exists. No snapshot changes. Totals: 6260 ROM / 5970 no-ROM + 290 skip; 249 files (236 passed / 13 skipped without ROM). Bundle `index-DtAwi9SA.js`, 668,387 bytes. Mutation evidence is in note 88 §46.

**V4 checkpoint-01** (note 89 §4) extracts DiglettsCave and DiglettsCaveRoute11. `digletts_cave.test.ts` adds six cases: ids and text-table sizes, dimensions and borders, reciprocal ladders with Route11 absent, the gambler's dialogue, mirror bytes and the one-op FAR root, and every block against pret when refs exist. Census files move from 28 to 30 maps, cold fetches from 57 to 59, and JSON from 204 to 206. `later_map_text.ts` adds the two gambler programs and the two pointer tables. `map_sprite_sets.test.ts` pins objects `[]` / `['gambler']` and walking counts 1 / 2. No snapshot or runtime change. Totals: 6268 ROM / 5976 no-ROM + 292 skip; 250 files (237 passed / 13 skipped without ROM). Bundle unchanged, `index-DtAwi9SA.js`, 668,387 bytes. V1–V5 each an AssertionError. Awaiting review. No play-test.

**V4 checkpoint-02** (note 89 §8) adds `overworld/digletts_cave.test.ts` (23 no-ROM cases): palette, music, indoor status and NPC roster; four ladder crossings with facing and on-player Pikachu; the tunnel walk and reachable boundary; the gambler's extracted program; eight symmetric CAVERN land pairs; a level-18 Diglett battle; all ten slots, the rate boundary and empty entrances; both failed Route11 exits; save/continue on both maps; both debug entries and no Route11 exterior entry. Production changes are two `dungeon2` rows, two `CAVE` rows, two debug warps, the failed-load palette and border restore, the four land pairs, and the entrance's program binding. No generated file or snapshot changes. Totals: 6292 ROM / 6000 no-ROM + 292 skip; 251 files (238 passed / 13 skipped without ROM). Bundle `index-Bb9iGKew.js`, 668,859 bytes. V1–V9 each an AssertionError. Review passed (note89 section 10): the file now has 24 cases, adding a tileset-guard case and pinning palette order at each failed-exit border reload. V1-V9 and R1-R3 are caught. User play-test pending.

**V4 checkpoint-04** (note 89 §16) adds `overworld/hop_trainer_interruption.test.ts` (20 no-ROM cases after the §18 repair): `PlayerWalk` alone (an uninterrupted hop, the zero entry at pass 9 that is not yet exhaustion, the idle arc on its own clock landing on pass 16 at +16 px, a physical step from pass 11 into a wall that lands on pass 19), and through `main` on Route 3's (14,6) DOWN ledge with an in-memory copy of youngster2 on row 7 (adjacent: Y `$31`, 61 frozen frames, the second step in the return frame, text after the landing hold with A and START held; nonadjacent idle: mask `all`, release on the next pass, the three-frame landing gap, text and battle at +16 px; held DOWN: first physical 2 px on pass 11, flag intact, a physical step ending; the flag skipping land collision; the follow command at pass 11), raw START history (held from the midpoint read: no menu; pressed after it: menu; START and A after spotting: nothing), warps while armed / moving / interrupted, the source-sight regression, and the review regressions (idle landing on pass 16 and a direction first given there waits; live landing 14 frames after the resume; a START suppressed by trainer sight still gives the next pass its jump tick). `trainer_tripwires.test.ts` loses retired case (a); `hop_map_script.test.ts` swaps two cases. Mutation runner: `notes/89-v4-checkpoint-04/run-mutations.py` (M1–M9).

**V4 checkpoint-03** (note 89 §11) adds `overworld/hop_map_script.test.ts` (6 no-ROM cases after checkpoint-04): native boundaries in three directions, one live Route1 midpoint dispatch before the second half moves, a generic map-script body at midpoint, and the trainer map script dispatching there (checkpoint-04 replaced its "gate stays closed" and "held START opens after landing" cases). `walk_pace.ts` derives `mapScriptBoundary`; `player.ts` exposes it; `main.ts` dispatches on it and reads the physical joypad only when the player is not busy; `overworld_controller.ts` admits ordinary scripts there and keeps the busy guard around `trainerMapScript`. The tripwire keeps its assertions, map list, Route3 exception and proof. No generated file or snapshot changes. Totals: 6299 ROM / 6007 no-ROM + 292 skip; 252 files (239 passed / 13 skipped without ROM). Bundle `index-CoPfOLj1.js`, 669,049 bytes. V1–V5 each an AssertionError. Review passed (note89 section 13); V1-V5 and independent R1-R2 are caught and restored. No code or test change. No separate play-test. Checkpoint-02's user play-test is still pending.

**V3 checkpoint-04** (note 88 §41) adds `overworld/route3.test.ts` (18 no-ROM cases after Codex's review): dimensions, border, sign and both Pewter offsets; nine objects and trainer headers; programs and table dispatch; music, palette, wild rate and the debug warp; every north exit tile; the exhaustive 36-ledge proof; both crossings through main; the pre-Brock guide; each of the eight trainers' own battle. `trainer_tripwires.test.ts` exempts only Route3 from tripwire (a), backed by that proof; the generic hop-midpoint hook stays V4. Census files move from 27 to 28 maps. `later_map_text.ts` adds 52 labels and `Route3_TextPointers`. `small_text_handlers.test.ts` names Route3:2-9 as A5b4 trainer handlers and raises the seen count from 44 to 52. `map_sprite_sets.test.ts` puts Route3 in CURRENT_MAPS, pins nine objects, and still derives w from the outdoor set (EXPECTED_W 9, closeFrames 23). One ROM full-map comparison joins the existing extraction loop. No other tests or snapshots change. The review (note 88 §43) adds a through-main case for sight before a held-DOWN hop at (14,6), and pins every battle's actual party number/species/levels plus follower placement/facing and live NPC rosters after connections. Four additional reviewer mutations initially survived these gaps; all six now fail with AssertionError and restore byte for byte. Totals: 6246 ROM / 5957 no-ROM + 289 skip; 249 files (236 passed / 13 skipped without ROM). Bundle `index-6P8tD69v.js`, 666,543 bytes. Mutation evidence is in note 88 §42 and §43.

**V3 checkpoint-03b** (note 88 §36) adds six no-ROM cases to `story/pewter_gym.test.ts`, under `Brock (PewterGymBrockText)`: his registered command list and both end-text labels; his talk-only map object; through main, meet music before battle and BROCK with `wGymLeaderNo` 1; gym-leader battle music; loss with blackout and script reset, no flags; win with `TrainerEndBattleText`, no flags or defeated marker, and script reset to 0. `extraction.test.ts` expects all three Gym objects; `map_sprite_sets.test.ts` drops the Gym filter; `fixtures/later_map_text.ts` adds five text rows; `small_text_handlers.test.ts` raises the handler census from 43 to 44; the Jr. Trainer case now uses object 2. No other tests or snapshots change. Totals: 6227 ROM / 5939 no-ROM + 288 skip; 248 files (235 passed / 13 skipped without ROM). Bundle `index-TKTuDyGT.js`, 666,444 bytes. Mutation evidence is in note 88 §37.

**V3 checkpoint-03a** (note 88 §32, §34) adds `story/pewter_gym.test.ts` (16 no-ROM cases): the guide's branches through the handler registry (the badge, YES with and without the starter, NO either way, a fainted starter, every program), both statue texts with their RAM names and the map's two facing-up events, and through `main` the statue from below and from the side, the guide on text 3, the Jr. Trainer spotting from 4 tiles and starting `JR_TRAINER_M`'s battle, and no spotting at 5 tiles, where he is off the screen. `trainer_tripwires.test.ts` drops its PewterGym filter; `extraction.test.ts` and `map_sprite_sets.test.ts` expect the Jr. Trainer; `hidden_event_programs.test.ts` checks `GymStatues`' `scriptId`; `text_programs.test.ts` adds `wGymCityName` and `wGymLeaderName`; the handler census goes to 43.

**V3 checkpoint-02c** (note 88 §28) adds `story/museum_fossils.test.ts` (10 no-ROM cases, one of them the review's pixel-level render case): both fossil command lists (2), the two map events, four frame-by-frame cases for Delay3, the box, transfer disabled during the seven-frame copy, screen thirds, $77/$66 placement, joypad reads and restore, and both events through main from (2,4)/(2,7) (2). The main cases pin player visibility from T+3 through P+2 and restoration at P+3, Pikachu receiving the box tiles, held A staying open, B closing, the text program and return to the overworld. `battle_assets_data.test.ts` adds two ROM cases for each picture symbol, header and committed PNG. `static_export.test.ts` changes 525 to 527 PNGs and adds both picture keys; `hidden_event_programs.test.ts` replaces the fossil skip with checks of each predef and scriptId; `fixtures/later_map_text.ts` adds four text rows. No other tests or snapshots change. Totals: 6204 ROM / 5916 no-ROM + 288 skip; 247 files (234 passed / 13 skipped without ROM). Bundle `index-CFgwpK1I.js`, 665,301 bytes. V1–V12 mutation results are in note 88 §29.

Together the three earlier A5e suites add 35 cases (6+8+21) over the November 2 baseline, deleting or changing no old
tests/snapshots. The independent gates for that trio are note77 §9; that closeout's bundle was `index-D4Ol9Anq.js`,655166 bytes,
SHA256 `52090ba0af1f07a29ba29d37e790498df4715e928b4d5705f498480442fab55c`. Only03a changed the bundle (+72);
02 and03b are unused. No visible intro play-test has been claimed. A docs-only closeout records these earlier
gates without implying they were re-run during the closeout.

Moved here from root `CLAUDE.md` on 2026-10-06 (DECISIONS #42). A slice that adds tests
adds its bullet under *Added per slice* and updates the count; root `CLAUDE.md` gets only
the new baseline.

**`notes/` and the game** (DECISIONS #81): production code never reads `notes/`. Tests may read fixtures there; four do
(the A5c1 traces in `notes/66-a5c1-cp1/`, and note 70 §9.1.7's table, which `battle_end_helpers.test.ts` parses, so edit it with care).

6033 tests in 239 files (vitest, `environment: 'node'`); without ROM, 5776 pass / 257 skip.
Checkpoint-06 validated the full suite with4 workers after default-worker Pewter tripwire load timeouts (note72 §10.8).

**A5c3e checkpoint-10** (2026-10-26, Codex; note 71 §10.17, awaiting Claude) adds
`battle_whole_items.test.ts`:18 real-loop player-item histories and18 own snapshots, with explicit text,
tagged Random/BattleRandom, inventory/mirror, party/box/owned/mood, turn/result, frame-gap and audio-clock pins.
The ledger rig's `History.real` registers all production item bodies and TrainerAI, uses carry-aware planned
draw queues and actual menu input, and disposes registrations after each test. Its default preserves all26
old whole-battle ledgers byte-for-byte. All17 prescribed mutations fail explicit assertions without snapshots.
One appended `battle_item_ball.test.ts` case pins POKé BALL's accented binding and the permitted unused-module
decoder fix; its suite passes52/52 with old snapshots unchanged. Item0 remains checked under §11.34; the earlier stop entry
below is historical. No old item0 test or snapshot changed during this resumed session.

**A5c3e checkpoint-10 item 0 (incomplete, setup stop)** (2026-10-26, Codex, note 71 §10.16):
`battle_ai_moves.test.ts` adds one second-type-only Electric → Water match, including modification 3's
score reduction; the escaped type-1-only mutation fails that case. The four prescribed raw-PAR fixture
edits in `battle_math.test.ts` / `battle_math_fixes.test.ts` expose missing `loadBattleMoveData` startup
and throw before their restored assertions. Proposed setup exception awaits Claude; no rig or new
whole-battle suite yet. Current total 5871; no-ROM 5629 pass / 4 fail / 238 skip. The 5870 green baseline
above remains historical, not a claim that the stopped checkpoint is green.

**A5c3e checkpoints 07b–09** (2026-10-26, Grok, note 71 §10.11–§10.15; checked §11.24–§11.32) add three unused-module
suites:
- `battle_add_mon.test.ts` (the caught mon's party and box homes, `AskName`, the HP/status write-back pin; the party
  mirror's species is the live table entry);
- `battle_trainer_ai.test.ts` (`TrainerAI`, every class routine's threshold / HP fraction / item in a 48-row hand-written
  table, the item routines, the switch, and a ROM test of `TrainerAIPointers` found through `TrainerAI`'s own `ld hl`);
- `battle_ai_moves.test.ts` (modifications 1–3 from the ASM, the Dewgong draw, the score proof, and a ROM test tying
  `TrainerClassMoveChoiceModifications` to `trainers.json`'s `aiModifiers`).

Checkpoint-09 also edited old fixtures in `battle_math.test.ts`, `battle_math_fixes.test.ts` and `battle_turn.test.ts` to
set `wTrainerClass` (note 71 §10.15 lists the 9 changed assertions and §11.32 the verdicts).

**A5c3e checkpoints 04b–07** (2026-10-25, note 71 §10.5.4–§10.10; checked §11.11–§11.22) add six unused-module suites,
each with its own snapshots:
- `battle_flute_audio.test.ts` (the pending-stream method's caller guard and the real-rig flute);
- `battle_item_flute.test.ts`;
- `battle_item_medicine.test.ts` (312 field-parity cases on happiness, HP and status; mood is pinned against the ASM,
  §11.15);
- `battle_item_medicine_env.test.ts` (the real party menu, HP bar, redraw and palette, first read 24 / redraw 14);
- `battle_item_pp.test.ts`;
- `battle_item_ball.test.ts` (§10.1.5's fourteen worked rows with exact `Random` draws).

`a5c3_unused.test.ts`' guard list gains each module. The bundle changed once, at 04b, to `index-DCGYEZm7.js`.

**A5c3e checkpoint-04b item0** (2026-10-24, note71 §10.5; audio API stop) adds one
`battle_random.test.ts` case for explicit carry/ADC overflow/SBC and two appended `battle_item_bodies.test.ts`
cases for nonzero animationType reset before the Bait/Rock cue. Old cases and snapshots stay frozen. The shared
random core replaces the private copy; all old RNG histories pass. Both mutations caught; gates pass in order.
The flute adapter/body remain unimplemented under the explicit API/bundle stop condition.

**A5c3e checkpoint-04** (2026-10-24, note 71 §10.4; checked §11.8) adds3 cases to `battle_items.test.ts`
for the prior review's raw-menu/invalid-facing/HM-id gaps, then27 cases in `battle_item_bodies.test.ts` with15
real-printer ledgers. Registered short bodies reuse stat/happiness owners; X failures, badge stacking, the crit bug,
ghost escape, Safari Random/saturation/70-frame waits, sounds and raw/mirrored bag writes are pinned. All11
requested mutations caught/restored. Existing cases and old snapshots unchanged; all gates pass in order,
bundle `index-DbYKMUqM.js` unchanged.

**A5c3e checkpoint-03** (2026-10-24, note 71 §10.3; checked §11.6) adds120 no-ROM cases in
`battle_items.test.ts`: all83 dispatch rows, refusal/result ordering, raw bag shifts and menu thresholds,
Card Key facings/opcode bug, registry, real printer snapshots, Audio2 JSON playback and the A5c2 binding.
`rom/__tests__/battle_items_contract.test.ts` adds2 ROM cases pinning every pointer/label and Card Key's ROM load.
Six requested mutations caught/restored. The only old-test change adds two unused-module guard names.
All gates pass in order; bundle `index-DbYKMUqM.js` unchanged.

**A5c3d checkpoint-08b** (2026-10-24, note70 §9.29; checked §9.30, A5c3d complete) adds29 no-ROM cases:
`battle_whole.test.ts` has26 real loop/end histories, backed by the test-only `battle_ledger_rig.ts`;
`end_retirement.test.ts` has two per-suite AST manifests (26/17 old cases) and the surviving-helper
caller/export census. Ten mutations caught/restored. Old files/assertions and production source unchanged;
all four gates pass in order without retry, bundle `index-DbYKMUqM.js` and SHA256 unchanged.

**A5c3d checkpoint-08** (2026-10-23, note70 §9.27; approved08/08b split) adds42 no-ROM cases:
five Item0 fixes/regressions,19 EndOfBattle cases and18 driver entry/unit cases. Five matching Item0
and21 end/driver mutations caught/restored; focused397/397. A literal alarm-census suffix false positive
was resolved by aliasing the same reset-helper import, leaving the test unchanged; the full ordered
gate rerun passes. Bundle `index-DbYKMUqM.js` and SHA256 unchanged. Whole-battle ledgers and executable
26/17 retirement manifests remain08b, after Claude checks08; A5c3d is not complete yet.

**A5c3d checkpoint-07** (2026-10-23, note70 §9.25) adds51 no-ROM cases in the existing
`battle_send_out.test.ts`: one cursor regression with its matching mutation and50 faint/victory cases.
The unused Programs compose the checked text/video/audio/party/EXP owners; the Audio1 counter trace
pins post-bridge fall9, thud pulse17/noise31. All25 additional mutations caught/restored; focused
checks263/263. Ordered typecheck/build/ROM/no-ROM pass without retries; `index-DbYKMUqM.js` and SHA256
unchanged. Awaiting Claude's check.

**A5c3d checkpoint-06b** (2026-10-23, note70 §9.23) adds33 no-ROM cases in
`battle_send_out.test.ts`: three matching-mutation regressions and30 shared LearnMove cases. Field and
battle paths use the retained text, menus and authoritative swap/audio owners; the EXP seam is filled.
All22 LearnMove mutations caught/restored after removing the test's dependence on the implementation's
HM list. Focused checks255/255. Ordered typecheck/build/ROM/no-ROM pass without retries; bundle
`index-DbYKMUqM.js` and SHA256 unchanged. Awaiting Claude's check.

**A5c3d checkpoint-06** (2026-10-23, note70 §9.21) adds61 no-ROM cases in
`battle_send_out.test.ts`: three enemy regressions (matching mutations caught) and58 EXP/level-up cases.
The new module composes the checked stat/growth, text, video/audio and happiness owners; LearnMove stays
a yielding B-result port for06b. All24 EXP mutations caught/restored after adding a saturated stat-EXP
case for the initial b0 survivor. Ordered typecheck/build/ROM/no-ROM pass without retries, bundle
`index-DbYKMUqM.js` and SHA256 unchanged. Awaiting Claude's check.

**A5c3d checkpoint-05b** (2026-10-23, note70 §9.19) adds31 no-ROM cases in
`battle_send_out.test.ts`: four player regressions, each caught on its matching mutation, and27 enemy
send-out/replacement/SHIFT cases over the real party/text/video/audio owners. All17 additional enemy
mutations caught and restored. Ordered typecheck/build/ROM/no-ROM gates pass without retries; production
bundle `index-DbYKMUqM.js` and its SHA256 unchanged. Awaiting Claude's check.

**A5c3d checkpoint-04** (2026-10-22, note70 §9.7) adds46 no-ROM cases:
`battle/battle_end_helpers.test.ts` (25), `battle/battle_slides.test.ts` (11), `battle/battle_two_option.test.ts` (10).
Covers pinned cell aliases/whole clear spans, flags/raw HP results, real NoWillText, identity/HP gates and all
happiness/mood boundaries, owner alarm/voice-prefix ledgers, two-copy HUD,7/7/14 copies, real slides/BG phases,
menu defaults/B/restore/hold/input/sound suppression. Exactly17 earlier cases lose4 HUD frames, including one
composed Poke Doll snapshot; list and old/new totals in note70 and commit body. Twenty-one mutations caught
and restored. Ordered gates pass; bundle unchanged. Checked by Claude (note 70 §9.8).

**A5c3d checkpoint-03** (2026-10-22, note 70 §9.5) adds 9 ROM-only cases in
`rom/__tests__/battle_end_data.test.ts`: Audio2 header/ID/channel pointers, independent ASM macro bytes and
commands for level_up/faint_fall/faint_thud, end-text FAR/ASM and nameBuffer bytes, full JSON/mirror equality
and preservation of all prior programs. Exact export/text/preload censuses adapt to the new unused data.
Eight mutations caught/restored; one additional mode-flag mutation is equivalent for this payload. Setup twice
identical, all final gates pass, bundle unchanged. Checked by Claude (note 70 §9.6).

**A5c3d checkpoint-02** (2026-10-22, note 70 §9.3) adds 35: `battle/battle_calc_stats.test.ts` (17),
`battle/battle_calc_experience.test.ts` (10, one ROM-only), `stat_experience.test.ts` (6), `main.test.ts` (+2).
Covers all stat-exp root boundaries, unchanged b0 results, five stat words/cap999, six raw growth rows and
underflows, old save/box defaults, copies, unchanged EXP resets, evolution/SWITCH tuple retention and raw
OT/EXP/stat-exp bytes + mirror. Earlier assertions and snapshots unchanged; allowed literal builders and
unused-module guard updated. Twelve temporary mutations caught and restored. Ordered gates all pass;
new bundle `index-DmUTdeN6.js`. Checked by Claude (note 70 §9.4).

**A5c3c checkpoints 02–06** (2026-10-21/22, note 69 §9.9–§9.14, each checked in §10) add 883 tests, all for unused
modules: `battle/battle_effects.test.ts` (the 86-entry dispatch with its ROM table test, the shared helpers and the
12-frame refresh), `battle/battle_screen_binding.test.ts` (entry-screen binding and the BG0 blank),
`battle/battle_effects_status.test.ts`, `battle/battle_effects_stats.test.ts`, `battle/battle_effects_stats_volatile.test.ts`,
`battle/battle_effects_turns.test.ts`, `battle/battle_effects_hp.test.ts` and `rom/__tests__/stat_mod_text.test.ts`.
Each pins both sides with frame / RNG / text ledgers and real-printer snapshots. Earlier tests changed only where the
note authorized it: +12 frames per animation (checkpoint-02), the macro test's 30 s timeout (checkpoint-03), the
unused-module guard, and the factory key lists.

**A5c3c checkpoints 06b–07b** (2026-10-22, note 69 §9.15–§9.17, checked in §10.16–§10.20) add 189 tests:
- Transform, Conversion, Mimic, Disable and Splash in `battle/battle_effects_hp.test.ts`;
- `battle/battle_effects_composed.test.ts`: the composed registry, all 86 effect ids through execute on both sides, and one `describe` per note 69 §4 bug;
- `battle/effects_retirement.test.ts`: the 139-row manifest that maps every old `effects.test.ts` case to an ASM-backed replacement, checked against the old file's TypeScript AST;
- four `retire-L<line>` cases.

Authorized edits to earlier tests:
- a 30 s timeout on `battle_effects.test.ts`'s BG1-window renderer test, which times out under load;
- `battle_effects_registry` in the unused-module guard.

**A5c3b checkpoint-07** adds 90 no-ROM whole-turn tests and 90 call/frame/RNG/audio ledgers in
`battle/battle_turn.test.ts`. Real packed/wild loaders, menus, text runner, HUD, selector, execution and
residual Programs, with the audio rig ticking serviced frames only. All gates, cancellation, RUN/Doll,
priorities/ties/link, both action orders, every exit and AI carry, residual sides, flinch and trapping cleanup.
105/105 mutations caught/restored. Only existing-test edit: add battle_turn to the graph guard. First
typecheck caught a missing flag return in the new tracing wrapper; fixed, then restarted the sequential
gates from checked `game/`. Typecheck/build clean, ROM **3514/3514** first run (no one-off failure), no-ROM
**3308 / 206 skip**; build/ROM/no-ROM each ran once. Bundle `index-Dn4MlLpw.js` and SHA256 unchanged.
Note 68 §10.19 documents the later-slice API/A5c3f imports. Checked by Claude (note 68 §11.34); A5c3b complete.

**A5c3b checkpoint-06 fix** rewrites the two charge-release cases: player reloads before the charge test;
enemy supplies GetName's three inputs and verifies its NamedObjectIndex output. Restores numeric/hit/apply
bodies to the original module names and removes the shims. Three source-name guards become one relative-import
graph test rooted at `main.ts`, protecting all 13 A5c3b ports. Net -2 tests, +1 file; earlier tests otherwise
unedited. 20/20 mutations caught/restored, including each forbidden transitive production import. Gates once
sequentially from checked `game/`: typecheck/build clean, ROM **3424/3424** (no one-off failure), no-ROM
**3218 / 206 skip**. Bundle `index-Dn4MlLpw.js`, SHA256 unchanged. Note 68 §10.18a; checked by Claude (§11.32).

**A5c3b checkpoint-06** adds 260 no-ROM tests: 254 in `battle/battle_execute.test.ts`, six in
`battle/battle_execute_text.test.ts`, plus 226 call/frame ledgers. Both execution Programs compose the
checked status/obedience/text/math/hit/application/HP/HUD routines. All exits/B values, level swaps,
effect tables/stages, charge, conditional RNG, Mirror/Metronome PP and text, multi-hit/KO, Rage, ghost,
link/encouragement and exploding-animation bug. 224/224 mutations caught/restored. Existing tests passed
unedited. First typecheck needed a new fixture's four-byte moves tuple corrected; the restarted sequential
gate sequence passed. Build/ROM/no-ROM each ran once from checked `game/`: ROM **3426/3426** (no flake),
no-ROM **3220 pass / 206 skip**; bundle `index-Dn4MlLpw.js` and SHA256 unchanged. Note 68 §10.18 includes
the brief/ASM player-charge reload discrepancy, resolved by Claude in §11.30 and fixed in §10.18a above.
Checkpoint-07 not started.

**A5c3b checkpoint-05b** adds 240 no-ROM tests: 114 in `battle/battle_hit.test.ts`, 106 in
`battle/battle_apply.test.ts`, 20 in `battle/battle_apply_text.test.ts`. Hit/accuracy and Counter flags,
early returns on both sides, named seeded hit/Psywave rejection logs, byte-wrapped empty-range freezes,
fixed damage, exact HP write order and cartridge frame ledgers, Substitute and the crash glitch, and the
committed failure/crit/effectiveness programs through the text runner. Real Multiply/Divide is shared with
checkpoint-05; real HP/HUD Programs reused. All 164 mutations caught/restored; every existing test passed
unedited. Gates once sequentially from checked `game/`: typecheck/build clean, ROM **3166/3166** on its
first run (no flake), no-ROM **2960 pass / 206 skip**. Bundle `index-Dn4MlLpw.js` and SHA256 unchanged.
Note 68 §10.17 and its mutation ledger; awaiting Claude's check. Checkpoint-06 not started.

**A5c3b checkpoint-05 fix** removes the four duplicate-RNG tests and adds two crit tests: 34 tests now in
`battle/battle_damage_asm.test.ts` (33 no-ROM, 1 ROM-gated). Crit coverage uses the circular left rotate:
draw 2 → 16, speed 36 crits, speed 32 is equal and does not; `$81` → `$0C` wraps; turn/link cases use the
circular value; the result is independent of SBC borrow. All four requested mutations caught and restored.
Every other test passed unedited. Gates once sequentially from checked `game/`: typecheck/build clean,
ROM **2926/2926**, no-ROM **2720 pass / 206 skip**. Bundle `index-Dn4MlLpw.js` and SHA256 unchanged. Note 68
§10.16a; awaiting Claude's check. Checkpoint-05b not started.

**A5c3b checkpoint-05** adds 36 tests in `battle/battle_damage_asm.test.ts` (35 no-ROM, 1 ROM-gated).
`GetDamageVars*`, `GetEnemyMonStat`, `CalculateDamage`, `CriticalHitTest`, `AdjustDamageForMoveType` and
`RandomizeDamage`, ported from the ASM into unused `battle_damage_asm.ts`. Defense 0 yields `'serviced'` and
never returns. The type-chart test checks `type_chart.json` against the ROM `TypeEffects` table (82 rows, no
`$FE`) and is the extra skip without `ROM_PATH`. 65/65 mutations caught and restored. Existing tests unedited.
`damage.ts` and the checkpoint-04 adapter are unchanged. Gates once from `game/`: typecheck/build clean, ROM
2928/2928, no-ROM 2722 pass / 206 skip. Bundle `index-Dn4MlLpw.js` byte-identical. Note 68 §10.16; awaiting
Claude's check. Checkpoint-05b not started.

**A5c3b checkpoint-04** adds 105 no-ROM tests: 21 in `battle/battle_hp.test.ts`, 60 in
`battle/battle_residual.test.ts`, 24 in `battle/battle_hud_state.test.ts`. Residual damage, the HP-bar
Program and the HUD composition. The low-health alarm stays owned by `audio/low_health_alarm.ts`; the new
HUD tests set that byte and assert `$D082` is untouched. Existing tests unedited, including
`low_health_alarm.test.ts`. Alarm-path mutations 86, 87, 89–91 and 101–103 re-checked and caught; 88 is
retired with the bridge and replaced by a `$D082` sync that the new test catches. Gates once from `game/`:
typecheck/build clean, ROM 2892/2892, no-ROM 2687 pass / 205 skip. Bundle `index-Dn4MlLpw.js`
byte-identical. Note 68 §10.15; awaiting Claude's check. Checkpoint-05 not started.

**A5c3b checkpoint-03** adds 146 no-ROM tests: 87 in `battle/battle_turn_status.test.ts`, 50 in
`battle/battle_obedience.test.ts`, 9 in `battle/battle_turn_status_integration.test.ts`. Both sides pin
status order, explicit continuations, self-hit state/math/HP ports, RNG boundaries and frame ownership;
obedience covers badge/OT gates, SWAP/rejection order, nap/ignore/self-hit, original-slot/raw PP and the
256-draw guards. Real BattleHost tests run committed text with actor/RAM bindings. Existing tests unedited.
129/129 mutations caught/restored after strengthening two new assertions; restored focused set 224/224.
After correcting Array.at in a new test for the configured TS library, the clean ordered gates pass:
typecheck/build, ROM 2787/2787, no-ROM 2582 pass / 205 skip. Bundle `index-Dn4MlLpw.js` byte-identical.
Note 68 §10.14; awaiting Claude's check.

**A5c3b checkpoint-02** adds 50 no-ROM tests: 28 in `battle/battle_move_data.test.ts`, 22 in
`battle/battle_turn_text.test.ts`. They cover the three BE union words, move records and name copies,
invalid IDs, original-slot/transformed/raw-byte PP composition, all grammar groups, both actors,
disobedience and same-cell `!` overwrite. Only the ruled existing battle_state alias case changed
(old/new expectations in note 68 §10.13). 46/46 mutations caught/restored; post-mutation focused check 78/78.
The earlier root-directory invocation was a skipped run without game's setup, not a test failure
(Claude's ruling). Final ordered gates once from game/: typecheck/build clean, ROM 2641/2641,
no-ROM 2436 pass / 205 skip; bundle `index-Dn4MlLpw.js` byte-identical. Awaiting Claude's check.

**A5c3a checkpoint-05** adds 27 no-ROM tests in `battle/battle_host.test.ts`: per-frame host ownership/order,
runner actor/ASM options, all four unchanged overworld ASM roots, live state nicks, real audio sound waits,
palette `$D11D` alias/zero/CPU timing, and the packed-party + seeded-wild + HUD + committed text program.
Existing tests unedited. Exact composed sequence: 2 held + 3 serviced palette frames + 23 serviced text frames;
36/36 production mutations caught/restored. After correcting a new async audio mock's initial typecheck error,
both final ordered gate rounds pass: typecheck/build clean, ROM **2591/2591**, no-ROM **2386 / 205 skip**.
Both final builds have identical SHA-256; the required live TextBox seam changes the previous checkpoint's
bundle, while a production-import-graph guard excludes the host. Note 68 §10.12; awaiting Claude's check.

**A5c3a checkpoint-04b** adds 43 no-ROM tests in `battle/battle_math_fixes.test.ts`: set-damage/Counter type
bypasses and upstream zero damage, palette dex conversion without alias writes, byte AI scores/minimum lists,
Disable, zero PP, WRAM validation, and trainer band sampling through BattleRandom. Only the four existing cases
approved in note 68 §11.10 changed, plus `beforeAll(loadBattleData)` setup; old/new expectations and ASM citations
are in §10.11. 38/38 mutations caught/restored, including each edited case, disabled selection and missing dex
conversion. Final gates once, serially, idle: typecheck/build clean, ROM **2564/2564**, no-ROM **2359 / 205 skip**.
Awaiting Claude's check.

**A5c3a checkpoint-04** adds 110 no-ROM tests in `battle/battle_math.test.ts`: seeded/off-link and nine-seed link
RNG, all 13 stat ratios and mod-0 ROM-byte wrap, double/halve masks/order/overflow, damage result bytes with
last-row type effectiveness and dead Psychic rows, every enemy-selection branch and 63/64/63/66 wild bands,
Metronome rejection, and real species/type/move/PP party round trips. All existing tests unedited. 104/104
production mutations caught/restored, including first-match and product substitutions; the defender-type-1
survivor was strengthened and caught. Final gates once, serially, idle: typecheck/build clean, unchanged bundle,
ROM **2521/2521**, no-ROM **2316 pass / 205 skip**. Note 68 §10.10; awaiting Claude's check.

**A5c3a CP3** adds 28, all no-ROM, in `battle/battle_state.test.ts`: one cell per union address, the context view (`partySpecies` is `SET_PAL_BATTLE`; `getMaxPP` leaves `usingPPUp === maxPP`), the three loaders, the ghost nick, the penalty inversion, badge boosts at 999, and the three write-backs. No A5c2 test was edited. `move_selection_menu.test.ts:237` still passes because that fixture is a plain object (note 68 §10.9). 49 branch breaks were caught and restored. One idle gate: typecheck clean, build 160 modules `index-D-cKR3ww.js` (the new modules are not on the production graph), ROM **2411/2411**, no-ROM **2206 pass / 205 skip**. ✅ Checked by Claude (note 68 §11.5). CP4 next.

**A5c3a CP2** adds 29, all no-ROM, in `text/text_runner_battle.test.ts`: `TX_LOW` (including `ItemUseText00`), 1-digit `TX_NUM` (0, 1, 5, 9, 10, 100, 255; 256 throws) and the two hit programs, both sides of `<USER>`/`<TARGET>` plus the glyph fallback and the poison and burn programs, the `asm` registry (in place, nothing continues, PewterNidoran still `'asm'`), DoneText's origin cursor, `MonsStatsRoseText` below and at `$12` and at `$FF` on both turns, and `GainedText`'s three paths plus `WithExpAllText`. The unsupported-op list lost its `low` case, and the FAR resume row is `AD`. Those two `text_runner.test.ts` edits are the only existing-test edits (note 68 §10.8). 17/17 mutations caught and restored. One idle gate: typecheck clean, build 160 modules `index-D-cKR3ww.js`, ROM **2383/2383**, no-ROM **2178 pass / 205 skip**. ✅ Checked by Claude (note 68 §11.3).

**A5c2 CP5** adds28 no-ROM cases in `battle/battle_party_menu.test.ts`: choose-only party input and saved
cursor, force/sleep rules, #73's C+22/+16 timing, retained submenu/129-cell clear/thirds, CANCEL flicker, refusals,
valid-switch11, and both real STATS pages with Q+3 and7/10/13 reloads and a single BG owner. Corrects CP4's RUN-type
saved-byte test; no existing party/status test edited. Completion adds three real-text frozen-refusal phase
checks, two direct CANCEL null-return checks and six alternating cancel loops with at most one live party
generator. Fifteen mutations caught/restored (13 partial,2 completion); note67 §11.16/§11.18. Claude ruled the
partial's two timeouts were machine load (§11.17). Final idle-machine gates pass twice sequentially with no
timeout/config changes: typecheck/build clean, ROM2355/2355, no-ROM2150 pass /205 skip. Final check pending.

**A5c2 CP4** adds 52, all no-ROM: `battle/battle_menu.test.ts` covers all entry types at H0/5/10, palette/alarm
order, column chords and raw shared cursor IDs, Safari, both simulated demos, three-phase freeze/empty-box
visibility, bag exits/resets/SELECT and item tails, RUN branches/byte wrap/audio waits, and real completed
PrintText followed by a persistent template at every BG phase. Fourteen production mutations caught/restored;
note67 §11.14. No existing test edited; no runtime battle integration. ROM 2327/2327; no-ROM 2122 pass /205 skip.

**A5c2 CP3** adds 58, all no-ROM: `menus/tile_surface.test.ts` (4: shared writers/cursors, numeric battle cells,
null/explicit clears and render-time rejection); `battle/move_selection_menu.test.ts` (54: all layouts and full
cell fixtures for 1–4 moves, all BG phases, 6/3-frame input/wraps, raw-key priority, refusal/Struggle text ports,
disabled-hover bytes, PP-ups/Transform, SELECT swaps/disabled nibbles/party copies and saved cursors). Existing
tests unedited. Step 0 ROM 2221/2221; final ROM **2275/2275**, no-ROM **2070 pass /205 skip**; typecheck/build
clean. 11/11 production mutations caught/restored; note 67 §11.12.

**A5c2 CP2** adds 10: `rom/__tests__/battle_menu_data.test.ts` (5 ROM pins: RUN header/commands/JSON/end at 40 and the
press-sound bank copies), `battle/type_names.test.ts` (3 no-ROM, 2 ROM: all 27 display slots, reverse lookup, invalid
keys, complete pointer/string table and all 165 moves). Existing sound-id, extraction-bank and static-export
censuses adapt only for the new sound. 6/6 production mutations caught/restored. ROM **2217/2217**, no-ROM
**2012 pass / 205 skip**; typecheck/build clean. Note 67 §11.10; no menu/playback caller yet.

**A5c1 CP5** adds 14: `audio/low_health_alarm.test.ts` (13) and one `wy` = 4 case in
`battle/battle_screen_render.test.ts`. The alarm callback is on the audio update and returns immediately while bit 7
is clear; nothing sets that bit. 8/8 production mutations caught (`notes/66-a5c1-cp5/`). Two sequential gate rounds:
ROM **2207/2207**, no-ROM **2009 pass / 198 skip**. See note 66 §10.19.

**A5c1 CP4** adds 23: `battle/battle_hud.test.ts` (6) and 17 in `menus/hp_bar.test.ts` (the 16 `hp_*.csv` traces,
both bar types, plus the decrease that stops at `$31`). The HUD writers are unused. Field medicine's tests were
not edited. 17/17 production mutations caught (`notes/66-a5c1-cp4/`). Two sequential gate rounds: ROM
**2193/2193**, no-ROM **1995 pass / 198 skip**. See note 66 §10.17.

**A5c1 CP3b** adds 1: the PrintText case in `battle/battle_screen.test.ts` (now 6). 4/4 mutations caught. One gate
round: ROM **2170/2170**, no-ROM **1972 pass / 198 skip**. See note 66 §10.16.

**A5c1 CP3** adds 12: `battle/battle_screen.test.ts` (5), `battle/battle_screen_render.test.ts` (5), and
`rom/__tests__/battle_attributes.test.ts` (2, ROM). The screen and renderer are unused. 22/22 production mutations
caught (`notes/66-a5c1-cp3/`). Two sequential gate rounds: ROM **2169/2169**, no-ROM **1971 pass / 198 skip**.
See note 66 §10.14.

**A5c1 CP2** adds 33 tests over the 2124 baseline. The partial added 32: `rom/__tests__/battle_text_data.test.ts`
(21; 19 ROM-dependent), `text_program_context.test.ts` (8; no ROM), and three shared-row source-oracle cases in
`text_programs.test.ts`. The finish adds one census guard in `text_runner.test.ts`: `low` is an extracted op kind,
and `ItemUseText00` is the only program that contains it (`far` `_ItemUseText001`, `low`, `far` `_ItemUseText002`).
The runner still throws on `low`. The partial's first ROM gate was **2155 pass / 1 fail**; two sequential finish
rounds pass: typecheck/build clean, ROM **2157/2157**, no-ROM **1961 pass / 196 skip**. See note 66 §10.12.

**A5d CP5 steps 1–2** adds one main_battle_transition.test.ts regression (now 17): a real wild turn during
the door sound cancels the warp's pending map song. Removing only beginBattleEntry's cancellation fails;
production restored byte-for-byte. Two sequential gate rounds pass: **2124/2124**, no-ROM **1950/174**,
typecheck/build clean. No production change (note 65 §10.17 part 1). Steps 3–5, the browser walk (`notes/65-a5d-cp5/`, an observation-only
Playwright harness, no tests added), are §10.17 part 2.

**A5d CP4** adds 18: `main_battle_transition.test.ts` (16), one independent ROM object-count test and one
hidden-vs-unused capture regression. Real main paths cover all requested entries and eight choices, E/PM/tick0,
source-slot survivors, CP1 totals and black until readiness. Includes first-living/last-enemy fixtures and Oak aliases.
Existing assertions change only for the exact schema key; the renderer fixture accepts objectCount.
32/32 production mutations caught/restored; evidence/change reasons in note 65 §10.15. Sequential gates:
ROM **2123/2123**, no-ROM **1949/174**, typecheck/build clean. Checked by Claude (note 65 §10.16); no CP5 walk yet.

**A5d CP3** adds 62 without changing any existing case: `overworld/battle_transition.test.ts` (39),
`overworld/transition_screen_render.test.ts` (14), `rom/__tests__/battle_transition_tables.test.ts` (9, all ROM).
The checked CP1 cell oracle covers every tick at all three inherited portions; tests also read the original
ticks_p0/frame_tables directly. The exporter accounts explicitly for CP1's pre-tail end() enable-flag snapshot
and direct ClearScreen assignment (note 65 §10.13). Raster coverage uses committed Pallet art and checks map-only
capture, frozen raw OBJ, BGP/OBP independence, source slots/aliases, overlap, black hold and render independence.
ROM guards pin all table bytes/pointers and every retained NPC's 1-based original object slot without reading refs.
59/59 production mutations caught/restored (`notes/65-a5d-cp3/`); one large-diff diagnostic was changed to exact
Buffer equality, then that mutation rerun. Sequential gates: ROM **2105/2105**, no-ROM **1932/173**, typecheck/build
clean. No main, legacy-transition, extractor or generated-asset change; checked by Claude (note 65 §10.14).

**A5d CP2** adds 73: new `rom/__tests__/battle_transitions_data.test.ts` (6; four ROM-dependent),
`overworld/battle_transition_choice.test.ts` (34), `overworld/sprite_index.test.ts` (16),
`audio/battle_music.test.ts` (16), and one START-register case in `main_intro.test.ts` (now 7).
Coverage: source/ROM lists, map IDs and tile, preset-name overreads, byte-wrapped choice, first-live/last-enemy
levels, custom-name leftovers, OAM rank/cap/unused slots, real movement/interactions/script writers, and real
audio-facade stop/wait/PM. Eleven old exact-command cases gain only the register metadata in their expected
objects; no test or timing/path assertion removed. Static-export's count gains the new JSON key.
46/46 temporary production mutations caught/restored (runner/evidence in `notes/65-a5d-cp2/`).
Sequential typecheck/build, ROM **2043/2043**, no-ROM **1879/164** pass. Setup twice leaves all 895 files
byte-identical; all 893 pre-existing generated files unchanged. Note 65 §10.11; CP2 awaits Claude's check.

**Intro animation CP4** adds 12 no-ROM cases: `menus/oak_speech.test.ts` +6 (23 total: both complete CP1 frame
tables, three custom-return phases, cached palette/OBJ rendering and OAM reset); new `main_intro.test.ts` (6:
both full dispatch paths, 20/40 holds and real bedroom/music handoff, late loader, boot/overlay ordering, and
with/without-save menu snapshots). The 17 existing Oak cases migrate only per note 64 §5/§10.6; reasons are in
§10.14. Existing non-Oak tests unchanged. 46/46 actual production mutations caught/restored, including three
initial survivors killed by new raw-tile assertions. Sequential gates: typecheck/build clean, ROM 1970/1970,
no-ROM 1810/160, no timeout. No browser yet; CP4 awaits Claude's check.

**Intro animation CP3** adds 41, all no-ROM: `renderer/palette_shades.test.ts` (16: twelve register values,
exact colour/font matching, $E4 no-op, unknown/ambiguous colours and canvas pass); `menus/intro_screen.test.ts`
(10: slot batches and all inherited portions, copy flag restore, numeric IDs, glyph/clear writes, both literal
slide traces and actual TextBox sharing); `menus/intro_screen_render.test.ts` (15: WX placement/clipping, context
restore, source tile order, read-only rendering, both shrink wipes, Pikachu's full mirrored pixels, all 24 real-art
slide positions, BG-before-OBJ and picture-canvas preparation). **26/26 production mutations caught/restored**;
all four gates pass sequentially (note 64 §10.12). Existing tests, OakSpeech and main.ts unchanged.

**Intro animation CP2** adds 4: two ROM extraction cases (bank-$02 shrink header/CHAN5 pointer, all commands against
the source and committed data), one ROM static-export case (extractRom/data/static byte-for-byte round-trip), and
one no-ROM sound-ID case (shrink $9c stays separate from bank-$20 meetjessiejames). Existing asset-count and ASM-ID
count guards become 183 JSON and 20 SFX. The preload-list and three-bank-difference guards remain unchanged.
**9/9 production mutations caught/restored**; all four gates pass sequentially (note 64 §10.10). No intro caller yet.

**Map-music CP4** adds 3: `main_door_audio.test.ts` (2: the real door path on the real audio, `go_inside` and `go_outside` in full before the fade's ID clear, song 88 updates after the request) and one `main.test.ts` case (a blackout supersedes a waiting warp request); 6/6 production mutations caught (note 63 §10.15).

**Map-music CP3** adds 34: `audio/index_map_music.test.ts` (13: the real facade on the real synthesizer and engines —
door 88, after-battle 72, dropped SFX, six passes, PM cancel, stop, blackout re-queue at +66, DM wait, nurse bank/last,
Mom's re-queue, the burst around a completing fade, the door-sound departure); `audio/drum_clear.test.ts` (3: the production host's ID clear on
Routes3); `main.test.ts` +12 (a door, BIT_NO_MAP_MUSIC, a connection, a battle return, the evolution queue, the catch-demo
return, the blackout's two requests, CONTINUE, the script restore, Mom, the nurse); `pallet_town.test.ts` +2,
`oaks_lab.test.ts` +1, `pokecenter.test.ts` +1, `display_commands.test.ts` +1, `status_screen.test.ts` +1.
**36/36** one-line production mutations caught/restored (note 63 §10.12). Existing-test edits are listed there.

**Map-music CP2** adds 23: `audio/play_sound.test.ts` (20: real-engine 88/72 starts, same-song/battle restart,
PM cancel, re-queue, current/saved bank aliases, dropped PS, PN numeric reload/music or SFX, SA completion/second
stop, DM/PW waits, ID-only clear, six music/SFX-only passes, both blackout outcomes, UI volume ownership);
`audio/sound_ids.test.ts` (3: all 49 music and 19 SFX IDs against independent ASM header/layout counts,
committed-track coverage/direct-Flute exclusion, bank-aware reverse lookup). New `test/audio_request_rig.ts`
uses the existing real audio rig, unchanged. All 54 prior audio tests remain byte-identical; **44/44** one-line
production mutations caught/restored (note 63 §10.10). Typecheck/build and both suites pass. Facade/caller/main
wiring remains CP3; no generated-data changes.

**V2c CP4** adds 17: 16 real main/controller cases for the map/flag/status selection, 61-frame frozen ZZZ,
100-tick portrait/ASM data, map-view/wake/facing restore/19-frame close, resumed following, party text/cancel
and SWITCH target, row-specific icon suppression, battle/awake negatives, medicine cancellation and Flute
tripwire; one renderer case loads the committed emotes and checks the ZZZ sheet/rectangle. 34 one-line
production mutations caught/restored (note 62 section 10.10). Typecheck/build clean, both suites pass; known
text-program timeout passed alone and in the full ROM rerun with four workers. CP5 remains pending.

**V2c CP3 revision** replaces the five flag-only path simulations with actual main new-game/CONTINUE/door/
blackout/connection tests and Bill's deposit through main's live callback. Nurse tests run both maps and the
skipped heal commands; song tests assert all frame anchors, wait-only restore, A-release Hold and script end;
follower/overworld tests pin the frozen buffer, no idle/turn and B-held collision. Net +9 to CP3's 1827 baseline;
23 one-line production mutations caught/restored (note 62 §10.8). CP4 remains pending.

**V2b CP3** adds 28 in two new files: `story/pewter_city.test.ts` (27: default museum resets, four east triggers
with Brock off/on, six nearby misses, registered source programs/YES/NO, nine complete talk/trigger flows through
real input/text/controller/committed geometry, 185/329-pass routes, actor endpoints/facings, +2 handoffs,
museumguy/cities1, direct +20 end text and late SFX, all four exit timelines, HIDE/RESET updates and restored
STAY/NONE vs reloaded STAY/DOWN); `story/pewter_tripwire.test.ts` (1: new direct/command BEAT_BROCK setters require
a named east Route3 connection). Removed only PewterCity:3/:5 from the old handler census exclusions; every
other existing test is unchanged. All 35 temporary production mutations caught/restored (note 61 §10.16).
ROM **1806/1806**, no-ROM **1652/154**, typecheck/build clean, no timeout. Claude checked CP3 (passes).

**V2b CP2** adds 55 in six new files: `overworld/simulated_joypad.test.ts` (14, one ROM-gated: raw counts,
overwrite, nine reverse lists, collision flag, independent ASM and symbol-addressed ROM bytes),
`overworld/native_npc.test.ts` (9: frozen map, route release, retained status/delay/bytes, ready recompute,
actual `$40` render and separate facing/image), `overworld/simulated_player.test.ts` (2: bypass/normal
collision and simulated step policy), `input/joy_ignore_controls.test.ts` (1: real input/edges),
`script/npc_movement_script.test.ts` (24: all nine paths/Done, NO_INPUT, three Pikachu reversal traces,
opening/close/SFX handoffs, ShowObject persistence/updates and four exit timelines), and
`native_dispatch.test.ts` (5: actual main dispatch, transitions and both pass-clock parities for initial
and RESET continuations). Every existing test file is unchanged. The existing Vitest-only main transform
adds two bindings; no production test hook or relaxed test limit. All 31 temporary production mutations
were caught and restored byte-for-byte (note 61 §10.12). ROM **1778/1778**, no-ROM **1624/154**, typecheck/build
clean; no timeout. Engine only; Claude's CP2 check is next, CP3 has not started.

Healing-machine CP4 (2026-10-16, note 59 §15) re-ran typecheck, production build,
the full ROM suite and the no-ROM suite **twice each**: both ROM runs **1687/1687**,
both no-ROM runs **1550 pass / 137 skip**, both typechecks/builds clean. No timeout,
rerun or test edit was needed. Muted Chromium on spare port 5194 verified the actual
Viridian nurse with parties 1 and 6, screenshots through J+170 and audio-call traces;
normal RAF/audio-clock runs matched too. No runtime/test/data changes or shipped hooks.
The user separately play-tested the machine successfully; Claude checked CP4 and closed the slice (2026-10-16).

**A5b7g1 CP1 (tests only)** migrates the A6e nurse fixture to the real nurse YES
branch/hosted TextBox and program spy, preserving all movement, image, facing,
follow-buffer and rendering assertions. The A6d pushed hop now dispatches a real
display/program. `script/text_commands.test.ts` (7) uses displays for sound,
silent A/B waits, Hold/direct close, HideObject and end-of-script dismissal;
`text/textbox.test.ts` (31) uses standalone PrintText instead of legacy endings.
Their headers map nine removed test instances to existing source-path coverage.
Sixteen new cases: `main.test.ts` +6 (first SAVE-close picture, retained ITEM
scanout, each at three offsets), `menus/save_menu.test.ts` +4 (unmasked R2+10
sound delay, bottom-third message removal at three offsets), `menus/bills_pc.test.ts`
+3 (both submenu labels and the empty bottom box), `text/text_census.test.ts` +3
(reachable plain calls are text/FAR-only; awaitInteraction objects resolve;
approved getText consumers, AST-based and no ROM). Existing main YES tests also
assert final TextBox dismissal. All seven reviewer mutations caught and restored
byte-for-byte (notes 51 M2/M10 and 53 M1/V9/M6/V8/M5). Net **+7**; two fresh
ROM runs **1570/1570**, no-ROM **1440/130**, typecheck/diff clean. Note 54 §10.
CP2 retirement/F-1 and its verification are recorded in the following entry.

**A5b7g1 CP2** adds five source-path cases: `script/text_commands.test.ts` +2
(now 9), requiring `textButtonWait` to reject both a closed box and standalone
PrintText without reading input; `story/oaks_lab.test.ts` +3 (now 35), opening
both posters and e-mail through real hidden-event lookup during the starter await,
checking logical coverage, visible border/glyphs, dismissal and return to the same
await/ball interaction. Pickup text inspection drops its unreachable legacy
branch, the small-handler census retains its negative command assertion without
narrowing to a deleted union case, and TextBox fixtures use the default
DisplayTextID wrapper. All CP1 coverage remains. Three fresh ROM processes pass
**1575/1575**; three no-ROM processes pass **1445/130**; typecheck/build clean.
Ten temporary production mutations caught/restored (the seven CP1 reviewer
lines plus close beep, invalid non-display input fallback and F-1). Browser
results and final handoff: note 54 ?11. No extractor/generated-data change.

A5b7f2 CP5 adds 6 main SAVE integration cases: YES taps at three idle offsets,
actual localStorage save/reload, NO/B without writes and held-A release/direct
seven-frame close. All nine SAVE production mutations were caught/restored:
early/duplicate write, redisplay, right chooser, early question, short 128,
outer acknowledgement, ASCII colon, short final 30. Final ROM **1563/1563**,
no-ROM **1433/130**, build clean. Muted browser verified actual save sound,
YES/reload/title/CONTINUE at saved coordinates, NO and walking (note 52 §14).

A5b7f2 CP4 adds 10: `menus/save_menu.test.ts` (8, actual input/typed text,
opening/write anchors, info cells, no-save answers, all waits and held-A
release), left YES/NO placement and narrow-colon rendering. ROM **1557/1557**,
no-ROM **1427/130**. Shared chooser defaults remain unchanged.

A5b7f1 CP3 adds 31: `main.test.ts` (25, actual main dispatch and input,
three idle offsets on every return, close counts, sprites, WRAM resets,
legacy SAVE bridge), `menus/start_menu.test.ts` (+5 tail/transfer cases),
`menus/screen_tiles.test.ts` (+1 retained overlay scanout). Vitest alone
exposes main's lexical bindings and omits automatic startup; the production
entry has no test controls. Four production mutations caught and restored.
ROM **1547/1547**, no-ROM **1417/130**; muted browser passed (note 52 §12).

A5b7f1 CP2 adds 17: `menus/start_menu.test.ts` (15 real-input cases for
opening +20/+23, both layouts, idle taps, source wrap/Delay3, arrows/sound,
five-frame closes, raw saved row, Buffer2 and immediate redisplay) and
`menus/menu_input.test.ts` (+2 last-placed-row cases). Main integration and
browser verification remain CP3. ROM **1516/1516**, no-ROM **1386/130**.

**How it runs**

- **Setup** (`src/test/setup.ts`) stubs `fetch` to serve `data/*.json`, and calls
  `process.exit(1)` if `data/` is missing.

- **Helpers** (`src/test/helpers.ts`): `makePokemon(overrides?)`,
  `mockRandom(values[])`, `mockRandomFixed(value)`, `restoreRandom()`.

- **Battle messages** are `string[][]` — `result.messages[0][0]` or
  `result.messages[0].join(' ')`.

**By area**

- **Town Map input** — 4 in `menus/town_map.test.ts` (V5g3 checkpoint-03): SFX_TINK, wrapping and direction-before-exit priority.

- **Extraction** — 100 in `src/rom/__tests__/extraction.test.ts`; compares each
  extractor with the JSON in `data/`. Needs `ROM_PATH`, skipped otherwise.
  Its Pikachu and old-man pixel tests compare against pret's PNGs in
  `refs/pokeyellow/gfx/` and return early if `refs/` isn't cloned. The V1 block
  (added in V1a) checks the new maps against values transcribed from the ASM:
  trainer headers, NPC ids and facing parsed from `data/maps/objects/*.asm`,
  item balls, and the leaving-sign bug.

- **Static export** — 8 in `src/rom/__tests__/static_export.test.ts` (R1a, plus A5b2's
  explicit `map_sprite_sets.json` and StatusScreen CP2's `move_names.json` registration checks): key shape, the four grays,
  lossless PNG round-trip of all 521 images, extracted JSON
  == `data/`, and **`static/` not stale**. If that last one fails after an
  extractor edit, re-run `npm run setup pokeyellow.gbc`. Needs `ROM_PATH`.

- **Battle** — 373 tests across 13 files in `src/battle/`. `encounter.test.ts` adds the
  A6b encounter gates and indoor/FOREST/water rules. `catch_demo.test.ts` (V1d, 11)
  was deleted with the old catch-demo renderer in A5f checkpoint-05; the demos are covered by
  `main_catch_demo_battle.test.ts` and the battle-session tests. `trainer_flow.test.ts` (V1c)
  covers the trainer rules as data: meet/victory music, end-text pages (every map
  trainer's first line fits), the pic scroll, the win/loss step lists, and that every
  trainer class resolves to an exported pic. `data.test.ts` checks every trainer-party
  and wild species resolves (V1c).

- **Walk pace** — 29 in `src/overworld/walk_pace.test.ts` (A6a + A6b): the pass clock and `Delay3`,
  frames per step for the player (16), a normal NPC (34), a fast NPC (18) and an NPC in
  step with the player, the turn rule, the `UpdateSprites` call points, the walk
  animation with the mirrored frame, the ledge hop's jump table, wanderers' rests, and
  Pikachu's happiness-dependent animation.

- **Tick clock** — 11 in `src/core/tick_clock.test.ts` (2026-09-25): the Game Boy rate
  held on 60/120/144/165 Hz displays and the background worker, the leftover time kept,
  the backlog dropped after a long gap, and the `-`/`+` stops.

- **Viridian City** — 21 in `src/story/viridian_city.test.ts` (V1e): the city's map
  script as data (which check fires per resting state, the Gym-door quirk, the badge
  rule), every command list (sleeping push, Gym push, forced demo, walk-aways, Pikachu
  stepping aside, repeat demo), old-save state derivation, and a guard that no "demo"
  text is back in `data/`.

- **Pikachu spawn** — 10 in `src/pikachu/pikachu_spawn.test.ts` (V1b): Yellow's
  spawn states per warp, and placement + facing per state.

**Added per slice (newest first)**

**Opening checkpoint-12b2c2-2c2 (note 133)** adds `menus/intro_helper_timing.test.ts` (23 no-ROM cases). It checks DelayFrame's exit, STAT wake and HALT retry, DisableLCD's IE mask and LY poll, ClearObjectAnimationBuffers' 614 instructions, PlayMusic's 641-cycle song start and SFX-clear order, the three observed joypad paths, both copy sizes, two GDMA stalls, distinct audio costs, the BGP short and long paths, the first STAT wait, and SET_PAL_GENERIC through Delay3. The report records the 10 mutation results.

**Opening checkpoint-12b2c2-2c1 (note 132)** adds `audio/intro_setup_audio_timing.test.ts` (85 no-ROM cases). It replays 78 native histories with 57 updates each against the real SFX engine, covering both setup call sites, all six timing classes, purity, domain checks, PlayMusic clearing SFX 194, the channel observation and module ownership. The report records the 43 mutation results.

**Opening checkpoint-12b2c2-2b (note 131)** adds `menus/intro_handler_timing.test.ts` (22 no-ROM cases). It checks instruction costs and store marks against seven captured histories with 2,279 VBlank and 313,250 LCDC services, covers branch validation and generator independence, and runs six sample services through the CPU and display clock. The report records the 35 mutation results.

**Opening checkpoint-12b2c2-2a (note 130)** adds `menus/intro_cpu.test.ts` (113 no-ROM cases) for dispatch and vector selection, HALT retry and wake, EI/DI/RETI, IF stores, validation, and module ownership. The SameBoy fixture covers 98 probe rows and 615 dispatches. The report records the exact counts for all 29 killed mutations.

**Opening checkpoint-12b2c2-1 (note 129)** adds `menus/intro_display_clock.test.ts` (344 cases, no-ROM): the unused display clock against a byte-copied SameBoy capture (`__fixtures__/intro_display_clock_reference.json`; 7 dot-by-dot timelines, off/on rows, 1354 CPU STAT stores, exact-dot STAT edges, 180 fuzz profile/acceptance cases, register and DMA changes, interface behaviour). The tests read `notes/128-.../dot-calibration.json` too. Totals: ROM 7414/7414; no-ROM 7046 pass / 368 skip; 290 files. Bundle unchanged. 48 mutations: `notes/129-opening-checkpoint-12b2c2-1/run-mutations.py` (bounded, resumable). Review PASS re-ran them from a byte copy with a fresh cache; counts matched. Its source SHA256 `4139968e…7c27`.

**Overworld RNG slice (#91)** adds nine: encounter Add/Sub boundary; four owner/census
cases; main VBlank carry/battle exclusion; gift DV order/inherited borrow; NPC carries;
Pikachu glance/antic carries. Two existing cases rewritten as briefed, one authorized DV
retitle, none deleted. Twenty-six fixed-byte pins converted, seven plain mutations caught;
note 74 §8.

**Timing-tests slice (#90)** adds one suite-wide timeout guard (`suite_timeouts.test.ts`),
removes all 27 numeric overrides, and makes the cached render budget best-of-10. Three plain
mutation witnesses and two simultaneous ROM suites pass their checks; no case renamed or
deleted. Note73 §4.

**A5c3f checkpoint-11f** adds two: `battle_bridge.test.ts` guards against production imports
of `src/test/`; `battle_state.test.ts` pins the party-slot fixture's zero padding after `@`
for both nickname and OT in a nonzero slot. Fixture writers move verbatim to
`src/test/party_slot_fixture.ts`; no cases or snapshots retire. Four mutations caught by plain
assertions, including §11.97's new padding witness. Note72 §10.33.4.

- **A5c3f checkpoint-07b continued2** (2026-10-28, Codex; note72 §10.10.6 onward, awaiting Claude):
  `battle_world.test.ts` adds27 no-ROM cases for all input/output rows,12 options combinations, money,
  exact event/dex bits, current-box raw codec, bag capacity and post-battle quantities, modifier and
  real ball/happiness/EndOfBattle reads. `battle_world_composed.test.ts` adds two04b-harness cases,
  Route1 EXP/seen/owned/money and Bug Catcher prize, entered through the bridge.14 mutations fail
  plain assertions. The two earlier item0 cases stay in `battle_bridge_io.test.ts`; no old tests edited.
- **A5c3f checkpoint-07a continued4** (2026-10-28, Codex; note72 §10.9.12 onward, awaiting Claude):
  `battle_bridge.test.ts` adds10 no-ROM cases: raw66-byte identity/extremes, all190 internal species,
  all165 move PP tables and Up counts, live fields/statuses, all87 accepted single glyphs, strict NULL/@,
  the real host's Nidoran male tile, the production import census and a failing-first lazy HUD regression.
  All13 mutations fail plain assertions. The unused-import guard gains bridge/text codec; only the
  accepted name-buffer seeds alter old fixtures. Four snapshot files have24 audited name-only updates.
- **A5c3f checkpoint-07a item0 / stop** (2026-10-27, Codex; note72 §10.9): the existing flipped-picture case
  now asserts the player back's sprite owner orientation; Claude's b fails plainly. One canonical flip constant,
  with INIT's old-test alias carried to11. Codec migration stopped at NULL-vs-terminator / uninitialized name
  reads in unchanged fixtures; all provisional codec changes removed. No new cases or snapshot changes.

- **A5c3f checkpoint-06** (2026-10-27, Codex; note72 §10.8, awaiting Claude):16 no-ROM cases in
  `battle_pictures.test.ts`, from358 committed PNGs. Pixel-exact front/back boxes, forced ghost/trainer dimensions,
  all trainer rows, synthetic flip pipeline, independent sprite owner and21-OAM scanout, browser/pngjs equality,
  and a real04 opening frame with named enemy/back/HUD/ball pixels before its snapshot. All12 mutations fail
  plain assertions. Item0 adds two hBaseTileID assertions to the old animation suite; mutation j fails both.
  All old snapshots/tests remain unchanged except item0 and the import guard; no extraction or trainer_flow edit.

- **A5c3f checkpoint-05** (2026-10-27, Codex; note72 §10.7, awaiting Claude):
  `battle_move_anim.test.ts` adds18 no-ROM cases/18 own ledgers for the non-SGB OFF animation, real host/screen/audio,
  register waveforms, hit-sound bands, blink copies and cleanup. The Route1 Tackle span is123 frames including the
  existing outer Delay3/refresh. All14 mutations fail plain assertions. Item0 adds three cases and text-entry Buffer1
  assertions in `battle_start.test.ts`; b/g/h/j/n all fail plainly. Old rig and all old snapshots remain unchanged.

- **A5c3f checkpoint-04b continued** (2026-10-27, Codex; note72 §10.6, awaiting Claude):
  `battle/battle_start.test.ts` adds20 no-ROM cases and16 independent composed ledgers from the first
  post-transition frame through EndOfBattle/restores. Real menus, item bodies, turn/faint/EXP and retained RNG;
  four scan tests pin §11.9's E000 modelling boundary. All16 mutations fail new plain assertions (17 runs,
  both battle-type variants). Bait/Rock histories prove the unused binder's source-defined badge alias fix.
  Old tests/snapshots/rig unchanged except the import guard addition; entry forwards the loop's trainer type.

- **A5c3f checkpoint-04b item 0** (2026-10-27, Codex; note72 §10.5): two new no-ROM cases in
  `battle/battle_init.test.ts` (21 total), for stale trainer class and mirrored picture columns; plain assertions
  pin the 49-cell enemy pic, player HUD and own OAM X. Claude's C/F/L/S/V all caught by plain assertions.
  The 11 ledgers change only their22 empty-program key entries. StartBattle work stopped at the brief's enemy-scan
  condition; the rest of04b is incomplete, with no new engine entry or loop bound.

- **A5c3f checkpoint-04** (2026-10-27, Codex; note 72 §10.4, awaiting Claude): 19 no-ROM tests in
  `battle/battle_init.test.ts`, with 11 new ledgers through the real state/host/printer/audio owners. Pre-transition
  draws/WRAM, opening frames/text, party balls, ghost/Marowak/Pikachu branches, Safari bounds, gym byte and retained
  RNG. All 12 requested mutations caught and restored; daycare-selector regression fails before its unused-loader
  fix and passes after. Earlier tests/snapshots unchanged except the unused-module guard's two additions.

- **V2a CP2** adds 16 ROM extraction tests: five full-map comparisons and eleven source/structure,
  stock and malformed-payload checks. ROM **1703/1703**, no-ROM **1550 pass / 153 skip**, 95 files;
  typecheck/build clean. The user approved four omitted fixtures' new Pewter rows/counts and the
  generated map_sprite_sets additions; all existing assertions retained (note 60 §14). Setup twice:
  all 888 files identical, 872 prior files unchanged; no runtime wiring. Initial unchanged text-source
  timeout passed on unchanged rerun; final gates passed without a timeout. Stop for review before CP3.

- **Healing-machine CP3** adds 14: `overworld/healing_machine.test.ts` (9: every one/six-member render/call/return anchor, positions/flips, channel-driven wait, late/unready audio, zero-party guard, saved OBP1, awaited map art); `renderer/obj_palette.test.ts` (2: register mappings, real RGBA/cache/transparency); nurse +2 (same-tick update/heal/restart, no reads, one BG tick, retained OAM); bookshelf display +1 (real TV routing, note 56 N-2). The old A5b5c/A6e nurse assertions remain, on the real audio rig. The facade test now pins preloading/cached synchronous start. Eleven mutations caught/restored byte for byte. ROM **1687/1687**, no-ROM **1550/137**, typecheck/build clean; no timeout. No generated changes. Note 59 §14; browser remains CP4.

- **Healing-machine CP2** adds 17: `audio/fade_audio.test.ts` (12: fade steps, exact update-40 stop/restore, completion before SFX interpretation on all four channels, immediate/no-music/second stops, NR50 reads/reload/underflow, idle StatusScreen ownership, track latch, real gain write, machine SFX commands and update 11); `audio/index.test.ts` (1: public API, pre-unlock safety, real clock and synchronous preload); extraction +3 (header/pointer, source/data, bank-$1f equivalence); static export +1 (177 JSON and the SFX). Six mutations caught/restored byte for byte. Setup twice: all 878 outputs identical, all 876 prior files unchanged. ROM **1673/1673**, no-ROM **1536/137**, typecheck/build clean. One unchanged text-source comparison timed out on the first full ROM run, then passed on rerun; note 59 §13. Nurse wiring remains CP3.

- **StatusScreen CP5 (verification only)** adds no tests or runtime hooks. All four gates ran twice: ROM **1656/1656**, no-ROM **1523 pass / 133 skip** (91 files), clean typecheck and build. Fresh muted Chromium on **127.0.0.1:5193** exercised three party pictures (Pikachu 5×5, Ivysaur 6×6, Charizard 7×7), both Bill branches, both battle party modes, and Potion's result/return. Visual inspection of both pages and the contact sheet found no seams/clipping; independent full-PNG mirror/remap comparisons matched every pixel of the padded picture region on both pages. NR50 and native master-gain automation dip/restore were recorded without audible output. No page errors, failed assets or save writes. Source/data unchanged; evidence and fixture limits in note 58 §16.

- **StatusScreen CP4** adds 12: `menus/party_menu_opening.test.ts` (6: both hosts/prompts at all three BG phases), `menus/field_medicine.test.ts` +1 (exact result palette/PrintText/hold and return phases), `menus/field_medicine_input.test.ts` +1 (real no-effect prompt/return), `main.test.ts` +4 (START opening at three offsets and actual medicine white/reveal). The existing overworld STATS test also enforces Q+22 reveal / Q+25 read. Every prior medicine assertion is preserved, with +7/+3/+32 timing changes. Eleven temporary mutations caught/restored byte for byte; note 58 §15. ROM **1656/1656**, no-ROM **1523/133**, typecheck/build clean. CP5 browser verification remains pending.

- **StatusScreen CP3** adds a net 35: `menus/status_screen.test.ts` (30, replacing the two legacy stats tests), `menus/screen_tiles.test.ts` +1 (multi-byte numbers and shared PrintLevel), `main.test.ts` +3 (actual overworld/voluntary/forced battle dispatch), `story/pc.test.ts` +3 (actual host timing/ownership at three offsets). Both Bill STATS tests now require white through Q+6, Buffer1 at Q+3 and first read Q+9. Ten temporary production mutations caught and restored byte for byte; note 58 §14. ROM **1644/1644**, no-ROM **1511/133**, typecheck/build clean. CP4 and CP5 remain pending.

- **A5b7g2 CP2** adds 27: `story/bookshelf_display.test.ts` (25: plain predefs at +20, books/Diglett/statues at +23, closes, owned 1 vs 2 through the controller, facing-up one tile, Town Map, hidden-event priority, Lab free-move poster/e-mail/shelf) and `oaks_lab.test.ts` N-2 (guard Delay3) plus N-3 (borderless free-move NPC). Five mutations were caught and restored: facing gate, second tile, book box keep, owned threshold 1, free-move script ids ignored. ROM **1604/1604** (89 files), no-ROM **1474/130**.

- **StatusScreen CP2** adds 5: `rom/__tests__/status_screen_data.test.ts` (4: all 165 display-name keys/spellings and the static mirror, independent ASM move IDs/names without ROM, unchanged ROM constant-name IDs plus display strings, bold P at 04:5682 against independent 1bpp expansion and committed/pret PNG pixels); `static_export.test.ts` +1 (move-name JSON registration; the existing image guard/round-trip/staleness checks include the new P tile). Two new cases need ROM; the three new skips include registration. Setup twice is byte-identical, all 873 prior generated files unchanged. ROM **1609/1609** (90 files), no-ROM **1476/133**; typecheck/build clean.

- **A5b7g2 CP1** adds 2, no ROM: `rom/__tests__/hidden_event_programs.test.ts` derives each current map's hidden-event predef from refs' table, routines and `bench_guys.asm` (8 checked; the right poster pinned as a branch for CP2), and checks every hidden-event program and `BookshelfTileIDs` target is extracted. The ROM program test covers the 28 new labels op for op. ROM **1577/1577** (88 files), no-ROM **1447/130**.

- **A5b7e CP3–CP5** adds 37: `menus/bills_pc.test.ts` (25, retained layout/timing, text flags, source checks, add-before-remove, happiness/release, stats/chooser/save); `pikachu/pc_follower.test.ts` (6, eligibility vs coverage/status 0, old pixels/antic offsets, healthy/fainted withdrawal, consumed spawn states); `menus/stats_screen.test.ts` (2, shared pages and silence/render input); `story/pc.test.ts` +4 real-input controller flows (now 13, per-tick taps, follower before glyphs/through close, Change Box save). Prior bridge cases now check retained entry/return. Final ROM **1499/1499**, no-ROM **1369/130**, 83 files. Eleven temporary production mutations were caught and restored: menu beep, instant post-list text, release-NO reset, starter release, remove-before-add, missing save, B saves, lost offset, nonstarter happiness, eager covered initialization, missing result sprite update. Browser evidence/result: note 49 §14.

- **A5b7e CP2** adds 26: mon-list LV/100 layout, choice/cancel flag clears and SELECT redraw (+8); single-spaced menu input (+1); YES/NO flag timing (+1); LV/ball opaque rendering (+1); medicine species/custom-name capitals (+2); storage serialization/starter stand-in (new `pokemon_storage.test.ts`, 2); DEPOSITED tier/clamp/direct mood behavior (new `pikachu/pikachu_happiness.test.ts`, 11). Existing PC/controller tests now require typed post-list questions/results/retries, fast quantity draw +12/read +13, and no-delay reset on parent reentry/exit. ROM **1462/1462**, no-ROM **1332/130**, 80 files.

- **A5b7d** adds 43 net (incl. review F-1's 3 cursor tests): `menus/pc.test.ts` (30, real input and PC source flows), `story/pc.test.ts` (9, actual hidden-event/controller dispatch, +20/+23 anchors, transfer/input ownership and bridge/close), `menus/toss_item.test.ts` (5), one silent-choice timing regression and one opaque tile-rendering regression. Three legacy PcMenu caller tests moved from `items.test.ts` into the PC suite. ROM **1433/1433**, no-ROM **1303/130**, 78 files. The existing ROM text-program fixture independently source-matches the six added Oak-PC records.

- **A5b7c2** adds 38 net. No-ROM: `menus/hp_bar.test.ts` (16), `menus/party_menu.test.ts` (6), `menus/field_medicine.test.ts` (8), and 3 `menus/bag.test.ts` cases (the saved cursor, a toss of 2, and the parcel's NotYours line). `items.test.ts` drops its two `ItemMenu` field-use cases (the selected-slot check moved into field medicine). ROM: 7 heal-SFX cases in `extraction.test.ts` (now 100). ROM **1386/1386** in 74 files, no-ROM **1256/130**. The review fixes (note 46 F-1–F-3, by Claude) add 7: `menus/field_medicine_input.test.ts` (4, the real input module with per-tick edges, not the mocked "pressed until read" rig) and 3 result-screen cases in `field_medicine.test.ts` (now 11). ROM **1393/1393** in 75 files, no-ROM **1263/130**.

- **A5b7c1** adds 17, all no-ROM: `menus/bag.test.ts` (12), one `list_menu` re-arm case, one emptied-slot list case, one `items.test.ts` empty-slot case, one field-use case, one use-routine case, and one `story/mart.test.ts` whole-stack sale. `writeNumber` and the merge reset are extra assertions on existing tests. ROM **1348/1348** in 71 files, no-ROM **1225/123**.

- **A5b7b** adds 31, all no-ROM: `menus/screen_tiles.test.ts` (5), `menus/quantity_menu.test.ts` (3), `menus/list_menu.test.ts` (6), `story/mart.test.ts` (16), two more `menu_input` cases (now 7), and one `bg_transfer` case (now 4). Two ShopMenu cases left `items.test.ts`. CP6's six mutations were caught and reverted: the repeat counter skipping Delay3, a scroll off by one, halving each price instead of the total, the MONEY box changing before YES, subtracting before the bag add, and `press_ab` in the quantity box. ROM **1330/1330** in 70 files, no-ROM **1207/123**. The review's F-1 fix adds one `story/mart.test.ts` case (A+B together on BUY takes A): **1331/1331**, no-ROM **1208/123**.

- **A5b7a** adds 57 net: 49 in `text/text_numbers.test.ts` (BCD flags/cursor/
  frames, immediate decimals, typed bindings and committed programs), four
  standalone no-delay integration cases in `text/textbox.test.ts` (now 34), six
  Canvas glyph/spacing/sheet/scale cases in `menus/menu_render.test.ts`.
  Removes two obsolete unsupported-number cases from `text_runner.test.ts`
  (now 21). All 57 are no-ROM. ROM **1299/1299**, no-ROM **1176/123**.

- **A5b6** adds 47: notebook/N-1 +10; menu input and blackboard +10; Town Map double-close +10; Oak standalone programs, cue/2B, retained boxes, naming returns and input +17. `school.test.ts` (13), `menu_input.test.ts` (5), `town_map_sign.test.ts` (10), `oak_speech.test.ts` (17), and two text-runner regressions. The old transitional textbox case was replaced. The implementer's production mutations are in note 37; the review passed in `notes/38-a5b6-review.md`. Neither committed self-mutating tests.

- **A5b5c** adds 43: two Lab review regressions; `rom/__tests__/overworld_sprites.test.ts`
  (3 ROM-dependent), `overworld/npc_sheets.test.ts` (6), `menus/yes_no_menu.test.ts`
  (12), `story/choice_timing.test.ts` (4), `story/pokecenter.test.ts` (16).
  Tests cover all sprite sizes/pret pixels, every still-sprite facing, invalid
  sheets, menu +3 reads/+15 answer tails, real caterpillar/old-man branch timing,
  first/repeat/CANCEL nurse programs, saved first-use flag, coverage/box hides,
  69-frame Pikachu walk, 40-frame bow, fainted slot facings, pause/held-input
  behavior, actual-script dispatch, 17-frame close and Pewter tripwire.
  Five in-memory mutations cover old sprite decoding, still classification,
  both menu delays and NO's blackout callback. Only the old A6e quick-text
  fixture adapts its command vocabulary; its original assertions are unchanged.

- **A5b5b** adds 39: `story/pallet_town.test.ts` (7),
  `story/oaks_lab.test.ts` (30), `audio/rival_start.test.ts` (2).
  Coverage includes source programs and grouped displays, live Lab branches,
  borderless opening, +20/+23 glyphs, 23/15 closes, both 61-frame bubbles,
  real gift jingle before party/flag changes, nested free-movement handlers,
  the guard, successive display revisions, unchanged movement arrays and
  battle metadata, the I1 gift-flag tripwire, and five in-memory mutations.
  The alternate rival music entry matches independently parsed ASM and retains
  the committed track unchanged. Existing small-handler tests now require
  Mom to preserve the blackout destination and classify Pallet/Lab as migrated;
  all A6/controller/nurse timing tests remain unchanged.

- **A5b5a** adds 49: `story/text_handlers.test.ts` (2),
  `script/display_commands.test.ts` (7), `story/small_text_handlers.test.ts` (40).
  Coverage includes live dispatch, envelope options, retained YES/NO and
  HEAL/CANCEL positions, 61-frame bubble, asynchronous healing music and the
  real CHAN1 return at update 136, migrated DelayFrames input ownership,
  all small-handler branches, exact first-write/close costs, give/hide/flag
  order, full bags, TV hidden-event routing, no-legacy-text and 30-object census
  tripwires, plus three in-memory mutations. Existing Route 1 and Viridian
  builder tests now assert source programs and display envelopes; the A6/nurse
  timing tests remain unchanged.

- **A5b4** adds 49: three ROM data/ASM tests in `map_sprite_sets.test.ts`
  (now 20, ten ROM-dependent), 21 pure runner tests in `text_runner.test.ts`,
  15 session/close tests in `textbox.test.ts` (now 30), eight pickup/controller
  tests in `item_pickup.test.ts` (now 24), and two `map_text_calls.test.ts` tests.
  All emitted sprite sets compare against ASM, including an in-memory set-3
  mutation. Runtime selection/allocation shares the independent 19-map fixtures.
  Session mutations check close +1, missing UI coverage, and keep gaining +3.
  Existing printer/BG tests remain unchanged; existing close/pickup assertions
  now include cartridge reload costs, opening order and sound input ownership.

- **A5b3** adds 27: 17 ROM-dependent tests in `rom/__tests__/extraction.test.ts`
  (four SFX headers, committed JSON, independently parsed ASM commands, music/SFX
  kind, all-header bank comparison, and both banks' differing return updates),
  plus 10 no-ROM tests in `audio/sfx_key_item_pc.test.ts` (key-item note starts,
  perfect-pitch/wave registers, three PC traces, 121/70/18/22-update waits and
  the actual Forest track's silent hand-off/tempo preservation). The existing
  preload-list test covers the four added names. ASM comparisons return early
  when refs are absent, matching A1a; bank/ROM assertions still run with ROM_PATH.

- **A5b2** adds 18: `rom/__tests__/map_sprite_sets.test.ts` (17; 7 need `ROM_PATH`
  and throw if `refs/pokeyellow` is missing) and one registration check in
  `static_export.test.ts`. Without ROM the file checks the committed ids, picture
  classes, split selection, slot allocation and the 19 current walking-half counts.
  With ROM it compares the three tables, all 82 sheet sizes and the current object
  lists to pret. Since A5b4, selection, allocation and close-frame counts are imported from
  the runtime `overworld/sprite_sets.ts`. ROM mutations stay in memory.

- **A5a** adds 53:
  - `text/text_printer.test.ts` (24): place-then-delay and final delay, held input,
    actual-read edges, controls, protected/sound waits, 5+5 scroll, 20-frame para,
    30/30 blink, contraction tiles, clipping and no word wrap.
  - `text/bg_transfer.test.ts` (3): persistent third-frame phase and fast/medium traces.
  - `text/textbox.test.ts` (15): DisplayTextID / PrintText openings, silent ending,
    fresh A/B and A release, prompt's two waits, retained transfer,
    font-extra rendering, render independence and trainer music callback timing.
  - `rom/__tests__/text_decoder.test.ts` (11, three require ROM): strict byte decoding,
    cursor controls, glyphs, the game_text SHA256 (with A5b1's trailing `<PROMPT>`s
    stripped), map widths and all current map strings against pret's text macros.
  - Existing text/pickup assertions now use held input at actual reads; A1b's
    73 / 181 updates from completed text to close remain unchanged.

- **A5b1** adds 7: `rom/__tests__/text_programs.test.ts` (ROM-dependent; the ASM checks
  return early without `refs/`): every listed label extracted; every program op for op
  against pret's macros; the JSON equals the extractor; every TextPointers entry's call
  reproduced from pret's statements; every current medicine result of
  `PartyMenuItemUseMessagePointers` listed; pinned calls (both Mart tables, the forest sign bug,
  nurse, Mart sign) and programs (FAR return, key-item sound, Potion's operands).

- **A1c** adds 46:
  - `overworld/trainer_sight.test.ts` (12): `TrainerEngage` in screen bytes (range, axis,
    behind, the $fc quirk and its unreachable rewrite, the left edge at X = $00, the latch, the
    Power Plant), header order, `swap(d) − 1`.
  - `overworld/map_trainers.test.ts` (23): the pop-in quirk on youngster5's geometry, where
    sight runs (not mid-step, not a map's first pass, after a battle through `EnterMap`'s
    update), the script phases, the T+133 / T+131 walk-up timeline, the adjacent case, the
    talk path, the reset, the seen gates (hidden items pass), `EmotionBubble`.
  - `input/joy_ignore.test.ts` (4, with a stubbed `window`): the mask on held and pressed,
    the raw edge.
  - `overworld/trainer_tripwires.test.ts` (3): no OVERWORLD sight trainer (the hop
    midpoint, V4), `TRAINER_MAPS` against pret's scripts.
  - `walk_pace.test.ts` (+3): `MoveSprite_`'s status rule; extraction (+1): the Forest's
    sight ranges and header order = slot order.

- **A1b** adds 52:
  - `items.test.ts` (23): slot-order/99/byte rules for bag and PC, selected-stack
    removal, verbatim save restoration, failed buys/transfers, and duplicate-stack
    consumption through field and battle menu input.
  - `script/text_commands.test.ts` (originally 13; 7 after A5b7g1 CP1): retained
    displays, sound waits, silent A/B waits, held-A close, saved HideObject/collision
    state and UI lifetime. Printer/runner/TextBox tests own prompt/paging coverage;
    the header maps the deleted legacy fixtures to those source-path cases.
  - `overworld/item_pickup.test.ts` (16): builder branches and ASM strings,
    interaction priority/found-item fallthrough, Route 1's flag-first quirk,
    save/reload/freed tiles, held A and full bags. The real audio rig checks
    73 / 181 updates from completed text to closing; NPCs stay frozen.
  - ROM-dependent suites still skip 81 without `ROM_PATH`. ASM-string tests skip
    when the read-only `refs/pokeyellow` clone is absent.

- **A1a** adds 36:
  - `audio/sound_channel.test.ts` (18): channels by id, the wave octave, perfect pitch,
    vibrato (period, rate 0, clamps, direction across notes), the note arithmetic (with a
    whole-library zero-delay check), silent rests, suppression, the SFX tempo, the hand-off
    and the update order (mutation-checked).
  - `audio/sfx_jingles.test.ts` (11): both jingles' note and end updates; the wait
    (73 / 181, channel 7 skipped, drums, channel 8, loading); drum drop and cancel;
    `press_ab` timing; a stopped SFX's release; the preload list.
  - 7 extraction tests: the headers against the sym file, and every channel against
    pret's asm parsed directly.
  - The rig is `src/test/audio_rig.ts`: a logging `GBSynthesizer` and `audioUpdate()`.
    Audio tests import the engines, never `audio/index.ts` (it touches `window`).

- **A6e** adds 38 (net): `pikachu/pikachu_movement.test.ts` (21: every opcode family,
  durations 37/69/67/35, the sine traces, the subtimer animation bug, turns, shadow and
  grass, no-init programs, the side check); 2 extraction tests (the JSON, and every
  record against the disassembly); controller tests for TryApply's guard and refresh on
  both pass parities, both lab branches, the nurse's three walks and a whole-heal trace
  (healthy, fainted and no starter), and the frozen world; `ui_entry.test.ts` for the
  emotion phases (entry turn, prelude, border 3 + 3, render frequency).

- **A6d** adds 24 tests: native buffer states and guard, hop-half toggle, flat hop and
  catch-up speeds, landing timing and input gates, shadow composition, two consecutive
  ledges, START refresh, healing and script completion. A 30-step pixel trace matches
  the committed position-buffer follower; a 200-step seeded walk keeps at most two
  entries. The ROM shadow matches pret's PNG pixel for pixel.

- **A6c** — `walk_pace.test.ts` grew to 55 (the direction byte, displacement bytes, the
  rewritten NPC block, the player's vector and Pikachu counter);
  `overworld/sprite_collision.test.ts` (29: geometry, screen edge, sprite in front, the
  counter rule); `pikachu/pikachu_idle.test.ts` (25) and `pikachu/pikachu_follower.test.ts`
  (23, render spy, UI coverage and the font-loaded reset); `overworld/ui_entry.test.ts`
  (9, the real START menu and Pikachu portrait through `captureUi`); 22 more controller tests (walking into
  Pikachu, slot order, beaten trainers, text and nurse openings).

- **A6b** — 15 step-end/Pikachu tests, 16 sprite visibility tests, 23 controller/NPC
  integration tests and 1 UI capture test. Covers the check order, counters, walking
  bonus/mood, turns, both hop halves, door exits, stationary/held-key triggers, pop-in,
  whole-sprite UI hiding and Oak's in-step animation. Walk pace adds fixed STAY delays.

## Working with the user

- Hobby project, never distributed. No polish pressure, no deadline.
- The user is **credits-conscious** and works in short bursts. Prefer targeted
  reads over broad re-exploration — the expensive research is already distilled
  into `ARCHITECTURE.md`. Do not re-run exploration agents for what it already
  answers.
- They write casually and with typos. Read for intent.
- The ROM is available during development (`game/pokeyellow.gbc`). Use it freely for
  extraction. The final product must not require it.
- Prefer `http://127.0.0.1:5173/` when discussing saves.
- **Plan first.** Before implementing a slice, the user wants a plan (asked for it
  twice on 2026-09-22). Probe the unknowns, write the plan (a `notes/` file when
  it's substantial), present it, and wait for the go-ahead.
- **The user play-tests.** When they say they're testing in the browser, stop
  driving it: hand over the URL, controls and what to check, and let them report.
  Their "it works" is part of verification — log it as user-verified.
- **Local only, commit every slice** (Hard rule #9; session contract step 6).
  Stage specific paths — never sweep in changes you didn't make without asking.

## Tooling traps (this machine: Windows, Git Bash + PowerShell)

- **Never put backtick-laden text in a double-quoted shell string** (e.g.
  `node -e "…"`): bash runs every `` `…` `` span as a command. To write Markdown,
  use the Write/Edit tools, or a quoted heredoc (`node - <<'EOF'`).
- Git Bash `grep` with a literal CR pattern gives false positives — count CR bytes
  with `tr -cd '\r' < f | wc -c` or Node.
- Node ESM `import()` needs `file://` URLs for absolute Windows paths
  (`pathToFileURL`).
- **Browser automation is always muted (user, 2026-12-10).** Launch Chromium with `--mute-audio`
  (`chromium.launch({ args: ['--mute-audio'] })`), or mute the tab before driving it. The game
  plays music and SFX, and an agent's run must not be audible on the user's machine. Every
  implementer and reviewer prompt repeats this.
- Browser automation: hold synthetic keys ~100 ms — the engine polls key state
  once per tick (once per standing pass in the overworld since A6a), so shorter taps
  are lost.
- Vite's dev watcher can crash on a locked file appearing in `game/` (EBUSY) —
  just restart `npx vite`.
- **Many working copies under `game/src` are CRLF** (git stores LF, `.gitattributes`
  normalizes on commit). A `node` string-replace that spans lines misses them and
  throws. Edit those files with the Edit tool; `Write` replaces a whole file with LF,
  which is fine.
- **Measuring timing in the browser:** `requestAnimationFrame` doesn't run in a hidden
  tab, but the game keeps ticking on its worker, so an rAF sampler logs nothing. Wrap
  the per-pass method instead: a temporary `window` hook to `player`, then patch
  `player.update` to log `performance.now()` and `x` per call (A6a measured 15.99
  frames a step that way). Remove the hook before committing.
- **Never junction or symlink a real folder into a throwaway worktree.** On 2026-11-02 a spike worktree had
  junctions to `game/node_modules` and `refs/`, and `git worktree remove --force` deleted *through* them. It emptied
  `node_modules`, deleted `refs/engine` and `refs/dmg`, and broke `refs/gen1recomp`. Restored with `npm ci` and
  re-clones at the pinned commits. Instead, run `npm ci` inside the worktree, and point tests at the real refs (or
  copy what you need). If a junction exists, unlink it first with `[System.IO.Directory]::Delete(path, $false)` in
  PowerShell, then remove the worktree.
- **A Bash-classifier outage** can refuse every Bash call for a while. PowerShell runs
  the same `npx` / `npm` commands.
- **Python:** run `python` or `py` (3.15). `python3` is the Microsoft Store stub and fails.

# STATUS — the live handoff log

> **Every agent, every session: read this file FIRST and update it LAST.**
> This is the only file that records what is actually happening. If you skip the
> update, the next agent restarts from zero and the user pays twice for the same
> work. An unlogged session is a lost session.
>
> This file is **state, not knowledge**. Facts go in `ARCHITECTURE.md` /
> `DECISIONS.md` / `CONVENTIONS.md`; status goes here. Older session entries are
> archived in `HISTORY.md`.

**Project:** pkmn — Pokemon Yellow playable in the browser, zero ROM dependency.
**Working dir for all commands:** `game/`

> **⚠ Next: Luna resumes prompt 377 with the ruling in note 368 §21.13** (F1 checkpoint-04b, briefed in §21: Route 18, its gate floors, SPIKE, Route 18's forced squares, Fuchsia's west edge; carry-ins: the NEW GAME bug through the main menu's save load, and Pikachu's return after the gate's dismount). **Checkpoint-04a is closed** (§20): the forced bicycle and Route 17; 146 maps. **Checkpoint-03 is closed** (note 368 §16): Fuchsia City and five buildings, the Pokédex signs, the fossil swap, the GOOD ROD; 145 maps. Checkpoint-02 is closed (§12). Checkpoint-01 is closed (§8). **F1 is planned** (note 368, DECISIONS #217): five checkpoints and the walkthrough. **E2 is complete** (note 355 §26, DECISIONS #216): fishing, the evolution screen for every caller, the Daycare and field PP UP; the user's walkthrough passed 2026-12-23. **E1 is complete** (note 346 §21, DECISIONS #214): the walkthrough passed 2026-12-22. **D5 is complete, and with it Phase D** (note 337 §20, DECISIONS #212). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Field SOFTBOILED waits for F2 (the user, DECISIONS #207).
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. Next free note number: 378. Next decision number: 218.

**Last updated:** 2026-12-24 (local) · **Phase:** **F1 (Routes to Fuchsia + Koga) in progress** (note 368, DECISIONS #217; 24 of 36 milestones done). Checkpoints 01, 02, 03 and 04a are closed (§8, §12, §16, §20); 04b is briefed (§21). 146 runtime-wired maps, 146 extracted.
**Opening timing work parked until the end of the game (DECISIONS #171).** The live opening is unchanged; 12b2c2's reviewed timing code stays committed and unused.

---

## ⚠ Read this before planning anything

**The code from the July–August sessions was lost** (found 2026-09-22; DECISIONS
#26). Those sessions worked on a modified copy of the engine — 30 maps, ROM gate
removed, `static/` + PNGs, Psychic fix, 49 SFX — and **no copy of it exists
anywhere**. `game/` is a fresh copy of **vanilla upstream**. What those sessions
_learned_ survives in `ARCHITECTURE.md` / `CONVENTIONS.md` / `DECISIONS.md`, so
rebuilding is cheaper than the first time. The rebuild is **Phase V**.

If a context file claims "30 maps", "395 tests" or "the gate was deleted (P5-2)"
without a _lost_ marker, it is stale — trust this
file and the code, and fix the stale line. V4 checkpoint-02 wires all 30 extracted maps
at runtime. The rebuilt cave and Route 3 passed the user's play-tests on 2026-11-10.

**Commit policy (user, 2026-09-22):** commit **locally** at the end of every
slice — `git add` + `git commit` from the root, message ending with the
co-author line. **Never push** — there is no remote and there must never be one
(Hard rule #9, DECISIONS #24).

---

## Current phase

**Phase F (Fuchsia + Safari Zone) is under way.** Phases R, V, A, B, C, D and E are complete (24 of 36 milestones; `PROJECT.md` → *State*). F1 (Routes to Fuchsia + Koga) is in progress: checkpoint-04b is briefed (note 368 §21), then 05 (Koga's Gym) and the walkthrough.
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2026-12-23 (E2 complete)

### Setup — done

| Item | State |
| --- | --- |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (419 JSON) + `game/static/` (553 PNG, 8 tilemaps, 419 JSON), 1,399 generated files total as of 2026-12-17; the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-19** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `4d38056b` (was `53ad85ca`, +41: mods, iOS launcher, Gen 2/3 field work), `oldamber` main `a031863` (was `268d571f`, +4: README only, now titled IndigoPorteau), `engine` main `1945d7b2` (was `248eaad2`, +189: cartridge desync mode, a cartridge test harness, Gen 1 stat-rollover and Mirror Move PP fixes; our `scaleStats` in `battle_damage_asm.ts` already tests for zero before truncating, so 1024–1027 wrap to 0 there too), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | JSON → `data/`, then `static/` (PNGs, tilemaps, the JSON mirror); counts in the row above. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **F1 checkpoint-04a (2026-12-23).** ROM 10,706/10,706, 493 files; no-ROM 9,985 pass / 721 skip, 466 files passed and 27 skipped. Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **146 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11 and 13–15 to Fuchsia, Cycling Road (F1). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
| Battles | ✅ ASM-ported engine (A5c), audited through checkpoint-11 (note 141); move animations all 202 (#191); the cartridge's `Random`/`BattleRandom` everywhere (note 74) |
| Text, menus, audio | ✅ Cartridge text programs and timing (A5a/A5b); Mart, bag, PCs, START, SAVE, StatusScreen, Pokédex; 46 music tracks, bank-aware SFX, cries (note 140) |
| Items | ✅ Hidden items and balls, TMs/HMs, medicine, vitamins, Ethers/Elixers, stones, Rare Candy, Repel, Escape Rope, POKé FLUTE, COIN CASE. OLD/GOOD/SUPER ROD (E2 01). **Gap (E2):** field PP UP (04) |
| Story systems | ✅ In-game trades (A4), gifts via `givePokemon`, whiteout, walking poison, gym badges through Erika, Game Corner and slots, both Snorlax |
| Evolution | ✅ Every caller (battle, stone, Rare Candy, trade) runs the ROM's `TryEvolvingMon` / `EvolutionAfterBattle` / `EvolveMon`, frame by frame (E2 02a–02b); upstream's stand-in is deleted |
| Save | `localStorage` key `p151-s` on `http://127.0.0.1:5173/`; optional fields added without version bumps |

### Controls (upstream)

| Action | Keys |
| --- | --- |
| D-pad | Arrows or WASD |
| A / B | X / Z (swapped from upstream's Z / X at the user's request, DECISIONS #71) |
| Start / Select | Enter / Shift |
| Unlock audio | Click once on "Click to start" |
| Pause | `p` |
| Debug overlay + warps | Backtick (warps: Pallet, Viridian, Route 1, Route 22, Lab, houses, Pokécenter, Mart; since V1b also Route 2 south and north, the Forest, both Forest gates, Route 2 Gate, the trade house, the Diglett's Cave entrance, and since V4 checkpoint-02 the cave itself and the Route 11 entrance). Its **Skip Intro** button sets the intro flags and adds a Lv5 Pikachu, which is enough to test Pikachu following |
| Sim FPS | `-` / `+` (the Game Boy rate is the stop between 55 and 60) |

### Scope freezes (user)

- **1:1 vanilla Yellow.** No rebalancing, no improvements, no added content. Gen 1
  bugs reproduced deliberately.
- **Sprites are vanilla Yellow from ROM extraction** for the whole build.
  `pkmn-sprites/` stays untouched.
- **Randomizer = year-two idea** (X1, dead last, DECISIONS #21–#23). Don't start it,
  don't design around it.
- **Local only, never pushed** (DECISIONS #24). Saves on `127.0.0.1`.
- **Timeline: 1–2 years, ~700–800 sessions.** Milestones, not sittings. A session
  that delivers one small verified thing is a good session.

---

## Completed

24 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**F1 (Routes to Fuchsia + Koga) is planned** (note 368, DECISIONS #217; Claude, 2026-12-23): 01 Route 11 and its gate, 02 Routes 13–15 and Route 15's gate, 03 Fuchsia City and five buildings with the GOOD ROD, 04 Cycling Road and Route 18, 05 Koga's Gym, 06 the user's walkthrough. Nineteen maps, 131 → 150. Checkpoint-01 is closed (§8: Route 11, its gate, Diglett's Cave's east exit, GURIO, Oak's aide on a shared helper, the ITEMFINDER's USE; 134 maps). Checkpoint-02 is closed (§12: Routes 13–15, Route 15's gate, thirty trainers, TM RAGE, Route 13's hidden items, the EXP.ALL aide, both binoculars; 139 maps). Checkpoint-03 is closed (§16: Fuchsia City, its Mart, Pokécenter, Bill's grandpa's house, Meeting Room and Good Rod House, the five Pokédex signs, the fossil swap, the GOOD ROD; 145 maps). Checkpoint-04 is split: 04a is closed (§20: the forced bicycle, `alwaysOnBike` saved, Route 17 with ten trainers; 146 maps); 04b is next. **E2 is complete** (note 355 §26, DECISIONS #216). Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE (F2).

Roles (DECISIONS #215, as #213): Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort) reviews, with Nemotron when Grok's usage is out; the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-22 from Chrome's storage after E1's closing walkthrough (Route16, 6.03 h, ¥96,693, 104 trainers; SHA-256 `4d1a69c4…`). Agents test on spare ports such as 5179, never 5173.

## Next up — queue

Claim one planned checkpoint at a time. The roadmap is in `PLAN.md`.

| # | Work | Scope |
| --- | --- | --- |
| — | *Finished rows from B1 checkpoint-07a3 through Pallet's south edge* | Moved to `HISTORY.md` → *Archived STATUS queue rows (moved 2026-12-09)*. |
| — | *Finished C2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: C2 (moved 2026-12-14)*. |
| — | *Finished C3 and D1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: C3 and D1 (moved 2026-12-16)*. |
| — | *Finished D2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: D2 (moved 2026-12-16)*. |
| — | *Finished D3, D4, D5 and E1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: D3–E1 (moved 2026-12-22)*. |
| — | *Finished E2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: E2 (moved 2026-12-23)*. E2 complete 2026-12-23 (DECISIONS #216). |
| — | ~~F1 checkpoint-01: Route 11 and its gate~~ | Closed 2026-12-23 (note 368 §8). |
| — | ~~F1 checkpoint-02: Routes 13–15 and Route 15's gate~~ | Closed 2026-12-23 (note 368 §12). |
| 1 | **F1 checkpoint-04b: Route 18, its gate, SPIKE** (briefed; prompt 377 for Luna) | Briefed in note 368 §21: Route 18, Route 18 Gate 1F/2F, the SPIKE trade, Route 18's forced squares (33,8)/(33,9), the gate's clear, Route 17 south ↔ Route 18 and Fuchsia's west edge; re-run Fuchsia's water check from the west. Carry-ins (§20): the NEW GAME bug through `TryLoadSaveFile`; Pikachu after the gate's dismount. Then 05 (Koga's Gym). |
| — | ~~The user's phone check~~ | Passed, reported 2026-12-17: touch buttons and picture loading (note 273 §3). |
| — | **After the main game** | Simple opening (#172, #174). Live boot still uses the default path. |
| — | **Parked to J2** | PCM crackle fix (#173); opening 12b2c2 timing remainder (#171). |

Before planning a slice, search `notes/57-findings-backlog.md` for its ID.

### Slice notes (for whoever claims them)

- **Driving the game from browser automation:** synthetic key taps shorter than
  one read are lost, because `input.ts` polls key _state_: once per tick (16.7 ms)
  in menus and text, and since A6a once per standing pass (33.5 ms) in the overworld. Hold each key ~100 ms (keydown → wait → keyup via
  `window.dispatchEvent`, `e.key` names: `x` = A, `z` = B (since DECISIONS #71; harnesses in `notes/` before 2026-10-18's swap used `z` = A), `Enter` = Start, arrows).
  Walking one step = ~160 ms held. More from V1b:
  - Start a temporary server with `npx vite --host 127.0.0.1 --port <spare>
--strictPort`. Plain `npx vite` binds `localhost`, which is IPv6 `::1` here, so
    `127.0.0.1` URLs time out.
  - The splash needs a real click, then about a second before the title shows.
  - Debug overlay: backtick, then Skip Intro (Pikachu), then the warp dropdown + Warp.
  - The debug panel shows `Map … step x,y … dir:`, which is handy to read back with
    JS.
  - The first step after any warp skips the warp check (`justWarped`). A debug warp
    next to a door needs one step away and back.
  - A text box with `cont` lines needs one A press per scroll.
  - From V1c: a `javascript_exec` call times out after **45 s**, so keep each walk or
    button loop short. A stray A press that opens a text box makes every walk loop
    stall. The tab can turn `hidden`: rAF stops, and the debug panel stops
    rebuilding until the tab is visible again.
  - To stage a story state, edit the save in `localStorage` (`p151-s`: `mapName`,
    `playerX/Y` in px = step × 16, `eventFlags`, `party`) and CONTINUE. That's how
    V1c reached the lab rival. Use a spare port (V1c used 5179), so test saves never
    touch the user's 5173 origin, and clear them afterwards.
  - Music changes show up as `performance.getEntriesByType('resource')` entries
    under `/audio/music/`, one per track per page load.
  - From V2a CP4: arrow keys are `ArrowUp`/`ArrowDown`/…; text boxes close with **B** (A re-talks); after `NEW GAME` →
    "Skip intro? YES" the party is **empty** (the debug panel may still show a stale lead — type a species + `+ Add`); the panel
    lags about a second; the game only advances while a script runs in the page; don't press `-`/`=`; don't poll `getImageData`
    every frame. Details: `notes/60-v2-plan.md` §16.
- **Mute every agent browser (user, 2026-12-10).** Any browser an agent drives (Playwright/Chromium smoke, harness,
  gate, Claude-in-Chrome) must make no sound: launch Chromium with `--mute-audio` (as `notes/65-a5d-cp5/walk.cjs`
  does), or mute the tab before driving it. Every implementer and reviewer prompt says so.
- **Browser automation:** the game's A button is **X** and B is **Z** (DECISIONS #71, 2026-10-18; before that it was
  the other way round). Say so when handing over for a play-test.
- Notes for finished slices (R1, V1's reusable patterns, A6, A1) are in `HISTORY.md` → _Archived STATUS sections (moved
  2026-10-24)_; each slice's own plan in `notes/` has the detail.

## Open questions

- **O-60 ✅ answered 2026-11-22 → DECISIONS #169:** split 2c3 into 2c3a (the movie's own streams) and 2c3b (the
  whole timed foreground). Sol implements.
- **O-59 direction answered 2026-11-19 → #159; implementation incomplete.** The user chooses the audio
  timing model together with clock composition now. Note 127's c1 is the first verified domain: the movie song,
  1309 updates plus idle/branch witnesses. General title/menu/battle/SFX/drum/pitch-slide coverage and corrections
  to clip holds remain before checkpoint-15. The old measurements remain relevant: clip 1 sometimes needs 47
  rather than 46 frames (6.3% of title positions), clip 11 sometimes 37 rather than 36 (0.03%); battle clip 4's
  2735-cycle limit is tighter. Current fixed 46/36 holds are unchanged by this unused component. Do not ask the
  user to choose the direction again or mark all of O-59 complete from movie-only coverage.
- **O-58 ✅ answered 2026-11-16 → DECISIONS #141:** the title first; "Click to start" stays; the clear-save dialogue and the battle's three clips are in this slice; cries get their own slice right after it; one JSON file per clip; Codex implements, Grok reviews.
- **O-54, O-55, O-56 ✅ answered 2026-11-11 → DECISIONS #110, #111, #112:** V5's seven sub-slices in note 90's order; #10's PSYCHIC post-processing withdrawn; the `DisableLCD` audit, the party list on tiles and the tileset trim leave V5.
- **O-57 ✅ answered 2026-11-11:** Codex implements V5a checkpoint-01 ("let me have codex implement"); Claude reviews.
- **O-53 ✅ answered 2026-11-07 → DECISIONS #106:** A. Route 3's map and Pewter's east connection become V3 checkpoint-04, before Brock's win (05).
- **O-52 ✅ answered 2026-11-06 → DECISIONS #104:** the screen-model merge runs next, before A5f.
- **O-51 ✅ answered 2026-11-04 → DECISIONS #97:** yes. The LCD-off span and the first frame after `EnableLCD` are white (Pan Docs, SameBoy's measured logic); the intro gets two dark ticks (note 79 §8.1).
- **O-50 ✅ answered 2026-11-04 → DECISIONS #94:** attack move animations get their own separate slice, not A5e.
- **O-49 ✅ answered 2026-11-02 → DECISIONS #91:** yes. The overworld RNG slice ran before A5e (note 74).
- **O-48 ✅ answered 2026-10-30 → DECISIONS #86:** option A. After a battle, an un-nicknamed mon's name goes back as
  upstream's `species.name`; 09's write-back implements it.
- **O-47 ✅ answered 2026-10-30 → DECISIONS #85:** the battle's species names come from the cartridge's `MonsterNames`, in
  checkpoint-08g before 09 (Claude briefs it next session).
- **O-46 ✅ answered 2026-11-02 → DECISIONS #90:** yes. A small separate slice for the load-sensitive timing tests runs
  after A5c3f, before A5e. It landed as note 73, and §11.16's re-run-alone rule is retired.
- **O-2: Crystal animated GIFs in the randomizer pool?** Not blocking; decide when
  X1 starts. (`DECISIONS.md` → _Open_.)

Resolved questions (O-5 … O-29; O-30 … O-38 since; O-42 … O-45 on 2026-11-02) moved to `HISTORY.md` → _Archived STATUS sections_ on 2026-10-16; each
outcome is a numbered entry in `DECISIONS.md`.

## Notes for later

Findings that each have a future home moved verbatim to **`notes/57-findings-backlog.md`** on 2026-10-16.
**When you plan a slice, search that file for its id** (`V2`, `V5`, `J2`, `A5c`, `E1`, …). Most
entries point at V5 or J2; a few at A5c–A5f, V3, V4, I1 and E1. New findings go there too.

- Cable club receptionist (`ViridianPokecenter:4`): link features need a user decision; no slice is invented for it.

## Session log

### 2026-12-24 - F1 checkpoint-04b: Luna blocked; ruled (Claude)

- Luna stopped on §21.6a's stop condition before any code: `wStatusFlags6` bits 0 (game timer) and 1 (debug) can be saved set. My wording was loose. Ruled in note 368 §21.13: model bit 5 only; bit 0 carried into NEW GAME (play time and the VBlank `Random` carry during Oak's speech) is below what a player notices and goes to J2 (`notes/57`); bit 1 is cleared by `StartNewGame`. Her tree is back to its prior state. Next: the user tells Luna to resume prompt 377 with §21.13.

### 2026-12-24 - F1 checkpoint-04b briefed (Claude)

- Wrote note 368 §21 from the ASM: Route 18 and both gate floors (146 → 149 maps), the three bird keepers, two signs, no hidden items, the EAST_WEST sprite split at x 34; Route 18 Gate 1F's clear and guard stops (4,3)–(4,6), to share E1's Route 16 gate script; the cook's SPIKE (index 5; §1.1 had a youngster) and both binoculars; Route 18's forced squares; Route 17 south and Fuchsia west opened, with the water check re-run from the west. Carry-ins: the main menu assigns the bit from a valid save as `TryLoadSaveFile` does (`PrepareOakSpeech` keeps `wStatusFlags6`; `hTileAnimations` is zeroed by `OakSpeech`), and Pikachu's return at spawn state 4 after the gate's dismount. Prompt 377 for Luna. Fixed stale map and test counts in STATUS, PROJECT and CONVENTIONS. No code changed. Next: the user hands prompt 377 to Luna.

### 2026-12-23 - F1 checkpoint-04a closed (Claude)

- Grok passed checkpoint-04a (note 368 §19), confirmed Luna's two corrections, and found that a normal battle does return through `EnterMap`. Medium, carried into 04b: the NEW GAME bug doesn't happen in play, because the port's main menu doesn't load the save's bit back before NEW GAME as `TryLoadSaveFile` does. Lows (§20): the refusal's pixel test draws the menu itself (the `notes/57` harness gap); Pikachu's return after the gate's dismount untested; reachability 1,669, not 1,662; a stale `main.ts` comment, which Claude fixed. Gates (Claude): typecheck; no-ROM 9,985 pass / 721 skip, 466 files passed, 27 skipped; ROM 10,706/10,706 from Luna's and Grok's runs. Next session: brief 04b.

### 2026-12-23 - F1 checkpoint-04a implemented; review prompt (Claude)

- Luna implemented the forced bicycle and Route 17 (note 368 §18): 146 maps, `alwaysOnBike` saved, the entry at Route 16's lower west door, `ForceBikeDown`, the Route 17 speed rule, the bag's refusal, the clears (gate, both blackouts, TELEPORT/DIG/ESCAPE ROPE), the NEW GAME bug kept. She corrected two brief errors: riding plays `bikeriding`, not `routes3`; entering the gate dismounts the player (GATE tileset). Gates (Luna): typecheck; no-ROM 9,985 pass / 721 skip, 466 files passed, 27 skipped; ROM 10,706/10,706, 493 files; build. Wrote Grok's prompt 376. Next: the user hands prompt 376 to Grok.

### 2026-12-23 - F1 checkpoint-04a briefed (Claude)

- Split checkpoint-04 (as note 368 §2 allowed): 04a the forced bicycle and Route 17, 04b Route 18, its gate, SPIKE and Fuchsia's west edge. Wrote note 368 §17: `BIT_ALWAYS_ON_BIKE` saved as one optional field, set on map entry at Route 16's lower west door only (17,10)/(17,11); cleared by the gate, both blackouts and TELEPORT/DIG; `ForceBikeDown` and the Route 17 speed rule; the bag's refusal; the NEW GAME bug; Route 17 (146 maps) with ten trainers, six signs and five hidden items; its south edge a border until 04b. Prompt 375 for Luna. Next: the user hands prompt 375 to Luna.

### 2026-12-23 - F1 checkpoint-03 closed (Claude)

- Grok passed checkpoint-03 (note 368 §15) and agreed with both rulings. Two low findings, taken as they stand (§16): the live sign test draws the Pokédex page itself, so the frame renderer's draw is untested (the draw block is inline in `gameLoop`; logged to `notes/57` as its own slice); the suppressed outer wait is caught only by `story/fuchsia.test.ts`. Gates (Claude): typecheck; no-ROM 9,949 pass / 720 skip, 464 files passed, 27 skipped; ROM 10,669/10,669 from Luna's and Grok's runs on the same tree. Next: brief checkpoint-04.

### 2026-12-23 - F1 checkpoint-03 implemented; review prompt (Claude)

- Luna implemented Fuchsia City and five buildings (note 368 §14): 145 maps, the Pokédex signs, the fossil swap, the Mart, the Pokécenter, the GOOD ROD. She reported BLOCKED on two brief items; both were my errors, ruled at the end of §14: the cable club receptionist stays unregistered as in every centre, and the GOOD ROD bite-and-miss on Fuchsia's water is dropped (the GOOD ROD reads a global table, and no water is reachable from Route 15). Gates (Luna): typecheck; no-ROM 9,949 pass / 720 skip, 464 files passed, 27 skipped; ROM 10,669/10,669, 491 files; build. Claude ran the three new test files: 17/17. Wrote Grok's prompt 374. Uncommitted until the close. Next: the user hands prompt 374 to Grok.

### 2026-12-23 - F1 checkpoint-03 briefed (Claude)

- Wrote note 368 §13: Fuchsia City and five buildings (139 → 145 maps). Route 15's west edge opens; the Gym, the Warden's House and the Safari Zone Gate doors fail safely. The five Pokémon signs with `displayPokedex`, the fossil sign's DOME→OMANYTE / HELIX→KABUTO swap, the Mart's six items, the Pokécenter (no hidden item: corrects plan §1.1), the Meeting Room, and the GOOD ROD (`BIT_GOT_GOOD_ROD`, bit 4) with a bite and a miss on Fuchsia's water. Prompt 373 for Luna. Next: the user hands prompt 373 to Luna.

### 2026-12-23 - F1 checkpoint-02 closed (Luna, Grok, Claude)

- Luna implemented Routes 13–15 and Route 15's gate (note 368 §10): 139 maps, thirty trainers, TM RAGE on its toggle (save layout unchanged), Route 13's hidden PP_UP and CALCIUM, the EXP.ALL aide at 50, both binoculars. She caught that my §9.4 left out the binoculars' button wait. Grok failed it (§11): the text box stayed open through ARTICUNO's cry and pop-up, while on the cartridge `CloseTextDisplay` closes it and redraws the map first. Low: the right binoculars' negative test never faced the sign. Luna fixed both; Claude's mutation (the cry back inside the text display) is caught (§12). Gates (Luna): typecheck; no-ROM 9,932 pass / 714 skip, 461 files passed, 27 skipped; ROM 10,646/10,646, 488 files; build. Next: brief checkpoint-03.

### 2026-12-23 - F1 checkpoint-01 closed; checkpoint-02 briefed (Luna, Grok, Claude)

- Luna implemented checkpoint-01 (note 368 §6). She stopped BLOCKED three times on the new Diglett's Cave round-trip test; each time the test's route was wrong, not the engine (the cave mouth's automatic step-out, the walk into Pikachu after a warp, the ladder that warps at once). Claude traced her test step by step and sent the corrected route; two of Claude's step counts were wrong and Luna's questions caught them. She also fixed the ITEMFINDER's found text to start while the last PURCHASE plays (§5.5). Grok passed (§7) with two low test gaps; Claude closed both (a sound-wait test in `bag.test.ts`, the aide repeat's exact list in `main_route11.test.ts`), each proven by Grok's missed mutation (§8). Gates: typecheck; no-ROM 9,903 pass / 709 skip, 459 files passed, 27 skipped; ROM 10,612/10,612, 486 files. 134 maps.
- The walk into Pikachu after a warp takes about 50 + 30 frames: logged in `notes/57` for J2.
- Wrote note 368 §9, checkpoint-02's brief: Routes 13–15 and Route 15's gate (134 → 139 maps), thirty trainers, TM RAGE, Route 13's hidden PP_UP and CALCIUM, the EXP.ALL aide at 50, and the left binoculars' ARTICUNO (text, cry, then the fossils' pop-up). Prompt 371 for Luna. Next: the user hands prompt 371 to Luna.

### 2026-12-23 - F1 checkpoint-01 briefed (Claude)

- Wrote note 368 §5: Route 11 and both gate floors (131 → 134 maps), the ten trainers and their ranges, the hidden ESCAPE_ROPE, Diglett's Cave's east exit end to end, the GURIO trade (the player gives LICKITUNG), Oak's aide on one shared helper with Route 2's aide moved onto it unchanged, the binoculars, and the ITEMFINDER's USE with `HiddenItemNear`'s asymmetric window (X −4…+5) and its row-0/column-0 clamp quirk. Prompts 369 (Luna) and 370 (Grok). No code changed. Next: the user hands prompt 369 to Luna.

### 2026-12-23 - F1 planned (Claude)

- Read the ASM for Routes 11–18, the gates and Fuchsia and wrote note 368 (DECISIONS #217): nineteen maps (131 → 150), both trades, Oak's aides with the ITEMFINDER (and its field USE) and EXP.ALL, the GOOD ROD, Cycling Road's forced bicycle (moved from F2/G in the backlog, because PLAN walks both paths), Koga. Checkpoints 01 Route 11, 02 Routes 13–15, 03 Fuchsia, 04 Cycling Road and Route 18, 05 the Gym, 06 the walkthrough. The Safari Zone Gate, Warden's House and Fly House stay F2's. No code changed. Next: brief checkpoint-01.

### 2026-12-23 - E2 walkthrough passed; E2 and Phase E complete (user, Claude)

- The user's walkthrough passed: fishing with both rods, evolution after battle (and a cancel), stones, Rare Candy, the Daycare round trip with the starter, field PP UP and Ether. One finding, fixed the same session (§25): the menus stayed up through item uses that reload the map view (fishing, bicycle, Escape Rope, POKé FLUTE). A PP UP "This isn't the time" turned out to be a stale page; a hard refresh fixed it. Closed E2 (note 355 §26, DECISIONS #216); PLAN, PROJECT, CLAUDE.md updated; E2's queue rows and older session entries moved to HISTORY. Next: plan F1.

### 2026-12-22 - E2 walkthrough finding 1: menus over fishing (Claude)

- The user's walkthrough found the start menu and the bag staying up through "used OLD ROD!" and the cast. `ItemUseReloadOverworldData`'s `LoadCurrentMapView` overwrites all of `wTileMap` first. The bicycle, Escape Rope and POKé FLUTE had the same bug. Fixed in `main.ts` (`loadCurrentMapViewOverMenus`), with a pixel test that fails on the old code (note 355 §25). Gates green. The walkthrough continues.

### 2026-12-22 - E2 checkpoint-04 closed (Claude)

- Luna (on resume prompt 367) passed field PP UP (note 355 §22), and corrected my brief: B in the move menu reprints the party menu's own prompt. Grok PASS (§23) with a low that my read-only check had also found from a screenshot: the PP prompt's box was dismissed before the move menu, leaving an empty frame where the cartridge keeps "Raise PP of which technique?". The Ethers had the same bug since B1. Close-out (§24): `FieldMedicine.render` draws `textBox.renderRetained()` under the move box during `pp-move`; a pixel test for PP UP and Ether checks the letters stay and the move box's corner covers row 12. Two mutations, caught. Gates: typecheck; no-ROM 9,875 / 705, 483 files; ROM 10,580/10,580; build; diff check. Next: the user's walkthrough (05).

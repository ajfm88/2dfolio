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

> **⚠ Next: H2 checkpoint-03, Pokémon Mansion** (note 428 §1.4 and §2–§3): Claude briefs it, as 03a (the switch, the doors, the trainers, the items, the SECRET KEY) and 03b (the falls). checkpoint-02, the Lab, is closed (§9–§13). **The user plans to run 03 and 04 unattended in a fresh session on the night of 2026-12-29,** like H1's 02a–03 (DECISIONS #227): Claude plans, briefs, checks against the ASM and commits; Haiku (max) builds 03a and 03b and Sonnet (medium) reviews them; Sonnet (high) builds 04 and Haiku (max) reviews it; 04 starts only if 03 is fully clean, one fix round at most, otherwise it stays uncommitted with notes. In the morning, one review per checkpoint, 04's by Sol. **Spawn subagents only if the user's own opening message asks for it;** record it then as a decision. Each brief says which texts wait for a button (§13). If tests fail on time limits, check the machine's speed first (§11). **The roles before that:** **Luna (max) builds H2 and DeepSeek (high) reviews it** (the user, 2026-12-29); the user relays the prompts. H2 (Cinnabar, twelve maps) is planned in `notes/428-h2-plan.md` (DECISIONS #229): four checkpoints and the walkthrough; its §3 lists the sources, traps and routes for each brief. **H1 is complete** (DECISIONS #228). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. **Before H2: Luna (max) implemented and Grok (medium) reviewed, with DeepSeek and then Nemotron as backups** (the user, 2026-12-27; G2 ran the same way, and the user kept it for H1 on 2026-12-28). DeepSeek reviewed 02a well, but its session on 02b stopped halfway when OpenCode's context summary failed, so the user decided against giving it a checkpoint to build. **H1's 02 and 03:** Haiku (max) built and Sonnet (medium) reviewed, unattended (DECISIONS #227); then Sol, DeepSeek and Grok reviewed one checkpoint each, in parallel. **Review prompts:** one checkpoint each, play-throughs first; parallel reviews need a copy of the repo each. Next free note number: 433. Next decision number: 230.

**Last updated:** 2026-12-29 (local) · **Phase:** **H2 (Cinnabar) is planned** (note 428, DECISIONS #229), the last milestone of Phase H; checkpoint-01 is closed (note 428 §4–§8); 02, the Lab, is closed (§9–§13); 03 has no brief yet. H1 is complete (note 414 §30, DECISIONS #228). 29 of 36 milestones done. 198 runtime-wired maps, 198 extracted. The tree is clean and committed; no work is half done.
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

**H1 (the sea routes and the Seafoam Islands) is complete.** Phases R, V, A, B, C, D, E, F and G are done, and H1 of Phase H: 29 of 36 milestones (`PROJECT.md` → *State*). H2 (Cinnabar) is under way (note 428): checkpoints 01 and 02 are closed, checkpoint-03 is next.
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2026-12-29 (H1 complete)

### Setup — done

| Item | State |
| --- | --- |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (514 JSON) + `game/static/` (563 PNG, 9 tilemaps, 514 JSON), 1,600 generated files total as of 2026-12-29 (H2 02); the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-28** with `./pull-refs.sh`: `pokeyellow` master `30b5c7d3` (was `b452f2ab`, +1: RGBDS 1.0.5 in the build docs and CI only; no ASM or data changed, so notes and `file:line` citations against `b452f2ab` still hold), `gen1recomp` dev `33878e12` (was `4d38056b`, +2: Gen 3 field and battle-transition work), `oldamber` main `a031863` (unchanged), `engine` main `cb47a560` (was `1945d7b2`, +6: fuzz and benchmark tooling, and two Gen 1 calc fixes that apply only to non-default build options), `dmg` main `5e3b785a` (unchanged). The 2026-12-19 refresh's detail is in git history. No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | JSON → `data/`, then `static/` (PNGs, tilemaps, the JSON mirror); counts in the row above. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **H2 checkpoint-02 closed (2026-12-29).** ROM 11,404/11,404, 537 files; no-ROM 10,626 pass / 778 skip, 509 files passed and 28 skipped. 01 closed at 11,387 and 10,613 / 774. H1 closed at 11,368 and 10,597 / 771. The two suites can run at the same time (about two minutes together). Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **198 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1), the whole Safari Zone, the Warden's House and Route 16's Fly House (F2), Saffron City with its Pokécenter, Mart and two houses (G1 01), Silph Co 1F–5F with the CARD KEY doors (G1 02a), Silph Co 6F–10F and the elevator (G1 03), Silph Co 11F (G1 04), Copycat's House and the Fighting Dojo (G2 01), Sabrina's Gym (G2 02), Routes 19–20 and the Summer Beach House (H1 01), the five Seafoam Islands floors (H1 02a), Cinnabar Island with its Pokécenter and Mart (H2 01), the Lab's four maps (H2 02). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT/STRENGTH/SURF/FLY, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
| Battles | ✅ ASM-ported engine (A5c), audited through checkpoint-11 (note 141); move animations all 202 (#191); the cartridge's `Random`/`BattleRandom` everywhere (note 74) |
| Text, menus, audio | ✅ Cartridge text programs and timing (A5a/A5b); Mart, bag, PCs, START, SAVE, StatusScreen, Pokédex; 46 music tracks, bank-aware SFX, cries (note 140) |
| Items | ✅ Hidden items and balls, TMs/HMs, medicine, vitamins, Ethers/Elixers, stones, Rare Candy, Repel, Escape Rope, POKé FLUTE, COIN CASE. OLD/GOOD/SUPER ROD (E2 01, the GOOD ROD gift F1), field PP UP (E2 04), ITEMFINDER, EXP.ALL (F1) |
| Story systems | ✅ In-game trades (A4), gifts via `givePokemon`, whiteout, walking poison, gym badges through Sabrina, Game Corner and slots, both Snorlax, the Safari game, the Warden (F2) |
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

29 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2, F1–F2, G1–G2, H1 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**Nothing is half done.** H1 is complete (note 414 §30, DECISIONS #228). H2 is planned (note 428, DECISIONS #229); checkpoint-01 is closed (§4–§8), and so is checkpoint-02 (§9–§13); checkpoint-03's brief is next. G2's and H1's rows are in `HISTORY.md`. Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE. No script gives one as an item, so it can't be reached in play.

**Roles for H2 (the user, 2026-12-29): Luna (max) builds, DeepSeek (high) reviews.** Before that, as G2 ended and kept for H1 (DECISIONS #226, as #224): Claude plans, briefs, checks and commits; Luna (max effort) implements most checkpoints, with Terra (medium or high) or Sol (medium) for a particularly intricate one (the user, 2026-12-25, after trying Sol on high for 04a: fast, but it uses up the Codex limit); Grok (medium effort) reviews, with Nemotron when Grok's usage is out. For 04b, while Codex's usage was out, Haiku (max) implemented; Luna was back for 05 (the user, 2026-12-26); DeepSeek (max) reviewed 02a and Grok 02b; for G1's 03 and 04 and all of G2, Luna implemented and Grok reviewed, with DeepSeek as backup (the user, 2026-12-27); the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-28 from Chrome's storage after G2's closing walkthrough (Saffron City (32,4), 8.37 h, ¥147,342, 137 trainers, six badges, TM31 and TM46; SHA-256 `fc1d59f5…`). In this save the Fighting Dojo is still unplayed: no Blackbelt or Karate Master beaten, no gift. Agents test on spare ports such as 5179, never 5173.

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
| — | *Finished F1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: F1 (moved 2026-12-24)*. F1 complete 2026-12-24 (DECISIONS #218). |
| — | *Finished F2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: F2 (moved 2026-12-26)*. F2 complete 2026-12-26 (DECISIONS #221). |
| — | *Finished G1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: G1 (moved 2026-12-28)*. G1 complete 2026-12-28 (DECISIONS #223). |
| — | *Finished G2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: G2 (moved 2026-12-28)*. G2 complete 2026-12-28 (DECISIONS #225). |
| — | *Finished H1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: H1 (moved 2026-12-29)*. H1 complete 2026-12-29 (DECISIONS #228). |
| ✅ | **H2 checkpoint-01: Cinnabar Island** — closed 2026-12-29 (note 428 §4–§8) | The island, the seams with Routes 20 and 21, the Gym's locked door, the Pokécenter, the Mart (191 → 194 maps). Note 428 §2–§3. |
| ✅ | **H2 checkpoint-02: the Lab** — closed 2026-12-29 (note 428 §9–§13) | Three in-game trades, TM35, the fossils (194 → 198 maps). |
| 3 | **H2 checkpoint-03: Pokémon Mansion** — **next: its brief** | The switch that moves doors on four floors, 3F's holes, the SECRET KEY (→ 202). The falls may split off as 03b. |
| 4 | **H2 checkpoint-04: Blaine's Gym** | Six quiz machines and their gates, the VOLCANOBADGE and TM38 (→ 203). The intricate one. |
| 5 | **H2 checkpoint-05: the user's closing walkthrough** | The whole of Cinnabar; it finishes Phase H. |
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

### 2026-12-29 - H2 checkpoint-02 closed (Grok, Claude)

- Grok played the whole Lab through the real game and found no fault, and one test gap: nothing checked where the list's arrow is drawn (note 428 §12). Fixed: the test now reads the arrow from the screen.
- Claude ran the two cases Grok couldn't finish, with a fossil handed over: FLY to Cinnabar, and the Escape Rope from Rock Tunnel. Both are right (§13).
- Gates: typecheck clean; ROM 11,404/11,404; no-ROM 10,626 pass / 778 skip. The computer is back to its normal speed, and the three tests that had failed on time pass.
- H1 checkpoint-01's session entries and H1's plan moved to HISTORY.
- Next: checkpoint-03, Pokémon Mansion. The user plans an unattended run for 03 and 04 tonight, in a fresh session.

### 2026-12-29 - H2 checkpoint-02 built and checked (Luna, Claude)

- Luna built the Lab's four maps (198 maps): the last three in-game trades, TM35, the fossils, and the species saved while the player waits (note 428 §10). The generated files are identical to the ones from Claude's prototype.
- Claude found one real fault and fixed it (§11): the player had to press A again, with no arrow on the screen, after four texts, and before YES/NO, which should open by itself. The tests expected the same, so they passed, and Luna's evidence didn't mention it. `story/cinnabar_lab.ts` is rewritten and matches the prototype frame by frame.
- A new test pins every button press of the two scientists' eleven conversations against the ASM's texts. Three smaller test gaps closed.
- 24 mutations by Claude, all caught. Nobody has looked at it in a browser.
- Gates: typecheck clean; build 401 modules; ROM 11,401 of 11,404 and no-ROM 10,623 of 10,626 (778 skipped). The same three failed in both, all on time limits, while the machine was running several times slower than usual: two Pay Day tests and one frame-time test, in files this checkpoint doesn't touch. All pass when run alone, the Pay Day ones with a longer limit. **Rerun both full suites when 02 closes.**
- Next: the review (note 432). The user chooses who does it.

### 2026-12-29 - H2 checkpoint-02 briefed (Claude)

- Wrote the brief for the Lab's four maps (note 428 §9) and Luna's prompt (note 431). Docs only; no game code changed in the repo, and no suite was run on it.
- Built a prototype in a throwaway copy and measured it through the real `main.ts`: every door, every text, TM35 with a full bag, the fossils in every branch (one, two and three in the list, both cancels, party full, both full, room made), CONTINUE, an old save, the three trades, and what refuses. Both suites pass there with the new counts (ROM 11,391; no-ROM 10,613 / 778 skipped), and the typecheck and build are clean.
- No engine code needs a change: one new story file, three trade lines, and one byte in the save (the species waiting).
- Corrected two points in the plan: the item handed over isn't saved, because nothing visible reads it (§1.3); and the size of the list's box (§3).
- New J2 entry in `notes/57`: a box at the top of the screen covers the heads just below it. It is older than H2 and goes with F-1.
- Next: Luna builds checkpoint-02 from note 431. Ask the user who reviews it.

### 2026-12-29 - H2 checkpoint-01 closed (Grok, Claude)

- Grok reviewed it: PASS, one low finding, and it was right (note 428 §7–§8). After "The door is locked...", the player stood facing down for one frame that the cartridge never shows. The brief had asked for that turn, so the mistake was Claude's. Viridian's locked Gym and sleeping old man had the same extra frame since V1e; all three are fixed.
- Grok left some checks undone. Claude ran them in a temporary test (the nurse's NO, selling, Pikachu fainted or absent at the door, SAVE after the push, TELEPORT, FLY out, the BICYCLE on the pier, STRENGTH, CUT, FLASH, a real lost battle): no fault.
- Gates: typecheck clean; ROM 11,387/11,387; no-ROM 10,613 pass / 774 skip; build 400 modules.
- Next: checkpoint-02's brief, the Lab.

### 2026-12-29 - H2 checkpoint-01 built and checked (Luna, Claude)

- Luna built Cinnabar Island, its Pokécenter and its Mart (194 maps): the seams with Routes 20 and 21, the Gym's locked door, the two events cleared on every pass (note 428 §5). The generated files hold the same data as Claude's prototype's, and the game code needed no fix; Claude added two comments.
- Claude closed six gaps in the tests (§6). None hid a fault. Two were things the evidence claimed but no test did: the second mat of each building, and Pikachu and the song at the door. Another could not fail: the blocked seam squares were tried on foot, where the water stops the player anyway.
- 13 mutations by Claude, all caught, after Luna's 17. Nobody has looked at it in a browser.
- Gates: typecheck clean; ROM 11,387/11,387; no-ROM 10,613 pass / 774 skip; build 400 modules.
- DeepSeek's review stopped after five minutes at OpenCode's free daily limit, before its first check. The user chose Grok instead.
- Next: Grok's review (note 430), then 02's brief.

### 2026-12-29 - H2 checkpoint-01 briefed (Claude)

- Wrote the brief for Cinnabar Island, its Pokécenter and its Mart (note 428 §4) and the implementer's prompt (note 429). Docs only; no game code changed in the repo, and no suite was run on it.
- Built a prototype in a throwaway copy and measured it through the real `main.ts`: both seams both ways, the locked door from its three sides and on the BICYCLE, the three doors that lead nowhere, healing and a blackout, FLY, the Mart, every text, SURF, the SUPER ROD and CONTINUE. Both suites pass there with the new counts (ROM 11,371; no-ROM 10,597 / 774 skipped), and the typecheck and build are clean.
- The only engine change is one call in `runMapScript`. The locked door turns the player up as its box opens, which Viridian's doesn't.
- Corrected two mistakes in the plan: Route 20 also reaches the island's land at rows 4–13, where SURF ends (§1.2 said only rows 14–16); and two of the tests it said would change in 01 don't (§3).
- Roles for H2 (the user): Luna (max) builds, DeepSeek (high) reviews.
- Next: Luna builds checkpoint-01 from note 429.

### 2026-12-29 - H2 planned (Claude)

- Wrote H2's plan (note 428, DECISIONS #229): twelve maps (191 → 203) in four build checkpoints, 01 the island and the seams, 02 the Lab, 03 Pokémon Mansion, 04 Blaine's Gym, then the user's walkthrough. Docs only; no game code changed and no suite was run.
- Read the twelve maps in pret and searched the ROM's block files. In the Mansion nobody can get stuck, and every item, trainer and switch can be reached; the SECRET KEY takes 195 steps and three presses. A second script replayed the note's Mansion and Gym routes on the port's collision data.
- Corrected note 414 §30.1: the Lab has three trades, not two. New: a wild battle can start on the Mansion's holes, and losing it wakes the player where the hole leads (read from the ASM, not run).
- MissingNo. needs no work in Yellow; its two entries in `notes/57` are closed. The leftover FLY after a loss on a hole is a new J2 entry.
- For the walkthrough: the user's HELIX FOSSIL is in the PC, and the bag ends exactly full.
- Next: the user's go-ahead, then checkpoint-01's brief. Ask who builds and who reviews.

### 2026-12-29 - H1 walkthrough passed; H1 complete (user, Claude)

- The user's walkthrough passed every browser check, with no findings: Routes 19–20, the Summer Beach House, the boulders, the falls, the current, ARTICUNO and both doors. H1 is complete (note 414 §30, DECISIONS #228): 29 of 36 milestones, 191 maps.
- Updated all the context files. H1's queue rows and G2's session entries moved to HISTORY. Refreshed the user's save backup from Chrome. No game code changed since `8f4386c`; the full gates ran on it.
- Next: plan H2 (Cinnabar). Note 414 §30.1 has what I skimmed from the ASM and what H1 taught us.

### 2026-12-29 - H1 checkpoints 02a, 02b and 03 built, reviewed and closed, unattended (Claude, with Haiku and Sonnet subagents)

- The user's run (DECISIONS #227): Claude briefed, checked and committed; Haiku 5.5 (max) built; Sonnet 5.6 (medium) reviewed. All in note 414: 02a §9-§13, 02b §14-§18, 03 §19-§23. Prompts 417-422.
- **02a:** the five Seafoam floors (186 → 191 maps), the eight boulder drops, Route 20's reset. **02b:** the player falls through the eight holes, with the cartridge's animation; the module also serves Pokémon Mansion and Victory Road. **03:** the current on B3F and B4F, `BIT_FORCED_WARP`, and ARTICUNO; `story/standing_pokemon.ts` will also serve MOLTRES, ZAPDOS, MEWTWO and the Power Plant.
- Sonnet passed all three, with ten low findings and no fault in the code of 02b or 03; 02a's one code finding was a lost battle that could still start a push. All fixed. 03 needed no fix round.
- Two mistakes were in Claude's briefs: a wild battle can't start on a hole (Haiku found it), and ARTICUNO's battle starts as its box closes, not a pass later (found in Claude's check).
- To J2, in `notes/57`: a battle lost in the current; START or A on the empty pass after simulated presses.
- No browser look. Nobody has checked yet whether a player can be shut in on the lower floors; the review prompt (note 423) asks for it.
- Gates: typecheck clean; ROM 11,368/11,368; no-ROM 10,597 pass / 771 skip; build 399 modules.
- GPT Sol, instead of Grok, reviewed all three at once: PARTIAL, no findings, no play-through or mutation done (§24). At the user's request, one smaller prompt per checkpoint replaces it (notes 424-426).
- Those three ran in parallel, 02a and 03 in copies of the repo: all PASS, no fault in the game (§25-§27). DeepSeek's four test gaps in 02b are fixed, each new check broken once; one wrong comment in `main.ts` corrected. A second Sol finished 03's review: the whole crossing with ARTICUNO, and 44 smaller cases (§28).
- Full gates again at the end: same counts. The user's save (a copy) works on all eight H1 maps. The folders `Desktop/pkmn-review-02a` and `-03` hold nothing that isn't here.
- Next: the closing walkthrough (checkpoint-04).

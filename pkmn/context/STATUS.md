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

> **⚠ Next: Claude briefs F2 checkpoint-05 (FLY and the Route 16 Fly House).** Checkpoint-04 (SURF, field SOFTBOILED) is complete: Grok passed both halves (note 381 §35, §36). **Checkpoints 01, 02 and 03 are complete** (§14, §19, §26). Codex's usage was out on 2026-12-25: ask the user who implements 05. **F2 is planned** (note 381, DECISIONS #219); old saves get town-visited flags from their story state (DECISIONS #220, for 05). **F1 is complete** (note 368 §34, DECISIONS #218). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. Next free note number: 396. Next decision number: 221.

**Last updated:** 2026-12-25 (local) · **Phase:** **F2 (the Safari Zone + HMs) under way** (note 381, DECISIONS #219); checkpoints 01–04 are done; 05 (FLY) is next. F1 is complete (note 368, DECISIONS #218; 25 of 36 milestones done). 161 runtime-wired maps, 161 extracted.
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

**Phase F (Fuchsia + Safari Zone) is under way.** Phases R, V, A, B, C, D and E are complete, and F1 (Routes to Fuchsia + Koga) with them (25 of 36 milestones; `PROJECT.md` → *State*). F2 (the Safari Zone + HMs) is under way: checkpoints 01–04 are done (note 381, DECISIONS #219).
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2026-12-24 (F1 complete)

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
| Tests | **F2 checkpoint-04 closed, debug Safari step switch added (2026-12-25).** ROM 10,941/10,941, 505 files; no-ROM 10,201 pass / 740 skip, 478 files passed and 27 skipped. Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **161 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1), the whole Safari Zone and the Warden's House (F2). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT/STRENGTH/SURF, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
| Battles | ✅ ASM-ported engine (A5c), audited through checkpoint-11 (note 141); move animations all 202 (#191); the cartridge's `Random`/`BattleRandom` everywhere (note 74) |
| Text, menus, audio | ✅ Cartridge text programs and timing (A5a/A5b); Mart, bag, PCs, START, SAVE, StatusScreen, Pokédex; 46 music tracks, bank-aware SFX, cries (note 140) |
| Items | ✅ Hidden items and balls, TMs/HMs, medicine, vitamins, Ethers/Elixers, stones, Rare Candy, Repel, Escape Rope, POKé FLUTE, COIN CASE. OLD/GOOD/SUPER ROD (E2 01, the GOOD ROD gift F1), field PP UP (E2 04), ITEMFINDER, EXP.ALL (F1) |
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

25 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2, F1 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**F2 (the Safari Zone + HMs) is under way** (note 381, DECISIONS #219): 01 the Safari game (gate and Center; done 2026-12-25), 02 the rest of the Safari Zone and HM03 (done 2026-12-25), 03 the Warden and STRENGTH (done 2026-12-25), 04a SURF (done 2026-12-25, note 381 §27-§31), 04b field SOFTBOILED (done 2026-12-25, §32-§36), 05 FLY and the Route 16 Fly House, 06 the user's walkthrough. Twelve maps, 150 → 162. The user's answer to §1.7 call 1 is DECISIONS #220: saves made before F2 get their town-visited flags from their story state (05). **F1 is complete** (note 368 §34, DECISIONS #218). Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE (F2).

Roles (DECISIONS #219, as #217): Claude plans, briefs, checks and commits; Luna (max effort) implements most checkpoints, with Terra (medium or high) or Sol (medium) for a particularly intricate one (the user, 2026-12-25, after trying Sol on high for 04a: fast, but it uses up the Codex limit); Grok (medium effort) reviews, with Nemotron when Grok's usage is out. **For 04b, while Codex's usage is out, Haiku (max) implements and Grok or Nemotron reviews** (the user, 2026-12-25); the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-24 from Chrome's storage after F1's closing walkthrough (FuchsiaCity, 6.74 h, ¥118,743, 114 trainers; SHA-256 `3ac99000…`). Agents test on spare ports such as 5179, never 5173.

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
| — | ~~Plan F2: the Safari Zone + HMs~~ | Done 2026-12-24: `notes/381-f2-plan.md`, DECISIONS #219. |
| — | ~~F2 checkpoint-01: the Safari game~~ | Done 2026-12-25 (note 381 §4–§14, prompts 382–386). Claude fixed the re-review's finding and a softlock directly (§14). |
| — | ~~F2 checkpoint-02: the rest of the Safari Zone~~ | Done 2026-12-25 (note 381 §15–§19, prompts 387–388). |
| — | ~~F2 checkpoint-03: the Warden and STRENGTH~~ | Done 2026-12-25 (note 381 §20–§26, prompts 389–391). Claude fixed the dust's layer and height directly (§24). |
| — | ~~F2 checkpoint-04a: SURF~~ | Done 2026-12-25 (note 381 §27–§31, prompts 392–393; Sol). Grok passed it (§35). |
| — | ~~F2 checkpoint-04b: field SOFTBOILED~~ | Done 2026-12-25 (note 381 §32–§36, prompts 394–395; Haiku max). Grok passed it (§35). |
| 1 | **F2 checkpoint-05: FLY and the Route 16 Fly House** (Claude briefs it) | Note 381 §1.5, §3. DECISIONS #220: old saves' town-visited flags. |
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

### 2026-12-25 - Debug panel: Safari step limit switch (Claude)

- At the user's request, the debug panel has a "Safari step limit" button under No-Clip. OFF freezes `wSafariSteps` and never ends the game on steps, even at 0; the ball limit still applies. It isn't saved, so a reload turns the limit back on.
- The switch lives in `events.ts` beside the step counter (`isSafariStepsFrozen`), and `safariZoneCheckStep` reads it. Importing `debug.ts` from the story code pulls in the whole app and breaks 39 test files.
- Gates: typecheck; no-ROM 10,201 pass / 740 skip; ROM 10,941/10,941, 505 files; build 381 modules. Next: unchanged, Claude briefs 05 (FLY).

### 2026-12-25 - F2 checkpoint-04 closed (Claude)

- Grok reviewed 04a (SURF) and 04b (field SOFTBOILED) together: PASS for both, eight mutations caught, gates equal to Claude's (note 381 §35).
- Its two low notes (§36): one frame of music before the field's heal sound is parked to J2; the ledge hop at a walk-off can't happen. No code changed.
- Next: Claude briefs 05 (FLY and the Route 16 Fly House). The user stopped here for the day.

### 2026-12-25 - F2 checkpoint-04b checked (Claude)

- Haiku (max) implemented prompt 394 (note 381 §33) in about 50 minutes: field SOFTBOILED, 15 tests, all gates green. Claude accepted it (§34).
- Claude fixed three things directly: the first heal sound no longer waits 17 frames for the A press (the brief was wrong; the bag's and the battle's POTIONs had the same wait), the hollow cursor on the way back, and missing live tests. Four mutations caught.
- Gates: typecheck clean; no-ROM 10,200 pass / 740 skip; ROM 10,940/10,940, 505 files; build 381 modules; diff check clean. Committed.
- Next: the user hands prompt 395 to Grok (04a and 04b together).

### 2026-12-25 - F2 checkpoint-04a closed, 04b briefed (Claude)

- Sol's fix round (note 381 §30) answers all seven findings. Claude read it against the ASM, probed it live and accepted it (§31).
- Claude fixed the leftovers directly: the selected icon bobbing during the A sound, one indent, and two tests that couldn't fail. Five mutations caught.
- Gates: typecheck clean; no-ROM 10,181 pass / 740 skip; ROM 10,921/10,921, 504 files; build 379 modules; diff check clean. Committed.
- Codex's usage is out: Haiku (max) implements 04b (the user), then Grok or Nemotron reviews 04a and 04b together. Wrote §32 and prompt 394. Next: Haiku runs prompt 394.

### 2026-12-25 - F2 checkpoint-04a checked (Claude)

- Sol (high effort) implemented prompt 392 (note 381 §28) and reported BLOCKED. It isn't: Route 4's LASS is reachable by land from Cerulean's island, and the errands it left unverified all work in a live run (§29.2).
- Seven findings (§29.1). The visible one: after a map crossing, a battle or CONTINUE on the water, Pikachu appears on the shore during the get-off step. Also three missing waits and live tests that stop short.
- Gates rerun and matching: typecheck clean; no-ROM 10,156 pass / 740 skip; ROM 10,896/10,896, 504 files; build 379 modules. Claude changed no code.
- Uncommitted. Next: the user hands prompt 393 to Sol, then Claude checks it and writes Grok's review prompt.

### 2026-12-25 - F2 checkpoint-04a briefed (Claude)

- Split checkpoint-04: 04a is SURF, 04b is field SOFTBOILED. Wrote note 381 §27 from the ASM and prompt 392 for Luna. No new map.
- Corrected the plan: Pallet -> Route 21 opens with SURF, because Route 21 is already extracted with its trainers (Cinnabar stays closed until H1). `MUSIC_SURFING_PIKACHU` belongs to the minigame only. "There's no place to get off!" closes the menu.
- Searched the real blocks for what SURF opens (§27.8), and ran the water tile-pair routine over the ROM bytes.
- No code changed and no tests run. Next: the user hands prompt 392 to Luna.

### 2026-12-25 - F2 checkpoint-03 closed (Claude)

- Grok passed it (note 381 §25) with two low notes. The first is right but can't happen in the Warden's House: after a battle the cartridge forgets the held keys before the first boulder check, and the port doesn't. Deferred to H1 (Seafoam), with a test (`notes/57`).
- No code changed after Grok's gates: typecheck clean; no-ROM 10,133 pass / 739 skip; ROM 10,872/10,872, 503 files; build 379 modules; diff check clean.
- Moved the F2 entries of 2026-12-24 to `HISTORY.md`. Committed. Next: Claude briefs checkpoint-04 (SURF and SOFTBOILED).

### 2026-12-25 - F2 checkpoint-03's fix round checked (Claude)

- Luna's fix round (note 381 §23) got the dust's length, the single push attempt and the face-player bit right. The smoke was still drawn over the boulder, and 4 px too low; its tests checked helpers, not what `main.ts` draws.
- Claude fixed those two directly (§24) and added a pixel test through the real `main.ts`, plus a live test of standing still and then pressing. Four mutations caught.
- Gates: typecheck clean; no-ROM 10,133 pass / 739 skip; ROM 10,872/10,872, 503 files; build 379 modules; diff check clean.
- Uncommitted. Next: the user hands prompt 391 to Grok, then Claude closes out and commits.

### 2026-12-25 - F2 checkpoint-03 checked: a fix round is needed (Claude)

- Luna implemented prompt 389 (note 381 §21): the Warden's House, the GOLD TEETH, HM04, field STRENGTH and boulder pushing. The logic matches the ASM.
- Sent back for the dust (§22): drawn 8 px right and 16 px low, over the boulder instead of behind it, and 8 frames short (the brief missed those frames). Also three low items: a second push attempt when a map script resumes, the face-player bit, and test gaps.
- Gates rerun by Claude, matching the report: typecheck clean; no-ROM 10,127 pass / 739 skip; ROM 10,866/10,866, 503 files; build 379 modules; diff check clean.
- Uncommitted; Claude changed no code. Next: the user hands prompt 390 to Luna, then Claude checks it and writes Grok's review prompt.

### 2026-12-25 - F2 checkpoint-03 briefed (Claude)

- Wrote note 381 §20 from the ASM and prompt 389 for Luna: the Warden's House (160 → 161 maps), the GOLD TEETH, HM04, field STRENGTH and general boulder pushing.
- Corrected the plan: "The WARDEN popped in his teeth!" is shown, because the text before it has no `text_end`.
- Searched the house's real blocks: the RARE CANDY can't be reached without a push; the shortest solution is one push right from (7,4).
- No code changed after checkpoint-02's commit (`a3ca3f5`). Next: the user hands prompt 389 to Luna.

### 2026-12-25 - F2 checkpoint-02 closed (Claude)

- Grok passed it (note 381 §18). Its first note (a held DOWN goes back out of a house) is what the cartridge does: the outside door's step sets `BIT_STANDING_ON_WARP` and nothing clears it (§19).
- Added the two tests its missed mutations asked for: HM03's name in the received text, and the game over on the forced step out of a house.
- Gates: typecheck clean; no-ROM 10,108 pass / 736 skip; ROM 10,844/10,844, 501 files; build 376 modules; diff check clean.
- Moved the F1 entries of 2026-12-24 to `HISTORY.md`. Committed. Next: checkpoint-03's brief.

### 2026-12-25 - F2 checkpoint-02 checked before review (Claude)

- Luna implemented prompt 387 (note 381 §16): eight maps, ten balls, the hidden REVIVE, HM03. Claude checked it against pret and accepted it (§17). No production code changed in the check.
- Overruled one of Luna's corrections: leaving a Safari house does force a counted step down (FOREST door `$3a`). The engine already did it; there is now a test for all five houses, and the doc is corrected.
- Restored the text census that a too-wide fixture pattern had loosened (four battle texts counted as map texts).
- Ran the three §15.7 mutations Luna hadn't; all caught.
- Gates: typecheck clean; no-ROM 10,107 pass / 736 skip; ROM 10,843/10,843, 501 files; build 376 modules; diff check clean.
- Uncommitted. Next: the user hands prompt 388 to Grok.

### 2026-12-25 - F2 checkpoint-02 briefed (Claude)

- Wrote note 381 §15 from the ASM and prompt 387 for Luna: Safari Zone East, North and West, the four rest houses and the Secret House (152 → 160 maps), ten balls, the hidden REVIVE and HM03.
- Claude searched the areas' real blocks for foot routes (§15.1). The Secret House is 287 steps from the entrance and as far back, so a straight HM03 run ends with the PA. The Center has no foot path to West. The Center's NUGGET needs SURF, so it goes to 04 (`notes/57`).
- Fixed stale lines: this file's status, map and test rows, `PROJECT.md`, `CONVENTIONS.md`'s baseline, and `PLAN.md`'s "600 steps" (the cartridge sets 502).
- No code changed and no tests run. Next: the user hands prompt 387 to Luna.

### 2026-12-25 - F2 checkpoint-01 closed out (Claude)

- Grok's re-review (note 381 §13) failed it on one finding: a held UP warped the entry on the second step. At the user's request, Claude fixed it directly instead of running a third Luna/Grok round.
- A Sonnet subagent review found a softlock with the same root cause: the gate's walks ran inside the text box, and a `wJoyIgnore` store after the walk locked the player in the Center. Every gate walk now runs after the box closes, with the mask first (§14). A new test and three mutations cover it.
- Gates: typecheck clean; no-ROM 10,085 pass / 728 skip; ROM 10,813/10,813, 501 files; build 375 modules; diff check clean.
- Committed. Next: the checkpoint-02 brief.

### 2026-12-25 - F2 checkpoint-01 second fix round checked (Claude)

- Luna's second fix round (note 381 §11) accepted in §12. The step-end warp check now needs a held direction under `wJoyIgnore` for every step, with no gate-only or ship-only exception. All three entries reach the Center at 500 with the collision sound, then the map change.
- The S.S. Anne Dock now crosses on the third UP's collision, not the second step. Claude checked it against `VermilionDock.asm` (`wJoyIgnore` $FF) and Vermilion's exit-ship callback. §7's second-press finding came from the old synthetic held direction.
- Deferred to the Seafoam checkpoint's brief: `BIT_FORCED_WARP` (only Seafoam B3F sets it), which isn't modelled yet.
- Gates: typecheck clean; no-ROM 10,084 pass / 728 skip; ROM 10,812/10,812, 501 files; build 375 modules; diff check clean.
- Prompt 386 for Grok's re-review (appends §13). Then Claude closes out and commits.

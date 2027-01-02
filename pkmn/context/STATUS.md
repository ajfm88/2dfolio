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

> **⚠ Next up is the I2 checkpoint-03 brief** for the Hall of Fame, save, restart and CONTINUE (216 → 217 maps).
> Start with note 456 §§1.6, 1.10, 2, 3.3 traps 17–22 and §14. Append §15. Next free note 461, next decision 240.
> Replace the Champion's unknown-exit checks with a real warp, script 10 left behind and OAK's music continuing.
> Test both the first and second challenge in the same page. Credits and League PC belong to 04.
>
> Haiku (max) built 02, Gemini Carbon reviewed and Sol closed. Roles from 03 on are open. The user's Claude effort guidance
> for 03 is extra high for the brief and medium for the check, fresh sessions. Use medium for 04. Spawn subagents only
> if the user's opening message asks for it.
>
> **For every brief: build the checkpoint in a throwaway copy first and play it there,** at any effort level, and measure from that. It is how Agatha's crash was found, which reading had missed. Save that build outside the repo for the check. Also say which texts wait for a button (note 428 §13), and check the build against the ASM, not the brief. **For every review prompt:** one checkpoint each, play-throughs first; reviews at the same time need a copy of the repo each. Browser looks use `tools/browser-driver.mjs`, muted, with a 30-minute cap. Before handing over a prompt, remind the user to stop their 5173 dev server. If tests fail on time limits, check the machine's speed first (note 428 §11).

**Last updated:** 2027-01-01 (local) · **Phase:** **I1 (Viridian Gym to Victory Road) is complete** (note 442 §32, DECISIONS #238), closed with the user's walkthrough. Phase I continues with I2: planned and approved (note 456, DECISIONS #239), checkpoints 01 and 02 are closed (§10, §14). 31 of 36 milestones done. 216 runtime-wired maps, 216 extracted. The tree is clean and committed; no work is half done.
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

**I1 (Viridian Gym to Victory Road) is complete.** Phases R, V, A, B, C, D, E, F, G and H are done, and the first half of Phase I: 31 of 36 milestones (`PROJECT.md` → *State*). I2 (the Elite Four, the Champion and the credits) is planned in note 456 and approved; checkpoints 01 and 02 are closed.
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2027-01-01 (I2 through the Champion)

### Setup — done

| Item | State |
| --- | --- |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (532 JSON) + `game/static/` (563 PNG, 9 tilemaps, 532 JSON), 1,636 generated files total as of 2027-01-01 (I2 02); the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-28** with `./pull-refs.sh`: `pokeyellow` master `30b5c7d3` (was `b452f2ab`, +1: RGBDS 1.0.5 in the build docs and CI only; no ASM or data changed, so notes and `file:line` citations against `b452f2ab` still hold), `gen1recomp` dev `33878e12` (was `4d38056b`, +2: Gen 3 field and battle-transition work), `oldamber` main `a031863` (unchanged), `engine` main `cb47a560` (was `1945d7b2`, +6: fuzz and benchmark tooling, and two Gen 1 calc fixes that apply only to non-default build options), `dmg` main `5e3b785a` (unchanged). The 2026-12-19 refresh's detail is in git history. No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | JSON → `data/`, then `static/` (PNGs, tilemaps, the JSON mirror); counts in the row above. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **I2 02 closed (2027-01-01).** ROM 12,081/12,081 in 559 files. No-ROM 11,284 pass / 797 skip. I1 closed: ROM 12,002/12,002, 554 files; no-ROM 11,212 pass / 790 skip. H2 closed at 11,697, 543 files; 10,914 / 783. O-62: 11,987, 553 files; 11,197 / 790. O-61: 11,940, 552 files; 11,150 / 790. I1 04b closed: 11,923, 551 files; 11,133 / 790. 04a closed: 11,887, 550 files; 11,097 / 790. 03 closed: 11,742, 548 files; 10,955 / 787. 02 closed: 11,725 and 10,941 / 784. 01 closed: 11,709 and 10,925 / 784. 04 closed at 11,712 and 10,929 / 783 (falls that can't happen were taken out since). 03b closed at 11,666 and 10,884 / 782; 02 at 11,404 and 10,626 / 778. Four shards at once with `--maxWorkers=3`, one suite after the other: about four minutes for all the gates. Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **216 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1), the whole Safari Zone, the Warden's House and Route 16's Fly House (F2), Saffron City with its Pokécenter, Mart and two houses (G1 01), Silph Co 1F–5F with the CARD KEY doors (G1 02a), Silph Co 6F–10F and the elevator (G1 03), Silph Co 11F (G1 04), Copycat's House and the Fighting Dojo (G2 01), Sabrina's Gym (G2 02), Routes 19–20 and the Summer Beach House (H1 01), the five Seafoam Islands floors (H1 02a), Cinnabar Island with its Pokécenter and Mart (H2 01), the Lab's four maps (H2 02), Pokémon Mansion's four floors (H2 03), Blaine's Gym (H2 04), Viridian Gym (I1 01), Route 22 Gate, Route 23 and Indigo Plateau outdoors (I1 03), Victory Road's three floors (I1 04a, 04b), the Indigo Plateau lobby and Lorelei's, Bruno's and Agatha's rooms (I2 01), Lance and the Champion (I2 02). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT/STRENGTH/SURF/FLY, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
| Battles | ✅ ASM-ported engine (A5c), audited through checkpoint-11 (note 141); move animations all 202 (#191); the cartridge's `Random`/`BattleRandom` everywhere (note 74) |
| Text, menus, audio | ✅ Cartridge text programs and timing (A5a/A5b); Mart, bag, PCs, START, SAVE, StatusScreen, Pokédex; 46 music tracks, bank-aware SFX, cries (note 140) |
| Items | ✅ Hidden items and balls, TMs/HMs, medicine, vitamins, Ethers/Elixers, stones, Rare Candy, Repel, Escape Rope, POKé FLUTE, COIN CASE. OLD/GOOD/SUPER ROD (E2 01, the GOOD ROD gift F1), field PP UP (E2 04), ITEMFINDER, EXP.ALL (F1) |
| Story systems | ✅ In-game trades (A4), gifts via `givePokemon`, whiteout, walking poison, all eight gym badges, Game Corner and slots, both Snorlax, the Safari game, the Warden (F2) |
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

31 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2, F1–F2, G1–G2, H1–H2, I1 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

I2 checkpoint-02 is closed (note 456 §14). The checkpoint-03 brief is next.

I1 is complete (note 442 §32, DECISIONS #238), H2 too (note 428 §30, DECISIONS #231). Finished milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*, *Archived STATUS step logs*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE. No script gives one as an item, so it can't be reached in play.

**Roles:** per checkpoint; see the top of this file. Usually Claude plans, briefs, checks and commits; for I2 checkpoint-02 Sol planned, Haiku (max) built, Gemini Carbon reviewed and Sol checked and closed. The user relays the prompts and does the closing walkthrough. The roles of earlier milestones are in `HISTORY.md` → *Archived STATUS section: roles through H2*.

**The user's save backup** is the untracked root `pkmn-save.txt`: never commit it, and let no test depend on it. Refreshed 2026-12-31 from Chrome's storage after I1's walkthrough: Indigo Plateau (10,7), 9.72 h, ¥189,518, 158 trainers, eight badges, MOLTRES caught, the bag full with 20 kinds of item; SHA-256 `aba24133…`. Agents test on spare ports such as 5179, never 5173.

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
| — | *Finished H2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: H2 (moved 2026-12-30)*. H2 complete 2026-12-30 (DECISIONS #231). |
| — | *Finished I1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: I1 (moved 2026-12-31)*. I1 complete 2026-12-31 (DECISIONS #238). |
| — | ~~I2 checkpoint-01: the lobby, Lorelei, Bruno and Agatha~~ | Closed 2026-12-31 (note 456 §10). |
| — | ~~I2 checkpoint-02, Lance and the Champion~~ | Closed 2027-01-01 (note 456 §14). |
| 1 | **I2 checkpoints 03–05** | 03 the Hall of Fame, the save and the restart; 04 the credits and the League PC; 05 the user's walkthrough (note 456 §2). |
| — | **Small tooling slice, any time** | 23 test files load `main` before the test rig. They pass, but a wild battle can start in them (note 428 §24, "Left out"). And `main_title.test.ts` depends on its order: shuffled, three older tests fail with some seeds (note 442 §28.1). `main_seafoam_fall.test.ts` too, two tests (§28.2). |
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

- **O-62 ✅ answered 2026-12-31 → DECISIONS #236:** repaired, all three parts (note 442 §28.3).
- **O-61 ✅ answered 2026-12-31 → DECISIONS #235:** repaired, with the blackout after a press (note 442 §28.2).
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

### 2027-01-01 - I2 checkpoint-02 reviewed and closed (Haiku, Gemini Carbon, Sol)

- Haiku built both rooms and the music handoff. Gemini Carbon played the proof gaps and reviewed PASS (§13).
- Sol addressed all four low findings (§14). The live tests now catch the missing fourth UP, OAK shown early and stale pending battle state. Restored scratch sources matched the working tree.
- ROM 12,081/12,081. No-ROM 11,284 passed / 797 skipped. Typecheck and build passed. Next is the checkpoint-03 brief.

### 2027-01-01 - I2 checkpoint-02 review handoff (Sol)

- Note 460 directs Nemotron to play the gaps from §12, test the shared blackout change, and independently mutate the actual music bridge and final walk. Haiku’s build and §12 remain uncommitted. No gates rerun for this handoff.

### 2026-12-31 - I2 checkpoint-02 brief and builder prompt (Sol)

- Note 456 §11 and note 459 are ready. No game changes here. Scratch build retained at `%TEMP%\sol-i202-559e35\game` for Sol's check (src/probe.test.ts, out4 and out5). The sibling refs and game/node_modules are junctions to the working tree.
- Drove Lance and the Champion through main.ts with three rival teams and both losses. Confirmed the fourth UP requests the warp. In 02 the unresolved destination returns control in ChampionsRoom. The prototype sets Lance's last event too late, corrected in the brief. Focused results and limits in §11.7.
- User assigned Haiku max to build, Nemotron to review and Sol to check and close.

### 2026-12-31 - I2 checkpoint-01 reviewed and closed (Nemotron, Claude)

- **Nemotron: PASS,** no defect. The review was light, so Claude played the open points: a direction held as the text after a win closes, losses to Lorelei and Agatha, every button during the walk in. All right.
- One new test (the held direction), six more mutations, all caught. No game code changed.
- Gates: ROM 12,023/12,023; no-ROM 11,228 / 795 skipped; 556 files; typecheck and build clean.
- Claude's trial build `Desktop/pkmn-i2-01-reference` is deleted, as planned.
- The user's test for 02: Sol plans, Claude as Haiku (max) implements. The test counts in CLAUDE, PROJECT, ARCHITECTURE and CONVENTIONS are brought up to date.
- **Next: Sol writes 02's brief (note 456 §11) and the builder's prompt (note 459).**

### 2026-12-31 - I2 checkpoint-01 checked: the lobby, Lorelei, Bruno and Agatha (Luna, Claude)

- Luna's build is right in all its logic, and its generated data is identical to Claude's trial build. 214 maps.
- **Two timing faults repaired,** 3 and 2 ticks: the text after a win lacked `PrintText`'s `Delay3`, and the step after the voice started one pass late.
- **The brief was wrong once:** the voice has no `Delay3` (67 ticks, not 70). Luna had followed the ASM.
- Luna's press counts were too high because the tests tapped while the box wasn't reading buttons yet. Corrected, they are the brief's.
- Gates: ROM 12,022/12,022; no-ROM 11,227 / 795 skipped; 556 files; typecheck and build clean. 22 mutations caught, one harmless one not. No browser look.
- **Next: the user relays note 458 to the reviewer.**

### 2026-12-31 - I2 approved, checkpoint-01 briefed (user, Claude)

- The user approved note 456 and named Luna as 01's builder (DECISIONS #239). The brief is note 456 §6, Luna's prompt note 457. No game code changed in the repo.
- Claude built 01 in a throwaway copy first and played it there: the way in, the voice, all three battles, the doors, a loss to Bruno, the reset and a second challenge, CONTINUE in every room, the lobby's people.
- **Found that way: Agatha's battle crashes in the port today.** The ROM copies 20 bytes for every trainer name and reads past the end of its table; the port throws there. Lance's would too. The brief has the repair.
- **A beaten trainer stays beaten on the cached map** even when the key is gone. The brief makes `applyDefeatedTrainers` set and clear; one older test leaned on the leftover.
- Two points of the plan were wrong and are corrected: the rooms do belong in `TRAINER_MAPS`, and the challenge flag needs no save field.
- The copy's gates with no new tests: ROM 12,006/12,006, no-ROM 11,212 pass / 794 skip.
- The user's plan to save usage: a fresh session for the check, on medium, then the same for the rest of I2 (top of this file). Claude's trial build is saved in `Desktop/pkmn-i2-01-reference`.
- **Next: Luna finishes, then Claude's check and the review prompt.**

### 2026-12-31 - I2 planned: the Elite Four, the Champion, the Hall of Fame, the credits (Claude)

- **`notes/456-i2-plan.md`,** asked for by the user: seven maps, 210 → 217, four checkpoints and a walkthrough, 28 traps. It waits for approval.
- Read in the ASM: all seven scripts, the Hall of Fame, the credits, the League PC, CONTINUE. The forced walks were replayed on the ROM's blocks. Nothing was run in the game, no frame was measured, no code changed.
- **Found on the way:** in Yellow, Lance's forced walk ends one square past the line that shuts his door, so it stays open until the player steps back. On a Game Boy Color the Hall of Fame's back picture moves 8 pixels a frame, although pret's comment says slower.
- **Two gaps in the port that 02 and 03 must close:** the battle's "no map music" never reaches the overworld, and a reset of the challenge must also clear the beaten trainers' keys.
- The old test counts in PROJECT and ARCHITECTURE (10,104) are brought up to date.
- **Next: the user's yes, and who builds and who reviews.**

### 2026-12-31 - I1 complete: the user's walkthrough passed (user, Claude)

- "All passes with flying colors": Giovanni, the rival, Route 23, Victory Road, MOLTRES and Indigo Plateau. 31 of 36 milestones, 210 maps (note 442 §32, DECISIONS #238). Docs only since the last gates.
- Two questions, both the cartridge's way or planned: the rival's "!" over an empty square, and Indigo Plateau's shut door (I2).
- The save backup is refreshed: Indigo Plateau (10,7), eight badges, MOLTRES caught. The review copy `Desktop/pkmn-review-04b` was deleted earlier the same day (user's yes).
- I1's queue rows, the roles and the session entries of 2026-12-30 moved to HISTORY; the finished I1 entries in `notes/57` are marked.
- **Next: plan I2 from note 442 §32.1,** and ask the user who builds and who reviews.

### 2026-12-31 - I1 checkpoint-04a and 04b reviewed and closed (Sol, Claude)

- **04a (Sol, medium): PASS,** three test gaps, all closed. **04b (Sol, high): FAIL** over one fault in shared code, plus two small ones; all repaired.
- **The fault:** a direction held while a menu or a battle closes walks at once on the cartridge; the port turned on the spot first, two frames, and with one step of REPEL left its text came too early. Sol saw it after ESCAPE ROPE, DIG, TELEPORT and FLY; it followed every menu. New `main_menu_turn.test.ts` (10); no older test had to change.
- Finished from Sol's open points: a wild battle fled on each floor with the switch on. PIKACHU can't stand on a door as it opens.
- Gates: ROM 12,002/12,002; no-ROM 11,212 / 790 skipped; 554 files; typecheck and build clean; eight mutations caught. Not compared with a cartridge; the repair is reviewed by nobody else.
- **Next: the user's walkthrough (note 442 §29.1).**

### 2026-12-31 - O-62 repaired: the facing after CONTINUE, a warp move and three scripted battles (Claude)

- The user said yes. After CONTINUE the player faces down, or the walked way if START was pressed during a step; the same after FLY, DIG, TELEPORT and ESCAPE ROPE. After a lost battle with Route 22's second rival, the S.S. Anne's rival or Giovanni on 11F, the town finds the player facing as the script left them.
- **New to see:** after CONTINUE PIKACHU is on the player's own square and shows with the first step. The save has two new optional fields; older saves work.
- New `main_special_warp_facing.test.ts` (47); eight older tests expected the old facing; fifteen of sixteen mutations are caught, the last one changes nothing (note 442 §28.3).
- Gates: ROM 11,987/11,987; no-ROM 11,197 / 790 skipped; 553 files; typecheck and build clean. Not compared with a cartridge; reviewed by nobody else.
- **Next: Sol reviews 04a and 04b (notes 454, 455; 455 now covers this repair too), then the user's walkthrough (note 442 §29.1).**

### 2026-12-31 - O-61 repaired: the facing after a fall and after a blackout (Claude)

- The user said yes to the small slice before the walkthrough. After a fall the player faces the way they walked onto the hole; after a blackout the way last pressed, or down if a pass without a press came between (standing still, a trainer's walk-up). Read from the ASM, not compared with a cartridge.
- §28.1's "one line, five tests" was too small: it missed the four falls into water. The repair is in `escape_rope_animation.ts` and `blackoutEnterMap`; nine tests had the old facing, 17 are new, four mutations are caught (note 442 §28.2).
- **Found, repaired the same day (O-62):** CONTINUE keeps the saved facing; the warp moves with START pressed during a step; three scripted battles lost.
- Gates: ROM 11,940/11,940; no-ROM 11,150 / 790 skipped; 552 files; typecheck and build clean.
- **Next: Sol reviews 04a and 04b (notes 454, 455; 455 now covers this repair), then the user's walkthrough (note 442 §29.1).**

### 2026-12-31 - I1 checkpoint-04a and 04b closed: Victory Road, unattended (Haiku, Sonnet, Claude)

- Same setup as H2's night: Claude built an own version first, wrote the briefs, compared and repaired; Haiku (max) built; Sonnet (high) reviewed. Three floors, eleven trainers, ten items, four switches and the hole, MOLTRES. 207 → 210 maps.
- **04a had one real fault:** the player's own step onto a switch opened its door, so the puzzles could be skipped. Haiku had argued from one routine that the ASM does this; the memory it reads is never written for the player. Repaired, with tests that walk over all four switches (note 442 §23).
- **04b had none.** Three of its tests failed because the brief's table was wrong: my measurement had counted ticks while the map loaded. Haiku reported it, as the prompt asked, and didn't bend the tests (§27.1).
- After the repairs both builds are the same as Claude's versions tick by tick, sounds included: 159 scenes, 10,256 lines. Sonnet: both PASS; its low findings were all test gaps, now closed.
- **One open finding, not repaired:** after every fall since H1 the player faces down; by the ASM they should face the way they walked onto the hole (O-61, note 442 §28.1; repaired the same day, see above).
- The whole way was walked, leg by leg, from Viridian to Route 23's north, with the trainers awake. The three floors, the fall and MOLTRES were looked at in a muted browser.
- Gates: ROM 11,923/11,923; no-ROM 11,133 / 790 skipped; 551 files; typecheck and build clean.
- Session entries up to checkpoint-01's closing moved to HISTORY.
- **Next: Sol reviews 04a and 04b (notes 454 and 455), then the user's walkthrough (note 442 §29.1).**

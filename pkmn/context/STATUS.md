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

> **⚠ Next: Claude briefs G1 checkpoint-02b, the warp pads' animation, for Luna** (note 398 §1.5; the brief goes in §14, the prompt in note 403). **Checkpoint-02a (Silph Co 1F–5F and the CARD KEY doors) is complete** (note 398 §9–§13). **Checkpoint-01 (Saffron City and its four buildings) is complete** (note 398 §4–§8). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. Grok was at 4% of its usage after 01's review (2026-12-26); Nemotron is the fallback reviewer; **DeepSeek reviewed 02a** (its first review here; three findings, all right). Ask the user who reviews 02b. Next free note number: 403. Next decision number: 223.

**Last updated:** 2026-12-27 (local) · **Phase:** **G1 checkpoint-02a complete** (note 398 §9–§13); 02b is next, starting with its brief. F2 is complete, and with it Phase F (note 381, DECISIONS #221; 26 of 36 milestones done). 172 runtime-wired maps, 172 extracted.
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

**Phase F (Fuchsia + Safari Zone) is complete.** Phases R, V, A, B, C, D, E and F are done (26 of 36 milestones; `PROJECT.md` → *State*). Phase G (Saffron) has started: G1 (Saffron City + Silph Co, note 398) has checkpoints 01 and 02a done.
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2026-12-27 (G1 checkpoint-02a)

### Setup — done

| Item | State |
| --- | --- |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (487 JSON) + `game/static/` (563 PNG, 9 tilemaps, 487 JSON), 1,546 generated files total as of 2026-12-27; the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-19** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `4d38056b` (was `53ad85ca`, +41: mods, iOS launcher, Gen 2/3 field work), `oldamber` main `a031863` (was `268d571f`, +4: README only, now titled IndigoPorteau), `engine` main `1945d7b2` (was `248eaad2`, +189: cartridge desync mode, a cartridge test harness, Gen 1 stat-rollover and Mirror Move PP fixes; our `scaleStats` in `battle_damage_asm.ts` already tests for zero before truncating, so 1024–1027 wrap to 0 there too), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | JSON → `data/`, then `static/` (PNGs, tilemaps, the JSON mirror); counts in the row above. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **G1 checkpoint-02a closed (2026-12-27).** ROM 11,061/11,061, 514 files; no-ROM 10,309 pass / 752 skip, 486 files passed and 28 skipped. The two suites can run at the same time (about 95 s together). Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **172 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1), the whole Safari Zone, the Warden's House and Route 16's Fly House (F2), Saffron City with its Pokécenter, Mart and two houses (G1 01), Silph Co 1F–5F with the CARD KEY doors (G1 02a). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT/STRENGTH/SURF/FLY, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
| Battles | ✅ ASM-ported engine (A5c), audited through checkpoint-11 (note 141); move animations all 202 (#191); the cartridge's `Random`/`BattleRandom` everywhere (note 74) |
| Text, menus, audio | ✅ Cartridge text programs and timing (A5a/A5b); Mart, bag, PCs, START, SAVE, StatusScreen, Pokédex; 46 music tracks, bank-aware SFX, cries (note 140) |
| Items | ✅ Hidden items and balls, TMs/HMs, medicine, vitamins, Ethers/Elixers, stones, Rare Candy, Repel, Escape Rope, POKé FLUTE, COIN CASE. OLD/GOOD/SUPER ROD (E2 01, the GOOD ROD gift F1), field PP UP (E2 04), ITEMFINDER, EXP.ALL (F1) |
| Story systems | ✅ In-game trades (A4), gifts via `givePokemon`, whiteout, walking poison, gym badges through Koga, Game Corner and slots, both Snorlax, the Safari game, the Warden (F2) |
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

26 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2, F1–F2 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**G1 (Saffron City + Silph Co) is planned** (note 398, DECISIONS #222): 01 Saffron City and its four buildings; 02 Silph Co 1F–5F with the CARD KEY doors and warp pads; 03 6F–10F and the elevator; 04 11F and the aftermath; 05 the user's walkthrough. **Checkpoint-01 is complete** (note 398 §4–§8); **02a is complete** (§9–§13); 02b, the warp pads, is next, starting with its brief. F2 is complete (note 381 §42, DECISIONS #221). Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE. No script gives one as an item, so it can't be reached in play.

Roles through G1 (DECISIONS #222, as #219): Claude plans, briefs, checks and commits; Luna (max effort) implements most checkpoints, with Terra (medium or high) or Sol (medium) for a particularly intricate one (the user, 2026-12-25, after trying Sol on high for 04a: fast, but it uses up the Codex limit); Grok (medium effort) reviews, with Nemotron when Grok's usage is out. For 04b, while Codex's usage was out, Haiku (max) implemented; Luna was back for 05 (the user, 2026-12-26); the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-26 from Chrome's storage after F2's closing walkthrough (CeladonCity, 7.25 h, ¥118,243, 114 trainers, all of HM01–HM04 and TM41 received; SHA-256 `6f239e6e…`). Agents test on spare ports such as 5179, never 5173.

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
| 1 | ~~**G1 checkpoint-01: Saffron City**~~ ✅ 2026-12-26 | Saffron City, its Pokécenter, Mart, Pidgey House and Mr. Psychic's House (TM29); the four route connections. Reviewed and closed: note 398 §4–§8. |
| 2a | ~~**G1 checkpoint-02a: Silph Co 1F–5F and the CARD KEY doors**~~ ✅ 2026-12-27 | Five floors (→ 172 maps), 13 trainers, TM36, the items, nine doors. Reviewed and closed: note 398 §9–§13. |
| 2b | **G1 checkpoint-02b: the warp pads** — **next; Claude briefs it** | The pads' own animation, sounds and white fade; Escape Rope and DIG from a pad. Note 398 §1.5. |
| 3 | **G1 checkpoint-03: Silph Co 6F–10F and the elevator** | The rival, LAPRAS, the nurse, 15 trainers. Note 398 §1.3, §1.6, §1.7. |
| 4 | **G1 checkpoint-04: Silph Co 11F and the aftermath** | Jessie & James, Giovanni, the MASTER BALL, the PC, Saffron freed. Note 398 §1.2, §1.6. |
| 5 | **G1 checkpoint-05** | The user's closing walkthrough. |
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

### 2026-12-27 - G1 checkpoint-02a closed (DeepSeek, Claude)

- DeepSeek's review (note 398 §12): PASS, three low findings, all right, all fixed (§13).
- One was a real difference from the cartridge, and Claude's brief had asked for it: closing the trainer card, the Pokédex and other menus that reload the map redrew the doors. `ReloadMapData` sets no map-loaded bit. Fixed on Silph Co 2F–5F and on four older maps with the same mistake: Vermilion Gym, the Game Corner, Hideout B1F and B4F. The wrong lines in notes 318 and 398 are marked, so 6F–11F won't repeat it.
- The other two were missing tests: saving after 2F's failed warp, and TM36 into a full bag that already holds one.
- Nine mutations, all caught.
- Gates: typecheck clean; no-ROM 10,309 pass / 752 skip; ROM 11,061/11,061, 514 files; build 389 modules; diff check clean. Committed. Next: brief checkpoint-02b (the warp pads).

### 2026-12-27 - G1 checkpoint-02a built and checked (Luna, Claude)

- Luna built Silph Co 1F–5F (note 398 §10): 167 → 172 maps, 13 trainers, TM36, the items, 1F's receptionist, and the nine CARD KEY doors with their closing on every arrival, battle and menu reload. `MapBlockRedraw` gained `soundAfter`; the field bag now answers the CARD KEY with OAK's text.
- Claude's check (§11): accepted, no product defect. Three checks in the 13-trainer test could not fail; Claude rewrote it, and tightened the tests for the receptionist, the no-key text, music and palettes. Luna's two uncaught mutations are settled: one is now caught, the other (the battle-loss guard) can't make a difference.
- Twelve mutations, all caught. A short muted browser look: 3F, the pad to 2F, a closed door and its text.
- Backlog: beaten trainers stay on the cached map data; matters only once the soft reset exists.
- Gates: typecheck clean; no-ROM 10,307 pass / 752 skip; ROM 11,059/11,059, 514 files; build 389 modules; diff check clean. Committed. Next: DeepSeek's review (prompt 402).

### 2026-12-27 - G1 checkpoint-02a's review prompt prepared (Claude)

While Luna works on 02a, the user asked for the review prompt in advance; DeepSeek reviews this one, its first review here. Prompt 402 is
written from the brief (note 398 §9), and tells the reviewer to stop if Luna's evidence (§10), Claude's check (§11) or the commit is missing. Docs only;
no suite was run. **Next:** Luna's report, then Claude's check (§11, with a "Gates" line, which prompt 402 points to). Add to prompt 402 anything that check turns up.

### 2026-12-26 - G1 checkpoint-02a briefed (Claude)

- Split checkpoint-02: 02a is Silph Co 1F–5F with the CARD KEY doors, 02b the warp pads. Wrote 02a's brief (note 398 §9) and Luna's prompt (note 401). Docs only.
- Built a throwaway copy of the port with the five maps and a prototype of the doors, to measure what the brief asks for: the frames of opening and closing a door, the redraws on all 31 arrivals of 2F–5F, a won and a lost battle, the trainer card and CONTINUE. The new totals and the 26 existing tests that change come from both suites run there. The copy is deleted; none of its code is in the repo.
- Found for the brief: the door's sound plays after the redraw, which `MapBlockRedraw` can't do yet (new `soundAfter`); the field bag's USE on the CARD KEY says nothing today (OAK's text on the cartridge); TM36 sets its flag before its text, the reverse of TM29; 1F's warp (16,10) never fires.
- Checked every warp, object, sight range and stored door block in the brief against the extracted maps, and which door each person and item needs.

### 2026-12-26 - G1 checkpoint-01 closed (Grok, Claude)

- Grok's review (note 398 §7): PASS, no product defect, three low notes, all missing tests. Claude added them (§8): TM29 into a full bag that already holds one, saving on a door that leads nowhere yet, and TELEPORT and DIG to Saffron. No game code changed.
- Three mutations, all caught, including the one Grok's run missed.
- Gates: typecheck clean; no-ROM 10,283 pass / 747 skip; ROM 11,030/11,030, 511 files; build 387 modules; diff check clean. Committed. Next: brief checkpoint-02 (Silph Co 1F–5F).

### 2026-12-26 - G1 checkpoint-01 built and checked (Luna, Claude)

- Luna built Saffron City, its Pokécenter, Mart, Pidgey House and Mr. Psychic's House with TM29 (note 398 §5): 162 → 167 maps, open to Routes 5–8. One engine change: a text program with a `cry` op now reaches its handler, so Pidgeot cries.
- Claude's check (§6): accepted, no product defect. Four tests proved less than the evidence said (the gate walks, two failed doors, the signs' squares, leaving the buildings); Claude tightened them.
- Eight mutations, all caught. A short muted browser look, TM29 included, and the four city edges drawn by the real renderer: all as expected.
- Gates: typecheck clean; no-ROM 10,279 pass / 747 skip; ROM 11,026/11,026, 511 files; build 387 modules; diff check clean. Committed. Next: Grok's review (prompt 400).

### 2026-12-26 - G1 checkpoint-01 briefed (Claude)

- Wrote the brief for Saffron City and its four buildings (note 398 §4) and Luna's prompt (note 399). Every address in it was checked by script against pret's symbols; every door, sign and person's square comes from a search over the ROM's blocks.
- Found two texts today's code would play wrong. Pidgeot's text would print with no cry, because `handlerAction` only looks for a handler when the program holds an `asm` op. The Pokécenter's bench guy would show an empty box, because his entry is code that picks one of two texts. The brief gives both fixes.
- Ran the four gates' city-side doors in the real port with a temporary test (removed): all four work, and Route 7's (18,9) and Route 8's (1,9) do nothing, as on the cartridge.
- Logged in `notes/57`: Vermilion's Pidgey and Machop start their text three frames late (measured, 24 against 21).
- Corrected note 398 §3: the Pidgey's cry is `text_asm`, not a text command. Docs only: no code changed, and the full suites were not run.

### 2026-12-26 - G1 planned (Claude)

- Wrote the G1 plan (note 398) and DECISIONS #222: seventeen maps, 162 → 179; four checkpoints and the user's walkthrough. New systems: the CARD KEY doors and the warp pads. The elevator, block redraws, gate guards, Jessie & James and gift patterns already exist.
- Searched every Silph Co floor from the ROM's block files: the CARD KEY is reachable with all twenty doors locked, the story needs only two of them (3F's (8,4) and 11F's (3,6)), and no other square triggers the key.
- Corrected this file: Saffron's Escape Rope row is not missing; FLY's table already serves it. Read-only check: the user's backup save is ready for G1 (Mr. Fuji rescued, the guards have their drink).
- Docs only: no code changed and no tests run. Next: brief checkpoint-01.

### 2026-12-26 - F2 walkthrough passed; F2 complete (user, Claude)

- The user's walkthrough passed every browser check: the Safari Zone, HM02, HM03 and HM04, the boulder, surfing, FLY and SOFTBOILED. Its one finding, the surfing sprite at battle start, was fixed the same day (note 381 §41.2). F2 is complete (§42, DECISIONS #221), and with it Phase F: 26 of 36 milestones, 162 runtime-wired maps.
- Updated all the context files. F2's queue rows and the session entries of 2026-12-25 moved to HISTORY. No code changed since `15c0655`, whose gates were green. Next: plan G1 (Saffron City + Silph Co).

### 2026-12-26 - F2 checkpoint-06: surfing sprite kept into battle (Claude)

- The user's walkthrough: the Safari Zone passed. Found: starting a battle while surfing drew Red on the water. Fixed (note 381 §41.2): transitions and fades now use the sheet the player is showing.
- Two new test cases (Seel and surfing Pikachu, battle and warp); both fail with the old line.
- Gates: typecheck clean; no-ROM 10,259 pass / 742 skip; ROM 11,001/11,001, 508 files; build 386 modules; diff check clean. Committed. Next: the rest of the walkthrough (§41.1).

### 2026-12-26 - F2 checkpoint-05 closed (Claude)

- Grok's review (note 381 §40): PASS, no product defect, three low notes. Claude fixed all three (§41): two unread frames after Left, Right, Start or Select on the FLY map, two claims no test proved, and one wrong map name in a test.
- Grok's two uncaught mutations are now caught, and so is the frame fix. The Fly House test now talks to the girl and the Fearow with A.
- Gates: typecheck clean; no-ROM 10,257 pass / 742 skip; ROM 10,999/10,999, 508 files; build 386 modules; diff check clean. Committed. Next: the user's walkthrough of F2 (§41.1).

### 2026-12-26 - F2 checkpoint-05 checked (Claude)

- Luna (max) implemented prompt 396 (note 381 §38): the Fly House and HM02, the town flags with the old-save migration, FLY's map, and the flight. Claude accepted it after seven direct fixes (§39).
- The fixes are in the party menu and the FLY map: the refusal showed TELEPORT's text, the label was "TO", the map stayed white 24 frames too long, the name went blank after Up and Down, held keys were lost while it loads, the cursor stayed hollow after B, and the grass flickered at take-off. Some tests expected the wrong behaviour. Five mutations caught.
- Checked separately: the flight against the ROM's coordinates, and the user's backup save (all eight towns, Pallet to Fuchsia). Looked at the whole flow in a muted browser.
- Gates: typecheck clean; no-ROM 10,252 pass / 742 skip; ROM 10,994/10,994, 508 files; build 386 modules; diff check clean. Committed. Next: the user hands prompt 397 to Grok.

### 2026-12-26 - F2 checkpoint-05 briefed (Claude)

- The user named Luna to implement it. Wrote note 381 §37 from the ASM and prompt 396 (max effort): the Fly House and HM02, the town-visited flags with the old-save proofs, the FLY town map, and the bird's take-off and landing frame by frame.
- Corrected the plan: `SFX_FLY` and the town map's up arrow were never extracted; nothing blinks on the FLY map; its list starts at Pallet; B reopens the whole party menu. FLY's `BIT_NO_BATTLES` site is `ChooseFlyDestination`; the backlog had TELEPORT's line.
- Checked read-only: the user's backup save proves all eight towns from Pallet to Fuchsia. The flight's coordinates and the 13 fly squares match the ROM's bytes.
- No code changed and no tests run. Next: the user hands prompt 396 to Luna.

_Older session entries are in `HISTORY.md` → *Recent session archive*._

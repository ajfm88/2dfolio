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

> **⚠ Next: Claude briefs H1 checkpoint-02**, the five Seafoam floors and the holes (→ 191 maps), from note 414 §1.4, §1.5 and §3, and writes Luna's prompt. Checkpoint-01 (Routes 19–20 and the Summer Beach House, 186 maps) is closed: Grok's PASS with no findings (note 414 §7-§8). H1 is planned in `notes/414-h1-plan.md` (DECISIONS #226): three checkpoints and the walkthrough; its §3 lists the sources and traps for each brief. **G2 is complete, and with it Phase G** (note 409 §14, DECISIONS #225). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. **Luna (max) implements and Grok (medium) reviews; DeepSeek is the backup reviewer, then Nemotron** (the user, 2026-12-27; G2 ran the same way, and the user kept it for H1 on 2026-12-28). DeepSeek reviewed 02a well, but its session on 02b stopped halfway when OpenCode's context summary failed, so the user decided against giving it a checkpoint to build. Next free note number: 417. Next decision number: 227.

**Last updated:** 2026-12-28 (local) · **Phase:** **H1 checkpoint-01 closed** (note 414 §8); it is the first of H1's three, and H1 is the first milestone of Phase H (the sea and Cinnabar). 28 of 36 milestones done. 186 runtime-wired maps, 186 extracted. The tree is clean and committed; no work is half done.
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

**Phase G (Saffron) is complete.** Phases R, V, A, B, C, D, E, F and G are done: 28 of 36 milestones (`PROJECT.md` → *State*). Phase H is next: H1 (Routes 19–20, the Summer Beach House and the Seafoam Islands; note 414) has checkpoint-01 closed and 02 next, then H2 (Cinnabar).
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).


## 📍 Where things stand — updated 2026-12-28 (G2 complete)

### Setup — done

| Item | State |
| --- | --- |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (502 JSON) + `game/static/` (563 PNG, 9 tilemaps, 502 JSON), 1,576 generated files total as of 2026-12-28; the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-28** with `./pull-refs.sh`: `pokeyellow` master `30b5c7d3` (was `b452f2ab`, +1: RGBDS 1.0.5 in the build docs and CI only; no ASM or data changed, so notes and `file:line` citations against `b452f2ab` still hold), `gen1recomp` dev `33878e12` (was `4d38056b`, +2: Gen 3 field and battle-transition work), `oldamber` main `a031863` (unchanged), `engine` main `cb47a560` (was `1945d7b2`, +6: fuzz and benchmark tooling, and two Gen 1 calc fixes that apply only to non-default build options), `dmg` main `5e3b785a` (unchanged). The 2026-12-19 refresh's detail is in git history. No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | JSON → `data/`, then `static/` (PNGs, tilemaps, the JSON mirror); counts in the row above. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **H1 checkpoint-01 closed (2026-12-28).** ROM 11,227/11,227, 526 files; no-ROM 10,461 pass / 766 skip, 498 files passed and 28 skipped. The two suites can run at the same time (about two minutes together). Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **186 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1), the whole Safari Zone, the Warden's House and Route 16's Fly House (F2), Saffron City with its Pokécenter, Mart and two houses (G1 01), Silph Co 1F–5F with the CARD KEY doors (G1 02a), Silph Co 6F–10F and the elevator (G1 03), Silph Co 11F (G1 04), Copycat's House and the Fighting Dojo (G2 01), Sabrina's Gym (G2 02), Routes 19–20 and the Summer Beach House (H1 01). Unextracted doors fail safely |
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

28 of 36 milestones are done: R1, V1–V5, A1–A6, B1–B2, C1–C3, D1–D5, E1–E2, F1–F2, G1–G2 (`PROJECT.md` → *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**Nothing is half done. G2 (Copycat's House, the Fighting Dojo, Sabrina's Gym) is complete** (note 409 §14, DECISIONS #225); its rows are in `HISTORY.md`. H1 is planned (note 414, DECISIONS #226); checkpoint-01 is closed (§4-§8); checkpoint-02 is not briefed yet. Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE. No script gives one as an item, so it can't be reached in play.

Roles, as G2 ended and kept for H1 (DECISIONS #226, as #224): Claude plans, briefs, checks and commits; Luna (max effort) implements most checkpoints, with Terra (medium or high) or Sol (medium) for a particularly intricate one (the user, 2026-12-25, after trying Sol on high for 04a: fast, but it uses up the Codex limit); Grok (medium effort) reviews, with Nemotron when Grok's usage is out. For 04b, while Codex's usage was out, Haiku (max) implemented; Luna was back for 05 (the user, 2026-12-26); DeepSeek (max) reviewed 02a and Grok 02b; for G1's 03 and 04 and all of G2, Luna implemented and Grok reviewed, with DeepSeek as backup (the user, 2026-12-27); the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-28 from Chrome's storage after G2's closing walkthrough (Saffron City (32,4), 8.37 h, ¥147,342, 137 trainers, six badges, TM31 and TM46; SHA-256 `fc1d59f5…`). In this save the Fighting Dojo is still unplayed: no Blackbelt or Karate Master beaten, no gift. Agents test on spare ports such as 5179, never 5173.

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
| 1 | **H1 checkpoint-01: the sea routes and the Summer Beach House** — **closed 2026-12-28** | Fuchsia's south edge, Routes 19–20 with twenty trainers, the house's plain texts (183 → 186 maps). Note 414 §4-§8. |
| 2 | **H1 checkpoint-02: the holes** — **next: Claude briefs it** | The five Seafoam floors (→ 191): boulders through holes, falling after them, Route 20's reset, three hidden items, `hJoyHeld` after a battle. May split 02a/02b. |
| 3 | **H1 checkpoint-03: the current and ARTICUNO** | The current on B3F and B4F, `BIT_FORCED_WARP`, a Pokémon that stands on the map. The intricate one: Terra or Sol is the user's option. |
| 4 | **H1 checkpoint-04: the user's closing walkthrough** | The routes, the house, the boulders, the crossing, ARTICUNO. |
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

### 2026-12-28 - H1 checkpoint-01 closed (Grok, Claude)

- Grok reviewed 01: PASS, no findings, eight mutations caught (note 414 §7). It confirms that the seam's rows 36–39 are blocked, and it ran DIG on the three maps: refused on each.
- No code changed, so no gates were rerun; Grok's match Claude's (ROM 11,227/11,227; no-ROM 10,461 pass / 766 skip).
- The user stopped here for the day. Nothing is half done.
- Next: Claude briefs checkpoint-02, the Seafoam floors and the holes.

### 2026-12-28 - H1 checkpoint-01 built and checked (Luna, Claude)

- Luna built Routes 19–20 and the Summer Beach House (186 maps): Fuchsia's south edge, the seam, twenty trainers, the house's six plain texts (note 414 §5). The generated files are identical to Claude's prototype's. They marked it PARTIAL over a mutation nothing can catch: Route 20's connection filter does nothing until H2 extracts Cinnabar, and H2 has to remove it.
- Luna reported two more differences from the brief; neither is one (§6). The seam's rows 36–39 are blocked: the test had stood the player on rock. The two blind spots are where the brief says.
- Claude changed no game code, only comments. Tests tightened: the seam from squares a player can stand on, the songs really asked for, CONTINUE through the main menu, both ends of every sight.
- 25 mutations, 24 caught; the other is the filter. Nobody has looked at it in a browser.
- Gates: typecheck clean; ROM 11,227/11,227; no-ROM 10,461 pass / 766 skip; build 396 modules.
- Next: Grok's review (note 416), then 02's brief.

### 2026-12-28 - H1 checkpoint-01 briefed (Claude)

- Wrote the brief for Routes 19–20 and the Summer Beach House (note 414 §4) and Luna's prompt (note 415). Docs only; no game code changed in the repo, and no suite was run on it.
- Built a prototype in a throwaway copy and measured it through the real `main.ts`: all twenty trainers won, three battles lost, both edges, the seam, the doors, SURF, the rods, a water battle on each route, CONTINUE, and every text in the house. Both suites pass there with the new counts (ROM 11,211; no-ROM 10,445 / 766 skipped).
- No engine file needs a change. Two of Route 19's trainers don't see the player at their full distance; that is the cartridge's own quirk.
- Backlog: "Counter talk is looser than the ROM" was already fixed in D3 checkpoint-03; note 57 now says so.
- Next: Luna builds 01.

### 2026-12-28 - H1 planned (Claude)

- Wrote H1's plan (note 414, DECISIONS #226): eight maps (183 → 191) in three build checkpoints, 01 Routes 19–20 and the Summer Beach House, 02 the five Seafoam floors with the holes and the fall, 03 the current and ARTICUNO, then the user's walkthrough. Docs only; no game code changed and no suite was run.
- The user settled the open points: the Summer Beach House is in H1 and its surfing minigame in J2; F-1 (maps drawn 4 px too high) is in J2; roles stay as in G2.
- Read the eight maps in pret and searched the ROM's block files for every walk, push and ride. Route 20 is two seas joined only through the cave; ARTICUNO needs only B3F's own two boulders; no arrangement of boulders shuts the player in. A second script replayed the routes written in §3.
- The user's save is ready (SURF, STRENGTH and their badges, 98 MASTER BALLs). Its party is full, so ARTICUNO would go to Box 1.
- Next: the user's go-ahead, then checkpoint-01's brief.

### 2026-12-28 - G2 walkthrough passed; G2 and Phase G complete (user, Claude)

- The user's walkthrough passed every browser check, with no findings: Copycat's House and TM31, the Dojo and its gift, Sabrina's Gym, the MARSHBADGE and TM46. G2 is complete (note 409 §14, DECISIONS #225), and with it Phase G: 28 of 36 milestones, 183 runtime-wired maps.
- Skimmed H1 for the next agent (§14.1): seven maps, plus a house with the surfing minigame that `PLAN.md` doesn't mention. The boulder holes, falling and the current are new; pushing, forced surfing and one refusal text are already in.
- G2's queue rows and G1's session entries moved to `HISTORY.md`.
- Docs only: no code changed and no suite was run. The last gates are checkpoint-02's (§11), and Grok's match them.
- Next: plan H1.

### 2026-12-28 - G2 checkpoint-02 closed; walkthrough ready (Grok, Claude)

- Grok reviewed 02: PASS, no findings, eight mutations caught (note 409 §12). It read the ASM before the brief, because Luna's code had turned out the same as Claude's prototype.
- A copy of the user's save went through all four maps with their own party, battles fought for real: Copycat with and without a doll, the Dojo and its gift, all seven Gym trainers, Sabrina, and CONTINUE along the way. Everything worked (§13).
- No code changed, so no gates were rerun; Grok's match Claude's.
- Next: the user's walkthrough (§13.1).

### 2026-12-28 - G2 checkpoint-02 built and checked (Luna, Claude)

- Luna built Sabrina's Gym (183 maps): 30 pads, seven trainers, Sabrina, the MARSHBADGE, TM46, and the one new sound (note 409 §10). They marked it PARTIAL over one number: the badge sound starts 1 frame after the last letter in the brief and 2 in the test.
- Neither is fixed: the wait is the text speed (1, 3 or 5 frames), or 1 with A or B held. The game was right (§11).
- Claude checked the code and changed nothing in how it behaves. It is the same as the prototype's, so Grok's prompt asks for a reading of the ASM before the brief.
- Tests tightened: "all seven beaten" could pass on an old mark; the walk now also leaves Sabrina's room; the doors, pads and trainers check what the brief asked for.
- 25 mutations, 24 caught; the other can't show in the game. Nine pictures drawn with the real renderer look right; nobody has played it in a browser.
- Gates: typecheck clean; ROM 11,208/11,208; no-ROM 10,445 pass / 763 skip; build 395 modules.
- Next: Grok's review (note 413), then the walkthrough.

### 2026-12-28 - G2 checkpoint-01 closed, checkpoint-02 briefed (Grok, Claude)

- Grok reviewed 01: PASS, no findings, eight mutations caught (note 409 §7). Its two thin spots are now tested in the real game: "Stay and train" with the flags a player really has, and the Karate Master talked to from (6,3) and (5,2). One of the Dojo's tests depended on the computer's speed; fixed. No game code changed (§8).
- Wrote the brief for Sabrina's Gym (§9) and Luna's prompt (note 412). A prototype in a throwaway copy measured the doors, all 30 pads, a way to Sabrina that nobody sees, the seven trainers, her battle won, lost and with a full bag, the badge sound, the Escape Rope and CONTINUE. Both suites pass there with the new counts (§9.6).
- The Gym needs one new sound: without it, beating Sabrina would crash the game. On the cartridge it is a bug (a short noise instead of the key-item jingle), and we keep it.
- Gates: typecheck clean; ROM 11,189/11,189; no-ROM 10,427 pass / 762 skip.
- Next: Luna builds 02.

### 2026-12-28 - G2 checkpoint-01 built and checked (Luna, Claude)

- Luna built Copycat's House and the Fighting Dojo (182 maps) and both `main.ts` fixes, and stopped at PARTIAL: Blackbelt 1 seemed to block the way to the Master (note 409 §5). He only closes one row, as on the cartridge; column 4 stays open.
- Claude checked and finished it (§6). One small fault fixed: CHANSEY's cry came 3 frames late. Every other scene matches the prototype frame for frame. The whole walk is one test now, from Saffron past all five fights to HITMONLEE and back out; the NUGGET and the PC are tested with real presses.
- 24 mutations, all caught. Ten pictures drawn with the real renderer look right; nobody has played it in a browser.
- Gates: typecheck clean; ROM 11,187/11,187; no-ROM 10,425 pass / 762 skip; build 394 modules.
- Next: Grok's review (note 411), then 02's brief.

### 2026-12-28 - G2 checkpoint-01 briefed (Claude)

- Wrote the brief for Copycat's House and the Fighting Dojo (note 409 §4) and Luna's prompt (note 410). Docs only; no game code changed in the repo.
- Built a prototype in a throwaway copy to measure every scene and to find which tests change. The whole ROM suite passes there with the new counts (§4.6).
- Two faults in `main.ts` for Luna to fix with it: the script starter lacks the trainer-beaten hook, so winning against the Karate Master from (5,4) would crash; and people are drawn for 10 frames after a field Pokédex page, when the cartridge shows an empty map (Fuchsia's signs do this today).
- For J2: at Fuchsia's signs the cartridge keeps everyone hidden until the box has closed as well.
- Next: Luna builds 01.

### 2026-12-28 - G2 planned (Claude)

- Wrote G2's plan (note 409, DECISIONS #224): four maps (179 → 183) in two build checkpoints, 01 Copycat's House and the Fighting Dojo, 02 Sabrina's Gym, then the user's walkthrough. Docs only; no game code changed and no suite was run.
- Read every script, object list and text of the four maps, and searched the ROM's block files: Sabrina is four pads from the door with no fight forced on the way; both Dojo balls lie behind the Karate Master's square.
- Found for 02: the port would throw when Sabrina is beaten, because her badge text asks for a sound that Audio 2 has under another meaning (only the noise half of the ball poof). It needs one new extracted sound.
- The user's save is ready (Rockets gone, both balls there). It has no POKé DOLL and a full party, so the Dojo's gift would go to the box.
- Next: the user's go-ahead, then checkpoint-01's brief.

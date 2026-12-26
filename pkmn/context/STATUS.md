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

> **⚠ Next: Claude briefs F2 checkpoint-02, the rest of the Safari Zone** (note 381 §2: East, North, West, the rest houses, the Secret House and HM03). **checkpoint-01 (the Safari game) is complete and committed** (note 381 §14). **F2 is planned** (note 381, DECISIONS #219); old saves get town-visited flags from their story state (DECISIONS #220, for 05). **F1 is complete** (note 368 §34, DECISIONS #218). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Field SOFTBOILED waits for F2 (the user, DECISIONS #207).
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. Next free note number: 387. Next decision number: 221.

**Last updated:** 2026-12-24 (local) · **Phase:** **F2 (the Safari Zone + HMs) planned** (note 381, DECISIONS #219); checkpoint-01 is next to brief. F1 is complete (note 368, DECISIONS #218; 25 of 36 milestones done). 150 runtime-wired maps, 150 extracted.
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

**Phase F (Fuchsia + Safari Zone) is under way.** Phases R, V, A, B, C, D and E are complete, and F1 (Routes to Fuchsia + Koga) with them (25 of 36 milestones; `PROJECT.md` → *State*). F2 (the Safari Zone + HMs) is planned (note 381, DECISIONS #219).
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
| Tests | **F1 closed (2026-12-24).** ROM 10,770/10,770, 500 files; no-ROM 10,044 pass / 726 skip, 473 files passed and 27 skipped. Typecheck and build clean. |

### What the game has today (compacted 2026-12-22)

The detailed per-area table (as of C2, 2026-12-10) moved verbatim to `HISTORY.md` → *Archived STATUS section: What the game has today (moved 2026-12-22)*. Milestone detail is in `PROJECT.md` → *State*; engine facts are in `context/ARCHITECTURE.md` and the subsystem `ARCHITECTURE.md` files.

| Area | State |
| --- | --- |
| Runtime | ✅ No ROM (R1b): `static/` only, plain `fetch()`/`<img>`. Vite `publicDir: 'static'`, `appType: 'mpa'`. Runs unfocused (worker ticker, #27). Game Boy rate 59.7275 Hz (#33); `-`/`+` change sim FPS, not the music |
| Maps | **150 runtime-wired**, Pallet → Pewter → Mt. Moon → Cerulean → Vermilion and the S.S. Anne → Rock Tunnel → Lavender and the Tower → Celadon and the Rocket Hideout → Routes 12 and 16, Route 5's Daycare (E2), Routes 11, 13–15, 17 and 18 to Fuchsia, both paths, and Koga's Gym (F1). Unextracted doors fail safely |
| Overworld | ✅ The ASM's 2-frame pass (A6), NPC movement and collisions, Pikachu's follow buffer and scripted moves, trainer sight, ledges, warps with the fade to black, CUT/FLASH/DIG/TELEPORT, the bicycle, spinners, tile animation. Cut trees regrow after every battle (Gen 1) |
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

**F2 (the Safari Zone + HMs) is planned** (note 381, DECISIONS #219; Claude, 2026-12-24): 01 the Safari game (gate and Center), 02 the rest of the Safari Zone and HM03, 03 the Warden and STRENGTH, 04 SURF and SOFTBOILED, 05 FLY and the Route 16 Fly House, 06 the user's walkthrough. Twelve maps, 150 → 162. The user's answer to §1.7 call 1 is DECISIONS #220: saves made before F2 get their town-visited flags from their story state (05). **F1 is complete** (note 368 §34, DECISIONS #218). Earlier milestones' detail is in their plan notes and in `HISTORY.md` (*Archived STATUS In-progress paragraphs*, *Archived STATUS queue rows*).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- Safari Ball's field USE (F2).

Roles (DECISIONS #219, as #217): Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort) reviews, with Nemotron when Grok's usage is out; the user relays and does the closing walkthrough. The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-24 from Chrome's storage after F1's closing walkthrough (FuchsiaCity, 6.74 h, ¥118,743, 114 trainers; SHA-256 `3ac99000…`). Agents test on spare ports such as 5179, never 5173.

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
| 1 | **F2 checkpoint-02: the rest of the Safari Zone** (to brief) | Note 381 §2: East, North, West, the four rest houses, the Secret House, the items, the GOLD TEETH, HM03. |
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

### 2026-12-24 - F2 checkpoint-01 review checked (Claude)

- Grok's review (note 381 §9) failed checkpoint-01 on three findings. Claude confirmed all three against the ASM (§10):
  - `CheckWarpsNoCollision` re-reads `Joypad` under `wJoyIgnore`, so the entry warps on the third press's collision (with a bump), not the second step. Claude's §6.1 mechanism was wrong; the 500 count was right. Luna's gate-only `safariGateSimulation` hid it.
  - The leaving-early NO leaves the gate script at 6 until the next visit; after a CONTINUE, the question isn't asked (a cartridge quirk to keep).
  - `SafariZoneLowCostText1` prints into the open box.
- Lows to fix: TELEPORT has no Safari reset; a unit test for the 29 cap; `wJoyIgnore` order at (3,2).
- Deferred to each town's checkpoint: the Escape Rope rows for Cinnabar, Indigo Plateau and Saffron.
- Prompt 385 for Luna, with a rule against map-name special cases in engine code. Next: Luna, then Grok re-reviews.

### 2026-12-24 - F2 checkpoint-01 fix round checked (Claude)

- Luna's four fixes accepted (note 381 §7–§8). Her BLOCKED was the known 1 ms render-timing flake, which passed in Claude's full run.
- Her pushPlayer audit found the S.S. Anne Dock departure also crosses a warp, which corrects §6.1; its existing test still passes.
- Claude replaced her `SafariZoneGate` map-name check on the collision warp with the cartridge's general rule: `ExtraWarpCheck` function 1 or 2 by tileset, through `usesFunction1WarpCheck()`. Inverting the choice fails the leaving-early NO test.
- Gates: typecheck clean; no-ROM 10,079 pass / 728 skip; ROM 10,807/10,807, 501 files; build 375 modules; diff check clean.
- Next: Grok reviews from prompt 384.

### 2026-12-24 - F2 checkpoint-01 checked before review (Claude)

- Luna's checkpoint-01 PASS (note 381 §5) reproduced: typecheck clean, ROM 10,805/10,805 in 501 files, no-ROM 10,077 pass / 728 skip. Her work is uncommitted.
- Note 381 §6 lists four ASM departures, sent back with prompt 383 before Grok's review:
  - `WarpFound2` sets `BIT_STANDING_ON_DOOR` on every warp, and `PlayerStepOutFromDoor` cancels the leftover simulated presses on a square that isn't a door, so the third entry press never runs and arrival is 500 (the port arrives at 499);
  - the one-press "Good Luck!" step collides with the edge and warps through `CheckWarpsCollision` with no counted step;
  - the fourth ¥0 attempt prints Text8 before the free-ball text;
  - `SafariZoneGameOver` doesn't turn the player before the warp.
- The brief was wrong on the "Good Luck!" count, and right on 500 but for the wrong reason.

### 2026-12-24 - F2 checkpoint-01 briefed (Claude)

- Wrote note 381 §4 from the ASM and prompt 382 for Luna: SafariZoneGate (`$9C`) and SafariZoneCenter (`$DC`), 150 → 152. Corrections to the plan: the START box shows on `$D9`–`$E1` (not the gate) and Safari battles happen on `$D9`–`$DC`, which `battle_init.ts:66` already tests; `SafariZoneCheckSteps` runs on simulated steps too (likely how 502 becomes the "/500" on arrival; Luna proves it); the gate trigger's index is 1-based (the step right is at (3,2)); the blackout zeroes event byte `$49` (both Safari events); the Escape Rope and DIG end the game; the Escape Rope table lacks Fuchsia's row (19,28); the PA plays through D3's `playMusicSfx`. `wNextSafariZoneGateScript` isn't saved. Next: the user relays prompt 382 to Luna.

### 2026-12-24 - F2 planned (Claude)

- Read the ASM for the Safari Zone, the three HM houses, STRENGTH, SURF, FLY and SOFTBOILED, and checked the port: the Safari battle is already ported but never selected (`battle_bridge.ts:169`); water encounters, the surfing music and the seel, bird and boulder sprites exist; the Safari game, boulder pushing, water movement, the FLY map and animations, field SOFTBOILED and the town-visited flags don't. Wrote note 381 (DECISIONS #219): twelve maps, 150 → 162; five checkpoints and the walkthrough. Yellow's low-cost Safari admission (under ¥500, and the ¥0 refusal count kept in `wSafariSteps`) is in 01. The user chose the recommendation on town-visited flags for old saves (DECISIONS #220): they come from the save's story state, once, in 05. Next: brief checkpoint-01.

### 2026-12-24 - F1 walkthrough passed; F1 complete (user, Claude)

- The user's walkthrough passed: both paths to Fuchsia, the GOOD ROD, Koga and the Soul Badge, the gate binoculars and the city. The five findings were fixed the same day (note 368 §29–§33). F1 is complete (§34, DECISIONS #218): 25 of 36 milestones. F1's queue rows and the session entries from 2026-12-23 back moved to HISTORY. Next: plan F2 (the Safari Zone + HMs).

### 2026-12-24 - F1: text boxes no longer empty after the ARTICUNO binoculars (Claude)

- After Route 15's left binoculars, the Fuchsia Gambler's box opened empty and locked the game. The binocular routine clears `hAutoBGTransferEnabled` (ported faithfully), and `DisplayTextIDInit` turns it back on for the next text (`display_text_id_init.asm:75-76`); the port's `TextBox.opening` never did. Fixed there (note 368 §33). The Route 15 live test now continues to the right binoculars and checks the transfer flag and the box's dark text pixels; each check alone fails without the fix. Gates: typecheck; no-ROM 10,044 pass / 726 skip; ROM 10,770/10,770; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - F1: ARTICUNO's binocular picture unscrambled mid-walkthrough (Claude)

- Route 15 Gate 2F's left binoculars showed ARTICUNO scrambled: the pop-up hardcoded `dimensions: 0x66`, but the sprite is 7×7 tiles, so the renderer strode the sheet wrong. Fixed to `0x77` (note 368 §32). New `story/mon_sprite_popup_pictures.test.ts` checks all five pop-ups against their PNGs; the Route 15 pixel test, which had copied `0x66`, now uses the live command's picture. Gates: typecheck; no-ROM 10,044 pass / 726 skip; ROM 10,770/10,770; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - F1: the upstairs binoculars' text box fixed mid-walkthrough (Claude)

- The user pressed A at Route 12 Gate 2F's binoculars: the player locked and nothing showed. E1's shared `GateUpstairsScript_PrintIfFacingUp` printed with `box: 'keep'`, but the routine calls `PrintText`, which opens its own `MESSAGE_BOX` even where `DisableAutoTextBoxDrawing` skips the first border; on those maps no box existed, so nothing was drawn. All ten upstairs binoculars were affected (not Route 15's hidden left one). Fixed (note 368 §31): `box: 'new'`. Three test files had asserted the text was borderless from the buffer alone; they now require the border, and the Route 16 test checks the box's pixels. Mutation (`'keep'`) fails four tests. Gates: typecheck; no-ROM 10,044 pass / 726 skip; ROM 10,770/10,770; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - Debug panel: five story reset buttons removed (Claude)

- At the user's request, removed Reset Cerulean rival/Rocket, Reset Misty, Reset Nugget Bridge, Reset Route 25 and Reset Bill's event from `debug.ts`, with `main.ts`'s three reset callbacks and the two debug-only helpers (`resetCeruleanEncounter`, `resetBillsEventForDebug`) and their two tests. The user also asked for a switch to stop Safari Zone step counting, then dropped it: the Safari Zone's field side is F2's and isn't ported yet. Gates: typecheck; no-ROM 10,044 pass / 726 skip, 472 files passed, 27 skipped; ROM 10,770/10,770, 499 files; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - F1: the fishing pose's colours fixed mid-walkthrough (Claude)

- The user saw Red's lower half turn green while fishing in Fuchsia. `loadFishingVisualAssets` coloured the fishing tiles once at startup, while Red's sheets are re-coloured on every map load, so the pasted lower half kept the startup palette. Fixed (note 368 §30): `Player.loadSprite` loads the fishing tiles with Red's sheets, in the same palette. New `overworld/fishing_visual.test.ts` checks every pasted pixel against each map's palette across three warps; the load-once guard back fails it. Gates: typecheck; no-ROM 10,041 pass / 726 skip, 472 files passed, 27 skipped; ROM 10,767/10,767, 499 files; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - F1: Cycling Road bike speed fixed mid-walkthrough (Claude)

- The user found Route 17's bikers walking past them and off the map, and the bike stopping on nothing. Their save held `playerX` 258, two pixels off the grid. Cause: `DoBikeSpeedup` read the live keyboard every pass, where the cartridge reads `hJoyHeld`, written only between steps (`home/overworld.asm:45-53`). Changing LEFT/RIGHT/UP mid-step on Route 17 changed the step's speed partway and left the player off the grid; trainer walk-up counts then wrap (0x22 → 33 steps). Fixed (note 368 §29): `input.ts` latches `hJoyHeld` at each read (`joyHeldAtRead`); `player.ts` uses it; `loadSavedGame` rounds the saved position to whole squares, which repairs the user's save (replayed: biker 5 walks up one step). Five main-loop tests in `main_route17.test.ts`; both mutations caught. Gates: typecheck; no-ROM 10,040 pass / 726 skip; ROM 10,766/10,766; build. Next: the user resumes the F1 walkthrough.

### 2026-12-24 - F1 checkpoint-05 closed (Claude)

- Grok passed checkpoint-05 with no findings (note 368 §27): the map, the 36 invisible walls, 128 reachable squares, the 43-step path, the six trainers, Koga's win/loss/full-bag/re-talk, the Soul Badge's Speed boost under the DEFENSE text, and §26.1's live guide/statue test. Six mutations caught; restore hash matched. Gates (Grok, same tree as Claude's §26.1 run): typecheck; no-ROM 10,035 pass / 726 skip, 471 files passed, 27 skipped; ROM 10,761/10,761, 498 files; build. 150 maps. Closed in §28; baselines updated in CLAUDE.md, PROJECT and CONVENTIONS. Next: checkpoint-06, the user's closing walkthrough of F1.

### 2026-12-24 - F1 checkpoint-05 implemented, review prompt written (Luna, Claude)

- Luna implemented Koga's Gym (note 368 §26): FuchsiaGym (150 maps), 36 blocked floor-looking cells, 128 reachable squares, a 43-step path to Koga, the six trainers, Koga's win/loss/full-bag/re-talk paths, the Soul Badge (Speed, trainer card, obedience cap, SURF seam), Pikachu's GYMLEADER event; ten mutations caught. She reported BLOCKED: her live guide/statue probe never printed, and she removed it. Claude found the cause: it tapped A on even frames only, which the 2-frame overworld pass never reads (the same probe failed at Koga too). Claude added the live test with a held A, both branches, statue bindings checked; two mutations caught (§26.1). Gates (Claude): typecheck; no-ROM 10,035 pass / 726 skip, 471 files passed, 27 skipped; ROM 10,761/10,761, 498 files; build 374 modules. Wrote Grok's prompt 380. Uncommitted until the close. Next: the user hands prompt 380 to Grok.

### 2026-12-24 - F1 checkpoint-05 briefed (Claude)

- Wrote note 368 §25 from the ASM: FuchsiaGym `$9D` (149 → 150 maps), four jugglers and two tamers with their sight ranges and AI, the gym guide, Koga (VENONAT ×3, VENOMOTH; `wGymLeaderNo` 5), the post-battle win/loss/full-bag paths and the TM06 re-talk on Erika's pattern, the invisible walls to report. Two corrections to §1.5: the Soul Badge boosts Speed (`core.asm:6639-6661`, bits 0/2/4/6) while Koga's text says DEFENSE, a Gen 1 quirk kept; and the Gym has two statues (3,15)/(6,15). SURF's field use stays on its seam. Prompt 379 for Luna. No code changed. Next: the user hands prompt 379 to Luna.

### 2026-12-24 - F1 checkpoint-04b closed (Claude)

- Grok passed checkpoint-04b (note 368 §23). He found that Luna's out-of-brief multi-hit fix closed a live crash: with no bindings, any multi-hit move that didn't KO threw `missing text binding`. One low, fixed by Claude (§24): a missing or rejected save cleared the bit at the main menu, where the cartridge skips `TryLoadSaveFile` and leaves the byte alone; `restoreSavedSettings` now assigns it only from a version-2 record, and the no-save test expects that (the old line fails it). Gates (Claude, after the fix): typecheck; no-ROM 10,012 pass / 724 skip, 468 files passed, 27 skipped; ROM 10,736/10,736, 495 files; build. 149 maps. Next: brief checkpoint-05 (Koga's Gym).

### 2026-12-24 - F1 checkpoint-04b implemented; review prompt (Claude)

- Luna implemented checkpoint-04b (note 368 §22): 149 maps, Route 18 and both gate floors, one parameterized gate script shared with Route 16, SPIKE, Route 18's forced squares, the main menu assigning the bit from a valid save, Pikachu back at spawn state 4 after a gate's dismount, Fuchsia's west edge (no reachable water; fishing waits for Route 19). Outside the brief she fixed `MultiHitText`/`HitXTimesText` getting no hit count (`battle_execute.ts:192`); Grok is asked to check it. Gates (Luna): typecheck; no-ROM 10,012 pass / 724 skip, 468 files passed, 27 skipped; ROM 10,736/10,736, 495 files; build. Claude: typecheck and six touched test files, 320/320. Wrote Grok's prompt 378. Uncommitted until the close. Next: the user hands prompt 378 to Grok.

### 2026-12-24 - F1 checkpoint-04b: Luna blocked; ruled (Claude)

- Luna stopped on §21.6a's stop condition before any code: `wStatusFlags6` bits 0 (game timer) and 1 (debug) can be saved set. My wording was loose. Ruled in note 368 §21.13: model bit 5 only; bit 0 carried into NEW GAME (play time and the VBlank `Random` carry during Oak's speech) is below what a player notices and goes to J2 (`notes/57`); bit 1 is cleared by `StartNewGame`. Her tree is back to its prior state. Next: the user tells Luna to resume prompt 377 with §21.13.

### 2026-12-24 - F1 checkpoint-04b briefed (Claude)

- Wrote note 368 §21 from the ASM: Route 18 and both gate floors (146 → 149 maps), the three bird keepers, two signs, no hidden items, the EAST_WEST sprite split at x 34; Route 18 Gate 1F's clear and guard stops (4,3)–(4,6), to share E1's Route 16 gate script; the cook's SPIKE (index 5; §1.1 had a youngster) and both binoculars; Route 18's forced squares; Route 17 south and Fuchsia west opened, with the water check re-run from the west. Carry-ins: the main menu assigns the bit from a valid save as `TryLoadSaveFile` does (`PrepareOakSpeech` keeps `wStatusFlags6`; `hTileAnimations` is zeroed by `OakSpeech`), and Pikachu's return at spawn state 4 after the gate's dismount. Prompt 377 for Luna. Fixed stale map and test counts in STATUS, PROJECT and CONVENTIONS. No code changed. Next: the user hands prompt 377 to Luna.

_Older session entries are in `HISTORY.md` → *Recent session archive*._

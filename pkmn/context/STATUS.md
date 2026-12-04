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

**Last updated:** 2026-12-02 (local) · **Phase:** B1 (Mt. Moon) is **complete** (DECISIONS #182; 13 of 36 milestones). **B2 (Cerulean) is planned** (note 182, #183). **B2 checkpoint-01 is complete** (note 182 §4–§7, player-verified). **B2 checkpoint-02a is complete** (note 182 §9–§13, player-verified). **B2 checkpoint-02b is complete** (note 182 §14–§18, player-verified). **B2 checkpoint-03 is complete** (note 182 §19–§23, player-verified). **Next: brief checkpoint-04** (Cerulean Gym and Misty).
**Notes 134-137 and reviews 07b/08b are closed.** The permanent note 137 pacing regression passed all gates.
**Opening timing work parked until the end of the game (DECISIONS #171).** The live opening is unchanged. 12b2c2's reviewed timing code stays
committed and unused. The queue moves to the core game.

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

**Phase R and Phase V are done** (#139). The **Pokémon cries** slice closed on 2026-11-23 (note 140). The **battle-mechanics audit** closed through checkpoint-11 on 2026-11-24; its evidence is `notes/141-battle-mechanics-audit-plan.md`. **A2 and A3 are complete.** A2's gifts and A3's poison, Repel, Escape Rope and whiteout passed their player browser checks (notes 142–143).
The opening's timing work (12b2c2 remainder, units 3–4) is parked to J2 (#171); the simple opening comes after the
main game (#172, #174).

**A4 is complete (2026-11-29, DECISIONS #179).** The Route 2 kid runs the trade movie and return (player-verified 2026-11-28). Checkpoint-06 audited all ten rows, the three dialogue sets and the seven ROM callers with tests only (note 150). The six later trade NPCs are registered by C1, F1 and H2 when they extract their maps; `story/trade_callers.test.ts` fails until they do. The baseline is ROM 8,195/8,195; no-ROM 7,788 pass / 407 skip, 334 files; typecheck and build passed. **Next: plan B1 (Mt. Moon).**

## 📍 Where things stand — updated 2026-11-28 (A4 checkpoint-05d complete)

### Setup — done

| Item | State |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (287 JSON) + `game/static/` (540 PNG, 8 tilemaps, 287 JSON), 1,122 generated files total (B2 checkpoints 01, 02a and 02b added seven Cerulean maps) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-11-17** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `53ad85ca` (was `d85a6176`, +39: Android storage, launcher config, CI), `oldamber` main `268d571f` (unchanged), `engine` main `248eaad2` (was `1986dd93`, +6: Zig compatibility, lint), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | 277 JSON → `data/`; static 540 PNG + 8 tilemaps + 277 JSON mirror (1,102 generated files). A4 checkpoints 05a–b added the trade-movie data. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **B2 checkpoint-02a (2026-12-02).** ROM 8,526/8,526; no-ROM 8,082 pass / 444 skip across 359 files. Typecheck and build clean. Both suites passed with `--maxWorkers=2`; setup is idempotent. |

### What the game has today (upstream audited 2026-09-22, plus every slice since)

| Area | State |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime data path | ✅ **No ROM** (R1b): the browser loads only `static/` via plain `fetch()` / `<img>`. Upstream's upload gate is deleted; the bundle has no gate code |
| Vite | `publicDir: 'static'`, `base: '/'`, `appType: 'mpa'` (missing file = real 404). Tab title **PKMN** |
| Background tabs | ✅ keeps running unfocused — logic + music (worker ticker, DECISIONS #27). User-verified |
| Maps | **12 playable**: PalletTown, RedsHouse1F/2F, BluesHouse, OaksLab, Route1, Route22, ViridianCity, ViridianPokecenter, ViridianMart, ViridianSchoolHouse, ViridianNicknameHouse. **+7 playable through the debug warps since V1b:** Route2, Route2Gate, Route2TradeHouse, DiglettsCaveRoute2, ViridianForest, ViridianForestSouthGate/NorthGate, with music, palette and Pikachu. **Since V1e the walking path is open:** Viridian → Route 2 → the Forest, once the old man's demo is done. **+5 since V2a:** PewterCity, PewterPokecenter, PewterMart, PewterNidoranHouse, PewterSpeechHouse, reached from Route 2's north edge. **+3 since V3 checkpoint-01:** Museum1F, Museum2F, PewterGym (27 maps). Museum and Gym doors now reachable; the Museum ticket (checkpoint-02a) is closed; the Old Amber and the 2F hiker (checkpoint-02b) are closed; fossil pop-ups (checkpoint-02c) are closed; Brock's talk and battle (checkpoint-03b) are closed. Checkpoint-05 awards the Boulder Badge and TM34 (closed). **+1 since V3 checkpoint-04:** Route3 (28 maps), reached by the debug warp at (4,9). Pewter's east connection to Route3 is open once Brock is beaten; before that the guide still blocks the walk. Route4 stays unextracted and unnamed, so Route3's north edge is the native tree border. **V4 checkpoint-02 wires DiglettsCave and DiglettsCaveRoute11 (30 runtime-wired maps).** Dungeon2 music, CAVE palette, ladders, the gambler program, CAVERN land pairs and the failed Route11 exits are in. User-verified 2026-11-10 (note89 ?21). Route11 outdoors is not extracted. **+2 since B1 checkpoint-01 (32 maps):** Route4 (Route 3 ↔ Route 4 connected; the east edge to the unextracted Cerulean is a border) and MtMoonPokecenter; player-verified 2026-11-29. **+2 since checkpoint-03 (34 maps): MtMoon1F and MtMoonB1F** (Route 4's doors lead in; B1F's exit returns to Route 4 east; player-verified 2026-11-29); **+1 since checkpoint-04 (35 maps): MtMoonB2F** (three Rockets, HP Up, TM01, hidden Moon Stone and Ether; the full walk through Mt. Moon works; the Super Nerd and fossils are inert, so the fossil gap blocks the cartridge's path to the exit until checkpoint-05; player-verified 2026-11-29 with No-Clip past the fossils); the Magikarp salesman sells his Magikarp since checkpoint-02b (player-verified 2026-11-29). **+3 since B2 checkpoint-01 (38 maps): CeruleanCity, CeruleanPokecenter, CeruleanMart** (Route 4 ↔ Cerulean connected; the rival and Rocket thief inert until checkpoint-03; other doors fail safely; player-verified 2026-12-02). **+2 since checkpoint-02a (40 maps): CeruleanTrashedHouse and CeruleanBadgeHouse** (the hole into the Rocket's yard, the badge list, the north door to the hidden Rare Candy; player-verified 2026-12-02). |
| Warps | ✅ since V1b: the player keeps their facing through warps, as in the ASM; Pikachu appears where Yellow's spawn states put it (`pikachu/pikachu_spawn.ts`) |
| Demo gates | ✅ **Gone since V1e**: the invented Viridian text and Route 22's fake Blue. A test fails if "demo" appears anywhere in `data/game_text.json` or `data/maps/*.json` |
| Viridian old men | ✅ **since V1e, as `scripts/ViridianCity.asm` runs them** (`story/viridian_city.ts`): the sleeping man's push-back; the forced demo after the Pokédex (fails, walk-away, Pikachu steps aside); the Mart spawning the walking old man and his repeatable demo (caught); the locked Gym door (hop down the ledge). The city's `wViridianCityCurScript` is saved (`mapScripts`), which keeps the Gym-door quirk (DECISIONS #34). User-verified |
| Route 22 | no NPCs (the rivals are I1). Its gate door leads to the unextracted `Route22Gate` and fails gracefully |
| Wild data | 57 `wild/*.json` |
| Music | **46** tracks extract; A5c3e checkpoint-02 removes the invalid `pokefluteinbattle` music entry (the real streams are unused SFX data) |
| SFX | **85** SFX JSON files (38 are cry00–cry25); **32** preloaded by the field, with battle sounds loaded by the battle session. The title now plays `intro_crash` and `intro_whoosh`; the star plays `shooting_star` (checkpoint-09, reviewed and user-verified, note 120 §11). Every field request is `Audio1_PlaySound`: the current music's bank picks the file through `SFX_FILES` (V5g1; Audio 3's `save_3`, `turn_on_pc_3`, `enter_pc_3`), the header walk sets priority and two SFX play at once on different channels (V5g2), and the call sites match the cartridge on today's maps: door sound by tile, `SFX_LEDGE`, the Town Map's `SFX_TINK`, text sounds through `TEXT_SOUND_IDS` (V5g3). The battle's sounds and text sounds use the same table. The title preloads clips 1 and 11. Startup preloads clips 4, 11, 17, 28, 35, 37 and 40 (battle, status screen, Bill's PC). Pokémon cries play with their waits in battle (checkpoint-03), in Oak's speech, the Nidoran/Spearow houses, the Pokécenter Chansey, the status screen (starter: clip 17) and the Pokédex data page and side-menu CRY (checkpoint-04); all reviewed and user-verified (note 140 §8.15–§8.16, §8.25–§8.26). Bill's PC plays regular cries for deposit, withdraw and release, with their waits, and the starter's clips 28/35/40 (checkpoint-05, reviewed PASS, note 140 §8.34). Still not in: the field party's `SFX_SWAP` (J2) |
| Type chart | ✅ **The old PSYCHIC string-key bug is absent.** The live engine compares byte 24 on both sides; Bug 2×, Fighting ½×, Psychic ½× and Ghost 0× are pinned through wild, trainer and party loaders plus the AI by `battle_type_chart_live.test.ts` (V5a checkpoint-01). The ROM chart stays unmodified; #10's fix is withdrawn (#111). |
| Hidden items | ✅ **A1b, user-verified; A5b4 timing reviewed and user-verified:** DisplayTextID opens, found program begins at T+20 before give, flag on success, longer jingle and full map close; cartridge full-bag waits. Forest Potion/Antidote and Viridian City Potion |
| Item balls | ✅ **A1b, user-verified; A5b4 timing reviewed and user-verified:** extracted `item` selects `PickUpItem`; box opens at T, give/hide T+20, found program T+23, `get_item1`, full map close after sound and A's release. Saved `hiddenObjects` keeps balls gone and tiles free. Full-bag failure keeps the ball. Route 1's sample preserves the flag-first quirk. Oak's Aide's A2 handler is complete; the trade kid remains A4 |
| Trainers | ✅ **since V1c, as `home/trainers.asm` runs them**: before-battle text → meet music (male / female / evil) → battle; on a win the fanfare after the last Pokémon, "defeated", the pic scrolling back in, "CLASS: " + end text, money; beaten only after a win (saved); after-battle text when talked to again. Oak's Lab rival: his texts, no blackout on a loss, `rivalStarter` saved. Since A5d every entry runs the shared transitions (user-verified 2026-10-18) |
| Trainer sight | ✅ **A1c, user-verified 2026-10-06** (`notes/20-a1c-plan.md`, DECISIONS #43): the Forest's map script runs `TrainerEngage` on standing passes ($fc quirk, pop-in), the meet music at spotting, EmotionBubble (61 frames), the `MoveSprite` walk-up, `wJoyIgnore`/`BIT_SEEN_BY_TRAINER`, `EndTrainerBattle`'s pass. Forest sight ranges 4, 4, 1, 0, 4. V4 checkpoint-04's midpoint trainer interruption passed review after repair (note89 §19); the busy-trainer guard and outdoor-sight tripwire are retired. |
| Catch demo | ✅ **since V1d**: Oak's Pikachu catch runs the ASM's simulated FIGHT → ITEM → POKé BALL input, with both outcomes (caught, or 3 shakes and "Shoot! It was so close too!"). Since V1e the Viridian old man uses it too |
| Whiteout | ✅ battle loss and walking poison share the cartridge's palette fade, audio wait, money/party reset and last-center special warp (A3 checkpoint-06). Battle loss runs the current map script; poison displays the field blackout text directly. Player-verified 2026-11-26. |
| Badge stat boosts | ✅ `battle_loaders.ts` `applyBadgeStatBoosts` (the cartridge's, on the battle copy). Brock awards the first (V3); the repeated-application bug is pinned |
| Battles | ✅ **The new engine since A5c3f 09b** (notes66–72): byte-backed turn/effects/items/AI/end; old engine deleted.10c already wired growth, starter Pikachu entrance, retreat and slide-offs. Remaining presentation: poof/OAM after the live silhouette intro (live since 04b; user play-test passed 2026-11-04), substitute/minimize/transform and other named cues; move animations stay OFF (#83; their own later slice, #94); catch screens/demo retirement stay A5f. Last user battle play-test2026-11-01; 04a changes nothing visible |
| Random numbers | ✅ **The cartridge's `Random` / `BattleRandom` everywhere** (note 74): one page-lifetime owner of `hRandomAdd` / `hRandomSub`, VBlank's per-frame call outside battle, each site's carry. No production `Math.random` (a census pins it). Battle frames skip the VBlank call (backlogged) |
| TM/HM teaching | ✅ A2 complete: machine items, compatibility, teaching, Oak's Aide HM05 and Viridian City TM42; player-verified (note 142) |
| Poison walking, Repel, Escape Rope | ✅ **Walking poison live (A3 checkpoint-03, player-verified 2026-11-25):** every 4th step, per-member faint text, starter clip 4 + PSNFNT and follower hide, BG-only inversion, `SFX_POISONED` on channel 1's hardware sweep (now in the synth, 128 Hz with overflow cut-off), all-party blackout. ✅ **Repel live (A3 checkpoint-04, player-verified 2026-11-25):** 100/200/250 steps, lower-level encounter gate and expiry text. ✅ **Escape Rope live (A3 checkpoint-05, player-verified 2026-11-25):** last-center outdoor warp, teleport sound and animation; sound tail finishes before control returns |
| In-game trades | ✅ **A4 complete (notes 144–150):** dialogue, ten indexed ROM rows, saved player ID, transaction, party-choice host, movie and return/evolution seam. The Route 2 kid is live and player-verified. All ten rows, three dialogue sets and seven ROM callers are audited (checkpoint-06). The other six NPCs are registered with their maps in C1/F1/H2 (`notes/57-findings-backlog.md`); the tripwire test enforces it. |
| Text and menus | ✅ **A5a/A5b**: every overworld text, sign, hidden event, bookshelf, story scene and menu text runs the cartridge's text programs with its timing (printer, DisplayTextID open/close, PrintText); the Mart, bag, field medicine, HP bar, item/Pokécenter/Bill's PCs, START and SAVE are the cartridge's. Battle text runs on the cartridge's programs too, since A5c3f. The StatusScreen port (stats pages, shared party opening, corrected medicine timing) is user-verified |
| Evolution, move learning, Pokédex, PC, shops, save | ✅ (see `ARCHITECTURE.md` → _Engine reference_ and `game/src/battle/ARCHITECTURE.md`) |
| Save | `localStorage` key `p151-s` — use **`http://127.0.0.1:5173/`** |
| Overworld pace | ✅ **since A6a (2026-09-28): the ASM's 2-frame pass.** Player and Pikachu 16 frames a step (measured 15.99), NPCs 34 (Yellow's fast codes 18, walking in step with the player 16), the mirrored up/down walking frame, the turn rule, the ledge jump table, the joypad read on standing passes, held-key triggers fixed (`overworld/walk_pace.ts`, DECISIONS #36). The user: "he walks at a perfect, gb speed". **Every cutscene, a ledge, NPC/Pikachu pace and START across a step user-verified 2026-10-01** |
| Overworld behavior | ✅ **A6b** the order inside a pass, pop-in, hiding under UI, encounter gates (2026-10-01). ✅ **A6c** NPCs wander and turn by Yellow's movement bytes with pixel sprite collisions, beaten trainers turn, Pikachu idles, glances and does its antics (2026-10-04). ✅ **A6d** the ledge shadow, the landing pass, and Pikachu on Yellow's follow-command buffer (2026-10-04). ✅ **A6e** Pikachu's scripted moves run Yellow's own interpreter — the step-aside, the nurse, Oak's Lab, the emotion preludes (2026-10-05). All user-verified |
| Sim FPS | ✅ **Game Boy rate, 59.7275 Hz** since 2026-09-25 (DECISIONS #33, `core/tick_clock.ts`), holding that rate at any display refresh. `-` / `+` step through multiples of 5 (10–200) with the Game Boy rate as a stop between 55 and 60 |

### Controls (upstream)

| Action | Keys |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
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

Milestones R1, V1–V5, A1–A6 are done (12/36; PROJECT.md *State*). The one-line-per-slice table moved
to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)* to keep this file under 40 KB; the full per-slice
table (results, commits, counts) is further down in HISTORY. Plans and reviews are in `notes/`.
The per-checkpoint lines for the battle audit (10b, 11), A2 and A3 moved to `HISTORY.md` → *Archived STATUS section: Completed detail (moved 2026-11-30)*.

## In progress

**B2 (Cerulean): checkpoints 01, 02a, 02b and 03 complete** (2026-12-02; note 182, DECISIONS #183): eight checkpoints, the same bar and roles as B1. Checkpoints 01 (Cerulean City, its Pokécenter and Mart), 02a (the Trashed House, the Badge House) 02b (the Bike Shop, Melanie's house) and 03 (the rival and the Rocket thief) are player-verified. The Trashed House door guard moves only for Bill's S.S. Ticket (checkpoint-07) or the Rocket. B1 closed after the user's walkthrough (#182; note 151 holds its full log).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- the evolution screen is upstream's stand-in: no music or cries; owner E2;
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- PP Up in the field;
- Safari Ball's field USE (F2).

Roles for B1 were (DECISIONS #180): Claude briefs and closes out; Sol implements; Grok reviews; the user does the browser gate. The user kept them for B2 (#183). The user keeps a verified save backup in the untracked root `pkmn-save.txt`. Agents test on spare ports such as 5179, never 5173.

## Next up — queue

Claim one planned checkpoint at a time. The roadmap is in `PLAN.md`.

| # | Work | Scope |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| — | ~~B1 checkpoint-07a3~~ | Done 2026-12-01 (note 151 §61–§64): field Ether/Elixers; player-verified. |
| — | ~~B1 checkpoint-07b1~~ | Done 2026-12-01 (note 151 §65.4–§68): `RefusingText` data. |
| — | ~~B1 checkpoint-07b2~~ | Done 2026-12-02 (note 151 §69–§72): the five evolution stones; player-verified. |
| — | ~~B1 checkpoint-07b3~~ | Done 2026-12-02 (note 151 §73–§76): Rare Candy; player-verified. |
| — | ~~B1 closing walkthrough~~ | Done 2026-12-02: the user's run passed; **B1 closed** (#182). |
| — | ~~Plan B2~~ | Done 2026-12-02: note 182 outline, #183 (bar and roles as B1). |
| — | ~~B2 checkpoint-01~~ | Done 2026-12-02 (note 182 §4–§7): Cerulean City, its Pokécenter and Mart; player-verified. |
| — | ~~B2 checkpoint-02a~~ | Done 2026-12-02 (note 182 §9–§13): the Trashed House and the Badge House; player-verified. |
| — | ~~Brief B2 checkpoint-02b~~ | Done 2026-12-02 (note 182 §14; prompts `notes/187`/`188`). |
| — | ~~B2 checkpoint-02b~~ | Done 2026-12-02 (note 182 §14–§18): the Bike Shop and Melanie's house; player-verified. |
| — | ~~Brief B2 checkpoint-03~~ | Done 2026-12-02 (note 182 §19; prompts `notes/189`/`190`). |
| — | ~~B2 checkpoint-03~~ | Done 2026-12-02 (note 182 §19–§23): the rival and the Rocket thief; player-verified. |
| 0 | **Brief B2 checkpoint-04 — START HERE** | Claude briefs Cerulean Gym and Misty (note 182 §2 item 4) and writes the Sol and Grok prompts. |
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

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-03 complete; end of day

- Sol implemented the rival and the Rocket thief (note 182 §20). Grok PASSED (§21) with mutation d uncaught.
- Claude closed it (§22): both events' texts now read the event as they run (`expand`), so the order is pinned, and `PAD_CTRL_PAD` is now `'dpad'`. Bill's S.S. Ticket also swaps the door guards; this is noted for checkpoint-07.
- The player gate passed (§23). The Rocket correctly shows no "!". ROM 8,566/8,566; no-ROM 8,117 pass / 449 skip, 363 files.
- **Next session: brief checkpoint-04** (Cerulean Gym and Misty), queue row 0.

### 2026-12-02 - Claude: B2 checkpoint-03 briefed

- Briefed the Cerulean rival and the Rocket thief (note 182 §19; prompts `notes/189`/`190`).
- Found:
  - two inverted ASM labels: `.playerBelowRocketThief` is the (30,9) case, and `.playerOnRightSideOfBridge` is x 20 in both rival scripts. At x 21 the rival starts at x 21 (MAPX 25) and exits LEFT.
  - after the win, the rival's text prints the Bill line, because the event is set first.
  - the rival and Rocket texts were never extracted.
  - the Rocket must start his battle from his handler, with no `trainerClass` in the map data.
- **Next: the user sends 189 to Sol, then 190 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-02b complete

- Sol implemented the Bike Shop and Melanie's house (note 182 §15). Grok BLOCKED on four points (§16).
- Claude fixed them (§17). Talking now runs a registered handler for `text_far` + `text_asm` entries, so the three mons cry. This also fixes **Pewter's Nidoran, which had never cried**. Melanie's full-box close now waits for a button (the brief's §14.3 was wrong). The PC-only voucher and the normal delay after the menu are now pinned.
- At the player gate, the Bike Shop woman was silent: her `printText` entry never reached her handler. That dispatch is fixed and covered by a live test; no other map has the case.
- The player gate then passed (§18). ROM 8,543/8,543; no-ROM 8,096 pass / 447 skip, 361 files.
- **Next session: brief checkpoint-03** (the rival and the Rocket thief), queue row 0.

### 2026-12-02 - Claude: B2 checkpoint-02b briefed

- Briefed the Bike Shop and Melanie's house (note 182 §14; prompts `notes/187`/`188`).
- Found: the clerk never compares the price with money; Yellow resets `BIT_NO_TEXT_DELAY` before the menu (Red's instatext fix); all three Bike Shop texts are `text_asm`; there are **six** `PrintNewBikeText` tiles, not four (§8 was wrong); Melanie sets the no-outer-wait flag on every branch, and her box path adds a button wait.
- **Next: the user sends 187 to Sol, then 188 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-02a complete; end of day

- Sol implemented the Trashed House and the Badge House, with a `'special'` ListMenu kind (note 182 §10). Grok BLOCKED (§11): the PC-only guru test never reached the PC.
- Claude fixed it with a live save-seeded PC test, and mutation b now fails. Claude also replaced Sol's runtime `UnknownMap_62/230` shim by naming both houses in `maps.ts`; the brief had wrongly said the city already named them (§12).
- Backlogged the global edge stop in `GameMap.isWalkable` (note 57).
- The player gate passed, including the hidden Rare Candy (§13). ROM 8,526/8,526; no-ROM 8,082 pass / 444 skip, 359 files.
- **Next session: brief checkpoint-02b** (Bike Shop, Melanie), queue row 0.

### 2026-12-02 - Sol/Grok/Claude/User: B2 checkpoint-01 complete

- Sol extracted and wired Cerulean City, its Pokécenter and Mart (note 182 §5). Grok PASSED (§6), seven of seven mutations caught.
- Claude fixed Grok's stale test title. The player gate passed (§7).
- Brief correction: the hidden Rare Candy at (15,8) is only reachable through the Badge House's north door, so it moves to checkpoint-02's gate.
- ROM 8,502/8,502; no-ROM 8,061 pass / 441 skip, 357 files.
- Split checkpoint-02 into 02a (Trashed House, Badge House) and 02b (Bike Shop, Melanie) (note 182 §8). Briefed 02a (§9; prompts `notes/185`/`186`).
- **Next: the user sends 185 to Sol, then 186 to Grok.**

### 2026-12-02 - Claude/User: B1 closed; B2 outlined; checkpoint-01 briefed

- The user played the B1 closing walkthrough with their real save; everything worked.
- Marked B1 ✅ in PLAN.md, CLAUDE.md (13 of 36), PROJECT.md; DECISIONS #182.
- Planned B2 with the user: same bar and roles as B1 (#183). Outline in `notes/182-b2-plan.md`: eight checkpoints; no new field item uses.
- Briefed B2 checkpoint-01 (note 182 §4; prompts `notes/183`/`184`). Found: naming CeruleanCity in `maps.ts` opens Route 4's east edge by itself; the Electrode/Cooltrainer texts read `hRandomAdd` without calling `Random`; Guard1 starts OFF, Guard2 ON.
- **Next: the user sends 183 to Sol, then 184 to Grok.**

### 2026-12-02 - Sol/Grok/Claude/User: B1 checkpoint-07b3 complete; end of day

- Sol implemented Rare Candy (`field_rare_candy.ts`, `field_medicine.ts`; note 151 §74). Grok BLOCKED (§75) on two points:
  - USEDITEM: the brief was wrong. `cp CALCIUM + 1` skips it for `$28`.
  - The level-up offer's background was unpinned.
- Claude fixed both and proved the mutations now fail (§76). It also corrected §73.1.
- The user passed every browser check. ROM 8,477/8,477; no-ROM 8,040 pass / 437 skip, 355 files.
- **All planned B1 checkpoints are done.** STATUS's *In progress* is condensed; the old paragraph is in HISTORY.
- **Next session: the B1 closing walkthrough** (queue row 0), then close B1 and plan B2.

### 2026-12-02 - Claude: B1 checkpoint-07b3 briefed

- Briefed Rare Candy (note 151 §73; prompts `notes/180`/`181`):
  - the vitamin opening, then level +1, the new level's minimum experience, CalcStats and the HP gain;
  - `RareCandyText` with its `get_item_1` quirk, then the LEVEL_UP stats box;
  - `LearnMoveFromLevelUp` without a clear, then LEVELUP happiness and the Pikachu respawn;
  - the evolution with B able to cancel, through 07b2's port, and the vitamins' return.
- **Next: the user sends 180 to Sol, then 181 to Grok, then the player gate. The user plans to wrap up after that; the next session takes the B1 closing walkthrough.**

### 2026-12-02 - Sol/Grok/Claude/User: B1 checkpoint-07b2 complete

- Sol implemented the five field evolution stones (`field_stone.ts`, `field_medicine.ts`, a `FieldEvolutionPort` in `main.ts`; note 151 §70). Grok passed it (§71), seven of seven mutations caught, and proved the PikachuCry28 index.
- Player gate: the move offer after evolving was drawn over the party screen. Claude fixed it with a cleared screen, plus a test (§72). Missing evolution music is the known stand-in gap (note 57, E2). The forget box's bottom border sits under the text box in the field, shared with TMs; logged in note 57.
- The user passed the rest. ROM 8,467/8,467; no-ROM 8,030 pass / 437 skip, 354 files.
- **Next: brief 07b3** (Rare Candy).

### 2026-12-01 - Sol/Grok/Claude: B1 checkpoint-07b1 complete; 07b2 briefed

- Sol extracted `RefusingText` (note 151 §66). Grok passed it (§67), four of four mutations caught.
- ROM 8,458/8,458; no-ROM 8,021 pass / 437 skip, 353 files.
- Briefed 07b2 (§69; prompts `notes/178`/`179`). Found that the stand-in evolution screen skips `LearnMoveFromLevelUp`; 07b2's field port adds it for stone evolutions.
- **Next: the user sends 178 to Sol, then 179 to Grok.**

### 2026-12-01 - Claude: B1 checkpoint-07b split; 07b1 briefed

- Traced `ItemUseEvoStone`, `.useRareCandy` and `TryEvolvingMon`. The port has every piece except `RefusingText`. Field evolution reuses A4's trade pattern around upstream's stand-in evolution screen, which stays a known departure owned elsewhere.
- Split 07b into 07b1 (data), 07b2 (the stones) and 07b3 (Rare Candy) (§65). Briefed 07b1 (§65.4; prompts `notes/176`/`177`).
- **Next: the user sends 176 to Sol, then 177 to Grok.**

### 2026-12-01 - Sol/Grok/Claude/User: B1 checkpoint-07a3 complete

- Sol implemented the field Ether, Max Ether, Elixer and Max Elixer (`field_pp.ts`, plus `field_medicine.ts`, reusing `battle_item_pp.ts` and the type-2 move menu; note 151 §62).
- Grok BLOCKED (§63): B-on-moves and the return tail weren't pinned. Claude added two tests; both mutations now fail (§64).
- The user passed every browser check. ROM 8,455/8,455; no-ROM 8,019 pass / 436 skip, 352 files.
- **Next: brief 07b** (Rare Candy and Moon Stone).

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

**Last updated:** 2026-11-29 (local) · **Phase:** B1 (Mt. Moon) checkpoint-04 complete; checkpoint-05 needs a brief · **Milestones done:** 12/36.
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
| Committed generated files | `game/data/` (277 JSON) + `game/static/` (540 PNG, 8 tilemaps, 277 JSON), 1,102 generated files total. B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-11-17** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `53ad85ca` (was `d85a6176`, +39: Android storage, launcher config, CI), `oldamber` main `268d571f` (unchanged), `engine` main `248eaad2` (was `1986dd93`, +6: Zig compatibility, lint), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | 277 JSON → `data/`; static 540 PNG + 8 tilemaps + 277 JSON mirror (1,102 generated files). A4 checkpoints 05a–b added the trade-movie data. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **B1 checkpoint-04 (2026-11-29).** ROM 8,302/8,302; no-ROM 7,882 pass / 420 skip across 338 files. Typecheck and build clean. Both suites passed with `--maxWorkers=2`; generated data/static unchanged. |

### What the game has today (upstream audited 2026-09-22, plus every slice since)

| Area | State |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime data path | ✅ **No ROM** (R1b): the browser loads only `static/` via plain `fetch()` / `<img>`. Upstream's upload gate is deleted; the bundle has no gate code |
| Vite | `publicDir: 'static'`, `base: '/'`, `appType: 'mpa'` (missing file = real 404). Tab title **PKMN** |
| Background tabs | ✅ keeps running unfocused — logic + music (worker ticker, DECISIONS #27). User-verified |
| Maps | **12 playable**: PalletTown, RedsHouse1F/2F, BluesHouse, OaksLab, Route1, Route22, ViridianCity, ViridianPokecenter, ViridianMart, ViridianSchoolHouse, ViridianNicknameHouse. **+7 playable through the debug warps since V1b:** Route2, Route2Gate, Route2TradeHouse, DiglettsCaveRoute2, ViridianForest, ViridianForestSouthGate/NorthGate, with music, palette and Pikachu. **Since V1e the walking path is open:** Viridian → Route 2 → the Forest, once the old man's demo is done. **+5 since V2a:** PewterCity, PewterPokecenter, PewterMart, PewterNidoranHouse, PewterSpeechHouse, reached from Route 2's north edge. **+3 since V3 checkpoint-01:** Museum1F, Museum2F, PewterGym (27 maps). Museum and Gym doors now reachable; the Museum ticket (checkpoint-02a) is closed; the Old Amber and the 2F hiker (checkpoint-02b) are closed; fossil pop-ups (checkpoint-02c) are closed; Brock's talk and battle (checkpoint-03b) are closed. Checkpoint-05 awards the Boulder Badge and TM34 (closed). **+1 since V3 checkpoint-04:** Route3 (28 maps), reached by the debug warp at (4,9). Pewter's east connection to Route3 is open once Brock is beaten; before that the guide still blocks the walk. Route4 stays unextracted and unnamed, so Route3's north edge is the native tree border. **V4 checkpoint-02 wires DiglettsCave and DiglettsCaveRoute11 (30 runtime-wired maps).** Dungeon2 music, CAVE palette, ladders, the gambler program, CAVERN land pairs and the failed Route11 exits are in. User-verified 2026-11-10 (note89 ?21). Route11 outdoors is not extracted. **+2 since B1 checkpoint-01 (32 maps):** Route4 (Route 3 ↔ Route 4 connected; the east edge to the unextracted Cerulean is a border) and MtMoonPokecenter; player-verified 2026-11-29. **+2 since checkpoint-03 (34 maps): MtMoon1F and MtMoonB1F** (Route 4's doors lead in; B1F's exit returns to Route 4 east; player-verified 2026-11-29); **+1 since checkpoint-04 (35 maps): MtMoonB2F** (three Rockets, HP Up, TM01, hidden Moon Stone and Ether; the full walk through Mt. Moon works; the Super Nerd and fossils are inert, so the fossil gap blocks the cartridge's path to the exit until checkpoint-05; player-verified 2026-11-29 with No-Clip past the fossils); the Magikarp salesman sells his Magikarp since checkpoint-02b (player-verified 2026-11-29). |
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
Battle audit checkpoint-10b closed 2026-11-24: the 10a RNG stream's affected ledgers were re-recorded,
the nine-failure census reconciled, both full suites passed and Luna independently reviewed the changes (note 141).
Battle audit checkpoint-11 closed 2026-11-24: the move/effect census and note 57 reconciliation found no ordinary path to the two glitch tails. Terra added one loaded-record regression; Luna independently reviewed it and passed. The bounded audit is complete; unreachable glitches stay at J2 (note 141, DECISIONS #176).
A2 checkpoint-01 closed 2026-11-24 (`6e8780d`): the machine move and price tables are extracted into committed JSON with a static mirror; Terra's implementation and Luna's post-completion review passed. A2 remains open (note 142).
A2 checkpoint-02 closed 2026-11-24: all 55 machine IDs now have names, table prices and HM key-item behavior in the bag, Mart and PC. Full ROM 7,962/7,962; no-ROM 7,576 pass / 386 skip; typecheck and build pass. The user reported all browser play-test checks passed (note 142).
A2 checkpoint-03 reviewed 2026-11-24: seven TM/HM compatibility bytes for each of 151 species are committed separately from `pokemon.json`, with a pure `CanLearnTM` lookup. Terra finished before Luna's independent PASS. Full ROM 7,964/7,964; no-ROM 7,577 pass / 387 skip; typecheck, generated manifest and build pass. No visible behavior changed (note 142).
A2 checkpoint-04 closed 2026-11-25: the bag teaches TM/HM moves through shared LearnMove, with retry/cancel, TM consumption, HM retention and Pikachu happiness. Full ROM 7,998/7,998; no-ROM 7,609 pass / 389 skip; typecheck, build and generated manifest pass. The user reported the browser teaching flow works (note 142).
A2 checkpoint-05 closed 2026-11-25: Oak's Aide gives HM05 at 10 distinct owned species, and the Viridian City fisherman gives TM42. Both gifts retry after a full bag and have saved events. Luna independently passed the source and diff review. Full ROM 8,004/8,004; no-ROM 7,615 pass / 389 skip; typecheck, build and generated manifest pass. The user confirmed both gifts in the browser. A2 is complete (note 142).
A3 checkpoint-05 closed 2026-11-25: Escape Rope's bag gate, last-center outdoor warp, four teleport SFX and source-timed animation are live. Terra implemented the item and audio; Sol integrated the host and corrected timing after Luna's independent review; Luna passed the final implementation. ROM 8,088/8,088; no-ROM 7,696 pass / 392 skip; typecheck and build passed. The player confirmed the updated sound-tail behavior works perfectly. Commits `c7254c0`, `9d1059d`; note 143. A3 subsequently closed after checkpoint-06.

## In progress

**B1 checkpoint-01 is complete** (note 151): Sol implemented, Grok blocked on the silent Mt. Moon Cable Club receptionist, Sol repaired it, Grok re-reviewed PASS, and the user passed every browser check on 2026-11-29. **Checkpoint-02 is split** (note 151 §7, per CONVENTIONS' extraction/engine rule): **02a** (text programs) is complete: Sol implemented, Claude corrected the brief's binding mistake ($de05 reuses `caughtMonNick`), Grok passed. **02b** is complete: a Claude Sonnet subagent implemented it in Sol's place (Sol was out of usage), Grok passed it with six caught mutations, and the user passed the browser checks. **Checkpoint-03 (Mt. Moon 1F and B1F) is complete:** Sol implemented, Grok passed with five caught mutations, and the user passed the browser checks. B1F's exit section is reachable only through B2F, so its exit ladder was tested by debug warp. **Checkpoint-04 (Mt. Moon B2F map, Rockets and items) is complete:** Sol implemented, Grok passed with six mutations (one exposed a weak test, below), and the user passed the browser checks, using the debug No-Clip to pass the still-inert fossils. **Tomorrow: brief checkpoint-05 (the Super Nerd and the fossil choice) from note 151 §2 item 5 and the constraints in §24.** Agent prompts are saved in `notes/` (152–155) so the user can send a path instead of pasting. Roles per DECISIONS #180. The user keeps a verified backup of their real save in the untracked root `pkmn-save.txt`; agents test on spare ports, never 5173.

## Recent handoffs (historical)

**A3 checkpoint-04 complete (2026-11-25).** Sol planned; Terra (medium) implemented and finished before Luna (high) independently reviewed. Luna reported PASS with no blockers. Repel item use, counter, level gate and expiry text are live; Terra's full suites and build passed. The user observed much fewer encounters, with some still occurring, and confirmed the “REPEL's effect wore off” message. The bag consumption path passed focused tests and independent review. The brief and evidence are in note 143. Stop for the user's next checkpoint decision. Preserve the user's `context/PLAN.md` edit and untracked root files.

**A3 checkpoint-03 complete (2026-11-25).** Live walking poison: Grok implemented Claude's plan revision; Claude's review found two blockers (PrintText box/Delay3, starter follower hide), Grok repaired them, and a Sonnet reviewer independently passed with two mutations caught. The player test found the poison sound wrong; Claude moved channel 1's NR10 sweep into the synthesizer (128 Hz, shadow, overflow cut-off, triggers on every CH1 note). That also changes the other 15 sweep SFX and dropped 180 fake `freq0` lines from two battle ledgers. The user confirmed poison is now exactly like the cartridge. Note 143 has the result, review and repair.

**A3 checkpoint-02 complete (2026-11-25).** The field faint/blackout text roots and `SFX_POISONED` are committed as generated data. Terra implemented, Luna independently reviewed against pret and the ROM and passed. The generated manifest shows four changed/new assets and 1,070 unchanged; typecheck, focused 216/216, full no-ROM 7,620 pass / 391 skip and full ROM 8,011/8,011 passed across 317 files. Live poison remains checkpoint-03. The player's `context/PLAN.md` edit and untracked root files stay untouched.

**Checkpoint-03 handoff prepared, not implemented.** `notes/143-a3-plan.md` now has the source order, existing host paths, identity/happiness and palette/audio details, acceptance cases, test gates and the Sol → implementer → separate Luna review protocol. The key correction is that walking happiness precedes poison damage in `poison.asm`, although the first A3 roadmap sentence had said otherwise. Live poison, Repel and Escape Rope remain absent. The next agent can claim checkpoint-03 without re-planning it.

**A3 checkpoint-01 complete (2026-11-25).** `notes/143-a3-plan.md` splits field effects into poison, Repel, Escape Rope and whiteout checkpoints. Terra added the unwired walking-poison helper and tests; Luna independently reviewed against the ASM and passed. Typecheck, focused tests, full no-ROM 7,620 pass / 389 skip and full ROM 8,009/8,009 passed across 316 files. The next step is checkpoint-02 source data; A3 is not complete.

**A2 complete 2026-11-25:** The Route 2 Aide's HM05 and Viridian City
fisherman's TM42 are wired with full-bag retries and source text. Luna's
post-completion independent review passed, and the player confirmed both
gifts. No A3 work has begun. A3, A4 and B1 remain separate milestones
(note 142, DECISIONS #177).

**Battle-mechanics audit (#70) complete.** Plan, routine inventory and bounded evidence:
`notes/141-battle-mechanics-audit-plan.md` (DECISIONS #176). Checkpoints 01–09 are reviewed:
checkpoint-01 damage/hit/Counter (`17651c7`), checkpoint-02 turn/status/residual (`08b014d`),
checkpoint-03 effect dispatch/status family (`3a2d4ae`), checkpoint-04 stat effect
handlers (`e39878f`), checkpoint-05 turn effect handlers (`2734993`), checkpoint-06
HP/copy handlers (`8f8461a`), checkpoint-07 stat arithmetic/names/loaders
(`238272a`), checkpoint-08 trainer AI (`2be1c48`), checkpoint-09a items/catch
(`36b2efe`), and checkpoint-09b faint/EXP/end (`5baa462`). Their checked paths matched the ASM;
each added cross-module regression coverage and no production behavior changed.
**Checkpoint-10 is closed.** Checkpoint-10a (`1d27f50`) added battle VBlank
`Random` with a single frame owner, attached HRAM transfer and shared modeled
carry. Checkpoint-10b reconciled the nine deterministic suite failures from
that stream; Luna independently reviewed its ledger and test changes and passed
them. Note 141 records the ASM checks, carry approximation, session-frame order
limit, census and ledger comparison. Checkpoint-11's source-derived move census
and Luna's independent review close the audit; unreachable glitch behavior
remains parked at J2 under #176.
- **Full green baseline after 11:** ROM 7,957/7,957; no-ROM 7,572 pass / 385 skip,
  307 files; both full suites used `--maxWorkers=2`. Production code and bundle are unchanged
  since the cries baseline `index-Bh1w6Q55.js`, 708,471 bytes; build was not rerun here.
- **Untracked on purpose:** the root `*.py` files and `pkmn-save.txt` (the user's). `*.sav` is gitignored
  (`da83ab1`).

The opening's timing work is parked until after the main game (DECISIONS #171). Its handoff (notes 134–139, the
preview page, timing limits) moved to `HISTORY.md` → *Archived STATUS sections (moved 2026-11-23)*.

## Next up — queue

Claim one planned checkpoint at a time. The roadmap is in `PLAN.md`.

| # | Work | Scope |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 0 | **B1 checkpoint-05 — the Super Nerd and the fossil choice** | **Needs a brief** (scope: note 151 §2 item 5; constraints: §24). Fill `overworld/mt_moon_b2f.ts`'s inert hooks: the (13,8) trigger and Super Nerd battle, the loss reset, YES/NO + `GiveItem` with the no-room text, `HideObject`, Pikachu's avoidance movement, his `MoveSprite` and "then this is mine", and the `BIT_NO_BATTLES` fossil area. First pin the (13,8) early return, and restore the source's same-pass ordering. Player gate. |
| 1 | **B1 checkpoints 06a–07b** | Order and scope in note 151 §2: `GivePokemon`/Magikarp, Mt. Moon 1F+B1F, B2F map, Super Nerd fossils, Jessie & James (data, then event), field item uses (simple, then Rare Candy/Moon Stone). Each gets its own brief first. |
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

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-04 complete; end of day

- Sol extracted and wired Mt. Moon B2F: the three Rockets (sight 4), HP Up, TM01, the hidden Moon Stone and Ether, and the four B1F ladders. Its map script (`overworld/mt_moon_b2f.ts`) ports the fossil-gated trainer check, with the Super Nerd, Jessie & James and `BIT_NO_BATTLES` hooks inert. Grok passed it; the (13,8) fall-through mutation survived, so that test must be pinned before 05 relies on it. The user passed every browser check, using No-Clip past the inert fossils. ROM 8,302/8,302; no-ROM 7,882 pass / 420 skip, 338 files. Today closed A4 and B1 checkpoints 01, 02a, 02b, 03 and 04. **Next session: brief checkpoint-05** (note 151 §24 lists the constraints), save Sol's prompt in `notes/`, then Sol implements and Grok reviews.

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-03 complete

- Sol extracted and wired Mt. Moon 1F and B1F: 7 trainers (Hiker sight 2, the rest 3), 6 balls (TM12), the Zubat sign, the ladders, both `LAST_MAP` exits to Route 4, Dungeon3/CAVE and the dungeon transition. B1F's B2F ladders fail gracefully. Grok passed with five caught mutations. The user passed the browser checks; B1F's exit ladder was checked through the debug warp because its section is only reachable through B2F. ROM 8,280/8,280; no-ROM 7,861 pass / 419 skip, 338 files. Prompts now live in `notes/` (152, 153). Next: brief checkpoint-04.

### 2026-11-29 - Claude/Sonnet/Grok/User: B1 checkpoint-02b complete

- Sol was out of usage, so a Claude Sonnet subagent implemented 02b: the field `givePokemon` entry point (party add with `AskName`, box send with front insertion and the box string, box-full refusal) and the live Magikarp salesman (¥500 charged only on carry). Grok passed with six caught mutations; the field `AskName` screen restore is unmodelled, and the user's browser check of the screen after naming passed. ROM 8,254/8,254; no-ROM 7,838 pass / 416 skip, 337 files; no generated data changed. Next: checkpoint-03.

### 2026-11-29 - Claude/Sol/Grok: B1 checkpoint-02a complete

- Sol extracted 15 text programs: the salesman's four roots and children, `GotMonText`, `SentToBoxText`, `BoxIsFullText` and `AddedPartyMonDummyText`. The brief wrongly asked for a new binding on `$de05`. Sol's first pass added a per-program override to fit it; Claude corrected the brief and Sol reverted to the existing `caughtMonNick` binding, leaving the extractor unchanged. Grok passed with four caught mutations. Only the two `text_programs.json` copies changed (1,243 → 1,258 programs). ROM 8,223/8,223; no-ROM 7,807 pass / 416 skip, 336 files. No browser gate. Next: 02b.

### 2026-11-29 - Claude/Sol/Grok/User: B1 checkpoint-01 complete

- Sol extracted and wired Route 4 and the Mt. Moon Pokécenter (two maps, Route 3 ↔ Route 4, the Lass, TM04, hidden Great Ball, centre NPCs, Route 4 escape/whiteout row). Grok blocked on the silent Cable Club receptionist (empty extracted dialogue); Sol repaired it with a three-centre interaction test that fails without the fix; Grok re-reviewed PASS. ROM 8,217/8,217; no-ROM 7,806 pass / 411 skip, 335 files; typecheck and build pass. The user passed every browser check. The user's save was found deleted from 5173 (cause unknown); their old backup was restored, and `pkmn-save.txt` now holds a checksum-verified copy of their current save. Next: checkpoint-02.

### 2026-11-29 - Claude: B1 planned; checkpoint-01 briefed

- Researched Route 4, the Mt. Moon Pokécenter and Mt. Moon 1F/B1F/B2F in pret and against the current engine. Before going deeper, the user settled the bar, scope and roles (DECISIONS #180). Note 151 has the map inventory, what already exists versus what's missing (`GivePokemon`, the Jessie & James theme, Audio 4's SFX table, Route 3's north connection, the Route 4 escape row, the field item gaps), nine ordered checkpoints and checkpoint-01's full brief. No code changed. Next: Sol implements checkpoint-01; Grok reviews.

### 2026-11-29 - Claude/Sol/Grok: A4 checkpoint-06 complete; A4 closed

- Claude planned checkpoint-06 as tests and notes only (note 150). None of the six remaining trade maps is extracted, so no handler is registered for them. Sol added 11 cases: a ROM census of all seven callers' pointers and handler bytes, dialogue sets 2/3 through the real host, all ten transactions, a trade-evolution table pin, movies for all seven used rows, flag save/Continue, and a future-map tripwire. Sol also added the C1/F1/H2 registration lines to note 57. Grok independently re-derived the source and ROM facts and passed; all five mutations failed as expected. ROM 8,195/8,195; no-ROM 7,788 pass / 407 skip, 334 files; typecheck and build passed; no production or generated file changed. No browser gate (nothing visible changed). A4 is complete (12/36). Next: plan B1.

### 2026-11-28 - User/Sol: A4 checkpoint-05d player check passed

- The user tested the live Route 2 trade and reported that it all works fine. Checkpoint-05d is closed at `5efdb9d` after Terra's independent PASS and the full code gates recorded below. Checkpoint-06 planning is next; no checkpoint-06 work has begun. Note 149 holds the close-out. Preserve the four untracked root files; never push.

### 2026-11-28 - Sol/Luna/Terra: A4 checkpoint-05d code reviewed, player gate pending

- Luna wired the Route 2 kid to the real trade movie/return and reached a successful MILES trade in isolated Chrome. Terra's first independent review found seven screen/timing blockers; Sol repaired them, and Terra's final review passed 81/81 focused tests and typecheck. Final ROM 8,184/8,184, no-ROM 7,778 pass / 406 skip, build and diff check pass; generated assets unchanged. The user's final browser check of MILES, restored field, repeat and save/Continue remains before 05d closes. Note 149 has the details. No checkpoint-06 work started; preserve the four untracked root files; never push.

### 2026-11-28 - Sol: A4 checkpoint-05d handoff corrected

- 05c3 (`d85d9a2`) and 05c4 (`67a35b4`) are committed after Luna's implementation and Terra's independent PASS reviews. The 05c4 baseline is ROM 8,180/8,180, no-ROM 7,774 pass / 406 skip, typecheck/build and two identical generated manifests. No live trade is registered. Start 05d from note 144's live-gate outline and the 05c3/05c4 contracts in notes 147–148; source-plan the actual host before implementation. Checkpoint-06 follows 05d. Preserve the four pre-existing root scratch/save files. Never push.

### 2026-11-28 - Sol/Terra/Luna: A4 checkpoint-05c2 reviewed

- Sol briefed the standalone trade movie surface in note 146. Terra added the committed-asset loader, two BG maps, CPU map, pure raster, source layouts, icon/circle/bulge OBJ and 05c1 animation binding. Luna found four source blockers: pre-bind scroll loss, HELIX's adjacent fossil tiles, initial OAM offsets and transfer during CopyVideoData. Terra repaired all; Luna independently rereviewed PASS, focused 16/16 and typecheck. Final ROM 8,167/8,167 and no-ROM 7,761 pass / 406 skip passed across 329 files; build and diff check passed. Generated assets unchanged; movie timeline and Route 2 remain inactive. Next: source-plan 05c3. No push.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05c1 reviewed

- Sol briefed the three trade-ball special effects in note 145. Terra implemented `$aa` mon-tile clear, `$ab` shadow-OAM jump/cleanup/sound and `$ac` jump/scroll/three SWAP cues/ClearScreen behind a trade-only host port. Luna found the source's extra `AnimationCleanOAM` frame; Terra repaired it and Luna rereviewed PASS. Focused 48/48, typecheck/build and diff check passed after repair. Before that isolated frame repair, full ROM 8,157/8,157 and no-ROM 7,751 pass / 406 skip passed across 328 files; generated files unchanged. Route 2 remains inactive. Next: source-plan 05c2. Preserve the user's existing PLAN/STATUS edits and root files; no push.

### 2026-11-27 - Sol/Terra: A4 checkpoint-05c handoff split

- Reviewed 05b is committed as `5d54d9e` (05a: `98669ac`). Terra inspected the full 05c movie brief, found it too broad for one pass, and stopped without editing or running gates. Sol split 05c into four ordered implementation/review parts in note 144. Next: 05c1's three trade-ball special effects; no agent is active, no 05c production code exists, and Route 2 is unregistered. The 05b full baseline is ROM 8,148/8,148; no-ROM 7,745 pass / 403 skip, typecheck and build passed. Preserve the user's pre-existing PLAN/STATUS edits and four untracked root files. No push.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05b reviewed

- Sol split the source's trade-ball animation table into a data-only part and briefed it in note 144. Terra extracted four animation IDs, their reachable data and tileset 2's 64-tile alias; two setups were hash-identical across 1,092 files, changing only both animation JSON mirrors. Luna found three invalid pointer aliases accepted by a masked guard; Terra changed it to raw CPU-address validation and added mutation tests. Luna independently verified the fix and passed. Full ROM 8,148/8,148, no-ROM 7,745 pass / 403 skip, typecheck and build passed before the guard repair; focused ROM 35/35, typecheck and diff check passed on the repaired version. Next: 05c internal movie/return seam; live Route 2 remains inactive. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-05a reviewed

- Sol briefed 05a in note 144. Terra extracted four PNGs, two tilemaps, twelve text programs and the trade-machine SFX; two setups were hash-identical. Luna independently checked source/ROM, all 1,092 generated hashes and bank routing and passed. Terra removed one harmless duplicate list entry after review. ROM 8,147/8,147, no-ROM 7,745 pass / 402 skip, typecheck and build passed. The later source audit split out 05b's trade-ball animation table. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-27 - Sol/Terra/Luna: A4 checkpoint-04 reviewed

- Sol wrote the source-backed brief in note 144. Terra implemented the dialogue/party-choice host and explicit animation/evolution continuation, leaving Route 2 inactive until checkpoint-05. Luna blocked on incomplete acceptance tests; Terra repaired only tests; Luna rereviewed and passed. Focused 131/131 on rereview; full ROM 8,139/8,139, no-ROM 7,745 pass / 394 skip, typecheck and build passed on the same production code. No generated file changed. Next: source-plan checkpoint-05's animation, restoration and live player gate. Preserve the user's pre-existing PLAN/STATUS edits and root files.

### 2026-11-26 - Sol: A4 checkpoint-04 planning handoff refreshed

- Reconciled PROJECT, ARCHITECTURE, PLAN, CONVENTIONS, STATUS and the root entry point with checkpoint-03's reviewed result and 8,130/8,130 ROM baseline. Updated note 57's completed A4 Random callers. The next agent should read note 144 and pret, then write checkpoint-04's source-backed brief before implementation. No new engine work or tests in this documentation session.

### 2026-11-26 - Sol/Luna/Terra: A4 checkpoint-03 complete

- Luna implemented the unwired two-phase trade transaction from the source-backed brief. It preserves completion-bit and Random timing, party append, raw OT bytes and RICKY's forced evolution boundary. Terra independently reviewed against pret and reported PASS. ROM 8,130/8,130, no-ROM 7,736 pass / 394 skip, typecheck and build passed; all 1,084 generated files unchanged. Next: plan checkpoint-04's dialogue and party-menu host.

### 2026-11-26 - Sol/Terra/Luna: A4 checkpoint-02 complete

- Terra extracted all ten indexed trade rows and added the cartridge's two-draw player ID to new games, saves and current ownership paths. Luna found debug-owned OT IDs and a missing real New Game save/Continue test; Terra repaired both. Luna's final independent review passed. ROM 8,121/8,121, no-ROM 7,727 pass / 394 skip, typecheck and build passed. Two generated trade mirrors were added; all 1,082 prior generated files stayed unchanged. No trade interaction is wired. Next: source-plan checkpoint-03.

### 2026-11-26 - Sol/Terra/Luna: A4 checkpoint-01 complete

- Sol split A4 into six checkpoints (note 144). Terra extracted 17 trade dialogue roots and 17 far children with the two name bindings. Only the two generated text-program mirrors changed; all 1,080 other generated files stayed byte-identical. ROM 8,113/8,113, no-ROM 7,720 pass / 393 skip, typecheck and build passed. Luna independently checked the source, ROM, generated hashes and handler boundary and reported PASS. No runtime trade is wired yet. Next: source-plan checkpoint-02.

### 2026-11-26 - User/Sol: A3 checkpoint-06 browser gate passed

- The user confirmed all combined browser checks pass: walking-poison blackout, Repel and Escape Rope. Luna's final independent review passed; implementation commit `f4a3fb8`. A3 is complete. A4 checkpoint-01 is next; no A4 implementation started here.

### 2026-11-26 - Sol/Terra/Luna: A3 checkpoint-06 code and review passed

- Terra implemented the source-backed blackout reconciliation; Luna found and reviewed successive repairs, then passed the final reveal-frame input handoff. ROM 8,111/8,111; no-ROM 7,719 passed / 392 skipped; typecheck and build passed. The combined live-map player gate remains before A3 closes. See note 143.

### 2026-11-25 - User/Sol: A3 checkpoint-05 Escape Rope browser check passed

- Terra completed the item gate, destination and teleport audio; Sol integrated the warp and animation; Luna independently reviewed the finished implementation and passed after source-timing repairs. Full ROM 8,088/8,088, no-ROM 7,696 pass / 392 skip, typecheck and build passed. The player noticed the twisty teleport sound after landing and confirmed it did stop. Sol matched `PlayDefaultMusic`'s wait for the remaining SFX (focused 26/26, typecheck and build passed). The player retested and said it works perfectly. Checkpoint-05 is complete at `c7254c0` + `9d1059d`. Do not plan checkpoint-06 until requested. Note 143 has the detail. The user's unrelated `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - User/Sol: A3 checkpoint-04 browser check passed

- The user played with Repel, found substantially fewer wild encounters with some still occurring, and confirmed the “REPEL's effect wore off” message. This matches the cartridge's strict lower-level gate and expiry path. Bag consumption was covered by focused tests and independent review. Checkpoint-04 is complete; stop for the user's next checkpoint decision. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-04 reviewed; browser check pending

- Sol wrote the source-backed Repel brief in note 143. Terra extracted the expiry text, implemented the field item and encounter path, and stopped editing. Luna then independently reviewed source, diff and focused tests and reported PASS with no blockers. ROM 8,049/8,049; no-ROM 7,658 pass / 391 skip; typecheck and build passed; only two generated text mirrors changed. The user's visible Repel/expiry check is next. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Claude/Grok/Sonnet: A3 checkpoint-03 complete

- Grok implemented live walking poison from note 143's revision. Claude found two blockers and Grok repaired them; a Sonnet reviewer then passed it. During the 5179 play-test the user heard a wrong poison sound. Claude fixed channel 1's sweep in `synthesizer.ts` (`pulse_sweep.test.ts`; `sfx_engine.ts`/`sound_channel.ts`/`low_health_alarm.ts` now write NR10 and trigger). The user confirmed it matches the cartridge. ROM 8,041/8,041; no-ROM 7,650 pass / 391 skip, 319 files; build `index-Dz4opVZI.js`. Next: brief A3 checkpoint-04 (Repel). The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Claude: A3 checkpoint-03 plan revised; Grok implements

- Claude re-checked the brief against the ASM and appended a plan revision to note 143. The corrections: PSNFNT's mood is `min(mood, $62)` (`.decreased`), not the ±1 drift; per-mon order needs a lazy iterator, because a faint text comes before the next mon's damage; the palette inversion is BG/window only and lasts about 5 inverted frames; blackout jumps straight to `HandleBlackOut`, with a reset shared with the battle loss but no `endTrainerBattle`. Roles for this checkpoint (user): Grok implements, Claude reviews (optionally with a separate Haiku reviewer), and the user play-tests. No code changed. Next: Grok implements note 143 → *checkpoint-03 plan revision*, then Claude reviews.

### 2026-11-25 - Sol: A3 checkpoint-03 handoff prepared

- After the checkpoint-02 stop, Sol traced `poison.asm`, the step host, field text/audio, Pikachu identity and happiness, and the blackout loader. Note 143 now briefs checkpoint-03 end to end, including source order, edge cases, verification and the two-agent review protocol. No game code or generated assets changed. The user's `context/PLAN.md` edit and untracked root files remain untouched. Next agent: claim checkpoint-03, implement only that brief, review independently, then let the user decide whether to continue A3.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-02 assets reviewed

- Terra extracted the field faint and blackout text roots and poisoned SFX in both data paths, with no live wiring. Luna independently checked the ROM text pointer, both SFX banks, the generated manifest and test inventory corrections, and reported PASS. Typecheck, focused 216/216, no-ROM 7,620 pass / 391 skip, and ROM 8,011/8,011 passed across 317 files; repeated setup kept 1,070 prior assets unchanged. Next is checkpoint-03 live poison. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Sol/Terra/Luna: A3 checkpoint-01 reviewed

- Sol planned A3 in note 143. Terra implemented the source-backed walking-poison damage and faint result helper without live wiring; Luna independently compared it with the plan and `poison.asm` and reported PASS. Focused 21/21, typecheck, no-ROM 7,620 pass / 389 skip, and ROM 8,009/8,009 passed (316 files, two workers). Next is checkpoint-02, with live text, sound, Pikachu PSNFNT and whiteout. The user's `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - User/Codex: A2 complete after TM42 browser test

- The user tested the Viridian City fisherman's TM42 gift and reported that it works. Oak's Aide's HM05 and the checkpoint-04 teaching flow were already player-verified. All five A2 checkpoints are implemented, independently reviewed where required, and visibly verified; A2 is complete (10/36 milestones). The user explicitly requested that A3 not start. The pre-existing `context/PLAN.md` edit and untracked root files remain preserved.

### 2026-11-25 - User/Codex: A2 Oak's Aide browser test passed

- The user tested Oak's Aide's HM05 gift in the browser and reported that it works. All five A2 implementation checkpoints are done. The Viridian City fisherman's TM42 gift remains the final visible check before closing A2 (note 142). The pre-existing `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - Codex/Luna: A2 checkpoint-05 reviewed; player gift test pending

- Codex planned and implemented Route2Gate Oak's Aide HM05 and Viridian City fisherman TM42 with the cartridge's text, count/event branches, item sounds and full-bag retries. A separate Sol implementer stopped without edits; Codex completed the work before Luna began. Luna independently checked the 9/10 boundary, text operand addresses, gift flags, generated data and tests, and reported PASS with no blockers (note 142).
- Typecheck, build, focused tests, full no-ROM 7,615 pass / 389 skip and ROM 8,004/8,004 passed across 315 files. Repeat setup and the generated manifest confirm only the two text-program mirrors changed; 1,070 other generated assets are unchanged. The user's visible gift play-test is next. The pre-existing `context/PLAN.md` edit and untracked root files remain untouched.

### 2026-11-25 - User/Codex: A2 checkpoint-04 browser test passed

- The user tested the machine teaching flow in the browser and reported that it works. Checkpoint-04 is closed after Terra's implementation and Luna's independent PASS (`c397d2e`, note 142). A2 remains open; next, brief Oak's Aide and remaining machine gifts. The user's `context/PLAN.md` edit and root files remain untouched.

### 2026-11-25 - Codex/Terra/Luna: A2 checkpoint-04c reviewed; play-test pending

- Integrated the real bag/party/shared LearnMove action, success-only TM consumption and starter happiness, and source-backed denied audio. The new sound has two generated mirrors; the manifest confirms all 1,070 prior generated files unchanged. Typecheck, focused 149/149, no-ROM 7,609 pass / 389 skip, ROM 7,998/7,998, build, repeat setup and diff check passed. Details and a TM34/HM05 player path are in note 142.
- Terra formally completed before Luna began. Luna independently checked the source and real bag paths, reran typecheck, focused (148 pass / 1 skip), both full suites, build and generated manifest, and passed with no blockers. The visible player play-test remains pending before checkpoint-04 closes. The user's `context/PLAN.md` edit and root files remain untouched.

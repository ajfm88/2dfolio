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

**Last updated:** 2026-12-05 (local) · **Phase:** **B2 (Cerulean) is complete** (DECISIONS #187; 14 of 36 milestones): the user's closing walkthrough passed 2026-12-05. **Now: the attack move animations** (#94, #184, #186), note 203; checkpoints 01a–03 are complete (155 of 202 IDs play under ON). **Next: Claude briefs checkpoint-04.** Luna implements, Grok reviews, the user play-tests.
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

## 📍 Where things stand — updated 2026-12-04 (B2 checkpoint-06 complete)

### Setup — done

| Item | State |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (339 JSON) + `game/static/` (545 PNG, 8 tilemaps, 339 JSON), 1,231 generated files total (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-11-17** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `53ad85ca` (was `d85a6176`, +39: Android storage, launcher config, CI), `oldamber` main `268d571f` (unchanged), `engine` main `248eaad2` (was `1986dd93`, +6: Zig compatibility, lint), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | 339 JSON → `data/`; static 545 PNG + 8 tilemaps + 339 JSON mirror (1,231 generated files, as of move animations checkpoint-01b). A4 checkpoints 05a–b added the trade-movie data. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **Move animations checkpoint-03 (2026-12-05).** ROM 8,792/8,792; no-ROM 8,256 pass / 536 skip across 378 files. Typecheck and build clean. Both suites passed with `--maxWorkers=2`; setup is idempotent. |

### What the game has today (upstream audited 2026-09-22, plus every slice since)

| Area | State |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime data path | ✅ **No ROM** (R1b): the browser loads only `static/` via plain `fetch()` / `<img>`. Upstream's upload gate is deleted; the bundle has no gate code |
| Vite | `publicDir: 'static'`, `base: '/'`, `appType: 'mpa'` (missing file = real 404). Tab title **PKMN** |
| Background tabs | ✅ keeps running unfocused — logic + music (worker ticker, DECISIONS #27). User-verified |
| Maps | **12 playable**: PalletTown, RedsHouse1F/2F, BluesHouse, OaksLab, Route1, Route22, ViridianCity, ViridianPokecenter, ViridianMart, ViridianSchoolHouse, ViridianNicknameHouse. **+7 playable through the debug warps since V1b:** Route2, Route2Gate, Route2TradeHouse, DiglettsCaveRoute2, ViridianForest, ViridianForestSouthGate/NorthGate, with music, palette and Pikachu. **Since V1e the walking path is open:** Viridian → Route 2 → the Forest, once the old man's demo is done. **+5 since V2a:** PewterCity, PewterPokecenter, PewterMart, PewterNidoranHouse, PewterSpeechHouse, reached from Route 2's north edge. **+3 since V3 checkpoint-01:** Museum1F, Museum2F, PewterGym (27 maps). Museum and Gym doors now reachable; the Museum ticket (checkpoint-02a) is closed; the Old Amber and the 2F hiker (checkpoint-02b) are closed; fossil pop-ups (checkpoint-02c) are closed; Brock's talk and battle (checkpoint-03b) are closed. Checkpoint-05 awards the Boulder Badge and TM34 (closed). **+1 since V3 checkpoint-04:** Route3 (28 maps), reached by the debug warp at (4,9). Pewter's east connection to Route3 is open once Brock is beaten; before that the guide still blocks the walk. Route4 stays unextracted and unnamed, so Route3's north edge is the native tree border. **V4 checkpoint-02 wires DiglettsCave and DiglettsCaveRoute11 (30 runtime-wired maps).** Dungeon2 music, CAVE palette, ladders, the gambler program, CAVERN land pairs and the failed Route11 exits are in. User-verified 2026-11-10 (note89 ?21). Route11 outdoors is not extracted. **+2 since B1 checkpoint-01 (32 maps):** Route4 (Route 3 ↔ Route 4 connected; the east edge to the unextracted Cerulean is a border) and MtMoonPokecenter; player-verified 2026-11-29. **+2 since checkpoint-03 (34 maps): MtMoon1F and MtMoonB1F** (Route 4's doors lead in; B1F's exit returns to Route 4 east; player-verified 2026-11-29); **+1 since checkpoint-04 (35 maps): MtMoonB2F** (three Rockets, HP Up, TM01, hidden Moon Stone and Ether; the full walk through Mt. Moon works; the Super Nerd and fossils are inert, so the fossil gap blocks the cartridge's path to the exit until checkpoint-05; player-verified 2026-11-29 with No-Clip past the fossils); the Magikarp salesman sells his Magikarp since checkpoint-02b (player-verified 2026-11-29). **+3 since B2 checkpoint-01 (38 maps): CeruleanCity, CeruleanPokecenter, CeruleanMart** (Route 4 ↔ Cerulean connected; the rival and Rocket thief inert until checkpoint-03; other doors fail safely; player-verified 2026-12-02). **+2 since checkpoint-02a (40 maps): CeruleanTrashedHouse and CeruleanBadgeHouse** (the hole into the Rocket's yard, the badge list, the north door to the hidden Rare Candy; player-verified 2026-12-02). **+2 since checkpoint-02b (42 maps): BikeShop and CeruleanMelaniesHouse** (player-verified 2026-12-02). **+1 since checkpoint-04 (43 maps): CeruleanGym** (Misty; player-verified 2026-12-03). **+1 since checkpoint-05 (44 maps): Route24** (Nugget Bridge, Damian; Cerulean ↔ Route 24 connected; player-verified 2026-12-03). **+2 since checkpoint-06 (46 maps): Route25 and BillsHouse** (Route 24 ↔ Route 25 connected; nine trainers, TM19, hidden Ether/Elixer; Bill-as-Pokémon talks and the PC shows its monitor text, the rest of Bill's event is checkpoint-07; player-verified 2026-12-04). |
| Warps | ✅ since V1b: the player keeps their facing through warps, as in the ASM; Pikachu appears where Yellow's spawn states put it (`pikachu/pikachu_spawn.ts`) |
| Demo gates | ✅ **Gone since V1e**: the invented Viridian text and Route 22's fake Blue. A test fails if "demo" appears anywhere in `data/game_text.json` or `data/maps/*.json` |
| Viridian old men | ✅ **since V1e, as `scripts/ViridianCity.asm` runs them** (`story/viridian_city.ts`): the sleeping man's push-back; the forced demo after the Pokédex (fails, walk-away, Pikachu steps aside); the Mart spawning the walking old man and his repeatable demo (caught); the locked Gym door (hop down the ledge). The city's `wViridianCityCurScript` is saved (`mapScripts`), which keeps the Gym-door quirk (DECISIONS #34). User-verified |
| Route 22 | no NPCs (the rivals are I1). Its gate door leads to the unextracted `Route22Gate` and fails gracefully |
| Wild data | 57 `wild/*.json` |
| Music | **46** tracks extract; A5c3e checkpoint-02 removes the invalid `pokefluteinbattle` music entry (the real streams are unused SFX data) |
| SFX | **87** SFX JSON files (38 are cry00–cry25; counted 2026-12-04, B2 07a added `switch`); **33** preloaded by the field, with battle sounds loaded by the battle session. The title now plays `intro_crash` and `intro_whoosh`; the star plays `shooting_star` (checkpoint-09, reviewed and user-verified, note 120 §11). Every field request is `Audio1_PlaySound`: the current music's bank picks the file through `SFX_FILES` (V5g1; Audio 3's `save_3`, `turn_on_pc_3`, `enter_pc_3`), the header walk sets priority and two SFX play at once on different channels (V5g2), and the call sites match the cartridge on today's maps: door sound by tile, `SFX_LEDGE`, the Town Map's `SFX_TINK`, text sounds through `TEXT_SOUND_IDS` (V5g3). The battle's sounds and text sounds use the same table. The title preloads clips 1 and 11. Startup preloads clips 4, 11, 17, 28, 35, 37 and 40 (battle, status screen, Bill's PC). Pokémon cries play with their waits in battle (checkpoint-03), in Oak's speech, the Nidoran/Spearow houses, the Pokécenter Chansey, the status screen (starter: clip 17) and the Pokédex data page and side-menu CRY (checkpoint-04); all reviewed and user-verified (note 140 §8.15–§8.16, §8.25–§8.26). Bill's PC plays regular cries for deposit, withdraw and release, with their waits, and the starter's clips 28/35/40 (checkpoint-05, reviewed PASS, note 140 §8.34). Still not in: the field party's `SFX_SWAP` (J2) |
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

**B2 (Cerulean) is complete** (2026-12-05, #187); the user's closing walkthrough passed. **The move animations (note 203) are in progress:** checkpoints 01a, 01b, 02 and 03 are complete and player-verified, and 155 of 202 animation IDs play under ON. Next: Claude briefs checkpoint-04. The B2 detail below is kept for reference.

**B2 (Cerulean): checkpoints 01–07c complete** (2026-12-04; note 182, DECISIONS #183): eight checkpoints, the same bar and roles as B1. Checkpoints 01 (Cerulean City, its Pokécenter and Mart), 02a (the Trashed House, the Badge House), 02b (the Bike Shop, Melanie's house), 03 (the rival and the Rocket thief), 04 (the Gym and Misty), 05 (Route 24 and Nugget Bridge) and 06 (Route 25 and Bill's house map) are player-verified. Checkpoint-07 is split into 07a (Pikachu's assets and emotions; complete, §36–§39), 07b (the live event; complete, player-verified, §40–§43) and 07c (the Eevee list; complete, player-verified, §44–§47). Only the closing walkthrough remains. The Trashed House door guard moves only for Bill's S.S. Ticket (checkpoint-07) or the Rocket. B1 closed after the user's walkthrough (#182; note 151 holds its full log).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- the evolution screen is upstream's stand-in: no music or cries; owner E2;
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- PP Up in the field;
- Safari Ball's field USE (F2).

Roles for B1 were (DECISIONS #180): Claude briefs and closes out; Sol implements; Grok reviews; the user does the browser gate. The user kept them for B2 (#183). The user keeps a verified save backup in the untracked root `pkmn-save.txt` (refreshed 2026-12-04 on Route 25; the Nov 30 Mt. Moon copy is `pkmn-save-2026-11-30.txt`). Agents test on spare ports such as 5179, never 5173.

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
| — | ~~Brief B2 checkpoint-04~~ | Done 2026-12-03 (note 182 §24; prompts `notes/191`/`192`). |
| — | ~~B2 checkpoint-04~~ | Done 2026-12-03 (note 182 §24–§27): Cerulean Gym and Misty; player-verified. |
| — | ~~Brief B2 checkpoint-05~~ | Done 2026-12-03 (note 182 §28; prompts `notes/193`/`194`). |
| — | ~~B2 checkpoint-05~~ | Done 2026-12-03 (note 182 §28–§31): Route 24 and Nugget Bridge; player-verified. |
| — | ~~Brief B2 checkpoint-06~~ | Done 2026-12-04 (note 182 §32; prompts `notes/195`/`196`). |
| — | ~~B2 checkpoint-06~~ | Done 2026-12-04 (note 182 §32–§35): Route 25 and Bill's house map; player-verified. |
| — | ~~Brief B2 checkpoint-07~~ | Done 2026-12-04: split into 07a/07b/07c (note 182 §36, DECISIONS #185); 07a briefed (prompts `notes/197`/`198`). |
| — | ~~B2 checkpoint-07a~~ | Done 2026-12-04 (note 182 §36–§39): Pikachu's Bill's-house movement programs, emotions 23/27/31/32, clips 9/19/26, `switch`; Grok PASS 8/8 mutations. |
| — | ~~Brief B2 checkpoint-07b~~ | Done 2026-12-04 (note 182 §40; prompts `notes/199`/`200`). |
| — | ~~B2 checkpoint-07b~~ | Done 2026-12-04 (note 182 §40–§43): Bill's event and the S.S. Ticket; Nemotron PASS 11/11; player-verified after Claude's gate fix (Bill-Pokémon drawn on entry). |
| — | ~~Brief B2 checkpoint-07c~~ | Done 2026-12-04 (note 182 §44; prompts `notes/201`/`202`). |
| — | ~~B2 checkpoint-07c~~ | Done 2026-12-04 (note 182 §44–§47): Bill's Eevee list on his PC; opencode PASS 8/8 mutations; player-verified. |
| — | ~~B2 closing walkthrough~~ | Done 2026-12-05: the user's run passed; **B2 closed** (#187). |
| — | ~~Plan + brief move animations 01a~~ | Done 2026-12-05: note 203 approved with §6's defaults; 01a briefed (§7; prompts `notes/204`/`205`). |
| — | ~~Move animations checkpoint-01a~~ | Done 2026-12-05 (note 203 §7–§10): all 202 animation IDs and every table extracted; Luna, repaired once (§8.1); Grok PASS; Claude added 5 terminator witnesses. |
| — | ~~Brief move animations checkpoint-01b~~ | Done 2026-12-05 (note 203 §11; prompts `notes/207`/`208`). |
| — | ~~Move animations checkpoint-01b~~ | Done 2026-12-05 (note 203 §11–§14): `move_sounds.json` (166 raw rows), 43 Audio 2 battle SFX (incl. `peck`, which the brief missed), `MOVE_SFX_FILES`; Luna; Grok PASS (its one finding a false positive). |
| — | ~~Brief move animations checkpoint-02~~ | Done 2026-12-05 (note 203 §15; prompts `notes/209`/`210`). |
| — | ~~Move animations checkpoint-02~~ | Done 2026-12-05 (note 203 §15–§18): the interpreter core; 121 animation IDs play under ON; the `$F0` palette fix; Luna; Grok PASS 12/12 mutations; player-verified. |
| — | ~~Brief move animations checkpoint-03~~ | Done 2026-12-05 (note 203 §19; prompts `notes/211`/`212`). |
| — | ~~Move animations checkpoint-03~~ | Done 2026-12-05 (note 203 §19–§22): the four BG palettes, FlashScreenLong, ShakeScreen, water droplets; 155 IDs play under ON; Luna; Grok PASS; player-verified. |
| 0 | **Brief move animations checkpoint-04 — START HERE** | Claude writes note 203 §23 and prompts `notes/213` (Luna) / `notes/214` (Grok), same bar and roles. Scope: note 203 §2 item 5, the mon-picture effects (wire the ported 08b routines as commands; port slide up/half off/down-and-hide, move horizontally/reset, both blinks, squish, bounce, shake back and forth, enemy HUD shake), plus CallWithTurnFlipped (§15.3.6). Recompute the gate from the data before writing the brief; Tackle and Quick Attack go live here. Name real moves in the brief only after checking their rows in `data/moves/animations.asm` (§22: the §19 Thunderpunch example was wrong). |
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

### 2026-12-05 - Luna/Grok/Claude/User: move animations checkpoint-03 complete; end of day

- Luna ported the four BG palettes (the SGB C byte on CGB), FlashScreenLong (SGB table, 2/1/1-frame delays, 48 frames), ShakeScreen (b = 8) and the water droplets (X carries over, 138 frames). The gate is 155 IDs (note 203 §20).
- Grok PASS, 12 mutations (§21). Its one "miss" was false: Claude re-ran it, and checkpoint-02 tests catch it. Luna correctly found that the brief's Thunderpunch example had no nested flash; 12 real IDs do (§22).
- Claude re-ran the gates: ROM 8,792/8,792; no-ROM 8,256 pass / 536 skip, 378 files; setup unchanged. The user's play-test passed.
- **Next: Claude briefs checkpoint-04** (mon-picture effects plus CallWithTurnFlipped; queue row 0).

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-02 complete

- Luna ported the interpreter core (note 203 §16): special-effect dispatch with `$E1`/`$FE`, both move-sound points (Growl/Roar add to the cry's modifiers), tileset 1, every per-ID routine, and the CGB's SGB-branch palettes (`wAnimPalette` `$F0`, the trade movie's `$F0`). The gate is computed from the data: 121 IDs now animate.
- Grok PASS, 12/12 mutations (§17). Claude re-ran the gates: ROM 8,778/8,778; no-ROM 8,242 pass / 536 skip, 377 files; setup unchanged (§18).
- The user's play-test passed. Their question about Route 25's striped patch south of Bill's house: it is a dock tile, not grass, as on the cartridge.
- **Next: Claude briefs checkpoint-03** (screen and palette effects).
- Claude briefed checkpoint-03 (note 203 §19; prompts `notes/211`/`212`): seven effects, gate 155.

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-01b complete

- Luna extracted MoveSoundTable (166 raw rows) and the 43 Audio 2 battle sounds the moves use, plus `MOVE_SFX_FILES` (note 203 §12). She found that the brief's list missed `SFX_Peck` and added it from the source.
- Grok PASS, 8 mutations (§13). Its one finding (the setup `SFX_NAMES` list unchecked) was false: Claude re-ran the mutation and `sfx_jingles.test.ts` catches it (§14).
- Gates: ROM 8,756/8,756; no-ROM 8,220 pass / 536 skip, 376 files; typecheck, build, diff-check; setup idempotent with 44 + 44 new generated files. Nothing changes in play.
- **Next: Claude briefs checkpoint-02** (the interpreter core, the `$F0` fix, a player gate).
- Claude briefed checkpoint-02 (note 203 §15; prompts `notes/209`/`210`). A census of the data puts 121 IDs in the gate set; CallWithTurnFlipped moves to 04 (only special effects call it).

### 2026-12-05 - Luna/Grok/Claude: move animations checkpoint-01a complete (`c1e7cd2`)

- Luna extracted the whole animation data (note 203 §8). Claude's pre-review caught 15 deleted old test witnesses (§8.1). Luna restored them (`notes/206`, §8.2), +23 net tests.
- Grok first returned a gate re-run instead of a review. On a follow-up it reviewed properly: PASS, 8 mutations (§9), with one low finding (an unwitnessed terminator guard). Claude added five terminator rows (§10).
- Gates: ROM 8,703/8,703; no-ROM 8,216 pass / 487 skip, 375 files; typecheck, build, diff-check; setup idempotent. Nothing changes in play.
- **Next: Claude briefs checkpoint-01b** (move sounds).

### 2026-12-05 - Claude: move-animation plan (note 203) while the user walks B2

- The user is playing B2's closing walkthrough. The result isn't in yet, and B2 stays open until it passes.
- The user settled the move animations' bar and roles first (#186): frame-exact; Luna (extra high) implements, Grok reviews.
- Claude traced `animations.asm` and the data and wrote note 203: 202 IDs, 39 special-effect commands, ~43 new battle SFX plus `MoveSoundTable`. There are 9–10 checkpoints, and IDs go live as their parts land (the gate set).
- **Finding:** on CGB, Yellow sets `wOnSGB` = 1, so `wAnimPalette` is `$F0`. The live poof, ball and trade OAM use `$E4`. Checkpoint-02 fixes it, with a player check.
- **The user's B2 closing walkthrough passed** ("all of the walkthrough passed"). Claude closed B2: PLAN (B2 ✅), DECISIONS #187, CLAUDE.md, PROJECT, STATUS. 14 of 36 milestones.
- The user approved note 203 with §6's defaults (the palette fix in 02; the SameBoy measurement in 06). Claude briefed checkpoint-01a (note 203 §7) and wrote the prompts `notes/204` (Luna) and `notes/205` (Grok).
- **Next:** the user sends 204 to Luna, then 205 to Grok; Claude then re-runs the gates and closes 01a out.

### 2026-12-04 - Sol/opencode/Claude/User: B2 checkpoint-07c complete; end of day

- Sol implemented Bill's Eevee list (BillsHousePokemonList): the LEFT_BILLS_HOUSE_AFTER_HELPING branch of `BILLS_HOUSE_PC` (`story/hidden_events.ts`), script commands `saveScreenBuffer2`/`restoreScreenBuffer2`/`displayPokedex`, and `main.ts`'s `field_pokedex`/`field_pokedex_return` states reusing `PokedexMenu.showData`. **Sol did not write §45** (reported in chat only); §47 records what changed instead.
- opencode reviewed with `notes/202`: PASS, 8/8 mutations (§46).
- Claude re-ran every gate: ROM 8,675/8,675; no-ROM 8,212 pass / 463 skip, 375 files; typecheck, build, `git diff --check` clean; setup changes nothing. Fixed style only: an unindented line, a duplicate `audio_flags` import, a trailing space in §46. Close-out §47.
- **The user passed the whole §44.5 player gate.** Checkpoint 07 (a/b/c) is done; every B2 checkpoint is complete.
- Save backups unchanged: `pkmn-save.txt`, `pkmn-save-2026-12-04-before-bill.txt`, `pkmn-save-2026-11-30.txt` (untracked user data, never touch or commit).
- **Next: the user's B2 closing walkthrough (note 182 §2 item 8).** No prompt needed. When it passes, Claude closes B2: PLAN (B2 ✅, 14/36), DECISIONS (a closing entry like #182), CLAUDE.md *Where things stand*, PROJECT, STATUS. Then Claude plans the attack move animations (#94, #184).

### 2026-12-04 - Sol/Grok/Nemotron/Claude/User: B2 checkpoints 07a and 07b complete; end of day

- Sol implemented Pikachu's Bill's-house assets and emotions (note 182 §37); Grok PASSED (§38), 8/8 mutations caught, and appended cleanly (insertions only).
- Claude re-ran the gates: ROM 8,645/8,645; no-ROM 8,183 pass / 462 skip, 372 files; setup idempotent (295 JSON, 544 PNGs, 1,142 files). Claude fixed a trailing blank line both missed and the static-export test title (§39), and updated the count lines.
- No player gate: nothing changes in normal play. The faces and cries are first seen at 07b's gate.
- Claude then briefed 07b (§40): `BillsHouse_Script` 0–9, the cell separator, the S.S. Ticket and guard swap, Bill 2 and `Route25ToggleBillsScript`. Engine pieces: the "?" emote, Pikachu's face from a map script, an unguarded Pikachu program call, the saved `BIT_PIKACHU_MAP_SCRIPT_ACTIVE` (it also gates the poison step, so the Pewter Pokécenter changes too) and a Route 25 load latch. Prompts `notes/199`/`200`.
- The user sent 199 to Sol (§41) and 200 to Nemotron, which reviewed in Grok's role: PASS, 11/11 mutations (§42). Claude re-ran the gates: ROM 8,664/8,664; no-ROM 8,201 pass / 463 skip, 374 files; setup idempotent (545 PNGs, 1,143 files); no whitespace errors. Close-out §43; count lines updated.
- **Player gate: Bill-Pokémon was invisible during Pikachu's entry sequence** (screens 2026-12-04). Script 0's two UpdateSprites used the font-loaded variant, which updates only Pikachu; Claude switched them to the plain UpdateSprites (`fontLoaded: false`, as `pewter_city.ts`) and added a live test without the rig's sprite refresh (fails on the old code). ROM 8,665/8,665; no-ROM 8,202 pass / 463 skip. The user then passed the whole §40.6 gate.
- Backlog note 57:522 (Bill's half) is resolved.
- The user's save was backed up again from Chrome's storage files (Route 25 (44,6) after Bill, 2.07 h). **Three untracked root save backups now, all user data, never touch or commit:** `pkmn-save.txt` (latest), `pkmn-save-2026-12-04-before-bill.txt` (Route 25 before Bill's event) and `pkmn-save-2026-11-30.txt` (Mt. Moon). Future prompts should name all three.
- Claude then briefed 07c (§44): the PC's Eevee list, reusing the catch's Pokédex page and the blackboard's menu loop; cartridge details pinned: the cursor returns on the viewed species, menu order is internal ID ($66–$69), and the species is marked SEEN after its page. Prompts `notes/201`/`202` (the review prompt is reviewer-neutral).
- The user then sent 201 to Sol and 202 to opencode (next entry).

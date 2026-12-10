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

**Last updated:** 2026-12-09 (local) · **Phase:** **C1 (Vermilion) is complete** (DECISIONS #194; 15 of 36 milestones): the user's closing walkthrough passed 2026-12-08. The overworld tile animation (note 245) and Pallet's Route 21 strip (note 249) are done and player-verified. **Next: plan C2 (the S.S. Anne).**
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
| Vite | `publicDir: 'static'`, `base: '/'`, `appType: 'mpa'` (missing file = real 404). Tab title **🎮 Pokémon Yellow 🟡** with a Poké Ball favicon (the user, 2026-12-09) |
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

**The overworld tile animation (water, flowers) is briefed** (2026-12-08, note 245, DECISIONS #195): one checkpoint; Luna (max) implements (`notes/246`), Grok (high) reviews (`notes/247`). Next: hand `notes/246` to Luna. Then plan C2.

**C1 (Vermilion) is complete** (2026-12-08, DECISIONS #194; note 231): all six checkpoints and the user's closing walkthrough passed. The C1 detail below is kept for reference.

C1 ran under DECISIONS #192/#193. The bar is B2's. The roles are a trial the user is happy with: Claude plans and briefs; a Haiku subagent implements, at max effort for complex checkpoints, extra high for somewhat complex ones and high for simple ones; a Sonnet subagent at medium effort reviews; Claude closes out and commits; the user only does the player gates. Prompts are kept in `notes/232`–`239`. Copy the last pair, `notes/238`/`239`, for each new checkpoint. If the auto-mode check refuses mutations on the real tree, the reviewer mutates a scratch copy of `game/`. Checkpoints 01–04 are complete and player-verified: Route 5 and its gate, the Underground Path, Route 6, Vermilion City with its Pokécenter and Mart, and the three small houses with the Old Rod. **Checkpoint-05 (the Fan Club) is briefed** (note 231 §19; prompts `notes/240`/`241`). For it the user switched the roles (#193): **Luna (max) implements, Grok (medium) reviews**. The photo PRINT's printer session is parked to J2 (§19.5). Luna implemented it (§20), Grok PASSed it (§21), and Claude closed Grok's four low findings (§22). The user's player gate passed and it is committed. **Checkpoint-06 (the Bicycle) is briefed** (§23; prompts `notes/242`/`243`; Luna max, Grok medium); it stays in C1 as one checkpoint. Luna implemented it (§24). Grok FAILed it on two early sprite reloads (§25). Claude repaired all four findings (§26). The tree is uncommitted. Grok's re-review PASSed (§27; its low finding is parked to J2, §28). The user's player gate passed and it is committed. **Next: the user's C1 closing walkthrough** (note 231 §2 item 7): Cerulean → Route 5 → Underground → Route 6 → Vermilion, every building, the Bike Voucher, the Bicycle. Then checkpoint-06 (the Bicycle) and the closing walkthrough. **After C1: overworld water and flower tile animation** (the user, 2026-12-07). The suspected lost Vermilion save was a false alarm; the user resolved it (2026-12-08).

**B2 (Cerulean) is complete** (2026-12-05, #187); the user's closing walkthrough passed. **The move animations (note 203) are complete** (#191; closing battles passed 2026-12-07): checkpoints 01a, 01b, 02 and 03 are complete and player-verified. 04a is complete (note 203 §27), and 182 of 202 animation IDs play under ON. 04b is complete too (§28–§31, Grok PASS), and so is 05 (§32–§35, Grok PASS): 199 of 202 IDs play under ON. 06 is complete too (§36–§42): the wavy screen. It FAILed its first review on Claude's brief, was repaired, and then passed. **All 202 IDs play under ON.** **The user's play-test of 04a, 04b, 05 and 06 passed (2026-12-07).** 06b (the SameBoy measurement) is complete too (§43–§51). The merged, lean checkpoint-07 (#190) is complete (§52–§55), and the user's closing battles passed. **Next: brief C1 (Vermilion).** When the user is away, reviews go to a Claude Haiku subagent (high effort) instead of Grok or Nemotron. Luna's browser smoke is always time-boxed to about 30 minutes, with no walking for random encounters. The B2 detail below is kept for reference.

**B2 (Cerulean): checkpoints 01–07c complete** (2026-12-04; note 182, DECISIONS #183): eight checkpoints, the same bar and roles as B1. Checkpoints 01 (Cerulean City, its Pokécenter and Mart), 02a (the Trashed House, the Badge House), 02b (the Bike Shop, Melanie's house), 03 (the rival and the Rocket thief), 04 (the Gym and Misty), 05 (Route 24 and Nugget Bridge) and 06 (Route 25 and Bill's house map) are player-verified. Checkpoint-07 is split into 07a (Pikachu's assets and emotions; complete, §36–§39), 07b (the live event; complete, player-verified, §40–§43) and 07c (the Eevee list; complete, player-verified, §44–§47). Only the closing walkthrough remains. The Trashed House door guard moves only for Bill's S.S. Ticket (checkpoint-07) or the Rocket. B1 closed after the user's walkthrough (#182; note 151 holds its full log).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- the evolution screen is upstream's stand-in: no music or cries; owner E2;
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- PP Up in the field;
- Safari Ball's field USE (F2).

Roles for B1 were (DECISIONS #180): Claude briefs and closes out; Sol implements; Grok reviews; the user does the browser gate. The user kept them for B2 (#183). The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-08 after C1 checkpoint-04. On 2026-12-08 the user had the older backups deleted. Agents test on spare ports such as 5179, never 5173.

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
| — | ~~Brief move animations checkpoint-04~~ | Done 2026-12-06: split into 04a/04b (#188); 04a briefed (note 203 §23; prompts `notes/213`/`214`). |
| — | ~~Move animations checkpoint-04a~~ | Done 2026-12-06 (note 203 §23–§27): 22 mon-picture effects (31 ported in all), CallWithTurnFlipped, the three tile-ID lists, ball HIDEPIC/SHOWPIC through PlayAnimation; 182 IDs play under ON; Luna; Haiku-subagent review FAIL on tests, then Luna's fixes (§26) and Claude's re-run passed. Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-04b~~ | Done 2026-12-06 (note 203 §28; prompts `notes/215`/`216`). |
| — | ~~Move animations checkpoint-04b~~ | Done 2026-12-06 (note 203 §28–§31): the enemy HUD shake `$A9`; the `$9B20` transfer, per-map CGB attributes, SCX from `hSCX`; 183 IDs play under ON; Luna; Grok PASS (one test gap, which Claude closed). Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-05~~ | Done 2026-12-06 (note 203 §32; prompts `notes/217`/`218`). |
| — | ~~Move animations checkpoint-05~~ | Done 2026-12-06 (note 203 §32–§35): the OAM object effects `$E2`/`$ED`/`$EC`/`$E7`/`$E6`; six ROM tables (DeltaXs 128 bytes, the Petal Dance overrun kept); 199 IDs play under ON; Luna; Grok PASS (one low test gap at `$CD3D`, which Claude closed). Player gate passed 2026-12-07. |
| — | ~~Brief move animations checkpoint-06~~ | Done 2026-12-06 (note 203 §36; prompts `notes/219`/`220`). |
| — | ~~Move animations checkpoint-06~~ | Done 2026-12-07 (note 203 §36–§42): the `$D8` wavy screen. 143 frames (127 visible scans; the pointer steps by 2); rows Psychic/Night Shade 191, Psywave 223; per-line BG SCX in the renderer; **202 of 202 IDs play under ON**. Luna; Grok FAIL on Claude's brief (§38), repaired (§40), Grok PASS (§41). Player gate passed 2026-12-07. |
| — | ~~Move animations checkpoint-06b~~ | Done 2026-12-07 (note 203 §43–§51): the pinned-SameBoy probe and fixture of the ROM's wavy screen. It confirmed the frame model and found the wave one frame late, now fixed (frames 7–133; VBlank 134 missed). The line-level SCX is parked to J2 (#189). Luna; Grok FAIL ×1 (§47), repaired (§49), Grok PASS (§50). |
| — | ~~Move animations checkpoint-07 + closing battles~~ | Done 2026-12-07 (note 203 §52–§55): the all-IDs sweep, caller audit and OFF check (Grok PASS); the user's closing battles passed. The slice is closed (#191). |
| — | ~~Plan C1 + brief checkpoint-01~~ | Done 2026-12-07: note 231 (7 checkpoints), #192 (B2's bar; Haiku subagent implements, Sonnet subagent reviews); prompts `notes/232`/`233`. |
| — | ~~C1 checkpoint-01~~ | Done 2026-12-07 (note 231 §3–§6): Route 5, Route5Gate, UndergroundPathRoute5; the Saffron guard, the RICKY trade; Haiku (max), Sonnet PASS; player-verified. ROM 8,892/8,892; no-ROM 8,345 pass / 547 skip, 387 files. |
| — | ~~C1 checkpoint-02~~ | Done 2026-12-07 (note 231 §7–§10): the Underground Path and Route 6, the Route 6 guard; Haiku (xhigh), Sonnet PASS; player-verified. ROM 8,932/8,932; no-ROM 8,379 pass / 553 skip, 390 files. |
| — | ~~Brief C1 checkpoint-03~~ | Done 2026-12-07 (note 231 §11; prompts `notes/236`/`237`). |
| — | ~~C1 checkpoint-03~~ | Done 2026-12-07 (note 231 §11–§14): Vermilion City, its Pokécenter and Mart; Haiku (max), Sonnet PASS; player-verified. ROM 8,980/8,980; no-ROM 8,424 pass / 556 skip, 391 files. |
| — | ~~Brief C1 checkpoint-04~~ | Done 2026-12-07 (note 231 §15; prompts `notes/238`/`239`). |
| — | ~~C1 checkpoint-04~~ | Done 2026-12-08 (note 231 §15–§18): the three small houses and the Old Rod gift; Haiku (high), Sonnet PASS; player-verified. ROM 9,008/9,008; no-ROM 8,448 pass / 560 skip, 393 files. |
| — | ~~Brief C1 checkpoint-05~~ | Done 2026-12-08 (note 231 §19; prompts `notes/240`/`241`); the printer session parked to J2 (§19.5). |
| — | ~~C1 checkpoint-05~~ | Done 2026-12-08 (note 231 §19–§22): the Pokémon Fan Club; player-verified. Luna (max) PASS (§20); Grok (medium) PASS with four low findings, all closed by Claude (§22). ROM 9,035/9,035; no-ROM 8,469 pass / 566 skip, 396 files. |
| — | ~~Brief C1 checkpoint-06~~ | Done 2026-12-08 (note 231 §23; prompts `notes/242`/`243`). |
| — | ~~C1 checkpoint-06~~ | Done 2026-12-08 (note 231 §23–§28): the Bicycle; player-verified. Grok's re-review PASSed (§27). Luna (max) §24; Grok FAIL §25; Claude's repair §26. ROM 9,077/9,077; no-ROM 8,510 pass / 567 skip, 397 files. |
| — | ~~C1 closing walkthrough~~ | Done 2026-12-08: the user's run passed; **C1 closed** (#194). |
| — | ~~Plan + brief tile animation~~ | Done 2026-12-08: note 245 (one checkpoint), #195 (Luna max / Grok high); prompts `notes/246`/`247`. |
| — | ~~Tile animation checkpoint-01~~ | Done 2026-12-09 (note 245): Luna §2; Grok FAIL §3; repaired §4–§5; Grok PASS §6; §7; player-verified. |
| — | ~~Pallet's south edge (Route 21 strip)~~ | Haiku subagent (max) implemented it (note 249 §2; Claude finished M6–M9 and the evidence). ROM 9,132/9,132; no-ROM 8,557 pass / 575 skip. Done 2026-12-09 (note 249, #196): Haiku (max) §2, Grok PASS §3; player-verified. ROM 9,132/9,132; no-ROM 8,557 pass / 575 skip, 403 files. |
| 0 | **Plan C2 (the S.S. Anne)** | **Next.** Ask the user for the roles first. Search `notes/57-findings-backlog.md` for C2 (incl. the connection `curMapLoaded2` bug). |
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

### 2026-12-09 - Claude: tile animation and Pallet's south edge closed
- The user's player gates passed for the tile animation (note 245) and the Route 21 strip (note 249). Committed. CLAUDE.md's baseline and PNG count (550) refreshed.
- The user edited `game/index.html` (title, favicon, meta, a hard-coded `#touch-controls` block); reviewed, left uncommitted for the user.
- Next: plan C2; ask the user for the roles first.

### 2026-12-08 - Claude: tile animation briefed
- The user set the roles: Luna (max) implements, Grok (high) reviews (#195).
- Claude read `UpdateMovingBgTiles`, `LoadTilesetHeader`, the tileset headers and every `hTileAnimations` writer, and wrote note 245 (one checkpoint, defaults in §1.4) and prompts `notes/246`/`247`.
- Next: hand `notes/246` to Luna.
- Luna (max) implemented checkpoint-01 (note 245 §2): PASS; ROM 9,095/9,095; no-ROM 8,525 pass / 570 skip. The tree is uncommitted. Next: Grok (high) reviews with `notes/247`, then the player gate (§1.6).
- Grok FAIL (§3): the field evolution restore, item-use party menus, the START submenu, two test gaps. Claude fixed the evolution line; a Sonnet subagent (high, at the user's request) repaired the rest (§4): ROM 9,112/9,112; no-ROM 8,542 pass / 570 skip. Claude added finding 5's test and backlogged the CANCEL gap to J2 (§5). Next: Grok re-review with `notes/248`, then the player gate.
- Grok re-review PASS (§6); Claude closed its low test gap (§7). ROM 9,113/9,113; no-ROM 8,543 pass / 570 skip. Next: the user's player gate (§1.6), then commit.
- The user found the Fan Club chairman's "<PLAYER> received a ___!" printing a blank: `story/pokemon_fan_club.ts` printed `BikeVoucherText` without its `stringBuffer` binding (the voucher itself was given). Claude added the binding and a test assertion; an audit found no other field script missing one. Vermilion's music checked: `songs.asm` mapping, ID `$D0`/bank 2 and all 303 reachable commands match the ASM; no fix needed. The Fan Club fix commits separately after the tile gate.

### 2026-12-07 - Claude: C1 planned; autonomous roles trial
- The user set C1's bar (B2's) and new roles (#192): Claude plans, a Haiku subagent implements, a Sonnet subagent reviews, the user only does player gates.
- Claude read the C1 ASM and wrote note 231: the outline (7 checkpoints) and checkpoint-01's brief (§3); prompts `notes/232`/`233`.
- Haiku (max) implemented checkpoint-01 in ~57 min (§4, PASS, 7/8 mutations caught, the 8th equivalent); Sonnet (medium) reviewed in ~10 min (§5, PASS, 15/16 caught, same equivalent). Claude closed out (§6).
- The user's player gate passed ("all works well"). Committed. Next: checkpoint-02.
- Checkpoint-02: Haiku (xhigh) ~43 min, PASS (§8); Sonnet ~11 min, PASS (§9); Claude closed out (§10). The user's gate passed. Committed. Next: brief checkpoint-03 (Vermilion City, Pokécenter, Mart).
- Checkpoint-03: Haiku (max) ~85 min, PASS (§12); Sonnet PASS (§13; MAX_ETHER is Surf-only; connection-crossing `curMapLoaded2` bug → C2 backlog); Claude closed out (§14). The user's gate passed. Committed. The user scheduled water/flower tile animation right after C1. Next: checkpoint-04 (the three small houses).
- Checkpoint-04: Haiku (high) ~26 min, PASS (§16); Sonnet PASS (§17); Claude closed out (§18). The user's gate passed (2026-12-08). Committed. The user deleted the old root save backups and a fresh one was taken (`pkmn-save.txt`). Next session: brief checkpoint-05 (the Fan Club).

### 2026-12-08 - Claude: C1 checkpoint-05 briefed
- The user dropped the suspected lost Vermilion save (they had found the cause). For checkpoint-05 they set Luna (max) to implement and Grok (medium) to review (#193).
- Claude read `scripts/PokemonFanClub.asm`, its text and objects, and the printer entry. Brief: note 231 §19; prompts `notes/240`/`241`. Choosing a mon for the photo PRINT skips the printer session and ends at PrintText4, the text every printer-less cartridge reaches. The printer screen and its music are J2 (§19.5).
- Next: hand `notes/240` to Luna.
- Luna (max) PASS (§20); Grok (medium) PASS, four low findings (§21). Claude moved the re-entry `Random` into the Fan Club script, added `loadGBPal` before PrintText4, and pinned bit 7 and the music (§22). Gates green: ROM 9,035/9,035; no-ROM 8,469 / 566 skip, 396 files. The user's player gate passed. Committed. Next: brief checkpoint-06 (the Bicycle).
- Checkpoint-06 briefed (§23): `ItemUseBicycle`, the saved state, double pace, `red_bike.png`, map-load dismount, bike music, Pikachu hidden while riding, Cerulean's rival music, the blackout reset. Cycling Road, Surf and Fly are out. Prompts `notes/242`/`243`, Luna max / Grok medium. Next: hand `notes/242` to Luna.
- Luna implemented it (§24). Grok FAIL (§25): get-off and Escape Rope swapped to the walking sheet too early. Claude repaired all four findings (§26); gates green. Next: Grok re-review (`notes/244`), then the player gate.
- Grok re-review PASS (§27); its low Pikachu-timing finding is parked to J2 (§28). The user's gate passed ("it all checks out"). Committed. Next: the C1 closing walkthrough.
- The user's C1 closing walkthrough passed ("everything passes"). **C1 closed** (#194). Session ended. Next session: brief the overworld tile animation (water, flowers); ask the user for the roles first.

### 2026-12-07 - Claude: the move animations slice is closed

- The user's closing battles passed (note 203 §52.5): ON and OFF, both sides, status, stat, ball and item.
- Claude closed the slice: DECISIONS #191, the PLAN line, CLAUDE.md and STATUS.
- Next session: brief C1 (Vermilion).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-07 complete (closing battles pending)

- Luna added `battle_move_anim_sweep.test.ts`: all 202 IDs on both turns. It checks the end-state registers, palettes, transfer and holds, and has a cited exception table. She also audited every animation caller and the OFF path, and added a trade-movie OFF-option test (§53). No runtime fix was needed.
- Grok PASSed it (§54) with 9 mutations, all caught. Claude fixed both findings (§55): the sweep now pins the picture-VRAM replacements (Minimize, Acid Armor, Substitute, Transform, `$A8`), and `$78` is renamed Selfdestruct.
- Gates: ROM 8,856/8,856; no-ROM 8,314 pass / 542 skip, 384 files; typecheck and build clean.
- Next: the user's closing battles (§52.5).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-06b complete (SameBoy measurement)

- Luna built a pinned-SameBoy probe that runs the ROM's `AnimationWavyScreen`, and committed a fixture (§44). It confirmed the frame model; the per-line SCX is cycle timing and is parked to J2 (#189, §45).
- Grok FAILed the completion (§47): the scanout → frame mapping is equal ordinals, so the port's wave was one frame late. Luna repaired it (§48–§49): visible frames 7–133, with VBlank 134 missed during `SaveScreenTilesToBuffer2`. Grok PASSed it (§50); Claude fixed its stale-comment finding.
- Claude re-ran the gates: ROM 8,854/8,854; no-ROM 8,312 pass / 542 skip, 383 files; build clean; the fixture reproduces byte for byte.
- The user approved merging 07 and 08 into one lean checkpoint (#190), with an MVP-first priority: end to end within about a year.
- Claude briefed the merged checkpoint-07 (note 203 §52; prompts `notes/229` Luna, `notes/230` review).

### 2026-12-07 - Luna/Grok/Claude: move animations checkpoint-06 complete (player gate pending)

- Luna repaired `$D8` to §39 (§40): 143 frames, the pointer stepping by 2, a stand-in branch test and the `$FFBA` mirror.
- Grok re-reviewed (§41): PASS, no findings, 13 mutations all caught.
- Claude re-ran the gates: ROM 8,847/8,847; no-ROM 8,305 pass / 542 skip, 382 files; build clean. Claude closed out (§42) and committed.
- The §38 review ran overnight because every mutation ran the full suite. Prompts now run each mutation against its covering files only.
- **Next:** 06b (SameBoy measurement; Claude briefs it).
- **06b:** Luna's SameBoy measurement (§44) confirmed the frame model but not the per-line SCX: the VBlank handler's audio work leaves a flat top band, and the writes per line drift. Both are cycle timing; the user parked them to J2 (DECISIONS #189). Claude wrote the completion brief (§45; prompts `notes/225`/`226`). Luna's probe and fixture are uncommitted.
- 06b completion: Grok FAILed it (§47) on the mapping; the wave is one frame late. Claude agrees and briefed the repair (§48; prompts `notes/227`/`228`). The user approved merging 07 and 08 into one lean checkpoint (#190).
- **The user's play-test passed** (2026-12-07): the player gates for 04a (§23.6), 04b (§28.7), 05 (§32.6) and 06 (§36.7). The user asked whether a burn showing the poison-style animation is right: it is. `HandlePoisonBurnLeechSeed` plays `BURN_PSN_ANIM` for both (`core.asm:479-504`).
- Claude briefed 06b (note 203 §43; prompts `notes/223` Luna, `notes/224` review): inject the ROM's `AnimationWavyScreen` into pinned SameBoy (note 128's toolchain), record per-line SCX at mode-3 entry, and commit a fixture that a ROM-free test holds the port's ledger to.

### 2026-12-06/07 - Luna/Grok/Claude: move animations checkpoint-06 FAIL (repaired the next morning)

- Luna implemented `$D8` (note 203 §37) to Claude's §36 brief: the renderer's per-line BG SCX override, WavyScreenLineOffsets, and the routine; the gate is 202 of 202. Smoke not completed: there was no browser tool in her environment.
- Grok reviewed (§38): **FAIL**. High: the loop exits **twice** per frame, because the `rLY` check after H-blank's second write lands in the next line. So there are 128 scans (127 visible), the pointer steps by 2, and the routine is 143 frames, not 269. Low: the ON stand-in branch is unreached by any test. Note: `loadScreenTilesFromBuffer2` doesn't mirror `$FFBA`.
- Both were Claude's brief errors (§36.3.2, and the Psywave rings, which mode 0 already clears). Claude re-checked Grok's cycle count and agrees. §39 holds the corrected model and the repair brief; `notes/221` (Luna) and `notes/222` (Grok) are ready.
- **Nothing is committed.** Luna's code, her §37, Grok's §38, Claude's §39 and the prompts sit in the working tree.
- The user asked for **06b (the SameBoy measurement)** in the queue. It is row 1, after the repair.

### 2026-12-06 - Luna/Grok/Claude: move animations checkpoint-05 complete (player gate pending)

- Luna ported the five OAM object effects (note 203 §33): the spiral (110 frames), shoot balls (21), shoot many (109), leaves and petals (166 each). She extracted six ROM tables at their sym addresses; DeltaXs is 128 bytes, so Petal Dance's overrun bug reads the ROM's bytes. The gate is 199; 14 mutations were all caught. Her smoke was blocked by a policy on the Edge launch and is recorded as not completed.
- Grok reviewed: PASS (§34). Its one low finding: no test read the `$CD3D` alias (wSavedY = wFallingObjectsMovementData). Claude added a test that catches that mutation (§35).
- Claude re-ran the gates: ROM 8,836/8,836; no-ROM 8,295 pass / 541 skip, 381 files; setup unchanged.
- **Next:** Claude briefs checkpoint-06 (`$D8` wavy screen: Psychic, Night Shade, Psywave). The user play-tests 04a, 04b and 05.
- Claude briefed checkpoint-06 (note 203 §36; prompts `notes/219` Luna, `notes/220` review). The loop races the beam: by Claude's M-cycle count there are two rSCX writes per H-blank and one outer iteration per frame, so 255 iterations, 254 visible wavy frames and 269 frames in all. gen1recomp's 128 frames contradicts that, so the brief has Luna and the reviewer re-derive it. Quirks to keep: line 0 shows `hSCX` (2 after the intro); ClearScreen's blank lands in the hidden BG0; Psywave's sound-wave sprites stay on screen.

### 2026-12-06 - Luna/Grok/Claude: move animations checkpoint-04b complete (player gate pending)

- Luna ported the enemy HUD shake (`$E4`/`$E3`, `$A9`; note 203 §29). It is 67 frames, 4 of them held. She extracted both CGB attribute packets from the ROM and made the first battle-renderer change: the `$9B20` split transfer, per-map attributes, and SCX latched from `hSCX`. The gate is 183. She caught one weak test herself, with her own mutations.
- The user is home again, so Grok reviewed: PASS (§30). Its one test gap (the unaligned window path reading BG0's attributes) was closed by Claude's new test, which catches that mutation.
- Brief error: the "overrun" in §28.2.1 was wrong. The block has 18 source rows. Corrected in §31.
- Claude re-ran the gates: ROM 8,818/8,818; no-ROM 8,278 pass / 540 skip, 380 files; setup unchanged.
- **Next:** the user play-tests 04a and 04b; then Claude briefs checkpoint-05.
- Claude briefed checkpoint-05 (note 203 §32; prompts `notes/217` Luna, `notes/218` Grok): five OAM effects, with frame totals 110/21/109/166/166. Finding: Petal Dance's petals 9 and 10 skip the wrap test, so their X deltas run into the ROM bytes after FallingObjects_DeltaXs. A Gen 1 bug, kept; 128 bytes are extracted.

### 2026-12-06 - Luna/Haiku/Claude: move animations checkpoint-04a complete (player gate pending)

- Luna ported checkpoint-04a (note 203 §24): the three tile-ID lists extracted from the ROM, CallWithTurnFlipped, and 22 picture effects (§23.1 miscounted them as 24; the right total is 31). The gate is 182 IDs. She corrected Squish's tile shifts to the ASM. Her browser smoke stalled for over an hour on Route 1 waiting for an encounter, and was dropped.
- The user is away, so a Claude Haiku subagent reviewed (§25): FAIL on the tests, not the code. It found one undisclosed weakened assertion, 4 of 16 mutations missed, and thin ledgers. Luna fixed the tests only (§26).
- Claude re-ran the gates (§27): ROM 8,811/8,811; no-ROM 8,272 pass / 539 skip, 379 files; typecheck, build, diff-check; setup unchanged. Two of the previously missed mutations are now caught.
- **Next: Claude briefs 04b.** The user play-tests 04a (§23.6) when home.
- Claude briefed 04b (note 203 §28; prompts `notes/215` Luna, `notes/216` review). The enemy HUD shake is 67 frames. Its CGB attribute packet's BG1 half reads 192 bytes past its block, which is pinned as ROM bytes. The smoke test is time-boxed to 30 minutes.

### 2026-12-06 - Claude: move animations checkpoint-04a briefed

- Claude read the checkpoint-04 routines in `animations.asm` (993-1004, 1226-1552, 1647-1702, 1808-1957, 2020-2353, 2415-2468, 2654-2766) and computed the gate from the data.
- **Split (#188):** the enemy HUD shake (`$E4`/`$E3`) needs separate BG maps, the window copy, CGB attribute maps 13/11 and back-pic OAM, so it is checkpoint-04b. 04a has the other 24 effects plus CallWithTurnFlipped, and grows the gate from 155 to 182 (Tackle, Quick Attack, Seismic Toss, Dig, Splash, Substitute, Transform, …).
- **Two findings drove the brief:**
  - Acid Armor's `SlideDownMonTiles_7x5`/`7x3` are ROM bytes, so 04a extracts the three tile-ID lists. Only `battle_animations.json` changes.
  - The ball toss inlines HIDEPIC/SHOWPIC. They now go through PlayAnimation, and the ball tests stay unchanged.
- Note 203 §23 holds the brief; the prompts are `notes/213` (Luna) and `notes/214` (Grok). The cited moves were checked against their data rows.
- **Next:** the user sends 213 to Luna, then 214 to Grok. Claude then re-runs the gates and closes out.

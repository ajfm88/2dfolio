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

**Last updated:** 2026-12-09 (local) · **Phase:** **C1 (Vermilion) is complete** (DECISIONS #194; 15 of 36 milestones): the user's closing walkthrough passed 2026-12-08. The overworld tile animation (note 245) and Pallet's Route 21 strip (note 249) are done and player-verified. **C2 (the S.S. Anne) is in progress** (note 251, DECISIONS #197). **Checkpoints 01–03 are complete and player-verified** (§3–§21; 70 runtime-wired maps, 71 extracted): the Dock, 1F, the Kitchen, every cabin, B1F, 2F (no rival yet), 3F and the Bow. **Checkpoint-02 (1F's cabins, B1F and B1F's cabins) is committed; its player gate runs with checkpoint-03's.** **Checkpoint-03 (2F, its cabins, 3F, the Bow) passed review after two repairs (§18–§20); next: the user's combined player gate for 02 and 03.**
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

## 📍 Where things stand — updated 2026-12-09 (C2 checkpoint-03 complete; the Maps row below stops at B2, see *In progress* for C1–C2)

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
| Tests | **C2 checkpoint-03 (2026-12-09).** ROM 9,260/9,260; no-ROM 8,668 pass / 592 skip, 405 files. Typecheck and build clean. Both suites passed with `--maxWorkers=2`. |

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

C1 and B2 detail paragraphs moved to `HISTORY.md` → *Archived STATUS In-progress paragraphs (moved 2026-12-09)*.

**C2 (the S.S. Anne) is planned** (2026-12-09, note 251, DECISIONS #197): six checkpoints. 01 the Dock, 1F and the Kitchen; 02 1F's cabins and B1F; 03 2F, its cabins, 3F and the Bow; 04 the rival and the Captain; 05 the departure plus the `curMapLoaded2` fix; 06 the closing walkthrough. Roles: Luna (max) implements, Grok (medium) reviews, Claude briefs, closes out and commits, the user relays and does the player gates. **Checkpoint-01 is complete** (§3–§8; player-verified 2026-12-09). Luna implemented it (§4). Grok FAILed it on the gangplank warps (§5), Claude repaired it (§6), and Grok PASSed the re-review (§7). After the gate, Claude fixed the Kitchen trash cans, which only opened facing down because of the brief's misreading (§8). The user re-checked them in the browser, and they pass. **Checkpoint-02 is complete** (note 251 §9–§12; Grok PASS): SSAnne1FRooms, SSAnneB1F and SSAnneB1FRooms. **Checkpoint-03 is implemented and repaired** (note 251 §13–§16): Luna §14; Grok FAIL §15; Claude's repair §16; Grok FAIL §17 (§15's finding was itself wrong: a non-door warp tile clears the bit); Claude's second repair §18 ports the exact carried-bit rule between ship maps; Grok's second re-review PASSed (§19); Claude closed its two low findings (§20). **The user's combined player gate for 02 and 03 passed (2026-12-09, §21); both are committed. Next: brief checkpoint-04** (the rival and the Captain; note 251 §2 item 4): append it as §22, prompts `notes/261`/`262` from `257`/`258`, Luna (max) implements, Grok (medium) reviews. Read §18 first; don't touch the ship's warp rule.

The tile animation (note 245) and Pallet's south edge (note 249) are complete and player-verified (2026-12-09).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- the evolution screen is upstream's stand-in: no music or cries; owner E2;
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- PP Up in the field;
- Safari Ball's field USE (F2).

Roles for B1 were (DECISIONS #180): Claude briefs and closes out; Sol implements; Grok reviews; the user does the browser gate. The user kept them for B2 (#183). The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-09 from Chrome's storage after the C2 02/03 gate (SSAnne2F (23,12), 2.83 h, ¥22,133; SHA-256 `5c73ac0f…`). On 2026-12-08 the user had the older backups deleted. Agents test on spare ports such as 5179, never 5173.

## Next up — queue

Claim one planned checkpoint at a time. The roadmap is in `PLAN.md`.

| # | Work | Scope |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| — | *Finished rows from B1 checkpoint-07a3 through Pallet's south edge* | Moved to `HISTORY.md` → *Archived STATUS queue rows (moved 2026-12-09)*. |
| — | ~~Plan C2 + brief checkpoint-01~~ | Done 2026-12-09: note 251 (6 checkpoints), #197 (Luna max / Grok medium); prompts `notes/252`/`253`. |
| — | ~~C2 checkpoint-01~~ | Done 2026-12-09 (note 251 §3–§8): the Dock, 1F and the Kitchen; player-verified. Luna §4; Grok FAIL §5; Claude's repair §6; Grok PASS §7; the trash-can facing fix §8. |
| — | ~~Brief C2 checkpoint-02~~ | Done 2026-12-09 (note 251 §9; prompts `notes/255`/`256`). |
| — | ~~C2 checkpoint-02~~ | Done 2026-12-09 (note 251 §9–§12): 1F's cabins, B1F and B1F's cabins; Luna §10, Grok PASS §11. **Player gate pending**, run together with checkpoint-03's. ROM 9,216/9,216; no-ROM 8,629 pass / 587 skip, 405 files. |
| — | ~~Brief C2 checkpoint-03~~ | Done 2026-12-09 (note 251 §13; prompts `notes/257`/`258`). |
| — | ~~C2 checkpoint-03~~ | Done 2026-12-09 (note 251 §13–§21): 2F (no rival), its cabins, 3F and the Bow; Luna §14; Grok FAIL §15 and §17; Claude's repairs §16 (withdrawn) and §18 (the carried warp bit); Grok PASS §19; player gate for 02 and 03 passed §21. ROM 9,260/9,260; no-ROM 8,668 pass / 592 skip, 405 files. |
| 0 | **Brief C2 checkpoint-04** | **Next.** The rival on 2F (the trigger, `ShowObject`, `MoveSprite`, the battle, the loss reset, the rival music, the exit) and SSAnneCaptainsRoom (HM01). Note 251 §2 item 4; append as §22; prompts `notes/261`/`262`. Luna max, Grok medium. |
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

### 2026-12-09 - Claude: C2 checkpoints 02 and 03 player-verified and committed; end of day
- The user's combined browser gate passed for both (note 251 §21). The warp sound and Rage questions were cartridge behaviour, not defects. Checkpoint-03 committed.
- The user's save was backed up from Chrome's localStorage log (read-only copy, parsed in the scratchpad) into `pkmn-save.txt`: SSAnne2F, 2.83 h, 46 trainers beaten.
- Baseline: ROM 9,260/9,260; no-ROM 8,668 pass / 592 skip, 405 files. **Next session: brief C2 checkpoint-04** (note 251 §21's last paragraph).

### 2026-12-09 - Claude: C2 checkpoint-03 passed review
- Grok's second re-review PASSed (§19). Claude confirmed the tree was restored and closed both low findings (§20): a 1F cabin exit lands on `$4A` with the bit kept and a down bump re-enters (catches the landing ignoring the carried bit); the backlog wording.
- Next: the user's combined player gate for 02 and 03 (§9.6 + §13.6), then commit.

### 2026-12-09 - Claude: C2 checkpoint-03 second repair
- Grok's re-review FAILed §16 (§17): `IsPlayerStandingOnDoorTileOrWarpTile` clears the bit for a non-door warp tile, so 2F's `$39` stair lands on 3F with it clear and Luna's original behaviour was right. Claude had taken §15's mechanism without reading that routine.
- Second repair (§18): `OverworldState.warpStandingBit` carries the cartridge's bit between ship maps (door or extra-check source keeps it, other warp tile clears it, collision keeps it); other maps unchanged. Tests for 3F, the 1F/B1F stairs and a cabin door both ways; three mutations caught.
- Typecheck and build clean; no-ROM 8,667 pass / 592 skip; ROM 9,259/9,259, 405 files; `git diff --check` clean. The tree is uncommitted. Next: Grok with `notes/260`.

### 2026-12-09 - Claude: C2 checkpoint-03 repaired
- Luna implemented it (§14). Grok FAILed it (§15): arriving on 3F's (19,3) stair (instant tile `$37`) left `standingOnWarp` clear, so a bump right did not return to 2F.
- Claude confirmed it in the ASM, with a corrected mechanism (the bit set by `CheckWarpsNoCollision` survives the warp), and repaired it (§16). On the ship maps, arriving on any warp sets `standingOnWarp`; other tilesets go to J2. Added the arrival test and closed Grok's two low test gaps; the old rule fails the new test.
- Typecheck and build clean; no-ROM 8,665 pass / 592 skip; ROM 9,257/9,257, 405 files. The tree is uncommitted. Next: Grok's re-review with `notes/259`, then the combined player gate for 02 and 03.

### 2026-12-09 - Claude: C2 checkpoint-03 briefed
- Read 2F, its cabins (and `SSAnne2FRooms_2`), 3F and the Bow, `ExtraWarpCheck`'s 3F branch, the Bow's `$15` test, `DisplayTextIDInit`, `_DisplayPokedex` (it marks the species seen) and the six trainers. Wrote note 251 §13 as one checkpoint (the user gates 02 and 03 together) and prompts `notes/257`/`258`.
- Next: hand `notes/257` to Luna.

### 2026-12-09 - Claude: C2 checkpoint-02 committed (player gate pending)
- Luna implemented it (§10); Grok PASSed it (§11) with two low notes, both accepted without changes (§12). 67 extracted maps (the brief said 66). ROM 9,216/9,216; no-ROM 8,629 pass / 587 skip, 405 files.
- The user will check 02 and 03 in the browser together, so 02 is committed now with its gate pending.

### 2026-12-09 - Claude: C2 checkpoint-02 briefed
- Claude read the three maps' headers, objects, scripts and texts, 1F's cabin and B1F warps, the ten trainers' parties, sight ranges and flags, the toggles, the hidden Hyper Potion and the two cries. None of the ten trainers has special moves. Wrote note 251 §9 and prompts `notes/255`/`256` (Luna max, Grok medium).
- Next: hand `notes/255` to Luna.

### 2026-12-09 - Claude: C2 checkpoint-01 repaired, player-verified and committed

- Luna implemented checkpoint-01 (note 251 §4). Grok FAILed it (§5): SHIP/SHIP_PORT function 2 used `WarpTileIDPointers` instead of `WarpTileListPointers`' facing carpet lists, and the collision path skipped `ExtraWarpCheck`. On the cartridge, the four gangplank exits warp at the end of a held exit step, and a side bump there does nothing.
- Claude confirmed it in the ASM and repaired it (§6): the carpet table, the collision gate on SHIP/SHIP_PORT, and tests at the real exits, including a live Dock walk. It also closed Grok's low finding (the Dock is idle with `GOT_HM01` set) and corrected the overworld doc and backlog. Other tilesets' collision rule goes to J2. Two mutations were caught. ROM 9,179/9,179; no-ROM 8,599 pass / 580 skip, 404 files. The tree is uncommitted.
- Grok's re-review PASSed (§7): five mutations caught; ROM 9,179/9,179; no-ROM 8,599 / 580. Claude fixed its low note (the backlog's function-1/2 map list).
- The user's player gate passed. They reported no text at the Kitchen cans. The brief had read `SPRITE_FACING_DOWN` as a facing gate, but it is only the routine's argument. Claude removed the gate, regenerated the data and added tests from every side (§8). The user re-checked the cans in the browser: pass.
- ROM 9,181/9,181; no-ROM 8,601 pass / 580 skip, 404 files. Committed. Next: brief checkpoint-02 (note 251 §9; `notes/255`/`256`).

### 2026-12-09 - Claude: C2 planned; checkpoint-01 briefed
- The user set the roles: Luna (max) implements, Grok (medium) reviews (#197).
- Claude read every S.S. Anne and Vermilion Dock script, object, hidden-event and toggle file, and the engine's ship hooks (`ExtraWarpCheck`, the Bow's warp tile, the departure's smoke and split scroll). Wrote note 251: the outline (6 checkpoints) and checkpoint-01's brief (§3); prompts `notes/252`/`253`.
- Corrected: the previous entry's `index.html` edit was committed in `1681f30`, not left uncommitted.
- Next: hand `notes/252` to Luna.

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

_Older session entries are in `HISTORY.md` → *Recent session archive*._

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

> **⚠ Next: Claude briefs C3 checkpoint-03 (Dig, Teleport, Flash).** Facts are in note 268 §1.3–§1.5; next free note number: 281.
> Also open, any time Luna and the reviewer are idle: the phone test (note 273 §3).

**Last updated:** 2026-12-11 (local) · **Phase:** **C2 (the S.S. Anne) is complete** (DECISIONS #199; 16 of 36 milestones): the user's closing walkthrough, with the 04/05a/05b gate folded in, passed 2026-12-10 (note 251 §34). 71 runtime-wired maps, 72 extracted. **C3 (Cut + Lt. Surge) is planned** (note 268, #200: five checkpoints and the walkthrough); checkpoints 01, 02a and 02b are done and player-verified.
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


## 📍 Where things stand — updated 2026-12-09 (C2 checkpoint-03 complete; refreshed 2026-12-10)

### Setup — done

| Item | State |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Git | Root repo, branch `master`, **no remote**. **Re-initialised 2026-11-23** (the old `.git` was found missing): baseline `16b9ae4` snapshots the tree as of the Boot handoff; every older hash in `context/` and `notes/` refers to the lost history. `.gitattributes`: text LF, `*.png`/`*.tilemap`/`*.gbc` binary. `game/.gitattributes` (the user's, tracked since 2026-10-14, DECISIONS #53) repeats those rules for `game/` and adds linguist hints |
| Committed generated files | `game/data/` (366 JSON) + `game/static/` (550 PNG, 8 tilemaps, 366 JSON), 1,290 generated files total as of C2 checkpoint-03; the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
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
| Maps | **12 playable**: PalletTown, RedsHouse1F/2F, BluesHouse, OaksLab, Route1, Route22, ViridianCity, ViridianPokecenter, ViridianMart, ViridianSchoolHouse, ViridianNicknameHouse. **+7 playable through the debug warps since V1b:** Route2, Route2Gate, Route2TradeHouse, DiglettsCaveRoute2, ViridianForest, ViridianForestSouthGate/NorthGate, with music, palette and Pikachu. **Since V1e the walking path is open:** Viridian → Route 2 → the Forest, once the old man's demo is done. **+5 since V2a:** PewterCity, PewterPokecenter, PewterMart, PewterNidoranHouse, PewterSpeechHouse, reached from Route 2's north edge. **+3 since V3 checkpoint-01:** Museum1F, Museum2F, PewterGym (27 maps). Museum and Gym doors now reachable; the Museum ticket (checkpoint-02a) is closed; the Old Amber and the 2F hiker (checkpoint-02b) are closed; fossil pop-ups (checkpoint-02c) are closed; Brock's talk and battle (checkpoint-03b) are closed. Checkpoint-05 awards the Boulder Badge and TM34 (closed). **+1 since V3 checkpoint-04:** Route3 (28 maps), reached by the debug warp at (4,9). Pewter's east connection to Route3 is open once Brock is beaten; before that the guide still blocks the walk. Route4 stays unextracted and unnamed, so Route3's north edge is the native tree border. **V4 checkpoint-02 wires DiglettsCave and DiglettsCaveRoute11 (30 runtime-wired maps).** Dungeon2 music, CAVE palette, ladders, the gambler program, CAVERN land pairs and the failed Route11 exits are in. User-verified 2026-11-10 (note89 ?21). Route11 outdoors is not extracted. **+2 since B1 checkpoint-01 (32 maps):** Route4 (Route 3 ↔ Route 4 connected; the east edge to the unextracted Cerulean is a border) and MtMoonPokecenter; player-verified 2026-11-29. **+2 since checkpoint-03 (34 maps): MtMoon1F and MtMoonB1F** (Route 4's doors lead in; B1F's exit returns to Route 4 east; player-verified 2026-11-29); **+1 since checkpoint-04 (35 maps): MtMoonB2F** (three Rockets, HP Up, TM01, hidden Moon Stone and Ether; the full walk through Mt. Moon works; the Super Nerd and fossils are inert, so the fossil gap blocks the cartridge's path to the exit until checkpoint-05; player-verified 2026-11-29 with No-Clip past the fossils); the Magikarp salesman sells his Magikarp since checkpoint-02b (player-verified 2026-11-29). **+3 since B2 checkpoint-01 (38 maps): CeruleanCity, CeruleanPokecenter, CeruleanMart** (Route 4 ↔ Cerulean connected; the rival and Rocket thief inert until checkpoint-03; other doors fail safely; player-verified 2026-12-02). **+2 since checkpoint-02a (40 maps): CeruleanTrashedHouse and CeruleanBadgeHouse** (the hole into the Rocket's yard, the badge list, the north door to the hidden Rare Candy; player-verified 2026-12-02). **+2 since checkpoint-02b (42 maps): BikeShop and CeruleanMelaniesHouse** (player-verified 2026-12-02). **+1 since checkpoint-04 (43 maps): CeruleanGym** (Misty; player-verified 2026-12-03). **+1 since checkpoint-05 (44 maps): Route24** (Nugget Bridge, Damian; Cerulean ↔ Route 24 connected; player-verified 2026-12-03). **+2 since checkpoint-06 (46 maps): Route25 and BillsHouse** (Route 24 ↔ Route 25 connected; nine trainers, TM19, hidden Ether/Elixer; Bill-as-Pokémon talks and the PC shows its monitor text, the rest of Bill's event is checkpoint-07; player-verified 2026-12-04). **+14 in C1 (60 maps):** Routes 5–6 and their gates, the Underground Path, Vermilion City, its Pokécenter, Mart, three houses and the Fan Club (player-verified 2026-12-08). **+10 in C2 checkpoints 01–03 (70 maps):** VermilionDock, SSAnne1F, SSAnneKitchen, SSAnne1FRooms, SSAnneB1F, SSAnneB1FRooms, SSAnne2F (rival not yet), SSAnne2FRooms, SSAnne3F, SSAnneBow (player-verified 2026-12-09). SSAnneCaptainsRoom is checkpoint-04. Route 21 is extracted as data only (Pallet's south strip, #196), so 71 maps are extracted. |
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

**C2 (the S.S. Anne) is complete** (note 251, DECISIONS #197, #199). Checkpoints 01–03, 04, 05a and 05b all passed review; the 01–03 player gates passed 2026-12-09, and the closing walkthrough with the 04/05a/05b gate passed 2026-12-10 (§34). Its per-checkpoint detail is in note 251 and the queue rows below. **C3 (Cut + Lt. Surge) is in progress** (note 268, #200; Luna max implements, Grok medium reviews): 01 the field-move menu (done 2026-12-11), 02 Cut, 03 Dig/Teleport/Flash, 04 Vermilion Gym, 05 the trash cans and Surge, then the walkthrough. Player gates: 01+02 together, 03+04 together, 05 with the walkthrough.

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
| — | ~~Brief C2 checkpoint-04~~ | Done 2026-12-10 (note 251 §22; prompts `notes/261`/`262`). |
| — | ~~C2 checkpoint-04~~ | Committed 2026-12-10 (note 251 §23–§25). **Player gate deferred** by the user: run it together with checkpoint-05's (and 06's, if split) as one combined gate. |
| — | ~~Brief C2 checkpoint-05a~~ | Done 2026-12-10 (note 251 §26; prompts `notes/263`/`264`). 05 split: 05a = the departure's logic, walk-out, Vermilion path, `curMapLoaded2` fix; 05b = its drawing. |
| — | ~~C2 checkpoint-05a~~ | Committed 2026-12-10 (note 251 §27–§29; Grok PASS, three lows closed). |
| — | ~~Brief C2 checkpoint-05b~~ | Done 2026-12-10 (note 251 §30; prompts `notes/265`/`266`). |
| — | ~~C2 closing walkthrough + the 04/05a/05b player gate~~ | Passed 2026-12-10 (note 251 §34). **C2 complete** (#199). |
| — | ~~Outline C3~~ | Done 2026-12-10: `notes/267-c3-outline.md` (at-a-glance only, at the user's request). |
| — | ~~Plan C3 + brief checkpoint-01~~ | Done 2026-12-11: note 268 (5 checkpoints + walkthrough), #200; prompts `notes/269`/`270`. |
| — | ~~C3 checkpoint-01: the field-move menu~~ | Done 2026-12-11 (note 268 §3–§9): built, repaired, re-reviewed PASS. Player gate folded into 02's. |
| — | ~~Startup picture loading on phones~~ | Done 2026-12-11 (note 273): at most 8 pictures at once, three tries, the file named in the error. Grok PASS. **Phone gate pending** (note 273 §3), over local Wi-Fi, never a deployment. ROM 9,341/9,341; no-ROM 8,742 / 599, 408 files. |
| — | ~~Brief C3 checkpoint-02~~ | Done 2026-12-11: note 268 §10; prompts `notes/276`/`277`. |
| — | ~~C3 checkpoint-02a: Cut's logic~~ | Done 2026-12-11 (note 268 §10–§15): extraction, the block swap, growing back, the text, the frame program, the sound. Two defects repaired. ROM 9,409/9,409; no-ROM 8,808 / 601, 411 files. |
| — | ~~C3 checkpoint-02b: Cut's picture~~ | Done 2026-12-11 (note 268 §16–§19): the cut sprites, the thirds, hidden sprites. ROM 9,425/9,425; no-ROM 8,824 / 601, 413 files. |
| — | ~~Player gate: C3 checkpoints 01 + 02~~ | Passed 2026-12-11 (note 268 §20). |
| 0 | **Brief C3 checkpoint-03: Dig, Teleport, Flash** | **Next, Claude's.** Same setup and roles (#200). |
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

### 2026-12-11 - Claude: C3 checkpoints 01 + 02 pass the player gate
- The user played the field-move menu and Cut and reported it implemented correctly. Docs only; no code changed and no tests run.
- The phone test wasn't reported, so it stays open.

### 2026-12-11 - Claude: C3 checkpoint-02b reviewed, fixed and closed
- Grok ran out of usage, so a Sonnet subagent reviewed at the user's request: FAIL on two small defects, both from my brief. Characters and cut sprites changed one
  frame early (VBlank's OAM DMA precedes `PrepareOAMData`), and the old tree's strips were clipped 4 px low. I fixed both and closed the test gaps it found;
  the fixes were not re-reviewed (note 268 §18–§19).
- My gates on the final tree: typecheck and build pass, ROM 9,425/9,425, no-ROM 8,824 / 601, 413 files.

### 2026-12-11 - Claude: C3 checkpoint-02a closed, 02b briefed
- Grok's review failed on one frame: the block was swapped at P+c+1, and the ASM swaps at P+c. The error was in my brief. I made the one-line
  move and shifted the four assertions Grok named; Grok has not re-reviewed it, so 02b's review prompt covers it (note 268 §14–§15).
- My gates on the final tree: typecheck and build pass, ROM 9,409/9,409, no-ROM 8,808 / 601, 411 files.
- 02b's brief is §16, prompts `notes/279`/`280`. It corrects §10.8: the cut sprites are drawn behind the characters (OAM 36–39).

### 2026-12-11 - Claude: C3 checkpoint-02a checked before review; one repair
- Luna's 02a is in the working tree, uncommitted (note 268 §11; Luna's gates: ROM 9,392/9,392, no-ROM 8,791 pass / 601 skip). I ran no tests.
- Reading the diff against the ASM found one defect: CUT facing up reads the faced square's upper tile, so six of the twelve trees
  refuse from below. Repair brief §12, prompt `notes/278`; the review prompt `notes/277` now covers the repair too.

### 2026-12-11 - Claude: C3 checkpoint-02 split into 02a and 02b
- Luna stopped at the brief's split condition without changing any file. Adopted: 02a is the logic and timing, 02b the picture (note 268 §10.8).
- Both blockers are answered there: no retained picture is needed (the scene is still, and `uiTiles.cover` keeps coverage), and clearing the
  cut where `GameMap.load` assigns `mapData` is enough, because a missing map fails before that line.
- Docs only: no code changed and no tests run. Prompts `notes/276`/`277` now cover 02a.

### 2026-12-11 - Claude: C3 checkpoint-02 (Cut) briefed
- Note 268 §10, prompts `notes/276`/`277`. Docs only: no code changed and no tests run.
- Found while tracing the ASM:
  - The text box and the tree stay on screen until the animation starts, then go one third per frame. The sound comes after it.
  - On a Game Boy Color the tree halves flicker and the grass leaves don't: the grass code overwrites the palette bits.
  - Grass across a map edge can be cut (Pallet's north exit faces Route 1's). The plan's "per-load copy" missed that; §10.4 replaces it.

### 2026-12-11 - Claude: phone picture-loading slice closed and committed
- Grok's review passed with no findings (note 273 §5). ROM 9,341/9,341; no-ROM 8,742 / 599, 408 files (Grok's run).
- The cause on the user's real phone is still unconfirmed. `front/25.png` is also loaded elsewhere with no retry: look there first if the phone
  still fails.

### 2026-12-11 - Claude: C3 checkpoint-01 closed and committed; phone slice briefed
- Grok's re-review passed with no findings (note 268 §8). START → POKéMON now lists field moves, STATS, SWITCH, CANCEL; the party cursor sits beside the HP bar in every list.
- Gates (Grok's run): ROM 9,334/9,334; no-ROM 8,735 / 599; typecheck and build ok.
- The phone slice is note 273. Only the battle-picture decoder can produce the user's error. The root cause is still unconfirmed.

### 2026-12-11 - Claude: C3 checkpoint-01 failed review; repair briefed
- Grok's finding is real: the list's prompt returns at R+9, too early. Its R+15 rule wasn't the cartridge's picture either, so note 268 §6.1 gives the full frame table.
- **Found while checking:** the party cursor belongs on each entry's second line (`wTopMenuItemY` = 1). Ours is on the name's line in every party list, battle included. It predates C3; the repair fixes it.
- Luna's repair is in (§7). It redrew the submenu for six frames after a refusal; Claude fixed that line and its test (§7.1) and re-ran typecheck and the full ROM suite.
- The checkpoint stays uncommitted until the re-review passes.

### 2026-12-11 - Claude: phone startup error looked at; fix queued
- The user saw "The source image cannot be decoded" on a phone. Diagnosis and scope are in *Next up* row 1; the cause is likely, not confirmed. No code changed, no tests run.

### 2026-12-11 - Claude: C3 planned; checkpoint-01 briefed
- The user kept C2's roles (DECISIONS #200). Note 268 is the plan; §3 briefs checkpoint-01; prompts `notes/269` (Luna) and `270` (reviewer). Docs only: no code changed and no tests run.
- Found while planning:
  - The field submenu is STATS / SWITCH / CANCEL on the cartridge. Ours copied battle's SWITCH-first order. CANCEL leaves the party menu, and the cursor doesn't wrap.
  - Cut trees grow back on every map load, battles included. `GameMap` must swap blocks on a per-load copy.
  - All 12 trees on the extracted maps have a table swap (note 268 §1.2).
  - Dig, Teleport and Flash are already obtainable, so they became checkpoint-03.
- **Next:** the user relays `notes/269` to Luna.

### 2026-12-10 - Claude: C2 closed; C3 outlined
- The user played C2's closing walkthrough with the 04/05a/05b gate folded in: every check passed (note 251 §34). One unreproduced observation: on an earlier attempt the rival turned before his battle; the replay was correct (faces down from (36,8)). Logged, not a finding.
- C2 closed: DECISIONS #199, PLAN, PROJECT, CLAUDE.md (16 of 36 milestones).
- At the user's request, C3 got only an at-a-glance outline (`notes/267-c3-outline.md`); tomorrow's agent plans it in depth. Found while outlining: the port has no field-move menu yet (party sub-menu is upstream's fixed SWITCH/STATS/CANCEL), and VermilionGym is unextracted.

### 2026-12-10 - Claude: C2 checkpoint-05b closed for the day; gates deferred to the walkthrough
- The user deferred the 04/05a/05b player gate to C2's closing walkthrough at the start of the next session. A banner at the top of this file and queue row 0 ask for both (§33.1 + note 251 §2 item 6).

### 2026-12-10 - Claude: C2 checkpoint-05b closed out and committed
- Luna implemented 05b (§31); Grok FAILed it (§32): the band, window and smoke used Game Boy lines over the port's BG, which sits 4 px higher (notes/57 F-1). The ground jumped 4 px for the window's 122 frames.
- Claude fixed it (§33): all three are moved by `pixelOffsetY`. Also fixed: the departed renderer shows the wrapped BG columns 0–3 until the Dock is left. The erase tail bytes and the one-frame-early window are accepted (#198).
- Gates: no-ROM 8,690 / 596; ROM 9,286/9,286; build ok. The combined player gate is §33.1.

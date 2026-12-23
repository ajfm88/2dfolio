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

> **⚠ Next: Claude plans E2 (fishing, evolution, the Daycare).** **E1 is complete** (note 346 §21, DECISIONS #214): the walkthrough passed 2026-12-22. **D5 is complete, and with it Phase D** (note 337 §20, DECISIONS #212). Browser looks use `tools/browser-driver.mjs` with a 30-minute cap.
> Field SOFTBOILED waits for F2 (the user, DECISIONS #207). Talking to Mr. Fuji in his house opens no text box until 03.
> Before handing over a Luna or Grok prompt, remind the user to stop their 5173 dev server. Next free note number: 355. Next decision number: 215.

**Last updated:** 2026-12-22 (local) · **Phase:** **E1 (key items + Snorlax) is complete** (DECISIONS #214; 23 of 36 milestones); E2 is next, not yet planned. 130 runtime-wired maps, 130 extracted.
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
| Committed generated files | `game/data/` (419 JSON) + `game/static/` (553 PNG, 8 tilemaps, 419 JSON), 1,399 generated files total as of 2026-12-17; the older history follows (move animations 01b added `move_sounds.json` and 43 battle SFX; B2 checkpoints 01–06 added eleven maps: Cerulean City and its six buildings, Cerulean Gym, Routes 24–25, Bill's house; 07a added four Pikachu faces, clips 9/19/26 and `switch`; 07b the question emote) (07a1 added `vitamin_stats.json`, 08a `item_attributes.json`). B1 checkpoints 01, 03 and 04 added Route4, MtMoonPokecenter and the three Mt. Moon floors. A4 checkpoints 05a–b added trade-movie graphics, tilemaps, sound, text and animation rows. Regenerate, never hand-edit |
| Ignored | `*.gbc`/`*.gb` (the ROM), `refs/`, `pkmn-sprites/`, `node_modules/`, `dist/` |
| `game/LICENSE` | **Removed by the user (2026-09-22): "i want it gone".** Deletion committed with R1c. Don't restore it (DECISIONS #28) |
| ROM | `game/pokeyellow.gbc`, SHA1 `cc7d0326…4a38e1` (DECISIONS #14) — re-verified 2026-09-22 |
| `refs/` | All 5 on pinned branches, refreshed **2026-12-19** with `./pull-refs.sh`: `pokeyellow` master `b452f2ab` (unchanged since 2026-11-03; pret's names, R-SYNC note 78), `gen1recomp` dev `4d38056b` (was `53ad85ca`, +41: mods, iOS launcher, Gen 2/3 field work), `oldamber` main `a031863` (was `268d571f`, +4: README only, now titled IndigoPorteau), `engine` main `1945d7b2` (was `248eaad2`, +189: cartridge desync mode, a cartridge test harness, Gen 1 stat-rollover and Mirror Move PP fixes; our `scaleStats` in `battle_damage_asm.ts` already tests for zero before truncating, so 1024–1027 wrap to 0 there too), `dmg` main `5e3b785a` (unchanged). No test reads `gen1recomp` or `engine`. `file:line` citations written before note 78 refer to pret `e89ead15` |
| `game/` | `gididaf/pokemon-yellow-typescript` `main` @ `05faa114` (2026-03-27), no `.git/`. Upstream `game/CLAUDE.md` folded into root `CLAUDE.md` → _Engine reference_, then deleted; moved on to `context/ARCHITECTURE.md` and the subsystem docs 2026-10-06 (DECISIONS #42) |
| `npm run setup` | 339 JSON → `data/`; static 545 PNG + 8 tilemaps + 339 JSON mirror (1,231 generated files, as of move animations checkpoint-01b). A4 checkpoints 05a–b added the trade-movie data. A generated-data checkpoint ships a hash manifest and `check-generated.py` (notes 121, 142, 143, 144) |
| Typecheck | Clean |
| Tests | **E1 checkpoint-04 closed (2026-12-22).** ROM 10,490/10,490; no-ROM 9,788 pass / 702 skip, 472 files. Typecheck and build clean. |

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

**C2 (the S.S. Anne) is complete** (note 251, DECISIONS #197, #199). Checkpoints 01–03, 04, 05a and 05b all passed review; the 01–03 player gates passed 2026-12-09, and the closing walkthrough with the 04/05a/05b gate passed 2026-12-10 (§34). Its per-checkpoint detail is in note 251 and the queue rows below. **C3 (Cut + Lt. Surge) is complete** (note 268, #200, #201); its detail is in note 268 and the queue rows below. **D1 is complete** (note 287, #202, #203). **D2 is complete** (note 296, #204, #205). **D3 is complete** (note 305, #208). **D4 is complete** (note 318, #209, #210). **D5 is complete** (note 337, #212). **E1 is complete** (note 346, #213, #214).

The tile animation (note 245) and Pallet's south edge (note 249) are complete and player-verified (2026-12-09).

Known gaps carried forward from B1 (in `notes/57-findings-backlog.md`):
- the evolution screen is upstream's stand-in: no music or cries; owner E2;
- in the field LearnMove, the forget box's bottom border sits under the text box (shared with TMs);
- PP Up in the field;
- Safari Ball's field USE (F2).

Roles for B1 were (DECISIONS #180): Claude briefs and closes out; Sol implements; Grok reviews; the user does the browser gate. The user kept them for B2 (#183). The user keeps one save backup in the untracked root `pkmn-save.txt`, refreshed 2026-12-22 from Chrome's storage after E1's closing walkthrough (Route16, 6.03 h, ¥96,693, 104 trainers; SHA-256 `4d1a69c4…`). On 2026-12-08 the user had the older backups deleted. Agents test on spare ports such as 5179, never 5173.

## Next up — queue

Claim one planned checkpoint at a time. The roadmap is in `PLAN.md`.

| # | Work | Scope |
| --- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| — | *Finished rows from B1 checkpoint-07a3 through Pallet's south edge* | Moved to `HISTORY.md` → *Archived STATUS queue rows (moved 2026-12-09)*. |
| — | *Finished C2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: C2 (moved 2026-12-14)*. |
| — | *Finished C3 and D1 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: C3 and D1 (moved 2026-12-16)*. |
| — | *Finished D2 rows* | Moved to `HISTORY.md` → *Archived STATUS queue rows: D2 (moved 2026-12-16)*. |
| — | ~~Plan D3~~ | Done 2026-12-16: `notes/305-d3-plan.md`. Six checkpoints and the walkthrough, 25 maps. Roles and gate confirmed (DECISIONS #206). |
| — | ~~D3 checkpoint-01: Routes 7–8, the gates, the Underground Path~~ | Done 2026-12-16 (note 305 §4–§7). Review PASS by a Sonnet 5.5 subagent in Grok's place (the user's request); two low test findings fixed. ROM 9,883/9,883; no-ROM 9,234 / 649, 432 files. |
| — | ~~D3 checkpoint-02: Celadon City, four buildings, Route 16's strip~~ | Done 2026-12-16 (note 305 §8–§11). Grok FAIL on one defect (the COIN CASE printed nothing in the field), fixed by Claude. ROM 9,916/9,916; no-ROM 9,260 / 656, 435 files. |
| — | ~~D3 checkpoint-03: the Mansion and Eevee~~ | Done 2026-12-16 (note 305 §12–§14). Grok PASS. Claude's check fixed talking across non-counters on every map. ROM 9,962/9,962; no-ROM 9,299 / 663, 438 files. Player-verified 2026-12-17. |
| — | ~~D3 checkpoint-04: the Dept Store~~ | Done 2026-12-17 (note 305 §15–§17). Grok PASS with one low finding (the rattle had no sound id and cut off the A beep), fixed. ROM 10,043/10,043; no-ROM 9,372 / 671, 441 files. The player sees it at the walkthrough (07). |
| — | ~~D3 checkpoint-05: the elevator~~ | Done 2026-12-17 (note 305 §18–§20). Claude's check fixed the right-hand mat (Luna had read the ASM as writing one mat) and the first bump's frame. Grok PASS, one low test gap, fixed. ROM 10,071/10,071; no-ROM 9,398 / 673, 443 files. The player sees it at the walkthrough (07). |
| — | ~~D3 checkpoint-06: Erika and the Gym~~ | Done 2026-12-17 (note 305 §21–§24). Claude's check fixed one text id and added the walk from the city tree into the Gym. Grok PASS, two low findings (a doc claim and an exit test that never stood on the Gym tiles), fixed. ROM 10,104/10,104; no-ROM 9,421 / 675, 446 files. |
| — | ~~D3 checkpoint-07: the user's walkthrough~~ | Passed 2026-12-17 (note 305 §25–§29), after three fixes: the sweep after the elevator, the battle-bag swap, SFX duty patterns. D3 closed, DECISIONS #208. |
| — | ~~Plan D4: the Rocket Hideout~~ | Done 2026-12-18: `notes/318-d4-plan.md`. Six checkpoints and the walkthrough, 7 maps. Roles confirmed (DECISIONS #209). |
| — | ~~D4 checkpoint-01: the Game Corner and coins~~ | Done 2026-12-18 (note 318 §5–§8). Grok PASS with five low test gaps, all closed by Claude. ROM 10,143/10,143; no-ROM 9,466 / 677, 449 files. The player sees it at the walkthrough (07). |
| — | ~~D4 checkpoint-03a: the slot machine's screen, bet and spin~~ | Done 2026-12-18 (note 318 §13–§16). Grok FAIL on wheel 2's stop rule and a dropped stop sound, both from errors in Claude's brief. Claude fixed both and the four lows. ROM 10,210/10,210; no-ROM 9,526 / 684, 454 files. |
| — | ~~D4 checkpoint-02: the Prize Room~~ | Done 2026-12-18 (note 318 §9–§12). Grok PASS with four low findings, all closed. Claude's check fixed a missed defect in 02 and 01: `call PrintText` texts didn't clear the message box (`box: 'keep'`). ROM 10,159/10,159; no-ROM 9,480 / 679, 451 files. The player sees it at the walkthrough (07). |
| — | ~~D4 checkpoint-03b: matches, rewards, payout~~ | Done 2026-12-19 (note 318 §17–§20). Grok FAIL on one defect, which Claude's check had also found: the winning symbol drawn one tile low. Fixed. ROM 10,233/10,233; no-ROM 9,549 / 684, 454 files. |
| — | ~~D4 checkpoint-04: the Rocket guard, the poster, Hideout B1F~~ | Done 2026-12-19 (note 318 §21–§25). Claude's check and Grok's FAIL found the same defect: `ReplaceTileBlock`'s redraw test is linear by address, not a screen rectangle. Grok also found the wall callback after the guard's exit. Luna fixed both (prompt 329). ROM 10,275/10,275; no-ROM 9,588 / 687, 457 files. 117 runtime-wired maps. |
| — | ~~D4 checkpoint-05: spinners, B2F and B3F~~ | Done 2026-12-19 (note 318 §26–§30). Grok FAIL on three defects: the spin picture rotated from the step's facing, the four tile-copy frames came after the move, and Pikachu kept its walk frame. Luna fixed all three (§29); Claude checked them against the ASM. ROM 10,302/10,302; no-ROM 9,612 / 690, 460 files. No browser look after the fixes (the user's call); the player sees it at the walkthrough (07). |
| — | ~~D4 checkpoint-06a: B4F, the LIFT KEY, the elevator~~ | Done 2026-12-20 (note 318 §31–§35). Grok PASS with five lows; Claude's check agreed and closed all five: two brief errors corrected in place, item tests moved onto open squares, the dead `prompt_end` label removed, a real loss test on B4F. ROM 10,337/10,337; no-ROM 9,643 / 694, 462 files. 123 runtime-wired maps. |
| — | ~~D4 checkpoint-06b: Jessie & James, Giovanni, the SILPH SCOPE~~ | Done 2026-12-20 (note 318 §36–§39). Luna's block, which came from the brief, was cleared by Claude. Grok PASS with five lows; Claude closed all five: the stale ON_LEFT and bubble-target tests, Giovanni from (26,3), the items test off the wall square, and §37's overclaims. |
| — | ~~One muted browser look covering D4 checkpoints 05–06b~~ | Done 2026-12-20 (note 318 §40). Grok PASS; 9 of 11 shots landed. Not reached: the TM02 and HP UP balls, and Giovanni's battle picture. Tests cover them. |
| — | ~~D4 walkthrough (07)~~ | Passed 2026-12-20 after two fixes: the Prize Room's silent NPCs and Hyper Beam's long sound. D4 complete (#210). |
| — | ~~Plan D5: the Tower endgame~~ | Done 2026-12-20: `notes/337-d5-plan.md`. Three checkpoints and the walkthrough (DECISIONS #211). |
| — | ~~D5 checkpoint-01: the Marowak unveiled~~ | Done 2026-12-20 (note 337 §5–§8). Grok PASS with three low test gaps on the unveiling's frames; Claude closed all three. ROM 10,358/10,358; no-ROM 9,664 / 694, 464 files. The player sees it at the walkthrough (04). |
| — | ~~D5 checkpoint-02: Tower 7F, Jessie & James, Mr. Fuji's rescue~~ | Done 2026-12-21 (note 337 §9–§15). Grok PASS with four low test gaps (§11), closed by Luna from prompt 342 (§13) with B4F's missing opening `controls` mask; Grok PASS (§14), one low on §13's wording, corrected by Claude (§15). ROM 10,373/10,373; no-ROM 9,678 / 695, 465 files. The player sees it at the walkthrough (04). |
| — | ~~D5 checkpoint-03: Mr. Fuji and the POKé FLUTE~~ | Done 2026-12-21 (note 337 §16–§19). Grok FAIL (§18) on one defect Claude's check had also found: Fuji's received line erased before the explanation's paragraph button. Fixed by Claude with Grok's low (Pewter tests off the map) (§19). ROM 10,413/10,413; no-ROM 9,717 / 696, 467 files. Was: Text 5 and the gift; the field flute with `CloseStartMenu`; `SFX_Pokeflute` extracted; Pewter's Pikachu wake-up (replaces V2c checkpoint-04's tripwire); Route 12/16 Snorlax branches as a pure decision, unreachable live. |
| — | ~~D5 walkthrough (04)~~ | Passed 2026-12-21: every browser check (note 337 §20). D5 complete (#212). |
| — | ~~Plan E1: key items + Snorlax~~ | Done 2026-12-21: `notes/346-e1-plan.md`. Four checkpoints and the walkthrough; roles as D5 (DECISIONS #213). |
| — | ~~E1 checkpoint-01: Route 16 and its Snorlax~~ | Done 2026-12-21 (note 346 §5–§8). Grok PASS with five lows; Claude closed them with tests. Three brief errors corrected (a RUN writes result 2, `HideObject` updates sprites, `text_end`). ROM 10,428/10,428; no-ROM 9,732 / 696, 468 files. 124 runtime-wired maps (Route 16 was already wired). |
| — | ~~E1 checkpoint-02: Route 16's gate and west half~~ | Done 2026-12-21 (note 346 §9–§12). Luna PASS, Grok PASS with four lows (two closed with tests, two closed by reading). Cut opens the upper corridor; the guard, the binoculars helper, the bikers, the flute from (25,10). The warp carpet check now follows `ExtraWarpCheck` for every OVERWORLD map, which also fixed Route 7's gate warp. ROM 10,449/10,449; no-ROM 9,751 / 698, 469 files. 126 runtime-wired maps. |
| — | ~~E1 checkpoint-03: Route 12, its gate and its Snorlax~~ | Done 2026-12-21 (note 346 §13–§16). Luna BLOCKED only on a live CUT south of the house, moved to 04 by Claude; Grok PASS with five low test gaps, closed. Lavender's south edge, the gate and its stairs, TM39, four fishers, the Snorlax. TM PAY DAY needs SURF (brief corrected). ROM 10,479/10,479; no-ROM 9,778 / 701, 471 files. 129 runtime-wired maps. |
| — | ~~E1 checkpoint-04: the Super Rod house, Route 12's south half~~ | Done 2026-12-22 (note 346 §17–§20). Luna BLOCKED once on a test expecting cut trees to survive a battle; Claude ruled that they regrow (LoadTileBlockMap after every battle). Luna then PASS; Grok PASS with one low, closed. The SUPER ROD, the live cuts (550-square set), three south trainers, the IRON, reachable grass. ROM 10,490/10,490; no-ROM 9,788 / 702, 472 files. 130 runtime-wired maps. |
| — | ~~E1 walkthrough (05)~~ | Passed 2026-12-22 (note 346 §21), with a Route 5–8 gate on foot. E1 closed, DECISIONS #214. |
| 1 | **Plan E2: fishing, evolution, the Daycare** | Next: Claude writes the plan note (PLAN.md's E2 row; search `notes/57-findings-backlog.md` for E2). |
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

### 2026-12-22 - E1 walkthrough passed; E1 complete (user, Claude)

- The user's closing walkthrough passed: both Snorlax, Route 16's gate, Route 12 to the Super Rod house, and a Route 5–8 gate on foot. E1 closed (note 346 §21, DECISIONS #214); 23 of 36 milestones, 130 runtime-wired maps. Also: the splash reads "Click/Tap to Start" on every device (`main.ts`, the user's call, after two device-detection attempts were dropped). Save backed up to root `pkmn-save.txt` (Route16, 6.03 h). Next: plan E2.

### 2026-12-22 - E1 checkpoint-04 closed (Luna, Grok, Claude)

- Luna extracted Route12SuperRodHouse (`story/route12_super_rod_house.ts`, `BIT_GOT_SUPER_ROD`), cut Route 12's trees live and proved the south half (note 346 §18). Her first run was BLOCKED by a test expecting a cut tree to survive Fisher 5's battle. Claude ruled from `EnterMap` → `LoadMapData` → `LoadTileBlockMap` that every battle regrows cut trees (Gen 1), and she pinned the quirk. Grok PASS, one low (§19). Claude closed it, asserting the house's indoor landing (§20). Gates: typecheck; no-ROM 9,788 / 702, 446 files; ROM 10,490/10,490; build; diff check. Next: the user's walkthrough.

### 2026-12-21 - E1 checkpoint-04 briefed (Claude)

- Wrote note 346 §17 and prompts 353 (Luna) and 354 (Grok), after reading the Super Rod house's script, objects and texts and Route 12's south objects and cut blocks. The guru's brother follows C1's OLD ROD handler with bit 5 of `wStatusFlags1`. The brief maps the winding road and the Super Nerd's sight, so the walk doesn't stall as 03's did, and it carries the live CUT and a reachable grass test. Docs only. Next: Luna runs prompt 353.

### 2026-12-21 - E1 checkpoint-03 closed (Luna, Grok, Claude)

- Luna extracted Route 12 and both gate floors (`story/route12.ts`, `story/route12_gate.ts`), opened Lavender's south edge, and put Route 12's Snorlax on 01's shared event (note 346 §14). She came back BLOCKED on a live CUT whose trees are all south of the Super Rod house; Claude ruled it 04's (end of §14). Grok PASS with five low test gaps (§15). Claude's close-out (§16) corrected the brief (TM PAY DAY's ball is on a SURF island), explained Luna's stopped walks (dead ends on a winding road, and the Super Nerd's sight), and closed all five lows in `main_route12.test.ts`. Gates: typecheck; no-ROM 9,778 / 701, 471 files; ROM 10,479/10,479; build; diff check. Next: brief 04.

### 2026-12-21 - E1 checkpoint-03 briefed (Claude)

- Wrote note 346 §13 and prompts 351 (Luna) and 352 (Grok) after reading `scripts/Route12.asm`, both gate floors, Lavender's header, the toggles, the hidden item and the wild table. Split with 04 restated: Route 12 is one map, so 03 extracts all of it and registers everything generic, but proves only the north half live; 04 adds the Super Rod house and proves the south. The gate's 1F has no stop script (just the guard's line), and its doors rely on 02's carpet check. Docs only. Next: Luna runs prompt 351.

### 2026-12-21 - E1 checkpoint-02 closed (Luna, Grok, Claude)

- Luna added Route16Gate1F/2F (`story/route16_gate.ts`, the shared `story/gate_upstairs.ts`), proved one live CUT opens the upper corridor, and made the warp carpet check follow `ExtraWarpCheck` for every OVERWORLD map (note 346 §10). That fixed a D3 bug: Route 7's (11,10) gate warp was being walked past. Grok PASS with four lows (§11). Claude's check (§12) confirmed the carpet change against `home/overworld.asm`, corrected the brief's map count (124 → 126), added tests for the Biker 6 fifth tile (it's off-screen there, so the test pins the screen limit, not the range; a mutation showed it) and the stairs, and closed the wDoNotWait and PC-bicycle lows by reading the ASM and code. Gates: typecheck; no-ROM 9,751 / 698, 469 files; ROM 10,449/10,449; build; diff check. Next: brief 03.

### 2026-12-21 - E1 checkpoint-02 briefed (Claude)

- Wrote note 346 §9 and prompts 349 (Luna) and 350 (Grok), after reading `Route16Gate1F.asm`, `Route16Gate2F.asm`, their texts and objects, and `GateUpstairsScript_PrintIfFacingUp`. Found while briefing: Route 16 has Cut-tree blocks (`$60` at block (17,4), right above the road 01 called the only reachable one, and `$0b` in the north-east grass), so 02 starts with CUT; the binoculars helper isn't ported yet (§3's note for 03 said it was; corrected); the guard's (4,7) case reaches the guard with no joypad mask. Docs only. Next: Luna runs prompt 349.

### 2026-12-21 - E1 checkpoint-01 closed (Luna, Grok, Claude)

- Luna made Route 16 playable and wrote the shared Snorlax event (`story/snorlax.ts`, `story/route16.ts`) with a story reader for `wBattleResult`; the flute works live from (27,10) (note 346 §6). Grok PASS with five lows (§7). Both found that Claude's brief was wrong: a wild RUN writes result 2, as a catch does, so running clears Snorlax silently. Claude's check agreed (§8), corrected the brief in place and DECISIONS #213, and closed the lows with tests: Delay3, the grass rate and slot, both signs, the returned text exactly once. Gates: typecheck; no-ROM 9,732 / 696, 468 files; ROM 10,428/10,428; build; diff check. Next: brief 02.

### 2026-12-21 - E1 planned; checkpoint-01 briefed (Claude)

- Read `Route12.asm`, `Route16.asm`, their objects and headers, `Route16Gate1F.asm`, `Route12Gate2F.asm`, `ItemUsePokeFlute` and `PlayedFluteHadEffectText`, and what D3 and D5 left behind. Wrote `notes/346-e1-plan.md` (scope, path, notes for 02–04, symbols, §5 the checkpoint-01 brief) and prompts 347 (Luna) and 348 (Grok). DECISIONS #213; PLAN's E1 row updated. Found: the Scope and the battle flute are already done, so E1 is the Snorlax half; the script layer keeps only "won", so a Snorlax catch can't be told from a win until 01 adds a `wBattleResult` reader. Docs only. Next: Luna runs prompt 347.

### 2026-12-21 - D5 walkthrough passed; D5 and Phase D complete (user, Claude)

- The user's closing walkthrough passed every browser check: Tower 6F with the Scope, 7F, Mr. Fuji's rescue and gift, the field POKé FLUTE and Pewter's sleeping Pikachu. D5 is complete (#212, note 337 §20), and with it Phase D (22 of 36 milestones). Claude backed up the save into root `pkmn-save.txt` (Lavender Town, 5 h 52 min, 99 trainers, with the flute; untracked); the old Vermilion copy went to the scratchpad. Docs only. Next: plan E1.

### 2026-12-21 - D5 checkpoint-03 closed (Luna, Grok, Claude)

- Luna implemented prompt 344 (note 337 §17): Mr. Fuji's text 5 and the POKé FLUTE gift; the field flute (`menus/field_poke_flute.ts`, `bag.ts`, `main.ts`) with its reload, branch order, tune, default music and START close; `SFX_Pokeflute` extracted (Audio 1, channel 3, music mode; `data/audio/sfx/pokeflute.json`); Pewter's sleeping Pikachu woken with emotion 26; Route 12/16 Snorlax as a pure decision. Grok FAIL (§18): the explanation's separate print opened a new box and erased the received line before its `<PARA>` button; one low, the Pewter cases stood off the map. Claude's read-only check had found the same defect. Claude fixed both (§19): one combined print; Pikachu at step (8,4) with walkability asserted; a live assertion that the received line is up at the paragraph button (mutation caught). Grok also corrected Claude's brief: `CloseStartMenu` waits for a new A press, which the port already does. Gates: typecheck; no-ROM 9,717 / 696, 467 files; ROM 10,413/10,413; build; diff check. Next: the user's walkthrough (04).

### 2026-12-21 - D5 checkpoint-03 briefed (Claude)

- Wrote note 337 §16 and prompts 344 (Luna) and 345 (Grok), after reading `MrFujisHouse.asm`, `ItemUsePokeFlute`, `PlayedFluteHadEffectText`, `StartMenu_Item`'s close-menu path, `IsPikachuRightNextToPlayer` and `SFX_Pokeflute`. Found while briefing: every flute text and Fuji's gift is already in `text_programs.json`; `SFX_Pokeflute` (channel 3, Audio 1) isn't extracted; emotion 26 already plays when talking to Pewter's sleeping Pikachu, so the flute reuses it. Docs only. Next: Luna runs prompt 344.

### 2026-12-21 - D5 checkpoint-02 closed (Luna, Grok, Claude)

- Luna closed Grok's four test gaps from prompt 342 (note 337 §13): text 4's 10 and 20 frames as equalities, the hides between black and the fade-in, both `StopAllMusic` calls in order, and the masks sampled live with held input inert. She also added B4F's missing `controls` mask before `StopAllMusic` (`story/rocket_hideout_b4f.ts:55`). Grok PASS (§14), seven mutations caught. Its one low: §13's `hJoyHeld` finding isn't a cartridge difference (`PrintLetterDelay` calls `Joypad`, which restores `hJoyHeld`). Claude's check agreed, and Claude corrected §13 in place (§15). Gates: typecheck; no-ROM 9,678 / 695, 465 files; ROM 10,373/10,373; build; diff check. Next: brief 03.

### 2026-12-21 - D5 checkpoint-02 close-out briefed (Claude)

- Wrote note 337 §12 and prompts 342 (Luna) and 343 (Grok). It covers Grok's four test gaps: text 4's waits measured between the events, the hides between the fades, both `StopAllMusic` calls in order, and the masks observed live with held input proven inert. It also adds B4F's missing `controls` mask before `StopAllMusic` (`RocketHideoutB4F.asm:96-99`). Luna also reports on the `hJoyHeld` clear both triggers do, without fixing it. 7F's production code must not change. Docs only. Next: Luna runs prompt 342.

### 2026-12-20 - D5 checkpoint-02 implemented, checked, reviewed; stopped for the day (Luna, Claude, Grok)

- Luna wired Tower 7F, Jessie & James and Mr. Fuji's rescue (note 337 §10). Claude's check set five joypad masks to the ASM's and restored two CRLF test files to LF. Grok PASS with four low test gaps and one B4F side note (§11). Committed `fa60d48` as reviewed, not closed. The user stopped for the day. Next session: close the five items in queue row 1, then brief 03.

### 2026-12-20 - D5 checkpoint-02 briefed (Claude)

- Wrote note 337 §9 (Tower 7F, Jessie & James, Mr. Fuji's rescue and the warp) and the prompts 340 (Luna) and 341 (Grok). §9.3 lists the seven ways 7F's Jessie & James differ from B4F's. No code changed. Next: Luna runs prompt 340.

### 2026-12-20 - D5 checkpoint-01 closed (Luna, Grok, Claude)

- Luna ported `MarowakAnim` (`battle/battle_marowak_anim.ts`) and the scoped 6F tests (note 337 §6); Grok PASS with three lows (§7); committed `cc7079c`. Claude's check agreed. It closed the lows in `battle_init.test.ts`: the fade-in holds frame by frame, the OAM column skip, and the final `ClearSprites`. Grok's three surviving mutations are now caught (§8). Gates: typecheck; no-ROM 9,664 / 694, 464 files; ROM 10,358/10,358; build; diff check. Next: brief 02.

### 2026-12-20 - D5 planned; checkpoint-01 briefed (Claude)

- Read the Tower 6F/7F, Mr. Fuji's house, `MarowakAnim`, `ItemUseBall` and `ItemUsePokeFlute` ASM, and what D2 and D4 left behind. Wrote `notes/337-d5-plan.md` (scope, path, notes for 02/03, symbols, §5 the checkpoint-01 brief) and the prompts 338 (Luna) and 339 (Grok). DECISIONS #211. Found that Tower 7F has wild Pokemon (rate 20), so 02 wires them. No code changed. Next: Luna runs prompt 338.

### 2026-12-20 - D4 complete: the walkthrough passed (user, Claude)

- The user's closing walkthrough passed, with every browser check: the Game Corner, coins and slots, the Prize Room, the Hideout, Jessie & James, Giovanni and the SILPH SCOPE. It found two bugs, both fixed (the entries below). D4 is complete (DECISIONS #210, note 318 §41). PLAN, PROJECT and CLAUDE.md are updated. Next: plan D5.

### 2026-12-20 - D4 walkthrough fix 2: Hyper Beam's sound ran about 6 s too long (Claude)

- The user heard Hyper Beam's warble run too long, and the battle waited for it. A throwaway measurement found the cause: `SFX_Battle_36_Ch6` played 485 frames instead of about 121. Its `sound_loop 12, SFX_Battle_36_Ch5.loop1` points backwards into Ch5's data. The decoder in `src/rom/extractors/audio.ts` reads forward only, so the jump fell back to index 0 and Ch6 replayed its own 13-note opening 12 times.
- Fix: a reachable jump to an address outside the channel's own stream now decodes that code as its own block, appends it to the channel and points the jump there. The channel keeps its own loop counter and execute-music state. Unreachable dead jumps keep the old index-0 placeholder. Ten music files also had such dead jumps in junk decoded past a song's end; a reachability check showed none can run, so they don't change. Only `battle_36.json` changed, in `data/` and `static/`.
- All 396 SFX were scanned; this is the only one that jumps into another channel. `Music_FinalBattle_Ch1` calls into Ch2 forwards, and that was already resolved.
- New test `audio/hyper_beam_sfx.test.ts`: Ch5 121, Ch6 121, Ch8 104 frames, as computed from the ASM, and the appended loop. It fails on the old data.
- Gates: typecheck clean; no-ROM 9,657 / 694 (464 files); ROM 10,351/10,351; build passed; `git diff --check` clean.

### 2026-12-20 - D4 walkthrough fix 1: the Prize Room NPCs were silent (Claude)

- During the walkthrough, the user found that the balding guy and the gambler in the Prize Room said nothing. The cause: checkpoint 02's extractor marked both `scripted: true`, but no handler was ever registered, and both are plain `text_far` texts. Fixed in `src/rom/extractors/maps.ts`, then re-extracted; only `GameCornerPrizeRoom.json` changed, in `data/` and `static/`. A new test checks both lines and the balding guy's line in a live talk. Gates: typecheck clean; no-ROM 9,655 / 694; ROM 10,349/10,349.

### 2026-12-20 - D4 browser look 05–06b (Grok, Claude)

- Grok PASS from prompt 336 (note 318 §40): the B2F spin, B3F, the elevator's no-key line, both Jessie & James triggers with their positions and facings, the pair's battle intro, the Lift Key Rocket, and Giovanni's opener. Not reached: the TM02 and HP UP balls, and Giovanni's battle picture. About 35 minutes. Claude confirmed the six-circle party row against `SetupPokeballs`. Shots are committed in `notes/336-d4-browser-look/`.

### 2026-12-20 - D4 browser look 05–06b briefed (Claude)

- Wrote prompt 336 for Grok at medium effort: a 30-minute cap, three attempts per shot, a fixed shot list with expectations, and no Tower 6F. Added two debug warps (`Rocket Hideout B4F (elevator lobby)` at (25,15), `Rocket Hideout B4F (Giovanni)` at (24,3)) so the look can reach 06b without the LIFT KEY. Claude tried both with the driver: from (25,14), text 11 shows with the bubble over the player, then James is at (25,13) facing down and Jessie at (24,14) facing right; Giovanni's opener prints from (24,3). Driver quirks went into the prompt: shot paths must be relative (`:` splits keys), and headless needs about 9 s for the pair to settle. Typecheck and `debug_panel.test.ts` pass.

### 2026-12-20 - D4 checkpoint-06b closed (Claude)

- Closed Grok's five lows (note 318 §39) with test-only changes: a stale ON_LEFT case, the bubble target pinned to the player, Giovanni talked to from (26,3), the items test moved off the wall (25,4) onto (24,3), and the Jessie & James win test now asserting that neither James nor Jessie is in `defeatedTrainers`. Both of Grok's uncaught mutants are now caught (1 and 6 failures). §37's two overclaims are corrected in place.
- Gates: typecheck clean; no-ROM 9,654 pass / 694 skip, 437 passed / 26 skipped (463 files); ROM 10,348/10,348; build passed (352 modules); `git diff --check` clean.

### 2026-12-20 - D4 checkpoint-06b reviewed (Grok)

- Grok PASS (note 318 §38). No production defect; 4 of 6 mutations caught. Five low findings: the ON_LEFT clear and the bubble target are untested; Giovanni is never talked to from (26,3); the items test stands on the wall square (25,4); and §37 overclaims in two places. Claude's two lows drop. Gates matched Claude's. Committed as reviewed, not closed.

### 2026-12-20 - D4 checkpoint-06b implemented; block cleared (Luna, Claude)

- Luna implemented note 318 §36 from prompt 334: a new B4F dispatcher in `overworld/rocket_hideout_b4f.ts`, the Jessie & James and Giovanni events in `story/rocket_hideout_b4f.ts`, nine integration cases, ten mutations caught. Her evidence is §37. She stopped BLOCKED because 7 of the 06a elevator tests in `overworld/elevator.test.ts` crossed row 14, which now (correctly) starts the pair.
- Claude cleared the block. The cause was the brief's error. The 06a elevator block now stages `EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES` in a `beforeEach`; no assertion changed. Claude also converted two of Luna's files back to LF, did the ASM check (it passed, with two lows for Grok) and clarified prompt 335 on Tower 6F and this test change.
- Gates: typecheck pass; no-ROM 9,652 pass / 694 skip (463 files); ROM 10,346/10,346. Still uncommitted, as in 06a: the slice is committed after Grok's review (§38).

### 2026-12-20 - D4 checkpoint-06b briefed (Claude)
Note 318 §36, prompts 334 and 335. It covers B4F's dispatch, with the trigger ahead of the trainer test, Jessie & James on Mt. Moon's pattern, Giovanni and the SCOPE.
Differences from Mt. Moon:
- James and Jessie appear after text 11 and walk down, James first.
- The walk lengths and facings depend on the side, under pret's inverted `ON_LEFT` name.
- The party is `$2b` (index 42).
- `EVENT_6A0` is never reset on a win, so a later loss to Giovanni clears it.

Giovanni's evil meet music starts before the text's button wait. The trigger can't be avoided: every way out of the elevator lobby crosses (24,14) or (25,14). Docs only.

### 2026-12-20 - D4 checkpoint-06a closed (Claude)
My ASM check agreed with Luna's §32 and Grok's §33. I closed Grok's five lows (note 318 §35). I corrected my brief's bank and IRON lines in place. The item tests now stand on open squares, with a flood fill proving B4F's two parts never meet. I removed the `prompt_end` label: the end text ends in `jp TextScriptEnd`, and only that entry left `text_programs.json`. A real loss on B4F leaves no key. 06b must put Jessie & James's trigger above the beaten-Rocket return. Gates: ROM 10,337/10,337; no-ROM 9,643 / 694; typecheck, build and `git diff --check` clean. Next: brief 06b as §36.

### 2026-12-20 - D4 checkpoint-06a reviewed; stopped for the day (Luna, Grok, Claude)
Luna implemented 06a (note 318 §32). The user skipped the browser look; one look after 06b will cover 05–06b. Grok PASS (§33), with five lows: two brief errors (the shake's sounds are Audio 1's bank `$02`; IRON is in the elevator part, and its test stands on walls), a `prompt_end` label at the after-battle text, a loss test staged on Oak's Lab, and the beaten-Rocket return where 06b's trigger must go. Grok's gates: ROM 10,336/10,336; no-ROM 9,642 / 694. Committed as reviewed, so the work isn't left uncommitted overnight. Claude hasn't checked it or rerun the gates. Next: §34's list.

### 2026-12-19 - D4 checkpoint-06a briefed (Claude)
Split 06 as the plan expected. 06a (note 318 §31, prompts 332 and 333) covers B4F and the elevator: the Rocket whose end text drops the LIFT KEY, the elevator's key check, its ROM rows and its extra `Delay3` (a 12-frame prelude where Celadon's is 9), the four elevator doors now resolving, and B4F's two unconnected parts. Giovanni's talk and Jessie & James's trigger stay inert until 06b. Prompt 332 now says to append the evidence at the very end of the file. Docs only.

### 2026-12-19 - D4 checkpoint-05 closed (Luna, Grok, Claude)
Luna implemented 05 (note 318 §27): the spinner engine, its extracted rows and tiles, `SFX_ARROW_TILES`, and B2F and B3F with their Rockets, items and hidden NUGGET. Grok's FAIL (§28) found three defects. The spin picture has its own IMAGEINDEX, separate from the step's facing; the four `CopyVideoData` frames come before the move, not after; and Pikachu copies the standing frame. Luna fixed all three (§29). My check (§30) agrees with the ASM, and Grok's escaped Pikachu mutation now fails. I also moved Grok's *Mutations* and *Gates* back under §28.
Gates, run by Claude: ROM 10,302/10,302; no-ROM 9,612 / 690, 460 files; typecheck and build pass. 119 runtime-wired maps, 121 extracted. No browser look after the fixes (the user's call).
Next: brief 06.

### 2026-12-19 - D4 checkpoint-05 briefed (Claude)
Briefed 05 as note 318 §26, with prompts 330 (Luna) and 331 (Grok). It covers:
- the spinner engine: arrow rows from the ROM, read backwards; the facing rotation; the arrow tiles by parity; no walk animation; Pikachu copying the player's facing;
- B2F and B3F with their Rockets, items and hidden NUGGET.
Correction to the plan: each spinning pass costs 4 extra frames, because each of `LoadSpinnerArrowTiles`' four copies waits a frame. So spinning is slower than walking; §3 is fixed in place. The prompts now carry a fixed work order (gates before the browser), a three-attempt stop rule and the new browser driver.

### 2026-12-19 - D4 checkpoint-04 closed (Luna, Grok, Claude)
Luna implemented 04 (note 318 §22): the guard, his walk-offs and Pikachu's step, the poster and stairs, and Hideout B1F with its door bug kept. Its browser look overran badly (most of a 3-hour session, no target pictures). From now on the cap is 30 minutes, 45 at most, then a hard stop, and no harness workarounds.
My check and Grok's FAIL (§23) found the same defect: `ReplaceTileBlock` redraws by a linear address window, not a screen rectangle, so the poster and the post-exit wall callback skipped a 14-frame redraw. Luna fixed it from prompt 329 (§24), with no browser.
Gates, run by Claude: ROM 10,275/10,275; no-ROM 9,588 / 687, 457 files; typecheck and build pass. 117 runtime-wired maps, 119 extracted.
Next: brief 05. A Sonnet subagent built `tools/browser-driver.mjs` (see `tools/README.md`): it boots the game muted on 5179, skips the intro, turns Encounters off, warps by debug label, presses keys and takes screenshots. Its Playwright lives in `%TEMP%\pkmn-d4-playwright` (`PLAYWRIGHT_PATH` overrides it; the README has the reinstall line). Every Luna/Grok prompt points to it instead of a hand-built harness.

### 2026-12-19 - D4 checkpoint-04 briefed (Claude)
Refreshed `refs/` first: engine +189, gen1recomp +41, oldamber +4 (README only), pokeyellow and dmg unchanged. Our `scaleStats` already matches the engine's new stat-rollover fix.
Briefed 04 as note 318 §21, with prompts 327 (Luna) and 328 (Grok). It covers:
- the guard's talk, meet music, battle and three walk-offs, with Pikachu's step;
- the poster switch, with its two sounds and redraw;
- the stairs, and B1F with its five Rockets, items and hidden PP UP;
- the door and its kept `CheckEventHL` bug;
- B1F's menu-reload row.
B2F and the elevator stay unextracted, and their four warps must fail safely.

### 2026-12-19 - D4 checkpoint-03b closed (Luna, Grok, Claude)
Luna implemented 03b (note 318 §18). Covered:
- the match check with each bet's lines;
- both re-roll rules;
- the four rewards, and "Yeah!" with its pause;
- the 300's `Random` (carry 0, traced through `PlaySound`);
- the BGP and OBP0 flashes;
- the "lined up!" box;
- the payout, with the music muted through the count and coins capped at 9999.

Grok's FAIL (§19) was one defect, which my read-only check had also found: the winning symbol was drawn one tile low, and a test pinned it. Fixed, and the old row fails the test (§20). ROM 10,233/10,233. No-ROM 9,549 pass / 684 skip, 454 files. Typecheck and build pass. The slot machine is complete. Next: brief checkpoint-04.

### 2026-12-18 - D4 checkpoint-03b briefed (Claude)
Note 318 §17, prompts 325 and 326. Covers `SlotMachine_CheckForMatches` through `SlotMachine_PayCoinsToPlayer`. Pinned quirks:
- Only the first matching line counts.
- A match the flags don't allow re-rolls wheel 3 with no limit; with no match, the reroll counter is decremented before it is tested, so at most 3 re-rolls.
- The 300 reward clears the flags only when `Random` is `$80` or above (Luna traces the carry from `PlaySound`).
- `AddBCD` caps coins at 9999 while the payout keeps counting down.
- The music is paused during the count.
- " lined up!" starts at (5,14), after the winning symbol.

Docs only.

### 2026-12-18 - D4 checkpoint-03a closed (Luna, Grok, Claude)
Luna implemented 03a (note 318 §14). Grok's review (§15) was a FAIL, and both defects came from my brief:
- Wheel 2 outside 7/BAR mode stopped on the opposite condition from the cartridge (§13.7 had it backwards).
- After wheel 3 was armed, another A press played no stop sound.

I fixed both, plus Grok's four lows (§16):
- The bet text waited three frames twice.
- `slots_1.png` held 11 tiles past `SlotMachineTiles1End` (37 tiles, not 48).
- A third slip counter the cartridge doesn't have.
- Three untested details: the palette rows, setting bit 7 without clearing bit 6, and the carry into `Random`.

All seven mutations were caught. ROM 10,210/10,210. No-ROM 9,526 pass / 684 skip, 454 files. Typecheck and build pass. This time Grok reviewed before I checked Luna's work; the brief errors would have reached Grok either way.

### 2026-12-18 - D4 checkpoint-03a briefed (Claude)
Note 318 §13, prompts 323 and 324. Checkpoint 03 split: 03a is all of `slot_machine.asm` except `SlotMachine_CheckForMatches` and what only it calls (03b); 03a prints `NotThisTimeText` after the spin as the only stand-in, and extracts all slot assets. Pinned quirks: the `$1c` tile over-read, the 20-byte clear that makes the wheels jump on the first spin, wheel 1's bit-7 bug, `+ 1` on the lucky machine, and letter delay from the second round (`DisplayTwoOptionMenu` clears `BIT_NO_TEXT_DELAY`). Docs only.

### 2026-12-18 - D4 checkpoint-02 closed (Luna built, Grok reviewed, Claude closed)
The Prize Room: map, ROM prize data, both boxes, every refusal, coins taken only after a successful give (note 318 §10). Grok PASS, four low findings (§11), all closed. Claude's check found that `call PrintText` texts in both Game Corner files were drawn without clearing the message box, leaving stale letters; fixed, with exact-text tests (§12). 118 maps extracted, 116 runtime-wired. Gates: typecheck and build pass; no-ROM 9,480 / 679 skip; ROM 10,159/10,159. Committed locally.

### 2026-12-18 - D4 checkpoint-02 briefed (Claude)
Note 318 §9, prompts 321 and 322: the Prize Room map, the prize data read from the ROM, `CeladonPrizeMenu`'s two boxes (the prize box overwrites the coin box's bottom border on row 2, and the redraw overwrites it back), every refusal, coins taken only after a successful give, a `subtractCoins` command. Found while briefing: the prize vendor is a `dict`, not a `dict2`, so every path closes through `HoldTextDisplayOpen` without a button wait (unlike the vending machine). Docs only.

### 2026-12-18 - D4 checkpoint-01 closed (Grok reviewed, Claude closed)

Grok passed it with five low test gaps (note 318 §7). Claude added a test for each: the givers' `jr nc` at 9991, hidden-coin work before the text box, the clerk checking the cap before money, a failed coin falling through to a sign, and the menu reload re-arming the wall. Each matching mutation now fails (§8). Gates: typecheck and build pass; no-ROM 9,466 / 677 skip; ROM 10,143/10,143. Committed locally.

### 2026-12-18 - D4 checkpoint-01 implemented (Luna) and checked (Claude)

Luna built the Game Corner, saved coins, the clerk, the three coin gifts, the 12 hidden coins, the slot machines' refusals and the lucky draw. Evidence is in note 318 §6. All 10 mutations were caught. Claude checked the work against the ASM and ran the gates again: typecheck passes; no-ROM 9,465 / 677 skip; ROM 10,142/10,142. Luna corrected §5.10: closing START doesn't reload the map, so the reload is wired on the submenus that do. No browser look was done (Luna's browser launch was refused); that is left to the review or the checkpoint-07 walkthrough. Nothing is committed yet; Grok reviews next.

### 2026-12-18 - D4 checkpoint-01 briefed (Claude)
Note 318 §5, prompts 319 and 320: the Game Corner, coins in the save, the clerk and coin box, the three givers (one with the `jr z` cap bug), 12 hidden coins (the 40-coin spot pays 20), the slot machines' refusals and the lucky draw. Machines that would play do nothing until 03; the guard and poster wait for 04. Docs only.

### 2026-12-18 - D4 planned (Claude)
`notes/318-d4-plan.md`: 7 maps in six checkpoints, then the walkthrough (01 Game Corner and coins, 02 Prize Room, 03 slots, 04 the guard and B1F, 05 spinners, 06 B4F, the elevator and Giovanni). Roles as D3's, confirmed by the user (DECISIONS #209). Found while planning: three cartridge bugs to keep (the 40-coin spot pays 20, a coin giver's inverted cap test, B1F's door sound on every entry); the slot, spinner and smile-bubble assets and four SFX aren't extracted; the Scope makes Tower 6F's Marowak throw until D5 (`notes/57`). Docs only; no suite run.

### 2026-12-17 - D3 complete
The user's walkthrough passed (note 305 §29) after three fixes found on the way (§26–§28). D3 closed: DECISIONS #208, milestone lines in CLAUDE, PROJECT, PLAN and STATUS. 20 of 36 milestones. Next: plan D4.

### 2026-12-17 - D3 walkthrough: SFX duty patterns
Studying Ice Beam's sound (correct) found the SFX engine using `duty_cycle_pattern` only for cries and starting other sounds at duty 2. Now as the cartridge: patterns for every sound, duty 0 at start. About ten move sounds, the shooting star and the Faint Thud change (note 305 §28). ROM 10,104/10,104; no-ROM 9,429 / 675, 447 files.

### 2026-12-17 - D3 walkthrough: battle-bag swap fix
The user found a SELECT swap in the battle bag forgotten after using the item. The port swapped a decoded copy, and the used item was removed by the copy's index from the real bag, so it could take the wrong item. Now written back to the bag bytes, with a live-battle test (note 305 §27). ROM 10,104/10,104; no-ROM 9,425 / 675.

### 2026-12-17 - D3 walkthrough: elevator music fix
The user's walkthrough found the music distorted after riding the elevator. The cause was channel 1's pitch sweep, left on by the cut-off collision bumps. The port skipped the cartridge's three `rAUD1SWEEP = $08` writes (StopAllAudio, InitMusicVariables, the CHAN5 InitSFXVariables); they are added, with tests (note 305 §26). ROM 10,104/10,104; no-ROM 9,424 / 675. Walkthrough continues.

### 2026-12-17 - D3 checkpoint-06 done (Erika and the Gym)
Luna built the Gym; her correction holds (Erika's meeting music plays, the male tune), and two sight-4 trainers really see three squares. Claude's check fixed the badge-info text id (10 to 9) and added a held-input walk from the cut city tree around the Gramps into the Gym. Grok PASS; both low findings fixed: §22 no longer claims an obedience test, and the exit test now steps off both Gym warp tiles. ROM 10,104/10,104; no-ROM 9,429 pass / 675 skip, 446 files. Committed. Checkpoint-07, the user's walkthrough, is in note 305 §25.

### 2026-12-17 - D3 checkpoint-05 done (the elevator)
Field SOFTBOILED moved to F2 (the user, DECISIONS #207). Luna built the elevator; Claude's check found the right-hand mat always led to 1F (Luna's §19 "correction" misread the ASM's fall-through) and the first bump a frame late, both fixed with tests. Grok PASS, agreeing; its low finding (the old-save case checked one mat) is fixed. ROM 10,071/10,071; no-ROM 9,398 pass / 673 skip, 443 files. Committed. Checkpoint-06 (Erika) is briefed: note 305 §21, prompts 316 and 317.

### 2026-12-17 - D3 checkpoint-04 done (the Dept Store)
The six Dept Store maps, the vending machines, the thirsty girl, the TM18 clerk, and field use for the drinks, X items and POKé DOLL. Claude fixed two defects (the TM18 clerk's early explanation; the drink box's border on row 12). ROM 10,043/10,043; no-ROM 9,372 pass / 671 skip. Grok PASS; its one low finding was audible, and is fixed. Committed (`42d6752`). Checkpoint-05 (the elevator) is briefed: note 305 §18, prompts 314 and 315.

### 2026-12-17 - D3 checkpoint-03 player-verified; stopped for the day (Claude)
The user's check of the Mansion, Eevee and the counter rule: "everything works perfectly". No code changed. Checkpoint-04 (the Dept Store) is briefed and waits for Luna.
The phone check (note 273 §3) also passed; nothing is waiting on the user's testing now.

### 2026-12-16 - D3 checkpoint-03 done (the Mansion and Eevee); checkpoint-04 briefed (Claude)
Grok PASS; two low frame notes went to `notes/57` under J2. Committed. Checkpoint-04's brief is note 305 §15, prompts 312 and 313.

### 2026-12-16 - D3 checkpoint-03 built (Luna) and checked (Claude)
Five Mansion maps, Eevee, clip 23 in field scripts, and the door step that respects walls. Claude's check found that Eevee could be taken from across its table: the port let you talk over any solid tile. Now only each tileset's counter tiles count, on every map. Added the missing walks and button tests. ROM 9,962/9,962; no-ROM 9,299 pass / 663 skip. Luna's browser walk was partial; the user will check by hand. Review next (note 311). Detail: note 305 §13.

### 2026-12-16 - D3 checkpoint-03 briefed (Claude)
- Note 305 §12, prompts 310 and 311. Found while briefing: the Mansion's two halves never meet, and only the back alley leads to Eevee; and the port's step off a door ignores walls, which the back stairs would show (§12.3). Docs only.

### 2026-12-16 - D3 checkpoint-02 done (Celadon City)
- Grok FAIL: using the COIN CASE in the field printed nothing, which Claude's check had missed. Fixed with the cartridge's text (it shows `0`, not `0000`), and Pikachu is now tested through the four doors (note 305 §11). Committed. ROM 9,916/9,916; no-ROM 9,260 / 656 skip, 435 files.

### 2026-12-16 - D3 checkpoint-02 built and checked (Luna, Claude)

Celadon City, four buildings and Route 16's strip (note 305 §9). Claude fixed Poliwrath's box, removed nine early map names and added six tests by button. TM41's giver is on an island: SURF, so F2. ROM 9,915/9,915; no-ROM 9,259 pass / 656 skip. Code uncommitted until Grok's review.

### 2026-12-16 - D3 checkpoint-02 briefed (Claude)
- Note 305 §8, prompts 308 and 309. The plan was wrong on one point, now fixed: the PP Up in Celadon needs no Cut. Docs only.

### 2026-12-16 - D3 checkpoint-01 done (Routes 7–8, the Underground Path)
- Sonnet 5.5 reviewed it as a subagent (the user was away): PASS, four low findings, two of them fixed in the tests (note 305 §7). Committed. ROM 9,883/9,883; no-ROM 9,234 / 649.

### 2026-12-16 - D3 checkpoint-01 built (Luna) and checked (Claude)
- Seven maps from Lavender to Route 7, and the two guards. Claude found no code defect, but three tests that proved too little; fixed, with two new walking tests (note 305 §5, Claude's check).
- Typecheck and build pass; ROM 9,883/9,883; no-ROM 9,234 pass / 649 skip. Code uncommitted, waiting for Grok.

### 2026-12-16 - D3 checkpoint-01 briefed (Claude)
- Roles and the player gate confirmed by the user (DECISIONS #206). The brief is note 305 §4; the prompts are notes 306 and 307. Docs only; no suite run.

### 2026-12-16 - D3 planned (Claude)
- `notes/305-d3-plan.md`: 25 maps in six checkpoints, then the walkthrough. New engine work: the vending machine, the elevator, SOFTBOILED in the field. The Game Corner stays D4's. Docs only; no suite run.
- Found while planning: `push_boulder`, `safari_zone_pa` and Pikachu's clip 23 were never extracted; `subtractMoney` throws when a drink costs more than the checked ¥200 (§3).

### 2026-12-16 - D2 closed (Claude)
- DECISIONS #205 and the milestone lines in CLAUDE, PROJECT, PLAN and STATUS; C3's and D1's queue rows moved to `HISTORY.md`. Docs only; no suite run.

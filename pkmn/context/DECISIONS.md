# DECISIONS — settled choices and why

Don't relitigate without new information. Add new entries at the bottom, dated.

1. **Base project = `pokemon-yellow-typescript-main`** (2026-07-27). It has the complete engine (battle, menus, audio, save, 375 tests). `pokered.ts-main` was the user's original focus but only has generated map scaffolding — archived. Disassemblies are reference/source data only.
2. **No ROM, ever, at runtime** (2026-07-27). User has no dump handy (original cartridge only). All data generated at build time from `pokeyellow-master`'s readable ASM + pre-decoded PNGs. Hobby project, never distributed — using pret's public disassembly assets locally is fine.
3. **Serve real static files; don't reimplement the fetch-override** (2026-07-27). Engine consumers (`fetchJson`, `loadImage`) already fall back to plain network/file loading. Vite `publicDir` + files at the contract paths = zero interception code.
4. **Keep `src/rom/` in place, unused** (2026-07-27). It's the schema authority and a possible future feature (real cartridge dump → ROM mode). Deleting buys nothing.
5. **12-map parity before world expansion** (2026-07-27). Match the existing demo scope first so "playable, ROM-free" lands early; each further map is an incremental repeat.
6. **Randomizer is cosmetic-only** (2026-07-27). ⚠ *The "per-species, seeded per save" part is **superseded by #22** — the roll is per battle encounter and nothing is persisted. The Gen 2 exclusion below is **amended by #23**. Read #21–#23 first; what survives here is the cosmetic-only guarantee and the chokepoint.* Remap consulted only inside `loadPokemonSprites`; battle logic untouched; pool = `pkmn-sprites/` multi-gen sheets. Party-list category icons intentionally not remapped. Chosen over per-instance `displaySpeciesId` for minimal surface area.

    **Amended 2026-07-30:** User supplied a full individual-sprite tree under
    `pkmn-sprites/pokemonGen{1,2}/` (dex-numbered PNGs, fronts/backs, Gen2 shiny,
    Crystal animated GIFs). **That tree is the preferred randomizer source.**
    Mega-sheets at `pkmn-sprites/*.png` are optional/legacy. Sheet slicing is no
    longer the default P6-1 plan. Layout inventory lives in
    `STATUS.md` Notes.

    **Scope freeze for Yellow recreation (2026-07-30):** Finish authentic
    Pokemon Yellow ROM-free first. Until that ships:
    - Battle art = **static PNG only** (no GIF frame playback — Yellow never had that).
    - **Shinies ignored.** ~~Gen 2 art ignored~~ → **amended by #23**: Gen 2 *art* (gold/silver/crystal, dex 1–151) is now in the pool; Gen 2 *content* (Johto dex, Unown) stays out.
    - Crystal animated GIFs + broader multi-gen randomizer are **post-Yellow /
      possible post-game backlog**, not P6 v1 requirements.
    - Gray monochrome stays out (user deleted). Gen1 individual folders under
      `pkmn-sprites/pokemonGen1/` may feed a later randomizer; they do not block
      Phases 4–5.
7. **Audio deferred to stretch** (2026-07-27). Needs an ASM music-command parser; the engine's `channels[].commands[]` JSON format is already defined, so it's "write a parser" later, not a redesign — and it must not block playability.
8. **Six-file context system at `pkmn/` root** (2026-07-27). CLAUDE.md (rules) + context/{PROJECT,ARCHITECTURE,PLAN,PROGRESS,DECISIONS,CONVENTIONS}.md carry state across sessions. *(Superseded in part by #11 — the live log is now `context/STATUS.md`; renamed by #19.)*
9. **`pokered-master` and `pokered.ts-main` deleted** (2026-07-27). Neither contained logic absent from yellow-ts + pokeyellow-master; both re-downloadable (pret/pokered, mattbruv/pokered.ts). Before deletion, pokered.ts-main's sole asset — the Python map parsers (`blocks.py`/`maps.py`/`map_ts.py`/`setup.py`, verified working `.bst` 16-bytes-per-block and map-header-ASM parsing) — was salvaged to `reference/pokered-ts-map-scripts/` as Phase 3 reference. *⚠ 2026-09-22: that salvage was not carried into this workspace and is gone; `refs/pokeyellow` + the ROM extractors cover the need (#26).*

10. **PSYCHIC: generate the asymmetric type chart** (2026-07-29). *Resolves the open question that blocked Phase 2.*

    Evidence: `damage.ts:getTypeEffectiveness()` compares chart strings with raw `===` — against the move's `type` (which is `PSYCHIC_TYPE`, from `TYPE_NAMES[24]`) on the attacker side, and against the species' `type1`/`type2` (which `pokemon.ts` converts to `PSYCHIC`) on the defender side. Nothing normalizes between them. The ROM extractor writes `PSYCHIC_TYPE` on *both* sides, so **the ROM path itself never applies a matchup where Psychic is the defender** — Bug isn't super-effective against Psychic mons, Psychic doesn't resist Psychic.

    Three options: bug-compatible (`PSYCHIC_TYPE` both sides), `PSYCHIC` both sides (the *worst* option — it fixes defenders but breaks every Psychic attack), and asymmetric. **Chosen: asymmetric** — `attacker: 'PSYCHIC_TYPE'`, `defender: 'PSYCHIC'`, so both sides match.

    **Confirmed empirically 2026-07-29** against the real extracted `type_chart.json`: the chart carries `PSYCHIC_TYPE` on both sides, `moves.json` gives `PSYCHIC_M` type `PSYCHIC_TYPE`, and `pokemon.json` gives Alakazam `type1: PSYCHIC`. Four chart rows are therefore dead in the running game — Bug→Psychic 2×, Fighting→Psychic 0.5×, Psychic→Psychic 0.5×, Ghost→Psychic 0×. This is a fidelity bug introduced by the TypeScript port (the original compares numeric type IDs, where attack and defence share ID 24), not a Gen 1 quirk to preserve.

    Since #14, this is a **post-processing step on extracted output** rather than a generator behavior: patch `extractTypeChart`'s result in the pipeline, never hand-edit `data/`. Keep Ghost→Psychic at 0 — *that* one is the authentic Gen 1 bug. The change makes `type_chart.json` deviate from literal ROM bytes, so the corresponding assertion in `src/rom/__tests__/extraction.test.ts` may need updating alongside it.

    *⚠ 2026-09-22: the implementation (P2-3) was lost with the old copy (#26). The decision stands. The bug was re-confirmed on vanilla upstream the same day, with the same evidence as above. Rebuild in **V5**.*

11. **One file is THE live handoff log** (now `context/STATUS.md`) (2026-07-29). The project is built in small increments by whichever agent is available (Claude, Grok, GPT). One file records live state — current phase, ordered work queue, open questions, session log — and every agent reads it first and updates it last. `context/HISTORY.md` is the archive of older session entries. Rationale: two competing "current state" files guarantee drift, and the failure mode being defended against is an agent starting from scratch while the user pays twice.

12. **Work is decomposed into numbered single-sitting units** (2026-07-29). P2-1 … P7-3 in PLAN.md, mirrored as a claimable queue in the tracker. One unit per session, no batching. Rationale: matches how the user actually funds the project, and makes an interrupted session recoverable by a different agent.

13. **Reuse `MAP_METADATA` rather than re-curating it** (2026-07-29). `src/rom/extractors/maps.ts` already contains hand-curated per-map NPC ids, ROM-index filters, connection ordering and sign ordering that are *not* derivable from the ASM — they encode the demo's specific NPC subset and ordering. Phase 3 lifts that table into shared data the generator consumes instead of rebuilding the curation. Re-deriving it would silently change NPC identity strings that `src/story/` scripts depend on.

14. **The user's own cartridge dump is the build-time data source** (2026-07-29). *This supersedes the ASM-parsing approach and closes O-1 below.* The user dumped their own retail cartridge with a hardware dumper. The file — `game/pokeyellow.gbc`, 1,048,576 bytes, SHA1 `cc7d03262ebfaf2f06772c1a480c7d9d5f4a38e1` — matches both `src/rom/rom_offsets.ts` and pret's `roms.sha1` for `Pokemon Yellow (UE) [C][!]`. `npm run setup pokeyellow.gbc` emitted 156 files and brought the test suite from unrunnable to **375/375 passing**, including the 41 extraction ground-truth tests.

    **This does not change what gets shipped.** The ROM is a build-time input; the game still loads plain static JSON + PNG, the upload screen still gets deleted, and playing still requires no ROM. Decision #2's real constraint was "the user has no dump" — that is now false, and #2's runtime guarantee is untouched.

    Kept out of version control by the existing `.gitignore` (`*.gbc`, `*.gb`). Personal use only, consistent with the project's never-distributed status.

15. **ASM generators parked, not deleted** (2026-07-29). `scripts/gen/{asm_source,gen_moves,gen_types}.ts` stay in the tree; PLAN units P2-4 … P2-11 are cancelled. Their only value was independence from a dump, which #14 removes. They become relevant again only if we later want to *modify* game data rather than reproduce it (a romhack-style change is far easier to express as an ASM-source edit than as a binary patch). Reversible: the roadmap for them is preserved in git-less form in PLAN.md's "Parked" section. *⚠ 2026-09-22: `scripts/gen/` and that PLAN section are gone with the old copy (#26). Not rebuilt; if romhack-style data edits are ever wanted, this becomes a new decision.*

16. **Static layout: `static/` is Vite `publicDir`; `data/` stays for vitest** (2026-07-30). Resolves the open questions on publicDir name and dual copies.

    - **`data/`** — JSON only, produced by `npm run setup`. Vitest mock fetch reads here (`src/test/setup.ts`). Unchanged contract.
    - **`static/`** — Vite `publicDir`. Setup writes `static/gfx/**` (PNGs + title `.tilemap`s), then **mirrors `data/` → `static/`** so the browser can `fetch('pokemon.json')` and load `/gfx/...` without ROM injection.
    - **Why two dirs:** tests hard-exit without `data/`; the browser needs a single public root that also holds graphics. One mirrored copy at setup end is simpler than dual-writing every JSON path.
    - **`base`** originally kept as GH-pages-style `/pokemon-yellow-typescript/`;
      **superseded by #17** (`base: '/'`).
    - **Legacy root `gfx/`** removed by setup if present; assets live only under `static/gfx/`. Both `data/` and `static/` are gitignored.

    *⚠ 2026-09-22: the layout decision stands; its implementation (P5-1) was lost (#26). Rebuilt in R1a (setup writes `static/`) and R1b (`publicDir: 'static'`). "Both gitignored" is superseded by #18: both are committed in R1c.*

17. **Deploy targets: local first; Netlify only after full product — not GitHub Pages** (2026-07-30).
    User: will not host on GH Pages; play locally. Vite `base` is **`'/'`**.
    Absolute `/gfx/**` and relative JSON fetches work without a path prefix.
    `resolveAssetUrl()` stays as a thin helper if a subpath is ever needed.
    *⚠ 2026-09-22: upstream still has `base: '/pokemon-yellow-typescript/'` and no `resolveAssetUrl()`. Both were in the lost copy only (#26). R1b sets `base: '/'`; add a helper only if a subpath is ever really needed.*

    **Amended same day:** Netlify/hosting is **DEAD LAST**. Do not work on
    deploy until the user considers the product fully working (SFX, randomizer,
    polish as they want). Until then local `npx vite` only. When eventually
    wanted: `npm run setup` + `npm run build`, publish `dist/`.

18. **Extracted data committed; ROM for development only** (2026-08-04). *Complements #14.* The ROM (`pokeyellow.gbc`, user's own cartridge dump) is used during development to extract data via `npm run setup pokeyellow.gbc`. The extracted output (JSON + PNG in `data/` and `static/`) is committed to the repo. The final product runs from these committed static files — no ROM, no extraction step needed.

    **Development workflow:** add maps to `EXTRACTABLE_MAPS`, re-run `npm run setup pokeyellow.gbc`, commit the new output. The ROM stays gitignored; only the extracted data is committed.

    **`src/rom/` stays:** the ROM extractors remain as both the extraction system and the schema authority (DECISIONS #4). They are actively used during development.

    **Plan restructured:** 90 slices → **29 slices** (R1–X2). Phase R (1 slice) commits all extracted data. Phases A–I follow game story order with bigger milestone-oriented slices.

19. **Context system flattened to one level; `CLAUDE.md` is the entry point** (2026-09-05). *Extends #8 and #11.* The nested `context/agent/` onboarding pack (`00-readme` … `06-ui-context`) is removed. It duplicated the top-level knowledge base — `agent/02` restated `PROJECT.md`, `agent/03` restated `ARCHITECTURE.md`, `agent/04`/`05` restated `CONVENTIONS.md` — which is the same two-copies-drift failure #11 was written to prevent, one level down.

    **New layout (7 files, flat):**

    | File | Role |
    |---|---|
    | `STATUS.md` | the live handoff log — read first, update last (was `agent/01-progress-tracker.md`) |
    | `PROJECT.md` | what and why; goals, non-goals, success criteria (absorbed `agent/02`) |
    | `ARCHITECTURE.md` | data pipeline, contract, invariants, rendering/asset rules (absorbed `agent/03` + `agent/06`) |
    | `PLAN.md` | the 29-slice roadmap (R1–X2) |
    | `DECISIONS.md` | this file |
    | `CONVENTIONS.md` | session contract, code standards, naming traps, verification (absorbed `agent/04` + `agent/05`) |
    | `HISTORY.md` | archived session entries (was `PROGRESS.md`) |

    `PROGRESS.md` → `HISTORY.md` removes the last naming collision: "PROGRESS" and "progress-tracker" were two different files meaning opposite things (archive vs live), which is exactly what #11 had to spend a paragraph disambiguating.

    Root `CLAUDE.md` absorbed `agent/00-readme.md` and now carries the reading
    order, so the numbered filename prefixes are no longer needed. The
    third-party context-engineering article (`context/README.md`) is parked as
    `context/_reference-article.md` — it is human background reading, not project
    state, and a file named `README.md` inside `context/` read as an entry point
    it never was.

20. **Workspace layout: `game/` + gitignored `refs/`; five reference repos on pinned branches** (2026-09-05). *Extends #1, #2, #9.*

    The root is the git repo. Reference material is not vendored into it — it lives in `refs/`, a **gitignored** directory of clones refreshed by `./pull-refs.sh`. Renames: `pokemon-yellow-typescript-main/` → **`game/`**, `pokeyellow-master/` → **`refs/pokeyellow/`**, and the salvaged pokered.ts map scripts (#9) belong under **`notes/`** if still wanted — `refs/` is for clones only. New `notes/` holds our own spec notes and comparisons.

    **`game/` is a copy, not a remote.** Upstream is `gididaf/pokemon-yellow-typescript`; we cannot push back to it, so its files were copied into this repo and we own them from here. No upstream merges.

    **The five refs, each pinned to the branch it actually develops on** — `origin/master` is wrong for most of them, which is the whole reason the branch is recorded here:

    | Dir | Repo | Branch | Role |
    |---|---|---|---|
    | `refs/pokeyellow/` | pret/pokeyellow | `master` | the disassembly — ground truth (pret still uses master) |
    | `refs/gen1recomp/` | bryanthaboi/gen1recomp | **`dev`** | Lua full-game + `gen1_faithful` |
    | `refs/oldamber/` | spiritsnails/oldamber | `main` | full Red/Blue in C — matters past Viridian |
    | `refs/engine/` | pkmn/engine | `main` | battle oracle |
    | `refs/dmg/` | pkmn/dmg | `main` | one-move damage math |

    **Precedence:** where a reference disagrees with `refs/pokeyellow/`, the disassembly wins. It is the cartridge; the others are implementations of it, valuable for behavior that is hard to read out of ASM.

    **Why gitignored:** they are large, they are not ours, and they must stay pristine to be trustworthy as a spec. Anything learned from them gets written into `notes/` or the context files, never into the clone. `pull-refs.sh` also clones what is missing, so it doubles as first-time setup.

    Root `README.md` added: layout, setup, and credit to all six upstream projects.

21. **The vision, stated by the user** (2026-09-05). *Amends #5, #6 and the 2026-07-30 scope freeze. New information from the user — not a relitigation.*

    **What this project is:** a local-only, **1:1 replica of vanilla Pokemon Yellow** in TypeScript/JavaScript, built on top of `gididaf/pokemon-yellow-typescript` because that author already did so much of the work. We are porting/remaking the original game, not designing one. Nothing about gameplay, balance, text, maps or mechanics is ours to change. The repos in `refs/` are the reference for getting it right.

    **Sprites are vanilla Yellow**, from ROM extraction. That is the baseline for the entire build.

    **Clarified 2026-09-06:** the sprite randomizer is **not part of the core deliverable**. User: *"the sprite randomizer could be LATER down the line, we can just start with yellow sprites and work on those for 700 or 800 slices."* It stays Phase X1, dead last — after the game is beatable (I2) and audited (J2), realistically year two, and it is fine if it never happens. Build everything on vanilla ROM sprites; `pkmn-sprites/` is untouched until X1. Do not let it influence engine or asset work before then. The research in #22–#23 is banked so the eventual session is cheap, not because it is near.

    **Scale:** the user expects this to be **very ambitious — one to two years, on the order of 700–800 sessions.** User: *"I am not expecting a port of Yellow to TypeScript in 2 weeks."* The 29 slices in `PLAN.md` are *milestones*, not sessions. See the note at the top of that file.

22. **Randomizer is per-encounter, not per-save-seeded** (2026-09-05). *This supersedes the "seeded per save" half of #6. New information from the user.*

    User's words: "sprites from pkmn-sprites randomized **every battle** — I find a Rattata in the wild and the game randomly selects one of the 6 sprites and shows it to me."

    So the roll happens **per battle encounter**, not once per save. Two concrete consequences for X1:

    - **No seed in `SaveData`.** #6's plan to persist a seed (and X1's old "same seed → same visuals" acceptance test) is dropped. There is nothing to persist; each encounter rolls fresh.
    - **The sprite cache is now a trap.** `battle_ui.ts:54-55` caches by `speciesName`, which would freeze the first-rolled variant for the rest of the session — the exact opposite of the intent. The variant must be part of the cache key, or the randomized path must bypass that cache.

    Unchanged from #6: the roll is **cosmetic only** and consulted inside `loadPokemonSprites` (`battle_ui.ts:75-98`). Species, stats, types and moves are untouched — the randomizer never influences battle logic. Party-list category icons still not remapped.

23. **The randomizer pool is 6 static sets, Gen 2 art now included** (2026-09-05). *Amends the 2026-07-30 scope freeze in #6, which excluded Gen 2 art.*

    Measured directly in `pkmn-sprites/`, not assumed. Every one of the six sets covers dex **0001–0151** with a matching `back/`, so any Gen 1 species has exactly **6 front + 6 back** variants:

    | Set | Path | Front | Back |
    |---|---|---|---|
    | Red/Blue | `pokemonGen1/Gen1/red-blue/` | 40×40 | 32×32 |
    | Red/Green | `pokemonGen1/Gen1/red-green/` | 40×40 | 32×32 |
    | Yellow | `pokemonGen1/Gen1/yellow/` | 40×40 | 32×32 |
    | Gold | `pokemonGen2/Gen2/gold/` | 40×40 | **48×48** |
    | Silver | `pokemonGen2/Gen2/silver/` | 40×40 | **48×48** |
    | Crystal | `pokemonGen2/Gen2/crystal/` | 40×40 | **48×48** |

    Filenames are zero-padded 4-digit dex numbers (`0019.png` = Rattata), *not* species names — different from both pret and the engine's own `/gfx/sprites/front/25.png` convention.

    **Gen 2 art is in scope for the randomizer pool** (the user's "6 sprites" only reaches 6 by counting gold/silver/crystal). This does not reopen anything else that freeze covered: Gen 2 *content* — Johto dex, Unown, Gen 2 mechanics — stays out. This is skins for the 151, nothing more.

    **Two gotchas measured, not assumed:**
    - **Fronts are all 40×40** — matching what the engine already expects. Free.
    - **Gen 2 backs are 48×48, the engine expects 32×32.** Scaling or cropping is needed for gold/silver/crystal backs, or those three sets contribute fronts only.

    Still out: **shinies** (the `shiny/` folders exist in all three Gen 2 sets — deliberately unused) and gray monochrome (user deleted it).

24. **The git repo is local-only — never pushed anywhere** (2026-09-22). User: *"i dont want this pushed to ANYWHERE, just local."*

    `git init` ran at the `pkmn/` root on 2026-09-22 (branch `master`) with **no remote configured**, and it stays that way. No `git remote add`, no `git push`, no hosted repo (GitHub, GitLab, etc.), no `gh repo create`. Commits are a local history only. Hard rule #9 in `CLAUDE.md`.

    `pull-refs.sh` is unaffected: it *fetches* the clones in `refs/`, which are separate repos and are gitignored here. Deploying a built game (X2, Netlify) is a separate, dead-last question that needs the user's go-ahead when the time comes. This rule does not settle it either way.

25. **What git tracks: `game/` yes, the ROM no, `pkmn-sprites/` no** (2026-09-22). *Amends #20.*

    The user's concern: the ROM (`game/pokeyellow.gbc`) must never end up in git or on GitHub. A root `rom/` folder was tried briefly the same day, then dropped. The setup script and tests expect the ROM inside `game/`, so moving it would mean changing the tooling for no real gain. User: *"move the rom back to game/ … since \*.gbc is gitignored anyways."*

    **Settled:**
    - The ROM stays at **`game/pokeyellow.gbc`**, SHA1 re-verified after the round trip (same as #14). It is kept out of git by the root `.gitignore`'s **`*.gbc` / `*.gb`** patterns. Never weaken those patterns.
    - **`game/` is tracked**, so the code and extracted data (R1) are versioned as planned.
    - **`pkmn-sprites/` is gitignored** at the user's request, replacing its old "committed" label. It stays read-only and user-curated.
    - `refs/` stays ignored (#20). The repo stays local-only (#24).

26. **The July–August code is lost; rebuild it as Phase V, split R1, commit every slice** (2026-09-22). *New information, not a relitigation. Amends #12, #18 and the plan in #21.*

    **What happened.** When `gididaf/pokemon-yellow-typescript` was copied into `game/` on 2026-09-22, it was vanilla upstream (`main` @ `05faa114`): 12 maps, ROM upload gate, `publicDir: false`, no PNG export, 10 SFX, the PSYCHIC bug. The modified copy that the 2026-07-27 → 2026-08-04 sessions built (30 maps, gate deleted, `static/` PNGs, PSYCHIC fix, 49 SFX, `scripts/gen/`, the smoke and maps-only scripts) is not on disk. The user confirmed **no copy exists anywhere**. Nothing from those sessions had been committed to this repo. Their **knowledge** survives in the context files; their **code** does not.

    **Decided with the user:**
    - **R1 splits into three slices**: R1a export graphics (setup writes `static/` PNGs + tilemaps + JSON mirror, reusing the browser's own `extractRom()`), R1b run the browser from files (`publicDir: 'static'`, `base: '/'`, delete the gate), R1c commit the data (with a fresh-clone proof). Reason: upstream extracts in the browser, so no PNG exists on disk yet. That is more than one sitting, and the three steps separate extractor work from engine work (CONVENTIONS *Scoping rules*).
    - **New Phase V (V1–V5) rebuilds the lost work before Phase A**: V1 Route 2 + Forest, V2 Pewter City, V3 Pewter Gym + Museum, V4 Diglett's Cave + Route 3, V5 recovered fixes (PSYCHIC #10, SFX, sim FPS O-5). Reason: Phase A's verify steps need Route 2, the Forest and Brock. The plan grows from 29 to **34** milestones. *⚠ Corrected 2026-09-22 (same day): the real counts are **28 → 33**. "29" had been one too many since 2026-08-04 (the plan had R1 + 27 rows A1–X2), and "34" was 29 + 5. R1 counts once.*
    - **Phase A re-scoped** to what upstream actually lacks. Upstream already has whiteout, badge stat boosts, hidden items and the trainer line-of-sight engine. Missing: item balls, `sightRange` data, TM/HM, poison/Repel/Escape Rope.
    - **Commit locally at the end of every slice** (user standing instruction). Baseline commit `9bf2d7d` = docs + vanilla upstream. Never pushed (#24).
    - Upstream's `game/CLAUDE.md` was transcribed into root `CLAUDE.md` → *Engine reference* and deleted.

    **Consequence for the docs:** any claim of "30 maps", "395 tests", "gate deleted", "PSYCHIC implemented" or "49 SFX" describes lost code. The real baseline is 12 maps / 375 tests. `HISTORY.md` → *Prior work — code lost* maps each lost item to the slice that rebuilds it.

27. **The game keeps running when the tab is unfocused** (2026-09-22, during R1b). *User request, new; not a relitigation.*

    User, after tabbing away froze the game and its music: *"if the game is unfocused, it should continue executing as usual."*

    **Why it froze:** upstream drives every tick (logic, input, `tickAudio()`) from `requestAnimationFrame`. Browsers stop rAF in hidden tabs, and the loop caps catch-up at 4 ticks, so the game simply stopped.

    **Chosen:** `main.ts` splits the tick step into `runDueTicks()`. rAF still calls it and then renders, exactly as before while visible. `startBackgroundTicker()` adds an inline Web Worker firing every 8 ms; worker timers aren't throttled like main-thread timers in background tabs. It calls `runDueTicks()` only when rAF has been idle for more than 100 ms, so the two never double-tick. Rendering waits for rAF. `input.ts` releases all held keys on window `blur`, because the keyups are lost while unfocused and a stuck key would keep the player walking in the background. The `p` pause still stops everything. **User-verified** 2026-09-22: music and game continue in a background tab.

    **Not a game change.** This is how the browser host behaves, not game content, and it matches the hardware: a Game Boy doesn't pause when you look away. Rejected: driving ticks from the audio callback, which fails before the audio unlock click and while `p`-paused. Also rejected: plain `setInterval` on the main thread, which is throttled to ≥1 s in background tabs.

    **Caveat:** browsers may still freeze a **silent** background tab after several minutes (tab freezing / energy saver). Tabs playing audio are exempt.

28. **Upstream's `game/LICENSE` is removed** (2026-09-22). *User decision.*

    The user deleted `game/LICENSE` (upstream's MIT license, "Copyright (c) 2025 Gidi Daf") from the working copy. Asked whether to keep it, the user said *"pls leave LICENSE alone"* and then *"i want it gone"*. The deletion was committed with R1c. **Don't restore it.**

    Context recorded for completeness: MIT asks that the copyright notice accompany copies of the software. This project is personal and never distributed (#24), and the root `README.md` still credits `gididaf/pokemon-yellow-typescript` by name and link. If the project is ever shared or published (X2), revisit this first.

    Also on 2026-09-22 (R1c): `data/` and `static/` became tracked, and the root `.gitattributes` pins text to LF and marks PNG/tilemap/ROM binary. This amends #25's list of what git tracks.

29. **V1 plan approved: five slices, A1 right after V1, new slice A4 for trades** (2026-09-22). *The user's answers to the plan in `notes/02-v1-plan.md` (STATUS O-6). User: "the split is perfect, and go ahead with all 6 recommendations".*

    - **V1 is split into five slices:**
      - V1a: extract the 7 maps and their trainer data (extraction only).
      - V1b: make them playable — music, palettes, debug warps, Pikachu spawning, Oak's Aide.
      - V1c: trainer battles as `home/trainers.asm` does them.
      - V1d: the catch-demo battle type.
      - V1e: the real Viridian old man, which removes the demo gate.

      This keeps extraction and engine work in separate slices. The one deliberate mix is V1e: adding OLD_MAN2 and deleting `VIRIDIAN_OLDMAN_DEMO` must land together with the engine code that uses them, because either change alone would visibly break Viridian City.
    - **A1 (item balls + trainer sight) moves to right after V1**, before V2. Its verify needs nothing past V1, it builds on V1c's trainer flow, and every map from Pewter on is then built with sight and item balls already working.
    - **V1d rebuilds Oak's Pikachu catch** (`pikachu_battle.ts`) as the catch demo shared by `BATTLE_TYPE_OLD_MAN` and `BATTLE_TYPE_PIKACHU`. The intro gains the ASM's simulated FIGHT → ITEM → POKé BALL menu input.
    - **Route 22's fake Blue is removed in V1e.** It is upstream's second demo gate, with invented "end of the demo" text (`maps.ts:329`). The real Route 22 rival battle stays in I1.
    - **New slice A4: in-game trades** (`DoInGameTradeDialogue`). Route 2's trade house has the first one, but it asks for a Clefairy, and the player can't have one before Mt. Moon (B1). The plan grows to **34** milestones.
    - **Texts with runtime values** (`text_ram`, `text_decimal`; Oak's Aide first) are transcribed in the engine with ASM citations, which is what upstream already does for this kind of text. Teaching the extractor those two text commands is logged as a later improvement.

30. **V1b: Oak's Aide moves to A2; the player keeps their facing through warps; door SFX waits for V5** (2026-09-22). *The user's answer to `notes/03-v1b-plan.md` §3: "go", accepting all three recommendations.*

    - **Oak's Aide (Route2Gate, HM05) moves from V1b to A2.** The bag has no TM/HM items at all: `item_names.json` holds only the 97 `ItemNames` entries. Giving HM05 needs the machine names and the `TechnicalMachines` table, which A2 builds anyway for Brock's TM34. A flood fill also shows the Aide can't be reached before Cut. Until A2 he is inert, like the trade kid.
    - **The player keeps their facing through warps.** The ASM never resets it on a warp: `ResetPlayerSpriteData` runs only at Continue and new game. Upstream forced `down` after every warp, which turned the player around when leaving a gate northward and fed Pikachu's spawn rules the wrong facing. Visible on existing maps too: the player now faces up after entering a building, as in the original.
    - **Door SFX:** the ASM picks go-inside or go-outside from the tile under the player (`PlayMapChangeSound`); upstream picks by destination map. This is fixed everywhere in V5's SFX slice rather than special-cased for the Forest in V1b.

31. **V1c: fix the Oak's Lab loss, record the rival's starter, fix the meet-music typo, add A5** (2026-09-23). *The user's answer to `notes/04-v1c-plan.md` §3: "go", accepting all four recommendations.*

    - **The Oak's Lab loss is fixed in V1c.** When RIVAL1 wipes your party, the ASM clears the top of the screen, scrolls his pic in, waits 40 frames and prints `_Rival1WinText`. In `OAKS_LAB` there is no blackout: `HandlePlayerBlackOut` returns early and `.battleOccurred` skips the faint check. The lab script then heals the party and carries on. Upstream sent this loss through its generic blackout, which halved the money, warped the player, and left the lab script unfinished.
    - **The rival's starter (`wRivalStarter`) is recorded from V1c on.** It is saved as `rivalStarter`, next to the rival's name: 2 = FLAREON after a lab win, 3 = VAPOREON after a loss (`OaksLabRivalEndBattleScript`). The rival's team in every later rival battle depends on it: Route 22, Pokémon Tower 2F, Silph Co 7F, the Champion. Saves made before V1c don't have it, so the Route 22 slice picks a fallback.
    - **The `meetevilttrainer` typo is fixed in V1c**, not V5. It was in both music name lists; the fix gives 47 tracks. V1c implements `PlayTrainerMusic` whole, so the evil-trainer track has to exist.
    - **New slice A5, "Battle presentation per the ASM"**, queued right after A1 and before V2. It covers three things:
      - all 8 battle transitions and the ASM's choice between them, keeping the dungeon-list bug (`battle_transitions.asm`);
      - enemy pic positions: 5×5 front pics are centred at tile 13 (`LoadUncompressedSpriteData`), and the trainer intro pic sits at tile 12;
      - battle text that types out and scrolls on `cont`.

      Until A5, map-trainer battles keep upstream's instant cut rather than borrowing the spiral: the Forest's correct transition is Shrink or Split, so the spiral would be just as wrong. The plan grows to **35** milestones.

32. **V1d: the catch demo is its own module, follows the ASM, and gets "PROF.OAK" from the ROM** (2026-09-24). *The user's answer to `notes/05-v1d-plan.md` §3: "go", accepting all four recommendations.*

    - **The demo lives beside `Battle`, not inside it:** `battle/catch_demo.ts` (the rules, pure and tested) and `battle/catch_demo_screen.ts` (upstream's `pikachu/pikachu_battle.ts`, moved and generalized). `Battle` assumes a player Pokémon, and Oak's catch runs with an empty party. Folding both battle types into it would also touch every normal battle.
    - **The old man's side is checked by unit tests plus a temporary, uncommitted hook** for the agent's browser check. No debug-overlay button: that would grow upstream's non-vanilla tooling before J2. The user first sees the old man's demo in V1e.
    - **All 8 departures in upstream's Pikachu catch are fixed** (`notes/05-v1d-plan.md` §1.3): the simulated menu and bag, the HUD after "appeared!", 20 frames before the throw, the "used" text kept up, the pic hidden after the poof with the HUD kept, the caught text waiting for A, the battle engine's own name string, and the instant white at the end.
    - **"PROF.OAK" is extracted** as `BATTLE_PROF_OAK_NAME` (`DisplayBattleMenu.profOakName`, 0f:4fef), next to V1a's `BATTLE_OLD_MAN_NAME`.

33. **The game ticks at the Game Boy's frame rate, 59.7275 Hz** (2026-09-25). *Resolves O-5. User: "pls match the game boy 59.7".*

    - **Default rate:** `GB_FPS = 4194304 / 70224` (one LCD frame is 70224 cycles of the 4.194304 MHz clock), in `src/core/tick_clock.ts`. Upstream's default was 50. The audio clock already ran at 59.7275.
    - **The loop keeps its leftover time.** Upstream's `runDueTicks` reset its timestamp to `now` on every call, throwing away the remainder, so the rate was capped by the display refresh. Its "50 fps" ran **30** ticks/s at 60 Hz, 40 at 120 Hz, 48 at 144 Hz and 240 Hz, and 41.6 on the background worker. A plain 59.7 would still have run at 30 on a 60 Hz display, because 16.67 ms is just under one 16.74 ms tick. `TickClock` carries the remainder, the way `tickAudio()` already did. It still runs at most 4 ticks per call, and drops the backlog after a longer gap (pause, frozen tab), as before.
    - **Measured** in the user's Chrome (240 Hz display): **59.70 ticks/s over 20 s**, where upstream's loop gave 48. That means the game had been running at about 80% of Game Boy speed there.
    - **`-` / `+` keep working.** They step through multiples of 5 (10–200) with the Game Boy rate as one more stop between 55 and 60, so it can always be reached again. A rate saved in `localStorage` (`p151-f`) still wins. The keys themselves stay upstream's non-vanilla tooling for J2 to decide.

34. **V1e: map scripts keep their state in the save; the Gym-door quirk is kept; V1e is one slice** (2026-09-25). *The user's answer to `notes/06-v1e-plan.md` §4 was "do v1e as one slice" (Q3). Q1 and Q2 weren't addressed, so they took the recommended defaults. The user then play-tested V1e and said "it all works as intended".*

    - **`w<Map>CurScript` is saved per map** (`events.ts` `getMapScript` / `setMapScript`, `SaveData.mapScripts`). Only the resting values are saved (Viridian: 0 `DEFAULT`, 1 `AFTER_POKEDEX`, 2 `POST_CATCH_TRAINING`), because the other states run with input locked and are one command list each. A new game clears them (`init_player_data.asm`). Saves without the field get Viridian's state from `GOT_POKEDEX` / `COMPLETED_CATCH_TRAINING`. The rejected alternative was upstream's flags-only style, which can't reproduce the quirk below. Later maps with script state (Pewter, Route 22, Cerulean…) should reuse this.
    - **The Gym-door quirk is kept (Hard rule 7).** The Gym's push-back sends the city to `POST_CATCH_TRAINING` from any state, which turns off the (19,9) old-man check. Touch the Gym door before the demo and you can walk north, before the Pokédex without one. The Pokédex re-arms the check (state 1), and so does talking to the sleeping man (his text handler ends in state 0). Browser-checked: the Gym door, a save with `ViridianCity: 2`, then walking to (19,3) with no Pokédex.
    - **One slice**, data and engine together, as #29 already allowed for V1e.
    - **Pushes are simulated joypad steps.** The ASM's one-step push-backs are `StartSimulatingJoypadStates` presses. They skip the turning frame (`.noDirectionChange`), and they still collide and hop ledges, because `GetSimulatedInput` has already brought the index to 0 by the time `CollisionCheckOnLand` runs. So at the Gym door the player **hops the ledge** at y = 9 down to (32,10). The new `pushPlayer` script command feeds a simulated direction into `player.update` rather than moving the player directly the way `movePlayer` does.

35. **A1 splits into three slices; new milestone A6 (overworld pace) goes first** (2026-09-27). *The user's answer to `notes/07-a1-plan.md` §4 (STATUS O-8): "yes, pls do walking speed first, lol, that was bugging me a lot". That takes all six recommendations, with decision 2's "A6 first" alternative.*

    - **A6 "Overworld pace per the ASM" is a new milestone (36 in all), and it runs first**, before A1a. The ASM's overworld loop takes two frames per pass, so a player step takes 16 frames and an NPC step 32. Upstream moves both one step per 8 ticks, and since #33 a tick is one frame, so the player and Pikachu walk at 2× and NPCs at 4×. A6 gets its own probe and plan (`notes/08-a6-plan.md`). *⚠ Refined by the A6 probe (#36): a normal NPC step is **34** frames — a start pass, then 16 × 1 px.*
    - **A1 is three slices, in this order after A6:**
      - A1a: music-mode SFX and the two item jingles (`get_item1`, `get_item2`). The other music-mode SFX stay in V5.
      - A1b: item balls, plus the hidden-item pickup.
      - A1c: trainer sight, built on A6's loop.
    - **The hidden-item pickup is fixed in A1b.** The text comes before `GiveItem`, `SFX_GET_ITEM_2` plays, the box closes by itself, and a full bag shows "But, <PLAYER> has no more room for other items!".
    - **`addToInventory` gets `AddItemToInventory_`'s 99-per-slot rule** in A1b. Past 99, the rest goes into a new slot if there's room, and otherwise the whole add fails.
    - **Picked-up balls are saved as `hiddenObjects`**, a list of `Map:npcId` keys that mirrors the ASM's toggleable-object flags. Later `HideObject` users reuse it.
    - **Small data changes go with their engine slice:** the jingle decoder fix and headers in A1a, `sightRange` in A1c. Each regenerated diff must show only that change. This is an exception to CONVENTIONS' "don't mix extraction and engine", as in #29 (V1e) and #31 (V1c).

36. **A6 splits into four slices, runs on 2-frame passes, and goes first** (2026-09-27). *The user's answer to `notes/08-a6-plan.md` §4 (STATUS O-9): "go", taking all four recommendations.*

    - **Four slices**, back to back, then A1a–c:
      - A6a: the pace — the player, Pikachu, the three NPC walking modes, the walk animations, the ledge jump table, and every cutscene walk.
      - A6b: the order inside a pass, sprite pop-in, NPCs keeping their facing after a talk, the turn encounter roll and the 3-step cooldown.
      - A6c: NPC wandering and turning.
      - A6d: the ledge-hop shadow and Pikachu's hop.
    - **The overworld runs on the ASM's pass.** One pass is 2 frames (`OverworldLoop` → `DelayFrame` ×2), and every mover advances once per pass: 2 px for the player, 1 px for a normal NPC. So positions change every 2 frames, as on the Game Boy. Rejected: halving the speeds per frame, which is smoother than the original and needs fractional pixels for NPCs. Text, script waits, fades, audio and battles keep counting frames (#33).
    - **Cutscene walks are ported with their ASM mode and concurrency in A6a**, not only re-timed. The modes are normal NPC steps, Yellow's fast codes, and walking in step with the player. Wrong paths or texts found on the way are logged, not fixed.

37. **A6b takes all four plan decisions; Sol 6.1 implements it and Claude reviews** (2026-10-01). *The user's answer to `notes/08-a6-plan.md` §5.4 (STATUS O-10): "mark those 4 decisions as yes".*

    - **Map triggers run in a per-pass map-script hook**, on every standing pass and before the joypad read, as `JoypadOverworld` → `RunMapScript` does. Pallet's, Viridian's and the Oak's Lab triggers move there, on their ASM conditions (Pallet: `wYCoord == 0`, no facing check). Trainer sight joins the hook in A1c.
    - **Pikachu's walking happiness and mood are fixed in A6b** (`UpdatePikachuHappinessAndMood`): the step counter resets on map entry, the bonus is a 50% roll every 256 steps, and every step moves the mood 1 toward 128.
    - **The fixed-facing NPC turn-back moves from A6c into A6b.** STAY NPCs run the ASM's status 1 ↔ 2 cycle, so a talked-to NPC turns back to its map facing after a random 1–256-pass delay. Random turning for `NONE` facing, the wander limits and beaten trainers spinning stay in A6c.
    - **Sprites under a text box or menu are hidden whole in A6b** (`CheckSpriteAvailability`'s tile check), together with the window rule and the pop-in.
    - **Who does what:** the user assigned the implementation to Sol 6.1, with Claude reviewing the diff before A6b is called done. This is the project's multi-agent setup (#11) used within a single slice.

---

38. **A6d uses the native follow buffer; scripted Pikachu movement becomes A6e**
    (2026-10-04). *The user asked Codex to read and implement `notes/12-a6d-plan.md`,
    accepting its three recommendations (O-11).*

    - A6d ports the ROM ledge shadow, extra landing UpdateSprites and Yellow's follow
      buffer for all following, including the retained command and hop-half toggle.
      Only `static/gfx/overworld/shadow.png` changes in generated output (#35 exception).
    - `ApplyPikachuMovementData` stays a separate A6e slice. A6 has five slices;
      the milestone count stays 36. Scripted targets retain their approximation in A6d.
    - Hop-midpoint map scripts and trainer sight after landing stay in A1c.
    - Codex implements, Claude reviews, then the user play-tests. The updated handoff
      (`530363c`) drops a separate A6c re-review: Claude's A6d review also covers R-3
      on `9897020`; the user can play-test both slices together.

39. **A6e is one slice: the whole movement interpreter, bounded emotion and nurse work**
    (2026-10-04). *The user asked Claude to plan and implement Codex's `notes/14-a6e-plan.md`
    ("pls ultrathink, plan and implement this plan"), taking its three recommendations
    (O-12).*

    - One A6e slice with three verified checkpoints (`0a89455`, `1a7231f`, `89f620b`).
      `pikachu_movement.json` is the slice's one generated-data addition (#35 exception).
    - The interpreter is complete for `$00–$3e`; the callers are today's maps' four:
      Viridian's step-aside, the nurse, Oak's Lab's missing step after "GRAMPS!", and the
      emotion preludes (4, 6, 7, 9, 13). The scripted target queue and its sine arc are gone.
    - Emotion work stops at the movement and the portrait's border; cries, bubbles and the
      exit sequence stay in V5 / J2. Nurse work ports the outer routine's Pikachu calls and
      waits; the healing machine's internals keep their audit homes.
    - Corrections found while implementing (detail in the plan's *Implementation result*):
      Viridian's program is read at `3c:5a0a` (the `ld hl` operand), not `3c:5e2b`; spawn
      state 5 only places a starter that wasn't out.
    - Who reviews A6e is the user's call; the user then play-tests.

40. **A1a takes all seven plan decisions; Claude implements it** (2026-10-06). *The user's
    answer to `notes/16-a1a-plan.md` §9 (O-13): "I reply yes for all of them", and "implement
    the plan yourself".*

    - One shared channel interpreter (`audio/sound_channel.ts`) for the music and for
      music-mode SFX channels.
    - The cartridge's SFX/music hand-off, for every SFX:
      - music channels before SFX channels in each update;
      - a suppressed music channel only counts;
      - after the SFX, silence until the music's next note or rest;
      - the wave pattern reloaded at every note.

      Upstream's mid-note restore goes. `press_ab` over music sounds different as a result.
    - The exact rules in shared code, so the music changes too:
      - separate SFX tempo, channel by id;
      - perfect pitch;
      - vibrato with rate 0;
      - the wave channel at 65536/(2048−x), an octave below today;
      - `MultiplyAdd`'s note arithmetic.
    - Channel 8's occupancy by drum hits, with the drop rule, so `isSoundFinished()` is
      exact.
    - A `_playSFX(name)` console helper beside upstream's `_audioEngine` / `_sfxEngine`, for
      the ear test before A1b. J2 decides it with the rest of the debug tooling.
    - The `static_export` timeout rides with A1a.
    - One slice in four checkpoints. The two jingle JSON files ride with it (#35's
      exception).
    - **Who:** the user asked Claude to implement its own plan. The user picks the
      reviewer.

41. **A1b: Sol implements, Claude reviews; decisions 1–5 take the recommended defaults**
    (2026-10-06). *The user's answer to `notes/18-a1b-plan.md` §9 (O-14): "let me have sol
    implement" and "u will review their work". Decisions 1–5 weren't addressed, so they take
    the recommendations, as in #34.*

    - Scope as the plan's §3–§6: `AddItemToInventory_`'s exact rule (the first-overflow
      quirk kept), removal by slot (`RemoveItemFromInventory_`; `remove(id)` stays
      `RemoveItemByID`), and the shop, PC and `restoreBag` callers.
    - The ASM's interaction order: hidden events → bookshelf → signs → NPCs; a found hidden
      item falls through to signs and NPCs.
    - Route 1's Potion sample is ported in A1b: the ASM texts, the flag set before the give
      (a full bag loses the Potion), `get_item1`, the `prompt` ending.
    - The free-move hidden-item branch in `script_controller.ts` is deleted.
    - The global text-box ending finding (`done` closes silently on A's release; `prompt`'s
      ▼; `Delay3`, `para`'s 20 frames, the two-step `cont` scroll) goes to **A5**, renamed
      "Battle and text presentation per the ASM". A1b's primitives are the building blocks.
    - **Who:** Sol (Codex) implements; Claude reviews (`notes/19-a1b-review.md`).

42. **Root `CLAUDE.md` stays a short entry point; the engine reference moved out**
    (2026-10-06). *Extends #19 and #26. The user asked after Claude Code warned that
    `CLAUDE.md` was over its 40k-character limit (45.9k): "why is claude.md so large? can
    we move some of its contents to the context files?"*

    - **Why it grew:** it was 25k characters on 2026-09-22. Every slice since then added
      1–4k:
      - a *Where things stand* paragraph;
      - a *Testing* bullet;
      - subsystem detail in the *Engine reference*.

      Claude Code loads the file into every session, so each slice made every later
      session cost more.
    - **Moved, verbatim apart from heading levels:**
      - module map, game state machine, data conventions, ROM extraction system →
        `ARCHITECTURE.md` → *Engine reference*;
      - overworld movement pitfalls → `game/src/overworld/ARCHITECTURE.md`;
      - audio → `game/src/audio/ARCHITECTURE.md` (new);
      - the Pikachu happiness tables → `game/src/pikachu/ARCHITECTURE.md`;
      - testing → `CONVENTIONS.md` → *The test suite*, regrouped into how it runs, by area
        and per slice.
    - **Merged, not copied:** the battle mechanics. `game/src/battle/ARCHITECTURE.md`
      already had most of them; it gained Focus Energy, the faint slide, the move-learning
      text, the evolution animation and the blackout details. Two stale facts were
      corrected against the code:
      - the faint slide is 7 rows (`PIC_HEIGHT`), not 8;
      - the blackout destination is `lastBlackoutWarp`; `BLACKOUT_POSITIONS` no longer
        exists.
    - *Where things stand* shrank to one paragraph. STATUS.md and PROJECT.md already held
      the detail.
    - **The rule from now on** (CONVENTIONS, session contract step 5):
      - **Keeps:** rules, reading order, commands, the house rule, a short state paragraph
        and a table of where each engine topic lives.
      - **A slice changes it only for:** the test baseline, plus a milestone's line when one
        finishes.
      - **Target:** about 15k characters.
    - The context system is still seven flat files (#19). The subsystem docs were already
      where per-module detail lives.

43. **A1c takes all seven plan decisions; Claude implements** (2026-10-06). *The
    user's answer to `notes/20-a1c-plan.md` §9 (O-15): "go".*

    - **The hop-midpoint `RunMapScript` moves to V4.** This narrows #38. The midpoint hook and
      the cartridge's mid-hop stranding (plan §1.8) wait for the first map that can reach them.
      A1c adds tripwire tests that fail when an OVERWORLD map gets a trainer with sight, or when
      `TRAINER_MAPS` drifts from pret's scripts. Sight after the landing and N-3 are fixed in
      A1c.
    - **Only the walk-up starts with `MoveSprite_`'s status rule.** The default `startScript`
      keeps its forced resting pass. That pass matches Pallet's explicit `$2`, and the other
      callers wait for the J2 cutscene audit.
    - **`EnterMap`'s `UpdateSprites` runs on every battle return that doesn't black out**
      (wild, trainer, script, catch demo).
    - **The Forest's trainer phase is `w<Map>CurScript`**, kept with `setMapScript` (#34).
    - **Pallet's and Oak's Lab's "!" bubbles move to V5.** A1c builds the shared `EmotionBubble`.
    - **One slice, four checkpoints** (plan §6), each committed locally.
    - **Who:** at first Sol was to implement and Claude to review. The user then asked Claude to
      implement it ("pls implement yourself"). The user picks the reviewer; then the user
      play-tests (plan §7).

44. **A5 takes all nine plan decisions; Sol implements A5a, Claude reviews**
    (2026-10-06). The user answered yes to all decisions in `notes/21-a5-plan.md`
    and asked Sol to implement.

    - A5a → A5b → A5c → A5d → A5e → A5f, each separately planned and verified.
    - Keep `\n`; encode control tokens only where necessary, plus trailing `<PROMPT>`.
      `game_text.json` terminators wait for A5b.
    - Contractions are single tiles; decode the missing ellipsis, quotes and PK/MN glyphs.
    - Model bottom-third BG transfers; phase remains approximate until other UI uses it.
    - Blink defaults to 30 frames on / 30 off, pending measured evidence.
    - Exact CloseTextDisplay reload cost and trailing UpdateSprites belong to A5b.
    - Species display names belong to V5; normal wild catch stays A5f.
    - Sol implements A5a in four locally committed checkpoints; Claude reviews,
      then the user play-tests. No push.

45. **A5b takes plan decisions 1–4; Claude implements, Sol reviews** (2026-10-06). *The user's
    answer to `notes/23-a5b-plan.md` §8 (O-17): "go and yes to all 1 through 4 as recommended".
    Decision 5 was left unanswered. The user had already said "sol will check your work
    afterwards", so Claude implements and Sol reviews.*

    - **Seven increments, A5b1–A5b7** (plan §6), data before wiring, each committed and logged on
      its own. Extractor edits and engine wiring never share a checkpoint.
    - **Two new extracted JSONs:** `text_programs.json` (strict text-command programs, FAR
      chains resolved, stopping at `text_asm`) and `map_sprite_sets.json`. `game_text.json` keeps
      its strings and the approved control encoding.
    - **Only the required key-item and PC sounds are added now;** the already-extracted menu sounds
      get wired; other audio stays in V5.
    - **Pokémon cries stay in J2.** Oak's speech keeps the cry as a declared cue, and the missing
      playback and wait are logged as a gap.
    - **Who:** Claude implements, Sol reviews, then the user play-tests.

46. **A5b2: Codex plans, Grok implements, Codex reviews afterward** (2026-10-09).
    *The user asked Codex to "devise a plan for the next slice" and said it will
    be handed to Grok to implement, then Codex will check the work.*

    - The next slice is **A5b2**, map sprite-set extraction, within #45's already
      approved data-before-wiring sequence. Detailed plan: `notes/26-a5b2-plan.md`.
    - **Grok implements this increment; Codex reviews it in a later session.**
      This supersedes #45's Claude assignment for A5b2 only; it does not assign
      later increments or mark A5b2 implemented/reviewed.
    - Deliver the new data/static JSON, strict extractor schema and independent
      verification. Runtime selection/allocation and exact text-close execution
      remain A5b4. Grok stops after A5b2 and records it awaiting Codex review.
    - Commits remain local; no push.

47. **A5b3: Claude plans, Sol (GPT-6.1) implements, Claude reviews** (2026-10-11).
    *The user asked Claude to "make a plan for the next slice", said Sol will implement it
    from the plan's `.md` file, and that Claude will then check its work.*

    - The slice is **A5b3**, the required audio extraction already approved in #45: the
      key-item jingle and the three PC sounds, headers only. Detailed plan:
      `notes/28-a5b3-plan.md`. This sets the assignment for A5b3 only; it supersedes
      neither #45's wider split nor #46, and assigns nothing for A5b4 onward.
    - **The plan's own decisions (O-18) are settled.** The user: "go and take both of the
      plan's recommendations". (1) Scope exactly as #45 limits it: the four bank-`$02`
      sounds, extractor headers only. (2) **Defer** the bank-`$1f` variants of `save`,
      `turn_on_pc` and `enter_pc`; the guard test that pins the difference stays in the
      slice.
    - **Finding recorded:** the cartridge plays an SFX from the audio bank of the current
      map's music (`wAudioROMBank`), and banks `$02` and `$1f` are not identical for those
      three sounds. Our extractor has always taken bank `$02`. That is exact for every A5b
      case (Silph Co. 11F's PC is the first exception, milestone G1) but already
      approximate for `save` in Oak's Lab and the Forest. A bank-aware lookup belongs to
      V5; A5b3 adds a guard test so the difference cannot be forgotten.
    - Commits remain local; no push.

48. **A5b4 takes all seven plan decisions; Sol implements, Claude reviews** (2026-10-11). *The user's
    answer to `notes/30-a5b4-plan.md` §10 (O-19): "go".*

    - **One slice, four checkpoints, one review at the end:** CP1 data, CP2 the pure runner, CP3 the
      display session and the exact `CloseTextDisplay`, CP4 the pickups and the NPC/sign call kinds.
      Each is a local commit; extractor edits never share a commit with engine wiring.
    - **Generated, not hand-keyed:** `textId` on map NPCs and signs, and `mapObjects` (the cartridge's
      object pictures per map) in `map_sprite_sets.json`. Additive; 40 modified files, none new. A5b2's
      N-1 test gap is fixed in CP1.
    - **`bcd` and `decimal` wait for A5b7;** the runner fails loudly on them until then.
      `PrintText`'s own font-loaded `UpdateSprites` stays J2.
    - **START's exit uses the shared close** (23 frames outdoors), as `23-a5b-plan.md` §4.2 says.
      **The Town Map sign keeps its present ending** until A5b6.
    - **Who:** Sol (GPT-6.1) implements, Claude reviews (`notes/31-a5b4-review.md`), then the user
      play-tests. Nothing for A5b5 onward is assigned.
    - Commits remain local; no push.

49. **A5b5 takes all six plan decisions; Sol implements, Claude reviews each sub-slice** (2026-10-11).
    *The user's answer to `notes/32-a5b5-plan.md` §10 (O-20): "go".*

    - **Three sub-slices, in order:** A5b5a (handler foundation + the small handlers), A5b5b (Pallet's Oak scene
      and all of Oak's Lab), A5b5c (the nurse + cleanup). Each is implemented, committed and reviewed before the
      next starts; the user play-tests after b and c.
    - **A handler registry** keyed by `(map, textId)` replaces `story_state.ts`'s dialogue swaps and the
      `__MOM_HEAL__` / `__DAISY_TOWN_MAP__` sentinels for migrated NPCs.
    - **The plan's §5 departures are fixed** (project rule: nothing invented): Oak's post-gift "advice" text is
      removed, the Mart walk becomes LEFT ×1, UP ×2, Mom gets the healing jingle, the give/hide/text orders and
      the 61-frame in-display bubbles follow the ASM, hand-typed strings become programs, and Oak's Lab opens
      its displays without the automatic box.
    - **Exclusions:** the Fisher's TM42 (A2), the Chansey/Spearow cries (J2), the receptionist/PC, shop, menus and
      save (A5b7), the school and Town Map (A5b6), the Pokédex rating screen, Oak's Poké Ball gift (Route 22).
      Oak's two-Pokémon branch prints "How is your POKéDEX coming?" and closes, logged as a gap.
    - Commits remain local; no push.

50. **A5b5c is one slice; BUG-1 is fixed in the extractor; the healing machine gets its own slice** (2026-10-12).
    *The user's answer to `notes/35-a5b5c-plan.md` §10 (O-21): "one slice, let's go with your recommendations for
    [BUG-]1, and we can fix the healing machine in its own slice. Sol implements, u review after i tell u that it is
    done, and then i play test."*

    - **One slice, five checkpoints, one review:** the A5b5b review fixes F-1/F-2, BUG-1, the two-option menu's
      timing (`Delay3` before reads, 15 frames after the choice), the nurse on the display session, cleanup.
    - **BUG-1 is fixed in the extractor:** a walker is read as 24 tiles (16×96), a still sprite as 4 (16×16), and
      `static/` is regenerated. This retires R1a's "16×768 sheets are harmless, trim in V5"
      (`notes/01-r1a-graphics-export.md`): it was not harmless, because a turning still sprite indexes the rows
      past its 16×16 picture. The V5 trim item now covers only the padded tileset reads.
    - **The Pokécenter healing machine** (`AnimateHealingMachine`: music fade-out, `SFX_HEALING_MACHINE`, the healed
      jingle, the OBP1 flashes, the heal order) leaves J2 for **its own slice**. Proposed placement: after A5b7,
      before V2, which adds the second Pokécenter. It needs the music fade-out the engine lacks.
    - **Workflow:** Sol implements; when the user says it is done, Claude reviews (`notes/36-a5b5c-review.md`);
      then the user play-tests.

51. **A5b6 takes all five plan decisions; Claude implements it** (2026-10-13). *The user's answer to
    `notes/37-a5b6-plan.md` §10 (O-22): "go", and, because Codex could not be reached that day, "ultrathink and
    implement yourself".*

    - **One slice, five checkpoints, one review, one play-test:** the notebook (+ A5b4 N-1), the `HandleMenuInput`
      port and the blackboard, the Town Map sign, Oak's speech, cleanup.
    - **The `HandleMenuInput` port drives the blackboard and the intro's name menu.** This amends #45's J2 placement
      for that one menu. `YesNoMenu` stays as it is.
    - **The Town Map:** everything in `TownMapText` now (the ▼ and beep, the handoff, the cartridge's double close);
      `DisplayTownMap`'s internals wait for a Town Map audit that also covers the bag's Town Map.
    - **The intro's animation** (fades, slides, shrink, music fade-out) becomes its own slice right after the
      healing-machine slice, instead of J2.
    - **Who:** Claude implements (supersedes the plan's "Sol implements" for A5b6 only); the user picks the reviewer;
      then the user play-tests. *Same day: Claude finished CP1–CP3, then the user asked for OpenAI Codex to finish
      CP4–CP5 (`notes/37-a5b6-plan.md` → Progress and handoff).* Reviewed 2026-10-13 by Grok,
      standing in for Claude (`notes/38-a5b6-review.md`, passed, no required fix). **The user approved the A5b6
      gate on 2026-10-14** ("mark everything as approved"; see #52). A5b6 is done.
    - Commits remain local; no push.

52. **A5b7 takes all three plan decisions; A5b6's gate is approved** (2026-10-14). *The user's answer to
    `notes/39-a5b7-plan.md` §8 (O-23), after Claude's spot-check of the plan against the disassembly: "yes, please
    mark everything as approved".*

    - **Seven slices, A5b7a–g, in order:** shared number printing/standalone no-delay calls/glyphs; Mart; field
      items and party; item and Pokécenter PCs; Bill's PC; save; legacy cleanup with the A6e fixture migration
      (note 36 N-3). One slice at a time, each committed locally and reviewed. A5b7a runs as its three checkpoints
      (note 39 §4). Its CP3 changes how existing menus draw contractions, so the user glances at it too.
    - **Workflow:** Sol (Codex) implements; Claude reviews; the user play-tests each visible slice.
    - **Scope limits as in note 39 §6:** existing SFX (bank $02) and existing localStorage save; no new medicine
      SFX/cries, no Change Box autosave, no save-identity check. The Full Restore branch bug and full Bill's PC
      mechanics (action/STATS/PRINT, starter-Pikachu rules) stay with their later audits (J2/E2).
    - **A5b6's user gate is approved** by the same answer, which closes #51.
    - Commits remain local; no push.

53. **`game/.gitattributes` is tracked** (2026-10-14). *User: "mark the new git file (.gitattributes) as part of
    the repo moving forward". The user added it.* It repeats the root `.gitattributes` rules for `game/` (LF text,
    binary PNG/tilemap/ROM) and adds `linguist-language` hints for TypeScript. Adding it changed no working-copy
    file. Agents keep it; it is not a stray file.

54. **A5b7b takes all five plan decisions** (2026-10-14). *The user's answer to `notes/41-a5b7b-plan.md` §9
    (O-24): "yes to all". Claude planned it at the user's request.*

    - **The cartridge list and quantity menus are built now** as shared modules (`DisplayListMenuID` for
      `ITEMLISTMENU`/`PRICEDITEMLISTMENU`, `DisplayChooseQuantityMenu` in both layouts). This amends #52's J2
      placement of list scrolling and repeat input, for this list menu only. A5b7c/d move the bag and PCs onto them.
    - **SELECT item swapping** (`HandleItemListSwapping`, with its merge/split quirks) is part of the list module.
    - **A screen tile model** for menus: wTileMap writes in source order, Buffer1 save/restore including the
      message box, and the `hAutoBGTransferEnabled` switch on the shared BG transfer thirds. YES/NO keeps its
      existing immediate drawing.
    - **The list's ▼ is drawn steady;** its CPU-loop-paced blink is a documented J2 departure.
    - **One slice, six checkpoints, one review, one play-test.** Sol or Grok implements (the user picks at
      handoff); Claude reviews; the user play-tests (note 41 §7).
    - Commits remain local; no push.

55. **V2 (Pewter) moves up: right after A5b7 and the healing-machine slice** (2026-10-14). *The user, after
    the A5b7b play-test found the road north of Route 2 closed: "let's move pewter up", then chose "After A5b7 +
    healing machine" from the options.*

    - **New order:** A5b7c → A5b7d → A5b7e → A5b7f → A5b7g → the healing-machine slice (#50) → **V2** →
      the intro-animation slice (#51) → A5c → A5d → A5e → A5f → V3 → V4 → V5 → A2–A4 → B.
    - This amends #44's "A5 runs before V2" for A5c–A5f and #51's placement of the intro animation. A5c–A5f
      still land before V3, so Brock's gym is built on the finished battle presentation. Until then, V2's
      battles (Route 2 north, none new in Pewter itself) keep the current battle presentation.
    - Pewter's Mart, PCs, bag and save arrive already cartridge-faithful (A5b7), and its Pokécenter heals with the
      healing machine. V2 must extract the `script_mart` inventories instead of hard-coding Pewter's
      (`notes/41-a5b7b-plan.md` §6).
    - Commits remain local; no push.

56. **A5b7c takes all five plan decisions** (2026-10-14). *The user's answer to `notes/43-a5b7c-plan.md` §8
    (O-25): "yes to all". Claude planned it at the user's request.*

    - **Two slices:** A5b7c1 (START → ITEM on the shared list menu with the saved cursor and shared
      `wListScrollOffset`, USE/TOSS, the toss flow, ItemUseNotTime, the Town Map returning to the bag, note 42
      N-1–N-3), then A5b7c2 (party-menu prompts as no-delay PrintText incl. START → POKéMON, ItemUseMedicine
      for the items that exist, through the shared party menu). c2 begins with a trace-only CP1 that writes
      its frame anchors into note 43.
    - **SFX_HEAL_HP and SFX_HEAL_AILMENT are extracted in c2** (a data checkpoint with the bank $02/$1f guard,
      the A5b3 precedent). This amends #52's exclusion (note 39 §6) for these two sounds only; cries stay out.
    - **`UpdateHPBar2` is ported now** as a shared module (2 frames per bar pixel); battle adopts it in A5c.
    - **The TypeScript Full Restore branch is fixed in c2** (full HP + a status → cures it, as the cartridge).
    - **Who:** Sol implements c1, then c2; Claude reviews each; the user play-tests each. *Amended
      2026-10-15 by the user: **Grok** implements A5b7c1* (Claude made note 43 §3 implementation-ready
      first, §3.6, adding F-2: emptying a slot resets the shared list state, a fix to A5b7b's Mart).
    - Commits remain local; no push.

57. **A5b7d takes all four plan decisions** (2026-10-15). *The user's answer to `notes/47-a5b7d-plan.md` §8
    (O-26): "yes to all". Claude planned it at the user's request.*

    - **PROF.OAK's PC is shown now** (once GOT_POKEDEX): the main menu has the cartridge's four entries, and
      Oak's PC runs its "Want to get your POKéDEX rated?" YES/NO. `DisplayDexRating` stays the existing approved
      gap (shared with Oak in the Lab); a later dex-rating slice fills both. Its three texts are extracted here.
    - **Bill's PC stays a bridge** to today's `BillsPcMenu` until A5b7e, behind the cartridge's real preamble
      (`enter_pc`, "Accessed someone's PC").
    - **The Mart's session slot is generalized** into one menu-session interface shared by the Mart and both
      PCs, so one transfer tick and one Joypad owner per frame stay in one place.
    - **One slice, five checkpoints.** **Sol implements** (the user, 2026-10-15: "sol will implement"; Claude had
      first defaulted to Grok). Claude reviews; the user play-tests (§7).
    - Commits remain local; no push.

58. **A5b7e takes all five plan decisions** (2026-10-15). *The user's answer to `notes/49-a5b7e-plan.md` §9
    (O-27): "1 yes, 2 yes, it should save the game, 3 yes, 4 yes, 5 sol". Claude planned it at the user's
    request.*

    - **The cartridge's Bill's PC is built now:**
      - the six-entry menu with the BOX No. box;
      - the list and the DEPOSIT/WITHDRAW–STATS–CANCEL menu;
      - the starter-Pikachu rules and DEPOSITED happiness;
      - Change Box;
      - PRINT BOX's empty-box branch.

      Only note 49 §7's gaps stay: cries/clips (J2), the stats pages, the printer screen (J2), the
      follow-disabled state (V2), direct `BillsPC_`, the box data model, and the OT part of the starter test
      (A4). This amends #52's "messages only" limit and its exclusion of full Bill's PC mechanics. PLAN's E2
      drops Bill's PC and DEPOSITED happiness.
    - **Change Box saves the game** through the same save write as START → SAVE (`SaveGameData`). This amends
      #52's "no Change Box autosave".
    - **STATS shows the existing stats pages,** moved into a shared module, until a StatusScreen/StatusScreen2
      port. **That port is its own slice right after A5b7g,** before the healing machine. Claude plans it then.
    - **F-1** (lists and YES/NO clear the no-text-delay flag, so A5b7d's item PC types after a list) and **F-2**
      (capitalized Pokémon names in bound texts, A5b7c2) are fixed in this slice. The party cursor clamp stays
      as a documented guard, and note 46 N-4 / note 48 N-3 are closed by tests (§5.6).
    - **One slice, five checkpoints. Sol implements;** Claude reviews; the user play-tests (§8).
    - Commits remain local; no push.

59. **A5b7f takes all four plan decisions** (2026-10-15). *The user's answer to `notes/52-a5b7f-plan.md` §9
    (O-28): "yes to all". Claude planned it at the user's request; the user had already named Sol.*

    - **Two sub-slices:**
      - **A5b7f1, the START menu:** `DisplayTextID(0)` opening, DrawStartMenu, the input loop with its wrap
        rules, the saved cursor and ▷, `CloseStartMenu`'s 4 copy frames, and RedisplayStartMenu with each
        submenu's START-side tail.
      - **A5b7f2, SAVE:** the info box, the typed question, the left YES/NO, the write before "Saving...",
        128/10/the real `save` sound/30, then Buffer2 → Hold → close.

      Each is reviewed and play-tested. This settles note 43's "START menu wrap, ▷, Delay3 → A5b7f/J2" in
      favour of A5b7f.
    - **The older-file question stays out** until a player ID exists. A4 adds `InitPlayerData`'s ID (trades
      need OT IDs) and the question with it. #52's "no save-identity check" holds until then.
    - **START gets `wBattleAndStartSavedMenuItem` now** (WRAM, not saved). Battle zeroes it at its start and
      stores its menu choice there in **A5c**.
    - **Sol implements:** f1 in three checkpoints (CP1 is a trace, no code), then f2 in two. Claude reviews
      each; the user play-tests each.
    - Commits remain local; no push.

60. **A5b7g takes all four plan decisions** (2026-10-15). *The user's answer to `notes/54-a5b7g-plan.md` §9
    (O-29): "yea to all". Claude planned it at the user's request.*

    - **Two sub-slices, before the StatusScreen port:**
      - **A5b7g1:** retire script `text`/`closeText`, the non-display `textButtonWait` fallback, the Lab
        guard's `guardText` paths, TextBox's `legacy` mode and `end` option, and `commandState`. First
        migrate the A6e fixture onto the real session (note 36 N-3) and the legacy tests. Add notes 51/53
        N-1's seven assertions and the census tripwires, fix F-1 (Lab hidden texts invisible during the
        starter choice), then run the final A5b regression.
      - **A5b7g2:** hidden events and bookshelves run their extracted programs through one shared
        interaction builder, used by the overworld and the Lab's free movement.
      - `textButtonWait` stays (`WaitForTextScrollButtonPress`, real caller).
    - **g2's data:** additive `program` on hidden events, `scriptId: 'OAKS_LAB_RIGHT_POSTER'` for the
      branching poster, and all four bookshelf predefs extracted (elevator, statues and Diglett included).
      The hand-written elevator line and the `getText('BOOKSHELF_*')` keys go. `text`/`textOffset` stay (no
      alias cleanup). This amends note 39 §6's "no extractor edits" for this data checkpoint only.
    - **`PrintBookshelfText`'s gate in g2:** facing up, and only the tile at (8,7). This includes the Town
      Map shelf. The hidden-event facing filter stays V5 (note 19 N-2).
    - **Sol implements** g1 (two checkpoints), then g2 (two). Claude reviews each; the user glances at F-1
      after g1 and play-tests g2 (note 54 §8).
    - Commits remain local; no push.

61. **STATUS.md stays short** (2026-10-16). *The user, after seeing agents' context fill quickly: "please do what we
    agreed about the massive status file". STATUS.md had grown to ~201 KB (~50k tokens), most of every agent's
    startup cost.*

    - STATUS.md holds **state only:** phase, a one-line-per-milestone *Completed* table, *In progress*, the queue,
      open questions, and the session log. Target **under ~40 KB**.
    - **The session log keeps about the last 10–15 entries.** Older ones move verbatim to the top of
      `HISTORY.md` → *Recent session archive* (newest first). Do it when the file passes ~40 KB, at a slice
      boundary, in a docs-only commit.
    - Finished slices' detail stays in their `notes/` plan/review files, not in STATUS. Resolved open questions
      leave STATUS once DECISIONS records them.
    - Findings that wait for a future slice live in `notes/57-findings-backlog.md`. Search it for a slice's id
      when planning that slice.
    - Briefs ask agents to read STATUS's top sections and the newest few log entries, not the whole archive.
    - First trim 2026-10-16: 201 KB → ~33 KB. Nothing deleted (line-by-line check).

62. **The StatusScreen port takes all four plan decisions** (2026-10-16). *The user's answer to
    `notes/58-statusscreen-plan.md` §11 (O-30): "yes to all". Claude planned it; the user had already named Sol.*

    - **One slice, five checkpoints, one review, one play-test:** CP1 trace (no code), CP2 data, CP3 the
      `StatusScreenSession` for all three callers (party menu, Bill's PC, battle party menu) with `stats_screen.ts`
      deleted, CP4 the shared `DisplayPartyMenu` opening, CP5 verification.
    - **F-1 and F-2 are fixed in CP4** (note 58 §2). Field medicine's party opening gains 7 frames and its result
      redraw 3 (`PartyMenuInit`'s 30-tile copy, `SET_PAL_PARTY_MENU`'s CGB Delay3). Its return to the bag becomes
      `RestoreScreenTilesAndReloadTilePatterns`' full tail. CP1 corrected the count to **+32** (38 frames before the bag list: medicine's own taken `call z, RunDefaultPaletteCommand` adds 3 to START's 35; note 58 §12.4). These amend A5b7c2's anchors (note 45). START →
      POKéMON and the return from STATS open through the same module. The party list, submenu and SWITCH stay
      upstream's (J2 party-menu audit).
    - **CP2 extracts `move_names.json`** (`MoveNames`, keyed like `moves.json`) and **`gfx/font/P.png`** (`PTile`).
      This is additive data; A5c reuses the move names. `TypeNames` is not extracted; a no-ROM tripwire pins every
      species type string to it.
    - **Battle's STATS uses the new pages now.** Its surrounding return (enemy pic reload, party menu) stays as it is
      until A5c.
    - **Sol implements;** Claude reviews; the user play-tests (note 58 §10).
    - Commits remain local; no push.

63. **The healing-machine slice takes all four plan decisions** (2026-10-16). *The user's answer to
    `notes/59-healing-machine-plan.md` §11 (O-31): "yes".*

    - **One slice, four checkpoints, one review, one play-test:** CP1 trace (no code), CP2 audio (the
      `wAudioFadeOutControl` fade-out, NR50, `SFX_HEALING_MACHINE` extracted), CP3 the machine session + the
      nurse's order (`HealParty` and the map-music restart after the machine) + note 56 N-2, CP4 verification.
    - **NR50's output level becomes (n+1)/8** in this slice. It also corrects StatusScreen's $33 level (4/8, not 3/7).
    - **Map-transition fade-out** (`PlayDefaultMusicFadeOutCurrent` on doors, warps and after battle) is **its own
      slice right after V2**; it reuses this slice's fade engine. V2 keeps its place (#55).
    - **Sol implements;** Claude checks each CP and reviews; the user play-tests (note 59 §8).
    - Commits remain local; no push.

64. **V2 is three parts, V2a → V2b → V2c; Sol implements** (2026-10-16). *The user's answer to
    `notes/60-v2-plan.md` §12 (O-32): "yes pls split it and yes to codex ompelmenting".*

    - **V2a — Pewter on the map:** the five maps, the Route 2 ↔ Pewter connection, texts, both Marts' lists from
      the `script_mart` bytes (#55), the bench guy, the Super Nerd's yes/no, Pewter Mart's no-auto-box.
      Until V2b/V2c, the two guides and Jigglypuff do nothing when talked to.
    - **V2b — the museum and gym guides** (literal ASM move lists, `PewterGuys`, the `$40` placement bug) and the
      east block.
    - **V2c — Jigglypuff and the sleeping Pikachu** (the not-following state, `LooksContentText`, emotion 26).
    - Each part has its own trace-first checkpoints (note 60 §5–§7). Claude checks each CP; the user play-tests
      each part (§10).
    - **Sol implements.** Settled before and unchanged: cries and emotion bubbles in J2 (#45, #39); V3/V4 own the
      gym, museum and Route 3; the map-music fade-out stays its own slice (#63).
    - Commits remain local; no push.

65. **V2b takes all three plan decisions; Codex implements** (2026-10-17). *The user's answer to
    `notes/61-v2b-plan.md` §9 (O-33): "yes to all".*

    - **V2b is planned in note 61,** which replaces note 60 §6. The escort is a literal port of the cartridge's
      simulated joypad: `DecodeRLEList`, `PewterGuys`' overwrite and prefix, the reversed read, no collision while
      the index is non-zero. The guide walks in step with a frozen map position. Then `SetSpritePosition1` (the
      `$40` placement, at most one pass), the walk-off, HideObject/ShowObject (the first ShowObject), and the default
      script's museum resets and east check.
    - **`MoveSprite`'s `SetSpriteMovementBytesToFF` and its status rule apply to Pewter's two walk-offs only.** The
      existing callers (Pallet's Oak, the Viridian old man, the nurse's walks) keep today's behavior until the J2
      audit.
    - **The east edge after BEAT_BROCK is V3's decision,** guarded by a tripwire. V2b adds no stopgap: before
      BEAT_BROCK the four triggers already close it (note 61 §2.1).
    - **Four checkpoints:** CP1 trace (no code), CP2 engine, CP3 `story/pewter_city.ts`, CP4 verification. **Codex
      implements;** Claude checks each CP; the user play-tests (note 61 §6).
    - Commits remain local; no push.

66. **V2c takes all three plan decisions; Claude Sonnet implements** (2026-10-17). *The user's answer to
    `notes/62-v2c-plan.md` §9 (O-34): "yes".*

    - **V2c is planned in note 62,** which replaces note 60 §7.
      - Jigglypuff's song (17 image writes, the CHAN1/CHAN2 poll), then the following-disabled state
        (`wPikachuOverworldStateFlags` bit 1). The flag is not saved: every warp's `LoadMapData` and CONTINUE clear it.
      - Its readers in Pewter's Pokécenter: Pikachu's frozen update, collision, no turn when talked to, the nurse's
        `LooksContentText` plus the heal path's follow checks, emotion 26, Bill's PC.
    - **This amends #39 for emotion 26 only.** Its exit subcommands (SHOWMAPVIEW, CHECKPEWTERCENTER: the wake) and
      its **ZZZ bubble** are built now; `zzz.png` is extracted. Its cries stay J2.
    - **The party menu's two sleeping-Pikachu rules are ported now:** choosing it prints "There isn't any
      response..." and returns cancelled, and its row has no icon. The rest of the upstream party list stays in the
      J2 audit (#62).
    - **Five checkpoints:** CP1 trace, CP2 data (e7b83, e7d13, zzz, `PartyMenuText_12cc`), CP3 the state, song and
      nurse, CP4 talking to Pikachu and the party menu, CP5 verification. **Claude Sonnet implements;** Claude checks
      each CP; the user play-tests (note 62 §6).
    - Commits remain local; no push.

67. **The map-music fade-out takes all three plan decisions; Codex implements** (2026-10-17). *The user's answer to
    `notes/63-map-music-fade-plan.md` §9 (O-35): "yes to 1 and 2, and to 3 it's gonna be Codex".*

    - **Every `PlayDefaultMusicFadeOutCurrent` caller reachable today is ported:** warps and doors (`LoadMapData`, with
      `UpdateMusic6Times`), map connections, battle returns (fade 8, forced restart), the blackout, and CONTINUE. The
      same-song no-op is kept, and the fade starts the queued track at its end (88 / 72 updates).
    - **The cartridge's PlaySound-during-fade behavior is ported in full.** `PlayMusic` cancels the fade, a second map
      change re-queues it, and a plain `PlaySound` SFX replaces the queued song. That last rule is **the Gen 1
      silent-music glitch, reproduced on purpose.**
      *Corrected 2026-10-18 by CP1 (note 63 §10.1, checked §10.9): there is no such glitch.* An ordinary SFX leaves
      `wNewSoundID` = 0, so during a fade it is **dropped** (no sound, queue untouched). Only an explicit new-ID
      request re-queues. The approval stands for the cartridge's actual rule.
    - **The Pallet walk / Lab entry music is fixed now.** The "follow me" theme (`MUSIC_MUSEUM_GUY`) plays from
      OakMoveLeft, and `BIT_NO_MAP_MUSIC` carries it into the lab until `OaksLabFollowedOakScript`'s
      `PlayDefaultMusic`. This changes a user-verified scene to match the cartridge.
    - **Four checkpoints:** CP1 trace, CP2 audio, CP3 wiring, CP4 verification. **Codex implements;** Claude checks
      each CP; the user play-tests with sound (note 63 §6).
    - Commits remain local; no push.

68. **The warp's map-music fade waits for the door sound** (2026-10-18). *The user's answer to O-36
    (`notes/63-map-music-fade-plan.md` §10.13): "i choose a".*

    - **The problem:** the port's warp is 8 frames, so its `PlayDefaultMusicFadeOutCurrent` (whose new-ID request clears
      the SFX IDs) used to land while `go_inside` / `go_outside` was still playing. On the cartridge the loader runs ≥42
      passes after the door sound starts, and that sound lasts at most 40, so it always finishes first (note 63 §10.4).
    - **The fix:** the warp path requests its music (the six passes, then DF) once the door sound has finished
      (`isSoundFinished`). That keeps the cartridge's audible order without changing the screen fade.
    - **The warp's own timing** (`PlayMapChangeSound`'s `GBFadeOutToBlack`, the LCD-off load and the sprite-copy waits)
      stays with a later warp-timing slice (backlog).
    - Built in the map-music slice's CP4; commits remain local; no push.

69. **The intro-animation slice takes all three plan decisions; Codex implements** (2026-10-18). *The user's answer to
    O-37 (`notes/64-intro-animation-plan.md` §9): "yes to 1", "yes to 2 decision a", and on 3: "it implements, and you
    test".*

    - **Five checkpoints, as note 64 §4:** CP1 trace (no code), CP2 `SFX_SHRINK` data, CP3 the screen model (BGP/OBP0
      shades, window X, vFrontPic slots, the tile slides on the shared BG thirds), CP4 `OakSpeech` as a frame program plus
      `main.ts`, CP5 verification. Every frame from NEW GAME ("Skip intro?" NO) to `EnterMap`, both name paths.
    - **The opening and title screen** (copyright, Game Freak star, Yellow's intro movie, the title's logo bounce and SFX,
      Pikachu's PCM clips, the idle reset) become **their own slice after V5, before A2–A4**. They are not part of #51.
    - **Codex implements;** Claude checks each CP; the user play-tests with sound (note 64 §6).
    - Out of scope as note 64 §1 lists: the Text2 cry (J2), the naming screen's own frames (J2), `LoadMapData`'s timing
      (the warp-timing slice), the main menu and its non-vanilla prompt (J2).
    - **Done and user-verified 2026-10-18** ("everything checks perfectly"). The user asked about trimming ~0.5 s from
      the silence before Pallet Town's music. Told that the silence is the cartridge's (the intro's fade-to-stop, the
      40-frame hold, then the room's DF fading silence for 88 updates), they kept it: "let's keep it then". No deviation.
    - Commits remain local; no push.

70. **A5c–A5f is six sub-slices, A5d first; the battle becomes a frame program** (2026-10-18). *The user's answer to
    O-38 (`notes/65-a5c-a5f-plan.md` §9): "yes to all".*

    - **Order:** A5d (transitions) → A5c1 (battle text data, `BattleScreen`, the HUD) → A5c2 (the battle's menus) →
      A5c3 (the battle program; switch-over) → A5e (the intro) → A5f (the wild catch, with the catch demo folded in).
      This amends #44's A5c → A5d → A5e → A5f order. A5d is approved as note 65 §6 plans it (five CPs).
    - **The battle is a frame program on a `BattleScreen`.** Its flow comes from `core.asm` routine by routine. The
      math (damage, hit tests, effects, AI) stays upstream's, behind ports named for the ASM routines. No hand-written
      battle string survives A5c3.
    - **The battle-mechanics audit** (damage scaling and cap, effects, status, AI against `core.asm` / `effects.asm`,
      `refs/engine` as the oracle) becomes **its own slice after V5, before Phase B**. It swaps the ports' bodies.
    - **A small sub-animation player** (OAM frame blocks from `data/battle_anims`) for the ball and poof animations
      A5e and A5f need. Move animations stay upstream's; PROJECT's non-goal is unchanged.
    - **Codex implements;** Claude checks each CP; the user play-tests each visible slice.
    - Commits remain local; no push.
    - **A5d done and user-verified 2026-10-18** ("everything works as intended"; note 65 §10.18).

71. **The A and B keys are swapped: A is X, B is Z** (2026-10-18). *The user, after the A5d play-test: "can we make A
    to be the X key and B to be the Z one?"*

    - Upstream mapped `z` → A and `x` → B. Now `x` → A and `z` → B (`src/input/input.ts` `keyMap`). Arrows/WASD, Enter
      and Shift are unchanged.
    - This is the keyboard binding only, not the game: the cartridge has no keyboard, so fidelity isn't affected.
    - Browser-automation harnesses written before this change (e.g. `notes/64-intro-cp5/`, `notes/65-a5d-cp5/`) press
      `z` for A; anything that reuses them must swap the keys.

72. **A5c1 takes all four plan decisions; Codex implements** (2026-10-19). *The user's answer to O-39
    (`notes/66-a5c1-plan.md` §9): "yes to all".*

    - **Scope:** the battle text programs as data, `BattleScreen` and its pure renderer (the CGB attribute map
      `BGMapAttributes_Battle` as ROM-tested constants), the HUD writers with the HP bar's decrease, and the low-health
      alarm. **No runtime change** until A5c3. Five CPs: CP1 trace, CP2 text data, CP3 screen + renderer, CP4 HUD + HP
      bar, CP5 alarm + verification (gates twice and a rendered contact sheet instead of a play-test).
    - **`IntroScreen` stays** on its own model; `BattleScreen` is new. Merging the screen models is backlog, after A5e.
    - **Text extraction, option a:** every text in the battle files (`engine/battle/**`), learn-move, and the battle
      part of `item_effects.asm` (balls, X items, Poké Doll, Guard Spec, flute, bait/rock), Safari and ghost texts
      included. Link-only texts and evolution's texts (E2) are left out.
    - Bindings are keyed by address **and** op, because `wExpAmountGained` shares `wStringBuffer`'s address ($CF4A).
    - **Codex implements;** Claude checks each CP. Commits remain local; no push. (The user switched to Grok from
      CP2's finish onward.)
    - **A5c1 done 2026-10-19** (note 66 §10.20). It has no play-test: nothing in the game changes until A5c3.

73. **The CGB palette-command hold is fixed in V5** (2026-10-19). *The user, after the A5c1 CP1 finding was explained:
    "pls put it in V5".*

    - **The finding** (note 66 §10.5, §10.10; note 57):
      - Every `SET_PAL_*` with the LCD on runs `SendSGBPackets` → `InitCGBPalettes` on its block packet →
        `LoadBGMapAttributes`. That routine waits for LY $90 twice with interrupts off, and clears IF.VBlank before
        `ei` (`engine/gfx/bg_map_attributes.asm:19–99`). Then comes `Delay3`.
      - So in our frame model a command costs **2 held frames** (no BG transfer, OAM DMA, joypad or text tick; audio
        updates once each), **then 3 serviced frames**. With the LCD off it costs 0.
      - **Every** `SetPal_*` uses a block packet listed in `PalPacketPointers`: WholeScreen (overworld, Town Map,
        generic, whole-screen Pokémon), the party menu, StatusScreen, Pokédex, trainer card, slots, title screen and
        the intros.
    - **Today** the port models only the `Delay3` (note 58 §2; `menus/status_screen.ts:62`), so those screens advance
      2 frames early. A5c1's `BattleScreen.setPalBattle` already has the hold.
    - **V5** traces every port call site of a palette command and adds the held frames (LCD-on paths only). It updates
      the tests that pin those frame counts, each with its reason, and the user re-checks the affected screens once,
      with V5's other fixes.

74. **A5c2 takes the plan's three recommendations** (2026-10-19). *The user's answer to O-40 (note 67 §10): "yes to
    ur recommendations".*

    - **Scope:** the battle menu, the bag and RUN, the party hand-off and `MoveSelectionMenu`, as unused modules on
      `BattleScreen`, in five CPs, with no runtime change (note 67 §1, §4).
    - **`SFX_RUN` is extracted in A5c2 CP2,** ahead of V5's SFX catch-up, because the "Got away safely!" timing
      depends on it.
    - **`UseItem`'s battle bodies go in A5c3,** as their own CPs. A5c2 stops at the `UseItem` port; balls stay A5f's.
    - **Codex implements** (question 4, the user, same day); Claude checks each CP.

75. **A5c3 takes the plan's recommendations; Grok implements** (2026-10-19). *The user's answer to O-41 (note 68 §9):
    "yes to all, grok will implement".*

    - **The split:** six sub-slices. A5c3a–A5c3e build unused modules, and A5c3f switches the game over and ends with
      the user's play-test. A5e and A5f follow (note 68 §2).
    - **The move effects are ported from `effects.asm` and `move_effects/*.asm` in A5c3c.** `effects.ts` retires at
      the switch-over. The battle-mechanics audit (#70) keeps the damage formula, the hit test, crits, the stat
      arithmetic and the trainer AI.
    - **Catching comes in A5c3e:** `ItemUseBall`'s flow and texts, with the toss, poof and shake as animation ports.
      A5f adds those animations on A5e's player and folds the catch demo in.
    - **Grok implements;** Claude checks each CP.
    - **References:** `pokeyellow` is the source. `oldamber`, `pkmn/engine`, `gen1recomp` and `pkmn/dmg` are cross-checks,
      and a cited behaviour also cites its ASM line (note 68 §3).

76. **Checkpoints are named `checkpoint-NN`; Codex implements A5c3a checkpoint-04** (2026-10-20). *The user: "let's
    stop using CP as the abbreviation to checkpoint, we can just call them checkpoin-04 and so on", and asked for a
    Codex prompt for the next checkpoint.*

    - New text writes `checkpoint-01`, `checkpoint-02`, … in notes, STATUS, commit messages and prompts ("A5c3a
      checkpoint-04: …"). Existing headings, entries and commit messages keep "CP"; nothing is renamed retroactively.
    - Codex implements A5c3a checkpoint-04 (this amends #75's "Grok implements" for that checkpoint). Claude still
      checks each one.

77. **A5c3b ports the damage, hit and crit routines from the ASM** (2026-10-20). *The user's answer to O-43 (note 68
    §11.15, answer 1): "yes to your recommendation".*

    - The turn calls them one stage at a time, in the cartridge's `BattleRandom` order (crit → range → hit). So A5c3b
      checkpoint-05 ports §12.8's staged routines byte for byte:
      - `GetDamageVars*` and `CalculateDamage`;
      - `CriticalHitTest`, `AdjustDamageForMoveType` and `RandomizeDamage`;
      - `MoveHitTest` / `CalcHitChance` and `HandleCounterMove`;
      - `ApplyAttackTo*` / `ApplyDamageTo*` and `AttackSubstitute`.

      Checkpoint-05 may split into 05 / 05b.
    - `damage.ts` and checkpoint-04's result adapter stay for today's game, and retire at A5c3f.
    - This amends #75: the battle-mechanics audit (#70) now verifies these routines instead of porting them. It still
      owns the stat arithmetic's remaining questions and the trainer AI's bodies.
    - Gen 1 bugs in these routines are kept, including the division-by-zero freeze (note 68 §11.15, answer 1).

78. **Codex implements A5c3c, planned in note 69** (2026-10-21). *The user, asking Claude to plan the next slice:
    "codex will implement".*

    - A5c3c (the move effects) is planned in `notes/69-a5c3c-effects.md`: seven checkpoints. 01 is a trace with no
      code, 02–06 port the handler families, and 07 composes the `jumpMoveEffect` port and the retirement map. Its §7
      supersedes note 68 §11.35 as the checkpoint-01 brief.
    - This amends #75's "Grok implements" for A5c3c. Claude checks each checkpoint, as before.
    - Claude's call in the plan (§3.1): checkpoint-02 ports Yellow's `Func_78e98` frames inside the shared
      `playMoveAnimation` helper, which changes the frame counts in A5c3b's checked ledgers. `MoveAnimation` itself
      stays a presentation port.

79. **Grok implements A5c3c checkpoint-06b** (2026-10-22). *The user, choosing between planning A5c3d and handing over
    the checkpoint already briefed: "Give checkpoint-06b to Grok".*

    - This amends #78 for checkpoint-06b only. Codex's brief (note 69 §10.14) stands, and Claude's additions for a fresh
      implementer are in §10.15, which wins where they differ. Claude checks it, as before. The user names the
      implementer for checkpoint-07.

80. **Stat experience goes inside A5c3d; Codex implements A5c3d, planned in note 70** (2026-10-22). *The user's answer
    to O-42 and the implementer question: "1 yes, let's go with ur recommendation. 2., codex".*

    - **O-42:** stat experience is modelled in A5c3d's first implementation checkpoint, after the trace (note 68 §11.7
      finding 1). Checkpoint-02 adds five stat-exp words to `BattlePokemon`, the save and the box (missing on old saves =
      zeros), packs them with the OT ID, OT name and EXP into A5c3a's party bytes, and ports `CalcStats` with
      `b = 1`. It is the one A5c3d checkpoint that touches the running game, and it changes no behaviour: nothing writes
      the words until A5c3f, and a stat-exp bonus of 0 adds 0.
    - **Claude's refinement (note 70 §2.2):** storing the party's *stats* in the save, and rewiring withdrawal and
      evolution to `CalcStats` `b = 1`, wait for A5c3f. Today's live battle writes burn, paralysis, Transform and badge
      changes into the party objects; a reload wipes them, and storing stats now would keep them. Level-up's call site is
      A5c3d's, in the unused `GainExperience`.
    - **The plan** (`notes/70-a5c3d-plan.md`): eight checkpoints (01 the trace, no code; 02 stat experience; 03 the battle
      SFX, data only; 04 shared plumbing; 05 sending out and switching; 06 EXP, level-up and learning moves; 07 faint,
      victory and blackout; 08 `EndOfBattle`, the loop driver and the retirement manifests). Cries and Pikachu's clips
      stay cues (#45, #69). `SFX_LEVEL_UP`, `SFX_FAINT_FALL` and `SFX_FAINT_THUD` are extracted early, as RUN was (#74).
    - **Codex implements** (this amends #75's "Grok implements" for A5c3d). Claude checks each checkpoint. Commits stay
      local; no push.

81. **The running game never reads `notes/`; tests may** (2026-10-22). *The user first asked that `notes/` "has nothing to
    do with the main repo of the game which is in game", then, on seeing that only tests read it: "since it's just for
    the test files, we can remove that, have it stay in the notes folder … we wont do those 4 files".*

    - `notes/` is development memory: plans, traces, checks, the backlog. Production code, the build and generated data
      never read it, and nothing in `notes/` ships.
    - Tests may read fixtures from `notes/`. Four do today: `hp_bar.test.ts`, `low_health_alarm.test.ts` and
      `battle_hud.test.ts` (the A5c1 paper-model traces in `notes/66-a5c1-cp1/`), and `battle_end_helpers.test.ts`
      (note 70 §9.1.7's address table). They stay as they are. No move, no guard test.
    - Caveat: `battle_end_helpers.test.ts` parses note 70's markdown, so rewording §9.1.7's table breaks it. Edit that
      table only with the test in mind.

82. **A5c3e takes the plan's four recommendations; Codex implements, planned in note 71** (2026-10-24). *The user's
    answer to O-44: "regarding the questions, let's say yes to all of your recommendations", and "Codex is back with
    credits … we will give the implementation to Codex once more".*

    - **The trainer AI's move-choice modifications are ported in A5c3e** (checkpoint-09): `AIEnemyTrainerChooseMoves`,
      modifications 1–3, `ReadMove` and `AIGetTypeEffectiveness`, from the ASM. This amends #77: the battle-mechanics
      audit (#70) verifies the AI's bodies instead of porting them. The live `selectTrainerMove` keeps upstream's bodies
      until A5c3f.
    - **The Pokédex page (`ShowPokedexData`) and the naming screen (`DisplayNamingScreen`) are named hand-off ports.**
      Everything around them is ported: the texts, the owned-flag test and set, `AskName`'s HUD clear, text and YES/NO,
      `_AddPartyMon`'s battle branch, `SendNewMonToBox`. A5c3f decides whether upstream's screens stand in until they're
      ported.
    - **Safari's Bait and Rock come in A5c3e** (checkpoint-04).
    - **The plan** (`notes/71-a5c3e-plan.md`): eleven checkpoints. 01 the trace, no code; 02 the data (two SFX, maybe the
      battle-bank heal sounds, the battle flute's channels, two text programs); 03 the dispatcher and shared tails;
      04 the short bodies; 05 medicine; 06 the PP items; 07 the throw; 07b the caught mon's party or box; 08 the trainer
      AI's items and switching; 09 the move-choice modifications; 10 the composition and retirement manifests.
    - **Claude's call in the plan (§2.3):** battle medicine is its own unused module on the party bytes, with a parity
      test against the live field port, which stays unchanged.
    - **Codex implements** (this amends #75's "Grok implements" for A5c3e). Claude checks each checkpoint. Commits stay
      local; no push.

83. **A5c3f takes the plan's three recommendations; Grok implements, planned in note 72** (2026-10-26). *The
user's answer to O-45: "1 through 3 are ok, grok will implement".* (1) Until A5e, every move, poof and status
animation uses the cartridge's BATTLE ANIMATION OFF path (`MoveAnimation`: 30 frames, then
`PlayApplyingAttackAnimation`'s shake or blink with its hit sound); `TOSS_ANIM` (`$C1`) stays a cue until A5f.
(2) After a catch, today's naming screen (given the cartridge's nickname mode) and today's Pokédex data page stand
in until each gets an ASM port. (3) The old engine (`battle.ts` and its math) retires after the user's play-test,
in checkpoint 11, not at the switch. (4) Grok implements; Claude checks each checkpoint.

84. **Codex implements A5c3f checkpoint-04** (2026-10-27). *The user: "codex weill implement today".*

    - This amends #83's "Grok implements" for checkpoint-04. The brief (note 72 §11.6) stands as written. Claude
      checks it, as before. The user names the implementer for later checkpoints.

85. **The new battle engine's species names come from the cartridge's `MonsterNames`, in A5c3f checkpoint-08g, before 09**
    (2026-10-30, O-47). *The user: "yes, we should fix it in that 08g checkpoint (not now, tomorrow)", adding that the
    `Nidoran-F` spelling had thrown them off.*

    - Today's `pokemon.json` names are upstream's title case (`Rattata`, `Nidoran-F`): `rom/extractors/pokemon.ts` reads
      `MonsterNames` and then applies `titleCaseName`. The cartridge's names are all caps (`RATTATA`, `NIDORAN♀`).
    - 08g gives the battle the cartridge's bytes, as an additive extracted table, so the play-test and the first saves
      print and store what the cartridge does. Note 72 §11.39.2 finding 6.
    - This amends PLAN.md's "species display names move to V5" for the battle engine only. The overworld menus'
      display names stay V5's.

86. **After a battle, an un-nicknamed mon's name goes back as upstream's `species.name`** (2026-10-30, O-48, option A).
    *The user: "lets go with the recommendation".*

    - In A5c3f checkpoint-09's write-back, nickname bytes equal to the species' `MonsterNames` entry become
      `species.name` (`Nidoran-F`); any other bytes are decoded verbatim. Note 72 §11.41.2 finding 5.
    - Inside the battle (texts, HUD, its party menu and status screen) the names stay the cartridge's (#85).
    - The live world, the save and `evolution.ts`'s rename keep upstream's convention until V5 changes the species
      display names once, with a save migration. Checkpoint-10's raw name bytes may later carry the exact bytes.

87. **A5c3f checkpoint-09 splits into 09a, 09b and 09c** (2026-10-30, Claude's call under CONVENTIONS → *Scoping rules*).

    - **09a:** the live adapter, unused and headless: the world in, the outcome out, the cartridge's evolution choice, the
      map-side plan. Also the end-battle text labels as generated data, in their own commit. The bundle is unchanged.
    - **09b:** `main.ts` switches to the session, and the bundle changes.
    - **09c:** the `partyItem` screen and `debug.ts` on `BattleState`.
    - Each is briefed after the previous one's check. Note 72 §11.44.

88. **A5c3f checkpoint-10 splits into 10a and 10b, and the save stores the cartridge's mon records** (2026-10-30, Claude's
    call under CONVENTIONS → *Scoping rules*; the user may overturn it).

    - **10a, the mon paths:** deposit, withdrawal and the box's STATS page as `_MoveMon` and `StatusScreen` do them
      (`CalcStats` `b = 1`, the level from EXP on withdrawal), evolution's stats and unclamped HP, the catch's front
      insertion, and the box mon's sleep counter. **10b, the save:** party and box mons saved as their struct bytes,
      version 1 loading, the options and the emotion modifier. Play-test fixes take 10c onward.
    - **The raw record cells that the live objects derive** (types, catch rate, the party struct's box-level byte, name
      padding, move-slot holes) are derived at save time, as the bridge derives them. No single-player Yellow code reads
      them, so the carries that said "raw metadata, 10" are closed, not deferred. Reopen only for a link feature.
    - Version-1 saves load. Their sleeping mons get sleep counter 1, a migration value, because version 1 never stored
      the counter. Note 72 §11.55.

89. **A5c3f checkpoint-11 splits into 11a–11d, and RUN's roll moves to `BattleRandom`** (2026-11-01, Claude's call under
    CONVENTIONS → *Scoping rules*; the user may overturn it).

    - **11a:** RUN's `TryRunningFromBattle` draws from `BattleRandom`, as the cartridge does, not from upstream's
      `Math.random()` (a live fidelity bug found while planning 11). `run.ts` retires with its manifest.
    - **11b:** the three missing manifests (`damage`, `status`, `volatiles`), plus rows for the dead damage wrapper's
      tests and `items.test.ts`' old battle cases. Documentation only.
    - **11c:** the deletion of the old engine; the existing manifests become records.
    - **11d:** `battle_ui.ts`, `experience.ts`, `trainer_flow.ts` and the barrel shrink to their live callers, then
      the carry cleanups, re-inventoried first. A5c3f closes.
    - A throwing battle renderer stays fail-loud, with no on-screen error (that would be invented UI). Note 72 §11.78.
    - **Amended 2026-11-01 (note 72 §11.87):** 11d is only the dead-code shrink; the carry cleanups become **11e**,
      re-inventoried first, so each checkpoint stays about checkpoint-05's size.
    - **Amended again 2026-11-01 (note 72 §11.93):** the re-inventory found 11 open carries; **11e** takes the six
      production cleanups and **11f** the five test-infrastructure helpers (party fixtures, `decodeNick`, the
      `wSpriteFlipped` alias). A5c3f closes after 11f.

90. **The load-sensitive timing tests get their own small slice after A5c3f; Codex implements A5c3f checkpoint-11e**
    (2026-11-02, O-46). *The user: "yes, let's go with the small separate slice after a5c3f for the load sensitive timing
    tests, also yes pls start the 11e spike and write the brief so that codex implements".*

    - The timing slice runs after A5c3f closes (after 11f), before A5e. Its scope is the cases note 72 §11.16 re-runs
      alone: `pewter_tripwire.test.ts` (5000 ms), the Route 1 session case and `battle_screen_render.test.ts` (1 ms).
      Until it lands, §11.16's re-run-alone rule stands.
    - **Briefed 2026-11-02 (note 73):** one suite-wide `testTimeout` of 30 s in `vitest.config.ts`, with no per-test
      overrides (a guard case pins this); a wall-clock assertion takes the best of N samples. The rule retires when the
      slice lands.
    - 11e's brief is note 72 §11.94. It removes the BattleState alarm cells, the medicine casts, the old party-menu battle
      modes and `TrainerMoveSelection`, and renames `loadExperienceMonData` to `loadMonData`. Row 5
      (`bindPlayerSwitch`) was already closed by 07c. Claude checks 11e.

91. **The overworld's random numbers move onto the cartridge's `Random` in a small slice before A5e** (2026-11-02,
    O-49). *The user: "yes let's do that small slice that u recommend".*

    - Scope (findings backlog, note 72 §11.78.2 item 5): the wild encounter rolls, `createPokemon`'s DVs, NPC wandering
      and Pikachu's idle and walking bytes. They read `hRandomAdd` / `hRandomSub`, which `Random` updates from DIV.
    - It runs after the timing-tests slice (#90) and before A5e. Claude spikes and briefs it; Codex implements it.

92. **A5e checkpoint-03 splits into03a and03b** (2026-11-03, Codex's sizing call under CONVENTIONS → Scoping rules;
    the user may override it).

    - **03a:** the missing third scroll band in the shared battle renderer, with a default-null lower override,
      pixel assertions, no live caller enabling it and no animation/timing changes. Note76 is its executable brief.
    - **03b:** the unused complete silhouette Program, traced and spiked separately before briefing. The original
      checkpoint-04 still owns live wiring and the timing/DIV ledger audit.
    - Source evidence: `core.asm:74–88` writes rSCX at LY64 and LY96, while `home/vblank.asm:16–20` supplies
      a distinct top-band value. The renderer at planning time could not express all three independently.
    - LCD synchronization (`home/lcd.asm`) and the final partial raster remain03b's trace work. No fixed full-frame
      delay is invented in03a. O-50 and all parent A5e/A5f scope boundaries remain unchanged.

93. **Current A5e roles: Codex plans/spikes/reviews; Claude Sonnet implements** (2026-11-03).
    *The user: "ill have claude sonnet implement the next slice, you will still review its work".*

    - This supersedes the earlier Grok assignment and the older Claude-plans/Codex-implements wording for
      the current checkpoint sequence.02,03a and03b followed this workflow; their reviews are notes75 §8,
      76 §7 and77 §9. The user can reassign later checkpoints.
    - The03b review accepts an **unused Program and explicit phase/capture contract**, not live ISR-cycle
      timing or session integration.04 must trace/spike/brief real driver, phase, capture, audio, text and DIV
      composition before replacing the interim intro or changing live ledger expectations.
    - Preserve the current OFF move-animation routing until O-50 is resolved (resolved by #94). No broader animation scope
      or live intro wiring is implied by accepting the foundations or by stopping for the day.

94. **Attack move animations are a separate future slice, not part of A5e** (2026-11-04, O-50).
    *The user: "let's do a separate slice for the attack move animations".*

    - A5e keeps every attack move animation on the current OFF path (#83). Its sub-animation player (note75 §4,
      checkpoints05–07) covers only the separately traced presentation IDs, starting with poof; unsupported IDs
      fail loudly rather than silently playing a partial attack animation.
    - The new slice gets its own plan when it is scheduled. Where it sits in the queue is not decided yet; it
      is not before A5e/A5f. It can reuse A5e's sub-animation player but must not shape it beyond poof's needs.
    - **Amended 2026-11-04: it is a full pret `move_anim` interpreter.** *The user: "i want a fukll pret move anim
      interpreter".* Every attack animation runs from the cartridge's own data and routines
      (`engine/battle/animations.asm`, `data/moves/animations.asm`, `data/battle_anims/*`), matching the ASM; no
      per-category stand-ins. PROJECT's old non-goal ("v1 category anims are fine") is removed.

95. **A5e from checkpoint-04: Claude plans and reviews, Codex implements** (2026-11-04).
    *The user: "please ultrathink and plan the next slice for codex to implement".*

    - This supersedes #93 for checkpoint-04 onward. 02, 03a and 03b keep their Codex/Sonnet records. The user can
      reassign any later checkpoint.

96. **A5e checkpoint-04 splits into 04a and 04b, and 03b's timing contract is corrected** (2026-11-04, Claude's
    planning trace, note 79 §2; the user may override the split).

    - **04a:** an unused, proven mechanism. A post-VBlank anchor, DisableLCD's deferred VBlank, the `BattleHost`
      raster binding (`boundary` → VBlank → audio → resume) and the presentation capture/compose, all tested on
      the real host, printer and renderer. **04b:** the live switch, `main`'s composed presentation, retiring the
      interim slide, the DIV/ledger audit and the user play-test. 04b's brief is written after 04a's review, from
      its own spike.
    - **Correction 1, the anchor:** after a serviced VBlank the CPU resumes at LY146 or later, not LY144. The
      handler's fixed part (OAM DMA wait 159 M-cycles, plus dispatch, pushes and latches) exceeds two 114-cycle
      lines; Yellow never enables double speed. `POST_VBLANK_LY = 146` represents 146–153 for every wait in the
      Program.
    - **Correction 2, DisableLCD:** `IF` latches the LY144 VBlank while `IE` masks it, and restoring `IE` after
      LCD-off services it at once (IME is on; the preceding `DelayFrame`s prove it). So the crossing is **one
      serviced frame** (VBlank work and audio), not a discarded held frame. 03b's `vblankMasked` and its
      "neither video nor audio" rule are withdrawn. The live intro has no masked frames, and `main.tickAudio()`
      already ticks correctly; no audio gating is added.
    - Seven 03b cases change by exactly these facts (note 79 §4.5). Every other `DisableLCD` port is a backlog
      audit (note 57). Whether the first frame after `EnableLCD` is blank is O-51, verified before 04b.

97. **O-51 answered: the LCD-off span and the first frame after `EnableLCD` are white; the intro models two "dark"
    ticks** (2026-11-04, Claude; note 79 §8.1–§8.2).

    - Evidence: Pan Docs LCDC.7 and SameBoy's hardware-measured LCD logic (white while off; first frame after
      LCD-on skipped and white, except an off-time under ~4 lines on CGB). Yellow's LCD-off work is ≈ 33,000
      M-cycles ≈ 1.88 frames (cycle table in note 79 §8.1).
    - Model: `INTRO_LCD_OFF_FRAMES = 2` `'dark'` frames (no VBlank, DMA, BG transfer, seal, latch or sound update;
      one port tick each; DIV advances). The deferred VBlank stays one serviced frame (#96). Presentation: white
      while off and for the skipped first frame, so three consecutive white frames between the black transition and
      the slide.
    - Audio: `main` skips `tickAudio()` on a pending `'dark'` battle frame. This amends #96's "no audio gating" for
      this case only. Other `DisableLCD` ports stay the V5 backlog audit.

98. **A5e checkpoint-05: the poof's data gets its own extractor, `battle_animations.json`, which reads only the listed
    presentation IDs; Grok implements** (2026-11-05, Claude; note 80).
    *The user: "pls update docs and then plan checkpoint 05 for grok to implement".*

    - Contract (`src/rom/extractors/battle_animations.ts`): pret's tables as raw bytes, never pre-transformed. That
      covers the animation commands, sub-animations, frame blocks (Y, X, tile, flags), base coordinates and tileset
      rows, in arrays sorted by `id`. `PRESENTATION_ANIMATIONS` (`{ POOF_ANIM: $C3 }`) is the only entry point, and
      anything the listed IDs don't use throws. A5f and #94's attack-animation slice extend that list, not a second
      format.
    - `SFX_BALL_POOF` (Audio 2 only, `$93`) becomes the 31st `SFX_HEADERS` entry. No runtime preload until 06/07.
    - Roles: the user named Grok as 05's implementer. Claude still plans and reviews (#95).

99. **A5e checkpoint-06 splits into 06a (data) and 06b (the unused player); the player writes WRAM at pret's
    addresses** (2026-11-05, Claude's planning trace, note 81 §1–§2; the user may override the split).

    - Why: `PlayAnimation` and `LoadSubanimation` store ROM addresses in `wSubAnimAddrPtr` and
      `wSubAnimSubEntryAddr`, and `D096` already outlives `MoveAnimation`'s cleanup in our tests. With no ROM at
      runtime, those values must be committed data, and an extractor change is never mixed with engine code.
    - **06a** adds each sub-animation's `pointer`/`address` to `battle_animations.json`, plus note 80 §6's guard
      witnesses and test title. **06b** ports `PlayAnimation`'s sub-animation path, `LoadSubanimation`,
      `PlaySubanimation`, `DrawFrameBlock` (all transforms and modes), `LoadMoveAnimationTiles` and
      `DoPoofSpecialEffects`, unused. It is briefed after 06a's review, from its own spike.
    - The player keeps its working state in the `BattleState` cells at pret's addresses, aliases included
      (`D07C` = `wPartyMenuTypeOrMessageID`, `D08A` = `wSlideMonDelay`, `D09E`, `D080/D081`, `DEF4`). The
      move-animation tiles overwrite the shared sprite atlas at `$31`–`$7F` and stay there, as in VRAM.

100. **A5e checkpoint-07: `MoveAnimation`'s ON branch is live for the data's IDs only** (2026-11-05, Claude's
     planning trace and spike, note 82; the user asked for 07's plan).

    - With `wOptions` bit 7 clear (ON), `moveAnimation` runs `ShareMoveAnimations` (the enemy's Amnesia →
      `CONF_ANIM`, Rest → `SLP_ANIM`) and then `PlayAnimation` for IDs that `battle_animations.json` holds
      (`POOF_ANIM` only). Every other ID keeps the OFF branch's 30 frames as its stand-in until #94's slice.
      `PlayApplyingAttackAnimation` follows both branches, so the stale `wAnimationType` after a faint replacement
      (a silent shake) is preserved.
    - The session loads `battle_animations.json`, `move_anim_0.png` (raw decode, like `balls.png`) and
      `SFX_BALL_POOF`, and hands the player its own shared `renderTiles` object.
    - Shadow OAM is empty at all three `SendOutMon` callers, so no party-ball entry ever composes with the poof.
      The enemy-side poof is the catch's (A5f), not a send-out's.

101. **A5e checkpoint-08 keeps #94's boundary for the ON path and splits into 08a (data), 08b (unused) and 08c
     (live)** (2026-11-05, Claude's trace, note 83; the user chose the boundary).
     *The user picked "Keep #94's boundary (Recommended)".*

    - With BATTLE ANIMATION ON, the Substitute doll, the Minimize blob and Transform's picture come from
      `SE_SUBSTITUTE_MON`, `SE_MINIMIZE_MON` and `SE_TRANSFORM_MON` inside those moves' attack animations. They wait
      for #94's interpreter; under ON those moves keep the 30-frame stand-in. Every direct caller is ported under both
      options: OFF's `AnimationSubstitute`/`AnimationTransformMon`, hide/reshow, the substitute breaking, the
      party-menu reload, and the crash shake.
    - `updateSprites` in battle is the cartridge's no-op (`wUpdateSpritesEnabled` = `$FF`). The Marowak cue stays a
      throw until the Pokémon Tower phase.
    - `MinimizedMonSprite` is committed through the extractor, reading its pointer and length from
      `AnimationMinimizeMon`'s own operands, never hand-coded. The doll reuses the committed `monster.png`.

102. **A5e checkpoint-08c: Codex prepares and reviews; Grok implements** (2026-11-05).
     *The user: "pls prepare the next slice so that grok will implement, you will review its code".*

     - This overrides #95 for checkpoint-08c. Earlier assignments remain historical. Codex traces/spikes,
       verifies and restores the source, and writes note84 and its patch. Grok applies, audits, verifies and
       commits locally. Codex reviews the actual commit, re-runs gates and adds a mutation. The user's
       play-test follows; implementation alone does not close the checkpoint.
     - Scope remains #101's direct picture cues and existing crash shake, with debug move setup for
       reproducible tests. The editor covers party members outside battle and the active enemy between turns:
       enemy substitute/minimized STATS reloads cannot otherwise be staged on today's maps. Enemy edits touch
       only the battle's move/PP bytes. No attack-animation work (#94) or saved-party write-through is added.

     - **End-of-day handoff, 2026-11-05:** the user asked to stop after updating all context files. Grok's
       implementation `478f45f` passed Codex code review (note84 section 9). User play-test remains pending;
       checkpoint-08c stays open. Resume with the play-test, not checkpoint-09 or A5f.
     - **2026-11-06:** the user's play-test passed (note84 §10); checkpoint-08c is closed.

103. **A5e checkpoint-09 is a no-code closeout; Claude plans and reviews, Codex implements** (2026-11-06, Claude's
     planning trace, note 85).
     *The user: "please plan the next slice so that Codex can implement it."*

     - The trace found no replaced intro code left: every production battle file is reached from `main.ts`, and
       the exports production doesn't use are ROM pins and test seams. Composition is already pinned by
       checkpoints 04–08c's tests.
     - What was wrong is the source's own status prose: 89 comment lines in 69 files called live code "Unused" (or
       "until A5e", "No runtime preload yet"). 09 rewrites exactly those lines, proven comment-only by an AST
       reprint checker and a byte-identical bundle, with the full suite still a gate (some tests read raw source).
     - The battle ARCHITECTURE's carries section becomes a closeout census, giving every A5e item its checkpoint
       or its future home (A5f, #94, J2, the Pokémon Tower phase, note 57). The user's full A5e play-test closes A5e.
     - Open for the user, not blocking: note 57 files the screen-model merge "after A5e", so it becomes due when A5e
       closes; its place in the queue is the user's call.

104. **The screen-model merge runs before A5f** (2026-11-06, O-52).
     *The user: "we can do that before A5f".*

     - Note 57 filed it "after A5e": `IntroScreen`, `TransitionScreen` and `BattleScreen` onto one screen model, cleanup
       with no visible change. A5e closed on 2026-11-06, so it is next in the queue. It gets its own plan and spike;
       A5f follows it.
     - **Depth (the user picked "Shared core (Recommended)"):** one shared module (`renderer/screen_model.ts`) owns the
       tile map, the AutoBgMapTransfer thirds, the CopyVideoData queue and the message-box capture; the three classes
       keep their own registers, VRAM, OAM and VBlank order, and the three renderers stay. Two checkpoints (note 86):
       01 the core, unused; 02 the models on it. Claude plans and reviews; Grok implements (the user: "grok will
       implement").
     - **Done 2026-11-06:** both checkpoints accepted (note 86 §10, §13) and the user's play-test passed (§14).

105. **A5f: the ball's sub-animations, then the catch demos as real battles; Claude plans and reviews, Grok
     implements** (2026-11-06, Claude's planning trace, note 87).
     *The user: "pls ultrathink and plan A5f for Grok to implement. Then you can check its work."*

     - Most of note 65's A5f row went live in A5c3e/A5c3f (`ItemUseBall`, its texts and homes, the toss sequence,
       HIDEPIC/SHOWPIC). What is left: the toss/shake/poof/block OAM animations and their two special effects (zero
       frames today), and the two catch demos, which still run the upstream renderer.
     - Five checkpoints (note 87 §3): 01 data (the five further `TossBallAnimation` IDs, `SFX_BALL_TOSS`, `SFX_TINK`);
       02 the special effects, unused; 03 live; 04 the demos through the bridge and `main`; 05 retirement and the full
       A5f play-test. Each is briefed after the previous review.
     - **The ball animations play whatever the BATTLE ANIMATION option says**, because `MoveAnimation` jumps to
       `TossBallAnimation` before reading `wOptions`. That is the cartridge, not a choice.
     - `DoBallTossSpecialEffects`' ghost branch (`wPokeBallAnimData == $10`, the Marowak dodge) throws
       `BattleUnsupportedState` until the Pokémon Tower phase, like #101's Marowak cue. THROWROCK/THROWBAIT wait for F2.
     - `tink` names the Audio 2 copy (`SFX_Tink_2`), which is `SFX_Tink_1` byte for byte; a ROM test pins it.
     - **2026-11-06:** checkpoints 01–02 were Grok's; the user gave 03 to Codex. All three passed review (note 87 §12, §15,
       §18). End of day: the user's catch play-test (§16.8) is next, then 04's plan; the user names each implementer.
     - **Closed 2026-11-07:** 04 and 05 (Codex) passed review (note 87 §22, §26); the user's full A5f play-test passed
       (§27). A5f and A5 are done.

106. **V3: Route 3 comes before Brock's win (O-53 → A)** (2026-11-07, note 88 §5).
     *The user: "let's go with A".*

     - On the cartridge, beating Brock hides Pewter's gym guy and the east exit loads Route 3. Without Route 3 the player
       would walk onto Pewter's walkable border blocks; V2b's tripwire (`pewter_tripwire.test.ts`) fails while any
       `BEAT_BROCK` setter exists without Pewter's named east connection to `Route3`.
     - So V4's Route 3 map and its east connection move into V3 as a checkpoint **before** Brock's win. The tripwire passes
       for the real reason, and every commit stays vanilla. V3: 01 the three maps, 02 the Museum, 03 the Gym without the
       win, 04 Route 3 and the connection, 05 Brock's win and its consequences.
     - V4 keeps Diglett's Cave, the hop-midpoint `RunMapScript` (#43) and anything of Route 3 that 04 doesn't need.

107. **V4 checkpoint split; Grok implements checkpoint-01** (2026-11-09, note89).
     The user asked Codex to plan the next slice and named Grok as implementer. The plan separates extraction
     (checkpoint-01, exact brief and spike), runtime integration and play-test (checkpoint-02), and the general
     hop-midpoint RunMapScript (checkpoint-03). Only checkpoint-01 is briefed now. Route11 outdoors remains F1;
     its entrance's LAST_MAP resolves to Route11, never the extractor's PalletTown fallback. Data extraction
     acceptance does not claim that runtime presentation or V4 is finished. Later checkpoints need their own briefs.

108. **Split V4's hop work into boundary foundation and trainer-interruption aftermath** (2026-11-09, note89 §11).
     The user explicitly requested the next plan for Grok after a clean checkpoint-02 review. The review passed
     (`b986256`); the user's cave play-test remains pending. Checkpoint-03 exposes the zero-walk-counter boundary
     and ordinary map-script dispatch, while retaining the busy-trainer guard and Route3 reachability proof.
     Checkpoint-04 must separately port MoveSprite_'s shared simulated-input effects, independent jump animation,
     adjacent/nonadjacent trainer branches and joy-ignore release. Only then may the trainer tripwire be retired.
     This is a planner's implementation split within V4; the vanilla target and milestone count are unchanged.

109. **Sonnet implements V4 checkpoint-04 and Codex reviews** (2026-11-10, note89 §15).
     The brief covers adjacent and nonadjacent interruption, the live slot-0 write, the next-pass input release, and
     the independent arc and landing. `_Joypad` updates raw input history during simulation, so the checkpoint-03
     held-START expectation changes to the cartridge's fresh-edge rule. Checkpoint-02's play-test remains pending.

110. **V5 is seven sub-slices, V5a → V5g, in note 90's order** (2026-11-11, O-54).
     *The user: "yes to 0-54 as ordered".*

     - **V5a** type-chart closure → **V5b** the battle return → **V5c** the map-object audit → **V5d** overworld
       leftovers (FOREST land tile pairs, the two "!" bubbles) → **V5e** species display names → **V5f** the CGB
       palette-command hold → **V5g** the SFX catch-up (g1 bank-aware data, g2 concurrent SFX and priority, g3 call
       sites). Note 90 §3 lists which backlog item goes where.
     - Each sub-slice is traced, spiked and briefed in its own note, after its predecessor's review. Visible ones
       end with the user's play-test. The milestone count stays 36: V5 is one milestone.
     - Implementer (O-57) was not answered. The standing arrangement holds: Claude plans, spikes and reviews; the
       user names the implementer per checkpoint, so briefs stay implementer-neutral.

111. **#10's PSYCHIC post-processing step is withdrawn; the live engine already matches Psychic defenders**
     (2026-11-11, O-55, note 90 §2.1). *The user: "yes to 0-55".*

     - #10 described upstream's `damage.ts`, which compared type **names** (`PSYCHIC_TYPE` in the chart and on
       moves, `PSYCHIC` on species). A5c3f deleted that engine. The ported `AdjustDamageForMoveType` and
       `AIGetTypeEffectiveness` compare type **bytes**: the chart's names and a species' `PSYCHIC` both become 24
       (`battle_damage_asm.ts` `typeChart`, `battle_party_codec.ts` and `battle_trainer_party.ts` `typeByte`).
     - So Bug → Psychic 2×, Fighting → Psychic ½× and Psychic → Psychic ½× apply, and Ghost → Psychic 0× stays as
       the cartridge's own bug. `type_chart.json` stays the ROM's 82 rows, unmodified. **Never add the asymmetric
       chart:** `defender: 'PSYCHIC'` has no type byte and would make `typeChart()` throw.
     - What is left is V5a: pins through the real wild, trainer and party loaders, and the stale doc lines.
       CONVENTIONS' "one documented exception" to schema fidelity no longer exists.

112. **Three items leave V5** (2026-11-11, O-56, note 90 §4). *The user: "all 3 for 0-56".*

     - **The `DisableLCD` audit of non-battle ports** (one serviced frame, the dark span, the white first frame;
       #96, #97) goes to the warp-timing slice and to each screen's own port. None of those sites is frame-exact
       yet, so there is nothing to attach the frames to.
     - **The party list on tiles** goes to the J2 party-menu audit (#62).
     - **The padded tileset-read trim** is deferred; it stays a backlog line for J2.

113. **Codex implements V5a checkpoint-01; Claude reviews** (2026-11-11, O-57). *The user: "let me have codex implement".*
     The brief is note 91 §4. Later V5 checkpoints: the user names the implementer each time.

114. **V5b is one checkpoint; Codex implements; `LoadMapData` costs 0 frames on the return** (2026-11-11, note 92).
     *The user: "ok. codex will implement".*

     - Scope: `.battleOccurred`'s 10 white frames, `MapEntryAfterBattle`'s blocking `GBFadeInFromWhite`
       (FadePal7/6/5, 8 frames each), the map song inside `LoadMapData`, `EnterMap`'s `UpdateSprites`, and the
       first pass two frames later; a script that owned the battle resumes on that pass.
     - `LoadMapData`'s own frames (LCD off, `SET_PAL_OVERWORLD`'s hold) stay with the warp-timing slice, beside
       #112's `DisableLCD` audit. The screen is white then, so only the count is approximate.
     - Blackout, the evolution screen and the warp fade are unchanged. The user play-tests after Claude's review.

115. **V5c carries the cartridge's toggleable-object model; Codex implements checkpoint-01** (2026-11-11, note 93).
     *The user: "i like that it now carries the toggle model, let's take it that way" and "codex will implement".*

     - V5c ports `ToggleableObjectStates`, `wToggleableObjectFlags` (saved), `InitializeToggleableObjectsFlags`,
       `IsObjectHidden` and Show/HideObject, and moves the port's `hiddenObjects` set and `story_state.ts`'s toggle
       rules onto it. The save format changes in checkpoint-03, with old saves migrated.
     - Then every map's objects come in ROM order with ROM-derived facing and walk range; OAK2, walking Daisy and
       the Route 22 rivals are present and hidden by their toggles. Note 93 §4 has the six checkpoints.

116. **Codex implements V5c checkpoint-02** (2026-11-11, note 93 §9). *The user: "pls plan it now, codex will implement".*
     Data only: each map NPC's 1-based `objectId`; unread until checkpoint-03.

117. **V5c checkpoint-03 splits into 03a (the pure model) and 03b (the switch); Sol implements 03a**
     (2026-11-12, note 93 §12). *The user: "please start the checkpoiunt 3 planning, gpt sol will implement".*

     - **03a** adds `overworld/toggleable_objects.ts`, unused: the constants, the 32 flag bytes, New Game, the map
       list, `IsObjectHidden`, hide/show, the save bytes and the old-save migration. **03b** makes it live in one
       commit, because the save format and the story rules must change together.
     - **Toggles are named by index, not `(map, npcId)`.** Brock's reward hides objects on two other maps, one of
       which has no NPC yet, so the old call shape can't be resolved. `TOGGLE` is a hand-written copy of pret's
       constants (they are not in the ROM), checked by test against pret and the extracted rows.
     - **Old saves:** New Game's flags, then `story_state.ts`'s rules on the saved events, then the saved keys. An
       unknown key or an unextracted map name throws.
     - **Not ported until I1:** the Lab's `ShowObject TOGGLE_ROUTE_22_RIVAL_1`. Who implements 03b is the user's
       call after 03a's review.

118. **Codex implements V5c checkpoint-03b, the switch** (2026-11-12, note 93 §16). *The user: "codex will implement that one too".*

     - The toggle model goes live in one commit: startup load, commands by toggle index, `toggleableObjectFlags` in the
       save (old saves migrated from `hiddenObjects` and the event flags), New Game's initialisation, the story
       flows' flag writes, and `story_state.ts` reduced to `IsObjectHidden` plus the rival's one placement rule.
     - **The five deciding events carry their toggle writes inside `setFlag`** (`hide` / `show` lists), so no frame
       is added. The cutscenes' transient `hideNpc` / `unhideNpc` stay; moving flag writes to the cartridge's exact
       `ShowObject` / `HideObject` points is J2's (note 57).
     - The user's CONTINUE check on their real save follows Claude's review; the save is copied first.

119. **Grok implements V5c checkpoint-05, walking Daisy; Pallet's resting script state is read from an event**
     (2026-11-13, note 93 §22). *The user: "pls plan the next checkpoint, grok will implement".* The rulings are
     Claude's, under CONVENTIONS → *Handling missing requirements*.

     - **`wPalletTownCurScript` = `SCRIPT_PALLETTOWN_DAISY` is `FOLLOWED_OAK_INTO_LAB`.** The Oak scene is one command
       list that ends in that flag, and the north-exit trigger already reads its absence as state 0. No `mapScripts`
       entry is added: #34 saves a script state only where the flags can't reproduce it.
     - **Blue's House's and Pallet's resting scripts run ahead of the `doorExitStep` guard**, as the cartridge's
       `RunMapScript` precedes `PlayerStepOutFromDoor`. The guard stays for every trigger script (note 57).
     - **The swap's two `UpdateSprites` are real.** The script command `hideObject` keeps its collision-only refresh
       until J2.
     - **The preamble and `.next` (the two Poké Ball events) are ported with the routine**, unreachable until Oak's
       gift exists. **`wBluesHouseCurScript` is not modelled**: Yellow dispatches with `xor a` and never reads it.
     - **Old saves:** at load, `GOT_TOWN_MAP` sets `ENTERED_BLUES_HOUSE`, which the cartridge guarantees.

120. **V5c checkpoint-06: a hidden event's `facing` is its routine's own test, not a lookup filter** (2026-11-13, note 93
     §26). *The user, after checkpoint-05's play-test: "it passes the review, next checkpoint?". The rulings are
     Claude's; the implementer is the user's to name.*

     - **`CheckForHiddenEvent` matches coordinates only.** `facing` stays in the data only on rows whose routine tests
       the facing itself (`OpenPokemonCenterPC`, `GymStatues`, `DisplayOakLabEmailText`, `PrintBenchGuyText`). A
       mismatch there ends the interaction, as `hItemAlreadyFound` = 0 does: no bookshelf, sign or sprite. This closes
       note 19 N-2 and #60's deferral. Visible effect today: Blue's House bookcases read from the side.
     - **Data and engine share the checkpoint** (#35's exception): the lookup alone would break Red's house TV.
       The TV keeps its two hidden-event rows, without a facing; making it a sign is J2's.
     - **`PrintBenchGuyText`'s wrong-facing bug is not ported**: it can't be reached, and a test fails if it can.
     - **New Game faces up** on both of the port's paths (`StartNewGame`'s `PLAYER_DIR_UP`).
     - **The three catch-demo text keys leave `game_text.json`.** The pre-A5a baseline hash stays pinned, with the
       three keys put back before hashing.

121. **V5d is one checkpoint with nothing visible; the land tile-pair table is ported as a table; Sol implements**
     (2026-11-13, note 94). *The user: "pls start the V5d trace and plan the next slice. GPT Sol will implement."*
     The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*.

     - **The two "!" bubbles are already done** (A5b5b, 2026-10-11): both run `EmotionBubble`'s 61 frames through
       the script command. V5d only corrects the lines that still said they wait for V5. This amends #110's V5d row.
     - **No FOREST land row can fire today:** tile `$2E` is not in Viridian Forest. The seven rows are ported anyway,
       so the Safari Zone's maps (F2) get them without another engine change.
     - **`TilePairCollisionsLand` is one TypeScript table read symmetrically**, not a byte-level port of
       `CheckForTilePairCollisions`. The routine's pointer slip reads on through the water table and code to
       00:0b84 but never changes the answer; a ROM-gated test runs the routine over the ROM for every tileset and
       tile pair to pin that. No ROM bytes go into the runtime or `data/`.
     - **No play-test for V5d.** It closes on Claude's review. The water table and the boulder check stay F2's.

122. **V5e: `species.name` stays the lookup key; printed species names come from `MonsterNames`; two checkpoints**
     (2026-11-13, note 95). *The user, after V5d closed: "ok pls go ahead :)".* The rulings are Claude's, under
     CONVENTIONS → *Handling missing requirements*; the implementer is the user's to name.

     - **`pokemon.json` does not change.** Its title-cased `name` is the key for lookups, evolutions, saves, cries
       and caches. Cartridge spellings as keys would merge the two Nidoran (note 90 §2.2).
     - **`speciesDisplayName(species)` in `battle/data.ts` is the only way to print a species name.** It reads
       `MonsterNames`, which `loadBattleData` now loads once and the battle's tables share. Only three species
       change on screen: `NIDORAN♀`, `NIDORAN♂`, `MR.MIME`.
     - **Checkpoint-01:** that function, the Pokédex, status page 2 and Oak's gift. The Pokédex stops fetching
       `pokemon.json`. **Checkpoint-02 (not briefed):** the default nickname becomes `MonsterNames`' entry, nicknames
       print as stored (today they are capitalised, typed ones included), #86's two boundary mappings are retired,
       `RenameEvolvedMon` compares exactly, and version-1 saves are migrated. Between the two, a Nidoran's party
       name still reads `NIDORAN-F`.
     - **Version-2 saves need no migration:** they already hold `MonsterNames`' bytes for a default nickname.
       Checkpoint-02's trace re-checks this against the user's save backup.
     - This amends #110's size for V5e (three or four checkpoints estimated; two).

123. **V5e checkpoint-02: a mon's nickname is its record's name, held and printed exactly; #86 is retired; Sol
     implements, Grok reviews** (2026-11-14, note 95 §14–§21). *The user: "please plan the next slice. GPT Sol 6.1
     will implement and Grok will check its work."* The rulings are Claude's, under CONVENTIONS → *Handling missing
     requirements*.

     - **The default nickname is `MonsterNames`' entry** (`_AddPartyMon` / `AskName`). Nicknames print as stored on
       every screen; `pokemon_names.ts` (the upper-casing wrapper) and `liveNickname` are deleted, not kept as
       identity functions. #86's two boundary mappings are gone.
     - **`RenameEvolvedMon` is exact:** a nickname byte-equal to the old species' entry becomes the new species'
       entry; any other stays (`evos_moves.asm:264–290`). The three evolution texts print the nickname as stored.
     - **Version-1 saves:** a nickname exactly equal to the saved species' `pokemon.json` name becomes `MonsterNames`'
       entry. **Version-2 saves need no migration**, re-checked (§15.4); `pkmn-save.txt` is version 1.
     - **Not in this checkpoint:** Oak's gift's missing `AskName` (note 57, J2 or the user's placement).
     - Grok reviews in place of Claude for this checkpoint; the user play-tests after the review.

124. **V5f: the palette-command hold outside battle is a held-frame counter; three checkpoints; Codex implements, Grok
     reviews** (2026-11-14, note 96). *The user, after V5e's play-test passed: "pls plan the next slice. Codex will
     implement and Grok will review as usual."* The rulings are Claude's, under CONVENTIONS → *Handling missing
     requirements*.

     - **`core/vblank_hold.ts`:** the screen running a palette command calls `holdVBlank()`; `main.ts` skips VBlank's
       `Random` on the two held frames; the frame's one VBlank owner skips its BG transfer. Audio still ticks, as
       `UpdateAudioDuringLoadBGMapAttributes` does. The battle keeps `BattleScreen`'s own hold.
     - **Three checkpoints:** 01 the mechanism and the five single-host returns (START's party and trainer tails,
       field medicine's result and return, Bill's PC's STATS return); 02 the bag's `ItemMenuLoop` command, which the
       port lacks entirely (5 frames); 03 the shared party opening, redraw and StatusScreen in every host.
     - **Moved out:** the map connection's and `LoadMapData`'s `SET_PAL_OVERWORLD` (warp-timing slice, with #112,
       #114); the Pikachu box's closing palette (J2). Main's joypad sync is not skipped in 01; 03 decides it.
     - This amends #110's estimate for V5f (2 checkpoints; 3).

125. **V5f checkpoint-02: Grok implements, Nemotron reviews; ItemMenuLoop gains its five-frame command**
     (2026-11-14, note 97). *The user: "please plan the next slice. Grok will implement and Nemotron will review."*
     Codex traced and spiked the checkpoint, captured the patch and restored source. This changes #124's roles
     for checkpoint-02 only; checkpoint-01 remains user-verified, checkpoint-03 is not started.

     - Ordinary field-bag returns restore the logical layer with transfer off, run two held frames plus Delay3,
       then construct DisplayListMenuID. First read is R+21 instead of R+16; shown tiles wait for enabled thirds.
     - Initial entry and medicine's already-restored return jump directly to StartMenu_Item and gain no command.
       Medicine's bag callback therefore bypasses the palette prefix; its existing timing is unchanged.
     - Reuse `core/vblank_hold.ts` and the bag's existing VBlank owner. No new clock, palette renderer, item
       handler, extraction, battle/shared-screen change or generated data. Play time remains wall-clock based.
     - Grok applies the exact three-file spike and runs its gates/mutations; Nemotron independently checks source,
       ASM and gates and adds a mutation; the user's play-test follows. All commits stay local.

126. **V5f checkpoint-03 split into 03a full opening, 03b redraw and 03c StatusScreen; Grok implements,
     Nemotron reviews** (2026-11-14, note 98). The user reports checkpoint-02's play-test passed and asks for
     the next plan. Codex verifies the source/review and continues the standing Grok/Nemotron workflow (#125).
     The split and implementation rulings are Codex's under CONVENTIONS → Scoping/Handling missing requirements.

     - 03a covers full DisplayPartyMenu in START, field medicine, battle PKMN, SHIFT/faint replacement and
       battle medicine. Shared age counts physical frames: held11/12, reveal21, first read24.
     - Field uses the existing global hold and owner; battle uses its own setPalPartyMenu generator via one
       shared frame helper for both entry loops. Battle-owned openings never arm/consume the field hold.
     - Battle medicine already paid its two held frames; adapt its shared age without changing totals,
       result/return timing or its existing snapshots. New physical-boundary tests pin prompt15/transfer18.
     - Nine whole-battle snapshots gain exactly two held frames/timestamps, verified structurally against
       local base 7b88c1b; event/write payloads, audio and final state are identical. No arbitrary snapshot update.
     - GoBack/redraw remains 16 pending 03b; StatusScreen remains27 pending 03c. Main's generic sync stays
       unchanged in 03a: ownsInput already excludes it. No generated data, new clock or item behavior.

127. **V5f checkpoint-03b is the battle party redraw only; Codex implements, Grok reviews** (2026-11-15, note 99).
     *The user: "plan the next slice. Codex will implement and Grok will review."* The rulings are Claude's, under
     CONVENTIONS → *Handling missing requirements*.

     - The port has one redraw path with a frame model and no hold: `PartyMenu.goBackToChoice`, reached by battle
       PKMN, `ChooseNextMon` and SHIFT through `advanceBattlePartyFrame`. It gains `SET_PAL_PARTY_MENU`'s two held
       frames at R+5..6; first read R+16 → R+18. `partyPaletteDue` (renamed from `openingPaletteDue`) covers the
       opening's age 10 and the redraw's age 4. The battle owns the command; the field hold is never armed.
     - Medicine's result redraw already holds (field: checkpoint-01; battle: A5c3e). No change.
     - START → POKéMON's submenu, SWITCH and swap returns are upstream's instant state machine with no frame
       model. They are **not** given two frames: that goes to the J2 party-menu audit (#62, #112), note 57.
     - No snapshot changes: no whole-battle ledger crosses a GoBack. The redundant `hAutoBGTransferEnabled` write
       at R+12 stays, as the cartridge's; removing it is an equivalent mutant.
     - Found, not fixed: the battle chooser prints `PartyMenuNormalText` where faint replacement and SHIFT use
       `PartyMenuBattleText`. Note 57; the user places it.

128. **V5f checkpoint-03c is StatusScreen's palette hold in its three hosts; Codex implements** (2026-11-15,
     note 100). *The user: "pls plan Checkpoint 03c. Codex will implement."* The reviewer is not named yet. 03b's
     play-test was not reported and is not recorded; 03c is planned on 03b's reviewed source. The rulings are
     Claude's, under CONVENTIONS → *Handling missing requirements*.

     - `StatusScreenSession` gains `paletteOwner: 'field' | 'battle'` (default field). Held S+15..16; page 1
       complete after S+19; reveal S+22; first read S+27 → S+29. `StatusScreen2`, Q+3 and the returns do not move.
     - Field (START's party, Bill's PC): the session arms `core/vblank_hold.ts` and, as the one BG-tick owner,
       takes the held frames itself. `main.ts`, `party_menu.ts`, `bills_pc.ts` and the script host do not change.
       Main's joypad sync never needed a skip at any V5f site (closes #124's deferred question).
     - Battle: `advanceBattleStatusFrame` runs the new `BattleScreen.setPalStatusScreen(bar, species)` once
       (`[bar, mon, ROUTE, ROUTE]`, `PalPacket_Empty`'s zeroes being `PAL_ROUTE`); the field hold is never armed.
     - No snapshot changes. With 03c, every row of note 96 §2 that V5f owns is done.

129. **V5f closed; V5g1 is the bank-aware SFX lookup in three checkpoints, data first** (2026-11-15, note 101).
     *The user: "my playtest passess too, pls plan the next slice"; asked which play-tests: "Both passed".*
     03b and 03c are user-verified and V5f is complete. The rulings below are Claude's, under CONVENTIONS →
     *Handling missing requirements*; the user names the implementer and reviewer.

     - An SFX id is an index into the table of the **current music's bank** (`DetermineAudioFunction`). The port
       ignores the bank. Of the sounds extracted, only `save`, `turn_on_pc` and `enter_pc` differ in bank `$1f`
       (ROM probe, note 101 §2.1); on today's maps the audible case is SAVE in Viridian Forest, Diglett's Cave
       and Oak's Lab (37 updates, not 40).
     - Only a body that differs is extracted again, named after pret's label: `save_3`, `turn_on_pc_3`,
       `enter_pc_3`. Identical copies stay one file, pinned by a ROM test. Bank `$20` gets nothing until a
       reachable map plays its music.
     - **01** data only (the three files; nothing plays them); **02** the `(bank, id) → file` table and the
       lookup, with the play-test; **03** the battle's text sound through the same table (may fold into 02).
       Then V5g2 and V5g3, each with its own plan.
     - The setup script's `SFX_NAMES` and `rom/index.ts`'s are both pinned to `SFX_HEADERS` from 01 on.

130. **The battle chooser's prompt is fixed in its own small checkpoint, right after V5g1 checkpoint-01**
     (2026-11-15). *The user: "as a small checkpoint right after V5g1 works for me".* It runs once V5g1
     checkpoint-01 is reviewed and before checkpoint-02 is planned.

     - `ChooseNextMon` and SHIFT set `BATTLE_PARTY_MENU`, so their party list prints `PartyMenuBattleText`
       ("Bring out which #MON?"); PKMN's list keeps `PartyMenuNormalText` (`core.asm:1126, 1427`,
       `party_menu.asm:239–256`). The port prints the normal text for all three (note 99 §3 ruling 7).
     - Text only: the opening, the redraw and the list's own prompt. No timing, data or audio change; the
       program is already extracted. It gets the usual trace, spike, brief, review and play-test.

131. **The battle chooser prints the message `wPartyMenuTypeOrMessageID` names; Codex implements, Grok reviews**
     (2026-11-15, note 102). *The user: "Grok is reviewing, Codex is implementing, and you, Claude Opus, are
     planning."* The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*.

     - `PartyMenu.openBattleChoice(party, { forceChoose, menuType })` and `goBackToChoice(menuType)` take the menu
       type; one private `listMessage` feeds the opening's `PrintText`, the GoBack redraw's and the retained prompt.
       `show()` resets it to normal, so no field list inherits the battle text.
     - `chooseParty` reads `$D07C`, which `ChooseNextMon` and SHIFT wrote as `BATTLE_PARTY_MENU`; any other value is
       the normal text (none can reach it). PKMN now writes `NORMAL_PARTY_MENU` at both cartridge sites
       (`core.asm:2419, 2438`) through a new `A.wPartyMenuTypeOrMessageID` binding: WRAM fidelity, not observable in
       play.
     - No timing change: under `BIT_NO_TEXT_DELAY` the second line costs no frames. No data, audio or snapshot
       change. One case moved, five new, B1–B13. V5g1 checkpoint-02 is planned after the play-test.

132. **The battle prompt is closed; V5g1 checkpoint-02 plays each field SFX from the current bank's table**
     (2026-11-15, note 103). *The user: "itdoes work, pls mark approved and plan the next slice".* Note 102 §11
     records the play-test. The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*; Codex
     implements and Grok reviews, as for the last two checkpoints.

     - `SFX_FILES` (`audio/sound_ids.ts`) is cartridge data: for each of the four banks, every `SFX_IDS` id whose
       body a committed file has (20 in `$02` and `$1f`, 9 in `$08`, 6 in `$20`). A ROM test recomputes it.
       `sfxNameForSound(id, bank)` reads `$02`, `$08`, `$1f` by name and every other bank through `$20`, as
       `DetermineAudioFunction` defaults.
     - A pair with no file plays nothing and warns once; never another bank's body. The three `_3` files are
       preloaded. Audible: SAVE in a bank-`$1f` map plays `save_3` and its wait ends on update 37, not 40.
     - Checkpoint-03 (the battle's text sound, `resolveTextSound`) stays separate; it is traced after this
       play-test. Four cases moved, eight new, C1–C11 (with the ROM).

133. **V5g1 checkpoint-02 is closed; checkpoint-03 puts the battle's text sound on `SFX_FILES`** (2026-11-15,
     note 104). *The user: "ok, that passes my platest check, pls plan the next slice. Codex Sol will imp[lement
     and Grok will review".* Note 103 §11 records the play-test. The rulings are Claude's, under CONVENTIONS →
     *Handling missing requirements*.

     - `TEXT_SOUND_IDS` (`audio/sound_ids.ts`) is `TextCommandSounds` without the cries and the two unused rows,
       pinned to the ASM. The battle's text-sound owner plays the command's id with the current bank's body
       (`sfxNameForSound`); `resolveTextSound`, `textSoundPort` and `BATTLE_TEXT_SOUND_IDS` are retired.
       `SFX_FILES` covers both id sets: one new row, `$08`'s `$98` → `dex_page_added`.
     - No audible change: every battle text sound keeps its id, body and wait; no snapshot moves. The session's
       preload is unchanged. Two cases retired, three moved, three new; D1–D8 with the ROM (D2 may report the
       Route 1 snapshot mismatch as `Error`).
     - Found, not fixed: the field `playSFX` sends a name outside `SFX_IDS` (`caught_mon`, `dex_page_added`)
       straight to its file, ignoring the bank. Both are battle texts today. → note 57, V5g3.

134. **V5g1 is complete; V5g2 is the field's SFX priority, one checkpoint** (2026-11-15, note 105). *The user:
     "ok, perfect, playtest showed me evertything works well, pls plan the next slice for Codex to implement and
     Grok to review".* Note 104 §11 records the play-test. The rulings are Claude's, under CONVENTIONS → *Handling
     missing requirements*.

     - The battle already has `Audio1_PlaySound`'s priority, two SFX at once and the alarm's CHAN5 (A5c3,
       `battle_audio.test.ts`). V5g2 is the field: `audio/sfx_priority.ts`'s `acceptsSfxChannel` is the one rule
       for both; the field walks the header backwards, clears each accepted channel, returns on a refusal, and
       installs without stopping other channels.
     - The field's ids are a record gated by engine activity (`fieldChannelId`), so every way the cartridge
       zeroes an id is reproduced without hooks, and the alarm's shared CHAN5 byte stays the battle's.
       `isSfxPlaying(name)` becomes `CollisionCheckOnLand`'s channel test; `player.ts` does not change.
     - The stats screen's missing cry (asked by the user) stays J2 (#45) unless the user moves it.
     - Three cases moved, eight new; G1–G9 without the ROM. Then V5g3 (call sites), its own plan.

135. **V5g2 is complete; V5g3 is four checkpoints, the door sound first** (2026-11-15, note 106). *The user:
     "playtest passed, pls plan next slice / codex implements / grok checks".* Note 105 §11 records the play-test.
     The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*.

     - The inventory (note 106 §1) leaves four gaps reachable today: **01** the door sound, **02** `SFX_LEDGE`'s
       data, **03** the ledge hop's sound and the Town Map's tinks, **04** the field's text sounds through
       `TEXT_SOUND_IDS`. The field party's `SFX_SWAP` goes to J2 with that menu (#112); the caught-mon jingle (note
       90 row 17) is closed (V5g1 checkpoint-03).
     - **01:** `PlayMapChangeSound` is the tile under the player: GO_INSIDE only on `$0B` (not in FACILITY or
       CEMETERY). 18 of the 83 warps (stairs, gates, the cave's ladders) change to GO_OUTSIDE. `main.ts`'s
       `OUTDOOR_MAPS` guess goes; `GameMap.isIndoor`'s set stays the classification. `mainTest` gains
       `handleOverworldAction`. Two cases moved, six new (one new test file, 267); H1–H5.

136. **V5g3 checkpoint-01 is closed; checkpoint-02 extracts `SFX_LEDGE`, data only** (2026-11-15, note 107). *The
     user: "my playtest checked everything qworked pls plna the next checkpoint".* Note 106 §11 records the
     play-test. The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*; Codex implements and
     Grok reviews, as before.

     - One `SFX_HEADERS` row, `ledge` (`SFX_Ledge_1`, bank `$02`, `$A2`, channel 5, 17 updates). Both setup lists
       already named it. Audio 3's `SFX_Ledge_3` decodes identically, so no copy (#129 ruling 1).
     - Setup writes `ledge.json` and its mirror (211 JSON, 952 generated files); the bundle does not change. Not
       preloaded, no id: checkpoint-03 wires the hop and the Town Map's tinks. No play-test. Two cases moved, six new;
       Q1–Q6 with the ROM.

137. **V5g3 checkpoint-02 is closed on its review; checkpoint-03 plays the ledge hop's sound and the Town Map's
     tinks** (2026-11-15, note 108). *The user: "pls planm check point 3".* Checkpoint-02 had no play-test. The
     rulings are Claude's, under CONVENTIONS → *Handling missing requirements*; Codex implements and Grok reviews.

     - `ledge` (`$A2`) and `tink` (`$8C`) become field ids (23), preloaded, with `SFX_FILES` rows from the probe:
       `tink` in all four banks, `ledge` in `$02` and `$1f`.
     - The hop: `Player.update` plays `SFX_LEDGE` on the pass `walk.armedHop` marks, as `HandleLedges` does inside
       that pass's collision check. The Town Map: `SFX_TINK` on A/B/Up/Down, Up and Down tested before the exit;
       the rest of upstream's Town Map stays for J2.
     - Four cases moved, seven new (one new test file, 268); R1–R9 with the ROM. Then checkpoint-04, the last.

138. **V5g3 checkpoint-03 is closed; checkpoint-04, the last of V5g3, routes the field's text sounds through the
     bank table** (2026-11-15, note 109). *The user: "i platested, everytthing looks good, pls plan checkpoint 5 and
     give me a prompt for codex, we will end today aftyer grok checks checkpoiint 5 since this is this slices' last
     one".* The user's "checkpoint 5" is checkpoint-04: note 106 §1 split V5g3 into four. Note 108 §11 records the
     play-test. The rulings are Claude's, under CONVENTIONS → *Handling missing requirements*.

     - `playSFX` uses `SFX_IDS[name] ?? textSoundId(name)`, so `caught_mon` (`$9A`) and `dex_page_added` (`$98`)
       follow the current bank like every other field sound. Not audible today (battle-only texts); no play-test.
     - Two new cases; S1–S2. On Grok's PASS, **V5g3, V5g and V5 are complete**; Claude closes V5 (milestone 9 of 36)
       and plans the next slice.

139. **V5 is complete; Phase V is done (9 of 36 milestones)** (2026-11-15, note 109 §10). Grok's review of V5g3
     checkpoint-04 passed (`4ef50f3`); the checkpoint had no play-test by design. V5a–V5g are all reviewed, and every
     one that changed what a player sees or hears was user-verified. Docs only. The next slice is the opening and
     title screen (#69, note 57's backlog entry), planned in its own note; Pokémon cries stay J2 (#45) unless the
     user moves them.

140. **The opening and title screen is planned in four parts; checkpoint-01 is the three sounds** (2026-11-16,
     `notes/110-opening-plan.md`). Claude's plan for #69's slice; the choices that are the user's are O-58.
     - **Scope:** everything between power-on and `MainMenu` per the ASM: the copyright screen, the Game Freak
       logo and star, Yellow's intro movie, the title's build, loop, idle reset and exit, `MainMenu`'s B back to
       `DisplayTitleScreen`, and `PlayPikachuSoundClip` as a real PCM player. Out: the "Click to start" splash
       (stays as the audio unlock), the main menu itself (J2), Pokémon cries (#45), the other screens' clip calls.
     - **Roadmap (note 110 §4), provisional:** Part 1 the title (01 sounds, 02 graphics, 03 clip data, 04 the PCM
       player, 05 the build, 06 the loop and exits, 07 clear-save); Part 2 the copyright and the star (08, 09);
       Part 3 the movie (10 data, 11 the animated-object engine, 12–14 the scenes). A roadmap row is not
       authorization; each checkpoint gets its own trace, spike and brief.
     - **Checkpoint-01 rulings (note 110 §8):** `intro_crash`, `intro_whoosh` and `shooting_star` get `SFX_HEADERS`
       rows in bank `$1f` under pret's names, with no `_3` suffix (that suffix marks a copy, #129; these exist only
       in Audio 3). Not preloaded, no `SFX_IDS` or `SFX_FILES` rows until their callers land. The four Nidorino
       intro sounds stay unextracted: Yellow never plays them. 211 → 214 JSON, 952 → 958 generated files.
     - **CPU time stays 0 frames, with two exceptions the cartridge makes visible:** the LCD-off spans (#97) and
       the PCM clips, which run with interrupts off and freeze the picture and the music for their length.

141. **O-58 answered: the opening slice's seven choices** (2026-11-16). *The user's answers to note 110 §6.*
     1. **Order:** "we will go with your order": the title (checkpoints 01–07), then the copyright and the star,
        then the movie.
     2. **"Click to start" stays** as the audio unlock; the opening begins at the click.
     3. **The Up+Select+B clear-save dialogue is in this slice** (checkpoint 07).
     4. **The battle's three Pikachu clips (4, 11, 37) are in this slice,** as the last checkpoint before the
        close-out (a fifteenth checkpoint).
     5. **Pokémon cries get their own slice right after the opening, before the battle-mechanics audit** (#70).
        This moves them out of J2 and amends #45. The order is now: the opening → cries → the battle-mechanics
        audit → A2, A3, A4 → Phase B.
     6. **The clips are one JSON file per clip.** No new binary type in the static export.
     7. **Codex implements opening checkpoint-01; Grok reviews it.**

142. **Opening checkpoint-02 is the title's and the splash's missing tiles, data only** (2026-11-16, note 111).
     Checkpoint-01 passed Grok's review (`1b20e48e`). Claude's rulings for 02 (note 111 §3):
     - Six PNGs under pret's names: `splash/copyright` (19 tiles), `title/nine`, `splash/gamefreak_presents` (13),
       `splash/gamefreak_logo` (6), `splash/falling_star`, and the whole second animation sheet
       `battle/move_anim_1` (79 tiles), whose tiles 3 and 19 are the big star. 527 → 533 PNGs, 958 → 964 files.
     - The sheet's 80th cell stays empty, as `move_anim_0`'s does; pret's PNG pads it white. Tests compare the 79
       real tiles.
     - `gamefreak_presents` is extracted although the English game never places it: the cartridge loads it into
       VRAM with the logo. The copyright screen's 30th tile is the text box's first and needs no file.
     - No runtime change; the title keeps today's row until checkpoint 05. Codex implements, Grok reviews.

143. **Opening checkpoint-03 is Pikachu's four voice clips as data** (2026-11-16, note 112). Checkpoint-02 passed
     Grok's review (`a1343b8a`). Claude's rulings for 03 (note 112 §3):
     - One file per clip under pret's names, `audio/pikachu_cries/pikachu_cry_N.json`:
       `{ id, length, samples }`. `id` is the pointer table's row index (`PikachuCryN` is N − 1); `samples` is the
       played bytes as **lowercase hex**. Hex replaces note 110 §3's suggested number array, which the project's
       indented JSON would spread over about 16,000 lines. The ROM's one trailing byte is not stored.
     - Only the clips this slice plays: 1 and 11 (the title), 4, 11 and 37 (the battle). One exported list,
       `PIKACHU_CLIP_NUMBERS`, read by both `rom/index.ts` and the setup script. 214 → 218 JSON, 964 → 972 files.
     - The files hold only ROM bytes. The sample rate (one sample every 45 machine cycles, about 23,302 Hz, read
       from `PlayPikachuPCM`; note 112 §2.1) belongs to the player and is re-derived in checkpoint 04.
     - pret's WAVs, thresholded as `tools/pcm.c` does, reproduce the ROM's bytes exactly; the tests use them as
       an independent source. Codex implements, Grok reviews.

144. **Opening checkpoint-04 is the PCM player and the frozen-frame hold, reachable only from the console**
     (2026-11-17, note 113). Checkpoint-03 passed Grok's review (`5806d717`). Claude's rulings (note 113 §3):
     - **A clip freezes the game.** `PlayPikachuSoundClip` runs between `di` and `ei`; a clip that spans N VBlank
       boundaries loses N − 1 of them and has the N-th serviced late, at `ei`. The port freezes N − 1 ticks
       (`core/cpu_freeze.ts`, separate from #73's palette hold: a frozen tick runs no program, no Random, no
       joypad and no audio update; only `pageTicks`, the DIV stand-in, counts), and the frame program yields
       once more. Clip 1 freezes 46 frames, 11 freezes 36, 4 freezes 82, 37 freezes 72.
     - **The rate is 45 machine cycles a sample** (≈ 23,301.7 Hz), now pinned by a test that runs
       `home/pikachu_cries.asm` from its source. The synthesizer plays the stream in place of the wave channel.
     - **The clip's side effects:** NR50 = `$77`, the wave channel silent until the music's next wave note, the four
       SFX ids zero (the port's drum and alarm ids included). The music is not stopped.
     - **Play time stays wall-clock** (V5f ruling 2); the cartridge loses the frozen frames. J2's play-time audit.
     - **Open:** the clip's start offset inside its frame (the VBlank handler's cost) is not counted; clip 1's
       margin is 4,968 cycles, clip 4's 3,384. Checkpoints 05 and 15 settle their own (note 113 §2.4).
     - Nothing in the game calls the player; `_playPikachuClip(n)` does. The title wires it in checkpoint 05, the
       battle in 15. Codex implements, Grok reviews; the user listens after the review.
     - **Closed 2026-11-17:** Codex `3af5eb0d`, Grok's PASS `9a59c1ea` (note 113 §10, agreeing with the frozen-frame
       rule), the user heard clips 1 and 11 (§11). The user keeps the frozen-patch workflow for the rest of the slice.

145. **Opening checkpoint-05 is the title's build as a frame program on a new opening screen model** (2026-11-17,
     note 114). Checkpoint-04 closed with the user's listening test (note 113 §11). Claude's rulings (note 114 §3):
     - **`OpeningScreen` and `renderOpeningScreen`**, not the battle's renderer: VRAM with LCDC addressing, both BG
       maps and their CGB attributes, the window, OAM with DMA, BGP/OBP0/OBP1 through the CGB bases, the LCD state.
       The copyright, the star and the movie will use it. `wTileMap` and its thirds stay the shared core (#104).
     - **Copies follow the label spans.** The logo is 115 tiles (`PokemonLogoGraphics`, `$730` bytes; pret trims the
       white tail); the committed PNG pads to 128 with the bytes that follow. The title's blank tile `$7F` is one the
       cartridge never writes here; copying 128 striped the whole background in the spike.
     - **The LCD-off span is `DisableLCD`'s serviced frame plus 4 dark frames** (#97's rounding, note 114 §2.3); a
       dark frame runs no Random, joypad read or audio update and re-bases the audio clock. The palette command
       holds two frames (#73). The first coloured frame is 19; the bounce, the crash at 39, the whoosh and bubble at
       87, clip 1's body at 93.
     - **Clip 1 freezes 46 frames on the boot path:** the VBlank handler before it is at most about 2,830 cycles,
       under note 113 §10.4's 4,319. The B-from-the-main-menu path (title music still playing) is counted in 06.
     - **`DoTitleScreenFunction` moves from 06 into 05**, exactly (`.CheckTimer` reads before it increments). The
       exits stay upstream's for one checkpoint. 06 is now the exits, clip 11, the white-out, B from the main menu
       and the idle reset.
     - `intro_crash` and `intro_whoosh` get `SFX_IDS` and bank-$1f `SFX_FILES` rows and are preloaded; the facade
       gains `setAudioBank`, `stopAllMusic`, `playNewMusic`; the title music is preloaded at the click.
     - No generated file changes. Codex implements, Grok reviews, the user play-tests.
     - **Closed 2026-11-17:** Codex `c8de03ec`, Grok's PASS `96c51ba5` (note 114 §10: 4 dark frames, 115 tiles, 46
       frozen frames and the hiss under the clip all agree with the ASM), the user's play-test passed (§11).

146. **The PCM clips' crackle fix runs right after the opening slice's checkpoints** (2026-11-17). *The user: "let's
     schedule right at the end of these lines of checkpoints".* The audio-fidelity checkpoint from the backlog (a box
     filter on the 1-bit stream, perhaps on the wave and noise channels too; note 113 §11) comes after opening
     checkpoint 15 and before Pokémon cries (#141). Nothing in checkpoints 06–15 waits for it. Order: the opening →
     the crackle fix → cries → the battle-mechanics audit (#70) → A2, A3, A4 → Phase B.

147. **Opening checkpoint-06 is the title's exits, B from the main menu and the idle reset** (2026-11-17, note 115).
     Checkpoint-05 closed with the user's play-test (note 114 §11). Claude's rulings (note 115 §3):
     - **The loop exactly:** `IncrementResetCounter` before each `DelayFrame` (the reset in the step of the loop's
       3,071st frame), then `hJoyHeld` through `input`'s new `joyHeld()`: a button **held**, not pressed. Exactly
       Up+Select+B, or anything with A or START, leaves; the exit's own test masks Up+Select+B on the loop's byte.
     - **The exit:** clip 11 (36 frozen), `GBPalWhiteOutWithDelay3`, `ClearSprites`, `hWY = 0`, `ClearScreen`, both maps,
       `Delay3`, `LoadGBPal` (`FadePal4`; the save's `wMapPalOffset` waits for D1): 55 ticks to `MainMenu`. The title
       returns `'clear_save'` for Up+Select+B; `main.ts` sends it to the main menu until checkpoint 07.
     - **The reset:** `fadeOutAndStopMusic($0C)`, 104 frames, then `jp Init`. `cartridgeInit()` is `Init` as far as the
       port goes (`StopAllSounds`, Random's two HRAM bytes, the transfer's third, then `PrepareTitleScreen`); the click
       and the reset share it, and checkpoints 08–14 grow it.
     - **B from the main menu:** `DisplayTitleScreen` without `PrepareTitleScreen`, on a fresh screen model (nothing the
       title shows reads the main menu's VRAM); the title song plays on until clip 1.
     - **Measured, not estimated:** the VBlank handler before each clip, by running the cartridge's own code in a
       development-time SM83 interpreter (note 115 §2.5; it reproduces note 113's 632-cycle count exactly). Boot path
       2,668 cycles: 46 frozen. B path: 46, but 47 at 6.3 % of the song's positions. Exit: 36, but 37 at 0.03 %. The
       port has no cycle count, so it keeps 46 and 36; the departure is recorded and O-59 asks the user about a cycle
       model before checkpoint 15, whose clip 4 (limit 2,735) the battle's handler will often exceed.
     - **The soft reset** (A+B+SELECT+START) is not modelled anywhere; findings backlog.
     - No generated file changes. Codex implements, Grok reviews, the user play-tests.
     - **Closed 2026-11-17:** Codex `db49b805`, Grok's PASS `c8bdd325` (note 115 §10), the user's play-test passed
       (§11). Codex wrote no report and no documentation; Claude recorded §9 from its logs and made the doc edits.

148. **Opening checkpoint-07 is two: 07a the clear-save dialogue's text as data, 07b the dialogue** (2026-11-17,
     note 116). Checkpoint-06 closed with the user's play-test (note 115 §11). `ClearSaveDataText` and
     `_ClearSaveDataText` were never extracted, and an extractor change does not share a checkpoint with engine wiring
     (CONVENTIONS → *Scoping rules*). 07a: two symbol rows (`07:425F` root, `28:40E9` child), `text_programs.json` and
     its mirror regenerated (1,143 → 1,145 programs), the census fixture lists the two labels, one new case; no runtime
     change. Note 116 §2 traces all of 07 for 07b: the palette is always `SET_PAL_GENERIC` (the intro's
     `SetPal_GameFreakIntro` leaves it), the tile loads take 17 and 5 frames, the question prints one frame a letter on
     the boot path (`PrepareTitleScreen` clears `BIT_FAST_TEXT_DELAY`) and at the options' speed on the B path, B is
     masked, and YES's `ClearAllSRAMBanks` (197,247 cycles, measured) reaches `Init` 12 or 13 frames after the menu
     closes, depending on the song's position. Codex implements 07a, Grok reviews; 07b is briefed after 07a closes.

149. **Opening checkpoint-07b is the clear-save dialogue on Oak's speech's screen model** (2026-11-17, note 117).
     07a closed on its review (Codex `665ec681`, Grok's PASS `039b8947`). Claude's rulings (note 117 §3): the dialogue
     runs on `IntroScreen` with `TextBox.printStandalone` and `MenuInput`, in MEWMON (`SET_PAL_GENERIC`); a new
     `BIT_FAST_TEXT_DELAY` in `text_flags.ts` (cleared by `PrepareTitleScreen`, set by the main menu's `InitOptions`)
     makes the boot path's question print one frame a letter and the B path's at the options' speed; `wJoyIgnore`
     gains PAD_B alone; NO jumps to `Init` 15 frames after A; YES removes the save's key and waits 13 frames (12 at 45 %
     of song positions, recorded beside O-59) before `Init`. The title's interim `'clear_save'` line goes. Codex
     implements, Grok reviews, the user play-tests, YES on a spare port.
     - **2026-11-17:** Codex `ab2a6fbc`; the user's play-test passed (note 117 §11) before Grok's review, which is
       still owed and closes the checkpoint.

150. **Opening checkpoint-08 is two: 08a the boot path (`Init`, `PlayIntro`'s tail), 08b the copyright screen**
     (2026-11-17, note 118). 07b's play-test passed (note 117 §11); its review is still owed. The boot path is real time:
     measured on the cartridge's code with a PPU clock added to note 115's interpreter, `Init`'s `di` span is 10 dark
     ticks, `LoadSGB`'s CGB probe 51 serviced frames, then `PlayIntro`'s tail, `DisableLCD`'s frame and 3 dark ticks:
     the title starts 66 ticks after the click, the idle reset or the clear-save answer. `Boot` (`menus/boot.ts`) owns it;
     `StopAllSounds` moves into `Init`'s 10th frame; `Init`'s first frame keeps the old picture (the CGB ignores
     `rBGP`). The copyright, the star and the movie fill the white later (08b–14). Codex implements 08a, Grok reviews,
     the user play-tests.
     - **2026-11-18:** Codex `09ef6e8f`; Grok's review passed (`af16806e`, note 118 §10); the user's play-test passed
       (note 118 §11). **08a is closed.** 08b, the copyright screen, is next.

151. **Opening checkpoint-08b is the copyright screen: `PlayShootingStar` to its second `ClearScreen`, inside `Boot`**
     (2026-11-18, note 119). 08a closed with the user's play-test (note 118 §11). Measured on the cartridge's code
     (08a's interpreter plus STAT modes and VDMA): `SET_PAL_GAME_FREAK_INTRO` holds 2 frames then `Delay3`;
     `ClearScreen` 3; `LoadTextBoxTilePatterns` 5 and `LoadCopyrightTiles` 4 (`CopyVideoData` with the LCD on);
     `UpdateCGBPal_BGP`'s late VBlank 1; `DelayFrames 180`. The title now starts 264 ticks after `jp Init`. Claude's
     rulings (note 119 §3): `menus/shooting_star.ts` owns `PlayShootingStar` and 09 extends it; one attribute block for
     both maps (the table's `$000d` word); the 30-tile span with pret's overflow into the text box's first tile; the
     tiles land in the VBlank half through `VideoCopyQueue`; `GAMEFREAK` from the CGB table. Accepted until 09: the
     copyright holds one frame longer (the star's `ClearScreen` is 09's) and the title starts on third 1. Codex
     implements, Grok reviews, the user play-tests.

152. **Opening checkpoint-09 is the Game Freak logo and the shooting star: the rest of `PlayShootingStar`, with the
     skip** (2026-11-18, note 120). 08b is implemented and the user checked it on the dev server (note 119 §11); its
     review and 07b's stay owed. Measured on the cartridge's code (`star-frames.mjs`, rJOYP added): `ClearScreen` 3,
     `DisableLCD`'s deferred VBlank, one dark frame, `DelayFrames 64`, the three one-tile copies 3, the big star 40,
     the flashes 30, the small stars 144, `DelayFrames 40`, `Delay3`; the title 593 ticks after `jp Init`; a skip seen
     in tick k puts `PrepareTitleScreen` in k + 8. The oracle is the cartridge's per-frame OAM and palette registers
     (a SHA-256 digest), which the port reproduces in seven runs. Claude's rulings (note 120 §3): `AnimateShootingStar`
     byte for byte on shadow OAM (the +6 count and `cp 80` kept); rLCDC a byte on the screen model; `hJoyLast` Boot's,
     cleared by Init; the OBJ palette transfer whole-frame; the first VBlank's `HideSprites` modelled; the soft reset
     and `PlayIntroScene` stay out. 08b's two departures end. Codex implements, Grok reviews, the user play-tests.
     - **2026-11-18:** Codex `4a316c7a`; Grok's review passed (`043314e5`, note 120 §10); the user's play-test passed
       (note 120 §11). **09 is closed.** Part 3, the movie (10–14), is next.

153. **Opening checkpoint-10 is movie data only; Codex plans and Grok implements** (2026-11-18, user assignment,
     note 121). The planner traced the ASM, spiked extraction, froze a seven-file patch and restored source.
     - One `yellow_intro.json` (data/static): eleven raw spawn triples, eleven byte-script framesets including their
       single terminal byte, twenty OAM sets with tile bases and raw byte coordinates/attributes, eight speed-bar
       triples, the sea-wave bytes, fixed-point sine words and the two palette sequences including sentinels.
     - Three PNGs and three cloud tilemaps under `static/gfx/intro/`. Preserve all 256 tiles of Graphics2; the later
       runtime caller still copies only 255. Both extraction entry points emit the same new JSON.
     - Setup becomes 219 JSON / 536 PNGs / 6 tilemaps, 980 generated files; all 972 old generated bytes stay equal.
       No runtime wiring or preload, no bundle change and no play-test. The object engine is checkpoint-11.
     - Spike gates: ROM 6804; no-ROM 6436 pass / 368 skip, 281 files; D1–D8 detected. These become the live baseline
       only after implementation. Independent review remains unassigned; 07b/08b reviews remain separately owed.

154. **Opening checkpoint-11 is the pure, unused animated-object engine; Codex plans and Grok implements**
     (2026-11-18, user assignment, note 122). Checkpoint-10 closed with Nemotron's PASS (`eef4d92c`, note 121 §9);
     the user reports all checks passed. The separate 07b/08b reviews remain owed.
     - One module models ten byte-backed 16-byte objects, ten semantic scratch/control bytes, Yellow's callbacks
       and fixed-point sine. The owner supplies tables/OAM/scene and resets the OAM cursor. No runtime wiring,
       table loading, renderer or clock; the type-only schema import is erased. Physical pointers/padding have
       no TS counterpart; clear preserves the owner's table binding and OAM.
     - Preserve duration+1, endanim replay, index-counter zero wrap, mask's retained fields/count, scene-7 stale
       attributes, CGB palette mask $04, full-OAM early return and the surfing callback's Y = updated-X + 1.
       The misleading callback-reset ASM helper writes the frameset byte; the port names it setFrameset.
     - Three new source/test/fixture files. The oracle runs native cartridge routines in the existing development
       interpreter: 36 traces, 2,815 operations, 1,280 sine calls; 53 new no-ROM cases. All 980 generated files and
       24 prior snapshots unchanged. Spike gates 6857; no-ROM 6489 / 368, 282 files; unchanged production bundle.
       Source is restored; those counts become live only after implementation. No play-test for 11; independent
       review is separate and unassigned. Checkpoint-12 is the movie loop, skip/exit and scenes 0–5.

155. **Opening checkpoint-12 splits: 12a prerequisites, 12b the visible movie through scene 5** (2026-11-18,
     Codex's scoping ruling, note 123). The user reports checkpoint-11 passed all checks and assigns **Grok to
     implement, Nemotron to review**. Checkpoint-11 is closed by `4236ac00` (note 122 §9); 07b/08b reviews stay owed.
     - Native research found a VBlank in the middle of the first kick-frame OAM update. An atomic object run
       produces a different buffer. Preserve the probe/trace for 12b planning; do not freeze a visibly inaccurate
       approximation. The speed-bar comment also reverses X/Y: E is loaded first and Spawn stores E in X.
     - **12a:** port UpdateMusicCTimes (C as byte, zero=256; music then SFX, no fade/alarm/wall time); delegate the
       existing six-pass helper; export the page-owned counted facade. Add an unused loader for both existing
       movie sheets, literal JSON and awaited yellowintro music preload. No Boot caller, scene, palette or engine
       wiring. Full 256-tile object sheet retained; the later runtime still copies 255.
     - Six source/test paths, three new; 19 new no-ROM tests and one updated ownership census. All 980 generated
       files, 24 snapshots and protected runtime paths unchanged. Spike gates: 6876; no-ROM 6508 / 368, 284 files;
       bundle index-DSqCF7ZE.js, 694404 bytes (35 more bytes for delegation). Source restored until implementation.
     - Nemotron's PASS closes 12a without play-test, then 12b is planned separately with visible play-test. The
       broad row 12 in note 110 is amended accordingly. O-59 retains its existing placement before checkpoint-15.

156. **Opening checkpoint-12b splits into 12b1 resumable object writes and 12b2 visible movie integration**
     (2026-11-18, Codex's scoping ruling, note 124). The user reports 12a passed all checks (Nemotron `c8170b3a`,
     note 123 §9) and assigns **Grok to implement, Nemotron to review**. 07b/08b reviews remain separately owed.
     - The first verified unit solves note 123's missing pause/resume capability. `IntroObjectEngine.runWrites`
       yields offset/committed byte immediately after every real shadow-OAM store; callbacks/frame state stay
       suspended, scene-7 attribute skips yield nothing, and tail clearing yields individual zero stores. The
       existing `run` drains the iterator and preserves final state/full carry. No scheduling or game caller.
     - Native observer: 37 streams, 433080 stores with intermediate semantic state; all 36 original native traces
       unchanged. A 111-store kick prefix matches the independently recorded first movie frame, and resumption
       plus separate DMA snapshots are verified. No runtime 111 special case or prerecorded movie output.
     - Three source/test/fixture paths, two new; 44 new no-ROM tests, no old test edits. Spike gates 6920;
       no-ROM 6552 / 368, 285 files; 980 generated files/24 snapshots unchanged; bundle byte-identical to 12a.
       Source restored until implementation. Nemotron reviews; PASS closes 12b1 without a play-test.
     - 12b2 is then planned for the clocked movie setup/loop, skip/exit and scenes 0–5; its visible play-test
       remains required. Yields have no CPU/frame duration in 12b1. O-59 stays open at its existing placement.

157. **Opening checkpoint-12b2 splits into object CPU timing (12b2a) and visible clock composition (12b2b)**
     (2026-11-18, Codex's scoping ruling, note 125). The user accepts Nemotron's 12b1 PASS `e14c82d1` and asks for
     the next plan for **Grok**. Nemotron independently reviews under the established workflow. 07b/08b stay owed.
     - A post-store iterator cannot discover a future deadline without committing that store. Add an independent
       pure timing lookahead iterator before integrating the movie: cumulative machine cycles to every actual
       store plus total function cost/full carry. Prime it before the byte writer; do not infer uniform byte cost.
     - The model sums native control-flow costs over current state/tables, not ROM/opcodes/prerecorded frames.
       All 37 streams / 433080 stores and 2719 native returns match; old native traces and movie-prefix checks
       remain. Entry excludes incoming CALL; return includes RET. Interrupt/audio/PPU/DMA work stays external.
     - 12b2a is unused and invisible: one new production module, tests/fixture, and the old ownership census
       comment/row. No engine behavior, Boot, scene, caller, asset or snapshot changes. 45 new tests; spike gates
       6965; no-ROM 6597/368, 286 files; bundle byte-identical to 12b1. Source restored for Grok's frozen patch.
     - After review, plan 12b2b's clock composition/setup/loop/skip/exit through scene 5 and require its visible
       play-test. The timing component alone does not establish wall/VBlank phase or complete movie budgets.
       O-59 is neither answered nor moved: the audio/VBlank cost choice remains open at its existing placement.

     - **Closure, 2026-11-18:** Grok implemented `f7bd3f4c`; Nemotron passed review `63e85c8e` (note 125 §9).
       REVIEW-XFLIP detected two assertion failures and was restored. No play-test for this unused component.
       The user ends today's work here. 12b2b remains unplanned; next session starts with its planning, not code.

158. **Opening checkpoint-12b2b is instruction-boundary timing; visible clock composition becomes 12b2c**
     (2026-11-19, Codex's scoping ruling, note 126). The user assigns Codex planning, Grok implementation,
     then Nemotron specification/code review after Grok reports back. 12b2a remains closed (`63e85c8e`).
     - Native research shows STAT services between OAM stores. The old timing iterator gives correct store
       timestamps but not every interrupt-acceptance boundary. A request at work 7195 completes the current
       store at 7196 before interrupt entry (111 stores); a raw deadline threshold would leave only 110.
     - One unused pure helper yields each native instruction's machine-cycle cost and actual OAM-store marker,
       and returns full carry. No ROM/opcode execution, wall/PPU clock, interrupt/audio policy or game caller.
       The old engine/writer/timing module/fixtures remain byte-identical; the ownership census admits the helper.
     - Native fixture: 37 streams / 5946600 instructions / 433080 stores / 2719 returns; 19 request-boundary
       examples. Seven full-Boot entry/input histories reproduce; canonical old research is unchanged.
       Spike gates 7025, no-ROM 6657/368, 287 files; unchanged bundle, generated files and snapshots.
       Source restored for Grok's four-path frozen patch. Live baseline remains 6965 until implementation.
     - Nemotron reviews after Grok implements; no play-test for the unused helper. After PASS plan 12b2c's
       clock/setup/loop/skip/exit/scenes 0–5 and Boot integration, with user play-test. O-59 keeps its home
       before checkpoint-15. Old 07b/08b reviews remain separately owed. No visible-movie completion is claimed.

     - **Closure, 2026-11-19:** Grok `5e820579`; Nemotron PASS `43b56cb6` closes 12b2b. Counts stay
       7025 / 6657+368, 287 files. Note 126 §9 records the returned review, including the evidence limit:
       independent Y-marker mutation detection (56 failures) is reported in STATUS/user handoff, without
       a separately committed raw mutation log. Next is 12b2c planning; no visible movie work started.

159. **Include the audio timing model now, together with movie clock composition; stage 12b2c as c1/c2**
     (2026-11-19, user chooses option 1; Codex scoping, note 127). Grok implements; Nemotron independently
     reviews. The full movie/Boot target remains; native handler costs must not be replaced with a fixed budget.
     - **12b2c1:** pure cost prediction over the current real MusicEngine plus exactly-one paired real update
       and clock charge; a separate clock schedules VBlank/STAT request edges and priority from explicit input.
       No second audio state owner, opcode/ROM execution, prerecorded timing or runtime caller.
     - Movie domain only: three linear music channels, no SFX/drums/pitch slides. Native full-song/idle proof:
       1309 updates and all post-update semantic states, plus 16 direct vibrato boundary cases. Reject unsupported
       profiles/states. Six clock histories reproduce 1748 object calls / 475 distinct slices, using the new real
       music helper. Non-audio handler remainders are explicit test inputs only, never runtime data.
     - Clock requires a copied caller-supplied 144-line mode-0 edge profile; no default 63-cycle assumption is
       installed. Native-probe matching does not independently verify hardware mode-3 lengths or STAT glitches.
       Dispatch, handlers, DMA, EI/HALT details and the page owner remain external until traced for live wiring.
     - Six new source/test/fixture paths, 45 cases; verified spike 7070 / no-ROM 6702+368, 289 files; unchanged
       bundle, generated files, snapshots and old sources. All sixteen faults detected; 247 focused cases pass
       after patch round-trip. Source restored for Grok; live baseline remains reviewed 7025 until implementation.
     - **12b2c2**, planned after c1 review: complete handler budgets/display-edge policy, setup/loop/skip/exit,
       scenes 0–5 and Boot/main wiring, with user play-test. Parent 12b2c is not closed by c1.
     - O-59's direction is answered in favor of timing models. General audio-domain coverage and title/battle
       clip-count corrections remain unfinished, at their existing before-15 home. PCM crackle remains separate;
       the two older 07b/08b reviews remain owed. Do not ask the user to choose the model direction again.

160. **Opening checkpoint-12b2c2 uses a source-driven implementation handoff**
     (2026-11-19, Codex handoff-format ruling after the user asks to finish planning; note 128).
     Grok implements, then Nemotron independently reviews specification and code; the user play-tests.
     - This differs from earlier apply-only helper briefs. No production timing/scene spike or frozen patch
       was completed by the planner. Do not invent exact new game-test/fault totals or a bundle hash, or
       describe accepted helper gates as proof of visible integration. Grok writes the implementation and
       preserves its measured patch/gates/native/mutation evidence for review.
     - Scope stays full handlers/display policy/setup/loop/skip/exit/scenes 0–5/Boot/main, with one scene 6 cutoff
       into the real exit. No extra helper checkpoint. Independent evidence: 320 static one-dot PPU matches;
       four actual-cartridge histories with object calls 392/392/18/162, audio 482/482/84/242.
     - Early-star-skip SFX194 survives setup until PlayMusic clears it. The c1 SFX-free predictor cannot cover
       that setup alone. Require narrow support or a proved existing-owner phase seam. Native CPU LCDC-write/
       startup/STAT/LY alignment and single audio/input/Random/VBlank ownership are implementation acceptance
       requirements, not claims already proved by this design.
     - Accepted c1 and old native fixtures stay intact. General O-59/clip corrections remain before 15;
       07b/08b reviews and the visible play-test remain owed. Planning closes; implementation and parent 12b2c
       stay open. No push, remote or generated-data change is authorized.

161. **User approves splitting opening checkpoint-12b2c2 before implementation**
     (2026-11-19, the user accepts the implementer's proposed split; note129). The implementer reports no
     source changes and passing pre-edit research verification. This amends #160's all-in-one scheduling.
     - **12b2c2-1:** prove CPU LCDC-write/startup/STAT/LY alignment against the pinned reference and add the
       minimal independently tested unused clock/display seam. **12b2c2-2:** source-branch VBlank/foreground
       budgets, including reachable setup audio. **12b2c2-3:** semantic movie0–5/skip/exit and Boot/main ownership.
       **12b2c2-4:** expanded complete trace/mutation matrix and final combined review handoff.
     - Each code unit gets tests/native proof, full gates, STATUS evidence and a local commit. Nemotron reviews
       a code-bearing prerequisite before dependent work; unit4 does not defer the first validation of units1–3.
       Existing roles are not reassigned by this scheduling change. No production patch or new totals claimed.
     - Note128 remains the parent fidelity contract; its old prompt and no-extra-helper scheduling are
       superseded. Preserve its 23 captured artifacts unchanged; use note129 §2/§4 for unit1 only. Later detailed
       briefs consume the reviewed predecessor's actual policy/API/results. Parent12b2c2/12b2c stay open until
       final review and user play-test. O-59 general coverage and separate 07b/08b reviews remain owed.

162. **Opening checkpoint-12b2c2-1 closed; preserve review corrections and end today's work**
     (2026-11-19, returned review and user instruction to reconcile context then stop). Actual implementer:
     Claude Sonnet `d09c218f`; actual independent reviewer: Grok PASS `64afc3ce` (note129 review report),
     superseding the planned reviewer attribution for this completed unit. Codex's handoff was `217eba2a`.
     - Unused dot display clock only, no live caller. Reviewed gates7414/7414; no-ROM7046/368; 290 files;
       unchanged694404-byte bundle. Fresh48/48 assertion kills at exact counts, independent both-IF-bits clear
       failed1; restored hashes. Mutation12's unbounded test loop was bounded and freshly killed, not waived.
     - Scene0 does not write LCDC=$E3. PrepareNextScenePalette does, after hWY=$90; stale hardware WY/window
       and selected-objects reachability remains open. Natural line143 gap is204−extra; STAT-select writes
       can request one dot before VBlank. No universal200-dot separation assumption is accepted.
     - Store trailing4 applies only to measured CPU paths, not arbitrary CGB I/O/tile-select glitches; STAT
       first effect and second callback differ. takeInterrupt is one atomic sample, not HALT/EI/RETI/dispatch
       or vector re-evaluation. Do not use the probe's boundary samples as proof of dispatch duration.
     - Next session: fresh agent plans12b2c2-2 only, from the reviewed API and these limits (budgets, SFX194,
       CPU control, dispatch). No unit2 planning/implementation today. Units3/4, parents12b2c2/12b2c, O-59
       general coverage/clip corrections and07b/08b reviews stay open. No play-test for the unused seam.
       All work/commits remain local; no push or remote. Context closeout is the final action for today.

163. **Unit 2 of opening checkpoint-12b2c2 splits into 2a/2b/2c; 2a is a frozen patch; Sol implements, Grok reviews**
     (2026-11-20, user assigns roles; Claude plans, note 130). Unit 2's three subjects need three kinds of native
     evidence and are several checkpoint-05s in size, so they split at their natural seams, as #161 split the parent.
     - **2a:** unused `menus/intro_cpu.ts` over the reviewed display clock: dispatch 20 dots (24 leaving HALT), the
       vector re-checked 14 dots in, HALT's retry window `(h, h+4]` and 4-dot wake grid, EI/DI/RETI, IF stores three
       dots before the end. Measured by a new pinned-SameBoy probe (98 rows, 615 dispatches); frozen spike 113 tests,
       29/29 mutations killed, bundle unchanged. Timer/Serial/Joypad never request on the opening path (Init's TAC/SC,
       `-d` WRAM0 clear of `wPrinterConnectionOpen`, IE never has bit 4).
     - **2b:** LCDC and VBlank handler cost streams. **2c:** foreground setup/scene helper budgets, DI/EI sites, LY/STAT
       read points, SFX194 setup audio. Each is planned from the previous reviewed result; units 3/4 unchanged.
     - Returns to the user's standing frozen-patch workflow (planner spikes and freezes, implementer applies and
       verifies, reviewer re-checks spec and code), which #160's source-driven handoff had departed from for the
       all-in-one parent. **Roles for 2a:** GPT Sol 6.2 implements; Grok 4.7 reviews against note 130's specification.
       Parents 12b2c2/12b2c stay open; no play-test for unused code; O-59 coverage and 07b/08b reviews remain owed.

164. **Opening checkpoint-12b2c2-2b: the handler cost streams, frozen; same roles as 2a**
     (2026-11-20, Claude plans after 2a's review PASS `2b968cf4`; note 131). Unused
     `menus/intro_handler_timing.ts`: one native instruction per step for `VBlank` (home/vblank.asm and every routine
     it calls) and the zero-pointer `LCDC` handler, from the vector's `jp` through RETI, with routine-entry marks and
     the SCX/SCY/WY/DMA/NR50 store points. Audio1_UpdateMusic is one owner-supplied step costed by the reviewed c1
     predictor; native total-minus-audio is never production time.
     - Witness: the user's cartridge on pinned SameBoy over seven input histories of the movie window — 2279 VBlank
       and 313,250 LCDC services, every routine-entry and store dot reproduced. Branches the cartridge never takes
       there (copy-double, row redraw, tile animation, sprite work, play-time counting, joypad re-enable, fade,
       low-health alarm, printer, non-zero hLCDCPointer) are refused, not guessed.
     - Spike: 22 tests; ROM 7549/7549, no-ROM 7181/368, 292 files; bundle unchanged; 35/35 mutations killed.
       Sol implements and Grok reviews unless the user reassigns. 2c (foreground helpers, DI/EI, LY/STAT reads,
       SFX194 setup) follows a PASS. Parents 12b2c2/12b2c, O-59 coverage and the 07b/08b reviews stay open.

165. **2c splits into 2c1/2c2/2c3; 2c1 is the setup audio cost with the star's sound, frozen; same roles**
     (2026-11-20, Claude plans after 2b's review PASS `48e4904f`; note 132). #163's 2c held four subjects that need
     different native evidence and are several checkpoint-05s together, so it splits at those seams as #161/#163 did:
     **2c1** setup audio (this ruling), **2c2** the shared home/engine helpers the movie calls (DelayFrame, palette
     waits, DisableLCD, CopyVideoData, LoadBGMapAttributes with its DI/LY/STAT waits and manual audio, PlayMusic,
     JoypadLowSensitivity …), **2c3** the movie's own foreground (setup, loop, scenes 0–5, exit). Units 3/4 unchanged.
     - 2c1: unused `audio/intro_setup_audio_timing.ts` gives Audio1_UpdateMusic's callee from PlayIntroScene to
       PlayMusic as pret-labelled segments of instruction cycles, with CHAN5 idle or playing sound 194 at any reachable
       position; `SfxEngine.observeChannel` is its read-only view (note 128 allowed one), so the bundle changes.
     - Witness: the user's cartridge on pinned SameBoy, no input plus an A press at every serviced frame 316–392
       (78 histories × 57 setup updates, 55 at VBlank and 2 in LoadBGMapAttributes); six exact traces (165, 296,
       1357, 1372, 1386, 730 cycles), indices 4–76 of the sound; its first update (1958) is star-only and refused.
       PlayMusic clears the sound mid-note on the cartridge and in the game. c1's predictor does not see SFX (its
       guard reads music CHAN4): unit 3 uses 2c1 until PlayMusic.
     - Spike: 85 tests; ROM 7634/7634, no-ROM 7266/368, 293 files; bundle `index-11CGaehg.js` 694660; 43/43 mutations
       killed. Sol implements and Grok reviews unless the user reassigns. 2c2, then 2c3, follow a PASS. Parents
       12b2c2/12b2c, O-59 coverage and the 07b/08b reviews stay open.

166. **12b2c2-2c1 closed; the day ends; 2c2 is planned next by a fresh session**
     (2026-11-20, Grok's review PASS `5d6919c0` of Sol `0c09aa0f`; the user stops for the day). Frozen bytes, bundle
     `index-11CGaehg.js`, ROM 7634/7634, no-ROM 7266/368 and the 43 mutation counts matched; an independent
     MultiplyAdd-exit fault failed 61. Review correction: length-4 and length-8 note classes were observed at VBlank
     only; idle, waiting, length-15 and end occur at both setup call sites (the callee does not read its caller).
     - Next session: plan **2c2 only** (frozen patch, Sol implements, Grok reviews unless the user reassigns), from the
       reviewed 2a/2b/2c1 APIs and STATUS's 2c2 handoff. 2c3, units 3/4, parents 12b2c2/12b2c, O-59 coverage and the
       07b/08b reviews stay open. No push or remote.

167. **12b2c2-2c2 roles and shared helper spec** (2026-11-21, user assigns). Codex plans, Grok implements, and
     Nemotron reviews the spec against Grok's code. Note 133 defines the unused foreground helper streams and the
     verification gates. The local 85-history observer established the LY/STAT sample point at four trailing dots,
     two 2,052-dot GDMA stalls, and ordinary RET in the observed EI slots. Grok verifies the implementation's
     instruction streams against the native observations. This assignment supersedes #166's roles for 2c2.

168. **Reusable timing and development preview closeout** (2026-11-21 local). Notes 134–137 are reviewed.
     The runner composes timed foreground and interrupt steps. The display owns exact-dot OAM DMA completion
     within its existing scan domain (note 135). Note 136 pins per-service audio predictor ownership.
     The standalone note 137 preview uses original geometric content and anchors Start/Replay with
     `TickClock.reset(now)` (`c018e7ce`). The game's boot has no preview caller. The original 2c3, unit 3,
     and combined unit 4 verdict remain open. Audit preparation is preserved in the main repository, and the
     separate 07b/08b reviews are closed. Claude plans and Codex implements on 2026-11-22 per the user's rotation.

169. **2c3 splits into 2c3a/2c3b; GPT Sol implements; 2c3a frozen with five 2c2 cost fixes** (2026-11-22, user
     answers O-60: "let's split 2c3 that way"; note 138). **2c3a** is the movie's own instruction streams
     (`menus/intro_movie_timing.ts`, unused), replayed against 15 native windows of the cartridge, character for
     character. **2c3b** is the whole timed foreground through the runner against native per-iteration dots. Both are
     unused; unit 3 then wires it. Sol implements. Sol is the OpenAI model the user runs in the Codex terminal app, so
     #168's Codex is the same agent. **Grok reviews 2c3a** (user, 2026-11-22). Sol applied it as `eec4aaf6`.
     - The replays found five wrong costs in reviewed 2c2 (`intro_helper_timing.ts`). `add n` in
       `_UpdateCGBPal_OBP`, `inc hl` ×3 in InitCGBPalettes/TranslatePalPacketToBGMapAttributes, and `and %10` in
       LoadBGMapAttributes' STAT wait are each two machine cycles, not one. 2c2 is unused, so no shipped behavior
       changed. The fixes ride in 2c3a's frozen patch with a regression test and three census mutations. Lesson:
       totals-only tests cannot catch per-instruction cost errors. Element-by-element native replay can.
     - `rBGP`/`rOBP0`/`rOBP1` stores take effect six dots before the instruction ends. That's SameBoy's modeled
       CGB-D/E palette write conflict, not a callback artifact. The STAT double write is equivalent to one store here.
     - Spike: no-ROM 7,452/368, ROM 7,820, 300 files; bundle `index-CkYsZcLD.js` unchanged; 17/17 mutations killed.
       It lands after Sol's note 137 pacing test (expect 7,453/368 and 7,821). Parents 12b2c2/12b2c, unit 3, unit 4
       and O-59 stay open.

170. **The user approved 2c3b1, 2c3b2 and 2c3b3** (2026-11-22, note 139). They cover entry and audio handoff,
     object loop and early skip, then LCD transitions and full replay. The user also approved narrowing 2c3b1
     into **2c3b1a** (12-history dispatch ledger and entry capture, native-checked pointer bytes, `cp $90`) and
     **2c3b1b** (timed VBlank transfer-portion update, audio-owner handoff and composed replay). 2c3b1a is frozen
     in note 139 §4–§6. Claude checks the freeze before application. 2c3b2 and 2c3b3 retain their scope.
     - After Claude checked 2c3b1a (`3d4aaf62`), 2c3b1b-i hit the user's correctness stop. The reviewed `PlayMusic`
       helper's six channel-command pointer stores omit values. The runner refused the first store before the
       music-channel publication. The guard stays in place. Note 139 §7 records the native bytes and source lines.
     - The user approved repairing all five store groups in 2c3b1b-i on 2026-11-22. The freeze includes those repairs,
       the VBlank portion effect, the audio owner and a compact ledger projection. Claude checks `02-spike.diff`
       first. The exact 12-history entry replay belongs to 2c3b1b-ii. See note 139 §7.1–§7.4.
     - 2c3b1b-i applied as `dfdd3e2e`. 2c3b1b-ii is frozen in note 139 §8 after all 12 entry histories matched.
       It uses the CPU read dot, requires the source word at the palette call and pins the first movie forecast
       at 6,627 cycles. Claude checks `03-spike.diff` before application.
     - 2c3b1b-ii applied as `8f7cc147`. Used the user's approved 2c3b2 split and froze **2c3b2a** in note 139 §9.
       It verifies native shadow-OAM bytes and work offsets, preserves the in-call DMA observation, and includes the
       two test cleanups. Claude checks `04-spike.diff` before application. The full early-loop/skip replay is 2c3b2b.
     - 2c3b2a applied as `f707af7d` (Claude-verified). Sol stopped before 2c3b2b at the user's request (#171).
171. **The opening's remaining timing work is parked; the queue moves to the core game** (user, 2026-11-22).
     After about three days on 12b2c2 the user said they would rather have done this slice to a lower bar and kept
     building maps and core systems. Claude recommended parking, and the user agreed. **The live opening is unchanged**
     (`boot.ts` → `OpeningScreen`). Everything 12b2c2 built stays committed, tested and **unused**: units 1–2, 2c3a,
     2c3b1 (Grok PASS) and 2c3b2a (applied `f707af7d`). That includes the per-instruction timing streams, the runner,
     the 12-history native ledger and the entry replay to the first `.loop`. **Parked until the end of the game (Phase J, user):** 2c3b2b, 2c3b3,
     unit 3 (wiring the timed movie into the live game), unit 4, and the opening-specific O-59 items. The finding is
     in `notes/57-findings-backlog.md`. If it is resumed, the user's lowered bar applies: frame-exact against the native
     captures, not cycle-exact. **Next: A2**, then A3, A4 (before B1), B1 and B2 (PLAN.md). Lesson for planning: settle
     a slice's fidelity bar and rough size with the user before deep research. Presentation polish can consume days.
172. **A simple opening now; accuracy goes to maps and gameplay** (user, 2026-11-22). *"let's wire up a simple opening now
     and instead focus on this accuracy being in the maps and the actual gameplay."* The Pikachu movie (all 18 scenes) is
     ported frame by frame into `Boot`'s empty `PlayIntroScene` slot. **The user: don't lose the work already done.** A
     frame driver runs 12b2c2's reviewed `intro_movie_timing.ts` streams semantically, ignoring cycle counts; scenes 6–17
     are added to the same module. The bar is frame-level and visually faithful, with
     scanline-level mid-frame effects and no cycle timing, native observer, mutation census or frozen patch. Sol
     implements, Claude reviews, and the user play-tests. After it lands, the queue goes to the core game. The #146 order
     (crackle → cries → battle audit → A2–A4) is to be confirmed with the user, who wants maps and core systems first.
173. **Queue after the simple opening: cries → battle audit → Mt. Moon and A2; the crackle fix is parked** (user,
     2026-11-22). Supersedes #146's order. *"crackle fix can be parked till the end of the game; cries and battle audit
     is part of the gameplay, … we can do that next, and then mt moon and A2."* The PCM crackle fix moves to J2. Next
     come Pokémon cries (#141), then the battle-mechanics audit (#70), then B1 (Mt. Moon) and A2. PLAN.md requires A4
     (in-game trades) before B1, because Mt. Moon is the first place to get a Clefairy. A3 (field effects) is still open.
     Claude raises both when planning B1.

174. **Cries go first; the plan's four answers; the simple opening waits for the main game** (user, 2026-11-23,
     note 140 §7). *"cries go ahead of it, we will finish the main game first"*; *"1 throu 3 yes"*.
     - **Bar and size (§7.1):** byte-exact data, frame-exact audio and waits; no cycle timing, frozen patch or mutation
       census. Five checkpoints. Roles changed the same day (user): **Grok implements; Nemotron or Luna reviews.**
     - **Starter Pikachu's clips are in (§7.2):** 4, 11 and 37 wired in battle; 17, 28 and 35 extracted with their
       callers. This amends #141(4).
     - **The Pokédex side menu's CRY item is in (§7.3),** in checkpoint-04; PRNT stays out (J2).
     - **Order (§7.4):** cries now, then the core game (#173's battle audit, B1 and A2). The simple opening (#172)
       moves to after the main game. Supersedes #173's "after the simple opening".
     - The two tests that read lost commits (`battle_end_data`, `battle_item_data`) drop their old-commit comparisons
       and keep their current-data and static-mirror checks (user: "yes").

175. **The cry table stays compiled into the bundle** (user, 2026-11-23: *"we will go with your recommendation"*;
     note 140 §8.9–§8.10). `audio/cries.ts` imports `data/cries.json` (190 rows, about 11 KB), as
     `battle_pictures.ts` already imports `trainers.json`. The cry sound bodies still load from `static/` at runtime.
     No ROM is involved, so Invariant 1 holds. Small lookup tables needed synchronously may be bundled this way.

176. **The battle-mechanics audit runs as bounded, independently reviewed checkpoints**
     (user, 2026-11-24). The user asked Codex to plan the audit, Sol to implement,
     and a second agent to review the implementation against the spec; after
     checkpoint-03 the user asked for all context files to be updated. The
     rough 15–25 estimate is **sessions**, not checkpoints. Note 141 contains
     the current eleven-checkpoint plan and routine inventory; broad later
     checkpoints may split. The first three checkpoints are reviewed and
     committed (`17651c7`, `08b014d`, `3a2d4ae`). They found no production
     discrepancy on their checked paths and added integration regressions.
     Checkpoint-04 is stat effect handlers. Battle VBlank `Random` is placed
     after the other mechanics checks to re-record ledgers once. Unreachable
     glitch behavior keeps its J2 parking unless new evidence changes it.
     The user's earlier request not to modify Markdown applied to checkpoints
     01–02; the later explicit context-update request superseded it for this
     handoff. No reference clone or curated sprite data is edited.

177. **After the battle audit, sequence A2 → A3 → A4 → B1** (Codex planning,
     2026-11-24, user requested planner/Terra/Luna workflow). A2 makes the
     already-awarded TM34 usable and adds Oak's Aide; A3's field effects precede
     cave expansion; A4's Route 2 Clefairy trade must be ready when B1 first
     makes Clefairy obtainable (DECISIONS #29, PLAN A4). The old STATUS B1/A2
     shorthand is superseded. Note 142 scopes A2 checkpoint-01 as machine-table
     extraction only. Terra implements, and Luna reviews only after Terra has
     formally finished.

178. **A4 checkpoint-05c uses four reviewed parts** (Sol planning, 2026-11-27;
     note 144). The single movie/return brief proved too broad for one
     implementation pass: Terra inspected it and stopped without edits. Keep
     reviewed 05a (`98669ac`) and 05b (`5d54d9e`) intact. Complete 05c1
     trade-ball special effects, 05c2 movie screen/assets, 05c3 internal
     16-function timeline, and 05c4 field return/forced evolution in order;
     each part has its own Terra medium implementation, distinct Luna review,
     and local commit. Route 2 registration and player gate remain 05d. This
     follows the small-increment rule in `CONVENTIONS.md`; it does not alter
     the cartridge-fidelity target. No 05c production code exists yet.

179. **A4 closes with an audit-only checkpoint-06; later trade NPCs register with their maps** (user-assigned
     roles, 2026-11-29: Claude plans, Codex Sol implements, Grok reviews; note 150). None of the six remaining
     callers' maps is extracted, so checkpoint-06 extracts no map and registers no handler for an absent map. It
     pins all seven callers' ROM handler bytes, all ten rows, the three dialogue sets, the movie for every used
     row, flag persistence and the trade-evolution table assumption. `story/trade_callers.test.ts` is a tripwire:
     when C1 (UndergroundPathRoute5), F1 (Route11Gate2F, Route18Gate2F) or H2 (both Cinnabar Lab rooms) extracts
     its map, the suite fails until that slice adds the one-line `registerTextHandler(…, ctx => tradeDialogue(i,
     ctx.party))` listed in `notes/57-findings-backlog.md`. Recorded source equivalences, not changed:
     `InGameTrade_CheckForTradeEvo`'s unconditional `PlayDefaultMusic` against our evolve-only path (equivalent,
     because RICKY's Machoke is the table's only match and always evolves), RICKY's local `text_end` tail
     (equivalent to `TextScriptEnd`), and the stale `wForceEvolution = 1` (never observed). Grok passed with five
     caught mutations; no production or generated file changed. **A4 is complete (12/36); B1 is next.**

180. **B1's bar, scope and roles** (user, 2026-11-29, before deep research per #171's lesson; note 151).
     (1) **Fidelity:** the same bar as A2–A4. ROM data, ASM-matched logic, frame-exact timing where the systems
     already are, independent review per checkpoint, and a player test for each visible one. (2) **Field item uses
     join B1:** the fossils (`UnusableItem`), HP Up, Ether, Rare Candy and **Moon Stone**. This moves stone
     evolution forward from E2, because Mt. Moon is the first place those items are obtainable and the bag's USE
     currently does nothing. (3) **Roles:** Claude plans each checkpoint and writes the prompts, Codex GPT Sol
     implements, and Grok independently reviews. Note 151 splits B1 into nine checkpoints (01–05, 06a/b, 07a/b),
     roughly 12–18 sessions.
181. **B1 gains checkpoint-08: item prices and key flags from the ROM** (user, 2026-12-01; note 151 §52).
     The user asked for the vitamins and other Mt. Moon items to be permanent in the debug panel, with real item
     definitions. Upstream's hand-typed `ITEM_DEFS` has no row for 13 of them. So the fossils are tossable (the
     cartridge marks them key items) and HP Up and Rare Candy sell for ¥0. The fix extracts `ItemPrices` and
     `KeyItemFlags` (08a, data) and reads them in `items.ts` (08b, engine), rather than typing more rows. It runs
     before 07a3. 07a was also split into 07a1/07a2/07a3 (note 151 §44): the vitamin data wasn't extracted, and the
     field Ethers need a field move menu.
182. **B1 (Mt. Moon) is complete** (user, 2026-12-02; note 151). Every checkpoint (01–08, with 05a–c, 06a/b,
     07a1–a3 and 07b1–b3) was independently reviewed and, where visible, player-verified. The user then played the
     closing walkthrough with their real save, Pewter → Route 3 → Route 4 → Mt. Moon 1F/B1F/B2F → Route 4 east, and
     it all worked. Known gaps carried forward stay in `notes/57-findings-backlog.md` (the stand-in evolution screen,
     E2; the field LearnMove forget box's bottom border; field PP Up; Safari Ball USE, F2). 13 of 36 milestones.
     **Next: plan B2 (Cerulean).**
183. **B2's bar and roles are B1's** (user, 2026-12-02, asked before deep research per #171's lesson; note 182).
     (1) **Fidelity:** the same bar as #180. That means ROM data, ASM-matched logic, frame-exact timing where the
     systems already have it, independent review per checkpoint, and a player test for each visible one. (2) **Roles:**
     Claude plans each checkpoint and writes the prompts, Codex GPT Sol implements, Grok independently reviews, and
     the user relays and play-tests. Note 182 outlines eight checkpoints (Cerulean + centre/Mart, the four small
     buildings, the rival and Rocket thief, the Gym, Route 24, Route 25 + Bill's house map, Bill's event, the
     closing walkthrough), roughly 12–18 sessions. B2 adds no new field item uses.

184. **The attack move animations (#94) run right after B2 closes** (user, 2026-12-03).
     *The user: "after b2 which is cerulean, sounds great".* This settles #94's open placement. The slice is the full pret
     `move_anim` interpreter that #94 describes. Claude's rough size, given before any tracing: 7–9 checkpoints. They
     are extraction; the interpreter core with BATTLE ANIMATION ON; screen effects; mon-sprite effects; the per-move
     sound and timing; two audit passes over the 165 moves and the non-move animations, with a debug viewer; and
     room for play-test fixes. It grows from A5e's sub-animation player. The roles are #183's. Claude writes the plan
     note when B2's closing walkthrough passes.

185. **B2 checkpoint-07 splits into 07a, 07b and 07c** (Claude, 2026-12-04; note 182 §36). Bill's event needs
     several pieces the engine lacks: six Pikachu movement programs; four Pikachu emotions (Confused, Surprised,
     Confused2, Confused3; today they fall back to emotion 1's face); the `switch` SFX; and a field `DisplayPokedex`
     for the Eevee list. The parts:
     - **07a:** the data and emotion logic, with tests only and no player gate;
     - **07b:** the live event (scripts 0–9, the cell separator, the S.S. Ticket and guard swap, Bill 2,
       `Route25ToggleBillsScript`), with a player gate;
     - **07c:** the Eevee list, with a player gate.

     The roles stay #183's.

186. **The attack move animations' bar and roles** (user, 2026-12-05, asked before deep research per #171's
     lesson; note 203). (1) **Bar: frame-exact**, the same as A5e's poof player. Every frame block, OAM, palette,
     scroll and sound write happens on the ASM's frame and in its order, pinned by frame ledgers. There's no cycle
     timing. The one HBlank effect (the wavy screen) gets a frame-level per-line model, measured once with the
     pinned SameBoy probe if that fits in a session. (2) **Roles:** Claude plans each checkpoint and writes the
     prompts, **Luna** (extra high) implements, Grok independently reviews, and the user relays and play-tests.
     Note 203 outlines 9–10 checkpoints (01a data, 01b sounds, 02 core, 03 screen, 04 mon pictures, 05 OAM
     objects, 06 wavy screen, 07–08 audits with a debug viewer). It also records a finding in live code: on CGB,
     Yellow's `LoadSGB` sets `wOnSGB` = 1, so `wAnimPalette` is `$F0`. Our poof, ball and trade OAM use `$E4`.
     Checkpoint-02 fixes it.

187. **B2 (Cerulean) is complete** (user, 2026-12-05; note 182). Every checkpoint (01, 02a/b, 03–06, 07a–c) was
     independently reviewed and, where visible, player-verified. The user then played the closing walkthrough:
     Route 4 east → Cerulean → Route 24 → Route 25 → Bill → back, then Misty, the rival and the Rocket. *The user:
     "all of the walkthrough passed".* PLAN's gate is met: Misty beaten, Nugget Bridge crossed, the S.S. Ticket
     obtained. Known gaps stay in `notes/57-findings-backlog.md`. 14 of 36 milestones. **Next: the attack move
     animations** (#94, #184, #186, note 203).

188. **Move animations checkpoint-04 splits into 04a and 04b** (Claude, 2026-12-06; note 203 §23.0). The enemy HUD
     shake (`$E4`, and the unused `$E3`) needs renderer surface nothing else in the slice uses: separate BG maps 0
     and 1, the window as a screen copy at `hWY` = 56, a BG-only `hSCX` shake, the CGB attribute maps 13 and 11, and
     the back pic as 35 OAM entries.
     - **04a:** the other 24 mon-picture effects, CallWithTurnFlipped, and the three battle tile-ID lists extracted
       into `battle_animations.json`. The gate goes from 155 to 182.
     - **04b:** the HUD shake, with its own brief. `ENEMY_HUD_SHAKE_ANIM` (`$A9`) keeps the stand-in until then.

     The roles stay #186's.

189. **The wavy screen's line-level SCX is parked to J2** (user, 2026-12-07; note 203 §44–§45). Checkpoint-06b ran
     the ROM's `AnimationWavyScreen` in pinned SameBoy.
     - **Confirmed:** the frame model (§39.1): 143 frames, 255 exits (two per frame), the `rWY` schedule, and no
       mid-line writes.
     - **Not reproduced:** the per-line pattern.
       - The VBlank handler's audio work runs past LY 0, so each wavy frame's top lines (0..`vblankReturnLY`, usually
         3 lines and up to about 50) keep `hSCX`.
       - The writes-per-line rhythm drifts with the STAT poll's phase.
       Both are cycle timing, below #186's frame-exact bar, and (1) depends on the song.
     - **The port keeps the §39.1 formula.** The probe and fixture are committed as the J2 starting point, and a test
       pins both the agreement and the known departure. Same pattern as #171.

190. **Move animations checkpoints 07 and 08 merge into one lean checkpoint** (user, 2026-12-07). All 202 IDs are
     already ported and reviewed one by one, so note 203 §4's two audit passes and the debug viewer shrink to one
     quick audit plus the user's closing battles. The user's priority is a playable end-to-end game within about a
     year. Fidelity gaps below perception are parked to J2 (#189), not chased.

191. **The attack move animations are complete** (user, 2026-12-07; note 203). Every ROM animation ID, 202 of 202,
     plays under ON through the ported `MoveAnimation`. Each checkpoint was reviewed, and the user play-tested
     01a–06 plus the closing battles (§52.5).
     - **Checkpoint-07 (#190):** a sweep test of all IDs on both turns, a caller audit, and the OFF path, which
       delays 30 frames and then plays the applying shake or blink.
     - **Parked to J2:** the wavy screen's line-level SCX (#189).
     - **Next:** Phase C, starting with C1 (Vermilion).

192. **C1's bar is B2's; its roles are autonomous subagents** (user, 2026-12-07; note 231). *The user: "let's try
     some autonomous agentic coding today … my goal is to be a little more hands off".* (1) **Bar:** B2's (#183).
     (2) **Roles, a trial:** Claude (Opus) plans each checkpoint and writes the briefs; a **Claude Haiku subagent**
     implements at an effort set by the checkpoint's complexity (user, same day): **max** for complex ones,
     **extra high** for somewhat complex ones, **high** for simple ones; a **Claude Sonnet subagent**
     (medium effort) reviews independently; Claude closes out and commits. The user does the player gates only.
     This replaces Luna (implementer) and Grok (reviewer) for as long as the trial runs. Note 231 outlines seven
     checkpoints: Route 5 and its gate; the Underground Path and Route 6; Vermilion with its centre and Mart; the
     three small houses; the Fan Club; the Bicycle; the closing walkthrough.

193. **C1 checkpoint-05: Luna implements, Grok reviews; the photo PRINT's printer session is J2** (user and Claude,
     2026-12-08; note 231 §19). (1) **Roles (user):** for the Fan Club, Luna (max effort) implements and Grok (medium
     effort) reviews, in place of #192's Haiku and Sonnet subagents. Claude still briefs, closes out and commits.
     The user still does the player gate. (2) **Printer (Claude):** `PrintFanClubPortrait` needs the Game Boy
     Printer's serial state machine. Without a printer, the cartridge's B-cancel always ends at PrintText4 ("Maybe
     we won't PRINT this now."), because `hCanceledPrinting` is the same byte as `hOaksAideResult`. Choosing a mon
     therefore runs `.print`'s restore and PrintText4. The printer screen and `MUSIC_GB_PRINTER` join the Pokédex
     PRNT under J2. The user approved this the same day: "we can have that printer screen and its music for
     the end of game audit."

194. **C1 (Vermilion) is complete** (user, 2026-12-08; note 231). All six checkpoints passed review and the
     user's player gate, then the closing walkthrough (Cerulean → Route 5 → Underground Path → Route 6 → Vermilion,
     every building, the Bike Voucher and the Bicycle) passed. Checkpoints 01–04 used #192's Haiku/Sonnet
     subagents; 05–06 used Luna (max) and Grok (medium) per #193. Checkpoint-06 failed its first review on two
     early sprite reloads; Claude repaired them and the re-review passed. Parked to J2: the Fan Club printer screen
     (#193) and the bike get-on Pikachu timing (note 231 §28). **Next:** the overworld water and flower tile
     animation, then C2.

195. **The overworld tile animation: Luna implements, Grok reviews; one checkpoint** (user and Claude,
     2026-12-08; note 245). (1) **Roles (user):** Luna (max effort) implements, Grok (high effort) reviews; Claude
     briefs, closes out and commits; the user does the player gate. (2) **Scope (Claude):** `UpdateMovingBgTiles`
     as one checkpoint, with extraction (the three flower tiles, the per-tileset animation byte) and engine
     together, as C1's map checkpoints did. Note 245 §1.4 lists Claude's defaults; the main one is that the battle
     transition's frozen capture of the water is parked to J2.

196. **Pallet Town's south edge gets Route 21's strip ahead of H1** (user, 2026-12-08; note 249). Route 21 is
     extracted as data with Pallet's south connection restored, so the strip draws the cartridge's sea. It stays
     unenterable (Surf) and unwired (no warp, scripts or trainers) until H1. Roles: Claude plans; a Haiku
     subagent (max) implements; Grok reviews independently; the user does the player gate.

197. **C2 (the S.S. Anne): Luna implements, Grok reviews; six checkpoints** (user and Claude, 2026-12-09; note 251).
     (1) **Roles (user):** Luna (max effort) implements, Grok (medium effort) reviews; Claude plans, briefs, closes
     out and commits; the user relays and does the player gates. (2) **Bar:** B2's and C1's (#183, #192). (3)
     **Path (Claude):** 01 the Dock, 1F and the Kitchen; 02 1F's cabins and B1F; 03 2F, its cabins, 3F and the Bow;
     04 the rival and the Captain (HM01); 05 the departure (the smoke, the horn, the split scroll) plus the
     backlogged `curMapLoaded2` connection fix; 06 the user's closing walkthrough. 03 and 05 may split in their
     briefs.

198. **Frame-level fidelity is the standing bar; we port, we don't emulate** (user, 2026-12-10). *"this is still just a
     javascript game running in a web browser, we arent trying to emulate the console here, just port it to
     javascript."*
     - Every slice matches what the original shows, frame by frame.
     - A mid-frame effect goes at the scanline the ASM names (an LY wait, a band split). The cycles behind it are not
       counted.
     - Where an effect's position depends only on how long code takes, a frame-level estimate is enough.
     - A review finding smaller than one frame is out of scope. Record it, if at all, as a J2 note.
     - This restates #171's lesson (the opening's 12b2c2 went cycle-level and split for days) and #172's bar as the
       default for the whole project, alongside the MVP priority of #189.
     - Briefs state the bar in their opening paragraph when a slice has mid-frame effects.
199. **C2 (the S.S. Anne) is complete** (user, 2026-12-10; note 251 §34). All five implementation checkpoints
     (01–03, 04, 05a, 05b) passed review; the user played the 01–03 gates on 2026-12-09 and folded the 04/05a/05b
     gate into the closing walkthrough, which passed in one sitting (Vermilion → the Dock → every deck and cabin →
     the rival → the Captain and HM01 → the departure → Vermilion after). 71 runtime-wired maps, 72 extracted.
     One unreproduced observation (the rival turned once before his battle) is logged in §34, not a finding.
     **Next:** C3. At the user's request only its at-a-glance outline was written (`notes/267-c3-outline.md`);
     the next agent plans it in depth and asks the user for its roles.
200. **C3 (Cut + Lt. Surge) keeps C2's roles; five checkpoints and the walkthrough** (user and Claude, 2026-12-11;
     note 268). (1) **Roles (user: "yes, same setup and roles"):** Luna (max effort) implements, Grok (medium effort)
     reviews, with Nemotron standing in when Grok's usage is out; Claude plans, briefs, closes out and commits; the user
     relays and does the player gates. (2) **Bar:** C2's (#197), frame-level (#198). (3) **Path (Claude):** 01 the
     field-move menu; 02 Cut; 03 Dig, Teleport and Flash; 04 Vermilion Gym; 05 the trash cans and Lt. Surge; 06 the
     user's closing walkthrough. 05 may split in its brief.
     - **Dig, Teleport and Flash join C3 (Claude),** beyond PLAN's row. The player can already have all three (TM28, Abra,
       HM05), the new menu lists them, and the Escape Rope (A3) already has the leave and enter animations. Flash's
       cave darkness stays D1. Fly, Surf and Strength stay F2; Softboiled goes to D3 (moved to F2 by #207).
     - **The field submenu's J2 items move up to checkpoint-01:** CANCEL's exit and the frames of the return to the list.
       The swap's own frames stay J2.
201. **C3 (Cut + Lt. Surge) is complete** (user, 2026-12-13; note 268 §35). All five checkpoints passed review, and the
     user's closing walkthrough passed with checkpoint-05's gate folded in. 72 runtime-wired maps, 73 extracted.
     **Next:** D1 (Routes 7–10 and Rock Tunnel). Its plan should confirm the roles with the user.
202. **D1 keeps C3's roles; four checkpoints and the walkthrough** (user and Claude, 2026-12-13; note 287).
     (1) **Roles (user: "so that luna can build and grok review"):** Luna (max effort) implements, Grok (medium effort)
     reviews, with Nemotron standing in when Grok's usage is out; Claude plans, briefs, closes out and commits; the user
     relays and does the player gates. (2) **Bar:** C3's (#200), frame-level (#198). (3) **Path (Claude):** 01 Routes 9
     and 10 and the Rock Tunnel Pokémon Center; 02 Rock Tunnel and Lavender outdoors; 03 the warp's fade to black, for
     every door; 04 the darkness; 05 the user's closing walkthrough. 01 and 02 share one player gate.
     - **Routes 7 and 8 go to D3 (Claude):** PLAN listed them in both. Nothing in D1 or D2 needs them; they lead to
       Saffron's gates and Celadon.
     - **The warp's fade moves up from the parked warp-timing slice (Claude):** the dark tunnel has no fade at all, and
       the port's white one would show. `LoadMapData`'s own frames stay J2.
203. **D1 (Routes 9–10 and Rock Tunnel) is complete** (user, 2026-12-14; note 287 §21). All four checkpoints passed
     review and their player gates, and the user's closing walkthrough passed. 78 runtime-wired maps. Lavender's
     buildings stay shut until D2; Routes 7 and 8 are D3's (#202).
     **Next:** D2 (Pokémon Tower). Its plan should confirm the roles with the user.
204. **D2 keeps D1's roles; four checkpoints and the walkthrough** (user and Claude, 2026-12-14; note 296).
     (1) **Roles (confirmed by the user):** Luna (max effort) implements, Grok (medium effort) reviews, with Nemotron standing
     in when Grok's usage is out; Claude plans, briefs, closes out and commits; the user relays and does the player gates.
     (2) **Bar:** D1's (#202), frame-level (#198). (3) **Path (Claude):** 01 Lavender's five buildings; 02 Tower 1F–2F and
     the rival; 03 Tower 3F–4F and the ghost battles; 04 Tower 5F–6F; 05 the user's closing walkthrough. 01 and 02 share one
     player gate, 03 and 04 the next.
     - **The Name Rater moves up from E2 (Claude):** his house is one of Lavender's buildings, and the naming screen exists.

205. **D2 (Lavender's buildings, Pokémon Tower 1F–6F) is complete** (user, 2026-12-15; note 296 §22). All four checkpoints
     passed review, and the user's closing walkthrough, the one player gate for the whole Tower, passed. 89 runtime-wired
     maps, 90 extracted. Ghosts still appearing after the POKé DOLL on the Marowak is the cartridge's behavior.
     Tower 7F, the Marowak's unveiling, Mr. Fuji and the Poké Flute stay D5's.
     **Next:** D3 (Celadon). Its plan should confirm the roles with the user.
206. **D3's roles and player gate** (user, 2026-12-16; note 305). The same as D2's (#204): Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort) reviews, with Nemotron when Grok's usage is out.
     One browser check by the user, at the end of D3 (checkpoint-07). Celadon's west edge shows Route 16 as scenery; the Game Corner stays D4's; the diploma is J2's (note 305 §1.4–1.5).
207. **Field SOFTBOILED moves from D3 to F2** (user, 2026-12-17, on Claude's recommendation; note 305 §18.9). TM41's giver
     in Celadon can't be reached without SURF and no species learns the move by level, so nobody could use or check it
     before F2. D3 checkpoint-05 is the elevator alone.
208. **D3 (Celadon) is complete** (user, 2026-12-17; note 305 §25–§29). All six checkpoints passed review, and the user's
     closing walkthrough, the one player gate, passed. 114 runtime-wired maps, 116 extracted. The walkthrough found three
     port bugs, all fixed with tests: channel 1's sweep left on after the elevator (§26), a battle-bag SELECT swap kept on
     a copy (§27), and SFX duty patterns read only for cries (§28). The Game Corner stays D4's; field SOFTBOILED F2's.
     **Next:** D4 (the Rocket Hideout). Its plan should confirm the roles with the user.
209. **D4 keeps D3's roles; six checkpoints and the walkthrough** (user and Claude, 2026-12-18; note 318).
     (1) **Roles (user: "same roles"):** Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium
     effort) reviews, with Nemotron when Grok's usage is out; the user relays and does one browser check at the end (07).
     (2) **Bar:** D3's (#206), frame-level (#198). (3) **Path (Claude):** 01 the Game Corner and coins; 02 the Prize Room;
     03 the slot machine (likely 03a/03b); 04 the Rocket guard, the poster and Hideout B1F; 05 spinners, B2F and B3F; 06 B4F,
     the elevator, Jessie & James, Giovanni and the Silph Scope (likely 06a/06b); 07 the user's walkthrough.
     - **The Scope opens a crash until D5 (Claude):** with it in the bag, Tower 6F's Marowak reaches the unported unveiling,
       which throws. No temporary guard; D5 follows D4, and the D4 walkthrough avoids Tower 6F (note 318 §1.3).

210. **D4 (the Rocket Hideout) is complete** (user, 2026-12-20; note 318 §41). All checkpoints, 01 through 06b, passed review.
     The muted browser look covering 05–06b passed (§40), and so did the user's closing walkthrough, the one player gate.
     123 runtime-wired maps, 123 extracted. The walkthrough found two port bugs, both fixed with tests: the Prize Room's
     balding guy and gambler were extracted as scripted with no handler, so they were silent; and Hyper Beam's
     `SFX_Battle_36_Ch6` loop into Ch5's data, which the forward-only audio decoder sent to index 0, ran about 6 s long.
     The Silph Scope's Tower 6F crash (#209) is D5's to close; D5 is next.
211. **D5 keeps D4's roles; three checkpoints and the walkthrough** (Claude, 2026-12-20; note 337).
     (1) **Roles:** as #209: Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort)
     reviews, with Nemotron when Grok's usage is out; the user relays and does the closing walkthrough. (2) **Bar:** #206,
     frame-level (#198). (3) **Path (Claude):** 01 the Marowak unveiled with the Scope on Tower 6F, which closes #209's
     crash; 02 Tower 7F with its wild Pokemon, Jessie & James and Mr. Fuji's rescue; 03 Mr. Fuji's house, the POKé FLUTE
     and its field use; 04 the user's walkthrough. (4) **Out of D5:** the flute's Route 12/16 Snorlax branches are written
     but unreachable until those routes are wired; the rescue still writes the Saffron toggles `$18`/`$19`.
212. **D5 (the Tower endgame) is complete, and with it Phase D** (user, 2026-12-21; note 337 §20). All three checkpoints
     passed review: 01 the Scope unveils Tower 6F's Marowak (closing #209's crash), 02 Tower 7F with Jessie & James and
     Mr. Fuji's rescue, 03 Mr. Fuji's POKé FLUTE, its field use and Pewter's sleeping Pikachu. The user's browser
     walkthrough, the one player gate, passed. 124 runtime-wired maps. Still out (#211 (4)): Route 12/16's Snorlax, now E1's.
213. **E1 keeps D5's roles; four checkpoints and the walkthrough** (Claude, 2026-12-21; note 346).
     (1) **Roles:** as #211: Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort)
     reviews, with Nemotron when Grok's usage is out; the user relays and does the closing walkthrough. (2) **Bar:** #206,
     frame-level (#198). (3) **Scope:** E1 is the Snorlax half only; the Scope (D5) and the battle flute (A5c) are done.
     It wires Routes 12 and 16 and the buildings on them (both gates, Route 12's Super Rod house), not the rest of
     Routes 11–18 (F1). The Fly House and HM02 wait for F2, because FLY would show in the field-move menu before it works;
     the SUPER ROD is given now, as C1 gave the OLD ROD, and fishing stays E2's. (4) **Path (Claude):** 01 Route 16 and
     its Snorlax, with the shared Snorlax pieces (a story reader for `wBattleResult`); 02 Route 16's gate and west half;
     03 Route 12, its gate and its Snorlax; 04 Route 12 south of Snorlax and the Super Rod house; 05 the user's walkthrough.
     (5) **Kept Gen 1 behavior:** running from Snorlax clears it silently (a wild escape writes result 2, as a catch does); after a loss the Snorlax stays hidden with BEAT clear.
214. **E1 (key items + Snorlax) is complete** (user, 2026-12-22; note 346 §21). All four checkpoints passed review:
     01 Route 16 and its Snorlax with the shared event, 02 Route 16's gate (CUT, the bicycle guard, the binoculars
     helper) and west half, 03 Route 12, its gate, TM39 and its Snorlax, 04 the Super Rod house and Route 12's south
     half. The user's browser walkthrough passed, with a Route 5–8 gate on foot as a regression look for 02's
     tileset-wide warp carpet check. 130 runtime-wired maps. Kept Gen 1 behavior added in 04: every battle regrows cut
     trees (`EnterMap` → `LoadTileBlockMap`). Still out: the Fly House and HM02 (F2), fishing and the rods' USE (E2),
     TM PAY DAY's SURF island, Routes 11, 13 and 17 (F1). The splash now reads "Click/Tap to Start" on every device (the user's call).
215. **E2 keeps E1's roles; five checkpoints and the walkthrough** (Claude, 2026-12-22; note 355).
     (1) **Roles:** as #213: Claude plans, briefs, checks and commits; Luna (max effort) implements; Grok (medium effort)
     reviews, with Nemotron when Grok's usage is out; the user relays and does the closing walkthrough. (2) **Bar:** #206,
     frame-level (#198). (3) **Scope:** the three rods' USE (the GOOD ROD proved from a staged bag; its giver is F1's);
     one ported evolution screen (`EvolveMon` + `EvolutionAfterBattle`) for all four callers, replacing upstream's
     `main.ts` stand-in and its hardcoded strings; the Daycare with the starter Pikachu's cases; and field PP UP, which is
     reachable today (hidden in Celadon City and Rocket Hideout B1F); the user kept it in E2 (2026-12-22). Stone and
     trade evolution already work as logic (B1, A4); E2 gives them the real screen. (4) **Path (Claude):** 01 fishing;
     02a the evolution screen after a battle; 02b stones, Rare Candy and trades through it; 03 the Daycare; 04 field
     PP UP; 05 the user's walkthrough. (5) **Out of E2:** the GOOD ROD's gift (F1), SURF (fishing while surfing is only
     the refusal), link-cable trade evolution.

216. **E2 (fishing, evolution, the Daycare, field PP UP) is complete, and with it Phase E** (user, 2026-12-23;
     note 355 §26). All four checkpoints passed review after Claude's close-outs: 01 the three rods' USE, `FishingAnim`
     and the Super Rod tables; 02a and 02b one ported evolution screen (`EvolveMon`, `EvolutionAfterBattle`) for battle,
     stones, Rare Candy and in-game trades, with upstream's `main.ts` stand-in deleted; 03 the Daycare (map `$48`, the
     gentleman, 1 EXP per step, the starter Pikachu's clips and his spawn one step left on return); 04 field PP UP.
     The user's walkthrough passed with one finding, fixed the same session (§25): `ItemUseReloadOverworldData`'s
     `LoadCurrentMapView` now clears the start menu and bag for fishing, the bicycle, the Escape Rope and the POKé
     FLUTE. Also fixed in E2: the field PP prompts (PP UP and, since B1, Ether) stay drawn under the move menu.
     Still out: the GOOD ROD's gift (F1), SURF and fishing while surfing (F2/H), link-cable trade evolution.

217. **F1 keeps E2's roles; five checkpoints and the walkthrough** (Claude, 2026-12-23; note 368).
     (1) **Roles:** as #215. (2) **Bar:** #206, frame-level (#198). (3) **Scope:** nineteen maps (Routes 11, 13–15,
     17–18, the gates of Routes 11, 15 and 18, Fuchsia City with its Mart, Pokécenter, Bill's Grandpa's House, Meeting
     Room, Good Rod House and Gym); both trades (GURIO, SPIKE); Oak's aides with the ITEMFINDER and EXP.ALL, and the
     ITEMFINDER's field USE; the GOOD ROD's gift (#215); Cycling Road's forced bicycle (`CheckForceBikeOrSurf`,
     `BIT_ALWAYS_ON_BIKE`, `ForceBikeDown`, Route 17's speed rule, `CannotGetOffHereText`), which the backlog had
     pointed at F2/G, because PLAN's verify line walks both paths; Koga, the Soul Badge and TM06. (4) **Path
     (Claude):** 01 Route 11 and its gate; 02 Routes 13–15 and Route 15's gate; 03 Fuchsia City and five buildings;
     04 Cycling Road and Route 18 (may split 04a/04b); 05 Koga's Gym; 06 the user's walkthrough. (5) **Out of F1:**
     the Safari Zone Gate and Safari Zone, the Warden's House (HM04), the Route 16 Fly House (HM02), SURF and Route 19.

218. **F1 (Routes to Fuchsia + Koga) is complete** (user, 2026-12-24; note 368 §34). Every checkpoint passed review
     after Claude's close-outs: 01 Route 11 and its gate, Diglett's Cave's east exit, GURIO and the ITEMFINDER; 02
     Routes 13–15 and Route 15's gate, thirty trainers, TM RAGE and EXP.ALL; 03 Fuchsia City with its Mart,
     Pokécenter, Bill's Grandpa's House, Meeting Room and Good Rod House, the five Pokédex signs and the GOOD ROD; 04a
     Cycling Road's forced bicycle and Route 17; 04b Route 18, its gate and SPIKE; 05 Koga's Gym, the Soul Badge and
     TM06. 150 runtime-wired maps. The user's walkthrough passed with five findings, fixed the same day (§29–§33): the
     bike speedup latches `hJoyHeld` and saved positions round to whole squares; the fishing pose is coloured with the
     player's sheets on every map load; the upstairs binoculars call `PrintText`'s own box; ARTICUNO's pop-up is 7×7;
     `DisplayTextIDInit` turns the BG transfer back on. Still out: the Safari Zone Gate and Safari Zone, the Warden's
     House (HM04), the Route 16 Fly House (HM02), SURF and Route 19 (F2/H).

219. **F2 keeps F1's roles; five checkpoints and the walkthrough** (Claude, 2026-12-24; note 381).
     (1) **Roles:** as #217. (2) **Bar:** #206, frame-level (#198). (3) **Scope:** twelve maps (the Safari Zone Gate,
     its four areas and four rest houses, the Secret House, the Warden's House, the Route 16 Fly House; 150 → 162);
     the Safari game with Yellow's low-cost admission, wired to the battle engine's existing Safari battle; the
     GOLD TEETH, HM02, HM03, HM04; field STRENGTH with general boulder pushing, field SURF with water movement and
     the surfing-Pikachu branch, field FLY with the town-visited flags, field SOFTBOILED (#207). (4) **Path
     (Claude):** 01 the Safari game (gate and Center); 02 the rest of the Safari Zone and HM03; 03 the Warden and
     STRENGTH; 04 SURF and SOFTBOILED; 05 FLY and the Fly House; 06 the user's walkthrough. (5) **Out of F2:**
     Route 19 and every map past a water edge (H), Seafoam's boulders and current (H), Victory Road (I).
     (6) **Answered:** town-visited flags for saves made before F2 come from their story state (#220).

220. **Saves made before F2 get their town-visited flags from their own story state** (user, 2026-12-24, on
     Claude's recommendation; note 381 §1.7, call 1). The cartridge sets `wTownVisitedFlag` every time a town loads
     (`MarkTownVisitedAndLoadToggleableObjects`), so a real cartridge at this point has every town the player
     entered. Saves from before F2 carry no flags. When a save without the field loads, the towns its saved state
     proves were visited (events, defeated trainers, toggled objects, the saved map) get their flags, once; towns
     with no proof stay unset. Saves written after F2 always carry the field. Not a gameplay change: it restores
     the state the cartridge would hold. FLY's checkpoint (05) implements it.

221. **F2 (the Safari Zone + HMs) is complete, and with it Phase F** (user, 2026-12-26; note 381 §42). Every
     checkpoint passed review after Claude's close-outs: 01 the Safari game (the gate and the Center); 02 the rest of
     the Safari Zone, its four rest houses, the Secret House and HM03; 03 the Warden, the GOLD TEETH, HM04, field
     STRENGTH and boulder pushing; 04a SURF; 04b field SOFTBOILED; 05 FLY, the Route 16 Fly House with HM02, and the
     town-visited flags with the old saves' migration (#220). 162 runtime-wired maps. The user's walkthrough passed with
     one finding, fixed the same day (§41.2): battle transitions and warp fades keep the surfing sprite. Still out:
     Route 19 and every map past a water edge, Seafoam's boulders and current (H), Victory Road (I).

222. **G1 keeps F2's roles; four checkpoints and the walkthrough** (Claude, 2026-12-26; note 398).
     (1) **Roles:** as #219, with the user's word of 2026-12-26: Luna (max) implements, Terra (medium or high) or Sol
     (medium) for a particularly intricate checkpoint, Grok (medium) reviews. (2) **Bar:** #206, frame-level (#198).
     (3) **Scope:** seventeen maps (Saffron City, its Pokécenter, Mart, Pidgey House and Mr. Psychic's House, Silph Co
     1F–11F and its elevator; 162 → 179); the CARD KEY's twenty doors; the warp pads' own departure and landing,
     including an Escape Rope or DIG used on a pad; TM29 and TM36; 29 trainers; the rival, LAPRAS, Jessie & James,
     Giovanni, the MASTER BALL, and the Rockets leaving Silph Co and Saffron. (4) **Path (Claude):** 01 Saffron City
     and its four buildings; 02 Silph Co 1F–5F with the doors and pads (may split 02a/02b); 03 6F–10F and the elevator;
     04 11F and the aftermath; 05 the user's walkthrough. (5) **Out of G1:** Sabrina's Gym, the Fighting Dojo and
     Copycat's House, whose doors fail safely until G2. (6) **Kept:** 11F's `EVENT_782` stays set after a loss to Jessie
     & James, so Giovanni's trigger and ROCKET 40's sight wait until they are beaten.

223. **G1 (Saffron City + Silph Co) is complete** (user, 2026-12-28; note 398 §29). Every checkpoint passed review
     after Claude's checks: 01 Saffron City and four buildings; 02a Silph Co 1F–5F and the CARD KEY doors; 02b the warp
     pads and the exact white fades; 03 6F–10F with the rival, LAPRAS, the nurse and the elevator; 04 11F with Jessie &
     James, Giovanni and the MASTER BALL, and Team Rocket leaving. 179 runtime-wired maps. Two older faults were fixed
     in 04 (lit frames inside black fades, CONTINUE on a door mat). The user's walkthrough passed with two findings,
     fixed the same day: a save converted twice (§28), and people unseen while a scene's first text is open (§28.2).
     Still out: Sabrina's Gym, the Fighting Dojo and Copycat's House (G2).

224. **G2 keeps G1's roles; two checkpoints and the walkthrough** (Claude, 2026-12-28; note 409).
     (1) **Roles:** as #222, with the user's word of 2026-12-27 (Luna implements, Grok reviews, DeepSeek then Nemotron as
     backups), until the user names others. (2) **Bar:** #206, frame-level (#198). (3) **Scope:** four maps (Copycat's House
     1F and 2F, the Fighting Dojo, Sabrina's Gym; 179 → 183); TM31 for a POKé DOLL; the Karate Master and four Blackbelts,
     and the HITMONLEE or HITMONCHAN gift; the Gym's 30 pads, seven trainers, Sabrina, the MARSHBADGE and TM46. (4) **Path
     (Claude):** 01 Copycat's House and the Dojo (may split 01a/01b); 02 Sabrina's Gym; 03 the user's walkthrough.
     (5) **Kept:** Sabrina's badge text plays only `SFX_Ball_Poof`'s noise channel, because Audio 2 is loaded in battle; a
     full bag refuses TM31 although handing over the doll would free a slot. (6) **Out of G2:** F-1, the port's maps drawn
     4 px too high (`notes/57`); Claude recommends J2, and the placement stays the user's.

225. **G2 (Copycat's House, the Fighting Dojo, Sabrina's Gym) is complete, and with it Phase G** (user, 2026-12-28;
     note 409 §14). Both checkpoints passed Grok's review with no findings, after Claude's checks: 01 Copycat's House with
     TM31 for a POKé DOLL, and the Dojo with its Karate Master, four Blackbelts and the HITMONLEE or HITMONCHAN gift; 02
     Sabrina's Gym with 30 pads, seven trainers, the MARSHBADGE and TM46. 183 runtime-wired maps. The user's walkthrough
     passed with no findings. F-1 (maps drawn 4 px too high) still waits for the user to place it.

226. **H1 keeps G2's roles; three checkpoints and the walkthrough** (Claude, 2026-12-28; note 414).
     (1) **Roles:** as #224 (Luna implements, Grok reviews, DeepSeek then Nemotron as backups), confirmed by the user for H1
     on 2026-12-28. (2) **Bar:** #206, frame-level (#198). (3) **Scope:** eight maps (Routes 19 and 20, the Summer Beach
     House, the Seafoam Islands 1F–B4F; 183 → 191); twenty trainers; boulders that fall through holes, and the player falling
     after them; Route 20's reset; the current on B3F and B4F; ARTICUNO; three hidden items. (4) **Path (Claude):** 01 the
     sea routes and the Beach House; 02 the five floors, the holes and the fall (may split 02a/02b); 03 the current and
     ARTICUNO; 04 the user's walkthrough. Falling through a hole, and a Pokémon that stands on the map, are shared modules,
     because H2, I1 and J1 need them too. (5) **Kept:** leaving the islands puts unsolved boulders back but never clears
     their events, so drops on separate visits add up; ARTICUNO leaves for good after a win, a catch or an escape; it is met
     with the male trainer's jingle. (6) **Out of H1, to J2 (user, 2026-12-28):** the surfing minigame with the Beach House's
     other texts, which normal play can't reach; and F-1, every map drawn 4 px too high, which this places.

227. **H1's 02 and 03 run unattended with subagents** (user, 2026-12-28; notes 414 §9 on, 417 on).
     (1) **02 is split:** 02a the five floors and the boulders, 02b the player's fall; then 03. (2) **Roles for these
     checkpoints only:** Claude plans, briefs, checks and commits each piece locally; Haiku 5.5 (max) implements; Sonnet 5.6
     (medium) reviews; Grok reviews 02 and 03 together at the end, from a prompt the user relays. (3) **Limits:** 03 starts
     only if 02 is fully clean, otherwise its brief is written and the run stops; 03 gets one fix round, and if it still
     fails it stays uncommitted, with notes. #226's roles are otherwise unchanged. (4) **Changed 2026-12-29 (user):** instead of Grok, Sol reviewed all three at once (PARTIAL); then one review per checkpoint, in parallel: Sol 02a, DeepSeek 02b, Grok 03, a second Sol the rest of 03.

228. **H1 (Routes 19–20, the Summer Beach House, the Seafoam Islands) is complete** (user, 2026-12-29; note 414 §30).
     01 the sea routes and the house (Luna, Grok); 02a the five floors and the boulders, 02b the falls, 03 the current and
     ARTICUNO (Haiku and Sonnet, unattended; then Sol, DeepSeek and Grok, one checkpoint each, all PASS). 191 runtime-wired
     maps. The user's walkthrough passed with no findings. Left to J2, in `notes/57`: a battle lost in the current, START or
     A on the empty pass after simulated presses, the surfing minigame, F-1.

229. **H2 (Cinnabar): four checkpoints and the walkthrough** (Claude, 2026-12-29; note 428). The user can overrule any of it.
     (1) **Scope:** twelve maps (191 → 203): Cinnabar Island, its Pokécenter and Mart, the Lab and its three rooms, Pokémon
     Mansion's four floors, Blaine's Gym; and the seams with Routes 20 and 21. (2) **Bar:** #206, frame-level (#198).
     (3) **Path:** 01 the island and the seams; 02 the Lab (three trades, TM35, fossils); 03 the Mansion (may split off the falls
     as 03b); 04 the Gym, the intricate one; 05 the user's walkthrough. (4) **A battle lost on one of the Mansion's holes:** the
     cartridge wakes the player where the hole leads, not at the Pokécenter. Ported in 03, as a visible Gen 1 bug; its leftover,
     one FLY that goes to the last Pokécenter, goes to J2. (5) **MissingNo.: nothing to port.** Yellow reloads the wild data after
     every battle, so the old man's `wGrassRate` write never reaches the coast. (6) **Roles** (the user, 2026-12-29):
     Luna (max) builds and DeepSeek (high) reviews; the user relays the prompts. **Changed 2026-12-29 (user):** Grok reviews 01, because DeepSeek hit OpenCode's free daily limit.

230. **H2's 03 and 04 run unattended with subagents** (user, 2026-12-29, night; note 428 §14 on), like H1's 02a–03 (#227) but
     with other roles for 04. (1) **Split:** 03a the Mansion without the falls, 03b the falls. (2) **Roles:** Claude plans, briefs, checks
     against the ASM and commits locally; Haiku (max) builds 03a and 03b and Sonnet (medium) reviews them; for 04, Sonnet (high)
     builds and Haiku (max) reviews. (3) **Limits:** 04 starts only if 03 is fully clean, and gets one fix round; if it still fails
     it stays uncommitted, with notes. (4) **After it:** one review prompt per checkpoint for the morning, 04's for Sol.
     **Result (2026-12-30):** all three closed and committed, each reviewed PASS, no fix round needed (note 428 §14–§25). The morning prompts are notes 439–441.
     **The morning reviews (2026-12-30):** Grok (medium) 03a, Sol (medium) 03b and 04, in parallel; all PASS, no fault in the game (§26–§29).

231. **H2 (Cinnabar) is complete, and with it Phase H** (user, 2026-12-30; note 428 §30). 01 the island and the seams and
     02 the Lab (Luna, Grok); 03a the Mansion, 03b its falls and 04 Blaine's Gym (Haiku and Sonnet, unattended; then Grok
     and Sol, one checkpoint each, all PASS). 203 runtime-wired maps. The user's walkthrough passed with no findings. Left to
     J2, in `notes/57`: the FLY after a battle lost on a hole, Blaine's gates showing before the text box goes, beaten
     leaders who don't look about, F-1.

232. **I1 (Viridian Gym to Victory Road): five checkpoints and the walkthrough** (Claude, 2026-12-30; note 442). Approved by
     the user the same day. (1) **Scope:** seven maps (203 → 210): Viridian Gym, Route 22 Gate, Route 23,
     Victory Road 1F–3F, and **Indigo Plateau's outdoors**, whose lobby doors stay shut until I2, as Lavender's did in D1; and Route
     22's two rival battles. (2) **Bar:** #206, frame-level (#198). (3) **Path:** 01 the Gym; 02 Route 22's rival, the Lab's
     switch-on and Oak's POKé BALLs; 03 the gate, Route 23 and Indigo Plateau; 04a Victory Road's floors, 04b the hole, the fallen
     boulder and MOLTRES; 05 the user's walkthrough. (4) **No repair for saves made between the Pokédex and Brock's win,** which
     `notes/57` asked for: no such save exists. (5) **A battle lost on 3F's hole** wakes the player on 2F, like the Mansion's (#229).
     (6) **Route 22's music** (`routes1`, wrong since the upstream copy; the ROM has `routes3`) is fixed in 02. (7) **Roles:** the
     user says who builds and who reviews when 01's brief is ready.

233. **I1's 04a and 04b run unattended with subagents** (user, 2026-12-30, night), like H1's (#227) and H2's (#230) nights, in a fresh
     Claude Opus 5.6 session at extra high effort. (1) **Roles:** Claude plans, briefs, checks against the ASM and commits locally; Haiku (max)
     builds both; Sonnet (high, unless the user's opening message says otherwise) reviews both. (2) **Limits:** 04b starts only if 04a is fully clean; one fix round
     each; what still fails stays uncommitted, with notes. (3) **After it:** one review prompt per checkpoint for **Sol**, who reviews
     both in the morning. (4) checkpoint-05, the user's walkthrough, isn't part of the night.

234. **The night of 04a and 04b: what Claude decided, and what it showed** (Claude, 2026-12-31; note 442 §21–§29; the user can
     overrule any of it). (1) **Nothing is built for a battle lost on 3F's hole,** which #232 (5) had planned: it can't happen. The hole's
     tile is a CAVERN warp tile, so no wild Pokémon appears there, and no trainer is checked on it. (2) **The player never presses a
     switch:** `CheckBoulderCoords` reads slot 0's square in `wSpriteStateData2`, which is always 0. Haiku had built it the other way; the
     puzzles of 1F and 2F could be skipped without a boulder. That was 04a's one fix round. (3) **1F's and 2F's doors open while the boulder rolls,** and it
     stands still for 14 ticks while a door in view is drawn; 3F waits for the dust. As in the ASM, no engine change needed. (4) **MOLTRES
     shares map script 2 with 2F's trainers;** the port remembers which battle was started (`takeFoughtStandingPokemon`) instead of comparing
     the class. (5) **`battleReturnProgram`'s `'script'` branch stays** as it is: no battle here ends in it, and a push after a battle starts on the
     second pass, as it should. (6) **For the next briefs:** a tick count across a map load must wait for the load; with one short `await` per tick
     it measures the test (04b's table was wrong by 35 ticks, and Haiku reported it). A trace must record what is playing, not the map's song number.
     A test that says "nothing happens" needs a control in which it does. (7) **The facing after a fall is wrong since H1 and was left alone** (Sonnet's
     F1, note 442 §28.1): the cartridge turns the player the way they walked onto the hole, the port turns them down. It is in committed, walked code
     outside 04b, and 04b's fix round was used, so it waits for the user (O-61). One line repairs it; five Seafoam tests expect the old facing.

235. **The facing after a fall is repaired before the walkthrough** (user, 2026-12-31, "yes, pls fix"; O-61, note 442 §28.2). The blackout after
     a press had the same fault and is in the same slice, as Claude had proposed. What Claude decided: (1) the repair follows `wPlayerMovingDirection`,
     which the port already keeps, not the picture's facing: a battle met while turning on the spot starts before the picture turns. (2) It sits in
     the fall's animation, because the line tried in the night missed the falls into water. (3) CONTINUE and the warp moves are not part of it; they wait for the user (O-62).

236. **The facing after CONTINUE, after FLY, DIG, TELEPORT and ESCAPE ROPE, and after three scripted battles is repaired too** (user, 2026-12-31,
     "yes, pls fix it"; O-62, note 442 §28.3). What Claude decided: (1) the save gets `wPlayerMovingDirection` and `wPlayerLastStopDirection` as two optional
     fields, as the cartridge saves them, with no version change; an older save makes the player face down. (2) PIKACHU starts on the player's own square
     after CONTINUE, as in the ASM; his old place came from the saved facing. (3) NEW GAME's own write of that byte is left for J2 (`notes/57`).

237. **Sol's reviews of 04a and 04b are closed; the turn after a menu is repaired at its root** (Claude, 2026-12-31; note 442 §30.1, §31.1). Sol
     found it after the four warp moves; the ASM clears the flag in every menu's key reader, so the port now does it there and not in the four
     warps. That changes the first two frames after any menu or battle everywhere in the game, in code the user has already walked; no older test
     expected the old way. Nobody else has reviewed it.

238. **I1 (Viridian Gym to Victory Road) is complete** (user, 2026-12-31; note 442 §32). 01 Viridian Gym, 02 Route 22's rival and
     03 Route 22 Gate, Route 23 and Indigo Plateau outdoors (Luna, Grok); 04a Victory Road's floors and 04b the hole and MOLTRES
     (Haiku and Sonnet, unattended; then Sol, one checkpoint each). 210 runtime-wired maps. The user's walkthrough passed with no
     findings. Left to J2, in `notes/57`: the one frame after a battle that ends a scene, the pictures after a refused talk, a battle
     lost on Route 23's grass row 56, F-1.

239. **I2 (the Elite Four, the Champion, the Hall of Fame and the credits): four checkpoints and the walkthrough** (Claude, 2026-12-31;
     note 456). Approved by the user the same day. (1) **Scope:** seven maps (210 → 217), the credits, THE END, the League PC, the save and
     the restart. (2) **Bar:** #206, frame-level (#198). (3) **Path:** 01 the lobby, Lorelei, Bruno and Agatha; 02 Lance and the
     Champion; 03 the Hall of Fame, the records, the save, the restart and CONTINUE; 04 the credits and the League PC; 05 the user's
     walkthrough. (4) **The six choices in note 456 §1.10 stand,** among them: the Hall of Fame before the credits, one reset for the
     lobby and the Hall of Fame, optional save fields. (5) **"Challenge started" is an ordinary event flag,** not a save field: 01's brief
     found that none is needed (§6.1). (6) **Roles:** Luna builds 01 (the user); the reviewer isn't named yet.

## Open — not decided, needs the user

**O-2. Does the randomizer pool include Crystal's animated GIFs?** (2026-09-05) The user said "one of the 6 (or 7?) sprites". The 6 are settled (#23). A 7th would be `pokemonGen2/Gen2/crystal/animated/` — 252 GIFs, dex 0001–0251. It is a real option but a different feature: frame playback, not a static swap, and #6's scope freeze rejected it on the grounds that "Yellow never had that". Not blocking — X1 is dead last. Decide when X1 starts.

**O-1. ~~Route B: build the ROM from pret source at build time.~~** ✅ **RESOLVED 2026-07-29 — superseded by #14, then by #18.** First a real dump made RGBDS unnecessary; then the user decided to eliminate the ROM entirely, making this doubly moot.

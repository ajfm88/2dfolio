# pkmn — Pokemon Yellow in the browser, no ROM in the final product

A local-only, **1:1 replica of vanilla Pokemon Yellow** in browser TypeScript,
built on `gididaf/pokemon-yellow-typescript` (copied into `game/`). Personal
hobby project, never distributed.

**We are porting, not designing.** Nothing about the game changes — no
rebalancing, no improvements, no added content; Gen 1 bugs are reproduced
deliberately. The repos in `refs/` are how we get it right.

**Sprites: vanilla Yellow, extracted from the ROM.** That is the baseline and it
already works — `/gfx/sprites/front/<dex>.png`, committed PNGs extracted from the
ROM. Build the whole game on those.

Game data is extracted from the user's own cartridge dump during development,
then committed to the repo so the final product needs no ROM at all.

**Scale:** ~1–2 years, on the order of **700–800 sessions**. The 36 milestones in
`context/PLAN.md` are not sittings — split them freely, log every session.
Nobody is expecting a Yellow port in two weeks.

> A per-encounter sprite randomizer (`pkmn-sprites/`) is the one deviation from
> vanilla we eventually want — but it is **Phase X1, dead last**, after the game
> is beatable and audited. Realistically year two. Don't design around it, don't
> start it, don't let it shape engine work. DECISIONS #21–#23 have the detail for
> when that day comes.

**This file is the entry point.** Everything else lives in `context/` — seven
flat files, no nesting.

## ⚠ The one rule: `context/STATUS.md`

That file is **the live handoff log** — current phase, the ordered queue of work
slices, open questions, and the session log. This project is built a little at a
time by whichever agent is available (Claude, Grok, GPT), so:

- **Read it first, every session.** It tells you what actually happened last time.
  Its top sections (phase, *In progress*, *Next up*, *Open questions*) and the newest few
  session-log entries are enough; it stays short by moving old entries to `HISTORY.md` (DECISIONS #61).
- **Claim one slice** from its _Next up_ table. One slice per session — don't batch.
- **Update it, then commit locally, before you stop.** An unlogged session is a
  lost session: the next agent restarts from zero and the user pays twice for the
  same work. Every finished slice ends in a local commit (never pushed) —
  `CONVENTIONS.md` → *The session contract*, step 6.

## The context system — `context/`

Read in this order. Skim what your slice needs; don't re-explore what
`ARCHITECTURE.md` already answers — that research is already paid for.

| File | Role | When |
|---|---|---|
| **`STATUS.md`** | ⚠ live handoff log: phase, queue, open questions, session log | **always, first** |
| `PROJECT.md` | what we're building and why; goals, non-goals, success criteria | new to the project |
| `ARCHITECTURE.md` | data pipeline, the data contract, invariants, verified format findings, Game Boy rendering + asset rules; the **engine reference** (module map, state machine, data conventions, extraction system) | before touching data, assets, rendering or engine code |
| `PLAN.md` | the phased roadmap — 36 milestones (R1, V1–V5, A1–A6, B1–X2; R1 ran as slices R1a–c, V1 as V1a–e) | when picking or sizing work |
| `CONVENTIONS.md` | session contract (incl. the per-slice local commit), code standards, naming traps, verification workflow, the test suite | before writing code |
| `DECISIONS.md` | settled choices and rationale, numbered, plus open questions that need the user | before proposing a change to a settled choice |
| `HISTORY.md` | archived session entries, archived STATUS sections, and the table of lost prior work | rarely — background only |

`context/_reference-article.md` is a third-party article (JavaScript Mastery's
context-engineering playbook) that the original template came from — human
background reading. **Agents: skip it.**

For engine internals, read **_Engine reference_** at the bottom of this file before
touching engine code. It holds the house rule and a table of where each topic lives:
`context/ARCHITECTURE.md` and the per-subsystem
`game/src/{audio,battle,menus,overworld,pikachu,renderer,story,text}/ARCHITECTURE.md`.

## Workspace layout

This root is the git repo. `refs/` holds read-only clones of the spec repos and
is **gitignored** — it is never committed, never edited, never pushed to.

```
pkmn/                    ← the git repo
  README.md              what this is + credits to our sources
  CLAUDE.md              you are here — the entry point
  context/               the 7 context files (see above)
  notes/                 our spec notes, numbered oldest first: NN-<slice>-<kind>.md
  game/                  our copy of gididaf/pokemon-yellow-typescript — the thing we change
    pokeyellow.gbc       the ROM — GITIGNORED (*.gbc), development-time extraction only
  pkmn-sprites/          GITIGNORED — user-curated randomizer art (ours)
  refs/                  GITIGNORED clones of the reference repos
    pokeyellow/  gen1recomp/  oldamber/  engine/  dmg/
  pull-refs.sh           refresh every clone in refs/ on its correct branch
  .gitignore
```

`game/` is a **copy, not a remote.** We cannot push back upstream, so the files
were copied into this repo and we own them from here.

## Reference repos — `refs/` (read-only, gitignored)

Consult these; never edit them, never commit them. Each is pinned to a specific
branch — **do not use `origin/master` blindly**, most of these don't develop there.

| Dir | Repo | Branch | Consult it for |
| --- | --- | --- | --- |
| `refs/pokeyellow/` | [pret/pokeyellow](https://github.com/pret/pokeyellow) | `master` | The cartridge itself — the disassembly. Ground truth for maps, text, data layout, engine behavior |
| `refs/gen1recomp/` | [bryanthaboi/gen1recomp](https://github.com/bryanthaboi/gen1recomp) | **`dev`** | Lua full-game recomp + `gen1_faithful` — a working end-to-end implementation to compare against |
| `refs/oldamber/` | [spiritsnails/oldamber](https://github.com/spiritsnails/oldamber) | `main` | C implementation of full Red/Blue — reach for it when implementing past Viridian |
| `refs/engine/` | [pkmn/engine](https://github.com/pkmn/engine) | `main` | **Battle oracle.** Best Gen 1 battle sim for cartridge + Showdown fidelity. Don't reinvent 1/256 crits or the wrap/counter/psywave mess from memory |
| `refs/dmg/` | [pkmn/dmg](https://github.com/pkmn/dmg) | `main` | One-move damage math — settle a single calculation |

Refresh them all with `./pull-refs.sh` (fetch + checkout + ff-only pull, and it
clones anything missing). First-time setup is in `README.md`.

## Hard rules

1. **The game must run with no ROM. Ever.** This is a full TypeScript
   implementation of Pokemon Yellow — **not an emulator**, and not a wrapper that
   loads a ROM. `pokeyellow.gbc` exists for one purpose: development-time
   reference and asset/data extraction. It is never read at runtime, never
   shipped, never required to play. Everything the game needs is committed static
   JSON + PNG. Upstream shipped a ROM upload gate in `main.ts` `init()`; it was
   removed in R1b (2026-09-22) and must never come back — no ROM-loading, upload, or
   emulation path, ever. DECISIONS #2, #14, #18.
2. **Never write into `refs/**`** — read-only clones. Never edit, never commit,
   never push. If a ref needs updating, run `./pull-refs.sh`.
3. Never modify `pkmn-sprites/` — it is the user's curated source data.
4. Generated JSON must match the existing extractor schemas exactly.
   `src/rom/extractors/*.ts` is the authoritative contract; consumers in
   `src/battle/data.ts` and the tests prove it.
5. **ASM fidelity.** Read the relevant `refs/pokeyellow/` ASM *before* writing
   engine code, and match it exactly — see *Engine reference → Fidelity rules*.
6. Leave `src/rom/` in place — it is the extraction system and schema authority.
7. Gen 1 bugs are features. Do not fix them.
8. Update `context/STATUS.md` before ending a session. Not optional.
9. **This repo is local-only. Never push it anywhere.** No `git remote add`, no
   `git push`, no GitHub/GitLab repo, no `gh repo create`, no uploading the code
   to any service. Commits stay on this machine. DECISIONS #24.

## Commands

Refresh the reference clones from the root: `./pull-refs.sh`

Everything else runs inside `game/`:

- `npm install` — first time only
- `npm run typecheck` — strict tsc (`noUnusedLocals`, `noUnusedParameters`) over
  `src/` and `scripts/`, must stay clean
- `npm run setup pokeyellow.gbc` — extract from the ROM (development): JSON →
  `data/`, then rebuild `static/` (563 PNGs + 9 tilemaps + a JSON mirror). ~1.5 s
- `npm test` — vitest (needs `data/`; the suite exits if it is missing). Without
  `ROM_PATH` the ROM-gated tests skip (count in the baseline below)
- `npm run test:watch` — vitest in watch mode
- `ROM_PATH=pokeyellow.gbc npm test` — full suite incl. extraction + static-export
  tests. **Last full green baseline 2027-01-01 (I2 02 closed): 12,081/12,081.** No-ROM 11,284 pass / 797 skip, 559 files; run with `--maxWorkers=8`, or as four shards at once with `--maxWorkers=3`.
- `npx vite --host 127.0.0.1 --port 5173 --strictPort` — dev server serving `static/`
  (no ROM involved). Plain `npx vite` binds IPv6 `::1` on this machine, so
  `127.0.0.1` won't connect; saves live on `http://127.0.0.1:5173/` (origin-scoped). Missing files are real 404s
  (`appType: 'mpa'`)
- `npm run build` — typecheck + production bundle in `dist/` (includes `static/`)

Lost with the old copy (rebuild only if needed): `scripts/_extract_maps_only.ts`,
`scripts/smoke_p5_3.mjs`.

## Where things stand

Milestones **R1, V1, A6, A1, A2, A3, A4, V2, A5, V3, V4, V5, B1, B2, C1, C2, C3, D1, D2, D3, D4, D5, E1, E2, F1, F2, G1, G2, H1, H2 and I1 are done** (31 of 36); **Phase V is complete** (DECISIONS
#139). The game runs with no ROM, from committed `data/` + `static/` (530 JSON, 563 PNGs,
nine tilemaps): 46 runtime-wired maps from Pallet Town through Pewter, Routes 3–4 and 24–25, Bill's house, the Mt. Moon Pokécenter, all three Mt. Moon floors, Diglett's Cave and Cerulean City with its Pokécenter, Mart, Trashed House, Badge House, Bike Shop, Melanie's house and Gym, Brock and
Misty with the first two badges, Nugget Bridge and Damian's Charmander, a battle engine ported from the ASM, and the overworld at the Game Boy's 59.7275 Hz on the ASM's
2-frame pass (DECISIONS #33, #36). Phase V has rebuilt the 30 maps the lost July–August copy had reached
(DECISIONS #26), and V5 restored the rest of its fixes. Notes 134–137 and the 07b/08b reviews are closed.
Note 137 adds a standalone development preview. The game's original opening integration remains open.

The battle-mechanics audit is complete through checkpoint-11 (`notes/141-battle-mechanics-audit-plan.md`). A2 and A3 are complete and player-verified (notes 142–143). **A4 (in-game trades) is complete** (DECISIONS #179): the live Route 2 trade, player-verified 2026-11-28, and checkpoint-06's audit of all ten rows, three dialogue sets and seven ROM callers (notes 144–150). The six later trade NPCs are registered when C1, F1 and H2 extract their maps; a tripwire test enforces it. **B1 (Mt. Moon) is complete** (note 151, DECISIONS #182): Route 4, the Mt. Moon Pokécenter and Magikarp salesman, all three floors with their trainers, Rockets and items, the fossil choice, Jessie & James, the ROM's item prices and key flags, and the field uses of fossils, vitamins, Ethers/Elixers, the five evolution stones and Rare Candy. The user's closing walkthrough passed 2026-12-02. **B2 (Cerulean) is complete** (note 182, DECISIONS #187): Cerulean and its buildings, the rival and the Rocket thief, Misty, Nugget Bridge, Route 25 and Bill's whole event with the S.S. Ticket; the user's closing walkthrough passed 2026-12-05. **The attack move animations are complete** (note 203, DECISIONS #191): all 202 IDs, player-verified 2026-12-07. **C1 (Vermilion) is complete** (note 231, DECISIONS #194): Routes 5–6, the Underground Path, Vermilion City, its Pokécenter, Mart, three houses, the Fan Club and the Bicycle; 60 runtime-wired maps; the user's closing walkthrough passed 2026-12-08. The water and flower tile animation (note 245) and Pallet's Route 21 strip (note 249) are done and player-verified. **C2 (the S.S. Anne) is complete** (note 251, DECISIONS #199): every deck and cabin, the rival, the Captain's HM01 and the departure; 71 runtime-wired maps; the user's closing walkthrough passed 2026-12-10. **C3 (Cut + Lt. Surge) is complete** (note 268, DECISIONS #201): the field-move menu, Cut, Dig, Teleport and Flash, Vermilion Gym's trash cans, and the Thunder Badge; 72 runtime-wired maps; the user's closing walkthrough passed 2026-12-13. **D1 (Routes 9–10, Rock Tunnel) is complete** (note 287, DECISIONS #203): Routes 9–10, Rock Tunnel with its darkness and Flash, Lavender outdoors, the town map's real positions and the warp's fade to black; 78 runtime-wired maps; the user's closing walkthrough passed 2026-12-14. **D2 (Lavender's buildings, Pokémon Tower 1F–6F) is complete** (note 296, DECISIONS #205): Lavender's five buildings, the Name Rater, the Tower's rival, Channelers and ghosts, the purified zone and the ghost Marowak; 89 runtime-wired maps; the user's closing walkthrough passed 2026-12-15. **D3 (Celadon) is complete** (note 305, DECISIONS #208): Routes 7–8, the Underground Path, Celadon City with four buildings, the Mansion with Eevee, the Dept Store and its elevator, and Erika's Gym with the Rainbow Badge; 114 runtime-wired maps; the user's closing walkthrough passed 2026-12-17. **D4 (the Rocket Hideout) is complete** (note 318, DECISIONS #210): the Game Corner, coins and slots, the Prize Room, Hideout B1F–B4F with the spinners, the elevator, Jessie & James and Giovanni with the SILPH SCOPE; 123 runtime-wired maps; the user's closing walkthrough passed 2026-12-20. **D5 (the Tower endgame) is complete, and with it Phase D** (note 337, DECISIONS #212): the Scope unveils Tower 6F's Marowak, Tower 7F with Jessie & James and Mr. Fuji's rescue, and the POKé FLUTE with its field use; 124 runtime-wired maps; the user's closing walkthrough passed 2026-12-21. **E1 (key items + Snorlax) is complete** (note 346, DECISIONS #214): Routes 16 and 12 with both Snorlax, their gates, TM39 and the Super Rod house; 130 runtime-wired maps; the user's closing walkthrough passed 2026-12-22. **E2 (fishing, evolution, the Daycare, field PP UP) is complete, and with it Phase E** (note 355, DECISIONS #216): the three rods' USE, one ported evolution screen for battle, stones, Rare Candy and trades, the Route 5 Daycare and field PP UP; 131 runtime-wired maps; the user's closing walkthrough passed 2026-12-23. **F1 (Routes to Fuchsia + Koga) is complete** (note 368, DECISIONS #218): Routes 11, 13–15, 17 (Cycling Road, with the forced bicycle) and 18, their gates, Fuchsia City with five buildings and the GOOD ROD, and Koga's Gym with the Soul Badge; 150 runtime-wired maps; the user's closing walkthrough passed 2026-12-24. **F2 (the Safari Zone + HMs) is complete, and with it Phase F** (note 381, DECISIONS #221): the Safari game and all its areas, the Warden, HM02, HM03 and HM04, and the field uses of STRENGTH, SURF, FLY and SOFTBOILED; 162 runtime-wired maps; the user's closing walkthrough passed 2026-12-26. **G1 (Saffron City + Silph Co) is complete** (note 398, DECISIONS #223): Saffron City with four buildings, Silph Co's eleven floors and elevator, the CARD KEY doors, the warp pads, the rival, LAPRAS, Jessie & James, Giovanni and the MASTER BALL; 179 runtime-wired maps; the user's closing walkthrough passed 2026-12-28. **G2 (Copycat's House, the Fighting Dojo, Sabrina's Gym) is complete, and with it Phase G** (note 409, DECISIONS #225): TM31 for a POKé DOLL, the Karate Master and his HITMONLEE or HITMONCHAN, Sabrina's 30 warp pads and the Marsh Badge; 183 runtime-wired maps; the user's closing walkthrough passed 2026-12-28. **H1 (Routes 19–20, the Summer Beach House, the Seafoam Islands) is complete** (note 414, DECISIONS #228): twenty sea-route trainers, the boulders and the player falling through the holes, the current, and ARTICUNO; 191 runtime-wired maps; the user's closing walkthrough passed 2026-12-29. **H2 (Cinnabar) is complete, and with it Phase H** (note 428, DECISIONS #231): Cinnabar Island with its Pokécenter and Mart, the Lab with three trades, TM35 and the fossils, Pokémon Mansion with its switches, falls and SECRET KEY, and Blaine's Gym with the quiz and the Volcano Badge; 203 runtime-wired maps; the user's closing walkthrough passed 2026-12-30. **I1 (Viridian Gym to Victory Road) is complete** (note 442, DECISIONS #238): Giovanni and the Earth Badge, Route 22's rival twice, Route 22 Gate and Route 23's badge checks, Victory Road's boulders, switches and hole, MOLTRES, and Indigo Plateau outdoors; 210 runtime-wired maps; the user's closing walkthrough passed 2026-12-31. I2 (the Elite Four, the Champion and the credits) is under way, planned in note 456: checkpoints 01 and 02 are closed through the Champion (216 maps). The Hall of Fame is next. The
milestone-by-milestone detail is in `PROJECT.md` → *State* and `PLAN.md`.

**Keep this section this short.** A finished milestone changes a line here; a slice
changes STATUS.md. Claude Code loads this file into every session and warns past 40k
characters (DECISIONS #42).

Git: local repo, commit per slice, never pushed.

**Generated data is committed but never hand-edited.** To change it: edit the
extractor → `npm run setup pokeyellow.gbc` → commit the regenerated `data/` +
`static/` with the code. `static_export.test.ts` fails if you forget the re-run.

---

## Engine reference

Read this before touching engine code: the house rule below, then the doc for your
subsystem. The rest of the engine reference moved out of this file on 2026-10-06
(DECISIONS #42):

| Topic | Where it lives |
|---|---|
| Module map; game state machine, game loop and overworld pass; data conventions; ROM extraction system | `context/ARCHITECTURE.md` → *Engine reference* |
| Rendering, palettes, coordinates, asset rules | `context/ARCHITECTURE.md` → *Rendering & asset conventions* |
| Overworld movement pitfalls, the pass, NPCs, maps | `game/src/overworld/ARCHITECTURE.md` |
| Audio: the engine files, the interpreter's rules, SFX over music, known departures | `game/src/audio/ARCHITECTURE.md` |
| Battle mechanics, trainer battles, the catch demo | `game/src/battle/ARCHITECTURE.md` |
| Pikachu: happiness tables (implemented and not yet), follower, scripted movement | `game/src/pikachu/ARCHITECTURE.md` |
| Menus, renderer, story scripts, text | `game/src/{menus,renderer,story,text}/ARCHITECTURE.md` |
| The test suite, file by file | `context/CONVENTIONS.md` → *The test suite* |

### Fidelity rules — the engine's house rule

A pixel-perfect, logic-exact port. Every implementation must:

1. **Read the relevant ASM first** — never assume how something looks, works or
   what text it shows.
2. **Match the original exactly** — no invented UI, no added text, no modified
   layouts, no "improvements".
3. **Preserve all Gen 1 bugs and quirks.**
4. **Verify coordinates, dimensions, text and flow** against the ASM before
   writing TypeScript.
5. **Never add content that isn't in the original** — no extra labels, helper
   text or UI enhancements.

Where to look in `refs/pokeyellow/`: `engine/` logic · `data/text/text_*.asm`
strings · `gfx/` sprites/tiles (`gfx/pokemon/front/*.png` to debug sprites) ·
`data/maps/headers/*.asm` + `data/maps/objects/*.asm` for new maps ·
`constants/` constants.

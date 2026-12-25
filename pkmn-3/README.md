# Pokémon Emerald — 1:1 web port

A **1:1 mirror** port of **Pokémon Emerald** (Game Boy Advance) to TypeScript / web.
The gameplay code is a **line-by-line transcription** of the `pokeemerald` decompilation
([pret](https://github.com/pret/pokeemerald) project): same file names, function names, structures and constants,
same execution order. The port was originally transcribed from the French branch,
[`pokeemeraude`](https://github.com/qigast/pokeemeraude); its game text and data are now pokeemerald's.

No ROM, no emulator, no pre-rendered asset. Everything runs on an **in-house engine**
written by hand:

- **GBA-style rendering**, pixel-perfect (BG, OAM, palettes, windows, blend, affine matrices);
- **byte-VM** that runs the game's event scripts;
- **m4a sound engine**, sample-exact (a reproduction of the GBA's audio driver).

> This is the game, not a demo: the goal is the complete 1:1, not an MVP.

## Status

The **complete single-player game is playable** from start to finish:

**new game → 8 gyms → Pokémon League → Hall of Fame → credits.**

Ported and working: battles (single & double), full Pokédex, Match Call (PokéNav), PC storage, bag & items,
field moves (Cut, Strength, Surf, Fly…), evolutions, Pokémon Centers, marts.

> Work in progress: a few known battle graphics bugs are being fixed. The rest of the single-player critical path is
> complete.

## Running the game

```bash
npm install
npm run dev
```

Then open **http://localhost:5173** in a browser.

> The **first load** can be slow (dev mode loads many modules one by one). After that, it runs normally.

## Controls

| Key             | GBA button  |
| --------------- | ----------- |
| **Arrows**      | D-pad       |
| **X**           | A (confirm) |
| **Z**           | B (back)    |
| **Right Shift** | SELECT      |
| **Enter**       | START       |
| **D**           | R           |
| **A**           | L           |

Remappable from the **Remap** button in the toolbar (persisted in `localStorage`).

### Test session

Open the game with **`?debug`** — **http://localhost:5173/?debug** — to load a ready-made test team (including a
Gyarados Lv. 100 that knows Surf), handy for testing a battle without playing through the whole adventure. Details in
[`COMMENT-TESTER.md`](./COMMENT-TESTER.md).

## Architecture

- **`src/`** — 1:1 mirror of the decomp's `.c` files (one TypeScript file per C file:
  `battle_main.ts` ↔ `battle_main.c`, etc.).
- **`include/`** — 1:1 mirror of the decomp's `.h` headers (types, prototypes, constants).
- **`harness/`** — the **web engine / substrate** (what the decomp doesn't have): GBA rendering (`harness/gba`),
  m4a audio (`harness/m4a`), boot loop and runtime (`harness/runtime`, `harness/boot`), scene host
  (`harness/scenes`), devtools.
- **`public/decomp/`** — assets extracted from the decomp (tilesets, sprites, palettes, maps, data), regenerable.

## Regenerating the assets

The game boots **without** the decomp: the extracted data and the script bytecode are versioned. To regenerate
everything, you need a local copy of the decomp. The extractors read it from `DECOMP_ROOT`, which defaults to
`../refs/pokeemerald`:

```bash
npm run extract:em          # maps, sprites, tilesets, base data
npm run extract:all-bulk    # all the data extractors
```

The extractors and generators are in `scripts/` (see the `extract:*` entries in `package.json`).

## Devtools

Once the game is running, `window.dev` is exposed in the browser console (frame control, savestates, pixel trace,
memory dumps…). Type `dev.help()` for the full list.

## Credits

Developed through **pair programming** by **[Undi95](https://github.com/Undi95)** and **Claude** (models **Opus 4.8**
& **Fable 5**, Anthropic). Translated by \*\*[ajfm88](https://github.com/ajfm88) from French to English.

This project exists only thanks to the Pokémon decompilation teams. **All the gameplay code is transcribed** from
their C sources — nothing is reinvented:

- **[pret/pokeemerald](https://github.com/pret/pokeemerald)** — the reference decompilation of Pokémon Emerald.
- **[pokeemeraude](https://github.com/qigast/pokeemeraude)** — the French decomp (French branch), which this port was
  originally transcribed from and used as its primary source of truth (French texts, data and IDs). Its game data is
  now pokeemerald's.

Thanks to their contributors for the enormous reverse-engineering work that makes this port possible, and to the GBA
audio reverse-engineering community, whose sample data served as the reference for the sound engine.

## Legal notice

A **fan, non-commercial** project, for **educational and preservation** purposes.

**Pokémon** and **Pokémon Emerald** are trademarks and works © Nintendo / Creatures Inc. / GAME FREAK Inc. This
project is **not affiliated with, endorsed by, or sponsored by** these companies.

This repository **contains and distributes no ROM** and no commercial binary of the game: only original code and data
derived from open-source decompilations. The original code of this port is released under the **MIT** license.

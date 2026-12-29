# Renderer Architecture

Opening checkpoint-02 (note 111 §8) extracts six currently unused images: `splash/copyright` (19 tiles), `title/nine` (1), `splash/gamefreak_presents` (13), `splash/gamefreak_logo` (6), `splash/falling_star` (1), and `battle/move_anim_1` (79). Later opening checkpoints load them; review is pending.

A5d CP3 adds `captureNative(draw)` (native 160×144 target with context/scale restored in finally) and
`captureSpriteDraws(draw)` (scoped draw descriptors preserving an outer log). They do not capture the main
surface or clear UI coverage. CP4's `getLoadedRawImageData` reads the raw cache synchronously and throws if
the actor's awaited loadSprite has not preloaded it. No runtime ROM call. `overworldObjectPalettes` holds
the normal FadePal4 OBJ registers ($d0/$e0); loadSprite uses its OBP0, and transition capture samples both
at tick 0. Blocking intro/healing scenes retain their own temporary registers and restore before returning.
`overworld/transition_screen_render.ts` captures only GameMap.render, freezes raw OBJ frame indices/offsets,
then renders captured-cell crops -> exact BGP pass -> frozen OBJ through OBP0/1, with OAM priority and a black
hold. Captured origin 255 is distinct from the FF tile sentinel. No clocks advance during rendering. A raw
sheet is required: an already colourized OBP canvas cannot recover the original colour indices. Note 65 §10.13.

## Battle intro scanout foundations (checked2026-11-03)

`battle/battle_screen_render.ts` now accepts03a's default-null `BattleScreen.scxAfterSplit`. With `scxSplit`
active, top lines0–63 use `scx`,64–95 use `scxSplit`,96–143 use `scxAfterSplit ?? scx`; with null split the lower
override is ignored. Zero is a valid override. Both aligned-tile and pixel paths use this selection, retain256px
BG wrap/source attribute lookup and leave the window and OBJ unscrolled. Rendering advances no game clock.
No production caller enables the new field; bundle support costs72 bytes with existing behavior preserved.

03b's unused `BattleIntroTiming` separates physical rSCX, HRAM and captured scanout bands. Its observer must
freeze earlier rows before source writes or VBlank's scroll/BG/OAM latches; the final LY96 window change
affects only the remaining48 rows. The new Program is not integrated with the live driver yet. Entry phase,
capture, masked-LCD versus palette-held audio and real text/DIV integration are04's next trace/brief work,
not something `renderBattleScreen` should tick. See `battle/ARCHITECTURE.md` → *A5e foundations* and note77 §3/§9.

## Canvas Rendering

Canvas is GB resolution (160x144) scaled to fit window. All drawing uses `* scale`.

- `loadTileset()`: remaps grayscale PNG -> 4-color CGB palette (color-corrected RGB555 from `sgb_palettes.asm` via `gbcCorrect()`)
- `loadSprite()`: same palette + OBP0 shade mapping, lightest color (index 0) becomes transparent
- `loadSpriteMapped()`: explicit `obpMapping(reg)`, cached by URL/palette/mapping; colour 0 stays transparent. Healing-machine OBP1 swaps $e0 `[0,0,2,3]` and $c8 `[0,2,0,3]` instead of dimming. Normal `loadSprite` retains $d0/OBP0.
- `loadFont()`: 1-bit font — white->transparent, black->fixed `#181818` (palette-independent)
- Gray thresholds: >=192->palette 0, >=128->1, >=64->2, else->3

## Intro palette shades (note 64 CP3; speech wiring is CP4)

`palette_shades.ts` shares `dmgShadeMapping(register)` with `obpMapping`. `remapBgShades` matches each already
colourized pixel exactly to the active palette (and #181818 font ink as index 3), then selects the BGP shade.
MEWMON's #191919 remains a separate exact input. Unknown or ambiguous colours throw; $E4 skips all reads/writes,
preserving normal font pixels. `applyBgShades` applies this to the native canvas once, before OBJ drawing.
Other fades keep their existing renderer paths.

When a script `gbFade` runs while a text box is open, `main.ts` passes that fade's BGP to `captureUi` so the captured window and fixed font ink follow the map. During a script's held-white gap, it passes `$00`. The 9F nurse is the first such sequence: the box stays visible across the out, white-hold and in phases. The live pixel checks use `gameLoop` in `main_silph_upper.test.ts`; the text ink must follow the selected shade at each fade frame and palette 0 during the hold.

## Rock Tunnel map palette (D1 checkpoint-04, note 287 §15)

`overworld/map_palette.ts` owns the saved 0/6 map selector separately from the displayed BGP/OBP registers. The
overworld reads the registers on every pass. Background pixels and captured opaque UI pixels are remapped through
`rBGP`; transparent UI pixels are skipped, while an unknown opaque colour still throws. At `$E4` the shade pass does
no canvas read or write. Under FadePal2 (`$FE/$FE/$F8`), opaque map sprites use a WeakMap cache keyed by source
sheet and are drawn as palette colour 3 silhouettes; palette-0 pixels stay transparent. The same OBP0 scope covers
map objects and emotion bubbles.

Pikachu's emotion portrait is loaded in the cartridge's `PAL_PIKACHU_PORTRAIT` palette. Its 40×40 UI region is shaded
with that palette while the surrounding border uses the map palette; combining their colour keys would be ambiguous
because both palettes share white. Other screens keep the ordinary single-palette capture path.

`menus/intro_screen_render.ts` clips/translates the entire window by WX−7, draws the intro model's visible cells
and current picture slots, shades BG/window, then invokes its OBJ callback. Rendering advances no clocks.
`prepareIntroPicture` pads to 56×56 with the ASM's center/bottom alignment and optionally flips pixels within
each tile; `IntroScreen.placePicture(true)` reverses the columns separately. Together they mirror Pikachu once.
`introPictureCanvas` wraps those already colourized pixels without mutating the source. CP4 owns asset preloading
and the `loadSpriteMapped` variants for its stored OBP0 register.

## CGB Color Palettes

- `palettes.ts` — 29 CGB palettes from `CGBBasePalettes` in `data/sgb/sgb_palettes.asm`, color-corrected via `gbcCorrect()`
- **14 location palettes**: ROUTE, PALLET, VIRIDIAN, PEWTER, CERULEAN, LAVENDER, VERMILION, CELADON, FUCHSIA, CINNABAR, INDIGO, SAFFRON, CAVE, TOWNMAP
- **10 monster palettes**: MEWMON, BLUEMON, REDMON, CYANMON, PURPLEMON, BROWNMON, GREENMON, PINKMON, YELLOWMON, GRAYMON. RIVAL uses REDMON (not BLUEMON!)
- **3 HP bar palettes**: GREENBAR (>50%), YELLOWBAR (>25%), REDBAR (<=25%)
- **1 title screen palette**: LOGO2 (yellow letters, deep blue shadows)
- **1 Pikachu portrait palette**: PIKACHU_PORTRAIT (overworld emotion portraits)
- Per-map palette via `getMapPalette(mapName)`. Indoor maps use parent town's palette.
- DiglettsCave and DiglettsCaveRoute11 use CAVE (V4 checkpoint-02). `SetPal_Overworld` selects `PAL_CAVE` for the CAVERN tileset before it reads the map id. DiglettsCaveRoute2 already used CAVE.
- **Sprite OBP0**: shade mapping `[0,0,1,3]` via `OBP0_MAPPING` in renderer.ts (not identity like BGP)

## Sprite Formats

- **NPC/player sprites**: 16x96 PNG, 6 frames of 16x16. Layout: y=0 stand-down, y=16 stand-up, y=32 stand-left, y=48 walk-down, y=64 walk-up, y=80 walk-left. Right = left flipped. Rendered with -4px Y offset (`screenY = y - cameraY - 4`) matching original GB sprite positioning.
- **Still NPC pictures**: 16x16 PNG, row 0 and no flip for every facing/animation
  (PrepareOAMData entry 0). Since A5b5c the extractor reads four tiles for these
  and 24 for walkers, using the shared A5b2 class/size check. NPC loading rejects
  heights other than 16/96; nurse bow rows are retained. Party BALL/HELIX icons
  use row 0 and stay unchanged.
- **Heal machine sprite**: `gfx/overworld/heal_machine.png` — 8x16 PNG, 2 tiles: monitor at y=0, pokeball at y=8
- **Pokemon front sprites**: variable size (40x40 to 56x56), grayscale 2-bit
- **Pokemon back sprites**: 32x32, rendered at 2x in battle UI
- **Pikachu emotion faces**: 40x40, 2-bit grayscale in `gfx/pikachu/unknown_eXXXX.png`
- **Cut OAM**: four 8×8 tiles from the committed Overworld and move-animation atlases,
  mapped through OBP1 for the tree and OBP0 for leaves. Draw higher slots first, then
  player/Pikachu/NPCs, because lower OAM slots win overlaps. Cut's optional scene inputs
  add the old-block third clips and a BG-to-actor hook; ordinary scene callers use the
  existing map/actor order.

## Shared screen model

`screen_model.ts` owns the 20×18 tile map (`TileMap`: wTileMap, the shown copy, and AutoBgMapTransfer's six-row third), `CopyVideoData`'s queue (`VideoCopyQueue`: eight tiles a serviced frame, the transfer byte restored, an immediate LCD-off path) and the standalone message-box capture (`captureTextBox`). Since checkpoint-02, `IntroScreen`, `TransitionScreen` and `BattleScreen` are built on it. Each keeps its own registers, VRAM, OAM and VBlank order. The three renderers are unchanged.

## Key Files

| File | LOC | Purpose |
|------|-----|---------|
| `renderer.ts` | 383 | Canvas 2D API, tile/sprite drawing, scaling |
| `palettes.ts` | 157 | CGB color palettes (28 total: 14 location, 10 monster, 3 HP bar, 1 title) |

## Overworld animated BG tiles (checkpoint-01, note 245 §1)

`renderer.ts` keeps the current 2bpp bytes for BG tiles `$03` and `$14` and writes only their 8×8 regions into
each loaded tileset canvas. Opaque and BG-priority transparent variants retain their palette and transparency
rules when an animation frame changes; later palette variants receive the current bytes when loaded. The map and
its connected strips use the same active tileset canvas. Battle-transition capture copies the current map pixels
once, so its capture stays frozen while the source tiles continue until battle init clears the animation flag.

### Slot machine BGP/OBP0 registers (D4 checkpoint-03b)

`SlotMachineScreen` applies the live BGP byte to each BG pixel using the four extracted slot palettes; with $E4→$A4, shade 3 maps to palette entry 2 across every BG palette, including palette 0 used by the message box and winning symbol. Reels use OBP0 independently, so BGP flashing leaves their pixels unchanged. During payout OBP0 toggles every fifth coin and returns to $E4 at the end. The text/font and border canvases have a prebuilt flash variant that remaps shade 3 to shade 2 once at load time; no `getImageData` runs per frame.

## Dock departure scanout (checkpoint-05b)

`overworld/dock_departure_render.ts` composes the Dock departure from its two 32×32 BG tile maps. BG0 is drawn
with hSCX outside the scanline band and the live scroll value on lines 80–127; BG1 is the window map at WX=7/WY=0.
The renderer draws the frozen OBJ layer after the window, so the smoke and player retain LCDC OBJ priority. It
reads the current SHIP_PORT tileset canvas on every frame, keeping VBlank's animated water pixels live. The helper
is only called while the Dock overlay is active; ordinary overworld rendering is unchanged.

## Slot machine screen (D4 checkpoint-03a)

The slot screen renders both tile copies and the 20×12 map from the ROM extraction, followed by its OAM reels and the live text/menu layer. `gbcPaletteFromBytes` decodes the four extracted `PAL_SLOTS1–4` rows as little-endian RGB555 with the renderer's existing GBC correction; the text border uses palette 0. Reel OAM attribute `$80` means a nonzero BG color hides that pixel, so symbols show through only the screen's BG-color-0 reel windows. The ROM-gated test checks the raw palette rows and `PalPacket_Slots` IDs; the screen test checks the rendered pixels and priority.

## Rocket Hideout spinner tiles (D4 checkpoint-05)

`GameMap` loads the four animated spinner patterns and the FACILITY transfer table on B2F and B3F only. `setSpinnerTilePixels` caches the current four 2bpp overrides by tileset URL. The renderer writes only those 8×8 destination regions when the spinner state changes and reapplies cached overrides after rebuilding a palette variant from its raw tileset image. An empty override restores the unmodified facility tiles; the even final loader state already selects those base tiles. No per-frame `getImageData` is used. The spinner integration test checks all four destination-tile pixel arrays on both odd and even states, plus the rendered screen tile.

## Fuchsia palette (F1 checkpoint-03)

Fuchsia City and its Mart, Bill's Grandpa's House, Pokécenter, Meeting Room, Good Rod House and Warden's House all resolve to the existing `FUCHSIA` palette. The city uses the overworld palette; the building maps inherit the same town palette through `mapPaletteByMap`. The Pokédex sign page is rendered by the field Pokédex renderer in `main.ts`, then the returning field state redraws the ordinary map.

The generic `drawTileRemapped` path can identify pixels in a canonical source palette
and draw them through a different active map palette. Boulder dust uses this for
OBP1's `$E4`/`$80` mappings, preserving the cartridge's palette flip instead of
changing the puff's canvas alpha. The existing Dock smoke asset keeps its own mapping.

## Saffron palette (G1 checkpoint-01)

`palettes.ts` maps Saffron City and its four new buildings to the existing `SAFFRON` palette. The maps reuse the extracted OVERWORLD, POKECENTER, MART and HOUSE tilesets and sprites; no renderer asset or palette row was added.

## The held black fade (G1 checkpoint-04)

`GBFadeOutToBlack` leaves the palettes black, and nothing writes them again before `GBFadeInFromBlack`. `script_controller.ts` keeps which palette a finished fade out left (`scriptGbFadeHold`: white, black or none) until the fade in ends or the script is replaced. Until the fade in starts, `renderScriptGbFade` draws the held capture through `$ff`, and `captureCurrentUi` does the same for an open text box. The fade in takes a new capture, because the script has hidden people in between. Before this, the map flashed at full brightness in the gap. `main_silph_11f.test.ts` reads every pixel of the gap in all seven scenes that use the black fade: Mt. Moon, Pokémon Tower 7F, Rocket Hideout B4F (two), Cerulean's TM28 Rocket and 11F (two). The gap is a few frames longer than the cartridge's in some of them (J2).

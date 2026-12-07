// InternalClockTradeAnim's standalone VRAM/OAM surface. The movie's function sequence is 05c3.
import { BattleScreen, battleGlyphTile } from './battle_screen';
import type { BattleCell } from './battle_screen';
import type { BattleRenderTiles, RawImage } from './battle_screen_render';
import type { BattleAudio, BattleSfx } from './battle_audio';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import type { SubanimationHost } from './battle_subanimation';
import { monFrontBox, pictureRGBA, type PictureDecoder } from './battle_pictures';
import { POKEDEX_ORDER, type BattleState } from './battle_state';
import { INTRO_SCROLL } from './battle_intro_timing';
import { partyIconForDex } from '../menus/party_icons';
import { getMonsterPalette, getPaletteColors } from '../renderer/palettes';
import { dmgShadeMapping } from '../renderer/palette_shades';
import { textBgTransfer } from '../text/bg_transfer';
import { ID_GLYPH, NUMBER_GLYPH } from '../menus/menu_glyph_ids';

const WIDTH = 160, HEIGHT = 144, MAP_SIDE = 32, SPACE = 0x7f;
const BG_GAME_BOY = 0x31, BG_CABLE = 0x53, OBJ_CABLE_BALL = 0x7c;
// data/icon_pointers.asm: two groups of fifteen headers; HELIX shares BALL's eight-tile header.
const ICON_FIRST_HEADER = [0, 1, 1, 2, 3, 4, 5, 7, 9, 11, 13] as const;
type MapId = 0 | 1;
export type TradeBinaryDecoder = (path: string) => Promise<Uint8Array>;

export interface TradeMovieAssets {
  gameBoy: RawImage; linkCable: RawImage; cableBall: RawImage; bubble: RawImage;
  gameBoyTilemap: Uint8Array; linkCableTilemap: Uint8Array;
  font: RawImage; extra: RawImage;
  /** Keyed by national dex number, already boxed and flipped as LoadFlippedFrontSpriteByMonIndex. */
  fronts: ReadonlyMap<number, RawImage>;
  /** Keyed by national dex number; partyIconForDex supplies frame positions and symmetry. */
  icons: ReadonlyMap<number, RawImage>;
}

function checkImage(name: string, image: RawImage, width: number, height: number): RawImage {
  if (image.width !== width || image.height !== height || image.data.length !== width * height * 4)
    throw new Error(`trade asset ${name}: expected ${width}x${height} RGBA`);
  return pictureRGBA(image);
}
function dexForSpecies(species: number): number {
  const dex = POKEDEX_ORDER[species - 1];
  if (!Number.isInteger(species) || species < 1 || !dex) throw new RangeError(`trade species ${species}`);
  return dex;
}

/** Load only the two movie species and their actual party icons. A test can inject all I/O. */
export async function loadTradeMovieAssets(
  species: readonly number[], decode: PictureDecoder, binary: TradeBinaryDecoder,
): Promise<TradeMovieAssets> {
  const dexes = [...new Set(species.map(dexForSpecies))];
  const image = async (name: string, width: number, height: number) =>
    checkImage(name, await decode(`gfx/trade/${name}.png`), width, height);
  const tilemap = async (name: string, length: number) => {
    const bytes = await binary(`gfx/trade/${name}.tilemap`);
    if (!(bytes instanceof Uint8Array) || bytes.length !== length) throw new Error(`trade asset ${name}.tilemap: expected ${length} bytes`);
    return Uint8Array.from(bytes);
  };
  const [gameBoy, linkCable, cableBall, bubble, gameBoyTilemap, linkCableTilemap, font, extra] = await Promise.all([
    image('game_boy', 8, 34 * 8), image('link_cable', 8, 15 * 8),
    image('cable_ball', 16, 16), image('bubble', 16, 32),
    tilemap('game_boy', 6 * 8), tilemap('link_cable', 12 * 3),
    decode('gfx/font/font.png'), decode('gfx/font/font_battle_extra.png'),
  ]);
  const fronts = new Map<number, RawImage>(), icons = new Map<number, RawImage>();
  await Promise.all(dexes.map(async dex => {
    const raw = await decode(`gfx/sprites/front/${dex}.png`);
    fronts.set(dex, monFrontBox(pictureRGBA(raw), true));
    const info = partyIconForDex(dex);
    // BALL's eight-tile source copy runs past four PokeBallSprite tiles into the
    // adjacent FossilSprite (gfx/sprites.asm). ICON_HELIX reads that second half.
    const iconUrl = info.type === 'HELIX' ? '/gfx/sprites/fossil.png' : info.url;
    const icon = await decode(iconUrl.slice(1));
    if (icon.width !== (info.narrow ? 8 : 16) || icon.height < Math.max(info.frame1Y, info.frame2Y) + 16 ||
        icon.data.length !== icon.width * icon.height * 4)
      throw new Error(`trade asset ${iconUrl}: invalid party icon`);
    icons.set(dex, pictureRGBA(icon));
  }));
  return { gameBoy, linkCable, cableBall, bubble, gameBoyTilemap, linkCableTilemap,
    font: pictureRGBA(font), extra: pictureRGBA(extra), fronts, icons };
}

function tilePixels(image: RawImage, tile: number, x: number, y: number): number {
  const across = image.width >>> 3, fromX = (tile % across) * 8 + x, fromY = Math.floor(tile / across) * 8 + y;
  if (fromX < 0 || fromX >= image.width || fromY < 0 || fromY >= image.height) throw new Error(`trade atlas tile ${tile}`);
  const gray = image.data[(fromY * image.width + fromX) * 4];
  return gray >= 192 ? 0 : gray >= 128 ? 1 : gray >= 64 ? 2 : 3;
}

function copyTile(source: RawImage, sourceTile: number, dest: RawImage, destTile: number): void {
  const srcAcross = source.width >>> 3, dstAcross = dest.width >>> 3;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const from = ((Math.floor(sourceTile / srcAcross) * 8 + y) * source.width + (sourceTile % srcAcross) * 8 + x) * 4;
    const to = ((Math.floor(destTile / dstAcross) * 8 + y) * dest.width + (destTile % dstAcross) * 8 + x) * 4;
    for (let c = 0; c < 4; c++) (dest.data as Uint8ClampedArray)[to + c] = source.data[from + c];
  }
}

/** A source-addressed screen; no timeline or audio clock lives here. */
export class TradeMovieSurface {
  readonly screen = new BattleScreen();
  readonly renderTiles: Pick<BattleRenderTiles, 'sprites'>;
  private readonly maps = [new Uint8Array(1024).fill(SPACE), new Uint8Array(1024).fill(SPACE)] as const;
  private readonly bgTiles = new Map<number, { image: RawImage; tile: number }>();
  private readonly assets: TradeMovieAssets;
  /** VRAM vFrontPic tiles $00..$30; CopyVideoData replaces eight per VBlank. */
  private readonly frontTiles: ({ image: RawImage; tile: number } | null)[] = Array(49).fill(null);
  private animationState?: BattleState;
  private pendingCopy: { map: MapId; third: 0 | 1 | 2 } | null = null;
  private pendingCable: { dest: 0x8c | 0x94; source: number[] } | null = null;
  private pendingFront: { image: RawImage; start: number; count: number } | null = null;
  autoBgTransfer = false;
  autoDestination: MapId = 1;
  bgMap: MapId = 1;
  windowMap: MapId = 0;
  windowEnabled = false;
  bgEnabled = true;
  objEnabled = true;
  private scrollX = 0; private scrollY = 0;
  get hSCX(): number { return this.animationState?.mem[INTRO_SCROLL.hSCX] ?? this.scrollX; }
  set hSCX(value: number) { this.scrollX = value & 255; if (this.animationState) this.animationState.mem[INTRO_SCROLL.hSCX] = this.scrollX; }
  get hSCY(): number { return this.animationState?.mem[INTRO_SCROLL.hSCY] ?? this.scrollY; }
  set hSCY(value: number) { this.scrollY = value & 255; if (this.animationState) this.animationState.mem[INTRO_SCROLL.hSCY] = this.scrollY; }
  readonly sgb = true; // LoadSGB (engine/gfx/palettes.asm:543-557) sets wOnSGB on CGB.
  paletteName = 'MEWMON';

  constructor(assets: TradeMovieAssets) {
    this.assets = assets;
    if (assets.gameBoyTilemap.length !== 48 || assets.linkCableTilemap.length !== 36) throw new Error('trade tilemap length');
    for (let tile = 0; tile < 34; tile++) this.bgTiles.set(BG_GAME_BOY + tile, { image: assets.gameBoy, tile });
    for (let tile = 0; tile < 15; tile++) this.bgTiles.set(BG_CABLE + tile, { image: assets.linkCable, tile });
    for (let tile = 0; tile < 30; tile++) this.bgTiles.set(0x62 + tile, { image: assets.extra, tile });
    for (let tile = 0; tile < Math.floor(assets.font.width * assets.font.height / 64); tile++)
      this.bgTiles.set(0x80 + tile, { image: assets.font, tile });
    for (const id of [...assets.gameBoyTilemap, ...assets.linkCableTilemap])
      if (id < BG_GAME_BOY || id >= BG_CABLE + 15 || !this.bgTiles.has(id))
        throw new Error(`trade tilemap unmapped tile $${id.toString(16)}`);
    const spriteAtlas: RawImage = { width: 128, height: 128, data: new Uint8ClampedArray(128 * 128 * 4).fill(255) };
    this.renderTiles = { sprites: spriteAtlas };
    for (let tile = 0; tile < 4; tile++) copyTile(assets.cableBall, tile, spriteAtlas, OBJ_CABLE_BALL + tile);
    for (let tile = 0; tile < 4; tile++) {
      copyTile(assets.bubble, tile, spriteAtlas, 0x38 + tile);
      copyTile(assets.bubble, 4 + tile, spriteAtlas, 0x78 + tile);
    }
  }

  /** Preflight both source sprites before the movie writes any register or tile. */
  validateSpecies(species: number): void {
    const dex = dexForSpecies(species);
    if (!this.assets.fronts.has(dex) || !this.assets.icons.has(dex))
      throw new Error(`trade movie missing front or party icon for dex ${dex}`);
  }

  /** 05c1's table-driven animation reads this same BattleScreen and mutable OBJ atlas. */
  subanimationHost(state: BattleState, audio: Pick<BattleAudio, 'play'>, animations: BattleAnimationData,
    moveAnimationTiles: RawImage, ballPoof: BattleSfx, machine: BattleSfx, swap: BattleSfx): SubanimationHost {
    const scrollX = this.hSCX, scrollY = this.hSCY;
    this.animationState = state;
    state.mem[INTRO_SCROLL.hSCX] = scrollX;
    state.mem[INTRO_SCROLL.hSCY] = scrollY;
    return { screen: this.screen, renderTiles: this.renderTiles, audio, animations, moveAnimationTiles, ballPoof,
      trade: { machine, swap } };
  }

  clearCpu(): void { for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) this.screen.put(x, y, ' '); }
  /** LoadHpBarAndStatusTilePatterns writes the same VRAM atlas that the movie later uses. */
  *loadHpBarAndStatusTilePatterns(image: RawImage): Generator<void> {
    const count = image.width * image.height / 64;
    for (let first = 0; first <= count; first += 8) {
      for (let tile = first; tile < Math.min(first + 8, count); tile++)
        this.bgTiles.set(0x62 + tile, { image, tile });
      yield;
    }
  }
  putCpu(x: number, y: number, cell: BattleCell): void { this.screen.put(x, y, cell); }
  cpuAt(x: number, y: number): BattleCell | null { return this.screen.at(x, y); }
  bgAt(map: MapId, x: number, y: number): number { return this.maps[map][(y & 31) * 32 + (x & 31)]; }
  putBg(map: MapId, x: number, y: number, tile: number): void {
    if (!Number.isInteger(tile) || tile < 0 || tile > 255) throw new RangeError('trade BG tile');
    this.maps[map][(y & 31) * 32 + (x & 31)] = tile;
  }
  clearBg(): void { this.maps[0].fill(SPACE); this.maps[1].fill(SPACE); }
  copyCpuToBg(map: MapId): void { for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++)
    this.putBg(map, x, y, this.cellId(this.screen.at(x, y) ?? ' ')); }
  /** CopyScreenTileBufferToVRAM queues one six-row third for the following VBlank. */
  queueCpuThirdToBg(map: MapId, third: 0 | 1 | 2): void {
    if (this.pendingCopy) throw new Error('trade BG copy already in progress');
    this.pendingCopy = { map, third };
  }
  /** RedrawRowOrColumn snapshots two 20-tile rows and writes them to BG1 with 32-column row wrapping. */
  copyCableOffscreen(dest: 0x8c | 0x94): void {
    this.copyCableTiles(dest, Array.from({ length: 40 }, (_, i) =>
      this.cellId(this.screen.at(i % 20, 4 + Math.floor(i / 20)) ?? ' ')));
  }
  /** Trade_CopyCableTilesOffScreen snapshots WRAM now; RedrawRowOrColumn writes on VBlank. */
  queueCableOffscreen(dest: 0x8c | 0x94): void {
    if (this.pendingCable) throw new Error('trade cable redraw already in progress');
    this.pendingCable = { dest, source: Array.from({ length: 40 }, (_, i) =>
      this.cellId(this.screen.at(i % 20, 4 + Math.floor(i / 20)) ?? ' ')) };
  }
  private copyCableTiles(dest: 0x8c | 0x94, source: readonly number[]): void {
    for (let row = 0; row < 2; row++) for (let x = 0; x < 20; x++) {
      const targetY = ((dest >>> 5) + row) & 31, targetX = ((dest & 31) + x) & 31;
      this.putBg(1, targetX, targetY, source[row * 20 + x]);
    }
  }
  /** Source VBlank: latch scroll, copy one 6-row third when enabled, then OAM DMA. */
  vblank(): void {
    this.screen.scx = this.hSCX & 255; this.screen.scy = this.hSCY & 255;
    if (this.autoBgTransfer && textBgTransfer.enabled) {
      const third = textBgTransfer.nextPortion;
      for (let y = third * 6; y < third * 6 + 6; y++) for (let x = 0; x < 20; x++)
        this.putBg(this.autoDestination, x, y, this.cellId(this.screen.at(x, y) ?? ' '));
      textBgTransfer.tick();
    }
    if (this.pendingCopy) {
      const { map, third } = this.pendingCopy;
      for (let y = third * 6; y < third * 6 + 6; y++) for (let x = 0; x < 20; x++)
        this.putBg(map, x, y, this.cellId(this.screen.at(x, y) ?? ' '));
      this.pendingCopy = null;
    }
    if (this.pendingCable) {
      this.copyCableTiles(this.pendingCable.dest, this.pendingCable.source);
      this.pendingCable = null;
    }
    if (this.pendingFront) {
      const { image, start, count } = this.pendingFront;
      for (let tile = start; tile < start + count; tile++)
        this.frontTiles[tile] = { image, tile: (tile % 7) * 7 + Math.floor(tile / 7) };
      this.pendingFront = null;
    }
    const enabled = textBgTransfer.enabled;
    textBgTransfer.enabled = false; // BattleScreen owns the same OAM but its battle-only BG maps are not the trade maps.
    try { this.screen.vblank(); } finally { textBgTransfer.enabled = enabled; }
  }
  private cellId(cell: BattleCell): number {
    if (cell === ID_GLYPH) return 0x73;
    if (cell === NUMBER_GLYPH) return 0x74;
    return typeof cell === 'number' ? cell : battleGlyphTile(cell);
  }
  private placeTilemap(bytes: Uint8Array, width: number, height: number, x: number, y: number): void {
    for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) this.screen.put(x + col, y + row, bytes[row * width + col]);
  }
  placeGameBoy(x: 5 | 7, y: 3 | 8): void { this.placeTilemap(this.assets.gameBoyTilemap, 6, 8, x, y); }
  placeLinkCable(): void { this.placeTilemap(this.assets.linkCableTilemap, 12, 3, 6, 2); }
  drawLeftGameboy(name: string): void {
    this.clearCpu(); this.screen.put(11, 4, 0x5d);
    for (let x = 12; x < 20; x++) this.screen.put(x, 4, 0x5e);
    this.placeGameBoy(5, 3); this.nameBox(4, 12, name, 5, 14);
  }
  drawRightGameboy(name: string): void {
    this.clearCpu(); for (let x = 0; x < 14; x++) this.screen.put(x, 4, 0x5e);
    this.screen.put(14, 4, 0x5f);
    for (let y = 5; y <= 8; y++) this.screen.put(14, y, 0x61);
    this.screen.put(14, 9, 0x60); this.screen.put(13, 9, 0x5d);
    this.placeGameBoy(7, 8); this.nameBox(6, 0, name, 7, 2);
  }
  drawCableAcross(): void { this.clearCpu(); for (let x = 0; x < 20; x++) this.screen.put(x, 4, 0x5e); }
  private nameBox(x: number, y: number, name: string, nameX: number, nameY: number): void {
    // TextBoxBorder: b=2 interior rows, c=7 interior columns; border is 9x4.
    for (let col = 0; col < 9; col++) { this.screen.put(x + col, y, col === 0 ? '┌' : col === 8 ? '┐' : '─');
      this.screen.put(x + col, y + 3, col === 0 ? '└' : col === 8 ? '┘' : '─'); }
    for (let row = 1; row < 3; row++) { this.screen.put(x, y + row, '│'); this.screen.put(x + 8, y + row, '│'); }
    for (let i = 0; i < name.length && name[i] !== '@'; i++) this.screen.put(nameX + i, nameY, name[i]);
  }
  /** One queued CopyVideoData batch to vFrontPic; the CPU tilemap remains unchanged. */
  queueFrontTiles(species: number, start: number, count: number): void {
    const box = this.assets.fronts.get(dexForSpecies(species));
    if (!box) throw new Error(`trade front asset for species ${species}`);
    if (this.pendingFront) throw new Error('trade front copy already in progress');
    if (!Number.isInteger(start) || !Number.isInteger(count) || start < 0 || count < 1 ||
        count > 8 || start + count > 49) throw new RangeError('trade front tile copy');
    this.pendingFront = { image: box, start, count };
  }
  /** CopyUncompressedPicToHL: tile IDs appear in WRAM only after the graphics copy returns. */
  placeMonFrontTiles(): void {
    for (let row = 0; row < 7; row++) for (let col = 0; col < 7; col++)
      this.screen.put(7 + col, 2 + row, row + 7 * col);
  }
  /** Direct 05c2 helper: fully install a front and its column-major tilemap. */
  loadMonFront(species: number): void {
    const dex = dexForSpecies(species), box = this.assets.fronts.get(dex);
    if (!box) throw new Error(`trade front asset dex ${dex}`);
    for (let tile = 0; tile < 49; tile++)
      this.frontTiles[tile] = { image: box, tile: (tile % 7) * 7 + Math.floor(tile / 7) };
    this.placeMonFrontTiles();
  }
  /** Copy only the selected species' 2-frame icon patterns into the source OBJ tile IDs. */
  installPartyIcon(species: number): void {
    const dex = dexForSpecies(species), info = partyIconForDex(dex), image = this.assets.icons.get(dex);
    if (!image) throw new Error(`trade party icon asset dex ${dex}`);
    // MoveAnimation copied tiles $31..$70 over the first-frame icon/bubble region.
    // LoadMonPartySpriteGfx restores it; publish a new atlas as the battle copier does.
    const current = this.renderTiles.sprites;
    const atlas: RawImage = { width: current.width, height: current.height, data: Uint8ClampedArray.from(current.data) };
    const base = info.id << 2;
    for (let frame = 0; frame < 2; frame++) {
      const y = frame === 0 ? info.frame1Y : info.frame2Y;
      const tile = Math.floor(y / 8) * (image.width / 8);
      const target = base + (frame ? 0x40 : 0);
      // ICON_HELIX has no pointer row. BALL's eight-tile copy populated OBJ $04..$0b;
      // its second four source tiles are the adjacent FossilSprite (loaded above).
      if (info.type === 'HELIX') for (let t = 0; t < 4; t++) copyTile(image, t, atlas, target + t);
      else {
        copyTile(image, tile, atlas, target);
        copyTile(image, tile + image.width / 8, atlas, target + 2);
      }
    }
    for (let tile = 0; tile < 4; tile++) {
      copyTile(this.assets.bubble, tile, atlas, 0x38 + tile);
      copyTile(this.assets.bubble, 4 + tile, atlas, 0x78 + tile);
    }
    this.renderTiles.sprites = atlas;
  }
  /** One MonPartySpritePointers CopyVideoData header, published on its serviced VBlank. */
  copyPartySpriteHeader(species: number, header: number): void {
    if (!Number.isInteger(header) || header < 0 || header >= 30) throw new RangeError('trade icon header');
    const dex = dexForSpecies(species), info = partyIconForDex(dex), image = this.assets.icons.get(dex);
    if (!image) throw new Error(`trade party icon asset dex ${dex}`);
    const phase = header >= 15 ? 1 : 0, local = header % 15;
    const first = ICON_FIRST_HEADER[info.id];
    const selected = local === first || (info.narrow && local === first + 1);
    if (!selected && local !== 14) return;
    const current = this.renderTiles.sprites;
    const atlas: RawImage = { width: current.width, height: current.height,
      data: Uint8ClampedArray.from(current.data) };
    if (selected) {
      const base = (info.id << 2) + (phase ? 0x40 : 0);
      const y = phase ? info.frame2Y : info.frame1Y;
      const tile = Math.floor(y / 8) * (image.width / 8);
      if (info.type === 'HELIX') for (let t = 0; t < 4; t++) copyTile(image, t, atlas, base + t);
      else if (info.narrow) {
        const second = local === first + 1;
        copyTile(image, tile + (second ? 1 : 0), atlas, base + (second ? 2 : 0));
      } else {
        copyTile(image, tile, atlas, base);
        copyTile(image, tile + image.width / 8, atlas, base + 2);
      }
    }
    if (local === 14) for (let tile = 0; tile < 4; tile++)
      copyTile(this.assets.bubble, phase * 4 + tile, atlas, (phase ? 0x78 : 0x38) + tile);
    this.renderTiles.sprites = atlas;
  }
  /** WriteMonPartySpriteOAMBySpecies and Trade_WriteCircleOAMBlock; caller applies their fallthrough offset. */
  writeCircledMon(species: number): void {
    this.installPartyIcon(species);
    const info = partyIconForDex(dexForSpecies(species)), tile = info.id << 2;
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const slot = row * 2 + col;
      this.screen.setOam(slot, { y: 16 + row * 8, x: 16 + col * 8,
        tile: tile + (info.type === 'HELIX' ? slot : row * 2), attributes: info.type === 'HELIX' ? 0 : col ? 0x20 : 0 });
    }
    const quadrants = [
      { x: 8, y: 8, tiles: [0, 1, 2, 3], attr: 0x10 },
      { x: 24, y: 8, tiles: [1, 0, 3, 2], attr: 0x30 },
      { x: 8, y: 24, tiles: [2, 3, 0, 1], attr: 0x50 },
      { x: 24, y: 24, tiles: [3, 2, 1, 0], attr: 0x70 },
    ];
    quadrants.forEach((q, group) => q.tiles.forEach((offset, index) => this.screen.setOam(4 + group * 4 + index,
      { y: q.y + (index >> 1) * 8, x: q.x + (index & 1) * 8,
        tile: 0x38 + offset, attributes: q.attr })));
  }
  cycleCircledMon(): void {
    for (let slot = 0; slot < 20; slot++) { const item = this.screen.shadowOam(slot);
      this.screen.setOam(slot, { ...item, tile: item.tile ^ 0x40 }); }
    this.screen.bgp ^= 0x3c;
  }
  offsetCircledMon(x: number, y: number): void {
    for (let slot = 0; slot < 20; slot++) { const item = this.screen.shadowOam(slot);
      this.screen.setOam(slot, { ...item, x: (item.x + x) & 255, y: (item.y + y) & 255 }); }
  }
  writeBulge(x: number, y: number, alternate: boolean): void {
    const tile = alternate ? 0x7f : 0x7e;
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) this.screen.setOam(row * 2 + col,
      { y: (y + row * 8) & 255, x: (x + col * 8) & 255, tile,
        attributes: (col ? 0x20 : 0) | (row ? 0x40 : 0) });
  }
  clearSprites(): void { for (let slot = 0; slot < 40; slot++) this.screen.setOam(slot, { y: 0, x: 0, tile: 0, attributes: 0 }); }
  setWholeScreenSpecies(species: number): void { this.paletteName = getMonsterPalette(dexForSpecies(species)); }
  setGenericPalette(): void { this.paletteName = 'MEWMON'; }
  setPartyIconPalette(): void { this.screen.obp1 = 0xd0; }

  /** Pure 160x144 scanout from the trade VRAM maps and the shared shown OAM. */
  render(): Uint8ClampedArray {
    const pixels = new Uint8ClampedArray(WIDTH * HEIGHT * 4), base = getPaletteColors(this.paletteName);
    const shades = new Uint8Array(WIDTH * HEIGHT);
    const bgMap = this.maps[this.bgMap], winMap = this.maps[this.windowMap];
    const bgShade = dmgShadeMapping(this.screen.bgp);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      const useWindow = this.windowEnabled && y >= this.screen.wy && x >= this.screen.wx - 7;
      const tx = useWindow ? x - (this.screen.wx - 7) : x + this.screen.scx;
      const ty = useWindow ? y - this.screen.wy : y + this.screen.scy;
      const tile = (useWindow ? winMap : bgMap)[(((ty & 255) >>> 3) * MAP_SIDE) + ((tx & 255) >>> 3)];
      const shade = this.bgEnabled ? this.backgroundPixel(tile, tx & 7, ty & 7) : 0;
      shades[y * WIDTH + x] = shade;
      const color = base[bgShade[shade]];
      const at = (y * WIDTH + x) * 4;
      pixels.set([color[0], color[1], color[2], 255], at);
    }
    if (!this.objEnabled) return pixels;
    for (let slot = 39; slot >= 0; slot--) {
      const oam = this.screen.oam(slot), left = oam.x - 8, top = oam.y - 16;
      if (left >= WIDTH || top >= HEIGHT || left <= -8 || top <= -8) continue;
      const palette = dmgShadeMapping((oam.attributes & 0x10) ? this.screen.obp1 : this.screen.obp0);
      for (let py = 0; py < 8; py++) for (let px = 0; px < 8; px++) {
        const x = left + px, y = top + py;
        if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) continue;
        const sx = oam.attributes & 0x20 ? 7 - px : px, sy = oam.attributes & 0x40 ? 7 - py : py;
        const shade = tilePixels(this.renderTiles.sprites, oam.tile, sx, sy);
        if (shade === 0) continue;
        if ((oam.attributes & 0x80) !== 0 && shades[y * WIDTH + x] !== 0) continue;
        const color = base[palette[shade]], at = (y * WIDTH + x) * 4;
        pixels.set([color[0], color[1], color[2], 255], at);
      }
    }
    return pixels;
  }
  private backgroundPixel(tile: number, x: number, y: number): number {
    if (tile === SPACE) return 0;
    if (tile < 0x31) {
      const source = this.frontTiles[tile];
      return source ? tilePixels(source.image, source.tile, x, y) : 0;
    }
    const source = this.bgTiles.get(tile);
    if (!source) throw new Error(`trade unmapped BG tile $${tile.toString(16)}`);
    return tilePixels(source.image, source.tile, x, y);
  }
}

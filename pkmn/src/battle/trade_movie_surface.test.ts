import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { PNG } from 'pngjs';
import { BattleState, POKEDEX_ORDER } from './battle_state';
import { textBgTransfer } from '../text/bg_transfer';
import { MOVE_ANIM } from './battle_move_anim';
import { playAnimation } from './battle_subanimation';
import { ID_GLYPH, NUMBER_GLYPH } from '../menus/menu_glyph_ids';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import type { BattleSfx } from './battle_audio';
import { loadTradeMovieAssets, TradeMovieSurface, type TradeBinaryDecoder } from './trade_movie_surface';
import type { PictureDecoder } from './battle_pictures';

const ROOT = resolve(__dirname, '../..');
const decode: PictureDecoder = async file => PNG.sync.read(readFileSync(resolve(ROOT, 'static', file)));
const binary: TradeBinaryDecoder = async file => Uint8Array.from(readFileSync(resolve(ROOT, 'static', file)));
const assets = await loadTradeMovieAssets([84, 9, 35], decode, binary); // Pikachu, Bulbasaur, Clefairy internal ids.
const fresh = () => new TradeMovieSurface(assets);
const pix = (rgba: Uint8ClampedArray, x: number, y: number) => [...rgba.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 4)];
const tileBytes = (image: { width: number; data: ArrayLike<number> }, tile: number): number[] => {
  const across = image.width / 8, out: number[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const at = ((Math.floor(tile / across) * 8 + y) * image.width + (tile % across) * 8 + x) * 4;
    for (let channel = 0; channel < 4; channel++) out.push(image.data[at + channel]);
  }
  return out;
};

describe('internal trade movie surface, source layouts', () => {
  it('commits explicit BG thirds and queued cable redraw only at their VBlank', () => {
    const s = fresh();
    s.putCpu(5, 0, NUMBER_GLYPH); s.putCpu(5, 6, ID_GLYPH);
    s.queueCpuThirdToBg(0, 0);
    expect(s.bgAt(0, 5, 0)).toBe(0x7f);
    s.vblank();
    expect(s.bgAt(0, 5, 0)).toBe(0x74); // trade font extra's № tile.
    expect(s.bgAt(0, 5, 6)).toBe(0x7f);
    s.queueCpuThirdToBg(0, 1); s.vblank();
    expect(s.bgAt(0, 5, 6)).toBe(0x73); // <ID> occupies $73.
    s.drawCableAcross(); s.queueCableOffscreen(0x94);
    expect(s.bgAt(1, 20, 4)).toBe(0x7f);
    s.clearCpu(); // RedrawRowOrColumn uses its source snapshot, not current wTileMap.
    s.vblank();
    expect(s.bgAt(1, 20, 4)).toBe(0x5e);
  });
  it('keeps the committed tile IDs exactly at source destinations', () => {
    const s = fresh();
    s.drawLeftGameboy('YELLOW');
    const ids = assets.gameBoyTilemap;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++)
      expect(s.cpuAt(5 + x, 3 + y)).toBe(ids[y * 6 + x]);
    expect(s.cpuAt(11, 4)).toBe(0x5d);
    expect(s.cpuAt(19, 4)).toBe(0x5e);
    expect(s.cpuAt(4, 12)).toBe('┌');
    expect(s.cpuAt(5, 14)).toBe('Y');
    s.drawRightGameboy('RICKY');
    for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++)
      expect(s.cpuAt(7 + x, 8 + y)).toBe(ids[y * 6 + x]);
    expect(s.cpuAt(14, 4)).toBe(0x5f);
    expect(s.cpuAt(14, 9)).toBe(0x60);
    expect(s.cpuAt(13, 9)).toBe(0x5d);
    expect(s.cpuAt(7, 2)).toBe('R');
    s.drawCableAcross();
    expect(Array.from({ length: 20 }, (_, x) => s.cpuAt(x, 4))).toEqual(Array(20).fill(0x5e));
    s.placeLinkCable();
    for (let y = 0; y < 3; y++) for (let x = 0; x < 12; x++)
      expect(s.cpuAt(6 + x, 2 + y)).toBe(assets.linkCableTilemap[y * 12 + x]);
  });

  it('separates CPU, BG0, BG1, the offscreen redraw and six-row VBlank thirds', () => {
    const s = fresh();
    s.drawCableAcross();
    expect(s.bgAt(1, 0, 4)).toBe(0x7f);
    s.copyCpuToBg(0);
    expect(s.bgAt(0, 0, 4)).toBe(0x5e);
    expect(s.bgAt(1, 0, 4)).toBe(0x7f);
    s.copyCableOffscreen(0x94); // dest row 4, column 20: 20 tiles wrap within that row.
    expect(s.bgAt(1, 20, 4)).toBe(0x5e);
    expect(s.bgAt(1, 7, 4)).toBe(0x5e);
    expect(s.bgAt(1, 0, 5)).toBe(0x7f);
    s.autoBgTransfer = true;
    s.autoDestination = 1;
    s.putCpu(1, 1, 0x31); s.putCpu(1, 7, 0x32); s.putCpu(1, 13, 0x33);
    s.vblank(); expect([s.bgAt(1, 1, 1), s.bgAt(1, 1, 7), s.bgAt(1, 1, 13)]).toEqual([0x31, 0x7f, 0x7f]);
    s.vblank(); expect(s.bgAt(1, 1, 7)).toBe(0x32);
    s.vblank(); expect(s.bgAt(1, 1, 13)).toBe(0x33);
    s.autoBgTransfer = false; s.putCpu(1, 1, 0x34); s.vblank(); expect(s.bgAt(1, 1, 1)).toBe(0x31);
  });

  it('renders BG and window maps independently with VBlank-latched scroll', () => {
    const s = fresh(); s.windowEnabled = false;
    s.putBg(1, 0, 0, 0x31); s.putBg(1, 1, 0, 0x32); s.putBg(0, 0, 0, 0x35);
    const base = s.render();
    expect(pix(base, 0, 0)).not.toEqual(pix(base, 8, 0));
    s.hSCX = 8;
    expect(pix(s.render(), 0, 0)).toEqual(pix(base, 0, 0));
    s.vblank(); expect(pix(s.render(), 0, 0)).toEqual(pix(base, 8, 0));
    s.windowEnabled = true; s.screen.wx = 7; s.screen.wy = 0;
    expect(s.render()).not.toEqual(base);
    s.windowEnabled = false;
  });

  it('loads flipped mon tile columns, source icon families and a 4+16 OAM circle', () => {
    const s = fresh();
    s.loadMonFront(84); // internal Pikachu -> dex 25
    expect([s.cpuAt(7, 2), s.cpuAt(8, 2), s.cpuAt(7, 3)]).toEqual([0, 7, 1]);
    s.writeCircledMon(84);
    expect(s.screen.shadowOam(0)).toEqual({ y: 0x10, x: 0x10, tile: 0x28, attributes: 0 });
    expect(s.screen.shadowOam(1)).toEqual({ y: 0x10, x: 0x18, tile: 0x28, attributes: 0x20 });
    expect(s.screen.shadowOam(4)).toEqual({ y: 0x08, x: 0x08, tile: 0x38, attributes: 0x10 });
    expect(s.screen.shadowOam(19)).toEqual({ y: 0x20, x: 0x20, tile: 0x38, attributes: 0x70 });
    s.vblank();
    expect(s.screen.oam(19)).toEqual(s.screen.shadowOam(19));
    s.cycleCircledMon();
    expect(s.screen.shadowOam(0).tile).toBe(0x68);
    expect(s.screen.shadowOam(4).tile).toBe(0x78);
    expect(s.screen.oam(0).tile).toBe(0x28);
    s.writeCircledMon(9); // internal Bulbasaur -> dex 1, symmetric narrow GRASS icon
    expect(s.screen.shadowOam(0).tile).toBe(0x1c);
    expect(s.screen.shadowOam(1).attributes).toBe(0x20);
    expect(s.screen.shadowOam(0).x).toBe(0x10);
    s.offsetCircledMon(-4, -10);
    expect(s.screen.shadowOam(0).x).toBe(0x0c);
    expect(s.screen.shadowOam(0).y).toBe(0x06);
    s.writeCircledMon(84); s.offsetCircledMon(0x54, 0x1c);
    expect(s.screen.shadowOam(0)).toEqual({ y: 0x2c, x: 0x64, tile: 0x28, attributes: 0 });
  });

  it('installs and alternates the source cable-ball tiles in four shadow OAM slots', () => {
    const s = fresh();
    s.writeBulge(0x60, 0x20, false);
    expect(s.screen.shadowOam(0)).toEqual({ y: 0x20, x: 0x60, tile: 0x7e, attributes: 0 });
    expect(s.screen.shadowOam(3)).toEqual({ y: 0x28, x: 0x68, tile: 0x7e, attributes: 0x60 });
    s.vblank(); s.writeBulge(0x64, 0x20, true);
    expect(s.screen.oam(0).tile).toBe(0x7e);
    expect(s.screen.shadowOam(0).tile).toBe(0x7f);
  });

  it('publishes the selected icon at its source copy headers within the 32-frame load', () => {
    const s = fresh(), complete = fresh();
    complete.installPartyIcon(84);
    const original = tileBytes(s.renderTiles.sprites, 0x28);
    s.copyPartySpriteHeader(84, 12); // preceding quadruped header.
    expect(tileBytes(s.renderTiles.sprites, 0x28)).toEqual(original);
    s.copyPartySpriteHeader(84, 13); // Pikachu first-frame header.
    expect(tileBytes(s.renderTiles.sprites, 0x28)).toEqual(tileBytes(complete.renderTiles.sprites, 0x28));
    s.copyPartySpriteHeader(84, 28); // Pikachu second-frame header.
    expect(tileBytes(s.renderTiles.sprites, 0x68)).toEqual(tileBytes(complete.renderTiles.sprites, 0x68));
  });

  it('copies front tile patterns in seven VBlanks before publishing CPU tile IDs', () => {
    const s = fresh(), complete = fresh();
    complete.loadMonFront(84);
    s.putBg(1, 0, 0, 24); complete.putBg(1, 0, 0, 24); // center of the 7x7 front.
    const tile = (surface: TradeMovieSurface) => {
      const pixels = surface.render(), out: number[] = [];
      for (let y = 0; y < 8; y++) out.push(...pixels.slice(y * 160 * 4, y * 160 * 4 + 8 * 4));
      return out;
    };
    const expected = tile(complete);
    expect(tile(s)).not.toEqual(expected);
    for (let start = 0; start < 24; start += 8) {
      s.queueFrontTiles(84, start, 8);
      s.vblank();
      expect(tile(s)).not.toEqual(expected);
      expect(s.cpuAt(7, 2)).toBe(' ');
    }
    s.queueFrontTiles(84, 24, 8); s.vblank();
    expect(tile(s)).toEqual(expected);
    for (let start = 32; start < 49; start += 8) {
      s.queueFrontTiles(84, start, Math.min(8, 49 - start)); s.vblank();
    }
    expect(s.cpuAt(7, 2)).toBe(' ');
    s.placeMonFrontTiles();
    expect(s.cpuAt(7, 2)).toBe(0);
    expect(s.cpuAt(13, 8)).toBe(48);
  });

  it('loads HELIX OBJ $08–$0b from Poké Ball source tiles 4–7', async () => {
    const internalOmanyte = POKEDEX_ORDER.indexOf(138) + 1;
    const a = await loadTradeMovieAssets([internalOmanyte], decode, binary);
    // PokeBallSprite is four tiles; its source's next four are FossilSprite.
    const s = new TradeMovieSurface(a), source = await decode('gfx/sprites/fossil.png');
    s.writeCircledMon(internalOmanyte);
    expect([0, 1, 2, 3].map(slot => s.screen.shadowOam(slot).tile)).toEqual([8, 9, 10, 11]);
    for (let index = 0; index < 4; index++)
      expect(tileBytes(s.renderTiles.sprites, 8 + index)).toEqual(tileBytes(source, index));
  });

  it('pauses automatic BG thirds during 05c1 CopyVideoData and resumes afterward', async () => {
    const s = fresh(), state = new BattleState(), data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
    const fx = (name: string, id: number): BattleSfx => ({ id, data: JSON.parse(readFileSync(resolve(ROOT, 'data/audio/sfx', name + '.json'), 'utf8')) });
    const host = s.subanimationHost(state, { play: () => true }, data, await decode('gfx/battle/move_anim_0.png'),
      fx('ball_poof', 0x93), fx('trade_machine', 0x98), fx('swap', 0xae));
    state.wAnimationID = 0xaa; state.hWhoseTurn = 0; state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; // finding 3.1.
    s.autoBgTransfer = true; s.autoDestination = 1; s.putCpu(1, 1, 0x31);
    const old = textBgTransfer.enabled, oldPortion = textBgTransfer.nextPortion;
    textBgTransfer.resetPortion();
    textBgTransfer.enabled = true;
    try {
      const program = playAnimation(state, host);
      for (let frame = 0; frame < 9; frame++) {
        expect(program.next().value).toBe('serviced');
        expect(textBgTransfer.enabled).toBe(false);
        s.vblank();
        expect(s.bgAt(1, 1, 1)).toBe(0x7f);
      }
      expect(program.next().value).toBe('serviced');
      expect(textBgTransfer.enabled).toBe(true);
      s.vblank();
      expect(s.bgAt(1, 1, 1)).toBe(0x31);
      for (const frame of program) { expect(frame).toBe('serviced'); s.vblank(); }
    } finally {
      textBgTransfer.resetPortion();
      for (let i = 0; i < oldPortion; i++) textBgTransfer.tick();
      textBgTransfer.enabled = old;
    }
  });

  it.each([0, 1, 2])('inherits the field BG transfer phase %i', phase => {
    const oldEnabled = textBgTransfer.enabled, oldPortion = textBgTransfer.nextPortion;
    textBgTransfer.enabled = true;
    textBgTransfer.resetPortion();
    for (let i = 0; i < phase; i++) textBgTransfer.tick();
    try {
      const s = fresh();
      s.autoBgTransfer = true; s.autoDestination = 1;
      for (let row = 0; row < 18; row++) s.putCpu(1, row, 0x31);
      s.vblank();
      expect(s.bgAt(1, 1, phase * 6 + 1)).toBe(0x31);
      expect(s.bgAt(1, 1, ((phase + 1) % 3) * 6 + 1)).toBe(0x7f);
      expect(textBgTransfer.nextPortion).toBe((phase + 1) % 3);
    } finally {
      textBgTransfer.resetPortion();
      for (let i = 0; i < oldPortion; i++) textBgTransfer.tick();
      textBgTransfer.enabled = oldEnabled;
    }
  });

  it('renders OBJ transparency and flip from the installed atlas, then restores icons after an atlas overwrite', () => {
    const s = fresh();
    s.screen.obp0 = 0xe4;
    expect(s.sgb).toBe(true); // finding 3.1: LoadSGB marks CGB for the SGB palette branch.
    const empty = s.render();
    s.writeBulge(16, 16, false); s.vblank();
    const shown = s.render();
    expect(shown).not.toEqual(empty);
    s.objEnabled = false; expect(s.render()).toEqual(empty);
    s.objEnabled = true;
    s.writeCircledMon(84);
    const withIcons = s.renderTiles.sprites;
    // A $31..$70 MoveAnimation copy overwrites the first bubble frame. The
    // next Trade_InitGameboyTransferGfx must restore the committed icon tiles.
    const changed = { ...withIcons, data: Uint8ClampedArray.from(withIcons.data) };
    const pixel = (0x38 % 16) * 8 * 4 + Math.floor(0x38 / 16) * 8 * 128 * 4;
    (changed.data as Uint8ClampedArray)[pixel] ^= 0xff;
    s.renderTiles.sprites = changed;
    s.installPartyIcon(84);
    expect(s.renderTiles.sprites).not.toBe(changed);
    expect(s.renderTiles.sprites.data[pixel]).toBe(withIcons.data[pixel]);
  });

  it('feeds 05c1 the same screen and OBJ atlas without a second copy', async () => {
    const s = fresh(), state = new BattleState(); state.wAnimationID = 0xaa; state.hWhoseTurn = 0;
    state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; // finding 3.1: trade animation commands use the CGB SGB branch.
    const data: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
    const fx = (name: string, id: number): BattleSfx => ({ id, data: JSON.parse(readFileSync(resolve(ROOT, 'data/audio/sfx', name + '.json'), 'utf8')) });
    const moves = await decode('gfx/battle/move_anim_0.png');
    s.hSCX = 37; s.hSCY = 9;
    const host = s.subanimationHost(state, { play: () => true }, data, moves, fx('ball_poof', 0x93), fx('trade_machine', 0x98), fx('swap', 0xae));
    expect([state.mem[0xffae], state.mem[0xffaf]]).toEqual([37, 9]);
    expect(host.screen).toBe(s.screen); expect(host.renderTiles).toBe(s.renderTiles);
    s.loadMonFront(84);
    let frames = 0;
    for (const frame of playAnimation(state, host)) { expect(frame).toBe('serviced'); s.vblank(); frames++; }
    expect(frames).toBe(45);
    expect(s.cpuAt(7, 2)).toBe(' ');
    expect(s.renderTiles.sprites).not.toBeUndefined();
    s.hSCX = 4;
    expect(state.mem[0xffae]).toBe(4);
    state.wAnimationID = 0xac;
    for (const frame of playAnimation(state, host)) { expect(frame).toBe('serviced'); s.vblank(); }
    expect(s.hSCX).toBe(196);
    expect(s.screen.scx).toBe(196);
  });
});

describe('trade asset failures', () => {
  it('rejects missing tilemaps, short graphics, invalid species and unmapped tile IDs', async () => {
    await expect(loadTradeMovieAssets([84], decode, async path => path.endsWith('game_boy.tilemap') ? new Uint8Array(1) : binary(path)))
      .rejects.toThrow('game_boy.tilemap');
    await expect(loadTradeMovieAssets([84], async path => path.endsWith('cable_ball.png')
      ? { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) } : decode(path), binary)).rejects.toThrow('cable_ball');
    await expect(loadTradeMovieAssets([0], decode, binary)).rejects.toThrow('trade species');
    const bad = { ...assets, gameBoyTilemap: Uint8Array.from(assets.gameBoyTilemap) };
    bad.gameBoyTilemap[0] = 0xf0;
    expect(() => new TradeMovieSurface(bad)).toThrow('unmapped tile');
  });
});

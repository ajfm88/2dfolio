import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { PNG } from 'pngjs';
import { BattleState } from './battle_state';
import { MOVE_ANIM } from './battle_move_anim';
import type { BattleSfx } from './battle_audio';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import type { TextPrograms } from '../rom/extractors/text_programs';
import { getNoTextDelay, setNoTextDelay } from '../text/text_flags';
import { loadTradeMovieAssets, TradeMovieSurface } from './trade_movie_surface';
import { createPokemon, getMonsterNames, loadBattleData } from './data';
import { POKEDEX_ORDER } from './battle_state';
import { inGameTrade, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from '../in_game_trades';
import { loadBattleMoveData } from './battle_move_data';
import { decodeBattleText } from './battle_text_codec';
import {
  TRADE_MOVIE_FUNCTIONS, TradeMovieProgram, tradeMovieAnimationPort, tradeMovieTextPort,
  type TradeMovieInput, type TradeMoviePorts,
} from './trade_movie';

const ROOT = resolve(__dirname, '../..');
const decode = async (file: string) => PNG.sync.read(readFileSync(resolve(ROOT, 'static', file)));
const binary = async (file: string) => Uint8Array.from(readFileSync(resolve(ROOT, 'static', file)));
const assets = await loadTradeMovieAssets([84, 9], decode, binary);
const animations: BattleAnimationData = JSON.parse(readFileSync(resolve(ROOT, 'data/battle_animations.json'), 'utf8'));
const programs: TextPrograms = JSON.parse(readFileSync(resolve(ROOT, 'data/text_programs.json'), 'utf8')).programs;
const fx = (name: string, id: number): BattleSfx => ({ id, data: JSON.parse(readFileSync(resolve(ROOT, 'data/audio/sfx', name + '.json'), 'utf8')) });
const input: TradeMovieInput = {
  playerMon: { species: 84, name: 'PIKACHU', otName: 'YELLOW', otId: 12345 },
  enemyMon: { species: 9, name: 'BULBASAUR', otName: 'RICKY', otId: 23456 },
  playerTrainerName: 'YELLOW', enemyTrainerName: 'RICKY', options: 0x36,
};

function rig(movieAssets = assets, movieInput = input) {
  const surface = new TradeMovieSurface(movieAssets), state = new BattleState(), events: string[] = [], paletteAtAnimation: number[] = [];
  surface.hSCX = 37; surface.hSCY = 19;
  state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; // finding 3.1: LoadSGB selects the SGB animation palette on CGB.
  const host = surface.subanimationHost(state, { play: sound => { events.push(`animation-sfx:${sound.id}`); return true; } },
    animations, PNG.sync.read(readFileSync(resolve(ROOT, 'static/gfx/battle/move_anim_0.png'))),
    fx('ball_poof', 0x93), fx('trade_machine', 0x98), fx('swap', 0xae));
  const text = tradeMovieTextPort(surface, programs, {
    buttons: () => 0, speed: () => 1, soundFinished: () => true, beep: () => {},
    playSound: name => events.push(`text-sfx:${name}`),
  });
  const ports: TradeMoviePorts = {
    frame: () => surface.vblank(),
    setOptions: value => { state.wOptions = value; events.push(`options:${value}`); },
    animation: (id, options) => { paletteAtAnimation.push(surface.screen.obp0); events.push(`anim:${id}:${options}`); return tradeMovieAnimationPort(surface, state, host)(id, options); },
    cry: function* (species, options) { events.push(`cry:${species}:${options}`); yield 'serviced'; yield 'serviced'; },
    sound: (id, options) => events.push(`sound:${id}:${options}`),
    text: (request, options) => { events.push(`text:${request.program}:${options}`); return text(request, options); },
    textPrograms: programs,
  };
  return { surface, state, events, paletteAtAnimation, ports, movie: new TradeMovieProgram(surface, movieInput, ports) };
}

function finish(movie: TradeMovieProgram): number {
  for (let i = 0; i < 4000; i++) {
    const step = movie.advance();
    if (step.kind === 'done') return i;
  }
  throw new Error('trade movie did not finish');
}

it('runs the real pending movie for every used Yellow trade with its front copies and cry species', async () => {
  await Promise.all([loadBattleData(), loadBattleMoveData(), loadInGameTrades()]);
  const used = [0, 1, 3, 5, 7, 8, 9];
  const species = used.flatMap(index => {
    const row = inGameTradeOffer(index).row;
    return [row.giveSpecies, row.receiveSpecies];
  });
  const committed = await loadTradeMovieAssets(species, decode, binary);
  const names = getMonsterNames();
  for (const index of used) {
    restoreCompletedTradeFlags();
    const row = inGameTradeOffer(index).row;
    const party = [createPokemon(POKEDEX_ORDER[row.giveSpecies - 1], 10)!];
    const tx = inGameTrade(index, party, 0);
    expect(tx.next().value).toEqual({ kind: 'ConnectCable' });
    const movieStep = tx.next();
    expect(movieStep.value).toMatchObject({ kind: 'TradeAnimation' });
    if (movieStep.done || movieStep.value.kind !== 'TradeAnimation') throw new Error('missing pending trade');
    const pending = movieStep.value;
    const toMovieMon = (mon: typeof pending.given) => ({ species: mon.species,
      name: names[mon.species]!, otName: decodeBattleText(mon.otName, 0), otId: mon.otId });
    const actualInput: TradeMovieInput = { playerMon: toMovieMon(pending.given),
      enemyMon: toMovieMon(pending.received), playerTrainerName: 'YELLOW',
      enemyTrainerName: decodeBattleText(pending.linkEnemyTrainerName, 0), options: 0x36 };
    const r = rig(committed, actualInput);
    const copy = vi.spyOn(r.surface, 'queueFrontTiles');
    finish(r.movie);
    expect(r.movie.result).toEqual({ completed: true, action: 'resumePendingTrade' });
    expect(r.events.filter(e => e.startsWith('cry:'))).toEqual([
      `cry:${row.giveSpecies}:48`, `cry:${row.receiveSpecies}:48`,
    ]);
    expect(copy.mock.calls.map(([id]) => id)).toEqual([
      ...Array(7).fill(row.giveSpecies), ...Array(7).fill(row.receiveSpecies),
    ]);
    copy.mockRestore();
  }
  restoreCompletedTradeFlags();
});

describe('internal clock trade movie, standalone 16-function program', () => {
  it('uses the committed text commands, RAM names and explicit player name on the movie tilemap', () => {
    const surface = new TradeMovieSurface(assets);
    const text = tradeMovieTextPort(surface, programs, {
      buttons: () => 0, speed: () => 1, soundFinished: () => true, beep: () => {}, playSound: () => {},
    });
    const run = text({ program: 'TradeForText', bindings: {
      stringBuffer: 'PIKACHU', nameBuffer: 'BULBASAUR', linkEnemyTrainerName: 'RICKY',
    }, playerName: 'ASH', noDelay: true }, 0x30);
    let frames = 0;
    for (const frame of run) { expect(frame).toBe('serviced'); surface.vblank(); frames++; }
    expect(frames).toBe(3); // PrintText's box Delay3, not letter delays.
    expect(Array.from({ length: 8 }, (_, x) => surface.cpuAt(x + 1, 14)).join('')).toBe("For ASH's");
    expect(Array.from({ length: 7 }, (_, x) => surface.cpuAt(x + 1, 16)).join('')).toBe('PIKACHU');
  });
  it('runs the source table once, prints all six committed programs, and restores registers after cleanup', () => {
    setNoTextDelay(false);
    const r = rig(), initialParty = r.state.mem.slice(0xd16b, 0xd1a2);
    expect(r.movie.options).toBe(0x30);
    expect([r.surface.hSCX, r.surface.hSCY]).toEqual([0, 0]);
    finish(r.movie);
    expect(r.movie.functionEntries).toEqual(TRADE_MOVIE_FUNCTIONS);
    expect(r.movie.framesByFunction[0]).toBe(0);
    expect(r.movie.framesByFunction[1]).toBe(243); // BG0, ClearScreen, seven front tiles, ten, slide, 80, animations, cry.
    expect(r.movie.framesByFunction[2]).toBe(17); // BG0 three thirds, cable ten, SCX one, tilemap three.
    expect(r.movie.framesByFunction[4]).toBe(243); // Thirty headers plus both BALL terminal VBlanks.
    expect(r.movie.framesByFunction[5]).toBe(100);
    expect(r.movie.framesByFunction[6]).toBe(3);
    expect(r.movie.framesByFunction[7]).toBe(340); // PrintText Delay3, 200, 50, 77 slide, 10.
    expect(r.movie.framesByFunction[8]).toBe(166); // Two PrintText Delay3 and two 80s.
    expect(r.movie.framesByFunction[9]).toBe(303);
    expect(r.movie.framesByFunction[10]).toBe(243);
    expect(r.movie.framesByFunction[13]).toBe(296); // Tilt, clear/copy, seven front tiles, poof, cry, 100, TakeCare.
    expect(r.movie.framesByFunction[14]).toBe(100);
    expect(r.movie.framesByFunction[15]).toBe(0);
    expect(r.events.filter(e => e.startsWith('anim:'))).toEqual([
      'anim:173:48', 'anim:170:48', 'anim:171:48', 'anim:172:48', 'anim:173:48',
    ]);
    // finding 3.1: LoadSGB's SGB palette is installed before the first three attacks; the movie resets OBP0 before the last two.
    expect(r.paletteAtAnimation).toEqual([0xf0, 0xf0, 0xf0, 0xe4, 0xe4]);
    expect(r.events.filter(e => e.startsWith('cry:'))).toEqual(['cry:84:48', 'cry:9:48']);
    expect(r.events.filter(e => e.startsWith('text:'))).toEqual([
      'text:TradeWentToText:48', 'text:TradeForText:48', 'text:TradeSendsText:48',
      'text:TradeWavesFarewellText:48', 'text:TradeTransferredText:48', 'text:TradeTakeCareText:48',
    ]);
    expect(r.events.filter(e => e.startsWith('sound:SFX_HEAL_HP'))).toHaveLength(2);
    expect(r.events.filter(e => e.startsWith('sound:SFX_TINK'))).toHaveLength(15);
    expect([r.surface.hSCX, r.surface.hSCY, r.movie.options]).toEqual([37, 19, 0x36]);
    expect(r.state.wOptions).toBe(0x36);
    expect(r.events.filter(e => e.startsWith('options:'))).toEqual(['options:48', 'options:54']);
    expect(getNoTextDelay()).toBe(false);
    expect(r.movie.result).toEqual({ completed: true, action: 'resumePendingTrade' });
    expect(r.movie.advance()).toEqual({ kind: 'idle' });
    expect(r.state.mem.slice(0xd16b, 0xd1a2)).toEqual(initialParty);
  });

  it('keeps trade animations enabled when the saved battle-animation option is OFF', () => {
    const r = rig(assets, { ...input, options: 0xb6 });
    expect(r.movie.options).toBe(0x30); // TradeAnimCommon masks wOptions to SOUND_MASK.
    finish(r.movie);
    expect(r.events.filter(e => e.startsWith('anim:'))).toEqual([
      'anim:173:48', 'anim:170:48', 'anim:171:48', 'anim:172:48', 'anim:173:48',
    ]);
    expect(r.events.filter(e => e.startsWith('options:'))).toEqual(['options:48', 'options:182']);
    expect(r.state.wOptions).toBe(0xb6);
  });

  it('copies each reveal front in seven eight-tile batches with auto BG transfer paused', () => {
    const r = rig(), copies: { species: number; start: number; count: number; beforeFrame: number;
      auto: boolean; cpu: unknown }[] = [];
    const copy = r.surface.queueFrontTiles.bind(r.surface);
    r.surface.queueFrontTiles = (species, start, count) => {
      copies.push({ species, start, count, beforeFrame: r.movie.frameCount,
        auto: r.surface.autoBgTransfer, cpu: r.surface.cpuAt(7, 2) });
      copy(species, start, count);
    };
    finish(r.movie);
    expect(copies.map(c => c.species)).toEqual([...Array(7).fill(84), ...Array(7).fill(9)]);
    for (const group of [copies.slice(0, 7), copies.slice(7)]) {
      expect(group.map(c => c.start)).toEqual([0, 8, 16, 24, 32, 40, 48]);
      expect(group.map(c => c.count)).toEqual([8, 8, 8, 8, 8, 8, 1]);
      expect(group.map(c => c.beforeFrame - group[0].beforeFrame)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect(group.every(c => c.auto === false && c.cpu === ' ')).toBe(true);
    }
  });

  it('exposes source frame boundaries, first bulge tile and initially offset circled OAM', () => {
    const r = rig();
    let copyFrame = 0, checkedBulge = false, checkedCircle = false;
    for (let i = 0; i < 1200; i++) {
      const step = r.movie.advance();
      if (step.kind !== 'frame') break;
      if (step.functionIndex === 1 && !copyFrame) {
        copyFrame = step.frame;
        expect(r.surface.bgAt(0, 5, 0)).not.toBe(0x7f);
        expect(r.surface.bgAt(0, 5, 7)).toBe(0x7f);
      }
      if (step.functionIndex === 1 && r.movie.framesByFunction[1] === 3) {
        // trade2.asm's three <NEXT> lines put OT/ on row 4 and <ID>№ on row 6.
        expect([r.surface.bgAt(0, 5, 4), r.surface.bgAt(0, 5, 6),
          r.surface.bgAt(0, 6, 6)]).toEqual([0x8e, 0x73, 0x74]);
      }
      if (step.functionIndex === 1 && [7, 13].includes(r.movie.framesByFunction[1])) {
        // CopyVideoData owns seven serviced VBlanks before CopyUncompressedPicToHL.
        expect(r.surface.autoBgTransfer).toBe(false);
        expect(r.surface.cpuAt(7, 2)).toBe(' ');
      }
      if (step.functionIndex === 1 && r.movie.framesByFunction[1] === 14) {
        expect(r.surface.autoBgTransfer).toBe(true);
        expect(r.surface.cpuAt(7, 2)).toBe(0);
      }
      if (step.functionIndex === 3 && r.surface.screen.oam(0).tile === 0x7f && !checkedBulge) {
        checkedBulge = true;
        expect(r.surface.screen.oam(0).x).toBe(0x60);
        expect(r.surface.screen.oam(0).y).toBe(0x20);
      }
      if (step.functionIndex === 4 && r.surface.screen.oam(0).tile === 0x28 && !checkedCircle) {
        checkedCircle = true;
        expect(r.surface.screen.oam(0).x).toBe(0x64);
        expect(r.surface.screen.oam(0).y).toBe(0x2c);
      }
      if (checkedBulge && checkedCircle) break;
    }
    expect(copyFrame).toBeGreaterThan(0);
    expect(checkedBulge).toBe(true);
    expect(checkedCircle).toBe(true);
    finish(r.movie);
  });

  it('fails at entry for missing assets, unsupported ports and absent committed text children', () => {
    const r = rig();
    const make = (surface: TradeMovieSurface, changedInput: TradeMovieInput = input,
      ports: TradeMoviePorts = r.ports) => new TradeMovieProgram(surface, changedInput, ports);
    expect(() => make(r.surface, { ...input, enemyMon: { ...input.enemyMon, species: 0 } })).toThrow('trade species');
    expect(() => make(new TradeMovieSurface({ ...assets, icons: new Map() }))).toThrow('missing front or party icon');
    expect(() => make(r.surface, input, { ...r.ports, cry: undefined as never })).toThrow('missing cry port');
    expect(() => make(r.surface, input, { ...r.ports, text: undefined as never })).toThrow('missing text port');
    const missing = { ...programs }; delete missing._TradeForText;
    expect(() => make(r.surface, input, { ...r.ports, textPrograms: missing })).toThrow('_TradeForText');
    const untouched = new TradeMovieSurface(assets);
    untouched.hSCX = 37; untouched.hSCY = 19;
    expect(() => make(untouched, { ...input, enemyMon: { ...input.enemyMon, species: 0 } })).toThrow();
    expect([untouched.hSCX, untouched.hSCY, getNoTextDelay()]).toEqual([37, 19, false]);
    expect([r.surface.hSCX, r.surface.hSCY]).toEqual([0, 0]);
    finish(r.movie);
  });
});

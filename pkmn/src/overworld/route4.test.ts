import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapData } from '../core/types';
import { frameNow, host, loadMainBattleRig, mon, resetMainBattleRig, tick, until, world } from '../test/main_battle_rig';
import * as audio from '../audio';
import { getMapPalette } from '../renderer/palettes';
import { getTextProgramData } from '../text/program_data';
import { getTextHandler, getTextScript } from '../story/text_handlers';
import { getActiveScript } from '../script/script_controller';
import { MapDialogue } from '../text/map_dialogue';
import { TRAINER_MAPS } from './map_trainers';
import { escapeRopeDestination } from './escape_rope';
import { getMapScript, hasFlag } from '../events';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { inSpriteWindow } from './sprite_visibility';
import { trainerEngages } from './trainer_sight';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8'));
const live = host as typeof host & {
  handleBlackoutWarp(): void;
  beginEscapeRope(): void;
};

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => vi.restoreAllMocks());

describe('B1 checkpoint-01 Route 4 and Mt. Moon Pokécenter', () => {
  it.each(['ViridianPokecenter', 'PewterPokecenter', 'MtMoonPokecenter'])(
    '%s uses the same live nurse, receptionist and Chansey interaction paths', async center => {
      const data = map(center);
      const nurse = data.npcs.find(n => n.id === 'nurse')!;
      const receptionist = data.npcs.find(n => n.sprite === 'link_receptionist')!;
      const chansey = data.npcs.find(n => n.sprite === 'chansey')!;
      const baseline = map('PewterPokecenter');
      expect(receptionist.dialogue).toBe('Welcome to the\nCable Club!');
      expect(nurse.dialogue).toBe(baseline.npcs.find(n => n.id === 'nurse')!.dialogue);
      expect(chansey.dialogue).toBe(baseline.npcs.find(n => n.sprite === 'chansey')!.dialogue);

      const shown = vi.spyOn(MapDialogue.prototype, 'show');
      await world(center, 11, 3);
      host.player.direction = 'up';
      until(() => host.state === 'textbox', () => ['a'], 200);
      expect(shown).toHaveBeenCalledWith('Welcome to the\nCable Club!', expect.any(Object));
      shown.mockClear();

      resetMainBattleRig();
      await world(center, 3, 2, []);
      host.player.direction = 'up';
      tick();
      until(() => host.state === 'script', () => ['a'], 200);
      expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'PokemonCenterWelcomeText' });
      expect(shown).not.toHaveBeenCalled();

      resetMainBattleRig();
      await world(center, 4, 2, []);
      host.player.direction = 'up';
      tick();
      until(() => host.state === 'script', () => ['a'], 200);
      expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
    });

  it('extracts both headers, reciprocal Route 3 connection, cartridge warps, signs and hidden events', () => {
    const route = map('Route4'), center = map('MtMoonPokecenter');
    expect([route.width, route.height, route.tileset, route.borderBlock]).toEqual([45, 9, 'OVERWORLD', 0x2c]);
    expect(route.connections).toEqual([{ direction: 'south', mapName: 'Route3', offset: -25 },
      { direction: 'east', mapName: 'CeruleanCity', offset: -4 }]);
    expect(map('Route3').connections).toContainEqual({ direction: 'north', mapName: 'Route4', offset: 25 });
    expect(route.warps).toEqual([
      { x: 11, y: 5, destMap: 'MtMoonPokecenter', destWarpId: 0 },
      { x: 18, y: 5, destMap: 'MtMoon1F', destWarpId: 0 },
      { x: 24, y: 5, destMap: 'MtMoonB1F', destWarpId: 7 },
    ]);
    expect(route.signs.map(s => [s.textId, s.x, s.y])).toEqual([[4, 12, 5], [5, 17, 7], [6, 27, 7]]);
    expect(route.hiddenEvents).toEqual([{ x: 40, y: 3, item: 'GREAT_BALL', flag: 'HIDDEN_ITEM_ROUTE_4_GREAT_BALL' }]);
    expect([center.width, center.height, center.tileset]).toEqual([7, 4, 'POKECENTER']);
    expect(center.warps).toEqual([{ x: 3, y: 7, destMap: 'Route4', destWarpId: 0 },
      { x: 4, y: 7, destMap: 'Route4', destWarpId: 0 }]);
    expect(center.connections).toEqual([]);
    expect(center.hiddenEvents).toEqual([
      { x: 0, y: 4, facing: 'left', program: 'MtMoonPokecenterBenchGuyText',
        text: expect.stringContaining('store them') },
      { x: 13, y: 3, scriptId: 'POKECENTER_PC', facing: 'up' },
    ]);
  });

  it('preserves object order, Lass header and sight 3, TM04, and scripted salesman', () => {
    const route = map('Route4'), center = map('MtMoonPokecenter');
    expect(route.npcs.map(n => [n.id, n.textId])).toEqual([
      ['cooltrainer_f1', 1], ['cooltrainer_f2', 2], ['tm_whirlwind', 3],
    ]);
    expect(route.npcs[0]).toMatchObject({ x: 9, y: 8, movement: 'walk' });
    expect(route.npcs[1]).toMatchObject({ x: 63, y: 3, direction: 'right', trainerClass: 'LASS',
      trainerParty: 3, sightRange: 3 });
    expect(route.npcs[2]).toMatchObject({ x: 57, y: 3, object: true, item: 'TM04' });
    expect(center.npcs.map(n => [n.id, n.textId])).toEqual([
      ['nurse', 1], ['youngster', 2], ['gentleman', 3], ['magikarp_salesman', 4],
      ['clipboard', 5], ['link_receptionist', 6], ['chansey', 7],
    ]);
    expect(center.npcs[3].dialogue).toBe('');
    expect(TRAINER_MAPS.has('Route4')).toBe(true);
  });

  it('binds every pointer and registers the Magikarp salesman handler (checkpoint-02b)', () => {
    const calls = getTextProgramData().textPointers;
    expect(calls.Route4_TextPointers).toEqual([
      { call: 'text', program: 'Route4CooltrainerF1Text' }, { call: 'handler' }, { call: 'handler' },
      { call: 'text', program: 'PokeCenterSignText' },
      { call: 'text', program: 'Route4MtMoonSignText' }, { call: 'text', program: 'Route4SignText' },
    ]);
    expect(calls.MtMoonPokecenter_TextPointers).toEqual([
      { call: 'script', script: 'pokecenterNurse' },
      { call: 'text', program: 'MtMoonPokecenterYoungsterText' },
      { call: 'text', program: 'MtMoonPokecenterGentlemanText' }, { call: 'handler' },
      { call: 'text', program: 'MtMoonPokecenterClipboardText' },
      { call: 'script', script: 'cableClubReceptionist' }, { call: 'handler' },
    ]);
    expect(getTextScript('pokecenterNurse')).toBeDefined();
    expect(getTextScript('cableClubReceptionist')).toBeUndefined();
    expect(getTextHandler('MtMoonPokecenter', 7)).toBeDefined();
    expect(getTextHandler('MtMoonPokecenter', 4)).toBeDefined();
  });

  it('dispatches Chansey and the live Magikarp salesman through the center interaction', async () => {
    await world('MtMoonPokecenter', 4, 2);
    host.player.direction = 'up';
    until(() => host.state === 'script', () => ['a'], 200);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'playCry', species: 0x28 });
    await world('MtMoonPokecenter', 10, 7, []);
    host.overworldDeps().npcs.find(n => n.data.id === 'magikarp_salesman')!.data.movement = 'stay'; // he walks; face him where he stands
    host.player.direction = 'up';
    until(() => host.state === 'script', () => frameNow() % 8 < 4 ? ['a'] : [], 200);
    expect(getActiveScript()?.commands).toContainEqual({ type: 'printText', program: 'MagikarpSalesman.IGotADealText' });
  });

  it('loads both songs and route palette, and exposes three safe debug destinations', async () => {
    const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent');
    await world('Route4', 11, 6);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('routes3');
    expect(getMapPalette('Route4')).toBe('ROUTE');
    await world('MtMoonPokecenter', 3, 6, []);
    tick();
    expect(music.mock.calls.map(c => c[0])).toContain('pokecenter');
    expect(getMapPalette('MtMoonPokecenter')).toBe('ROUTE');
    const debug = readFileSync('src/debug.ts', 'utf8');
    for (const pos of ['{ x: 11, y: 6 }', '{ x: 24, y: 6 }']) expect(debug).toContain(pos);
    expect(debug).toContain("map: 'MtMoonPokecenter'");
  });

  it('walks the Route 3 north connection and Route 4 south connection through main', async () => {
    await world('Route3', 59, 0);
    host.player.direction = 'up';
    for (let i = 0; i < 80 && host.state !== 'transition'; i++) tick(['up']);
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route4');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([9, 17]);
    await world('Route4', 9, 17, []);
    host.player.direction = 'down';
    for (let i = 0; i < 80 && host.state !== 'transition'; i++) tick(['down']);
    for (let i = 0; i < 80 && host.state === 'transition'; i++) await Promise.resolve();
    expect(host.gameMap.mapData?.name).toBe('Route3');
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([59, 0]);
  });

  it('starts the Lass battle through main with her LASS party 4 and saves script 2', async () => {
    await world('Route4', 64, 3);
    until(() => host.state === 'battle');
    expect(host.session!.state.mem[0xd058]).toBe(getTrainerClass('LASS')!.id + 200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(4);
    expect(getMapScript('Route4')).toBe(2);
  });

  it('wins the real Lass battle and marks her beaten in Route 4', async () => {
    const lead = mon(6, 100);
    lead.moves = [{ id: 'FLAMETHROWER', pp: 15, maxPp: 15 }];
    await world('Route4', 64, 3, [lead]);
    const lass = host.overworldDeps().npcs.find(n => n.data.id === 'cooltrainer_f2')!;
    const press = () => frameNow() % 4 === 0 ? ['a' as const] : [];
    until(() => host.state === 'battle', press);
    const session = host.session!;
    until(() => host.state !== 'battle', press);
    expect(session.textLog).toContainEqual({ label: 'TrainerEndBattleText', complete: true });
    expect(lass.data.defeated).toBe(true);
  });

  it('picks up TM04 through the map interaction and hides its object', async () => {
    await world('Route4', 56, 3);
    host.player.direction = 'right';
    until(() => host.bag.getCount('TM04') === 1, () => ['a'], 1200);
    expect(host.overworldDeps().npcs.find(n => n.data.id === 'tm_whirlwind')?.hidden).toBe(true);
  });

  it('picks up the hidden Great Ball through the map interaction and sets its flag', async () => {
    await world('Route4', 40, 4);
    host.player.direction = 'up';
    until(() => hasFlag('HIDDEN_ITEM_ROUTE_4_GREAT_BALL'), () => ['a'], 1200);
    expect(host.bag.getCount('GREAT_BALL')).toBe(1);
  });

  it.each([['MtMoon1F', 18], ['MtMoonB1F', 24]] as const)(
    'enters %s from its Route 4 door', async (name, x) => {
      await world('Route4', x, 6);
      host.player.direction = 'up';
      for (let i = 0; i < 80 && host.gameMap.mapData?.name === 'Route4'; i++) { tick(['up']); await Promise.resolve(); }
      for (let i = 0; i < 80 && host.state !== 'overworld'; i++) { tick(); await Promise.resolve(); }
      expect(host.gameMap.mapData?.name).toBe(name);
      expect(host.state).toBe('overworld');
    });

  it('checks the Lass against each ledge hop midpoint', async () => {
    await world('Route4', 11, 6);
    const lass = map('Route4').npcs[1];
    let hops = 0;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 90; x++)
      for (const [direction, dx, dy] of [['down', 0, 1], ['left', -1, 0], ['right', 1, 0]] as const) {
        if (!host.gameMap.isLedge(x * 2, y * 2, direction)) continue;
        hops++;
        const seen = (px: number, py: number) => trainerEngages({
          x: (0x40 + (lass.x - px) * 16) & 255, y: (0x3c + (lass.y - py) * 16) & 255,
          facing: lass.direction!, engageDistance: lass.sightRange! * 16,
          onScreen: inSpriteWindow(lass.x, lass.y, px, py),
        });
        if (seen(x + dx, y + dy)) expect(seen(x, y), `hop ${x},${y} ${direction}`).toBe(true);
      }
    expect(hops).toBeGreaterThan(0);
  });

  it('records the center door as Route 4 and sends Escape Rope and whiteout to (11,6)', async () => {
    await world('MtMoonPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    expect(escapeRopeDestination({ destMap: 'Route4', destWarpId: 0 })).toEqual({ destMap: 'Route4', stepPos: { x: 11, y: 6 } });
    vi.spyOn(audio, 'isAudioFadingOut').mockReturnValue(false);
    live.handleBlackoutWarp();
    await host.finishFade();
    expect([host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY]).toEqual(['Route4', 11, 6]);
    expect(hasFlag('HIDDEN_ITEM_ROUTE_4_GREAT_BALL')).toBe(false);
  });

  it('uses the healed Mt. Moon center as the real Escape Rope destination', async () => {
    await world('MtMoonPokecenter', 3, 5);
    host.overworldDeps().onPokecenterHeal?.();
    await world('DiglettsCave', 5, 6, []);
    live.beginEscapeRope();
    for (let i = 0; i < 750 && host.state !== 'overworld'; i++) {
      tick();
      await Promise.resolve();
    }
    expect([host.state, host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY])
      .toEqual(['overworld', 'Route4', 11, 6]);
  });
});

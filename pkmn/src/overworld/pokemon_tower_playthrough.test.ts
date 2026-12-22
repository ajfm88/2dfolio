import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { readFileSync } from 'node:fs';
import { A, POKEDEX_ORDER, isGhostBattle } from '../battle/battle_state';
import { decodeBattleText } from '../battle/battle_text_codec';
import { BattleAudio } from '../battle/battle_audio';
import { getTrainerClass } from '../battle';
import { W_TRAINER_NO } from '../battle/battle_trainer_party';
import { getMove, getSpecies } from '../battle/data';
import { isOwned, isSeen } from '../pokedex_state';
import { isCry } from '../audio/sfx_modifiers';
import { getActiveScript, getScriptGbFade, isScriptGbFadeWhiteHeld } from '../script/script_controller';
import { hasFlag } from '../events';
import { joyIgnore } from '../input/joy_ignore';
import { getMapPalette } from '../renderer/palettes';
import { noBattles } from './no_battles';
import { IN_PURIFIED_ZONE } from '../story/pokemon_tower_5f';
import { BEAT_GHOST_MAROWAK } from '../story/pokemon_tower_6f';
import { host, loadMainBattleRig, resetMainBattleRig, frameNow, mon, row, tick, until, world } from '../test/main_battle_rig';
import { pinOverworldRandom, unpinOverworldRandom } from '../test/overworld_random_pin';
import { isObjectHidden, TOGGLE } from './toggleable_objects';
import { trainerEngages } from './trainer_sight';
import type { Direction, MapData } from '../core/types';
import type { TextBox } from '../text';

const map = (name: string): MapData => JSON.parse(readFileSync(`data/maps/${name}.json`, 'utf8')) as MapData;
const pressA = (): import('../core').GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const holdA = (): import('../core').GameButton[] => frameNow() % 8 < 4 ? ['a'] : [];
function tap(button: 'a' | 'right' | 'left' | 'up' | 'down' | 'b'): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]);
  for (let frame = 0; frame < 3; frame++) tick();
}
function battleMenuCursor(session: NonNullable<typeof host.session>): { x: number; y: number } | null {
  for (const y of [14, 16]) for (const x of [9, 15]) {
    const tile = session.screen.at(x, y);
    if (tile === '\u25b6' || tile === '\u25b8') return { x, y };
  }
  return null;
}
function selectBattleMenuOption(option: 'fight' | 'item' | 'pkmn' | 'run'): void {
  const session = host.session!;
  const target = { fight: { x: 9, y: 14 }, item: { x: 9, y: 16 }, pkmn: { x: 15, y: 14 }, run: { x: 15, y: 16 } }[option];
  until(() => !!battleMenuCursor(session) && !session.video.textBox.active && session.state.mem[A.hJoy7] !== 1, pressA, 10000);
  for (let count = 0; count < 2; count++) {
    const cursor = battleMenuCursor(session)!;
    if (cursor.y !== target.y) tap(target.y > cursor.y ? 'down' : 'up');
    else if (cursor.x !== target.x) tap(target.x > cursor.x ? 'right' : 'left');
    else break;
  }
  until(() => {
    const cursor = battleMenuCursor(session);
    return cursor?.x === target.x && cursor.y === target.y;
  }, () => [], 20);
  tap('a');
}
async function startWalkingGhost(party = [mon()]): Promise<NonNullable<typeof host.session>> {
  pinOverworldRandom(0);
  await world('PokemonTower3F', 4, 8, party);
  host.player.direction = 'down';
  until(() => host.state === 'battle', () => ['down'], 10000);
  const session = host.session!;
  until(() => session.textLog.some(text => text.label === 'GhostCantBeIDdText'), pressA, 10000);
  until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
  expect(isGhostBattle(session.state)).toBe(true);
  return session;
}
const strong = () => {
  const lead = mon(25, 100);
  lead.moves = [{ id: 'EARTHQUAKE', pp: 10, maxPp: 10 }];
  return lead;
};
const attacker = (id: string) => {
  const move = getMove(id);
  if (!move) throw new Error(`missing move ${id}`);
  const lead = mon(25, 100);
  lead.moves = [{ id, pp: move.pp, maxPp: move.pp }];
  return lead;
};
const towers = [
  { map: 'PokemonTower3F', id: 'channeler1', party: 4, species: 'Gastly', x: 12, y: 3, facing: 'left', sight: 2, exact: [10, 3], beyond: [9, 3] },
  { map: 'PokemonTower3F', id: 'channeler2', party: 5, species: 'Gastly', x: 9, y: 8, facing: 'down', sight: 3, exact: [9, 11], beyond: [9, 12] },
  { map: 'PokemonTower3F', id: 'channeler3', party: 7, species: 'Gastly', x: 10, y: 13, facing: 'down', sight: 2, exact: [10, 15], beyond: [10, 16] },
  { map: 'PokemonTower4F', id: 'channeler1', party: 8, species: 'Gastly', x: 5, y: 10, facing: 'right', sight: 2, exact: [7, 10], beyond: [8, 10] },
  { map: 'PokemonTower4F', id: 'channeler2', party: 9, species: 'Gastly', x: 15, y: 7, facing: 'down', sight: 2, exact: [15, 9], beyond: [15, 10] },
  { map: 'PokemonTower4F', id: 'channeler3', party: 11, species: 'Gastly', x: 14, y: 12, facing: 'left', sight: 2, exact: [12, 12], beyond: [11, 12] },
  { map: 'PokemonTower5F', id: 'channeler2', party: 13, species: 'Haunter', x: 17, y: 7, facing: 'left', sight: 2, exact: [15, 7], beyond: [14, 7] },
  { map: 'PokemonTower5F', id: 'channeler3', party: 15, species: 'Gastly', x: 14, y: 3, facing: 'left', sight: 3, exact: [11, 3], beyond: [10, 3] },
  { map: 'PokemonTower5F', id: 'channeler4', party: 16, species: 'Gastly', x: 6, y: 10, facing: 'right', sight: 2, exact: [8, 10], beyond: [9, 10] },
  { map: 'PokemonTower5F', id: 'channeler5', party: 17, species: 'Haunter', x: 9, y: 16, facing: 'right', sight: 2, exact: [11, 16], beyond: [12, 16] },
  { map: 'PokemonTower6F', id: 'channeler1', party: 18, species: 'Gastly', x: 12, y: 10, facing: 'right', sight: 3, exact: [15, 10], beyond: [16, 10] },
  { map: 'PokemonTower6F', id: 'channeler2', party: 19, species: 'Gastly', x: 9, y: 5, facing: 'down', sight: 3, exact: [9, 8], beyond: [9, 9] },
  { map: 'PokemonTower6F', id: 'channeler3', party: 20, species: 'Gastly', x: 16, y: 5, facing: 'left', sight: 2, exact: [14, 5], beyond: [13, 5] },
] as const;

beforeAll(() => loadMainBattleRig());
beforeEach(() => resetMainBattleRig());
afterEach(() => { unpinOverworldRandom(); vi.restoreAllMocks(); });

describe('D2 Tower main-loop coverage', () => {
  it('runs the step-in ghost encounter before the 5F zone sets NO_BATTLES', async () => {
    pinOverworldRandom(0);
    await world('PokemonTower5F', 9, 8, [strong()]);
    host.player.direction = 'right';
    until(() => host.state === 'battle', () => ['right'], 10000);
    expect([noBattles(), hasFlag(IN_PURIFIED_ZONE)]).toEqual([false, false]);
    unpinOverworldRandom(); // allow the held entry step to finish after the encounter is run from
    selectBattleMenuOption('run');
    until(() => host.state !== 'battle', pressA, 10000);
    for (let frame = 0; frame < 3000 && !noBattles(); frame++) tick(['right', ...holdA()]);
    expect(noBattles(), JSON.stringify({ state: host.state, map: host.gameMap.mapData?.name,
      step: [host.player.mapStepX, host.player.mapStepY], inZone: hasFlag(IN_PURIFIED_ZONE), script: getActiveScript()?.commands?.[getActiveScript()!.index] }))
      .toBe(true);
    until(() => host.state === 'overworld' && !getActiveScript(), holdA, 10000);
    expect([hasFlag(IN_PURIFIED_ZONE), noBattles()]).toEqual([true, true]);
  });

  it('heals HP, status and PP once in the live 5F zone and draws all six white-fade phases', async () => {
    pinOverworldRandom(255);
    const injured = mon();
    injured.currentHp = 1; injured.status = 'PSN'; injured.moves[0]!.pp = 0;
    const live = host as typeof host & { textBox: TextBox };
    const printed: string[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      originalPrint(source, options);
    });
    await world('PokemonTower5F', 10, 8, [injured]);
    const fades: { direction: string; elapsed: number }[] = [];
    let heldWhiteFrames = 0;
    let started = false;
    for (let frame = 0; frame < 3000; frame++) {
      tick(holdA());
      if (noBattles() || getActiveScript()) started = true;
      const fade = getScriptGbFade();
      if (fade?.palette === 'white') fades.push({ direction: fade.direction, elapsed: fade.elapsed });
      if (isScriptGbFadeWhiteHeld()) heldWhiteFrames++;
      if (started && host.state === 'overworld' && !getActiveScript()) break;
    }
    expect([injured.currentHp, injured.status, injured.moves[0]!.pp]).toEqual([injured.maxHp, null, injured.moves[0]!.maxPp]);
    expect([noBattles(), hasFlag(IN_PURIFIED_ZONE), printed]).toEqual([true, true, ['PokemonTower5FPurifiedZoneText']]);
    expect(fades).toEqual([
      ...Array.from({ length: 24 }, (_, i) => ({ direction: 'out', elapsed: i })),
      ...Array.from({ length: 24 }, (_, i) => ({ direction: 'in', elapsed: i })),
    ]);
    expect(heldWhiteFrames).toBeGreaterThanOrEqual(6);
    expect(host.state).toBe('overworld');
  });

  it('starts the 6F Marowak at level 30, RUN walks RIGHT without step hooks, and DOLL takes the result-zero branch', async () => {
    pinOverworldRandom(255);
    const live = host as typeof host & { textBox: TextBox };
    const printed: string[] = [];
    const originalPrint = live.textBox.print.bind(live.textBox);
    vi.spyOn(live.textBox, 'print').mockImplementation((source, options) => {
      if ('program' in source) printed.push(source.program);
      originalPrint(source, options);
    });
    const poisonedLead = strong();
    poisonedLead.currentHp = 80; poisonedLead.status = 'PSN';
    const hpBeforePush = poisonedLead.currentHp;
    await world('PokemonTower6F', 10, 16, [poisonedLead]);
    host.player.direction = 'up';
    until(() => host.state === 'battle', pressA, 10000);
    const first = host.session!;
    expect([first.state.wCurOpponent, first.state.wCurEnemyLevel, printed]).toEqual([0x91, 30, ['PokemonTower6FBeGoneText']]);
    host.ow.stepCounter = 0;
    const stepsBeforeRun = host.ow.stepCounter;
    selectBattleMenuOption('run');
    until(() => host.state !== 'battle', pressA, 10000);
    until(() => host.state === 'overworld' && !getActiveScript() && host.player.mapStepX === 11, holdA, 10000);
    expect([host.player.mapStepX, host.player.mapStepY, host.player.direction, host.ow.stepCounter,
      host.playerParty[0]!.currentHp, host.playerParty[0]!.status, joyIgnore(), hasFlag(BEAT_GHOST_MAROWAK)])
      .toEqual([11, 16, 'right', stepsBeforeRun, hpBeforePush, 'PSN', 'none', false]);

    // The cartridge clears the simulated-input joypad mask before its three-frame Delay3.
    for (let frame = 0; frame < 100 && host.player.mapStepX !== 10; frame++) tick(['left']);
    expect([host.player.mapStepX, host.player.mapStepY]).toEqual([10, 16]);
    host.bag.items = [{ id: 'POKE_DOLL', count: 1 }];
    until(() => host.state === 'battle', pressA, 10000);
    const second = host.session!;
    expect([second.state.wCurOpponent, second.state.wCurEnemyLevel]).toEqual([0x91, 30]);
    selectBattleMenuOption('item');
    until(() => second.state.mem[A.hJoy7] === 1, () => [], 1000);
    for (let frame = 0; frame < 24; frame++) tick();
    tap('a');
    until(() => host.state !== 'battle', pressA, 10000);
    until(() => host.state === 'overworld' && !getActiveScript(), holdA, 10000);
    expect([hasFlag(BEAT_GHOST_MAROWAK), host.player.mapStepX, host.player.mapStepY, host.player.direction,
      host.bag.getCount('POKE_DOLL'), printed.slice(-2)]).toEqual([
      true, 10, 16, 'left', 0,
      ['PokemonTower6FGhostWasCubonesMotherText', 'PokemonTower6FSoulWasCalmedText'],
    ]);
  });

  it.each(towers)('$map $id sight ends at its ROM range and its map header is a trainer map', (t) => {
    const npc = map(t.map).npcs.find(n => n.id === t.id)!;
    const sight = (x: number, y: number) => trainerEngages({
      x: (0x40 + (npc.x - x) * 16) & 255,
      y: (0x3c + (npc.y - y) * 16) & 255,
      facing: npc.direction as 'up' | 'down' | 'left' | 'right',
      engageDistance: npc.sightRange! * 16,
      onScreen: true,
    });
    expect([npc.trainerParty, npc.sightRange]).toEqual([t.party, t.sight]);
    expect(sight(t.exact[0], t.exact[1])).toBe(true);
    expect(sight(t.beyond[0], t.beyond[1])).toBe(false);
  });

  it.each(towers)('$map $id starts, wins, saves and reads the Channeler after text through main', async t => {
    const play = vi.spyOn(BattleAudio.prototype, 'play');
    const toward: Direction = t.facing === 'left' ? 'right' : t.facing === 'right' ? 'left' : 'up';
    await world(t.map, t.exact[0], t.exact[1], [strong()]);
    host.player.direction = toward;
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? [toward, 'a'] : [], 10000);
    const session = host.session!;
    const species = getSpecies(t.species)!;
    const dex = species.id;
    until(() => session.state.wIsInBattle === 2
      && session.textLog.some(text => text.label === 'TrainerWantsToFightText' && text.complete)
      && session.screen.frontSlot(0)?.picture === `front/${dex}`, pressA, 10000);
    const trainer = getTrainerClass('CHANNELER')!;
    expect([session.state.wCurOpponent, session.state.mem[W_TRAINER_NO], session.state.wIsInBattle])
      .toEqual([trainer.id + 200, t.party + 1, 2]);
    expect(isGhostBattle(session.state)).toBe(false);
    expect([POKEDEX_ORDER[session.state.wEnemyMonSpecies - 1], session.state.wEnemyMonType1, session.state.wEnemyMonType2])
      .toEqual([dex, 8, 3]);
    const trainerMoves = species.startMoves.map(id => getMove(id)!.id);
    expect(Array.from(session.state.mem.slice(A.wEnemyMonMoves, A.wEnemyMonMoves + 4)).filter(Boolean))
      .toEqual(trainerMoves);
    let sawExpectedSpecies = false;
    for (let frame = 0; frame < 40000 && host.state === 'battle'; frame++) {
      tick(pressA());
      if (session.screen.frontSlot(0)?.picture === `front/${dex}`) sawExpectedSpecies = true;
    }
    expect(host.state).not.toBe('battle');
    expect(sawExpectedSpecies, JSON.stringify({ picture: session.screen.frontSlot(0)?.picture, species: session.state.wEnemyMonSpecies,
      logs: session.textLog.map(text => text.label) })).toBe(true);
    expect(play.mock.calls.some(([sound]) => isCry(sound.id))).toBe(true);
    expect(session.textLog.find(text => text.label === 'TrainerEndBattleText')?.complete).toBe(true);
    expect(map(t.map).npcs.find(n => n.id === t.id)?.endBattleText).toBeTruthy();
    expect(host.overworldDeps().npcs.find(n => n.data.id === t.id)?.data.defeated).toBe(true);
    until(() => host.state === 'overworld' && !getActiveScript(), () => [], 2000);

    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    const beaten = host.overworldDeps().npcs.find(n => n.data.id === t.id)!;
    expect(beaten.data.defeated).toBe(true);
    const talkX = t.x + (t.facing === 'left' ? -1 : t.facing === 'right' ? 1 : 0);
    const talkY = t.y + (t.facing === 'down' ? 1 : 0);
    await host.handleWarpLoad(t.map, 0, { x: talkX, y: talkY });
    await host.finishFade();
    host.state = 'overworld'; host.ow.doorExitStep = false; host.ow.justWarped = false;
    host.ow.encounterCooldown = 0; host.player.direction = toward;
    const live = host as typeof host & { textBox: TextBox };
    const shown = vi.spyOn(live.textBox, 'show');
    until(() => shown.mock.calls.length > 0, () => frameNow() % 8 < 4 ? ['a'] : [], 600);
    expect(shown.mock.calls[0]?.[0]).toBe(beaten.data.afterBattleText);
    for (let frame = 0; frame < 600; frame++) tick(frameNow() % 8 < 4 ? ['b'] : []);
    expect(host.state).toBe('overworld');
  });

  it('walks into a real 3F ghost encounter, identifies the ghost screen without a cry, and records the real species seen', async () => {
    pinOverworldRandom(0);
    const play = vi.spyOn(BattleAudio.prototype, 'play');
    await world('PokemonTower3F', 4, 8, [mon()]);
    host.player.direction = 'down';
    until(() => host.state === 'battle', () => ['down'], 10000);
    const session = host.session!;
    until(() => session.textLog.some(text => text.label === 'GhostCantBeIDdText'), pressA, 10000);
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    expect(isGhostBattle(session.state)).toBe(true);
    expect(session.state.frontPic).toBe('ghost');
    expect(POKEDEX_ORDER[session.state.wEnemyMonSpecies - 1]).toBe(92);
    expect(session.textLog.map(text => text.label)).toEqual(expect.arrayContaining(['EnemyAppearedText', 'GhostCantBeIDdText']));
    expect(play.mock.calls.some(([sound]) => sound.id >= 0x14 && sound.id < 0x41)).toBe(false);
    expect(session.state.mem[A.wPokedexSeen + ((92 - 1) >> 3)] & (1 << ((92 - 1) & 7))).not.toBe(0);
  });

  it.each([
    ['TACKLE', 'DoesntAffectMonText', "doesn't affect", false],
    ['SUBMISSION', 'DoesntAffectMonText', "doesn't affect", false],
    ['EARTHQUAKE', 'SuperEffectiveText', 'super effective', true],
  ] as const)('%s resolves against a real Channeler Gastly through main', async (move, label, phrase, damages) => {
    const t = towers[0]!;
    await world(t.map, t.exact[0], t.exact[1], [attacker(move)]);
    const live = host as typeof host & { defeatedTrainers: Set<string> };
    live.defeatedTrainers.delete(`${t.map}:${t.id}`);
    host.overworldDeps().npcs.find(npc => npc.data.id === t.id)!.data.defeated = false;
    host.player.direction = 'right';
    until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['right', 'a'] : [], 10000);
    const session = host.session!;
    until(() => session.state.wIsInBattle === 2 && row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    expect([POKEDEX_ORDER[session.state.wEnemyMonSpecies - 1], session.state.wEnemyMonType1, session.state.wEnemyMonType2]).toEqual([92, 8, 3]);
    const hp = session.state.wEnemyMonHP;
    tap('a'); // FIGHT
    tap('a'); // the sole selected move
    until(() => session.textLog.some(text => text.label === label), pressA, 10000);
    // AdjustDamageForMoveType sets wMoveMissed when the damage becomes 0. Read it as the text opens: the enemy's turn clears it.
    expect([session.state.hWhoseTurn, session.state.wMoveMissed]).toEqual([0, damages ? 0 : 1]);
    expect(session.textLog.filter(text => text.label === 'UsedMoveText')).toHaveLength(1); // the first attack, not a later random miss
    until(() => session.textLog.some(text => text.label === label && text.complete), pressA, 10000);
    expect(session.state.wEnemyMonHP < hp).toBe(damages);
    expect([14, 16, 17].map(y => row(y)).join(' ').replace(/[^A-Z0-9' ]/gi, ' ').replace(/\s+/g, ' ').toLowerCase())
      .toContain(phrase);
  });

  it.each(['LICK', 'CONFUSE_RAY', 'NIGHT_SHADE'] as const)(
    'executes the level-23 Channeler Gastly\'s %s through main and prints its move name', async move => {
      const t = towers[0]!;
      const species = getSpecies('Gastly')!;
      const available = [...species.startMoves, ...species.learnset.filter(entry => entry.level <= 23).map(entry => entry.move)];
      expect(available).toContain(move);
      const moveData = getMove(move)!;
      const moveNames = JSON.parse(readFileSync('data/move_names.json', 'utf8')) as Record<string, string>;
      await world(t.map, t.exact[0], t.exact[1], [attacker(move)]);
      const live = host as typeof host & { defeatedTrainers: Set<string> };
      live.defeatedTrainers.delete(`${t.map}:${t.id}`);
      host.overworldDeps().npcs.find(npc => npc.data.id === t.id)!.data.defeated = false;
      host.player.direction = 'right';
      until(() => host.state === 'battle', () => frameNow() % 4 === 0 ? ['right', 'a'] : [], 10000);
      const session = host.session!;
      until(() => session.state.wIsInBattle === 2 && row(14).includes('FIGHT') && !session.video.textBox.active
        && session.screen.frontSlot(0)?.picture === 'front/92', pressA, 10000);
      expect(session.state.mem[A.wBattleMonMoves]).toBe(moveData.id);
      tap('a'); // FIGHT
      for (let frame = 0; frame < 8; frame++) tick();
      tap('a'); // choose the single move
      for (let frame = 0; frame < 30 && !session.video.textBox.isWaitingForInput; frame++) tick();
      expect(host.state).toBe('battle');
      expect(session.state.wPlayerUsedMove).toBe(moveData.id);
      expect([14, 16, 17].map(y => row(y)).join(' ').replace(/[^A-Z0-9' ]/gi, ' ').replace(/\s+/g, ' ').toLowerCase())
        .toContain(moveNames[move]!.toLowerCase());
    });

  it('FIGHT scares the player and ghost without HP or PP changes, then RUN always escapes', async () => {
    pinOverworldRandom(0);
    await world('PokemonTower3F', 4, 8, [mon()]);
    host.player.direction = 'down';
    until(() => host.state === 'battle', () => ['down'], 10000);
    const session = host.session!;
    until(() => session.textLog.some(text => text.label === 'GhostCantBeIDdText'), pressA, 10000);
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    const before = { playerHp: session.state.wBattleMonHP, enemyHp: session.state.wEnemyMonHP,
      pp: [...session.state.mem.slice(A.wBattleMonPP, A.wBattleMonPP + 4)] };
    tap('a'); // FIGHT with the first move.
    until(() => session.textLog.some(text => text.label === 'GetOutText' && text.complete)
      && session.textLog.some(text => text.label === 'ScaredText' && text.complete)
      && row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    expect(session.textLog.map(text => text.label)).toEqual(expect.arrayContaining(['ScaredText', 'GetOutText']));
    expect([session.state.wBattleMonHP, session.state.wEnemyMonHP,
      [...session.state.mem.slice(A.wBattleMonPP, A.wBattleMonPP + 4)]]).toEqual([before.playerHp, before.enemyHp, before.pp]);
    until(() => session.screen.at(15, 14) === '\u25b6', () => frameNow() % 4 === 0 ? ['right'] : [], 2000);
    until(() => session.screen.at(15, 16) === '\u25b6', () => frameNow() % 4 === 0 ? ['down'] : [], 2000);
    until(() => host.state !== 'battle', pressA, 10000);
    expect(session.textLog.map(text => text.label)).toContain('GotAwayText');
    expect(host.state).not.toBe('battle');
    expect(isSeen(92)).toBe(true);
  });

  it.each([
    ['SLP', 'FastAsleepText'], ['FRZ', 'IsFrozenText'],
  ] as const)('%s status handling takes precedence over the ghost scared text through main', async (status, label) => {
    const lead = mon(); lead.status = status;
    if (status === 'SLP') lead.sleepTurns = 3;
    const session = await startWalkingGhost([lead]);
    const pp = session.state.mem[A.wBattleMonPP];
    selectBattleMenuOption('fight');
    tap('a'); // Select TACKLE; status handling runs before the ghost FIGHT branch.
    until(() => session.textLog.some(text => text.label === label && text.complete), pressA, 10000);
    expect(session.textLog.map(text => text.label)).toContain(label);
    expect(session.textLog.map(text => text.label)).not.toContain('ScaredText');
    expect(session.state.mem[A.wBattleMonPP]).toBe(pp);
  });

  it.each([['POKE_BALL', 4], ['GREAT_BALL', 4], ['ULTRA_BALL', 3], ['MASTER_BALL', 3]] as const)(
    'a %s thrown at a walked-in ghost is dodged: the picture slides, the text prints, the screen returns, the ghost acts', async (ball, block) => {
      host.bag.items = [{ id: ball, count: 2 }];
      const session = await startWalkingGhost();
      const picture = () => Array.from({ length: 7 }, (_, y) => Array.from({ length: 8 }, (_, i) => session.screen.at(11 + i, y)));
      const shifted = (cells: ReturnType<typeof picture>, by: number) =>
        cells.map(line => line.map((_, i) => line[Math.max(0, i - by)]));
      for (let frame = 0; frame < 24; frame++) tick();
      const before = picture();
      const steps: { at: number; cells: ReturnType<typeof picture> }[] = [];
      const write = BattleAudio.prototype.writeSweep;
      vi.spyOn(BattleAudio.prototype, 'writeSweep').mockImplementation(function (this: BattleAudio, value) {
        expect(value).toBe(0x08);
        steps.push({ at: frameNow(), cells: picture() });
        write.call(this, value);
      });
      selectBattleMenuOption('item');
      until(() => session.state.mem[A.hJoy7] === 1, () => [], 1000);
      for (let frame = 0; frame < 24; frame++) tick();
      tap('a');
      until(() => session.textLog.some(text => text.label === 'ItemUseBallText00'), () => [], 2000);
      expect(steps.map(step => step.cells)).toEqual([1, 2, 3].map(by => shifted(before, by)));
      expect(steps.slice(1).map((step, i) => step.at - steps[i].at)).toEqual([block, block]);
      for (let frame = 0; frame < 60; frame++) tick();
      expect(picture()).toEqual(shifted(before, 3)); // nothing redraws it while the text is up
      until(() => session.textLog.some(text => text.label === 'GetOutText'), pressA, 2000);
      expect(picture()).toEqual(before); // UseBagItem's LoadScreenTilesFromBuffer1, before the ghost's turn
      until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 2000);
      expect(session.state.mem[A.wNumBagItems + 2]).toBe(1); // one of the two balls is gone
      expect(session.textLog.map(text => text.label)).not.toContain('ScaredText');
    });

  it.each(['LICK', 'CONFUSE_RAY', 'NIGHT_SHADE'] as const)('a Channeler\'s Gastly uses %s on the player', async move => {
    const t = towers[0];
    await world(t.map, t.exact[0], t.exact[1], [attacker('TACKLE')]);
    host.player.direction = 'right';
    until(() => host.state === 'battle', pressA, 10000);
    const session = host.session!;
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    session.state.mem.fill(0, A.wEnemyMonMoves, A.wEnemyMonMoves + 4);
    session.state.mem[A.wEnemyMonMoves] = getMove(move)!.id; // its only move now
    const name = (JSON.parse(readFileSync('data/move_names.json', 'utf8')) as Record<string, string>)[move];
    until(() => row(14).includes('Enemy GASTLY') && row(16).includes(`used ${name}!`), holdA, 4000);
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active, pressA, 10000);
    expect(session.state.wEnemyUsedMove).toBe(getMove(move)!.id);
  });

  it.each(towers)('$map $id: standing at the range starts the battle; one square further does not', async t => {
    const away: Direction = t.facing;
    const unbeaten = () => { // earlier tests beat her, and the rig keeps that between tests
      (host as typeof host & { defeatedTrainers: Set<string> }).defeatedTrainers.delete(`${t.map}:${t.id}`);
      host.overworldDeps().npcs.find(npc => npc.data.id === t.id)!.data.defeated = false;
    };
    await world(t.map, t.beyond[0], t.beyond[1], [strong()]);
    unbeaten();
    host.player.direction = away;
    for (let frame = 0; frame < 300; frame++) tick();
    expect([host.state, getActiveScript()]).toEqual(['overworld', null]);
    await world(t.map, t.exact[0], t.exact[1], [strong()]);
    unbeaten();
    host.player.direction = away; // not facing her, so only her sight can start it
    until(() => host.state === 'battle', pressA, 2000);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(t.party + 1);
  });

  it('uses a POKÉ DOLL on a walked-in Tower ghost through the live item menu', async () => {
    host.bag.items = [{ id: 'POKE_DOLL', count: 1 }];
    const session = await startWalkingGhost();
    selectBattleMenuOption('item');
    until(() => session.state.mem[A.hJoy7] === 1, () => [], 1000);
    for (let frame = 0; frame < 24; frame++) tick();
    tap('a'); // The only item is the Doll.
    until(() => host.state !== 'battle', pressA, 10000);
    expect(session.textLog.map(text => text.label)).toContain('ItemUseText00');
    expect(host.bag.getCount('POKE_DOLL')).toBe(0);
    expect(host.state).toBe('battle_return');
  });

  it('switches and uses a POTION against a walked-in ghost, which takes its turn after both choices', async () => {
    const first = mon(25, 80); first.currentHp = first.maxHp - 30;
    const second = mon(19, 80); second.currentHp = second.maxHp - 30;
    host.bag.items = [{ id: 'POTION', count: 1 }];
    const session = await startWalkingGhost([first, second]);
    const ghostTurnCount = () => session.textLog.filter(text => text.label === 'GetOutText' && text.complete).length;

    selectBattleMenuOption('pkmn');
    until(() => session.foreground === 'party', pressA, 10000);
    for (let frame = 0; frame < 24; frame++) tick();
    tap('down'); tap('a'); // Switch to the second party member.
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active && session.foreground === 'battle', pressA, 10000);
    const afterSwitch = ghostTurnCount();
    expect(session.state.wPlayerMonNumber).toBe(1);
    expect(afterSwitch).toBeGreaterThan(0); // the ghost acted after the switch.

    selectBattleMenuOption('item');
    until(() => session.state.mem[A.hJoy7] === 1, () => [], 1000);
    for (let frame = 0; frame < 24; frame++) tick();
    tap('a'); // Select the Potion.
    until(() => session.foreground === 'partyItem', pressA, 10000);
    for (let frame = 0; frame < 24; frame++) tick();
    const activeHpBeforePotion = session.state.readBE(A.wPartyMons + 44 + 1);
    tap('a'); // Use it on the still injured second party member.
    until(() => row(14).includes('FIGHT') && !session.video.textBox.active && session.foreground === 'battle', pressA, 10000);
    expect(session.state.readBE(A.wPartyMons + 44 + 1)).toBeGreaterThan(activeHpBeforePotion);
    expect(session.state.mem[A.wNumBagItems]).toBe(0);
    expect(ghostTurnCount()).toBeGreaterThan(afterSwitch); // the ghost acted after the Potion too.
  });

  it('a Silph Scope in the bag reveals the same wild Gastly as a normal battle', async () => {
    pinOverworldRandom(0);
    await world('PokemonTower3F', 4, 8, [mon()]);
    host.bag.add('SILPH_SCOPE');
    host.player.direction = 'down';
    until(() => host.state === 'battle', () => ['down'], 10000);
    const session = host.session!;
    until(() => session.textLog.some(text => text.label === 'WildMonAppearedText' && text.complete), pressA, 10000);
    expect(host.bag.getCount('SILPH_SCOPE')).toBe(1);
    expect(isGhostBattle(session.state)).toBe(false);
    expect(session.state.frontPic).toBe('mon');
    expect(session.textLog.map(text => text.label)).not.toContain('GhostCantBeIDdText');
  });

  it('a scoped Tower Gastly keeps its real identity and can be caught through main', async () => {
    pinOverworldRandom(0);
    await world('PokemonTower3F', 4, 8, [mon()]);
    host.bag.items = [{ id: 'MASTER_BALL', count: 1 }, { id: 'SILPH_SCOPE', count: 1 }];
    host.player.direction = 'down';
    until(() => host.state === 'battle', () => ['down'], 10000);
    const session = host.session!;
    until(() => session.textLog.some(text => text.label === 'WildMonAppearedText' && text.complete), pressA, 10000);
    expect([isGhostBattle(session.state), POKEDEX_ORDER[session.state.wEnemyMonSpecies - 1],
      decodeBattleText(session.state.mem, A.wEnemyMonNick), session.screen.frontSlot(0)?.picture,
      session.textLog.map(text => text.label).includes('GhostCantBeIDdText')])
      .toEqual([false, 92, 'GASTLY', 'front/92', false]);

    selectBattleMenuOption('item');
    until(() => session.state.mem[A.hJoy7] === 1, () => [], 1000);
    for (let frame = 0; frame < 24; frame++) tick();
    tap('a');
    until(() => session.textLog.some(text => text.label === 'ItemUseBallText05' && text.complete), pressA, 10000);
    until(() => isOwned(92), pressA, 10000);
    expect([isOwned(92), session.state.quantityInBag(1), session.state.quantityInBag(0x48)])
      .toEqual([true, 0, 1]);
    expect(session.textLog.map(text => text.label)).toContain('ItemUseBallText05');
  });

  it.each([
    ['PokemonTower3F', 12, 2, 'up', 'ESCAPE_ROPE', 4, TOGGLE.POKEMON_TOWER_3F_ITEM],
    ['PokemonTower4F', 12, 11, 'up', 'ELIXER', 4, TOGGLE.POKEMON_TOWER_4F_ITEM_1],
    ['PokemonTower4F', 9, 11, 'up', 'AWAKENING', 5, TOGGLE.POKEMON_TOWER_4F_ITEM_2],
    ['PokemonTower4F', 12, 15, 'down', 'HP_UP', 6, TOGGLE.POKEMON_TOWER_4F_ITEM_3],
    ['PokemonTower5F', 6, 13, 'down', 'NUGGET', 6, TOGGLE.POKEMON_TOWER_5F_ITEM],
    ['PokemonTower6F', 6, 9, 'up', 'RARE_CANDY', 4, TOGGLE.POKEMON_TOWER_6F_ITEM_1],
    ['PokemonTower6F', 14, 13, 'down', 'X_ACCURACY', 5, TOGGLE.POKEMON_TOWER_6F_ITEM_2],
  ] as const)('picks up %s item %s exactly once and restores its hidden toggle after reload', async (mapName, x, y, facing, item, objectId, toggle) => {
    await world(mapName, x, y, []);
    host.player.direction = facing;
    const check = vi.spyOn(host.player, 'checkInteraction');
    for (let frame = 0; frame < 100 && host.bag.getCount(item) === 0; frame++) tick(holdA());
    expect(host.bag.getCount(item), JSON.stringify({ mapName, item, player: [host.player.x, host.player.y, host.player.tileX, host.player.tileY],
      facing: host.player.getFacingTile(), busy: host.player.isBusy, interacted: host.ow.interactedNpc?.data.id,
      calls: check.mock.results.map(result => result.type === 'return' ? result.value : String(result.value)),
      npcs: host.overworldDeps().npcs.map(n => [n.data.id, n.tileX, n.tileY, n.hidden]), state: host.state }))
      .toBe(1);
    expect(isObjectHidden(mapName, objectId)).toBe(true);
    until(() => host.state === 'overworld' && !getActiveScript(), pressA, 10000);
    const previous = globalThis.localStorage;
    let saved: string | null = null;
    globalThis.localStorage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
      removeItem: () => { saved = null; }, clear: () => { saved = null; }, key: () => null, length: 0 } as Storage;
    try { host.writeSave(); host.reset(); await host.loadSavedGame(); } finally { globalThis.localStorage = previous; }
    expect(host.bag.getCount(item)).toBe(1);
    expect(isObjectHidden(mapName, objectId)).toBe(true);
    expect(toggle).toBeGreaterThan(0);
  });

  it('a full bag leaves the 3F Escape Rope visible and can take it after one slot opens', async () => {
    await world('PokemonTower3F', 12, 2, []);
    host.bag.items = [{ id: 'POTION', count: 99 }, ...Array.from({ length: 19 }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }))];
    host.player.direction = 'up';
    const live = host as typeof host & { textBox: TextBox };
    for (let frame = 0; frame < 100 && !live.textBox.active; frame++) tick(holdA());
    expect(live.textBox.active).toBe(true);
    expect(host.bag.items).toHaveLength(20);
    expect(isObjectHidden('PokemonTower3F', 4)).toBe(false);
    host.bag.items.pop();
    for (let i = 0; i < 8; i++) tick(i % 8 < 4 ? ['b'] : []);
    host.player.direction = 'up';
    for (let frame = 0; frame < 100 && host.bag.getCount('ESCAPE_ROPE') === 0; frame++) tick(holdA());
    expect(host.bag.getCount('ESCAPE_ROPE')).toBe(1);
    expect(isObjectHidden('PokemonTower3F', 4)).toBe(true);
  });

  it('the encounter levels in the two wild tables are reachable and the first 3F encounter uses the Tower palette', async () => {
    for (const floor of ['PokemonTower3F', 'PokemonTower4F']) {
      const wild = JSON.parse(readFileSync(`data/wild/${floor}.json`, 'utf8')) as { grassRate: number; grass: { pokemon: string; level: number }[] };
      expect(wild.grassRate).toBe(10);
      expect(wild.grass.map(e => [e.pokemon, e.level])).toEqual([
        ['GASTLY', 20], ['GASTLY', 21], ['GASTLY', 22], ['GASTLY', 23],
        ['GASTLY', 24], ['GASTLY', 19], ['GASTLY', 18], ['GASTLY', 25],
        ['HAUNTER', 20], ['HAUNTER', 25],
      ]);
    }
    for (const [floor, cuboneLevel] of [['PokemonTower5F', 20], ['PokemonTower6F', 22]] as const) {
      const wild = JSON.parse(readFileSync(`data/wild/${floor}.json`, 'utf8')) as { grassRate: number; grass: { pokemon: string; level: number }[] };
      expect(wild.grassRate).toBe(15);
      expect(wild.grass.map(e => [e.pokemon, e.level])).toEqual([
        ['GASTLY', 22], ['GASTLY', 23], ['GASTLY', 24], ['GASTLY', 25], ['GASTLY', 26], ['GASTLY', 21],
        ['CUBONE', cuboneLevel], ['GASTLY', 27], ['HAUNTER', 22], ['HAUNTER', 27],
      ]);
    }
    expect(getMapPalette('PokemonTower3F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower4F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower5F')).toBe('GRAYMON');
    expect(getMapPalette('PokemonTower6F')).toBe('GRAYMON');
    for (const species of ['Gastly', 'Haunter']) {
      expect(getSpecies(species)?.startMoves).toEqual(['LICK', 'CONFUSE_RAY', 'NIGHT_SHADE']);
      expect(getSpecies(species)?.learnset.filter(move => move.level <= 25)).toEqual([]);
    }
  });
});

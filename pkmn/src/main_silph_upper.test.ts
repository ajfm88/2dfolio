// G1 checkpoint-03: the live Silph Co. upper floors and shared elevator.
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import { setRivalName, setRivalStarter } from './core/player_state';
import type { Direction, GameButton } from './core';
import { restoreFlags, hasFlag, getMapScript } from './events';
import { BAG_ITEM_CAPACITY } from './items';
import { getMapMusic } from './main';
import { getOwnedList, getSeenList, restorePokedex } from './pokedex_state';
import { getMapPalette, getPaletteColors } from './renderer/palettes';
import { dmgShadeMapping } from './renderer/palette_shades';
import { gbFadeTriple } from './overworld/gb_fade';
import { getActiveScript, getScriptGbFade, isScriptGbFadeWhiteHeld } from './script/script_controller';
import { TextBox } from './text/textbox';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, world, mon, output, gameLoopFrame, resetGameLoopClock } from './test/main_battle_rig';
import { joyIgnore } from './input/joy_ignore';
import { SILPH_CO_DOORS } from './overworld/silph_co_doors';
import { isObjectHidden, initializeToggleableObjectFlags } from './overworld/toggleable_objects';
import { depositMon } from './pokemon_transfers';
import { MapBlockRedraw } from './overworld/map_block_redraw';

const live = host as typeof host & { textBox: TextBox; defeatedTrainers: Set<string> };
const pulseA = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];
const gamePulse = (): GameButton[] => host.state === 'battle' ? battlePulse() : pulseA();
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;

function textSources(spy: { mock: { calls: unknown[][] } }): string[] {
  return spy.mock.calls.flatMap(([source]) => typeof source === 'string' ? [source]
    : source && typeof source === 'object' && 'program' in source && typeof source.program === 'string'
      ? [source.program] : []);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig();
  restoreFlags(['GOT_STARTER','GOT_POKEDEX','FOLLOWED_OAK_INTO_LAB','BATTLED_RIVAL_IN_OAKS_LAB']);
  initializeToggleableObjectFlags();
  host.startScript([]); tick(); host.state = 'overworld';
  setRivalStarter(2);
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

function tap(button: GameButton): void {
  while (frameNow() % 4 !== 0) tick();
  tick([button]); tick(); tick(); tick();
}

function pressA(limit = 300, accepted: () => boolean = () => false): void {
  for (let i = 0; i < limit; i++) {
    tick();
    while(frameNow()%4!==0)tick();
    tick(['a']); tick(['a']);
    if (accepted() || host.state !== 'overworld' || getActiveScript() || live.textBox.active) return;
    tick();
  }
  const tile=host.player.getFacingTile();
  throw new Error(`A not accepted at ${at()}, facing=${host.player.direction}, target=${tile.tx},${tile.ty}, `
    + `busy=${host.player.isBusy}, hidden=${JSON.stringify(host.gameMap.getHiddenEventAt(Math.floor(tile.tx/2),Math.floor(tile.ty/2)))}, `
    + `flag=${hasFlag('HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION')}, npcs=${host.overworldDeps().npcs.map(npc=>[npc.data.id,npc.mapStepX,npc.mapStepY,npc.hidden])}`);
}

function finishTextAndScript(limit = 12000): void {
  for (let i = 0; i < limit; i++) {
    if (host.state === 'overworld' && !getActiveScript() && !live.textBox.active && !host.player.isMoving
      && !host.player.isBusy && !host.ow.doorExitStep) return;
    tick(live.textBox.isWaitingForInput ? pulseA() : []);
  }
  throw new Error(`Silph upper idle timeout: ${at()}, state=${host.state}, script=${Boolean(getActiveScript())}, `
    + `text=${live.textBox.active}/${live.textBox.isWaitingForInput}, joy=${joyIgnore()}`);
}

async function liveUntil(predicate: () => boolean, limit: number, press: () => GameButton[] = () => []): Promise<void> {
  for(let i=0;i<limit&&!predicate();i++){tick(press());await Promise.resolve();}
  if(!predicate())throw new Error(`Silph live loop timeout: ${at()}, state=${host.state}, mapScript=${getMapScript(host.mapName)}, `
    + `active=${getActiveScript()?.index}/${JSON.stringify(getActiveScript()?.commands[getActiveScript()?.index??-1])}, `
    + `text=${live.textBox.active}/${live.textBox.isWaitingForInput}, joy=${joyIgnore()}, `
    + `trainer=${host.ow.engagedNpc?.data.id}:${host.ow.engagedNpc?.mapStepX},${host.ow.engagedNpc?.mapStepY}:${host.ow.engagedNpc?.movement.scripted}:${host.ow.engagedNpc?.scriptedStepsStarted}`);
}

async function loadWorld(map: string, x: number, y: number, party = [mon()]): Promise<void> {
  tick(); // clear a held A from the prior interaction before EnterMap's live passes
  await world(map, x, y, party);
  tick(); tick();
  finishTextAndScript();
}

async function oneStep(direction: Direction): Promise<void> {
  const before = at().join(',');
  for (let i = 0; i < 100 && at().join(',') === before && host.state === 'overworld'; i++) {
    tick([direction]); await Promise.resolve();
  }
  for (let i = 0; i < 16000 && (host.state !== 'overworld' || host.player.isMoving || host.ow.doorExitStep); i++) {
    tick(live.textBox.isWaitingForInput ? pulseA() : []); await Promise.resolve();
  }
  if (host.state !== 'overworld') finishTextAndScript();
}

async function stepInto(direction: Direction, x: number, y: number): Promise<void> {
  for(let i=0;i<100&&(host.player.mapStepX!==x||host.player.mapStepY!==y);i++){
    tick([direction]);await Promise.resolve();
  }
  expect([host.player.mapStepX,host.player.mapStepY]).toEqual([x,y]);
}

function route(start: readonly [number, number], goal: readonly [number, number]): Direction[] {
  const directions: readonly { dx: number; dy: number; dir: Direction }[] = [
    { dx: 0, dy: -1, dir: 'up' }, { dx: 0, dy: 1, dir: 'down' },
    { dx: -1, dy: 0, dir: 'left' }, { dx: 1, dy: 0, dir: 'right' },
  ];
  const key = (x: number, y: number) => `${x},${y}`;
  const blocked = new Set<string>();
  for (const npc of host.overworldDeps().npcs) {
    if (!npc.hidden && !(npc.data.trainerClass && npc.data.defeated)) blocked.add(key(npc.mapStepX, npc.mapStepY));
  }
  for (const door of SILPH_CO_DOORS) if (door.mapName === host.mapName)
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) blocked.add(key(door.x * 2 + x, door.y * 2 + y));
  const queue: [number, number][] = [[...start]];
  const seen = new Set([key(...start)]);
  const from = new Map<string, { prior: string; dir: Direction }>();
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (x === goal[0] && y === goal[1]) break;
    for (const { dx, dy, dir } of directions) {
      const nx = x + dx, ny = y + dy, next = key(nx, ny);
      if (nx < 0 || ny < 0 || nx >= host.gameMap.width * 2 || ny >= host.gameMap.height * 2
        || seen.has(next) || blocked.has(next) || host.gameMap.getWarpAt(nx * 2, ny * 2)
        || !host.gameMap.isWalkable(nx * 2, ny * 2)) continue;
      seen.add(next); from.set(next, { prior: key(x, y), dir }); queue.push([nx, ny]);
    }
  }
  const path: Direction[] = [];
  for (let cursor = key(...goal); cursor !== key(...start);) {
    const edge = from.get(cursor);
    if (!edge) throw new Error(`no route ${start.join(',')} -> ${goal.join(',')} on ${host.mapName}`);
    path.unshift(edge.dir); cursor = edge.prior;
  }
  return path;
}

async function walkTo(x: number, y: number): Promise<void> {
  for (const dir of route([host.player.mapStepX, host.player.mapStepY], [x, y])) await oneStep(dir);
  expect([host.player.mapStepX, host.player.mapStepY]).toEqual([x, y]);
}

function unbeatTrainers(): void {
  live.defeatedTrainers.clear();
  for (const npc of host.overworldDeps().npcs) if (npc.data.trainerClass) npc.data.defeated = false;
}

it('walks the 5F to 10F stairs and back through the live main loop with Pikachu following', async () => {
  const path: readonly [string, number, number, Direction, string, number, number][] = [
    ['SilphCo5F',24,1,'up','SilphCo6F',14,1], ['SilphCo6F',16,1,'up','SilphCo7F',22,1],
    ['SilphCo7F',16,1,'up','SilphCo8F',14,1], ['SilphCo8F',16,1,'up','SilphCo9F',16,1],
    ['SilphCo9F',14,1,'up','SilphCo10F',8,1],
  ];
  await loadWorld('SilphCo5F',24,1,[mon()]);
  const trace: string[] = [];
  for (const [from, x, y, dir, to, tx, ty] of path) {
    expect(host.gameMap.mapData?.name).toBe(from);
    await walkTo(x, y); await oneStep(dir);
    expect(at()).toEqual([to,tx,ty]);
    tick(); tick(); finishTextAndScript();
    expect([getMapMusic(to),getMapPalette(to),host.pikachuFollower.visible]).toEqual(['silphco','SAFFRON',true]);
    trace.push(`${from} -> ${to}`);
  }
  const back: readonly [string, number, number, Direction, string, number, number][] = [
    ['SilphCo10F',8,1,'up','SilphCo9F',14,1], ['SilphCo9F',16,1,'up','SilphCo8F',16,1],
    ['SilphCo8F',14,1,'up','SilphCo7F',16,1], ['SilphCo7F',22,1,'up','SilphCo6F',16,1],
    ['SilphCo6F',14,1,'up','SilphCo5F',24,1],
  ];
  for (const [from,x,y,dir,to,tx,ty] of back) {
    expect(host.gameMap.mapData?.name).toBe(from);
    await walkTo(x,y); await oneStep(dir);
    expect(at()).toEqual([to,tx,ty]);
    tick(); tick(); finishTextAndScript();
    expect([getMapMusic(to),getMapPalette(to),host.pikachuFollower.visible]).toEqual(['silphco','SAFFRON',true]);
    trace.push(`${from} -> ${to}`);
  }
  expect(trace).toEqual(['SilphCo5F -> SilphCo6F','SilphCo6F -> SilphCo7F','SilphCo7F -> SilphCo8F',
    'SilphCo8F -> SilphCo9F','SilphCo9F -> SilphCo10F','SilphCo10F -> SilphCo9F','SilphCo9F -> SilphCo8F',
    'SilphCo8F -> SilphCo7F','SilphCo7F -> SilphCo6F','SilphCo6F -> SilphCo5F']);
});

it('closes the measured upper-floor doors on arrival and redraws them for 14 visible frames', async () => {
  const arrivals: readonly [string, readonly number[]][] = [
    ['SilphCo6F',[0,0,0,0,0]],
    ['SilphCo7F',[1,1,1,2,2,1]],
    ['SilphCo8F',[0,0,0,1,0,1,1]],
    ['SilphCo9F',[1,1,1,1,2]],
    ['SilphCo10F',[0,0,0,1,0,1]],
  ];
  const starts:number[]=[]; const calls:number[]=[];
  const original=MapBlockRedraw.prototype.tick;
  vi.spyOn(MapBlockRedraw.prototype,'tick').mockImplementation(function(this:MapBlockRedraw) {
    if(this.framesElapsed===0)starts.push(frameNow());
    calls.push(frameNow());
    return original.call(this);
  });
  for(const [map,counts] of arrivals) for(let warp=0;warp<counts.length;warp++) {
    starts.length=0;calls.length=0;
    await host.handleWarpLoad(map,warp); await host.finishFade(); host.state='overworld';
    host.ow.encounterCooldown=255;
    for(let i=0;i<500&&calls.length<counts[warp]!*14;i++){tick();await Promise.resolve();}
    expect(starts.length,`${map} arrival warp ${warp+1}`).toBe(counts[warp]);
    expect(calls.length,`${map} arrival warp ${warp+1} visible frames`).toBe(counts[warp]!*14);
  }
});

type TrainerCase = {
  map: string; id: string; cls: string; party: number; end: string;
  far: readonly [number,number]; beyond: readonly [number,number] | null; from: readonly [number,number]; step: Direction;
  stand: readonly [number,number]; facing: Direction; wallBeyond?: readonly [number,number];
};
const UPPER_TRAINERS: readonly TrainerCase[] = [
  { map:'SilphCo6F',id:'rocket1',cls:'ROCKET',party:29,end:'SilphCo6FRocket1EndBattleText',far:[19,3],beyond:[20,3],from:[19,4],step:'up',stand:[17,2],facing:'down' },
  { map:'SilphCo6F',id:'scientist',cls:'SCIENTIST',party:6,end:'SilphCo6FScientistEndBattleText',far:[7,11],beyond:[7,12],from:[6,11],step:'right',stand:[7,7],facing:'down' },
  { map:'SilphCo6F',id:'rocket2',cls:'ROCKET',party:30,end:'SilphCo6FRocket2EndBattleText',far:[12,15],beyond:[11,15],from:[12,14],step:'down',stand:[14,16],facing:'up' },
  { map:'SilphCo7F',id:'rocket1',cls:'ROCKET',party:31,end:'SilphCo7FRocket1EndBattleText',far:[13,3],beyond:[13,4],from:[14,3],step:'left',stand:[14,1],facing:'left' },
  { map:'SilphCo7F',id:'scientist',cls:'SCIENTIST',party:7,end:'SilphCo7FScientistEndBattleText',far:[2,16],beyond:null,from:[3,16],step:'left',stand:[2,12],facing:'down',wallBeyond:[2,17] },
  { map:'SilphCo7F',id:'rocket2',cls:'ROCKET',party:32,end:'SilphCo7FRocket2EndBattleText',far:[17,2],beyond:[16,2],from:[17,3],step:'up',stand:[20,3],facing:'up' },
  { map:'SilphCo7F',id:'rocket3',cls:'ROCKET',party:33,end:'SilphCo7FRocket3EndBattleText',far:[23,14],beyond:[24,14],from:[23,15],step:'up',stand:[19,15],facing:'up' },
  { map:'SilphCo8F',id:'rocket1',cls:'ROCKET',party:34,end:'SilphCo8FRocket1EndBattleText',far:[15,2],beyond:[14,2],from:[15,3],step:'up',stand:[19,3],facing:'up' },
  { map:'SilphCo8F',id:'scientist',cls:'SCIENTIST',party:8,end:'SilphCo8FScientistEndBattleText',far:[10,5],beyond:[10,6],from:[9,5],step:'right',stand:[11,2],facing:'left' },
  { map:'SilphCo8F',id:'rocket2',cls:'ROCKET',party:35,end:'SilphCo8FRocket2EndBattleText',far:[16,15],beyond:[17,15],from:[16,16],step:'up',stand:[12,16],facing:'up' },
  { map:'SilphCo9F',id:'rocket1',cls:'ROCKET',party:36,end:'SilphCo9FRocket1EndBattleText',far:[2,1],beyond:null,from:[3,1],step:'left',stand:[2,3],facing:'down',wallBeyond:[2,0] },
  { map:'SilphCo9F',id:'scientist',cls:'SCIENTIST',party:9,end:'SilphCo9FScientistEndBattleText',far:[21,15],beyond:[21,16],from:[20,15],step:'right',stand:[21,12],facing:'down' },
  { map:'SilphCo9F',id:'rocket2',cls:'ROCKET',party:37,end:'SilphCo9FRocket2EndBattleText',far:[13,12],beyond:[13,11],from:[12,12],step:'right',stand:[12,16],facing:'right' },
  { map:'SilphCo10F',id:'rocket',cls:'ROCKET',party:38,end:'SilphCo10FRocketEndBattleText',far:[4,9],beyond:[5,9],from:[4,8],step:'down',stand:[1,10],facing:'up' },
  { map:'SilphCo10F',id:'scientist',cls:'SCIENTIST',party:10,end:'SilphCo10FScientistEndBattleText',far:[6,2],beyond:[5,2],from:[6,3],step:'up',stand:[10,3],facing:'up' },
];
const battlePulse = (): GameButton[] => {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  // Battles roll real dice, and B can't leave the party menu a fainted lead opens: keep the lead up, and the enemy a hit from the end.
  const { state } = session;
  if (state.wBattleMonHP > 0 && state.wBattleMonHP < 150) state.wBattleMonHP = 190;
  if (state.wEnemyMonHP > 1) state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15,14) === '▶' || session.screen.at(15,16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
};

it('engages all fifteen upper-floor trainers at the measured square with the right party and three live text labels', async () => {
  const show=vi.spyOn(TextBox.prototype,'show');
  for (const row of UPPER_TRAINERS) {
    show.mockClear();
    host.playerParty.length = 0;
    if(row.beyond) {
      await loadWorld(row.map,row.beyond[0],row.beyond[1],[mon(25,100)]); unbeatTrainers();
      for (let i=0;i<90;i++) tick();
      expect([host.state,host.ow.seenByTrainer,host.ow.engagedNpc],`${row.map} ${row.id} beyond`).toEqual(['overworld',false,null]);
    } else {
      await loadWorld(row.map,row.from[0],row.from[1],[mon(25,100)]); unbeatTrainers();
      expect(row.wallBeyond).toBeDefined();
      expect(host.gameMap.isWalkable(row.wallBeyond![0]*2,row.wallBeyond![1]*2),`${row.map} ${row.id} past wall`).toBe(false);
    }

    await loadWorld(row.map,row.from[0],row.from[1],[]); unbeatTrainers();
    const npc=host.overworldDeps().npcs.find(candidate=>candidate.data.id===row.id)!;
    expect([npc.data.trainerClass,npc.data.trainerParty]).toEqual([row.cls,row.party]);
    host.ow.encounterCooldown=255;
    for(let i=0;i<150 && (host.player.mapStepX!==row.far[0]||host.player.mapStepY!==row.far[1]);i++) tick([row.step]);
    for(let i=0;i<90&&!host.ow.seenByTrainer;i++)tick();
    expect([host.player.mapStepX,host.player.mapStepY,host.ow.seenByTrainer,host.ow.engagedNpc?.data.id])
      .toEqual([...row.far,true,row.id]);
    await liveUntil(()=>host.state==='battle',9000,gamePulse);
    expect(host.state, `${row.map} ${row.id} after text: ${getActiveScript()?.commands[getActiveScript()!.index]?.type ?? 'no script'}, `
      + `party=${host.playerParty.length}, trainer=${host.ow.engagedNpc?.data.id ?? 'none'}, mapScript=${getMapScript(row.map)}`).toBe('battle');
    expect(host.session!.state.wCurOpponent).toBe(getTrainerClass(row.cls)!.id+200);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(row.party+1);
    expect(show.mock.calls.map(([text])=>text),`${row.map} ${row.id} prebattle`).toContain(npc.data.dialogue);
    const session=host.session!;
    await liveUntil(()=>host.state==='overworld'&&!getActiveScript()&&!live.textBox.active,30000,gamePulse);
    expect(session.textLog).toContainEqual({label:'TrainerEndBattleText',complete:true});
    expect(npc.data.endBattleTextLabels?.win).toBe(row.end);
    expect(host.overworldDeps().npcs.find(candidate=>candidate.data.id===row.id)?.data.defeated).toBe(true);
    await loadWorld(row.map,row.stand[0],row.stand[1],[]);
    // The rig's direct warp helper doesn't replay saved defeated-trainer bytes on map reload.
    const reloadedNpc=host.overworldDeps().npcs.find(candidate=>candidate.data.id===row.id)!;
    reloadedNpc.data.defeated=true;
    host.player.direction=row.facing;
    show.mockClear();
    const afterPrint=vi.spyOn(TextBox.prototype,'print');
    for(let n=0;n<16&&!show.mock.calls.length&&!afterPrint.mock.calls.length;n++)tap('a');
    await liveUntil(()=>host.state==='overworld'&&!getActiveScript()&&!live.textBox.active,4000,gamePulse);
    expect(reloadedNpc.data.afterBattleText,`${row.map} ${row.id}`).toMatch(/\S/);
    expect([...show.mock.calls.map(([source])=>source),...textSources(afterPrint)],`${row.map} ${row.id} after; at=${at()}, facing=${host.player.direction}`)
      .toContain(reloadedNpc.data.afterBattleText);
    afterPrint.mockRestore();
    expect(host.state).toBe('overworld');
  }
});

it('spots 7F rocket3, 8F rocket2 and 9F rocket2 one square late when the walk does not stop', async () => {
  const cases = [
    ['SilphCo7F','rocket3',24,14,'left',22,14],
    ['SilphCo8F','rocket2',17,15,'left',15,15],
    ['SilphCo9F','rocket2',13,11,'down',13,13],
  ] as const;
  for(const [index,[map,id,x,y,dir,expectedX,expectedY]] of cases.entries()) {
    if(index) {
      resetMainBattleRig(); restoreFlags([]); initializeToggleableObjectFlags();
      host.startScript([]); tick(); host.state='overworld';
    }
    await loadWorld(map,x,y,[mon(25,100)]); unbeatTrainers(); host.ow.encounterCooldown=255;
    for(let i=0;i<120&&!host.ow.seenByTrainer;i++)tick([dir]);
    expect([host.player.mapStepX,host.player.mapStepY,host.ow.engagedNpc?.data.id]).toEqual([expectedX,expectedY,id]);
  }
});

it('collects seven upper-floor item balls, keeps TM03 on a full bag and finds MAX_POTION once', async () => {
  const items = [
    ['SilphCo6F','hp_up',4,12,'left','HP_UP',9], ['SilphCo6F','x_accuracy',2,16,'up','X_ACCURACY',10],
    ['SilphCo7F','calcium',1,10,'up','CALCIUM',10], ['SilphCo7F','tm_swords_dance',24,10,'down','TM03',11],
    ['SilphCo10F','tm_earthquake',1,12,'right','TM26',4], ['SilphCo10F','rare_candy',3,14,'right','RARE_CANDY',5],
    ['SilphCo10F','carbos',6,11,'left','CARBOS',6],
  ] as const;
  for(const [map,,x,y,facing,item,objectId] of items) {
    await loadWorld(map,x,y,[]); host.player.direction=facing;
    const before=host.bag.getCount(item); const print=vi.spyOn(TextBox.prototype,'print');
    pressA(); finishTextAndScript();
    expect([host.bag.getCount(item),isObjectHidden(map,objectId),textSources(print).some(source=>source.includes('FoundItemText'))])
      .toEqual([before+1,true,true]);
    await loadWorld(map,x,y,[]);
    expect(isObjectHidden(map,objectId)).toBe(true);
  }
  restoreFlags([]); initializeToggleableObjectFlags();
  await loadWorld('SilphCo7F',24,10,[]); host.player.direction='down';
  host.bag.items=Array.from({length:BAG_ITEM_CAPACITY},(_,index)=>({id:`ITEM_${index}`,count:1}));
  const full=vi.spyOn(TextBox.prototype,'print'); pressA(); finishTextAndScript();
  expect([host.bag.getCount('TM03'),isObjectHidden('SilphCo7F',11),textSources(full)]).toEqual([0,false,expect.arrayContaining(['NoMoreRoomForItemText'])]);

  host.bag.items=[];
  restoreFlags([]);
  expect(hasFlag('HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION')).toBe(false);
  await loadWorld('SilphCo9F',3,15,[]); host.player.direction='left';
  expect(hasFlag('HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION')).toBe(false);
  const hidden=vi.spyOn(TextBox.prototype,'print'); pressA(300,()=>hasFlag('HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION')); finishTextAndScript();
  expect([host.bag.getCount('MAX_POTION'),hasFlag('HIDDEN_ITEM_SILPH_CO_9F_MAX_POTION'),textSources(hidden)])
    .toEqual([1,true,expect.arrayContaining(['FoundHiddenItemText'])]);
  hidden.mockClear(); host.player.direction='left'; tap('a'); for(let i=0;i<20;i++)tick();
  expect([host.bag.getCount('MAX_POTION'),textSources(hidden)]).toEqual([1,[]]);
});

it('prints all ten worker branches and interacts with the walking 10F worker while A is held', async () => {
  const workers = [
    ['SilphCo6F',10,7,'up',1,'SilphCo6FSilphWorkerM1Text.TookOverTheBuildingText','SilphCo6FSilphWorkerM1Text.BackToWorkText'],
    ['SilphCo6F',20,5,'down',2,'SilphCo6FSilphWorkerM2Text.HelpMePleaseText','SilphCo6FSilphWorkerM2Text.WeGotEngagedText'],
    ['SilphCo6F',21,5,'down',3,'SilphCo6FSilphWorkerF1Text.SuchACowardText','SilphCo6FSilphWorkerF1Text.HaveToMarryHimText'],
    ['SilphCo6F',11,11,'up',4,'SilphCo6FSilphWorkerF2Text.TeamRocketConquerWorldText','SilphCo6FSilphWorkerF2Text.TeamRocketRanText'],
    ['SilphCo6F',19,13,'left',5,'SilphCo6FSilphWorkerM3Text.TargetedSilphText','SilphCo6FSilphWorkerM3Text.WorkForSilphText'],
    ['SilphCo7F',13,14,'up',2,'SilphCo7FSilphWorkerM2Text.AfterTheMasterBallText','SilphCo7FSilphWorkerM2Text.CancelledTheMasterBallText'],
    ['SilphCo7F',7,11,'up',3,'SilphCo7FSilphWorkerM3Text.ItWouldBeBadText','SilphCo7FSilphWorkerM3Text.YouChasedOffTeamRocketText'],
    ['SilphCo7F',10,9,'up',4,'SilphCo7FSilphWorkerM4Text.ItsReallyDangerousHereText','SilphCo7FSilphWorkerM4Text.SafeAtLastText'],
    ['SilphCo8F',4,1,'down',1,'SilphCo8FSilphWorkerMText.SilphIsFinishedText','SilphCo8FSilphWorkerMText.ThanksForSavingUsText'],
    ['SilphCo10F',9,16,'up',3,'SilphCo10FSilphWorkerFText.ImScaredText','SilphCo10FSilphWorkerFText.QuietAboutMyCryingText'],
  ] as const;
  for(const [map,x,y,direction,textId,before,after] of workers) {
    for(const beaten of [false,true]) {
      restoreFlags(beaten?['EVENT_BEAT_SILPH_CO_GIOVANNI']:[]);
      await loadWorld(map,x,y,[]); host.player.direction=direction;
      const print=vi.spyOn(TextBox.prototype,'print');
      if(map==='SilphCo10F') {
        tick(['a']); tick(['a']);
        for(let i=0;i<120;i++)tick(pulseA());
        finishTextAndScript();
      } else { pressA(); finishTextAndScript(); }
      expect(textSources(print),`${map} text ${textId} Giovanni=${beaten}`).toContain(beaten?after:before);
      print.mockRestore();
    }
  }
});

type Choice = 'yes'|'no';
function converse(answers: Choice[], typing: GameButton[] = ['a','a','a','start'], atClose: () => void = () => {}): void {
  let watched: unknown;
  let answered: unknown;
  let wait=0,naming=0,started=false,closing=false;
  for(let i=0;i<24000;i++) {
    const active=getActiveScript(); const current=active?.commands[active.index] as {type?:string}|undefined;
    if(active)started=true;
    if(current?.type==='displayClose'&&!closing){closing=true;atClose();}
    let pressed:GameButton[]=[];
    if(host.state==='naming_screen') {
      const n=naming++; if(n%4===0)pressed=[typing[Math.min(typing.length-1,(n/4)|0)]!];
    } else if(current?.type==='yesNoChoice') {
      if(current!==answered) {
        if(current!==watched){watched=current;wait=0;}
        wait++;
        if(wait>8) {
          const choice=answers[0]; if(!choice)throw new Error('unexpected Silph yes/no');
          if(choice==='yes'&&wait%4===0){pressed=['a'];answered=current;answers.shift();}
          if(choice==='no') {
            if(wait%8===1)pressed=['down'];
            else if(wait%8===5){pressed=['a'];answered=current;answers.shift();}
          }
        }
      }
    } else pressed=frameNow()%8<4?['a']:[];
    tick(pressed);
    if(started&&host.state==='overworld'&&!getActiveScript()) {for(let n=0;n<8;n++)tick();return;}
  }
  throw new Error(`Silph gift conversation timed out: state=${host.state}, text=${live.textBox.active}`);
}

/** Talk to him from (1,6): the texts in order, the flag as the description starts, and the close, which never comes without a press. */
function talkToLaprasWorker(answers: Choice[], typing?: GameButton[]): { texts: string[]; flagAtDescription: boolean[]; heldOpen: boolean[] } {
  const original=TextBox.prototype.print, flagAtDescription:boolean[]=[], heldOpen:boolean[]=[];
  const print=vi.spyOn(TextBox.prototype,'print').mockImplementation(function(this:TextBox,...args:Parameters<TextBox['print']>) {
    const source=args[0];
    if(typeof source==='object'&&'program'in source&&source.program==='SilphCo7FSilphWorkerM1Text.LaprasDescriptionText')
      flagAtDescription.push(hasFlag('GOT_LAPRAS'));
    return original.apply(this,args);
  });
  host.player.direction='up'; pressA();
  converse(answers,typing,()=>{for(let i=0;i<60;i++)tick(); heldOpen.push(live.textBox.active&&getActiveScript()!==null);});
  const texts=textSources(print); print.mockRestore();
  return {texts,flagAtDescription,heldOpen};
}

it('gives LAPRAS to the party or the box, refuses when both are full, and always waits for a button at the end', async () => {
  const ASK='SilphCo7FSilphWorkerM1Text.HaveThisPokemonText', DESCRIBE='SilphCo7FSilphWorkerM1Text.LaprasDescriptionText';
  const start=async(party:ReturnType<typeof mon>[])=>{
    restoreFlags([]); initializeToggleableObjectFlags(); restorePokedex([25],[25]);
    host.playerParty.length=0; await loadWorld('SilphCo7F',1,6,party); host.currentPcBox=0; host.boxes[0]=[];
  };
  const last=()=>host.playerParty[host.playerParty.length-1]!;
  await start([mon()]);
  expect(talkToLaprasWorker(['no'])).toEqual({
    texts:[ASK,'GotMonText','AddedPartyMonDummyText','DoYouWantToNicknameText',DESCRIBE],flagAtDescription:[false],heldOpen:[true]});
  expect([host.playerParty.length,last().species.id,last().level,hasFlag('GOT_LAPRAS'),getOwnedList(),getSeenList()])
    .toEqual([2,131,15,true,[25,131],[25,131]]);

  await start(Array.from({length:6},()=>mon(19)));
  expect(talkToLaprasWorker(['no'])).toEqual({
    texts:[ASK,'GotMonText','DoYouWantToNicknameText','SentToBoxText',DESCRIBE],flagAtDescription:[false],heldOpen:[true]});
  expect([host.playerParty.length,host.boxes[0].length,host.boxes[0][0]?.speciesName,host.boxes[0][0]?.level,hasFlag('GOT_LAPRAS'),getOwnedList()])
    .toEqual([6,1,'Lapras',15,true,[25,131]]);

  await start(Array.from({length:6},()=>mon(19)));
  host.boxes[0]=Array.from({length:20},(_,index)=>depositMon(mon(19,index+3)));
  expect(talkToLaprasWorker([])).toEqual({texts:[ASK,'BoxIsFullText'],flagAtDescription:[],heldOpen:[true]});
  expect([host.playerParty.length,host.boxes[0].length,hasFlag('GOT_LAPRAS'),getOwnedList(),getSeenList()]).toEqual([6,20,false,[25],[25]]);
  host.boxes[0].pop(); // room again, on the same visit
  expect(talkToLaprasWorker(['no']).texts).toEqual([ASK,'GotMonText','DoYouWantToNicknameText','SentToBoxText',DESCRIBE]);
  expect([host.boxes[0].length,host.boxes[0][0]?.speciesName,hasFlag('GOT_LAPRAS')]).toEqual([20,'Lapras',true]);

  await start([mon()]);
  expect(talkToLaprasWorker(['yes'],['a','a','start']).texts).toEqual([ASK,'GotMonText','AddedPartyMonDummyText','DoYouWantToNicknameText',DESCRIBE]);
  expect([last().species.id,last().level,last().nickname,hasFlag('GOT_LAPRAS')]).toEqual([131,15,'Aa',true]);

  for(const [flags,program] of [[['GOT_LAPRAS'],'SilphCo7FSilphWorkerM1Text.IsOurPresidentOkText'],
    [['GOT_LAPRAS','EVENT_BEAT_SILPH_CO_GIOVANNI'],'SilphCo7FSilphWorkerM1Text.SavedText']] as const) {
    restoreFlags([...flags]);
    await loadWorld('SilphCo7F',1,6,[]);
    expect(talkToLaprasWorker([])).toEqual({texts:[program],flagAtDescription:[],heldOpen:[true]});
  }
});

it('heals before the nurse fade and fades the open text box on all 24/3/24 live frames', async () => {
  const hurt=mon(); hurt.currentHp=1; hurt.status='PSN'; hurt.moves[0]!.pp=0;
  await loadWorld('SilphCo9F',3,15,[hurt]); host.player.direction='up';
  const print=vi.spyOn(TextBox.prototype,'print'); const sfx=vi.spyOn(audio,'playSFX');
  const music=vi.spyOn(audio,'playMusic'); const stop=vi.spyOn(audio,'stopAllMusic');
  pressA();
  resetGameLoopClock();
  for(let i=0;i<500&&!getScriptGbFade();i++)gameLoopFrame(pulseA());
  expect(getScriptGbFade()).toMatchObject({direction:'out',palette:'white'});
  expect([hurt.currentHp,hurt.status,hurt.moves[0]?.pp]).toEqual([hurt.maxHp,null,hurt.moves[0]?.maxPp]);
  const palette=getPaletteColors('SAFFRON');
  let blackPoint:[number,number]|null=null;
  const sample=()=>Array.from(output.pixel(...blackPoint!).slice(0,3));
  const outFrames:number[][]=[];
  // GBFadeOutToWhite leaves three, two, then one colour for the whole screen, box and map alike; the fade in is the reverse.
  const LIGHT=[255,255,255],MIDDLE=[239,191,80],DARK=[113,206,216];
  const colours=()=>{
    const seen=new Set<string>();
    for(let y=0;y<144;y++)for(let x=0;x<160;x++)seen.add(Array.from(output.pixel(x,y).slice(0,3)).join(','));
    return [...seen].sort();
  };
  const screen=(...expected:number[][])=>expected.map(colour=>colour.join(',')).sort();
  const outScreens=[screen(LIGHT,MIDDLE,DARK),screen(LIGHT,MIDDLE),screen(LIGHT)];
  for(let i=0;i<24;i++) {
    expect(colours(),`fade out, frame ${i}`).toEqual(outScreens[Math.floor(i/8)]);
    const fade=getScriptGbFade(); expect(fade?.direction,`fade frame ${i}, page=${host.pageTicks}, loopFrame=${frameNow()}, state=${host.state}`).toBe('out');
    const expectedIndex=dmgShadeMapping(gbFadeTriple(fade!.direction,fade!.elapsed,fade!.palette)[0])[3]!;
    const fontColour=palette[expectedIndex]!;
    if(!blackPoint)for(let y=104;y<136&&!blackPoint;y++)for(let x=8;x<152;x++) {
      const p=output.pixel(x,y); if(p[0]===fontColour[0]&&p[1]===fontColour[1]&&p[2]===fontColour[2]){blackPoint=[x,y];break;}
    }
    expect(blackPoint,'the main gameLoop rendered the nurse text ink').not.toBeNull();
    outFrames.push(sample());
    expect(sample()).toEqual([...fontColour]);
    if(i<23)gameLoopFrame();
  }
  expect(outFrames[9]).toEqual([239,191,80]);
  for(let i=0;i<3;i++){gameLoopFrame();expect(isScriptGbFadeWhiteHeld()).toBe(true);expect(sample()).toEqual([...palette[0]!]);expect(colours()).toEqual(screen(LIGHT));}
  resetGameLoopClock(); gameLoopFrame();
  const inFrames:number[][]=[];
  for(let i=0;i<24;i++) {
    const fade=getScriptGbFade(); expect(fade?.direction).toBe('in');
    if(i<16)expect(colours(),`fade in, frame ${i}`).toEqual(outScreens[1-Math.floor(i/8)]);
    inFrames.push(sample());
    if(i<23)gameLoopFrame();
  }
  expect(outFrames).toEqual([
    ...Array.from({length:8},()=>[113,206,216]),
    ...Array.from({length:8},()=>[239,191,80]),
    ...Array.from({length:8},()=>[255,255,255]),
  ]);
  expect(inFrames).toEqual([
    ...Array.from({length:8},()=>[239,191,80]),
    ...Array.from({length:8},()=>[113,206,216]),
    ...Array.from({length:8},()=>[24,24,24]),
  ]);
  expect(inFrames[9]).toEqual([113,206,216]);
  expect(sfx.mock.calls.map(([name])=>name).every(name=>name==='press_ab')).toBe(true);
  expect([music.mock.calls,stop.mock.calls]).toEqual([[],[]]);
  let boxOpen=true;
  for(let i=0;i<200&&textSources(print).length<2;i++){tick();boxOpen&&=live.textBox.active;}
  expect([boxOpen,textSources(print)]).toEqual([true,['SilphCo9FNurseText.YouLookTiredText','SilphCo9FNurseText.DontGiveUpText']]);
  finishTextAndScript();

  restoreFlags(['EVENT_BEAT_SILPH_CO_GIOVANNI']);
  const hurtAgain=mon(); hurtAgain.currentHp=1; hurtAgain.status='PSN';
  await loadWorld('SilphCo9F',3,15,[hurtAgain]); host.player.direction='up';
  const after=vi.spyOn(TextBox.prototype,'print'); after.mockClear(); pressA(); finishTextAndScript();
  expect([textSources(after),hurtAgain.currentHp,hurtAgain.status,getScriptGbFade()]).toEqual([
    ['SilphCo9FNurseText.ThankYouText'],1,'PSN',null]);
});

const SCENE_TEXT='SilphCo7FRivalText.Text';
const strongParty=()=>Array.from({length:6},()=>{const lead=mon(25,100);lead.moves=[{id:'EARTHQUAKE',pp:10,maxPp:10}];return lead;});
const theRival=()=>host.overworldDeps().npcs.find(npc=>npc.data.id==='rival')!;

type Shot={frame:number;state:string;rival:string;facing:Direction;player:Direction;joy:string;box:boolean;music:string[]};
/** Every frame until `done`: the rival's square, both facings, the input lock, the text box and the music calls. */
async function film(done:()=>boolean,limit:number,music:string[],press:()=>GameButton[]=gamePulse):Promise<Shot[]> {
  const shots:Shot[]=[];
  for(let i=0;i<limit;i++) {
    tick(press()); await Promise.resolve();
    const rival=theRival();
    shots.push({frame:frameNow(),state:host.state,rival:rival.hidden?'gone':`${rival.mapStepX},${rival.mapStepY}`,facing:rival.direction,
      player:host.player.direction,joy:joyIgnore(),box:live.textBox.active,music:music.splice(0)});
    if(done())return shots;
  }
  throw new Error(`Silph film ran out: ${at()}, state=${host.state}, rival=${theRival().mapStepX},${theRival().mapStepY}`);
}
const boxCloses=(shots:Shot[])=>shots.find((shot,i)=>i>0&&!shot.box&&shots[i-1]!.box)!.frame;
/** [frames after `from`, square] each time he reaches a new one. */
const squares=(shots:Shot[],from:number)=>shots.flatMap((shot,i)=>i>0&&shot.rival!==shots[i-1]!.rival?[[shot.frame-from,shot.rival] as const]:[]);
const every34=(...steps:string[])=>steps.map((square,i)=>[3+34*i,square] as const);

it.each([
  {y:2,entry:{x:3,y:1,dir:'down'},walk:['3,6','3,5','3,4','3,3'],stops:139,exit:['4,3','5,3'],gone:74},
  {y:3,entry:{x:2,y:3,dir:'right'},walk:['3,6','3,5','3,4'],stops:105,exit:['2,4','2,3','2,2','3,2','4,2','5,2','5,3'],gone:244},
] as const)('plays the 7F rival scene from (3,$y) at the briefed frames, and he never comes back after a win', async ({y,entry,walk,stops,exit,gone}) => {
  host.playerParty.length=0;
  await loadWorld('SilphCo7F',entry.x,entry.y,strongParty());
  setRivalStarter(1); setRivalName('GARY');
  const print=vi.spyOn(TextBox.prototype,'print');
  const music:string[]=[];
  vi.spyOn(audio,'stopAllMusic').mockImplementation(()=>{music.push('stop');});
  vi.spyOn(audio,'playMusic').mockImplementation(async(...args)=>{music.push(args.join(' '));});
  vi.spyOn(audio,'playDefaultMusic').mockImplementation(async name=>{music.push(`default ${name}`);});
  for(let i=0;i<60&&!(host.player.mapStepY===y&&host.player.mapStepX===3&&!host.player.isMoving);i++){tick([entry.dir]);await Promise.resolve();}
  expect([host.player.mapStepX,host.player.mapStepY]).toEqual([3,y]);

  // Up to his text: one pass locks the d-pad, changes the song, turns the player and opens the box.
  const T=frameNow(); music.length=0;
  const greeting=await film(()=>getMapScript('SilphCo7F')===3,900,music);
  const opened=greeting.find(shot=>shot.box)!;
  expect([opened.frame-T,opened.music,opened.joy,opened.player,opened.rival]).toEqual([2,['stop','meetrival'],'dpad','down','3,7']);
  const C=boxCloses(greeting);
  // His walk, every button ignored, until the next box.
  const approach=await film(()=>live.textBox.active,300,music);
  expect(squares([...greeting,...approach],C)).toEqual(every34(...walk));
  expect(approach.filter(shot=>shot.frame<C+stops).every(shot=>shot.joy==='all')).toBe(true);
  const waited=approach[approach.length-1]!;
  expect([waited.frame-C,waited.joy]).toEqual([stops+3,'none']);
  const challenge=await film(()=>host.state==='battle_transition',4000,music);
  expect(challenge[challenge.length-1]!.frame-boxCloses(challenge)).toBe(3);
  await liveUntil(()=>host.state==='battle',1000);
  expect([host.session!.state.wCurOpponent,host.session!.state.mem[W_TRAINER_NO]]).toEqual([getTrainerClass('RIVAL2')!.id+200,5]);
  await liveUntil(()=>host.state!=='battle',40000,gamePulse);

  // D1 and D2 close again before he speaks.
  music.length=0;
  const farewell=await film(()=>getMapScript('SilphCo7F')===5,4000,music);
  const redraw=farewell.filter(shot=>shot.state==='map_block_redraw');
  expect(redraw).toHaveLength(28);
  // The d-pad locks, he faces up a frame later (he may already have been: he looks around while he waits), then the box.
  const locked=farewell.find(shot=>shot.frame>redraw[27]!.frame&&shot.joy==='dpad')!;
  const spoke=farewell.find(shot=>shot.box)!;
  expect([spoke.frame-locked.frame,spoke.player]).toEqual([8,'down']);
  expect(farewell.filter(shot=>shot.frame>locked.frame&&shot.frame<=spoke.frame).every(shot=>shot.facing==='up')).toBe(true);
  expect(hasFlag('EVENT_BEAT_SILPH_CO_RIVAL')).toBe(true);
  const E=boxCloses(farewell);
  expect(farewell[farewell.length-1]).toMatchObject({frame:E,joy:'all',music:['stop','meetrival rivalAlternate']});
  const leaving=await film(()=>host.state==='overworld'&&joyIgnore()==='none',400,music);
  expect(squares([farewell[farewell.length-1]!,...leaving],E)).toEqual([...every34(...exit),[gone,'gone']]);
  expect(leaving.find(shot=>shot.rival==='gone')!.music).toEqual(['default silphco']);
  expect(leaving.find(shot=>shot.joy==='none')!.frame-E).toBe(gone+1);
  expect(textSources(print).filter(source=>source.startsWith('SilphCo7FRival'))).toEqual(
    [SCENE_TEXT,'SilphCo7FRivalWaitedHereText','SilphCo7FRivalGoodLuckToYouText']);
  expect([isObjectHidden('SilphCo7F',9),getMapScript('SilphCo7F'),getActiveScript()]).toEqual([true,0,null]);

  // Gone after leaving and returning and after CONTINUE, and his two squares are ordinary floor.
  const nothingHappens=async()=>{
    await stepInto('right',3,2); for(let i=0;i<40;i++)tick();
    await stepInto('down',3,3); for(let i=0;i<40;i++)tick();
    expect([theRival().hidden,host.state,getMapScript('SilphCo7F'),getActiveScript(),live.textBox.active,joyIgnore()])
      .toEqual([true,'overworld',0,null,false,'none']);
  };
  await loadWorld('SilphCo6F',16,1,[]); await loadWorld('SilphCo7F',2,2,[]);
  await nothingHappens();
  const saved=new Map<string,string>();
  vi.stubGlobal('localStorage',{getItem:(key:string)=>saved.get(key)??null,setItem:(key:string,value:string)=>{saved.set(key,value);},
    removeItem:(key:string)=>{saved.delete(key);}});
  try {
    await loadWorld('SilphCo7F',2,2,[]); host.writeSave(); restoreFlags([]); initializeToggleableObjectFlags();
    await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; tick(); tick(); finishTextAndScript();
    expect(at()).toEqual(['SilphCo7F',2,2]);
    await nothingHappens();
  } finally { vi.stubGlobal('localStorage',{getItem:()=>null}); }
});

it('starts the 7F rival scene once from every open side of (3,2) and (3,3)', async () => {
  const sides=[[3,1,'down',3,2],[2,2,'right',3,2],[4,2,'left',3,2],[2,3,'right',3,3],[4,3,'left',3,3],[3,4,'up',3,3]] as const;
  for(const [x,y,dir,toX,toY] of sides) {
    host.reset(); resetMainBattleRig(); restoreFlags([]); initializeToggleableObjectFlags();
    host.startScript([]); tick(); host.state='overworld'; host.playerParty.length=0;
    await loadWorld('SilphCo7F',x,y,[mon()]);
    const print=vi.spyOn(TextBox.prototype,'print');
    await stepInto(dir,toX,toY);
    await liveUntil(()=>getMapScript('SilphCo7F')===3,900,pulseA);
    const label=`${x},${y} ${dir}`;
    expect([textSources(print),host.player.direction,joyIgnore()],label).toEqual([[SCENE_TEXT],'down','all']);
    await liveUntil(()=>live.textBox.active,300);
    expect([theRival().mapStepX,theRival().mapStepY],label).toEqual([3,toY+1]);
    print.mockRestore();
  }
});

it('sends 7F back to script 0 after a loss to one of its ordinary trainers', async () => {
  host.playerParty.length=0;
  await loadWorld('SilphCo7F',14,3,[mon(25,2)]); unbeatTrainers();
  await stepInto('left',13,3);
  await liveUntil(()=>host.state==='battle',4000,gamePulse);
  expect([host.ow.engagedNpc?.data.id,getMapScript('SilphCo7F')]).toEqual(['rocket1',2]);
  for(let i=0;i<40000&&host.state==='battle';i++)tick(frameNow()%8<4?['a']:[]);
  for(let i=0;i<1500&&(host.gameMap.mapData?.name==='SilphCo7F'||host.state!=='overworld');i++) {
    tick(gamePulse()); await new Promise(done=>setTimeout(done,1));
  }
  expect([host.gameMap.mapData?.name,getMapScript('SilphCo7F'),live.defeatedTrainers.size,joyIgnore()]).toEqual(['PalletTown',0,0,'none']);
});

it('uses each RIVAL2 starter row and keeps the rival visible and repeatable after a loss', async () => {
  for(const [starter,partyIndex] of [[1,5],[2,6],[3,7]] as const) {
    resetMainBattleRig();
    restoreFlags([]); initializeToggleableObjectFlags();
    const rivalParty=Array.from({length:6},()=>{
      const lead=mon(25,100); lead.moves=[{id:'EARTHQUAKE',pp:10,maxPp:10}]; return lead;
    });
    host.playerParty.length=0; await loadWorld('SilphCo7F',2,2,rivalParty); setRivalStarter(starter);
    await stepInto('right',3,2);
    await liveUntil(()=>host.state==='battle',7000,gamePulse);
    expect(host.session!.state.mem[W_TRAINER_NO]).toBe(partyIndex);
    await liveUntil(()=>hasFlag('EVENT_BEAT_SILPH_CO_RIVAL')&&isObjectHidden('SilphCo7F',9),30000,gamePulse);
    expect(hasFlag('EVENT_BEAT_SILPH_CO_RIVAL')).toBe(true);
    finishTextAndScript();
  }

  resetMainBattleRig();restoreFlags([]);initializeToggleableObjectFlags();host.playerParty.length=0;
  const weak=mon(25,2);
  await loadWorld('SilphCo7F',2,2,[weak]);setRivalStarter(1);await stepInto('right',3,2);
  await liveUntil(()=>host.state==='battle',7000,gamePulse);
  const rival=host.overworldDeps().npcs.find(npc=>npc.data.id==='rival')!;
  expect(host.session!.state.mem[W_TRAINER_NO]).toBe(5);
  for(let i=0;i<40000&&host.state==='battle';i++)tick(frameNow()%8<4?['a']:[]);
  for(let i=0;i<1500&&(host.gameMap.mapData?.name==='SilphCo7F'||host.state!=='overworld');i++) {
    tick(gamePulse()); await new Promise(done=>setTimeout(done,1));
  }
  expect([host.gameMap.mapData?.name,host.state]).toEqual(['PalletTown','overworld']);
  expect([hasFlag('EVENT_BEAT_SILPH_CO_RIVAL'),isObjectHidden('SilphCo7F',9),rival.hidden,getMapScript('SilphCo7F')])
    .toEqual([false,false,false,0]);
  await world('SilphCo7F',2,2,[mon(25,100)]);setRivalStarter(1);await stepInto('right',3,2);
  const repeat=vi.spyOn(TextBox.prototype,'print');
  await liveUntil(()=>textSources(repeat).includes('SilphCo7FRivalText.Text'),1000,gamePulse);
  expect(hasFlag('EVENT_BEAT_SILPH_CO_RIVAL')).toBe(false);
});

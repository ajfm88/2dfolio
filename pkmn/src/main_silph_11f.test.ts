// G1 checkpoint-04: Silph Co 11F through the real main.ts: Jessie & James, the door, Giovanni, the president and what follows.
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as audio from './audio';
import { getTrainerClass } from './battle';
import { W_TRAINER_NO } from './battle/battle_trainer_party';
import type { Direction, GameButton } from './core';
import { clearFlag, getMapScript, hasFlag, restoreFlags, setFlag, setMapScript } from './events';
import { BAG_ITEM_CAPACITY } from './items';
import { getMapMusic } from './main';
import { getMapPalette } from './renderer/palettes';
import { getActiveScript, getScriptGbFade } from './script/script_controller';
import type { ScriptCommand } from './script/types';
import { TextBox } from './text/textbox';
import { MapDialogue } from './text/map_dialogue';
import { host, loadMainBattleRig, resetMainBattleRig, tick, frameNow, world, mon, output, gameLoopFrame, resetGameLoopClock } from './test/main_battle_rig';
import { joyIgnore } from './input/joy_ignore';
import { halfSecondInputFramesRemaining } from './input/half_second_ignore';
import { SILPH_CO_DOORS, type SilphCoDoor } from './overworld/silph_co_doors';
import { MapBlockRedraw } from './overworld/map_block_redraw';
import { isObjectHidden, initializeToggleableObjectFlags, isToggledOff } from './overworld/toggleable_objects';
import { jessieJamesFadeOut } from './story/mt_moon_b2f';
import { pokemonTower7FJessieJamesFadeOut } from './story/pokemon_tower_7f';
import { rocketHideoutB4FGiovanniWon, rocketHideoutB4FJessieJamesFadeOut } from './story/rocket_hideout_b4f';
import { getTextHandler } from './story/text_handlers';
import { EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES, EVENT_BEAT_SILPH_CO_GIOVANNI, EVENT_782 } from './overworld/silph_co_11f';
import { EVENT_GOT_MASTER_BALL } from './story/silph_co';
import { sfxNameForSound } from './audio/sound_ids';
import { setBattleAndStartSavedMenuItem } from './list_state';

type Button = GameButton;
type Live = typeof host & {
  textBox: TextBox;
  defeatedTrainers: Set<string>;
  lastBlackoutWarp: { destMap: string; destWarpId: number };
};
const live = host as Live;
const pulseA = (): Button[] => frameNow() % 4 === 0 ? ['a'] : [];
const battlePulse = (win = true): Button[] => {
  if (frameNow() % 4) return [];
  const session = host.session;
  if (!session) return ['a'];
  if (win && session.state.wBattleMonHP > 0 && session.state.wBattleMonHP < 150) session.state.wBattleMonHP = 190;
  if (win && session.state.wEnemyMonHP > 1) session.state.wEnemyMonHP = 1;
  const row = (y: number) => session.screen.cells.slice(y * 20, y * 20 + 20).join('');
  if (session.foreground === 'party') return ['b'];
  if (row(14).includes('FIGHT') && !session.video.textBox.active) {
    if (session.screen.at(15,14) === '▶' || session.screen.at(15,16) === '▶') return ['left'];
    if (row(16).includes('▶')) return ['up'];
  }
  return ['a'];
};
const gamePulse = (): Button[] => host.state === 'battle' ? battlePulse() : pulseA();
const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const textShown = () => live.textBox.active ? live.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ').toLowerCase() : '';
const activeSpies: Array<{ mockRestore(): void }> = [];
const spy = <T extends { mockRestore(): void }>(value: T): T => { activeSpies.push(value); return value; };
function storage(): Map<string,string> {
  const saved = new Map<string,string>();
  vi.stubGlobal('localStorage', { getItem:(key:string)=>saved.get(key)??null,
    setItem:(key:string,value:string)=>{saved.set(key,value);},removeItem:(key:string)=>saved.delete(key) });
  return saved;
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); restoreFlags(['GOT_STARTER','GOT_POKEDEX','FOLLOWED_OAK_INTO_LAB','BATTLED_RIVAL_IN_OAKS_LAB']); initializeToggleableObjectFlags();
  host.startScript([]); tick(); host.state = 'overworld';
  spy(vi.spyOn(audio,'playSFX')).mockResolvedValue();
  spy(vi.spyOn(audio,'isSoundFinished')).mockReturnValue(true);
  spy(vi.spyOn(audio,'isAudioFadingOut')).mockReturnValue(false);
});
afterEach(() => {
  for (const item of activeSpies.splice(0)) item.mockRestore();
  host.reset(); vi.restoreAllMocks();
});

async function loadWorld(map:string,x:number,y:number,party:ReturnType<typeof mon>[]=[mon()]):Promise<void> {
  host.playerParty.length = 0;
  await world(map,x,y,party);
  host.ow.justWarped = false; host.ow.doorExitStep = false; host.ow.encounterCooldown = 255;
  await waitForIdle();
}
function tap(button:Button):void {
  while (frameNow()%4 !== 0) tick(); tick([button]); tick(); tick(); tick();
}
async function waitForIdle(limit=16000):Promise<void> {
  for (let frame=0;frame<2;frame++) tick();
  // Not getActiveScript(): a lost battle leaves its finished script object behind, and the next script replaces it.
  const idle=()=>host.state==='overworld'&&!live.textBox.active&&!host.player.isMoving
    &&!host.ow.doorExitStep&&joyIgnore()==='none'&&halfSecondInputFramesRemaining()===0;
  for(let frame=0;frame<limit&&!idle();frame++) {
    if(live.textBox.isWaitingForInput) tap('a'); else { tick(); await Promise.resolve(); }
  }
  if(!idle())throw new Error(`11F idle timeout at ${at()}, state=${host.state}, script=${JSON.stringify(getActiveScript()?.commands[getActiveScript()?.index??-1])}, text=${textShown()}, joy=${joyIgnore()}, half=${halfSecondInputFramesRemaining()}`);
}
async function oneStep(direction:Direction):Promise<void> {
  const before=at().join(','); const start=frameNow(); const trace:string[]=[];
  for(let i=0;i<120&&at().join(',')===before&&host.state==='overworld';i++) {
    tick([direction]); trace.push(`${frameNow()}:${at().join(',')}:${host.state}`); await Promise.resolve();
  }
  for(let i=0;i<20000&&(host.state!=='overworld'||host.player.isMoving||host.ow.doorExitStep);i++) {
    tick(host.state==='overworld'?[]:gamePulse()); await Promise.resolve();
  }
  if(host.state!=='overworld')await waitForIdle();
  if(at().join(',')===before && frameNow()-start>120)
    throw new Error(`held ${direction} without a step: map/square/state=${at()}/${host.state}, warp=${host.ow.standingOnWarp}, joy=${joyIgnore()}, half=${halfSecondInputFramesRemaining()}, trace=${trace.join(' > ')}`);
}
async function until(predicate:()=>boolean,limit=30000,press:()=>Button[]=pulseA):Promise<void> {
  for(let i=0;i<limit&&!predicate();i++){tick(press());await Promise.resolve();}
  if(!predicate())throw new Error(`11F loop timeout: ${at()}, state=${host.state}, mapScript=${getMapScript('SilphCo11F')}, text=${textShown()}, battle=${host.session?.foreground}, `
    + `cmd=${JSON.stringify(getActiveScript()?.commands[getActiveScript()?.index??-1])}`);
}
async function toBattle():Promise<void> { await until(()=>host.state==='battle',20000,()=>host.state==='battle'?battlePulse():pulseA()); }
async function finishBattle(win:boolean):Promise<void> { await until(()=>host.state!=='battle',60000,()=>battlePulse(win)); }
function door():SilphCoDoor {
  const value=SILPH_CO_DOORS.find(item=>item.mapName==='SilphCo11F');
  if(!value)throw new Error('11F door row missing'); return value;
}
async function pressA(limit=400):Promise<void> {
  for(let i=0;i<limit;i++) {
    tick();
    for(let held=0;held<4;held++) {
      tick(['a']);
      if(host.state!=='overworld'||getActiveScript()||live.textBox.active)return;
      await Promise.resolve();
    }
    tick();
    await Promise.resolve();
  }
  throw new Error(`A did not start at ${at()}, facing=${host.player.direction}, target=${JSON.stringify(host.player.getFacingTile())}`);
}
function printed(value:{mock:{calls:unknown[][]}}):string[] {
  return value.mock.calls.flatMap(([source])=>typeof source==='string'?[source]
    :source&&typeof source==='object'&&'program'in source&&typeof source.program==='string'?[source.program]:[]);
}
function setWeakParty():void {
  const weak=mon(25,2); weak.currentHp=weak.maxHp; host.playerParty.length=0; host.playerParty.push(weak);
}
function route(start:readonly[number,number],goal:readonly[number,number]):Direction[] {
  const dirs:readonly {dx:number;dy:number;dir:Direction}[]=[{dx:0,dy:-1,dir:'up'},{dx:0,dy:1,dir:'down'},{dx:-1,dy:0,dir:'left'},{dx:1,dy:0,dir:'right'}];
  const key=(x:number,y:number)=>`${x},${y}`, startKey=key(...start), endKey=key(...goal);
  const queue:[number,number][]=[[...start]], seen=new Set([startKey]);
  const from=new Map<string,{prev:string;dir:Direction}>();
  for(let i=0;i<queue.length;i++) {
    const [x,y]=queue[i]!; if(key(x,y)===endKey)break;
    for(const {dx,dy,dir} of dirs) {
      const nx=x+dx,ny=y+dy,next=key(nx,ny);
      const dead11FWarp=host.mapName==='SilphCo11F'&&nx===5&&ny===5;
      if(nx<0||ny<0||nx>=host.gameMap.width*2||ny>=host.gameMap.height*2||seen.has(next)
        ||(host.gameMap.getWarpAt(nx*2,ny*2)&&!dead11FWarp)||!host.gameMap.isWalkable(nx*2,ny*2))continue;
      if(host.overworldDeps().npcs.some(npc=>!npc.hidden&&!(npc.data.trainerClass&&npc.data.defeated)&&npc.mapStepX===nx&&npc.mapStepY===ny))continue;
      seen.add(next);from.set(next,{prev:key(x,y),dir});queue.push([nx,ny]);
    }
  }
  const path:Direction[]=[];for(let cursor=endKey;cursor!==startKey;) {
    const edge=from.get(cursor);
    if(!edge) {
      const grid=Array.from({length:host.gameMap.height*2},(_,y)=>Array.from({length:host.gameMap.width*2},(_,x)=>
        seen.has(key(x,y))?'o':host.gameMap.isWalkable(x*2,y*2)?'.':'#').join('')).join('\n');
      throw new Error(`no 11F route ${start}->${goal} on ${host.mapName}, block=${host.gameMap.getBlock(3,6)}, door=${hasFlag(door().flag)}\n${grid}`);
    }
    path.unshift(edge.dir);cursor=edge.prev;
  }return path;
}
async function walkTo(x:number,y:number):Promise<void> { for(const direction of route([host.player.mapStepX,host.player.mapStepY],[x,y])) await oneStep(direction); }
async function menuTap(button:Button):Promise<void> { tap(button); await Promise.resolve(); }
async function beginEscapeRope():Promise<void> {
  host.bag.items=[{id:'ESCAPE_ROPE',count:1}]; setBattleAndStartSavedMenuItem(2); host.openStartMenu();
  for(let frame=0;frame<23;frame++){tick();await Promise.resolve();}
  await menuTap('a'); for(let frame=0;frame<16;frame++){tick();await Promise.resolve();}
  await menuTap('a'); for(let frame=0;frame<3;frame++){tick();await Promise.resolve();}
  await menuTap('a');
  await until(()=>host.state==='escape_rope',200,()=>[]);
}
async function beginDig():Promise<void> {
  const digger=mon(); digger.moves=[{id:'DIG',pp:10,maxPp:10}]; host.playerParty.length=0; host.playerParty.push(digger);
  setBattleAndStartSavedMenuItem(1); host.openStartMenu();
  for(let frame=0;frame<23;frame++){tick();await Promise.resolve();}
  await menuTap('a'); for(let frame=0;frame<24;frame++){tick();await Promise.resolve();}
  await menuTap('a'); for(let frame=0;frame<5;frame++){tick();await Promise.resolve();}
  await menuTap('a');
  await until(()=>host.state==='escape_rope',200,()=>[]);
}
async function finishEscapeRope():Promise<void> {
  for(let frame=0;frame<350&&(host.state==='escape_rope'||host.mapName!=='SaffronCity');frame++){
    tick(); await Promise.resolve();
  }
  expect(host.state).toBe('overworld');
}

const NEW_GAME=['GOT_STARTER','GOT_POKEDEX','FOLLOWED_OAK_INTO_LAB','BATTLED_RIVAL_IN_OAKS_LAB'];
function freshGame(...flags:string[]):void { restoreFlags([...NEW_GAME,...flags]); initializeToggleableObjectFlags(); live.defeatedTrainers.clear(); }
const npc=(id:string)=>host.overworldDeps().npcs.find(candidate=>candidate.data.id===id)!;
const where=(id:string)=>npc(id).hidden?'gone':`${npc(id).mapStepX},${npc(id).mapStepY} ${npc(id).direction}`;
function musicCalls():string[] {
  const calls:string[]=[];
  spy(vi.spyOn(audio,'stopAllMusic')).mockImplementation(()=>{calls.push('stop');});
  spy(vi.spyOn(audio,'playMusic')).mockImplementation(async name=>{calls.push(name);});
  spy(vi.spyOn(audio,'playDefaultMusic')).mockImplementation(async name=>{calls.push(`map ${name}`);});
  return calls;
}
/** Every frame on which something changed, counted from `zero`, until `done`. */
async function film(zero:number,people:readonly string[],calls:string[],done:()=>boolean,press:()=>Button[]=()=>[]):Promise<string[]> {
  const look=():string[]=>[`script ${getMapScript('SilphCo11F')}`,`lock ${joyIgnore()}`,`box ${live.textBox.active?'open':'shut'}`,
    `player ${host.player.direction}`,...people.map(id=>`${id} ${where(id)}`),
    `bubble ${getActiveScript()?.commands[getActiveScript()!.index]?.type==='emotionBubble'?'up':'down'}`,
    `fade ${getScriptGbFade()?.direction??'none'}`,`782 ${hasFlag(EVENT_782)}`,`pair beaten ${hasFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES)}`,
    `Giovanni beaten ${hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI)}`];
  const lines:string[]=[]; let last=look();
  for(let i=0;i<8000&&!done();i++) {
    const heard=calls.length; tick(press()); await Promise.resolve();
    const now=look(), changed=[...now.filter((value,index)=>value!==last[index]),...calls.slice(heard).map(name=>`music ${name}`)];
    if(changed.length)lines.push(`${frameNow()-zero}: ${changed.join(', ')}`);
    last=now;
  }
  expect(done(),lines.join('\n')).toBe(true);
  return lines;
}
/** One step onto a square, as a player holds it; returns the frame the step ends on. */
async function stepOnto(direction:Direction,x:number,y:number):Promise<number> {
  for(let i=0;i<60&&!(host.player.mapStepX===x&&host.player.mapStepY===y&&!host.player.isMoving);i++){tick([direction]);await Promise.resolve();}
  expect([host.player.mapStepX,host.player.mapStepY]).toEqual([x,y]);
  return frameNow();
}
const strong=()=>[mon(25,100)];

it('loads the exact 11F map, NPC slots, PC and four initially visible toggles through main.ts', async () => {
  await loadWorld('SilphCo11F',13,3,[mon()]);
  const data=JSON.parse(readFileSync('data/maps/SilphCo11F.json','utf8')) as {width:number;height:number;tileset:string;borderBlock:number;warps:unknown[];hiddenEvents:{x:number;y:number;scriptId:string;facing:string}[]};
  expect([host.mapName,data.width,data.height,data.tileset,data.borderBlock,data.warps.length]).toEqual(['SilphCo11F',9,9,'INTERIOR',0x0d,4]);
  expect(data.hiddenEvents).toEqual([{x:10,y:12,scriptId:'POKECENTER_PC',facing:'up'}]);
  expect(host.overworldDeps().npcs.map(npc=>[npc.data.id,npc.data.objectId,npc.mapStepX,npc.mapStepY,npc.hidden])).toEqual([
    ['silph_president',1,7,5,false],['beauty',2,10,5,false],['giovanni',3,6,9,false],
    ['james',4,2,8,false],['rocket',5,15,9,false],['jessie',6,3,8,false],
  ]);
  expect([3,4,5,6].map(id=>isObjectHidden('SilphCo11F',id))).toEqual([false,false,false,false]);
});

it('arrives and returns by stairs, elevator and pad with music, palette, Pikachu and no door redraw; dead warp 5,5 stays put', async () => {
  const arrivals=[
    ['SilphCo10F',10,1,'up','SilphCo11F',9,1],
    ['SilphCo11F',13,1,'up','SilphCoElevator',1,3],
    ['SilphCoElevator',1,3,'down','SilphCo11F',13,1],
    ['SilphCo7F',4,7,'right','SilphCo11F',3,2],
  ] as const;
  for(const [from,x,y,direction,to,tx,ty] of arrivals) {
    if(from==='SilphCo11F'||from==='SilphCoElevator') setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES);
    const redrawStarts:number[]=[];
    const original=MapBlockRedraw.prototype.tick;
    const redraw=spy(vi.spyOn(MapBlockRedraw.prototype,'tick').mockImplementation(function(this:MapBlockRedraw){
      if(this.framesElapsed===0)redrawStarts.push(frameNow()); return original.call(this);
    }));
    await loadWorld(from,x,y,[mon()]); redrawStarts.length=0; await oneStep(direction); await waitForIdle();
    expect(at(),`${from} ${x},${y} ${direction}`).toEqual([to,tx,ty]);
    expect([getMapMusic(to),getMapPalette(to),host.pikachuFollower.visible,host.ow.doorExitStep,getActiveScript(),joyIgnore()])
      .toEqual(['silphco','SAFFRON',true,false,null,'none']);
    expect(redrawStarts).toEqual([]);
    redraw.mockRestore();
  }
  // Return from the 11F pad by stepping off and back onto the warp square after the one-shot encounter is beaten.
  await loadWorld('SilphCo11F',3,2,[mon()]); setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES);
  await oneStep('down'); expect(at()).toEqual(['SilphCo11F',3,3]); await oneStep('up'); await waitForIdle();
  expect(at()).toEqual(['SilphCo7F',5,7]);
  await loadWorld('SilphCo11F',5,5,[mon()]); const before=at();
  for(let i=0;i<60;i++)tick(['up']);
  expect([at(),host.state,getActiveScript()]).toEqual([before,'overworld',null]);
});

it('opens 11F CARD KEY from both squares, fails without it, and keeps the odd block open after return and CONTINUE', async () => {
  const row=door(); const fail=spy(vi.spyOn(TextBox.prototype,'print')); const sfx=spy(vi.spyOn(audio,'playSFX'));
  for(const x of [6,7]) {
    restoreFlags(['GOT_STARTER','GOT_POKEDEX','FOLLOWED_OAK_INTO_LAB','BATTLED_RIVAL_IN_OAKS_LAB']); host.bag.items=[]; await loadWorld('SilphCo11F',x,14,[]); sfx.mockClear(); host.player.direction='up';
    expect(host.gameMap.getBlock(row.x,row.y)).toBe(0x20);
    await pressA(); await waitForIdle();
    expect([printed(fail).includes('CardKeyFailText'),hasFlag(row.flag),host.gameMap.getBlock(row.x,row.y)])
      .toEqual([true,false,0x20]);
    expect(sfx.mock.calls).toEqual([]); sfx.mockClear();
    await oneStep('up'); expect(at()).toEqual(['SilphCo11F',x,14]);
  }
  for(const x of [6,7]) {
    restoreFlags([]); host.bag.items=[]; await loadWorld('SilphCo11F',x,14,[]); host.bag.add('CARD_KEY'); host.player.direction='up';
    const redrawStarts:number[]=[]; const redrawFrames:number[]=[]; const original=MapBlockRedraw.prototype.tick;
    const redraw=spy(vi.spyOn(MapBlockRedraw.prototype,'tick').mockImplementation(function(this:MapBlockRedraw){
      if(this.framesElapsed===0)redrawStarts.push(frameNow()); redrawFrames.push(frameNow()); return original.call(this);
    }));
    const success=spy(vi.spyOn(TextBox.prototype,'print'));
    await pressA(); await waitForIdle();
    await until(()=>hasFlag(row.flag),200,()=>[]); await waitForIdle();
    expect(printed(success)).toContain('CardKeySuccessText');
    expect([hasFlag(row.flag),host.gameMap.getBlock(row.x,row.y),host.bag.getCount('CARD_KEY')]).toEqual([true,0x03,1]);
    expect([redrawStarts.length,redrawFrames.length]).toEqual([1,14]);
    redraw.mockRestore();
    await loadWorld('SilphCo11F',x,14,[]); expect(host.gameMap.getBlock(row.x,row.y)).toBe(0x03);
    storage(); host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; await waitForIdle();
    expect([at()[0],hasFlag(row.flag),host.gameMap.getBlock(row.x,row.y),getActiveScript(),joyIgnore()])
      .toEqual(['SilphCo11F',true,0x03,null,'none']);
  }
  await loadWorld('SilphCo10F',10,7,[]); host.bag.add('CARD_KEY'); host.player.direction='down';
  const originalGetTile=host.gameMap.getTileAt.bind(host.gameMap);
  const getTile=spy(vi.spyOn(host.gameMap,'getTileAt').mockImplementation((tx:number,ty:number)=>
    tx===20&&ty===17?0x5e:originalGetTile(tx,ty)));
  const rejected=spy(vi.spyOn(TextBox.prototype,'print'));
  rejected.mockClear();
  tap('a'); for(let frame=0;frame<8;frame++)tick();
  expect([getTile.mock.results.some(result=>result.value===0x5e),getActiveScript(),live.textBox.active,printed(rejected),
    hasFlag('EVENT_SILPH_CO_10_UNLOCKED_DOOR')]).toEqual([true,null,false,[],false]);
  getTile.mockRestore(); rejected.mockRestore();
});

const seesPlayer=async():Promise<boolean>=>{ for(let i=0;i<90;i++){tick();await Promise.resolve();if(host.state!=='overworld')return true;} return false; };
async function rocketSees(y:number,...flags:string[]):Promise<boolean> {
  resetMainBattleRig(); freshGame(...flags); await loadWorld('SilphCo11F',14,y,strong()); npc('rocket').data.defeated=false;
  await stepOnto('right',15,y); const seen=await seesPlayer();
  if(seen)expect(host.ow.engagedNpc?.data.id).toBe('rocket');
  return seen;
}
it('ROCKET 40 sees the player on (15,8), (15,7) and (15,6), not on (15,5), and on none of them with EVENT_782 set', async () => {
  const seen:[number,boolean,boolean][]=[];
  for(const y of [8,7,6,5])seen.push([y,await rocketSees(y),await rocketSees(y,EVENT_782)]);
  expect(seen).toEqual([[8,true,false],[7,true,false],[6,true,false],[5,false,false]]);
  // Walking down the corridor without stopping, he catches the player on the same square.
  resetMainBattleRig(); freshGame(); await loadWorld('SilphCo11F',15,3,strong()); npc('rocket').data.defeated=false;
  for(let i=0;i<200&&host.state==='overworld';i++){tick(['down']);await Promise.resolve();}
  expect([at(),host.state,host.ow.engagedNpc?.data.id]).toEqual([['SilphCo11F',15,6],'emotion_bubble','rocket']);
});

it('ROCKET 40 speaks before, during and after his battle', async () => {
  const shown=spy(vi.spyOn(MapDialogue.prototype,'show'));
  await loadWorld('SilphCo11F',14,8,strong()); npc('rocket').data.defeated=false; await stepOnto('right',15,8); await toBattle();
  expect(shown.mock.calls.map(([text])=>text)).toEqual(['Halt! Do you have\nan appointment\nwith my BOSS?']);
  const battle=host.session!;
  expect([battle.state.wCurOpponent,battle.state.mem[W_TRAINER_NO]]).toEqual([getTrainerClass('ROCKET')!.id+200,40]);
  expect(npc('rocket').data.endBattleTextLabels).toEqual({win:'SilphCo11FRocketEndBattleText',lose:'SilphCo11FRocketEndBattleText'});
  await finishBattle(true); await waitForIdle();
  expect(battle.textLog).toContainEqual({label:'TrainerEndBattleText',complete:true});
  shown.mockClear(); await loadWorld('SilphCo11F',14,9,strong()); host.player.direction='right';
  await until(()=>live.textBox.active,60,()=>['a']); await waitForIdle();
  expect(shown.mock.calls.map(([text])=>text)).toEqual(['Watch your step,\nmy BOSS likes his\nPOKéMON tough!']);
  expect(at()).toEqual(['SilphCo11F',14,9]);
});

// Note 398 §23.4, with no button held: text 8 closes on frame 160. A walk is one square every 18 frames.
// The ASM's states 7, 8, 10 and 11 fall through from 6 and 9, so they never show.
const walked=(who:string,from:number,squares:readonly string[]):string[]=>squares.map((square,index)=>`${from+18*index}: ${who} ${square}`);
const PAIR=[
  { x:3, flags:[false,false], james:['2,7 up','2,6 up','2,5 up','2,4 up','2,3 up'], jamesTurns:['254: james 2,3 right'], script9:257,
    jessie:['3,7 up','3,6 up','3,5 up','3,4 up'], jessieTurns:'332: lock controls', text9:335, end:['2,3 right','3,4 up'], down:['2,3 down','3,4 down'] },
  { x:2, flags:[true,false], james:['2,7 up','2,6 up','2,5 up','2,4 up'], jamesTurns:[], script9:239,
    jessie:['3,7 up','3,6 up','3,5 up','3,4 up','3,3 up'], jessieTurns:'332: lock controls, jessie 3,3 left', text9:335, end:['2,4 up','3,3 left'], down:['2,4 down','3,3 down'] },
  { x:1, flags:[false,true], james:['2,7 up','2,6 up','1,6 left','1,5 up','1,4 up'], jamesTurns:[], script9:257,
    jessie:['3,7 up','3,6 up','3,5 up','2,5 left','2,4 up','2,3 up'], jessieTurns:'368: lock controls, jessie 2,3 left', text9:371, end:['1,4 up','2,3 left'], down:['1,4 down','2,3 down'] },
] as const;
it.each(PAIR)('Jessie and James from x = $x: every square, facing, lock and song on its frame, trainer 45, then the win', async row => {
  const {x}=row; await loadWorld('SilphCo11F',x,2,strong()); const calls=musicCalls(); const print=spy(vi.spyOn(TextBox.prototype,'print'));
  const before=await stepOnto('down',x,3);
  const trace=await film(before,['james','jessie'],calls,()=>frameNow()-before>=row.text9);
  expect(trace.filter(line=>!/bubble|player/.test(line))).toEqual([
    '2: lock controls, box open, music stop, music meetjessiejames',
    '160: script 5, lock all, box shut, 782 true', '162: script 6, james 2,7 up',
    ...walked('james',162,row.james).slice(1), ...row.jamesTurns, `${row.script9}: script 9`,
    ...walked('jessie',row.script9+1,row.jessie),
    row.jessieTurns, `${row.text9}: box open`,
  ]);
  expect([hasFlag('EVENT_SILPH_CO_11_JESSIE_JAMES_ON_MIDDLE'),hasFlag('EVENT_SILPH_CO_11_JESSIE_JAMES_ON_LEFT')]).toEqual(row.flags);
  expect(printed(print)[0]).toBe('_SilphCoJessieJamesText1');

  await until(()=>!live.textBox.active,2000); expect([getMapScript('SilphCo11F'),joyIgnore()]).toEqual([12,'none']);
  await toBattle();
  expect([where('james'),where('jessie'),host.player.direction]).toEqual([...row.end,'down']);
  expect([host.session!.state.wCurOpponent,host.session!.state.mem[W_TRAINER_NO]]).toEqual([getTrainerClass('ROCKET')!.id+200,45]);
  await finishBattle(true); await until(()=>live.textBox.active,200,()=>[]);
  expect([where('james'),where('jessie'),joyIgnore()]).toEqual([...row.down,'controls']);
  // Text 10 needs no button: a frame after its last letter, its own 64, then the box's usual 19 to close.
  calls.length=0; let shown=textShown(), lastLetter=frameNow();
  await until(()=>{ const now=textShown(); if(live.textBox.active&&now!==shown){shown=now;lastLetter=frameNow();} return !live.textBox.active; },2000);
  expect(frameNow()-lastLetter).toBe(1+64+19);
  expect([getMapScript('SilphCo11F'),joyIgnore(),calls]).toEqual([13,'all',['stop','meetjessiejames']]);
  expect(printed(print)).toEqual(['_SilphCoJessieJamesText1','SilphCoJessieJamesText2','SilphCoJessieJamesText4']);
  const closed=frameNow();
  expect(await film(closed,['james','jessie'],calls,()=>host.state==='overworld'&&joyIgnore()==='none')).toEqual([
    '3: fade out','35: fade none','36: james gone, jessie gone','40: fade in','72: fade none','73: script 14',
    '75: music map silphco','76: script 0, lock none, 782 false, pair beaten true',
  ]);
  // Gone for good, and the square does nothing now.
  for(const again of ['return','CONTINUE']) {
    if(again==='return')await loadWorld('SilphCo11F',3,2,strong());
    else { storage(); host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; await waitForIdle(); }
    expect([where('james'),where('jessie')],again).toEqual(['gone','gone']);
  }
  await stepOnto('down',3,3); for(let i=0;i<30;i++)tick();
  expect([host.state,joyIgnore(),getMapScript('SilphCo11F'),live.textBox.active]).toEqual(['overworld','none',0,false]);
});

it('text 8 turns the player down, then shows the bubble over them for its frames, and closes without a button', async () => {
  // In play the player always arrives from above and already faces down; from below, the turn shows.
  await loadWorld('SilphCo11F',2,4,strong()); const calls=musicCalls(); const before=await stepOnto('up',2,3);
  const trace=await film(before,[],calls,()=>getMapScript('SilphCo11F')===5);
  expect(trace).toEqual(['2: lock controls, box open, music stop, music meetjessiejames','60: player down, bubble up','121: bubble down','160: script 5, lock all, box shut, 782 true']);
});

it('after a loss to Jessie and James: EVENT_782 stays set, ROCKET 40 ignores the player, and the scene repeats until it is won', async () => {
  live.lastBlackoutWarp={destMap:'SaffronCity',destWarpId:0};
  setWeakParty(); await loadWorld('SilphCo11F',3,2,[host.playerParty[0]!]); await stepOnto('down',3,3); await toBattle(); await finishBattle(false);
  await until(()=>host.state==='overworld'&&host.mapName!=='SilphCo11F',40000,()=>battlePulse(false));
  const state=()=>[hasFlag(EVENT_782),hasFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES),getMapScript('SilphCo11F'),joyIgnore()];
  expect(state()).toEqual([true,false,0,'none']);
  await loadWorld('SilphCo11F',14,6,strong()); npc('rocket').data.defeated=false; await stepOnto('right',15,6);
  expect([await seesPlayer(),at()]).toEqual([false,['SilphCo11F',15,6]]);
  await loadWorld('SilphCo11F',3,2,strong()); expect([where('james'),where('jessie')]).toEqual(['2,8 up','3,8 up']);
  await stepOnto('down',3,3); await toBattle(); expect(host.session!.state.mem[W_TRAINER_NO]).toBe(45);
  await finishBattle(true); await until(()=>getMapScript('SilphCo11F')===0,5000); await waitForIdle();
  expect(state()).toEqual([false,true,0,'none']);
  await loadWorld('SilphCo11F',14,6,strong()); npc('rocket').data.defeated=false; await stepOnto('right',15,6);
  expect(await seesPlayer()).toBe(true);
});

// Note 398 §23.5. wCoordIndex 1 is (6,13): the player looks up at him. (7,12) is the other one.
it.each([
  { x:6, y:13, player:'up', giovanni:'down', turn:[] },
  { x:7, y:12, player:'left', giovanni:'right', turn:['107: player left, giovanni 6,12 right'] },
] as const)('Giovanni from ($x,$y): his walk, both facings, the lock and the song on their frames, trainer 2, then the win', async row => {
  const {x,y}=row; freshGame(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES,door().flag);
  await loadWorld('SilphCo11F',x,y+1,strong()); const calls=musicCalls(); const print=spy(vi.spyOn(TextBox.prototype,'print'));
  const before=await stepOnto('up',x,y);
  expect(await film(before,['giovanni'],calls,()=>live.textBox.active)).toEqual(['2: lock dpad, box open']);
  await until(()=>!live.textBox.active,2000);
  expect([joyIgnore(),getMapScript('SilphCo11F'),where('giovanni')]).toEqual(['all',4,'6,9 down']);
  expect(await film(frameNow(),['giovanni'],calls,()=>host.state!=='overworld'&&host.state!=='script')).toEqual([
    '3: giovanni 6,10 down','37: giovanni 6,11 down','71: giovanni 6,12 down',...row.turn,'110: script 3, lock none, music stop, music meeteviltrainer',
  ]);
  await toBattle();
  expect([where('giovanni'),host.player.direction]).toEqual([`6,12 ${row.giovanni}`,row.player]);
  expect([host.session!.state.wCurOpponent,host.session!.state.mem[W_TRAINER_NO]]).toEqual([getTrainerClass('GIOVANNI')!.id+200,2]);
  await finishBattle(true); host.player.direction='down'; npc('giovanni').direction='up'; // SilphCo11FSetPlayerDirFacingScript runs again
  await until(()=>live.textBox.active,200,()=>[]);
  expect([where('giovanni'),host.player.direction,joyIgnore()]).toEqual([`6,12 ${row.giovanni}`,row.player,'dpad']);
  await until(()=>!live.textBox.active,4000); expect(getScriptGbFade()?.direction).toBe('out');
  expect(printed(print)).toEqual(['SilphCo11FGiovanniText','SilphCo11FGiovanniYouRuinedOurPlansText']);
  // The flag is still clear on the fade in's last step (68), and set with control.
  expect(await film(frameNow(),['giovanni','rocket'],calls,()=>host.state==='overworld')).toEqual([
    '32: fade none','33: giovanni gone, rocket gone','36: fade in','68: fade none','69: script 0, lock none, Giovanni beaten true',
  ]);
});

// Note 398 §28.2. (6,9) is the screen's top row from (6,13). A walking pass gives no picture; DisplayTextIDInit's UpdateSprites does.
it('Giovanni shows at the top edge from (6,13) as his box opens, and stays until he walks', async () => {
  freshGame(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES,door().flag);
  await loadWorld('SilphCo11F',6,14,strong()); resetGameLoopClock(); const seen=()=>npc('giovanni').collisionSprite(0,0,3).available;
  const strip=()=>Array.from({length:12},(_,y)=>Array.from({length:16},(_,x)=>Array.from(output.pixel(64+x,y).slice(0,3)).join(',')).join(' ')).join('\n');
  const frames:{box:boolean;seen:boolean;strip:string}[]=[];
  for(let i=0;i<900;i++) {
    gameLoopFrame(i<20&&!live.textBox.active?['up']:pulseA()); await Promise.resolve();
    const box=live.textBox.active, last=frames[frames.length-1]; if(!box&&last?.box)break;
    if(host.player.mapStepY===13&&!host.player.isMoving)
      frames.push({box,seen:seen(),strip:!last||frames.length<30||frames.length%16===0?strip():last.strip});
  }
  const before=frames.filter(frame=>!frame.box), open=frames.filter(frame=>frame.box);
  expect(before.length).toBeGreaterThan(0); expect(open.length).toBeGreaterThan(100);
  expect(before.map(frame=>frame.seen)).toEqual(before.map(()=>false)); expect(open.map(frame=>frame.seen)).toEqual(open.map(()=>true));
  expect(new Set(before.map(frame=>frame.strip)).size).toBe(1); expect(new Set(open.map(frame=>frame.strip)).size).toBe(1);
  const floor=before[0]!.strip.split('\n').map(line=>line.split(' ')), him=open[0]!.strip.split('\n').map(line=>line.split(' '));
  // The cartridge shows 12 lines of him. The port's camera draws every map 4 px too high (A6b F-1), so 8 are left.
  expect(him.map((line,y)=>line.some((colour,x)=>colour!==floor[y]![x]))).toEqual(Array.from({length:12},(_,y)=>y<8));
});

it('after a loss to Giovanni: he is back on (6,9) and the scene repeats', async () => {
  live.lastBlackoutWarp={destMap:'SaffronCity',destWarpId:0};
  freshGame(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES,door().flag);
  setWeakParty(); await loadWorld('SilphCo11F',6,14,[host.playerParty[0]!]); await stepOnto('up',6,13); await toBattle();
  expect(host.session!.state.mem[W_TRAINER_NO]).toBe(2); await finishBattle(false);
  await until(()=>host.state==='overworld'&&host.mapName!=='SilphCo11F',40000,()=>battlePulse(false));
  expect([hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI),getMapScript('SilphCo11F'),joyIgnore()]).toEqual([false,0,'none']);
  await loadWorld('SilphCo11F',6,14,strong()); expect(where('giovanni')).toBe('6,9 down');
  await stepOnto('up',6,13); await toBattle();
  expect([host.session!.state.mem[W_TRAINER_NO],where('giovanni')]).toEqual([2,'6,12 down']);
});

it('hides the exact Rocket list and shows Saffron objects 8–D after the real Giovanni win, including after CONTINUE', async () => {
  const hide=[0x0b,0x0c,0x0d,0x0e,0x0f,0x10,0x11,0x18,0x19,
    0x8e,0x8f,0x90,0x91,0x92,0x93,0x95,0x96,0x97,0x9b,0x9c,0x9d,0x9e,
    0xa2,0xa3,0xa4,0xa7,0xa8,0xa9,0xaa,0xaf,0xb0,0xb1,0xb2,0xb3,0xb4,0xb5,0xb6,0xbb,0xbc,0xbd,0xbe];
  const show=[0x12,0x13,0x14,0x15,0x16,0x17];
  setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES); setFlag(door().flag);
  await loadWorld('SilphCo11F',6,14,[mon(25,100)]); await oneStep('up'); await toBattle(); await finishBattle(true);
  await until(()=>hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI),12000,gamePulse); await waitForIdle();
  expect(hide.map(isToggledOff)).toEqual(hide.map(()=>true));
  expect(show.map(isToggledOff)).toEqual(show.map(()=>false));
  expect([isToggledOff(0xab),isToggledOff(0xb7)]).toEqual([false,false]);
  expect([3,4,5,6].map(id=>isObjectHidden('SilphCo11F',id))).toEqual([true,true,true,true]);

  await loadWorld('SilphCo2F',24,3,[]);
  expect([isObjectHidden('SilphCo2F',1),isObjectHidden('SilphCo2F',2),isObjectHidden('SilphCo2F',3),
    isObjectHidden('SilphCo2F',4),isObjectHidden('SilphCo2F',5)]).toEqual([false,true,true,true,true]);
  await loadWorld('SilphCo10F',8,14,[]);
  expect([isObjectHidden('SilphCo10F',1),isObjectHidden('SilphCo10F',2),isObjectHidden('SilphCo10F',3),
    isObjectHidden('SilphCo10F',4),isObjectHidden('SilphCo10F',5),isObjectHidden('SilphCo10F',6)]).toEqual([true,true,false,false,false,false]);
  await loadWorld('SaffronCity',9,30,[]);
  expect([1,2,3,4,5,6,7,14].map(id=>isObjectHidden('SaffronCity',id))).toEqual([true,true,true,true,true,true,true,true]);
  expect([8,9,10,11,12,13].map(id=>isObjectHidden('SaffronCity',id))).toEqual([false,false,false,false,false,false]);
  await loadWorld('SilphCo1F',4,4,[]);
  expect([isObjectHidden('SilphCo1F',1),host.overworldDeps().npcs.find(npc=>npc.data.id==='link_receptionist')?.hidden])
    .toEqual([false,false]);
  await loadWorld('SilphCo11F',7,5,[]);
  const people=host.overworldDeps().npcs;
  expect(people.map(npc=>[npc.data.id,npc.hidden])).toEqual([
    ['silph_president',false],['beauty',false],['giovanni',true],['james',true],['rocket',true],['jessie',true],
  ]);
  storage(); host.writeSave(); host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; await waitForIdle();
  expect(hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI)).toBe(true);
  expect(hide.map(isToggledOff)).toEqual(hide.map(()=>true));
  expect(show.map(isToggledOff)).toEqual(show.map(()=>false));
});

it('gives the president’s MASTER BALL, repeats the explanation, retries two full-bag visits, then gives it after room opens; beauty talks from both sides', async () => {
  const receiptFlags:boolean[]=[]; const original=TextBox.prototype.print;
  const print=spy(vi.spyOn(TextBox.prototype,'print').mockImplementation(function(this:TextBox,...args:Parameters<TextBox['print']>) {
    const source=args[0];
    if(source&&typeof source==='object'&&'program'in source&&source.program==='SilphCo11FSilphPresidentText.ReceivedMasterBallText')
      receiptFlags.push(hasFlag(EVENT_GOT_MASTER_BALL));
    return original.apply(this,args);
  }));
  await loadWorld('SilphCo11F',6,5,[]); host.player.direction='right';
  await pressA(); await waitForIdle();
  expect([host.bag.getCount('MASTER_BALL'),hasFlag(EVENT_GOT_MASTER_BALL),printed(print)])
    .toEqual([1,true,['SilphCo11FSilphPresidentText.Text','SilphCo11FSilphPresidentText.ReceivedMasterBallText']]);
  expect(receiptFlags).toEqual([false]);
  print.mockClear(); host.player.direction='right'; await pressA(); await waitForIdle();
  expect([host.bag.getCount('MASTER_BALL'),printed(print)]).toEqual([1,['SilphCo11FSilphPresidentText.MasterBallDescriptionText']]);

  clearFlag(EVENT_GOT_MASTER_BALL); host.bag.items=Array.from({length:BAG_ITEM_CAPACITY},(_,index)=>({id:`ITEM_${index}`,count:1}));
  print.mockClear(); host.player.direction='right'; await pressA(); await waitForIdle();
  expect([hasFlag(EVENT_GOT_MASTER_BALL),printed(print)]).toEqual([false,['SilphCo11FSilphPresidentText.Text','SilphCo11FSilphPresidentText.NoRoomText']]);
  print.mockClear(); host.player.direction='right'; await pressA(); await waitForIdle();
  expect([hasFlag(EVENT_GOT_MASTER_BALL),printed(print)]).toEqual([false,['SilphCo11FSilphPresidentText.Text','SilphCo11FSilphPresidentText.NoRoomText']]);
  host.bag.items.pop(); print.mockClear(); receiptFlags.length=0; host.player.direction='right'; await pressA(); await waitForIdle();
  expect([hasFlag(EVENT_GOT_MASTER_BALL),host.bag.getCount('MASTER_BALL'),receiptFlags])
    .toEqual([true,1,[false]]);

  const beauty=spy(vi.spyOn(MapDialogue.prototype,'show'));
  for(const [x,y,direction] of [[11,5,'left'],[10,6,'up']] as const) {
    await loadWorld('SilphCo11F',x,y,[]); host.player.direction=direction; beauty.mockClear(); await pressA(); await waitForIdle();
    expect(beauty.mock.calls.map(([text])=>text)).toEqual([expect.stringContaining('SECRETARY: Thank')]);
  }
});

it('opens the hidden PC only from (10,13) facing up and resolves its two PC sounds to Audio 3', async () => {
  const sfx=spy(vi.spyOn(audio,'playSFX'));
  for(const [x,y,direction] of [[10,11,'down'],[9,12,'right'],[11,12,'left']] as const) {
    await loadWorld('SilphCo11F',x,y,[]); sfx.mockClear(); host.player.direction=direction; tap('a');
    for(let frame=0;frame<12;frame++)tick();
    expect([host.state,getActiveScript(),live.textBox.active,sfx.mock.calls]).toEqual(['overworld',null,false,[]]);
  }
  await loadWorld('SilphCo11F',10,13,[]); sfx.mockClear(); host.player.direction='up'; await pressA();
  expect(getActiveScript()?.commands.some(command=>command.type==='pc'&&command.mode==='generic')).toBe(true);
  while(live.textBox.isWaitingForInput)tap('a');
  await until(()=>sfx.mock.calls.some(([name])=>name==='enter_pc'),1000,pulseA);
  expect(getActiveScript()?.commands[getActiveScript()!.index]).toMatchObject({type:'pc',mode:'generic'});
  expect(sfx.mock.calls.map(([name])=>name)).toEqual(expect.arrayContaining(['turn_on_pc','enter_pc']));
  expect([sfxNameForSound(0x99,0x1f),sfxNameForSound(0x9b,0x1f)]).toEqual(['turn_on_pc_3','enter_pc_3']);
});

it('walks from 7F’s pad through Jessie and James, the CARD KEY door, Giovanni and the president', async () => {
  host.bag.items=[]; await loadWorld('SilphCo7F',4,7,[mon(25,100)]);
  await oneStep('right'); await waitForIdle(); expect([...at(),host.pikachuFollower.visible]).toEqual(['SilphCo11F',3,2,true]);
  expect([hasFlag(door().flag),host.gameMap.getBlock(3,6),host.ow.curMapLoaded1,getActiveScript(),joyIgnore()])
    .toEqual([false,0x20,false,null,'none']);
  await oneStep('down'); await toBattle();
  expect(host.session!.state.mem[W_TRAINER_NO]).toBe(45);
  await finishBattle(true); await until(()=>hasFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES),12000,gamePulse); await waitForIdle();
  expect([hasFlag(EVENT_782),isObjectHidden('SilphCo11F',4),isObjectHidden('SilphCo11F',6)]).toEqual([false,true,true]);
  expect([host.gameMap.getBlock(3,6),host.ow.curMapLoaded1,getActiveScript(),joyIgnore()]).toEqual([0x20,false,null,'none']);

  host.bag.add('CARD_KEY'); await walkTo(6,14);
  expect([at(),host.gameMap.getBlock(3,6),hasFlag(door().flag)],'door must still be shut before the CARD KEY press')
    .toEqual([['SilphCo11F',6,14],0x20,false]);
  host.player.direction='up'; await pressA(); await waitForIdle();
  await until(()=>hasFlag(door().flag),200,()=>[]); await waitForIdle();
  expect([hasFlag(door().flag),host.gameMap.getBlock(3,6)],JSON.stringify({at:at(),facing:host.player.direction,
    target:host.player.getFacingTile(),block:host.gameMap.getBlock(3,6),tile:host.gameMap.getTileAt(12,29),bag:host.bag.getCount('CARD_KEY'),
    state:host.state,script:getActiveScript(),text:textShown()})).toEqual([true,0x03]);
  await oneStep('up'); await toBattle();
  expect([host.session!.state.wCurOpponent,host.session!.state.mem[W_TRAINER_NO]])
    .toEqual([getTrainerClass('GIOVANNI')!.id+200,2]);
  await finishBattle(true); await until(()=>hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI),12000,gamePulse); await waitForIdle();

  expect([hasFlag(door().flag),host.gameMap.getBlock(3,6),isObjectHidden('SilphCo11F',3)])
    .toEqual([true,0x03,true]);
  await walkTo(6,5); expect(host.pikachuFollower.visible).toBe(true); host.player.direction='right';
  const print=spy(vi.spyOn(TextBox.prototype,'print')); await pressA(); await waitForIdle();
  expect([host.bag.getCount('MASTER_BALL'),hasFlag(EVENT_GOT_MASTER_BALL),printed(print)])
    .toEqual([1,true,['SilphCo11FSilphPresidentText.Text','SilphCo11FSilphPresidentText.ReceivedMasterBallText']]);
});

it.each([
  {x:13,y:3,method:'ESCAPE_ROPE'}, {x:7,y:11,method:'ESCAPE_ROPE'},
  {x:13,y:3,method:'DIG'}, {x:7,y:11,method:'DIG'},
] as const)('$method from SilphCo11F ($x,$y) returns to the Saffron center mat', async ({x,y,method}) => {
  await loadWorld('SilphCo11F',x,y,[mon()]); live.lastBlackoutWarp={destMap:'SaffronCity',destWarpId:6};
  if(method==='ESCAPE_ROPE') await beginEscapeRope(); else await beginDig();
  await finishEscapeRope();
  expect([host.mapName,host.player.mapStepX,host.player.mapStepY,live.lastBlackoutWarp,
    getActiveScript(),live.textBox.active,joyIgnore()])
    .toEqual(['SaffronCity',9,30,{destMap:'SaffronCity',destWarpId:6},null,false,'none']);
  expect(host.bag.getCount('ESCAPE_ROPE')).toBe(0);
});

// Note 398 §23.7 (a). GBFadeOutToBlack leaves the palettes black until GBFadeInFromBlack writes them. The count is the port's own (J2).
const start=(commands:()=>ScriptCommand[])=>()=>host.startScript(commands());
it.each([
  ['Mt. Moon, Jessie and James','MtMoonB2F',4,5,8,start(jessieJamesFadeOut)],
  ['Pokemon Tower 7F, Jessie and James','PokemonTower7F',10,10,5,start(pokemonTower7FJessieJamesFadeOut)],
  ['Rocket Hideout B4F, Jessie and James','RocketHideoutB4F',24,11,8,start(rocketHideoutB4FJessieJamesFadeOut)],
  ['Rocket Hideout B4F, Giovanni','RocketHideoutB4F',25,6,1,start(()=>rocketHideoutB4FGiovanniWon(()=>{}))],
  ['Cerulean, the TM28 Rocket','CeruleanCity',30,9,1,start(()=>getTextHandler('CeruleanCity',2)!({hasFlag,bag:host.bag,player:host.player} as never))],
  ['11F, Jessie and James','SilphCo11F',2,9,5,()=>setMapScript('SilphCo11F',13)],
  ['11F, Giovanni','SilphCo11F',6,14,4,()=>setMapScript('SilphCo11F',3)],
] as const)('the screen stays black between the two fades: %s', async (_name,map,x,y,frames,begin) => {
  freshGame('BEAT_CERULEAN_ROCKET_THIEF','EVENT_BEAT_MT_MOON_3_JESSIE_JAMES','EVENT_BEAT_POKEMONTOWER_7_JESSIE_JAMES',door().flag);
  if(map!=='SilphCo11F'||y===14)setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES);
  host.bag.items=[]; await world(map,x,y,[mon()]); for(let i=0;i<4;i++)tick();
  begin(); resetGameLoopClock();
  const colours=()=>{ const found=new Set<string>(); for(let py=0;py<144;py++)for(let px=0;px<160;px++)found.add(Array.from(output.pixel(px,py).slice(0,3)).join(',')); return [...found]; };
  for(let i=0;i<4000&&getScriptGbFade()?.direction!=='out';i++){gameLoopFrame(pulseA());await Promise.resolve();}
  expect(getScriptGbFade()).toMatchObject({direction:'out',palette:'black'});
  for(let i=0;i<40&&getScriptGbFade();i++){ if(getScriptGbFade()!.elapsed>=25)expect(colours()).toHaveLength(1); gameLoopFrame(); await Promise.resolve(); }
  const held:string[][]=[];
  for(let i=0;i<40&&!getScriptGbFade();i++){held.push(colours());gameLoopFrame();await Promise.resolve();}
  expect(getScriptGbFade()).toMatchObject({direction:'in',palette:'black'});
  expect(held.map(found=>found.length)).toEqual(Array(frames).fill(1));
  const [red,green,blue]=held[0]![0]!.split(',').map(Number);
  expect(Math.max(red!,green!,blue!)).toBeLessThan(64);
  for(let i=0;i<40&&getScriptGbFade();i++){gameLoopFrame();await Promise.resolve();}
  gameLoopFrame(); expect(colours().length).toBeGreaterThan(2);
});

// Note 398 §23.7 (b). BIT_STANDING_ON_WARP is inside the saved block, so holding the exit after CONTINUE leaves as it does without a save.
it.each([
  ['SilphCo6F',18,1,'SilphCoElevator',1,3], ['SilphCo11F',13,1,'SilphCoElevator',1,3],
  ['CeladonMart2F',1,2,'CeladonMartElevator',1,3], ['SaffronCity',9,30,'SaffronPokecenter',3,7],
] as const)('after CONTINUE on the mat entered from %s, holding down walks straight out', async (from,fx,fy,map,x,y) => {
  const saved=storage(); freshGame(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES);
  const wait=()=>new Promise(resolve=>setImmediate(resolve)); // the map's JSON arrives between frames
  const enter=async()=>{
    await loadWorld(from,fx,fy,[mon()]);
    for(let i=0;i<200&&host.gameMap.mapData?.name===from;i++){tick(['up']);await wait();}
    for(let i=0;i<300&&(host.state!=='overworld'||host.player.isBusy||host.ow.doorExitStep);i++){tick();await wait();}
    for(let i=0;i<20;i++){tick();await wait();} expect(at()).toEqual([map,x,y]);
  };
  const resume=async()=>{ host.reset(); await host.loadSavedGame(); await host.finishFade(); host.state='overworld'; for(let i=0;i<20;i++){tick();await wait();} expect(at()).toEqual([map,x,y]); };
  const hold=async()=>{ let frames=0; for(;frames<200&&host.gameMap.mapData?.name===map;frames++){tick(['down']);await wait();} return frames; };
  await enter(); expect(await hold(),'without a save').toBe(36); expect(at()[0]).toBe(from);
  await enter(); host.writeSave(); const record=JSON.parse(saved.get('p151-s')!) as Record<string,unknown>;
  expect(record.standingOnWarp).toBe(true);
  await resume(); expect(await hold(),'after CONTINUE').toBe(36); expect(at()[0]).toBe(from);
  // A save from before the field: the player steps off the mat and back on, as until now.
  delete record.standingOnWarp; saved.set('p151-s',JSON.stringify(record));
  await resume(); expect(await hold(),'an old save').toBe(200); expect(at()).toEqual([map,x,y]);
});

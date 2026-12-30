import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { createHash } from 'node:crypto';
import { loadBattleData, createPokemon } from './data';
import { loadTextPrograms } from '../text/program_data';
import { battleWorld } from '../test/battle_world_fixture';
import { rig, musicData, sfxData } from '../test/audio_rig';
import { PlaySound } from '../audio/play_sound';
import { isCry, sfxModifierState } from '../audio/sfx_modifiers';
import { engineHost } from '../audio/request_host';
import { MOVE_SFX_FILES, musicIdentity, musicNameForSound } from '../audio/sound_ids';
import { setLowHealthAlarm, setLowHealthAlarmDisabled, setLowHealthChannel5, lowHealthAlarm, lowHealthChannel5 } from '../audio/low_health_alarm';
import { setPlayerName } from '../core/player_state';
import { resetListStateForEmptySlot } from '../list_state';
import { textBgTransfer } from '../text/bg_transfer';
import { setKey, updateInput, syncJoypadRead, readJoypad, isPassPressed } from '../input';
import { loadBattleSessionData, createBattleSession, createSessionRandom, battleTextSoundOwner } from './battle_session';
import { TEXT_SOUND_IDS } from '../audio/sound_ids';
import { TextProgramRunner } from '../text/text_runner';
import { TextScreen } from '../text/text_printer';
import { BattleAudio } from './battle_audio';
import { BattleMenuScreen } from './battle_menu_screen';
import { BattleHost } from './battle_host';
import { BattleState, A } from './battle_state';
import { renderBattleScreen } from './battle_screen_render';
import { INIT } from './battle_init';
import { D } from './battle_end_state';
import { TRAINER_AI_POINTERS } from './battle_trainer_ai';
import { MOVE_ANIM } from './battle_move_anim';
import { BattleRandomState } from './battle_random_state';
import { getTextSpeed, setTextSpeed } from '../text/textbox';
import { decodePartyMon, partyRecordToPokemon } from './battle_party_codec';
import type { BattleWorld } from './battle_bridge';
import type { GameButton } from '../core';
import type { BattleSfx } from './battle_audio';
const keys:GameButton[]=['a','b','up','down','left','right','start','select'];
const decode=async(file:string)=>{const p=PNG.sync.read(readFileSync('static/'+file));return {width:p.width,height:p.height,data:p.data};};
const firstFetches = new Map<string, number>(), firstDecodes = new Map<string, number>();
beforeAll(async()=>{
 await loadBattleData();await loadTextPrograms();
 const fetchData=globalThis.fetch;
 const count=vi.spyOn(globalThis,'fetch').mockImplementation((url,init)=>{
  const name=String(url);firstFetches.set(name,(firstFetches.get(name)??0)+1);return fetchData(url,init);
 });
 try {
  const load=loadBattleSessionData(async file=>{firstDecodes.set(file,(firstDecodes.get(file)??0)+1);return decode(file);});
  expect(loadBattleSessionData(decode)).toBe(load);await load;
 } finally { count.mockRestore(); }
});
beforeEach(()=>{keys.forEach(k=>setKey(k,false));updateInput();syncJoypadRead();resetListStateForEmptySlot();setPlayerName('ASH');
  textBgTransfer.enabled=true;textBgTransfer.resetPortion();setLowHealthAlarm(0);setLowHealthAlarmDisabled(false);setLowHealthChannel5(0);
  Object.assign(sfxModifierState, { frequency: 0, tempo: 0, savedVolume: 0 });});
afterEach(()=>vi.restoreAllMocks());
function hash(data:ArrayLike<unknown>){return createHash('sha256').update(JSON.stringify(Array.from(data))).digest('hex').slice(0,12);}
function setup(options:{world?:Partial<BattleWorld>;frames?:(time:number)=>number;random?:ReturnType<typeof createSessionRandom>;scrollB?:boolean}={}){
 const r=rig();let time=0;
 const musicRequests:string[]=[];
 const banks=new PlaySound(engineHost(r.synth,r.music,r.sfx,(id,bank)=>{
   const name=musicNameForSound(id,bank);if(!name)throw new Error(`unexpected music ${id}:${bank}`);
   musicRequests.push(name);if(name==='defeatedwildmon')expect(r.music.isPlaying(),'victory must stop the previous music first').toBe(false);
   r.music.play(musicData(name));
 },undefined,()=>musicRequests.push('stop')));
 const framesNow=()=>options.frames?.(time)??time;
 const random=options.random??createSessionRandom(framesNow);
 const mon=createPokemon(25,20,'PIKACHU',{atk:9,def:8,spd:8,spc:8})!;mon.moves=[{id:'TACKLE',pp:35,maxPp:35}];
 const world=battleWorld({party:[mon],...options.world});
 const prior={done:r.sfx.onSfxChannelDone,enabled:r.sfx.channelEnabled,note:r.sfx.beforeNextNote,cleared:r.sfx.onSoundIdsCleared,control:r.music.audioControl};
 const session=createBattleSession(world,{random,audio:()=>({sfx:r.sfx,music:r.music,banks})});
 const initial=snapshotRam(session.state.mem);
 const start=()=>{banks.playMusic(musicIdentity('wildbattle')!);session.start();};
 const deltas:{at:number;cells:string[]}[]=[],frames:string[]=[],states:{at:number;id:number;hp:number;turn:number;type:number}[]=[];
 const observations:{at:number;id5:number;bank:number;grewComplete:boolean|undefined;audio:typeof r.synth.log}[]=[];
 let previous=Buffer.from(session.state.mem);
 const tick=(pressed:GameButton[]=[])=>{
   time++;keys.forEach(k=>setKey(k,pressed.includes(k)));updateInput();const audioStart=r.synth.log.length;
   if(session.pendingFrame!=='dark')r.update();
   const clock=r.synth.update;
   const frame=session.tick();expect(r.synth.update,'session must not own audio ticks').toBe(clock);
   frames.push(`${time}:${frame}:${hash(session.screen.cells)}:${hash(session.screen.visibleCells)}`);
   const changed:string[]=[];for(let i=0;i<65536;i++)if(previous[i]!==session.state.mem[i])changed.push(`${i.toString(16)}:${session.state.mem[i].toString(16)}`);
   if(changed.length)deltas.push({at:time,cells:changed});previous=Buffer.from(session.state.mem);
   states.push({at:time,id:session.state.wAnimationID,hp:session.state.wEnemyMonHP,turn:session.state.hWhoseTurn,type:session.state.wAnimationType});
   observations.push({at:time,id5:lowHealthChannel5(),bank:banks.audioBank,
     grewComplete:session.textLog.find(t=>t.label==='GrewLevelText')?.complete,audio:r.synth.log.slice(audioStart)});
   return frame;
 };
 const drive=(action:'fight'|'run'='fight',limit=6000)=>{
   start();
   for(let n=0;!session.done&&n<limit;n++){
     let pressed:GameButton[]=[];
     if(time%2===0){
       const screen=session.screen;
       const menu=!session.video.textBox.active && screen.at(10,14)==='F';
       if(action==='run'&&menu){
         pressed=screen.at(9,14)==='▶'||screen.at(9,16)==='▶'?['right']:screen.at(15,14)==='▶'?['down']:['a'];
       } else pressed=options.scrollB&&session.screen.at(11,3)==='A'?['b']:session.video.textBox.isWaitingForInput?['b']:['a'];
     }
     tick(pressed);
   }
   expect(session.done,JSON.stringify({time,text:session.textLog.slice(-6),state:states.slice(-2)})).toBe(true);
   const result=session.finish();
   expect(session.trainerAILog).toHaveLength(session.state.wAILayer2Encouragement);
   expect(session.trainerAILog.every(call=>call.frames===0&&call.carry===false)).toBe(true);
   expect(session.handoffs).toEqual({trainerEnvironment:0,other:0});return result;
 };
 return {r,banks,random,session,world,initial,prior,start,tick,drive,frames,deltas,states,observations,musicRequests,get time(){return time;}};
}
function snapshotRam(mem:Uint8Array){return Array.from(mem.entries()).filter(([,v])=>v).map(([a,v])=>`${a.toString(16)}:${v.toString(16)}`);}
it.each([[4, 0x5f, 0xcc, 1, 21], [2, 0x1d, 0, 0x80, 54]])(
 'plays the wild species %i on the battle owner before starting the appearance text', (species, id, frequency, tempo, duration) => {
  const h = setup({world:{opponent:species}});
  const play = BattleAudio.prototype.play;
  let requestedAt: number | undefined;
  vi.spyOn(BattleAudio.prototype, 'play').mockImplementation(function (this: BattleAudio, sound) {
    if (isCry(sound.id)) {
      requestedAt = h.time;
      expect([sound.id, this.frequencyModifier, this.tempoModifier, lowHealthAlarm()]).toEqual([id, frequency, tempo, 0]);
    }
    return play.call(this, sound);
  });
  h.start();
  // A paused alarm timer still occupies CHAN5 before the request, but a cry can replace it.
  setLowHealthAlarm(0x9e);
  for (let i = 0; requestedAt === undefined && i < 300; i++) h.tick();
  expect(requestedAt).toBeDefined();
  for (let i = 0; i < duration; i++) {
    expect(h.session.pendingFrame).toBe('serviced');
    expect(lowHealthAlarm()).toBe(0);
    expect(h.session.textLog.some(row => row.label === 'WildMonAppearedText')).toBe(false);
    h.tick();
  }
  expect(h.time - requestedAt!).toBe(duration);
  expect(h.r.sfx.isPlaying()).toBe(false);
  expect(lowHealthAlarm() & 0x80).toBe(0x80);
  for (let i = 0; !h.session.textLog.some(row => row.label === 'WildMonAppearedText') && i < 10; i++) h.tick();
  expect(h.session.textLog.some(row => row.label === 'WildMonAppearedText')).toBe(true);
  h.session.abort();
 });
it('Route1 wild win uses the production session, real input, 123-frame first Tackle and final absolute values',()=>{
 // Keep the original DIV witness once input reaches the battle menu. The ledger still counts every audio and video frame.
 const h=setup({frames:time=>time>=416?time-(23+1+48):time});
 expect(h.session.state.partyMons[0]).toEqual(partyRecordToPokemon(decodePartyMon(h.session.state,0)));
 expect([...h.session.state.mem.slice(A.wEnemyMonPP,A.wEnemyMonPP+4)]).toEqual([35,30,0,0]);
 expect([h.session.state.mem[INIT.wMapPalOffset],h.session.state.mem[INIT.wLetterPrintingDelayFlags],h.session.state.mem[INIT.wSavedTileAnimations]]).toEqual([0,1,2]);
 const result=h.drive();expect(result.exit).toBe('end');expect(result.outcome.party[0].exp).toBe(8024);
 expect([result.outcome.party[0].hp,result.outcome.party[0].pp[0]]).toEqual([47,34]);
 expect(result.outcome.seen).toEqual([19,25]);expect(result.outcome.money).toBe(3000);expect(result.outcome.battleResult).toBe(0);
 expect([h.session.state.mem[INIT.wMapPalOffset],h.session.state.mem[INIT.wLetterPrintingDelayFlags],h.session.state.mem[INIT.hTileAnimations]]).toEqual([0,1,2]);
 expect(h.musicRequests.slice(0,3)).toEqual(['wildbattle','stop','defeatedwildmon']);
 const first=h.states.find(s=>s.id===33&&s.turn===0)!;
 const applied=h.states.find(s=>s.at>first.at&&s.hp<first.hp)!;
 expect(applied.at-first.at).toBe(123);
 expect(h.session.textLog.every(t=>t.complete)).toBe(true);
 const ledger={initial:h.initial,frames:h.frames,writes:h.deltas,texts:h.session.textLog,audio:h.r.synth.log,result};
 if(process.env.PKMN_SESSION_AUDIT)writeFileSync(process.env.PKMN_SESSION_AUDIT,JSON.stringify(ledger));
 // finding 3.1: this retained route ledger now records SetAnimationPalette's $F0 wAnimPalette byte.
 if(!process.env.PKMN_SESSION_SKIP_SNAPSHOT)expect(ledger).toMatchSnapshot();
});
it('the production session presents the bound intro, two dark ticks and three white frames',()=>{
 const h=setup();h.start();
 let phase:'before'|'during'|'after'='before';
 let darks=0,sawOpening=false;
 const whites:number[]=[];
 let lastSlide:{presented:Uint8ClampedArray;live:Uint8ClampedArray}|null=null;
 const upper=96*160*4;
 for(let n=0;n<1500&&phase!=='after';n++){
  if(h.session.pendingFrame==='dark')darks++;
  const before=h.session.introRaster;
  if(before){expect(phase).not.toBe('after');phase='during';}
  else if(phase==='during')phase='after';
  if(before&&h.session.textLog.some(t=>t.label==='WildMonAppearedText'))sawOpening=true;
  const pressed:GameButton[]=h.time%2===0?(h.session.video.textBox.isWaitingForInput?['b']:['a']):[];
  h.tick(pressed);
  const after=h.session.introRaster;
  const live=renderBattleScreen(h.session.screen,h.session.renderTiles);
  const frame=after?after.compose(live):live;
  if(frame.every(value=>value===255))whites.push(n);
  if(after&&after.cursor===96&&h.session.screen.wy===0)lastSlide={presented:frame.slice(),live:live.slice()};
 }
 for(let n=0;n<5;n++){expect(h.session.introRaster).toBeNull();h.tick();}
 expect(phase).toBe('after');
 expect(sawOpening).toBe(true);
 expect(darks).toBe(2);
 expect(whites).toHaveLength(3);
 expect(whites[1]).toBe(whites[0]+1);
 expect(whites[2]).toBe(whites[1]+1);
 expect(lastSlide).not.toBeNull();
 const at=lastSlide!.presented.subarray(0,upper).findIndex((value,index)=>value!==lastSlide!.live[index]);
 expect(at).toBeGreaterThanOrEqual(0);
 h.session.abort();
});
it('a wild battle with a fixed frame4 clock completes with the cycle-counted DIV',()=>{
 // Bounded old-clock control: run the real battle, but stop a frozen retry after1024 DIV reads.
 let reads=0,caught:unknown;
 const old=setup({random:new BattleRandomState(()=>{
  if(++reads>1024)throw new Error('frozen DIV read bound');return Math.floor(4*70224/256)&255;
 })});
 try{old.drive('fight',1800);}catch(error){caught=error;}
 expect(caught).toBeInstanceOf(Error);expect((caught as Error).message).toBe('frozen DIV read bound');
 expect((caught as Error).stack).toContain('randomizeDamage');expect(old.session.state.hRandomAdd&1).toBe(0);
 const h=setup({frames:()=>4});const result=h.drive('fight',1800);
 expect(result.exit).toBe('end');expect(result.outcome.battleResult).toBe(0);
});
it('item0: B alone ends the real level-up stats scroll wait',()=>{
 const mon=createPokemon(25,20,'PIKACHU',{atk:9,def:8,spd:8,spc:8})!;
 mon.exp=9250;mon.moves=[{id:'TACKLE',pp:35,maxPp:35}];
 const h=setup({world:{party:[mon]},scrollB:true});const result=h.drive('fight',1800);
 expect(result.outcome.party[0].level).toBe(21);expect(h.session.state.mem[D.hJoy5]).toBe(2);
});
it('item0: start leaves the OptionMenu-owned text speed alone for FAST MID SLOW worlds',()=>{
 const previous=getTextSpeed();
 try {
  for(const textSpeed of ['FAST','MID','SLOW'] as const){
   setTextSpeed('slow');
   const h=setup({world:{options:{textSpeed,animation:'OFF',battleStyle:'SET'}}});h.start();
   expect(getTextSpeed()).toBe('slow');h.session.abort();
  }
 } finally { setTextSpeed(previous); }
});
it('item0: the bound host sound wait spans the real text sound and returns only after its engines finish',()=>{
 const h=setup();h.banks.audioBank=8;
 const box=h.session.video.textBox;box.printStandalone({program:'GrewLevelText'},{bindings:{nameBuffer:'BIRD',curEnemyLevel:21}});
 for(let n=0;lowHealthChannel5()!==0x86&&n<300;n++)box.update();expect(lowHealthChannel5()).toBe(0x86);
 h.session.state.wAnimationID=0;const waiting=h.session.animation(h.session.state);
 let next=waiting.next(),frames=0;expect(next.done).toBe(false);
 while(h.r.sfx.isPlaying()&&frames<500){expect(next.done).toBe(false);expect(next.value).toBe('serviced');h.r.update();frames++;next=waiting.next();}
 expect(frames).toBeGreaterThan(5);expect(h.r.sfx.isPlaying()).toBe(false);expect(next.done).toBe(true);
});
it('Route1 blackout returns carry, result1 and the weak party member at HP0',()=>{
 const mon=createPokemon(19,2,'WEAK',{atk:0,def:0,spd:0,spc:0})!;mon.currentHp=1;mon.moves=[{id:'TACKLE',pp:35,maxPp:35}];
 const h=setup({world:{party:[mon],enemyLevel:20}});const result=h.drive();
 expect(result.exit).toBe('blackout');expect(result.blackoutCarry).toBe(true);expect(result.outcome.battleResult).toBe(1);expect(result.outcome.party[0].hp).toBe(0);
 expect(h.session.trainerAILog.length).toBeGreaterThan(0);
});
it('the bound animation port runs the real108-frame Tackle body and its applying sound',()=>{
 const h=setup(),s=h.session.state;s.wAnimationID=33;s.wAnimationType=4;s.wDamageMultipliers=10;
 const animation=h.session.animation(s);let next=animation.next(),frames=0;
 while(!next.done&&frames<300){expect(next.value).toBe('serviced');h.r.update();h.session.video.vblank();frames++;next=animation.next();}
 expect(next.done).toBe(true);expect(frames).toBe(108);expect(s.mem[MOVE_ANIM.wAnimPalette]).toBe(0xf0); // finding 3.1.
 expect(h.r.synth.log.some(w=>w.m==='noise')).toBe(true);expect(h.session.handoffs).toEqual({trainerEnvironment:0,other:0});
});
it('RUN succeeds through the real menu, requests SFX_RUN, preserves the party, money and bag, and only adds seen',()=>{
 const h=setup();const before=decodePartyMon(h.session.state,0);const result=h.drive('run',1000);
 expect(result.exit).toBe('end');expect(result.outcome.battleResult).toBe(2);expect(result.outcome.party[0]).toEqual(before);
 expect(result.outcome.money).toBe(3000);expect(result.outcome.bag).toEqual(h.world.bag);expect(result.outcome.seen).toEqual([19,25]);
 expect(h.session.textLog.map(t=>t.label)).toContain('GotAwayText');
 expect(h.r.synth.log.some(w=>w.m==='noise')).toBe(true);
});
it('setup draws DVs before frames and shared HRAM carries across two sessions, then detaches',()=>{
 let clock=1;const random=createSessionRandom(()=>clock);
 const first=setup({random});const dv1=[...first.session.state.mem.slice(A.wEnemyMonDVs,A.wEnemyMonDVs+2)];
 expect(first.time).toBe(0);expect(first.r.synth.update).toBe(0);expect(random.hRandomAdd).toBe(0);
 const finish=first.drive('run');expect(finish.exit).toBe('end');
 expect([random.hRandomAdd,random.hRandomSub]).toEqual([first.session.state.hRandomAdd,first.session.state.hRandomSub]);
 clock=2;const second=setup({random});const fresh=setup({frames:()=>2});
 const dv2=[...second.session.state.mem.slice(A.wEnemyMonDVs,A.wEnemyMonDVs+2)];
 expect(dv2).not.toEqual([...fresh.session.state.mem.slice(A.wEnemyMonDVs,A.wEnemyMonDVs+2)]);expect(dv2).not.toEqual(dv1);
 second.drive('run');fresh.drive('run');
});
it('the bound trainer port runs Misty X Defend through the real session and live AI owners',()=>{
 const mon=createPokemon(25,45,'PIKACHU',{atk:9,def:8,spd:8,spc:8})!;
 mon.moves=[{id:'TACKLE',pp:35,maxPp:35}];
 let time=0;
 // Keep the pinned roll despite the 78 intro frames and 59+48 Staryu/Pikachu cry updates.
 const h=setup({frames:()=>time>186?time-186:time,world:{opponent:200+TRAINER_AI_POINTERS.findIndex(row=>row.className==='MISTY')+1,
   partyIndex:0,party:[mon],options:{textSpeed:'FAST',animation:'OFF',battleStyle:'SET'}}}),s=h.session.state;
 h.start();let returned=0;const counts:number[]=[],usedCounts:number[]=[],stages:number[]=[];
 for(let n=0;!h.session.done&&n<10000;n++){
  if(s.mem[D.wAICount]===1)counts.push(1);
  const pressed:GameButton[]=time%2?[]:h.session.video.textBox.isWaitingForInput?['b']:['a'];
  time++;keys.forEach(k=>setKey(k,pressed.includes(k)));updateInput();
  if(h.session.pendingFrame!=='dark')h.r.update();expect(()=>h.session.tick()).not.toThrow();
  const completed=h.session.trainerAILog.filter(call=>call.carry===true);
  if(completed.length>returned){returned=completed.length;usedCounts.push(s.mem[D.wAICount]);stages.push(s.mem[A.wEnemyMonStatMods+1]);}
 }
 expect(h.session.done).toBe(true);
 const used=h.session.trainerAILog.filter(call=>call.carry===true);
 expect(used).toHaveLength(1);expect(used[0].frames).toBeGreaterThan(0);
 const texts=h.session.textLog.map(row=>row.label),item=texts.indexOf('AIBattleUseItemText');
 expect(item).toBeGreaterThan(-1);expect(texts.indexOf('MonsStatsRoseText')).toBeGreaterThan(item);
 expect(counts).toContain(1);expect(usedCounts).toEqual([0]);expect(stages).toEqual([8]);
 expect(h.session.handoffs.trainerEnvironment).toBeGreaterThan(0);expect(h.session.handoffs.other).toBe(0);
 expect(h.r.synth.log.some(write=>write.m==='freq0')).toBe(true);
 const result=h.session.finish();expect(result.exit).toBe('end');expect(result.outcome.battleResult).toBe(0);
});
it('a session step leaves the externally clocked engine channel cursors and delays alone',()=>{
 const h=setup();h.start();
 // The pending startup Delay3 lets us count one VBlank without intervening CPU resets.
 textBgTransfer.enabled=true;
 const channels=()=>[1,2,3,4].map(id=>{const ch=h.r.music.getChannel(id);return ch&&[ch.pc,ch.noteDelayCounter];});
 for(let n=0;n<3;n++){
  h.r.update();const before=channels(),writes=h.r.synth.log.length;
  expect(h.session.tick()).toBe('serviced');expect(channels()).toEqual(before);
  if(n===0)expect(textBgTransfer.nextPortion).toBe(1);
  expect(h.r.synth.log.length).toBe(writes);
 }
});
it('a level-up in the real session owns audible bank08 text sounds and waits before completing the text',()=>{
 const mon=createPokemon(25,20,'PIKACHU',{atk:9,def:8,spd:8,spc:8})!;
 mon.exp=9250;mon.moves=[{id:'TACKLE',pp:35,maxPp:35}];
 const h=setup({world:{party:[mon]}});expect(h.banks.audioBank).not.toBe(8);
 const result=h.drive();expect(result.outcome.party[0].level).toBe(21);
 const playing=h.observations.filter(o=>o.id5===0x86);
 expect(playing.length).toBeGreaterThan(5);expect(playing.every(o=>o.bank===8&&o.grewComplete===false)).toBe(true);
 expect(h.session.textLog.find(t=>t.label==='GrewLevelText')?.complete).toBe(true);
 const firstNote=playing.slice(1).find(o=>o.audio.some(w=>w.m==='freq0'));
 expect(firstNote).toBeDefined();
 const control=rig();new BattleAudio(control.sfx,control.music).play({id:0x86,data:sfxData('level_up')});control.update();
 expect(firstNote!.audio.filter(w=>w.m==='freq0').map(w=>w.a)).toEqual(control.synth.log.filter(w=>w.m==='freq0').map(w=>w.a));
 expect(h.observations.some(o=>o.id5===0x90&&o.audio.some(w=>w.m==='freq0'))).toBe(true);
});
it('finish is forbidden before start or completion',()=>{
 const h=setup();expect(()=>h.session.finish()).toThrow(/not ready/);h.start();expect(()=>h.session.finish()).toThrow(/not ready/);
 for(let n=0;!h.session.done&&n<5000;n++)h.tick(n%2?[]:['a']);expect(h.session.done).toBe(true);h.session.finish();
});
it('the previous sound-done owner chains during battle, and all five hooks are restored exactly at finish',()=>{
 const r=rig();const done=()=>{count++;};let count=0;
 r.sfx.onSfxChannelDone=done;r.sfx.channelEnabled=()=>true;r.sfx.beforeNextNote=()=>false;r.sfx.onSoundIdsCleared=()=>{};
 const control={getMute:()=>0,setMute:()=>{}};r.music.audioControl=control;
 const prior=[r.sfx.onSfxChannelDone,r.sfx.channelEnabled,r.sfx.beforeNextNote,r.sfx.onSoundIdsCleared,r.music.audioControl];
 const banks=new PlaySound(engineHost(r.synth,r.music,r.sfx,(id,bank)=>r.music.play(musicData(musicNameForSound(id,bank)!))));
 const world=battleWorld();
 world.party[0].otName='TRADE'; // This fixture exercises sound-ret hook chaining on the regular cry path.
 const session=createBattleSession(world,{random:createSessionRandom(()=>1),audio:()=>({sfx:r.sfx,music:r.music,banks})});
 banks.playMusic(musicIdentity('wildbattle')!);session.start();
 for(let n=0;!session.done&&n<6000;n++){keys.forEach(k=>setKey(k,k==='a'&&n%2===0||k==='b'&&n%2===0&&session.video.textBox.isWaitingForInput));updateInput();r.update();session.tick();}
 expect(session.done).toBe(true);session.finish();expect(count).toBeGreaterThan(0);
 [r.sfx.onSfxChannelDone,r.sfx.channelEnabled,r.sfx.beforeNextNote,r.sfx.onSoundIdsCleared,r.music.audioControl].forEach((owner,i)=>expect(owner).toBe(prior[i]));
 expect(session.trainerAILog).toHaveLength(session.state.wAILayer2Encouragement);
 expect(session.trainerAILog.every(call=>call.frames===0&&call.carry===false)).toBe(true);
 expect(session.handoffs).toEqual({trainerEnvironment:0,other:0});
});
it('syncJoypadRead outside a session eats the same fresh edge its menu reader needs',()=>{
 setKey('a',true);updateInput();readJoypad();expect(isPassPressed('a')).toBe(true);
 setKey('a',false);readJoypad();setKey('a',true);updateInput();syncJoypadRead();readJoypad();expect(isPassPressed('a')).toBe(false);
});
it('the session loader is once-only and the second call decodes and fetches nothing',async()=>{
 const expected=['battle_transitions.json','move_names.json','stat_mod_text.json','item_names.json','trainers.json',
  ...Object.keys(import.meta.glob('../../data/maps/*.json')).map(path=>'maps/'+path.split('/').pop()),
  ...['trainer_appeared','faint_fall','faint_thud','run','swap','press_ab','damage','super_effective','not_very_effective',
  'level_up','get_item1','get_item2','caught_mon','dex_page_added','heal_hp','heal_ailment','pokeflute_in_battle','ball_poof','ball_poof_noise',
  'ball_toss','tink'].map(name=>`audio/sfx/${name}.json`), // A5f checkpoint-03
  ...Array.from(new Set(Object.values(MOVE_SFX_FILES))).filter(name=>!['trainer_appeared','faint_fall','damage','super_effective','not_very_effective'].includes(name))
    .map(name=>`audio/sfx/${name}.json`),
  ...Array.from({length:38},(_,base)=>`audio/sfx/cry${base.toString(16).padStart(2,'0')}.json`),
  ...[4,11,17,28,35,37,40].map(id=>`audio/pikachu_cries/pikachu_cry_${id}.json`),
  'battle_animations.json','move_sounds.json'];
 expect([...firstFetches.keys()].sort()).toEqual(expected.sort());
 expect([...firstFetches.values()]).toEqual(expected.map(()=>1));
 expect(firstDecodes.size).toBe(361);expect([...firstDecodes.values()]).toEqual(Array(361).fill(1));
 expect(firstDecodes.get('gfx/sprites/monster.png')).toBe(1);
 expect(firstDecodes.get('gfx/battle/balls.png')).toBe(1);expect(firstDecodes.get('gfx/battle/move_anim_0.png')).toBe(1);
 expect(firstDecodes.get('gfx/battle/move_anim_1.png')).toBe(1);
 for(let dex=1;dex<=151;dex++)for(const side of ['front','back'])expect(firstDecodes.get(`gfx/sprites/${side}/${dex}.png`)).toBe(1);
 const decodeAgain=vi.fn(decode);const fetchAgain=vi.spyOn(globalThis,'fetch');await loadBattleSessionData(decodeAgain);
 expect(decodeAgain).not.toHaveBeenCalled();expect(fetchAgain).not.toHaveBeenCalled();
});
it('the bank08 text owner plays ID86 with level-up data, waits on those engines, and rejects excluded field names',()=>{
 const r=rig(),banks=r.fade.requests;banks.audioBank=8;const audio=new BattleAudio(r.sfx,r.music,banks);
 const sounds=new Map<string,BattleSfx>(['level_up','get_item1','press_ab','caught_mon','dex_page_added'].map(name=>[name,{id:0,data:sfxData(name)}]));
 const owner=battleTextSoundOwner(audio,{sfx:r.sfx,music:r.music,banks},sounds);
 expect(TEXT_SOUND_IDS.caught_mon).toBe(0x9a);expect(TEXT_SOUND_IDS.dex_page_added).toBe(0x98);
 owner.play('get_item1');expect(audio.channelId(5)).toBe(0x86);expect(owner.finished()).toBe(false);
 r.update();expect(r.synth.log.some(w=>w.m==='freq0')).toBe(true);
 const levelUpControl=rig();new BattleAudio(levelUpControl.sfx,levelUpControl.music).play({id:0x86,data:sfxData('level_up')});levelUpControl.update();
 expect(r.synth.log).toEqual(levelUpControl.synth.log);
 for(let n=0;!owner.finished()&&n<500;n++)r.update();expect(owner.finished()).toBe(true);
 owner.beep();expect(audio.channelId(5)).toBe(0x90);expect(owner.finished()).toBe(false);
 expect(()=>owner.play('get_item2')).toThrow(/get_item2/);expect(()=>owner.play('get_key_item')).toThrow(/get_key_item/);audio.dispose();
});
it('the text owner plays each command\'s id with the current bank\'s body: level_up in $08, get_item1 in $02 (V5g1 checkpoint-03)',()=>{
 const r=rig(),banks=r.fade.requests;banks.audioBank=8;const audio=new BattleAudio(r.sfx,r.music,banks);
 const names=['level_up','get_item1','press_ab','caught_mon','dex_page_added','turn_off_pc'];
 const sounds=new Map<string,BattleSfx>(names.map(name=>[name,{id:0,data:sfxData(name)}]));
 const played:{id:number;data:unknown}[]=[];vi.spyOn(audio,'play').mockImplementation(sound=>{played.push(sound);return true;});
 const owner=battleTextSoundOwner(audio,{sfx:r.sfx,music:r.music,banks},sounds);
 const ports={buttons:()=>0,speed:()=>1,soundFinished:()=>true,joypadRead:()=>{},beep:()=>{},playSound:owner.play};
 const runner=new TextProgramRunner(new TextScreen(ports),{P:[{op:'sound',sound:'get_item1'}]},ports);
 runner.run('P',{},true).next();banks.audioBank=2;runner.run('P',{},true).next();
 expect(played.map(s=>s.id)).toEqual([0x86,0x86]);
 expect(played.map(s=>s.data)).toEqual([sfxData('level_up'),sfxData('get_item1')]);
 banks.audioBank=8;owner.play('caught_mon');owner.play('dex_page_added');owner.beep();
 banks.audioBank=2;owner.play('caught_mon'); // SFX_CAUGHT_MON's id in Audio 1 is SFX_Turn_Off_PC_1
 expect(played.slice(2).map(s=>[s.id,s.data])).toEqual([[0x9a,sfxData('caught_mon')],[0x98,sfxData('dex_page_added')],
  [0x90,sfxData('press_ab')],[0x9a,sfxData('turn_off_pc')]]);
 expect(()=>owner.play('dex_page_added')).toThrow(/dex_page_added bank 2/);expect(()=>owner.play('toString')).toThrow(/toString/);
 audio.dispose();
});
it('the private BattleHost TextBox uses the owner for sound commands, waits and acknowledgement beep',()=>{
 const r=rig(),audio=new BattleAudio(r.sfx,r.music,r.fade.requests);r.fade.requests.audioBank=8;
 const sounds=new Map<string,BattleSfx>(['level_up','get_item1','press_ab'].map(name=>[name,{id:0,data:sfxData(name)}]));
 const video=new BattleMenuScreen(undefined,{closeFrames:()=>7,updateSprites(){},sound:battleTextSoundOwner(audio,{sfx:r.sfx,music:r.music,banks:r.fade.requests},sounds)});
 const s=new BattleState();const driver=new BattleHost(s,video);
 driver.start(driver.printText('GrewLevelText',{nameBuffer:'BIRD',curEnemyLevel:21}));
 let sawSound=false,heldAtSound=0;
 for(let n=0;!driver.done&&n<1000;n++){
  keys.forEach(k=>setKey(k,k==='a'&&n%2===0));updateInput();r.update();driver.step();
  if(audio.channelId(5)===0x86){sawSound=true;heldAtSound++;expect(driver.done).toBe(false);}
 }
 expect(driver.done).toBe(true);expect(sawSound).toBe(true);expect(heldAtSound).toBeGreaterThan(5);expect(r.synth.log.some(w=>w.m==='freq0')).toBe(true);
 audio.dispose();
});

/** A5e checkpoint-07: the live send-out poof (note 82). Runs Route1's wild win with animations ON or OFF. */
function poofRun(animation:'ON'|'OFF'){
 vi.restoreAllMocks();
 const h=setup({world:{options:{textSpeed:'FAST',animation,battleStyle:'SET'}}}),s=h.session;
 const plays:{at:number;id:number}[]=[];const play=BattleAudio.prototype.play;
 vi.spyOn(BattleAudio.prototype,'play').mockImplementation(function(this:BattleAudio,sound){plays.push({at:h.time,id:sound.id});return play.call(this,sound);});
 const rows:{at:number;id:number;atlas:unknown;oam:string[];menu:boolean;region:string}[]=[];
 h.start();
 for(let n=0;!s.done&&n<6000;n++){
  h.tick(h.time%2===0?(s.video.textBox.isWaitingForInput?['b']:['a']):[]);
  const oam:string[]=[];for(let i=0;i<40;i++){const e=s.screen.oam(i);if(e.y||e.x||e.tile||e.attributes)oam.push(`${e.y},${e.x},${e.tile.toString(16)},${e.attributes.toString(16)}`);}
  const px=renderBattleScreen(s.screen,s.renderTiles);const region:number[]=[];
  for(let y=72;y<80;y++)for(let x=40;x<48;x++)region.push(px[(y*160+x)*4]);
  rows.push({at:h.time,id:s.state.wAnimationID,atlas:s.renderTiles.sprites,oam,menu:!s.video.textBox.active&&s.screen.at(10,14)==='F',region:hash(region)});
 }
 expect(s.done).toBe(true);expect(s.finish().exit).toBe('end');
 return {rows,plays,t:rows.findIndex(r=>r.id===0xc3),menu:rows.findIndex(r=>r.menu)};
}
it('ON Route1 send-out: the live poof copies 79 tiles, draws six blocks, plays SFX_BALL_POOF and costs 10 frames over OFF',()=>{
 const on=poofRun('ON'),off=poofRun('OFF'),t=on.t,at=on.rows[t].at;
 expect([t,off.t]).toEqual([304,304]);
 // Delay3, one frame, then CopyVideoData: a new atlas on each of 10 VBlanks (8 tiles each), none afterwards.
 expect(on.rows.map((row,i)=>i>t-5&&row.atlas!==on.rows[i-1].atlas?i-t:null).filter(v=>v!==null)).toEqual([4,5,6,7,8,9,10,11,12,13]);
 const atlas=on.rows[t+13].atlas as {data:ArrayLike<number>};
 const source=PNG.sync.read(readFileSync('static/gfx/battle/move_anim_0.png'));
 const tile=(image:{width:number;data:ArrayLike<number>},n:number)=>{const across=image.width>>>3,out:number[]=[];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)out.push(image.data[((Math.floor(n/across)*8+y)*image.width+(n%across)*8+x)*4]);return out;};
 for(let n=0;n<79;n++)expect(tile({width:128,data:atlas.data},0x31+n),`tile $${(0x31+n).toString(16)}`).toEqual(tile(source,n));
 // Shadow OAM is empty when the poof starts (_InitBattleCommon's ClearSprites); blocks of 12/16/16/12/12+12 entries.
 expect(on.rows.slice(t,t+50).map(row=>row.oam.length)).toEqual([...Array(14).fill(0),...Array(5).fill(12),...Array(10).fill(16),
  ...Array(15).fill(12),...Array(6).fill(0)]);
 expect(on.rows[t+14].oam[0]).toBe('88,48,54,22');
 expect(on.rows[t+14].region).not.toBe(on.rows[t+13].region); // the renderer draws block 1 from the session atlas
 expect(on.plays.filter(p=>p.id===0x93).map(p=>p.at-at)).toEqual([23]);
 expect([off.rows.slice(t,t+50).every(row=>row.oam.length===0),off.rows.every((row,i)=>i<t||row.atlas===off.rows[t].atlas),
  off.plays.some(p=>p.id===0x93)]).toEqual([true,true,false]);
 expect([on.menu,off.menu]).toEqual([425,415]);
});

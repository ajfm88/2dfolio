import {afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {host,loadMainBattleRig,resetMainBattleRig,world,tick,mon} from './test/main_battle_rig';
import * as audio from './audio';
import {TITLE_CLIPS} from './menus/title_screen';
import {loadGame,type SaveDataV2} from './save';
import {trainedSaveMon,frontSaveBox,legacySave} from './test/save_fixture';
import {worldPartyRecord,boxedPokemonToRecord,encodePartyMon,encodeBoxMon} from './battle/battle_bridge';
import {A,BattleState} from './battle/battle_state';
import {D} from './battle/battle_end_state';
import {I} from './battle/battle_item_state';
import {getTextSpeed} from './text/textbox';
import {getPikachuEmotionModifier,setPikachuEmotionModifier,restorePikachuHappiness,
  getPikachuHappiness,getPikachuMood} from './pikachu/pikachu_happiness';
import { getRepelSteps, setRepelSteps } from './overworld/repel';
import { getCompletedTradeFlags, inGameTrade, inGameTradeOffer, loadInGameTrades, restoreCompletedTradeFlags } from './in_game_trades';
import { clearAlwaysOnBike, getWalkBikeSurfState, isAlwaysOnBike, setAlwaysOnBike, setWalkBikeSurfState } from './overworld/bicycle';
const main=host as typeof host&{writeSave():void;startNewGame():Promise<void>;loadSavedGame():Promise<void>;
  beginBicycleUse(action:'get-on'|'get-off'):void;completeBicycleUseText(action:'get-on'|'get-off'):void};
const fast={textSpeed:'FAST',animation:'OFF',battleStyle:'SET'} as const;
const defaults={textSpeed:'MID',animation:'ON',battleStyle:'SHIFT'} as const;
let store:Map<string,string>;
beforeAll(async()=>{await loadMainBattleRig();await Promise.all(TITLE_CLIPS.map(audio.loadPikachuClip));}); // as TitleScreen.load does
beforeEach(()=>{
  resetMainBattleRig();setPikachuEmotionModifier(0);store=new Map();
  vi.stubGlobal('localStorage',{getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>store.set(key,value)});
});
afterEach(()=>{host.reset();setWalkBikeSurfState(0);clearAlwaysOnBike();vi.restoreAllMocks();});
function titleMenu(){
  // START held leaves the title through clip 11 and the white-out (opening checkpoint-06): 56 ticks to MainMenu.
  host.state='title_screen';tick();
  for(let n=0;n<56&&host.state==='title_screen';n++)tick(['start']);
  expect(host.state).toBe('main_menu');tick();
}
async function saveThenReload(withMachines=false){
  await world('Route1',5,5,[trainedSaveMon(),mon(122,15)]);host.boxes[0].push(...frontSaveBox());
  if(withMachines) host.bag.items.push({id:'TM34',count:2},{id:'HM05',count:1});
  host.optionMenu.restore(fast);setPikachuEmotionModifier(5);restorePikachuHappiness(150,210);
  main.writeSave();const saved=loadGame() as SaveDataV2;
  expect(saved.version).toBe(2);expect(saved.options).toBe(0xc1);expect(saved.pikachuEmotionModifier).toBe(5);
  resetMainBattleRig();setPikachuEmotionModifier(0);restorePikachuHappiness(90,128);
  host.optionMenu.restore({textSpeed:'SLOW',animation:'ON',battleStyle:'SHIFT'});titleMenu();
  expect(host.optionMenu.options).toEqual(fast);expect(getTextSpeed()).toBe('fast');
  expect(getPikachuEmotionModifier()).toBe(5);return saved;
}
it('real main saves, reloads settings before CONTINUE and supplies identical next-battle record bytes',async()=>{
  const saved=await saveThenReload(true);tick(['a']);expect(host.state).toBe('transition');await host.finishFade();
  for(let n=0;n<30&&host.state!=='overworld';n++)await new Promise<void>(resolve=>setImmediate(resolve));
  expect(host.state).toBe('overworld');expect(host.optionMenu.options).toEqual(fast);expect(getTextSpeed()).toBe('fast');
  expect(saved.bag).toEqual([{id:'TM34',count:2},{id:'HM05',count:1}]);
  expect(host.bag.items).toEqual(saved.bag);
  expect(getPikachuEmotionModifier()).toBe(5);
  host.playerParty.forEach((p,index)=>{
    const s=new BattleState();encodePartyMon(s,0,worldPartyRecord(p));
    expect([...s.mem.slice(A.wPartyMons,A.wPartyMons+44)]).toEqual(saved.party[index].mon);
  });
  host.startBattle(mon(19,3));const state=host.session!.state;
  saved.party.forEach((record,index)=>{
    expect([...state.mem.slice(A.wPartyMons+index*44,A.wPartyMons+(index+1)*44)]).toEqual(record.mon);
    expect([...state.mem.slice(A.wPartyMonOT+index*11,A.wPartyMonOT+(index+1)*11)]).toEqual(record.ot);
    expect([...state.mem.slice(A.wPartyMonNicks+index*11,A.wPartyMonNicks+(index+1)*11)]).toEqual(record.nick);
  });
  saved.pcBoxes[0].forEach((record,index)=>{
    expect([...state.mem.slice(D.wBoxMons+index*33,D.wBoxMons+(index+1)*33)]).toEqual(record.mon);
    expect([...state.mem.slice(D.wBoxMonOT+index*11,D.wBoxMonOT+(index+1)*11)]).toEqual(record.ot);
    expect([...state.mem.slice(I.wBoxMonNicks+index*11,I.wBoxMonNicks+(index+1)*11)]).toEqual(record.nick);
    const scratch=new BattleState();encodeBoxMon(scratch,0,boxedPokemonToRecord(host.boxes[0][index]));
    expect([...scratch.mem.slice(D.wBoxMons,D.wBoxMons+33)]).toEqual(record.mon);
  });
  expect(state.wOptions).toBe(saved.options);expect(state.mem[D.wPikachuEmotionModifier]).toBe(saved.pikachuEmotionModifier);
});
it('saves the bike state and Continues with riding music',async()=>{
  await world('Route5',5,5,[mon()]);
  setWalkBikeSurfState(1); host.player.syncBikeSprite(); main.writeSave();
  expect((loadGame() as SaveDataV2).walkBikeSurfState).toBe(1);
  resetMainBattleRig(); titleMenu();
  const music=vi.spyOn(audio,'playDefaultMusicFadeOutCurrent').mockImplementation(()=>{});
  tick(['a']); expect(host.state).toBe('transition'); await host.finishFade();
  for(let n=0;n<40&&host.state!=='overworld';n++)await new Promise<void>(resolve=>setImmediate(resolve));
  expect(getWalkBikeSurfState()).toBe(1);
  expect(music).toHaveBeenCalledWith('bikeriding',false);
});
it('saves BIT_ALWAYS_ON_BIKE as an optional v2 field and restores it only when present',async()=>{
  await world('Route17',10,40,[mon()]);
  setWalkBikeSurfState(1);setAlwaysOnBike(true);host.player.syncBikeSprite();main.writeSave();
  const saved=loadGame() as SaveDataV2;
  expect([saved.version,saved.alwaysOnBike,saved.walkBikeSurfState]).toEqual([2,true,1]);
  expect(host.pikachuFollower.visible).toBe(false);
  host.reset();await main.loadSavedGame();
  expect([isAlwaysOnBike(),getWalkBikeSurfState(),host.player.showsBikeSheet,host.pikachuFollower.visible])
    .toEqual([true,1,true,false]);

  const older={...saved};delete older.alwaysOnBike;
  store.set('p151-s',JSON.stringify(older));
  host.reset();setAlwaysOnBike(true);await main.loadSavedGame();
  expect([isAlwaysOnBike(),getWalkBikeSurfState()]).toEqual([false,1]);
});
it('runs CheckForceBikeOrSurf after Continue places the player on the Route16 lower-door row',async()=>{
  await world('Route16',17,10,[mon()]);
  clearAlwaysOnBike();setWalkBikeSurfState(0);host.player.syncBikeSprite();main.writeSave();
  expect((loadGame() as SaveDataV2).alwaysOnBike).toBe(false);
  host.reset();await main.loadSavedGame();
  expect([isAlwaysOnBike(),getWalkBikeSurfState(),host.player.showsBikeSheet,host.pikachuFollower.visible])
    .toEqual([true,1,true,false]);
});
it('plays bike and map music around GotOn/GotOff text and keeps state 0 during GotOn',async()=>{
  await world('Route5',5,5,[mon()]);
  const requested:Array<[string,number]>=[];
  vi.spyOn(audio,'playDefaultMusic').mockImplementation(track=>{requested.push([track,getWalkBikeSurfState()]);return true;});
  main.beginBicycleUse('get-on');
  expect(requested).toEqual([['bikeriding',1]]);
  expect(getWalkBikeSurfState()).toBe(0); // GotOnBicycleText's reload uses the walking sprite.
  expect(host.player.showsBikeSheet).toBe(false);
  main.completeBicycleUseText('get-on');
  expect(getWalkBikeSurfState()).toBe(1);
  expect(host.player.showsBikeSheet).toBe(false); // the bike sheet waits for CloseStartMenu's reload
  expect(host.pikachuFollower.visible).toBe(false);
  host.player.syncBikeSprite(); // CloseStartMenu
  expect(host.player.showsBikeSheet).toBe(true);
  main.beginBicycleUse('get-off');
  expect(requested).toEqual([['bikeriding',1],['routes3',0]]);
  expect(getWalkBikeSurfState()).toBe(0);
  expect(host.player.showsBikeSheet).toBe(true); // the bike stays drawn through GotOffBicycleText
  expect(host.pikachuFollower.visible).toBe(true);
  main.completeBicycleUseText('get-off');
  expect(getWalkBikeSurfState()).toBe(0);
  expect(host.player.showsBikeSheet).toBe(false); // its CloseTextDisplay reloads Red
});
it('NEW GAME from the same restored main menu retains settings/modifier while happiness and mood reset',async()=>{
  await saveThenReload();expect(host.state).toBe('main_menu');await main.startNewGame();
  expect(host.optionMenu.options).toEqual(fast);expect(getTextSpeed()).toBe('fast');expect(getPikachuEmotionModifier()).toBe(5);
  expect([getPikachuHappiness(),getPikachuMood()]).toEqual([90,128]);
});
it('retains the restored always-on bit through NEW GAME while returning to walking state',async()=>{
  await world('Route17',10,40,[mon()]);
  setAlwaysOnBike(true);setWalkBikeSurfState(1);main.writeSave();
  host.reset();await main.loadSavedGame();
  expect([isAlwaysOnBike(),getWalkBikeSurfState()]).toEqual([true,1]);
  await main.startNewGame();
  expect([isAlwaysOnBike(),getWalkBikeSurfState()]).toEqual([true,0]);
});
it('Repel survives map and battle entry but is not saved and resets on Continue and New Game',async()=>{
  await world('Route1',5,5,[mon()]);
  setRepelSteps(88); main.writeSave();
  expect(loadGame()).not.toHaveProperty('repelSteps');
  await host.handleWarpLoad('RedsHouse2F',0,{x:3,y:3});
  expect(getRepelSteps()).toBe(88);
  host.startBattle(mon(19,3)); expect(getRepelSteps()).toBe(88);
  host.reset(); await main.loadSavedGame(); expect(getRepelSteps()).toBe(0);
  setRepelSteps(45); await main.startNewGame(); expect(getRepelSteps()).toBe(0);
});
it('version1 main-menu entry uses defaults and modifier0 before CONTINUE',()=>{
  store.set('p151-s',JSON.stringify(legacySave()));host.optionMenu.restore(fast);setPikachuEmotionModifier(5);titleMenu();
  expect(host.optionMenu.options).toEqual(defaults);expect(getTextSpeed()).toBe('medium');expect(getPikachuEmotionModifier()).toBe(0);
});
it('carries a completed trade and its original record through map, save, Continue and battle; resets New Game and legacy saves',async()=>{
  await loadInGameTrades();
  restoreCompletedTradeFlags(0x8000);
  await world('Route1',5,5,[mon(35,23)]);
  host.random.hRandomAdd=0x34;host.random.hRandomSub=0x12;
  vi.spyOn(host.random,'readDIV').mockReturnValue(0);
  const tx=inGameTrade(1,host.playerParty,0);
  tx.next();tx.next();expect(tx.next()).toEqual({done:true,value:'Thanks'});
  await host.handleWarpLoad('RedsHouse2F',0,{x:3,y:3});
  main.writeSave();const saved=loadGame() as SaveDataV2;
  expect(saved.completedInGameTradeFlags).toBe(0x8002);
  expect(saved.party[0].ot).toEqual([0x5d,...Array(10).fill(0x50)]);
  expect(saved.party[0].mon.slice(12,14)).toEqual([0x34,0x12]);
  expect(saved.party[0].mon[3]).toBe(0);
  restoreCompletedTradeFlags();await main.loadSavedGame();
  expect(inGameTradeOffer(1).text).toBe('AfterTrade');
  host.startBattle(mon(19,3));const s=host.session!.state;
  expect([...s.mem.slice(A.wPartyMons,A.wPartyMons+44)]).toEqual(saved.party[0].mon);
  expect([...s.mem.slice(A.wPartyMonOT,A.wPartyMonOT+11)]).toEqual(saved.party[0].ot);
  expect(getCompletedTradeFlags()).toBe(0x8002);
  host.reset();await main.startNewGame();expect(getCompletedTradeFlags()).toBe(0);
  delete saved.completedInGameTradeFlags;
  for(const old of [saved,legacySave(),{...saved,completedInGameTradeFlags:0x10000}]){
    restoreCompletedTradeFlags(0xffff);store.set('p151-s',JSON.stringify(old));
    await main.loadSavedGame();expect(getCompletedTradeFlags()).toBe(0);
  }
});
it('every no-save main-menu entry restores defaults over changed options',()=>{
  for(const options of [fast,{textSpeed:'SLOW',animation:'OFF',battleStyle:'SET'} as const]){
    host.optionMenu.restore(options);titleMenu();
    expect(host.optionMenu.options).toEqual(defaults);expect(getTextSpeed()).toBe('medium');
  }
});

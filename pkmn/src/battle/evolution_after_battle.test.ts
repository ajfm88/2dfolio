import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis,{window:{addEventListener(){}}}));
import { loadBattleData, createPokemon, getSpecies } from './data';
import { loadTrainerSpeciesData } from './battle_trainer_data';
import { installTrainerSpecies } from './battle_trainer_party';
import { loadBattleMoveData } from './battle_move_data';
import { loadBattleBridgeData } from './battle_bridge';
import { BattleScreen } from './battle_screen';
import { evolutionAfterBattle, tryEvolvingMon, type EvolutionAfterBattleHost } from './evolution_after_battle';
import type { Program } from './battle_menu_context';
import { D } from './battle_end_state';
import { POKEDEX_ORDER } from './battle_state';
import { I } from './battle_item_state';
import { getMove } from './data';
import { liveFixture } from '../test/battle_live_fixture';
import { decodeBattleText } from './battle_text_codec';
import { decodePartyMon, partyRecordToPokemon } from './battle_party_codec';

beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); await loadBattleBridgeData(); await loadBattleMoveData(); });
const mon = (id=10,level=7,nickname?:string) => createPokemon(id,level,nickname,{atk:9,def:8,spd:8,spc:8})!;

function rig(options: { cancelOnRead?:number; forceB?:boolean; cries?:number[]; waits?:number[] } = {}, pokemon = mon()) {
  const fixture = liveFixture({ party:[pokemon] });
  const state = fixture.state; installTrainerSpecies(state); state.wIsInBattle = 2; state.mem[D.wCanEvolveFlags] = 1;
  const screen = new BattleScreen(), labels:string[] = [], events:{name:string; frame:number}[] = [];
  const reads:number[] = [], held:number[] = [], offsets:{frame:number; value:number}[] = [], learnedMoves:number[] = [];
  const cryFrames = [...(options.cries ?? [0,0])], waitFrames = [...(options.waits ?? [0,0,0])];
  let frame = 0, previousOffset = state.mem[D.wEvoOldSpecies + 2], topAtTink:readonly unknown[]|undefined;
  const text = function* (program:string):Program { labels.push(program); };
  const host:EvolutionAfterBattleHost = {
    screen,
    printText: text,
    printTextNoCreatingTextBox: text,
    playSfx(id) {
      const name = id === 0x8c ? 'tink' : id === 0x89 ? 'get_item2' : `sfx:${id.toString(16)}`;
      events.push({name,frame}); if (name === 'tink') topAtTink = screen.cells.slice(0,20*12);
    },
    playMusic(name) { events.push({name:`music:${name}`,frame}); },
    stopAllMusic() { events.push({name:'stop',frame}); },
    *cry(species) {
      events.push({name:`cry:${species}`,frame});
      for (let i = 0, n = cryFrames.shift() ?? 0; i < n; i++) yield 'serviced';
    },
    *waitForSound() { for (let i = 0, n = waitFrames.shift() ?? 0; i < n; i++) yield 'serviced'; },
    readJoypadLowSensitivity() {
      reads.push(frame);
      return options.forceB || reads.length === options.cancelOnRead ? 2 : 0;
    },
    setAutoBGTransfer(enabled) { state.mem[D.hAutoBGTransferEnabled] = Number(enabled); },
    clearSprites() {},
    *clearScreen() {
      events.push({name:'clearScreen',frame});
      for (let y=0;y<18;y++) for (let x=0;x<20;x++) screen.put(x,y,' ');
      for (let i=0;i<3;i++) yield 'serviced';
    },
    *reloadTilesetTilePatterns() { events.push({name:'reloadTiles',frame}); yield 'serviced'; },
    playDefaultMusic() { events.push({name:'defaultMusic',frame}); },
    *learnMove(current) { learnedMoves.push(current.wNamedObjectIndex); return {b:0}; },
  };

  const run = (program:Program):number => {
    for (let steps=0;steps<5000;steps++) {
      const result = program.next();
      if (result.done) return frame;
      // LoadBGMapAttributes holds VBlank for two frames (no BG transfer); every other frame is serviced.
      expect(['serviced', 'held']).toContain(result.value);
      if (result.value === 'held') held.push(frame); else screen.vblank();
      const offset = state.mem[D.wEvoOldSpecies + 2];
      if (offset !== previousOffset) { offsets.push({frame:frame+1,value:offset}); previousOffset = offset; }
      frame++;
    }
    throw new Error('evolution program exceeded the frame bound');
  };
  return {fixture,state,screen,host,labels,events,reads,held,offsets,learnedMoves,run,get frame(){return frame;},get topAtTink(){return topAtTink;}};
}

it('recalculates exact stat-exp stats and applies the max-HP delta through the shared party write', () => {
  const pidgey = createPokemon('PIDGEY', 18, undefined, { atk: 9, def: 8, spd: 7, spc: 6 })!;
  pidgey.statExp = [65535, 63002, 64517, 256, 1];
  const oldMaxHp = pidgey.maxHp;
  pidgey.currentHp = oldMaxHp - 10;
  const h = rig({}, pidgey);
  h.run(evolutionAfterBattle(h.state, h.host));
  const evolved = partyRecordToPokemon(decodePartyMon(h.state, 0));
  expect([evolved.maxHp, evolved.attack, evolved.defense, evolved.speed, evolved.special]).toEqual([65, 41, 39, 33, 25]);
  expect(evolved.currentHp).toBe(oldMaxHp - 10 + evolved.maxHp - oldMaxHp);
  expect(evolved.statExp).toEqual([65535, 63002, 64517, 256, 1]);
});

it('keeps zero HP at zero when evolution has no max-HP delta', () => {
  const caterpie = createPokemon('CATERPIE', 7, undefined, { atk: 0, def: 1, spd: 1, spc: 0 })!;
  caterpie.currentHp = 0;
  const h = rig({}, caterpie);
  h.run(evolutionAfterBattle(h.state, h.host));
  const evolved = partyRecordToPokemon(decodePartyMon(h.state, 0));
  expect(evolved.species.name).toBe('Metapod');
  expect(evolved.maxHp).toBe(24);
  expect(evolved.currentHp).toBe(0);
});

it('wraps the evolved current-HP delta to 16 bits without a max clamp', () => {
  const pidgey = createPokemon('PIDGEY', 18, undefined, { atk: 9, def: 8, spd: 7, spc: 6 })!;
  pidgey.statExp = [2000, 2000, 2000, 2000, 2000];
  pidgey.maxHp = 100;
  pidgey.currentHp = 1;
  const h = rig({}, pidgey);
  h.run(evolutionAfterBattle(h.state, h.host));
  const evolved = partyRecordToPokemon(decodePartyMon(h.state, 0));
  expect(evolved.maxHp).toBe(56);
  expect(evolved.currentHp).toBe(65493);
});

it.each([['success', false], ['Rare Candy cancel', true]] as const)(
  'a field %s reloads for one serviced frame and restarts map music after the walk', (_label, cancel) => {
    const h = rig(cancel ? { cancelOnRead: 1 } : {});
    h.state.wIsInBattle = 0; h.state.mem[D.wForceEvolution] = 0; h.state.wCurPartySpecies = 0x28;
    const total = h.run(tryEvolvingMon(h.state, h.host));
    const reload = h.events.find(event => event.name === 'reloadTiles')!;
    const music = h.events.find(event => event.name === 'defaultMusic')!;
    expect(music.frame - reload.frame).toBe(1);
    expect(h.events.filter(event => event.name === 'reloadTiles')).toHaveLength(1);
    expect(h.events.filter(event => event.name === 'defaultMusic')).toHaveLength(1);
    expect(h.labels).toContain(cancel ? 'StoppedEvolvingText' : 'EvolvedText');
    expect(total).toBe(music.frame);
  });

it('pins the movie delays, first B read, eight shrinking cycles, cries, palettes and flipped pictures', () => {
  const h=rig({cries:[2,4],waits:[0,0,5]}), p=evolutionAfterBattle(h.state,h.host);
  const total=h.run(p);
  expect(h.events.find(e=>e.name==='tink')?.frame).toBe(50);
  const oldInternal=POKEDEX_ORDER.indexOf(10)+1, newInternal=POKEDEX_ORDER.indexOf(11)+1;
  expect(h.events.find(e=>e.name===`cry:${oldInternal}`)?.frame).toBe(65);
  // Each SET_PAL_POKEMON_WHOLE_SCREEN: two LoadBGMapAttributes holds, then Delay3 (#73): old species, PAL_BLACK, new species.
  expect(h.held).toEqual([53, 54, 147, 148, 447, 448]);
  expect(h.events.find(e=>e.name==='music:safarizone')?.frame).toBe(67);
  expect(h.reads).toHaveLength(72);
  expect(h.reads[0]).toBe(153); // 50 + 3 + (2 + 3) + CopyVideoData(7) + Wold(2) + 80 + (2 + 3) + DelayFrame(1)
  expect(h.offsets).toHaveLength(73);
  expect(h.offsets[0]).toEqual({frame:169,value:0x31});
  expect(h.offsets[1]).toEqual({frame:172,value:0xcf});
  expect(h.offsets[h.offsets.length-1]).toEqual({frame:441,value:0x31});
  expect(h.events.find(e=>e.name===`cry:${newInternal}`)?.frame).toBe(443);
  expect(h.events.find(e=>e.name==='get_item2')?.frame).toBe(452);
  expect(h.events.find(e=>e.name==='clearScreen')?.frame).toBe(497); // Wold2 + Wnew4 + Wget5 + fixed 480 + six held
  expect(total).toBe(500); // ClearScreen's own Delay3 follows.
  expect(h.labels).toEqual(['IsEvolvingText','EvolvedText','IntoText']);
  expect(h.events.filter(e=>e.name.startsWith('cry:')).map(e=>e.name)).toEqual([`cry:${oldInternal}`,`cry:${newInternal}`]);
  expect(h.screen.frontSlot(0)?.picture).toBe('front/10');
  expect(h.screen.backSlot(0x31)?.picture).toBe('front/11');
  expect([h.screen.pictureFlipped(0),h.screen.pictureFlipped(0x31)]).toEqual([true,true]);
  expect(h.topAtTink?.every(cell=>cell===' ')).toBe(true);
  expect(h.screen.paletteName(0)).toBe('GREENMON');
  expect(h.events.some(e=>e.name==='defaultMusic')).toBe(false);
  expect(h.learnedMoves).toEqual([getMove('HARDEN')!.id]);
  expect(h.state.mem[D.wPartySpecies]).toBe(newInternal);
  expect(h.state.mem[I.wPokedexOwned + (10 >> 3)] & (1 << (10 & 7))).not.toBe(0);
  expect(h.state.mem[D.wPokedexSeen + (10 >> 3)] & (1 << (10 & 7))).not.toBe(0);
});

it.each([['first read',1],['last read of cycle eight',72]] as const)('B on the %s stops before the new cry and keeps the old party record', (_where, cancelOnRead) => {
  const h=rig({cancelOnRead}), before=h.state.mem.slice(D.wPartyMon1,D.wPartyMon1+44);
  h.run(evolutionAfterBattle(h.state,h.host));
  expect(h.reads).toHaveLength(cancelOnRead);
  expect(h.labels).toEqual(['IsEvolvingText','StoppedEvolvingText']);
  const oldInternal=POKEDEX_ORDER.indexOf(10)+1;
  expect(h.events.filter(e=>e.name.startsWith('cry:')).map(e=>e.name)).toEqual([`cry:${oldInternal}`,`cry:${oldInternal}`]);
  expect(h.state.mem.slice(D.wPartyMon1,D.wPartyMon1+44)).toEqual(before);
  expect(h.state.mem[D.wPartySpecies]).toBe(POKEDEX_ORDER.indexOf(10)+1);
  expect(h.events.filter(e=>e.name==='reloadTiles')).toHaveLength(1);
});

it('a first-cycle cancel continues with the next flagged party mon', () => {
  const h=rig({cancelOnRead:1});
  const second=mon(10,7,'Buzzy');
  h.state.mem[D.wPartyCount]=2;
  const f2=liveFixture({party:[mon(),second]});
  h.state.mem.set(f2.state.mem.slice(D.wPartySpecies,D.wPartySpecies+2),D.wPartySpecies);
  h.state.mem.set(f2.state.mem.slice(D.wPartyMons,D.wPartyMons+88),D.wPartyMons);
  h.state.mem.set(f2.state.mem.slice(D.wPartyMonNicks,D.wPartyMonNicks+22),D.wPartyMonNicks);
  h.state.mem.set(f2.state.mem.slice(D.wPartyMonOT,D.wPartyMonOT+22),D.wPartyMonOT);
  h.state.mem[D.wCanEvolveFlags]=3; h.state.mem[D.wPartySpecies+2]=0xff;
  h.run(evolutionAfterBattle(h.state,h.host));
  expect(h.labels).toEqual(['IsEvolvingText','StoppedEvolvingText','IsEvolvingText','EvolvedText','IntoText']);
  expect([...h.state.mem.slice(D.wPartySpecies,D.wPartySpecies+2)]).toEqual([POKEDEX_ORDER.indexOf(10)+1,POKEDEX_ORDER.indexOf(11)+1]);
  expect(decodeBattleText(h.state.mem,D.wPartyMonNicks+11,11)).toBe('Buzzy');
});

it('a cancelled movie pops wCurPartySpecies and wCurSpecies back to their pre-movie bytes (EvolveMon push/pop)', () => {
  const h=rig({cancelOnRead:1});
  const pikachu=POKEDEX_ORDER.indexOf(25)+1;
  h.state.wCurPartySpecies=pikachu; h.state.wCurSpecies=pikachu; // a different mon was active; a bench Caterpie leveled
  h.run(evolutionAfterBattle(h.state,h.host));
  expect(h.labels).toEqual(['IsEvolvingText','StoppedEvolvingText']);
  // LoadMonData_ wrote wCurSpecies = Caterpie before the movie (load_mon_data.asm:20-23); EvolveMon pops that value back.
  expect([h.state.wCurPartySpecies,h.state.wCurSpecies]).toEqual([pikachu,POKEDEX_ORDER.indexOf(10)+1]);
});

it('a forced stone evolution ignores B and an unflagged eligible species is left alone', () => {
  const h=rig({forceB:true});
  h.state.wIsInBattle=0; h.state.mem[D.wCanEvolveFlags]=1; h.state.mem[D.wForceEvolution]=1;
  h.state.wCurItem=0x20;
  const eevee=mon(133,8); const ef=liveFixture({party:[eevee]});
  h.state.mem.set(ef.state.mem.slice(D.wPartySpecies,D.wPartySpecies+2),D.wPartySpecies);
  h.state.mem.set(ef.state.mem.slice(D.wPartyMons,D.wPartyMons+44),D.wPartyMons);
  h.state.mem.set(ef.state.mem.slice(D.wPartyMonNicks,D.wPartyMonNicks+11),D.wPartyMonNicks);
  h.state.mem.set(ef.state.mem.slice(D.wPartyMonOT,D.wPartyMonOT+11),D.wPartyMonOT);
  h.run(evolutionAfterBattle(h.state,h.host));
  expect(h.labels).toEqual(['IsEvolvingText','EvolvedText','IntoText']);
  expect(h.state.mem[D.wPartySpecies]).toBe(POKEDEX_ORDER.indexOf(136)+1);
  expect(h.events.some(e=>e.name==='defaultMusic')).toBe(true);

  const unflagged=rig(); unflagged.state.mem[D.wCanEvolveFlags]=0;
  unflagged.run(evolutionAfterBattle(unflagged.state,unflagged.host));
  expect(unflagged.labels).toEqual([]); expect(unflagged.state.mem[D.wPartySpecies]).toBe(POKEDEX_ORDER.indexOf(10)+1);
});

it('continues through the original species entry list after a successful evolution', () => {
  const species=getSpecies('CATERPIE')!;
  const original=[...species.evolutions];
  try {
    (species.evolutions as {method:string;param:number;to:string}[]).push({method:'level',param:7,to:'Butterfree'});
    const h=rig(); h.run(evolutionAfterBattle(h.state,h.host));
    expect(h.labels).toEqual(['IsEvolvingText','EvolvedText','IntoText','IsEvolvingText','EvolvedText','IntoText']);
    expect(h.state.mem[D.wPartySpecies]).toBe(POKEDEX_ORDER.indexOf(12)+1);
    expect(decodeBattleText(h.state.mem,D.wPartyMonNicks,11)).toBe('BUTTERFREE');
    const catInternal=POKEDEX_ORDER.indexOf(10)+1, butterfreeInternal=POKEDEX_ORDER.indexOf(12)+1;
    expect(h.events.filter(e=>e.name.startsWith('cry:')).map(e=>e.name)).toEqual([
      `cry:${catInternal}`,`cry:${POKEDEX_ORDER.indexOf(11)+1}`,
      `cry:${catInternal}`,`cry:${butterfreeInternal}`,
    ]);
  } finally { species.evolutions.splice(0,species.evolutions.length,...original); }
});

it('allows an eligible flagged fainted mon through the ROM walk', () => {
  const h=rig(); h.state.writeBE(D.wPartyMon1+1,0);
  h.run(evolutionAfterBattle(h.state,h.host));
  expect(h.state.mem[D.wPartySpecies]).toBe(POKEDEX_ORDER.indexOf(11)+1);
  expect(h.state.readBE(D.wPartyMon1+1)).toBeGreaterThan(0); // CalcStats applies the new max-HP delta, even from zero.
});

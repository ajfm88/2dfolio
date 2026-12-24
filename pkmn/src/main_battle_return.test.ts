// V5b checkpoint-01 (note 92). home/overworld.asm .battleOccurred → EnterMap → MapEntryAfterBattle: the battle
// has whited out; DelayFrames(10) holds white; LoadMapData requests the map song; GBFadeInFromWhite writes
// FadePal7, FadePal6, FadePal5 with DelayFrames(8) after each; EnterMap's UpdateSprites; `jp OverworldLoop`.
// Nothing moves and nothing reads the joypad until the first pass, two frames later.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, tick, until, world, mon, openParty, frameNow, output } from './test/main_battle_rig';
import * as audio from './audio';
import * as input from './input';
import * as sprites from './overworld/sprites';
import { getActivePalette, getPaletteColors } from './renderer';
import { setWalkBikeSurfState, getWalkBikeSurfState } from './overworld/bicycle';
import { totalExpForLevel } from './battle/experience';
import { getPikachuMood } from './pikachu';
import { getPlayerId } from './core/player_state';
import { D } from './battle/battle_end_state';
import { decodePartyMon, partyRecordToPokemon } from './battle/battle_party_codec';
import { createPokemon, getSpecies } from './battle/data';
import { BattleAudio } from './battle/battle_audio';
import { PlaySound } from './audio/play_sound';
import { musicNameForSound, sfxNameForSound } from './audio/sound_ids';
import { isOwned, isSeen } from './pokedex_state';
import type { GameButton } from './core';

const ret = host as typeof host & { readonly battleReturnBgp: number | null | undefined; renderBattleReturn(): void };

beforeAll(() => loadMainBattleRig());
beforeEach(resetMainBattleRig);
afterEach(() => { host.reset(); vi.restoreAllMocks(); });
const pulse = (): GameButton[] => frameNow() % 4 === 0 ? ['a'] : [];

/** Win a wild Pidgey on Route 1; returns the frame the session reported done (D). */
async function winWild(): Promise<number> {
  await world('Route1', 5, 5, [mon(25, 45)]);
  host.startBattle(mon(16, 2));
  until(() => host.state === 'battle');
  until(() => host.state !== 'battle', pulse);
  expect(host.state).toBe('battle_return');
  return frameNow();
}

/** One record per frame from D on: [state, bgp]. */
function trace(frames: number, pressed: GameButton[] = []): [string, number | null | undefined][] {
  const out: [string, number | null | undefined][] = [];
  for (let i = 0; i < frames; i++) { tick(pressed); out.push([host.state, ret.battleReturnBgp]); }
  return out;
}

it('ten white frames, then FadePal7, FadePal6 and FadePal5 for eight frames each, then the overworld', async () => {
  await winWild();
  expect(ret.battleReturnBgp).toBeNull(); // D: the first DelayFrame of the ten
  const rows = trace(34);
  const expected: [string, number | null | undefined][] = [
    ...Array.from({ length: 9 }, () => ['battle_return', null] as [string, null]),
    ...Array.from({ length: 8 }, () => ['battle_return', 0x40] as [string, number]),
    ...Array.from({ length: 8 }, () => ['battle_return', 0x90] as [string, number]),
    ...Array.from({ length: 8 }, () => ['battle_return', 0xe4] as [string, number]),
    ['overworld', undefined],
  ];
  expect(rows).toEqual(expected);
});

it('LoadMapData requests the map song at D+10, after UpdateMusic6Times; nothing before', async () => {
  const df = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent'), six = vi.spyOn(audio, 'updateMusic6Times');
  const d = await winWild();
  const at: number[] = [];
  df.mockImplementation((...args) => { at.push(frameNow()); void args; });
  expect(df).not.toHaveBeenCalled();
  trace(34);
  expect(at).toEqual([d + 10]);
  expect(df).toHaveBeenCalledExactlyOnceWith('routes1', true);
  expect(six.mock.invocationCallOrder[0]).toBeLessThan(df.mock.invocationCallOrder[0]);
});

it('LoadMapData restores bike music after a wild battle without clearing the riding state', async () => {
  await world('Route1', 5, 5, [mon(25, 45)]);
  setWalkBikeSurfState(1);
  const music = vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation(() => {});
  host.startBattle(mon(16, 2));
  until(() => host.state === 'battle');
  until(() => host.state !== 'battle', pulse);
  expect(host.state).toBe('battle_return');
  trace(10);
  expect(getWalkBikeSurfState()).toBe(1);
  expect(music).toHaveBeenCalledWith('bikeriding', true);
});

it("EnterMap's UpdateSprites runs once, at D+34, and the first overworld pass reads the joypad at D+36", async () => {
  const d = await winWild();
  const update = vi.spyOn(sprites, 'updateSprites'), read = vi.spyOn(input, 'readJoypad');
  const updates: number[] = [], reads: number[] = [];
  update.mockImplementation(() => { updates.push(frameNow()); });
  read.mockImplementation(() => { reads.push(frameNow()); });
  trace(37, ['down']);
  expect(updates[0]).toBe(d + 34);
  expect(updates.filter(f => f < d + 36)).toEqual([d + 34]);
  expect(reads[0]).toBe(d + 36);
});

it('a held direction moves nothing until the first pass', async () => {
  await winWild();
  const before = { x: host.player.x, y: host.player.y };
  trace(35, ['down']);
  expect({ x: host.player.x, y: host.player.y }).toEqual(before);
  expect(host.player.isMoving).toBe(false);
});

it('a real main battle runs the ROM evolution text and learns the evolved species move before return', async () => {
  const caterpie = mon(10, 6), pikachu = mon(25, 5);
  pikachu.otId = getPlayerId(); pikachu.otName = 'ASH';
  caterpie.exp = totalExpForLevel(caterpie.species.growthRate, 7) - 1;
  const moodBefore = getPikachuMood();
  await world('Route1', 5, 5, [caterpie, pikachu]);
  const defaultMusicFrames: number[] = [], defaultMusic = audio.playDefaultMusicFadeOutCurrent;
  vi.spyOn(audio, 'playDefaultMusicFadeOutCurrent').mockImplementation((...args) => {
    defaultMusicFrames.push(frameNow()); return defaultMusic(...args);
  });
  const soundEvents: { frame:number; name:string }[] = [], musicEvents: { frame:number; name:string }[] = [];
  const sfxPlay = BattleAudio.prototype.play, musicPlay = PlaySound.prototype.playMusic;
  let topAtTink: readonly unknown[] | undefined;
  vi.spyOn(BattleAudio.prototype, 'play').mockImplementation(function (this:BattleAudio, sound) {
    const name = sfxNameForSound(sound.id, this.audioBank);
    if (name && (name === 'tink' || name === 'get_item2' || name.startsWith('cry'))) {
      soundEvents.push({ frame:frameNow(), name });
      if (name === 'tink' && host.session) topAtTink = host.session.screen.cells.slice(0, 20 * 12);
    }
    return sfxPlay.call(this, sound);
  });
  vi.spyOn(PlaySound.prototype, 'playMusic').mockImplementation(function (this:PlaySound, sound) {
    const name = musicNameForSound(sound.id, sound.bank);
    if (name) musicEvents.push({ frame:frameNow(), name });
    return musicPlay.call(this, sound);
  });
  host.startBattle(mon(16, 2));
  until(() => host.state === 'battle');
  const session = host.session!;
  const moodAtStart = session.state.mem[D.wPikachuMood];
  const textCompleteAt = new Map<string, number>();
  const paletteEvents: { frame:number; name:string }[] = [], offsetEvents: { frame:number; offset:number }[] = [];
  let priorPalette = session.screen.paletteName(0), priorOffset = session.state.mem[D.wEvoOldSpecies + 2];
  let moodChangedAt: number | undefined, expectedAfterEvolution: ReturnType<typeof partyRecordToPokemon> | undefined;
  for (let i = 0; host.state === 'battle' && i < 10000; i++) {
    tick(pulse());
    if (!expectedAfterEvolution && session.textLog.some(row => row.label === 'IsEvolvingText')) {
      const before = partyRecordToPokemon(decodePartyMon(session.state, 0));
      expectedAfterEvolution = createPokemon('METAPOD', before.level, before.nickname, {
        atk: before.atkDV, def: before.defDV, spd: before.spdDV, spc: before.spcDV,
      })!;
      expectedAfterEvolution.currentHp = before.currentHp + expectedAfterEvolution.maxHp - before.maxHp;
    }
    for (const row of session.textLog) if (row.complete && !textCompleteAt.has(row.label)) textCompleteAt.set(row.label, frameNow());
    const palette = session.screen.paletteName(0), offset = session.state.mem[D.wEvoOldSpecies + 2];
    if (palette !== priorPalette) { paletteEvents.push({ frame:frameNow(), name:palette }); priorPalette = palette; }
    if (offset !== priorOffset) { offsetEvents.push({ frame:frameNow(), offset }); priorOffset = offset; }
    if (moodChangedAt === undefined && session.state.mem[D.wPikachuMood] !== moodAtStart) moodChangedAt = frameNow();
  }

  expect(host.state).toBe('battle_return');
  expect(caterpie.species.name).toBe('Metapod');
  expect(caterpie.nickname).toBe('METAPOD');
  expect(expectedAfterEvolution).toBeDefined();
  expect([caterpie.currentHp,caterpie.maxHp,caterpie.attack,caterpie.defense,caterpie.speed,caterpie.special])
    .toEqual([expectedAfterEvolution!.currentHp,expectedAfterEvolution!.maxHp,expectedAfterEvolution!.attack,
      expectedAfterEvolution!.defense,expectedAfterEvolution!.speed,expectedAfterEvolution!.special]);
  expect([caterpie.species.type1,caterpie.species.type2]).toEqual([getSpecies('METAPOD')!.type1,getSpecies('METAPOD')!.type2]);
  expect(caterpie.moves.map(move => move.id)).toContain('HARDEN');
  expect(caterpie.moves.map(move => move.id)).toContain('TACKLE');
  expect(isOwned(11)).toBe(true); expect(isSeen(11)).toBe(true);
  expect(getPikachuMood()).toBeGreaterThanOrEqual(Math.max(moodBefore, 0x82));
  expect(session.textLog.filter(row => ['IsEvolvingText','EvolvedText','IntoText','StoppedEvolvingText'].includes(row.label))
    .map(row => row.label)).toEqual(['IsEvolvingText','EvolvedText','IntoText']);
  expect(moodChangedAt).toBeGreaterThan(textCompleteAt.get('IntoText')!);
  const firstText = textCompleteAt.get('IsEvolvingText')!;
  expect(soundEvents.filter(event => event.frame >= firstText).map(event => event.name))
    .toEqual(['tink','cry16','cry1c','get_item2']);
  const evolutionSounds = soundEvents.filter(event => event.frame >= firstText);
  expect(evolutionSounds.find(event => event.name === 'tink')!.frame).toBe(firstText + 50);
  expect(evolutionSounds.find(event => event.name === 'cry16')!.frame).toBe(firstText + 65);
  expect(evolutionSounds.find(event => event.name === 'cry1c')!.frame).toBe(firstText + 477);
  expect(evolutionSounds.find(event => event.name === 'get_item2')!.frame).toBe(firstText + 591);
  // The new palette's two held frames shift the text by 6 from the 584 of a Delay3-only palette; pulse()'s A on frames
  // divisible by 4 then lands one letter-delay skip later in IntoText (PrintLetterDelay skips while A is held), so 591.
  expect(textCompleteAt.get('IntoText')).toBe(firstText + 591);
  expect(musicEvents.filter(event => event.frame >= firstText).map(event => event.name)).toEqual(['safarizone']);
  expect(topAtTink?.every(cell => cell === ' ')).toBe(true);
  const blackAt = paletteEvents.find(event => event.name === 'PAL_BLACK' && event.frame > firstText)!.frame;
  expect(musicEvents.filter(event => event.frame >= firstText).find(event => event.name === 'safarizone')!.frame)
    .toBe(firstText + 101);
  expect(blackAt).toBe(firstText + 181);
  const newPaletteAt = paletteEvents.find(event => event.name === 'GREENMON' && event.frame > blackAt)!.frame;
  expect(newPaletteAt).toBe(firstText + 544);
  const movieOffsets = offsetEvents.filter(event => event.frame >= blackAt && event.frame < newPaletteAt);
  const expectedOffsets: { frame:number; offset:number }[] = [];
  let offsetFrame = movieOffsets[0]!.frame;
  for (let pairs = 1; pairs <= 8; pairs++) {
    for (let pair = 0; pair < pairs; pair++) {
      expectedOffsets.push({ frame:offsetFrame, offset:0x31 }, { frame:offsetFrame + 3, offset:0xcf });
      offsetFrame += 6;
    }
    if (pairs < 8) offsetFrame += 16 - pairs * 2;
  }
  expectedOffsets.push({ frame:offsetFrame, offset:0x31 });
  expect(movieOffsets).toEqual(expectedOffsets);
  expect(paletteEvents.filter(event => event.frame >= firstText).map(event => event.name))
    .toEqual(['GREENMON','PAL_BLACK','GREENMON']);
  expect(session.screen.frontSlot(0)?.picture).toBe('front/10');
  expect(session.screen.backSlot(0x31)?.picture).toBe('front/11');
  expect([session.screen.pictureFlipped(0),session.screen.pictureFlipped(0x31)]).toEqual([true,true]);
  const battleDoneAt = frameNow(), beforeReturn = { x:host.player.x, y:host.player.y };
  expect(defaultMusicFrames).toEqual([]);
  trace(10);
  expect(defaultMusicFrames).toEqual([battleDoneAt + 10]);
  expect(audio.playDefaultMusicFadeOutCurrent).toHaveBeenCalledExactlyOnceWith('routes1', true);
  trace(24);
  expect(host.state).toBe('overworld');
  expect({ x:host.player.x, y:host.player.y }).toEqual(beforeReturn);
});

it('two participating mons evolve in party order through the same post-battle session', async () => {
  const first = mon(10, 6), second = mon(10, 6); first.exp = second.exp = totalExpForLevel('MEDIUM_FAST', 7) - 1;
  second.nickname = 'Buzzy';
  await world('Route1', 5, 5, [first, second]);
  host.startBattle(mon(16, 2));
  until(() => host.state === 'battle');
  const session = host.session!;
  openParty(); tick(['down']); tick(); tick(['a']); tick(); tick(['a']);
  const slots: number[] = [], seen = new Set<number>();
  for (let i = 0; host.state === 'battle' && i < 10000; i++) {
    tick(pulse());
    session.textLog.forEach((row, index) => {
    if (row.label === 'IsEvolvingText' && !seen.has(index)) { seen.add(index); slots.push(session.state.wWhichPokemon); }
    });
  }
  expect(host.state).toBe('battle_return');
  expect(slots).toEqual([0,1]);
  expect([first.species.name,second.species.name]).toEqual(['Metapod','Metapod']);
  expect([first.nickname,second.nickname]).toEqual(['METAPOD','Buzzy']);
  expect(first.moves.map(move => move.id)).toContain('HARDEN');
  expect(second.moves.map(move => move.id)).toContain('HARDEN');
  expect(session.textLog.filter(row => row.label === 'EvolvedText')).toHaveLength(2);
  expect(isOwned(11)).toBe(true); expect(isSeen(11)).toBe(true);
});

it.each([['first',1],['last',72]] as const)('B on the %s real movie read cancels without changing the mon', async (_where,targetRead) => {
  const caterpie = mon(10,6); caterpie.exp = totalExpForLevel(caterpie.species.growthRate,7) - 1;
  await world('Route1',5,5,[caterpie]); host.startBattle(mon(16,2));
  until(() => host.state === 'battle');
  const session = host.session!;
  let blackReads = 0, injected = false, before: Uint8Array | undefined;
  const read = input.readJoypad;
  vi.spyOn(input,'readJoypad').mockImplementation(() => {
    if (!injected && session.screen.paletteName(0) === 'PAL_BLACK') {
      blackReads++;
      if (blackReads === targetRead) { input.setKey('b',true); injected = true; }
    }
    read();
  });
  for (let i=0; host.state === 'battle' && i<10000; i++) {
    tick(pulse());
    if (!before && session.textLog.some(row => row.label === 'IsEvolvingText'))
      before = session.state.mem.slice(D.wPartyMon1,D.wPartyMon1+44);
  }
  expect(host.state).toBe('battle_return'); expect(injected).toBe(true); expect(blackReads).toBe(targetRead);
  expect(session.textLog.filter(row => ['IsEvolvingText','StoppedEvolvingText','EvolvedText'].includes(row.label))
    .map(row => row.label)).toEqual(['IsEvolvingText','StoppedEvolvingText']);
  expect(session.state.mem.slice(D.wPartyMon1,D.wPartyMon1+44)).toEqual(before);
  expect(caterpie.species.name).toBe('Caterpie');
});

it('a B held from the evolution text into the movie does not cancel the ROM movie', async () => {
  const caterpie = mon(10,6); caterpie.exp = totalExpForLevel(caterpie.species.growthRate,7) - 1;
  await world('Route1',5,5,[caterpie]); host.startBattle(mon(16,2));
  until(() => host.state === 'battle');
  const session = host.session!;
  for (let i=0; host.state === 'battle' && i<10000; i++) {
    const inEvolution = session.textLog.some(row => row.label === 'IsEvolvingText');
    const finishedMovie = session.textLog.some(row => row.label === 'EvolvedText' || row.label === 'StoppedEvolvingText');
    tick(inEvolution && !finishedMovie ? ['b'] : pulse());
  }
  expect(host.state).toBe('battle_return');
  expect(session.textLog.filter(row => ['IsEvolvingText','StoppedEvolvingText','EvolvedText'].includes(row.label))
    .map(row => row.label)).toEqual(['IsEvolvingText','EvolvedText']);
  expect(caterpie.species.name).toBe('Metapod');
});

it('the drawn frames: white, then only shades 0–1, then 0–2, then the unshaded scene', async () => {
  await winWild();
  const palette = getPaletteColors(getActivePalette()).map(c => c.join(','));
  const colours = (): Set<string> => {
    ret.renderBattleReturn();
    const data = output.pixels, seen = new Set<string>();
    for (let i = 0; i < data.length; i += 4) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    return seen;
  };
  expect([...colours()]).toEqual(['255,255,255']);
  trace(9);
  expect(ret.battleReturnBgp).toBeNull();
  trace(1); expect(ret.battleReturnBgp).toBe(0x40);
  const p7 = colours();
  expect([...p7].every(c => c === palette[0] || c === palette[1])).toBe(true);
  expect(p7.has(palette[1])).toBe(true);
  trace(8); expect(ret.battleReturnBgp).toBe(0x90);
  const p6 = colours();
  expect([...p6].every(c => palette.slice(0, 3).includes(c))).toBe(true);
  expect(p6.has(palette[2])).toBe(true);
  trace(8); expect(ret.battleReturnBgp).toBe(0xe4);
  expect(colours().has(palette[3])).toBe(true);
});

it("a script's battle resumes the script in RunMapScript's pass, D+36", async () => {
  await world('ViridianCity', 18, 3, [mon(25, 20)]);
  const resumed: number[] = [];
  host.startScript([{ type: 'catchDemo', battleType: 'OLD_MAN', species: 'RATTATA', level: 5 }, { type: 'callback', fn: () => { resumed.push(frameNow()); } }]);
  until(() => host.state === 'battle');
  until(() => host.state !== 'battle', pulse);
  const d = frameNow();
  expect(host.state).toBe('battle_return');
  trace(37);
  expect(resumed.map(f => f - d)).toEqual([36]);
});

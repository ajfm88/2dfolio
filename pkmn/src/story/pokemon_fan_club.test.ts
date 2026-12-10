import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../renderer', () => ({ loadTileset: vi.fn(), getCtx: vi.fn(), getScale: vi.fn() }));
vi.mock('../menus', () => ({ drawBox: vi.fn() }));
import { readFileSync } from 'node:fs';
import { Bag } from '../items';
import { currentOverworldRandom, installOverworldRandom } from '../overworld/overworld_random';
import { getAllFlags, getMapScript, hasFlag, isPikachuMapScriptActive, restoreFlags, restoreMapScripts, restorePikachuMapScriptFlags,
  setFlag, setMapScript, setPikachuMapScriptActive } from '../events';
import { disablePikachuFollowing, enablePikachuFollowing, isPikachuFollowingDisabled } from '../pikachu/pikachu_following';
import { selectPikachuEmotion } from '../pikachu/pikachu_happiness';
import { applyPikachuEmotionFollowCheck } from '../pikachu/pikachu_emotion';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { getHiddenEventScript } from './hidden_events';
import {
  POKEMON_FAN_CLUB, POKEMON_FAN_CLUB_RANDOM_THRESHOLD, pokemonFanClubChairmanText,
  pokemonFanClubClefairyFanText, pokemonFanClubClefairyText, pokemonFanClubMapScript,
  pokemonFanClubSeelFanText, pokemonFanClubSeelText,
} from './pokemon_fan_club';

const context = (): TextHandlerContext => ({ hasFlag, bag: new Bag(), ownedCount: 0, facing: 'up', step: { x: 0, y: 0 }, party: [] });
const printed = (commands: ScriptCommand[]): string[] => commands.flatMap(command => {
  if (command.type === 'printText') return [command.program];
  if (command.type === 'yesNoChoice') return [...printed(command.yes), ...printed(command.no)];
  if (command.type === 'giveItem') return [...printed(command.successCommands ?? []), ...printed(command.failCommands ?? [])];
  return [];
});
const choice = (commands: ScriptCommand[]) => {
  const found = commands.find(command => command.type === 'yesNoChoice');
  if (found?.type !== 'yesNoChoice') throw new Error('expected YES/NO choice');
  return found;
};

beforeEach(() => {
  restoreFlags([]); restoreMapScripts({}); restorePikachuMapScriptFlags(0); enablePikachuFollowing();
});

describe('C1 checkpoint-05 Fan Club map script', () => {
  it('runs the first entry in source order and leaves state 1 and bit 7 for the script tail', () => {
    const commands = pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false });
    expect(commands?.map(command => command.type)).toEqual([
      'setMapScript', 'stopPlayer', 'updateSprites', 'updateSprites', 'emotionBubble', 'applyPikachuMovement',
      'restNpc', 'pikachuEmotion', 'callback', 'callback',
    ]);
    expect(commands?.[0]).toEqual({ type: 'setMapScript', map: POKEMON_FAN_CLUB, state: 1 });
    expect(commands?.[4]).toEqual({ type: 'emotionBubble', target: 'pikachu', kind: 'exclamation' });
    expect(commands?.[5]).toEqual({ type: 'applyPikachuMovement', program: 'pokemonFanClubPikachuRunsToClefairy' });
    expect(commands?.[6]).toEqual({ type: 'restNpc', npcId: 'clefairy', facing: 'down' });
    const scriptState = commands?.find(command => command.type === 'setMapScript');
    if (scriptState?.type === 'setMapScript') setMapScript(scriptState.map, scriptState.state);
    expect(getMapScript(POKEMON_FAN_CLUB)).toBe(1);
    expect(isPikachuMapScriptActive()).toBe(false);
    commands?.forEach(command => { if (command.type === 'callback') command.fn(); });
    expect(isPikachuFollowingDisabled()).toBe(true);
    expect(isPikachuMapScriptActive()).toBe(true);
    expect(getAllFlags()).toEqual([]);
  });

  it('sets bit 7 after a missing or statused starter, and skips an already active scene', () => {
    expect(pokemonFanClubMapScript({ starterSpawned: false, starterHasStatus: false })).toBeNull();
    expect(isPikachuMapScriptActive()).toBe(true);
    restorePikachuMapScriptFlags(0);
    expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: true })).toBeNull();
    expect(isPikachuMapScriptActive()).toBe(true);
    restorePikachuMapScriptFlags(0);
    expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).not.toBeNull();
    setPikachuMapScriptActive(true);
    expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).toBeNull();
    expect(isPikachuMapScriptActive()).toBe(true);
  });

  it('calls Random once, at carry 0, only in script 1 with bit 7 clear, and rolls its hRandomAdd', () => {
    const original = currentOverworldRandom();
    const carryIns: number[] = [];
    let next = 24;
    try {
      installOverworldRandom({ hRandomAdd: 0, hRandomSub: 0, carry: 0, random(carryIn) { carryIns.push(carryIn); return next; } });
      expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).not.toBeNull();
      expect(carryIns).toEqual([]); // script 0 runs the scene without Random
      setMapScript(POKEMON_FAN_CLUB, 1); setPikachuMapScriptActive(true);
      expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).toBeNull();
      expect(carryIns).toEqual([]); // bit 7 set: no Random
      restorePikachuMapScriptFlags(0);
      expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).not.toBeNull();
      expect(carryIns).toEqual([0]);
      restorePikachuMapScriptFlags(0); next = 25;
      expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false })).toBeNull();
      expect(carryIns).toEqual([0, 0]);
      restorePikachuMapScriptFlags(0);
      expect(pokemonFanClubMapScript({ starterSpawned: false, starterHasStatus: false })).toBeNull();
      expect(carryIns).toEqual([0, 0, 0]); // Random runs before the starter gate
    } finally { installOverworldRandom(original); }
  });

  it('plays MUSIC_VERMILION (songs.asm:93)', () => {
    expect(readFileSync('src/main.ts', 'utf8')).toContain("PokemonFanClub: 'vermilion',");
  });

  it('uses byte 25 as the exact 10 percent repeat boundary and leaves state 1 saved', () => {
    expect(POKEMON_FAN_CLUB_RANDOM_THRESHOLD).toBe(25);
    setMapScript(POKEMON_FAN_CLUB, 1);
    expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false, randomAdd: 24 })?.[5])
      .toEqual({ type: 'applyPikachuMovement', program: 'pokemonFanClubPikachuRunsToClefairy' });
    restorePikachuMapScriptFlags(0);
    expect(pokemonFanClubMapScript({ starterSpawned: true, starterHasStatus: false, randomAdd: 25 })).toBeNull();
    expect(getMapScript(POKEMON_FAN_CLUB)).toBe(1);
  });
});

describe('Fan Club fans, cries and text dispatch', () => {
  it('alternates the cross-wired boast flags in both requested sequences', () => {
    pokemonFanClubClefairyFanText(context());
    expect(hasFlag('SEEL_FAN_BOAST')).toBe(true);
    pokemonFanClubSeelFanText(context());
    expect(hasFlag('SEEL_FAN_BOAST')).toBe(false);
    expect(printed(pokemonFanClubSeelFanText(context()))).toEqual(['PokemonFanClubSeelFanText.normaltext']);
    expect(hasFlag('PIKACHU_FAN_BOAST')).toBe(true);

    restoreFlags([]);
    pokemonFanClubSeelFanText(context());
    expect(hasFlag('PIKACHU_FAN_BOAST')).toBe(true);
    pokemonFanClubClefairyFanText(context());
    expect(hasFlag('PIKACHU_FAN_BOAST')).toBe(false);
    expect(printed(pokemonFanClubClefairyFanText(context()))).toEqual(['PokemonFanClubClefairyFanText.normaltext']);
    expect(hasFlag('SEEL_FAN_BOAST')).toBe(true);
  });

  it('talking to one fan twice in a row repeats its normal boast without changing the other flag', () => {
    expect(printed(pokemonFanClubClefairyFanText(context()))).toEqual(['PokemonFanClubClefairyFanText.normaltext']);
    expect(printed(pokemonFanClubClefairyFanText(context()))).toEqual(['PokemonFanClubClefairyFanText.normaltext']);
    expect(hasFlag('SEEL_FAN_BOAST')).toBe(true);
    expect(hasFlag('PIKACHU_FAN_BOAST')).toBe(false);
  });

  it('uses the yellow photo text after leaving with the voucher without consuming boast flags', () => {
    setFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER'); setFlag('PIKACHU_FAN_BOAST');
    expect(printed(pokemonFanClubClefairyFanText(context()))).toEqual(['PokemonFanClubClefairyFanText.yellowtext']);
    expect(printed(pokemonFanClubSeelFanText(context()))).toEqual(['PokemonFanClubSeelFanText.yellowtext']);
    expect(hasFlag('PIKACHU_FAN_BOAST')).toBe(true);
  });

  it('plays the Clefairy and Seel cries after their text and leaves the receptionist as plain text', () => {
    expect(getTextHandler(POKEMON_FAN_CLUB, 1)).toBe(pokemonFanClubClefairyFanText);
    expect(getTextHandler(POKEMON_FAN_CLUB, 2)).toBe(pokemonFanClubSeelFanText);
    expect(getTextHandler(POKEMON_FAN_CLUB, 3)).toBe(pokemonFanClubClefairyText);
    expect(getTextHandler(POKEMON_FAN_CLUB, 4)).toBe(pokemonFanClubSeelText);
    expect(getTextHandler(POKEMON_FAN_CLUB, 5)).toBe(pokemonFanClubChairmanText);
    expect(getTextHandler(POKEMON_FAN_CLUB, 6)).toBeUndefined();
    expect(pokemonFanClubClefairyText().map(command => command.type === 'playCry' ? command.species
      : command.type === 'printText' ? command.program : command.type))
      .toEqual(['displayOpen', 'PokemonFanClubClefairyText.Text', 0x04, 'displayClose']);
    expect(pokemonFanClubSeelText().map(command => command.type === 'playCry' ? command.species
      : command.type === 'printText' ? command.program : command.type))
      .toEqual(['displayOpen', 'PokemonFanClubSeelText.Text', 0x3a, 'displayClose']);
  });
});

describe('Fan Club chairman', () => {
  it('prints the final text through LoadGBPal when the voucher is already owned and the player has not left', () => {
    setFlag('GOT_BIKE_VOUCHER');
    expect(pokemonFanClubChairmanText(context()).map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['displayOpen', 'loadGBPal', 'PokemonFanClubChairmanText.FinalText', 'displayClose']);
  });

  it('offers the story, uses LoadGBPal on NO and bag-full branches, then sets the voucher flag after its received text', () => {
    const flow = pokemonFanClubChairmanText(context());
    expect(printed(flow)).toEqual([
      'PokemonFanClubChairmanText.IntroText', 'PokemonFanClubChairmanText.StoryText',
      'PokemonFanClubChairmanText.BikeVoucherText', 'PokemonFanClubChairmanText.BagFullText',
      'PokemonFanClubChairmanText.NoStoryText',
    ]);
    const yesNo = choice(flow);
    expect(yesNo.no.map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['loadGBPal', 'PokemonFanClubChairmanText.NoStoryText']);
    const gift = yesNo.yes.find(command => command.type === 'giveItem');
    expect(gift?.type).toBe('giveItem');
    if (gift?.type !== 'giveItem') throw new Error('expected Bike Voucher gift');
    expect(gift.itemId).toBe('BIKE_VOUCHER');
    expect(gift.successCommands?.map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['PokemonFanClubChairmanText.BikeVoucherText', 'setFlag']);
    // "<PLAYER> received a BIKE VOUCHER!": GiveItem's name in wStringBuffer, not a blank.
    expect((gift.successCommands?.[0] as Extract<ScriptCommand, { type: 'printText' }>).bindings)
      .toEqual({ stringBuffer: 'BIKE VOUCHER' });
    expect((gift.successCommands?.[1] as Extract<ScriptCommand, { type: 'setFlag' }>).flag).toBe('GOT_BIKE_VOUCHER');
    expect(gift.failCommands?.map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['loadGBPal', 'PokemonFanClubChairmanText.BagFullText']);
    expect(hasFlag('GOT_BIKE_VOUCHER')).toBe(false);
    expect(printed(flow)).not.toContain('PokemonFanClubChairmanText.PrintText3');
  });

  it('after leaving, NO and party cancel reload GB palettes; choosing a mon skips the parked printer and PrintText3', () => {
    setFlag('LEFT_FANCLUB_AFTER_BIKE_VOUCHER');
    const flow = pokemonFanClubChairmanText(context());
    const yesNo = choice(flow);
    expect(printed(flow)).toEqual(['PokemonFanClubChairmanText.PrintText1', 'PokemonFanClubChairmanText.PrintText2']);
    expect(yesNo.no.map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['loadGBPal', 'PokemonFanClubChairmanText.PrintText2']);
    expect(yesNo.yes[0]).toEqual({ type: 'saveTradeScreen' });
    const party = yesNo.yes.find(command => command.type === 'fieldPartyChoice');
    expect(party?.type).toBe('fieldPartyChoice');
    if (party?.type !== 'fieldPartyChoice') throw new Error('expected party choice');
    expect(party.then(null).map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['loadGBPal', 'PokemonFanClubChairmanText.PrintText2']);
    expect(party.then(0).map(command => command.type === 'printText' ? command.program : command.type))
      .toEqual(['loadGBPal', 'PokemonFanClubChairmanText.PrintText4']);
    expect(printed([...yesNo.yes, ...party.then(0)])).not.toContain('PokemonFanClubChairmanText.PrintText3');
  });
});

describe('Fan Club map-specific Pikachu emotions', () => {
  it('selects Joy2 on the first visit and Love2 after the run disables following; Love2 reenables it', () => {
    expect(selectPikachuEmotion([], 'PokemonFanClub')).toBe(29);
    setPikachuMapScriptActive(true); disablePikachuFollowing();
    expect(selectPikachuEmotion([], 'PokemonFanClub')).toBe(30);
    applyPikachuEmotionFollowCheck(30, 'PokemonFanClub');
    expect(isPikachuFollowingDisabled()).toBe(false);
  });

  it('shows both wall-picture sprite popups before their text', () => {
    const rapidash = getHiddenEventScript('FAN_CLUB_PICTURE_1')!;
    const fearow = getHiddenEventScript('FAN_CLUB_PICTURE_2')!;
    expect(rapidash[0]).toEqual({ type: 'monSpritePopup', picture: { url: '/gfx/sprites/front/78.png', dimensions: 0x77 } });
    expect(fearow[0]).toEqual({ type: 'monSpritePopup', picture: { url: '/gfx/sprites/front/22.png', dimensions: 0x77 } });
    expect(printed(rapidash)).toEqual(['FanClubPicture1Text']);
    expect(printed(fearow)).toEqual(['FanClubPicture2Text']);
  });
});

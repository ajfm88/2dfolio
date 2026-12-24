import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { BagSession } from './bag';
import { stoneEvolution, type FieldEvolutionPort } from './field_stone';
import { PartyMenu } from './party_menu';
import { drawText } from './menu_render';
import { Bag, ITEM_USE_ROUTINE, PARTY_MENU_ITEMS } from '../items';
import { createPokemon, getSpecies, loadBattleData } from '../battle/data';
import { loadBattleMoveData } from '../battle/battle_move_data';
import { loadBattleBridgeData } from '../battle/battle_bridge';
import { loadTrainerSpeciesData } from '../battle/battle_trainer_data';
import type { BattlePokemon } from '../battle/types';
import { restorePokedex } from '../pokedex_state';
import { getPlayerId, restorePlayerId, setPlayerName } from '../core/player_state';
import { getPikachuEmotionModifier, getPikachuHappiness, getPikachuMood,
  resetPikachuHappiness, setPikachuEmotionModifier } from '../pikachu/pikachu_happiness';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { loadTextPrograms } from '../text/program_data';
import { textBgTransfer } from '../text/bg_transfer';
import { isHeld, isPassPressed, isPressed } from '../input';
import { playPikachuSoundClip, playSFX } from '../audio';
import { setBagSavedMenuItem, setCurrentMenuItem, setListScrollOffset, setPartyAndBillsSavedMenuItem } from '../list_state';
import type { GameButton } from '../core';

vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false),
  isPressed: vi.fn(() => false), syncJoypadRead: vi.fn(), readJoypad: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: () => true,
  playPikachuSoundClip: vi.fn(function* () { yield; }) }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), loadFont: vi.fn(async () => ({})),
  loadTileset: vi.fn(async () => ({})), getCtx: vi.fn(), getScale: () => 1 }));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('./party_icons', () => ({ drawPartyIcon: vi.fn(), loadPartyIcons: vi.fn() }));
vi.mock('../overworld/ui_entry', () => ({ setOpeningSpriteUpdates: vi.fn() }));
vi.mock('./menu_render', () => ({ drawText: vi.fn(), drawBox: vi.fn(), drawScreenTile: vi.fn() }));

beforeAll(async () => {
  await initTextSystem(); await loadTextPrograms(); await loadBattleData();
  await loadBattleMoveData(); await loadTrainerSpeciesData(); await loadBattleBridgeData();
});
beforeEach(() => {
  setTextSpeed('fast'); textBgTransfer.enabled = true; textBgTransfer.resetPortion();
  setBagSavedMenuItem(0); setCurrentMenuItem(0); setListScrollOffset(0); setPartyAndBillsSavedMenuItem(0);
  restorePlayerId(0x1234); setPlayerName('YELLOW'); restorePokedex([], []);
  resetPikachuHappiness(); setPikachuEmotionModifier(0); vi.clearAllMocks();
  vi.mocked(isPassPressed).mockReturnValue(false); vi.mocked(isPressed).mockReturnValue(false);
  vi.mocked(isHeld).mockReturnValue(false);
});

function mon(name: string, level = 5): BattlePokemon { return createPokemon(name, level)!; }
function port(frames = 1) {
  return {
    present: vi.fn(function* (..._args: Parameters<FieldEvolutionPort['present']>) {
      for (let frame = 0; frame < frames; frame++) yield;
    }),
    render: vi.fn(() => {}),
  } satisfies FieldEvolutionPort;
}
function rig(item: string, party: BattlePokemon[], evolution = port()) {
  const bag = new Bag(); bag.items = [{ id: item, count: 2 }];
  const box = new TextBox(), session = new BagSession(box, textBgTransfer);
  session.setEvolutionPort(evolution);
  let pressed: GameButton[] = [], held: GameButton[] = [];
  const read = vi.fn(() => {
    const seen = pressed, down = held; pressed = [];
    vi.mocked(isPassPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isHeld).mockImplementation(key => down.includes(key));
  });
  const sound = vi.fn();
  return { bag, box, session, evolution, party, read,
    press: (...keys: GameButton[]) => { pressed = keys; held = keys; },
    release: () => { pressed = []; held = []; },
    frame: () => session.frame(read, sound),
    frames: (n: number) => { for (let i = 0; i < n; i++) session.frame(read, sound); },
  };
}
function openParty(menu: ReturnType<typeof rig>): void {
  menu.session.open(menu.bag, menu.party);
  menu.frames(15); menu.press('a'); menu.frame(); menu.frames(2); menu.press('a'); menu.frame();
  menu.release(); menu.frames(24);
}
function chooseFirst(menu: ReturnType<typeof rig>): void { menu.press('a'); menu.frame(); menu.release(); }

describe('ItemUseEvoStone decision and party menu', () => {
  it('routes all five stones and follows the old species item entries', () => {
    for (const item of ['MOON_STONE', 'FIRE_STONE', 'THUNDER_STONE', 'WATER_STONE', 'LEAF_STONE']) {
      expect(PARTY_MENU_ITEMS.has(item)).toBe(true);
      expect(ITEM_USE_ROUTINE[item]).toBe('ItemUseEvoStone');
    }
    for (const name of ['Clefairy', 'Jigglypuff', 'Nidorina', 'Nidorino'])
      expect(stoneEvolution(getSpecies(name)!, 'MOON_STONE')).not.toBeNull();
    for (const name of ['Pikachu', 'Rattata', 'Clefable'])
      expect(stoneEvolution(getSpecies(name)!, 'MOON_STONE')).toBeNull();
    expect(stoneEvolution(getSpecies('Pikachu')!, 'THUNDER_STONE')?.name).toBe('Raichu');
    expect(stoneEvolution(getSpecies('Shellder')!, 'WATER_STONE')?.name).toBe('Cloyster');
    for (const [stone, target] of [['FIRE_STONE', 'Flareon'], ['THUNDER_STONE', 'Jolteon'],
      ['WATER_STONE', 'Vaporeon']] as const)
      expect(stoneEvolution(getSpecies('Eevee')!, stone)?.name).toBe(target);
  });

  it('draws ABLE and NOT ABLE at party entry + one row and nine columns', () => {
    const menu = new PartyMenu(), party = [mon('Nidorino'), mon('Rattata')];
    menu.showForStone(party, new TextBox(), pokemon => stoneEvolution(pokemon.species, 'MOON_STONE') !== null);
    menu.render();
    expect(vi.mocked(drawText).mock.calls).toContainEqual(['ABLE', 12 * 8, 1 * 8]);
    expect(vi.mocked(drawText).mock.calls).toContainEqual(['NOT ABLE', 12 * 8, 3 * 8]);
  });
});

describe('field stone use', () => {
  it('keeps a Moon Stone on a non-matching Rattata and B on the chooser also keeps it', () => {
    const menu = rig('MOON_STONE', [mon('Rattata')]);
    openParty(menu); chooseFirst(menu);
    expect(menu.box.active).toBe(true);
    expect(menu.bag.items[0].count).toBe(2);
    expect(menu.party[0].species.name).toBe('Rattata');
    expect(menu.evolution.present).not.toHaveBeenCalled();
    const cancel = rig('MOON_STONE', [mon('Nidorino')]);
    openParty(cancel); cancel.press('b'); cancel.frame(); cancel.release(); cancel.frames(60);
    expect(cancel.session.medicineOpen).toBe(false);
    expect(cancel.bag.items[0].count).toBe(2);
  });

  it('PikachuCry28 and RefusingText keep the starter and stone, setting modifier 4 and mood $82', () => {
    expect((JSON.parse(readFileSync('static/audio/pikachu_cries/pikachu_cry_28.json', 'utf8')) as { id: number }).id).toBe(27);
    const pikachu = mon('Pikachu'); pikachu.otId = getPlayerId(); pikachu.otName = 'YELLOW';
    pikachu.nickname = 'SPARKY';
    const menu = rig('THUNDER_STONE', [pikachu]);
    openParty(menu); const print = vi.spyOn(menu.box, 'printStandalone'); chooseFirst(menu);
    menu.frames(3);
    expect(playPikachuSoundClip).toHaveBeenCalledWith(28); // table index 27, file number 28
    expect(print).toHaveBeenCalledWith({ program: 'RefusingText' }, { bindings: { nameBuffer: 'SPARKY' } });
    menu.frames(100); menu.press('a'); menu.frame(); menu.release(); menu.frames(60);
    expect(getPikachuEmotionModifier()).toBe(4);
    expect(getPikachuMood()).toBe(0x82);
    expect(getPikachuHappiness()).toBe(90);
    expect(pikachu.species.name).toBe('Pikachu');
    expect(menu.bag.items[0].count).toBe(2);
  });

  it('a caught Pikachu passes the Thunder Stone entry to the shared program', () => {
    const pikachu = mon('Pikachu'); pikachu.otId = getPlayerId() ^ 1;
    const evolution = port(), menu = rig('THUNDER_STONE', [pikachu], evolution);
    openParty(menu); chooseFirst(menu); menu.frames(5);
    expect(evolution.present).toHaveBeenCalledTimes(1);
    expect(evolution.present.mock.calls[0].slice(0, 4)).toEqual([[pikachu], 0, 0x21, true]);
    expect(pikachu.species.name).toBe('Pikachu'); // This caller delegates every party write.
    expect(menu.bag.items[0].count).toBe(1);
    expect(playPikachuSoundClip).not.toHaveBeenCalled();
  });

  it('passes the live party, slot, stone byte and force flag to TryEvolvingMon', () => {
    const nidorino = mon('Nidorino');
    const evolution = port(3), menu = rig('MOON_STONE', [nidorino], evolution);
    openParty(menu); chooseFirst(menu);
    menu.frames(2);
    expect(playSFX).toHaveBeenCalledWith('heal_ailment');
    expect(menu.session.stoneEvolutionVisible).toBe(true);
    menu.press('b'); menu.frame(); menu.release(); menu.frames(6);
    expect(evolution.present.mock.calls[0].slice(0, 4)).toEqual([[nidorino], 0, 0x0a, true]);
    expect(nidorino.species.name).toBe('Nidorino');
    expect(menu.bag.items[0].count).toBe(1);
    menu.frames(60);
    expect(menu.session.medicineOpen).toBe(false);
    expect(menu.session.paletteWhite).toBe(false);
  });
});

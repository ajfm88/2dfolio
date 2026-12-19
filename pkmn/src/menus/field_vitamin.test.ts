import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BagSession } from './bag';
import { applyFieldVitamin, loadVitaminStats, VITAMINS } from './field_vitamin';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { loadTextPrograms } from '../text/program_data';
import { Bag, ITEM_USE_ROUTINE, PARTY_MENU_ITEMS, type ItemStack } from '../items';
import { createPokemon, loadBattleData } from '../battle/data';
import type { BattlePokemon } from '../battle/types';
import { A, BattleState } from '../battle/battle_state';
import { encodePartyMon, decodePartyMon } from '../battle/battle_party_codec';
import { worldPartyRecord } from '../battle/battle_bridge';
import { calcStats } from '../battle/battle_calc_stats';
import { getPikachuHappiness, resetPikachuHappiness } from '../pikachu/pikachu_happiness';
import { getPlayerId, getPlayerName, restorePlayerId, setPlayerName } from '../core/player_state';
import { isHeld, isPassPressed, isPressed } from '../input';
import { playSFX } from '../audio';
import { isVBlankHeld } from '../core/vblank_hold';
import type { GameButton } from '../core';

vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false),
  isPressed: vi.fn(() => false), syncJoypadRead: vi.fn(), readJoypad: vi.fn() }));
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: () => true }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), loadFont: vi.fn(async () => ({})),
  loadTileset: vi.fn(async () => ({})), getCtx: vi.fn(), getScale: () => 1 }));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('./party_icons', () => ({ drawPartyIcon: vi.fn(), loadPartyIcons: vi.fn() }));
vi.mock('../overworld/ui_entry', () => ({ setOpeningSpriteUpdates: vi.fn() }));

function mon(): BattlePokemon {
  const pokemon = createPokemon(25, 20)!;
  pokemon.currentHp = Math.max(1, pokemon.maxHp - 2);
  pokemon.statExp = [0x3215, 0x3215, 0x3215, 0x3215, 0x3215];
  return pokemon;
}

function rig(items: ItemStack[], party: BattlePokemon[] = [mon()]) {
  const bag = new Bag(); bag.items = items.map(item => ({ ...item }));
  const textBox = new TextBox(); const session = new BagSession(textBox, textBgTransfer);
  let pressed: GameButton[] = [], held: GameButton[] = [];
  const read = vi.fn(() => {
    const seen = pressed, down = held; pressed = [];
    vi.mocked(isPassPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isHeld).mockImplementation(key => down.includes(key));
  });
  const sound = vi.fn(); const tick = vi.spyOn(textBgTransfer, 'tick');
  return { bag, party, textBox, session, read, tick,
    press: (...keys: GameButton[]) => { pressed = keys; held = keys; },
    release: () => { pressed = []; held = []; },
    frame: () => session.frame(read, sound),
    frames: (n: number) => { for (let i = 0; i < n; i++) session.frame(read, sound); },
  };
}

function chooseUse(menu: ReturnType<typeof rig>): void {
  menu.session.open(menu.bag, menu.party); menu.frames(15); menu.press('a'); menu.frame();
  menu.frames(2); menu.press('a'); menu.frame(); menu.release();
}
function chooseMon(menu: ReturnType<typeof rig>): void {
  chooseUse(menu); menu.frames(24); menu.press('a'); menu.frame(); menu.release(); menu.read();
}
function text(menu: ReturnType<typeof rig>): string { return menu.textBox.active ? menu.textBox.saveScreen().buffer.join('') : ''; }
function until(menu: ReturnType<typeof rig>, predicate: () => boolean, max = 350): void {
  for (let i = 0; i < max && !predicate(); i++) menu.frame();
  expect(predicate()).toBe(true);
}

beforeAll(async () => { await initTextSystem(); await loadTextPrograms(); await loadBattleData(); await loadVitaminStats(); });
beforeEach(() => { textBgTransfer.enabled = true; textBgTransfer.resetPortion(); setTextSpeed('fast');
  resetPikachuHappiness(); restorePlayerId(0x1234); setPlayerName('YELLOW'); vi.clearAllMocks();
  vi.mocked(isPassPressed).mockReturnValue(false); vi.mocked(isPressed).mockReturnValue(false);
  vi.mocked(isHeld).mockReturnValue(false); });

const names = ['HEALTH', 'ATTACK', 'DEFENSE', 'SPEED', 'SPECIAL'];
describe('ItemUseVitamin effect', () => {
  it.each(VITAMINS)('%s increments only its stat-exp high byte and uses byte-backed CalcStats', item => {
    const pokemon = mon(), beforeHp = pokemon.currentHp;
    const index = VITAMINS.indexOf(item), state = new BattleState();
    encodePartyMon(state, 0, worldPartyRecord(pokemon));
    state.mem.set([pokemon.species.hp, pokemon.species.attack, pokemon.species.defense,
      pokemon.species.speed, pokemon.species.special], A.wMonHBaseStats);
    state.wCurEnemyLevel = pokemon.level;
    state.mem[A.wPartyMons + 17 + index * 2] += 10;
    calcStats(state, 1, A.wPartyMons + 16, A.wPartyMons + 34);
    const expected = decodePartyMon(state, 0);
    expect(applyFieldVitamin(item, pokemon)).toEqual({ used: true, statName: names[index] });
    expect(pokemon.statExp).toEqual(expected.statExp);
    expect(pokemon.statExp[index]).toBe(0x3c15);
    expect([pokemon.maxHp, pokemon.attack, pokemon.defense, pokemon.speed, pokemon.special])
      .toEqual([expected.maxHp, expected.attack, expected.defense, expected.speed, expected.special]);
    expect(pokemon.currentHp).toBe(beforeHp);
  });

  it('checks the 99/100 high-byte boundary and keeps a no-effect mon unchanged', () => {
    const pokemon = mon(); pokemon.statExp[0] = 0x63ab;
    expect(applyFieldVitamin('HP_UP', pokemon)).toEqual({ used: true, statName: 'HEALTH' });
    expect(pokemon.statExp[0]).toBe(0x6dab);
    pokemon.statExp[0] = 0x64ab;
    const before = structuredClone(pokemon);
    expect(applyFieldVitamin('HP_UP', pokemon)).toEqual({ used: false, statName: null });
    expect(pokemon).toEqual(before);
  });

  it('checks starter OT and ID before both success and no effect', () => {
    const starter = mon(); starter.otId = getPlayerId(); starter.otName = getPlayerName();
    const before = getPikachuHappiness();
    applyFieldVitamin('HP_UP', starter);
    expect(getPikachuHappiness()).toBe(before + 5);
    starter.statExp[0] = 0x6400;
    applyFieldVitamin('HP_UP', starter);
    expect(getPikachuHappiness()).toBe(before + 10);
    const other = mon(); other.otId = getPlayerId() + 1; other.otName = getPlayerName();
    applyFieldVitamin('HP_UP', other);
    other.otId = getPlayerId(); other.otName = 'OTHER';
    applyFieldVitamin('HP_UP', other);
    expect(getPikachuHappiness()).toBe(before + 10);
  });
});

describe('bag paths', () => {
  const unusable = ['THUNDERBADGE', 'RAINBOWBADGE', 'SOULBADGE', 'MARSHBADGE', 'VOLCANOBADGE',
    'EARTHBADGE', 'OLD_AMBER', 'DOME_FOSSIL', 'HELIX_FOSSIL', 'SECRET_KEY', 'ITEM_2C',
    'BIKE_VOUCHER', 'NUGGET', 'ITEM_32', 'COIN', 'S_S_TICKET', 'GOLD_TEETH', 'SILPH_SCOPE',
    'LIFT_KEY', 'EXP_ALL', 'POKE_DOLL', 'X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT',
    'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL'];
  it('maps known UnusableItem rows, the five vitamins, and Rare Candy', () => {
    for (const item of unusable) expect(ITEM_USE_ROUTINE[item]).toBe('UnusableItem');
    for (const item of VITAMINS) { expect(ITEM_USE_ROUTINE[item]).toBe('ItemUseVitamin'); expect(PARTY_MENU_ITEMS.has(item)).toBe(true); }
    expect(PARTY_MENU_ITEMS.has('RARE_CANDY')).toBe(true);
    expect(ITEM_USE_ROUTINE.RARE_CANDY).toBe('ItemUseVitamin');
  });

  it.each(['HELIX_FOSSIL', 'DOME_FOSSIL', 'OLD_AMBER', 'POKE_DOLL', 'X_ACCURACY', 'GUARD_SPEC', 'DIRE_HIT',
    'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL'])('%s prints ItemUseNotTime and keeps the item', item => {
    const menu = rig([{ id: item, count: 1 }]);
    const print = vi.spyOn(menu.textBox, 'printStandalone');
    chooseUse(menu);
    expect(print).toHaveBeenCalledWith({ program: 'ItemUseNotTimeText' }, expect.anything());
    until(menu, () => text(menu).includes("This isn't"));
    expect(menu.bag.items).toEqual([{ id: item, count: 1 }]);
  });

  it.each(VITAMINS)('%s prints the right stat after SFX, freezes the row, and consumes one', item => {
    const menu = rig([{ id: item, count: 2 }]); const oldMax = menu.party[0].maxHp;
    chooseMon(menu);
    expect(playSFX).toHaveBeenCalledWith('heal_ailment');
    until(menu, () => text(menu).includes('rose.'));
    expect(text(menu)).toContain(names[VITAMINS.indexOf(item)]);
    expect(menu.bag.items[0].count).toBe(2);
    expect(menu.session.medicineShowsParty).toBe(true);
    expect((menu.session as unknown as { medicine: { partyMenu: { hpOverride: Array<{ maxHp: number }> } } }).medicine.partyMenu.hpOverride[0].maxHp).toBe(oldMax);
    until(menu, () => menu.textBox.isWaitingForInput);
    menu.press('a'); menu.frame(); menu.frame(); menu.release();
    until(menu, () => menu.bag.items[0].count === 1);
    expect(menu.bag.items[0].count).toBe(1);
  });

  it('no effect keeps the item and uses VitaminNoEffectText without sound', () => {
    const pokemon = mon(); pokemon.statExp[0] = 0x6400;
    const menu = rig([{ id: 'HP_UP', count: 1 }], [pokemon]);
    // Both no-effect labels decode to the same string, so pin the program by name (review note 151 §50, mutation g).
    const print = vi.spyOn(menu.textBox, 'printStandalone');
    chooseMon(menu);
    expect(playSFX).not.toHaveBeenCalledWith('heal_ailment');
    until(menu, () => text(menu).includes("It won't have any"));
    expect(print).toHaveBeenCalledWith({ program: 'VitaminNoEffectText' }, expect.anything());
    expect(print).not.toHaveBeenCalledWith({ program: 'ItemUseNoEffectText' }, expect.anything());
    until(menu, () => menu.textBox.isWaitingForInput);
    menu.press('a'); until(menu, () => menu.session.paletteWhite); menu.release();
    // After the prompt has been read and the caller's tail has begun (§50, mutation e).
    menu.frames(60);
    expect(menu.session.medicineShowsParty).toBe(false);
    expect(menu.bag.items).toEqual([{ id: 'HP_UP', count: 1 }]);
  });

  it('B at the vitamin party chooser keeps the item and takes medicine’s .done return', () => {
    const menu = rig([{ id: 'HP_UP', count: 1 }]); chooseUse(menu);
    menu.frames(24); menu.press('b'); menu.frame(); menu.release();
    expect(menu.bag.items).toEqual([{ id: 'HP_UP', count: 1 }]);
    expect(menu.session.paletteWhite).toBe(true);
    expect(isVBlankHeld()).toBe(true);
    for (let age = 1; age <= 43; age++) {
      menu.frame();
      expect(textBgTransfer.enabled, `cancel P+${age}`).toBe(age < 8 || (age >= 34 && age < 43));
      expect(menu.session.medicineShowsParty, `cancel list P+${age}`).toBe(age < 43);
    }
  });

  it.each([false, true])('vitamin return ages after %s effect skip .done and restore the list', noEffect => {
    const pokemon = mon(); if (noEffect) pokemon.statExp[0] = 0x6400;
    const menu = rig([{ id: 'HP_UP', count: 2 }], [pokemon]); chooseMon(menu);
    until(menu, () => menu.textBox.isWaitingForInput);
    menu.press('a'); until(menu, () => menu.session.paletteWhite); menu.release(); // P: prompt reads A, enters caller tail
    expect(menu.session.paletteWhite).toBe(true);
    expect(menu.bag.items[0].count).toBe(noEffect ? 2 : 1);
    expect(isVBlankHeld()).toBe(false); // no .done palette command
    const reads = menu.read.mock.calls.length;
    for (let age = 1; age <= 53; age++) {
      const ticks = menu.tick.mock.calls.length;
      menu.frame();
      expect(menu.tick.mock.calls.length - ticks, `P+${age} VBlank`).toBe(age === 30 || age === 31 ? 0 : 1);
      expect(textBgTransfer.enabled, `P+${age} transfer`).toBe(age < 3 || (age >= 29 && age < 38) || age >= 47);
      expect(menu.session.medicineShowsParty, `P+${age} list`).toBe(age < 38);
      expect(menu.session.paletteWhite, `P+${age} white`).toBe(age < 50);
    }
    expect(menu.read.mock.calls.length).toBe(reads + 1); // first list read at P+53
  });
});

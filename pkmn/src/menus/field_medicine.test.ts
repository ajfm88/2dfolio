import { bindSfxChannel5, lowHealthAlarm, setLowHealthAlarm } from '../audio/low_health_alarm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BagSession } from './bag';
import { applyFieldMedicine } from './field_medicine';
import { PartyMenu } from './party_menu';
import { TextBox, initTextSystem, setTextSpeed } from '../text/textbox';
import { textBgTransfer } from '../text/bg_transfer';
import { loadTextPrograms } from '../text/program_data';
import { Bag, PARTY_MENU_ITEMS, type ItemStack } from '../items';
import { createPokemon, loadBattleData } from '../battle/data';
import { loadBattleMoveData } from '../battle/battle_move_data';
import { worldPartyRecord } from '../battle/battle_bridge';
import type { BattlePokemon } from '../battle';
import type { StatusCondition } from '../battle/types';
import {
  getListScrollOffset, getSavedListScrollOffset, setBagSavedMenuItem, setCurrentMenuItem,
  setListScrollOffset, setPartyAndBillsSavedMenuItem, setSavedListScrollOffset,
} from '../list_state';
import { isHeld, isPassPressed, isPressed, syncJoypadRead } from '../input';
import { playSFX } from '../audio';
import { getPikachuHappiness, resetPikachuHappiness } from '../pikachu/pikachu_happiness';
import { getPikachuSpawnState, setPikachuSpawnState } from '../pikachu/pikachu_spawn';
import type { GameButton } from '../core';

vi.mock('../input', () => ({
  isHeld: vi.fn(() => false), isPassPressed: vi.fn(() => false), isPressed: vi.fn(() => false),
  syncJoypadRead: vi.fn(), readJoypad: vi.fn(),
}));
const sound = { done: true };
vi.mock('../audio', () => ({ playSFX: vi.fn(), isSoundFinished: () => sound.done }));
vi.mock('../renderer', () => ({
  fillRect: vi.fn(), drawTile: vi.fn(), loadFont: vi.fn(async () => ({})), loadTileset: vi.fn(async () => ({})),
  getCtx: vi.fn(), getScale: () => 1,
}));
vi.mock('../renderer/ui_tiles', () => ({ uiTiles: { cover: vi.fn() } }));
vi.mock('./party_icons', () => ({ drawPartyIcon: vi.fn(), loadPartyIcons: vi.fn() }));
vi.mock('../overworld/ui_entry', () => ({ setOpeningSpriteUpdates: vi.fn() }));

function mon(id: string | number, hp: number, max: number, status: StatusCondition = null): BattlePokemon {
  const pokemon = createPokemon(id, 5)!;
  pokemon.currentHp = hp;
  pokemon.maxHp = max;
  pokemon.status = status;
  return pokemon;
}

function rig(items: ItemStack[], party: BattlePokemon[]) {
  setListScrollOffset(0);
  setBagSavedMenuItem(0);
  setCurrentMenuItem(0);
  setSavedListScrollOffset(0);
  setPartyAndBillsSavedMenuItem(0);
  const bag = new Bag();
  bag.items = items.map(entry => ({ ...entry }));
  const textBox = new TextBox();
  const session = new BagSession(textBox, textBgTransfer);
  let pressed: GameButton[] = [];
  let held: GameButton[] = [];
  const read = vi.fn(() => {
    const seen = pressed;
    const down = held;
    pressed = [];
    vi.mocked(isPassPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isPressed).mockImplementation(key => seen.includes(key));
    vi.mocked(isHeld).mockImplementation(key => down.includes(key));
  });
  const pressSound = vi.fn();
  const tick = vi.spyOn(textBgTransfer, 'tick');
  return {
    bag, party, textBox, session, read, pressSound, tick,
    press: (...keys: GameButton[]) => { pressed = keys; held = keys; },
    release: () => { pressed = []; held = []; },
    frame: () => session.frame(read, pressSound),
    frames: (n: number) => { for (let i = 0; i < n; i++) session.frame(read, pressSound); },
  };
}

function chooseUse(menu: ReturnType<typeof rig>): void {
  menu.session.open(menu.bag, menu.party);
  menu.frames(15);
  menu.press('a');
  menu.frame();
  menu.frames(2);
  menu.press('a');
  menu.frame();
}

beforeAll(async () => {
  await initTextSystem();
  await loadTextPrograms();
  await loadBattleData();
  await loadBattleMoveData();
});

describe('field PP item flow', () => {
  function ppMenu(id: string, pp: number) {
    const pokemon = mon('RATTATA', 20, 20);
    pokemon.moves = [{ id: 'TACKLE', pp, maxPp: 35 }];
    const menu = rig([{ id, count: 2 }], [pokemon]);
    chooseUse(menu);
    menu.release(); menu.frames(24);
    return menu;
  }
  function chooseMon(menu: ReturnType<typeof rig>) {
    menu.press('a'); menu.frame();
    menu.release(); menu.frames(110);
  }
  it('draws the type-2 move box, restores PP, plays heal sound and returns to the bag', () => {
    const menu = ppMenu('ETHER', 20);
    const printed = vi.spyOn(menu.textBox, 'printStandalone');
    chooseMon(menu);
    const moveTiles = (menu.session as unknown as { medicine: { moveTiles: { at(x: number, y: number): string | null } } }).medicine.moveTiles;
    expect(moveTiles.at(4, 7)).not.toBeNull();
    expect([6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(x => moveTiles.at(x, 8)).join('')).toContain('TACKLE');
    expect(menu.session.medicineOpen).toBe(true);
    menu.press('a'); menu.frame(); // select TACKLE
    expect(menu.party[0].moves[0].pp).toBe(30);
    expect(worldPartyRecord(menu.party[0]).pp[0] & 63).toBe(30);
    expect(menu.bag.items[0].count).toBe(1);
    expect(playSFX).toHaveBeenCalledWith('heal_ailment');
    expect(printed.mock.calls.map(call => 'program' in call[0] ? call[0].program : '')).toEqual([
      'RestorePPWhichTechniqueText', 'PPRestoredText',
    ]);
    menu.release(); menu.frames(110);
    menu.press('a'); menu.frame();
    menu.release(); menu.frames(60);
    expect(menu.session.medicineOpen).toBe(false);
    expect(menu.session.paletteWhite).toBe(false);
  });
  it('B on moves redraws the full party chooser; B there keeps the item', () => {
    const menu = ppMenu('ETHER', 20);
    chooseMon(menu);
    menu.press('b'); menu.frame();
    expect(menu.session.medicineOpen).toBe(true);
    expect(menu.bag.items[0].count).toBe(2);
    menu.release(); menu.frames(24);
    menu.press('b'); menu.frame();
    menu.release(); menu.frames(60);
    expect(menu.session.medicineOpen).toBe(false);
    expect(menu.bag.items[0].count).toBe(2);
    expect(menu.party[0].moves[0].pp).toBe(20);
  });
  // Claude after Grok §63 blocker 1: prove .chooseMon really reopens. A bag return would never show the move box again.
  it('B on moves reaches the party chooser again, and A there reopens the move box', () => {
    const menu = ppMenu('ETHER', 20);
    chooseMon(menu);
    const medicine = () => (menu.session as unknown as { medicine: { phase: string; moveTiles: { at(x: number, y: number): string | null } } | null }).medicine;
    menu.press('b'); menu.frame();
    expect(medicine()?.phase).toBe('opening');
    menu.release(); menu.frames(24);
    expect(medicine()?.phase).toBe('choose');
    expect(menu.session.medicineShowsParty).toBe(true);
    chooseMon(menu);
    expect(medicine()?.phase).toBe('pp-move');
    expect(medicine()?.moveTiles.at(4, 7)).not.toBeNull();
    menu.press('a'); menu.frame();
    expect(menu.party[0].moves[0].pp).toBe(30);
    expect(menu.bag.items[0].count).toBe(1);
  });
  // Claude after Grok §63 blocker 2: the Potions' .useItem_partyMenu tail, frame by frame (field_medicine's P ages).
  it.each([20, 35])('the PP tail from %s PP matches the Potions\' restore ages', pp => {
    const menu = ppMenu('ETHER', pp);
    chooseMon(menu);
    menu.press('a'); menu.frame(); menu.release();
    for (let i = 0; i < 400 && !menu.textBox.isWaitingForInput; i++) menu.frame();
    expect(menu.textBox.isWaitingForInput).toBe(true);
    menu.press('a'); // P: the prompt reads A and the caller tail begins
    for (let i = 0; i < 10 && !menu.session.paletteWhite; i++) menu.frame();
    menu.release();
    expect(menu.session.paletteWhite).toBe(true);
    expect(menu.bag.items[0].count).toBe(pp === 20 ? 1 : 2);
    const reads = menu.read.mock.calls.length;
    for (let frame = 1; frame <= 58; frame++) {
      const ticks = menu.tick.mock.calls.length;
      menu.frame();
      expect(menu.tick.mock.calls.length - ticks, `P+${frame} VBlank`).toBe([1, 2, 35, 36].includes(frame) ? 0 : 1);
      expect(textBgTransfer.enabled, `P+${frame} transfer`).toBe(frame < 8 || (frame >= 34 && frame < 43) || frame >= 52);
      expect(menu.session.medicineShowsParty, `P+${frame} list`).toBe(frame < 43);
      expect(menu.session.paletteWhite, `P+${frame} white`).toBe(frame < 55);
      expect(menu.read).toHaveBeenCalledTimes(reads + (frame === 58 ? 1 : 0));
    }
    expect(menu.session.medicineOpen).toBe(false);
  });
  it('a full move reports no effect and preserves the Ether', () => {
    const menu = ppMenu('ETHER', 35);
    const printed = vi.spyOn(menu.textBox, 'printStandalone');
    chooseMon(menu);
    menu.press('a'); menu.frame();
    expect(menu.bag.items[0].count).toBe(2);
    expect(menu.party[0].moves[0].pp).toBe(35);
    expect(menu.textBox.active).toBe(true);
    expect(playSFX).not.toHaveBeenCalledWith('heal_ailment');
    expect(printed.mock.calls.map(call => 'program' in call[0] ? call[0].program : '')).toEqual([
      'RestorePPWhichTechniqueText', 'ItemUseNoEffectText',
    ]);
  });
  it('Max Elixer consumes one item while filling all moves without the move chooser', () => {
    const menu = ppMenu('MAX_ELIXER', 20);
    const printed = vi.spyOn(menu.textBox, 'printStandalone');
    menu.press('a'); menu.frame();
    expect(menu.party[0].moves[0].pp).toBe(35);
    expect(menu.bag.items[0].count).toBe(1);
    expect(printed.mock.calls.map(call => 'program' in call[0] ? call[0].program : '')).toEqual(['PPRestoredText']);
  });
});

beforeEach(() => {
  setTextSpeed('fast');
  textBgTransfer.enabled = true;
  textBgTransfer.resetPortion();
  sound.done = true;
  resetPikachuHappiness();
  setPikachuSpawnState(0);
  vi.clearAllMocks();
  vi.mocked(isPassPressed).mockReturnValue(false);
  vi.mocked(isPressed).mockReturnValue(false);
  vi.mocked(isHeld).mockReturnValue(false);
});

describe('applyFieldMedicine', () => {
  it('zeroes the alarm and channel 5 only when HP is healed (.notFullHP)', () => {
    const cleared = vi.fn(); bindSfxChannel5(cleared);
    const run = (item: string, hp: number, status: 'PSN' | null = null) => {
      cleared.mockClear(); setLowHealthAlarm(0x85);
      const target = mon('RATTATA', hp, 80, status);
      applyFieldMedicine(item, target);
      return [cleared.mock.calls.length, lowHealthAlarm()];
    };
    expect([run('POTION', 10), run('REVIVE', 0), run('POTION', 80), run('POTION', 0), run('ANTIDOTE', 10, 'PSN')])
      .toEqual([[1, 0], [1, 0], [0, 0x85], [0, 0x85], [0, 0x85]]);
    bindSfxChannel5(() => {}); setLowHealthAlarm(0);
  });

  it('heals HP items and refuses the ones that cannot', () => {
    const potion = mon('RATTATA', 13, 39);
    expect(applyFieldMedicine('POTION', potion)).toMatchObject({ effect: 'hp', newHp: 33, program: 'PotionText', sound: 'heal_hp' });
    const superPotion = mon('RATTATA', 10, 80);
    expect(applyFieldMedicine('SUPER_POTION', superPotion).newHp).toBe(60);
    const hyper = mon('RATTATA', 10, 300);
    expect(applyFieldMedicine('HYPER_POTION', hyper).newHp).toBe(210);
    const max = mon('RATTATA', 10, 80);
    expect(applyFieldMedicine('MAX_POTION', max).newHp).toBe(80);
    const clamped = mon('RATTATA', 90, 100);
    expect(applyFieldMedicine('POTION', clamped).newHp).toBe(100);

    const full = mon('RATTATA', 20, 20);
    expect(applyFieldMedicine('POTION', full).effect).toBe('none');
    const fainted = mon('RATTATA', 0, 20);
    expect(applyFieldMedicine('POTION', fainted).effect).toBe('none');
    const live = mon('RATTATA', 4, 20);
    expect(applyFieldMedicine('REVIVE', live).effect).toBe('none');
  });

  it.each([['FRESH_WATER', 50], ['SODA_POP', 60], ['LEMONADE', 80]] as const)
  ('%s restores %i HP without curing status', (item, amount) => {
    const target = mon('RATTATA', 40, 150, 'PAR');
    expect(applyFieldMedicine(item, target)).toMatchObject({ effect: 'hp', newHp: 40 + amount, program: 'PotionText', sound: 'heal_hp' });
    expect(target.status).toBe('PAR');
  });

  it('revives with floor(max/2) or full, and respawns only the starter', () => {
    const half = mon('RATTATA', 0, 39);
    expect(applyFieldMedicine('REVIVE', half)).toMatchObject({ effect: 'hp', newHp: 19, program: 'ReviveText', respawn: false });
    expect(getPikachuSpawnState()).toBe(0);
    const odd = mon('RATTATA', 0, 5);
    expect(applyFieldMedicine('REVIVE', odd).newHp).toBe(2);
    const maxed = mon('RATTATA', 0, 40);
    expect(applyFieldMedicine('MAX_REVIVE', maxed).newHp).toBe(40);
    const pikachu = mon(25, 0, 20);
    expect(applyFieldMedicine('REVIVE', pikachu)).toMatchObject({ newHp: 10, respawn: true });
    expect(getPikachuSpawnState()).toBe(3);
  });

  it('cures a matching status, including Full Restore at full HP, and ignores HP', () => {
    const poisoned = mon('RATTATA', 0, 20, 'PSN');
    expect(applyFieldMedicine('ANTIDOTE', poisoned)).toMatchObject({ effect: 'status', program: 'AntidoteText', sound: 'heal_ailment' });
    expect(poisoned.status).toBeNull();
    expect(poisoned.currentHp).toBe(0);
    const burned = mon('RATTATA', 10, 20, 'BRN');
    expect(applyFieldMedicine('ANTIDOTE', burned).effect).toBe('none');
    expect(burned.status).toBe('BRN');
    const asleep = mon('RATTATA', 10, 20, 'SLP');
    expect(applyFieldMedicine('AWAKENING', asleep).effect).toBe('status');
    const healthy = mon('RATTATA', 0, 20, null);
    expect(applyFieldMedicine('FULL_HEAL', healthy).effect).toBe('none');

    const fullStatus = mon('RATTATA', 20, 20, 'PSN');
    expect(applyFieldMedicine('FULL_RESTORE', fullStatus)).toMatchObject({
      effect: 'status', program: 'FullHealText', sound: 'heal_ailment', newHp: 20,
    });
    expect(fullStatus.status).toBeNull();
    const fullClean = mon('RATTATA', 20, 20, null);
    expect(applyFieldMedicine('FULL_RESTORE', fullClean).effect).toBe('none');
    const hurt = mon('RATTATA', 10, 50, 'PSN');
    expect(applyFieldMedicine('FULL_RESTORE', hurt)).toMatchObject({ effect: 'hp', newHp: 50, program: 'PotionText', sound: 'heal_hp' });
    expect(hurt.status).toBeNull();
  });

  it('raises happiness only for the starter, and only for an item at or below Calcium, before the effect check', () => {
    expect(getPikachuHappiness()).toBe(90);
    applyFieldMedicine('POTION', mon('RATTATA', 20, 20));
    expect(getPikachuHappiness()).toBe(90);
    applyFieldMedicine('POTION', mon(25, 20, 20));
    expect(getPikachuHappiness()).toBe(95);
    applyFieldMedicine('ANTIDOTE', mon(25, 10, 20, 'BRN'));
    expect(getPikachuHappiness()).toBe(100);
    const before = getPikachuHappiness();
    applyFieldMedicine('FULL_HEAL', mon(25, 10, 20, 'PSN'));
    applyFieldMedicine('REVIVE', mon(25, 0, 20));
    expect(getPikachuHappiness()).toBe(before);
  });
});

describe('FieldMedicine frames', () => {
  function openToRead(menu: ReturnType<typeof rig>): void {
    chooseUse(menu);
    expect(menu.session.paletteWhite).toBe(true);
    const reads = menu.read.mock.calls.length;
    menu.frames(20);
    expect(menu.session.paletteWhite).toBe(true);
    expect(menu.read).toHaveBeenCalledTimes(reads);
    menu.frame();
    expect(menu.session.paletteWhite).toBe(false);
    menu.frames(2);
    expect(menu.read).toHaveBeenCalledTimes(reads);
  }

  it('whites out through R+21 and reads at R+24, held ticks and no second joypad', () => {
    const menu = rig([{ id: 'POTION', count: 2 }], [mon('RATTATA', 13, 39)]);
    menu.session.open(menu.bag, menu.party);
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('a');
    const ticks = menu.tick.mock.calls.length;
    const reads = menu.read.mock.calls.length;
    menu.frame();
    expect(menu.session.paletteWhite).toBe(true);
    for (let frame = 1; frame <= 24; frame++) {
      const beforeTicks = menu.tick.mock.calls.length;
      const beforeReads = menu.read.mock.calls.length;
      const syncs = vi.mocked(syncJoypadRead).mock.calls.length;
      menu.release();
      menu.frame();
      expect(menu.tick.mock.calls.length - beforeTicks, `tick ${frame}`).toBe(frame === 11 || frame === 12 ? 0 : 1);
      const owners = (menu.read.mock.calls.length - beforeReads) + (vi.mocked(syncJoypadRead).mock.calls.length - syncs);
      expect(owners, `owners ${frame}`).toBeLessThanOrEqual(1);
      if (frame < 24) expect(menu.read).toHaveBeenCalledTimes(beforeReads);
      else expect(menu.read.mock.calls.length).toBe(beforeReads + 1);
      if (frame < 21) expect(menu.session.paletteWhite).toBe(true);
      if (frame === 21) expect(menu.session.paletteWhite).toBe(false);
    }
    expect(menu.tick.mock.calls.length).toBeGreaterThan(ticks);
    expect(menu.read.mock.calls.length).toBeGreaterThan(reads);
  });

  it('B cancels and the bag is visible at P+55, first read P+58', () => {
    const menu = rig([{ id: 'POTION', count: 2 }], [mon('RATTATA', 13, 39)]);
    openToRead(menu);
    const hp = menu.party[0].currentHp;
    menu.press('b');
    menu.frame();
    expect(menu.session.paletteWhite).toBe(true);
    expect(menu.party[0].currentHp).toBe(hp);
    expect(menu.bag.items[0].count).toBe(2);
    menu.frames(54);
    expect(menu.session.paletteWhite).toBe(true);
    menu.frame();
    expect(menu.session.paletteWhite).toBe(false);
    const reads = menu.read.mock.calls.length;
    menu.frames(2);
    expect(menu.read).toHaveBeenCalledTimes(reads);
    menu.frame();
    expect(menu.read.mock.calls.length).toBe(reads + 1);
  });

  it('plays press_ab, waits, then the heal sound, and removes the selected stack', () => {
    const menu = rig(
      [{ id: 'POTION', count: 99 }, { id: 'POTION', count: 1 }],
      [mon('RATTATA', 1, 300)],
    );
    setBagSavedMenuItem(1);
    setSavedListScrollOffset(4);
    openToRead(menu);
    sound.done = false;
    menu.press('a');
    menu.frame();
    expect(playSFX).toHaveBeenCalledWith('press_ab');
    expect(playSFX).not.toHaveBeenCalledWith('heal_hp');
    expect(menu.party[0].currentHp).toBe(21);
    expect(menu.bag.items).toEqual([{ id: 'POTION', count: 99 }]);
    const reads = menu.read.mock.calls.length;
    menu.release();
    menu.frames(2);
    expect(playSFX).not.toHaveBeenCalledWith('heal_hp');
    expect(menu.read).toHaveBeenCalledTimes(reads);
    sound.done = true;
    menu.frame();
    expect(playSFX).toHaveBeenCalledWith('heal_hp');
    expect(getSavedListScrollOffset()).toBe(0);
  });

  it.each([['FRESH_WATER', 50], ['SODA_POP', 60], ['LEMONADE', 80]] as const)
  ('uses %s from the bag to restore %i HP', (item, amount) => {
    const target = mon('RATTATA', 40, 150, 'PAR');
    const menu = rig([{ id: item, count: 1 }], [target]);
    expect(PARTY_MENU_ITEMS.has(item)).toBe(true);
    openToRead(menu);
    menu.press('a'); menu.frame();
    expect([target.currentHp, target.status, menu.bag.items]).toEqual([40 + amount, 'PAR', []]);
  });

  it('an emptied stack resets the list, and a no-effect potion does not', () => {
    const emptied = rig([{ id: 'POTION', count: 1 }], [mon('RATTATA', 1, 30)]);
    openToRead(emptied);
    setListScrollOffset(2);
    emptied.press('a');
    emptied.frame();
    expect(emptied.bag.items).toEqual([]);
    expect(getListScrollOffset()).toBe(0);

    resetPikachuHappiness();
    const full = rig([{ id: 'POTION', count: 2 }], [mon(25, 20, 20)]);
    openToRead(full);
    const before = getPikachuHappiness();
    full.press('a');
    full.frame();
    expect(full.party[0].currentHp).toBe(20);
    expect(full.bag.items[0].count).toBe(2);
    expect(getPikachuHappiness()).toBe(before + 5);
    expect(full.textBox.active).toBe(true);
  });
});

describe('the result screen (review note 46 F-2, F-3, N-1, N-2)', () => {
  function screenText(menu: ReturnType<typeof rig>): string {
    return menu.textBox.active ? menu.textBox.saveScreen().buffer.join('') : '';
  }
  function useOn(menu: ReturnType<typeof rig>): void {
    menu.session.open(menu.bag, menu.party);
    menu.frames(15);
    menu.press('a');
    menu.frame();
    menu.frames(2);
    menu.press('a');
    menu.frame();
    menu.release();
    menu.frames(24);
    menu.press('a');
    menu.frame();
    menu.release();
  }

  it.each(['PIKACHU', 'Sparky', 'NIDORAN♀'])('prints %s as stored in the medicine result without changing its saved nickname', nickname => {
    const pokemon = mon(25, 13, 39);
    pokemon.nickname = nickname;
    const menu = rig([{ id: 'POTION', count: 1 }], [pokemon]);
    useOn(menu);
    for (let frame = 0; frame < 400 && !screenText(menu).includes('recovered'); frame++) menu.frame();
    expect(screenText(menu)).toContain(nickname);
    expect(screenText(menu)).toContain('recovered by 20!');
    if (nickname !== nickname.toUpperCase()) expect(screenText(menu)).not.toContain(nickname.toUpperCase());
    expect(pokemon.nickname).toBe(nickname);
  });

  it('prints the result, all at once, and keeps it until a press returns to the bag', () => {
    const menu = rig([{ id: 'POTION', count: 2 }], [mon('RATTATA', 13, 39)]);
    useOn(menu);
    expect(menu.party[0].currentHp).toBe(33);
    let shown = -1;
    for (let frame = 0; frame < 400 && shown < 0; frame++) {
      menu.frame();
      const text = screenText(menu);
      // No delay: the first frame with any glyph already holds the whole message.
      if (/[A-Za-z]/.test(text)) {
        shown = frame;
        expect(text).toContain('recovered by 20!');
      }
    }
    expect(shown).toBeGreaterThan(73);
    // 3 frames of thirds, 50 frames, then the silent wait: nothing returns without a press.
    menu.frames(120);
    expect(screenText(menu)).toContain('recovered by 20!');
    expect(menu.session.paletteWhite).toBe(false);
    menu.press('a');
    menu.frame();
    menu.release();
    expect(menu.session.paletteWhite).toBe(true);
    expect(menu.textBox.active).toBe(false);
  });

  it('cures and says so: "cured of poison!"', () => {
    const menu = rig([{ id: 'ANTIDOTE', count: 1 }], [mon('RATTATA', 20, 39, 'PSN')]);
    useOn(menu);
    let text = '';
    for (let frame = 0; frame < 200 && !text.includes('cured'); frame++) {
      menu.frame();
      text = screenText(menu);
    }
    expect(text).toContain('cured of poison!');
    expect(menu.party[0].status).toBeNull();
  });

  it('result palette E+4..E+8 (two held) precedes PrintText; read E+64, then 42 restore frames and bag P+55/P+58', () => {
    const menu = rig([{ id: 'ANTIDOTE', count: 1 }], [mon('RATTATA', 20, 39, 'PSN')]);
    chooseUse(menu); menu.release(); menu.frames(24); menu.press('a'); menu.frame();
    menu.release(); menu.frame(); // status sound, then .showHealingItemMessage = E
    const print = vi.spyOn(menu.textBox, 'printStandalone');
    const reads = menu.read.mock.calls.length;
    // V5f (#73): SET_PAL_PARTY_MENU's two held frames, E+4 and E+5, have no VBlank.
    for (let frame = 1; frame <= 64; frame++) {
      const ticks = menu.tick.mock.calls.length; menu.frame();
      expect(menu.tick.mock.calls.length - ticks, `E+${frame} VBlank`).toBe(frame === 4 || frame === 5 ? 0 : 1);
      expect(menu.read).toHaveBeenCalledTimes(reads + (frame === 64 ? 1 : 0));
      expect(print).toHaveBeenCalledTimes(frame < 8 ? 0 : 1);
      expect(textBgTransfer.enabled, `E+${frame} transfer`).toBe(frame >= 11);
      if (frame >= 8 && frame < 11) expect(screenText(menu)).not.toMatch(/[A-Za-z]/);
      if (frame >= 11) expect(screenText(menu)).toContain('cured of poison!');
    }
    expect(print).toHaveBeenCalledWith({ program: 'AntidoteText' }, expect.objectContaining({ noDelay: true }));
    menu.press('b'); menu.frame(); menu.release(); // P: medicine's .done
    const returningReads = menu.read.mock.calls.length;
    // V5f (#73): the medicine's and the restore's default palette each hold two frames: P+1..2, P+35..36.
    for (let frame = 1; frame <= 58; frame++) {
      const ticks = menu.tick.mock.calls.length, enabled = textBgTransfer.enabled, third = textBgTransfer.nextPortion;
      const held = [1, 2, 35, 36].includes(frame);
      menu.frame();
      expect(menu.tick.mock.calls.length - ticks, `P+${frame} VBlank`).toBe(held ? 0 : 1);
      expect(textBgTransfer.nextPortion).toBe(enabled && !held ? (third + 1) % 3 : third);
      expect(menu.session.paletteWhite, `P+${frame} white`).toBe(frame < 55);
      expect(menu.session.medicineShowsParty, `P+${frame} list entry`).toBe(frame < 43);
      expect(menu.read).toHaveBeenCalledTimes(returningReads + (frame === 58 ? 1 : 0));
      expect(textBgTransfer.enabled, `P+${frame} transfer`).toBe(frame < 8 || (frame >= 34 && frame < 43) || frame >= 52);
    }
    expect(menu.party[0].status).toBeNull(); expect(menu.bag.items).toEqual([]);
  });

  it('the row keeps its pre-use color and status until the redraw; ▷ after the choice, no cursor after', () => {
    const spy = vi.spyOn(PartyMenu.prototype, 'setHpOverride');
    const menu = rig([{ id: 'FULL_RESTORE', count: 1 }], [mon('RATTATA', 1, 39, 'PSN')]);
    useOn(menu);
    expect(menu.party[0].status).toBeNull();
    const party = spy.mock.contexts[0] as PartyMenu;
    expect(spy.mock.calls[0][1]).toMatchObject({ shownHp: 1, pixels: 1, colorPixels: 1, status: 'PSN' });
    expect(party.cursorGlyph).toBe('▷');
    for (let frame = 0; frame < 400 && !screenText(menu).includes('recovered'); frame++) menu.frame();
    const calls = spy.mock.calls;
    const live = calls.map(call => call[1]).filter(o => o !== null);
    // 1 → 39 of 39 HP: the bar walks from red (1 px) through yellow and green lengths…
    expect(live.some(o => (o?.pixels ?? 0) >= 27)).toBe(true);
    // …but the palette and the status text stay as last drawn (SetPartyMenuHPBarColor runs
    // only in RedrawPartyMenu_).
    expect(live.every(o => o?.colorPixels === 1 && o?.status === 'PSN')).toBe(true);
    expect(calls[calls.length - 1][1]).toBeNull();
    expect(party.cursorVisible).toBe(false);
    spy.mockRestore();
  });
});

import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null } }));
import { host, loadMainBattleRig, mon, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { getPartyAndBillsSavedMenuItem, setBattleAndStartSavedMenuItem } from './list_state';
import { disablePikachuFollowing, enablePikachuFollowing } from './pikachu/pikachu_following';
import { loadPartyTiles } from './menus/party_tiles';
import { getCtx } from './renderer';
import * as audio from './audio';

// SOFTBOILED through START with the real audio engine and what the screen draws (note 381 §34).
const menu = (key: string) => Reflect.get(host.partyMenu, key);
const phase = () => (menu('softboiled') as { phase: string } | null)?.phase;
/** One party row's bar (row 2n + 1, columns 4-12). */
const bar = (slot: number) => { host.partyMenu.render(); return [...getCtx().getImageData(32, slot * 16 + 8, 72, 8).data].join(); };
/** The cursor column. */
const cursors = () => { host.partyMenu.render(); return [0, 1, 2].filter(slot => new Set(getCtx().getImageData(0, slot * 16 + 8, 8, 8).data).size > 2
  || [...getCtx().getImageData(0, slot * 16 + 8, 8, 8).data].some(v => v < 128)); };

beforeAll(async () => { await loadMainBattleRig(); await loadPartyTiles(); });
beforeEach(() => resetMainBattleRig());

async function openChooser(): Promise<void> {
  await world('PalletTown', 8, 12, [mon(113, 40), mon(19, 20), mon(25, 20)]);
  host.playerParty[0]!.moves = [{ id: 'SOFTBOILED', pp: 10, maxPp: 10 }];
  host.playerParty[1]!.currentHp = 5;
  audio.stopAllSounds(); // the map's music would hold channel 8 with its drums now and then
  setBattleAndStartSavedMenuItem(1);
  host.openStartMenu(); for (let i = 0; i < 23; i++) tick();
  tick(['a']); for (let i = 0; i < 24; i++) tick();
  tick(['a']); for (let i = 0; i < 6; i++) tick();
  tick(['a']); for (let i = 0; i < 40; i++) tick();
  expect([menu('state'), audio.isSoundFinished()]).toEqual(['choose_user', true]);
}
const pick = (row: number) => { for (let i = 0; i < row; i++) { tick(['down']); tick(); tick(); } tick(['a']); };

it('starts the first heal at once, over the A press, and draws one bar at a time', async () => {
  await openChooser();
  const sfx = vi.spyOn(audio, 'playSFX');
  const user = bar(0), target = bar(1);
  pick(1);
  expect(audio.isSoundFinished()).toBe(true); // .notFullHP zeroed channel 5, where the A press plays
  tick();
  expect([phase(), audio.isSfxPlaying('heal_hp')]).toEqual(['user-bar', true]);
  for (let i = 0; i < 300 && phase() === 'user-bar'; i++) { expect(bar(1)).toBe(target); tick(); }
  const paid = bar(0);
  expect(paid).not.toBe(user);
  for (let i = 0; i < 300 && phase() !== 'after-bars'; i++) { expect(bar(0)).toBe(paid); tick(); }
  expect(bar(1)).not.toBe(target);
  sfx.mockRestore();
});

it('keeps the drawn cursor until the redraw: on the target after B, gone after the message', async () => {
  await openChooser();
  tick(['down']); tick(); tick(); tick(['b']);
  for (let age = 0; age < 7; age++) { expect(cursors(), `age ${age}`).toEqual([1]); tick(); }
  expect(cursors()).toEqual([]);
  for (let i = 0; i < 11; i++) tick();
  expect([menu('state'), cursors(), getPartyAndBillsSavedMenuItem()]).toEqual(['list', [0], 0]);

  await openChooser();
  pick(1);
  for (let i = 0; i < 400 && phase() !== 'message'; i++) tick();
  for (let i = 0; i < 70; i++) tick(); // the message's 64 frames, then its button wait
  expect([phase(), cursors()]).toEqual(['message', []]);
  tick(['a']);
  expect(menu('state')).toBe('returning');
  for (let age = 0; age < 15; age++) { expect(cursors(), `age ${age}`).toEqual([]); tick(); }
  for (let i = 0; i < 3; i++) tick();
  expect([menu('state'), cursors()]).toEqual(['list', [0]]);
});

it('a sleeping starter refuses the chooser and nobody loses HP', async () => {
  await openChooser();
  host.playerParty[2]!.currentHp = 3;
  const hp = host.playerParty.map(m => m.currentHp);
  disablePikachuFollowing();
  try {
    pick(2);
    const box = menu('openingTextBox') as { isWaitingForInput: boolean; active: boolean };
    expect(box.active).toBe(true);
    for (let i = 0; i < 600 && menu('state') !== 'list'; i++) tick(i % 16 < 8 ? ['a'] : []);
    expect([menu('state'), menu('softboiled'), box.active, host.playerParty.map(m => m.currentHp)]).toEqual(['list', null, false, hp]);
  } finally { enablePikachuFollowing(); }
});

import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} } }));
import { loadBattleData, createPokemon } from './battle/data';
import { loadTrainerSpeciesData } from './battle/battle_trainer_data';
import { depositMon } from './pokemon_transfers';
import { clearDaycareState, getDaycareState, incrementDaycareMonExp, restoreDaycareState } from './daycare_state';

beforeAll(async () => { await loadBattleData(); await loadTrainerSpeciesData(); });
beforeEach(() => clearDaycareState());

it('increments exactly one daycare EXP per eligible invocation and ignores an unused daycare', () => {
  const mon = depositMon(createPokemon('RATTATA', 5)!);
  mon.exp = 0x010203;
  const daycare = getDaycareState();
  daycare.mon = mon;
  incrementDaycareMonExp(daycare);
  expect(mon.exp).toBe(0x010203);
  daycare.inUse = true;
  incrementDaycareMonExp(daycare);
  expect(mon.exp).toBe(0x010204);
});

it('carries low and middle EXP bytes and preserves the ASM high-byte $50 clamp behavior', () => {
  const mon = depositMon(createPokemon('RATTATA', 5)!);
  restoreDaycareState({ inUse: true, name: mon.nickname, ot: mon.otName ?? '', mon });
  mon.exp = 0x01ffff;
  incrementDaycareMonExp();
  expect(mon.exp).toBe(0x020000);
  mon.exp = 0x4fffff;
  incrementDaycareMonExp();
  expect(mon.exp).toBe(0x500000);
  mon.exp = 0x50ffff;
  incrementDaycareMonExp();
  expect(mon.exp).toBe(0x500000);
  mon.exp = 0x510001;
  incrementDaycareMonExp();
  expect(mon.exp).toBe(0x510002); // the ASM clamps only when the low bytes carry into the high byte
});

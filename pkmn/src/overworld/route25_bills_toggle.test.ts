import { beforeEach, describe, expect, it } from 'vitest';
import { getMapScript, getPikachuMapScriptFlags, hasFlag, restoreFlags, restoreMapScripts,
  restorePikachuMapScriptFlags, setFlag, setMapScript } from '../events';
import { route25ToggleBillsScript } from '../story/bills_house';
import { hideObject, isToggledOff, showObject, TOGGLE } from './toggleable_objects';

beforeEach(() => {
  restoreFlags([]);
  restoreMapScripts({});
  restorePikachuMapScriptFlags(0);
  showObject(TOGGLE.BILL_POKEMON);
  hideObject(TOGGLE.BILL_1);
  hideObject(TOGGLE.BILL_2);
  showObject(TOGGLE.NUGGET_BRIDGE_GUY);
});

describe('Route25ToggleBillsScript', () => {
  it('clears bits 2–4 and 7 and Bill’s script on every run, including without LOADED_2', () => {
    restorePikachuMapScriptFlags(0xff);
    setMapScript('BillsHouse', 8);
    setFlag('BILL_SAID_USE_CELL_SEPARATOR');
    route25ToggleBillsScript(false);
    expect(getPikachuMapScriptFlags()).toBe(0x63);
    expect(getMapScript('BillsHouse')).toBe(0);
    expect(hasFlag('BILL_SAID_USE_CELL_SEPARATOR')).toBe(true);
  });

  it('one load before Bill restores Pokémon Bill and clears the spoken flag', () => {
    hideObject(TOGGLE.BILL_POKEMON);
    setFlag('BILL_SAID_USE_CELL_SEPARATOR');
    route25ToggleBillsScript(true);
    expect(isToggledOff(TOGGLE.BILL_POKEMON)).toBe(false);
    expect(hasFlag('BILL_SAID_USE_CELL_SEPARATOR')).toBe(false);
  });

  it('one load after the ticket swaps Bill and hides the Nugget Bridge guy', () => {
    setFlag('MET_BILL_2');
    setFlag('GOT_SS_TICKET');
    showObject(TOGGLE.BILL_1);
    route25ToggleBillsScript(true);
    expect(hasFlag('LEFT_BILLS_HOUSE_AFTER_HELPING')).toBe(true);
    expect([isToggledOff(TOGGLE.NUGGET_BRIDGE_GUY), isToggledOff(TOGGLE.BILL_1), isToggledOff(TOGGLE.BILL_2)])
      .toEqual([true, true, false]);
  });

  it('does nothing when met without a ticket or already left', () => {
    setFlag('MET_BILL_2');
    route25ToggleBillsScript(true);
    expect(hasFlag('LEFT_BILLS_HOUSE_AFTER_HELPING')).toBe(false);
    expect(isToggledOff(TOGGLE.BILL_2)).toBe(true);
    setFlag('LEFT_BILLS_HOUSE_AFTER_HELPING');
    setFlag('BILL_SAID_USE_CELL_SEPARATOR');
    route25ToggleBillsScript(true);
    expect(hasFlag('BILL_SAID_USE_CELL_SEPARATOR')).toBe(true);
  });

});

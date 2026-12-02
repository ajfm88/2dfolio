// scripts/MtMoonB2F.asm: the fossil texts (7, 8), script 4's commands and script 5's commands, command level.
// B1 checkpoint-05c, notes/151-b1-plan.md §27.3. The behaviour through the rig is in overworld/mt_moon_fossils.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { clearFlag, setFlag } from '../events';
import { TOGGLE, initializeToggleableObjectFlags } from '../overworld/toggleable_objects';
import { getTextHandler } from './text_handlers';
import {
  DOME_FOSSIL_TEXT, HELIX_FOSSIL_TEXT, MOVE_SUPER_NERD_SCRIPT, MT_MOON_B2F, mtMoonB2FMoveSuperNerdCommands,
  mtMoonB2FTakesOtherFossilCommands,
} from './mt_moon_b2f';

vi.mock('../audio', () => ({ playMusic: vi.fn(), stopMusic: vi.fn() }));

beforeEach(() => {
  clearFlag('GOT_DOME_FOSSIL');
  clearFlag('GOT_HELIX_FOSSIL');
  initializeToggleableObjectFlags();
});

const types = (commands: ScriptCommand[]) => commands.map(c => c.type);
const printed = (commands: ScriptCommand[]) => commands.flatMap(c => c.type === 'printText' ? [c.program] : []);
const yesNo = (commands: ScriptCommand[]) => commands.find(c => c.type === 'yesNoChoice') as Extract<ScriptCommand, { type: 'yesNoChoice' }>;
const giveItem = (commands: ScriptCommand[]) => yesNo(commands).yes[0] as Extract<ScriptCommand, { type: 'giveItem' }>;

describe('texts 7 and 8: MtMoonB2FDomeFossilText / HelixFossilText (§27.3 item 1)', () => {
  it('registers text 7 and text 8 on MtMoonB2F', () => {
    expect(DOME_FOSSIL_TEXT).toBe(7);
    expect(HELIX_FOSSIL_TEXT).toBe(8);
    expect(getTextHandler(MT_MOON_B2F, 7)).toBeDefined();
    expect(getTextHandler(MT_MOON_B2F, 8)).toBeDefined();
  });

  it.each([
    ['Dome', 7, 'MtMoonB2FDomeFossilText.YouWantText', 'DOME_FOSSIL', TOGGLE.MT_MOON_B2F_FOSSIL_1, 'GOT_DOME_FOSSIL'],
    ['Helix', 8, 'MtMoonB2FHelixFossilText.YouWantText', 'HELIX_FOSSIL', TOGGLE.MT_MOON_B2F_FOSSIL_2, 'GOT_HELIX_FOSSIL'],
  ] as const)('%s: the question, then YES/NO; YES gives the item, NO only closes', (_name, text, question, item, toggle, event) => {
    const commands = getTextHandler(MT_MOON_B2F, text)!({} as never);
    expect(types(commands)).toEqual(['displayOpen', 'printText', 'yesNoChoice']); // each branch closes itself
    expect(commands[0]).toMatchObject({ type: 'displayOpen', spriteIndex: text });
    expect(printed(commands)).toEqual([question]);
    // NO: TextScriptEnd with no button wait (wDoNotWait is set before the question).
    expect(yesNo(commands).no).toEqual([{ type: 'displayClose', outerWait: false }]);
    const yes = giveItem(commands);
    expect([yes.type, yes.itemId, yes.count]).toEqual(['giveItem', item, 1]);
    // The failure path: no room, no event, no hide, no script change, only the close.
    expect(yes.failCommands!.map(c => c.type === 'printText' ? c.program : c.type)).toEqual([
      'MtMoonB2FYouHaveNoRoomText.Text', 'displayClose']);
    expect(yes.failCommands![1]).toEqual({ type: 'displayClose', outerWait: false });
    // The success path: ReceivedFossil (stringBuffer = the item's name), HideObject with its UpdateSprites, SetEvent,
    // script 4, then the close. HideObject runs after the text, as the source orders it.
    const taken = yes.successCommands!;
    expect(taken.map(c => c.type)).toEqual(['printText', 'hideObject', 'updateSprites', 'setFlag', 'setMapScript', 'displayClose']);
    expect(taken[0]).toMatchObject({ type: 'printText', program: 'MtMoonB2FReceivedFossilText.Text' });
    expect((taken[0] as { bindings?: { stringBuffer?: string } }).bindings?.stringBuffer).toBeTruthy();
    expect(taken[1]).toEqual({ type: 'hideObject', toggle });
    expect(taken[3]).toEqual({ type: 'setFlag', flag: event });
    expect(taken[4]).toEqual({ type: 'setMapScript', map: MT_MOON_B2F, state: MOVE_SUPER_NERD_SCRIPT });
    expect(taken[5]).toEqual({ type: 'displayClose', outerWait: false });
  });

  it('the received text names the fossil that was given (GiveItem leaves it in wStringBuffer)', () => {
    const dome = giveItem(getTextHandler(MT_MOON_B2F, 7)!({} as never)).successCommands![0] as { bindings: { stringBuffer: string } };
    const helix = giveItem(getTextHandler(MT_MOON_B2F, 8)!({} as never)).successCommands![0] as { bindings: { stringBuffer: string } };
    expect(dome.bindings.stringBuffer).toBe('DOME FOSSIL');
    expect(helix.bindings.stringBuffer).toBe('HELIX FOSSIL');
  });
});

describe('script 4 commands (MtMoonB2FMoveSuperNerdScript, after the tile match)', () => {
  it('the Dome path is RIGHT, UP, and the Helix path is UP alone', () => {
    const move = (commands: ScriptCommand[]) => commands.find(c => c.type === 'moveNpc') as Extract<ScriptCommand, { type: 'moveNpc' }>;
    expect(move(mtMoonB2FMoveSuperNerdCommands(['right', 'up'], null))).toMatchObject({ npcId: 'super_nerd', path: ['right', 'up'], spriteIndex: 1 });
    expect(move(mtMoonB2FMoveSuperNerdCommands(['up'], null))).toMatchObject({ npcId: 'super_nerd', path: ['up'] });
  });

  it('runs the Pikachu helper first, then sets script 5, then MoveSprite (MoveSprite_ with the bytes set)', () => {
    const dome = mtMoonB2FMoveSuperNerdCommands(['right', 'up'], 'mtMoonDomeFossil');
    expect(types(dome)).toEqual(['tryPikachuMovement', 'setMapScript', 'moveNpc']);
    expect(dome[0]).toEqual({ type: 'tryPikachuMovement', caller: 'mtMoonDomeFossil' });
    expect(dome[1]).toEqual({ type: 'setMapScript', map: MT_MOON_B2F, state: 5 });
    expect(dome[2]).toMatchObject({ options: { keepStatus: true, bytesToFF: true } });
    const helix = mtMoonB2FMoveSuperNerdCommands(['up'], 'mtMoonHelixFossil');
    expect(helix[0]).toEqual({ type: 'tryPikachuMovement', caller: 'mtMoonHelixFossil' });
    expect(types(mtMoonB2FMoveSuperNerdCommands(['up'], null))).toEqual(['setMapScript', 'moveNpc']);
  });
});

describe('script 5 commands (MtMoonB2FSuperNerdTakesOtherFossilScript)', () => {
  it('the Dome taker (helix clear) hides the helix: the source label is inverted, FOSSIL_2 is the other fossil', () => {
    clearFlag('GOT_HELIX_FOSSIL');
    setFlag('GOT_DOME_FOSSIL');
    const commands = mtMoonB2FTakesOtherFossilCommands();
    expect(commands.find(c => c.type === 'hideObject')).toEqual({ type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_FOSSIL_2 });
  });

  it('the Helix taker (helix set) hides the dome', () => {
    setFlag('GOT_HELIX_FOSSIL');
    const commands = mtMoonB2FTakesOtherFossilCommands();
    expect(commands.find(c => c.type === 'hideObject')).toEqual({ type: 'hideObject', toggle: TOGGLE.MT_MOON_B2F_FOSSIL_1 });
  });

  it('wJoyIgnore = the D-pad, text 11 with wDoNotWait, the hide with UpdateSprites, wJoyIgnore clear, script 0', () => {
    setFlag('GOT_DOME_FOSSIL');
    const commands = mtMoonB2FTakesOtherFossilCommands();
    expect(types(commands)).toEqual(['joyIgnore', 'displayOpen', 'printText', 'displayClose', 'hideObject', 'updateSprites', 'joyIgnore', 'setMapScript']);
    expect(commands[0]).toEqual({ type: 'joyIgnore', mask: 'dpad' });
    expect(commands[1]).toMatchObject({ type: 'displayOpen', spriteIndex: 11 });
    expect(commands[2]).toEqual({ type: 'printText', program: 'MtMoonB2FSuperNerdThenThisIsMineText' });
    expect(commands[3]).toEqual({ type: 'displayClose', outerWait: false });
    expect(commands[6]).toEqual({ type: 'joyIgnore', mask: 'none' });
    expect(commands[7]).toEqual({ type: 'setMapScript', map: MT_MOON_B2F, state: 0 });
  });
});

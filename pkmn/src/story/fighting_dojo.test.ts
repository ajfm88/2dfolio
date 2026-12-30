import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScriptCommand } from '../script/types';
import { clearFlag, getMapScript, restoreFlags, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import * as audio from '../audio';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import './fighting_dojo';
import {
  EVENT_BEAT_KARATE_MASTER, EVENT_DEFEATED_FIGHTING_DOJO, EVENT_GOT_HITMONCHAN, EVENT_GOT_HITMONLEE,
  FIGHTING_DOJO, FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE,
} from './fighting_dojo';

const names = (commands: ScriptCommand[]) => commands.map(command => command.type === 'printText' ? command.program : command.type);
const context = (flags: string[] = []): TextHandlerContext => ({
  hasFlag: flag => flags.includes(flag), bag: { getCount: () => 0 } as unknown as TextHandlerContext['bag'],
  ownedCount: 0, facing: 'up', step: { x: 4, y: 3 }, party: [],
});
const FLAGS = [EVENT_DEFEATED_FIGHTING_DOJO, EVENT_BEAT_KARATE_MASTER, EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN];

beforeEach(() => { restoreFlags([]); FLAGS.forEach(clearFlag); setMapScript(FIGHTING_DOJO, 0); setJoyIgnore('none'); });
afterEach(() => { FLAGS.forEach(clearFlag); setMapScript(FIGHTING_DOJO, 0); setJoyIgnore('none'); vi.restoreAllMocks(); });

describe('Fighting Dojo text commands', () => {
  it('selects the Master texts, starts trainer 1 after the music callback, and keeps state 3', () => {
    const queried: string[] = [];
    const commands = getTextHandler(FIGHTING_DOJO, 1)!({ ...context(), hasFlag: flag => { queried.push(flag); return false; } });
    expect(queried).toEqual([EVENT_DEFEATED_FIGHTING_DOJO, EVENT_BEAT_KARATE_MASTER]);
    expect(names(commands)).toEqual(['displayOpen', 'FightingDojoKarateMasterText.Text', 'callback', 'displayClose', 'startBattle']);
    expect(commands[0]).toMatchObject({ type: 'displayOpen', spriteIndex: 1 });
    expect(commands[1]).toMatchObject({ type: 'printText', program: 'FightingDojoKarateMasterText.Text' });
    const callback = commands.find(command => command.type === 'callback');
    if (callback?.type !== 'callback') throw new Error('Master music callback missing');
    const stop = vi.spyOn(audio, 'stopMusic'); const play = vi.spyOn(audio, 'playMusic');
    callback.fn();
    expect(stop).toHaveBeenCalledOnce(); expect(play).toHaveBeenCalledWith('meetmaletrainer');
    expect(getMapScript(FIGHTING_DOJO)).toBe(FIGHTING_DOJO_KARATE_MASTER_POST_BATTLE);
    expect(commands[commands.length - 1]).toEqual({ type: 'startBattle', trainerClass: 'BLACKBELT', partyIndex: 0,
      endBattleLabels: { win: 'FightingDojoKarateMasterText.DefeatedText', lose: 'FightingDojoKarateMasterText.DefeatedText' } });
    expect(names(getTextHandler(FIGHTING_DOJO, 1)!(context([EVENT_BEAT_KARATE_MASTER]))))
      .toEqual(['displayOpen', 'FightingDojoKarateMasterText.IWillGiveYouAPokemonText', 'displayClose']);
    expect(names(getTextHandler(FIGHTING_DOJO, 1)!(context([EVENT_DEFEATED_FIGHTING_DOJO, EVENT_BEAT_KARATE_MASTER]))))
      .toEqual(['displayOpen', 'FightingDojoKarateMasterText.StayAndTrainWithUsText', 'displayClose']);
  });

  it('shows each Pokédex page before its question and preserves both gift orderings and waits', () => {
    for (const [textId, species, ballText, flag, other, toggle, lee] of [
      [6, 0x2b, 'FightingDojoHitmonleePokeBallText.Text', EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN, 0x4a, true],
      [7, 0x2c, 'FightingDojoHitmonchanPokeBallText.Text', EVENT_GOT_HITMONCHAN, EVENT_GOT_HITMONLEE, 0x4b, false],
    ] as const) {
      const commands = getTextHandler(FIGHTING_DOJO, textId)!(context());
      expect(names(commands)).toEqual(['displayOpen', 'displayHide', 'displayPokedex', ballText, 'yesNoChoice']);
      expect(commands[2]).toEqual({ type: 'displayPokedex', species });
      const choice = commands[commands.length - 1];
      if (choice?.type !== 'yesNoChoice') throw new Error(`${ballText}: question missing`);
      expect(choice.no).toEqual([{ type: 'displayClose', outerWait: false }]);
      const give = choice.yes[0];
      if (give?.type !== 'givePokemon') throw new Error(`${ballText}: GivePokemon missing`);
      expect([give.species, give.level]).toEqual([species, 30]);
      expect(give.then({ carry: true, addedToParty: true })).toEqual(lee ? [
        { type: 'hideObject', toggle }, { type: 'setFlag', flag },
        { type: 'setFlag', flag: EVENT_DEFEATED_FIGHTING_DOJO }, { type: 'displayClose', outerWait: false },
      ] : [
        { type: 'setFlag', flag }, { type: 'setFlag', flag: EVENT_DEFEATED_FIGHTING_DOJO },
        { type: 'hideObject', toggle }, { type: 'displayClose', outerWait: false },
      ]);
      const inBox = give.then({ carry: true, addedToParty: false });
      expect(inBox[inBox.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
      expect(give.then({ carry: false, addedToParty: false })).toEqual([{ type: 'displayClose', outerWait: true }]);
      for (const alreadyGot of [flag, other]) {
        expect(names(getTextHandler(FIGHTING_DOJO, textId)!(context([alreadyGot]))))
          .toEqual(['displayOpen', 'FightingDojoBetterNotGetGreedyText', 'displayClose']);
      }
    }
  });
});

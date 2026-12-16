// NameRatersHouseNameRaterText (scripts/NameRatersHouse.asm).
import { getPlayerId, getPlayerName } from '../core/player_state';
import type { BattlePokemon } from '../battle/types';
import { originalTrainerBytes, nameBytes } from '../battle/battle_party_codec';
import { speciesDisplayName } from '../battle/data';
import type { ScriptCommand } from '../script/types';
import type { TextBindings } from '../text/text_runner';
import type { TextHandlerContext } from './text_handlers';
import { displayTextID } from './text_handlers';

const WANT = 'NameRatersHouseNameRaterText.WantMeToRateText';
const WHICH = 'NameRatersHouseNameRaterText.WhichPokemonText';
const GIVE = 'NameRatersHouseNameRaterText.GiveItANiceNameText';
const WHAT = 'NameRatersHouseNameRaterText.WhatShouldWeNameItText';
const RENAMED = 'NameRatersHouseNameRaterText.PokemonHasBeenRenamedText';
const COME = 'NameRatersHouseNameRaterText.ComeAnyTimeYouLikeText';
const IMPECCABLE = 'NameRatersHouseNameRaterText.ATrulyImpeccableNameText';

const print = (program: string, bindings?: TextBindings): ScriptCommand => ({
  type: 'printText', program, ...(bindings ? { bindings } : {}),
});

function matchesPlayer(mon: BattlePokemon): boolean {
  const name = mon.otName ? originalTrainerBytes(mon) : nameBytes(getPlayerName());
  const player = nameBytes(getPlayerName());
  return mon.otId === getPlayerId() && name.length === player.length && name.every((byte, i) => byte === player[i]);
}

function selectedMonCommands(mon: BattlePokemon): ScriptCommand[] {
  const nameBuffer = { nameBuffer: mon.nickname };
  if (!matchesPlayer(mon)) return [print(IMPECCABLE, nameBuffer)];

  let renamed: string | null = null;
  return [
    print(GIVE, nameBuffer),
    { type: 'yesNoChoice', no: [print(COME)], yes: [
      print(WHAT),
      { type: 'nameRaterNamingScreen', speciesName: speciesDisplayName(mon.species), dex: mon.species.id,
        finish(name) { if (name) { mon.nickname = name; renamed = name; } } },
      { type: 'expand', build: () => renamed ? [print(RENAMED, { buffer: renamed })] : [print(COME)] },
    ] },
  ];
}

export function nameRaterText(ctx: TextHandlerContext): ScriptCommand[] {
  return displayTextID([
    { type: 'saveFieldScreen' },
    print(WANT),
    { type: 'yesNoChoice', no: [print(COME)], yes: [
      print(WHICH),
      { type: 'fieldPartyChoice', party: ctx.party, returnScreen: 'field', then: slot => {
        if (slot === null) return [print(COME)];
        const mon = ctx.party[slot];
        if (!mon) throw new RangeError(`Name Rater party slot ${slot} is empty`);
        return selectedMonCommands(mon);
      } },
    ] },
  ]);
}

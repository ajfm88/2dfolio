// The script host for field_give_pokemon's steps: GivePokemon as commands (print, AskName, the answer fed back).
import type { GiveAnswer, GiveResult, GiveStep } from '../field_give_pokemon';
import type { ScriptCommand } from '../script/types';

/** Commands for one running GivePokemon; `then` builds what follows, from its carry. */
export function giveCommands(
  iterator: Generator<GiveStep, GiveResult, GiveAnswer>, then: (result: GiveResult) => ScriptCommand[],
): ScriptCommand[] {
  const drive = (answer: GiveAnswer): ScriptCommand[] => {
    const next = iterator.next(answer);
    if (next.done) return then(next.value);
    const step = next.value;
    if (step.kind === 'text') {
      return [{ type: 'printText', program: step.program, ...(step.bindings ? { bindings: step.bindings } : {}) },
        { type: 'expand', build: () => drive(undefined) }];
    }
    // AskName: the prompt, the YES/NO at (14,7); only YES (item 0) opens the naming screen.
    let typed: string | null = null;
    return [
      { type: 'printText', program: 'DoYouWantToNicknameText', bindings: { nameBuffer: step.speciesName } },
      { type: 'yesNoChoice', no: [], yes: [{ type: 'nicknameScreen', speciesName: step.speciesName, dex: step.dex,
        finish: name => { typed = name; } }] },
      { type: 'expand', build: () => drive(typed) },
    ];
  };
  return drive(undefined);
}

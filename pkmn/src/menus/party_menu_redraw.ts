/** Shared GoBackToPartyMenu ages: HP copies, palette command, PrintText and next input read. */
export interface PartyMenuRedrawFrame {
  age: number;
  paletteCommand: boolean;
  restoreTransfer: boolean;
  printPrompt: boolean;
  enableTransfer: boolean;
  showPrompt: boolean;
  done: boolean;
}

export function nextPartyMenuRedrawFrame(age: number): PartyMenuRedrawFrame {
  const nextAge = age + 1;
  return {
    age: nextAge,
    paletteCommand: nextAge === 4,
    restoreTransfer: nextAge === 4,
    printPrompt: nextAge === 9,
    enableTransfer: nextAge === 12,
    showPrompt: nextAge === 15,
    done: nextAge >= 18,
  };
}

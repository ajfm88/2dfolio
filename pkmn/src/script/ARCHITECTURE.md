# Script Architecture

## Battle result reader (E1 checkpoint-01)

`script_controller.ts` keeps the raw `wBattleResult` byte alongside the existing `wasLastBattleWon()` view. `battle_live.ts` copies the completed battle result into the reader; `main.ts` writes 0 after blackout because `engine/events/black_out.asm:6` resets the cartridge byte. The values observed in Yellow are 0 for a win, 1 for a loss, and 2 for successful RUN or capture. RUN and capture share result 2; story code that needs their distinction must use another battle outcome field.

Route 16's shared Snorlax script reads this byte after its `wIsInBattle == LOST_BATTLE` early exit. Result 0 displays the returned-to-mountains text. Result 2 skips it. A loss resets the map script and joypad mask before reading the byte, keeps BEAT clear, and leaves the Snorlax toggle hidden. `wasLastBattleWon()` continues to mean exactly `wBattleResult == 0` at battle completion.

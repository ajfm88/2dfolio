/**
 * union_room_chat.ts — Port 1:1 STRICT (PARTIAL MIRROR) of `src/union_room_chat.c`.
 *
 * Source of truth: `refs/pokeemeraude/src/union_room_chat.c`.
 *
 * Ported scope: `InitUnionRoomChatRegisteredTexts` (new-game seeding of the
 * 10 quick messages of the Union Room keyboard). The chat screen itself =
 * wireless link feature, exempt ([[hardware-non-1to1-exemptions]]).
 */

import { gSaveBlock1Ptr } from './engine/save/save-block-state';

/** 1:1 decomp `void InitUnionRoomChatRegisteredTexts(void)` (union_room_chat.c:2011-2023) :
 *  StringCopy of the 10 gText_* — pokeemerald's English strings (strings.json English build,
 *  text cited 1:1). `{EMOJI_BIGSMILE}` = the decomp's charmap placeholder, kept. */
export function InitUnionRoomChatRegisteredTexts(): void {
  gSaveBlock1Ptr.registeredTexts[0] = "HELLO";                    // gText_Hello
  gSaveBlock1Ptr.registeredTexts[1] = "POKéMON";                  // gText_Pokemon2
  gSaveBlock1Ptr.registeredTexts[2] = "TRADE";                    // gText_Trade
  gSaveBlock1Ptr.registeredTexts[3] = "BATTLE";                   // gText_Battle
  gSaveBlock1Ptr.registeredTexts[4] = "LET'S";                    // gText_Lets
  gSaveBlock1Ptr.registeredTexts[5] = "OK!";                      // gText_Ok
  gSaveBlock1Ptr.registeredTexts[6] = "SORRY";                    // gText_Sorry
  gSaveBlock1Ptr.registeredTexts[7] = "YAY{EMOJI_BIGSMILE}";      // gText_YaySmileEmoji
  gSaveBlock1Ptr.registeredTexts[8] = "THANK YOU";                // gText_ThankYou
  gSaveBlock1Ptr.registeredTexts[9] = "BYE-BYE!";                 // gText_ByeBye
}

// scripts/SilphCo11F.asm and SilphCo11F_2.asm: Jessie & James, Giovanni and Team Rocket leaving.
import type { Direction } from '../core';
import type { Player } from './player';
import type { Npc } from './npc';
import type { OverworldAction } from './overworld_controller';
import type { ScriptCommand } from '../script/types';
import { clearFlag, getMapScript, hasFlag, setFlag, setMapScript } from '../events';
import { setJoyIgnore } from '../input/joy_ignore';
import { playMusic, stopAllMusic } from '../audio';
import { trainerMapScript } from './map_trainers';
import type { TrainerSightState } from './map_trainers';
import { TOGGLE } from './toggleable_objects';
import { displayTextID } from '../story/text_handlers';
import { silphCo11FJessieJamesText } from '../story/silph_co';

export const SILPH_CO_11F = 'SilphCo11F';
export const EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES = 'EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES';
export const EVENT_BEAT_SILPH_CO_GIOVANNI = 'EVENT_BEAT_SILPH_CO_GIOVANNI';
/** Unnamed in pret. Set while the pair's scene runs; a loss to them leaves it set. */
export const EVENT_782 = 'EVENT_782';

// SilphCo11F_ScriptPointers. States 1 and 2 are the ordinary trainer header's.
const DEFAULT = 0;
const GIOVANNI_AFTER_BATTLE = 3;
const GIOVANNI_START_BATTLE = 4;
const JAMES_START = 5;
const JAMES_WALK = 6; // falls through 7 and 8
const JESSIE_WALK = 9; // falls through 10 and 11
const PAIR_AFTER_BATTLE = 12;
const PAIR_LEAVE = 13;
const PAIR_FINISH = 14;

const ON_MIDDLE = 'EVENT_SILPH_CO_11_JESSIE_JAMES_ON_MIDDLE';
const ON_LEFT = 'EVENT_SILPH_CO_11_JESSIE_JAMES_ON_LEFT';
const PAIR_END_TEXT = 'SilphCoJessieJamesText3';
const GIOVANNI_END_TEXT = 'SilphCo11FGiovanniILostAgainText';

/** SilphCo11FTeamRocketLeavesScript's HideToggleableObjectIDs, in its order. 7F's rival ($ab) and 10F's worker ($b7) aren't in it. */
const TEAM_ROCKET: readonly number[] = [
  0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x18, 0x19, // Saffron City
  0x8e, 0x8f, 0x90, 0x91, // 2F
  0x92, 0x93, // 3F
  0x95, 0x96, 0x97, // 4F
  0x9b, 0x9c, 0x9d, 0x9e, // 5F
  0xa2, 0xa3, 0xa4, // 6F
  0xa7, 0xa8, 0xa9, 0xaa, // 7F
  0xaf, 0xb0, 0xb1, // 8F
  0xb2, 0xb3, 0xb4, // 9F
  0xb5, 0xb6, // 10F
  0xbb, 0xbc, 0xbd, 0xbe, // 11F
];
/** Its ShowToggleableObjectIDs: Saffron's townspeople. */
const TOWNSPEOPLE: readonly number[] = [0x12, 0x13, 0x14, 0x15, 0x16, 0x17];

const action = (commands: ScriptCommand[]): OverworldAction => ({ type: 'script', commands });
const run = (fn: () => void): ScriptCommand => ({ type: 'callback', fn });
const print = (program: string): ScriptCommand => ({ type: 'printText', program });
const setState = (state: number): void => setMapScript(SILPH_CO_11F, state);
const DELAY3: ScriptCommand = { type: 'wait', frames: 3, native: true };

/** The player's column, from the two side events: neither set means x = 3. */
type Side = 'right' | 'middle' | 'left';
const side = (): Side => hasFlag(ON_LEFT) ? 'left' : hasFlag(ON_MIDDLE) ? 'middle' : 'right';
const JAMES: Record<Side, { path: readonly Direction[]; facing: Direction }> = {
  right: { path: ['up', 'up', 'up', 'up', 'up'], facing: 'right' },
  middle: { path: ['up', 'up', 'up', 'up'], facing: 'up' },
  left: { path: ['up', 'up', 'left', 'up', 'up'], facing: 'up' },
};
const JESSIE: Record<Side, { path: readonly Direction[]; facing: Direction }> = {
  right: { path: ['up', 'up', 'up', 'up'], facing: 'up' },
  middle: { path: ['up', 'up', 'up', 'up', 'up'], facing: 'left' },
  left: { path: ['up', 'up', 'up', 'left', 'up', 'up'], facing: 'left' },
};

function pairTheme(): void {
  stopAllMusic();
  void playMusic('meetjessiejames');
}

/** SetSpriteMovementBytesToFF and MoveSprite, which locks every button by itself. `fast` is NPC_MOVEMENT_*_FAST. */
function moveSprite(npc: Npc, path: readonly Direction[], fast: boolean): void {
  npc.setMovementBytesToFF();
  npc.startScriptedMove([...path], fast ? path.map(() => 'fast' as const) : undefined, true);
  setJoyIgnore('all');
}

/** SilphCo11F_ScriptPointers, one pass at a time: a state that waits for a walk returns until it has ended. */
export function silphCo11FScript(
  player: Player,
  npcs: readonly Npc[],
  ow: TrainerSightState,
  battleLost = false,
): OverworldAction | null {
  const npc = (id: string): Npc => npcs.find(candidate => candidate.data.id === id)!;
  const state = getMapScript(SILPH_CO_11F);

  if (battleLost && (state === GIOVANNI_AFTER_BATTLE || state === PAIR_AFTER_BATTLE)) {
    // SilphCo11FResetCurScript. EVENT_782 stays set after a loss to the pair, as on the cartridge.
    setJoyIgnore('none');
    setState(DEFAULT);
    return null;
  }

  // SilphCo11FSetPlayerDirFacingScript. wCoordIndex 1 is the first entry, (6,13), whatever pret's comment says.
  const faceGiovanni = (): void => {
    const below = player.mapStepX === 6;
    player.setMovingDirection(below ? 'up' : 'left');
    npc('giovanni').restForScript(below ? 'down' : 'right');
  };

  switch (state) {
    case DEFAULT: {
      if (battleLost) return trainerMapScript(SILPH_CO_11F, player, npcs, ow);
      const { mapStepX: x, mapStepY: y } = player;
      if (!hasFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES) && y === 3 && x < 4) {
        clearFlag(ON_MIDDLE);
        clearFlag(ON_LEFT);
        if (x === 2) setFlag(ON_MIDDLE);
        else if (x < 2) setFlag(ON_LEFT);
        return action([
          run(() => { pairTheme(); setJoyIgnore('controls'); }),
          ...silphCo11FJessieJamesText(8, false),
          run(() => { setJoyIgnore('all'); setFlag(EVENT_782); setState(JAMES_START); }),
        ]);
      }
      if (hasFlag(EVENT_782) || hasFlag(EVENT_BEAT_SILPH_CO_GIOVANNI)) return null;
      if (!((x === 6 && y === 13) || (x === 7 && y === 12)))
        return trainerMapScript(SILPH_CO_11F, player, npcs, ow);
      return action([
        run(() => setJoyIgnore('dpad')),
        ...displayTextID([print('SilphCo11FGiovanniText')], { textId: 3 }),
        run(() => { moveSprite(npc('giovanni'), ['down', 'down', 'down'], false); setState(GIOVANNI_START_BATTLE); }),
      ]);
    }

    case GIOVANNI_START_BATTLE:
      if (npc('giovanni').movement.scripted) return null;
      faceGiovanni();
      return action([
        DELAY3,
        run(() => {
          setJoyIgnore('none');
          stopAllMusic();
          void playMusic('meeteviltrainer');
          setState(GIOVANNI_AFTER_BATTLE);
        }),
        { type: 'startBattle', trainerClass: 'GIOVANNI', partyIndex: 1, // trainer 2
          endBattleLabels: { win: GIOVANNI_END_TEXT, lose: GIOVANNI_END_TEXT } },
      ]);

    case GIOVANNI_AFTER_BATTLE:
      return action([
        run(() => { faceGiovanni(); setJoyIgnore('dpad'); }),
        ...displayTextID([print('SilphCo11FGiovanniYouRuinedOurPlansText')], { textId: 7 }),
        { type: 'gbFade', direction: 'out' },
        ...TEAM_ROCKET.map((toggle): ScriptCommand => ({ type: 'hideObject', toggle })),
        ...TOWNSPEOPLE.map((toggle): ScriptCommand => ({ type: 'showObject', toggle })),
        { type: 'updateSprites' },
        DELAY3,
        { type: 'gbFade', direction: 'in' },
        run(() => { setFlag(EVENT_BEAT_SILPH_CO_GIOVANNI); setJoyIgnore('none'); setState(DEFAULT); }),
      ]);

    case JAMES_START:
      moveSprite(npc('james'), JAMES[side()].path, true);
      setState(JAMES_WALK);
      return null;

    case JAMES_WALK:
      setJoyIgnore('all');
      if (npc('james').movement.scripted) return null;
      npc('james').restForScript(JAMES[side()].facing);
      return action([
        DELAY3,
        run(() => { moveSprite(npc('jessie'), JESSIE[side()].path, true); setState(JESSIE_WALK); }),
      ]);

    case JESSIE_WALK:
      setJoyIgnore('all');
      if (npc('jessie').movement.scripted) return null;
      setJoyIgnore('controls');
      npc('jessie').restForScript(JESSIE[side()].facing);
      return action([
        DELAY3,
        ...displayTextID([print('SilphCoJessieJamesText2')], { textId: 9 }),
        run(() => { setJoyIgnore('none'); setState(PAIR_AFTER_BATTLE); }),
        { type: 'startBattle', trainerClass: 'ROCKET', partyIndex: 44, // trainer $2d
          endBattleLabels: { win: PAIR_END_TEXT, lose: PAIR_END_TEXT } },
      ]);

    case PAIR_AFTER_BATTLE:
      return action([
        run(() => {
          npc('james').restForScript('down');
          npc('jessie').restForScript('down');
          setJoyIgnore('controls');
        }),
        ...displayTextID([print('SilphCoJessieJamesText4'), { type: 'wait', frames: 64, native: true }],
          { textId: 10, outerWait: false }),
        run(() => { pairTheme(); setJoyIgnore('all'); setState(PAIR_LEAVE); }),
      ]);

    case PAIR_LEAVE:
      return action([
        { type: 'gbFade', direction: 'out' },
        { type: 'hideObject', toggle: TOGGLE.SILPH_CO_11F_JAMES },
        { type: 'hideObject', toggle: TOGGLE.SILPH_CO_11F_JESSIE },
        { type: 'updateSprites' },
        DELAY3,
        { type: 'gbFade', direction: 'in' },
        run(() => setState(PAIR_FINISH)),
      ]);

    case PAIR_FINISH:
      return action([
        { type: 'restoreMapMusic' },
        run(() => {
          setJoyIgnore('none');
          clearFlag(EVENT_782);
          setFlag(EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES);
          setState(DEFAULT);
        }),
      ]);

    default:
      return trainerMapScript(SILPH_CO_11F, player, npcs, ow);
  }
}

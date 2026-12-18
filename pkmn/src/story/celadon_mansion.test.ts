import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bag } from '../items';
import { createPokemon, loadBattleData } from '../battle';
import type { BattlePokemon } from '../battle';
import type { ScriptCommand } from '../script/types';
import type { TextHandlerContext } from './text_handlers';
import { getTextHandler } from './text_handlers';
import { buildCeladonMansionBlackboardScript, buildCeladonMansionNotebookScript, getHiddenEventScript } from './hidden_events';
import { restoreNames, restorePlayerId, setPlayerName } from '../core/player_state';
import { restorePikachuHappiness } from '../pikachu/pikachu_happiness';
import { TOGGLE } from '../overworld/toggleable_objects';
import './celadon_mansion';

vi.hoisted(() => { Object.assign(globalThis, { window: { addEventListener() {} } }); });

const printPrograms = (commands: ScriptCommand[]) => commands.flatMap(command =>
  command.type === 'printText' ? [command.program] : []);
const last = <T>(items: T[]): T | undefined => items[items.length - 1];
const ctx = (party: BattlePokemon[] = [], ownedCount = 0): TextHandlerContext => ({
  hasFlag: () => false, bag: new Bag(), ownedCount, facing: 'up', step: { x: 0, y: 0 }, party,
});
const starter = (hp = 10, otName = 'ASH', otId = 7): BattlePokemon => {
  const mon = createPokemon(25, 5)!;
  mon.currentHp = hp; mon.otName = otName; mon.otId = otId;
  return mon;
};

beforeAll(async () => { await loadBattleData(); });
beforeEach(() => {
  setPlayerName('ASH'); restorePlayerId(7); restoreNames('ASH', 'GARY');
  restorePikachuHappiness(90, 128);
});

describe('D3 checkpoint-03 Celadon Mansion scripts', () => {
  it.each([
    [0, 'CeladonMansion1Text7'], [50, 'CeladonMansion1Text7'], [51, 'CeladonMansion1Text8'],
    [100, 'CeladonMansion1Text8'], [101, 'CeladonMansion1Text9'], [130, 'CeladonMansion1Text9'],
    [131, 'CeladonMansion1Text10'], [160, 'CeladonMansion1Text10'], [161, 'CeladonMansion1Text11'],
    [200, 'CeladonMansion1Text11'], [201, 'CeladonMansion1Text12'], [255, 'CeladonMansion1Text12'],
  ] as const)('granny happiness %i uses %s for a living player-owned starter', (happiness, text) => {
    restorePikachuHappiness(happiness, 128);
    const commands = getTextHandler('CeladonMansion1F', 2)!(ctx([starter()]));
    expect(printPrograms(commands)).toEqual(['CeladonMansion1Text2', 'CeladonMansion1Text6', text]);
    expect(last(commands)).toEqual({ type: 'displayClose', outerWait: true });
  });

  it('requires a living party starter with matching player OT bytes, but runs the high-happiness cry independently', () => {
    const granny = getTextHandler('CeladonMansion1F', 2)!;
    const cases = [[], [starter(0)], [starter(10, 'OTHER', 7)], [starter(10, 'ASH', 8)]];
    for (const party of cases) {
      restorePikachuHappiness(250, 128);
      const commands = granny(ctx(party));
      expect(printPrograms(commands)).toEqual(['CeladonMansion1Text2']);
      expect(commands).toContainEqual({ type: 'displayClose', outerWait: false });
      expect(commands).not.toContainEqual({ type: 'playPikachuClip', number: 23 });
    }
    restorePikachuHappiness(251, 128);
    const commands = granny(ctx([]));
    expect(commands).toContainEqual({ type: 'wait', frames: 50 });
    expect(commands).toContainEqual({ type: 'playPikachuClip', number: 23 });
    expect(last(commands)).toEqual({ type: 'displayClose', outerWait: false });
  });

  it('plays clip 23 at 251 happiness and retains the outer wait only for a living starter', () => {
    restorePikachuHappiness(251, 128);
    const commands = getTextHandler('CeladonMansion1F', 2)!(ctx([starter()]));
    expect(commands.slice(-3)).toEqual([
      { type: 'wait', frames: 50 }, { type: 'playPikachuClip', number: 23 },
      { type: 'displayClose', outerWait: true },
    ]);
    restorePikachuHappiness(250, 128);
    expect(getTextHandler('CeladonMansion1F', 2)!(ctx([starter()]))).not.toContainEqual({ type: 'playPikachuClip', number: 23 });
  });

  it('uses internal species IDs for the three Mansion pet cries', () => {
    for (const [textId, program, species] of [
      [1, 'CeladonMansion1FMeowthText', 0x4d], [3, 'CeladonMansion1FClefairyText', 0x04],
      [4, 'CeladonMansion1FNidoranFText', 0x0f],
    ] as const) {
      const commands = getTextHandler('CeladonMansion1F', textId)!(ctx());
      expect(printPrograms(commands)).toEqual([program]);
      expect(commands).toContainEqual({ type: 'playCry', species });
    }
  });

  it('switches only Programmer and Writer at 150 owned and leaves the two other NPCs on their first text', () => {
    for (const [id, first, second] of [
      [1, 'CeladonMansion3FProgrammerText1', 'CeladonMansion3FProgrammerText2'],
      [3, 'CeladonMansion3FWriterText.Text1', 'CeladonMansion3FWriterText.Text2'],
    ] as const) {
      expect(printPrograms(getTextHandler('CeladonMansion3F', id)!(ctx([], 149)))).toEqual([first]);
      expect(printPrograms(getTextHandler('CeladonMansion3F', id)!(ctx([], 150)))).toEqual([second]);
    }
    expect(printPrograms(getTextHandler('CeladonMansion3F', 2)!(ctx([], 151)))).toEqual(['CeladonMansion3FGraphicArtistText.Text1']);
    expect(printPrograms(getTextHandler('CeladonMansion3F', 4)!(ctx([], 151)))).toEqual(['CeladonMansion3FGameDesignerText.Text']);
    for (const id of [5, 6, 7, 8]) expect(getTextHandler('CeladonMansion3F', id)).toBeDefined();
  });

  it('gives internal species $66 Eevee at level 25 and hides only on carry', () => {
    const commands = getTextHandler('CeladonMansionRoofHouse', 2)!(ctx());
    const gift = commands.find(command => command.type === 'givePokemon');
    expect(gift).toMatchObject({ type: 'givePokemon', species: 0x66, level: 25 });
    if (!gift || gift.type !== 'givePokemon') throw new Error('Eevee gift command missing');
    expect(gift.then({ carry: true, addedToParty: true })).toContainEqual({ type: 'hideObject', toggle: TOGGLE.CELADON_MANSION_EEVEE_GIFT });
    expect(gift.then({ carry: true, addedToParty: false })).toContainEqual({ type: 'hideObject', toggle: TOGGLE.CELADON_MANSION_EEVEE_GIFT });
    expect(gift.then({ carry: false, addedToParty: false })).not.toContainEqual({ type: 'hideObject', toggle: TOGGLE.CELADON_MANSION_EEVEE_GIFT });
    expect(last(gift.then({ carry: true, addedToParty: true }))).toEqual({ type: 'displayClose', outerWait: false });
    expect(last(gift.then({ carry: true, addedToParty: false }))).toEqual({ type: 'displayClose', outerWait: true });
    expect(last(gift.then({ carry: false, addedToParty: false }))).toEqual({ type: 'displayClose', outerWait: true });
  });

  it('keeps the Mansion link menu geometry, A/B-only input, heading cursor and hidden PC/notebook waits', () => {
    const blackboard = buildCeladonMansionBlackboardScript();
    expect(blackboard[1]).toEqual({ type: 'printText', program: 'LinkCableHelpText1' });
    expect(blackboard[2]).toMatchObject({ type: 'menuBox', layout: {
      x: 0, y: 0, width: 15, height: 10,
      labels: [
        { x: 2, y: 2, text: 'HOW TO LINK' }, { x: 2, y: 4, text: 'COLOSSEUM' },
        { x: 2, y: 6, text: 'TRADE CENTER' }, { x: 2, y: 8, text: 'STOP READING' },
      ],
    } });
    const menu = blackboard.find(command => command.type === 'menuInput');
    expect(menu).toMatchObject({ type: 'menuInput', menu: { watched: ['a', 'b'], maxItem: 3, topX: 1, topY: 2, item: 0 } });
    if (!menu || menu.type !== 'menuInput') throw new Error('Mansion menu input missing');
    const returned = menu.then(['a'], 2);
    expect(returned[0]).toEqual({ type: 'printText', program: 'LinkCableInfoText3' });
    expect(returned[3]).toMatchObject({ type: 'menuInput', menu: { item: 2 } });
    expect(menu.then(['b'], 2)).toEqual([{ type: 'restoreSavedScreen' }]);
    expect(menu.then(['a'], 3)).toEqual([{ type: 'restoreSavedScreen' }]);
    expect(last(blackboard)).toEqual({ type: 'displayClose', outerWait: false });
    expect(buildCeladonMansionNotebookScript()).toEqual([
      { type: 'displayOpen', autoBox: true }, { type: 'printText', program: 'TMNotebook' },
      { type: 'displayClose', outerWait: false },
    ]);
    expect(getHiddenEventScript('POKECENTER_PC')).toEqual([
      { type: 'displayOpen', autoBox: false }, { type: 'pc', mode: 'generic' }, { type: 'displayClose', outerWait: false },
    ]);
  });
});

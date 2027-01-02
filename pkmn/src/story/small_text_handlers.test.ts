import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { momText, tvText, daisyText, mrFujiPokeFluteText, gamblerText, caterpillarText, girlText, pewterSuperNerdText, lavenderTownLittleGirlText } from './small_text_handlers';
import { getTextHandler, getTextScript } from './text_handlers';
import './route12_gate';
import './champions_room'; // I2 checkpoint-02: registers ChampionsRoom:1, the rival's text, for the census below.
import type { TextHandlerContext } from './text_handlers';
import { buildViridianMartParcelScript } from './viridian_mart';
import { buildSleepingOldManScript, buildGymLockedScript, buildOldMan1Script, buildOldMan2Script } from './viridian_city';
import { potionSampleScript } from '../overworld/item_pickup';
import type { ScriptCommand } from '../script/types';
import { Bag } from '../items';
import { getTextProgramData, loadTextPrograms } from '../text/program_data';
import { initTextSystem, TextBox, setTextSpeed } from '../text/textbox';
import { initScript, updateScript, getActiveScript } from '../script/script_controller';
import type { ScriptDeps } from '../script/script_controller';
import { GameMap } from '../overworld/map';
import { Player } from '../overworld/player';
import { Npc } from '../overworld/npc';
import { isHeld, isPassPressed, syncJoypadRead } from '../input';
import { hasFlag, restoreFlags } from '../events';
import { TOGGLE, initializeToggleableObjectFlags, isToggledOff } from '../overworld/toggleable_objects';
import { toggleChanges } from '../test/toggle_state';
import { applyStoryNpcState } from '../overworld/story_state';
import { mapCloseFrames } from '../overworld/sprite_sets';
import type { MapData } from '../core/types';
import type { MapSpriteSetsFile } from '../rom/extractors/map_sprite_sets';
import { loadBattleData, createPokemon } from '../battle';
import { updateOverworld, createOverworldState } from '../overworld/overworld_controller';
import { PikachuFollower } from '../pikachu/pikachu_follower';
import { playCry, isSoundFinished } from '../audio';
import { GBSynthesizer } from '../audio/synthesizer';
import { readJoypad } from '../input';
import { getCompletedTradeFlags, loadInGameTrades, restoreCompletedTradeFlags } from '../in_game_trades';
import { currentOverworldRandom } from '../overworld/overworld_random';
import { getOwnedList, getSeenList } from '../pokedex_state';
import { loadBattleMoveData } from '../battle/battle_move_data';
import { tradeDialogue } from './trade_dialogue';
import { applyMapAutoTextBox } from '../text/auto_text_box';
import './silph_co';

vi.mock('../input', () => ({ isHeld: vi.fn(() => false), isPressed: () => false,
  isPassPressed: vi.fn(() => false), syncJoypadRead: vi.fn(), readJoypad: vi.fn(), joyHeldAtRead: vi.fn(() => 0),
  PAD: { up: 0x40, down: 0x80, left: 0x20, right: 0x10 } }));
// Map-music CP3: playMusicNew (PN) is the entry for the PkmnHealed jingle; the same mock keeps every playMusic assertion intact.
vi.mock('../audio', () => { const playMusic = async () => {}; return { playCry: vi.fn(), playSFX: vi.fn(), isSoundFinished: vi.fn(() => true),
  playMusic, playMusicNew: playMusic, isMusicChannelActive: () => false }; });
vi.mock('../debug', () => ({ isNoClip: () => false, isNoEncounters: () => true }));
vi.mock('../renderer', () => ({ fillRect: vi.fn(), drawTile: vi.fn(), drawSprite: vi.fn(),
  loadFont: async () => ({ width: 128 }), loadTileset: async () => ({ width: 128 }), loadSprite: async () => ({ height: 96 }) }));

const dataDir = resolve(__dirname, '../../data');
const sets = JSON.parse(readFileSync(resolve(dataDir, 'map_sprite_sets.json'), 'utf8')) as MapSpriteSetsFile;
const map = (name: string): MapData => JSON.parse(readFileSync(resolve(dataDir, `maps/${name}.json`), 'utf8'));
const ctx = (...flags: string[]): TextHandlerContext => ({ hasFlag: f => flags.includes(f), bag: new Bag(),
  ownedCount: 1, facing: 'up', step: { x: 18, y: 10 }, party: [] });
function all(commands: ScriptCommand[]): ScriptCommand[] {
  return commands.flatMap(c => [c, ...(c.type === 'giveItem' ? [...all(c.successCommands ?? []), ...all(c.failCommands ?? [])]
    : c.type === 'yesNoChoice' ? [...all(c.yes), ...all(c.no)] : [])]);
}
const programs = (commands: ScriptCommand[]) => all(commands).filter(c => c.type === 'printText').map(c => c.program);
const first = (commands: ScriptCommand[]) => programs(commands)[0];
beforeAll(async () => { await loadTextPrograms(); await initTextSystem(); await loadBattleData(); });
beforeEach(() => { restoreFlags([]); initializeToggleableObjectFlags(); vi.clearAllMocks();
  vi.mocked(isHeld).mockReturnValue(false); vi.mocked(isPassPressed).mockReturnValue(false); setTextSpeed('fast'); });

describe('small handlers from the cartridge branches', () => {
  it.each([
    ['Mom wake', () => momText(ctx()), 'RedsHouse1FPrintMomText.WakeUpText'],
    ['Mom rest', () => momText(ctx('GOT_STARTER')), 'RedsHouse1FMomYouShouldRestText'],
    ['TV front', () => tvText(ctx()), 'RedsHouse1FPrintTVText.StandByMeMovieText'],
    ['TV back', () => tvText({ ...ctx(), facing: 'down' }), 'RedsHouse1FPrintTVText.WrongSideText'],
    ['Daisy before dex', () => daisyText(ctx()), 'BluesHouseDaisyRivalAtLabText'],
    ['Daisy offer', () => daisyText(ctx('GOT_POKEDEX')), 'BluesHouseDaisyOfferMapText'],
    ['Daisy map received', () => daisyText(ctx('GOT_TOWN_MAP')), 'BluesHouseDaisyUseMapText'],
    ['Route 1 first', () => potionSampleScript(false), 'Route1PrintYoungster1Text.MartSampleText'],
    ['Route 1 again', () => potionSampleScript(true), 'Route1PrintYoungster1Text.AlsoGotPokeballsText'],
    ['Girl before dex', () => girlText(ctx()), 'ViridianCityPrintGirlText.HasntHadHisCoffeeYetText'],
    ['Girl after dex', () => girlText(ctx('GOT_POKEDEX')), 'ViridianCityPrintGirlText.WhenIGoShopText'],
    ['Old man 2 completed', () => getTextHandler('ViridianCity', 8)!(ctx('COMPLETED_CATCH_TRAINING')), 'ViridianCityOldMan2Text.LosingMyTouchText'],
  ] as const)('%s selects its source program', (_name, build, program) => {
    const commands = build(); expect(first(commands)).toBe(program);
    expect(commands[0]).toEqual({ type: 'displayOpen', autoBox: true });
    expect(commands[commands.length - 1]).toEqual({ type: 'displayClose', outerWait: true });
  });
  it.each([[], ['BADGE_1'], Array.from({ length: 7 }, (_, i) => `BADGE_${i + 1}`),
    Array.from({ length: 8 }, (_, i) => `BADGE_${i + 1}`), ['BEAT_VIRIDIAN_GYM_GIOVANNI']].map(flags => [flags]))('gambler tests exact badge mask and Giovanni flag (%j)', flags => {
    const returned = flags.length === 7 || flags.includes('BEAT_VIRIDIAN_GYM_GIOVANNI');
    expect(first(gamblerText(ctx(...flags)))).toBe(`ViridianCityPrintGambler1Text.${returned ? 'GymLeaderReturnedText' : 'GymAlwaysClosedText'}`);
  });
  it('Mom heals between rest and looking great without recording the Pokécenter blackout map', () => {
    const heal = vi.fn(); const commands = momText({ ...ctx('GOT_STARTER'), onHeal: heal });
    expect(commands.map(c => c.type)).toEqual(['displayOpen', 'printText', 'fadeOut', 'healParty', 'healJingle', 'fadeIn', 'printText', 'displayClose']);
    expect(programs(commands)).toEqual(['RedsHouse1FMomYouShouldRestText', 'RedsHouse1FMomLookingGreatText']);
    expect(commands.some(c => c.type === 'callback')).toBe(false);
    expect(heal).not.toHaveBeenCalled();
  });
  it('Daisy gives, hides, prints with the binding/jingle, then flags; full bag only prints the failure', () => {
    const give = daisyText(ctx('GOT_POKEDEX'))[2]; if (give.type !== 'giveItem') throw new Error('Expected give');
    expect(give).toEqual({ type: 'giveItem', itemId: 'TOWN_MAP', successCommands: [
      { type: 'hideObject', toggle: 0x2a },
      { type: 'printText', program: 'GotMapText', bindings: { stringBuffer: 'TOWN MAP' } },
      { type: 'setFlag', flag: 'GOT_TOWN_MAP' }], failCommands: [{ type: 'printText', program: 'BluesHouseDaisyBagFullText' }] });
  });
  it('Mr Fuji gives once, keeps the jingle between received text and explanation, then sets the flag', () => {
    const commands = mrFujiPokeFluteText(ctx());
    expect(commands.map(command => command.type)).toEqual(['displayOpen', 'printText', 'giveItem', 'displayClose']);
    expect(commands[1]).toEqual({ type: 'printText', program: 'MrFujisHouseMrFujiText.IThinkThisMayHelpYourQuestText' });
    const gift = commands[2];
    if (gift.type !== 'giveItem') throw new Error('Expected the Poké Flute gift');
    expect(gift).toEqual({ type: 'giveItem', itemId: 'POKE_FLUTE', count: 1, successCommands: [
      { type: 'printText', program: 'MrFujisHouseMrFujiText.ReceivedPokeFluteText', bindings: { stringBuffer: 'POKE FLUTE' } },
      { type: 'setFlag', flag: 'EVENT_GOT_POKE_FLUTE' }],
      failCommands: [{ type: 'printText', program: 'MrFujisHouseMrFujiText.PokeFluteNoRoomText' }] });
    const received = getTextProgramData().programs['MrFujisHouseMrFujiText.ReceivedPokeFluteText'];
    expect(received).toEqual([
      { op: 'far', program: '_MrFujisHouseMrFujiReceivedPokeFluteText' },
      { op: 'sound', sound: 'get_key_item' },
      { op: 'far', program: '_MrFujisHouseMrFujiPokeFluteExplanationText' },
    ]);
    const intro = getTextProgramData().programs._MrFujisHouseMrFujiIThinkThisMayHelpYourQuestText;
    expect(intro.some(op => op.op === 'text' && op.text.endsWith('<PROMPT>'))).toBe(true);
    expect(getTextHandler('MrFujisHouse', 5)).toBe(mrFujiPokeFluteText);
    expect(mrFujiPokeFluteText(ctx('EVENT_GOT_POKE_FLUTE'))).toEqual([
      { type: 'displayOpen', autoBox: true, spriteIndex: 5 },
      { type: 'printText', program: 'MrFujisHouseMrFujiText.HasMyFluteHelpedYouText' },
      { type: 'displayClose', outerWait: true },
    ]);
  });
  it('the 2F cabins restore the map view before opening Snorlax and suppress the initial text border', () => {
    const commands = getTextHandler('SSAnne2FRooms', 5)!(ctx());
    expect(commands).toEqual([
      { type: 'displayOpen', autoBox: true },
      { type: 'printText', program: '_SSAnne2FRoomsGentleman3Text' },
      { type: 'displayHide' },
      { type: 'displayPokedex', species: 0x84 },
      { type: 'displayClose', outerWait: true },
    ]);
    expect(applyMapAutoTextBox(commands, 'SSAnne2FRooms')[0]).toEqual({ type: 'displayOpen', autoBox: false });
    expect(getTextProgramData().programs._SSAnne2FRoomsGentleman3Text).toBeDefined();
  });
  it('Mart has two direct displays, LEFT/UP/UP, Delay3, and gives only after the second close', () => {
    const commands = buildViridianMartParcelScript();
    expect(commands.map(c => c.type)).toEqual(['displayOpen', 'printText', 'displayClose', 'movePlayer', 'wait',
      'displayOpen', 'printText', 'displayClose', 'giveItem', 'setFlag']);
    expect(commands[3]).toEqual({ type: 'movePlayer', path: ['left', 'up', 'up'] });
    expect(commands[4]).toEqual({ type: 'wait', frames: 3 });
    expect(commands[6]).toEqual({ type: 'printText', program: 'ViridianMartClerkParcelQuestText', box: 'keep' });
    expect(commands[8]).toEqual({ type: 'giveItem', itemId: 'OAKS_PARCEL' });
    const parcel = getTextProgramData().programs._ViridianMartClerkParcelQuestText;
    expect(parcel.some(op => op.op === 'text' && op.text.includes("OAK's PARCEL!"))).toBe(true);
  });
  it('caterpillar question enters the menu directly and its two branches use source programs', () => {
    expect(programs(caterpillarText())).toEqual(['ViridianCityPrintYoungster2Text.YouWantToKnowAboutText',
      'ViridianCityPrintYoungster2Text.CaterpieAndWeedleDescriptionText', 'ViridianCityPrintYoungster2Text.OkThenText']);
    expect(caterpillarText().map(c => c.type)).toEqual(['displayOpen', 'printText', 'yesNoChoice', 'displayClose']);
  });
  it('Pewter Super Nerd asks, then YES (cp 0 = item 0) is ThatsRight and NO is ImSprayingRepel', () => {
    const commands = pewterSuperNerdText();
    expect(commands.map(c => c.type)).toEqual(['displayOpen', 'printText', 'yesNoChoice', 'displayClose']);
    const choice = commands.find(c => c.type === 'yesNoChoice');
    if (choice?.type !== 'yesNoChoice') throw new Error('Expected the YES/NO menu');
    expect(programs(commands)).toEqual(['PewterCitySuperNerd2Text.DoYouKnowWhatImDoingText',
      'PewterCitySuperNerd2Text.ThatsRightText', 'PewterCitySuperNerd2Text.ImSprayingRepelText']);
    expect(programs(choice.yes)).toEqual(['PewterCitySuperNerd2Text.ThatsRightText']);
    expect(programs(choice.no)).toEqual(['PewterCitySuperNerd2Text.ImSprayingRepelText']);
    expect(getTextHandler('PewterCity', 4)).toBe(pewterSuperNerdText);
    for (const label of programs(commands)) expect(getTextProgramData().programs[label], label).toBeDefined();
  });
  it('Little Girl YES selects believers; NO and B select her full ghost response', () => {
    const commands = lavenderTownLittleGirlText();
    expect(commands.map(c => c.type)).toEqual(['displayOpen', 'printText', 'yesNoChoice', 'displayClose']);
    const choice = commands.find(c => c.type === 'yesNoChoice');
    if (choice?.type !== 'yesNoChoice') throw new Error('Expected the YES/NO menu');
    expect(programs(choice.yes)).toEqual(['_LavenderTownLittleGirlSoThereAreBelieversText']);
    expect(programs(choice.no)).toEqual(['_LavenderTownLittleGirlHaHaGuessNotText']);
    expect(programs(commands)).toEqual([
      '_LavenderTownLittleGirlDoYouBelieveInGhostsText',
      '_LavenderTownLittleGirlSoThereAreBelieversText',
      '_LavenderTownLittleGirlHaHaGuessNotText',
    ]);
    expect(getTextHandler('LavenderTown', 1)).toBe(lavenderTownLittleGirlText);
    for (const label of programs(commands)) expect(getTextProgramData().programs[label], label).toBeDefined();
  });
  it.each(['yes', 'no', 'b'] as const)('runs the Little Girl %s branch through the retained text script', path => {
    const deps = scene('LavenderTown');
    const printed: string[] = [];
    const print = vi.spyOn(deps.textBox, 'print').mockImplementation(function (this: TextBox, source, options) {
      if ('program' in source) printed.push(source.program);
      return TextBox.prototype.print.call(this, source, options);
    });
    try {
      initScript(getTextHandler('LavenderTown', 1)!(ctx()));
      let choiceFrames = 0;
      for (let t = 0; t < 1800 && getActiveScript(); t++) {
        const script = getActiveScript()!;
        const command = script.commands[script.index];
        if (command?.type === 'yesNoChoice') choiceFrames++;
        const key = command?.type === 'yesNoChoice' && path === 'b' ? 'b'
          : command?.type === 'yesNoChoice' && path === 'no' && choiceFrames < 30 ? 'down' : 'a';
        vi.mocked(isPassPressed).mockImplementation(button => button === key && t % 4 === 0);
        vi.mocked(isHeld).mockImplementation(button => button === 'a' && t % 4 === 0);
        updateScript(deps, false);
      }
      expect(getActiveScript()).toBeNull();
      expect(printed).toEqual(['_LavenderTownLittleGirlDoYouBelieveInGhostsText',
        path === 'yes' ? '_LavenderTownLittleGirlSoThereAreBelieversText' : '_LavenderTownLittleGirlHaHaGuessNotText']);
    } finally {
      print.mockRestore(); initScript([]);
    }
  });
  it('all migrated builders are free of legacy text and reference extracted programs', () => {
    const flows = [momText(ctx()), momText(ctx('GOT_STARTER')), tvText(ctx()), daisyText(ctx('GOT_POKEDEX')),
      potionSampleScript(false), potionSampleScript(true), gamblerText(ctx()), girlText(ctx()), caterpillarText(), pewterSuperNerdText(),
      buildViridianMartParcelScript(), buildSleepingOldManScript(), buildGymLockedScript(), buildOldMan1Script(), buildOldMan2Script(true, ctx().step)];
    for (const flow of flows) {
      expect(all(flow).map(c => c.type)).not.toContain('text');
      for (const label of programs(flow)) expect(getTextProgramData().programs[label], label).toBeDefined();
    }
  });
  it('censuses every current handler/script NPC and sign as migrated or explicitly deferred', () => {
    const excluded: Record<string, string> = {
      'Route2:1': 'A5b4 pickup', 'Route2:2': 'A5b4 pickup',
      'ViridianForest:2': 'A5b4 trainer', 'ViridianForest:3': 'A5b4 trainer',
      'ViridianForest:4': 'A5b4 trainer', 'ViridianForest:5': 'A5b4 trainer', 'ViridianForest:6': 'A5b4 trainer',
      'ViridianForest:7': 'A5b4 pickup', 'ViridianForest:8': 'A5b4 pickup', 'ViridianForest:9': 'A5b4 pickup',
      'ViridianPokecenter:4': 'Cable club receptionist: link features need a user decision',
      'RockTunnelPokecenter:4': 'Cable club receptionist: link features need a user decision',
      'LavenderPokecenter:4': 'Cable club receptionist: link features need a user decision',
      'PewterPokecenter:4': 'Cable club: user decision',
      'CeladonPokecenter:4': 'Cable club: user decision',
      'MtMoonPokecenter:6': 'Cable club: user decision',
      'CeruleanPokecenter:4': 'Cable club: user decision', 'VermilionPokecenter:4': 'Cable club: user decision',
      // F1 checkpoint-03 reuses Chansey's handler; the existing cable receptionist script remains unregistered.
      'FuchsiaPokecenter:4': 'Cable club script is not registered in the shared port',
      // G1 checkpoint-01 follows the same exclusion for Saffron's cable receptionist.
      'SaffronPokecenter:4': 'Cable club script is not registered in the shared port',
      'IndigoPlateauLobby:5': 'I2 checkpoint-01 cable club receptionist script stays deferred',
      'Route4:3': 'A5b4 pickup',
      'Route4:2': 'A5b4 trainer',
      ...Object.fromEntries(Array.from({ length: 6 }, (_, n) => [`Route24:${n + 2}`, 'A5b4 trainer'])),
      'Route24:8': 'A5b4 pickup',
      ...Object.fromEntries(Array.from({ length: 9 }, (_, n) => [`Route25:${n + 1}`, 'A5b4 trainer'])),
      'Route25:10': 'A5b4 pickup',
      // C1 checkpoint-02: Route 6's six trainers are TRAINER_MAPS trainers (TalkToTrainer headers), not handlers.
      ...Object.fromEntries(Array.from({ length: 6 }, (_, n) => [`Route6:${n + 1}`, 'C1 trainer header'])),
      // Note 249: Route 21's nine trainers are TRAINER_MAPS trainers too (TalkToTrainer headers), not handlers.
      ...Object.fromEntries(Array.from({ length: 9 }, (_, n) => [`Route21:${n + 1}`, 'note 249 trainer header'])),
      // D1 checkpoint-01: Route 10's six trainer pointers use the TRAINER_MAPS header path.
      ...Object.fromEntries(Array.from({ length: 6 }, (_, n) => [`Route10:${n + 1}`, 'D1 trainer header'])),
      // D1 checkpoint-01: Route 9's nine trainer pointers use the TRAINER_MAPS header path.
      ...Object.fromEntries(Array.from({ length: 9 }, (_, n) => [`Route9:${n + 1}`, 'D1 trainer header'])),
      // D1 checkpoint-02: Rock Tunnel's fifteen trainer pointers use the TRAINER_MAPS header path.
      ...Object.fromEntries(Array.from({ length: 7 }, (_, n) => [`RockTunnel1F:${n + 1}`, 'D1 trainer header'])),
      ...Object.fromEntries(Array.from({ length: 8 }, (_, n) => [`RockTunnelB1F:${n + 1}`, 'D1 trainer header'])),
      'Route9:10': 'D1 pickup',
      ...Object.fromEntries(Array.from({ length: 7 }, (_, n) => [`MtMoon1F:${n + 1}`, 'A5b4 trainer'])),
      ...Object.fromEntries(Array.from({ length: 6 }, (_, n) => [`MtMoon1F:${n + 8}`, 'A5b4 pickup'])),
      ...Object.fromEntries(Array.from({ length: 3 }, (_, n) => [`MtMoonB2F:${n + 3}`, 'A5b4 trainer'])),
      'MtMoonB2F:9': 'A5b4 pickup',
      'MtMoonB2F:10': 'A5b4 pickup',
      // C2 checkpoint-02 trainer headers and four pickup handlers use their shared engine paths.
      ...Object.fromEntries(Array.from({ length: 4 }, (_, n) => [`SSAnne1FRooms:${n + 1}`, 'C2 trainer header'])),
      'SSAnne1FRooms:10': 'A5b4 pickup',
      // C2 checkpoint-03: four upper cabin trainers, Snorlax's script, item balls, and two Bow trainers.
      ...Object.fromEntries(Array.from({ length: 4 }, (_, n) => [`SSAnne2FRooms:${n + 1}`, 'C2 trainer header'])),
      'SSAnne2FRooms:6': 'A5b4 pickup', 'SSAnne2FRooms:9': 'A5b4 pickup',
      'SSAnneBow:4': 'C2 trainer header', 'SSAnneBow:5': 'C2 trainer header',
      ...Object.fromEntries(Array.from({ length: 6 }, (_, n) => [`SSAnneB1FRooms:${n + 1}`, 'C2 trainer header'])),
      ...Object.fromEntries(Array.from({ length: 3 }, (_, n) => [`SSAnneB1FRooms:${n + 9}`, 'A5b4 pickup'])),
      ...Object.fromEntries(Array.from({ length: 8 }, (_, n) => [`Route3:${n + 2}`, 'A5b4 trainer'])),
      'PewterGym:2': 'A5b4 trainer',
      'CeruleanGym:2': 'A5b4 trainer', 'CeruleanGym:3': 'A5b4 trainer',
      // C3 checkpoint-05 adds Surge's live handler; the three trainers still use generic headers.
      ...Object.fromEntries(Array.from({ length: 3 }, (_, n) => [`VermilionGym:${n + 2}`, 'C3 generic trainer header'])),
      // D2 checkpoint-03: all six Channelers are handled by TRAINER_MAPS, not story text handlers.
      ...Object.fromEntries(['PokemonTower3F', 'PokemonTower4F'].flatMap(mapName =>
        Array.from({ length: 3 }, (_, n) => [`${mapName}:${n + 1}`, 'D2 generic Channeler trainer header']))),
      'PokemonTower3F:4': 'A5b4 pickup', 'PokemonTower4F:4': 'A5b4 pickup',
      'PokemonTower4F:5': 'A5b4 pickup', 'PokemonTower4F:6': 'A5b4 pickup',
      ...Object.fromEntries(Array.from({ length: 4 }, (_, n) => [`PokemonTower5F:${n + 2}`, 'D2 generic Channeler trainer header'])),
      'PokemonTower5F:6': 'A5b4 pickup',
      ...Object.fromEntries(Array.from({ length: 3 }, (_, n) => [`PokemonTower6F:${n + 1}`, 'D2 generic Channeler trainer header'])),
      'PokemonTower6F:4': 'A5b4 pickup', 'PokemonTower6F:5': 'A5b4 pickup',
      // D4 checkpoint-04: B1F's five trainers use its custom header table, and its two balls use PickUpItemText.
      ...Object.fromEntries(Array.from({ length: 5 }, (_, n) => [`RocketHideoutB1F:${n + 1}`, 'D4 trainer header'])),
      'RocketHideoutB1F:6': 'D4 item pickup', 'RocketHideoutB1F:7': 'D4 item pickup',
      // D4 checkpoint-05: the three B2F/B3F Rockets use the same generic trainer header path.
      'RocketHideoutB2F:1': 'D4 trainer header', 'RocketHideoutB3F:1': 'D4 trainer header',
      'RocketHideoutB3F:2': 'D4 trainer header',
      'RocketHideoutB2F:2': 'D4 item pickup', 'RocketHideoutB2F:3': 'D4 item pickup',
      'RocketHideoutB2F:4': 'D4 item pickup', 'RocketHideoutB2F:5': 'D4 item pickup',
      'RocketHideoutB3F:3': 'D4 item pickup', 'RocketHideoutB3F:4': 'D4 item pickup',
      // D4 checkpoint-06b registers Giovanni; the Rocket is a generic header; all five balls use PickUpItemText.
      'RocketHideoutB4F:4': 'D4 trainer header',
      ...Object.fromEntries(Array.from({ length: 5 }, (_, n) => [`RocketHideoutB4F:${n + 5}`, 'D4 item pickup'])),
      'SafariZoneCenter:1': 'F2 checkpoint-01 Nugget uses the shared item pickup path',
      'WardensHouse:2': 'F2 checkpoint-03 Rare Candy uses the shared item pickup path',
      ...Object.fromEntries([
        ['SafariZoneEast', 4], ['SafariZoneNorth', 2], ['SafariZoneWest', 4],
      ].flatMap(([mapName, count]) => Array.from({ length: count as number }, (_, n) =>
        [`${mapName}:${n + 1}`, 'F2 checkpoint-02 item ball uses the shared pickup path']))),
    };
    for (let textId = 1; textId <= 9; textId++) excluded[`Route8:${textId}`] = 'D3 trainer-header text is handled by trainer battle state';
    for (let textId = 1; textId <= 6; textId++) excluded[`Route16:${textId}`] = 'D3 checkpoint-02 trainer-header text is handled by trainer battle state';
    for (let textId = 2; textId <= 8; textId++) excluded[`Route12:${textId}`] = 'E1 checkpoint-03 Route 12 trainer header is handled by trainer battle state';
    for (const textId of [9, 10]) excluded[`Route12:${textId}`] = 'E1 checkpoint-03 Route 12 item object uses the shared pickup path';
    for (let textId = 1; textId <= 10; textId++) excluded[`Route11:${textId}`] = 'F1 checkpoint-01 Route 11 trainer header is handled by trainer battle state';
    for (let textId = 1; textId <= 10; textId++) excluded[`Route17:${textId}`] = 'F1 checkpoint-04a Route 17 trainer header is handled by trainer battle state';
    for (let textId = 1; textId <= 3; textId++) excluded[`Route18:${textId}`] = 'F1 checkpoint-04b Route 18 trainer header is handled by trainer battle state';
    for (const route of ['Route19', 'Route20'])
      for (let textId = 1; textId <= 10; textId++) excluded[`${route}:${textId}`] = 'H1 checkpoint-01 route trainer header is handled by trainer battle state';
    for (const route of ['Route13', 'Route14', 'Route15'])
      for (let textId = 1; textId <= 10; textId++) excluded[`${route}:${textId}`] = 'F1 checkpoint-02 route trainer header is handled by trainer battle state';
    excluded['Route15:11'] = 'F1 checkpoint-02 TM RAGE uses the shared item pickup path';
    // G1 checkpoint-02a: 13 ordinary trainers and seven item balls use the existing shared engine paths.
    for (const [mapName, lastTrainer, firstItem] of [
      ['SilphCo2F', 5, 6], ['SilphCo3F', 3, 4], ['SilphCo4F', 4, 5], ['SilphCo5F', 5, 6],
    ] as const) {
      for (let textId = mapName === 'SilphCo2F' ? 2 : 2; textId <= lastTrainer; textId++)
        excluded[`${mapName}:${textId}`] = 'G1 checkpoint-02a trainer header is handled by TRAINER_MAPS';
      const lastItem = mapName === 'SilphCo5F' ? 8 : mapName === 'SilphCo4F' ? 7 : mapName === 'SilphCo3F' ? 4 : 5;
      for (let textId = firstItem; textId <= lastItem; textId++)
        excluded[`${mapName}:${textId}`] = 'G1 checkpoint-02a item ball uses the shared pickup path';
    }
    // G1 checkpoint-03: the new floors' trainer headers and item balls use their shared engine paths.
    for (const [mapName, trainers, firstItem, lastItem] of [
      ['SilphCo6F', [6, 7, 8], 9, 10], ['SilphCo7F', [5, 6, 7, 8], 10, 11],
      ['SilphCo8F', [2, 3, 4], 0, -1], ['SilphCo9F', [2, 3, 4], 0, -1],
      ['SilphCo10F', [1, 2], 4, 6],
    ] as const) {
      for (const textId of trainers)
        excluded[`${mapName}:${textId}`] = 'G1 checkpoint-03 trainer header is handled by TRAINER_MAPS';
      for (let textId = firstItem; textId <= lastItem; textId++)
        excluded[`${mapName}:${textId}`] = 'G1 checkpoint-03 item ball uses the shared pickup path';
    }
    excluded['SilphCo11F:5'] = 'G1 checkpoint-04 trainer header is handled by TRAINER_MAPS';
    excluded['CinnabarPokecenter:4'] = 'H2 checkpoint-01 cable club receptionist script stays deferred';
    for (let textId = 2; textId <= 5; textId++) excluded[`FightingDojo:${textId}`] = 'G2 checkpoint-01 Blackbelt trainer header is handled by TRAINER_MAPS';
    for (let textId = 2; textId <= 8; textId++) excluded[`SaffronGym:${textId}`] = 'G2 checkpoint-02 Gym trainer header is handled by TRAINER_MAPS';
    // D3 checkpoint-06: Erika is registered; the seven ordinary Gym trainers use TRAINER_MAPS headers.
    for (let textId = 2; textId <= 8; textId++) excluded[`CeladonGym:${textId}`] = 'D3 generic Gym trainer header';
    for (let textId = 2; textId <= 7; textId++) excluded[`FuchsiaGym:${textId}`] = 'F1 checkpoint-05 generic Gym trainer header';
    // H2 checkpoint-03a: the six trainers are TRAINER_MAPS trainers and the ten items use the shared pickup path. The diaries are plain text.
    for (const [mapName, trainers, items] of [
      ['PokemonMansion1F', [1], [2, 3]], ['PokemonMansion2F', [1], [2]], ['PokemonMansion3F', [1, 2], [3, 4]],
      ['PokemonMansionB1F', [1, 2], [3, 4, 5, 6, 8]],
    ] as const) {
      for (const textId of trainers) excluded[`${mapName}:${textId}`] = 'H2 checkpoint-03a trainer header is handled by TRAINER_MAPS';
      for (const textId of items) excluded[`${mapName}:${textId}`] = 'H2 checkpoint-03a item uses the shared pickup path';
    }
    // I1 checkpoint-01: the eight ordinary Gym trainers use TRAINER_MAPS headers; the REVIVE uses the shared pickup path.
    for (let textId = 2; textId <= 9; textId++) excluded[`ViridianGym:${textId}`] = 'I1 checkpoint-01 trainer header is handled by TRAINER_MAPS';
    excluded['ViridianGym:11'] = 'I1 checkpoint-01 item ball uses the shared pickup path';
    // I1 checkpoint-04a: Victory Road's eleven trainers are TRAINER_MAPS headers and its eight items use the shared pickup path.
    // I1 checkpoint-04b: MOLTRES (2F:6) is a standing row (story/standing_pokemon.ts), so its text is registered, not excluded.
    for (const [mapName, trainers, items] of [
      ['VictoryRoad1F', [1, 2], [3, 4]], ['VictoryRoad2F', [1, 2, 3, 4, 5], [7, 8, 9, 10]], ['VictoryRoad3F', [1, 2, 3, 4], [5, 6]],
    ] as const) {
      for (const textId of trainers) excluded[`${mapName}:${textId}`] = 'I1 checkpoint-04a trainer header is handled by TRAINER_MAPS';
      for (const textId of items) excluded[`${mapName}:${textId}`] = 'I1 checkpoint-04a item uses the shared pickup path';
    }
    for (const mapName of ['LoreleisRoom', 'BrunosRoom', 'AgathasRoom'])
      excluded[`${mapName}:1`] = 'I2 checkpoint-01 trainer header is handled by TRAINER_MAPS';
    // I2 checkpoint-02: Lance's room is a TRAINER_MAPS header (lances_room.ts). The Champion's text 1 is registered, not excluded.
    excluded['LancesRoom:1'] = 'I2 checkpoint-02 trainer header is handled by TRAINER_MAPS';
    const seen: string[] = [];
    for (const file of readdirSync(resolve(dataDir, 'maps'))) {
      const m = map(file.replace(/\.json$/, '')); const calls = getTextProgramData().textPointers[`${m.name}_TextPointers`];
      for (const object of [...m.npcs, ...m.signs]) {
        const call = calls[object.textId! - 1];
        if (call?.call !== 'handler' && call?.call !== 'script') continue;
        const key = `${m.name}:${object.textId}`; seen.push(key);
        const registered = call.call === 'handler' ? getTextHandler(m.name, object.textId) : getTextScript(call.script);
        expect(!!registered !== !!excluded[key], key).toBe(true);
      }
    }
    // C1 checkpoint-01 adds Route5Gate:1 (the guard's drink handler) and UndergroundPathRoute5:1 (the little girl's RICKY trade).
    // C1 checkpoint-02 adds Route6:1-6 (the six trainers, excluded above) and Route6Gate:1 (the guard's talk, registered).
    // C1 checkpoint-03 adds VermilionCity:2, :3 and :7 (Gambler1, the sailor, Jenny), VermilionMart:1 (the clerk's mart script) and
    // VermilionPokecenter:1, :4 and :5 (nurse, cable club, Chansey): 128 + 7 = 135. Machop (:5) is a plain text call here, so it is not counted.
    // C3 checkpoint-04/05 adds VermilionGym:1-5 (Surge's live handler, three generic trainer headers and the Guide): 176 + 5 = 181.
    // C1 checkpoint-04 adds VermilionOldRodHouse:1 (the guru's text_asm handler): 136. The Pidgey (text_far + PlayCry) is a
    // plain text call here, like the Machop, so it is not counted either.
    // C1 checkpoint-05 adds PokemonFanClub:1-5 (the fans, Pokemon and chairman handlers); its receptionist is plain text.
    // Note 249 adds Route21:1-9 (the nine trainer headers, excluded above): 141 + 9 = 150.
    // C2 checkpoint-01 adds SSAnneKitchen:7; checkpoint-02 adds trainer/item handlers; checkpoint-03 adds Snorlax's Pokédex handler.
    // D1 checkpoint-01 adds 19 Route 9/10/Center calls; checkpoint-02 adds 15 trainer headers and LavenderTown's girl handler: 200 + 16 = 216.
    // D2 checkpoint-01 adds eight registered Lavender building calls and defers the receptionist and Mr Fuji: 216 + 10 = 226. D2 checkpoint-02 adds the 2F rival: 226 + 1 = 227; checkpoint-03 adds six generic headers/four pickups, and checkpoint-04 adds seven headers/five pickups (→ 247). D3 checkpoint-01 adds nine Route 8 trainer-header IDs and two gate-talk IDs (→ 258); checkpoint-02 adds eleven counted calls: the TM41 handler, Center nurse/receptionist/Chansey, Diner gift and six Route 16 trainer headers (→ 269).
    // D3 checkpoint-03 adds six Mansion handlers (269 to 275). Checkpoint-04 adds five clerk scripts, TM18, the roof girl and three vending scripts (275 to 285).
    // D3 checkpoint-06 adds CeladonGym text IDs 1-8 (286 -> 294).
    // D4 checkpoint-01 adds six Game Corner handler calls at text IDs 2, 5, 7, 9, 10 and 11 (294 -> 300).
    // D4 checkpoint-02 adds the Prize Room's three prize-list signs at text IDs 3-5 (300 -> 303).
    // D4 checkpoint-04 registers Game Corner's poster sign and counts B1F's seven generic trainer/pickup entries (303 -> 311).
    // D4 checkpoint-05 adds three generic Rocket trainer entries and six item-pickup entries (311 -> 320).
    // D4 checkpoint-06a adds Giovanni/Rocket calls, five B4F item calls and the registered elevator panel (320 -> 328).
    // F1 checkpoint-05 adds Koga, six trainer headers and the guide (421 -> 429).
    // D5 checkpoint-02 adds Tower Fuji's registered text_asm handler; Jessie and James's pointers are bare text_end.
    // E1 checkpoint-02 adds Route16Gate1F guard text and both Gate2F binocular handlers; checkpoint-03 adds the Route12Gate2F gift and two binocular handlers.
    expect(seen).toHaveLength(641); // I2 checkpoint-01 adds the lobby nurse plus its guide/girl and three trainer header rows (632 → 639); checkpoint-02 adds LancesRoom:1 (trainer) and ChampionsRoom:1 (the rival's registered text).
    expect(seen.filter(key => key.startsWith('SilphCo')).sort()).toEqual([
      ...Array.from({ length: 5 }, (_, index) => `SilphCo2F:${index + 1}`),
      ...Array.from({ length: 4 }, (_, index) => `SilphCo3F:${index + 1}`),
      ...Array.from({ length: 7 }, (_, index) => `SilphCo4F:${index + 1}`),
      ...Array.from({ length: 8 }, (_, index) => `SilphCo5F:${index + 1}`),
      ...Array.from({ length: 10 }, (_, index) => `SilphCo6F:${index + 1}`),
      ...Array.from({ length: 11 }, (_, index) => `SilphCo7F:${index + 1}`).filter(key => key !== 'SilphCo7F:9'),
      ...Array.from({ length: 4 }, (_, index) => `SilphCo8F:${index + 1}`),
      ...Array.from({ length: 4 }, (_, index) => `SilphCo9F:${index + 1}`),
      ...Array.from({ length: 6 }, (_, index) => `SilphCo10F:${index + 1}`),
      'SilphCo11F:1', 'SilphCo11F:5',
      'SilphCoElevator:1',
    ].sort());
    expect(seen.filter(key => key.startsWith('Route11:')).sort()).toEqual(
      Array.from({ length: 10 }, (_, index) => `Route11:${index + 1}`).sort());
    expect(seen.filter(key => key.startsWith('Route17:')).sort()).toEqual(
      Array.from({ length: 10 }, (_, index) => `Route17:${index + 1}`).sort());
    expect(seen.filter(key => key.startsWith('Route18:')).sort()).toEqual(['Route18:1', 'Route18:2', 'Route18:3']);
    expect(seen.filter(key => key.startsWith('Route18Gate1F')).sort()).toEqual(['Route18Gate1F:1']);
    expect(seen.filter(key => key.startsWith('Route18Gate2F')).sort()).toEqual([
      'Route18Gate2F:1', 'Route18Gate2F:2', 'Route18Gate2F:3']);
    expect(seen.filter(key => key.startsWith('Daycare'))).toEqual(['Daycare:1']);
    expect(seen.filter(key => key.startsWith('Route12Gate2F')).sort()).toEqual(['Route12Gate2F:1', 'Route12Gate2F:2', 'Route12Gate2F:3']);
    expect(seen.filter(key => key.startsWith('Route11Gate2F')).sort()).toEqual([
      'Route11Gate2F:1', 'Route11Gate2F:2', 'Route11Gate2F:3', 'Route11Gate2F:4']);
    expect(seen.filter(key => key.startsWith('CeladonGym')).sort()).toEqual([
      'CeladonGym:1', 'CeladonGym:2', 'CeladonGym:3', 'CeladonGym:4', 'CeladonGym:5', 'CeladonGym:6', 'CeladonGym:7', 'CeladonGym:8']);
    expect(seen.filter(key => key.startsWith('FuchsiaGym')).sort()).toEqual(
      Array.from({ length: 8 }, (_, index) => `FuchsiaGym:${index + 1}`));
    expect(seen.filter(key => key.startsWith('Vermilion')).sort()).toEqual([
      'VermilionCity:2', 'VermilionCity:3', 'VermilionCity:7',
      'VermilionGym:1', 'VermilionGym:2', 'VermilionGym:3', 'VermilionGym:4', 'VermilionGym:5',
      'VermilionMart:1', 'VermilionOldRodHouse:1', 'VermilionPokecenter:1', 'VermilionPokecenter:4', 'VermilionPokecenter:5']);
    expect(seen.filter(key => key.startsWith('Fuchsia')).sort()).toEqual([
      'FuchsiaCity:19', 'FuchsiaCity:20', 'FuchsiaCity:21', 'FuchsiaCity:22', 'FuchsiaCity:23', 'FuchsiaCity:24',
      'FuchsiaGoodRodHouse:1', 'FuchsiaGym:1', 'FuchsiaGym:2', 'FuchsiaGym:3', 'FuchsiaGym:4', 'FuchsiaGym:5',
      'FuchsiaGym:6', 'FuchsiaGym:7', 'FuchsiaGym:8', 'FuchsiaMart:1', 'FuchsiaPokecenter:1', 'FuchsiaPokecenter:4',
      'FuchsiaPokecenter:5']);
    expect(seen.filter(key => key.startsWith('Saffron') || key.startsWith('MrPsychics')).sort()).toEqual([
      'MrPsychicsHouse:1',
      'SaffronGym:1', 'SaffronGym:2', 'SaffronGym:3', 'SaffronGym:4', 'SaffronGym:5', 'SaffronGym:6', 'SaffronGym:7', 'SaffronGym:8', 'SaffronGym:9',
      'SaffronMart:1', 'SaffronPokecenter:1', 'SaffronPokecenter:4', 'SaffronPokecenter:5',
    ]);
    expect(seen.filter(key => key.startsWith('Cinnabar')).sort()).toEqual([
      'CinnabarGym:1', 'CinnabarGym:2', 'CinnabarGym:3', 'CinnabarGym:4', 'CinnabarGym:5', 'CinnabarGym:6',
      'CinnabarGym:7', 'CinnabarGym:8', 'CinnabarGym:9',
      'CinnabarLabFossilRoom:1', 'CinnabarLabFossilRoom:2', 'CinnabarLabMetronomeRoom:1',
      'CinnabarLabTradeRoom:2', 'CinnabarLabTradeRoom:3',
      'CinnabarMart:1', 'CinnabarPokecenter:1', 'CinnabarPokecenter:4', 'CinnabarPokecenter:5',
    ]);
    expect(seen.filter(key => key.startsWith('SSAnne')).sort()).toEqual([
      'SSAnne2F:2', 'SSAnneCaptainsRoom:1',
      'SSAnne1FRooms:1', 'SSAnne1FRooms:2', 'SSAnne1FRooms:3', 'SSAnne1FRooms:4', 'SSAnne1FRooms:10',
      'SSAnne2FRooms:1', 'SSAnne2FRooms:2', 'SSAnne2FRooms:3', 'SSAnne2FRooms:4', 'SSAnne2FRooms:5',
      'SSAnne2FRooms:6', 'SSAnne2FRooms:9', 'SSAnneBow:4', 'SSAnneBow:5',
      'SSAnneB1FRooms:1', 'SSAnneB1FRooms:2', 'SSAnneB1FRooms:3', 'SSAnneB1FRooms:4', 'SSAnneB1FRooms:5',
      'SSAnneB1FRooms:6', 'SSAnneB1FRooms:9', 'SSAnneB1FRooms:10', 'SSAnneB1FRooms:11', 'SSAnneKitchen:7',
    ].sort());
    expect(seen.filter(key => key.startsWith('PokemonFanClub')).sort()).toEqual([
      'PokemonFanClub:1', 'PokemonFanClub:2', 'PokemonFanClub:3', 'PokemonFanClub:4', 'PokemonFanClub:5']);
    expect(seen.filter(key => key.startsWith('Lavender')).sort()).toEqual([
      'LavenderCuboneHouse:2', 'LavenderMart:1', 'LavenderMart:3', 'LavenderPokecenter:1',
      'LavenderPokecenter:4', 'LavenderPokecenter:5', 'LavenderTown:1',
    ]);
    expect(seen.filter(key => key.startsWith('MrFujisHouse')).sort()).toEqual([
      'MrFujisHouse:1', 'MrFujisHouse:2', 'MrFujisHouse:5',
    ]);
    expect(seen.filter(key => key.startsWith('NameRatersHouse'))).toEqual(['NameRatersHouse:1']);
    expect(seen.filter(key => key.startsWith('PokemonTower')).sort()).toEqual([
      'PokemonTower2F:1', 'PokemonTower3F:1', 'PokemonTower3F:2', 'PokemonTower3F:3', 'PokemonTower3F:4',
      'PokemonTower4F:1', 'PokemonTower4F:2', 'PokemonTower4F:3', 'PokemonTower4F:4', 'PokemonTower4F:5', 'PokemonTower4F:6',
      'PokemonTower5F:2', 'PokemonTower5F:3', 'PokemonTower5F:4', 'PokemonTower5F:5', 'PokemonTower5F:6',
      'PokemonTower6F:1', 'PokemonTower6F:2', 'PokemonTower6F:3', 'PokemonTower6F:4', 'PokemonTower6F:5',
      'PokemonTower7F:3']);
    expect(seen.filter(key => key.startsWith('Route8:')).sort()).toEqual(
      Array.from({ length: 9 }, (_, i) => `Route8:${i + 1}`));
    expect(Object.keys(excluded).every(k => seen.includes(k))).toBe(true);
    expect(getTextHandler('RedsHouse1F', 2)).toBeDefined(); // TV is a hidden event, not a map sign.
  });
  it.each(['branch', 'Mart give order', 'healing jingle'])('detects an in-memory %s mutation', mutation => {
    if (mutation === 'branch') {
      const wrong = girlText({ ...ctx(), hasFlag: () => true });
      expect(() => expect(first(wrong)).toBe('ViridianCityPrintGirlText.HasntHadHisCoffeeYetText')).toThrow();
    } else if (mutation === 'Mart give order') {
      const wrong = buildViridianMartParcelScript(); const give = wrong.splice(8, 1)[0]; wrong.unshift(give);
      expect(() => expect(wrong.map(c => c.type).lastIndexOf('displayClose')).toBeLessThan(wrong.findIndex(c => c.type === 'giveItem'))).toThrow();
    } else {
      const wrong = momText(ctx('GOT_STARTER')).filter(c => c.type !== 'healJingle');
      expect(() => expect(wrong.map(c => c.type)).toContain('healJingle')).toThrow();
    }
  });
});

function scene(name: string): ScriptDeps {
  const gameMap = new GameMap(); gameMap.mapData = map(name);
  const player = new Player(); player.setTilePosition(8, 10);
  const npcs = gameMap.mapData.npcs.map(n => new Npc({ ...n }));
  const textBox = new TextBox({ closeFrames: () => mapCloseFrames(sets, name, { x: player.mapStepX, y: player.mapStepY }), updateSprites: vi.fn() });
  return { gameMap, player, npcs, textBox, playerBag: new Bag(), playerParty: [], restoreMapMusic: vi.fn() };
}

describe('Route 2 trade dialogue', () => {
  beforeAll(async () => { await Promise.all([loadInGameTrades(), loadBattleMoveData()]); });
  beforeEach(() => restoreCompletedTradeFlags());
  it('dispatches the kid through the actual map interaction and leaves the scientist on ordinary text', () => {
    expect(getTextHandler('Route2TradeHouse', 1)).toBeUndefined();
    const deps = scene('Route2TradeHouse');
    const kid = deps.npcs.find(n => n.data.id === 'gameboy_kid')!;
    deps.playerParty.push(createPokemon(35, 10)!);
    const party = structuredClone(deps.playerParty);
    const dex = [getSeenList(), getOwnedList()];
    const random = vi.spyOn(currentOverworldRandom(), 'random');
    const interaction = vi.spyOn(deps.player, 'checkInteraction');
    deps.player.setTilePosition(kid.tileX, kid.tileY + 2);
    deps.player.direction = 'up';
    vi.mocked(isPassPressed).mockImplementation(button => button === 'a');
    const ow = createOverworldState();
    const result = updateOverworld({ ...deps, currentMapName: 'Route2TradeHouse',
      pikachuFollower: new PikachuFollower(), findNpc: id => deps.npcs.find(n => n.data.id === id) }, ow);
    expect(interaction).toHaveReturnedWith({ npc: kid });
    expect(result?.type).toBe('script');
    if (result?.type === 'script') expect(programs(result.commands)[0]).toBe('WannaTrade1Text');
    expect(ow.interactedNpc).toBe(kid);
    expect(deps.textBox.active).toBe(false);
    expect(deps.playerParty).toEqual(party);
    expect([getSeenList(), getOwnedList()]).toEqual(dex);
    expect(getCompletedTradeFlags()).toBe(0);
    expect(random).not.toHaveBeenCalled();
    interaction.mockRestore(); random.mockRestore();
  });
  it.each(['no', 'b', 'cancel', 'wrong', 'correct', 'repeat'] as const)(
    'runs the %s path on the retained display', path => {
      if (path === 'repeat') restoreCompletedTradeFlags(2);
      const deps = scene('Route2TradeHouse');
      deps.playerParty.push(createPokemon(path === 'correct' ? 35 : 25, 10)!);
      const originalParty = structuredClone(deps.playerParty);
      const dex = [getSeenList(), getOwnedList()];
      const random = vi.spyOn(currentOverworldRandom(), 'random');
      let savedScreen: ReturnType<TextBox['saveScreen']> | undefined;
      let savedSnapshot: ReturnType<TextBox['saveScreen']> | undefined;
      let savedRevision: number | undefined;
      const save = vi.spyOn(deps.textBox, 'saveScreen').mockImplementation(function (this: TextBox) {
        savedRevision = this.displayRevision;
        savedScreen = TextBox.prototype.saveScreen.call(this);
        savedSnapshot = structuredClone(savedScreen);
        return savedScreen;
      });
      const restore = vi.spyOn(deps.textBox, 'restoreScreen').mockImplementation(function (this: TextBox, screen) {
        expect(screen).toEqual(savedSnapshot);
        expect(this.displayRevision).toBe(savedRevision);
        TextBox.prototype.restoreScreen.call(this, screen);
        expect(TextBox.prototype.saveScreen.call(this)).toEqual(savedSnapshot);
        expect(this.displaySession).toBe(true);
      });
      const programs: string[] = [];
      const revisions: number[] = [];
      const print = vi.spyOn(deps.textBox, 'print').mockImplementation(function (this: TextBox, source, options) {
        if ('program' in source) programs.push(source.program);
        revisions.push(this.displayRevision);
        if ('program' in source && source.program === 'ConnectCableText') expect(getCompletedTradeFlags()).toBe(2);
        return TextBox.prototype.print.call(this, source, options);
      });
      initScript(getTextHandler('Route2TradeHouse', 2)!({ ...ctx(), party: deps.playerParty }));
      let handoff = false, ended = false, enteredChoice = false, enteredParty = false;
      let yesFrames = 0;
      for (let t = 0; t < 3000 && getActiveScript(); t++) {
        const script = getActiveScript()!;
        const command = script.commands[script.index];
        if (command?.type === 'yesNoChoice') { yesFrames++; enteredChoice = true; }
        if (command?.type === 'fieldPartyChoice') enteredParty = true;
        const key = command?.type === 'yesNoChoice' && path === 'b' ? 'b'
          : command?.type === 'yesNoChoice' && path === 'no' && yesFrames < 30 ? 'down'
          : command?.type === 'fieldPartyChoice' && path === 'cancel' ? 'b' : 'a';
        vi.mocked(isPassPressed).mockImplementation(b => b === key && t % 4 === 0);
        vi.mocked(isHeld).mockImplementation(b => b === 'a' && t % 4 === 0);
        const action = updateScript(deps, false);
        if (action?.type === 'scriptEnded') ended = true;
        if (action?.type === 'restoreTradePartyScreen') { deps.textBox.restoreScreen(action.saved.text); action.finish(); }
        if (action?.type === 'tradeAnimation') { handoff = true; expect(action.pending().selectedSlot).toBe(0); break; }
      }
      const expectedPrograms = path === 'repeat' ? ['AfterTrade1Text'] : ['WannaTrade1Text',
        path === 'no' || path === 'b' || path === 'cancel' ? 'NoTrade1Text'
          : path === 'wrong' ? 'WrongMon1Text' : 'ConnectCableText'];
      expect(programs).toEqual(expectedPrograms);
      expect(enteredChoice).toBe(path !== 'repeat');
      expect(enteredParty).toBe(['cancel', 'wrong', 'correct'].includes(path));
      expect(handoff).toBe(path === 'correct');
      expect(getCompletedTradeFlags()).toBe(path === 'correct' || path === 'repeat' ? 2 : 0);
      expect(deps.playerParty).toEqual(originalParty);
      expect([getSeenList(), getOwnedList()]).toEqual(dex);
      expect(random).toHaveBeenCalledTimes(path === 'correct' ? 1 : 0);
      expect(restore).toHaveBeenCalledTimes(['cancel', 'wrong', 'correct'].includes(path) ? 1 : 0);
      expect(ended).toBe(!handoff);
      expect(getActiveScript() === null).toBe(!handoff);
      expect(new Set(revisions).size).toBe(1);
      if (savedRevision !== undefined) expect(revisions.every(revision => revision === savedRevision)).toBe(true);
      for (const [, options] of print.mock.calls) expect(options?.bindings).toMatchObject({
        inGameTradeGiveMonName: 'CLEFAIRY', inGameTradeReceiveMonName: 'MR.MIME',
      });
      random.mockRestore(); save.mockRestore(); restore.mockRestore(); print.mockRestore(); initScript([]);
    });
  it('keeps TradedForText sound and pause in the extracted continuation', () => {
    expect(getTextProgramData().programs.TradedForText).toEqual(expect.arrayContaining([
      expect.objectContaining({ op: 'sound' }), expect.objectContaining({ op: 'pause' }),
    ]));
  });

});

describe('Cinnabar trade dialogue through the script host', () => {
  beforeAll(async () => { await Promise.all([loadInGameTrades(), loadBattleMoveData()]); });
  it.each([7, 8] as const)('drives all failure and repeat branches for row %i', index => {
    const set = index === 7 ? 2 : 3;
    const firstLines: Record<string, string> = set === 2
      ? { WannaTrade: 'Hello there! Do', NoTrade: 'Well, if you', WrongMon: "Hmmm? This isn't",
          AfterTrade: 'Hello there! Your' }
      : { WannaTrade: 'Hi! Do you have', NoTrade: "That's too bad.", WrongMon: '...This is no',
          AfterTrade: 'How is my old' };
    const data = getTextProgramData().programs;
    for (const [name, line] of Object.entries(firstLines)) {
      const ops = data[`_${name}${set}Text`];
      expect(ops?.[0]).toMatchObject({ op: 'text' });
      expect(ops[0].op === 'text' ? ops[0].text.split('\n')[0].replace(/<DONE>$/, '') : null).toBe(line);
    }
    for (const path of ['no', 'b', 'cancel', 'wrong', 'repeat'] as const) {
      restoreCompletedTradeFlags(path === 'repeat' ? 1 << index : 0);
      const deps = scene('Route2TradeHouse');
      deps.playerParty.push(createPokemon(25, 10)!);
      const before = structuredClone(deps.playerParty), dex = [getSeenList(), getOwnedList()];
      const random = vi.spyOn(currentOverworldRandom(), 'random');
      const printed: string[] = [];
      const spy = vi.spyOn(deps.textBox, 'print').mockImplementation(function (this: TextBox, source, options) {
        if ('program' in source) printed.push(source.program);
        return TextBox.prototype.print.call(this, source, options);
      });
      initScript(tradeDialogue(index, deps.playerParty));
      let choiceFrames = 0, enteredParty = false, handoff = false;
      for (let t = 0; t < 3000 && getActiveScript(); t++) {
        const command = getActiveScript()!.commands[getActiveScript()!.index];
        if (command?.type === 'yesNoChoice') choiceFrames++;
        if (command?.type === 'fieldPartyChoice') enteredParty = true;
        const key = command?.type === 'yesNoChoice' && path === 'b' ? 'b'
          : command?.type === 'yesNoChoice' && path === 'no' && choiceFrames < 30 ? 'down'
          : command?.type === 'fieldPartyChoice' && path === 'cancel' ? 'b' : 'a';
        vi.mocked(isPassPressed).mockImplementation(button => button === key && t % 4 === 0);
        vi.mocked(isHeld).mockImplementation(button => button === 'a' && t % 4 === 0);
        const action = updateScript(deps, false);
        if (action?.type === 'restoreTradePartyScreen') { deps.textBox.restoreScreen(action.saved.text); action.finish(); }
        if (action?.type === 'tradeAnimation') { handoff = true; break; }
      }
      expect(handoff).toBe(false);
      expect(getActiveScript()).toBeNull();
      expect(enteredParty).toBe(path === 'cancel' || path === 'wrong');
      expect(printed).toEqual(path === 'repeat' ? [`AfterTrade${set}Text`] : [
        `WannaTrade${set}Text`, `${path === 'wrong' ? 'WrongMon' : 'NoTrade'}${set}Text`,
      ]);
      expect(deps.playerParty).toEqual(before);
      expect([getSeenList(), getOwnedList()]).toEqual(dex);
      expect(getCompletedTradeFlags()).toBe(path === 'repeat' ? 1 << index : 0);
      expect(random).not.toHaveBeenCalled();
      random.mockRestore(); spy.mockRestore(); initScript([]);
    }
  });
});
describe('small handler frame/side-effect contracts', () => {
  it.each([
    ['PewterNidoranHouse', 1, 3, 32],
    ['ViridianNicknameHouse', 3, 5, 59],
    ['ViridianPokecenter', 5, 0x28, 46],
    ['PewterPokecenter', 6, 0x28, 46],
  ] as const)('%s text %i waits for a field cry after printing', async (map, textId, species, duration) => {
    vi.stubGlobal('window', { addEventListener() {} });
    const audio = await vi.importActual<typeof import('../audio')>('../audio');
    const resume = vi.spyOn(GBSynthesizer.prototype, 'resume').mockResolvedValue();
    await audio.resumeAudio();
    await audio.preloadCry(species);
    audio.stopMusic();
    vi.mocked(isSoundFinished).mockImplementation(audio.isSoundFinished);
    vi.mocked(playCry).mockImplementation(audio.playCry);
    const deps = scene(map);
    try {
      initScript(getTextHandler(map, textId)!(ctx()));
      for (let i = 0; i < 400 && !vi.mocked(playCry).mock.calls.length; i++) updateScript(deps, false);
      expect(playCry).toHaveBeenCalledExactlyOnceWith(species);
      expect(deps.textBox.isTextComplete).toBe(true);
      expect(deps.textBox.isWaitingForInput).toBe(false);
      const before = vi.mocked(readJoypad).mock.calls.length;
      for (let i = 0; i < duration; i++) {
        expect(deps.textBox.isWaitingForInput).toBe(false);
        expect(vi.mocked(readJoypad).mock.calls.length).toBe(before);
        audio.updateMusicCTimes(1);
        updateScript(deps, false);
      }
      expect(deps.textBox.isWaitingForInput).toBe(true);
    } finally {
      initScript([]);
      vi.mocked(isSoundFinished).mockImplementation(() => true);
      resume.mockRestore();
    }
  });
  it.each([
    ['Mom', 'RedsHouse1F', () => momText(ctx()), 23, 9],
    ['TV', 'RedsHouse1F', () => tvText({ ...ctx(), facing: 'down' }), 23, 9],
    ['Daisy', 'BluesHouse', () => daisyText(ctx()), 23, 9],
    ['Route1', 'Route1', () => potionSampleScript(true), 23, 23],
    ['Mart', 'ViridianMart', () => buildViridianMartParcelScript().slice(0, 3), 20, 13],
    ['Gambler', 'ViridianCity', () => gamblerText(ctx()), 23, 23],
    ['Girl', 'ViridianCity', () => girlText(ctx()), 23, 23],
    ['Sleepy', 'ViridianCity', () => buildSleepingOldManScript().slice(0, 3), 23, 23],
    ['OldMan2', 'ViridianCity', () => getTextHandler('ViridianCity', 8)!(ctx('COMPLETED_CATCH_TRAINING')), 23, 23],
  ] as const)('%s has source first-write and close timing', (_name, name, build, glyph, cost) => {
    const deps = scene(name); initScript(build()); updateScript(deps, false);
    let firstRead = -1, closeStart = -1, closeEnd = -1;
    for (let t = 1; t < 1600 && getActiveScript(); t++) {
      vi.mocked(isHeld).mockImplementation(b => b === 'b' && t % 2 === 0 && deps.textBox.isWaitingForInput);
      const reads = vi.mocked(syncJoypadRead).mock.calls.length; updateScript(deps, false);
      if (firstRead < 0 && vi.mocked(syncJoypadRead).mock.calls.length > reads) firstRead = t;
      if (closeStart < 0 && deps.textBox.closing) closeStart = t;
      if (closeStart >= 0 && !deps.textBox.active && closeEnd < 0) closeEnd = t;
    }
    expect(firstRead).toBe(glyph); expect(closeEnd - closeStart).toBe(cost); expect(getActiveScript()).toBeNull();
  });
  it.each([false, true])('Daisy preserves give/hide/flag order and bag-full branch (full=%s)', full => {
    const deps = scene('BluesHouse');
    if (full) deps.playerBag.items = Array.from({ length: 20 }, (_, i) => ({ id: `ITEM_${i}`, count: 1 }));
    initScript(daisyText(ctx('GOT_POKEDEX'))); updateScript(deps, false);
    let given = -1, flagged = -1;
    for (let t = 1; t < 1600 && getActiveScript(); t++) {
      vi.mocked(isHeld).mockImplementation(b => b === 'b' && t % 2 === 0 && deps.textBox.isWaitingForInput);
      updateScript(deps, false);
      if (deps.playerBag.getCount('TOWN_MAP') && given < 0) {
        given = t; expect(isToggledOff(TOGGLE.TOWN_MAP)).toBe(true); expect(hasFlag('GOT_TOWN_MAP')).toBe(false);
      }
      if (hasFlag('GOT_TOWN_MAP') && flagged < 0) flagged = t;
    }
    expect(deps.playerBag.getCount('TOWN_MAP')).toBe(full ? 0 : 1);
    expect(full ? given === -1 && flagged === -1 : given > 23 && flagged > given).toBe(true);
    expect(toggleChanges()).toEqual({ hidden: full ? [] : [TOGGLE.TOWN_MAP], shown: [] });
  });
  it('dispatches Mom from text ID at talk time and leaves her generated dialogue unchanged', () => {
    const deps = scene('RedsHouse1F'); const mom = deps.npcs[0]; const original = mom.data.dialogue;
    applyStoryNpcState('RedsHouse1F', deps.npcs); expect(mom.data.dialogue).toBe(original);
    vi.spyOn(deps.player, 'checkInteraction').mockReturnValue({ npc: mom });
    const result = updateOverworld({ ...deps, currentMapName: 'RedsHouse1F', pikachuFollower: new PikachuFollower(), findNpc: () => mom }, createOverworldState());
    expect(result?.type).toBe('script'); if (result?.type !== 'script') throw new Error('Expected script');
    expect(first(result.commands)).toBe('RedsHouse1FPrintMomText.WakeUpText');
  });
  it('routes both TV sides to the registry from the actual hidden-event coordinates', () => {
    const deps = scene('RedsHouse1F'); vi.mocked(isPassPressed).mockImplementation(b => b === 'a');
    deps.player.setTilePosition(6, 4); deps.player.direction = 'up';
    expect(deps.player.checkInteraction(deps.gameMap, [])).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
    deps.player.setTilePosition(6, 0); deps.player.direction = 'down';
    expect(deps.player.checkInteraction(deps.gameMap, [])).toEqual({ scriptId: 'REDSHOUSE1F_TV' });
  });
  it('Mom really restores HP/status/PP after the rest text and before looking great', async () => {
    const deps = scene('RedsHouse1F'); const mon = createPokemon('Pikachu', 5)!;
    mon.currentHp = 1; mon.status = 'PSN'; mon.moves[0].pp = 0; deps.playerParty.push(mon);
    let blackoutMap = 'ViridianCity';
    const recordBlackout = vi.fn(() => { blackoutMap = 'PalletTown'; });
    initScript(momText({ ...ctx('GOT_STARTER'), onHeal: recordBlackout })); updateScript(deps, false);
    for (let t = 1; t < 1600 && getActiveScript(); t++) {
      vi.mocked(isHeld).mockImplementation(b => b === 'b' && t % 2 === 0 && deps.textBox.isWaitingForInput);
      updateScript(deps, false); await Promise.resolve();
    }
    expect(mon.currentHp).toBe(mon.maxHp); expect(mon.status).toBeNull(); expect(mon.moves[0].pp).toBe(mon.moves[0].maxPp);
    expect(deps.restoreMapMusic).toHaveBeenCalledOnce(); expect(getActiveScript()).toBeNull();
    expect(recordBlackout).not.toHaveBeenCalled(); expect(blackoutMap).toBe('ViridianCity');
  });
});

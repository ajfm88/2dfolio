import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { window: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } }));
import * as audio from './audio';
import { joyIgnore } from './input/joy_ignore';
import { getWalkBikeSurfState, setWalkBikeSurfState } from './overworld/bicycle';
import { isNextTileShoreOrWater } from './overworld/field_fishing';
import { getActiveScript } from './script/script_controller';
import { frameNow, gameLoopFrame, host, loadMainBattleRig, mon, output, resetMainBattleRig, tick, world } from './test/main_battle_rig';
import { step } from './test/route7_route8_test_helpers';
import { TextBox } from './text/textbox';

const at = () => [host.gameMap.mapData?.name, host.player.mapStepX, host.player.mapStepY] as const;
const text = () => host.textBox.active ? host.textBox.saveScreen().buffer.join('').replace(/\s+/g, ' ') : '';
const programs: string[] = [];
const opened: number[] = [];
const originalOpen = TextBox.prototype.open;
const originalPrint = TextBox.prototype.print;
let prints: ReturnType<typeof vi.spyOn>;

function resetTrace(): void { programs.length = 0; opened.length = 0; prints.mockClear(); }
async function startTalk(): Promise<void> {
  for (let i = 0; i < 80; i++) {
    tick(); tick(['a']);
    if (host.textBox.active || getActiveScript()) return;
    tick();
  }
  throw new Error(`house text failed to start at ${at().join(',')} facing ${host.player.direction}`);
}
function tapA(): void {
  while (frameNow() % 4) tick();
  tick(['a']); tick(); tick(); tick();
}
async function closeOnce(): Promise<void> {
  tapA();
  for (let i = 0; i < 150 && (host.textBox.active || getActiveScript() || joyIgnore() !== 'none'); i++) tick();
  expect([host.state, host.textBox.active, getActiveScript(), joyIgnore()]).toEqual(['overworld', false, null, 'none']);
}
async function approach(x: number, y: number, facing: 'up' | 'down' | 'left' | 'right', program: string,
  words: string, frames: number, expectedPresses = 1): Promise<void> {
  await world('SummerBeachHouse', x, y, [mon()]);
  if (program.includes('Pikachu')) {
    const pikachu = host.overworldDeps().npcs.find(npc => npc.data.id === 'pikachu')!;
    for (let i = 0; i < 4000 && (pikachu.mapStepY !== y || pikachu.movement.isMoving); i++) tick();
    expect([pikachu.mapStepX, pikachu.mapStepY, pikachu.movement.isMoving]).toEqual([5, y, false]);
  }
  host.player.direction = facing; resetTrace();
  const beforePixels = output.pixels.slice();
  await startTalk();
  gameLoopFrame();
  expect(output.pixels).not.toEqual(beforePixels);
  let lastLetterFrame: number | undefined, cryStartFrame: number | undefined, cryEndFrame: number | undefined;
  if (program.includes('Pikachu')) {
    const cryId = 0x41; // GetCryData($54): CRY_SFX_START $14 + base 15 * 3.
    for (let i = 0; i < 120 && !host.textBox.isWaitingForInput; i++) {
      tick();
      if (lastLetterFrame === undefined && text().toLowerCase().includes('pikaa')) lastLetterFrame = frameNow();
      if (cryStartFrame === undefined && [5, 6, 7, 8].some(channel => audio.channelSoundId(channel as 5 | 6 | 7 | 8) === cryId))
        cryStartFrame = frameNow();
      if (cryStartFrame !== undefined && cryEndFrame === undefined
        && ![5, 6, 7, 8].some(channel => audio.channelSoundId(channel as 5 | 6 | 7 | 8) === cryId)) cryEndFrame = frameNow();
    }
    expect([lastLetterFrame! - opened[0]! + 3, cryStartFrame! - opened[0]! + 3, cryEndFrame! - opened[0]! + 3])
      .toEqual([33, 34, 82]);
  } else {
    for (let i = 0; i < 300 && !host.textBox.isWaitingForInput; i++) tick();
  }
  expect(host.textBox.isWaitingForInput, `${program}: ${text()}`).toBe(true);
  expect([programs[programs.length - 1], text().toLowerCase().includes(words.toLowerCase())]).toEqual([program, true]);
  expect(text()).not.toContain('▼');
  if (!program.includes('Pikachu')) {
    const elapsed = frameNow() - opened[0]! + 2;
    expect(elapsed, program).toBe(frames);
  }
  for (let press = 0; press < expectedPresses; press++) await closeOnce();
  expect([getWalkBikeSurfState(), joyIgnore(), getActiveScript()]).toEqual([0, 'none', null]);
}

beforeAll(() => loadMainBattleRig());
beforeEach(() => {
  resetMainBattleRig(); setWalkBikeSurfState(0);
  vi.spyOn(TextBox.prototype, 'open').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['open']>) {
    if (this === host.textBox) opened.push(frameNow());
    return originalOpen.apply(this, args);
  });
  prints = vi.spyOn(TextBox.prototype, 'print').mockImplementation(function (this: TextBox, ...args: Parameters<TextBox['print']>) {
    const source = args[0];
    if (this === host.textBox && source && typeof source === 'object' && 'program' in source && typeof source.program === 'string')
      programs.push(source.program);
    return originalPrint.apply(this, args);
  });
});
afterEach(() => { setWalkBikeSurfState(0); host.reset(); vi.restoreAllMocks(); });

it('enters on both Route19 approaches and exits from both house mats without restarting routes3', async () => {
  const sfx = vi.spyOn(audio, 'playSFX'); const names = () => sfx.mock.calls.map(([name]) => name);
  for (const [x, y, facing] of [[5, 10, 'up'], [6, 9, 'left']] as const) {
    await world('Route19', x, y, [mon()]);
    await audio.preloadMusic('routes3'); audio.playDefaultMusic('routes3');
    for (let i = 0; i < 8; i++) tick();
    const before = audio.getBattleAudioEngines().music.getChannel(1);
    host.player.direction = facing; sfx.mockClear(); await step(facing);
    expect([at(), names()]).toEqual([['SummerBeachHouse', 2, 7], ['go_inside']]);
    expect([host.pikachuFollower.visible, host.pikachuFollower.mapStepX, host.pikachuFollower.mapStepY]).toEqual([true, 3, 7]);
    expect(audio.getBattleAudioEngines().music.getChannel(1)).toBe(before);
    expect([host.state, getActiveScript(), joyIgnore()]).toEqual(['overworld', null, 'none']);
    sfx.mockClear(); await step('down');
    expect([at(), names()]).toEqual([['Route19', 5, 10], ['collision', 'go_outside']]); // the bump into the map's edge, then the door
    expect(audio.getBattleAudioEngines().music.getChannel(1)).toBe(before);
    expect([host.state, getActiveScript(), joyIgnore()]).toEqual(['overworld', null, 'none']);
  }
  await world('SummerBeachHouse', 3, 7, [mon()]); await step('down');
  expect(at()).toEqual(['Route19', 5, 10]);
  expect(isNextTileShoreOrWater('BEACH_HOUSE', 0x14)).toBe(false);
});

it('shows each of the six exact extracted house texts from all listed facing squares at FAST frame counts', async () => {
  await approach(2, 4, 'up', 'SummerBeachHouseSurfinDudeText.SurfinDudeText4', 'dogs and burgers on special today!', 55);
  await approach(3, 3, 'left', 'SummerBeachHouseSurfinDudeText.SurfinDudeText4', 'dogs and burgers on special today!', 55);
  await approach(2, 2, 'down', 'SummerBeachHouseSurfinDudeText.SurfinDudeText4', 'dogs and burgers on special today!', 55);
  await approach(3, 1, 'up', 'SummerBeachHousePoster1Text.SummerBeachHousePoster1Text2', '30 years of waves!', 52);
  await approach(7, 1, 'up', 'SummerBeachHousePoster2Text.SummerBeachHousePoster2Text2', 'summer beach house', 56);
  await approach(11, 1, 'up', 'SummerBeachHousePoster3Text.SummerBeachHousePoster3Text2', 'the sea unites', 51);
  await approach(12, 1, 'right', 'SummerBeachHousePrinterText.SummerBeachHousePrinterText1', "it's some sort of a machine", 50);
  await approach(13, 2, 'up', 'SummerBeachHousePrinterText.SummerBeachHousePrinterText1', "it's some sort of a machine", 50);
  await approach(4, 4, 'right', 'SummerBeachHousePikachuText.SummerBeachHousePikachuText', 'PIKAA', 33);
});

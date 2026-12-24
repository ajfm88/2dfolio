// E2 checkpoint-02b close-out (note 355 §16): the field evolution's cleared screen, as rendered pixels.
// EvolutionAfterBattle blanks rows 0-11 before EvolveMon (ClearScreenArea 12 x 20) and the whole screen
// after IntoText (ClearScreen); the party menu underneath must not show through either (home/copy2.asm:173-188, 226-239).
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { host, loadMainBattleRig, resetMainBattleRig, world, until, frameNow, output, tick } from './test/main_battle_rig';
import { setBattleAndStartSavedMenuItem } from './list_state';
import { createPokemon } from './battle';
import type { GameButton } from './core';

interface FieldEvolutionView { readonly screen: { paletteName(index: number): string }; readonly blankRows: number }
const view = (): FieldEvolutionView | null => (host as unknown as { fieldEvolutionView: FieldEvolutionView | null }).fieldEvolutionView;
const bagMenu = (): { stoneEvolutionVisible: boolean; medicineOpen: boolean; renderMedicine(): void } =>
  (host as unknown as { bagMenu: { stoneEvolutionVisible: boolean; medicineOpen: boolean; renderMedicine(): void } }).bagMenu;

beforeAll(async () => { await loadMainBattleRig(); });
beforeEach(() => {
  resetMainBattleRig();
  let saved: string | null = null;
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } });
});
afterEach(() => { host.reset(); vi.restoreAllMocks(); });

/** drawUiLayer's item_menu case with the medicine's party showing: renderMedicine, then the text box. */
function renderMedicineFrame(): Uint8ClampedArray {
  bagMenu().renderMedicine();
  host.textBox.render();
  return output.pixels as Uint8ClampedArray;
}
const pixel = (pixels: Uint8ClampedArray, x: number, y: number) => Array.from(pixels.slice((y * 160 + x) * 4, (y * 160 + x) * 4 + 3)).join(',');
/** Pixels in rows [top, bottom) that differ from the screen's top-left pixel, skipping the 7 x 7 picture at tile (7,2). */
function strayPixels(pixels: Uint8ClampedArray, top: number, bottom: number, skipPicture: boolean): number {
  const background = pixel(pixels, 0, 0);
  let stray = 0;
  for (let y = top; y < bottom; y++) for (let x = 0; x < 160; x++) {
    if (skipPicture && x >= 56 && x < 112 && y >= 16 && y < 72) continue;
    if (pixel(pixels, x, y) !== background) stray++;
  }
  return stray;
}

it('a field stone evolution shows a blank top 12 rows through the movie and a blank screen through ClearScreen', async () => {
  const nidorino = createPokemon('NIDORINO', 23)!;
  nidorino.moves = [{ id: 'TACKLE', pp: 35, maxPp: 35 }];
  await world('Route1', 5, 5, [nidorino]);
  host.bag.items = [{ id: 'MOON_STONE', count: 1 }];
  setBattleAndStartSavedMenuItem(2); // ITEM
  host.openStartMenu();
  const press = (): GameButton[] => frameNow() % 6 === 0 ? ['a'] : [];
  until(() => bagMenu().stoneEvolutionVisible, press, 3000);

  // The movie: PAL_BLACK is installed after the 80 frames, with the old picture up and the swaps to come.
  until(() => view()?.screen.paletteName(0) === 'PAL_BLACK', () => [], 3000);
  expect(view()!.blankRows).toBe(12);
  let pixels = renderMedicineFrame();
  expect(strayPixels(pixels, 0, 96, true)).toBe(0); // no party-menu names, levels or HP bars around the picture
  let picture = 0;
  for (let y = 16; y < 72; y++) for (let x = 56; x < 112; x++) if (pixel(pixels, x, y) !== pixel(pixels, 0, 0)) picture++;
  expect(picture).toBeGreaterThan(0); // the flipped picture itself is drawn
  expect(strayPixels(pixels, 96, 144, false)).toBeGreaterThan(0); // rows 12-17 keep the text box

  // ClearScreen after IntoText's 40 frames: its Delay3 carries the three BG thirds, then all 18 rows are blank,
  // the party menu's text-box border included.
  until(() => view()?.blankRows === 18, () => [], 3000);
  for (let frame = 0; frame < 3; frame++) tick();
  pixels = renderMedicineFrame();
  expect(strayPixels(pixels, 0, 144, false)).toBe(0);

  // LearnMoveFromLevelUp's THRASH (Nidoking, level 23) loads its window asynchronously: await each frame.
  for (let frame = 0; frame < 3000 && bagMenu().medicineOpen; frame++) { tick(press()); await Promise.resolve(); }
  expect(bagMenu().medicineOpen).toBe(false);
  expect(host.playerParty[0].species.name).toBe('Nidoking');
});

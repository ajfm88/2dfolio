// pret b452f2ab engine/battle/animations.asm:1322-1379,2654-2775; note 203 §28.
import type { BattleState } from './battle_state';
import type { BattleScreen } from './battle_screen';
import type { Program } from './battle_menu_context';
import { delayFrames } from './battle_menu_context';
import type { BattleAnimationData } from '../rom/extractors/battle_animations';
import { BattleUnsupportedState } from './battle_move_data';
import type { PicVariantHost } from './battle_pic_variants';
import { animationHideMonPic, animationShowMonPic } from './battle_pic_variants';

const H_SCX = 0xffae, H_WY = 0xffb0, H_AUTO_BG_TRANSFER_DEST = 0xffbc;
const W_TEMP_SCX = 0xcd3d, W_BASE_COORD_X = 0xd080, W_BASE_COORD_Y = 0xd081, W_BATTLE_OBJ_PAL_ID = 0xdef4;

export interface EnemyHudShakeHost {
  screen: BattleScreen;
  pictures?: Pick<PicVariantHost, 'screen' | 'tileIdLists'>;
  animations: BattleAnimationData;
  saveScreenTilesToBuffer1?: () => void;
  loadScreenTilesFromBuffer1?: () => void;
}

/** BattleAnimWriteOAMEntry: E is advanced before Y is stored; both palette tests use the adjusted coordinates. */
export function battleAnimWriteOamEntry(state: BattleState, screen: BattleScreen, index: number, e: number, d: number): number {
  const y = (e + 8) & 0xff;
  state.mem[W_BATTLE_OBJ_PAL_ID] = 1;
  if (y >= 40) state.mem[W_BATTLE_OBJ_PAL_ID] = (state.mem[W_BATTLE_OBJ_PAL_ID] + 1) & 0xff;
  const x = state.mem[W_BASE_COORD_X];
  if (x >= 88) state.mem[W_BATTLE_OBJ_PAL_ID] = (state.mem[W_BATTLE_OBJ_PAL_ID] + 2) & 0xff;
  screen.setOam(index, { y, x, tile: d & 0xff, attributes: state.mem[W_BATTLE_OBJ_PAL_ID] });
  return y;
}

/** ShakeEnemyHUD_WritePlayerMonPicOAM: seven columns, with five top-row entries in each column. */
export function shakeEnemyHudWritePlayerMonPicOam(state: BattleState, screen: BattleScreen): void {
  state.mem[W_BASE_COORD_X] = 0x10;
  state.mem[W_BASE_COORD_Y] = 0x30;
  let d = 0, slot = 0;
  for (let column = 0; column < 7; column++) {
    let e = state.mem[W_BASE_COORD_Y];
    for (let row = 0; row < 5; row++) {
      e = battleAnimWriteOamEntry(state, screen, slot++, e, d);
      d = (d + 1) & 0xff;
    }
    if (column < 6) {
      d = (d + 2) & 0xff;
      state.mem[W_BASE_COORD_X] = (state.mem[W_BASE_COORD_X] + 8) & 0xff;
    }
  }
}

function setDestination(state: BattleState, screen: BattleScreen, destination: 0x9800 | 0x9b20 | 0x9c00): void {
  state.mem[H_AUTO_BG_TRANSFER_DEST + 1] = destination >> 8;
  state.mem[H_AUTO_BG_TRANSFER_DEST] = destination & 0xff;
  screen.transferDestination = destination === 0x9800 ? 0x98 : destination === 0x9c00 ? 0x9c : 0x9b20;
}

function* copyTileMapToVram(state: BattleState, screen: BattleScreen, destination: 0x9800 | 0x9b20 | 0x9c00): Program {
  setDestination(state, screen, destination);
  yield* delayFrames(3);
}

function* copyBackPicToSprites(screen: BattleScreen): Program {
  for (const _ of screen.copyBackPictureToSprites()) { void _; yield 'serviced'; }
}

function clearSprites(screen: BattleScreen): void {
  for (let slot = 0; slot < 40; slot++) screen.setOam(slot, { y: 0, x: 0, tile: 0, attributes: 0 });
}

function* shakeBg(state: BattleState): Program {
  state.mem[W_TEMP_SCX] = state.mem[H_SCX];
  for (let cycle = 0; cycle < 8; cycle++) {
    state.mem[H_SCX] = (state.mem[W_TEMP_SCX] + 2) & 0xff;
    yield* delayFrames(2);
    state.mem[H_SCX] = (state.mem[W_TEMP_SCX] - 2) & 0xff;
    yield* delayFrames(2);
  }
  state.mem[H_SCX] = state.mem[W_TEMP_SCX];
}

/** AnimationShakeEnemyHUD ($E4; $E3 shares the same routine). The CGB battle path takes 67 frames. */
export function* animationShakeEnemyHUD(state: BattleState, host: EnemyHudShakeHost): Program {
  const { screen } = host;
  const pictures = host.pictures;
  const saveBuffer = host.saveScreenTilesToBuffer1, loadBuffer = host.loadScreenTilesFromBuffer1;
  if (!saveBuffer || !loadBuffer) throw new BattleUnsupportedState('enemy HUD shake needs the battle Buffer 1 owner');
  if (!pictures || pictures.screen !== screen) throw new BattleUnsupportedState('enemy HUD shake needs the session picture owner');
  const packet = host.animations.tables.bgMapAttributes?.shakeEnemyHud;
  const battlePacket = host.animations.tables.bgMapAttributes?.battle;
  if (!packet || !battlePacket) throw new BattleUnsupportedState('enemy HUD shake needs extracted BG attribute packets');

  screen.bindWindowRegisters({
    get wy() { return state.mem[H_WY]; },
    get disabled() { return state.mem[0xd09f]; },
    get scx() { return state.mem[H_SCX]; },
  });

  yield* copyBackPicToSprites(screen); // CopyVideoData: 49 tiles, 8 per serviced frame.
  state.mem[H_SCX] = 0;
  yield* copyTileMapToVram(state, screen, 0x9800);
  state.mem[H_WY] = 144;
  yield* copyTileMapToVram(state, screen, 0x9b20);
  yield* screen.loadBgMapAttributes(packet); // c=13; two held frames, no Delay3.

  state.mem[H_WY] = 56;
  shakeEnemyHudWritePlayerMonPicOam(state, screen);
  yield* copyTileMapToVram(state, screen, 0x9800);
  animationHideMonPic(state, screen);
  yield* delayFrames(3); // AnimationHideMonPic + Delay3.

  yield* shakeBg(state); // d=2, e=8; hSCX changes are latched only by serviced VBlanks.

  yield* animationShowMonPic(state, screen, pictures.tileIdLists); // CopyPicTiles and its Delay3.

  clearSprites(screen);
  state.mem[H_WY] = 144;
  yield* copyTileMapToVram(state, screen, 0x9c00);
  yield* screen.loadBgMapAttributes(battlePacket); // c=11; restore both battle maps.
  state.mem[H_WY] = 0;
  saveBuffer();
  yield* copyTileMapToVram(state, screen, 0x9800);
  loadBuffer(); // LoadScreenTilesFromBuffer1 re-enables automatic BG transfer.
  yield* copyTileMapToVram(state, screen, 0x9c00);
}


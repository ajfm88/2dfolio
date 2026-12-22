// pret engine/battle/ghost_marowak_anim.asm and engine/overworld/healing_machine.asm:78-89.
import { RESTLESS_SOUL, W_SPRITE_FLIPPED, type BattleState } from './battle_state';
import type { BattleScreen } from './battle_screen';
import type { PicVariantHost } from './battle_pic_variants';
import { PIC_VARIANT, changeMonPic } from './battle_pic_variants';
import { delayFrames, type Program } from './battle_menu_context';
import { textBgTransfer } from '../text/bg_transfer';

const OAM_PAL1_HIGH_PALS = 0x14;
const BG_TRANSFER = 0xffba;

function setAutoBGTransfer(state: BattleState, screen: BattleScreen, enabled: boolean): void {
  state.mem[BG_TRANSFER] = Number(enabled);
  textBgTransfer.enabled = enabled;
  screen.bindAutoBGTransferRegister(value => { state.mem[BG_TRANSFER] = Number(value); });
}

/** ghost_marowak_anim.asm: CopyMonPicFromBGToSpriteVRAM, including its 6×6 shadow-OAM layout. */
function* copyFrontPictureToSprite(screen: BattleScreen): Program {
  for (const _ of screen.copyFrontPictureToSprites()) { void _; yield 'serviced'; }
  let tile = 8;
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 6; row++) {
      screen.setOam(col * 6 + row, {
        y: 24 + row * 8, x: 0x70 + col * 8, tile: tile++, attributes: OAM_PAL1_HIGH_PALS,
      });
    }
    tile++;
  }
}

function clearSprites(screen: BattleScreen): void {
  for (let slot = 0; slot < 40; slot++) screen.setOam(slot, { y: 0, x: 0, tile: 0, attributes: 0 });
}

function clearGhostBackground(screen: BattleScreen): void {
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) screen.put(12 + x, y, ' ');
}

function* delayTen(): Program { yield* delayFrames(10); }

/** pret MarowakAnim, including every CopyVideoData, Delay3, OBP1 write and palette wait. */
export function* marowakAnimation(state: BattleState, host: PicVariantHost): Program {
  const { screen } = host;
  screen.obp1 = 0xe4;
  yield* copyFrontPictureToSprite(screen);
  clearGhostBackground(screen);
  yield* delayFrames(3);
  setAutoBGTransfer(state, screen, false);

  state.mem[PIC_VARIANT.wChangeMonPicEnemyTurnSpecies] = RESTLESS_SOUL;
  state.hWhoseTurn = 1;
  state.mem[W_SPRITE_FLIPPED] = 0;
  yield* changeMonPic(state, host);

  for (let flash = 0; flash < 8; flash++) {
    screen.obp1 ^= 0x80;
    yield* delayTen();
  }

  do {
    yield* delayTen();
    screen.obp1 = (screen.obp1 << 2) & 0xff;
  } while (screen.obp1 !== 0);

  clearSprites(screen);
  yield* copyFrontPictureToSprite(screen);

  let remaining = 0xe4;
  do {
    yield* delayTen();
    let carry = remaining & 1;
    remaining >>>= 1;
    screen.obp1 = (carry << 7) | (screen.obp1 >>> 1);
    carry = remaining & 1;
    remaining >>>= 1;
    screen.obp1 = (carry << 7) | (screen.obp1 >>> 1);
  } while (remaining !== 0);

  setAutoBGTransfer(state, screen, true);
  yield* delayFrames(3);
  clearSprites(screen);
}

import { isSoundFinished, loadSfx, playCry, playSFX, preloadCry } from '../audio';
import { SFX_IDS } from '../audio/sound_ids';
import { getPlayerName } from '../core/player_state';
import { isHeld, syncJoypadRead } from '../input';
import { getRawImageData, getCtx, getScale } from '../renderer';
import type { PendingTradeAnimation } from '../script/types';
import { getTextPrograms } from '../text/program_data';
import { TEXT_A, TEXT_B } from '../text/text_printer';
import { getMonsterNames } from './data';
import { BattleState } from './battle_state';
import { MOVE_ANIM } from './battle_move_anim';
import { decodeBattleText } from './battle_text_codec';
import { tradeAnimationData } from './battle_session';
import { TradeMovieProgram, tradeMovieAnimationPort, tradeMovieTextPort } from './trade_movie';
import { TradeMovieSurface, loadTradeMovieAssets } from './trade_movie_surface';

export async function loadLiveTradeMedia(species: readonly number[]) {
  const [assets, machine] = await Promise.all([
    loadTradeMovieAssets(species, getRawImageData, async file => {
      const response = await fetch(file);
      if (!response.ok) throw new Error(file + ': HTTP ' + response.status);
      return new Uint8Array(await response.arrayBuffer());
    }),
    loadSfx('trade_machine'),
    ...species.map(preloadCry),
  ]);
  if (!machine) throw new Error('trade machine sound missing');
  return { assets, machine: { id: SFX_IDS.trade_machine, data: machine } };
}

export function startLiveTradeMovie(pending: PendingTradeAnimation, media: Awaited<ReturnType<typeof loadLiveTradeMedia>>,
  options: number, surface = new TradeMovieSurface(media.assets)) {
  const { given, received, linkEnemyTrainerName } = pending.animation;
  const state = new BattleState();
  const names = getMonsterNames(), shared = tradeAnimationData();
  const mon = (m: typeof given) => ({ species: m.species, name: names[m.species]!,
    otName: decodeBattleText(m.otName, 0), otId: m.otId });
  const programs = getTextPrograms();
  state.mem[MOVE_ANIM.wAnimPalette] = 0xf0; // LoadSGB (engine/gfx/palettes.asm:543-557) sets wOnSGB on CGB.
  const animation = surface.subanimationHost(state, { play(sound) {
    if (sound.id === SFX_IDS.trade_machine) void playSFX('trade_machine');
    else if (sound.id === SFX_IDS.swap) void playSFX('swap');
    else throw new Error('unexpected trade animation sound ' + sound.id);
    return true;
  } }, shared.animations, shared.tiles, shared.poof, media.machine, shared.swap);
  const movie = new TradeMovieProgram(surface, { playerMon: mon(given), enemyMon: mon(received),
    enemyTrainerName: decodeBattleText(linkEnemyTrainerName, 0), playerTrainerName: getPlayerName(), options }, {
    frame: () => surface.vblank(), setOptions: value => { state.wOptions = value; },
    animation: tradeMovieAnimationPort(surface, state, animation), cry: playCry,
    sound: sound => { void playSFX(sound === 'SFX_HEAL_HP' ? 'heal_hp' : 'tink'); },
    textPrograms: programs, text: tradeMovieTextPort(surface, programs, {
      buttons: () => (isHeld('a') ? TEXT_A : 0) | (isHeld('b') ? TEXT_B : 0), joypadRead: syncJoypadRead,
      speed: () => state.wOptions & 15, soundFinished: isSoundFinished,
      beep: () => { void playSFX('press_ab'); }, playSound: name => { void playSFX(name); },
    }),
  });
  const canvas = document.createElement('canvas');
  canvas.width = 160; canvas.height = 144;
  const render = () => {
    const image = new ImageData(new Uint8ClampedArray(surface.render()), 160, 144);
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    getCtx().drawImage(canvas, 0, 0, 160 * getScale(), 144 * getScale());
  };
  return { movie, surface, render };
}

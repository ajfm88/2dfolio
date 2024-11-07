/**
 * intro-host.ts — boot of the 1:1 decomp intro sequence, reusable by any
 * host scene that holds a DecompRuntime.
 *
 * Workstream "c" (runtime merge) Step 2.1 (see docs/RUNTIME-MERGE-PLAN.md): extracted
 * from GameScene.create()/bootIntro() so that the single host scene can launch the intro
 * in ITS runtime, then chain into the overworld via SetMainCallback2 (without a change of
 * scene, = 1:1 decomp AgbMain).
 *
 * 2 helpers:
 *  - registerIntroSpriteCallbacks(rt): registers the intro/title/credits sprite callbacks
 *    in rt.spriteCallbacks (resolved by CreateSprite/the templates).
 *  - bootIntroSequence(rt): preloads intro/title/birch assets + SetMainCallback2(
 *    CB2_InitCopyrightScreenAfterBootup) = starts the decomp CB2 chain (Copyright→Intro→
 *    Title→MainMenu→Birch).
 */
import type { DecompRuntime } from '../runtime/decomp-runtime';
import { assetCache } from '../runtime/decomp-globals';
import { preloadFontData } from '../../src/text';
import {
  preloadScene1Assets, preloadScene2Assets, preloadScene3Assets,
  preloadTitleAssets, preloadBirchSpeechAssets,
} from './intro-asset-loader';
import {
  Task_Scene1_Load, MainCB2_EndIntro,
  SpriteCB_Sparkle, SpriteCB_Volbeat, SpriteCB_Torchic, SpriteCB_Manectric,
  SpriteCB_GroudonRocks, SpriteCB_KyogreBubbles, SpriteCB_Lightning,
  SpriteCB_WaterDrop_Ripple, SpriteCB_WaterDropHalf, SpriteCB_WaterDrop,
  SpriteCB_WaterDrop_Slide, SpriteCB_WaterDrop_ReachLeafEnd,
  SpriteCB_WaterDrop_DangleFromLeaf, SpriteCB_WaterDrop_Fall, SpriteCB_WaterDropShort,
  SpriteCB_PlayerOnBicycle, SpriteCB_Flygon, SpriteCB_LogoLetter,
  SpriteCB_GameFreakLogo, SpriteCB_FlygonSilhouette, SpriteCB_RayquazaOrb,
} from '../../src/intro';
import {
  SpriteCB_VersionBannerLeft, SpriteCB_VersionBannerRight,
  SpriteCB_PressStartCopyrightBanner,
  SpriteCB_PokemonLogoShine, SpriteCB_PokemonLogoShine_Fast,
} from '../../src/title_screen';
import {
  SpriteCB_Bicycle, SpriteCB_FlygonRightHalf, Task_BicycleBgAnimation,
} from '../../src/intro_credits_graphics';
import { CB2_InitCopyrightScreenAfterBootup } from './copyright-boot';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** 1:1 GameScene.create(): registers the intro/title/credits sprite callbacks in
 *  rt.spriteCallbacks (the ESM functions are not on globalThis, so
 *  CreateSpriteFromTemplate / the templates resolve them through this Map). */
export function registerIntroSpriteCallbacks(rt: DecompRuntime): void {
  rt.spriteCallbacks.set('SpriteCB_Sparkle', SpriteCB_Sparkle);
  rt.spriteCallbacks.set('SpriteCB_Volbeat', SpriteCB_Volbeat);
  rt.spriteCallbacks.set('SpriteCB_Torchic', SpriteCB_Torchic);
  rt.spriteCallbacks.set('SpriteCB_Manectric', SpriteCB_Manectric);
  rt.spriteCallbacks.set('SpriteCB_GroudonRocks', SpriteCB_GroudonRocks);
  rt.spriteCallbacks.set('SpriteCB_KyogreBubbles', SpriteCB_KyogreBubbles);
  rt.spriteCallbacks.set('SpriteCB_Lightning', SpriteCB_Lightning);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop_Ripple', SpriteCB_WaterDrop_Ripple);
  rt.spriteCallbacks.set('SpriteCB_WaterDropHalf', SpriteCB_WaterDropHalf);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop', SpriteCB_WaterDrop);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop_Slide', SpriteCB_WaterDrop_Slide);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop_ReachLeafEnd', SpriteCB_WaterDrop_ReachLeafEnd);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop_DangleFromLeaf', SpriteCB_WaterDrop_DangleFromLeaf);
  rt.spriteCallbacks.set('SpriteCB_WaterDrop_Fall', SpriteCB_WaterDrop_Fall);
  rt.spriteCallbacks.set('SpriteCB_WaterDropShort', SpriteCB_WaterDropShort);
  rt.spriteCallbacks.set('SpriteCB_PlayerOnBicycle', SpriteCB_PlayerOnBicycle);
  rt.spriteCallbacks.set('SpriteCB_Flygon', SpriteCB_Flygon);
  rt.spriteCallbacks.set('SpriteCB_LogoLetter', SpriteCB_LogoLetter);
  rt.spriteCallbacks.set('SpriteCB_GameFreakLogo', SpriteCB_GameFreakLogo);
  rt.spriteCallbacks.set('SpriteCB_FlygonSilhouette', SpriteCB_FlygonSilhouette);
  rt.spriteCallbacks.set('SpriteCB_RayquazaOrb', SpriteCB_RayquazaOrb);
  // Title screen (version banner slide+fade, press start blink, logo shine sweep).
  rt.spriteCallbacks.set('SpriteCB_VersionBannerLeft', SpriteCB_VersionBannerLeft as any);
  rt.spriteCallbacks.set('SpriteCB_VersionBannerRight', SpriteCB_VersionBannerRight as any);
  rt.spriteCallbacks.set('SpriteCB_PressStartCopyrightBanner', SpriteCB_PressStartCopyrightBanner as any);
  rt.spriteCallbacks.set('SpriteCB_PokemonLogoShine', SpriteCB_PokemonLogoShine as any);
  rt.spriteCallbacks.set('SpriteCB_PokemonLogoShine_Fast', SpriteCB_PokemonLogoShine_Fast as any);
  // Scene 2 sub-sprites (bicycle suit player, Flygon right half suit left) + BG scroll task.
  rt.spriteCallbacks.set('SpriteCB_Bicycle', SpriteCB_Bicycle);
  rt.spriteCallbacks.set('SpriteCB_FlygonRightHalf', SpriteCB_FlygonRightHalf);
  rt.spriteCallbacks.set('Task_BicycleBgAnimation', Task_BicycleBgAnimation as any);
  // Keep 'used' references for the imports shared with GameScene (runtime no-op).
  void Task_Scene1_Load; void MainCB2_EndIntro;
}

/** 1:1 GameScene.bootIntro(): preloads intro/title/birch assets + strings + cries +
 *  MIDIs, then SetMainCallback2(CB2_InitCopyrightScreenAfterBootup) → starts the
 *  CB2 decomp chain. Idempotent on the assets side (the preloads are cached). */
export async function bootIntroSequence(rt: DecompRuntime): Promise<void> {
  // Strings 1:1 decomp BEFORE any Task that references gText_* (main menu, Birch…).
  const { initStringsFromDecomp } = await import('../runtime/decomp-strings');
  await initStringsFromDecomp();

  // Side effect: option_menu helpers on globalThis (required before CB2_InitOptionMenu).
  const { preloadOptionMenuAssets } = await import('../../src/option_menu');

  await preloadScene1Assets();
  await preloadScene2Assets();
  await preloadScene3Assets();
  await preloadTitleAssets();
  await preloadFontData();
  await preloadOptionMenuAssets();
  await preloadBirchSpeechAssets();

  // species ID → cry filename (PlayCryInternal for all species).
  const { loadSpeciesNamesAsync } = await import('../runtime/decomp-globals');
  await loadSpeciesNamesAsync();

  // Preloads the legendary cries (warm HTTP cache before the intro). The BGM/SE
  // no longer have a preload: the NATIVE m4a engine loads the ROM blob
  // (sound-data.bin) at init — no more .mid to preload.
  void Promise.all([
    fetch('/decomp/em/cries/groudon.wav').catch(() => {}),
    fetch('/decomp/em/cries/kyogre.wav').catch(() => {}),
  ]);

  // Extra preloaded palette → runtime (text.pal for the GameFreak color cycle).
  const textPal = assetCache.get('gIntroGameFreakTextFade_Pal') as Uint16Array | undefined;
  if (textPal) rt.setExtraPalette('gIntroGameFreakTextFade_Pal', textPal);

  // Boot 1:1 decomp: CB2_InitCopyrightScreenAfterBootup → SetUpCopyrightScreen
  // state machine → fade in/hold/out → MainCB2_Intro + Task_Scene1_Load.
  rt.SetMainCallback2(CB2_InitCopyrightScreenAfterBootup);
}

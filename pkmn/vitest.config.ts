import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [{
    name: 'main-integration-test-access',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/src/main.ts')) return;
      // Exercise the real dispatch without booting RAF/audio. These bindings exist
      // only in Vitest; the production entry point exposes no testing controls.
      return code.slice(0, code.lastIndexOf('\ninit().catch')) + `
let directWarpEntryPending = false;
export const mainTest = {
  gameTick, runTick, checkUiEntry, drawUiLayer, renderCutScene, renderFieldMoveReturn, renderEscapeRopeScene, renderFlyAnimationScene, renderOverworldScene, renderPikachuEmotionScene, renderSlotMachineState, openStartMenu, restOfPass, overworldDeps, startScript,
  resetGameLoopClock() { tickClock.reset(performance.now()); },
  writeSave, startNewGame, loadSavedGame,
  async handleWarpLoad(map: string, warp: number, stepPos?: { x: number; y: number }, forceStepDown = false) {
    await handleWarpLoad(map, warp, stepPos, forceStepDown);
    if (!warpTransition && currentMapName === map) directWarpEntryPending = true;
  },
  handleBlackoutWarp, connectToMap, beginBicycleUse, completeBicycleUseText, checkForcedBikeOrSurfOnMapEntry,
  beginEscapeRope, get escapeRope() { return escapeRope; }, get escapeRopePending() { return escapeRopePending; }, get escapeRopeTransitionCapture() { return escapeRopeTransitionCapture; }, get pendingWarpMusic() { return pendingWarpMusic; }, get flyAnimation() { return flyAnimation; }, get flyTownMap() { return flyTownMap; },
  get flyDestinationMap() { return flyDestinationMap; }, get menuClose() { return menuClose; }, get cutSequence() { return cutSequence; }, get fieldMoveReturn() { return fieldMoveReturn; }, startBattleReturn,
  startWalkingPoison, resetOnBlackout,
  get lastBlackoutWarp() { return lastBlackoutWarp; },
  set lastBlackoutWarp(value: { destMap: string; destWarpId: number }) { lastBlackoutWarp = value; },
  init, gameLoop, renderLiveBattle, startBattle, startTrainerBattle, engageTrainer, handleOverworldAction,
  renderTrade() { tradeRender(); },
  loadBoulderDustSmoke, renderBoulderDustScene,
  get tradeLoading() { return !!tradeLoading && !tradeLoading.error; },
  get pageTicks() { return pageTicks; }, get random() { return sessionRandom; },
  get boxes() { return pcBoxes; }, get money() { return playerMoney; }, set money(value: number) { playerMoney=value; },
  get currentPcBox() { return currentPcBox; }, set currentPcBox(value: number) { currentPcBox = value; },
  renderBattleEntry, get battleEntry() { return battleEntry; }, get fieldEvolutionView() { return fieldEvolutionDisplay; }, captureOverworldTransition, renderWarpTransition, renderScriptGbFade, warpToMap,
  get warpTransition() { return warpTransition; }, get playTimeMs() { return playTimeMs; }, ow,
  get battleReturnBgp() { return battleReturn ? battleReturn.bgp : undefined; }, renderBattleReturn,
  get mapPalOffset() { return getMapPalOffset(); }, set mapPalOffset(value: number) { setMapPalOffset(value); },
  get mapPaletteRegisters() { return getMapPaletteRegisters(); }, loadMapPalette, captureCurrentUi, renderOptionMenu,
  get slotMachine() { return slotMachineRuntime; }, get coins() { return playerCoins; }, set coins(value: number) { playerCoins = value; },
  get battleMapPalOffset() { return battleMapPalOffset; }, set battleMapPalOffset(value: 0 | 6) { battleMapPalOffset = value; },
  get walkingPoisonBgp() { return walkingPoison ? walkingPoison.bgp : undefined; }, renderWalkingPoison,
  get blackout() { return blackout; }, renderBlackout,
  async finishFade() {
    if (blackout) {
      while (blackout?.phase === 'fade') gameTick();
      await blackout?.pending;
      while (blackout?.phase === 'entry') gameTick();
      await blackout?.pending;
      while (blackout?.phase === 'dark') gameTick();
    } else if (warpTransition) {
      const current = warpTransition;
      while (warpTransition === current && current.phase === 'fade') gameTick();
      if (warpTransition === current) await current.pending;
      while (warpTransition === current && current.phase === 'dark') gameTick();
    } else {
      const callback = fadeCallback; fadeCallback = null; await callback?.();
      if (!callback && directWarpEntryPending) {
        directWarpEntryPending = false;
        state = 'overworld';
        checkMapEntryScripts();
      }
    }
  },
  startMenu, partyMenu, bagMenu, optionMenu,
  oakSpeech, namingScreen, titleScreen, clearSaveDialogue, boot, get introMapReady() { return introMapReady; },
  pokedexMenu, trainerCard, saveMenu, textBox, playerParty, player, gameMap, pikachuFollower,
  set session(value: LiveSession | null) {
    currentSession = value; state = 'battle';
    const encounter: LiveBattleEncounter = {kind:'wild',species:19,level:3};
    battleInput = {world:snapshotBattleWorld(encounter),encounter,blackoutCarry:false};
  },
  get session() { return currentSession; },
  get state() { return state; }, set state(value: GameState) { state = value; }, get fade() { return fadeAlpha; },
  get stateBeforeMenu() { return stateBeforeMenu; }, set stateBeforeMenu(value: GameState) { stateBeforeMenu = value; },
  get mapName() { return currentMapName; }, set mapName(value: string) { currentMapName = value; }, mainMenu,
  get bag() { return playerBag; },
  get defeatedTrainers() { return defeatedTrainers; },
  set mapNpcs(value: Npc[]) { npcs = value; },
  reset() {
    if (currentSession && !currentSession.done) currentSession.abort();
    state = 'overworld'; currentSession = null; battleInput = null; menuClose = null; closingSave = false;
    closeForEscapeRope = false; escapeRope = null; escapeRopePreviousImageIndex = undefined; escapeRopeLoading = false;
    escapeRopeWarpPadTarget = null; escapeRopeTransitionCapture = null;
    escapeRopePending = null;
    flyAnimation = null; flyDestinationMap = null; flyLoading = false; flyPartyReturnFrames = 0; flyBirdSheet = null;
    clearTownVisitedFlags();
    pendingFishingEncounter = null;
    fishingSavedWalkBikeSurfState = null;
    player.setFishingAnimationActive(false); player.setFishingYOffset(0);
    fieldMoveReturn = null; fieldMoveReturnMove = null; landingSpritesSuppressed = false; cutSequence = null;
    tradeLoading = null; tradeFrames = null; fieldEvolutionLinkState = 0; fieldEvolutionForce = 0; fieldEvolutionDisplay = null;
    textBox.dismiss(); fadeAlpha = 0; fadeDir = null;
    fadeCallback = null; prevTickInPassState = false; pendingWarpMusic = null;
    introFrames = 0; introMapReady = false;
    battleEntry = null; pendingTrainer = null; engagedTrainer = null; battleReturn = null; walkingPoison = null;
    blackout = null; blackoutAfterTrainerEngage = false; warpTransition = null; directWarpEntryPending = false;
    clearHalfSecondInputIgnore();
    slotMachineRuntime = null; setNoTextDelay(false); setSpritesUpdateEnabled(true);
    resetMapPalette();
    battleMapPalOffset = 0; escapeRopeSavedOffset = 0;
    setWalkBikeSurfState(0); player.syncBikeSprite(); player.imageIndexOverride = null;
    reconcilePoisonFaint = false;
    playerParty.length = 0; playerBag = new Bag();
    npcs = []; currentMapName = 'RedsHouse2F';
    gameMap.mapData = null; gameMap.clearReplacedBlocks(); player.cancelMovement();
    lastBlackoutWarp = { destMap: 'PalletTown', destWarpId: 0 };
    clearPikachuEmotion();
    Object.assign(ow, createOverworldState());
    uiEntry.opened(false); lastDisplayRevision = 0;
    setBattleAndStartSavedMenuItem(0);
  },
};`;
    },
  }],
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
    testTimeout: 30_000,
  },
});

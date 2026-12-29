import type { GameMap } from './map';

export interface ElevatorFloor {
  label: string;
  destination: { destMap: string; destWarpId: number };
}

export interface ElevatorConfig {
  mapName: string;
  matWarpIndices: readonly number[];
  floors: readonly ElevatorFloor[];
  shakePreludeFrames: number;
}

/** Each live elevator supplies its own mats, floor rows and shake prelude. */
export const ELEVATORS: Readonly<Record<string, ElevatorConfig>> = {
  CeladonMartElevator: {
    mapName: 'CeladonMartElevator',
    // Both routines call their write once and then fall through into it again
    // (scripts/CeladonMartElevator.asm:17-30, engine/events/elevator.asm:40-51), so both mats change.
    matWarpIndices: [0, 1],
    shakePreludeFrames: 9,
    floors: [
      { label: '1F', destination: { destMap: 'CeladonMart1F', destWarpId: 5 } },
      { label: '2F', destination: { destMap: 'CeladonMart2F', destWarpId: 2 } },
      { label: '3F', destination: { destMap: 'CeladonMart3F', destWarpId: 2 } },
      { label: '4F', destination: { destMap: 'CeladonMart4F', destWarpId: 2 } },
      { label: '5F', destination: { destMap: 'CeladonMart5F', destWarpId: 2 } },
    ],
  },
  RocketHideoutElevator: {
    mapName: 'RocketHideoutElevator',
    // RocketHideoutElevatorStoreWarpEntriesScript writes the source warp into both mats.
    matWarpIndices: [0, 1],
    shakePreludeFrames: 12,
    floors: [
      { label: 'B1F', destination: { destMap: 'RocketHideoutB1F', destWarpId: 4 } },
      { label: 'B2F', destination: { destMap: 'RocketHideoutB2F', destWarpId: 4 } },
      { label: 'B4F', destination: { destMap: 'RocketHideoutB4F', destWarpId: 2 } },
    ],
  },
  SilphCoElevator: {
    mapName: 'SilphCoElevator',
    matWarpIndices: [0, 1],
    shakePreludeFrames: 12,
    floors: [
      { label: '1F', destination: { destMap: 'SilphCo1F', destWarpId: 3 } },
      { label: '2F', destination: { destMap: 'SilphCo2F', destWarpId: 2 } },
      { label: '3F', destination: { destMap: 'SilphCo3F', destWarpId: 2 } },
      { label: '4F', destination: { destMap: 'SilphCo4F', destWarpId: 2 } },
      { label: '5F', destination: { destMap: 'SilphCo5F', destWarpId: 2 } },
      { label: '6F', destination: { destMap: 'SilphCo6F', destWarpId: 2 } },
      { label: '7F', destination: { destMap: 'SilphCo7F', destWarpId: 2 } },
      { label: '8F', destination: { destMap: 'SilphCo8F', destWarpId: 2 } },
      { label: '9F', destination: { destMap: 'SilphCo9F', destWarpId: 2 } },
      { label: '10F', destination: { destMap: 'SilphCo10F', destWarpId: 2 } },
      { label: '11F', destination: { destMap: 'SilphCo11F', destWarpId: 1 } },
    ],
  },
};

export interface ElevatorWarpOrigin { mapName: string; warpId: number }

export function elevatorConfig(mapName: string | undefined): ElevatorConfig | undefined {
  return mapName === undefined ? undefined : ELEVATORS[mapName];
}

/** First map-script pass: the configured mat points back to WarpFound2's last walked source. */
export function initializeElevatorMats(gameMap: GameMap, config: ElevatorConfig, origin: ElevatorWarpOrigin | null): void {
  const destination = origin && Number.isInteger(origin.warpId) && origin.warpId >= 0
    ? { destMap: origin.mapName, destWarpId: origin.warpId }
    : config.floors[0]!.destination;
  for (const index of config.matWarpIndices) gameMap.setWarpDestination(index, destination);
}

/** DisplayElevatorFloorMenu writes the selected ROM row into each configured wWarpEntries destination. */
export function selectElevatorFloor(gameMap: GameMap, config: ElevatorConfig, floorIndex: number): void {
  const floor = config.floors[floorIndex];
  if (!floor) throw new RangeError(`elevator ${config.mapName} has no floor row ${floorIndex}`);
  for (const index of config.matWarpIndices) gameMap.setWarpDestination(index, floor.destination);
}

export const ELEVATOR_SHAKE_STEPS = 100;
export const ELEVATOR_ANNOUNCEMENT_ID = 0xb9;

export interface ElevatorShakeOps {
  stopAllMusic(): void;
  playMusicSfx(name: 'collision' | 'safari_zone_pa'): void;
  channelSoundId(channel: 5): number;
  updateSprites(): void;
  playDefaultMusic(): void;
}

/** ShakeElevator, one cartridge frame per call. bgScrollY is SCY's signed offset. */
export class ElevatorShake {
  private phase: 'prelude' | 'shake' | 'lastSound' | 'announcement' | 'done' = 'prelude';
  private preludeFrames = 0;
  private framesUntilStep = 0;
  private stepIndex = 0;
  bgScrollY = 0;

  constructor(private readonly ops: ElevatorShakeOps, private readonly preludeFrameCount = 9) {
    if (!Number.isInteger(preludeFrameCount) || preludeFrameCount < 1) throw new RangeError('elevator shake prelude');
  }

  /** Returns true after the announcement ends, sprites update and map music restarts. */
  tick(): boolean {
    if (this.phase === 'done') return true;
    if (this.phase === 'prelude') {
      if (++this.preludeFrames < this.preludeFrameCount) return false;
      // StopAllMusic and the first step run on the same frame, after the third Delay3.
      this.ops.stopAllMusic();
      this.phase = 'shake';
    }
    if (this.phase === 'shake') {
      if (this.framesUntilStep > 0 && --this.framesUntilStep > 0) return false;
      this.bgScrollY = this.stepIndex % 2 === 0 ? -1 : 1;
      this.ops.playMusicSfx('collision');
      this.stepIndex++;
      this.framesUntilStep = 2;
      if (this.stepIndex === ELEVATOR_SHAKE_STEPS) this.phase = 'lastSound';
      return false;
    }
    if (this.phase === 'lastSound') {
      if (--this.framesUntilStep > 0) return false;
      this.bgScrollY = 0;
      this.ops.stopAllMusic();
      this.ops.playMusicSfx('safari_zone_pa');
      this.phase = 'announcement';
      return false;
    }
    if (this.ops.channelSoundId(5) === ELEVATOR_ANNOUNCEMENT_ID) return false;
    this.ops.updateSprites();
    this.ops.playDefaultMusic();
    this.phase = 'done';
    return true;
  }

  get stepsStarted(): number { return this.stepIndex; }
}

/** Move the background's scroll register while drawing actors against the resting camera. */
export function renderElevatorScene(
  renderBackground: (cameraX: number, cameraY: number) => void,
  renderActors: (cameraX: number, cameraY: number) => void,
  cameraX: number,
  cameraY: number,
  bgScrollY: number,
): void {
  renderBackground(cameraX, cameraY + bgScrollY);
  renderActors(cameraX, cameraY);
}

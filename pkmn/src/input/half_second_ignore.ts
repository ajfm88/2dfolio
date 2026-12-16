// IgnoreInputForHalfSecond's independent 30-frame counter (home/overworld.asm:2099-2106).
// It is separate from wJoyIgnore, so scripts cannot shorten it by clearing that mask.

let remainingFrames = 0;

export function setHalfSecondInputIgnore(frames: number): void {
  remainingFrames = Math.max(0, Math.floor(frames));
}

export function tickHalfSecondInputIgnore(): void {
  if (remainingFrames > 0) remainingFrames--;
}

export function clearHalfSecondInputIgnore(): void {
  remainingFrames = 0;
}

export function halfSecondInputIgnored(): boolean {
  return remainingFrames > 0;
}

export function halfSecondInputFramesRemaining(): number {
  return remainingFrames;
}

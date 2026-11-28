import { overworldRandom, overworldRandomBytes, overworldRandomCarry } from '../overworld/overworld_random';

// Global player and rival name state
// Assembly ref: wPlayerName, wRivalName (WRAM)

let playerName = 'YELLOW';
let rivalName = 'BLUE';

export function getPlayerName(): string {
  return playerName;
}

export function setPlayerName(name: string): void {
  playerName = name;
}

export function getRivalName(): string {
  return rivalName;
}

export function setRivalName(name: string): void {
  rivalName = name;
}

// wRivalStarter: which Eevee evolution the rival's later teams use
// (RIVAL_STARTER_* in battle/trainer_flow.ts). Unset until the Oak's Lab battle.
let rivalStarter: number | undefined;

export function getRivalStarter(): number | undefined {
  return rivalStarter;
}

export function setRivalStarter(value: number | undefined): void {
  rivalStarter = value;
}

export function restoreNames(pName?: string, rName?: string): void {
  playerName = pName ?? 'YELLOW';
  rivalName = rName ?? 'BLUE';
}

export function substituteNames(text: string): string {
  return text.replace(/<PLAYER>/g, playerName).replace(/<RIVAL>/g, rivalName);
}

// InitPlayerData2: predef pointer addition clears carry; the second call inherits SBC borrow.
let playerId = 0;
export function getPlayerId(): number { return playerId; }
export function restorePlayerId(value?: number): void {
  playerId = Number.isInteger(value) && value! >= 0 && value! <= 0xffff ? value! : 0;
}
export function initPlayerId(): void {
  overworldRandom(0);
  const high = overworldRandomBytes().hRandomSub;
  const low = overworldRandom(overworldRandomCarry());
  playerId = (high << 8) | low;
}

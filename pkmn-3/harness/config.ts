// Host dimension constants. Module with NO imports at all (anti-cycle TDZ):
// it is imported very early by main.ts, the scenes and the runtimes, so it must
// never depend on another module of the harness.
export const TILE_SIZE = 16;
// NATIVE resolution of Pokemon Emerald GBA = 240×160 px = 15×10 tiles of 16 px.
// The decomp uses exact pixel coords (textbox at x=16, y=120, etc.) which
// are valid ONLY for this resolution. The Phaser zoom does the upscaling
// for display, without touching the internal logical coords.
export const MAP_W = 15;
export const MAP_H = 10;
export const GAME_W = MAP_W * TILE_SIZE; // 240
export const GAME_H = MAP_H * TILE_SIZE; // 160

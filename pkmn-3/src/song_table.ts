/**
 * src/song_table.ts — 1:1 access to `sound/song_table.inc` (gSongTable).
 *
 * The table lives in "ROM": 622 Song entries of 8 bytes {header u32 @0,
 * ms u16 @4, me u16 @6} IN gSoundMemory. The data-batch loader sets the
 * offset of the first entry via setGSongTable; as long as it is 0, the
 * m4aSongNum* read zeros (header 0 → MPlayStart reads a null SongHeader,
 * trackCount 0 → no-op): INERT and harmless.
 */

export const SONG_TABLE_ENTRY_SIZE = 8;
export const SONG_OFF_HEADER = 0; // u32
export const SONG_OFF_MS = 4; // u16 — index music player
export const SONG_OFF_ME = 6; // u16

/** gSoundMemory offset of gSongTable[0] (0 = data not loaded). */
export let gSongTable = 0;

export function setGSongTable(off: number): void {
  gSongTable = off >>> 0;
}

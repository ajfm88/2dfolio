/**
 * src/music_player_table.ts — 1:1 mirror of `sound/music_player_table.inc`.
 *
 * .bss: the 4 track arrays (sizes checked against the .inc) — built at
 * module load, so their `addrOrder` (m4a_internal.ts) grows in the
 * decomp link order BGM < SE1 < SE2 < SE3, BEFORE gPokemonCryTracks
 * (m4a.ts, evaluated after this module in the import graph).
 *
 * .rodata: gMPlayTable — `music_player info, tracks, numTracks, unk_A`.
 * ⚠️ ESM cycle accepted m4a.ts ⟷ this module: `info` is a GETTER (deferred
 * read of the live binding) because this module is evaluated DURING the
 * evaluation of m4a.ts — reading gMPlayInfo_BGM at top level would be a TDZ
 * bomb (cf. memory « new import edge early »). Usage unchanged: gMPlayTable[i].info.
 */

import { MusicPlayer, MusicPlayerTrack } from '../include/gba/m4a_internal';
import { gMPlayInfo_BGM, gMPlayInfo_SE1, gMPlayInfo_SE2, gMPlayInfo_SE3 } from './m4a';

export const NUM_TRACKS_BGM = 10;
export const NUM_TRACKS_SE1 = 3;
export const NUM_TRACKS_SE2 = 9;
export const NUM_TRACKS_SE3 = 1;

const mkTracks = (n: number): MusicPlayerTrack[] =>
  Array.from({ length: n }, () => new MusicPlayerTrack());

export const gMPlayTrack_BGM = mkTracks(NUM_TRACKS_BGM);
export const gMPlayTrack_SE1 = mkTracks(NUM_TRACKS_SE1);
export const gMPlayTrack_SE2 = mkTracks(NUM_TRACKS_SE2);
export const gMPlayTrack_SE3 = mkTracks(NUM_TRACKS_SE3);

export const gMPlayTable: MusicPlayer[] = [
  { get info() { return gMPlayInfo_BGM; }, track: gMPlayTrack_BGM, numTracks: NUM_TRACKS_BGM, unk_A: 0 },
  { get info() { return gMPlayInfo_SE1; }, track: gMPlayTrack_SE1, numTracks: NUM_TRACKS_SE1, unk_A: 1 },
  { get info() { return gMPlayInfo_SE2; }, track: gMPlayTrack_SE2, numTracks: NUM_TRACKS_SE2, unk_A: 1 },
  { get info() { return gMPlayInfo_SE3; }, track: gMPlayTrack_SE3, numTracks: NUM_TRACKS_SE3, unk_A: 0 },
];

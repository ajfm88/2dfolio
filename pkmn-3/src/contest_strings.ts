/**
 * contest_strings.ts — table `sContestNames[]` (path A, shared by the parser and the byte-VM).
 *
 * 1:1 decomp `sContestNames[]` (pokeemerald data/lilycove_lady.h:452), indexed by CONTEST_CATEGORY_*
 * (global.h:86 = COOL 0 / BEAUTY 1 / CUTE 2 / SMART 3 / TOUGH 4) →
 * gText_{Coolness,Beauty,Cuteness,Smartness,Toughness}Contest, the ROM strings of
 * pokeemerald strings.c:615-619 (text quoted line by line, NOT a derivable enum →
 * documented 1:1 hardcode). Used by ScrCmd_buffercontestname.
 */
export const sContestNames = [
  'COOLNESS CONTEST',   // [CONTEST_CATEGORY_COOL]   gText_CoolnessContest  strings.c:615
  'BEAUTY CONTEST',     // [CONTEST_CATEGORY_BEAUTY] gText_BeautyContest    strings.c:616
  'CUTENESS CONTEST',   // [CONTEST_CATEGORY_CUTE]   gText_CutenessContest  strings.c:617
  'SMARTNESS CONTEST',  // [CONTEST_CATEGORY_SMART]  gText_SmartnessContest strings.c:618
  'TOUGHNESS CONTEST',  // [CONTEST_CATEGORY_TOUGH]  gText_ToughnessContest strings.c:619
] as const;

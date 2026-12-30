// Extract audio data from ROM → same format as data/audio/*.json
// Handles music tracks, SFX, wave samples, and noise instruments.
//
// Binary command encoding (from macros/scripts/audio.asm):
//   0x00-0xAF: note — dn pitch, length-1  (pitch = high nibble, length-1 = low nibble)
//   0xB0-0xBF: drum_note — $B0 | (length-1), followed by instrument byte
//   0xC0-0xCF: rest — $C0 | (length-1)
//   0xD0-0xDF: note_type — $D0 | speed, followed by volume|fade nibble byte
//              (on ch4, this is drum_speed — just $D0 | speed, no extra byte)
//   0xE0-0xE7: octave — $E0 | (8-octave)
//   0xE8: toggle_perfect_pitch
//   0xEA: vibrato — delay byte, then depth|rate nibble byte
//   0xEB: pitch_slide — (length-1) byte, then dn(8-octave, pitch)
//   0xEC: duty_cycle — duty byte
//   0xED: tempo — 2-byte big-endian
//   0xEE: stereo_panning — dn(left, right)
//   0xF0: volume — dn(left, right)
//   0xF8: execute_music
//   0xFC: duty_cycle_pattern — packed byte
//   0xFD: sound_call — 2-byte LE address
//   0xFE: sound_loop — count byte, 2-byte LE address
//   0xFF: sound_ret
//
// SFX-specific:
//   0x10: pitch_sweep — dn(length, shift) with signed magnitude for shift
//   0x20-0x2F: square_note/noise_note — $20 | length, dn(volume, fade), then:
//              square_note: 2-byte LE frequency
//              noise_note: 1-byte param

import { BinaryReader } from '../binary_reader';

// ── Types ────────────────────────────────────────────────────────────────────

export interface AudioCommand {
  cmd: string;
  [key: string]: unknown;
}

export interface ChannelData {
  id: number;
  commands: AudioCommand[];
}

export interface MusicData {
  channels: ChannelData[];
}

export interface NoiseInstrument {
  steps: {
    length: number;
    volume: number;
    fade: number;
    param: number;
  }[];
}

// ── Music header constants ──────────────────────────────────────────────────

// Map music track names to their symbol addresses (bank:addr from pokeyellow.sym)
// Only bank 2 music tracks listed (bank 8, 0x1f, 0x20 have different headers)
const MUSIC_HEADERS: Record<string, { bank: number; addr: number }> = {
  // Bank 2 (SFX_Headers_1)
  pallettown:     { bank: 0x02, addr: 0x422e },
  pokecenter:     { bank: 0x02, addr: 0x4237 },
  gym:            { bank: 0x02, addr: 0x4240 },
  cities1:        { bank: 0x02, addr: 0x4249 },
  cities2:        { bank: 0x02, addr: 0x4255 },
  celadon:        { bank: 0x02, addr: 0x425e },
  cinnabar:       { bank: 0x02, addr: 0x4267 },
  vermilion:      { bank: 0x02, addr: 0x4270 },
  lavender:       { bank: 0x02, addr: 0x427c },
  ssanne:         { bank: 0x02, addr: 0x4288 },
  meetprofoak:    { bank: 0x02, addr: 0x4291 },
  meetrival:      { bank: 0x02, addr: 0x429a },
  museumguy:      { bank: 0x02, addr: 0x42a3 },
  safarizone:     { bank: 0x02, addr: 0x42af },
  pkmnhealed:     { bank: 0x02, addr: 0x42b8 },
  routes1:        { bank: 0x02, addr: 0x42c1 },
  routes2:        { bank: 0x02, addr: 0x42cd },
  routes3:        { bank: 0x02, addr: 0x42d9 },
  routes4:        { bank: 0x02, addr: 0x42e5 },
  indigoplateau:  { bank: 0x02, addr: 0x42f1 },

  // Bank 8 (SFX_Headers_2)
  gymleaderbattle:  { bank: 0x08, addr: 0x42be },
  trainerbattle:    { bank: 0x08, addr: 0x42c7 },
  wildbattle:       { bank: 0x08, addr: 0x42d0 },
  finalbattle:      { bank: 0x08, addr: 0x42d9 },
  defeatedtrainer:  { bank: 0x08, addr: 0x42e2 },
  defeatedwildmon:  { bank: 0x08, addr: 0x42eb },
  defeatedgymleader:{ bank: 0x08, addr: 0x42f4 },

  // Bank 0x1f (SFX_Headers_3)
  titlescreen:      { bank: 0x1f, addr: 0x4249 },
  credits:          { bank: 0x1f, addr: 0x4255 },
  halloffame:       { bank: 0x1f, addr: 0x425e },
  oakslab:          { bank: 0x1f, addr: 0x4267 },
  jigglypuffsong:   { bank: 0x1f, addr: 0x4270 },
  bikeriding:       { bank: 0x1f, addr: 0x4276 },
  surfing:          { bank: 0x1f, addr: 0x4282 },
  gamecorner:       { bank: 0x1f, addr: 0x428b },
  yellowintro:      { bank: 0x1f, addr: 0x4294 },
  dungeon1:         { bank: 0x1f, addr: 0x429d },
  dungeon2:         { bank: 0x1f, addr: 0x42a9 },
  dungeon3:         { bank: 0x1f, addr: 0x42b5 },
  cinnabarmansion:  { bank: 0x1f, addr: 0x42c1 },
  pokemontower:     { bank: 0x1f, addr: 0x42cd },
  silphco:          { bank: 0x1f, addr: 0x42d6 },
  meeteviltrainer:  { bank: 0x1f, addr: 0x42df },
  meetfemaletrainer:{ bank: 0x1f, addr: 0x42e8 },
  meetmaletrainer:  { bank: 0x1f, addr: 0x42f1 },

  // Bank 0x20 (SFX_Headers_4)
  surfingpikachu:   { bank: 0x20, addr: 0x41cb },
  meetjessiejames:  { bank: 0x20, addr: 0x41d4 },
  yellowunusedsong: { bank: 0x20, addr: 0x41dd },
  gbprinter:        { bank: 0x20, addr: 0x41e9 },
};

// SFX headers: map SFX names to their symbol addresses
// These are the bank-$02 copies (SFX_Headers_1), except the explicit Audio 2 entries below. The cartridge uses the current
// music's audio bank; save, turn_on_pc and enter_pc differ in bank $1f.
// Bank-aware lookup remains V5; A5b3 pins those differences (notes/28-a5b3-plan.md).
export const SFX_HEADERS: Record<string, { bank: number; addr: number }> = {
  teleport_exit1:   { bank: 0x02, addr: 0x41dd },
  teleport_enter1:  { bank: 0x02, addr: 0x41e0 },
  teleport_exit2:   { bank: 0x02, addr: 0x41e3 },
  teleport_enter2:  { bank: 0x02, addr: 0x41e9 },
  trade_machine:    { bank: 0x02, addr: 0x41c8 }, // SFX_Trade_Machine_1
  poisoned:         { bank: 0x02, addr: 0x41c5 }, // SFX_Poisoned_1
  denied:           { bank: 0x02, addr: 0x41ef }, // SFX_Denied_1
  fly:              { bank: 0x02, addr: 0x41ec }, // SFX_Fly_1; Audio 3's SFX_Fly_3 is byte-identical
  press_ab:         { bank: 0x02, addr: 0x41b0 },
  start_menu:       { bank: 0x02, addr: 0x41ad },
  // A5b7c2: SFX_Heal_HP_1 / SFX_Heal_Ailment_1, just before SFX_Start_Menu_1.
  heal_hp:          { bank: 0x02, addr: 0x41a7 },
  heal_ailment:     { bank: 0x02, addr: 0x41aa },
  // SFX_Healing_Machine_1 (note 59 CP1 header walk).
  healing_machine:  { bank: 0x02, addr: 0x41da },
  collision:        { bank: 0x02, addr: 0x421c },
  go_inside:        { bank: 0x02, addr: 0x4207 },
  go_outside:       { bank: 0x02, addr: 0x421f },
  save:             { bank: 0x02, addr: 0x4222 },
  purchase:         { bank: 0x02, addr: 0x4216 },
  swap:             { bank: 0x02, addr: 0x420a },
  withdraw_deposit: { bank: 0x02, addr: 0x4201 },
  cut:              { bank: 0x02, addr: 0x4204 },
  // A1a: the item jingles, music-mode SFX on channels 5–7 (sym: SFX_Get_Item1_1,
  // SFX_Get_Item2_1). Banks $1f and $20 hold byte-identical copies.
  get_item1:        { bank: 0x02, addr: 0x4192 },
  get_item2:        { bank: 0x02, addr: 0x419b },
  // A5b3: required key-item and PC sounds, from pret's sym file.
  get_key_item:     { bank: 0x02, addr: 0x41bc }, // SFX_Get_Key_Item_1
  turn_on_pc:       { bank: 0x02, addr: 0x41cb }, // SFX_Turn_On_PC_1
  turn_off_pc:      { bank: 0x02, addr: 0x41ce }, // SFX_Turn_Off_PC_1
  enter_pc:         { bank: 0x02, addr: 0x41d1 }, // SFX_Enter_PC_1
  shrink:           { bank: 0x02, addr: 0x41d4 }, // SFX_Shrink_1 (note 64 CP1)
  switch:           { bank: 0x02, addr: 0x41d7 }, // SFX_Switch_1, Audio 1
  ss_anne_horn:     { bank: 0x02, addr: 0x41fb }, // SFX_SS_Anne_Horn_1
  push_boulder:     { bank: 0x02, addr: 0x41f8 }, // SFX_Push_Boulder_1, Celadon roof vending machines
  // D3 checkpoint-05: ShakeElevator's end announcement, requested through PlayMusic.
  safari_zone_pa:   { bank: 0x02, addr: 0x422b },
  // Field ItemUsePokeFlute: SFX_Pokeflute is Audio 1's channel-3 music-mode sound ($B8).
  pokeflute:        { bank: 0x02, addr: 0x4228 },
  // D4 checkpoint-03a: slot machine effects; Audio 3's SFX_Headers_3.
  slots_stop_wheel: { bank: 0x1f, addr: 0x423a },
  slots_reward:     { bank: 0x1f, addr: 0x423d },
  slots_new_spin:   { bank: 0x1f, addr: 0x4240 },
  // D4 checkpoint-05: Dungeon 1 uses Audio 3; this is SFX_Arrow_Tiles_3.
  arrow_tiles:      { bank: 0x1f, addr: 0x41f5 },
  // SFX_Run, battle bank only (sfxheaders2.asm), ID $97; note 67 §11.7.
  run:              { bank: 0x08, addr: 0x41c5 },
  // A5c3d checkpoint-03: Audio 2 only; sfxheaders2.asm:308-312,350-353,374-376.
  level_up:         { bank: 0x08, addr: 0x4192 },
  faint_fall:       { bank: 0x08, addr: 0x41da },
  faint_thud:       { bank: 0x08, addr: 0x41bf },
  // A5c3e checkpoint-02; Audio 2, sfxheaders2.asm:359-368. The battle session preloads them.
  caught_mon:       { bank: 0x08, addr: 0x41ce },
  dex_page_added:   { bank: 0x08, addr: 0x41c8 },
  // A5c3f checkpoint-02: Audio 2 only, one channel each. sfxheaders2.asm:406,410,446,590.
  // The battle session preloads them. IDs are (header - $4000) / 3.
  damage:              { bank: 0x08, addr: 0x41f2 }, // SFX_Damage, $A6, channel 8
  not_very_effective:  { bank: 0x08, addr: 0x41f5 }, // SFX_Not_Very_Effective, $A7, channel 8
  super_effective:     { bank: 0x08, addr: 0x4210 }, // SFX_Super_Effective, $B0, channel 8
  trainer_appeared:    { bank: 0x08, addr: 0x42bb }, // SFX_Trainer_Appeared, $E9, channel 5
  // Move animations checkpoint-01b: Audio 2 battle sounds, unused until checkpoint-02.
  peck:                { bank: 0x08, addr: 0x41d7 }, // SFX_Peck, $9D, 1 channel; present in MoveSoundTable, omitted from the 11.2 census
  battle_09:           { bank: 0x08, addr: 0x41dd }, // SFX_Battle_09, $9F, 1 channel
  pound:               { bank: 0x08, addr: 0x41e0 }, // SFX_Pound, $A0, 1 channel
  battle_0b:           { bank: 0x08, addr: 0x41e3 }, // SFX_Battle_0B, $A1, 1 channel
  battle_0c:           { bank: 0x08, addr: 0x41e6 }, // SFX_Battle_0C, $A2, 1 channel
  battle_0d:           { bank: 0x08, addr: 0x41e9 }, // SFX_Battle_0D, $A3, 1 channel
  battle_0e:           { bank: 0x08, addr: 0x41ec }, // SFX_Battle_0E, $A4, 1 channel
  battle_0f:           { bank: 0x08, addr: 0x41ef }, // SFX_Battle_0F, $A5, 1 channel
  battle_12:           { bank: 0x08, addr: 0x41f8 }, // SFX_Battle_12, $A8, 1 channel
  battle_13:           { bank: 0x08, addr: 0x41fb }, // SFX_Battle_13, $A9, 1 channel
  battle_14:           { bank: 0x08, addr: 0x41fe }, // SFX_Battle_14, $AA, 1 channel
  vine_whip:           { bank: 0x08, addr: 0x4201 }, // SFX_Vine_Whip, $AB, 1 channel
  battle_17:           { bank: 0x08, addr: 0x4207 }, // SFX_Battle_17, $AD, 1 channel
  battle_18:           { bank: 0x08, addr: 0x420a }, // SFX_Battle_18, $AE, 1 channel
  battle_19:           { bank: 0x08, addr: 0x420d }, // SFX_Battle_19, $AF, 1 channel
  battle_1b:           { bank: 0x08, addr: 0x4213 }, // SFX_Battle_1B, $B1, 1 channel
  battle_1c:           { bank: 0x08, addr: 0x4216 }, // SFX_Battle_1C, $B2, 1 channel
  doubleslap:          { bank: 0x08, addr: 0x4219 }, // SFX_Doubleslap, $B3, 1 channel
  battle_1e:           { bank: 0x08, addr: 0x421c }, // SFX_Battle_1E, $B4, 2 channels
  horn_drill:          { bank: 0x08, addr: 0x4222 }, // SFX_Horn_Drill, $B6, 1 channel
  battle_20:           { bank: 0x08, addr: 0x4225 }, // SFX_Battle_20, $B7, 1 channel
  battle_21:           { bank: 0x08, addr: 0x4228 }, // SFX_Battle_21, $B8, 1 channel
  battle_22:           { bank: 0x08, addr: 0x422b }, // SFX_Battle_22, $B9, 1 channel
  battle_23:           { bank: 0x08, addr: 0x422e }, // SFX_Battle_23, $BA, 1 channel
  battle_24:           { bank: 0x08, addr: 0x4231 }, // SFX_Battle_24, $BB, 2 channels
  battle_25:           { bank: 0x08, addr: 0x4237 }, // SFX_Battle_25, $BD, 1 channel
  battle_26:           { bank: 0x08, addr: 0x423a }, // SFX_Battle_26, $BE, 1 channel
  battle_27:           { bank: 0x08, addr: 0x423d }, // SFX_Battle_27, $BF, 3 channels
  battle_28:           { bank: 0x08, addr: 0x4246 }, // SFX_Battle_28, $C2, 3 channels
  battle_29:           { bank: 0x08, addr: 0x424f }, // SFX_Battle_29, $C5, 2 channels
  battle_2a:           { bank: 0x08, addr: 0x4255 }, // SFX_Battle_2A, $C7, 3 channels
  battle_2b:           { bank: 0x08, addr: 0x425e }, // SFX_Battle_2B, $CA, 2 channels
  battle_2c:           { bank: 0x08, addr: 0x4264 }, // SFX_Battle_2C, $CC, 3 channels
  psybeam:             { bank: 0x08, addr: 0x426d }, // SFX_Psybeam, $CF, 3 channels
  battle_2e:           { bank: 0x08, addr: 0x4276 }, // SFX_Battle_2E, $D2, 3 channels
  battle_2f:           { bank: 0x08, addr: 0x427f }, // SFX_Battle_2F, $D5, 3 channels
  psychic_m:           { bank: 0x08, addr: 0x4288 }, // SFX_Psychic_M, $D8, 3 channels
  battle_31:           { bank: 0x08, addr: 0x4291 }, // SFX_Battle_31, $DB, 2 channels
  battle_32:           { bank: 0x08, addr: 0x4297 }, // SFX_Battle_32, $DD, 2 channels
  battle_33:           { bank: 0x08, addr: 0x429d }, // SFX_Battle_33, $DF, 2 channels
  battle_34:           { bank: 0x08, addr: 0x42a3 }, // SFX_Battle_34, $E1, 3 channels
  battle_35:           { bank: 0x08, addr: 0x42ac }, // SFX_Battle_35, $E4, 2 channels
  battle_36:           { bank: 0x08, addr: 0x42b2 }, // SFX_Battle_36, $E6, 3 channels
  // A5e checkpoint-05 (note 80): Audio 2 only, sfxheaders2.asm:345-348. The battle session preloads it (checkpoint-07).
  ball_poof:           { bank: 0x08, addr: 0x41b9 }, // SFX_Ball_Poof, $93, channels 5 and 8
  // G2 checkpoint-02: SFX_Ball_Poof's second channel (sfxheaders2.asm:348) read as a header by Sabrina's badge text.
  ball_poof_noise:     { bank: 0x08, addr: 0x41bc }, // SFX_Ball_Poof_Ch8, $94, channel 8
  // A5f checkpoint-01 (note 87): Audio 2, sfxheaders2.asm:320-322,340-343. DoBallTossSpecialEffects and
  // DoBallShakeSpecialEffects play them in battle. SFX_Tink_2 matches SFX_Tink_1 byte for byte (apart from labels).
  ball_toss:           { bank: 0x08, addr: 0x41b3 }, // SFX_Ball_Toss, $91, channels 5 and 6
  tink:                { bank: 0x08, addr: 0x41a4 }, // SFX_Tink_2, $8C, channel 5
  // V5g1 checkpoint-01 (note 101): the Audio 3 (bank $1f) copies that differ from Audio 1's, at the same
  // table index. sfxheaders3.asm: SFX_Turn_On_PC_3 ($99), SFX_Enter_PC_3 ($9B), SFX_Save_3 ($B6).
  // Data only: nothing plays them until the bank-aware lookup (checkpoint-02).
  turn_on_pc_3:        { bank: 0x1f, addr: 0x41cb },
  enter_pc_3:          { bank: 0x1f, addr: 0x41d1 },
  save_3:              { bank: 0x1f, addr: 0x4222 },
  // D4 checkpoint-04: bank-$1f versions are played while Game Corner music is active.
  switch_3:            { bank: 0x1f, addr: 0x41d7 },
  go_inside_3:         { bank: 0x1f, addr: 0x4207 },
  // V5g3 checkpoint-02 (note 107): SFX_Ledge_1 ($A2, channel 5), the ledge hop (engine/overworld/ledges.asm:53).
  // SFX_Ledge_3 decodes identically, so Audio 3 needs no copy. Data only until checkpoint-03 plays it.
  ledge:               { bank: 0x02, addr: 0x41e6 },
  // Opening checkpoint-01 (note 110): Audio 3 only (sfxheaders3.asm:482-488,503-505), one channel each.
  // SFX_Intro_Crash ($BC, channel 8) and SFX_Intro_Whoosh ($BD, channel 8) are the title's (engine/movie/title.asm);
  // SFX_Shooting_Star ($C2, channel 5) is the Game Freak star's (engine/movie/splash.asm). Data only until the
  // title and the star play them.
  intro_crash:         { bank: 0x1f, addr: 0x4234 },
  intro_whoosh:        { bank: 0x1f, addr: 0x4237 },
  shooting_star:       { bank: 0x1f, addr: 0x4246 },
};

// Cries checkpoint-01 (note 140): SFX_Cry00_1 … SFX_Cry25_1, bank $02.
// pokeyellow.sym 573535d: SFX_Cry00_1 is 02:403c and SFX_Cry25_1 is 02:4189.
// Each header is 9 bytes (three channels). Nothing plays these until checkpoint-02.
for (let base = 0; base < 38; base++) {
  SFX_HEADERS[`cry${base.toString(16).padStart(2, '0')}`] = { bank: 0x02, addr: 0x403c + base * 9 };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function bankOffset(bank: number, addr: number): number {
  return bank * 0x4000 + (addr & 0x3FFF);
}

/** Decode signed magnitude fade value from a nibble (0-15).
 *  Bit 3 = sign (1=negative), bits 2-0 = magnitude.
 *  A value of 8 (0b1000) = negative 0 = effectively 0.
 */
function decodeFade(nibble: number): number {
  if (nibble & 0x08) {
    // Negative: magnitude is bits 2-0
    return -(nibble & 0x07);
  }
  return nibble;
}

// ── Wave Samples ────────────────────────────────────────────────────────────

/**
 * Extract wave sample data from ROM.
 * Returns Yellow's 6 waveforms, each an array of 32 nibble values.
 * Matches data/audio/wave_samples.json format.
 */
export function extractWaveSamples(rom: BinaryReader): number[][] {
  // Audio1_WavePointers is at 02:5a16, which is a table of 8 pointers (dw)
  // wave0 through wave5 (with wave5 duplicated for 6 and 7)
  // The actual waveform data starts at wave0 = 02:5a26
  const WAVE_POINTERS = bankOffset(0x02, 0x5a16);
  const WAVE_BANK = 0x02;
  const NUM_WAVES = 6; // wave5: Lavender Town and Pokemon Tower

  const waves: number[][] = [];

  for (let i = 0; i < NUM_WAVES; i++) {
    // Read pointer from the table
    const ptrAddr = rom.readWord(WAVE_POINTERS + i * 2);
    const dataOffset = bankOffset(WAVE_BANK, ptrAddr);

    // Each waveform is 16 bytes = 32 nibbles
    const nibbles: number[] = [];
    for (let j = 0; j < 16; j++) {
      const byte = rom.readByte(dataOffset + j);
      nibbles.push((byte >> 4) & 0x0F);
      nibbles.push(byte & 0x0F);
    }
    waves.push(nibbles);
  }

  return waves;
}

// ── Noise Instruments ───────────────────────────────────────────────────────

/**
 * Extract noise instrument data from ROM.
 * Returns an array of 19 instruments.
 * Matches data/audio/noise_instruments.json format.
 */
export function extractNoiseInstruments(rom: BinaryReader): NoiseInstrument[] {
  // Noise instruments are at SFX_Noise_Instrument01_1 through _19_1
  // Each is a header: channel_count 1, channel 8, <addr>
  // The channel data is noise_note commands terminated by sound_ret
  const BANK = 0x02;
  const instruments: NoiseInstrument[] = [];

  for (let i = 1; i <= 19; i++) {
    // SFX_Noise_Instrument01_1 starts at 02:4003, each header is 3 bytes
    const headerOffset = bankOffset(BANK, 0x4003 + (i - 1) * 3);

    // Read header: first byte = dn(num_channels << 2, channel_id - 1), then dw address
    // const headerByte = rom.readByte(headerOffset);
    const chAddr = rom.readWord(headerOffset + 1);
    const dataOffset = bankOffset(BANK, chAddr);

    const steps: { length: number; volume: number; fade: number; param: number }[] = [];
    let pos = dataOffset;

    while (true) {
      const byte = rom.readByte(pos);

      if (byte === 0xFF) {
        // sound_ret — end of instrument
        break;
      }

      if ((byte & 0xF0) === 0x20) {
        // noise_note: $20 | length, then dn(volume, fade), then param byte
        const length = byte & 0x0F;
        const volFade = rom.readByte(pos + 1);
        const volume = (volFade >> 4) & 0x0F;
        const fadeRaw = volFade & 0x0F;
        const param = rom.readByte(pos + 2);

        steps.push({
          length,
          volume,
          fade: fadeRaw, // Store raw nibble — gen_music.js stores the unsigned value
          param,
        });
        pos += 3;
      } else {
        // Unknown byte, skip
        pos++;
      }
    }

    instruments.push({ steps });
  }

  return instruments;
}

// ── Music Track Extraction ──────────────────────────────────────────────────

/**
 * Parse a music header and extract channel count + channel pointers.
 */
function parseMusicHeader(rom: BinaryReader, bank: number, addr: number): { id: number; dataAddr: number }[] {
  const offset = bankOffset(bank, addr);

  // First byte: dn(num_channels << 2, channel_id - 1)
  const firstByte = rom.readByte(offset);
  const numChannels = ((firstByte >> 4) >> 2) + 1;
  const firstChId = (firstByte & 0x0F) + 1;
  const firstChAddr = rom.readWord(offset + 1);

  const channels: { id: number; dataAddr: number }[] = [];
  channels.push({ id: firstChId, dataAddr: firstChAddr });

  // Remaining channels (3 bytes each)
  for (let i = 1; i < numChannels; i++) {
    const entryOffset = offset + 3 + (i - 1) * 3;
    const chByte = rom.readByte(entryOffset);
    const chId = (chByte & 0x0F) + 1;
    const chDataAddr = rom.readWord(entryOffset + 1);
    channels.push({ id: chId, dataAddr: chDataAddr });
  }

  return channels;
}

/**
 * Decode commands from a channel's binary data.
 *
 * Strategy: decode the entire channel as a single sequential stream.
 * The gen_music.js reads all ASM lines in file order and produces a flat
 * command array. Subroutine code appears inline after the main body.
 * We replicate this by reading from the start address forward, not stopping
 * at intermediate sound_ret commands that end subroutines, until we've
 * consumed all code referenced by sound_call/sound_loop.
 *
 * @param isNoiseChannel - true if this is channel 4 (noise), which uses drum_speed instead of note_type
 * @param isSfx - true if decoding SFX data (enables square_note, noise_note, pitch_sweep commands)
 *
 * An SFX channel that runs `execute_music` is in music mode from then on: the engine
 * reads $10 and $20–$2F as notes there (engine_1.asm Audio1_sfx_note and
 * Audio1_pitch_sweep check BIT_EXECUTE_MUSIC), so they decode as notes.
 */
function decodeChannelCommands(
  rom: BinaryReader,
  bank: number,
  startAddr: number,
  isNoiseChannel: boolean,
  isSfx: boolean = false,
  startsInMusicMode: boolean = false,
): AudioCommand[] {
  // Two-pass approach:
  // Pass 1: Decode sequentially from startAddr, collecting all commands and
  //         tracking the furthest address referenced by sound_call or sound_loop.
  //         Keep reading past sound_ret as long as there are referenced addresses
  //         ahead that haven't been reached yet.
  // Pass 2: Resolve target addresses to command indices.

  const commands: AudioCommand[] = [];
  const cmdAddrs: number[] = [];    // bank-relative address of each command
  let pos = bankOffset(bank, startAddr);

  // Track the maximum ROM offset we need to decode to
  // (furthest sound_call/sound_loop target + its code)
  let maxTargetRomPos = pos; // At minimum, decode the start
  // BIT_EXECUTE_MUSIC: set by execute_music, never cleared before the channel ends
  let musicMode = startsInMusicMode;

  while (true) {
    const bankAddr = (pos & 0x3FFF) | 0x4000;
    cmdAddrs.push(bankAddr);

    const byte = rom.readByte(pos);

    if (byte === 0xFF) {
      // sound_ret
      commands.push({ cmd: 'sound_ret' });
      pos += 1;

      // Should we keep going? Only if there are referenced addresses
      // that we haven't reached yet, OR if the very next byte is also
      // a sound_ret (trailing "unused" sound_ret in ASM source).
      if (pos <= maxTargetRomPos) {
        continue; // More code to decode after this sound_ret
      }
      // Check for trailing sound_ret bytes (the ASM source often has
      // "sound_ret ; unused" after the last reachable code in a channel)
      if (rom.readByte(pos) === 0xFF) {
        // Include the trailing sound_ret
        cmdAddrs.push((pos & 0x3FFF) | 0x4000);
        commands.push({ cmd: 'sound_ret' });
        pos += 1;
      }
      break; // We've consumed everything
    }

    if (byte === 0xFE) {
      // sound_loop: count byte, 2-byte LE address
      const count = rom.readByte(pos + 1);
      const targetAddr = rom.readWord(pos + 2);
      commands.push({ cmd: 'sound_loop', count, target: 0, _targetAddr: targetAddr });

      // Update maxTarget if this target is ahead of current position
      const targetRomPos = bankOffset(bank, targetAddr);
      if (targetRomPos > maxTargetRomPos) {
        maxTargetRomPos = targetRomPos;
      }
      pos += 4;
      continue;
    }

    if (byte === 0xFD) {
      // sound_call: 2-byte LE address
      const targetAddr = rom.readWord(pos + 1);
      commands.push({ cmd: 'sound_call', target: 0, _targetAddr: targetAddr });

      const targetRomPos = bankOffset(bank, targetAddr);
      if (targetRomPos > maxTargetRomPos) {
        maxTargetRomPos = targetRomPos;
      }
      pos += 3;
      continue;
    }

    if (byte === 0xFC) {
      const packed = rom.readByte(pos + 1);
      commands.push({
        cmd: 'duty_cycle_pattern',
        d0: (packed >> 6) & 0x03,
        d1: (packed >> 4) & 0x03,
        d2: (packed >> 2) & 0x03,
        d3: packed & 0x03,
      });
      pos += 2;
      continue;
    }

    if (byte === 0xF8) {
      commands.push({ cmd: 'execute_music' });
      musicMode = true;
      pos += 1;
      continue;
    }

    if (byte === 0xF0) {
      const volByte = rom.readByte(pos + 1);
      commands.push({ cmd: 'volume', left: (volByte >> 4) & 0x0F, right: volByte & 0x0F });
      pos += 2;
      continue;
    }

    if (byte === 0xEE) {
      const panByte = rom.readByte(pos + 1);
      commands.push({ cmd: 'stereo_panning', left: (panByte >> 4) & 0x0F, right: panByte & 0x0F });
      pos += 2;
      continue;
    }

    if (byte === 0xED) {
      const tempoVal = rom.readWordBE(pos + 1);
      commands.push({ cmd: 'tempo', value: tempoVal });
      pos += 3;
      continue;
    }

    if (byte === 0xEC) {
      const duty = rom.readByte(pos + 1);
      commands.push({ cmd: 'duty_cycle', value: duty });
      pos += 2;
      continue;
    }

    if (byte === 0xEB) {
      const lenMinus1 = rom.readByte(pos + 1);
      const octPitch = rom.readByte(pos + 2);
      const octave = 8 - ((octPitch >> 4) & 0x0F);
      const pitch = octPitch & 0x0F;
      commands.push({ cmd: 'pitch_slide', length: lenMinus1 + 1, octave, pitch });
      pos += 3;
      continue;
    }

    if (byte === 0xEA) {
      const delay = rom.readByte(pos + 1);
      const depthRate = rom.readByte(pos + 2);
      commands.push({
        cmd: 'vibrato',
        delay,
        depth: (depthRate >> 4) & 0x0F,
        rate: depthRate & 0x0F,
      });
      pos += 3;
      continue;
    }

    if (byte === 0xE8) {
      commands.push({ cmd: 'toggle_perfect_pitch' });
      pos += 1;
      continue;
    }

    if (byte >= 0xE0 && byte <= 0xE7) {
      const octave = 8 - (byte & 0x07);
      commands.push({ cmd: 'octave', value: octave });
      pos += 1;
      continue;
    }

    if ((byte & 0xF0) === 0xD0) {
      const speed = byte & 0x0F;
      if (isNoiseChannel) {
        commands.push({ cmd: 'drum_speed', speed });
        pos += 1;
      } else {
        const volFade = rom.readByte(pos + 1);
        const volume = (volFade >> 4) & 0x0F;
        const fadeRaw = volFade & 0x0F;
        commands.push({ cmd: 'note_type', speed, volume, fade: fadeRaw });
        pos += 2;
      }
      continue;
    }

    if ((byte & 0xF0) === 0xC0) {
      const length = (byte & 0x0F) + 1;
      commands.push({ cmd: 'rest', length });
      pos += 1;
      continue;
    }

    if ((byte & 0xF0) === 0xB0 && isNoiseChannel) {
      const length = (byte & 0x0F) + 1;
      const instrument = rom.readByte(pos + 1);
      commands.push({ cmd: 'drum_note', instrument, length });
      pos += 2;
      continue;
    }

    // SFX-only commands (not in music mode, where these bytes are notes)
    if (isSfx && !musicMode && byte === 0x10) {
      const paramByte = rom.readByte(pos + 1);
      const length = (paramByte >> 4) & 0x0F;
      const shiftRaw = paramByte & 0x0F;
      let shift: number;
      if (shiftRaw & 0x08) {
        shift = -(shiftRaw & 0x07);
        if ((shiftRaw & 0x07) === 0) {
          shift = 8;
        }
      } else {
        shift = shiftRaw;
      }
      commands.push({ cmd: 'pitch_sweep', length, shift });
      pos += 2;
      continue;
    }

    if (isSfx && !musicMode && byte >= 0x20 && byte <= 0x2F) {
      const length = byte & 0x0F;
      const volFade = rom.readByte(pos + 1);
      const volume = (volFade >> 4) & 0x0F;
      const fadeRaw = volFade & 0x0F;

      if (isNoiseChannel) {
        const param = rom.readByte(pos + 2);
        commands.push({ cmd: 'noise_note', length, volume, fade: fadeRaw, param });
        pos += 3;
      } else {
        const frequency = rom.readWord(pos + 2);
        commands.push({ cmd: 'square_note', length, volume, fade: fadeRaw, frequency });
        pos += 4;
      }
      continue;
    }

    if (byte < 0xC0) {
      const pitch = (byte >> 4) & 0x0F;
      const length = (byte & 0x0F) + 1;
      commands.push({ cmd: 'note', pitch, length });
      pos += 1;
      continue;
    }

    // Unknown/unhandled byte — safety bail
    pos += 1;
  }

  // Build address → command index map
  const addrToIdx = new Map<number, number>();
  for (let i = 0; i < cmdAddrs.length; i++) {
    addrToIdx.set(cmdAddrs[i], i);
  }

  // A target outside this channel's own stream points into another channel's data: SFX_Battle_36_Ch6 loops
  // into SFX_Battle_36_Ch5.loop1, Music_FinalBattle_Ch1 calls Music_FinalBattle_Ch2.sub2. The engine just moves
  // this channel's command pointer there, so decode that code as its own stream and append it to this channel.
  // The channel keeps its own loop counter and BIT_EXECUTE_MUSIC state, as in audio/engine_*.asm.
  // Only reachable jumps count: the sequential decode also reads past a song's end into data that never runs,
  // and such dead jumps keep their old index-0 placeholder.
  const reachable = new Set<number>();
  const pending = [0];
  while (pending.length > 0) {
    for (let i = pending.pop()!; i < commands.length && !reachable.has(i); i++) {
      reachable.add(i);
      const cmd = commands[i];
      if (cmd.cmd === 'sound_ret') break;
      if (cmd.cmd !== 'sound_loop' && cmd.cmd !== 'sound_call') continue;
      const known = addrToIdx.get(cmd._targetAddr as number);
      if (known !== undefined) pending.push(known);
      if (cmd.cmd === 'sound_loop' && cmd.count === 0) break; // an infinite loop never falls through
    }
  }
  const ownCount = commands.length;
  for (let i = 0; i < ownCount; i++) {
    const targetAddr = commands[i]._targetAddr as number | undefined;
    if (targetAddr === undefined || addrToIdx.has(targetAddr) || !reachable.has(i)) continue;
    const offset = commands.length;
    const foreign = decodeChannelCommands(rom, bank, targetAddr, isNoiseChannel, isSfx, musicMode);
    for (const cmd of foreign) {
      if (typeof cmd.target === "number" && (cmd.cmd === "sound_loop" || cmd.cmd === "sound_call")) cmd.target += offset;
      commands.push(cmd);
    }
    addrToIdx.set(targetAddr, offset);
  }

  // Resolve sound_call and sound_loop targets
  for (const cmd of commands) {
    if (cmd._targetAddr !== undefined) {
      const targetAddr = cmd._targetAddr as number;
      // Every reachable target was decoded above; an unresolved one here sits in dead data.
      cmd.target = addrToIdx.get(targetAddr) ?? 0;
      delete cmd._targetAddr;
    }
  }

  return commands;
}

/**
 * Extract a single music track from ROM.
 * Returns data matching data/audio/music/<name>.json format.
 */
export function extractMusic(rom: BinaryReader, trackName: string): MusicData | null {
  const header = MUSIC_HEADERS[trackName.toLowerCase()];
  if (!header) return null;

  const channelInfos = parseMusicHeader(rom, header.bank, header.addr);
  const channels: ChannelData[] = [];

  for (const info of channelInfos) {
    const isNoiseChannel = info.id === 4;
    const commands = decodeChannelCommands(rom, header.bank, info.dataAddr, isNoiseChannel);
    channels.push({ id: info.id, commands });
  }

  return { channels };
}

// ── SFX Extraction ──────────────────────────────────────────────────────────

/**
 * Extract a single SFX from ROM.
 * Returns data matching data/audio/sfx/<name>.json format.
 */
export function extractSfx(rom: BinaryReader, sfxName: string): MusicData | null {
  const header = SFX_HEADERS[sfxName.toLowerCase()];
  if (!header) return null;
  return extractSfxAt(rom, header.bank, header.addr);
}

/** Decode an SFX at an explicit header, also used to verify audio-bank variants. */
export function extractSfxAt(rom: BinaryReader, bank: number, addr: number): MusicData {
  const channelInfos = parseMusicHeader(rom, bank, addr);
  const channels: ChannelData[] = [];

  for (const info of channelInfos) {
    // SFX channels are 5-8. Channel 8 = noise
    const isNoiseChannel = info.id === 8;
    // SFX_Pokeflute is the exceptional Audio 1 header on CHAN3. PlayMusic starts
    // that channel in music mode; its note bytes overlap SFX-only opcodes otherwise.
    const pokefluteMusicMode = bank === 0x02 && addr === 0x4228 && info.id === 3;
    const commands = decodeChannelCommands(rom, bank, info.dataAddr, isNoiseChannel, true, pokefluteMusicMode);
    channels.push({ id: info.id, commands });
  }

  return { channels };
}

/** audio/poke_flute.asm: source pointers without a header. Preserve command order, including CH5's
 * tempo before execute_music. battle_flute_audio.ts plays these channels in battle. */
export function extractSfxChannelsAt(
  rom: BinaryReader, bank: number, pointers: readonly { id: number; addr: number }[],
): MusicData {
  return { channels: pointers.map(({ id, addr }) => ({
    id, commands: decodeChannelCommands(rom, bank, addr, id === 8, true),
  })) };
}

// Suppress unused function warning
void decodeFade;


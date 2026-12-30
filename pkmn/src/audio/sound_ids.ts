// constants/music_constants.asm: (header address - SFX_Headers_1) / 3.
// All 49 music headers; PokeFluteInBattle is a direct channel-pointer routine, not a sound ID.
import type { SoundIdentity } from './play_sound';
import { CRY_SFX_START, isCry } from './sfx_modifiers';

export const MUSIC_IDS = {
  pallettown: { id: 0xba, bank: 0x02 },
  pokecenter: { id: 0xbd, bank: 0x02 },
  gym: { id: 0xc0, bank: 0x02 },
  cities1: { id: 0xc3, bank: 0x02 },
  cities2: { id: 0xc7, bank: 0x02 },
  celadon: { id: 0xca, bank: 0x02 },
  cinnabar: { id: 0xcd, bank: 0x02 },
  vermilion: { id: 0xd0, bank: 0x02 },
  lavender: { id: 0xd4, bank: 0x02 },
  ssanne: { id: 0xd8, bank: 0x02 },
  meetprofoak: { id: 0xdb, bank: 0x02 },
  meetrival: { id: 0xde, bank: 0x02 },
  museumguy: { id: 0xe1, bank: 0x02 },
  safarizone: { id: 0xe5, bank: 0x02 },
  pkmnhealed: { id: 0xe8, bank: 0x02 },
  routes1: { id: 0xeb, bank: 0x02 },
  routes2: { id: 0xef, bank: 0x02 },
  routes3: { id: 0xf3, bank: 0x02 },
  routes4: { id: 0xf7, bank: 0x02 },
  indigoplateau: { id: 0xfb, bank: 0x02 },
  gymleaderbattle: { id: 0xea, bank: 0x08 },
  trainerbattle: { id: 0xed, bank: 0x08 },
  wildbattle: { id: 0xf0, bank: 0x08 },
  finalbattle: { id: 0xf3, bank: 0x08 },
  defeatedtrainer: { id: 0xf6, bank: 0x08 },
  defeatedwildmon: { id: 0xf9, bank: 0x08 },
  defeatedgymleader: { id: 0xfc, bank: 0x08 },
  titlescreen: { id: 0xc3, bank: 0x1f },
  credits: { id: 0xc7, bank: 0x1f },
  halloffame: { id: 0xca, bank: 0x1f },
  oakslab: { id: 0xcd, bank: 0x1f },
  jigglypuffsong: { id: 0xd0, bank: 0x1f },
  bikeriding: { id: 0xd2, bank: 0x1f },
  surfing: { id: 0xd6, bank: 0x1f },
  gamecorner: { id: 0xd9, bank: 0x1f },
  yellowintro: { id: 0xdc, bank: 0x1f },
  dungeon1: { id: 0xdf, bank: 0x1f },
  dungeon2: { id: 0xe3, bank: 0x1f },
  dungeon3: { id: 0xe7, bank: 0x1f },
  cinnabarmansion: { id: 0xeb, bank: 0x1f },
  pokemontower: { id: 0xef, bank: 0x1f },
  silphco: { id: 0xf2, bank: 0x1f },
  meeteviltrainer: { id: 0xf5, bank: 0x1f },
  meetfemaletrainer: { id: 0xf8, bank: 0x1f },
  meetmaletrainer: { id: 0xfb, bank: 0x1f },
  surfingpikachu: { id: 0x99, bank: 0x20 },
  meetjessiejames: { id: 0x9c, bank: 0x20 },
  yellowunusedsong: { id: 0x9f, bank: 0x20 },
  gbprinter: { id: 0xa3, bank: 0x20 },
} as const satisfies Record<string, SoundIdentity>;

// Extracted SFX IDs (bank $02 except battle-bank-only RUN). Playback variants remain V5.
export const SFX_IDS = {
  denied: 0xa5,
  fly: 0xa4,
  press_ab: 0x90,
  start_menu: 0x8f,
  heal_hp: 0x8d,
  heal_ailment: 0x8e,
  healing_machine: 0x9e,
  collision: 0xb4,
  go_inside: 0xad,
  go_outside: 0xb5,
  save: 0xb6,
  purchase: 0xb2,
  swap: 0xae,
  withdraw_deposit: 0xab,
  cut: 0xac,
  get_item1: 0x86,
  get_item2: 0x89,
  get_key_item: 0x94,
  turn_on_pc: 0x99,
  turn_off_pc: 0x9a,
  enter_pc: 0x9b,
  shrink: 0x9c,
  switch: 0x9d,
  run: 0x97, // SFX_Run, bank $08 only; the battle's RUN plays it.
  poisoned: 0x97, // SFX_Poisoned, banks $02 and $1f (poison.asm). Bank $08's $97 stays run.
  push_boulder: 0xa8, // VendingMachineMenu's delivery sound (vending_machine.asm)
  safari_zone_pa: 0xb9, // ShakeElevator's end announcement (engine/overworld/elevator.asm)
  ss_anne_horn: 0xa9,
  pokeflute: 0xb8, // SFX_Pokeflute, Audio 1, channel 3
  arrow_tiles: 0xa7,
  teleport_exit1: 0x9f, teleport_enter1: 0xa0, teleport_exit2: 0xa1, teleport_enter2: 0xa3,
  // V5g3 checkpoint-03 (note 108): the ledge hop (ledges.asm:53) and the Town Map's input (town_map.asm:76).
  trade_machine: 0x98,
  ledge: 0xa2,
  tink: 0x8c,
  // Opening checkpoint-05 (note 114): the title's bounce (title.asm:90) and its whoosh (title.asm:139). Audio 3
  // only (sfxheaders3.asm); the title selects bank $1f first (PrepareTitleScreen).
  intro_crash: 0xbc,
  intro_whoosh: 0xbd,
  // Opening checkpoint-09 (note 120): AnimateShootingStar's sound (splash.asm:31), Audio 3 only; Init selects bank $1f.
  shooting_star: 0xc2,
  // D4 checkpoint-03a: Audio 3's SFX_Headers_3 entries in sfxheaders3.asm.
  slots_stop_wheel: 0xbe,
  slots_reward: 0xbf,
  slots_new_spin: 0xc0,
} as const;

export function musicIdentity(name: string): SoundIdentity | undefined {
  return Object.prototype.hasOwnProperty.call(MUSIC_IDS, name) ? MUSIC_IDS[name as keyof typeof MUSIC_IDS] : undefined;
}

export function musicNameForSound(id: number, bank: number): string | undefined {
  return Object.entries(MUSIC_IDS).find(([, sound]) => sound.id === id && sound.bank === bank)?.[0];
}

/**
 * TextCommandSounds (home/text.asm:552–559): the SFX each text `sound` command requests. The cries and the unused
 * Pokédex rating are not here. The same id plays a different body per bank: SFX_GET_ITEM_1 is SFX_Level_Up while
 * the battle engine (bank $08) is loaded. V5g1 checkpoint-03 (note 104).
 */
export const TEXT_SOUND_IDS = {
  get_item1: 0x86, caught_mon: 0x9a, get_item2: 0x89, get_key_item: 0x94, dex_page_added: 0x98,
} as const satisfies Record<string, number>;

export function textSoundId(name: string): number | undefined {
  return Object.prototype.hasOwnProperty.call(TEXT_SOUND_IDS, name) ? TEXT_SOUND_IDS[name as keyof typeof TEXT_SOUND_IDS] : undefined;
}

/**
 * V5g1 checkpoint-02 (note 103): the file PlaySound plays for an SFX id in each audio bank, for every id in
 * SFX_IDS or TEXT_SOUND_IDS. Each engine reads its own SFX_Headers_N (home/audio.asm DetermineAudioFunction;
 * audio/engine_1.asm:1386–1398). A value is the committed file whose body is that bank's entry; an id with no
 * such file is absent. extraction.test.ts recomputes this table from the ROM.
 */
export const SFX_FILES: Readonly<Record<0x02 | 0x08 | 0x1f | 0x20, Readonly<Record<number, string>>>> = {
  0x02: {
    0x86: 'get_item1', 0x89: 'get_item2', 0x8c: 'tink', 0x8d: 'heal_hp', 0x8e: 'heal_ailment', 0x8f: 'start_menu', 0x90: 'press_ab',
    0x94: 'get_key_item', 0x97: 'poisoned', 0x99: 'turn_on_pc', 0x9a: 'turn_off_pc', 0x9b: 'enter_pc', 0x9c: 'shrink', 0x9d: 'switch',
    0xa4: 'fly',
    0x9e: 'healing_machine', 0x9f: 'teleport_exit1', 0xa0: 'teleport_enter1', 0xa1: 'teleport_exit2', 0xa3: 'teleport_enter2', 0xab: 'withdraw_deposit', 0xac: 'cut', 0xad: 'go_inside', 0xae: 'swap',
    0x98: 'trade_machine', 0xa2: 'ledge', 0xa5: 'denied', 0xb2: 'purchase', 0xb4: 'collision', 0xb5: 'go_outside', 0xb6: 'save',
    0xa7: 'arrow_tiles', 0xa8: 'push_boulder', 0xa9: 'ss_anne_horn', 0xb8: 'pokeflute', 0xb9: 'safari_zone_pa',
  },
  0x08: {
    0x86: 'level_up', 0x89: 'get_item2', 0x8c: 'tink', 0x8d: 'heal_hp', 0x8e: 'heal_ailment', 0x8f: 'start_menu', 0x90: 'press_ab',
    0x94: 'ball_poof_noise', 0x97: 'run', 0x98: 'dex_page_added', 0x9a: 'caught_mon', 0x9e: 'faint_fall',
  },
  0x1f: {
    0x86: 'get_item1', 0x89: 'get_item2', 0x8c: 'tink', 0x8d: 'heal_hp', 0x8e: 'heal_ailment', 0x8f: 'start_menu', 0x90: 'press_ab',
    0x94: 'get_key_item', 0x97: 'poisoned', 0x99: 'turn_on_pc_3', 0x9a: 'turn_off_pc', 0x9b: 'enter_pc_3', 0x9c: 'shrink', 0x9d: 'switch_3',
    0x9e: 'healing_machine', 0x9f: 'teleport_exit1', 0xa0: 'teleport_enter1', 0xa1: 'teleport_exit2', 0xa3: 'teleport_enter2', 0xab: 'withdraw_deposit', 0xac: 'cut', 0xad: 'go_inside_3', 0xae: 'swap',
    0x98: 'trade_machine', 0xa2: 'ledge', 0xa5: 'denied', 0xb2: 'purchase', 0xb4: 'collision', 0xb5: 'go_outside', 0xb6: 'save_3',
    0xa4: 'fly', 0xa7: 'arrow_tiles', 0xa8: 'push_boulder', 0xa9: 'ss_anne_horn', 0xbc: 'intro_crash', 0xbd: 'intro_whoosh',
    0xbe: 'slots_stop_wheel', 0xbf: 'slots_reward', 0xc0: 'slots_new_spin', 0xc2: 'shooting_star',
  },
  0x20: { 0x86: 'get_item1', 0x89: 'get_item2', 0x8c: 'tink', 0x8d: 'heal_hp', 0x8e: 'heal_ailment', 0x8f: 'start_menu', 0x90: 'press_ab' },
};

/** MoveSoundTable's SFX ID to decoded file name. Data only until move animation checkpoint-02. */
export const MOVE_SFX_FILES: Readonly<Record<number, string>> = {
  0x9d: 'peck', 0x9e: 'faint_fall', 0x9f: 'battle_09', 0xa0: 'pound', 0xa1: 'battle_0b', 0xa2: 'battle_0c',
  0xa3: 'battle_0d', 0xa4: 'battle_0e', 0xa5: 'battle_0f', 0xa6: 'damage', 0xa7: 'not_very_effective',
  0xa8: 'battle_12', 0xa9: 'battle_13', 0xaa: 'battle_14', 0xab: 'vine_whip', 0xad: 'battle_17',
  0xae: 'battle_18', 0xaf: 'battle_19', 0xb0: 'super_effective', 0xb1: 'battle_1b', 0xb2: 'battle_1c',
  0xb3: 'doubleslap', 0xb4: 'battle_1e', 0xb6: 'horn_drill', 0xb7: 'battle_20', 0xb8: 'battle_21',
  0xb9: 'battle_22', 0xba: 'battle_23', 0xbb: 'battle_24', 0xbd: 'battle_25', 0xbe: 'battle_26',
  0xbf: 'battle_27', 0xc2: 'battle_28', 0xc5: 'battle_29', 0xc7: 'battle_2a', 0xca: 'battle_2b',
  0xcc: 'battle_2c', 0xcf: 'psybeam', 0xd2: 'battle_2e', 0xd5: 'battle_2f', 0xd8: 'psychic_m',
  0xdb: 'battle_31', 0xdd: 'battle_32', 0xdf: 'battle_33', 0xe1: 'battle_34', 0xe4: 'battle_35',
  0xe6: 'battle_36', 0xe9: 'trainer_appeared',
};

/** DetermineAudioFunction: banks $02, $08 and $1f pick their engines; any other bank falls to Audio 4. */
export function sfxNameForSound(id: number, bank: number): string | undefined {
  if (isCry(id) && (id - CRY_SFX_START) % 3 === 0) {
    const base = (id - CRY_SFX_START) / 3;
    return `cry${base.toString(16).padStart(2, '0')}`;
  }
  const table = bank === 0x02 || bank === 0x08 || bank === 0x1f ? SFX_FILES[bank] : SFX_FILES[0x20];
  // Audio 2's other slots are its battle sounds, committed under their own names: after a lost battle the Vermilion Gym
  // door's $ad is SFX_Battle_17, not SFX_Go_Inside, because the battle music's bank is still loaded.
  return table[id] ?? (bank === 0x08 ? MOVE_SFX_FILES[id] : undefined);
}


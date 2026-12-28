/**
 * Every SFX `npm run setup` extracts (rom/extractors/audio.ts SFX_HEADERS), preloaded once
 * audio starts so playSFX starts a sound in the frame it's called, as PlaySound does.
 * sfx_jingles.test.ts keeps this list equal to data/audio/sfx/.
 */
export const EXTRACTED_SFX: readonly string[] = [
  'collision', 'cut', 'denied', 'enter_pc', 'fly', 'get_item1', 'get_item2', 'get_key_item',
  'go_inside', 'go_outside', 'heal_ailment', 'heal_hp', 'healing_machine', 'poisoned', 'press_ab', 'purchase', 'run', 'save', 'shrink', 'start_menu', 'swap',
  'teleport_exit1', 'teleport_enter1', 'teleport_exit2', 'teleport_enter2',
  'turn_off_pc', 'turn_on_pc', 'withdraw_deposit', 'ss_anne_horn', 'push_boulder', 'safari_zone_pa', 'pokeflute',
  // V5g1 checkpoint-02: Audio 3's own bodies, played while a bank-$1f song is loaded (sound_ids.ts SFX_FILES).
  'enter_pc_3', 'save_3', 'turn_on_pc_3', 'switch_3', 'go_inside_3',
  // V5g3 checkpoint-03: the ledge hop and the Town Map's input.
  'ledge', 'tink',
  // Opening checkpoint-05: the title's two sounds (Audio 3 only); checkpoint 09: the star's.
  'intro_crash', 'intro_whoosh', 'shooting_star', 'switch',
  // D4 checkpoint-03a: slot wheel/spin sounds (Audio 3 while Game Corner music plays).
  'slots_new_spin', 'slots_reward', 'slots_stop_wheel',
  // D4 checkpoint-05: the Rocket Hideout's Audio 3 spinner sound.
  'arrow_tiles',
];

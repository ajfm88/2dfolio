# Audio Architecture

**2026-11-19 handoff:** the separate display-clock unit1 is closed (Sonnet `d09c218f`, Grok PASS `64afc3ce`).
Next is unit2 planning only, including source-derived handler/foreground costs and **shooting_star SFX194**
that survives an early star skip through setup until real PlayMusic clears it. The c1 predictor below remains
limited to its three-channel SFX-free domain; do not feed that setup interval to it, stop the SFX early, or
use a recorded/fixed remainder. No audio ownership or movie/Boot wiring was installed by unit1. General
O-59 timing/clip corrections remain before15. Today ends at context closeout.

Opening checkpoint-12b2c1 (note 127 §9; Nemotron review PASS 961e1dec; unused until checkpoint-12b2c2-3) adds `introMusicUpdateCycles` and `timedIntroMusicUpdate` in `intro_music_timing.ts`. The forecast reads the live `MusicEngine` and its `MusicData` and returns machine cycles for one `Audio1_UpdateMusic`, from entry through `RET`. The incoming `CALL`, fade, low-health alarm, interrupt dispatch and synthesizer samples are excluded. The paired helper forecasts first, ticks the real engine once, then charges that cost on the supplied clock. The domain is the movie's linear three-channel song: tempo, volume, duty, vibrato, note type, octave, note, rest and terminal `sound_ret`. Other channels, SFX, drums, pitch slides and the page audio facade stay outside it. Nothing in the game calls it yet.

Opening checkpoint-12b2c2-2c1 (note 132) adds `introSetupAudioSegments` and `introSetupAudioCycles` for the `Audio1_UpdateMusic` callee during setup. Its six timing classes are idle, waiting, note lengths 4, 8 and 15, and sound end. `SfxEngine.observeChannel` supplies the read-only channel state for the forecast. The movie-song predictor has no view of SFX, so use this forecast for setup until PlayMusic clears SFX 194. Nothing in the game calls the new forecast yet.

Opening checkpoint-05 (note 114; reviewed and user-verified 2026-11-17) preloads and plays the title's `intro_crash` ($BC) and `intro_whoosh` ($BD) through Audio 3 ($1f); checkpoint-09 (note 120 section 9; implemented, review pending) now preloads and plays `shooting_star` ($C2, channel 5) during Boot's star animation. Boot sets both audio bank bytes to $1F after LoadSGB and requests the sound in tick 331's step. The facade adds `setAudioBank` (both bank bytes), `stopAllMusic` (SA without changing the fade control) and `playNewMusic` (PlaySound in the current bank). The title preloads clips 1 and 11 at boot and is the PCM player's first game caller: clip 1 freezes 46 ticks on the boot path (note 114 section 2.4); checkpoint-06 must count the B-return path separately. The title song is preloaded at the splash click and starts only after the clip.

Opening checkpoint-04 (note 113 §9) implements the PCM player: 45 machine cycles per sample (1,048,576 / 45, about 23,301.7 Hz), MSB first, rendered in the synthesizer callback. The facade loads clips on demand; its frame program waits three frames, sets NR50 to $77, plays on the wave channel, leaves that channel silent until its next note, and clears the four SFX ids, drum occupancy and alarm CHAN5 id without stopping music. A separate CPU-freeze counter suppresses program, input, Random and audio updates for N - 1 ticks (46/82/36/72 for clips 1/4/11/37); the pending N-th VBlank is serviced, while the hardware clock continues. The music holds its register state; play time retains its existing wall-clock behavior. Checkpoint-05 bounds the boot title handler (note 114 section 2.4); the B-return and battle handler costs remain for checkpoints 06 and 15. `_playPikachuClip(n = 1)` loads and starts immediately, skipping the three-frame wait. The title now preloads clips 1 and 11 and plays clip 1 (checkpoint-05). Reviewed (note 113 §10); the user heard clips 1 and 11 (§11).

Opening checkpoint-03 (note 112 §8) extracts clips 1, 4, 11 and 37 as `audio/pikachu_cries/pikachu_cry_N.json`: `id`, `length`, and the played bytes in lowercase hexadecimal, most significant bit first. The title plays clip 1 since checkpoint-05; the battle calls remain for checkpoint-15. Note 112 §2.1 reads the PCM loop as 45 machine cycles per sample (about 23,301.7 Hz); checkpoint-04 re-derives this from the ASM in its timing test.

Opening checkpoint-01 (note 110 §13) extracts Audio 3-only `intro_crash`, `intro_whoosh` and `shooting_star` (IDs $BC, $BD, $C2; channels 8, 8, 5; return updates 20, 34, 77). The title preloads and plays the first two (checkpoint-05); Boot now preloads and plays shooting_star through SFX_IDS and SFX_FILES[$1F] (checkpoint-09).

D3 checkpoint-04 adds `push_boulder`, SFX `$A8`, for the vending machine. **A new sound needs its row in `SFX_IDS` and `SFX_FILES`**:
without one `playSFX` takes the debug path, which stops every other SFX. `sound_ids.test.ts` checks every preloaded name.

C2 checkpoint-05a adds the S.S. Anne horn, SFX `$A9`. Audio 1's header is at bank `$02:$41FB`; Surfing selects the
Audio 3 header at `$1F:$41FB`, whose channel pointers differ but decode to the same commands. `SFX_FILES` maps both
banks to one `ss_anne_horn` asset, so setup writes one JSON and the runtime preload has one name. The departure's
first `PlaySoundWaitForCurrent` waits for a pre-existing effect before requesting the horn; it does not wait for the
new horn to finish. The second horn is requested without either wait.

V5g2 (note 105, #134; user-verified) gives field `PlaySound` the cartridge's
priority walk through `sfx_priority.ts`, shared with `BattleAudio.accepts`: visit the header last to first,
clear each accepted channel immediately, and return at the first refusal, preserving the partial clear.
An empty channel accepts; otherwise lower/equal ids win, with CHAN8's drum rules at `$14`. `installSfx`
installs without stopping other channels, so field SFX on different channels play together. The field's
channel/file records count only while that channel is active; named `isSfxPlaying` therefore still finds
collision on CHAN5 after a later CHAN8 request. Pending loads still count. Music requests leave ids idle.
The battle's existing owner/alarm behavior is unchanged. Direct `SfxEngine.play` callers and the id-less
debug path retain replace-all behavior; production field requests use the priority walk.

A5d CP2 adds `battle_music.ts`'s numeric song choice and the facade's `playBattleMusic` generator.
Prime at E: clear fade control / SA, yield one frame; resume at E+1: PM of the chosen song, return.
Gym-leader precedence, Lance and RIVAL3 are tested against source IDs. CP4 preloads all four battle tracks
after audio unlock and drives this generator for every battle entry, followed by the second DelayFrame.
A5c1 CP5 adds `low_health_alarm.ts`. The callback runs after the fade and before music. Nothing sets bit 7 until A5c3. Note 66 §10.19.

A5c3d checkpoint-03 adds **unused data only** for Audio2 (bank $08) `level_up` ($4192, channels5/6/7),
`faint_fall` ($41DA, channel5) and `faint_thud` ($41BF, channels5/8). Setup emits the JSON and static mirrors;
the runtime preload list remains unchanged. Its census test now accounts for exactly these three unused files.
No playback duration or bank/priority bridge is implemented by this data addition (note70 §9.5).

V5g3 checkpoint-03 (note 108, user-verified) preloads `ledge` and `tink`
and adds their field ids (`$A2` and `$8C`, 23 ids total). `SFX_FILES` maps `tink` to the same body in
all four banks, and `ledge` in `$02` and `$1f` only; neither `$08` nor `$20` has a ledge row.
The hop's arming pass plays `ledge`; the Town Map plays `tink` on A/B/Up/Down, with Up then Down
checked before closing. `ledge` is CHAN5, returns on update 17, and Audio 3's body is identical.
No generated files or timing change. Extraction trace: note 107; bank-table probe: note 108.

Layers: extraction (ROM → JSON), request/fade state, music/SFX interpreters, and the synthesizer
(Web Audio `ScriptProcessorNode`).

The unused A5c3d `battle/battle_audio.ts` adapter opts into channel-ID activity, the CHAN5 alarm's
next-command return, raw pulse fractional timing, and dynamic cry/battle classification. It binds the
real MusicEngine drum owner for priority and ID clearing, and can share PlaySound's current/saved banks.
`playSwap` is a serviced-frame Program: pause/mute music, DelayFrame, switch both banks to Audio1,
wait/play/wait, then restore both banks and clear pause. Synthesizer output routing is separate from
DAC/volume state so enabling an alarm channel or muting music does not consume a sound_ret.
Without the adapter the existing engine behavior is unchanged. The production import guard excludes it.

| File | Purpose |
|---|---|
| `index.ts` | `initAudio()`, `resumeAudio()`, `playMusic(name)`, `playSFX(name)`, `stopMusic()`, `tickAudio()`, `isSoundFinished()` (A1a), `isAudioChannelActive(id)` across both interpreters, `fadeOutAndStopMusic(control)` / `isAudioFadingOut()` (healing CP2), the SFX preload, the `_playSFX(name)` console helper |
| `play_sound.ts` | Pure numeric WRAM/request state: distinct PM/PS/PN/PW/SA/DM/DF, banks, queued sound and FadeOutAudio; map-music CP2 |
| `sound_ids.ts` | All 49 header-backed music IDs/banks and 20 extracted SFX IDs; refs-checked; the direct PokeFluteInBattle routine has no header ID |
| `request_host.ts` | `engineHost`: the one `PlaySoundHost` over the synth and engines (volume, ID clear + `cancelDrum`, StopAllAudio, DetermineAudioFunction, sound-finished) |
| `audio_flags.ts` | Transient WRAM bits as plain module state: `BIT_NO_AUDIO_FADE_OUT` (StatusScreen) and `BIT_NO_MAP_MUSIC` (the Pallet escort, cleared in the Lab) |
| `fade_audio.ts` | `AudioFade` = `fadeOutAndStopMusic` (control + SA), `isFadingOut`, `tick`, over a `PlaySound`. No standalone shims since map-music CP3 |
| `rival_start.ts` | Selects the committed MeetRival alternate entries for `rivalAlternate`, `rivalAlternateTempo` and `rivalAlternateStartAndTempo` without changing the engine or cached data |
| `sound_channel.ts` | **(A1a)** `SoundChannel`: one software channel of `Audio1_UpdateMusic`, the interpreter the music and music-mode SFX share (DECISIONS #40) |
| `music_engine.ts` | The track's channels (CHAN1–4) and `wMusicTempo`; suppression while SFX play; `releaseChannel`; channel 8's drum occupancy |
| `sfx_engine.ts` | SFX on channels 5–8 overriding music channels 1–4: SFX-mode `square_note` / `noise_note` / `pitch_sweep`, or, after `execute_music`, a `SoundChannel` at tempo $0100; Audio 1's POKÉ FLUTE directly installs a music-mode CHAN3 |
| `low_health_alarm.ts` | **(A5c1 CP5)** `wLowHealthAlarm`, the CHAN5 id and the disabled flag; pulse 1's `$E2` envelope. Not saved. Bit 7 is unset until A5c3 |
| `sound_wait.ts` | **(A1a)** `audioUpdate()` (fade, alarm, music, then SFX), `soundFinished()` (bit 7 returns at once, else channels 5, 6, 8); `updateMusic6Times()` advances music/SFX only. Opening checkpoint-12a adds `updateMusicCTimes(music, sfx, count)`: music then SFX, nullable owners, no fade, alarm or wall-clock tick. A byte count of 0 runs 256 passes. The six-pass function delegates with 6. The facade `updateMusicCTimes(count)` has no production caller yet |
| `sfx_names.ts` | **(A1a)** the extracted SFX, preloaded |
| `synthesizer.ts` | Per-sample generation of all 4 channels: pulse (phase accumulator + duty table + the alarm's 64 Hz envelope), wave (32-sample lookup), noise (LFSR + 64 Hz hardware envelope in the callback) |
| `frequency_table.ts` | Note → Hz, matching `Audio1_CalculateFrequency` (SRA shift, octave 1 = highest); `waveRegisterToHz` (65536/(2048−x)) |
| `src/rom/extractors/audio.ts` | Parses binary music/SFX commands from the ROM; an SFX channel decodes as music after `execute_music` |

- **Music JSON** (`audio/music/*.json`): `channels[].commands[]` — `tempo`,
  `volume`, `note_type`, `octave`, `note`, `rest`, `duty_cycle`, `vibrato`,
  `pitch_slide`, `drum_speed`, `drum_note`, `sound_call` / `sound_loop` / `sound_ret`.
- **SFX JSON** (`audio/sfx/*.json`): ordinary channels 5–8 — `square_note`, `noise_note`,
  `pitch_sweep`, `duty_cycle`, `sound_loop`, `sound_ret`; a music-mode channel starts with
  `execute_music` and then uses the music commands (the item jingles `get_item1` /
  `get_item2`, A1a). Audio 1's POKÉ FLUTE is the direct-channel exception: its header
  starts a music-mode command stream on CHAN3 without `execute_music`.
- **Channel 1's sweep (A3 checkpoint-03, 2026-11-25).** `pitch_sweep` is only an NR10 write
  (`Audio1_pitch_sweep`); `GBSynthesizer` runs the sweep on the frame sequencer's free-running 128 Hz
  sample clock, with a shadow register, a pace-0-as-8 timer, and overflow past 2047 turning channel 1 off
  until the next trigger. Every CH1 note is a trigger (NR14 bit 7), from SFX, music or the low-health alarm, and
  NR10 persists between sounds. Before this, `SfxEngine` stepped the sweep once per frame (half the rate) and
  clamped at 2047 instead of cutting off. That made SFX_POISONED and the other 15 sweep SFX sound wrong. The
  per-frame `freq0` writes it logged were dropped from the battle ledgers (`pulse_sweep.test.ts`).
- **A5b3** adds `get_key_item` (music mode, channels 5–7, return on update 121)
  and `turn_on_pc` / `turn_off_pc` / `enter_pc` (SFX mode, channel 5, return on
  70 / 18 / 22). They are extracted and preloaded; their game call sites await
  A5b4–A5b7. `sfx_key_item_pc.test.ts` pins pitch, timing, waits and music hand-off.
- **Intro animation CP2** adds preloaded `shrink`: bank `$02`, header `$41d4`, ID `$9c`, CHAN5 body `$44ec`.
  The music table independently uses `$9c` for `meetjessiejames` in bank `$20`; reverse lookup keeps both.
  The speech's SHRINK request is CP4; CP2 changes only extraction, registration and preload (note 64 §10.10).
- **Audio-bank rule:** the cartridge's PlaySound selects the current music's `wAudioROMBank`.
  V5g1 checkpoint-02 (note 103 §10, #132; reviewed, awaiting the user's SAVE play-test) uses `SFX_FILES` in
  `sound_ids.ts`: `(bank, id) → committed file`, recomputed from the ROM by `extraction.test.ts`.
  Banks `$02`, `$08` and `$1f` use their rows; any other bank defaults to Audio 4 (`$20`), as
  `DetermineAudioFunction` does. Bank `$08` falls back to `MOVE_SFX_FILES`, Audio 2's own battle sounds (C3 checkpoint-05:
  the Vermilion Gym door after a lost battle plays `SFX_Battle_17`). An unmapped pair plays nothing and warns once per pair per page.
  Music identity is checked first. `SFX_IDS` and `isSfxPlaying(name)`'s file-name comparison are unchanged.
  The three Audio 3 files are preloaded without new ids: `save_3` (37 updates), `turn_on_pc_3` (81)
  and `enter_pc_3` (18), versus Audio 1's 40/70/22. Thus SAVE in Oak's Lab, Viridian Forest and
  Diglett's Cave uses Audio 3's body and its wait is three updates shorter. The other 17 field ids
  in `$1f` keep Audio 1's files; current PCs remain on `$02`. The `$08` table also names `level_up`,
  `caught_mon` and `faint_fall`, fetched on demand by the field if requested, not field-preloaded.
  V5g1 checkpoint-03 (note 104, #133; user-verified) puts battle text sounds
  on the same table: `TEXT_SOUND_IDS` / `textSoundId` supply the command's id (the beep uses `SFX_PRESS_AB`),
  `sfxNameForSound(id, audio.audioBank)` supplies the file, and the owner plays that id with the loaded body.
  `TEXT_SOUND_IDS` is pinned to `TextCommandSounds` without cries or unused rows; the table domain is
  `SFX_IDS` union `TEXT_SOUND_IDS`, adding only `$08:$98` for `dex_page_added`. Missing ids/files still throw.
  Battle preloads and non-text sounds are unchanged, with no audible or frame change. V5g3 checkpoint-04
  (note 109 §9, reviewed) makes field `playSFX` fall back to `textSoundId(name)`
  after `SFX_IDS`, so the field textbox's sounds also use `TEXT_SOUND_IDS` and current-bank `SFX_FILES`.
  `caught_mon` is `$9A`: its Audio 2 jingle in `$08`, `turn_off_pc` in `$02`/`$1f`; `dex_page_added` is `$98`,
  with a file only in `$08` (otherwise silence and one warning per pair). Neither is field-preloaded.
  Only names in neither id table retain the id-less replace-all path (debug `_playSFX` today).
  Both texts run only in battle today, so there is no audible change or play-test.
  Earlier data trace: `notes/101-v5g1-plan.md` §2; current table/lookup: note 103 §2–§3.
- **Map music**: `MAP_MUSIC` in `main.ts` (from `data/maps/songs.asm`); F1 adds Route17's
  `routes3` walking song, and the shared default-music selector requests `bikeriding`
  while `wWalkBikeSurfState` is 1;
  `playMapMusic()` routes through DF's song/bank comparison (battle returns force a restart). Every new map needs an
  entry. The door sound needs no map list: since V5g3 checkpoint-01 it reads the tile under the player
  (`overworld/map_change_sound.ts`).
  Story `restoreMapMusic` uses the live map callback; the Lab restores `oakslab`
  (A5b5c F-2), and the nurse restores her current map after the existing machine.
  Healing CP3 wires the fade API, preloaded `healing_machine` SFX and actual `pkmnhealed`
  jingle to the nurse (note 59, DECISIONS #50/#63). `preloadMusic` warms the jingle at H;
  a cached `playMusic` starts synchronously before its first await. HealParty and the
  map-track restart run in the machine's return tick; its CHAN1 wait does not use isPlaying.
  CP4's muted Viridian nurse browser traces (parties 1 and 6, note 59 §15) confirm:
  fade requested H+1; NR50 $66/$55/$44/$33/$22/$11/$00 at fade updates
  5/10/15/20/25/30/35 (H+6…H+36), then $77 at update 40 (H+41).
  The first ball's SFX starts in that restore tick; subsequent balls are 30 frames apart.
  The actual `pkmnhealed` starts at J=H+41+30n, CHAN1 ends at J+136, and `pokecenter`
  restarts at J+168 after healing. Both controlled-frame browser capture and normal
  RAF/wall-clock runs matched these anchors. Output was muted; listening was the user's
  separate successful play-test. The separate audio/game clocks retain note 59 §10's phase risk.
- **Alternate rival starts:** `audio/alternate_tempo.asm` overwrites three channel
  pointers for the alternate opening, CH1 only for the slower normal opening, and
  CH1 after the all-channel alternate opening. The facade clones the decoded
  stream, shifts jump targets for the selected entry, and uses an instantaneous
  interpreter jump; tempo 100 then enters the appropriate body after tempo 112.
  Normal starts and cached data stay unchanged. Route 22 uses normal, slower,
  alternate and alternate-plus-slower starts at the four cartridge sites; the
  Lab continues to use the alternate start. `rival_start.test.ts` compares the
  starts with the ASM, checks channels 2 and 3, the loops and retained tempo.
- Audio ticks at a fixed 59.7275 Hz off `performance.now()`, independent of game FPS.
  Each update runs the fade, music channels, then SFX channels (`audioUpdate`).
- **Map-music CP2 request state:** `PlaySound` owns the numeric new/last/control/counter/reload and current/saved
  banks. PM cancels without writing last; ordinary PS/PW during a fade drops the SFX without changing the queue;
  PN/SA reload from the current control byte (a queued numeric ID); DM waits/forces a restart; DF compares bank/ID
  and uses 10 or 8 after battle. Full-volume fade completion is update **88/72**, dispatching the queued sound
  before that update's engine passes. `SfxEngine.clearSoundIds()` clears occupancy without sound_ret/mute callbacks.
  The six immediate Audio1 passes never tick FadeOutAudio. Numeric bank aliases and both blackout requests are
  covered on `test/audio_request_rig.ts`, which uses the existing real audio rig. **CP3 wiring:** `index.ts` owns one shared
  `PlaySound` with a real `determineAudioFunction` (numeric ID + current bank → music or SFX). Facade entries: `playMusic` =
  PM, `playSFX` = PS (dropped during a fade), `playMusicNew` = PN, `playDefaultMusic` = DM (retries on the audio clock),
  `restoreNurseMusic`, `playDefaultMusicFadeOutCurrent` = DF, `stopMusic` = control 0 + SA, `fadeOutAndStopMusic(control)`,
  `updateMusic6Times`, `stopAllSounds`. `main.ts` requests the map song with six passes + DF at warps, CONTINUE, NEW GAME
  and battle returns (after-battle reason), DF only at connections, and the blackout's two requests. CP4 makes the warp's
  request wait for `isSoundFinished()` so its door sound finishes before the fade (#68; note 63 §10.16).
  Since V5b the battle return requests it at D+10, inside its `LoadMapData`.
  C1 checkpoint-06 routes default map requests through `getDefaultMapMusic`:
  state 1 selects `bikeriding`, except `CheckForNoBikingMusicMap`'s Route 23,
  Victory Road 1F/2F/3F and Indigo Plateau. Get-on uses DM after setting state 1;
  get-off selects the walking map track after clearing it. Connections, Continue,
  text/music restoration and battle returns use the same selector. The Cerulean
  rival script stops music before `meetrival` while the bike bit is set.
- **Healing CP2 fade:** control 4 lowers NR50 every 5 updates (5…35); update **40** stops all
  channels and restores $77 through the cartridge's `Audio2_StopAllAudio` behavior. No-music,
  zero-control and second-stop requests stop immediately. Idle ticks preserve StatusScreen's
  explicit volume. `GBSynthesizer` retains NR50 and uses **(n+1)/8** per output level (base gain
  0.5), so $00/$33/$77 yield 0.0625/0.25/0.5. Queued map-track state and its callers are complete (map-music CP2–CP4).
- **The interpreter's rules (A1a, `engine_1.asm`; detail in `sound_channel.ts` and
  `notes/16-a1a-plan.md`):**
  - **Channels:** the hardware channel comes from the id, `(id − 1) & 3`.
  - **Note lengths:** `(length × speed) & $ff` × tempo + the fraction, as 16 bits, into an
    8-bit counter.
  - **SFX tempo:** always $0100 (an SFX's `tempo` never reaches the music).
  - **Perfect pitch:** +1 on the frequency low byte.
  - **Vibrato:** every rate + 1 updates; rate 0 = every update. Low byte only, clamped;
    the direction is kept across notes.
  - **Wave channel:** an octave below a pulse at the same register. Every wave note loads
    the channel's own instrument.
  - **Envelope:** each note re-triggers it from the last `note_type` (`noteVolume` /
    `noteFade`). The software stand-in runs only for the channel's own trigger, so **a
    rest stays silent**.
- **SFX over music:** a music channel whose SFX channel is busy only counts. When the SFX
  ends (or is stopped), the music channel stays silent until its next note or rest. There
  is no mid-note restore. Drum hits hold software channel 8 for their instrument's length
  (a hit is dropped while it's busy); `isSoundFinished()` waits on channels 5, 6 and 8.
- Drum notes use `audio/noise_instruments.json`.
- Flow: splash click unlocks audio → title music through main menu → stops on
  Continue/New Game → map music in the overworld. Battle music starts at the
  transition, not after battle init. Victory fanfare
  (`defeatedwildmon`/`defeatedtrainer`) fires from `battle.onVictory`: a wild battle's
  when the enemy faints, a trainer's once the whole party is down (V1c); map music
  resumes after. Talking to a map trainer starts `meetmaletrainer` /
  `meetfemaletrainer` / `meeteviltrainer` when the before-battle text has typed
  (V1c; A5a uses `MapDialogue`'s text-return callback after the final letter delay,
  before DisplayTextID's silent outer wait; `trainer_flow.ts` `meetMusicFor`).
  Sight encounters start this music at spotting, before the "!" (A1c).
  `meetprofoak` plays in the Oak grass
  cutscene (`pallet_town.ts` `callback`).
- SFX wired upstream: `press_ab` on A/B in menus and source text prompts (display closes are silent), `collision` on
  wall bumps, `start_menu`, `go_inside` / `go_outside` on door warps. Since A1b,
  balls and Route 1's sample play `get_item1`; hidden items play `get_item2` after
  waiting for current SFX. Pickup final button waits and A-release closes are silent.
  A5a map done/end-of-string final waits are silent too; cont/para/prompt alone play
  `press_ab` after their protected wait and current sound completion.
- Known audio departures, each with a home, are in `notes/16-a1a-plan.md` §8:
  - the pulse envelope runs per frame count, not at 64 Hz, and SFX tails are cut;
  - the pitch-slide algorithm differs;
  - noise-channel rests don't silence it.
  - every channel is sampled nearest-neighbour at the output rate; for the PCM clips (23,302 Hz into 48 kHz) this
    jitters each edge by up to one output sample, a likely part of the crackle the user heard (note 113 §11; backlog).
    It also aliases high wave-channel notes, worst in Lavender's octaves 6–8 (notes/57, 2026-12-14).
  - The field's bank-$02-only SFX copy and three-update SAVE timing departure are retired by
    V5g1 checkpoint-02: bank `$1f` now uses its three differing bodies. The battle's separate
    text-sound path now shares the bank table (V5g1 checkpoint-03); field concurrency/priority is
    implemented in V5g2 above. Call sites remain V5g3.
- Upstream's remaining audio work includes music tracks and fade paths.

## Cries

`data/cries.json` maps the 190 internal species indexes to a base cry, pitch, and length.
The 38 shared sequence files are `audio/sfx/cry00.json` through `cry25.json` under both
`data/` and `static/`. `audio/cries.ts` bundles the index and computes the sound ID from
the selected base. `getCryData` writes pitch and length into `sfxModifierState`.

`playCryProgram` saves and clears the low-health alarm, requests the sound, yields serviced
frames while the host's completion check is busy, and restores the alarm. The field facade
supplies the current-bank `PlaySound` request and `isSoundFinished`. The battle session supplies
the Audio 2 owner and polls its sound state. The Pokédex side-menu CRY uses `requestCry` to return
directly to menu input. The data page uses the waiting program supplied by its host.

The shared modifiers persist after each cry. Audio 2 battle effects can inherit them when
the caller leaves them set. Cry pitch reaches the pulse and noise channels. Cry tempo affects
pulse timing, with noise retaining `$0100`. Music resumes on each released channel's next note
or rest. See note 140 §2.2–§2.4 and §8.7.

The committed PCM list is 1, 4, 5, 9, 11, 17, 19, 23, 26, 28, 35, 37 and 40 under `audio/pikachu_cries/`. The title loads
1 and 11. The startup battle asset loader loads 4, 11, 17, 28, 35, 37 and 40 into the shared cache,
so the field and battle status screens both have clip 17 available. The battle and status
voice ports use the same three-prefix-frame cue and yield for the pending VBlank after the
PCM body clears the SFX IDs. Note 140 §8.13 describes the ownership of that clear.
Bill's PC uses the field cry program for ordinary deposits, withdrawals and releases. The menu
advances the program without reading the joypad. Deposits and withdrawals move the Pokémon after
the cry and check the current sound before printing the result. Release accepts a silent YES,
removes the Pokémon after the confirmation delay, waits for the current sound, and runs the cry
before printing. The party and box starter checks share the five-byte OT-name and player-ID
comparison. The starter uses clip 28 before deposit happiness and transfer, clip 35 before withdrawal,
and clip 40 before the unhappy text while remaining boxed. Each uses the same three-frame cue and
pending-VBlank yield as battle, without a joypad read during the wait.
Celadon Mansion's granny uses clip 23 after its own 50-frame wait when Pikachu happiness is at least 251. The field script command waits for the clip asset, then advances `playPikachuSoundClip` one frame at a time through the shared PCM frame model.

## SFX duty cycles and patterns (D3 walkthrough, note 305 §28)

A new SFX channel starts at duty 0 with no pattern (Audio2_InitSFXVariables). `duty_cycle_pattern` applies to every
sound, not only cries: each note writes the pattern's first duty, and on frames between notes the pattern rotates
two bits and its top two bits become the duty, carrying on across notes (`engine_1.asm:540-555, 1291-1307`).
One-frame notes, such as Ice Beam's, never rotate. Until the D3 walkthrough the port used the pattern only for cries
and started other sounds at duty 2, which changed Psybeam, Aurora/Ice Beam's siblings (`battle_27`–`battle_36`),
the shooting star and the Faint Thud (`sfx_duty_pattern.test.ts`).

## Celadon Dept Store elevator (D3 checkpoint-05)

`safari_zone_pa` is extracted from the bank-$02 header at 02:422b and has SFX ID `$b9`. The elevator
requests both this announcement and each collision step through `playMusicSfx`, which issues a
PlayMusic request in bank `$02` so the field engine clears channels 5–8 before accepting the sound.
The elevator waits for channel 5 to stop reporting `$b9` before it updates sprites and restarts map
music. The extracted sound also has its bank-$02 entry in `SFX_FILES` and its ID in `SFX_IDS`.

Each collision bump arms `pitch_sweep 5, -2` and is cut off before its closing `pitch_sweep 0, 8`. As on the
cartridge, StopAllAudio, starting music (InitMusicVariables) and a CHAN5 SFX (InitSFXVariables) write
`rAUD1SWEEP = $08`, so the sweep is off again (`engine_2.asm:260, 354-357, 367`). Before the D3 walkthrough the
port skipped those writes, and the map music after a ride slid out of tune (`pulse_sweep.test.ts`).

## Game Corner slot sounds (D4 checkpoint-03a)

Audio 3 headers at bank `$1f` are extracted as `slots_stop_wheel` `$be` (`1f:423a`), `slots_reward` `$bf` (`1f:423d`) and `slots_new_spin` `$c0` (`1f:4240`). The slot session requests new-spin after the prior sound finishes and stop-wheel for every accepted A stop; it leaves Game Corner music running. `slots_reward` is extracted and mapped for checkpoint-03b's payout loop, but 03a does not play it. ROM tests compare each header and file; the audio facade test checks that the new-spin and stop-wheel bodies start on the expected channels with their cartridge IDs while Game Corner music continues.

Checkpoint-03b plays `get_key_item` ($94) for BAR and `get_item2` ($89) after the 7's “Yeah!” pause, while Game Corner music keeps the current bank at Audio 3 ($1f). `SFX_FILES[$1f]` maps those bank-sensitive headers to their committed SFX bodies; the slot reward beep is $bf. Payout sets the shared `musicAudioControl` byte to 1 before waiting for the jingle, so the page's MusicEngine pauses while its SFX engine remains active. The battle adapter and overworld music use that same byte; the slot session clears it after payout or refusal.

## Game Corner and Hideout switches (D4 checkpoint-04)

The poster reads Audio 3 `switch_3` (`$9d`) and then `go_inside_3` (`$ad`); the script waits for each sound before starting the next step. Both IDs use the bank-$1f SFX copies. Rocket Hideout B1F requests `go_inside_3` through the door's non-waiting `PlaySound`: map return can start `dungeon1` while the sound is still playing. The Game Corner and B1F integration tests assert the bank, sound IDs and ordering.

## POKé Flute field tune (D5 checkpoint-03)

`SFX_Pokeflute` is extracted from Audio 1 bank `$02`, header `$4228`, as ID `$b8`; its one channel is CHAN3 and starts in music mode without `execute_music`. The SFX engine installs it as a `SoundChannel`, which owns the wave hardware channel. Field item use polls `isAudioChannelActive(3)` across the music and SFX interpreters before `PlayDefaultMusic`; the live facade test observes the channel through 576 note/rest updates and its `sound_ret` on update 577. The extractor and ROM tests pin the full command stream, and `npm run setup pokeyellow.gbc` generates `data/audio/sfx/pokeflute.json` and its `static/` mirror.

## Rocket Hideout spinner sound (D4 checkpoint-05)

`arrow_tiles` has SFX ID `$a7`. Its Audio 3 header is `1f:$41f5`; Audio 1 has the same header address at `02:$41f5`. Both `dungeon1` and the spinner sound use the current music bank through `PlaySound`; the Audio 3 copy is selected when the dungeon track has installed bank `$1f`. The ROM-gated spinner test decodes both headers, checks that their channel bodies match, and compares the Audio 3 copy with the extracted JSON. The real-loop test checks the requested sound ID and bank; its short fixture still has bank `$02` active at spin start.

## Saffron Gym badge text (G2 checkpoint-02)

`ball_poof_noise` is the second channel of `SFX_Ball_Poof`, bank `$08` header `$94` at `08:$41bc`: one CHAN8 `noise_note 15, 10, 2, 34`, then `sound_ret`. The normal field `get_key_item` remains the first header's jingle. Battle loading includes this bank-sensitive body so Sabrina's `sound_get_key_item` executes the cartridge's wrong-bank sound without an unsupported-state error. `main_saffron_gym.test.ts` checks the loaded bank, exclusive CHAN8 activity, the 16-frame sound and the prompt 17 frames after it starts. The sound starts when `PrintLetterDelay` ends after the last letter: 1, 3 or 5 frames by text speed, or 1 with A or B held (note 409 §11).

## OAK's entrance song (I2 checkpoint-02, notes/456 §11.5)

- `rival_start.ts` `cities1AlternateTempo(data)` is a `MusicStart` transform, not a new song file. It copies every command of every
  channel and replaces only channel 1's leading `tempo 144` with `tempo 232`, the tempo at which the ASM's alternate entry
  (`Music_Cities1AlternateTempo`, audio/alternate_tempo.asm) enters the normal cities1 body (audio/music/cities1.asm). Any other
  opening throws, so a changed stream cannot be played at a guessed tempo. The input is never mutated: the cached `cities1` stream
  is the ordinary song, and the next plain `playMusic('cities1')` opens at 144.
- `audio/index.ts` `startMusic` applies it after the cache lookup, for `start === 'cities1AlternateTempo'`. The cache keeps the
  committed stream; only the object handed to `engine.play` is the copy.
- The ChampionsRoom script makes the request in this order: `fadeOutAndStopMusic(10)`, a 100-frame wait, then
  `playMusic('cities1', 'cities1AlternateTempo')` (overworld/champions_room.ts, state 4). Tests pin the order, the fade argument and
  the decoded result separately (`audio/rival_start.test.ts`, `overworld/champions_room.test.ts`).
- The victory sets BIT_NO_MAP_MUSIC (wStatusFlags7 bit 1). The ROM sets it in `TrainerBattleVictory` on a RIVAL3 win
  (`engine/battle/core.asm:942`); the port sets it in the battle (`battle_faint.ts`, the `champion` branch), and `main.ts`
  copies it into the field when the session ends, before battle return. While `isNoMapMusic()` holds, `loadMapMusic`
  returns early (`main.ts`), as the ROM's map load skips the default song (`home/overworld.asm:1979`), so the rival's speech
  and OAK's scene keep their song. The ASM clears the bit only in `OaksLab.asm:125` and `HallOfFame.asm:33`; the port clears
  it in `story/oaks_lab.ts`. The Pallet escort also sets it (`engine/overworld/auto_movement.asm:87`, `story/pallet_town.ts`).

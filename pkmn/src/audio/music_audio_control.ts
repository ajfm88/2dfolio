/** The cartridge's wMuteAudioAndPauseMusic byte is shared by every music owner. */
let muteAudioAndPauseMusic = 0;

export const musicAudioControl = {
  getMute: (): number => muteAudioAndPauseMusic,
  setMute: (value: number): void => { muteAudioAndPauseMusic = value & 0xff; },
};

export function getMuteAudioAndPauseMusic(): number { return muteAudioAndPauseMusic; }
export function setMuteAudioAndPauseMusic(value: number): void { musicAudioControl.setMute(value); }

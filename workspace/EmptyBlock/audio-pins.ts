/**
 * Audio key → content.json assetRefs role id. The music engine resolves a key with
 * getContentAssetRef(config.assetRefs, AUDIO_PIN_IDS[key]). (No audio logic lives in the scene.)
 */
export const AUDIO_PIN_IDS = {
  backing: 'audioBacking',
  stemManu: 'audioStemManu',
  stemAmbre: 'audioStemAmbre',
  stemLani: 'audioStemLani',
  stemMarlo: 'audioStemMarlo',
  mokaBark1: 'audioMokaBark1',
  mokaBark2: 'audioMokaBark2',
  mokaHowl: 'audioMokaHowl',
  ornDrum: 'audioOrnDrum',
  ornHorn: 'audioOrnHorn',
  ornTrumpet: 'audioOrnTrumpet',
  ornViolin: 'audioOrnViolin',
  ornXylophone: 'audioOrnXylophone',
  tapGlass1: 'audioTapGlass1',
  tapGlass2: 'audioTapGlass2',
  tapGlass3: 'audioTapGlass3',
  tapPresent1: 'audioTapPresent1',
  tapPresent2: 'audioTapPresent2',
  tapPresent3: 'audioTapPresent3',
} as const

export type AudioKey = keyof typeof AUDIO_PIN_IDS

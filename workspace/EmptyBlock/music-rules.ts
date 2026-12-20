import type { OrnamentId as SongOrnamentId } from '../src/audio/song-engine'
import type { OrnamentId } from './card-events'

/** Scene ornament layer id → music engine ornament id. */
export const ORNAMENT_TO_SONG: Record<OrnamentId, SongOrnamentId> = {
  ornTrumpet: 'trumpet',
  ornHorn: 'horn',
  ornViolin: 'violin',
  ornDrum: 'drum',
  ornXylophone: 'xylophone',
}

/** Every Nth tap on Moka is a howl. */
export const HOWL_EVERY_N_TAPS = 4
/** With this many singers on, every tap on Moka is a howl. */
export const HOWL_MIN_SINGERS = 3

/** `tapNumber` is 1-based (the first tap on Moka is 1). */
export function dogTapIsHowl(tapNumber: number, singersOn: number): boolean {
  return (tapNumber > 0 && tapNumber % HOWL_EVERY_N_TAPS === 0) || singersOn >= HOWL_MIN_SINGERS
}

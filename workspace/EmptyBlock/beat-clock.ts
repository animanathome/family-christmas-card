import type { CardEvents } from './card-events'

/** Placeholder song clock until the music engine calls cardEvents.onBeat(). */
export const LOCAL_BPM = 110
export const BEATS_PER_BAR = 3

export class LocalBeatClock {
  private elapsed = 0
  private beatIndex = -1
  private running = false

  constructor(private events: CardEvents) {}

  start(): void {
    if (this.running) return
    this.running = true
    this.elapsed = 0
    this.beatIndex = -1
  }

  update(dt: number): void {
    if (!this.running) return
    this.elapsed += dt
    const period = 60 / LOCAL_BPM
    const due = Math.floor(this.elapsed / period)
    while (this.beatIndex < due) {
      this.beatIndex++
      this.events.localBeat(this.beatIndex)
    }
  }
}

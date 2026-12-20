/**
 * Song time as heard, held still while the game is paused.
 *
 * The engine passes in the raw audible time (`ctx.currentTime - latency - startTime`, or null
 * before the loops start). While paused, read() returns the value at the moment of pause, even
 * if the AudioContext takes a few ms to actually suspend. After resume, read() never reports a
 * time earlier than the paused value (output latency can differ on resume), so nothing that
 * follows the song clock steps backwards or jumps ahead.
 */
export class SongClock {
  private paused = false
  private held: number | null = null
  private floor: number | null = null

  isPaused(): boolean {
    return this.paused
  }

  /** Freeze at `raw` (the audible time right now). */
  pause(raw: number | null): void {
    if (this.paused) return
    const now = this.read(raw)
    this.paused = true
    this.held = now
    this.floor = null
  }

  /** Unfreeze. Call once the audio clock is actually running again. */
  resume(): void {
    if (!this.paused) return
    this.paused = false
    this.floor = this.held
    this.held = null
  }

  read(raw: number | null): number | null {
    if (this.paused) {
      // Loops that started while paused: freeze at their first reading.
      if (this.held === null) this.held = raw
      return this.held
    }
    if (raw === null) return null
    if (this.floor !== null) {
      if (raw >= this.floor) this.floor = null
      else return this.floor
    }
    return raw
  }

  reset(): void {
    this.paused = false
    this.held = null
    this.floor = null
  }
}

/** Festive meter: fills while enough singers are on, drains slowly otherwise. Pure. */

export const METER_MIN_SINGERS = 3
/** Seconds to fill from 0 to 1 with 3+ singers. */
export const METER_FILL_SECONDS = 8
/** Seconds to drain from 1 to 0 otherwise. */
export const METER_DRAIN_SECONDS = 30
/** After firing "full", the meter must drop below this before it can fire again. */
export const METER_REARM_BELOW = 0.9

export class FestiveMeter {
  private value = 0
  private armed = true

  get(): number {
    return this.value
  }

  reset(): void {
    this.value = 0
    this.armed = true
  }

  /** Advance by dt seconds. Returns true on the step the meter becomes full. */
  step(dtSeconds: number, singersOn: number): boolean {
    if (!(dtSeconds > 0)) return false
    if (singersOn >= METER_MIN_SINGERS) {
      this.value = Math.min(1, this.value + dtSeconds / METER_FILL_SECONDS)
    } else {
      this.value = Math.max(0, this.value - dtSeconds / METER_DRAIN_SECONDS)
    }
    if (!this.armed && this.value < METER_REARM_BELOW) this.armed = true
    if (this.armed && this.value >= 1) {
      this.armed = false
      return true
    }
    return false
  }
}

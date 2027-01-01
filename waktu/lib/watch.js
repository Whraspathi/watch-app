// What the watch can tell us right now. Each reading may fail, and then the app carries on without it.
import { Time, Workout, Barometer } from '@zos/sensor'
import { getSystemMode } from '@zos/settings'
import { dayNumber, abs } from './day.js'

const attempt = (f, other) => { try { const v = f(); return v === undefined || v === null ? other : v } catch (e) { return other } }
export function now() {
  const t = new Time(), min = t.getHours() * 60 + t.getMinutes() + t.getSeconds() / 60, n = dayNumber(t.getFullYear(), t.getMonth(), t.getDate())
  return { n, min, zone: Math.round((abs(n, min) - Date.now() / 60000) / 15) / 4 } // the clock follows the phone, so it knows the time zone
}
export const utc = (at, zone) => Math.round((at - zone * 60) * 60) // abs minute to seconds since 1970
// When each workout of the last day ended, as abs minutes. startTime's unit is not documented: accept seconds or milliseconds.
export function ended(t) {
  return attempt(() => new Workout().getHistory(), []).map((w) => abs(t.n, t.min) - (Date.now() - (w.startTime < 1e12 ? w.startTime * 1000 : w.startTime)) / 60000 + w.duration / 60).filter((e) => e > abs(t.n, t.min) - 1440 && e <= abs(t.n, t.min) + 1)
}
export const pressure = () => attempt(() => new Barometer().getAirPressure(), 0)
export const hushed = () => attempt(() => { const m = getSystemMode(); return !!(m.DND || m.sleep) }, false)

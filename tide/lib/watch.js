// What the watch can tell us right now. Each reading may fail, and then the app carries on without it.
import { Time, Sleep, Workout, Wear } from '@zos/sensor'
import { RULES } from './rules.js'
import { dayNumber } from './state.js'

const attempt = (f, other) => { try { const v = f(); return v === undefined || v === null ? other : v } catch (e) { return other } }
export function look() {
  const t = new Time(), minute = t.getHours() * 60 + t.getMinutes() + t.getSeconds() / 60
  const woke = attempt(() => new Sleep().getInfo().endTime, 0)
  const wake = woke >= RULES.wakeFloor && woke <= RULES.wakeCeil && woke <= minute ? woke : RULES.wakeFloor
  // startTime's unit is not documented: accept seconds or milliseconds
  const recorded = attempt(() => new Workout().getHistory(), []).map((w) => {
    const ms = w.startTime < 1e12 ? w.startTime * 1000 : w.startTime
    return { end: minute - (Date.now() - ms) / 60000 + w.duration / 60, len: w.duration / 60 }
  }).filter((w) => w.end > 0 && w.end <= minute + 1)
  return { n: dayNumber(t.getFullYear(), t.getMonth(), t.getDate()), minute, wake, recorded }
}
export const asleep = () => attempt(() => new Sleep().getSleepingStatus(), 0) === 1
export const offWrist = () => attempt(() => new Wear().getStatus(), 1) === 0

// What a tap changes. Pure: takes the saved record and returns a new one, so every tap can be undone.
import { DEFAULTS, RULES, sessions, sunset } from './rules.js'

export const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5)
export const blank = () => ({ day: 0, tap: null, pauses: [], trained: [], fast: null, set: Object.assign({}, DEFAULTS) })

// A new day forgets the taps and keeps the settings and a fast that was set for it.
export function today(rec, n) {
  const r = Object.assign(blank(), rec, { set: Object.assign({}, DEFAULTS, rec && rec.set) })
  if (r.day === n) return r
  return Object.assign(r, { day: n, tap: null, pauses: [], trained: [], fast: r.fast !== null && r.fast >= n ? r.fast : null })
}
const sunsetOf = (n) => { const d = new Date(n * 864e5); return sunset(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) + 3 }

// seen: {n: day number, minute, wake, recorded: [{end, len}]}
export function dayOf(rec, seen) {
  const r = today(rec, seen.n)
  return { now: seen.minute, wake: seen.wake, tap: r.tap, pauses: r.pauses, fasting: r.fast === r.day, sunset: sunsetOf(r.day), sessions: sessions(seen.recorded, r.trained), set: r.set }
}
const tomorrow = (r, m) => m >= sunsetOf(r.day)
// 'pause', 'fast' and 'trained' switch back on a second tap. With a '+' they only ever switch on: the alert's buttons.
export function act(rec, seen, tapped) {
  const r = today(rec, seen.n), m = Math.floor(seen.minute * 10) / 10, what = tapped.replace('+', '')
  if (tapped !== what) { const s = switches(r, seen); if (what === 'trained' ? s.tapped || s.recorded : s[what]) return r }
  if (what === 'drank') return Object.assign({}, r, { tap: m, pauses: [] })
  if (what === 'pause') { // a second tap ends it now
    const on = r.pauses.some((p) => m < p[1])
    return Object.assign({}, r, { pauses: on ? r.pauses.map((p) => (m < p[1] ? [p[0], m] : p)) : r.pauses.concat([[m, m + RULES.pause]]) })
  }
  if (what === 'fast') { const d = r.day + (tomorrow(r, m) ? 1 : 0); return Object.assign({}, r, { fast: r.fast === d ? null : d }) }
  if (what === 'trained') {
    const near = r.trained.filter((t) => m - t <= RULES.same)
    if (near.length) return Object.assign({}, r, { trained: r.trained.filter((t) => m - t > RULES.same) }) // a second tap takes it back
    if (counted(seen, m)) return r
    return Object.assign({}, r, { trained: r.trained.concat(m) })
  }
  const next = (list, v) => list[(list.indexOf(v) + 1) % list.length]
  if (what === 'gap') return withSet(r, { gap: next([60, 75, 90], r.set.gap) })
  if (what === 'goal') return withSet(r, { goal: next([2, 2.5, 3], r.set.goal) })
  if (what === 'last') return withSet(r, { last: next([1200, 1260, 1320], r.set.last) })
  return r
}
const withSet = (r, s) => Object.assign({}, r, { set: Object.assign({}, r.set, s) })
export const counted = (seen, m) => seen.recorded.some((s) => s.len >= RULES.minWorkout && Math.abs(s.end - m) <= RULES.same)
export function switches(rec, seen) {
  const r = today(rec, seen.n), m = seen.minute, late = tomorrow(r, m)
  return { pause: r.pauses.some((p) => m >= p[0] && m < p[1]), fastLabel: late ? 'Fasting tomorrow' : 'Fasting today', fast: r.fast === r.day + (late ? 1 : 0), tapped: r.trained.some((t) => m - t <= RULES.same), recorded: counted(seen, m), set: r.set }
}

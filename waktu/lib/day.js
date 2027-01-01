// From what is saved and what time it is to the day's plan. Pure: no watch in here, so a test can replay any trip.
// now: {n: day number, min: minutes since midnight, zone: hours ahead of UTC}
import { times } from './times.js'
import { HOME, km } from './cities.js'
import { windows, plan, view, buzzes, MUST } from './rules.js'

export const DAY = 1440, AFTER_WORKOUT = -1, TRIP_LOOKS = [0, 20, 40]
export const dayNumber = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5)
export const blank = () => ({ place: null, fixed: 0, since: 0, planned: 0, acts: [], rang: 0, trip: null, sleep: null, set: { sound: false, tahajud: false } })
export const fill = (rec) => Object.assign(blank(), rec, { set: Object.assign({ sound: false, tahajud: false }, rec && rec.set) })
// The sums of a day are slow on a watch, and the same few days come back at every tap: keep the last ones
let kept = {}, count = 0
function at(rec, n, zone) {
  const p = rec.place || HOME, key = [n, zone, p.lat, p.lon, p.high, p.spare].join()
  if (kept[key]) return kept[key]
  if (++count > 12) { kept = {}; count = 1 }
  const d = new Date(n * 864e5)
  return (kept[key] = times(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), Object.assign({}, p, { zone })))
}
const friday = (n) => new Date(n * 864e5).getUTCDay() === 5
export const abs = (n, t) => n * DAY + t // minutes since 1970 on the local clock: one number for day and time

function dayPlan(rec, n, zone, T, ended) {
  const acts = rec.acts.filter((a) => a.d === n).map((a) => ({ key: a.key, t: a.t, do: a.do, min: a.min === AFTER_WORKOUT ? Infinity : a.min }))
  const wait = acts.filter((a) => a.do === 'later' && a.min === Infinity).pop()
  if (wait) for (const e of ended || []) if (abs(0, e) - abs(n, 0) > wait.t) acts.push({ key: wait.key, t: e - abs(n, 0), do: 'ended' })
  acts.sort((a, b) => a.t - b.t)
  return plan(windows(T(n), T(n + 1), friday(n)), acts)
}
// ended: when workouts ended, as abs minutes
export function world(rec, now, ended) {
  const memo = {}, T = (n) => memo[n] || (memo[n] = at(rec, n, now.zone))
  let n = now.n, t = now.min
  if (t < T(n).subuh) { n--; t += DAY } // the small hours still belong to yesterday's Isya
  const all = dayPlan(rec, n, now.zone, T, ended)
  return { n, t, all, v: view(all, t, rec.since ? rec.since - n * DAY : 0), times: T(n), next: T(n + 1), later: (k) => dayPlan(rec, n + k, now.zone, T, ended) }
}
// Every moment the watch must wake for, in the next three days: {at: abs minutes, page}. Only the prayer that is open
// gets its whole chain. The others get their first buzz, and that one sets the rest when it comes.
export function wakeups(w, set) {
  const out = []
  for (let k = 0; k < 3; k++) for (const p of k ? w.later(k) : w.all) {
    const t = w.t - k * DAY, open = t >= p.w.from && t < (p.w.hard || p.w.to)
    let list = p.buzzes.filter((b) => b.t > t)
    if (!open && !p.w.soft) { const first = list.findIndex((b) => b.t >= p.w.from); list = first < 0 ? [] : list.slice(0, first + 1) }
    for (const b of list) out.push({ at: abs(w.n + k, b.t), page: !p.w.soft || (p.w.key === 'tahajud' && set.tahajud), key: p.w.key })
  }
  return out.sort((a, b) => a.at - b.at)
}
// The buzz of this very minute, if it still wants an answer
export const ringing = (w) => w.v.buzz
// The safety net: a full-screen buzz from one to six minutes ago that never appeared
export function missed(rec, w) {
  for (const p of w.all) if (!p.w.soft) for (const b of p.buzzes) if (b.t <= w.t - 1 && b.t > w.t - 6 && abs(w.n, b.t) > rec.rang && !p.acts.some((a) => a.t >= b.t)) return { p, b }
  return null
}

// What a tap changes. Returns a new record, so every tap can be undone.
const keep = (rec, n) => rec.acts.filter((a) => a.d >= n - 1)
export function act(rec, w, key, what, min) {
  const t = Math.floor(w.t), rest = keep(rec, w.n), same = (a) => a.d === w.n && a.key === key
  if (what === 'unpray') return Object.assign({}, rec, { acts: rest.filter((a) => !(same(a) && a.do === 'prayed')) })
  if (what === 'prayed') return Object.assign({}, rec, { acts: rest.filter((a) => !(same(a) && a.do === 'prayed')).concat({ d: w.n, key, t, do: 'prayed' }) })
  const once = rest.filter((a) => !(same(a) && a.t === t && a.do === what)) // changing your mind within the minute replaces the tap
  return Object.assign({}, rec, { acts: once.concat({ d: w.n, key, t, do: what, min }) })
}
export const isPrayed = (w, key) => { const p = w.all.find((q) => q.w.key === key); return !!(p && p.done) }

// Where you are. A fix only counts as a move when the times would change: another name, or 15 km.
export function moved(rec, place, now) {
  const old = rec.place, other = !old || old.name !== place.name || km(old.lat, old.lon, place.lat, place.lon) > 15
  return { rec: Object.assign({}, rec, { place: other ? place : old, fixed: abs(now.n, now.min), trip: null }), other }
}
// The barometer as a travel bell. hPa: now and at the last fix. 25 hPa is about 210 m up or down, more than weather does in a few hours.
// trip: {seen: hPa at the last look, still: abs minute since when it has been steady, looks: how many GPS tries}
export function feel(trip, hPa, base, now) {
  if (!hPa || !base) return trip
  const t = abs(now.n, now.min)
  if (!trip) return Math.abs(hPa - base) > 25 ? { seen: hPa, still: t, looks: 0 } : null
  return Math.abs(hPa - trip.seen) > 3 ? { seen: hPa, still: t, looks: trip.looks } : trip
}
// Below 860 hPa is a cabin in the air (or a town above 1,350 m, where the next adhan does the look).
export const lookNow = (trip, now) => !!trip && trip.seen > 860 && trip.looks < TRIP_LOOKS.length && abs(now.n, now.min) >= trip.still + 14 + TRIP_LOOKS[trip.looks]

// The buzz rules. Pure arithmetic on minutes after midnight: no watch, no clock, no files.
// The background check may not save anything while the screen is on, so nothing here needs a memory of past
// buzzes: the whole day is replayed from the last tap each time, and the same input always gives the same buzzes.
export const RULES = {
  check: 5, first: 20, trained: 60, fasting: 40, again: 15, pause: 60, wakeFloor: 330, wakeCeil: 840,
  minWorkout: 20, longWorkout: 75, manual: 45, same: 180, maxGoal: 3.5, fastGoal: 2, fastLast: 1320, dayEnd: 1439,
}
export const DEFAULTS = { gap: 75, goal: 2.5, last: 1260 }
const paused = (list, t) => list.some((p) => t >= p[0] && t < p[1])
const up5 = (m) => Math.ceil(m / RULES.check) * RULES.check

// Sessions that count: [{end, len}]. A tap on Just trained within three hours of a recorded workout is that workout.
export function sessions(recorded, taps) {
  const out = (recorded || []).filter((s) => s.len >= RULES.minWorkout)
  for (const t of taps || []) if (!out.some((s) => Math.abs(s.end - t) <= RULES.same)) out.push({ end: t, len: RULES.manual, tapped: true })
  return out.sort((a, b) => a.end - b.end)
}
export function goalFor(day) {
  const base = day.fasting ? Math.min(RULES.fastGoal, day.set.goal) : day.set.goal
  const total = day.sessions.filter((s) => s.end <= day.now).reduce((n, s) => n + s.len, 0)
  return Math.min(RULES.maxGoal, base + (total > RULES.longWorkout ? 1 : total ? 0.5 : 0))
}
export const lastBuzz = (day) => (day.fasting ? Math.max(day.set.last, RULES.fastLast) : day.set.last)

// day: {now, wake, tap|null, pauses:[[from,to]] since the last tap, fasting, sunset, sessions, set}
// Returns every buzz since the last tap up to `until`, and when the next one is due if nothing changes.
export function plan(day, until = day.now) {
  const { tap, pauses, fasting, sunset, set } = day, end = lastBuzz(day), buzzes = []
  const gap = (t) => (fasting ? RULES.fasting : day.sessions.some((s) => up5(s.end) <= t) ? Math.min(RULES.trained, set.gap) : set.gap)
  const start = fasting ? sunset : day.wake + RULES.first
  let due = tap === null ? start : tap + gap(tap), first = null
  if (fasting && due < sunset) due = sunset
  for (let t = up5(tap === null ? day.wake : tap); t <= Math.min(until, end); t += RULES.check) {
    const done = day.sessions.find((s) => up5(s.end) === t && (tap === null || s.end > tap))
    if (done) { due = t; first = null }
    if (paused(pauses, t)) { if (first !== null) { first = null; due = t }; continue }
    if ((fasting && t < sunset) || t < day.wake + RULES.first) continue
    if (first !== null) {
      if (t >= first + RULES.again) { buzzes.push({ t, kind: 'again' }); first = null; due = t + gap(t) }
    } else if (t >= due) { buzzes.push({ t, kind: done ? 'trained' : 'drink' }); first = t }
  }
  return { buzzes, due: Math.max(due, first === null ? 0 : first + RULES.again), gap: gap(day.now), end }
}
// The background check asks only this: is there a buzz in the slot that just came up?
export const slot = (minute) => Math.round(minute / RULES.check) * RULES.check
export function buzzAt(day, t) { return plan(day, t).buzzes.find((b) => b.t === t) || null }

// What the screen shows.
export function view(day) {
  const p = plan(day), { now } = day, goal = goalFor(day)
  const mode = day.fasting && now < day.sunset ? 'fast'
    : paused(day.pauses, now) ? 'pause'
      : now < day.wake || now > p.end ? 'done'
        : p.buzzes.length ? 'due' : up5(p.due) > p.end ? 'done' : 'wait'
  const left = Math.max(0, Math.min(p.gap, Math.ceil(up5(p.due) - now))) // never more than the setting, though the check may add a few minutes
  return { mode, left, level: mode === 'wait' ? Math.max(0, Math.min(1, left / p.gap)) : mode === 'due' ? 0 : mode === 'done' ? 1 : 0.55, goal, target: target(day, goal) }
}
// Which tumbler to finish by when: an even pace over the drinking hours, rounded up to the half hour.
export function pace(day, goal) {
  const end = lastBuzz(day), from = day.fasting ? day.sunset : day.wake, start = day.fasting ? 0.5 : 0, out = []
  for (let n = 1; n < goal + 0.99; n++) { const v = Math.min(n, goal); out.push({ n: v, by: Math.min(end, Math.ceil((from + ((v - start) / (goal - start)) * (end - from)) / 30) * 30) }) }
  return out
}
export function target(day, goal) { const p = pace(day, goal); return p.find((x) => x.by >= day.now) || p[p.length - 1] }

export const clock = (m) => { const h = Math.floor(m / 60) % 24, n = Math.floor(m % 60); return `${h % 12 || 12}:${n < 10 ? '0' : ''}${n} ${h < 12 ? 'AM' : 'PM'}` }
export const hour = (m) => (m === 720 ? 'noon' : m % 60 ? clock(m) : clock(m).replace(':00', ''))
export const tumblers = (n) => (n % 1 ? (n > 1 ? Math.floor(n) : '') + '\u00bd' : String(n))
export const targetText = (t) => (t.n % 1 ? `Last half tumbler by ${hour(t.by)}` : `Tumbler ${t.n} by ${hour(t.by)}`)

// Sunset in minutes after midnight, local time. NOAA's short formula, good to about a minute.
export function sunset(y, m, d, place = { lat: -6.2, lon: 106.83, zone: 7 }) {
  const rad = Math.PI / 180, n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 864e5) + 1, g = (2 * Math.PI / 365) * (n - 1 + 0.25)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const la = place.lat * rad, h = Math.acos(Math.cos(90.833 * rad) / (Math.cos(la) * Math.cos(dec)) - Math.tan(la) * Math.tan(dec)) / rad
  return Math.floor(720 - 4 * (place.lon - h) - eq + place.zone * 60)
}

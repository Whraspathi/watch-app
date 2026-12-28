// The buzz rules, in minutes after midnight. simulate() replays a day; the page and the checks both use it.
const RULES = { check: 5, first: 20, gap: 75, gapTrained: 60, gapFast: 40, again: 15, pause: 60, reply: 3, minWorkout: 20, longWorkout: 75, maxGoal: 3.5 }
const DAYS = {
  normal: { name: 'Normal', wake: 330, last: 1260, goal: 2.5, ignore: [830] },
  train: { name: 'Training', wake: 330, last: 1260, goal: 2.5, workout: [360, 405], ignore: [] },
  fast: { name: 'Fasting', wake: 330, last: 1320, goal: 2, sunset: 1092, ignore: [] },
}
// acts: [{t, do:'drank'|'pause'}]; reply:false means nobody ever taps
function simulate(key, until = 1439, acts = [], reply = true) {
  const D = DAYS[key], R = RULES, log = []
  let gap = D.sunset ? R.gapFast : R.gap, due = D.sunset || D.wake + R.first, goal = D.goal
  let first = null, answer = null, quietTo = 0, trained = false
  const drank = (t) => { due = t + gap; first = answer = null; quietTo = 0; log.push({ t, k: 'drank' }) }
  for (let t = D.wake; t <= until; t++) {
    for (const a of acts) if (a.t === t) {
      if (a.do === 'drank') drank(t)
      else { quietTo = t + R.pause; if (first !== null) { first = answer = null; due = t }; log.push({ t, k: 'pause' }) }
    }
    if (answer === t) drank(t)
    if (t % R.check) continue
    const w = D.workout
    if (w && !trained && t >= w[1] && w[1] - w[0] >= R.minWorkout) {
      trained = true; gap = D.sunset ? R.gapFast : R.gapTrained; due = t; first = null
      goal = Math.min(R.maxGoal, goal + (w[1] - w[0] > R.longWorkout ? 1 : 0.5))
    }
    if (t < D.wake + R.first || t > D.last || t < quietTo || (D.sunset && t < D.sunset)) continue
    if (first !== null && t >= first + R.again) {
      log.push({ t, k: 'again' }); first = null; due = t + gap
      if (reply) answer = t + R.reply
    } else if (first === null && answer === null && t >= due) {
      const no = !reply || D.ignore.includes(t)
      log.push({ t, k: 'buzz', no }); first = t
      if (!no) answer = t + R.reply
    }
  }
  const t = until, fast = !!D.sunset && t < D.sunset
  const lastBuzz = log.filter((e) => e.k !== 'pause').pop()
  const waiting = lastBuzz && (lastBuzz.k === 'buzz' || lastBuzz.k === 'again') && (first !== null || answer !== null)
  const mode = fast ? 'fast' : t < quietTo ? 'pause' : waiting ? 'due' : t > D.last || due > D.last + R.check ? 'done' : 'ok'
  return { log, mode, left: Math.max(0, Math.ceil(due / 5) * 5 - t), level: Math.max(0, Math.min(1, (due - t) / gap)), goal, gap, quietTo, trained }
}
const clock = (m) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
const short = (m) => (m === 720 ? 'noon' : m % 60 ? clock(m) : clock(m).replace(':00', ''))
// Which tumbler to finish by when: an even pace over the drinking hours, rounded up to the half hour.
function pace(key, goal) {
  const D = DAYS[key], from = D.sunset || D.wake, start = D.sunset ? 0.5 : 0, out = []
  for (let n = 1; n < goal + 0.99; n++) {
    const v = Math.min(n, goal)
    out.push({ n: v, by: Math.min(D.last, Math.ceil((from + ((v - start) / (goal - start)) * (D.last - from)) / 30) * 30) })
  }
  return out
}
const nextPace = (key, goal, t) => pace(key, goal).find((p) => p.by >= t) || pace(key, goal).pop()
const tumbler = (p) => (p.n % 1 ? `Last half tumbler by ${short(p.by)}` : `Tumbler ${p.n} by ${short(p.by)}`)
if (typeof module !== 'undefined') module.exports = { RULES, DAYS, simulate, pace, clock, short, tumbler, nextPace }

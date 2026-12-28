import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as R from '../lib/rules.js'
import * as S from '../lib/state.js'
const spec = createRequire(import.meta.url)('./spec-model.cjs') // the rules the spec page shows
const N = S.dayNumber(2026, 12, 29), SUN = 1092

// Live through a day the way the watch does: a check every 5 minutes that remembers nothing, and taps in between.
function live({ acts = {}, reply = () => 3, recorded = [], savedAt, fast = false, wake = 330, set, quiet = () => false }) {
  let rec = S.today(S.blank(), N); if (fast) rec.fast = N; if (set) Object.assign(rec.set, set)
  const log = []; let answer = null
  for (let t = 330; t <= 1439; t++) {
    const seen = { n: N, minute: t, wake, recorded: recorded.filter((s, i) => t >= (savedAt ? savedAt[i] : Math.ceil(s.end))) }
    for (const a of [].concat(acts[t] || [])) rec = S.act(rec, seen, a)
    if (answer === t) { rec = S.act(rec, seen, 'drank'); answer = null }
    if (t % 5 === 0) { const b = R.buzzAt(S.dayOf(rec, seen), t); if (b && !quiet(t)) { log.push(b); const r = reply(b, log); if (r !== null) answer = t + r } }
  }
  return { log, rec, times: log.map((b) => b.t) }
}
const never = () => null
const clocks = (l) => l.map((b) => R.clock(b.t)).join(', ')

test('the three days match the spec page buzz for buzz', () => {
  for (const [key, o] of [['normal', { reply: (b) => (b.t === 830 ? null : 3) }], ['train', { recorded: [{ end: 405, len: 45 }] }], ['fast', { fast: true }]]) {
    const want = spec.simulate(key).log.filter((e) => e.k !== 'drank').map((e) => e.t)
    assert.deepEqual(live(o).times, want, key)
  }
})
test('2,000 random days match the spec model', () => {
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 2000; i++) {
    const key = ['normal', 'fast'][i % 2], acts = {}, list = []
    for (let k = 0; k < 5; k++) { const t = 340 + Math.floor(rnd() * 1000), d = rnd() < 0.7 ? 'drank' : 'pause'; if (key === 'fast' && t < SUN) continue; if (acts[t]) continue; if (d === 'pause' && list.some((a) => a.do === 'pause' && Math.abs(a.t - t) < 61)) continue; acts[t] = d; list.push({ t, do: d }) }
    const want = spec.simulate(key, 1439, list, false).log.filter((e) => e.k === 'buzz' || e.k === 'again').map((e) => e.t)
    assert.deepEqual(live({ acts, reply: never, fast: key === 'fast' }).times, want, key + JSON.stringify(list))
  }
})
test('never tapping still gives a pair every 90 minutes', () => {
  const l = live({ reply: never }).log
  assert.equal(l.filter((b) => b.kind === 'drink').length, 11); assert.ok(l.filter((b) => b.kind === 'again').length <= 11)
})
test('a pause silences the hour and buzzes at its end', () => {
  const l = live({ acts: { 700: 'pause' } }).times
  assert.ok(!l.some((t) => t >= 700 && t < 760)); assert.ok(l.includes(760))
})
test('two pauses in a row, and ending one early', () => {
  assert.ok(!live({ acts: { 700: 'pause', 761: 'pause' }, reply: never }).times.some((t) => t > 700 && t < 821 && t !== 760))
  assert.equal(live({ acts: { 700: 'pause', 742: 'pause' }, reply: never }).times.find((t) => t >= 700), 745)
})
test('pausing between a buzz and its repeat', () => { const l = live({ acts: { 353: 'pause' }, reply: never }).times; assert.deepEqual(l.slice(0, 3), [350, 415, 430]) })
test('a pause that runs past sunset holds the sunset buzz back', () => {
  const l = live({ fast: true, acts: { 1080: 'pause' } }).times; assert.equal(l[0], 1140)
})
test('fasting is silent until sunset, even after a workout', () => {
  const l = live({ fast: true, recorded: [{ end: 700, len: 50 }] }); assert.equal(l.times[0], 1095); assert.equal(l.times.at(-1) <= 1320, true)
})
test('no buzz after the last hour or before waking', () => {
  for (const wake of [330, 430, 600]) { const l = live({ wake, reply: never }).times; assert.equal(l[0], Math.ceil((wake + 20) / 5) * 5); assert.ok(l.at(-1) <= 1260) }
})
test('waking late does not leave a gap', () => assert.equal(live({ wake: 555 }).times[0], 575))
test('sahur tap before waking time does not break the morning', () => {
  const day = S.dayOf(S.act(S.blank(), { n: N, minute: 250, wake: 330, recorded: [] }, 'drank'), { n: N, minute: 360, wake: 330, recorded: [] })
  assert.equal(R.plan(day, 600).buzzes[0].t, 350)
})
test('a recorded workout and Just trained for it count once, in either order', () => {
  const w = [{ end: 1080, len: 55 }]
  const goal = (rec, m, recorded) => R.goalFor(S.dayOf(rec, { n: N, minute: m, wake: 330, recorded }))
  const seen = (m, recorded) => ({ n: N, minute: m, wake: 330, recorded })
  let r = S.act(S.blank(), seen(1085, w), 'trained'); assert.equal(goal(r, 1090, w), 3); assert.equal(r.trained.length, 0)
  r = S.act(S.blank(), seen(1085, []), 'trained'); assert.equal(goal(r, 1090, []), 3); assert.equal(goal(r, 1120, w), 3)
  r = S.act(r, seen(1088, []), 'trained'); assert.equal(goal(r, 1090, []), 2.5) // second tap takes it back
})
test('two separate sessions, a long run, and the ceiling', () => {
  const g = (sessions, set = R.DEFAULTS, fasting = false) => R.goalFor({ now: 1200, fasting, set, sessions: R.sessions(sessions, []) })
  assert.equal(g([{ end: 400, len: 45 }]), 3); assert.equal(g([{ end: 400, len: 80 }]), 3.5); assert.equal(g([{ end: 400, len: 45 }, { end: 1080, len: 50 }]), 3.5)
  assert.equal(g([{ end: 400, len: 90 }], { ...R.DEFAULTS, goal: 3 }), 3.5); assert.equal(g([{ end: 400, len: 12 }]), 2.5); assert.equal(g([{ end: 400, len: 45 }], R.DEFAULTS, true), 2.5)
})
test('a workout that shows up late still gets its buzz', () => {
  const l = live({ recorded: [{ end: 1000, len: 45 }], savedAt: [1011], acts: { 985: 'drank' }, reply: never }).times
  assert.ok(l.some((t) => t > 1005 && t <= 1015), l.join())
})
test('drinking right after training is not followed by a buzz', () => {
  const l = live({ recorded: [{ end: 1002, len: 45 }], acts: { 1004: 'drank' } }).times.filter((t) => t >= 1002); assert.ok(l[0] >= 1060, l.join())
})
test('never closer than 15 minutes, and never faster than a third of a litre an hour', () => {
  for (const o of [{}, { fast: true }, { recorded: [{ end: 405, len: 45 }] }]) {
    const l = live(o).times; for (let i = 1; i < l.length; i++) assert.ok(l[i] - l[i - 1] >= 15)
    if (o.fast) assert.ok(1.5 / l.length / ((l[1] - l[0]) / 60) <= 0.34)
  }
})
test('after both nudges the tide stays out until a tap', () => {
  const day = (now, tap) => ({ now, wake: 330, tap, pauses: [], fasting: false, sunset: SUN, sessions: [], set: R.DEFAULTS })
  assert.equal(R.view(day(400, null)).mode, 'due'); assert.equal(R.view(day(400, 398)).mode, 'wait'); assert.equal(R.view(day(1300, 1290)).mode, 'done')
  assert.equal(R.view(day(398, 398)).left, 75); assert.equal(R.view(day(398, 398)).level, 1)
})
test('midnight clears taps, keeps settings, and a fast set the evening before starts', () => {
  const eve = { n: N, minute: 1200, wake: 330, recorded: [] }
  let r = S.act(S.act(S.act(S.act(S.blank(), eve, 'drank'), eve, 'fast'), eve, 'gap'), eve, 'trained')
  assert.equal(S.dayOf(r, eve).fasting, false); assert.equal(S.switches(r, eve).fast, true)
  const next = { n: N + 1, minute: 300, wake: 330, recorded: [] }, d = S.dayOf(r, next)
  assert.equal(d.fasting, true); assert.equal(d.tap, null); assert.equal(d.sessions.length, 0); assert.equal(d.set.gap, 90)
  assert.equal(S.dayOf(r, { ...next, n: N + 2 }).fasting, false)
})
test('a tap shows on the screen at once, at any second of the minute', () => {
  for (let k = 0; k < 600; k++) { const seen = { n: N, minute: 800 + k / 60, wake: 330, recorded: [] }; assert.ok(S.switches(S.act(S.blank(), seen, 'pause'), seen).pause); assert.equal(R.view(S.dayOf(S.act(S.blank(), seen, 'drank'), seen)).mode, 'wait') }
})
test('pace lines', () => {
  const p = (key, goal) => R.pace({ now: 0, wake: 330, fasting: key === 'fast', sunset: SUN, set: R.DEFAULTS }, goal).map(R.targetText)
  assert.deepEqual(p('normal', 2.5), ['Tumbler 1 by noon', 'Tumbler 2 by 6 PM', 'Last half tumbler by 9 PM']); assert.deepEqual(p('normal', 3), ['Tumbler 1 by 11 AM', 'Tumbler 2 by 4 PM', 'Tumbler 3 by 9 PM'])
})
test('Jakarta sunset through the year', () => { for (const [m, d, want] of [[12, 31, 1089], [6, 12, 1065], [11, 1, 1066], [2, 10, 1096]]) assert.ok(Math.abs(R.sunset(2027, m, d) - want) <= 1) })
test('checks that run a little early or late hit the same slot', () => { for (const s of [-60, 0, 30, 100]) assert.equal(R.slot(600 + s / 60), 600) })

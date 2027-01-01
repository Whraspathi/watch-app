// node --test test/rules.test.mjs : the promises the spec makes, over set days and 3,000 random ones
import test from 'node:test'; import assert from 'node:assert/strict'; import { times, PLACES } from '../lib/times.js'; import { windows, buzzes, plan, view, lastCall, clock } from '../lib/rules.js'
const day = (city, y, m, d) => { const a = new Date(Date.UTC(y, m - 1, d)), b = new Date(a.getTime() + 864e5); return windows(times(y, m, d, PLACES[city]), times(b.getUTCFullYear(), b.getUTCMonth() + 1, b.getUTCDate(), PLACES[city]), a.getUTCDay() === 5) }
const show = (bs) => bs.map((b) => clock(b.t) + ' ' + b.kind).join(', ')
const W = (city, k, ...d) => day(city, ...d).find((w) => w.key === k)
test('ignored Ashar: keeps coming, then last calls', () => { const w = W('Jakarta', 'ashar', 2027, 1, 5), b = buzzes(w); console.log('  ', show(b)); assert.equal(b[0].t, w.from); assert.equal(b[0].kind, 'adhan'); assert.equal(b.filter((x) => x.kind === 'ending').length, 3) })
test('ignored Maghrib', () => { const b = buzzes(W('Jakarta', 'maghrib', 2027, 1, 5)); console.log('  ', show(b)); assert.equal(b.filter((x) => x.kind === 'ending').length, 2) })
test('Later, 30 minutes', () => { const w = W('Jakarta', 'ashar', 2027, 1, 5), b = buzzes(w, [{ t: w.from + 2, do: 'later', min: 30 }]); assert.equal(b[1].t, w.from + 32) })
test('Later never runs past the last call, whatever is asked', () => { for (const k of ['dzuhur', 'ashar', 'maghrib', 'isya']) { const w = W('Jakarta', k, 2027, 1, 5), b = buzzes(w, [{ t: w.from + 3, do: 'later', min: Infinity }]); assert.equal(b[1].t, lastCall(w)) } })
test('after the workout: five minutes after it is saved', () => { const w = W('Jakarta', 'ashar', 2027, 1, 5), b = buzzes(w, [{ t: w.from + 1, do: 'later', min: Infinity }, { t: w.from + 50, do: 'ended' }]); assert.equal(b[1].t, w.from + 55) })
test('Subuh rings every five minutes until up, then asks again', () => { const w = W('Jakarta', 'subuh', 2027, 1, 5), b = buzzes(w, [{ t: w.from + 6, do: 'up' }]); console.log('  ', show(b)); assert.deepEqual(b.slice(0, 2).map((x) => x.kind), ['wake', 'wake']); assert.equal(b[2].t, w.from + 16); assert.equal(b[2].kind, 'again') })
test('Subuh ignored rings until sunrise', () => { const w = W('Jakarta', 'subuh', 2027, 1, 5), b = buzzes(w); assert.ok(b.every((x) => x.kind === 'wake')); assert.ok(w.to - b[b.length - 1].t <= 5) })
test('Friday: early notice, one soft buzz, an hour of silence', () => { const w = W('Jakarta', 'jumat', 2027, 1, 8), b = buzzes(w); console.log('  ', show(b)); assert.equal(b[0].t, w.from - 45); assert.equal(b[1].kind, 'soft'); assert.equal(b[2].t, w.from + 60) })
test('open Isya: rests in the small hours, then takes the Tahajud buzz', () => { const ws = day('Jakarta', 2027, 1, 5), all = plan(ws, []); const i = all.find((p) => p.w.key === 'isya'); console.log('  ', show(i.buzzes.slice(-5))); assert.equal(all.find((p) => p.w.key === 'tahajud').buzzes.length, 0); assert.equal(i.buzzes.filter((b) => b.kind === 'night').length, 2) })
test('sunnah: one soft buzz each, and Later brings it back once', () => { const w = W('Jakarta', 'dhuha', 2027, 1, 5); assert.equal(buzzes(w).length, 1); assert.equal(buzzes(w, [{ t: w.from + 1, do: 'later', min: 30 }]).length, 2) })
test('3,000 random days keep every promise', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
  for (let i = 0; i < 3000; i++) {
    const ws = day(Object.keys(PLACES)[rnd(3)], 2027, 1 + rnd(12), 1 + rnd(28)), acts = []
    for (const w of ws) { let t = w.from + rnd(20); const k = rnd(5); for (let j = 0; j < k; j++) { acts.push({ key: w.key, t, do: w.wake && !j ? 'up' : 'later', min: [15, 30, 60, Infinity][rnd(4)] }); t += 1 + rnd(50) } if (rnd(3)) acts.push({ key: w.key, t, do: 'prayed' }) }
    for (const p of plan(ws, acts)) {
      const { w, done } = p, b = p.buzzes, end = done ? done.t : Infinity
      b.forEach((x, j) => { assert.ok(x.t < end, 'quiet once prayed'); if (j) assert.ok(x.t > b[j - 1].t, 'in order') })
      if (w.soft) { assert.ok(b.every((x) => x.t < w.to)); continue }
      if (end > w.from) assert.ok(b.some((x) => x.t === w.from), 'a buzz at the adhan')
      if (end > w.to) { const calls = b.filter((x) => x.t >= lastCall(w) && x.t < w.to); assert.ok(calls.length >= 1 && calls[0].t <= w.to - 15, `${w.key}: a call with 15 minutes to spare`) }
      const quiet = (x, y) => acts.some((a) => a.key === w.key && a.t >= x.t && a.t < y.t) || (w.key === 'jumat' && y.t <= w.from + 60) || y.kind === 'night'
      b.forEach((x, j) => { if (j && !quiet(b[j - 1], x)) assert.ok(x.t - b[j - 1].t <= 20, `${w.key}: never silent over 20 minutes`) })
    }
    for (let t = ws[0].from; t < ws[6].to; t += 37) { const v = view(plan(ws, acts), t); assert.ok(v.share >= 0 && v.share <= 1 && v.dots.length === 5) }
  }
})

// node --test test/times.test.mjs : the watch's own times against the published Kemenag tables
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { times, PLACES, qibla } from '../lib/times.js'
const { tables } = JSON.parse(readFileSync(new URL('./published.json', import.meta.url))), K = ['subuh', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya']
let n = 0, same = 0
for (const t of tables) test(`${t.city} ${t.y}-${t.m}: never more than a minute off`, () => { t.rows.forEach((r, i) => { const c = times(t.y, t.m, i + 1, PLACES[t.city]); K.forEach((k, j) => { n++; same += c[k] === r[j]; assert.ok(Math.abs(c[k] - r[j]) <= 1, `${t.city} ${t.y}-${t.m}-${i + 1} ${k}: ${c[k]} against ${r[j]}`) }) }) })
test('at least 95 in 100 match to the minute', () => { console.log(`${same} of ${n} match exactly`); assert.ok(same / n > 0.95) })
test('qibla from Jakarta', () => assert.ok(Math.abs(qibla(-6.175, 106.837) - 295.1) < 0.3))

// What the screen says. Pure: the day's plan in, words and buttons out.
import { NAMES, lastCall, clock, span } from './rules.js'
import { HOME } from './cities.js'
const PRAYED = { label: 'Prayed', act: 'prayed' }, LATER = { label: 'Later', act: 'later' }, TEN = { label: '10 more min', act: 'ten' }
export const CHIPS = [[15, '15 min'], [30, '30 min'], [60, '1 hour'], [-1, 'Workout']]
export const SKY = { subuh: 'subuh', dhuha: 'dzuhur', dzuhur: 'dzuhur', jumat: 'dzuhur', ashar: 'ashar', maghrib: 'maghrib', isya: 'isya', tahajud: 'isya' }

export function say(w, rec, extra) {
  const v = w.v, p = v.p, x = extra || {}
  if (!p) return { sky: 'isya', big: 'Done', line: 'Subuh is at ' + clock(w.next.subuh), share: 0, dots: v.dots, btn: [] }
  const k = p.w.key, late = w.t >= lastCall(p.w), s = { key: k, sky: SKY[k], big: NAMES[k], share: v.share, dots: v.dots, red: v.mode === 'ending', kind: v.buzz ? v.buzz.kind : null }
  if (x.pick) { const b = p.buzzes.find((q) => q.t > w.t); return Object.assign(s, { red: false, digits: clock(b ? b.t : w.t + 30).replace(/ [AP]M/, ''), line: x.min === -1 ? 'after your workout, or at' : NAMES[k] + ' comes back at', dots: null, chips: x.pick }) }
  if (v.mode === 'soft' && p.w.soft) return Object.assign(s, { line: k === 'dhuha' ? 'the sun is well up' : 'Subuh is at ' + clock(p.w.to), btn: [PRAYED, LATER] })
  if (v.mode === 'soon') return Object.assign(s, { line: 'in 45 min, time to go', btn: [{ label: 'Got it', act: 'close' }] })
  if (v.mode === 'wait') return Object.assign(s, { line: clock(p.w.from) + ', in ' + span(v.left), btn: [] })
  if (v.mode === 'wake' || (k === 'subuh' && !p.acts.some((a) => a.do === 'up' && a.t <= w.t))) return Object.assign(s, { line: 'until ' + clock(p.w.to), btn: [{ label: 'I\u2019m up', act: 'up' }, TEN] })
  if (v.mode === 'night' || w.t >= p.w.to) return Object.assign(s, { line: 'still open until Subuh', share: Math.max(0, (p.w.hard - w.t) / (p.w.hard - p.w.to)), btn: [PRAYED, LATER] })
  if (k === 'jumat' && w.t < p.w.from + 60) return Object.assign(s, { line: v.buzz ? 'it\u2019s time' : 'quiet until ' + clock(p.w.from + 60), btn: [PRAYED] })
  if (v.mode === 'later') return Object.assign(s, { line: 'back at ' + clock(v.next), btn: [PRAYED] })
  return Object.assign(s, { line: 'ends in ' + span(v.left), btn: [PRAYED, late ? TEN : LATER] })
}
// The quiet line at the top, under the clock: only when there is something to know about the place
export function where(rec, searching) {
  const name = (rec.place || HOME).name
  if (rec.trip || !rec.place) return searching ? 'Finding where you are' : 'Step outside for a minute'
  return name
}
export const alertWords = (p, b) => ({ title: NAMES[p.w.key], content: b.kind === 'ending' ? 'Ends at ' + clock(p.w.to) : b.kind === 'wake' ? 'Time to get up' : b.kind === 'soon' ? 'In 45 minutes' : b.kind === 'night' ? 'Still open until Subuh' : p.w.key === 'dhuha' ? 'The sun is well up' : p.w.key === 'tahajud' ? 'Subuh is at ' + clock(p.w.to) : 'Until ' + clock(p.w.to) })
export { NAMES, clock }

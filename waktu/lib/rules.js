// The buzz rules. Pure arithmetic on minutes after midnight of the day in hand (after midnight they run past 1440).
// The day is replayed from the taps each time, so the same taps always give the same buzzes.
export const RULES = { first: 10, repeat: 15, later: 30, lastCall: 30, lastMaghrib: 20, closing: 10, ring: 5, up: 10, jumatSoon: 45, jumatHush: 60, tahajud: 45, dhuhaShare: 0.25 }
export const NAMES = { subuh: 'Subuh', dhuha: 'Dhuha', dzuhur: 'Dzuhur', jumat: 'Jumat', ashar: 'Ashar', maghrib: 'Maghrib', isya: 'Isya', tahajud: 'Tahajud' }
export const MUST = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] // Jumat sits in Dzuhur's place

// today and tomorrow: the times() of two days in one place. A prayer day runs from Subuh to the next Subuh.
export function windows(today, tomorrow, friday) {
  const dawn = tomorrow.subuh + 1440, half = Math.floor((today.maghrib + dawn) / 2)
  return [
    { key: 'subuh', slot: 'subuh', from: today.subuh, to: today.syuruq, wake: true },
    { key: 'dhuha', from: Math.round(today.syuruq + (today.maghrib - today.syuruq) * RULES.dhuhaShare), to: today.dzuhur - 10, soft: true },
    { key: friday ? 'jumat' : 'dzuhur', slot: 'dzuhur', from: today.dzuhur, to: today.ashar },
    { key: 'ashar', slot: 'ashar', from: today.ashar, to: today.maghrib },
    { key: 'maghrib', slot: 'maghrib', from: today.maghrib, to: today.isya },
    { key: 'isya', slot: 'isya', from: today.isya, to: half, hard: dawn },
    { key: 'tahajud', from: dawn - RULES.tahajud, to: dawn, soft: true },
  ]
}
export const lastCall = (w) => w.to - (w.key === 'maghrib' ? RULES.lastMaghrib : RULES.lastCall)

// acts on one prayer, oldest first: {t, do: 'prayed' | 'later' (min, or Infinity for after the workout) | 'ended' (workout saved) | 'up'}
// Returns every buzz it gives: {t, kind}
export function buzzes(w, acts = []) {
  const out = [], done = acts.find((a) => a.do === 'prayed'), stop = done ? done.t : Infinity, late = lastCall(w)
  const todo = acts.filter((a) => a.do !== 'prayed')
  if (w.soft) {
    out.push({ t: w.from, kind: 'soft' })
    for (const a of todo) if (a.do === 'later') out.push({ t: Math.min(a.t + Math.min(a.min, RULES.later * 2), w.to - 10), kind: 'soft' })
    return out.filter((b, i) => b.t < stop && (!i || b.t > out[i - 1].t))
  }
  const jumat = w.key === 'jumat'
  if (jumat) out.push({ t: w.from - RULES.jumatSoon, kind: 'soon' })
  let t = w.from, kind = w.wake ? 'wake' : jumat ? 'soft' : 'adhan', up = !w.wake, n = 0, waiting = false
  while (t < w.to && t < stop) {
    out.push({ t, kind })
    let next = !up ? t + RULES.ring : t >= late ? t + RULES.closing : jumat && !n ? w.from + RULES.jumatHush : t + (n ? RULES.repeat : RULES.first)
    for (const a of todo) {
      if (a.t < t || a.t >= next) continue
      if (a.do === 'up') { up = true; next = a.t + RULES.up }
      if (a.do === 'later') { waiting = a.min === Infinity; next = a.t >= late || !up ? a.t + RULES.closing : Math.max(a.t + 1, Math.min(a.t + a.min, late)) }
      if (a.do === 'ended' && waiting) { waiting = false; next = Math.min(a.t + 5, late) }
    }
    if (t < late && next > late - 5 && up) next = late // no two buzzes minutes apart
    n++; t = next; kind = !up ? 'wake' : t >= late ? 'ending' : 'again'
  }
  if (w.hard) for (const before of [RULES.tahajud, RULES.tahajud - 20]) if (w.hard - before < stop) out.push({ t: w.hard - before, kind: 'night' })
  return out
}

// One whole day. acts carry the prayer's key. An open Isya takes over the Tahajud buzz.
export function plan(ws, acts) {
  const of = (k) => acts.filter((a) => a.key === k)
  const all = ws.map((w) => ({ w, acts: of(w.key), done: of(w.key).find((a) => a.do === 'prayed') || null }))
  const isya = all.find((p) => p.w.key === 'isya')
  for (const p of all) p.buzzes = p.w.key === 'tahajud' && (!isya.done || isya.done.t > p.w.from) ? [] : buzzes(p.w, p.acts)
  return all
}

// What the screen shows at minute t
export function view(all, t, since) { // since: when the app first ran. What closed before that was never asked, so it is not marked missed
  const must = all.filter((p) => !p.w.soft), prayed = (p) => p.done && p.done.t <= t, close = (p) => p.w.hard || p.w.to
  const dots = must.map((p) => (prayed(p) ? 'done' : t < p.w.from ? 'ahead' : t < close(p) ? 'open' : close(p) <= (since || 0) ? 'ahead' : 'missed'))
  const buzz = all.flatMap((p) => p.buzzes.map((b) => ({ ...b, p }))).filter((b) => b.t <= t && t < b.t + 1 && !b.p.acts.some((a) => a.t >= b.t && a.t <= t)).pop() || null // a tap ends the buzz
  const open = must.find((p) => t >= p.w.from && t < close(p) && !prayed(p)), ahead = must.find((p) => p.w.from > t)
  const p = (buzz && buzz.p) || open || ahead || null
  const last = p && p.acts.filter((a) => a.t <= t).pop(), next = p && p.buzzes.find((b) => b.t > t)
  const mode = buzz ? buzz.kind : open ? (last && last.do === 'later' && next && !p.buzzes.some((b) => b.t > last.t && b.t <= t) ? 'later' : t >= lastCall(p.w) ? 'ending' : 'open') : p ? 'wait' : 'done'
  const from = p && (t >= p.w.from ? p.w.from : (must.filter((q) => q.w.from <= t).pop() || { w: { from: t - 60 } }).w.from), to = p && (t >= p.w.from ? p.w.to : p.w.from)
  return { mode, p, dots, t, left: p ? Math.max(0, to - t) : 0, share: p ? Math.max(0, Math.min(1, (to - t) / (to - from))) : 0, next: next ? next.t : null, buzz }
}
export const clock = (m) => { m = Math.floor(((m % 1440) + 1440) % 1440); return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}` }
export const span = (m) => { m = Math.ceil(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') }

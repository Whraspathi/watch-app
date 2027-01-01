// All wake-ups: one check every five minutes, and one alarm for every coming buzz. They survive a restart.
// Setting or cancelling one holds the watch up for a moment, and a tap in that moment is lost. So only what changed is
// touched, a few at a time. A small book in a file of its own remembers which alarm is which.
import { set, cancel, getAllAlarms, REPEAT_MINUTE } from '@zos/alarm'
import { wakeups, abs } from './day.js'
import { utc } from './watch.js'
import { readBook, saveBook } from './store.js'

export const CHECK = 5, PAGE = 'page/index', SERVICE = 'app-service/check'
const ask = (o) => { try { return set(Object.assign({ store: true }, o)) || 0 } catch (e) { return 0 } }
let job = null
export function arrange(rec, w, t, done) {
  finish()
  const sec = Date.now() / 1000, step = CHECK * 60, want = { check: { url: SERVICE, time: (Math.floor(sec / step) + 1) * step + 2, repeat_type: REPEAT_MINUTE, repeat_period: CHECK } }
  const add = (page, at) => { const time = utc(at, t.zone) + (page ? 1 : 30); if (time > sec + 2) want[(page ? 'p' : 's') + time] = { url: page ? PAGE : SERVICE, time, param: 'buzz' } }
  // Small alerts come half a minute in, so the check can tell its own rounds (on the minute) from a call for one of these
  for (const u of wakeups(w, rec.set)) add(u.page, u.at)
  if (rec.test > abs(t.n, t.min)) add(true, rec.test)
  const old = readBook(), live = getAllAlarms() || [], book = {}, sets = [], ends = [], key = {}
  for (const k in old) key[old[k]] = k
  for (const id of live) { const k = key[id]; if (k && want[k]) book[k] = id; else ends.push(id) }
  for (const k in want) if (!book[k]) sets.push(k)
  sets.sort((a, b) => want[a].time - want[b].time)
  job = { want, book, sets, ends, refused: 0, touched: sets.length + ends.length, done, timer: null }
  next()
}
function work(n) {
  for (; n > 0 && job.sets.length; n--) { const k = job.sets.shift(), id = ask(job.want[k]); if (id) job.book[k] = id; else job.refused++ }
  for (; n > 0 && job.ends.length; n--) try { cancel(job.ends.shift()) } catch (e) {}
}
function next() { job.timer = null; work(2); if (job.sets.length || job.ends.length) job.timer = setTimeout(next, 40); else close() }
function close() { const j = job; job = null; if (j.touched) saveBook(j.book); if (j.done) j.done({ n: Object.keys(j.book).length - (j.book.check ? 1 : 0), refused: j.refused, check: j.book.check || 0, touched: j.touched }) }
// Before a page goes: whatever is left, at once
export function finish() { if (!job) return; if (job.timer) clearTimeout(job.timer); work(999); close() }
// The alarms reach three days ahead. After longer without one page opening (the watch lay empty), every buzz lies in the past.
export const runDry = (rec, t) => rec.planned > 0 && abs(t.n, t.min) - rec.planned > 2000
// The background check's way to bring up the page by itself: for a place to find, or for fresh alarms
export const openSoon = () => ask({ url: PAGE, delay: 3, param: 'look', store: false })

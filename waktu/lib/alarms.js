// All wake-ups, set afresh each time: one check every five minutes, and one alarm for every coming buzz. They survive a restart.
import { set, cancel, getAllAlarms, REPEAT_MINUTE } from '@zos/alarm'
import { wakeups, abs } from './day.js'
import { utc } from './watch.js'

export const CHECK = 5, PAGE = 'page/index', SERVICE = 'app-service/check'
const ask = (o) => { try { return set(Object.assign({ store: true }, o)) || 0 } catch (e) { return 0 } }
export function setAll(rec, w, t) {
  (getAllAlarms() || []).forEach((id) => { try { cancel(id) } catch (e) {} })
  const step = CHECK * 60, sec = Date.now() / 1000
  const check = ask({ url: SERVICE, time: (Math.floor(sec / step) + 1) * step + 2, repeat_type: REPEAT_MINUTE, repeat_period: CHECK })
  let n = 0, refused = 0
  // Small alerts come half a minute in, so the check can tell its own rounds (on the minute) from a call for one of these
  for (const u of wakeups(w, rec.set)) { const at = utc(u.at, t.zone) + (u.page ? 1 : 30); if (at > sec + 2) ask({ url: u.page ? PAGE : SERVICE, time: at, param: 'buzz' }) ? n++ : refused++ }
  if (rec.test > abs(t.n, t.min)) ask({ url: PAGE, time: utc(rec.test, t.zone) + 1, param: 'buzz' }) ? n++ : refused++
  return { check, n, refused }
}
// The alarms reach three days ahead. After longer without one page opening (the watch lay empty), every buzz lies in the past.
export const runDry = (rec, t) => rec.planned > 0 && abs(t.n, t.min) - rec.planned > 2000
// The background check's way to bring up the page by itself: for a place to find, or a full screen that never came
export const openSoon = () => ask({ url: PAGE, delay: 3, param: 'look', store: false })

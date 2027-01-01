// Runs for a fraction of a second, screen off: every five minutes, and once for each small alert.
// It is the safety net for full screens that never came, and it listens to the barometer for a trip.
import { notify } from '@zos/notification'
import { exit } from '@zos/app-service'
import { log } from '@zos/utils'
import { now, ended, pressure } from '../lib/watch.js'
import { load, saveTrip } from '../lib/store.js'
import { world, missed, feel, lookNow, abs } from '../lib/day.js'
import { alertWords } from '../lib/words.js'
import { openSoon, runDry } from '../lib/alarms.js'

const logger = log.getLogger('waktu')
// The small alert shows only the first button. They open the app, because only the app can save.
function alert(p, b, why) {
  const jumat = b.kind === 'soon', k = p.w.key, B = (text, what) => ({ text, file: 'page/index', param: what + ':' + k })
  const id = notify(Object.assign(alertWords(p, b), { vibrate: 0, actions: jumat ? [B('Got it', 'close')] : b.kind === 'wake' ? [B('I\u2019m up', 'up'), B('10 more min', 'ten')] : [B('Prayed', 'prayed'), B('Later', 'later')] }))
  logger.log('WAKTU alert ' + k + ' ' + b.kind + ' ' + b.t + ' ' + why + ' id ' + id)
}
AppService({
  onInit() {
    const began = Date.now()
    try {
      const t = now(), rec = load(), read = Date.now(), w = world(rec, t, ended(t)), own = (t.min * 60) % 60 >= 15 // half a minute in: called for a small alert
      const soft = own && w.v.buzz && w.v.buzz.p.w.soft ? w.v.buzz : null, lost = own ? null : missed(rec, w)
      if (soft) alert(soft.p, soft, 'due')
      else if (lost) alert(lost.p, lost.b, 'rescued')
      else logger.log('WAKTU check ' + w.n + ' ' + Math.round(w.t * 10) / 10 + ' quiet, read in ' + (read - began) + ', worked out in ' + (Date.now() - read) + ', hPa ' + Math.round(rec.hPa || 0))
      if (!own && runDry(rec, t)) logger.log('WAKTU out of alarms, opens to set them: ' + openSoon())
      else if (!own && rec.hPa) {
        const hPa = pressure(), trip = feel(rec.trip, hPa, rec.hPa, t), go = lookNow(trip, t)
        if (go) trip.looks++
        if (trip && (go || trip !== rec.trip)) logger.log('WAKTU trip ' + JSON.stringify(trip) + (saveTrip(trip, abs(t.n, t.min)) ? '' : ' NOT SAVED'))
        if (go) logger.log('WAKTU looks for the place, alarm ' + openSoon())
      }
    } catch (e) { logger.log('WAKTU ERROR ' + e + ' ' + (e && e.stack)) }
    logger.log('WAKTU took ' + (Date.now() - began) + ' ms')
    exit()
  },
})

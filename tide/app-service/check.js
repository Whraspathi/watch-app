// Runs every five minutes for a fraction of a second, screen off. Reads, decides, maybe buzzes. Saves nothing.
import { notify } from '@zos/notification'
import { exit } from '@zos/app-service'
import { log } from '@zos/utils'
import { look, asleep, offWrist } from '../lib/watch.js'
import { load } from '../lib/store.js'
import { dayOf, blank } from '../lib/state.js'
import { slot, buzzAt, view, targetText, tumblers } from '../lib/rules.js'

const logger = log.getLogger('tide')
const TITLE = { drink: 'Time to drink', again: 'Still time to drink', trained: 'Good workout' }

AppService({
  onInit() {
    try {
      const seen = look(), day = dayOf(load() || blank(), seen), b = buzzAt(day, slot(seen.minute))
      const why = !b ? 'nothing due' : asleep() ? 'asleep' : offWrist() ? 'not worn' : ''
      if (why) logger.log('TIDE quiet: ' + why)
      else {
        const v = view(Object.assign({}, day, { now: b.t }))
        const id = notify({
          title: TITLE[b.kind],
          content: b.kind === 'again' ? 'Last nudge for now' : b.kind === 'trained' ? `Make it ${tumblers(v.goal)} tumblers today` : targetText(v.target),
          vibrate: 0,
          // The small alert shows only the first button. They all open the app, because only the app can save.
          actions: [{ text: 'Drank', file: 'page/index', param: 'drank' }, { text: 'Pause 1 h', file: 'page/index', param: 'pause+' },
            day.fasting || b.t >= day.sunset ? { text: 'Just trained', file: 'page/index', param: 'trained+' } : { text: 'Fasting', file: 'page/index', param: 'fast+' }],
        })
        logger.log('TIDE buzz ' + b.kind + ' ' + b.t + ' id ' + id)
      }
    } catch (e) { logger.log('TIDE ERROR ' + e + ' ' + (e && e.stack)) }
    exit()
  },
})

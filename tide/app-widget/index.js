// The card you see when you swipe right on the clock. It can't save, so Drank opens the app with the tap in hand.
import { createWidget, widget, prop, align, text_style, getAppWidgetSize, setAppWidgetSize } from '@zos/ui'
import { push } from '@zos/router'
import { px, log } from '@zos/utils'
import { look } from '../lib/watch.js'
import { load } from '../lib/store.js'
import { dayOf, blank } from '../lib/state.js'
import { view, targetText, clock } from '../lib/rules.js'

const logger = log.getLogger('tide')
const guard = (f) => { try { f() } catch (e) { logger.log('TIDE ERROR card ' + e + ' ' + (e && e.stack)) } }
let ui
function paint() {
  if (!ui) return
  const day = dayOf(load() || blank(), look()), v = view(day)
  const big = { due: 'Time to drink', wait: v.left + ' min', pause: 'Paused', done: 'Done for today', fast: 'Quiet until ' + clock(day.sunset) }[v.mode]
  ui.big.setProperty(prop.TEXT, big); ui.line.setProperty(prop.TEXT, v.mode === 'done' ? 'Next one after you wake' : targetText(v.target))
}
AppWidget({
  build() {
    guard(() => {
      try { setAppWidgetSize({ h: px(220) }) } catch (e) {}
      const s = getAppWidgetSize(), x = s.margin + px(20), w = s.w - px(40)
      const text = (y, h, size, color) => createWidget(widget.TEXT, { x, y: px(y), w, h: px(h), text: '', text_size: px(size), color, align_h: align.LEFT, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS })
      text(16, 32, 26, 0x9fb4c3).setProperty(prop.TEXT, 'Tide')
      ui = { big: text(48, 56, 42, 0xffffff), line: text(104, 34, 26, 0xcfe8f7) }
      createWidget(widget.BUTTON, { x, y: px(148), w, h: px(56), radius: px(28), text: 'Drank', text_size: px(28), color: 0xffffff, normal_color: 0xd8432a, press_color: 0xa02e1b, click_func: () => push({ url: 'page/index', params: 'drank' }) })
      paint()
    })
  },
  onResume() { guard(paint) },
})

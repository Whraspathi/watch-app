// The card you see when you swipe right on the clock: which prayer, and how long. Tap it to open the app.
import { createWidget, widget, prop, align, text_style, getAppWidgetSize, setAppWidgetSize } from '@zos/ui'
import { push } from '@zos/router'
import { px, log } from '@zos/utils'
import { now, ended } from '../lib/watch.js'
import { load } from '../lib/store.js'
import { world } from '../lib/day.js'
import { say } from '../lib/words.js'

const logger = log.getLogger('waktu'), guard = (f) => { try { f() } catch (e) { logger.log('WAKTU ERROR card ' + e + ' ' + (e && e.stack)) } }
let ui
function paint() { if (!ui) return; const rec = load(), t = now(), s = say(world(rec, t, ended(t)), rec); ui.big.setProperty(prop.TEXT, s.big); ui.line.setProperty(prop.TEXT, s.line) }
AppWidget({
  build() {
    guard(() => {
      try { setAppWidgetSize({ h: px(220) }) } catch (e) {}
      const s = getAppWidgetSize(), x = s.margin + px(20), w = s.w - px(40)
      const text = (y, h, size, color) => createWidget(widget.TEXT, { x, y: px(y), w, h: px(h), text: '', text_size: px(size), color, align_h: align.LEFT, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS })
      text(16, 32, 26, 0xa9bad4).setProperty(prop.TEXT, 'Waktu'); ui = { big: text(48, 56, 44, 0xffffff), line: text(104, 34, 27, 0xffe2a8) }
      createWidget(widget.BUTTON, { x, y: px(148), w, h: px(56), radius: px(28), text: 'Open', text_size: px(28), color: 0x10233f, normal_color: 0xffffff, press_color: 0xc9d4e2, click_func: () => push({ url: 'page/index' }) })
      paint()
    })
  },
  onResume() { guard(paint) },
})

// The switches for days that differ, and three settings. Every row says what it is set to; a tap changes it.
import { createWidget, widget, prop, align, text_style } from '@zos/ui'
import { px, log } from '@zos/utils'
import { look } from '../lib/watch.js'
import { load, save } from '../lib/store.js'
import { act, blank, switches } from '../lib/state.js'
import { tumblers, hour } from '../lib/rules.js'

const logger = log.getLogger('tide')
const ON = 0x1f7fb8, OFF = 0x26323a
const ROWS = [
  ['trained', (s) => (s.recorded ? 'Workout counted' : s.tapped ? 'Trained, goal up' : 'Just trained'), (s) => s.recorded || s.tapped],
  ['pause', (s) => (s.pause ? 'Paused, tap to end' : 'Pause for 1 hour'), (s) => s.pause],
  ['fast', (s) => s.fastLabel, (s) => s.fast],
  ['gap', (s) => 'Every ' + s.set.gap + ' min', () => false],
  ['goal', (s) => 'Goal ' + tumblers(s.set.goal) + ' tumblers', () => false],
  ['last', (s) => 'Last buzz ' + hour(s.set.last), () => false],
]
let rec, rows
function paint() {
  const s = switches(rec, look())
  ROWS.forEach(([, label, on], i) => rows[i].setProperty(prop.MORE, { x: px(53), y: px(92 + i * 88), w: px(360), h: px(76), text: label(s), normal_color: on(s) ? ON : OFF, press_color: 0x3b4b56 }))
  logger.log('TIDE rows ' + ROWS.map(([, label, on]) => label(s) + (on(s) ? ' [on]' : '')).join(' | '))
}
const guard = (f) => { try { f() } catch (e) { logger.log('TIDE ERROR ' + e + ' ' + (e && e.stack)) } }
Page({
  onInit() { guard(() => { rec = load() || blank() }) },
  build() {
    guard(() => {
      createWidget(widget.TEXT, { x: px(83), y: px(34), w: px(300), h: px(44), text: 'Tide', text_size: px(32), color: 0x9fb4c3, align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.NONE })
      rows = ROWS.map(([what], i) => createWidget(widget.BUTTON, { x: px(53), y: px(92 + i * 88), w: px(360), h: px(76), radius: px(28), text: '', text_size: px(30), color: 0xffffff, normal_color: OFF, press_color: 0x3b4b56, click_func: () => guard(() => { rec = act(rec, look(), what); logger.log('TIDE did ' + what + (save(rec) ? '' : ' BUT NOT SAVED')); paint() }) }))
      createWidget(widget.TEXT, { x: px(83), y: px(92 + ROWS.length * 88), w: px(300), h: px(90), text: '', text_size: px(24), color: 0 })
      paint()
    })
  },
})

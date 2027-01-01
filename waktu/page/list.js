// Today's five, to correct a tap or join two prayers, and a few switches. Scrolls.
import { createWidget, widget, prop, align, text_style } from '@zos/ui'
import { px, log } from '@zos/utils'
import { now, ended } from '../lib/watch.js'
import { load, save } from '../lib/store.js'
import { world, act, isPrayed, abs } from '../lib/day.js'
import { NAMES, clock } from '../lib/words.js'
import { HOME } from '../lib/cities.js'
import { arrange, finish } from '../lib/alarms.js'

const logger = log.getLogger('waktu'), ON = 0x0c6b4f, OFF = 0x22314c, NOW = 0x2d6ea3, DOWN = 0x3d5070
const guard = (f) => { try { f() } catch (e) { logger.log('WAKTU ERROR ' + e + ' ' + (e && e.stack)) } }
const SET = [
  ['tahajud', (r) => (r.set.tahajud ? 'Tahajud wakes you' : 'Tahajud: soft buzz'), (r) => r.set.tahajud],
  ['sound', (r) => (r.set.sound ? 'Alarm sound on' : 'Alarm sound off'), (r) => r.set.sound],
  ['test', (r, t) => (r.test > abs(t.n, t.min) ? 'Rings at ' + clock(r.test % 1440) : 'Ring in 1 minute'), (r, t) => r.test > abs(t.n, t.min)],
]
let rec, t, w, ui
const read = () => { t = now(); w = world(rec, t, ended(t)) }, must = () => w.all.filter((p) => !p.w.soft)
function paint() {
  read()
  must().forEach((p, i) => {
    const d = w.v.dots[i], text = NAMES[p.w.key] + '   ' + clock(p.w.from)
    ui.rows[i].setProperty(prop.MORE, { x: px(63), y: px(98 + i * 78), w: px(340), h: px(68), text, normal_color: d === 'done' ? ON : p === w.v.p ? NOW : OFF, press_color: DOWN })
  })
  SET.forEach(([, label, on], i) => ui.set[i].setProperty(prop.MORE, { x: px(63), y: px(550 + i * 78), w: px(340), h: px(68), text: label(rec, t), normal_color: on(rec, t) ? ON : OFF, press_color: DOWN }))
  ui.title.setProperty(prop.TEXT, ((n) => 'Today ' + (/^near /.test(n) ? '' : /^your /.test(n) ? 'at ' : 'in ') + n)((rec.place || HOME).name))
  ui.foot.setProperty(prop.TEXT, rec.place ? 'Place checked ' + clock(rec.fixed % 1440) : 'No place found yet')
  logger.log('WAKTU list ' + must().map((p, i) => p.w.key + ' ' + clock(p.w.from) + ' ' + w.v.dots[i]).join(' | ') + ' || ' + SET.map(([, label]) => label(rec, t)).join(' | '))
}
function keep(what) { const ok = save(rec); paint(); logger.log('WAKTU did ' + what + (ok ? '' : ' NOT SAVED')); arrange(rec, w, t, (a) => logger.log('WAKTU alarms ' + a.n + ' refused ' + a.refused + ' touched ' + a.touched)) }
function row(i) { read(); const k = must()[i].w.key, off = isPrayed(w, k); rec = act(rec, w, k, off ? 'unpray' : 'prayed'); keep((off ? 'unprayed ' : 'prayed ') + k) }
function flip(k) {
  read()
  if (k === 'test') rec = Object.assign({}, rec, { test: Math.floor(abs(t.n, t.min)) + 2 })
  else rec = Object.assign({}, rec, { set: Object.assign({}, rec.set, { [k]: !rec.set[k] }) })
  keep('set ' + k)
}
Page({
  onInit() { guard(() => { rec = load() }) },
  build() {
    guard(() => {
      const text = (y, size, color) => createWidget(widget.TEXT, { x: px(63), y: px(y), w: px(340), h: px(44), text: '', text_size: px(size), color, align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS })
      const button = (y, click) => createWidget(widget.BUTTON, { x: px(63), y: px(y), w: px(340), h: px(68), radius: px(30), text: '', text_size: px(29), color: 0xffffff, normal_color: OFF, press_color: DOWN, click_func: () => guard(click) })
      ui = { title: text(42, 28, 0xffffff), rows: [0, 1, 2, 3, 4].map((i) => button(98 + i * 78, () => row(i))), set: SET.map(([k], i) => button(550 + i * 78, () => flip(k))), foot: text(792, 25, 0xa9bad4) }
      const head = text(492, 26, 0xa9bad4); head.setProperty(prop.TEXT, 'Settings'); text(840, 24, 0)
      paint()
    })
  },
  onDestroy() { guard(finish) },
})

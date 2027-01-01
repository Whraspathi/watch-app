// Today's five, to correct a tap or join two prayers, a button to look for where you are, and a few switches. Scrolls.
import { createWidget, widget, prop, align, text_style } from '@zos/ui'
import { Vibrator, VIBRATOR_SCENE_NOTIFICATION } from '@zos/sensor'
import { setPageBrightTime, pauseDropWristScreenOff } from '@zos/display'
import { px, log } from '@zos/utils'
import { now, ended, pressure } from '../lib/watch.js'
import { load, save } from '../lib/store.js'
import { world, act, isPrayed, moved, abs } from '../lib/day.js'
import { NAMES, clock } from '../lib/words.js'
import { HOME, placeOf } from '../lib/cities.js'
import { arrange, finish } from '../lib/alarms.js'
import { search } from '../lib/gps.js'

const logger = log.getLogger('waktu'), ON = 0x0c6b4f, OFF = 0x22314c, NOW = 0x2d6ea3, DOWN = 0x3d5070
const guard = (f) => { try { f() } catch (e) { logger.log('WAKTU ERROR ' + e + ' ' + (e && e.stack)) } }
const SET = [
  ['tahajud', (r) => (r.set.tahajud ? 'Tahajud wakes you' : 'Tahajud: soft buzz'), (r) => r.set.tahajud],
  ['sound', (r) => (r.set.sound ? 'Alarm sound on' : 'Alarm sound off'), (r) => r.set.sound],
  ['test', (r, t) => (r.test > abs(t.n, t.min) ? 'Rings at ' + clock(r.test % 1440) : 'Ring in 1 minute'), (r, t) => r.test > abs(t.n, t.min)],
]
const SEARCH = 90
let rec, t, w, ui, stopGps, until, result, clockwork
const read = () => { t = now(); w = world(rec, t, ended(t)) }, must = () => w.all.filter((p) => !p.w.soft)
function paint() {
  read()
  must().forEach((p, i) => {
    const d = w.v.dots[i], text = NAMES[p.w.key] + '   ' + clock(p.w.from)
    ui.rows[i].setProperty(prop.MORE, { x: px(63), y: px(98 + i * 78), w: px(340), h: px(68), text, normal_color: d === 'done' ? ON : p === w.v.p ? NOW : OFF, press_color: DOWN })
  })
  SET.forEach(([, label, on], i) => ui.set[i].setProperty(prop.MORE, { x: px(63), y: px(724 + i * 78), w: px(340), h: px(68), text: label(rec, t), normal_color: on(rec, t) ? ON : OFF, press_color: DOWN }))
  ui.title.setProperty(prop.TEXT, ((n) => 'Today ' + (/^near /.test(n) ? '' : /^your /.test(n) ? 'at ' : 'in ') + n)((rec.place || HOME).name))
  look()
  logger.log('WAKTU list ' + must().map((p, i) => p.w.key + ' ' + clock(p.w.from) + ' ' + w.v.dots[i]).join(' | ') + ' || ' + SET.map(([, label]) => label(rec, t)).join(' | '))
}
// The place button and the line under it. A search counts down, so you can tell it is still at work.
function look() {
  const left = until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0
  ui.find.setProperty(prop.MORE, { x: px(63), y: px(500), w: px(340), h: px(68), text: until ? 'Searching, ' + left + ' s' : 'Check location', normal_color: until ? NOW : OFF, press_color: DOWN })
  ui.foot.setProperty(prop.TEXT, until ? 'Works best outside' : result || (rec.place ? 'Checked at ' + clock(rec.fixed % 1440) : 'No place found yet'))
}
function check() {
  if (until) return // one search at a time
  until = Date.now() + SEARCH * 1000; result = ''; look(); logger.log('WAKTU did check location')
  guard(() => { setPageBrightTime({ brightTime: (SEARCH + 15) * 1000 }); pauseDropWristScreenOff({ duration: (SEARCH + 15) * 1000 }) })
  clockwork = setInterval(() => guard(look), 1000)
  stopGps = search(SEARCH, (fix) => guard(() => {
    stopGps = null; over()
    if (!fix) { result = 'Not found, kept the last'; logger.log('WAKTU gps none'); look() } else {
      read(); const m = moved(rec, placeOf(fix.lat, fix.lon), t), to = m.rec.place.name
      rec = Object.assign({}, m.rec, { hPa: pressure() || rec.hPa || 0 })
      result = m.other ? 'Updated: ' + to : 'Still right: ' + to; keep('find ' + to + (m.other ? ' new' : ' same'))
    }
    new Vibrator().start({ mode: VIBRATOR_SCENE_NOTIFICATION }) // you may have put your arm down
  }))
}
function over() { until = 0; if (clockwork) clearInterval(clockwork); clockwork = null }
function keep(what) { const ok = save(rec), g = getApp()._options.globalData; g.rev = (g.rev || 0) + 1; paint(); logger.log('WAKTU did ' + what + (ok ? '' : ' NOT SAVED')); arrange(rec, w, t, (a) => logger.log('WAKTU alarms ' + a.n + ' refused ' + a.refused + ' touched ' + a.touched)) }
function row(i) { read(); const k = must()[i].w.key, off = isPrayed(w, k); rec = act(rec, w, k, off ? 'unpray' : 'prayed'); keep((off ? 'unprayed ' : 'prayed ') + k) }
function flip(k) {
  read()
  if (k === 'test') rec = Object.assign({}, rec, { test: Math.floor(abs(t.n, t.min)) + 2 })
  else rec = Object.assign({}, rec, { set: Object.assign({}, rec.set, { [k]: !rec.set[k] }) })
  keep('set ' + k)
}
Page({
  onInit() { guard(() => { rec = load(); until = 0; result = ''; stopGps = clockwork = null }) },
  build() {
    guard(() => {
      const text = (y, size, color) => createWidget(widget.TEXT, { x: px(63), y: px(y), w: px(340), h: px(44), text: '', text_size: px(size), color, align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.ELLIPSIS })
      const button = (y, click) => createWidget(widget.BUTTON, { x: px(63), y: px(y), w: px(340), h: px(68), radius: px(30), text: '', text_size: px(29), color: 0xffffff, normal_color: OFF, press_color: DOWN, click_func: () => guard(click) })
      ui = { title: text(42, 28, 0xffffff), rows: [0, 1, 2, 3, 4].map((i) => button(98 + i * 78, () => row(i))), set: SET.map(([k], i) => button(724 + i * 78, () => flip(k))), find: button(500, check), foot: text(572, 25, 0xa9bad4) }
      const head = text(660, 26, 0xa9bad4); head.setProperty(prop.TEXT, 'Settings'); text(962, 24, 0)
      paint()
    })
  },
  onDestroy() { guard(() => { over(); if (stopGps) stopGps(); stopGps = null; finish() }) },
})

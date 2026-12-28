// The tide. Water in: you drank lately. Boat on the sand: time for a sip.
import { createWidget, widget, prop, align, text_style } from '@zos/ui'
import { onKey, offKey, KEY_SELECT, KEY_EVENT_CLICK, onGesture, offGesture, GESTURE_UP } from '@zos/interaction'
import { push, home } from '@zos/router'
import { px, log } from '@zos/utils'
import { look } from '../lib/watch.js'
import { load, save } from '../lib/store.js'
import { act, dayOf, blank, switches } from '../lib/state.js'
import { view, targetText, clock, tumblers } from '../lib/rules.js'
import { keepAlarm } from '../lib/alarm.js'
import { GLYPH } from '../lib/glyphs.js'

const logger = log.getLogger('tide')
const FRAME = 60, SECOND_LOOK = 5000, UNDO_FOR = 5000, CLOSE_AFTER = 3600, RUSH = 1100
const SHORE_LOW = 288, SHORE_HIGH = 480, FLOAT_FROM = 356
const pic = (n) => 'img/' + n + '.png'
let ui, rec, seen, shown, timer, undo, closeAt, sky, shore, from, goalShore, movedAt, bornAt

const phaseOf = (m) => (m < 312 || m >= 1116 ? 'night' : m >= 1008 ? 'dusk' : m < 450 ? 'dawn' : 'day')
const words = (v, day) => {
  if (v.mode === 'due') return ['Drink', 'time for a sip', targetText(v.target)]
  if (v.mode === 'fast') return [clock(day.sunset), 'quiet until sunset', 'Then ' + tumblers(v.goal - 0.5) + ' tumblers by ' + clock(1320).replace(':00', '')]
  if (v.mode === 'pause') return ['Paused', 'until ' + clock(day.pauses[day.pauses.length - 1][1]), targetText(v.target)]
  if (v.mode === 'done') return ['Done', 'for today', 'Next one after you wake']
  return [String(v.left), 'min to next drink', targetText(v.target)]
}
// '6:12 PM' becomes 6 : 1 2 PM, 'Drink' stays one picture
const letters = (s) => (/^\d+$/.test(s) ? s.split('').map((c) => 'big_' + c) : /\d/.test(s) ? s.replace(' ', '').match(/\d|:|[AP]M/g).map((c) => 'mid_' + (c === ':' ? 'colon' : c)) : ['mid_' + s])

function img(name, x, y) { return createWidget(widget.IMG, { x: px(x), y: px(y), src: pic(name) }) }
function button(name, down, x, y, w, h, click) {
  return createWidget(widget.BUTTON, { x: px(x), y: px(y), w: px(w), h: px(h), text: '', normal_src: pic(name), press_src: pic(down), click_func: () => guard(click) })
}
function guard(f) { try { return f() } catch (e) { logger.log('TIDE ERROR ' + e + ' ' + (e && e.stack)) } }
const show = (w, on) => w.setProperty(prop.VISIBLE, on)

function headline(text, tone) {
  const ids = letters(text), wide = ids.reduce((n, id) => n + GLYPH[id].a + (id.length > 5 && ids.length > 1 ? 10 : 0), 0)
  let x = 233 - wide / 2
  ui.big.forEach((w, i) => {
    if (i >= ids.length) return show(w, false)
    const g = GLYPH[ids[i]], unit = ids.length > 1 && ids[i].length > 5 && ids[i] !== 'mid_colon'
    if (unit) x += 10
    w.setProperty(prop.MORE, { x: px(Math.round(x) - 7), y: px(ids[i][0] === 'b' ? 54 : 74), src: pic(ids[i] + '_' + tone) })
    show(w, true); x += g.a
  })
}
function refresh() {
  seen = look()
  const day = dayOf(rec, seen), v = view(day), phase = phaseOf(seen.minute), [a, b, c] = words(v, day), sw = switches(rec, seen)
  const key = [a, b, c, phase, v.mode, sw.tapped || sw.recorded, clock(seen.minute)].join('|')
  if (key === shown) return
  shown = key
  const tone = phase === 'night' ? 'n' : phase === 'dusk' ? 'k' : 'd', color = phase === 'night' ? 0xfff6e2 : 0x15233a
  if (sky !== phase) {
    sky = phase
    ui.sky.setProperty(prop.SRC, pic('sky_' + phase)); ui.sea.setProperty(prop.SRC, pic(phase === 'night' ? 'sea_night' : 'sea_day'))
    ui.sand.setProperty(prop.SRC, pic('sand_' + (phase === 'dawn' ? 'day' : phase)))
  }
  headline(a, tone)
  ui.time.setProperty(prop.MORE, { text: clock(seen.minute), color }); ui.small.setProperty(prop.MORE, { text: b, color }); ui.line.setProperty(prop.MORE, { text: c, color })
  const to = Math.round(SHORE_LOW + (SHORE_HIGH - SHORE_LOW) * v.level)
  if (to !== goalShore) { from = shore === undefined ? to : shore; goalShore = to; movedAt = Date.now() }
  const can = v.mode !== 'fast'
  show(ui.drank, can && !undo); show(ui.undo, !!undo); show(ui.train, !(sw.tapped || sw.recorded)); show(ui.trainOn, sw.tapped || sw.recorded)
  logger.log('TIDE screen ' + key)
}
function frame() {
  const now = Date.now(), k = Math.min(1, (now - movedAt) / RUSH), e = 1 - Math.pow(1 - k, 3)
  shore = from + (goalShore - from) * e
  const afloat = shore > FLOAT_FROM, s = (now - bornAt) / 1000
  ui.sea.setProperty(prop.MORE, { x: 0, y: px(Math.round(shore - 226 + 2 * Math.sin(s * 1.6))) })
  if (afloat !== ui.afloat) { ui.afloat = afloat; show(ui.boat, afloat); show(ui.dry, !afloat); show(ui.rock, !afloat) }
  const crab = shore < 312
  if (crab !== ui.crabOut) { ui.crabOut = crab; show(ui.crab, crab) }
  if (afloat) ui.boat.setProperty(prop.MORE, { x: px(130), y: px(220 + Math.round(4 * Math.sin(s * 2))) })
  else if (crab) ui.crab.setProperty(prop.MORE, { x: px(356 + Math.round(6 * Math.sin(s * 1.3))), y: px(318) })
  if (undo && now > undo.until) { undo = null; shown = ''; refresh() }
  if (closeAt && now > closeAt) { closeAt = 0; logger.log('TIDE closes itself'); home() }
}
function doIt(what, opt) {
  const before = rec
  rec = act(rec, seen, what)
  const ok = save(rec)
  logger.log('TIDE did ' + what + (ok ? '' : ' BUT NOT SAVED'))
  undo = what === 'drank' ? { rec: before, until: Date.now() + UNDO_FOR } : null
  if (!(opt && opt.fromAlert)) closeAt = 0
  shown = ''
}

Page({
  onInit(param) {
    guard(() => {
      ui = null; shown = ''; undo = null; closeAt = 0; sky = ''; shore = undefined; goalShore = -1; movedAt = bornAt = Date.now()
      rec = load() || blank(); seen = look()
      // An alert button opens the app with what was tapped. Coming back from the second page must not do it again.
      const g = getApp()._options.globalData, what = typeof param === 'string' ? param : ''
      if (/^(drank|pause\+|fast\+|trained\+)$/.test(what) && !g.used) { g.used = true; doIt(what, { fromAlert: true }); closeAt = Date.now() + CLOSE_AFTER }
      logger.log('TIDE alarm ' + keepAlarm())
    })
  },
  build() {
    guard(() => {
      ui = { afloat: null, crabOut: null, big: [] }
      const words = (y, size) => createWidget(widget.TEXT, { x: px(40), y: px(y), w: px(386), h: px(40), text: '', text_size: px(size), color: 0x15233a, align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.NONE })
      ui.sand = img('sand_day', 0, 252); ui.sea = img('sea_day', 0, 100); ui.sky = img('sky_day', 0, 0)
      ui.rock = img('rock', 58, 330); ui.boat = img('boat', 130, 220); ui.dry = img('boat_dry', 130, 224); ui.crab = img('crab', 356, 318)
      ui.time = words(28, 26)
      for (let i = 0; i < 6; i++) ui.big.push(img('mid_colon_d', 0, 0))
      ui.small = words(148, 29); ui.line = words(182, 28)
      ui.drank = button('btn_drank', 'btn_drank_p', 151, 378, 164, 62, () => { doIt('drank'); refresh() })
      ui.undo = button('btn_undo', 'btn_undo', 151, 378, 164, 62, () => { rec = undo ? undo.rec : rec; undo = null; closeAt = 0; save(rec); logger.log('TIDE undone'); shown = ''; refresh() })
      const train = () => { doIt('trained'); refresh() }
      ui.train = button('btn_train', 'btn_train_on', 324, 372, 60, 60, train); ui.trainOn = button('btn_train_on', 'btn_train', 324, 372, 60, 60, train)
      button('btn_more', 'btn_more', 82, 372, 60, 60, more)
      refresh(); frame()
      let last = Date.now()
      timer = setInterval(() => guard(() => { if (Date.now() - last > SECOND_LOOK) { last = Date.now(); refresh() } frame() }), FRAME)
      onKey({ callback: (key, ev) => { if (key === KEY_SELECT && ev === KEY_EVENT_CLICK && view(dayOf(rec, seen)).mode !== 'fast') { guard(() => { doIt('drank'); refresh() }); return true } return false } })
      onGesture({ callback: (g) => { if (g === GESTURE_UP) { more(); return true } return false } })
    })
  },
  onDestroy() { if (timer) clearInterval(timer); timer = null; guard(() => { offKey(); offGesture() }) },
})
function more() { push({ url: 'page/more' }) }

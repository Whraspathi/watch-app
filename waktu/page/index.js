// The sky of the prayer in hand. Alarms open this page for every full buzz, and it also looks for where you are.
import { createWidget, widget, prop, align, text_style } from '@zos/ui'
import { onKey, offKey, onGesture, offGesture, GESTURE_UP } from '@zos/interaction'
import { Vibrator, SystemSounds, VIBRATOR_SCENE_STRONG_REMINDER, VIBRATOR_SCENE_NOTIFICATION, VIBRATOR_SCENE_TIMER } from '@zos/sensor'
import { setPageBrightTime, pauseDropWristScreenOff } from '@zos/display'
import { push, home } from '@zos/router'
import { px, log } from '@zos/utils'
import { now, ended, pressure, hushed } from '../lib/watch.js'
import { load, save } from '../lib/store.js'
import { world, act, moved, abs, AFTER_WORKOUT } from '../lib/day.js'
import { placeOf } from '../lib/cities.js'
import { say, where, CHIPS, NAMES, clock } from '../lib/words.js'
import { arrange, finish } from '../lib/alarms.js'
import { search } from '../lib/gps.js'
import { GLYPH } from '../lib/glyphs.js'

const logger = log.getLogger('waktu')
const LATER = 30, UNDO_FOR = 5000, STAY = { adhan: 20, again: 15, ending: 25, wake: 60, soft: 12, soon: 15, night: 20 }
// how often the strong buzz repeats, in seconds from the start
const BEATS = { adhan: [0, 3, 6], again: [0, 3], ending: [0, 2, 4, 6, 8], soft: [0], soon: [0, 3], night: [0, 3] }
const DARK = 0x10233f, WHITE = 0xffffff, RED = 0xd8341a, GLASS = 0x33445f, GREEN = 0x0c6b4f
const pic = (n) => 'img/' + n + '.png', guard = (f) => { try { return f() } catch (e) { logger.log('WAKTU ERROR ' + e + ' ' + (e && e.stack)) } }
const show = (w, on) => w.setProperty(prop.VISIBLE, on)
let ui, rec, t, w, ring, beats, pick, pickFor, undo, note, closeAt, stopGps, searching, timer, shown, skyNow, due, looking, rev, readOf, readAt, buzzer, sounds, tested

// The list page can change the record while this one waits under it, and says so by a higher rev
const shared = () => getApp()._options.globalData
function read() { const r = shared().rev || 0; if (r !== rev) { rev = r; rec = load() } t = now(); const m = [t.n, Math.floor(t.min), t.zone].join(); if (rec === readOf && m === readAt) return; readOf = rec; readAt = m; w = world(rec, t, ended(t)) } // a tap during a sum is lost, so sum once a minute
function plan() { due = 0; arrange(rec, w, t, (a) => logger.log('WAKTU alarms ' + a.n + ' refused ' + a.refused + ' check ' + a.check + ' touched ' + a.touched)) }
function keep() { if (!save(rec)) logger.log('WAKTU NOT SAVED'); read(); due = Date.now() + 2500 } // the alarms wait until your thumb is likely done

function quiet() { beats = null; try { buzzer && buzzer.stop() } catch (e) {} try { sounds && sounds.stop() } catch (e) {} }
function buzz(mode) { if (!buzzer) buzzer = new Vibrator(); buzzer.start({ mode }) }
function startRing(kind, label) {
  ring = { kind, at: Date.now() }; closeAt = Date.now() + STAY[kind] * 1000; shown = ''
  if (kind === 'wake') { buzz(VIBRATOR_SCENE_TIMER); beats = [] } else beats = BEATS[kind].slice()
  if (kind === 'wake' && rec.set.sound) try { sounds = new SystemSounds(); if (sounds.getEnabled()) sounds.start(sounds.getSourceType().ALARM, 8) } catch (e) { logger.log('WAKTU no sound here ' + e) }
  logger.log('WAKTU ring ' + label + ' ' + kind + (hushed() ? ' in quiet mode' : ''))
}
function maybeRing() {
  if (rec.test && Math.abs(abs(t.n, t.min) - rec.test) < 1.5) { tested = true; rec = Object.assign({}, rec, { test: 0, sleep: hushed() || rec.sleep }); save(rec); return startRing('wake', 'test') }
  const b = w.v.buzz
  if (!b || b.p.w.soft && !(b.p.w.key === 'tahajud' && rec.set.tahajud) || abs(w.n, b.t) <= rec.rang) return
  rec = Object.assign({}, rec, { rang: abs(w.n, b.t), sleep: hushed() || rec.sleep }); save(rec)
  pick = undo = note = null; startRing(b.p.w.soft ? 'wake' : b.kind, b.p.w.key)
}

// Where you are: a longer look after a trip or a day without a fix, a short one at each buzz and when the last is over an hour old
function lookAround() {
  const age = abs(t.n, t.min) - rec.fixed, long = rec.trip || !rec.place || age > 1440, secs = long ? 90 : ring || age > 60 ? 30 : 0
  if (!secs) return
  searching = true; bright(secs + 10)
  if (!closeAt && rec.trip) closeAt = Date.now() + (secs + 2) * 1000
  logger.log('WAKTU gps ' + secs)
  stopGps = search(secs, (fix) => guard(() => { searching = false; stopGps = null; shown = ''; if (fix) found(fix); else logger.log('WAKTU gps none') }))
}
function found(fix) {
  read()
  const had = rec.place, was = ring && w.v.p, m = moved(rec, placeOf(fix.lat, fix.lon), t)
  rec = Object.assign({}, m.rec, { hPa: pressure() || rec.hPa || 0 })
  if (m.other) keep(); else { save(rec); read() }
  logger.log('WAKTU place ' + rec.place.name + (m.other ? ' new' : ' same'))
  if (!m.other || !had) return
  const q = was && w.all.find((p) => p.w.key === was.w.key)
  if (q && w.t < q.w.from) { quiet(); ring = null; note = { big: 'Not_yet', line: NAMES[q.w.key] + ' is at ' + clock(q.w.from) + ' here' } } // rang on the old city's time
  else if (!ring) { const next = w.v.p; buzz(VIBRATOR_SCENE_NOTIFICATION); note = { text: rec.place.name, line: next ? NAMES[next.w.key] + (w.t < next.w.from ? ' is at ' + clock(next.w.from) : ' until ' + clock(next.w.to)) : 'Subuh is at ' + clock(w.next.subuh) } }
  if (note) closeAt = Date.now() + 9000
}
function bright(s) { guard(() => { setPageBrightTime({ brightTime: s * 1000 }); pauseDropWristScreenOff({ duration: s * 1000 }) }) }

function tap(what, key) {
  read(); const k = key || (w.v.p && w.v.p.w.key), before = rec
  quiet(); shown = ''; note = null
  const wasRing = ring; ring = null
  if (tested) { tested = false; closeAt = Date.now() + 300; return }
  logger.log('WAKTU did ' + what + ' ' + k)
  if (what === 'close') { closeAt = Date.now() + 200; return }
  if (!k) return
  if (what === 'prayed') { rec = act(rec, w, k, 'prayed'); undo = { rec: before, until: Date.now() + UNDO_FOR }; pick = null }
  else if (what === 'up') rec = act(rec, w, k, 'up')
  else if (what === 'ten') rec = act(rec, w, k, 'later', 10)
  else { const min = what === 'later' ? LATER : Number(what); rec = act(rec, w, k, 'later', min); pick = min; pickFor = k }
  keep(); closeAt = wasRing || key || pick ? Date.now() + (pick ? 9000 : 5200) : 0
}
function takeBack() { rec = undo ? undo.rec : rec; undo = null; closeAt = 0; shown = ''; keep(); logger.log('WAKTU undone') }

function picture(ids) {
  let x = 233 - ids.reduce((n, id) => n + GLYPH[id].a, 0) / 2
  ui.big.forEach((g, i) => { if (i >= ids.length) return show(g, false); g.setProperty(prop.MORE, { x: px(Math.round(x) - 7), y: px(96), src: pic('t_' + ids[i]) }); show(g, true); x += GLYPH[ids[i]].a })
}
function leave() { if (due) plan(); finish(); logger.log('WAKTU closes itself'); home() }
function refresh() {
  read(); maybeRing()
  const s = say(w, rec, pick ? { pick: CHIPS, min: pick } : null), hint = where(rec, searching), idle = !tested && !s.chips && !(s.btn || []).length && !note
  const sub = idle && (!s.key || s.key === 'subuh') && !rec.sleep && !rec.trip ? 'Keep your usual alarm' : idle ? hint : ''
  if (tested) { s.big = 'Test'; s.line = 'ringing works'; s.dots = null; s.btn = [{ label: 'Got it', act: 'close' }] }
  const line = note ? note.line : s.line, key = [s.sky, s.big, s.digits, line, s.red, clock(w.t), (s.dots || []).join(), (s.btn || []).map((b) => b.label).join('/'), s.chips ? pick : '', undo ? 'undo' : '', note ? note.big || note.text : '', sub].join('|')
  if (key === shown) return
  shown = key
  if (skyNow !== s.sky) { skyNow = s.sky; ui.sky.setProperty(prop.SRC, pic('sky_' + s.sky)); ui.land.setProperty(prop.SRC, pic('land_' + s.sky)); ui.sun.setProperty(prop.SRC, pic(s.sky === 'isya' || s.sky === 'subuh' ? 'moon' : s.sky === 'maghrib' ? 'sun_low' : 'sun')) }
  const p = 1 - s.share, a = Math.PI * (1 - p)
  ui.sun.setProperty(prop.MORE, { x: px(Math.round(233 + 208 * Math.cos(a)) - 42), y: px(Math.round(262 - 208 * Math.sin(a)) - 42) })
  ui.rest.setProperty(prop.MORE, { x: px(25), y: px(54), w: px(416), h: px(416), start_angle: Math.round(-180 + 180 * p), end_angle: 0, line_width: px(s.red ? 8 : 6), color: s.red ? 0xff5a3c : WHITE }); show(ui.rest, s.share > 0.01)
  ui.clock.setProperty(prop.TEXT, clock(w.t))
  const own = note && note.text
  show(ui.name, !!own); if (own) ui.name.setProperty(prop.TEXT, note.text)
  picture(own ? [] : note ? [note.big] : s.digits ? s.digits.split('').map((c) => (c === ':' ? 'colon' : c)) : [s.big])
  ui.line.setProperty(prop.TEXT, line)
  ui.dots.forEach((d, i) => { const k = !note && s.dots && s.dots[i]; if (k) d.setProperty(prop.SRC, pic('dot_' + k)); show(d, !!k) })
  const B = note ? [{ label: 'OK', act: 'close' }] : s.chips ? [] : s.btn || [], one = B.length === 1 && !undo
  ui.acts = B.map((b) => b.act)
  for (const [g, on] of [[ui.main, B[0] && !s.red], [ui.mainRed, B[0] && s.red]]) { if (on) g.setProperty(prop.MORE, { x: px(117), y: px(one ? 318 : 292), w: px(232), h: px(66), text: B[0].label }); show(g, !!on) }
  if (B[1]) ui.second.setProperty(prop.MORE, { x: px(133), y: px(368), w: px(200), h: px(54), text: B[1].label }); show(ui.second, !!B[1] && !undo)
  show(ui.undo, !!undo)
  ui.chips.forEach((c, i) => { show(c.on, !!s.chips && CHIPS[i][0] === pick); show(c.off, !!s.chips && CHIPS[i][0] !== pick) })
  show(ui.today, idle && !undo); ui.sub.setProperty(prop.TEXT, sub)
  logger.log('WAKTU screen ' + key)
}
function tick() {
  const at = Date.now()
  if (beats && ring && beats.length && at - ring.at >= beats[0] * 1000) { beats.shift(); buzz(ring.kind === 'soft' || ring.kind === 'soon' ? VIBRATOR_SCENE_NOTIFICATION : VIBRATOR_SCENE_STRONG_REMINDER) }
  if (undo && at > undo.until) { undo = null; shown = '' }
  if (ring && closeAt && at > closeAt) { quiet(); ring = null; if (searching && !rec.trip) closeAt = 0; else if (!searching) { return leave() } }
  if (!ring && closeAt && at > closeAt && !(searching && rec.trip)) { closeAt = 0; if (stopGps) stopGps(); return leave() }
  refresh(); if (due && at > due) plan()
}

Page({
  onInit(param) {
    looking = param === 'look'
    guard(() => {
      ui = null; ring = beats = pick = undo = note = stopGps = buzzer = sounds = null; closeAt = 0; due = 0; searching = tested = false; shown = skyNow = ''
      rev = shared().rev || 0; readOf = null; rec = load(); read()
      const at = abs(t.n, t.min)
      if (!rec.since || at - rec.planned > 600) { rec = Object.assign({}, rec, { since: rec.since || at, planned: at }); save(rec); read() }
      const said = typeof param === 'string' && param.match(/^(prayed|later|up|ten|close):(\w+)$/), g = shared()
      if (said && !g.used) { g.used = true; tap(said[1], said[2]) } else { maybeRing(); due = Date.now() + (ring ? 5000 : 1500) }
    })
  },
  build() {
    guard(() => {
      const img = (n, x, y) => createWidget(widget.IMG, { x: px(x), y: px(y), src: pic(n) })
      const text = (x, y, wide, h, size, color) => createWidget(widget.TEXT, { x: px(x), y: px(y), w: px(wide), h: px(h), text: '', text_size: px(size), color, align_h: align.CENTER_H, align_v: align.CENTER_V, text_style: text_style.NONE })
      const button = (x, y, wide, h, label, size, color, fill, down, click) => createWidget(widget.BUTTON, { x: px(x), y: px(y), w: px(wide), h: px(h), radius: px(h / 2), text: label, text_size: px(size), color, normal_color: fill, press_color: down, click_func: () => guard(() => { click(); refresh() }) })
      ui = { acts: [] }
      ui.sky = img('sky_isya', 0, 0)
      ui.rest = createWidget(widget.ARC, { x: px(25), y: px(54), w: px(416), h: px(416), start_angle: -180, end_angle: 0, line_width: px(6), color: WHITE })
      ui.sun = img('moon', 191, 12); ui.land = img('land_isya', 0, 230)
      ui.clock = text(133, 72, 200, 34, 26, WHITE)
      ui.big = [0, 1, 2, 3, 4].map(() => img('t_colon', 0, 96)); ui.name = text(63, 108, 340, 76, 56, WHITE)
      ui.line = text(43, 184, 380, 38, 28, WHITE)
      ui.dots = [0, 1, 2, 3, 4].map((i) => img('dot_ahead', 148 + i * 36, 228))
      ui.sub = text(63, 306, 340, 36, 26, WHITE) // before the buttons: text made later lies on top and takes their taps
      const first = () => tap(ui.acts[0]), more = () => { if (stopGps) stopGps(); stopGps = null; searching = false; closeAt = 0; if (due) plan(); finish(); push({ url: 'page/list' }) }
      ui.main = button(117, 292, 232, 66, '', 31, DARK, WHITE, 0xc9d4e2, first); ui.mainRed = button(117, 292, 232, 66, '', 31, WHITE, RED, 0x9c2410, first)
      ui.second = button(133, 368, 200, 54, '', 27, WHITE, GLASS, 0x1e2b40, () => tap(ui.acts[1]))
      ui.undo = button(147, 368, 172, 54, 'Undo', 27, WHITE, GLASS, 0x1e2b40, takeBack)
      ui.chips = CHIPS.map(([min, label], i) => { const at = [95 + (i % 2) * 142, 290 + Math.floor(i / 2) * 64, 134, 56], go = () => tap(String(min), pickFor); return { on: button(...at, label, 27, WHITE, GREEN, 0x08402f, go), off: button(...at, label, 27, WHITE, GLASS, 0x1e2b40, go) } })
      ui.today = button(158, 356, 150, 56, 'Today', 27, WHITE, GLASS, 0x1e2b40, more)
      guard(lookAround); if (looking && !closeAt) closeAt = Date.now() + 5000; if (ring) bright(Math.max(STAY[ring.kind], searching ? 30 : 0) + 5)
      refresh(); timer = setInterval(() => guard(tick), 400)
      onKey({ callback: () => { if (ring) { guard(quiet); return true } return false } }) // any button stops the buzzing, and the question stays
      onGesture({ callback: (g) => { if (g === GESTURE_UP) { more(); return true } return false } })
    })
  },
  onDestroy() { if (timer) clearInterval(timer); timer = null; guard(() => { if (due) plan(); finish(); quiet(); if (stopGps) stopGps(); offKey(); offGesture() }) },
})

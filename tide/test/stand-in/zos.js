// A stand-in for the watch, in a browser: enough of Zepp's modules to run the real app files and look at them.
// It is NOT Zepp's firmware. It proves the wiring, the drawing and the saving, not that the watch accepts any of it.
const W = globalThis.WATCH // set up in index.html, with a clock the test can move
const known = (o, list, what) => { for (const k of Object.keys(o)) if (!list.includes(k)) throw new Error(what + ' does not know ' + k) }
export const widget = { IMG: 'IMG', TEXT: 'TEXT', BUTTON: 'BUTTON' }
export const prop = { MORE: 'MORE', VISIBLE: 'VISIBLE', SRC: 'SRC', TEXT: 'TEXT' }
export const align = { LEFT: 'left', CENTER_H: 'center', CENTER_V: 'center_v' }, text_style = { NONE: 'n', ELLIPSIS: 'e' }
const hex = (c) => '#' + c.toString(16).padStart(6, '0')
export function createWidget(type, o) {
  if (!widget[type]) throw new Error('no widget ' + type)
  const el = document.createElement('div'), st = {}; el.style.position = 'absolute'; document.getElementById('screen').append(el)
  const FIELDS = { IMG: ['x', 'y', 'w', 'h', 'src'], TEXT: ['x', 'y', 'w', 'h', 'text', 'text_size', 'color', 'align_h', 'align_v', 'text_style'], BUTTON: ['x', 'y', 'w', 'h', 'text', 'text_size', 'color', 'radius', 'normal_color', 'press_color', 'normal_src', 'press_src', 'click_func'] }[type]
  const paint = (n) => {
    known(n, FIELDS, type); for (const k of ['x', 'y', 'w', 'h']) if (k in n && !Number.isFinite(n[k])) throw new Error(type + ' ' + k + ' is ' + n[k])
    Object.assign(st, n); el.style.left = st.x + 'px'; el.style.top = st.y + 'px'
    const src = st.src || st.normal_src
    if (src && el.dataset.src !== src) { el.dataset.src = src; el.innerHTML = `<img src="/assets/default.r/${src}" style="display:block">`; el.firstChild.onerror = () => W.log.push('TIDE ERROR missing picture ' + src) }
    if (type !== 'IMG') { el.style.width = st.w + 'px'; el.style.height = st.h + 'px' }
    if (type === 'TEXT' || (type === 'BUTTON' && !src)) { el.textContent = st.text; el.style.cssText += `;font:500 ${st.text_size}px "Noto Sans",sans-serif;line-height:${st.h}px;color:${hex(st.color)};text-align:${st.align_h === 'left' ? 'left' : 'center'};white-space:nowrap;border-radius:${st.radius || 0}px;${st.normal_color !== undefined ? 'background:' + hex(st.normal_color) : ''}`; if (el.scrollWidth > st.w + 1) W.log.push('TIDE ERROR text too wide: ' + st.text) }
  }
  paint(o); if (type === 'BUTTON') el.onclick = () => st.click_func()
  return { setProperty(p, v) { if (!prop[p]) throw new Error('no prop ' + p); if (p === 'VISIBLE') el.style.display = v ? 'block' : 'none'; else if (p === 'MORE') paint(v); else paint({ [p.toLowerCase()]: v }) } }
}
export const getAppWidgetSize = () => ({ w: 386, h: 220, margin: 40, radius: 36 }), setAppWidgetSize = () => {}
export const px = (n) => { if (!Number.isFinite(n)) throw new Error('px of ' + n); return Math.ceil(n) }
export const log = { getLogger: () => ({ log: (s) => W.log.push(s) }) }
// fs
export const O_RDWR = 2, O_CREAT = 64, O_TRUNC = 512
export const statSync = ({ path }) => (W.files[path] ? { size: W.files[path].byteLength } : undefined)
export const readFileSync = ({ path }) => new TextDecoder().decode(W.files[path])
export const openSync = ({ path, flag }) => { if (W.background) throw new Error('the background check may not write'); if (flag & O_TRUNC) W.files[path] = new ArrayBuffer(0); return path }
export const writeSync = ({ fd, buffer }) => { if (!(buffer instanceof ArrayBuffer)) throw new Error('needs an ArrayBuffer'); W.files[fd] = buffer; return buffer.byteLength }
export const closeSync = () => 0
globalThis.Buffer = { from: (s) => { const pool = new Uint8Array(8192), b = new TextEncoder().encode(s); pool.set(b, 64); return pool.subarray(64, 64 + b.length) } }
// sensors, all in the page's own time zone
const D = () => new Date(Date.now())
export class Time { getHours() { return D().getHours() } getMinutes() { return D().getMinutes() } getSeconds() { return D().getSeconds() } getFullYear() { return D().getFullYear() } getMonth() { return D().getMonth() + 1 } getDate() { return D().getDate() } }
export class Sleep { getInfo() { return { endTime: W.woke } } getSleepingStatus() { return W.sleep } }
export class Workout { getHistory() { return W.workouts } }
export class Wear { getStatus() { return W.wear } }
// the rest
export const REPEAT_MINUTE = 1
export const set = (o) => { const id = W.nextId++; W.alarms[id] = o; return id }, cancel = (id) => { delete W.alarms[id] }, getAllAlarms = () => Object.keys(W.alarms).map(Number)
export const notify = (o) => { known(o, ['title', 'content', 'actions', 'vibrate'], 'notify'); if (o.actions.length > 3) throw new Error('too many buttons'); W.notes.push(o); return W.notes.length }
export const exit = () => {}, push = (o) => W.nav.push(['push', o.url, o.params]), home = () => W.nav.push(['home'])
export const KEY_SELECT = 13, KEY_EVENT_CLICK = 1, GESTURE_UP = 1
export const onKey = (o) => { W.keys = o.callback }, offKey = () => { W.keys = null }, onGesture = (o) => { W.gestures = o.callback }, offGesture = () => { W.gestures = null }

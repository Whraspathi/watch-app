// node test/stand-in/run.mjs: drives the real app files through days and trips in the stand-in, with pictures in /tmp/waktu.
import http from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const need = createRequire(process.env.TOOLS || process.cwd() + '/x.js'), chromium = (await import(need.resolve('@sparticuz/chromium'))).default, pp = (await import(need.resolve('puppeteer-core'))).default
const root = new URL('../..', import.meta.url).pathname, types = { js: 'text/javascript', html: 'text/html', png: 'image/png' }
const srv = http.createServer((q, r) => { try { const f = q.url.split('?')[0], d = readFileSync(root + f); r.setHeader('content-type', types[f.split('.').pop()] || 'text/plain'); r.end(d) } catch (e) { r.statusCode = 404; r.end() } }).listen(8123)
mkdirSync('/tmp/waktu', { recursive: true })
const b = await pp.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' }), g = await b.newPage()
await g.setViewport({ width: 466, height: 466 }); await g.emulateTimezone('Asia/Jakarta')
let bad = [], n = 0, v = 0; g.on('pageerror', (e) => bad.push(e.message))
await g.goto('http://127.0.0.1:8123/test/stand-in/index.html', { waitUntil: 'networkidle0' })
const W = (f, ...a) => g.evaluate(f, ...a), wait = (ms) => new Promise((r) => setTimeout(r, ms)), snap = (s) => g.screenshot({ path: '/tmp/waktu/' + s + '.png' }), tap = async (x, y) => { await g.mouse.click(x, y); await wait(150) }
const at = (day, s) => W((s) => { WATCH.offset += new Date(s).getTime() - Date.now() }, `2027-01-${day}T${s}+07:00`)
const load = (f, kind) => W(async (f, kind, v) => { await import(f + '?' + v); return !!HOLD[kind] }, f, kind, ++v)
const close = () => W(() => { if (HOLD.open) HOLD.Page.onDestroy && HOLD.Page.onDestroy(); HOLD.open = false; document.getElementById('screen').innerHTML = '' })
const open = async (page, param) => { await close(); await load('/' + page + '.js', 'Page'); await W((p) => { APP._options.globalData = {}; WATCH.nav = []; WATCH.buzzes = []; HOLD.Page.onInit(p); HOLD.Page.build(); HOLD.open = true }, param); await wait(700) }
const check = async (day, s) => { await at(day, s); return W(async (v) => { WATCH.background = false; const n = WATCH.notes.length; await import('/app-service/check.js?' + v); HOLD.AppService.onInit(); return WATCH.notes[n] || null }, ++v) }
const ring = async (day, s) => { await close(); await at(day, s); const due = await W(() => Object.values(WATCH.alarms).some((a) => a.url === 'page/index' && Math.abs(a.time - Date.now() / 1000) < 1.5)); await open('page/index', 'buzz'); if (!due) ok('an alarm brings up ' + day + ' ' + s, false) }
const screen = () => W(() => (WATCH.log.filter((l) => /^WAKTU (screen|list)/.test(l)).pop() || '')), has = (re) => W((re) => WATCH.log.some((l) => new RegExp(re).test(l)), re), nav = () => W(() => WATCH.nav.map((x) => x[0]).join())
const ok = (what, c, seen = '') => { n++; console.log(c ? 'ok  ' : 'FAIL', what, seen); if (!c) bad.push(what) }
const alarms = async () => { await wait(4200); return W(() => Object.values(WATCH.alarms).filter((a) => a.url === 'page/index' && a.time > Date.now() / 1000).sort((a, b) => a.time - b.time).map((a) => new Date(a.time * 1000).toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' }).slice(0, 17))) }

await at('02', '10:00:00'); await open('page/index'); await snap('01-first'); ok('first opening, no place yet', /ahead,ahead,ahead,ahead,ahead/.test(await screen()) && /Dzuhur/.test(await screen()) && /Finding where you are/.test(await screen()), await screen())
await W(() => { WATCH.fix = [-7.262, 112.748]; WATCH.geo() }); await wait(600); await snap('02-waiting'); ok('a fix gives Surabaya and its times', /11:36 AM, in .*Surabaya/.test(await screen()), await screen())
let a = await alarms(); ok('alarms for three days, all survive a restart', a.length >= 14 && a.length < 40 && await W(() => Object.values(WATCH.alarms).every((a) => a.store)), a.length + ': ' + a.slice(0, 5).join('; '))
await ring('02', '11:36:01'); await snap('03-dzuhur'); ok('the adhan alarm rings', await has('ring dzuhur adhan') && (await W(() => WATCH.buzzes.length)) >= 1, await screen())
await tap(233, 395); await wait(300); await snap('04-later'); ok('Later offers four choices', /12:06/.test(await screen()), await screen())
await tap(304, 382); await wait(300); ok('after the workout', /after your workout/.test(await screen()), await screen())
ok('quiet at the next checks', !(await check('02', '11:45:02')) && !(await check('02', '12:10:02')))
await W(() => { WATCH.workouts = [{ startTime: Date.now() - 50 * 60000, duration: 50 * 60 }] }); await check('02', '12:15:02'); const g1 = await check('02', '12:20:02'); ok('asks once the workout is saved', g1?.title === 'Dzuhur' && g1.actions[0].param === 'prayed:dzuhur', JSON.stringify(g1))
await at('02', '12:21:00'); await open('page/index', 'prayed:dzuhur'); await snap('05-prayed'); ok('Prayed from the small alert', /Ashar.*done,done|Ashar/.test(await screen()) && /undo/.test(await screen()), await screen()); await wait(5400); ok('then it closes itself', /home/.test(await nav()), await nav())
ok('no more Dzuhur alarms', (await alarms())[0].includes('15:02'), (await alarms())[0])
await ring('02', '15:02:01'); await snap('06-ashar'); await wait(3400); ok('strong buzz, repeated', (await W(() => WATCH.buzzes.filter((x) => x === 'strong').length)) >= 2)
await W(() => WATCH.keys(1, 1)); ok('a side button stops the buzz and leaves the question', (await W(() => WATCH.buzzes.pop())) === 'stop' && /Prayed/.test(await screen()))
ok('a screen that came is not announced twice', !(await check('02', '15:05:02')))
const r1 = await check('02', '15:15:02'); ok('one that never came is', r1?.title === 'Ashar', JSON.stringify(r1?.content))
await ring('02', '17:22:01'); await snap('07-last'); ok('last call in red', /true/.test(await screen()) && /10 more min/.test(await screen()), await screen())
await tap(233, 325); await wait(300); ok('Prayed', /undo/.test(await screen())); await tap(233, 395); await wait(300); ok('Undo gives it back', /ends in 30 min/.test(await screen()), await screen()); await tap(233, 325)
await ring('02', '17:52:01'); await snap('08-maghrib'); await tap(233, 325); await ring('02', '19:08:01'); await snap('09-isya'); await tap(233, 325); await wait(5300); await open('page/index'); await snap('10-night'); ok('at night it reminds you of your usual alarm', /Keep your usual alarm/.test(await screen()), await screen())
const th = await check('03', '03:09:30'); ok('Tahajud: one small alert', th?.title === 'Tahajud', JSON.stringify(th))
await ring('03', '03:54:01'); await snap('11-subuh'); ok('Subuh rings like an alarm', (await W(() => WATCH.buzzes[0])) === 'alarm' && !/Prayed/.test(await screen()), await screen())
await tap(233, 325); await wait(300); ok('I\u2019m up stops it, and it asks again in ten', (await alarms())[0].includes('04:04'), (await alarms())[0]); await snap('12-up')
await ring('03', '04:04:01'); ok('now Prayed is offered', /Prayed/.test(await screen()), await screen()); await tap(233, 325)
await open('page/list'); await snap('13-list'); ok('today\u2019s list', /subuh 3:54 AM done/.test(await screen()), await screen()); await tap(233, 250 + 20); ok('join or correct by a tap', /ashar 3:03 PM done/.test(await screen()) || /ashar 3:02 PM done/.test(await screen()), await screen())
await at('04', '19:20:00'); await open('page/index', 'prayed:isya')
await W(() => { WATCH.fix = null; WATCH.hPa = 950 }); await check('04', '20:55:02'); await W(() => { WATCH.hPa = 805 }); for (const m of ['21:00', '21:20', '21:40', '22:00']) await check('04', m + ':02'); await W(() => { WATCH.hPa = 1008 }); await check('04', '22:20:02'); await check('04', '22:30:02')
ok('no search in the air', !(await has('looks for the place'))); await check('04', '22:35:02'); ok('fifteen steady minutes after landing it opens itself', await has('looks for the place, alarm [1-9]'))
await at('04', '22:35:06'); await open('page/index', 'look'); await snap('14-looking'); ok('looking, no buzz', /Finding where you are/.test(await screen()) && !(await W(() => WATCH.buzzes.length)), await screen())
await W(() => { WATCH.fix = [-6.21, 106.82]; WATCH.geo() }); await wait(700); await snap('15-jakarta'); ok('now in Jakarta', /Jakarta/.test(await screen()) && /Subuh is at 4:21 AM/.test(await screen()), await screen())
ok('the Subuh alarm moved', (await alarms())[0].includes('04:21'), (await alarms())[0]); ok('and the trip is over', await W(async () => (await import('/lib/store.js')).load().trip === null))
await W(() => { WATCH.fix = [-7.26, 112.75] }); await at('05', '12:10:00'); await open('page/index', 'prayed:dzuhur'); await wait(600); await W(() => { WATCH.fix = null }); await ring('05', '15:03:01'); ok('on a train west it still rings on Surabaya\u2019s time', await has('ring ashar adhan'), await screen())
await W(() => { WATCH.fix = [-6.2, 106.82]; WATCH.geo() }); await wait(600); await snap('16-not-yet'); ok('until the fix says not yet', /Not_yet/.test(await screen()) && /Ashar is at 3:27 PM here/.test(await screen()), await screen()); ok('and it will ring again then', (await alarms())[0].includes('15:27'), (await alarms())[0])
await check('08', '11:15:02'); ok('three days without the watch: the check has the alarms set again', await has('opens to set them: [1-9]')); await at('08', '11:15:06'); await open('page/index', 'look'); await ring('08', '11:18:01'); await snap('17-jumat'); ok('Friday, 45 minutes before', /Jumat.*time to go/.test(await screen()), await screen())
await W(() => { WATCH.mode = { sleep: true } }); await open('page/list'); await g.evaluate(() => { document.getElementById('screen').style.height = '1010px' }); await g.setViewport({ width: 466, height: 1010 }); await snap('18-settings'); await tap(233, 914); ok('test ring is set', /Rings at/.test(await screen()), await screen()); await g.setViewport({ width: 466, height: 466 }); await W(() => { document.getElementById('screen').style.height = '466px' })
await ring('08', '11:20:01'); await snap('19-test'); ok('the test ring comes, and proves sleep mode', /ringing works/.test(await screen()) && await W(async () => (await import('/lib/store.js')).load().sleep === true), await screen())
await W(() => { const k = Object.keys(WATCH.files).filter((k) => /rec_/.test(k)); WATCH.files[k[0]] = new TextEncoder().encode('{"serial":9999,"bo').buffer }); await at('08', '11:25:00'); await open('page/index'); ok('one damaged file does not break it', /Jumat/.test(await screen()), await screen())
// Check location on the list: new city, same city, nothing found, a second tap, leaving halfway, and back on the sky
const starts = () => W(() => WATCH.gps || 0), tall = async (on) => { await W((h) => { document.getElementById('screen').style.height = h }, on ? '1010px' : '466px'); await g.setViewport({ width: 466, height: on ? 1010 : 466 }) }, text = () => W(() => document.getElementById('screen').innerText)
await W(() => { WATCH.fix = null; WATCH.mode = {} }); await at('09', '09:00:00'); await open('page/list'); await tall(true); let s0 = await starts(); await tap(233, 534); await wait(300); await snap('21-searching')
ok('Check location searches, however fresh the last fix', (await starts()) === s0 + 1 && /Searching, (90|89) s/.test(await text())); await tap(233, 534); ok('a second tap starts no second search', (await starts()) === s0 + 1)
await W(() => { WATCH.fix = [-7.262, 112.748]; WATCH.geo() }); await wait(300); await snap('22-found'); ok('a new city: its name and its times', /Updated: Surabaya/.test(await text()) && /Today in Surabaya/.test(await text()) && /dzuhur 11:4\d AM/.test(await screen()), await screen()); let moved = (await alarms())[0]; ok('and its alarms', /11:4\d/.test(moved), moved)
await tap(233, 534); await wait(300); ok('the same city', /Still right: Surabaya/.test(await text()) && !(await W(() => WATCH.gpsOn)))
await W(() => { WATCH.fix = null }); s0 = await starts(); await tap(233, 534); await close(); ok('leaving stops the search', !(await W(() => WATCH.gpsOn)) && (await starts()) === s0 + 1)
await W(() => { window.setTimeout = ((f) => (g, ms) => f(g, ms > 60000 ? 1500 : ms))(window.setTimeout) }); await open('page/list'); await tall(true); await tap(233, 534); await wait(2000); await snap('23-none'); ok('nothing found keeps the last place', /Not found, kept the last/.test(await text()) && /Check location/.test(await text()) && /Today in Surabaya/.test(await text())); await tall(false)
await open('page/index'); await W(async () => { const s = await import('/lib/store.js'), r = s.load(); r.acts = []; r.place = Object.assign({}, r.place, { name: 'Gresik' }); s.save(r); APP._options.globalData.rev = 7 }); await wait(700); ok('the sky follows what the list changed', /Gresik/.test(await screen()), await screen())
await close(); await W(() => { document.getElementById('screen').style.background = '#222' }); await load('/app-widget/index.js', 'AppWidget'); await W(() => HOLD.AppWidget.build()); await wait(200); await snap('20-card')
const errs = await W(() => WATCH.log.filter((l) => /ERROR|NOT SAVED/.test(l))); ok('no errors logged', !errs.length, errs.slice(0, 3).join(' ; '))
console.log(n, 'checks,', bad.length, 'failed', bad.join(' ; ')); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0)

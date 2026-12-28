// node test/stand-in/run.mjs: drives the real app files through a few days in the stand-in and saves pictures to /tmp/tide.
import http from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const need = createRequire(process.env.TOOLS || process.cwd() + '/x.js'), chromium = (await import(need.resolve('@sparticuz/chromium'))).default, pp = (await import(need.resolve('puppeteer-core'))).default
const root = new URL('../..', import.meta.url).pathname, types = { js: 'text/javascript', html: 'text/html', png: 'image/png' }
const srv = http.createServer((q, r) => { try { const f = q.url.split('?')[0], d = readFileSync(root + f); r.setHeader('content-type', types[f.split('.').pop()] || 'text/plain'); r.end(d) } catch (e) { r.statusCode = 404; r.end() } }).listen(8123)
mkdirSync('/tmp/tide', { recursive: true })
const b = await pp.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' }), g = await b.newPage()
await g.setViewport({ width: 466, height: 466 }); await g.emulateTimezone('Asia/Jakarta')
let bad = []; g.on('pageerror', (e) => bad.push(e.message))
await g.goto('http://127.0.0.1:8123/test/stand-in/index.html', { waitUntil: 'networkidle0' })
let v = 0
const at = (s) => g.evaluate((s) => { WATCH.offset += new Date(s).getTime() - Date.now() }, '2026-12-29T' + s + ':01+07:00')
const load = (f, kind) => g.evaluate(async (f, kind, v) => { await import(f + '?' + v); return !!HOLD[kind] }, f, kind, ++v)
const close = () => g.evaluate(() => { if (HOLD.Page && HOLD.open) HOLD.Page.onDestroy && HOLD.Page.onDestroy(); HOLD.open = false; document.getElementById('screen').innerHTML = '' })
const open = async (page, param) => { await close(); await load('/' + page + '.js', 'Page'); await g.evaluate((p) => { HOLD.Page.onInit(p); HOLD.Page.build(); HOLD.open = true }, param); await g.evaluate(() => new Promise((r) => setTimeout(r, 1500))) }
const fresh = () => g.evaluate(() => { APP._options.globalData = {}; WATCH.nav = [] })
const check = async (s) => { await at(s); return g.evaluate(async (v) => { WATCH.background = true; const n = WATCH.notes.length; await import('/app-service/check.js?' + v); HOLD.AppService.onInit(); WATCH.background = false; return WATCH.notes[n] || null }, ++v) }
const snap = (n) => g.screenshot({ path: '/tmp/tide/' + n + '.png' }), tap = (x, y) => g.mouse.click(x, y), wait = (ms) => new Promise((r) => setTimeout(r, ms))
const texts = () => g.evaluate(() => WATCH.log.filter((l) => l.startsWith('TIDE screen') || l.startsWith('TIDE rows')).pop()), W = (f) => g.evaluate(f)
let n = 0; const ok = (what, c) => { n++; if (!c) { console.log('FAIL', what); bad.push(what) } else console.log('ok  ', what) }

await at('05:32'); await open('page/index'); ok('opens before the first buzz', /\|min to next drink\|Tumbler 1 by noon\|dawn/.test(await texts())); await snap('1-morning')
ok('one repeating alarm, kept after a restart', await W(() => { const a = Object.values(WATCH.alarms); return a.length === 1 && a[0].store && a[0].repeat_period === 5 }))
await open('page/index'); ok('opening again adds no second alarm', await W(() => Object.keys(WATCH.alarms).length === 1)); await close()
ok('quiet at 5:45', !(await check('05:45'))); let a = await check('05:50'); ok('first buzz at 5:50: ' + a?.title + ' / ' + a?.content, a?.title === 'Time to drink' && a.actions[0].param === 'drank')
ok('quiet at 6:00', !(await check('06:00'))); a = await check('06:05'); ok('second buzz at 6:05: ' + a?.title, a?.title === 'Still time to drink'); ok('lets go after that', !(await check('06:10')))
await at('06:12'); await open('page/index'); await snap('2-due'); ok('tide is out', /Drink\|time for a sip/.test(await texts()))
await fresh(); await open('page/index', 'drank'); await snap('3-drank'); ok('Drank from the alert saves', / 75\|/.test(await texts()))
await wait(3000); ok('and the app closes itself', await W(() => WATCH.nav.some((x) => x[0] === 'home')))
await at('06:20'); await open('page/index', 'drank'); ok('coming back does not log it again', / (69|70)\|/.test(await texts()))
await tap(233, 409); await wait(700); await snap('4-undo'); await tap(233, 409); await wait(1300); ok('Undo gives the earlier drink back', / (69|70)\|/.test(await texts())); await close()
ok('quiet until 7:25', !(await check('07:25')) && !!(await check('07:30')))
await at('12:40'); await fresh(); await open('page/index', 'drank'); await at('13:15'); await open('page/index'); await snap('5-halfway')
await tap(354, 402); await wait(400); await snap('6-trained'); a = await check('13:15'); ok('Just trained: ' + a?.title + ' / ' + a?.content, a?.content === 'Make it 3 tumblers today')
await W(() => { WATCH.workouts = [{ startTime: Date.now() - 58 * 60000, duration: 50 * 60 }] }); a = await check('13:20'); await open('page/index'); ok('the recorded session is not added on top', /Tumbler \d by/.test(await texts()) && !/4 by/.test(await texts()))
await close(); await open('page/more'); await snap('7-more'); ok('the second page says the workout is counted', /Workout counted \[on\]/.test(await texts()))
await tap(233, 218); await wait(300); ok('pause from the second page ' + (await texts()), /Paused, tap to end \[on\]/.test(await texts())); await close()
ok('silent while paused', !(await check('13:35')) && !(await check('14:00'))); await at('13:50'); await open('page/index'); await snap('8-paused'); await close()
await g.evaluate(() => { WATCH.workouts = []; WATCH.files = {} })
await at('09:00'); await fresh(); await open('page/index', 'fast+'); await at('17:40'); await open('page/index'); await snap('9-fasting'); ok('fasting screen: ' + (await texts()), /6:1\d PM\|quiet until sunset\|Then 1½ tumblers by 10 PM/.test(await texts())); await close()
ok('silent all afternoon', !(await check('12:00')) && !(await check('18:05'))); a = await check('18:15'); ok('sunset buzz: ' + a?.content + ', third button ' + a?.actions[2].text, a?.actions[2].text === 'Just trained')
await at('18:20'); await fresh(); await open('page/index', 'drank'); await at('18:45'); await open('page/index'); await snap('10-night'); await close()
await W(() => { WATCH.sleep = 1 }); ok('silent when asleep', !(await check('19:00'))); await W(() => { WATCH.sleep = 0; WATCH.wear = 0 }); ok('silent off the wrist', !(await check('19:00'))); await W(() => { WATCH.wear = 1 }); ok('buzzes when neither', !!(await check('19:00')))
await at('22:20'); await open('page/index'); await snap('11-done'); ok('done for today', /Done\|for today/.test(await texts())); await close()
await W(() => { const k = Object.keys(WATCH.files); WATCH.files[k[0]] = new TextEncoder().encode('{"serial":99,"bo').buffer }); await at('22:25'); await open('page/index'); ok('one damaged file does not break it', /Done/.test(await texts())); await close()
await W(() => { document.getElementById('screen').style.background = '#222' }); await at('18:50'); await load('/app-widget/index.js', 'AppWidget'); await W(() => HOLD.AppWidget.build()); await wait(300); await snap('12-card')
const errs = await W(() => WATCH.log.filter((l) => /ERROR|NOT SAVED/.test(l))); ok('no errors logged ' + errs.join(' ; '), !errs.length)
console.log(n, 'checks,', bad.length, 'failed', bad.join(' ; ')); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0)

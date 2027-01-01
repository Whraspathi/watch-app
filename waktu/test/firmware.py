"""Run Waktu on Zepp's own firmware (Active 2 simulator) and prove each promise on screen and in its log.

  bash test/setup.sh                   once: install the simulator
  python3 waktu/test/firmware.py       a few minutes

The watch's clock can only be set at boot, so a story is a chain of boots: each starts from the memory the one before
saved. That also proves that alarms survive a restart. Pictures and a summary go to --out.
The simulator's clock stands for Jakarta time, whatever zone the simulator itself is in.
"""
import argparse, base64, io, json, os, pathlib, queue, re, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).resolve().parent
APP, REPO = HERE.parent, HERE.parent.parent
sys.path.insert(0, str(REPO / 'test'))
from watch import EMU, Watch, sheet

a = argparse.ArgumentParser(); a.add_argument('--out', default='/tmp/waktu-test'); o = a.parse_args()
out = pathlib.Path(o.out); out.mkdir(parents=True, exist_ok=True)
SUN, MON, FRI = '2026-12-27', '2026-12-28', '2027-01-01'
shots, results = [], []


def variant(name, trip):
    """A throwaway copy for the simulator: Active 2 target, the log on the console, Jakarta's zone, and a GPS that finds Jakarta, or Surabaya for the trip."""
    dst = pathlib.Path('/tmp/p') / name; shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(APP, dst, ignore=shutil.ignore_patterns('test', 'art', 'dist', 'node_modules'))
    f = dst / 'app.json'; j = json.loads(f.read_text())
    j['targets']['default']['platforms'] = [{'name': 'Amazfit Active 2', 'deviceSource': 10092800}]
    f.write_text(json.dumps(j))
    shutil.copytree(dst / 'assets/default', dst / 'assets/default.r')  # where the simulator tool looks
    def swap(file, old, new):
        p = dst / file; s = p.read_text(); assert old in s, (file, old); p.write_text(s.replace(old, new))
    swap('lib/watch.js', 'zone: Math', 'zone: 7, real: Math'); swap('lib/alarms.js', 'utc(at, t.zone)', 'utc(at, t.real)')
    lat, lon = (-7.262, 112.748) if trip else (-6.2, 106.82)  # the simulator does find itself, somewhere in China
    swap('lib/gps.js', 'lat = g.getLatitude(), lon = g.getLongitude()', f'lat = g.getLatitude() * 0 + {lat}, lon = g.getLongitude() * 0 + {lon}')
    if trip: swap('page/list.js', 'stopGps = search(SEARCH, (fix) => guard(() => {', 'stopGps = search(SEARCH, (fix) => guard(() => { fix = fix && { lat: -6.92, lon: 107.61 }')  # the button finds Bandung
    for s in dst.rglob('*.js'): s.write_text(s.read_text().replace('logger.log(', 'console.log('))


class Run:
    """One boot of the watch at a time and day, from a saved memory."""
    def __init__(self, w, day, clock, flash): self.w = w; w.boot(clock, flash, day); w.wait_up(); self.mark = len(w.log())
    def new(self): return self.w.log()[self.mark:]
    def snap(self, label): im = self.w.grab(); shots.append((label, im)); return im
    def until(self, pattern, seconds):
        end = time.time() + seconds
        while time.time() < end:
            m = re.search(pattern, self.new())
            if m: return m
            time.sleep(.3)
        return None
    def screen(self): m = re.findall(r'WAKTU (?:screen|list) ([^\r\n]*)', self.new()); return m[-1] if m else ''
    def open(self):
        """The back button switches between the clock and the app list, where Waktu is the second row."""
        on_list = lambda im: im.convert('L').crop((150, 40, 320, 180)).getextrema()[1] < 30
        for _ in range(6):
            if on_list(self.w.grab()):
                time.sleep(.5); self.mark = len(self.w.log()); self.w.tap(233, 358)
                if self.until(r'WAKTU screen', 6): time.sleep(1.2); return True
            else: self.w.monitor('sendkey backspace 100'); time.sleep(1.8)
        self.snap('could not open'); return False
    def swipe_up(self):
        run = lambda *x: subprocess.run(['xdotool', *x], env=self.w.env, check=True)
        run('mousemove', '233', '395', 'mousedown', '1')
        for y in range(375, 90, -20): run('mousemove', '233', str(y)); time.sleep(.02)
        run('mouseup', '1'); time.sleep(1.2)
    def save(self, name): time.sleep(5); self.w.off(); p = pathlib.Path(f'/tmp/waktu-{name}.flash'); shutil.copyfile(self.w.dir / 'flash.bin', p); return p


def check(what, ok, seen=''):
    results.append((bool(ok), what, str(seen)[:200])); print(('PASS ' if ok else 'FAIL ') + what + (f'  [{str(seen)[:200]}]' if seen else ''), flush=True)


def ring(w, flash, day, clock, want, label):
    """Boot a minute early and wait for the real alarm to bring up the real screen."""
    r = Run(w, day, clock, flash); m = r.until(r'WAKTU (ring|alert) ([^\r\n]*)', 100)
    check(f'{label}: the watch opens the app and rings by itself', m and m[2].startswith(want), m and m[0]); time.sleep(1.5); r.snap(label); return r
def quiet(w, flash, day, clock, label):
    r = Run(w, day, clock, flash); m = r.until(r'WAKTU (ring|alert)[^\r\n]*', 85); check(f'{label}: quiet', not m, m and m[0]); r.w.off()


def first(w, trip=False):
    name = 'waktu-trip' if trip else 'waktu'
    variant(name, trip); w.boot('10:00', EMU / 'fw/norflash.bin', SUN); w.wait_up(); w.emu('install', name); time.sleep(3); w.off()
    base = pathlib.Path(f'/tmp/{name}-new.flash'); shutil.copyfile(w.dir / 'flash.bin', base)
    r = Run(w, SUN, '10:00', base); ok = r.open()
    if trip:
        check('a fix in another city moves the times', r.until(r'WAKTU place Surabaya new', 10) and r.until(r'screen [^\r\n]*11:3[34] AM|screen [^\r\n]*Dzuhur is at', 5), r.screen()); time.sleep(.6); r.snap('new city')
        r.w.tap(233, 384); r.until(r'WAKTU list', 5); time.sleep(.8); find(r); m = r.until(r'WAKTU did find (\w+) (\w+)', 12)
        check('Check location finds the next city and its times', m and m[1] == 'Bandung' and r.until(r'list [^\r\n]*dzuhur 11:54 AM', 4), r.screen()); time.sleep(.6); r.snap('Check location, new city'); return r.save('bandung')
    check('the app opens', ok, r.screen()); r.snap('first opening')
    m = r.until(r'WAKTU alarms (\d+) refused (\d+) check (\d+)', 8); check('every alarm is accepted', m and int(m[1]) >= 13 and m[2] == '0' and int(m[3]) > 0, m and m[0])
    m = r.until(r'WAKTU took (\d+) ms[^\r\n]*', 1); return r.save('fresh') if ok else None


def find(r):
    """Scroll to the place button and press it."""
    run = lambda *x: subprocess.run(['xdotool', *x], env=r.w.env, check=True)
    run('mousemove', '233', '395', 'mousedown', '1')
    for y in range(385, 129, -10): run('mousemove', '233', str(y)); time.sleep(.03)
    time.sleep(.6); run('mouseup', '1'); time.sleep(1); r.snap('at the button')  # held still first, so it does not fly on
    for y in (269, 240, 300):
        r.w.tap(233, y)
        if r.until(r'WAKTU did check location', 1.2): return True
        if 'WAKTU did' in r.new()[r.new().rfind('WAKTU list'):]: break
    return False
def bandung(w, f): r = ring(w, f, SUN, '11:53', 'dzuhur adhan', 'the adhan of the city that the button found'); r.w.off()
def same_city(w, fresh):
    r = Run(w, SUN, '12:40', fresh); r.open(); r.w.tap(233, 325); r.until(r'WAKTU did prayed', 4); time.sleep(5.6); r.w.tap(233, 384); r.until(r'WAKTU list', 5); time.sleep(.8); find(r)
    m = r.until(r'WAKTU did find (\w+) (\w+)', 12); check('Check location in the same city', m and m[1] == 'Jakarta' and m[2] == 'same', m and m[0]); time.sleep(.6); r.snap('Check location, same city'); return r.save('found')
def update(w, f):
    """Install over the older one, as a second scan does: same app number, so the watch should keep what it saved."""
    w.boot('12:50', f, SUN); w.wait_up(); w.emu('install', 'waktu'); time.sleep(3); w.off(); p = pathlib.Path('/tmp/waktu-updated.flash'); shutil.copyfile(w.dir / 'flash.bin', p)
    r = Run(w, SUN, '12:52', p); r.open(); check('installing it again keeps today\u2019s marks and the place', 'ahead,done' in r.screen() and 'Jakarta' in r.screen(), r.screen()); m = r.until(r'WAKTU alarms (\d+) refused 0', 8); check('and the alarms are there', m and int(m[1]) > 8, m and m[0]); r.snap('after an update'); r.w.off()
def adhan(w, fresh):
    r = ring(w, fresh, SUN, '11:56', 'dzuhur adhan', 'adhan'); r.w.tap(233, 325)
    check('Prayed saves', r.until(r'WAKTU did prayed dzuhur', 4) and 'NOT SAVED' not in r.new(), r.screen()); time.sleep(.8); r.snap('after Prayed')
    check('and it closes itself', r.until(r'WAKTU closes itself', 9)); return r.save('prayed')
def undo(w, fresh):
    r = ring(w, fresh, SUN, '11:56', 'dzuhur adhan', 'adhan to undo'); r.w.tap(233, 325); r.until(r'WAKTU did prayed', 4); time.sleep(.5); r.w.tap(233, 395)
    check('Undo takes a wrong tap back', r.until(r'WAKTU undone', 4) and r.until(r'Prayed/Later', 3), r.screen()); r.w.off()
def ignored(w, fresh):
    r = ring(w, fresh, SUN, '11:56', 'dzuhur adhan', 'adhan to ignore'); check('left alone it closes itself', r.until(r'WAKTU closes itself', 75)); return r.save('ignored')
def button(w, fresh):
    r = ring(w, fresh, SUN, '11:56', 'dzuhur adhan', 'adhan to leave by button')
    for _ in range(2): w.monitor('sendkey backspace 100'); time.sleep(.9)  # the first press stops the buzz, the second leaves
    check('leaving at once still sets the next buzzes', r.until(r'WAKTU alarms (2\d|3\d) refused 0', 5), r.screen()); r.snap('left by button'); return r.save('button')
def later(w, fresh):
    r = ring(w, fresh, SUN, '11:56', 'dzuhur adhan', 'adhan to put off'); r.w.tap(233, 395); r.until(r'WAKTU did later', 4); time.sleep(.6); r.snap('Later')
    r.w.tap(162, 318); check('Later takes another time', r.until(r'WAKTU did 15 dzuhur', 4) and r.until(r'12:1[23]', 3), r.screen()); return r.save('later')
def back(w, f): quiet(w, f, SUN, '12:06', 'after Later, through the 10 minute buzz'); r = ring(w, f, SUN, '12:11', 'dzuhur again', 'back after Later'); r.w.off()
def again(w, f): r = ring(w, f, SUN, '12:06', 'dzuhur again', 'ignored, ten minutes on'); r.w.off()
def last(w, f): r = ring(w, f, SUN, '14:52', 'dzuhur ending', 'last call'); check('the last call is red', '|true|' in r.screen(), r.screen()); r.w.off()
def no_more(w, f): quiet(w, f, SUN, '12:06', 'once you prayed')
def onward(w, f): r = ring(w, f, SUN, '15:22', 'ashar adhan', 'the next prayer after Prayed'); r.w.off()
def subuh(w, fresh):
    r = ring(w, fresh, MON, '04:16', 'subuh wake', 'Subuh'); r.w.tap(233, 325); check('I\u2019m up stops it', r.until(r'WAKTU did up subuh', 4), r.screen()); time.sleep(.6); r.snap('I am up')
    f = r.save('up'); r = ring(w, f, MON, '04:26', 'subuh again', 'asks whether you prayed Subuh'); r.w.off()
def dhuha(w, fresh):
    r = ring(w, fresh, MON, '08:44', 'dhuha', 'Dhuha')
    for y in (296, 330):  # the watch decides where its alert buttons sit
        r.w.tap(233, y)
        if r.until(r'WAKTU did prayed dhuha', 3): break
    check('Prayed on the small alert reaches the app', 'did prayed dhuha' in r.new(), r.screen()); r.snap('Dhuha answered'); r.w.off()
def friday(w, fresh):
    r = Run(w, FRI, '10:00', fresh); r.open(); r.snap('Friday morning'); f = r.save('friday'); r = ring(w, f, FRI, '11:13', 'jumat soon', 'Jumat'); r.w.off()
def today(w, fresh):
    r = Run(w, SUN, '12:30', fresh); r.open(); r.w.tap(233, 325); r.until(r'WAKTU did prayed', 4); time.sleep(5.6); r.w.tap(233, 384); check('the list opens', r.until(r'WAKTU list', 5), r.screen()); time.sleep(.8); r.snap('today')
    r.w.tap(233, 288); m = r.until(r'WAKTU did (un)?prayed (\w+)', 4); check('a tap on the list changes a prayer', m, m and m[0])
    for _ in range(5): r.swipe_up()
    r.snap('switches')
    for y in (323, 350, 290, 250, 380):
        r.w.tap(233, y)
        if r.until(r'WAKTU did set test', 1.5): break
    m = r.until(r'WAKTU ring test', 130); check('the test ring comes up over an open page', m, m and m[0]); time.sleep(.8); r.snap('test ring'); r.w.off()


free, logs = queue.Queue(), []
for i in range(1, 5): free.put(Watch(i))
def on(work, *args):
    w = free.get()
    try: return work(w, *args)
    except Exception as e: check(work.__name__ + ' ran to the end', False, repr(e)); return None
    finally: logs.append(f'##### {work.__name__}\n' + w.log()); w.off(); free.put(w)

try:
    with ThreadPoolExecutor(4) as pool:
        trip = pool.submit(on, first, True); runs = []; fresh = on(first)
        if fresh:
            s = pool.submit(on, same_city, fresh)
            p, i, l, b = (pool.submit(on, f, fresh) for f in (adhan, ignored, later, button))
            runs += [pool.submit(on, f, fresh) for f in (subuh, dhuha, undo, today, friday)]
            for done, nexts in ((p, (no_more, onward)), (i, (again, last)), (l, (back,)), (b, (again,)), (trip, (bandung,)), (s, (update,))):
                if done.result(): runs += [pool.submit(on, f, done.result()) for f in nexts]
        for r in runs: r.result()
finally:
    while not free.empty(): free.get().close()
    if shots: sheet(shots, out / 'waktu.png')
    for label, im in shots:
        im.save(out / (re.sub(r'\W+', '-', label) + '.png'))
        if os.environ.get('GITHUB_ACTIONS'):
            b = io.BytesIO(); im.save(b, 'JPEG', quality=80); print(f'IMG waktu/{re.sub(chr(92) + "W+", "_", label)} {base64.b64encode(b.getvalue()).decode()}', flush=True)
    log = '\n=====\n'.join(logs); (out / 'serial.txt').write_text(log)
    for l in log.splitlines():
        if re.search(r'#####|WAKTU|TypeError|ReferenceError|SyntaxError|HardFault', l): print('LOG', l[-300:])
    errors = re.findall(r'(?:WAKTU ERROR|NOT SAVED|TypeError|ReferenceError|SyntaxError|HardFault)[^\r\n]*', log); check('no errors in the watch log', not errors, errors[:2] or '')
    bad = [r for r in results if not r[0]]
    print(f'{len(results) - len(bad)} of {len(results)} passed'); sys.exit(bool(bad) or not results)

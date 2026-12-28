"""Run the Tide app on Zepp's own firmware (Active 2 simulator) and prove each promise on screen and in its log.

  bash test/setup.sh                   once: install the simulator
  python3 tide/test/firmware.py        about ten minutes

The watch's clock can only be set at boot, so a story is a chain of boots: each starts from the memory the one before
saved. That also proves what survives a restart. Pictures and a summary go to --out.
"""
import argparse, base64, io, json, os, pathlib, queue, re, shutil, sys, time
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).resolve().parent
APP, REPO = HERE.parent, HERE.parent.parent
sys.path.insert(0, str(REPO / 'test'))
from watch import EMU, Watch, sheet, state

a = argparse.ArgumentParser(); a.add_argument('--out', default='/tmp/tide-test'); o = a.parse_args()
out = pathlib.Path(o.out); out.mkdir(parents=True, exist_ok=True)
shots, results = [], []


def variant(name, worn):
    """A throwaway copy for the simulator: Active 2 target, and the log on the console where the test can read it.
    The simulator always says it is off the wrist, which rightly silences Tide. The main copy is told it is worn."""
    dst = pathlib.Path('/tmp/p') / name; shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(APP, dst, ignore=shutil.ignore_patterns('test', 'art', 'dist', 'node_modules'))
    f = dst / 'app.json'; j = json.loads(f.read_text())
    j['targets']['default']['platforms'] = [{'name': 'Amazfit Active 2', 'deviceSource': 10092800}]
    f.write_text(json.dumps(j))
    shutil.copytree(dst / 'assets/default', dst / 'assets/default.r')  # where the simulator tool looks
    for s in dst.rglob('*.js'):
        s.write_text(s.read_text().replace('logger.log(', 'console.log(').replace('offWrist() ?', 'false ?' if worn else 'offWrist() ?'))


class Run:
    """One boot of the watch at a time of day, from a saved memory."""
    def __init__(self, w, clock, flash): self.w = w; w.boot(clock, flash); w.wait_up(); self.mark = len(w.log())
    def new(self): return self.w.log()[self.mark:]
    def snap(self, label): im = self.w.grab(); shots.append((label, im)); return im
    def until(self, pattern, seconds):
        end = time.time() + seconds
        while time.time() < end:
            m = re.search(pattern, self.new())
            if m: return m
            time.sleep(.4)
        return None
    def screen(self): m = re.findall(r'TIDE screen ([^\r\n]*)', self.new()); return m[-1] if m else ''
    def open(self):
        """The back button switches between the clock and the app list, where Tide is the second row."""
        on_list = lambda im: im.convert('L').crop((150, 40, 320, 180)).getextrema()[1] < 30
        for _ in range(6):
            if on_list(self.w.grab()):
                time.sleep(.5); self.mark = len(self.w.log()); self.w.tap(233, 358)
                if self.until(r'TIDE screen', 6): time.sleep(1.4); return True
            else: self.w.monitor('sendkey backspace 100'); time.sleep(1.8)
        self.snap('could not open'); return False
    def save(self, name): self.w.off(); p = pathlib.Path(f'/tmp/tide-{name}.flash'); shutil.copyfile(self.w.dir / 'flash.bin', p); return p


def check(what, ok, seen=''):
    results.append((bool(ok), what, str(seen)[:160])); print(('PASS ' if ok else 'FAIL ') + what + (f'  [{str(seen)[:160]}]' if seen else ''), flush=True)


def buzz(w, flash, clock, minute, kind, label):
    """Boot a minute early and wait for the real alarm to bring up the real alert."""
    r = Run(w, clock, flash); m = r.until(r'TIDE buzz (\w+) (\d+) id (\d+)', 100)
    check(f'{label}: the watch buzzes at {minute}', m and m[1] == kind and int(m[2]) == minute and int(m[3]) > 0, m and m[0]); time.sleep(3.5); r.snap(label)
    return r


def quiet(w, flash, clock, label):
    r = Run(w, clock, flash); m = r.until(r'TIDE (quiet|buzz)[^\r\n]*', 100); check(f'{label}: the check runs and stays quiet', m and m[1] == 'quiet', m and m[0]); r.snap(label); r.w.off()


def first(w, worn=True):
    """Install, open once, and keep the watch's memory from before and after the first tap."""
    name = 'tide' if worn else 'tide-off'
    variant(name, worn); w.boot('05:31', EMU / 'fw/norflash.bin'); w.wait_up(); w.emu('install', name); time.sleep(3); w.off()
    base = pathlib.Path(f'/tmp/{name}-new.flash'); shutil.copyfile(w.dir / 'flash.bin', base)
    r = Run(w, '05:32', base); ok = r.open()
    if not worn: r.w.off(); shutil.copyfile(w.dir / 'flash.bin', base); m = Run(w, '05:49', base).until(r'TIDE (quiet|buzz)[^\r\n]*', 100); return check('off the wrist it stays quiet when a drink is due', m and 'not worn' in m[0], m and m[0])
    check('the app opens', ok, r.screen()); r.snap('opened 5:32')
    check('it sets one repeating check', re.search(r'TIDE alarm [1-9]', r.new()))
    return r.save('fresh') if ok else None


def answered(w, fresh):
    r = buzz(w, fresh, '05:49', 350, 'drink', 'first buzz')
    for y in (296, 330):  # the watch decides where its alert buttons sit
        r.w.tap(233, y)
        if r.until(r'TIDE did drank', 3): break
    time.sleep(1.5); r.snap('after Drank'); check('Drank on the alert opens the app and saves', 'TIDE did drank' in r.new() and 'NOT SAVED' not in r.new(), r.screen())
    check('and it closes itself', r.until(r'TIDE closes itself', 8)); time.sleep(1); r.snap('closed again')
    return r.save('drank') if 'TIDE did drank' in r.new() else None


def tapped(w, fresh):
    """The same tap inside the app, in case the alert's buttons can't be reached."""
    r = Run(w, '05:53', fresh); r.open(); r.w.tap(233, 409); check('Drank inside the app saves', r.until(r'TIDE did drank', 4)); time.sleep(1.4); r.snap('Drank inside the app')
    f = r.save('tapped')
    r = Run(w, '05:55', fresh); r.open(); r.w.tap(233, 409); r.until(r'TIDE did drank', 4); time.sleep(1); r.w.tap(233, 409); check('Undo takes a wrong tap back', r.until(r'TIDE undone', 4)); time.sleep(1.4); r.snap('undone'); check('and the tide is out again', r.screen().startswith('Drink|'), r.screen()); r.w.off()
    return f


def ignored(w, fresh): r = buzz(w, fresh, '06:04', 365, 'again', 'second buzz, first ignored'); r.w.off()
def alert_pause(w, fresh):
    r = buzz(w, fresh, '05:49', 350, 'drink', 'buzz to pause'); r.w.tap(233, 400); check('Pause 1 h on the alert works', r.until(r'TIDE did pause', 5)); time.sleep(1.5); r.snap('paused from the alert'); check('and shows on the tide', r.screen().startswith('Paused|'), r.screen())
    quiet(w, r.save('alert-paused'), '06:04', 'no repeat while paused')
def let_go(w, fresh): quiet(w, fresh, '06:09', 'after the second buzz')
def no_repeat(w, d): quiet(w, d, '06:04', 'no repeat once you drank')
def moved(w, d): r = buzz(w, d, '07:09', 430, 'drink', 'next buzz moved to 7:10'); r.w.off()
def trained(w, d):
    r = Run(w, '06:32', d); r.open(); r.snap('6:32, part way'); check('the tap survives a restart', re.match(r'[34]\d\|', r.screen()), r.screen())
    r.w.tap(354, 402); r.until(r'TIDE did trained', 4); time.sleep(1.3); r.snap('Just trained'); check('Just trained lifts the goal', '|true|' in r.screen() and 'by 11 AM' in r.screen(), r.screen())
    f = r.save('trained'); r = buzz(w, f, '06:34', 395, 'trained', 'Just trained buzz'); r.w.off()
def second_page(r):
    r.open(); r.w.tap(112, 402); ok = r.until(r'TIDE rows', 6); time.sleep(.6); return ok
def paused(w, d):
    r = Run(w, '06:40', d); check('the second page opens', second_page(r)); r.snap('second page'); r.w.tap(233, 218); check('Pause works', r.until(r'TIDE did pause', 4)); time.sleep(.5); r.snap('paused')
    f = r.save('paused'); quiet(w, f, '07:09', 'paused through 7:10'); r = buzz(w, f, '07:44', 465, 'drink', 'buzz at the first check after the pause')  # paused some seconds past 6:40, so 7:40 is still inside the hour; r.w.off()
def fasting(w, d):
    r = Run(w, '06:40', d); second_page(r); r.w.tap(233, 306); check('Fasting works', r.until(r'TIDE did fast', 4)); time.sleep(.5); r.snap('fasting on')
    f = r.save('fasting'); quiet(w, f, '12:04', 'fasting at noon'); r = Run(w, '17:30', f); r.open(); r.snap('fasting 5:30 PM'); check('the fasting screen', 'quiet until sunset' in r.screen(), r.screen()); r.w.off()
    r = buzz(w, f, '18:09', 1090, 'drink', 'sunset buzz'); r.w.off()
def night(w, d): r = Run(w, '22:10', d); r.open(); r.snap('night'); check('done for the day', 'Done|' in r.screen(), r.screen()); r.w.off()


free, logs = queue.Queue(), []
for i in range(1, 5): free.put(Watch(i))
def on(work, *args):
    w = free.get()
    try: return work(w, *args)
    except Exception as e: check(work.__name__ + ' ran to the end', False, repr(e)); return None
    finally: logs.append(w.log()); w.off(); free.put(w)

try:
    fresh = on(first)
    if fresh:
        with ThreadPoolExecutor(4) as pool:
            runs = [pool.submit(on, f, fresh) for f in (ignored, let_go, alert_pause)] + [pool.submit(on, first, False)]
            a1, a2 = pool.submit(on, answered, fresh), pool.submit(on, tapped, fresh); drank = a1.result() or a2.result()
            if drank: runs += [pool.submit(on, f, drank) for f in (moved, paused, fasting, trained, no_repeat, night)]
            for r in runs: r.result()
finally:
    while not free.empty(): free.get().close()
    if shots: sheet(shots, out / 'tide.png')
    for label, im in shots:
        im.save(out / (re.sub(r'\W+', '-', label) + '.png'))
        if os.environ.get('GITHUB_ACTIONS'):
            b = io.BytesIO(); im.save(b, 'JPEG', quality=80); print(f'IMG tide/{label.replace(" ", "_")} {base64.b64encode(b.getvalue()).decode()}', flush=True)
    log = '\n=====\n'.join(logs); (out / 'serial.txt').write_text(log)
    for l in log.splitlines():
        if re.search(r'TIDE|TypeError|ReferenceError|SyntaxError|HardFault', l): print('LOG', l[-300:])
    errors = re.findall(r'(?:TIDE ERROR|TypeError|ReferenceError|SyntaxError|HardFault)[^\r\n]*', log); check('no errors in the watch log', not errors, errors[:2] or '')
    bad = [r for r in results if not r[0]]
    print(f'{len(results) - len(bad)} of {len(results)} passed'); sys.exit(bool(bad) or not results)

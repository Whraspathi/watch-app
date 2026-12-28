"""Run the Tide app on Zepp's own firmware (Active 2 simulator) and prove each promise on screen and in its log.

  bash test/setup.sh                   once: install the simulator
  python3 tide/test/firmware.py        about ten minutes

The watch's clock can only be set at boot, so a story is a chain of boots: each starts from the memory the one before
saved. That also proves what survives a restart. Pictures and a summary go to --out.
"""
import argparse, base64, io, json, os, pathlib, re, shutil, sys, time
HERE = pathlib.Path(__file__).resolve().parent
APP, REPO = HERE.parent, HERE.parent.parent
sys.path.insert(0, str(REPO / 'test'))
from watch import EMU, Watch, sheet, state

a = argparse.ArgumentParser(); a.add_argument('--out', default='/tmp/tide-test'); a.add_argument('--only', default=''); o = a.parse_args()
out = pathlib.Path(o.out); out.mkdir(parents=True, exist_ok=True)
shots, results = [], []


def variant():
    """A throwaway copy for the simulator: Active 2 target, and the log on the console where the test can read it."""
    dst = pathlib.Path('/tmp/p/tide'); shutil.rmtree(dst, ignore_errors=True)
    shutil.copytree(APP, dst, ignore=shutil.ignore_patterns('test', 'art', 'dist', 'node_modules'))
    f = dst / 'app.json'; j = json.loads(f.read_text())
    j['targets']['default']['platforms'] = [{'name': 'Amazfit Active 2', 'deviceSource': 10092800}]
    f.write_text(json.dumps(j))
    shutil.copytree(dst / 'assets/default', dst / 'assets/default.r')  # where the simulator tool looks
    for s in dst.rglob('*.js'):
        s.write_text(s.read_text().replace('logger.log(', 'console.log('))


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
        """Open the app list and try its rows until the app answers."""
        self.w.go('list'); self.snap('app list')
        for turn in range(4):
            for y in (233, 330, 136):
                self.mark = len(self.w.log()); self.w.tap(233, y)
                if self.until(r'TIDE screen', 4): time.sleep(1.4); return True
                self.w.monitor('sendkey backspace 100'); time.sleep(1.2)
            self.w.emu('swipe', '233', '330', '233', '140', '300'); time.sleep(1)
        return False
    def save(self, name): self.w.off(); p = pathlib.Path(f'/tmp/tide-{name}.flash'); shutil.copyfile(self.w.dir / 'flash.bin', p); return p


def check(what, ok, seen=''):
    results.append((bool(ok), what, str(seen)[:160])); print(('PASS ' if ok else 'FAIL ') + what + (f'  [{str(seen)[:160]}]' if seen else ''), flush=True)


def buzz(w, flash, clock, minute, kind, label):
    """Boot a minute early and wait for the real alarm to bring up the real alert."""
    r = Run(w, clock, flash); m = r.until(r'TIDE buzz (\w+) (\d+) id (\d+)', 100)
    check(f'{label}: the watch buzzes at {minute}', m and m[1] == kind and int(m[2]) == minute and int(m[3]) > 0, m and m[0]); time.sleep(1.5); r.snap(label)
    return r


def quiet(w, flash, clock, label):
    r = Run(w, clock, flash); m = r.until(r'TIDE (quiet|buzz)[^\r\n]*', 100); check(f'{label}: the check runs and stays quiet', m and m[1] == 'quiet', m and m[0]); r.snap(label); r.w.off()


def story(w):
    variant(); w.boot('05:31', EMU / 'fw/norflash.bin'); w.wait_up(); w.emu('install', 'tide'); time.sleep(3); w.off()
    base = pathlib.Path('/tmp/tide-new.flash'); shutil.copyfile(w.dir / 'flash.bin', base)
    r = Run(w, '05:32', base); ok = r.open(); check('the app opens', ok, r.screen()); r.snap('opened 5:32')
    if not ok: return
    check('it sets one repeating check', re.search(r'TIDE alarm [1-9]', r.new()), r.screen()); fresh = r.save('fresh')
    r = buzz(w, fresh, '05:49', 350, 'drink', 'first buzz'); r.w.off()
    r = buzz(w, fresh, '06:04', 365, 'again', 'second buzz, first ignored'); r.w.off()
    quiet(w, fresh, '06:09', 'after the second buzz')
    r = buzz(w, fresh, '05:49', 350, 'drink', 'buzz to answer')
    for y in (238, 300, 360, 420):  # the watch decides where its alert buttons sit
        r.w.tap(233, y)
        if r.until(r'TIDE did drank', 3): break
    time.sleep(1.5); r.snap('after Drank'); check('Drank on the alert opens the app and saves', 'TIDE did drank' in r.new() and 'NOT SAVED' not in r.new(), r.screen())
    check('and it closes itself', r.until(r'TIDE closes itself', 8)); time.sleep(1); r.snap('closed again'); drank = r.save('drank')
    quiet(w, drank, '06:04', 'no repeat once you drank')
    r = buzz(w, drank, '07:09', 430, 'drink', 'next buzz moved to 7:10'); r.w.off()
    r = Run(w, '06:30', drank); r.open(); r.snap('6:30, part way'); check('the tap survives a restart', re.match(r'[34]\d\|', r.screen()), r.screen())
    r.mark = len(r.w.log()); r.w.tap(354, 402); r.until(r'TIDE did trained', 4); time.sleep(1.3); r.snap('Just trained'); check('Just trained lifts the goal', '|true|' in r.screen(), r.screen()); trained = r.save('trained')
    r = buzz(w, trained, '06:34', 395, 'trained', 'Just trained buzz'); r.w.off()
    r = Run(w, '06:40', drank); r.open(); r.w.tap(112, 402); r.until(r'TIDE rows', 5); time.sleep(.6); r.snap('second page')
    r.w.tap(233, 218); check('Pause on the second page', r.until(r'TIDE did pause', 4)); time.sleep(.5); r.snap('paused'); paused = r.save('paused')
    quiet(w, paused, '07:09', 'paused through 7:10'); r = buzz(w, paused, '07:39', 460, 'drink', 'buzz when the pause ends'); r.w.off()
    r = Run(w, '06:40', drank); r.open(); r.w.tap(112, 402); r.until(r'TIDE rows', 5); r.w.tap(233, 306); check('Fasting on the second page', r.until(r'TIDE did fast', 4)); time.sleep(.5); r.snap('fasting on'); fasting = r.save('fasting')
    quiet(w, fasting, '12:04', 'fasting at noon'); r = Run(w, '17:30', fasting); r.open(); r.snap('fasting 5:30 PM'); check('the fasting screen', 'quiet until sunset' in r.screen(), r.screen()); r.w.off()
    r = buzz(w, fasting, '18:09', 1090, 'drink', 'sunset buzz'); r.w.off()
    r = Run(w, '22:10', drank); r.open(); r.snap('night'); check('done for the day', 'Done|' in r.screen(), r.screen()); r.w.off()


def explore(w):
    variant(); w.boot('05:31', EMU / 'fw/norflash.bin'); w.wait_up(); shots.append(('new watch', w.grab())); w.emu('install', 'tide'); time.sleep(3); shots.append(('after install', w.grab()))
    print('LOG after install', w.log()[-1500:], flush=True)
    for i, key in enumerate(['backspace', 'home', 'ret', 'backspace', 'backspace', 'home']):
        w.monitor(f'sendkey {key} 100'); time.sleep(2); shots.append((f'{i} {key}', w.grab()))
    for i in range(3): w.emu('swipe', '233', '360', '233', '120', '300'); time.sleep(1.5); shots.append((f'swipe {i}', w.grab()))
    check('explored', True)


w = Watch(1)
try: (explore if os.environ.get('EXPLORE') else story)(w)
except Exception as e: check('the test itself ran to the end', False, repr(e)); 
finally:
    log = w.log(); w.close()
    if shots: sheet(shots, out / 'tide.png')
    for label, im in shots:
        im.save(out / (re.sub(r'\W+', '-', label) + '.png'))
        if os.environ.get('GITHUB_ACTIONS'):
            b = io.BytesIO(); im.save(b, 'JPEG', quality=80); print(f'IMG tide/{label.replace(" ", "_")} {base64.b64encode(b.getvalue()).decode()}', flush=True)
    bad = [r for r in results if not r[0]]
    for l in log.splitlines():
        if re.search(r'TIDE ERROR|TypeError|ReferenceError|SyntaxError|HardFault', l): print('LOG', l[-300:])
    print(f'{len(results) - len(bad)} of {len(results)} passed'); sys.exit(bool(bad) or not results)

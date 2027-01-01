# watch-app

Apps for the Amazfit Active 3 Premium (466 x 466, round).

## Tide

A water reminder with nothing to measure. Tap Drank after any sip and it stays quiet for 75 minutes. Forget, and it buzzes.
On the screen the sea runs out as the minutes pass and leaves a boat on the sand, and a drink brings the water back.

- One more buzz after 15 minutes if you ignore the first, then it starts over.
- Quiet while you sleep, for an hour when you pause it, off the wrist, and until sunset on days you switch to fasting.
- The goal is told in tumblers ("Tumbler 2 by 6 PM"). A tracked workout or a tap on Just trained adds half a tumbler.
- Everything stays on the watch.

`tide/lib/rules.js` holds every buzz rule. The numbers are general estimates, not medical advice.

## Waktu

Prayer times that follow you, and a reminder that stays until you have prayed. The sky shows the prayer in hand, and the
bright path ahead of the sun is the time left.

- A full-screen buzz at each adhan, again after 10 minutes, then every 15, and in red for the last half hour, until you tap Prayed.
- Later brings it back after 15, 30 or 60 minutes or after a tracked workout, always before the time runs out.
- Subuh rings every 5 minutes until you tap I'm up. Jumat also buzzes 45 minutes ahead. Dhuha and Tahajud get one soft buzz.
- It finds your city by itself: a short GPS look at each buzz, and after a flight or a new time zone.
  Check location on the Today screen looks at once.
- The times are worked out on the watch the way Kemenag does it. They match its published tables for Jakarta, Bandung and
  Surabaya to within a minute. Elsewhere they use your position plus one spare minute.
- It keeps today only, and everything stays on the watch.

`waktu/lib/times.js` holds the sums and `waktu/lib/rules.js` every buzz rule. Alarms from apps may stay silent in Sleep
mode or Do Not Disturb: try Today, Ring in 1 minute with that mode on, and keep your usual Subuh alarm until it has rung.

## Install

1. In the Zepp app, turn on Developer Mode: Profile, Settings, About, then tap the Zepp icon 7 times.
2. Use its Scan on the code for [Tide](packages/tide-install-qr.png) or [Waktu](packages/waktu-install-qr.png), with the watch connected.
3. Open the app once on the watch. That first opening starts the reminders. Open Waktu outdoors, so GPS can find you.

The codes point at the files in `packages`, which GitHub replaces only after a build passes every test.

If the phone won't take the code, Zepp's own tool makes another one. On a computer with Node.js 22 or newer and a Zepp Open Platform account, run this inside the `tide` or `waktu` folder and scan what it shows:

```
npm install -g @zeppos/zeus-cli
zeus login
zeus preview
```

## Tests

- `node --test tide/test/rules.test.mjs`, `node --test waktu/test/*.test.mjs`: the rules, replayed over whole days.
- `node tide/test/stand-in/run.mjs`, `node waktu/test/stand-in/run.mjs`: each app's own files in a browser stand-in. Quick, but not Zepp's firmware.
- `bash test/setup.sh`, then `python3 tide/test/firmware.py` or `python3 waktu/test/firmware.py`: the app on Zepp's own firmware, in the Active 2 simulator. GitHub runs this on every push.

The simulator can't show sleep, a tracked workout, how a buzz feels, or battery use.
The big letters are drawn with Dela Gothic One (Tide) and Reem Kufi (Waktu), under the SIL Open Font License.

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

## Tests

- `node --test tide/test/rules.test.mjs`: the rules, replayed over whole days.
- `node tide/test/stand-in/run.mjs`: the app's own files in a browser stand-in. Quick, but not Zepp's firmware.
- `bash test/setup.sh`, then `python3 tide/test/firmware.py`: the app on Zepp's own firmware, in the Active 2 simulator. GitHub runs this on every push.

The simulator can't show sleep, a tracked workout, how a buzz feels, or battery use.
The big letters are drawn with Dela Gothic One, under the SIL Open Font License.

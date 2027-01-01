// One short GPS search, only while a page is open. Calls back once with {lat, lon}, or null when the time is up.
import { Geolocation } from '@zos/sensor'
export function search(seconds, done) {
  let g = null, timer = null, over = false
  const end = (fix) => { if (over) return; over = true; if (timer) clearTimeout(timer); try { g && (g.offChange(look), g.stop()) } catch (e) {} if (done) done(fix) }
  function look() {
    try { if (g.getStatus() !== 'A') return; const lat = g.getLatitude(), lon = g.getLongitude(); if (typeof lat === 'number' && typeof lon === 'number' && (lat || lon)) end({ lat, lon }) } catch (e) {}
  }
  timer = setTimeout(() => end(null), seconds * 1000)
  try { g = new Geolocation(); g.onChange(look); g.start(); look() } catch (e) { end(null) }
  return () => { done = null; end(null) }
}

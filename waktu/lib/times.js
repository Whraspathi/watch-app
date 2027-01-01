// Sun times to Kemenag's published criteria. Pure arithmetic: no watch, no clock, no network.
const R = Math.PI / 180
const sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R), tan = (d) => Math.tan(d * R)
// Declination and equation of time (minutes) at a Julian day, from the Astronomical Almanac's low-precision sun (0.01 deg)
export function sun(jd) {
  const n = jd - 2451545, g = 357.529 + 0.98560028 * n, q = 280.459 + 0.98564736 * n
  const L = q + 1.915 * sin(g) + 0.020 * sin(2 * g), e = 23.439 - 0.00000036 * n
  const ra = Math.atan2(cos(e) * sin(L), cos(L)) / R, dec = Math.asin(sin(e) * sin(L)) / R
  let eq = (q - ra) % 360; if (eq > 180) eq -= 360; if (eq < -180) eq += 360
  return { dec, eq: eq * 4 }
}
export const RULE = { fajr: -20, isha: -18, dhuha: 4.5, horizon: -1, margin: 2, noonMargin: 3 }
// Raw solar moments in minutes after local midnight, before the safety minutes
export function raw(y, m, d, place, rule = RULE) {
  const day = Date.UTC(y, m - 1, d) / 864e5 + 2440587.5, { lat, lon, zone } = place
  const at = (guess, f) => { let t = guess; for (let i = 0; i < 3; i++) t = f(sun(day + (t - zone * 60) / 1440)); return t }
  const noon = (s) => 720 + zone * 60 - 4 * lon - s.eq
  const arc = (s, alt) => 4 * Math.acos((sin(alt) - sin(lat) * sin(s.dec)) / (cos(lat) * cos(s.dec))) / R
  const high = sun(day + (at(720, noon) - zone * 60) / 1440).dec // the noon shadow belongs to the sun at noon
  return {
    fajr: at(270, (s) => noon(s) - arc(s, rule.fajr)), rise: at(340, (s) => noon(s) - arc(s, rule.horizon)),
    dhuha: at(370, (s) => noon(s) - arc(s, rule.dhuha)), noon: at(720, noon),
    asr: at(900, (s) => noon(s) + arc(s, Math.atan(1 / (1 + tan(Math.abs(lat - high)))) / R)),
    set: at(1080, (s) => noon(s) + arc(s, rule.horizon)), isha: at(1150, (s) => noon(s) + arc(s, rule.isha)),
  }
}

// What Kemenag's tables print: the raw moment plus the safety minutes, rounded up to the next whole minute.
// Places are tuned to the published tables; `high` is the extra Maghrib wait the Bandung table shows.
export const PLACES = {
  Jakarta: { lat: -6.175, lon: 106.837, zone: 7, high: 0 },
  Surabaya: { lat: -7.338, lon: 112.712, zone: 7, high: 0 },
  Bandung: { lat: -6.918, lon: 107.599, zone: 7, high: 4.3 },
}
export function times(y, m, d, place) {
  const t = raw(y, m, d, place), up = (v, add) => Math.ceil(v + add + (place.spare || 0))
  return { subuh: up(t.fajr, RULE.margin), syuruq: Math.floor(t.rise - RULE.margin), dhuha: up(t.dhuha, RULE.margin), dzuhur: up(t.noon, RULE.noonMargin), ashar: up(t.asr, RULE.margin), maghrib: up(t.set, RULE.margin + (place.high || 0)), isya: up(t.isha, RULE.margin) }
}
// Bearing to the Kaaba, degrees clockwise from true north
export function qibla(lat, lon) { const a = 21.4225, b = 39.8262 - lon; return (Math.atan2(sin(b), cos(lat) * tan(a) - sin(lat) * cos(b)) / R + 360) % 360 }

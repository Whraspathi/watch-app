// The Sky pictures, from the approved spec page. PIC[name] = {w, h, svg}. render.mjs turns them into PNGs.
const PIC = {}, f = (n) => Math.round(n * 10) / 10
// sky top, middle, horizon; far hills, land
const SKIES = { subuh: ['#14285e', '#b9677c', '#f7b894', '#4b4a6d', '#0d1a36'], dzuhur: ['#0e5cab', '#2f8acb', '#c9e9f2', '#3c8f86', '#14503d'], ashar: ['#26689b', '#b5792f', '#f6cf85', '#8f8240', '#3f3d1a'], maghrib: ['#4a2459', '#c93f2c', '#ffad5c', '#7a2b38', '#220c20'], isya: ['#060d24', '#132554', '#27427e', '#0f1d44', '#050a1a'] }
const roof = (cx, w, h, by) => `<path d="M${cx - w * .5} ${by}v${-h * .32}l${-w * .16} 0q${w * .28} ${-h * .05} ${w * .34} ${-h * .22}l${-w * .07} 0q${w * .22} ${-h * .05} ${w * .26} ${-h * .2}l${-w * .05} 0q${w * .16} ${-h * .06} ${w * .18} ${-h * .22}q${w * .02} ${h * .16} ${w * .18} ${h * .22}l${-w * .05} 0q${w * .04} ${h * .15} ${w * .26} ${h * .2}l${-w * .07} 0q${w * .06} ${h * .17} ${w * .34} ${h * .22}l${-w * .16} 0v${h * .32}z"/>`
const path = Array.from({ length: 37 }, (_, i) => { const a = Math.PI * (1 - i / 36); return `<circle cx="${f(233 + 208 * Math.cos(a))}" cy="${f(262 - 208 * Math.sin(a))}" r="2" fill="#fff" opacity=".5"/>` }).join('')
for (const [k, c] of Object.entries(SKIES)) {
  const stars = k === 'isya' || k === 'subuh' ? Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 97 + 31) % 466}" cy="${(i * 53 + 17) % (k === 'isya' ? 250 : 120)}" r="${i % 5 ? 1.5 : 2.6}" fill="#fff" opacity="${.3 + (i % 4) * .15}"/>`).join('') : ''
  PIC['sky_' + k] = { w: 466, h: 300, svg: `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".72" stop-color="${c[1]}"/><stop offset=".97" stop-color="${c[2]}"/></linearGradient></defs><rect width="466" height="300" fill="url(#g)"/>${stars}${path}` }
  PIC['land_' + k] = { w: 466, h: 236, svg: `<g transform="translate(0 -230)"><path d="M0 268Q90 244 190 264T360 250T466 264V466H0Z" fill="${c[3]}"/><g fill="${c[4]}">${roof(396, 66, 62, 286)}<path d="M0 286Q120 268 250 284T466 274V466H0Z"/></g></g>` }
}
PIC.sun = { w: 84, h: 84, svg: '<circle cx="42" cy="42" r="40" fill="#fff" opacity=".22"/><circle cx="42" cy="42" r="25" fill="#fff3b8"/>' }
PIC.sun_low = { w: 84, h: 84, svg: '<circle cx="42" cy="42" r="40" fill="#ffd27a" opacity=".25"/><circle cx="42" cy="42" r="25" fill="#ffd27a"/>' }
PIC.moon = { w: 84, h: 84, svg: '<mask id="m"><rect width="84" height="84" fill="#fff"/><circle cx="52" cy="36" r="19" fill="#000"/></mask><circle cx="42" cy="42" r="23" fill="#fdf3d2" mask="url(#m)"/>' }
PIC.dot_done = { w: 26, h: 26, svg: '<circle cx="13" cy="13" r="11" fill="#fff"/><path d="M7.5 13l4 4.5 7-8.5" fill="none" stroke="#0c5c45" stroke-width="3.4"/>' }
PIC.dot_open = { w: 26, h: 26, svg: '<circle cx="13" cy="13" r="9" fill="none" stroke="#fff" stroke-width="4"/>' }
PIC.dot_ahead = { w: 26, h: 26, svg: '<circle cx="13" cy="13" r="5" fill="#fff" opacity=".65"/>' }
PIC.dot_missed = { w: 26, h: 26, svg: '<path d="M4 13h18" stroke="#ff6a4d" stroke-width="6" stroke-linecap="round"/>' }
PIC.icon = { w: 124, h: 124, svg: `<clipPath id="i"><circle cx="62" cy="62" r="62"/></clipPath><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#26689b"/><stop offset=".75" stop-color="#f6cf85"/></linearGradient></defs><g clip-path="url(#i)"><rect width="124" height="124" fill="url(#g)"/><circle cx="62" cy="42" r="17" fill="#fff3b8"/><g fill="#1c2b1a">${roof(62, 50, 46, 98)}<path d="M0 94Q40 86 62 92T124 90V124H0Z"/></g></g>` }
// Big lettering, white with a soft dark edge so it reads on every sky
const SHADE = '#0b1c33'
const WORDS = ['Subuh', 'Dhuha', 'Dzuhur', 'Jumat', 'Ashar', 'Maghrib', 'Isya', 'Tahajud', 'Done', 'Not yet', 'Test', 'Hello'], DIGITS = [...'0123456789', ':']

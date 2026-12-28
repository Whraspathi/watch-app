// The tide's pictures, from the approved spec page. PIC[name] = {w, h, svg}. render.mjs turns them into PNGs.
const INK = '#15233a', CREAM = '#fff6e2', PIC = {}
const wave = (y, amp, n) => { let p = `M-10 ${y}`; const st = 486 / n; for (let i = 0; i < n; i++) p += `q${st / 2} ${amp} ${st} 0`; return p }
const SKY = {
  dawn: { sky: ['#5d93b8', '#f6cfae'], hill: '#7fa9bd', sun: [410, 224, 28, '#e8543a'] },
  day: { sky: ['#4c9cc4', '#d9ecec'], hill: '#7fa9bd', sun: [404, 134, 26, '#e8543a'] },
  dusk: { sky: ['#ef8a5c', '#fbdca4'], hill: '#a65a5b', sun: [410, 236, 28, '#c92d1c'] },
  night: { sky: ['#10254a', '#35558c'], hill: '#21406b', sun: [400, 128, 24, '#fff0c4'] },
}
for (const [k, s] of Object.entries(SKY)) {
  const stars = k === 'night' ? [[90, 120], [120, 178], [60, 200], [400, 190], [150, 66], [318, 58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" fill="#fff"/>`).join('') : ''
  PIC['sky_' + k] = { w: 466, h: 256, svg: `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${s.sky[0]}"/><stop offset="1" stop-color="${s.sky[1]}"/></linearGradient></defs><rect width="466" height="262" fill="url(#g)"/>${stars}<circle cx="${s.sun[0]}" cy="${s.sun[1]}" r="${s.sun[2]}" fill="${s.sun[3]}"/><path d="M-10 262q50-46 104-34t66 34zM330 262q40-32 74-24t80 24z" fill="${s.hill}"/>` }
}
for (const [k, c] of Object.entries({ day: '#ecd2a0', dusk: '#e2b184', night: '#8d7f72' })) PIC['sand_' + k] = { w: 466, h: 214, svg: `<rect width="466" height="214" fill="${c}"/>` }
// The sea slides under the sky. Its shoreline sits at y = 226.
for (const [k, deep, mid, foam] of [['day', '#1b5f8f', '#3487b5', '#f4fbf8'], ['night', '#12406b', '#1f5c8f', '#c9dbe6']]) {
  let lines = ''
  for (let y = 8, i = 0; y < 214; y += 15 + i * 2.2, i++) lines += `<path d="${wave(y, -9 - i * 1.3, 12 - Math.min(6, i))}" fill="none" stroke="${i % 2 ? '#d8edf2' : mid}" stroke-width="${2.4 + i * 0.35}" stroke-linecap="round"${k === 'night' && i % 2 ? ' opacity=".7"' : ''}/>`
  const shore = 'Q400 240 340 223T180 226T-10 222'
  PIC['sea_' + k] = { w: 466, h: 244, svg: `<clipPath id="s"><path d="M-10-10h486V226${shore}Z"/></clipPath><path d="M-10-10h486V226${shore}Z" fill="${deep}"/><g clip-path="url(#s)">${lines}</g><path d="M476 226${shore}" fill="none" stroke="${foam}" stroke-width="9"/>` }
}
const BOAT = `<path d="M4 4V-92" stroke="${INK}" stroke-width="6"/><path d="M12-88Q74-58 62-12H12Z" fill="#fbf0d6" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M12-62Q52-52 67-40M12-37H67" stroke="${INK}" stroke-width="2" fill="none"/><path d="M36-60C42-48 50-42 50-33A14 13 0 0 1 22-33C22-42 30-48 36-60Z" fill="#d8432a"/><path d="M-4-80L-40-12H-4Z" fill="#f3dcae" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-92-10Q-60-2 0-2T96-14Q82 30 48 32H-50Q-80 28-92-10Z" fill="#a24d2c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-84 6Q0 18 88 3" stroke="#f3dcae" stroke-width="4" fill="none"/>`
PIC.boat = { w: 210, h: 146, svg: `<g transform="translate(103 102) rotate(-2)">${BOAT}</g><path d="M8 ${128}q12 10 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0" fill="none" stroke="#e6f4f5" stroke-width="5" stroke-linecap="round"/>` }
PIC.boat_dry = { w: 210, h: 156, svg: `<ellipse cx="108" cy="142" rx="96" ry="9" fill="#000" opacity=".16"/><g transform="translate(103 106) rotate(9)">${BOAT}</g>` }
PIC.crab = { w: 72, h: 50, svg: `<g transform="translate(36 28)" stroke="${INK}" stroke-width="3"><path d="M-20 4l-12 8M-16 10l-9 10M20 4l12 8M16 10l9 10M-16-6q-12-6-10-18M16-6q12-6 10-18" fill="none"/><ellipse rx="21" ry="14" fill="#e2502f"/><path d="M-7-12v-8M7-12v-8"/></g>` }
PIC.rock = { w: 66, h: 34, svg: `<path d="M5 28q4-24 30-22t26 22z" fill="#7d8a90" stroke="${INK}" stroke-width="3"/>` }
const D = `font-family="Dela Gothic One"`
PIC.btn_drank = { w: 164, h: 62, svg: `<rect width="164" height="62" rx="31" fill="#d8432a"/><text x="82" y="42" text-anchor="middle" font-family="Zen Kaku Gothic New" font-weight="900" font-size="31" fill="${CREAM}">Drank</text>` }
PIC.btn_drank_p = { w: 164, h: 62, svg: PIC.btn_drank.svg.replace('#d8432a', '#a02e1b') }
PIC.btn_undo = { w: 164, h: 62, svg: PIC.btn_drank.svg.replace('#d8432a', INK).replace('Drank', 'Undo') }
const BELL = (c) => `<g stroke="${c}" stroke-width="6" stroke-linecap="round"><path d="M18 30h24M18 20v20M42 20v20"/><path d="M11 25v10M49 25v10"/></g>`
PIC.btn_train = { w: 60, h: 60, svg: `<circle cx="30" cy="30" r="30" fill="${CREAM}"/>${BELL(INK)}` }
PIC.btn_train_on = { w: 60, h: 60, svg: `<circle cx="30" cy="30" r="30" fill="${INK}"/>${BELL('#ffd35c')}` }
PIC.btn_more = { w: 60, h: 60, svg: `<circle cx="30" cy="30" r="30" fill="${CREAM}"/>${[17, 30, 43].map((x) => `<circle cx="${x}" cy="30" r="4.5" fill="${INK}"/>`).join('')}` }
PIC.icon = { w: 124, h: 124, svg: `<circle cx="62" cy="62" r="62" fill="#4c9cc4"/><clipPath id="i"><circle cx="62" cy="62" r="62"/></clipPath><g clip-path="url(#i)"><circle cx="94" cy="34" r="11" fill="#e8543a"/><g transform="translate(60 78) scale(.52)">${BOAT}</g><path d="M-6 92q14 10 28 0t28 0t28 0t28 0t28 0V130H-6Z" fill="#1b5f8f" stroke="#f4fbf8" stroke-width="4"/></g>` }
// Big lettering: ink on day skies, cream at night
const STYLE = { d: [INK, '#e4f1ef'], k: [INK, '#ffe3b0'], n: [CREAM, '#10254a'] }
const TEXTS = { big: [90, '0123456789'.split('')], mid: [60, [...'0123456789', ':', 'AM', 'PM', 'Drink', 'Paused', 'Done']] }

// node art/render.mjs: writes assets/default.r/*.png and lib/glyphs.js. Needs @sparticuz/chromium and puppeteer-core in the folder it runs from.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const need = createRequire(process.env.TOOLS || process.cwd() + '/x.js')
const chromium = (await import(need.resolve('@sparticuz/chromium'))).default, pp = (await import(need.resolve('puppeteer-core'))).default
const root = new URL('..', import.meta.url).pathname, out = root + 'assets/default.r/'
mkdirSync(out + 'img', { recursive: true })
const b = await pp.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' }), p = await b.newPage()
await p.setContent('<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@900&display=block" rel="stylesheet"><body style="margin:0;background:none">', { waitUntil: 'networkidle0' })
await p.evaluate(() => Promise.all([document.fonts.load('60px "Dela Gothic One"', 'Drink 0123'), document.fonts.load('900 30px "Zen Kaku Gothic New"', 'Drank Undo')]))
await p.addScriptTag({ content: readFileSync(root + 'art/draw.js', 'utf8') + ';Object.assign(window,{PIC,STYLE,TEXTS})' })
const names = await p.evaluate(() => Object.keys(PIC))
const shot = async (name, w, h, svg) => {
  await p.evaluate((w, h, svg) => { document.body.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block">${svg}</svg>` }, w, h, svg)
  await p.screenshot({ path: name === 'icon' ? out + 'icon.png' : out + 'img/' + name + '.png', omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } })
}
for (const n of names) { const { w, h, svg } = await p.evaluate((n) => PIC[n], n); await shot(n, w, h, svg) }
const GLYPH = {}
const { STYLE, TEXTS } = await p.evaluate(() => ({ STYLE, TEXTS }))
for (const [size, [px, list]] of Object.entries(TEXTS)) for (const s of list) {
  const adv = await p.evaluate((s, px) => { const c = document.createElement('canvas').getContext('2d'); c.font = `${px}px "Dela Gothic One"`; return c.measureText(s).width }, s, px)
  const id = `${size}_${s === ':' ? 'colon' : s}`, w = Math.ceil(adv) + 14, h = Math.round(px * 1.12)
  GLYPH[id] = { w, a: Math.round(adv), h }
  for (const [k, [fill, halo]] of Object.entries(STYLE)) await shot(`${id}_${k}`, w, h, `<text x="7" y="${Math.round(px * 0.93)}" font-family="Dela Gothic One" font-size="${px}" fill="${fill}" stroke="${halo}" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${s}</text>`)
}
writeFileSync(root + 'lib/glyphs.js', '// Written by art/render.mjs: picture width, letter width and height of each big glyph\nexport const GLYPH = ' + JSON.stringify(GLYPH) + '\n')
await b.close()

// node art/render.mjs: writes assets/default/*.png and lib/glyphs.js. Needs @sparticuz/chromium and puppeteer-core in the folder it runs from.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const need = createRequire(process.env.TOOLS || process.cwd() + '/x.js')
const chromium = (await import(need.resolve('@sparticuz/chromium'))).default, pp = (await import(need.resolve('puppeteer-core'))).default
const root = new URL('..', import.meta.url).pathname, out = root + 'assets/default/'
mkdirSync(out + 'img', { recursive: true })
const b = await pp.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' }), p = await b.newPage()
await p.setContent('<link href="https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@700&display=block" rel="stylesheet"><body style="margin:0;background:none">', { waitUntil: 'networkidle0' })
if (!(await p.evaluate(() => document.fonts.load('700 60px "Reem Kufi"', 'Subuh 0123').then((l) => l.length)))) throw new Error('the lettering did not load')
await p.addScriptTag({ content: readFileSync(root + 'art/draw.js', 'utf8') + ';Object.assign(window,{PIC,WORDS,DIGITS,SHADE})' })
const shot = async (name, w, h, svg) => {
  await p.evaluate((w, h, svg) => { document.body.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block">${svg}</svg>` }, w, h, svg)
  await p.screenshot({ path: name === 'icon' ? out + 'icon.png' : out + 'img/' + name + '.png', omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } })
}
for (const n of await p.evaluate(() => Object.keys(PIC))) { const { w, h, svg } = await p.evaluate((n) => PIC[n], n); await shot(n, w, h, svg) }
const GLYPH = {}, { WORDS, DIGITS, SHADE } = await p.evaluate(() => ({ WORDS, DIGITS, SHADE }))
for (const s of [...WORDS, ...DIGITS]) {
  const px = s.length > 6 ? 66 : 74, adv = await p.evaluate((s, px) => { const c = document.createElement('canvas').getContext('2d'); c.font = `700 ${px}px "Reem Kufi"`; return c.measureText(s).width }, s, px)
  const id = s === ':' ? 'colon' : s.replace(' ', '_'), w = Math.ceil(adv) + 14, h = 100
  GLYPH[id] = { w, a: Math.round(adv), h }
  await shot('t_' + id, w, h, `<text x="7" y="72" font-family="Reem Kufi" font-weight="700" font-size="${px}" fill="#fff" stroke="${SHADE}" stroke-opacity=".38" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${s}</text>`)
}
writeFileSync(root + 'lib/glyphs.js', '// Written by art/render.mjs: picture width, letter width and height of each big word and digit\nexport const GLYPH = ' + JSON.stringify(GLYPH) + '\n')
await b.close()

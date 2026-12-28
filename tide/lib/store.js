// Saving. Two files take turns, each with a serial number and a checksum, so a cut-off write never loses the older copy.
// Only the page writes. The background check only reads, because the watch forbids it to write while the screen is on.
import { openSync, writeSync, closeSync, readFileSync, statSync, O_RDWR, O_CREAT, O_TRUNC } from '@zos/fs'

const FILES = ['data://tide_a.json', 'data://tide_b.json']
const sum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000007; return h }
function read(path) {
  try {
    if (!statSync({ path })) return null
    const box = JSON.parse(readFileSync({ path, options: { encoding: 'utf8' } }))
    return sum(box.body) === box.sum ? { serial: box.serial, rec: JSON.parse(box.body) } : null
  } catch (e) { return null }
}
const newest = () => { const [a, b] = FILES.map(read); return !a ? b : !b ? a : a.serial > b.serial ? a : b }
export const load = () => { const x = newest(); return x ? x.rec : null }
export function save(rec) {
  const x = newest(), serial = x ? x.serial + 1 : 1, body = JSON.stringify(rec)
  const b = Buffer.from(JSON.stringify({ serial, body, sum: sum(body) }))
  let fd = null
  try {
    fd = openSync({ path: FILES[serial % 2], flag: O_RDWR | O_CREAT | O_TRUNC })
    return writeSync({ fd, buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }) > 0
  } catch (e) { return false } finally { if (fd !== null) try { closeSync({ fd }) } catch (e) {} }
}

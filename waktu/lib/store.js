// Saving. Two files take turns, each with a serial number and a checksum, so a cut-off write never loses the older copy.
// Pages write the record. The background check may write only while the screen is off, and keeps to its own small file.
import { openSync, writeSync, closeSync, readFileSync, statSync, O_RDWR, O_CREAT, O_TRUNC } from '@zos/fs'
import { fill, blank } from './day.js'

const sum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000007; return h }
function read(path) {
  try {
    if (!statSync({ path })) return null
    const box = JSON.parse(readFileSync({ path, options: { encoding: 'utf8' } }))
    return sum(box.body) === box.sum ? { serial: box.serial, rec: JSON.parse(box.body) } : null
  } catch (e) { return null }
}
const names = (k) => ['data://waktu_' + k + '_a.json', 'data://waktu_' + k + '_b.json']
function newest(k) { const [a, b] = names(k).map(read); return !a ? b : !b ? a : a.serial > b.serial ? a : b }
function write(k, rec) {
  const x = newest(k), serial = x ? x.serial + 1 : 1, body = JSON.stringify(rec)
  const b = Buffer.from(JSON.stringify({ serial, body, sum: sum(body) }))
  let fd = null
  try {
    fd = openSync({ path: names(k)[serial % 2], flag: O_RDWR | O_CREAT | O_TRUNC })
    return writeSync({ fd, buffer: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }) > 0
  } catch (e) { return false } finally { if (fd !== null) try { closeSync({ fd }) } catch (e) {} }
}
// The trip lives in the check's own file. A page that finds the place answers with a later "fixed" time.
export function load() {
  const x = newest('rec'), rec = x ? fill(x.rec) : blank(), c = newest('trip')
  rec.trip = c && c.rec && c.rec.trip && c.rec.since > rec.fixed ? c.rec.trip : null
  return rec
}
export const readBook = () => { const x = newest('alarms'); return (x && x.rec) || {} }
export const saveBook = (book) => write('alarms', book)
export const save = (rec) => write('rec', Object.assign({}, rec, { trip: null }))
export const saveTrip = (trip, since) => write('trip', { trip, since })

// Exactly one repeating wake-up, on the five-minute marks. It survives a restart, and opening the app repairs it.
import { set, cancel, getAllAlarms, REPEAT_MINUTE } from '@zos/alarm'
import { RULES } from './rules.js'

export function keepAlarm() {
  const all = getAllAlarms() || []
  if (all.length === 1) return all[0]
  all.forEach((id) => cancel(id))
  const step = RULES.check * 60, time = (Math.floor(Date.now() / 1000 / step) + 1) * step + 2
  return set({ url: 'app-service/check', time, repeat_type: REPEAT_MINUTE, repeat_period: RULES.check, store: true })
}

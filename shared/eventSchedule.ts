export const resetAt = Date.parse('2026-12-15T17:00:00+09:00')
export const opensAt = Date.parse('2026-12-15T18:00:00+09:00')
export const closesAt = Date.parse('2026-12-19T00:00:00+09:00')

export function eventPhase(now: number) {
  if (now < resetAt) return 'rehearsal'
  if (now < opensAt) return 'preparing'
  return now < closesAt ? 'open' : 'closed'
}

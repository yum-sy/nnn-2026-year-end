export const opensAt = Date.parse('2026-12-15T18:00:00+09:00')
export const closesAt = Date.parse('2026-12-19T00:00:00+09:00')

export function eventPhase(now: number) {
  if (now < opensAt) return 'rehearsal'
  return now < closesAt ? 'open' : 'closed'
}

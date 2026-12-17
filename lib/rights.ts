function toDate(epochSeconds: unknown, iso: unknown): Date | null {
  if (epochSeconds) return new Date(Number(epochSeconds) * 1000)
  if (iso) {
    const d = new Date(String(iso))
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

export const adStartDate = (info: any): Date | null => toDate(info?.startDate, info?.startDateString)
export const adEndDate = (info: any): Date | null => toDate(info?.endDate, info?.endDateString)

/** One stretch the ad was seen live. end: null = still live. ISO strings so Firestore stores them as-is. */
export type Run = { start: string; end: string | null }

/**
 * Meta keeps no pause history, so we record live stretches ourselves each time fresh ad info arrives.
 * `checkedAt` is when runs were last updated: a resume we missed is assumed to start right after it,
 * so pauses we didn't observe can overcount but never undercount rights used.
 */
export function updateRuns(runs: Run[] | null | undefined, info: any, checkedAt?: string | null, now = new Date()): Run[] {
  const prev = runs ?? []
  if (typeof info?.isActive !== 'boolean') return prev
  const start = adStartDate(info)
  const end = adEndDate(info)
  if (!prev.length) {
    // First sight: Meta's own dates are all the history there is
    if (!start) return prev
    return [{ start: start.toISOString(), end: info.isActive ? null : (end ?? now).toISOString() }]
  }
  const last = prev[prev.length - 1]
  if (info.isActive && last.end) return [...prev, { start: checkedAt ?? now.toISOString(), end: null }]
  if (!info.isActive && !last.end) {
    const stop = end && end >= new Date(last.start) ? end : now
    return [...prev.slice(0, -1), { ...last, end: stop.toISOString() }]
  }
  return prev
}

/** Stored runs, or ones derived from the ad info for ads saved before runs existed. */
export const runsFor = (ad: { runs?: Run[] | null }, info: any): Run[] => (ad.runs?.length ? ad.runs : updateRuns(null, info))

const istDay = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/** Distinct IST calendar days covered by any run of any ad: overlapping ads count a day once. */
export function activeDays(runs: Run[], now = Date.now()): number {
  const days = new Set<string>()
  for (const r of runs) {
    const from = new Date(r.start).getTime()
    const to = r.end ? new Date(r.end).getTime() : now
    if (Number.isNaN(from) || Number.isNaN(to)) continue
    for (let t = from; t <= to; t += 3_600_000 * 6) days.add(istDay(t)) // 6h steps never skip a day
    days.add(istDay(to))
  }
  return days.size
}

/** Rights are counted in days the ads actually ran: pausing stops the clock. */
export function rightsStatus(totalDays: number | null | undefined, runs: Run[], now = Date.now()) {
  if (!totalDays || !runs.length) return null
  const used = activeDays(runs, now)
  const remaining = totalDays - used
  return { used, remaining, exceeded: remaining < 0 }
}


/** One sentence on where the rights count stands. Today is already in `used` while an ad is live. */
export function rightsNote(totalDays: number, used: number, live: boolean, now = Date.now()): string {
  const left = totalDays - used
  if (left < 0) return `Ads have run ${-left} ${left === -1 ? 'day' : 'days'} past the rights period.${live ? ' An ad is still live.' : ''}`
  if (live) {
    const end = new Date(now + left * 86_400_000).toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', year: 'numeric' })
    return `If an ad stays live every day, rights end on ${end}.`
  }
  return used ? 'The count is paused because no ad is live.' : 'Days start counting when an ad goes live.'
}

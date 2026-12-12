const MS_PER_DAY = 86_400_000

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

/** Earliest of the ads' start dates and the stored first-seen start, so a relaunch never resets the clock. */
export function firstUseDate(infos: any[], storedFirstSeen?: string | null): Date | null {
  const times = infos.map(adStartDate).concat(toDate(null, storedFirstSeen)).filter((d): d is Date => d !== null).map(d => d.getTime())
  return times.length ? new Date(Math.min(...times)) : null
}

/** Rights are calendar days from first use: pausing an ad does not stop the clock. */
export function rightsStatus(totalDays: number | null | undefined, firstUse: Date | null, now = Date.now()) {
  if (!totalDays || !firstUse) return null
  const elapsed = Math.max(0, Math.round((now - firstUse.getTime()) / MS_PER_DAY))
  const remaining = totalDays - elapsed
  return { remaining, exceeded: remaining < 0, expiresAt: new Date(firstUse.getTime() + totalDays * MS_PER_DAY) }
}

export const fmtDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

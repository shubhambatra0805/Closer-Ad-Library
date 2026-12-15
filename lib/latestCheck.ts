// Where a query's check against the brand's live ads stands. Pure, so it can be tested without Firestore.
export type CheckPhase = 'checking' | 'matched' | 'no_match' | 'partial' | 'failed' | 'unavailable'
// Saved on the query as latest_check
export type LatestCheck = { phase: CheckPhase; startedAt: string; checkedAt?: string | null; newBrand?: boolean }

const STALE_MS = 10 * 60 * 1000 // same limit as ads-fetcher-v2: no progress for this long means it died

// `restart` means another video's match ended the shared run before this one was answered
export function checkPhase(run: any, pendingAds: number, matched: boolean, now: number): CheckPhase | 'restart' {
  if (matched) return 'matched'
  if (!run) return 'failed'
  const ms = (v: any) => (typeof v?.toMillis === 'function' ? v.toMillis() : Number(v ?? 0))
  if (run.status === 'running') return now - ms(run.heartbeatAt) < STALE_MS ? 'checking' : 'failed'
  if (run.status === 'stopped') return 'restart'
  if (run.status !== 'done' && run.status !== 'partial') return 'failed'
  // All pages are read, but the last ads may still be processing
  if (pendingAds > 0 && now - ms(run.finishedAt) < STALE_MS) return 'checking'
  return run.status === 'done' ? 'no_match' : 'partial'
}

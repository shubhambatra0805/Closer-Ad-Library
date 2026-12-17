import { runPool } from './pool'
import type { Run } from './rights'

type CheckableAd = { id: string, queryId?: string, liveAdInfo?: any, runs?: Run[] | null, lastFetched?: any }

/** Fetches each ad's live status and saves it. `updated` maps old ad -> new ad; ads that fail are left out and keep their last saved data. */
export async function checkLiveAds<T extends CheckableAd>(ads: T[]) {
  const token = await (await import('./firebaseClient')).getIdToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }

  // The same ad can be tracked under several videos: fetch it once, save it to each
  const copiesById = new Map<string, T[]>()
  ads.forEach(ad => copiesById.set(ad.id, [...(copiesById.get(ad.id) ?? []), ad]))

  const updated = new Map<T, T>()
  let failed = 0
  await runPool([...copiesById], 5, async ([adId, copies]) => {
    try {
      const resp = await fetch(`/api/ad/${encodeURIComponent(adId)}`)
      if (!resp.ok) throw new Error(`Ad lookup failed (${resp.status})`)
      const liveAdInfo = (await resp.json())?.adInfo
      if (typeof liveAdInfo?.isActive !== 'boolean') throw new Error('Reply has no live status')

      const saved = await Promise.all(copies.map(async ad => {
        const saveResp = await fetch(`/api/queries/${encodeURIComponent(ad.queryId!)}/track`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ adId, liveAdInfo })
        })
        if (!saveResp.ok) return false
        const { runs } = await saveResp.json()
        updated.set(ad, { ...ad, liveAdInfo, runs, lastFetched: new Date().toISOString() })
        return true
      }))
      if (saved.includes(false)) throw new Error('Could not save live status')
    } catch (err) {
      console.error('[checkLiveAds] Error checking ad:', adId, err)
      failed++
    }
  })
  return { updated, failed, total: copiesById.size }
}

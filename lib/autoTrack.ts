import { FieldValue } from '@google-cloud/firestore'
import { updateRuns } from './rights'

// Adds every confirmed match of a query to its tracked_ads subcollection, once per query.
// Calls this server's own /api/ad/[id] route for ad details, on a fixed local address:
// an origin taken from the request's Host header would let a caller point the fetch anywhere.
// `ads` is the subcollection the caller already read (ad ID -> data); ads saved here are added to it.
// `cookie` is forwarded so the auth middleware doesn't redirect the internal call to /login.
const SELF_ORIGIN = process.env.INTERNAL_ORIGIN || `http://127.0.0.1:${process.env.PORT || 3000}`

export async function autoTrackConfirmed(queryRef: any, queryData: any, ads: Map<string, any>, cookie: string | null) {
  if (!queryData) return
  const results: any[] = queryData.response?.results ?? []
  const confirmed = results.filter(r => r?.confirmed_match && r?.ad_id)
  const adIds = [...new Set(confirmed.map(r => String(r.ad_id)))]

  for (const adId of adIds) {
    const ex = ads.get(adId)
    // Retry only auto-tracked ads saved without details; never re-add ads after the first run.
    const needsDetails = ex?.autoTracked && !ex?.adInfo
    if (queryData.auto_tracked ? !needsDetails : !!ex && !needsDetails) continue
    let adInfo: any = null
    try {
      const resp = await fetch(`${SELF_ORIGIN}/api/ad/${encodeURIComponent(adId)}`, { headers: cookie ? { cookie } : {}, redirect: 'manual' })
      if (resp.ok) adInfo = (await resp.json())?.adInfo ?? null
    } catch (e) {
      console.warn('autoTrack: ad info fetch failed for', adId, e)
    }
    const videos = adInfo?.snapshot?.videos
    const preview = Array.isArray(videos) ? videos.find((v: any) => v?.video_preview_image_url)?.video_preview_image_url ?? null : null
    const saved = {
      adId,
      adInfo,
      preview,
      // Keep the ad visible in the UI even if ad info could not be fetched.
      adUrl: confirmed.find(r => String(r.ad_id) === adId)?.ad_url ?? null,
      isEmpty: false,
      autoTracked: true,
      addedAt: ex?.addedAt ?? new Date().toISOString(),
      lastFetched: adInfo ? new Date().toISOString() : null,
      liveAdInfo: adInfo,
      runs: updateRuns(ex?.runs, adInfo, ex?.runsCheckedAt),
      runsCheckedAt: new Date().toISOString(),
    }
    await queryRef.collection('tracked_ads').doc(adId).set(saved)
    ads.set(adId, saved)
  }

  if (queryData.auto_tracked) return
  const update: any = { auto_tracked: true }
  if (adIds.length) update.tracked_ads = FieldValue.arrayUnion(...adIds)
  await queryRef.update(update)
}

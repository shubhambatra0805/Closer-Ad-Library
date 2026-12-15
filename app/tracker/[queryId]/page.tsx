"use client"
import React, { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Button from '../../../components/ui/Button'
import Badge from '../../../components/ui/Badge'
import Card from '../../../components/ui/Card'
import Skeleton from '../../../components/ui/Skeleton'
import EmptyState from '../../../components/ui/EmptyState'
import PageHeader, { BackLink } from '../../../components/ui/PageHeader'
import StatStrip, { StatCell } from '../../../components/ui/StatStrip'
import SafeImage from '../../../components/ui/SafeImage'
import AdRow, { AdRowHeader } from '../../../components/ui/AdRow'
import { RefreshIcon, VideoIcon } from '../../../components/ui/Icons'
import { useToast } from '../../../components/ui/Toast'
import Spinner from '../../../components/Spinner'
import type { LatestCheck } from '../../../lib/latestCheck'
import { adStartDate as getAdStartDate, adEndDate, rightsStatus, runsFor, type Run } from '../../../lib/rights'

type TrackerAd = {
  id: string
  url?: string | null
  days?: number | null
  addedAt?: any
  adInfo?: any
  preview?: string | null
  queryId?: string
  pageId?: string | null
  liveAdInfo?: any
  lastFetched?: any
  autoTracked?: boolean
  runs?: Run[] | null
}

// What to show while there are no tracked ads. "No match" is only said once the brand's live ads were checked.
function checkMessage(check: (LatestCheck & { newAds?: number }) | null): { title: string, description: string } {
  const when = check?.checkedAt ? new Date(check.checkedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null
  const progress = check?.newAds ? ` ${check.newAds} new ${check.newAds === 1 ? 'ad' : 'ads'} found so far.` : ''
  switch (check?.phase) {
    case 'no_match': return { title: 'No matching ad found', description: `We checked this brand's active video ads in India${when ? ` on ${when}` : ''}. Click Refresh to check again.` }
    case 'partial': return { title: 'No match so far', description: "We could only check some of this brand's ads, so a match may still exist. Try Refresh later." }
    case 'failed': return { title: "Couldn't check the latest ads", description: "There's no match in our saved ads, but we couldn't load this brand's newest ones." }
    case 'unavailable': return { title: 'No match in our saved ads', description: "Checking this brand's newest ads isn't available right now." }
    default: return check?.newBrand
      ? { title: "Fetching this brand's ads", description: `This is a new brand, so it can take several minutes. You can leave this page and come back.${progress}` }
      : { title: 'Checking the latest ads', description: `There's no match in our saved ads, so we're checking this brand's newest ones. This can take several minutes.${progress}` }
  }
}

export default function QueryDetailPage(): React.ReactElement {
  const router = useRouter()
  const toast = useToast()
  const params = useParams()
  const queryId = decodeURIComponent(params.queryId as string)

  const [ads, setAds] = useState<TrackerAd[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pageId, setPageId] = useState<string | null>(null)
  const [brandName, setBrandName] = useState<string | null>(null)
  const [phashes, setPhashes] = useState<any>(null)
  const [days, setDays] = useState<number | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [check, setCheck] = useState<(LatestCheck & { newAds?: number }) | null>(null)
  const checking = check?.phase === 'checking'
  const polling = checking && !!check?.startedAt
  // Every ad's live stretches together: a day counts once even if several ads ran on it
  const rights = rightsStatus(days, ads.flatMap(a => runsFor(a, a.liveAdInfo || a.adInfo)))
  const queryRightsRemaining = rights?.remaining ?? null

  useEffect(() => {
    loadAds()
  }, [queryId])

  const callCheck = async (method: 'GET' | 'POST') => {
    const token = await (await import('../../../lib/firebaseClient')).getIdToken()
    const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}/check-latest`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (res.status === 401) window.location.href = '/login'
    if (!res.ok) throw new Error(`Latest ads check failed (${res.status})`)
    return res.json()
  }

  const startCheck = async () => {
    setCheck({ phase: 'checking', startedAt: '' }) // no startedAt: not saved yet, so polling would read the previous result
    try {
      const started = await callCheck('POST')
      if (started.phase === 'matched') await loadAds()
      else setCheck(started)
    } catch (e) {
      console.error('[QueryDetail] Could not start latest ads check', e)
      setCheck({ phase: 'failed', startedAt: new Date().toISOString() })
    }
  }

  // Compare again while the brand's live ads arrive. Every comparison reads all of the brand's ads, so slow down after 5 minutes.
  useEffect(() => {
    if (!polling) return
    let stopped = false
    let timer: number | undefined
    let errors = 0
    const started = Date.now()
    const poll = async () => {
      try {
        const next = await callCheck('GET')
        if (stopped) return
        errors = 0
        if (next.phase === 'matched') { await loadAds(); return }
        setCheck(next)
        if (next.phase !== 'checking') return
      } catch (e) {
        if (stopped) return
        console.warn('[QueryDetail] Latest ads check poll failed', e)
        if (++errors >= 5) { setCheck(c => c && { ...c, phase: 'failed' }); return }
      }
      timer = window.setTimeout(poll, Date.now() - started < 5 * 60_000 ? 15_000 : 60_000)
    }
    timer = window.setTimeout(poll, 3_000)
    return () => { stopped = true; window.clearTimeout(timer) }
  }, [queryId, polling])

  const loadAds = async (): Promise<boolean> => {
    setLoading(true)
    setError(null)
    try {
      const tokenModule = await import('../../../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {}

      // Fetch specific query from new API
      const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}`, { headers })
      if (res.status === 401) { window.location.href = '/login'; return }
      if (res.status === 404) throw new Error("This video doesn't exist or was deleted.")
      if (!res.ok) throw new Error(await res.text())
      const query = await res.json()

      // DEV ONLY: Show raw JSON response
      if (process.env.NODE_ENV === 'development') {
        console.log('[DEV] Raw query response:', JSON.stringify(query, null, 2))
        // Store raw response in state for rendering
        ;(window as any).__devQueryResponse = query
      }

      // Extract tracked ads and metadata
      const trackedAds = query.tracked_ads ?? []
      // Keep any non-empty ad with an id: auto-tracked matches are saved before their details are fetched
      const realAds = trackedAds.filter((ad: any) => !ad.isEmpty && (ad.adId || ad.id))
      
      // A confirmed match has the same frames as the uploaded video, so its thumbnail works as a preview without RapidAPI.
      const queryThumb = query.response?.thumbnail_url || query.thumbnail_url || null
      const queryAds: TrackerAd[] = realAds.map((ad: any) => ({
        id: ad.adId || ad.id,
        url: ad.url ?? ad.adUrl ?? null,
        days: query.days ?? null,
        addedAt: ad.addedAt ?? null,
        adInfo: ad.adInfo ?? null,
        preview: ad.preview ?? (ad.autoTracked || query.auto_tracked ? queryThumb : null),
        queryId: query.queryId,
        pageId: query.page_id ?? null,
        liveAdInfo: ad.liveAdInfo ?? null,
        lastFetched: ad.lastFetched ?? null,
        autoTracked: !!ad.autoTracked,
        runs: ad.runs ?? null
      }))

      // Extract phashes from query response
      // First try top-level phashes, then try extracting from first result's ref_phashes
      let queryPhashes = query.response?.phashes || query.response?.query_phashes || null

      if (!queryPhashes && query.response?.results?.length > 0) {
        // Extract ref_phashes from the first result as fallback
        const firstResult = query.response.results[0]
        if (firstResult?.ref_phashes) {
          queryPhashes = firstResult.ref_phashes
          console.log('[QueryDetail] Extracted phashes from first result:', queryPhashes)
        }
      }

      setAds(queryAds)
      if (queryAds.length) setCheck(null)
      // Matched but nothing tracked means saving the match failed: offer a retry instead of looping
      else if (query.latest_check) setCheck(query.latest_check.phase === 'matched' ? { ...query.latest_check, phase: 'failed' } : query.latest_check)
      else void startCheck()
      // Auto-tracked ads were just retried server-side by this same GET (lib/autoTrack.ts); refetching here doubled RapidAPI calls
      const missing = queryAds.filter(a => !a.adInfo && !a.liveAdInfo && !a.autoTracked)
      if (missing.length) void backfillDetails(missing, headers)
      setPhashes(queryPhashes)
      setDays(query.days ?? null)
      setPageId(query.page_id ?? null)
      setBrandName(query.brand?.name ?? null)
      setLastRefreshed(query.last_refreshed ?? query.last_queried ?? null)

      console.log('[QueryDetail] Loaded query:', queryId)
      console.log('[QueryDetail] Found', queryAds.length, 'ads')
      console.log('[QueryDetail] Phashes:', queryPhashes ? 'Found' : 'Not found', queryPhashes)
      console.log('[QueryDetail] Days:', query.days)
      console.log('[QueryDetail] PageId:', query.page_id)
      console.log('[QueryDetail] Full response object:', JSON.stringify(query.response, null, 2))
      return true
    } catch (e: any) {
      console.error('Failed to load ads', e)
      setError(e?.message?.startsWith('This video') ? e.message : "Couldn't load this video. Check your connection and refresh the page.")
      return false
    } finally {
      setLoading(false)
    }
  }

  // Auto-tracked ads are saved before their details exist; fetch them via /ad once, save, then reload.
  const backfillDetails = async (missing: TrackerAd[], authHeaders: Record<string, string>) => {
    let saved = 0
    let lastError: string | null = null
    await Promise.all(missing.map(async (ad) => {
      try {
        const r = await fetch(`/api/ad/${encodeURIComponent(ad.id)}`)
        const j = await r.json().catch(() => ({}))
        if (!r.ok || !j?.adInfo) { lastError = j?.message ?? `Ad details request failed (${r.status})`; return }
        const info = j.adInfo
        const preview = info?.snapshot?.videos?.find?.((v: any) => v.video_preview_image_url)?.video_preview_image_url ?? undefined
        const s = await fetch(`/api/queries/${encodeURIComponent(queryId)}/track`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', ...authHeaders },
          body: JSON.stringify({ adId: ad.id, liveAdInfo: info, adInfo: info, preview, isEmpty: false }),
        })
        if (s.ok) saved++
      } catch (e: any) {
        lastError = e?.message ?? 'Network error'
      }
    }))
    if (saved) await loadAds()
    if (lastError) toast({ tone: 'error', title: "Couldn't load ad details", message: lastError })
  }

  const handleRefresh = async () => {
    if (!phashes) {
      toast({ tone: 'error', title: "Couldn't refresh video", message: 'No face data found for this video.' })
      return
    }
    // Nothing tracked yet: check the brand's live ads, not just the saved ones
    if (ads.length === 0) { await startCheck(); return }

    setRefreshing(true)
    try {
      const tokenModule = await import('../../../lib/firebaseClient')
      const token = await tokenModule.getIdToken()

      // Use phashes to query for new matches
      const queryRes = await fetch('/api/query-phashes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          phashes,
          pageId,
          days,
          last_refreshed: lastRefreshed // Pass to GCP for filtering
        })
      })

      if (!queryRes.ok) {
        let errorMessage = 'Refresh failed. Please try again.'
        try {
          const errorText = await queryRes.text()
          let errorData: any
          try {
            errorData = JSON.parse(errorText)
          } catch {
            errorData = { detail: errorText }
          }

          const detail = errorData?.detail || errorData?.message || errorText || ''

          // Map specific error cases to user-friendly messages
          if (detail.includes('Failed to generate') && detail.includes('phashes')) {
            errorMessage = 'No faces found in video. Please upload a video with visible faces.'
          } else if (detail.includes('Face extraction failed')) {
            errorMessage = 'No faces found in video. Please upload a video with visible faces.'
          } else if (detail.includes('phashes must be a non-empty list')) {
            errorMessage = 'No faces found in video. Please upload a video with visible faces.'
          } else if (detail.includes('page_id is required')) {
            errorMessage = 'Brand name error. Please check your brand selection.'
          } else if (detail.includes('Query document') && detail.includes('not found')) {
            errorMessage = 'Query not found. Please try again.'
          } else if (detail.includes('Stored query missing')) {
            errorMessage = 'Query data incomplete. Please try again.'
          } else if (detail.includes('Failed to fetch stored query')) {
            errorMessage = 'Failed to fetch query data. Please try again.'
          }
        } catch {
          // If parsing fails, use default message
        }
        throw new Error(errorMessage)
      }

      const raw = await queryRes.json()
      const { normalizeCloudRunResults } = await import('../../../lib/normalizeCloudRun')
      const normalized = normalizeCloudRunResults(raw)
      const filtered = normalized.filter(r => typeof r.total_distance === 'number' && r.total_distance === 0)

      console.log('[QueryDetail] Found', filtered.length, 'new matches')

      // Update last_refreshed timestamp in query document
      const headers: Record<string,string> = {
        'content-type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }

      await fetch(`/api/queries/${encodeURIComponent(queryId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ update_refresh_time: true })
      })

      // Track new ads (will not duplicate existing ones due to .set() in track route)
      await Promise.all(filtered.map(async (r) => {
        try {
          // Fetch full ad data first
          const adResp = await fetch(`/api/ad/${encodeURIComponent(r.id)}`)
          let adInfo = null
          let preview = null

          if (adResp.ok) {
            const adJson = await adResp.json()
            adInfo = adJson?.adInfo ?? null
            preview = adInfo?.snapshot?.videos?.[0]?.video_preview_image_url ??
                     (Array.isArray(adInfo?.snapshot?.videos) ?
                      adInfo.snapshot.videos.find((v:any) => v.video_preview_image_url)?.video_preview_image_url : null)
          }

          await fetch(`/api/queries/${encodeURIComponent(queryId)}/track`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              adId: r.id,
              adInfo,
              preview,
              isEmpty: false
            })
          })
        } catch (err) {
          console.warn('[QueryDetail] Failed to track ad:', r.id, err)
        }
      }))

      // Reload ads
      const reloaded = await loadAds()
      toast(reloaded
        ? { tone: 'success', title: 'Video refreshed', message: filtered.length ? `Found ${filtered.length} matching ad${filtered.length === 1 ? '' : 's'}.` : 'No new ads found.' }
        : { tone: 'warning', title: 'Video refreshed', message: "New results were saved but the list couldn't reload. Refresh the page." })

    } catch (err: any) {
      console.error('[QueryDetail] Refresh failed:', err)
      toast({ tone: 'error', title: "Couldn't refresh video", message: err?.message || 'Please try again.' })
    } finally {
      setRefreshing(false)
    }
  }

  const backLink = <BackLink onClick={() => router.push('/tracker')}>Back to all videos</BackLink>

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl" aria-busy="true" aria-label="Loading">
        {backLink}
        <div className="mb-6 flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div><Skeleton className="mb-2 h-7 w-48" /><Skeleton className="h-4 w-72" /></div>
        </div>
        <Skeleton className="mb-6 h-32 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl">
        {backLink}
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </div>
    )
  }

  const devDetailsClass = 'rounded-xl bg-slate-50 shadow-concave p-3 text-xs'
  const devSummaryClass = 'cursor-pointer font-semibold text-slate-500 hover:text-slate-900'
  const devPreClass = 'mt-2 max-h-48 overflow-auto rounded-lg bg-white p-2 text-xs ring-1 ring-slate-200'
  const devResponse = process.env.NODE_ENV === 'development' ? (window as any).__devQueryResponse : null

  const rows = ads.map(ad => {
    // Use liveAdInfo if available, otherwise use adInfo
    const info = ad.liveAdInfo || ad.adInfo
    return {
      ad,
      pageName: info?.snapshot?.page_name ?? info?.snapshot?.current_page_name ?? info?.page_name ?? info?.pageName ?? '',
      pagePic: info?.snapshot?.page_profile_picture_url ?? info?.snapshot?.page_profile_image_url ?? '',
      start: getAdStartDate(info),
      end: adEndDate(info),
      caption: ([info?.snapshot?.title, info?.snapshot?.body?.text, info?.snapshot?.body].find(v => typeof v === 'string' && v.trim() && !v.includes('{{')) ?? null) as string | null,
      // shortcut: Meta ad data rarely carries the IG username, so @handle shows only when one of these fields exists
      handle: (info?.snapshot?.instagram_handle ?? info?.instagramHandle ?? info?.instagram_username ?? null) as string | null,
      isActive: typeof info?.isActive === 'boolean' ? info.isActive : null,
    }
  })
  const brand = rows.find(r => r.pageName)
  const activeCount = rows.filter(r => r.isActive).length
  const exceeded = rights?.exceeded ?? false
  const rightsProgress = queryRightsRemaining === null || !days ? null : exceeded ? 100 : (queryRightsRemaining / days) * 100

  return (
    <div className="mx-auto max-w-6xl">
      {backLink}

      <PageHeader
        avatar={
          <SafeImage
            src={brand?.pagePic}
            alt=""
            className="h-12 w-12 flex-shrink-0 rounded-full object-cover ring-2 ring-white shadow-glass-xs"
            fallback={<div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-slate-50 shadow-concave text-lg font-semibold text-primary-600">{brand ? brand.pageName.charAt(0).toUpperCase() : <VideoIcon className="h-5 w-5" />}</div>}
          />
        }
        title={brand?.pageName || 'Video details'}
        meta={<>
          {brandName && <span className="text-slate-500">Brand <span className="font-medium text-slate-700">{brandName}</span></span>}
        </>}
        actions={
          <Button
            onClick={handleRefresh}
            disabled={!phashes}
            loading={refreshing || checking}
            title={!phashes ? 'Phashes not found - cannot refresh' : 'Refresh to find new matches'}
          >
            {!refreshing && !checking && <RefreshIcon />}
            {checking ? 'Checking...' : refreshing ? 'Refreshing...' : !phashes ? 'Refresh unavailable' : 'Refresh'}
          </Button>
        }
      />

      <StatStrip>
        <StatCell label="Rights days" value={days ?? '—'} hint="Shared across all ads in this query" />
        <StatCell
          label="Rights remaining"
          value={queryRightsRemaining === null ? '—' : `${Math.abs(queryRightsRemaining)}d`}
          tone={queryRightsRemaining === null ? 'default' : exceeded ? 'danger' : 'success'}
          progress={rightsProgress}
          hint={!rights ? 'Counts days the ads are live' : `${rights.used} of ${days} days used · paused days don't count`}
        />
        <StatCell label="Ads tracked" value={ads.length} hint={`${activeCount} live · ${rows.filter(r => r.isActive === false).length} ended`} />
      </StatStrip>

      {ads.length === 0 ? (
        <div role="status">
          <EmptyState
            icon={!check || checking ? <Spinner size={24} /> : <VideoIcon className="h-6 w-6" />}
            {...checkMessage(check)}
            action={check?.phase === 'failed' ? <Button onClick={startCheck}>Try again</Button> : undefined}
          />
        </div>
      ) : (
        <Card>
          <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Tracked ads</h2>
            <Badge tone="brand">{ads.length} {ads.length === 1 ? 'ad' : 'ads'} tracked</Badge>
          </div>
          <AdRowHeader />
          {rows.map(({ ad, pageName, pagePic, start, end, caption, handle, isActive }) => (
            <AdRow key={ad.id} adId={ad.id} caption={caption} handle={handle} endDate={end} url={ad.url} preview={ad.preview} pageName={pageName || (ad.pageId ? `Page ${ad.pageId}` : '')} pagePic={pagePic} startDate={start} isActive={isActive}>
              {process.env.NODE_ENV === 'development' && (
                <details className={`mt-3 ${devDetailsClass}`}>
                  <summary className={devSummaryClass}>🔍 DEV: Raw Ad Data</summary>
                  <pre className={devPreClass}>{JSON.stringify(ad, null, 2)}</pre>
                </details>
              )}
            </AdRow>
          ))}
        </Card>
      )}

      {/* DEV ONLY: raw JSON response, kept out of the way at the bottom */}
      {devResponse && (
        <details className={`mt-6 ${devDetailsClass}`}>
          <summary className={devSummaryClass}>🔍 DEV: Raw JSON Response</summary>
          <pre className={`${devPreClass} !max-h-96`}>{JSON.stringify(devResponse, null, 2)}</pre>
        </details>
      )}
    </div>
  )
}

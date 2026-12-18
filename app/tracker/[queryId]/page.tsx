"use client"
import React, { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Button from '../../../components/ui/Button'
import Alert from '../../../components/ui/Alert'
import Badge from '../../../components/ui/Badge'
import Card from '../../../components/ui/Card'
import Skeleton from '../../../components/ui/Skeleton'
import EmptyState from '../../../components/ui/EmptyState'
import { BackLink } from '../../../components/ui/PageHeader'
import SafeImage from '../../../components/ui/SafeImage'
import AdRow, { AdRowHeader } from '../../../components/ui/AdRow'
import { EditRightsDialog, DeleteVideoDialog } from '../../../components/VideoDialogs'
import { EditIcon, RefreshIcon, TrashIcon, VideoIcon } from '../../../components/ui/Icons'
import PlatformIcons, { platformCounts } from '../../../components/ui/Platforms'
import { useToast } from '../../../components/ui/Toast'
import Spinner from '../../../components/Spinner'
import type { LatestCheck } from '../../../lib/latestCheck'
import { checkLiveAds } from '../../../lib/checkAds'
import { activeDays, adStartDate as getAdStartDate, adEndDate, rightsNote, runsFor, type Run } from '../../../lib/rights'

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
    case 'no_match': return { title: 'No matching ad found', description: `We checked this brand's active video ads in India${when ? ` on ${when}` : ''}. Ads that start later will show up when you check again.` }
    case 'partial': return { title: 'No match so far', description: "We could only check some of this brand's ads, so a match may still exist. Try again later." }
    case 'failed': return { title: "Couldn't check the latest ads", description: "There's no match in our saved ads, but we couldn't load this brand's newest ones." }
    case 'unavailable': return { title: 'No match in our saved ads', description: "Checking this brand's newest ads isn't available right now." }
    default: return check?.newBrand
      ? { title: "Fetching this brand's ads", description: `This is a new brand, so it can take several minutes. You can leave this page and come back.${progress}` }
      : { title: 'Checking the latest ads', description: `There's no match in our saved ads, so we're checking this brand's newest ones. This can take several minutes.${progress}` }
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const fmtDate = (d: string | number) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

function Fact({ label, children }: { label: string, children: React.ReactNode }) {
  return <div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 text-sm font-semibold text-slate-900">{children}</dd></div>
}

// The bar fills on load; its tip pulses only while an ad is live, because only then are days being used.
function RightsMeter({ days, used, live }: { days: number | null, used: number, live: boolean }) {
  if (!days) return <p className="text-sm text-slate-600">Rights period not set. Choose Edit rights to add one.</p>
  const left = days - used
  const over = left < 0
  const tone = over ? 'bg-red-500' : live ? 'bg-primary-500' : 'bg-slate-400'
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={`text-[28px] font-semibold leading-10 tracking-tight sm:text-[32px] ${over ? 'text-red-600' : 'text-slate-900'}`}>{over ? `${plural(-left, 'day')} over` : `${plural(left, 'day')} left`}</p>
        <p className="text-sm text-slate-500">{used} of {plural(days, 'day')} used</p>
      </div>
      <div role="meter" aria-label="Rights days used" aria-valuemin={0} aria-valuemax={days} aria-valuenow={Math.min(used, days)} aria-valuetext={`${used} of ${plural(days, 'day')} used`} className="my-3.5 h-2.5 rounded-full bg-slate-200/70">
        {used > 0 && (
          <div className={`animate-meter-fill relative h-full min-w-[18px] rounded-full transition-[width] duration-700 motion-reduce:transition-none ${tone}`} style={{ width: `${Math.min(100, (used / days) * 100)}%` }}>
            <span className={`absolute -top-1 right-0 flex h-[18px] w-[18px] items-center justify-center rounded-full ${tone}`}>
              {live && <span className={`absolute inset-0 animate-[ping_2.4s_cubic-bezier(0,0,0.2,1)_1s_infinite] rounded-full opacity-40 motion-reduce:hidden ${tone}`} />}
              <span className="relative h-2 w-2 rounded-full bg-[#fff]" />
            </span>
          </div>
        )}
      </div>
      <p className={`text-sm ${over ? 'text-red-700' : 'text-slate-600'}`}>{rightsNote(days, used, live)}</p>
    </div>
  )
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
  const [brandHandle, setBrandHandle] = useState<string | null>(null)
  const [phashes, setPhashes] = useState<any>(null)
  const [days, setDays] = useState<number | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null)
  const [thumbnail, setThumbnail] = useState<string | null>(null)
  const [createdAt, setCreatedAt] = useState<string | null>(null)
  const [finding, setFinding] = useState(false)
  const [checkingLive, setCheckingLive] = useState(false)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [check, setCheck] = useState<(LatestCheck & { newAds?: number }) | null>(null)
  const checking = check?.phase === 'checking'
  const polling = checking && !!check?.startedAt
  const busy = checking || checkingLive || finding
  // Every ad's live stretches together: a day counts once even if several ads ran on it
  const runs = ads.flatMap(a => runsFor(a, a.liveAdInfo || a.adInfo))
  const used = activeDays(runs)

  useEffect(() => {
    loadAds()
  }, [queryId])

  const callCheck = async (method: 'GET' | 'POST') => {
    const token = await (await import('../../../lib/firebaseClient')).getIdToken()
    const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}/check-latest`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (res.status === 401) window.location.replace('/login?reason=expired')
    if (!res.ok) throw new Error(`Latest ads check failed (${res.status})`)
    return res.json()
  }

  const startCheck = async () => {
    setCheck({ phase: 'checking', startedAt: '' }) // no startedAt: not saved yet, so polling would read the previous result
    try {
      const started = await callCheck('POST')
      if (started.phase === 'matched') await loadAds(true)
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
        if (next.phase === 'matched') { await loadAds(true); return }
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

  // quiet: keep the page on screen while reloading, and leave reporting a failure to the caller
  const loadAds = async (quiet = false): Promise<boolean> => {
    if (!quiet) setLoading(true)
    setError(null)
    try {
      const tokenModule = await import('../../../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {}

      // Fetch specific query from new API
      const res = await fetch(`/api/queries/${encodeURIComponent(queryId)}`, { headers })
      if (res.status === 401) { window.location.replace('/login?reason=expired'); return false }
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
      setThumbnail([query.thumbnail_url, query.response?.thumbnail_url].find(u => /^(data:image\/|https:\/\/)/.test(u ?? '')) ?? null)
      setCreatedAt(query.created_at ?? null)
      setPageId(query.page_id ?? null)
      setBrandName(query.brand?.name ?? null)
      setBrandHandle(query.brand?.ig_username ?? null)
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
      if (!quiet) setError(e?.message?.startsWith('This video') ? e.message : "Couldn't load this video. Check your connection and try again.")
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
    if (saved) await loadAds(true)
    if (lastError) toast({ tone: 'error', title: "Couldn't load ad details", message: lastError })
  }

  const handleCheckLive = async () => {
    setCheckingLive(true)
    try {
      const { updated, failed, total } = await checkLiveAds(ads)
      setAds(prev => prev.map(ad => updated.get(ad) ?? ad))
      if (failed === 0) {
        const live = [...updated.values()].filter(a => a.liveAdInfo.isActive).length
        toast({ tone: 'success', title: 'Live status checked', message: `${live} of ${plural(total, 'ad')} live.` })
      } else if (failed < total) {
        toast({ tone: 'warning', title: 'Live status partly checked', message: `${failed} of ${total} ads couldn't be checked. They show their last saved status.` })
      } else {
        toast({ tone: 'error', title: "Couldn't check live status", message: 'The page shows the last saved status. Try again.' })
      }
    } catch (err) {
      console.error('[QueryDetail] Live check failed:', err)
      toast({ tone: 'error', title: "Couldn't check live status", message: 'Check your connection and try again.' })
    } finally {
      setCheckingLive(false)
    }
  }

  const handleFindAds = async () => {
    setFinding(true)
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
        let errorMessage = 'Please try again.'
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
      const trackedIds = new Set(ads.map(a => a.id))
      const filtered = normalized.filter(r => typeof r.total_distance === 'number' && r.total_distance === 0 && !trackedIds.has(String(r.id)))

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

      // Track new ads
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
      const reloaded = await loadAds(true)
      toast(reloaded
        ? { tone: 'success', title: filtered.length ? `${plural(filtered.length, 'new ad')} found` : 'No new ads found', message: filtered.length ? 'Added to this video.' : 'You already track every ad we found.' }
        : { tone: 'warning', title: 'Search finished', message: "New results were saved but the list couldn't reload. Refresh the page." })

    } catch (err: any) {
      console.error('[QueryDetail] Finding new ads failed:', err)
      toast({ tone: 'error', title: "Couldn't search for new ads", message: err?.message || 'Please try again.' })
    } finally {
      setFinding(false)
    }
  }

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
  const title = rows.find(r => r.pageName)?.pageName || brandName || 'Video details'
  const platforms = platformCounts(ads)

  // Client page, so no metadata export: name the tab after the video instead of the generic app title
  const tabTitle = loading ? 'Video details' : error?.startsWith('This video') ? 'Video not found' : error ? 'Video details' : title
  useEffect(() => { document.title = `${tabTitle} | Closer Ad Library` }, [tabTitle])

  const backLink = <BackLink onClick={() => router.push('/tracker')}>Back to all videos</BackLink>

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl" aria-busy="true" aria-label="Loading">
        {backLink}
        <Card className="mb-6 grid grid-cols-[72px_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[152px_minmax(0,1fr)] sm:gap-8 sm:p-6">
          <Skeleton className="aspect-[9/16] w-full rounded-xl !bg-slate-200" />
          <div><Skeleton className="h-8 w-48 max-w-full !bg-slate-200" /><Skeleton className="mt-3 h-4 w-40 max-w-full !bg-slate-100" /><Skeleton className="mt-10 h-2.5 w-full rounded-full !bg-slate-100 max-sm:hidden" /></div>
        </Card>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl">
        {backLink}
        <Alert tone="error">
          <p>{error}</p>
          {!error.startsWith('This video') && <Button variant="outline" className="mt-3" onClick={() => loadAds()}>Try again</Button>}
        </Alert>
      </div>
    )
  }

  const devDetailsClass = 'rounded-xl bg-slate-50 shadow-concave p-3 text-xs'
  const devSummaryClass = 'cursor-pointer font-semibold text-slate-500 hover:text-slate-900'
  const devPreClass = 'mt-2 max-h-48 overflow-auto rounded-lg bg-white p-2 text-xs ring-1 ring-slate-200'
  const devResponse = process.env.NODE_ENV === 'development' ? (window as any).__devQueryResponse : null

  const liveCount = rows.filter(r => r.isActive).length
  const endedCount = rows.filter(r => r.isActive === false).length
  const live = liveCount > 0
  const adCounts = [liveCount && `${liveCount} live`, endedCount && `${endedCount} ended`, rows.length - liveCount - endedCount && `${rows.length - liveCount - endedCount} unknown`].filter(Boolean).join(', ')
  const firstLive = Math.min(...runs.map(r => Date.parse(r.start)).filter(Number.isFinite))
  const lastChecked = Math.max(0, ...ads.map(a => Date.parse(String(a.lastFetched ?? '')) || 0), Date.parse(check?.checkedAt ?? '') || 0)
  const noThumb = <div className="flex h-full w-full items-center justify-center text-slate-400"><VideoIcon className="h-7 w-7" /></div>

  return (
    <div className="mx-auto max-w-6xl">
      {backLink}

      {/* On phones the info wrappers dissolve (contents) so buttons and the meter use the full card width */}
      <Card className="mb-6 grid grid-cols-[72px_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[152px_minmax(0,1fr)] sm:gap-8 sm:p-6">
        <div className="aspect-[9/16] w-full self-start overflow-hidden rounded-xl bg-slate-100">
          <SafeImage src={thumbnail} alt="Tracked video" className="h-full w-full object-cover"
            fallback={<SafeImage src={ads.find(a => a.preview)?.preview} alt="Tracked video" className="h-full w-full object-cover" fallback={noThumb} />} />
        </div>
        <div className="contents sm:flex sm:min-w-0 sm:flex-col">
          <div className="contents sm:flex sm:flex-wrap sm:items-start sm:justify-between sm:gap-4">
            <div className="min-w-0 self-center">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 [overflow-wrap:anywhere]">{title}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {liveCount + endedCount > 0 && <Badge tone={live ? 'concave' : 'concaveMuted'} dot>{live ? 'Live' : 'Ended'}</Badge>}
                {/* The page picture in ad data is the creator's, so the brand gets a plain text link */}
                {pageId
                  ? <span>Brand <a href={`https://www.facebook.com/${pageId}`} target="_blank" rel="noopener noreferrer" className="rounded font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40">{brandName || 'page'}</a></span>
                  : brandName && brandName !== title && <span>Brand <span className="font-medium text-slate-700">{brandName}</span></span>}
                {brandHandle && <a href={`https://www.instagram.com/${brandHandle}/`} target="_blank" rel="noopener noreferrer" className="rounded font-medium text-primary-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40">@{brandHandle}</a>}
                {lastChecked > 0 && <span>Checked {new Date(lastChecked).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>}
              </div>
            </div>
            <div className="col-span-2 flex flex-wrap gap-2">
              <Button className="max-sm:w-full" onClick={ads.length ? handleCheckLive : startCheck} disabled={busy} loading={checkingLive || checking}>
                {!checkingLive && !checking && <RefreshIcon />}
                {checkingLive || checking ? 'Checking...' : ads.length ? 'Check live status' : 'Check for ads'}
              </Button>
              <Button variant="outline" className="max-sm:flex-1" onClick={() => setDialog('edit')} disabled={checkingLive || finding}><EditIcon />Edit rights</Button>
              <Button variant="outline" className="!text-red-600 hover:!bg-red-50 max-sm:flex-1" onClick={() => setDialog('delete')} disabled={checkingLive || finding}><TrashIcon />Delete</Button>
            </div>
          </div>

          <div className="col-span-2 mt-2 sm:mt-auto sm:pt-7"><RightsMeter days={days} used={used} live={live} /></div>

          <dl className="col-span-2 mt-2 grid grid-cols-2 gap-4 border-t border-slate-200/70 pt-5 sm:mt-6 lg:grid-cols-5">
            <Fact label="Rights period">{days ? plural(days, 'day') : 'Not set'}</Fact>
            <Fact label="First live">{Number.isFinite(firstLive) ? fmtDate(firstLive) : ads.length ? 'Unknown' : 'Not yet'}</Fact>
            <Fact label="Tracked ads">{adCounts || 'None'}</Fact>
            <Fact label="Runs on">{platforms.total ? <span className="mt-1 block"><PlatformIcons {...platforms} /></span> : ads.length ? 'Unknown' : 'Not yet'}</Fact>
            <Fact label="Added">{createdAt ? fmtDate(createdAt) : 'Unknown'}</Fact>
          </dl>
        </div>
      </Card>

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
          <h2 className="sr-only">Tracked ads</h2>
          <AdRowHeader />
          {rows.map(({ ad, pageName, pagePic, start, end, caption, handle, isActive }) => (
            <AdRow key={ad.id} adId={ad.id} caption={caption} handle={handle} endDate={end} url={ad.url} preview={ad.preview} pageName={pageName || (ad.pageId ? `Page ${ad.pageId}` : '')} pagePic={pagePic} startDate={start} daysLive={runsFor(ad, ad.liveAdInfo || ad.adInfo).length ? activeDays(runsFor(ad, ad.liveAdInfo || ad.adInfo)) : null} isActive={isActive}>
              {process.env.NODE_ENV === 'development' && (
                <details className={`mt-3 ${devDetailsClass}`}>
                  <summary className={devSummaryClass}>🔍 DEV: Raw Ad Data</summary>
                  <pre className={devPreClass}>{JSON.stringify(ad, null, 2)}</pre>
                </details>
              )}
            </AdRow>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200/70 px-4 py-2.5 text-sm text-slate-500 sm:px-6">
            {phashes ? <>
              <span>Is this video running in another ad?</span>
              <button type="button" onClick={handleFindAds} disabled={busy} className="inline-flex items-center gap-2 rounded-md py-1 font-medium text-primary-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50">
                {finding && <Spinner className="h-4 w-4" />}{finding ? 'Finding new ads...' : 'Find new ads'}
              </button>
            </> : <span className="py-1">This video has no face data, so we can't search for new ads.</span>}
          </div>
        </Card>
      )}

      {/* DEV ONLY: raw JSON response, kept out of the way at the bottom */}
      {devResponse && (
        <details className={`mt-6 ${devDetailsClass}`}>
          <summary className={devSummaryClass}>🔍 DEV: Raw JSON Response</summary>
          <pre className={`${devPreClass} !max-h-96`}>{JSON.stringify(devResponse, null, 2)}</pre>
        </details>
      )}

      {dialog === 'edit' && (
        <EditRightsDialog queryId={queryId} days={days} used={used} live={live} onClose={() => setDialog(null)} onSaved={d => { setDays(d); setDialog(null) }} />
      )}
      {dialog === 'delete' && (
        <DeleteVideoDialog queryId={queryId} totalAds={ads.length} onClose={() => setDialog(null)} onDeleted={() => router.push('/tracker')} />
      )}
    </div>
  )
}

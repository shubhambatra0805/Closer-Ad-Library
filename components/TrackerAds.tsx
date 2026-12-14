"use client"
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from './ui/Button'
import Badge from './ui/Badge'
import Card from './ui/Card'
import Dialog from './ui/Dialog'
import Skeleton from './ui/Skeleton'
import EmptyState from './ui/EmptyState'
import { useToast } from './ui/Toast'
import { rightsStatus, runsFor, type Run } from '../lib/rights'
import { EditIcon, RefreshIcon, TrashIcon, VideoIcon, ClockIcon, InfoIcon, ArrowRightIcon } from './ui/Icons'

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
  runs?: Run[] | null
  queryThumbnail?: string | null
}

type QueryGroup = {
  queryId: string
  pageId: string | null
  brandName?: string | null
  ads: TrackerAd[]
  totalAds: number
  queryThumbnail?: string | null
  phashes?: any
  days?: number | null
  createdAt?: string | null
  lastRefreshed?: string | null
  stats?: {
    isActive: boolean | null
    rightsRemaining: number | null
    hasExceeded: boolean
    totalAds: number
  }
}

export default function TrackerAds(): React.ReactElement {
  const [queries, setQueries] = useState<QueryGroup[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshingQuery, setRefreshingQuery] = useState<string | null>(null)
  const [deletingQuery, setDeletingQuery] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<QueryGroup | null>(null)
  const [editingQuery, setEditingQuery] = useState<QueryGroup | null>(null)
  const [editDays, setEditDays] = useState<number>(30)
  const [savingDays, setSavingDays] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'live' | 'exceeded' | 'ended'>('all')
  const [sort, setSort] = useState<'newest' | 'rights' | 'ads'>('newest')
  const router = useRouter()
  const toast = useToast()

  const loadData = async (): Promise<boolean> => {
    setLoading(true)
    setError(null)
    try {
      const tokenModule = await import('../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {}
      const res = await fetch('/api/queries', { headers })
      // Expired session: send the user to sign in again instead of showing an error
      if (res.status === 401) { window.location.href = '/login'; return false }
      if (!res.ok) throw new Error(await res.text())
      const json = await res.json()
      const items = json.items ?? []
      
      console.log('[TrackerAds] Loaded queries from API:', items.length, 'queries')
      
      // Convert queries to QueryGroup format
      const queryGroups: QueryGroup[] = items.map((query: any) => {
        const trackedAds = query.tracked_ads ?? []
        
        // Filter out empty placeholder ads and any tracked docs that contain no useful data
        // (no adInfo, no preview, and no liveAdInfo). This prevents showing empty skeletons
        // for newly-created queries where some results have no remote details yet.
        const realAds = trackedAds.filter((ad: any) => !ad.isEmpty && (ad.adId || ad.id))
        
        console.log('[TrackerAds] Processing query:', query.id, 'tracked ads (filtered):', realAds.length)
        
        return {
          queryId: query.id,
          pageId: query.page_id || null,
          brandName: query.brand?.name || realAds.map((a: any) => { const i = a.liveAdInfo ?? a.adInfo; return i?.snapshot?.page_name ?? i?.page_name }).find(Boolean) || null,
          ads: realAds.map((ad: any) => ({
            id: ad.adId || ad.id,
            url: ad.url ?? null,
            days: query.days ?? null,
            addedAt: ad.addedAt ?? null,
            adInfo: ad.adInfo ?? null,
            preview: ad.preview ?? null,
            queryId: query.id,
            pageId: query.page_id || null,
            liveAdInfo: ad.liveAdInfo ?? null,
            lastFetched: ad.lastFetched ?? null,
            runs: ad.runs ?? null
          })),
          totalAds: realAds.length,
          queryThumbnail: query.thumbnail_url || null,
          phashes: query.response?.phashes || query.response?.query_phashes || 
                   (query.response?.results?.[0]?.ref_phashes) || null,
          days: query.days ?? null,
          createdAt: query.last_queried || query.createdAt || null,
          lastRefreshed: query.last_refreshed || query.last_queried || query.createdAt || null
        }
      })
      
      // Calculate stats from stored data
      const groupsWithStats = queryGroups.map(query => ({
        ...query,
        stats: calculateQueryStats(query)
      }))
      
      setQueries(groupsWithStats)
      return true
    } catch (e: any) {
      console.error('Failed to load tracker ads', e)
      setError("Couldn't load your tracked videos. Check your connection and refresh the page.")
      return false
    } finally {
      setLoading(false)
    }
  }

  // Load on mount
  React.useEffect(() => {
    loadData()
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    const ok = await loadData()
    setRefreshing(false)
    toast(ok
      ? { tone: 'success', title: 'Videos refreshed', message: 'All tracked videos are up to date.' }
      : { tone: 'error', title: "Couldn't refresh videos", message: 'Check your connection and try again.' })
  }

  const handleRefreshQuery = async (query: QueryGroup, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click navigation
    setRefreshingQuery(query.queryId)
    let failed = 0
    
    try {
      const tokenModule = await import('../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      } : { 'Content-Type': 'application/json' }
      
      // Fetch live data for all ads in this query
      const updatedAds = await Promise.all(query.ads.map(async (ad) => {
        try {
          const resp = await fetch(`/api/ad/${encodeURIComponent(ad.id)}`)
          if (!resp.ok) {
            console.warn('[TrackerAds] Failed to fetch live data for ad:', ad.id)
            failed++
            return ad
          }
          const json = await resp.json()
          const liveAdInfo = json?.adInfo ?? null
          const preview = liveAdInfo ? (liveAdInfo?.snapshot?.videos?.[0]?.video_preview_image_url || (Array.isArray(liveAdInfo?.snapshot?.videos) ? liveAdInfo.snapshot.videos.find((v:any) => v.video_preview_image_url)?.video_preview_image_url : null)) : null
          
          // Update Firestore with live data using new API — send adInfo + preview so server can merge non-null fields
          const saveResp = await fetch(`/api/queries/${encodeURIComponent(query.queryId)}/track`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ adId: ad.id, liveAdInfo, adInfo: liveAdInfo ?? undefined, preview: preview ?? undefined, isEmpty: false })
          })
          if (!saveResp.ok) failed++
          
          return { ...ad, liveAdInfo }
        } catch (err) {
          console.error('[TrackerAds] Error fetching live data for ad:', ad.id, err)
          failed++
          return ad
        }
      }))
      
      // Update the query with new live data and recalculate stats
      setQueries(prev => prev ? prev.map(q => {
        if (q.queryId === query.queryId) {
          const updatedQuery = { ...q, ads: updatedAds }
          return {
            ...updatedQuery,
            stats: calculateQueryStats(updatedQuery)
          }
        }
        return q
      }) : null)
      
      if (failed === 0) {
        toast({ tone: 'success', title: 'Video refreshed', message: `${query.totalAds} ad${query.totalAds === 1 ? '' : 's'} updated with the latest data.` })
      } else if (failed < query.ads.length) {
        toast({ tone: 'warning', title: 'Video partly refreshed', message: `${failed} of ${query.ads.length} ads couldn't be updated. Try again.` })
      } else {
        toast({ tone: 'error', title: "Couldn't refresh video", message: 'None of the ads could be updated. Try again.' })
      }
    } catch (err) {
      console.error('[TrackerAds] Error refreshing query:', err)
      toast({ tone: 'error', title: "Couldn't refresh video", message: 'Check your connection and try again.' })
    } finally {
      setRefreshingQuery(null)
    }
  }

  const handleDeleteQuery = async (query: QueryGroup) => {
    setDeletingQuery(query.queryId)
    
    try {
      const tokenModule = await import('../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {}
      
      const resp = await fetch(`/api/queries/${encodeURIComponent(query.queryId)}`, {
        method: 'DELETE',
        headers
      })
      
      if (!resp.ok) {
        throw new Error(await resp.text())
      }
      
      // Remove the query from the UI
      setQueries(prev => prev ? prev.filter(q => q.queryId !== query.queryId) : null)
      setConfirmDelete(null)
      toast({ tone: 'success', title: 'Video deleted', message: 'The video and its tracked ads have been removed.' })
    } catch (err) {
      console.error('[TrackerAds] Error deleting query:', err)
      toast({ tone: 'error', title: "Couldn't delete video", message: 'Please try again.' })
    } finally {
      setDeletingQuery(null)
    }
  }

  const handleEditQuery = (query: QueryGroup, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click navigation
    setEditingQuery(query)
    setEditDays(query.days ?? 30)
  }

  const handleSaveDays = async () => {
    if (!editingQuery) return
    
    setSavingDays(true)
    try {
      const tokenModule = await import('../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
      
      const resp = await fetch(`/api/queries/${encodeURIComponent(editingQuery.queryId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ days: editDays })
      })
      
      if (!resp.ok) {
        throw new Error(await resp.text())
      }
      
      // Update the query in the UI with new days value
      setQueries(prev => prev ? prev.map(q => {
        if (q.queryId === editingQuery.queryId) {
          // Update days in both query and all ads
          const updatedQuery = {
            ...q,
            days: editDays,
            ads: q.ads.map(ad => ({ ...ad, days: editDays }))
          }
          // Recalculate stats with updated data
          return {
            ...updatedQuery,
            stats: calculateQueryStats(updatedQuery)
          }
        }
        return q
      }) : null)
      
      setEditingQuery(null)
      toast({ tone: 'success', title: 'Rights period updated', message: `Usage rights set to ${editDays} day${editDays === 1 ? '' : 's'}.` })
    } catch (err) {
      console.error('[TrackerAds] Error updating days:', err)
      toast({ tone: 'error', title: "Couldn't update rights period", message: 'Please try again.' })
    } finally {
      setSavingDays(false)
    }
  }

  const calculateQueryStats = (query: QueryGroup) => {
    // null = no ad has reported a status yet, so we show no badge rather than a false "Inactive"
    let anyActive: boolean | null = null
    query.ads.forEach(ad => {
      const adInfo = ad.liveAdInfo || ad.adInfo
      if (typeof adInfo?.isActive === 'boolean') anyActive = anyActive === true || adInfo.isActive
    })
    // Same helper as the detail page, so card and detail always agree
    const rights = rightsStatus(query.days, query.ads.flatMap(ad => runsFor(ad, ad.liveAdInfo || ad.adInfo)))
    const rightsRemaining = rights?.remaining ?? null
    const hasExceeded = rights?.exceeded ?? false

    return { 
      isActive: anyActive, 
      rightsRemaining, 
      hasExceeded,
      totalAds: query.totalAds
    }
  }

  const header = (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tracked videos</h1>
        <p className="mt-1 text-sm text-slate-500">
          {queries ? `${queries.length} tracked video${queries.length === 1 ? '' : 's'}` : 'Your tracked videos and their ad rights'}
        </p>
      </div>
      {/* Empty state has its own CTA, so hide the header actions there */}
      {queries?.length !== 0 && (
        <div className="flex shrink-0 items-center gap-3">
          {queries && queries.length > 0 && (
            <Button variant="outline" onClick={handleRefresh} loading={refreshing}>
              {!refreshing && <RefreshIcon />}
              {refreshing ? 'Refreshing...' : 'Refresh All'}
            </Button>
          )}
          <Button onClick={() => router.push('/')}>Track new video</Button>
        </div>
      )}
    </div>
  )

  if (loading && !queries) {
    return (
      <div>
        {header}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
          {[0, 1, 2].map(i => (
            <Card key={i} className="flex h-full flex-col">
              {/* !bg overrides the shared Skeleton's white tint, which is invisible on white cards */}
              <div className="relative h-44 md:h-48">
                <Skeleton className="h-full w-full rounded-none !bg-slate-100" />
                <Skeleton className="absolute left-3 top-3 h-6 w-16 rounded-full !bg-slate-200" />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-3.5 w-2/5 !bg-slate-200" />
                  <Skeleton className="h-5 w-12 rounded-full !bg-slate-200" />
                </div>
                <Skeleton className="h-3 w-1/2 !bg-slate-100" />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-10 !bg-slate-100" />
                    <Skeleton className="h-5 w-24 rounded-full !bg-slate-200" />
                  </div>
                  <Skeleton className="h-1 w-full rounded-full !bg-slate-100" />
                </div>
                <Skeleton className="mt-auto h-9 w-full rounded-full !bg-slate-100" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div>
        {header}
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </div>
    )
  }

  const q = search.trim().toLowerCase()
  const visible = (queries ?? [])
    .filter(v => !q || [v.brandName, v.pageId, ...v.ads.map(a => a.id)].some(x => x?.toLowerCase().includes(q)))
    .filter(v => filter === 'all'
      || (filter === 'live' && v.stats?.isActive === true)
      || (filter === 'ended' && v.stats?.isActive === false)
      || (filter === 'exceeded' && !!v.stats?.hasExceeded))
    .sort((a, b) => sort === 'ads' ? b.totalAds - a.totalAds
      // fewest rights days left first; videos without rights data go last
      : sort === 'rights' ? (a.stats?.rightsRemaining ?? Infinity) - (b.stats?.rightsRemaining ?? Infinity)
      : (Date.parse(String(b.createdAt ?? '')) || 0) - (Date.parse(String(a.createdAt ?? '')) || 0))

  if (!queries || queries.length === 0) {
    return (
      <div>
        {header}
        <EmptyState
          icon={<VideoIcon className="h-6 w-6" />}
          title="No tracked videos yet"
          description="Add a video to see which ads use it and how many rights days are left."
          action={<Button onClick={() => router.push('/')}>Track new video</Button>}
        />
      </div>
    )
  }

  return (
    <div>
      {header}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by brand, page or ad ID"
          aria-label="Search tracked videos"
          className="h-9 min-w-0 flex-1 basis-60 rounded-full border border-slate-200 bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        />
        <select value={filter} onChange={e => setFilter(e.target.value as typeof filter)} aria-label="Filter by status" className="h-9 rounded-full border border-slate-200 bg-white px-3 text-sm">
          <option value="all">All videos</option>
          <option value="live">Live</option>
          <option value="exceeded">Rights exceeded</option>
          <option value="ended">Ended</option>
        </select>
        <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sort videos" className="h-9 rounded-full border border-slate-200 bg-white px-3 text-sm">
          <option value="newest">Newest first</option>
          <option value="rights">Fewest rights days left</option>
          <option value="ads">Most ads</option>
        </select>
      </div>

      {visible.length === 0 && (
        <EmptyState
          title="No videos match"
          description="Try a different search or status."
          action={<Button variant="outline" onClick={() => { setSearch(''); setFilter('all') }}>Clear filters</Button>}
        />
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((query) => {
          const stats = query.stats
          const isRefreshing = refreshingQuery === query.queryId
          const isDeleting = deletingQuery === query.queryId
          const busy = isRefreshing || isDeleting
          const totalDays = query.days ?? 0
          const usedPct = stats && stats.rightsRemaining !== null && totalDays > 0
            ? Math.min(100, Math.max(0, ((totalDays - stats.rightsRemaining) / totalDays) * 100))
            : null

          return (
            <Card
              key={query.queryId}
              className="group flex h-full flex-col cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-card"
              onClick={() => router.push(`/tracker/${encodeURIComponent(query.queryId)}`)}
            >
              <div className="relative h-44 bg-slate-100 md:h-48">
                {query.queryThumbnail ? (
                  <img src={query.queryThumbnail} alt="Query video thumbnail" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300">
                    <VideoIcon className="h-10 w-10" />
                  </div>
                )}

                {stats && stats.isActive !== null && (
                  <Badge tone={stats.isActive ? 'glass' : 'neutral'} dot className="absolute left-3 top-3">
                    {stats.isActive ? 'Live' : 'Ended'}
                  </Badge>
                )}

                {/* Always visible on touch; fades in on hover from md up */}
                <div className={`absolute right-3 top-3 flex gap-1.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 ${busy ? 'md:opacity-100' : ''}`}>
                  <Button variant="icon" onClick={(e) => handleEditQuery(query, e)} disabled={busy} title="Edit rights days" aria-label="Edit rights days">
                    <EditIcon />
                  </Button>
                  <Button variant="icon" onClick={(e) => handleRefreshQuery(query, e)} disabled={isDeleting} loading={isRefreshing} title="Refresh live status" aria-label="Refresh live status" className="text-primary-500">
                    <RefreshIcon />
                  </Button>
                  <Button variant="icon" onClick={(e) => { e.stopPropagation(); setConfirmDelete(query) }} disabled={isRefreshing} loading={isDeleting} title="Delete video" aria-label="Delete video" className="hover:!text-red-600">
                    <TrashIcon />
                  </Button>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-700">
                    {query.createdAt && (
                      <>
                        <ClockIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{new Date(query.createdAt).toLocaleString()}</span>
                      </>
                    )}
                    {query.lastRefreshed && query.lastRefreshed !== query.createdAt && (
                      // Tooltip instead of a second line, so every card body has the same height
                      <span
                        tabIndex={0}
                        aria-label={`Last refreshed: ${new Date(query.lastRefreshed).toLocaleString()}`}
                        onClick={(e) => e.stopPropagation()}
                        className="group/tip relative inline-flex shrink-0 rounded-full text-slate-400 outline-none hover:text-primary-500 focus-visible:text-primary-500"
                      >
                        <InfoIcon className="h-3.5 w-3.5" />
                        <span role="tooltip" className="pointer-events-none absolute bottom-full -right-2 z-20 mb-2 w-max max-w-[11rem] rounded-lg bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-glass backdrop-blur-md transition-opacity group-hover/tip:opacity-100 group-focus-visible/tip:opacity-100">
                          <span className="block text-white/60">Last refreshed</span>
                          {new Date(query.lastRefreshed).toLocaleString()}
                        </span>
                      </span>
                    )}
                  </div>
                  <Badge tone="brand" className="self-start">{query.totalAds} {query.totalAds === 1 ? 'ad' : 'ads'}</Badge>
                </div>

                {(query.brandName || query.pageId) && (
                  <div className="truncate text-sm font-medium text-slate-900" title={query.pageId ? `Page ${query.pageId}` : undefined}>
                    {query.brandName || `Page ${query.pageId}`}
                  </div>
                )}

                {stats && stats.rightsRemaining !== null && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Rights</span>
                      <Badge tone={stats.hasExceeded ? 'danger' : 'success'}>
                        {stats.hasExceeded ? `Exceeded ${Math.abs(stats.rightsRemaining)}d` : `${stats.rightsRemaining}d remaining`}
                      </Badge>
                    </div>
                    {usedPct !== null && (
                      <div className="h-1 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full rounded-full ${stats.hasExceeded ? 'bg-red-500' : 'bg-primary-500'}`} style={{ width: `${usedPct}%` }} />
                      </div>
                    )}
                  </div>
                )}

                <Button
                  variant="outline"
                  className="mt-auto w-full"
                  onClick={(e) => {
                    e.stopPropagation()
                    router.push(`/tracker/${encodeURIComponent(query.queryId)}`)
                  }}
                >
                  See full details <ArrowRightIcon />
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      <Dialog
        open={!!editingQuery}
        onClose={() => setEditingQuery(null)}
        title="Edit Rights Days"
        footer={<>
          <Button variant="ghost" onClick={() => setEditingQuery(null)} disabled={savingDays}>Cancel</Button>
          <Button onClick={handleSaveDays} disabled={editDays <= 0} loading={savingDays}>{savingDays ? 'Saving...' : 'Save'}</Button>
        </>}
      >
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Total Rights Days</label>
        <input
          type="number"
          min="1"
          value={editDays}
          onChange={(e) => setEditDays(parseInt(e.target.value) || 0)}
          className="h-10 w-full rounded-xl bg-white/60 shadow-pressed px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
          disabled={savingDays}
        />
        <p className="mt-1.5 text-xs text-slate-500">Number of days to search back for ads</p>
      </Dialog>

      <Dialog
        open={!!confirmDelete}
        onClose={() => { if (!deletingQuery) setConfirmDelete(null) }}
        title="Delete this video?"
        footer={<>
          <Button variant="ghost" onClick={() => setConfirmDelete(null)} disabled={!!deletingQuery}>Cancel</Button>
          <Button onClick={() => confirmDelete && handleDeleteQuery(confirmDelete)} loading={!!deletingQuery} className="!bg-red-600 hover:!bg-red-700 active:!bg-red-800">{deletingQuery ? 'Deleting...' : 'Delete'}</Button>
        </>}
      >
        <p className="text-sm text-slate-600">
          This will permanently remove the video and its {confirmDelete?.totalAds ?? 0} tracked ad{confirmDelete?.totalAds === 1 ? '' : 's'}. This can't be undone.
        </p>
      </Dialog>
    </div>
  )
}

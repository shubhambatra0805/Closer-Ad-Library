"use client"
import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Button from './ui/Button'
import Spinner from './Spinner'
import Badge from './ui/Badge'
import Card from './ui/Card'
import Skeleton from './ui/Skeleton'
import EmptyState from './ui/EmptyState'
import Alert from './ui/Alert'
import SafeImage from './ui/SafeImage'
import SegmentedControl from './ui/SegmentedControl'
import Dropdown, { ActionMenu } from './ui/Dropdown'
import Tooltip from './ui/Tooltip'
import { Input } from './ui/Field'
import { useToast } from './ui/Toast'
import { EditRightsDialog, DeleteVideoDialog } from './VideoDialogs'
import { checkLiveAds } from '../lib/checkAds'
import { activeDays, rightsStatus, runsFor, type Run } from '../lib/rights'
import { EditIcon, RefreshIcon, SearchIcon, TrashIcon, VideoIcon } from './ui/Icons'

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
  brandHandle?: string | null
  ads: TrackerAd[]
  totalAds: number
  queryThumbnail?: string | null
  phashes?: any
  days?: number | null
  createdAt?: string | null
  checking?: boolean
  stats?: {
    isActive: boolean | null
    rightsRemaining: number | null
    hasExceeded: boolean
    totalAds: number
  }
}

type Filter = 'all' | 'live' | 'exceeded' | 'ended'

const matchesFilter = (v: QueryGroup, filter: Filter) => filter === 'all'
  || (filter === 'live' && v.stats?.isActive === true)
  || (filter === 'ended' && v.stats?.isActive === false)
  || (filter === 'exceeded' && !!v.stats?.hasExceeded)

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

// Below xl: thumbnail beside name + menu, rights, then ads + status. From xl: one column per fact, lined up with RowHeader.
const ROW_GRID = 'grid grid-cols-[45px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 xl:grid-cols-[45px_minmax(0,1fr)_minmax(0,1.3fr)_150px_80px_32px] xl:gap-x-6'
const THUMB = 'row-span-3 h-20 w-[45px] self-start rounded-lg xl:row-span-1 xl:self-center'

function RowHeader() {
  return (
    <div className={`border-b border-slate-200/70 px-5 py-3 text-xs font-medium uppercase tracking-wide text-slate-500 max-xl:hidden ${ROW_GRID}`}>
      <span className="col-span-2">Video</span><span>Usage rights</span><span>Ads</span><span>Status</span><span />
    </div>
  )
}

function RightsMeter({ days, remaining }: { days?: number | null, remaining: number | null }) {
  if (!days) return <p className="text-sm text-slate-500">Rights period not set</p>
  const exceeded = remaining !== null && remaining < 0
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={`text-base font-semibold ${exceeded ? 'text-red-600' : 'text-slate-900'}`}>
          {remaining === null ? `${plural(days, 'day')} of rights` : exceeded ? `${plural(-remaining, 'day')} over` : `${plural(remaining, 'day')} left`}
        </span>
        <span className="text-xs text-slate-500">{remaining === null ? 'Counts only live days' : `${days - remaining} of ${days} used`}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        {remaining !== null && <div className={`animate-meter-fill h-full rounded-full ${exceeded ? 'bg-red-500' : 'bg-primary-500'}`} style={{ width: `${Math.min(100, ((days - remaining) / days) * 100)}%` }} />}
      </div>
    </div>
  )
}

// !bg overrides the shared Skeleton's white tint, which is invisible on white cards
function SkeletonRow() {
  return (
    <div className={`border-b border-slate-100 px-4 py-4 last:border-0 sm:px-5 ${ROW_GRID}`}>
      <Skeleton className={`${THUMB} !bg-slate-200`} />
      <div className="col-span-2 xl:col-span-1"><Skeleton className="h-4 w-40 max-w-full !bg-slate-200" /><Skeleton className="mt-2 h-3 w-28 !bg-slate-100" /></div>
      <div className="col-span-2 xl:col-span-1"><Skeleton className="h-4 w-24 !bg-slate-200" /><Skeleton className="mt-2.5 h-1.5 w-full rounded-full !bg-slate-100" /></div>
      <Skeleton className="h-4 w-20 !bg-slate-100" />
      <Skeleton className="h-5 w-14 rounded-full !bg-slate-100" />
    </div>
  )
}

export default function TrackerAds(): React.ReactElement {
  const [queries, setQueries] = useState<QueryGroup[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshingIds, setRefreshingIds] = useState<string[]>([])
  const [confirmDelete, setConfirmDelete] = useState<QueryGroup | null>(null)
  const [editingQuery, setEditingQuery] = useState<QueryGroup | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<'newest' | 'rights' | 'ads'>('newest')
  const router = useRouter()
  const toast = useToast()

  const loadData = async (): Promise<QueryGroup[] | null> => {
    setLoading(true)
    setError(null)
    try {
      const tokenModule = await import('../lib/firebaseClient')
      const token = await tokenModule.getIdToken()
      const headers: Record<string,string> = token ? { Authorization: `Bearer ${token}` } : {}
      const res = await fetch('/api/queries', { headers })
      // Expired session: send the user to sign in again instead of showing an error
      if (res.status === 401) { window.location.replace('/login?reason=expired'); return null }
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
          brandHandle: query.brand?.ig_username || null,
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
          createdAt: query.created_at || null,
          checking: query.latest_check?.phase === 'checking'
        }
      })
      
      // Calculate stats from stored data
      const groupsWithStats = queryGroups.map(query => ({
        ...query,
        stats: calculateQueryStats(query)
      }))
      
      setQueries(groupsWithStats)
      return groupsWithStats
    } catch (e: any) {
      console.error('Failed to load tracker ads', e)
      setError("Couldn't load your tracked videos. Check your connection and try again.")
      return null
    } finally {
      setLoading(false)
    }
  }

  // Load on mount
  React.useEffect(() => {
    loadData()
  }, [])

  const checkAds = async (groups: QueryGroup[]) => {
    const { updated, failed, total } = await checkLiveAds(groups.flatMap(g => g.ads))
    const checked = groups.map(g => {
      const group = { ...g, ads: g.ads.map(ad => updated.get(ad) ?? ad) }
      return { ...group, stats: calculateQueryStats(group) }
    })
    return { checked, failed, total }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      const groups = await loadData()
      if (!groups) {
        toast({ tone: 'error', title: "Couldn't reload the list", message: 'Check your connection and try again.' })
        return
      }
      const { checked, failed, total } = await checkAds(groups)
      setQueries(checked)
      if (failed === 0) {
        toast({ tone: 'success', title: 'List updated', message: total ? `Checked ${plural(total, 'ad')}.` : 'No tracked ads to check yet.' })
      } else if (failed < total) {
        toast({ tone: 'warning', title: 'List partly updated', message: `${failed} of ${total} ads couldn't be checked. They show their last saved status.` })
      } else {
        toast({ tone: 'error', title: "Couldn't check your ads", message: 'The list shows the last saved status. Try again.' })
      }
    } catch (err) {
      console.error('[TrackerAds] Error checking ads:', err)
      toast({ tone: 'error', title: "Couldn't check your ads", message: 'Check your connection and try again.' })
    } finally {
      setRefreshing(false)
    }
  }

  const handleRefreshQuery = async (query: QueryGroup) => {
    setRefreshingIds(ids => [...ids, query.queryId])
    try {
      const { checked: [updatedQuery], failed, total } = await checkAds([query])
      setQueries(prev => prev ? prev.map(q => q.queryId === query.queryId ? updatedQuery : q) : null)

      if (failed === 0) {
        toast({ tone: 'success', title: 'Video refreshed', message: `Checked ${plural(total, 'ad')}.` })
      } else if (failed < total) {
        toast({ tone: 'warning', title: 'Video partly refreshed', message: `${failed} of ${total} ads couldn't be updated. Try again.` })
      } else {
        toast({ tone: 'error', title: "Couldn't refresh video", message: 'None of the ads could be updated. Try again.' })
      }
    } catch (err) {
      console.error('[TrackerAds] Error refreshing query:', err)
      toast({ tone: 'error', title: "Couldn't refresh video", message: 'Check your connection and try again.' })
    } finally {
      setRefreshingIds(ids => ids.filter(id => id !== query.queryId))
    }
  }

  const handleDaysSaved = (queryId: string, days: number) => {
    setQueries(prev => prev ? prev.map(q => {
      if (q.queryId !== queryId) return q
      const updated = { ...q, days, ads: q.ads.map(ad => ({ ...ad, days })) }
      return { ...updated, stats: calculateQueryStats(updated) }
    }) : null)
    setEditingQuery(null)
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
          See which ads are live and how many rights days are left.
        </p>
      </div>
      {/* Empty state has its own CTA, so hide the header actions there */}
      {queries?.length !== 0 && (
        <div className="flex items-center gap-3">
          {queries && queries.length > 0 && (
            <button type="button" onClick={handleRefresh} disabled={refreshing || refreshingIds.length > 0}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50">
              {refreshing ? <Spinner className="h-4 w-4" /> : <RefreshIcon />}
              {refreshing ? 'Checking ads...' : 'Reload list'}
            </button>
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
        <Skeleton className="mb-5 h-10 w-full rounded-full !bg-slate-100" />
        <Card aria-busy="true" aria-label="Loading tracked videos">
          <RowHeader />
          {[0, 1, 2, 3].map(i => <SkeletonRow key={i} />)}
        </Card>
      </div>
    )
  }

  // A failed reload keeps the list on screen; the toast reports it
  if (error && !queries) {
    return (
      <div>
        {header}
        <Alert tone="error">
          <p>{error}</p>
          <Button variant="outline" className="mt-3" onClick={loadData}>Try again</Button>
        </Alert>
      </div>
    )
  }

  const q = search.trim().toLowerCase()
  const found = (queries ?? [])
    .filter(v => !q || [v.brandName, v.pageId, ...v.ads.map(a => a.id)].some(x => x?.toLowerCase().includes(q)))
  // Counts follow the search, so each tab says what clicking it will show
  const filterOptions = ([['all', 'All'], ['live', 'Live'], ['exceeded', 'Exceeded'], ['ended', 'Ended']] as [Filter, string][])
    .map(([value, label]) => ({ value, label: `${label} ${found.filter(v => matchesFilter(v, value)).length}` }))
  const visible = found
    .filter(v => matchesFilter(v, filter))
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
        <SegmentedControl<Filter> value={filter} onChange={setFilter} options={filterOptions} label="Filter by status" />
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
          <div className="min-w-0 flex-1">
            <Input
              type="search"
              icon={<SearchIcon />}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search videos"
              aria-label="Search tracked videos by brand, page or ad ID"
            />
          </div>
          <Dropdown<typeof sort>
            value={sort}
            onChange={setSort}
            label="Sort videos"
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'rights', label: 'Least rights left' },
              { value: 'ads', label: 'Most ads' },
            ]}
          />
        </div>
      </div>

      {visible.length === 0 && (
        <EmptyState
          title="No videos match"
          description="Try a different search or status."
          action={<Button variant="outline" onClick={() => { setSearch(''); setFilter('all') }}>Clear filters</Button>}
        />
      )}

      {visible.length > 0 && refreshing && (
        <Card aria-busy="true" aria-label="Checking live status of your ads">
          <RowHeader />
          {visible.map(v => <SkeletonRow key={v.queryId} />)}
        </Card>
      )}

      {visible.length > 0 && !refreshing && (
        <Card className="overflow-visible">
          <RowHeader />
          <ul>
            {visible.map((query) => {
              const stats = query.stats
              const isRefreshing = refreshingIds.includes(query.queryId)
              const name = query.brandName || (query.pageId ? `Page ${query.pageId}` : 'Untitled video')
              const lastChecked = Math.max(0, ...query.ads.map(a => Date.parse(String(a.lastFetched ?? '')) || 0))

              return (
                // The card doesn't clip (menus must overflow it), so the end rows round their own corners.
                // The name link covers the whole row, so click, keyboard and open-in-new-tab all work
                <li key={query.queryId} className={`relative border-b border-slate-100 px-4 py-4 transition-colors last:rounded-b-2xl last:border-0 hover:bg-white/60 max-xl:first:rounded-t-2xl has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-inset has-[a:focus-visible]:ring-primary-500 sm:px-5 ${ROW_GRID}`}>
                  <div className={`overflow-hidden bg-slate-100 ${THUMB}`}>
                    <SafeImage
                      src={query.queryThumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                      fallback={<div className="flex h-full w-full items-center justify-center text-slate-400"><VideoIcon className="h-5 w-5" /></div>}
                    />
                  </div>

                  <div className="min-w-0">
                    <Tooltip content={name}>
                      <Link href={`/tracker/${encodeURIComponent(query.queryId)}`} className="line-clamp-2 w-fit max-w-full text-base font-semibold text-slate-900 outline-none after:absolute after:inset-0">
                        {name}
                      </Link>
                    </Tooltip>
                    {(query.brandHandle || query.createdAt) && (
                      <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
                        {/* z-10 lifts the link above the row link that covers the whole row */}
                        {query.brandHandle && <a href={`https://www.instagram.com/${query.brandHandle}/`} target="_blank" rel="noopener noreferrer" className="relative z-10 rounded text-primary-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40">@{query.brandHandle}</a>}
                        {query.createdAt && <span>Added {new Date(query.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>}
                      </p>
                    )}
                  </div>

                  <div className="col-span-2 xl:col-span-1">
                    <RightsMeter days={query.days} remaining={stats?.rightsRemaining ?? null} />
                  </div>

                  <div className="min-w-0">
                    {query.totalAds === 0 ? (
                      <p className="text-sm text-slate-500">{query.checking ? 'Checking for ads...' : 'No matching ads yet'}</p>
                    ) : <>
                      <p className="text-sm font-semibold text-slate-900">{plural(query.totalAds, 'ad')}</p>
                      {lastChecked > 0 && <p className="mt-0.5 text-xs text-slate-500">Checked {new Date(lastChecked).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</p>}
                    </>}
                  </div>

                  <div>
                    {typeof stats?.isActive === 'boolean'
                      ? <Badge tone={stats.isActive ? 'concave' : 'concaveMuted'} dot>{stats.isActive ? 'Live' : 'Ended'}</Badge>
                      : <span className="text-sm text-slate-400"><span aria-hidden>—</span><span className="sr-only">Status unknown</span></span>}
                  </div>

                  {/* z-10 keeps the menu button above the row link; an open menu also has to cover the buttons in later rows */}
                  <div className="relative z-10 has-[[aria-expanded=true]]:z-20 max-xl:col-start-3 max-xl:row-start-1 max-xl:self-start max-xl:justify-self-end">
                    <ActionMenu
                      label={`Actions for ${name}`}
                      busy={isRefreshing}
                      actions={[
                        ...(query.totalAds > 0 ? [{ label: 'Check live status', icon: <RefreshIcon />, onSelect: () => handleRefreshQuery(query) }] : []),
                        { label: 'Edit rights period', icon: <EditIcon />, onSelect: () => setEditingQuery(query) },
                        { label: 'Delete video', icon: <TrashIcon />, onSelect: () => setConfirmDelete(query), danger: true },
                      ]}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {editingQuery && (
        <EditRightsDialog
          queryId={editingQuery.queryId}
          days={editingQuery.days}
          used={activeDays(editingQuery.ads.flatMap(ad => runsFor(ad, ad.liveAdInfo || ad.adInfo)))}
          live={!!editingQuery.stats?.isActive}
          onClose={() => setEditingQuery(null)}
          onSaved={days => handleDaysSaved(editingQuery.queryId, days)}
        />
      )}

      {confirmDelete && (
        <DeleteVideoDialog
          queryId={confirmDelete.queryId}
          totalAds={confirmDelete.totalAds}
          onClose={() => setConfirmDelete(null)}
          onDeleted={() => {
            setQueries(prev => prev ? prev.filter(q => q.queryId !== confirmDelete.queryId) : null)
            setConfirmDelete(null)
          }}
        />
      )}
    </div>
  )
}

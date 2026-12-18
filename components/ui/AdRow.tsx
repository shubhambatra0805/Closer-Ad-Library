import React from 'react'
import Badge from './Badge'
import SafeImage from './SafeImage'
import CopyableId from './CopyableId'
import Tooltip from './Tooltip'
import { VideoIcon, ExternalLinkIcon } from './Icons'

// Shared column template so the header and rows line up on desktop.
export const AD_ROW_GRID = 'xl:grid xl:grid-cols-[minmax(0,2.2fr)_minmax(0,1.3fr)_130px_80px_100px_32px] xl:items-center xl:gap-5'

export function AdRowHeader() {
  return (
    <div className={`hidden border-b border-slate-200/70 px-6 py-3 text-xs font-medium text-slate-500 ${AD_ROW_GRID}`}>
      <span>Creative</span><span>Creator</span><span>Running</span><span>Days live</span><span>Status</span><span />
    </div>
  )
}

type Props = {
  adId: string
  url?: string | null
  preview?: string | null
  caption?: string | null
  pageName: string
  handle?: string | null // Instagram username, shown as @handle only when known
  pagePic?: string | null
  startDate: Date | null
  endDate: Date | null
  daysLive: number | null // from lib/rights, so rows and the rights total always agree
  isActive: boolean | null // null = no ad data, status unknown
  children?: React.ReactNode // extra content under the row (dev panel)
}

const fmt = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })

export default function AdRow({ adId, url, preview, caption, pageName, handle, pagePic, startDate, endDate, daysLive, isActive, children }: Props) {
  const until = isActive === false ? endDate : null
  // Some saved ads have no url; every Meta ad ID opens in the Ad Library
  const link = url || (/^\d+$/.test(adId) ? `https://www.facebook.com/ads/library/?id=${adId}` : null)
  const status = <Badge tone={isActive ? 'concave' : 'concaveMuted'} dot>{isActive === null ? 'Unknown' : isActive ? 'Live' : 'Ended'}</Badge>
  const initial = (pageName || '?').charAt(0).toUpperCase()
  const shortId = adId.length > 12 ? `${adId.slice(0, 4)}…${adId.slice(-4)}` : adId

  return (
    <div className="border-b border-slate-100 px-4 py-4 last:border-0 sm:px-6 transition-colors hover:bg-white/60">
      <div className={`flex items-center gap-4 ${AD_ROW_GRID}`}>
        {/* Creative */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="group relative h-24 w-[54px] flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200/70">
            <SafeImage
              src={preview}
              alt={`${pageName || 'Ad'} preview`}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              fallback={<div className="flex h-full w-full items-center justify-center text-slate-400"><VideoIcon className="h-5 w-5" /></div>}
            />
          </div>
          <div className="min-w-0">
            <Tooltip content={caption}>
              <p className={`line-clamp-2 w-fit max-w-full text-sm font-medium ${caption ? 'text-slate-900' : 'italic text-slate-400'}`}>{caption || 'No caption'}</p>
            </Tooltip>
            <div className="mt-0.5 text-xs"><CopyableId label="Ad ID" value={adId} display={shortId} /></div>
            {/* Mobile: creator, dates and status under the caption */}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 xl:hidden">
              <span className="text-primary-600">{handle ? `@${handle}` : pageName || '—'}</span>
              <span>{startDate ? fmt(startDate) : '—'}{daysLive !== null && `, ${daysLive} ${daysLive === 1 ? 'day' : 'days'} live`}</span>
              {status}
            </div>
          </div>
        </div>

        {/* Creator */}
        <div className="hidden min-w-0 items-center gap-2.5 xl:flex">
          <SafeImage
            src={pagePic}
            alt=""
            className="h-8 w-8 flex-shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm"
            fallback={<div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-50 shadow-concave text-xs font-semibold text-primary-600">{initial}</div>}
          />
          <div className="min-w-0">
            {handle ? (
              <a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noopener noreferrer" className="block truncate text-sm font-medium text-primary-600 hover:underline">@{handle}</a>
            ) : (
              <p className="truncate text-sm font-medium text-slate-900">{pageName || '—'}</p>
            )}
            {handle && pageName && <p className="truncate text-xs text-slate-400">{pageName}</p>}
          </div>
        </div>

        {/* Running */}
        <div className="hidden text-sm text-slate-700 xl:block">
          <div>{startDate ? fmt(startDate) : '—'}</div>
          <div className="text-xs text-slate-400">{until ? `to ${fmt(until)}` : isActive ? 'Ongoing' : '—'}</div>
        </div>
        <div className="hidden text-sm font-semibold text-slate-900 xl:block">{daysLive ?? '—'}</div>
        <div className="hidden xl:block">{status}</div>
        <div className="flex-shrink-0">
          {link && (
            <Tooltip content="View in Ad Library">
              <a href={link} target="_blank" rel="noopener noreferrer" aria-label="View in Ad Library" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white hover:text-primary-600">
                <ExternalLinkIcon />
              </a>
            </Tooltip>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}

import React from 'react'
import Badge from './Badge'
import SafeImage from './SafeImage'
import { VideoIcon, ExternalLinkIcon } from './Icons'

// Shared column template so the header and rows line up on desktop.
export const AD_ROW_GRID = 'lg:grid lg:grid-cols-[112px_minmax(0,1fr)_140px_110px_32px] lg:items-center lg:gap-5'

export function AdRowHeader() {
  return (
    <div className={`hidden border-b border-slate-200/70 px-5 py-3 text-xs font-medium uppercase tracking-wide text-slate-500 ${AD_ROW_GRID}`}>
      <span>Preview</span><span>Page</span><span>Start date</span><span>Status</span><span />
    </div>
  )
}

type Props = {
  url?: string | null
  preview?: string | null
  pageName: string
  pagePic?: string | null
  startDate: Date | null
  isActive: boolean
  children?: React.ReactNode // extra content under the row (dev panel)
}

export default function AdRow({ url, preview, pageName, pagePic, startDate, isActive, children }: Props) {
  const link = (content: React.ReactNode, className: string) =>
    url ? <a href={url} target="_blank" rel="noopener noreferrer" className={className}>{content}</a> : <div className={className}>{content}</div>

  const thumb = (
    <SafeImage
      src={preview}
      alt={`${pageName || 'Ad'} preview`}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      fallback={<div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[10px] text-slate-400"><VideoIcon className="h-5 w-5" />No preview</div>}
    />
  )
  const initial = (pageName || '?').charAt(0).toUpperCase()

  return (
    <div className="border-b border-slate-100 px-5 py-4 last:border-0 transition-colors hover:bg-white/60">
      <div className={`flex items-center gap-4 ${AD_ROW_GRID}`}>
        {link(thumb, 'group block h-16 w-28 flex-shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/70')}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <SafeImage
              src={pagePic}
              alt=""
              className="h-8 w-8 flex-shrink-0 rounded-full object-cover ring-2 ring-white shadow-sm"
              fallback={<div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-slate-50 shadow-concave text-xs font-semibold text-primary-600">{initial}</div>}
            />
            {link(pageName || '—', 'truncate text-sm font-medium text-slate-900 transition-colors hover:text-primary-600')}
          </div>
          {/* Mobile: date + status under the name */}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 lg:hidden">
            <span>{startDate ? startDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}</span>
            <Badge tone={isActive ? 'glass' : 'neutral'} dot>{isActive ? 'Active' : 'Inactive'}</Badge>
          </div>
        </div>

        <div className="hidden text-sm text-slate-600 lg:block">
          {startDate ? startDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
        </div>
        <div className="hidden lg:block">
          <Badge tone={isActive ? 'glass' : 'neutral'} dot>{isActive ? 'Active' : 'Inactive'}</Badge>
        </div>
        <div className="hidden lg:block">
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Open ad" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white hover:text-primary-600">
              <ExternalLinkIcon />
            </a>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}

import React from 'react'
import Link from 'next/link'
import { buttonClass } from '../components/ui/Button'

export const metadata = {
  title: 'Page not found | Closer Ad Library',
}

export default function NotFound(): React.ReactElement {
  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8 sm:flex-row sm:items-center sm:justify-start sm:gap-12">
      {/* An empty video stopped at 4:04, in the same 9:16 frame and blue bar as a tracked video */}
      <div aria-hidden="true" className="relative flex aspect-[9/16] w-40 shrink-0 items-center justify-center rounded-2xl bg-slate-900 shadow-glass sm:w-52">
        <span className="text-5xl font-semibold tabular-nums tracking-tight text-white sm:text-6xl">4:04</span>
        <div className="absolute inset-x-4 bottom-5 h-1 rounded-full bg-white/20">
          <div className="animate-meter-fill relative h-full w-full rounded-full bg-primary-500">
            <span className="absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 translate-x-1/2 rounded-full bg-white" />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">This page doesn’t exist</h1>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">The link may be mistyped, or the page may have been removed. You can pick up from your tracked videos.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/tracker" className={buttonClass()}>Go to tracked videos</Link>
          <Link href="/" className={buttonClass('outline')}>Track new video</Link>
        </div>
      </div>
    </div>
  )
}

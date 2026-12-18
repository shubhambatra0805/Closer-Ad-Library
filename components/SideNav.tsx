"use client"
import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import AuthButton from './AuthButton'
import Tooltip from './ui/Tooltip'
import { ListIcon, SearchIcon, VideoIcon } from './ui/Icons'

const navItems = [
  { href: '/', label: 'Track new video', Icon: VideoIcon },
  { href: '/tracker', label: 'Tracked videos', Icon: ListIcon },
  // Hidden until the Meta token works again (every lookup returns 401); see app/adcode-check/page.tsx
  // { href: '/adcode-check', label: 'Ad code checker', Icon: SearchIcon },
]

export default function SideNav(): React.ReactElement | null {
  const pathname = usePathname()
  if (pathname === '/login') return null
  const isActive = (href: string) => href === '/' ? pathname === '/' : pathname?.startsWith(href)
  const cls = (active: boolean) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${active ? 'bg-primary-50 text-primary-600' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`

  return (
    <>
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-14 items-center gap-2 px-5 font-semibold tracking-tight"><span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-500 text-sm text-white">C</span>Closer Ad Library</div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Main">
          <div className="px-3 pb-2 pt-1 text-xs font-medium uppercase tracking-wide text-slate-400">Menu</div>
          {navItems.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={cls(!!isActive(href))} aria-current={isActive(href) ? 'page' : undefined}>
              <Icon className="h-4 w-4" />{label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3"><AuthButton /></div>
      </aside>
      <nav className="md:hidden flex items-center gap-1 border-b border-slate-200 bg-white px-3 py-2" aria-label="Main">
        {navItems.map(({ href, label, Icon }) => (
          <Tooltip key={href} content={label}>
            <Link href={href} className={cls(!!isActive(href))} aria-current={isActive(href) ? 'page' : undefined}>
              {/* Only the current page shows its label until there's room for all three */}
              <Icon className="h-5 w-5 shrink-0" /><span className={isActive(href) ? '' : 'sr-only sm:not-sr-only'}>{label}</span>
            </Link>
          </Tooltip>
        ))}
        <div className="ml-auto"><AuthButton compact /></div>
      </nav>
    </>
  )
}

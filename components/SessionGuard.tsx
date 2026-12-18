"use client"
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

// Catches private pages shown without a server round-trip (bfcache, router cache, a tab left open after sign-out elsewhere)
export default function SessionGuard(): null {
  const pathname = usePathname()
  useEffect(() => {
    if (pathname === '/login') return
    const check = async () => {
      const res = await fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null)
      if (!res) return // offline: don't kick the user out
      const data = await res.json().catch(() => null)
      if (data?.authenticated) return
      document.body.style.visibility = 'hidden' // hide stale account data before the redirect lands
      window.location.replace('/login?reason=expired')
    }
    const onShow = () => { if (document.visibilityState === 'visible') check() }
    check()
    window.addEventListener('pageshow', check)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', onShow)
    return () => {
      window.removeEventListener('pageshow', check)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [pathname])
  return null
}

"use client"
import Button from './ui/Button'
import React, { useEffect, useRef, useState } from 'react'
import { getFirebaseAuth, signOutFirebase } from '../lib/firebaseClient'

export default function AuthButton({ compact = false }: { compact?: boolean }): React.ReactElement | null {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState<string | null>(null)
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    let unsub: (() => void) | null = null
    
    async function init() {
      const auth = getFirebaseAuth()
      try {
        const m = await import('../lib/firebaseClient')
        if (mounted) setIsConfigured(m.isFirebaseConfigured())
      } catch (e) {
        if (mounted) setIsConfigured(false)
      }

      if (!auth) {
        if (mounted) setLoading(false)
        return
      }

      // Check for existing session first
      try {
        const sessionRes = await fetch('/api/auth/session', { credentials: 'same-origin' })
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json()
          if (mounted && sessionData?.email) {
            setEmail(sessionData.email)
            setLoading(false)
            return
          }
        }
      } catch (e) {
        console.warn('[AuthButton] Session check failed:', e)
      }

      // Set up Firebase auth listener
      unsub = auth.onAuthStateChanged(async (user) => {
        if (!mounted) return
        if (user) {
          setEmail(user.email ?? null)
        } else {
          setEmail(null)
        }
        setLoading(false)
      })
    }
    
    init()
    
    return () => { 
      mounted = false
      if (unsub) unsub()
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])

  if (loading) return null

  if (isConfigured === false) {
    return (
      <div className="flex items-center gap-2">
        <div className="text-xs text-red-600">Firebase not configured. Set <code>NEXT_PUBLIC_FIREBASE_API_KEY</code> and <code>NEXT_PUBLIC_FIREBASE_PROJECT_ID</code> in <code>.env.local</code>.</div>
      </div>
    )
  }

  const onSignIn = async () => {
    console.log('[AuthButton] Sign in clicked')
    setError(null)
    setLoading(true)
    try {
      const m = await import('../lib/firebaseClient')
      const result = await m.signInWithGoogle()
      console.log('[AuthButton] Sign in completed:', result)
      
      // For popup flow (localhost), we get the result immediately
      if (result?.user) {
        const idToken = await result.user.getIdToken()
        console.log('[AuthButton] Got ID token, creating session...')
        const r = await fetch('/api/auth/session', { 
          method: 'POST', 
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' }, 
          body: JSON.stringify({ idToken }) 
        })
        if (r.ok) {
          console.log('[AuthButton] Session created, reloading...')
          window.location.href = '/'
        } else {
          const txt = await r.text()
          console.error('[AuthButton] Session creation failed:', txt)
          setError('Failed to create session: ' + txt)
        }
      }
      // For redirect flow (production), the page will redirect away
    } catch (e: any) {
      console.error('[AuthButton] Sign in error:', e)
      setError(String(e?.message ?? e))
    } finally {
      setLoading(false)
    }
  }

  const onSignOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' })
    await signOutFirebase()
    window.location.reload()
  }

  if (!email) {
    return (
      <div className="flex flex-col gap-2">
        <Button onClick={onSignIn}>Sign in with Google</Button>
        {!compact && <div className="text-xs text-slate-500">You will be redirected to Google to select an account.</div>}
        {error && <div className="text-xs text-red-600">{error}</div>}
      </div>
    )
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(o => !o)}
        className={`flex items-center gap-2.5 rounded-lg text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${compact ? 'p-1' : 'w-full px-2 py-2'}`}
      >
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold uppercase text-primary-600">{email.charAt(0)}</span>
        {!compact && (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-slate-900">{email.split('@')[0]}</span>
            <span className="truncate text-xs text-slate-500">{email}</span>
          </span>
        )}
      </button>
      {menuOpen && (
        <div role="menu" className={`absolute z-50 w-60 rounded-lg border border-slate-200 bg-white p-1 shadow-lg ${compact ? 'right-0 top-full mt-2' : 'bottom-full left-0 mb-2'}`}>
          <div className="px-3 py-2">
            <div className="text-xs text-slate-500">Signed in as</div>
            <div className="truncate text-sm font-medium text-slate-900">{email}</div>
          </div>
          <div className="my-1 h-px bg-slate-200" />
          <button type="button" role="menuitem" onClick={() => onSignOut()} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-500"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

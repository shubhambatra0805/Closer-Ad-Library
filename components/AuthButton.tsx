"use client"
import Button from './ui/Button'
import { AlertIcon, MoreIcon } from './ui/Icons'
import React, { useEffect, useRef, useState } from 'react'
import Spinner from './Spinner'
import { useToast } from './ui/Toast'
import { getFirebaseAuth, signOutFirebase, startSession, describeSignInError, type SignInError } from '../lib/firebaseClient'

export default function AuthButton({ compact = false, variant, initialError = null }: { compact?: boolean, variant?: 'google', initialError?: SignInError | null }): React.ReactElement | null {
  const toast = useToast()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState<string | null>(null)
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null)
  const [error, setError] = useState<SignInError | null>(initialError)
  const [step, setStep] = useState<'google' | 'access' | null>(null)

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

  if (loading && variant !== 'google') return null

  if (isConfigured === false) {
    return (
      <div className="flex items-center gap-2">
        <div className="text-xs text-red-600">Firebase not configured. Set <code>NEXT_PUBLIC_FIREBASE_API_KEY</code> and <code>NEXT_PUBLIC_FIREBASE_PROJECT_ID</code> in <code>.env.local</code>.</div>
      </div>
    )
  }

  const onSignIn = async () => {
    setError(null)
    setStep('google')
    try {
      const m = await import('../lib/firebaseClient')
      const { user } = await m.signInWithGoogle()
      setStep('access')
      const failure = await startSession(await user.getIdToken(), user.email)
      if (!failure) return // keep the progress state up until the home page loads
      setError(failure)
    } catch (e) {
      console.warn('[AuthButton] Sign in error:', e)
      setError(describeSignInError(e))
    }
    setStep(null)
  }

  const onSignOut = async () => {
    const res = await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) {
      toast({ tone: 'error', title: "Couldn't sign you out", message: 'Please try again.' })
      return
    }
    await signOutFirebase()
    // replace, not reload: drops the private page from history so Back can't return to it
    window.location.replace('/login?reason=signed-out')
  }

  // Ignores `email`: Firebase reports a user before we know they're allowed in
  if (variant === 'google') {
    const busy = loading || step !== null
    return (
      <div className="flex flex-col gap-4">
        {error && (
          <div role="alert" className="flex gap-2.5 rounded-xl border border-[#b91c1c]/20 bg-[#fef2f2] px-3.5 py-3 text-left text-sm dark:border-[#fca5a5]/25 dark:bg-[#7f1d1d]/40">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c] dark:text-[#fca5a5]" />
            <div className="min-w-0">
              <p className="break-words font-medium text-[#991b1b] dark:text-[#fecaca]">{error.title}</p>
              <p className="mt-0.5 text-[#0f172a]/75 dark:text-[#ffffff]/80">{error.detail}</p>
            </div>
          </div>
        )}
        <button type="button" onClick={onSignIn} disabled={busy} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#e2e8f0] bg-[#fff] text-[15px] font-medium text-[#1f1f1f] transition dark:border-transparent enabled:hover:-translate-y-px enabled:hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#378ADD]/50 disabled:cursor-progress">
          {busy ? <Spinner className="h-5 w-5" /> : <GoogleIcon />}
          <span aria-live="polite">
            {step === 'google' ? 'Waiting for Google…' : step === 'access' ? 'Checking your access…' : error?.blocked ? 'Use a different account' : 'Continue with Google'}
          </span>
        </button>
      </div>
    )
  }

  if (!email) {
    return (
      <div className="flex flex-col gap-2">
        <Button onClick={onSignIn} loading={step !== null}>Sign in with Google</Button>
        {!compact && <div className="text-xs text-slate-500">You will be redirected to Google to select an account.</div>}
        {error && <div className="text-xs text-red-600">{error.title}. {error.detail}</div>}
      </div>
    )
  }

  return (
    <div ref={menuRef} className="relative">
      {(() => {
        const avatar = <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold uppercase text-primary-600">{email.charAt(0)}</span>
        const triggerProps = { type: 'button' as const, 'aria-label': 'Account menu', 'aria-haspopup': 'menu' as const, 'aria-expanded': menuOpen, onClick: () => setMenuOpen(o => !o) }
        // Mobile: the avatar is the trigger. Desktop: identity stays static and a ⋯ button opens the menu, like the row menus.
        if (compact) return (
          <button {...triggerProps} className="flex rounded-full p-1 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40">{avatar}</button>
        )
        return (
          <div className="flex items-center gap-2.5 px-2 py-2">
            {avatar}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-slate-900">{email.split('@')[0]}</span>
              <span className="truncate text-xs text-slate-500">{email}</span>
            </span>
            <button {...triggerProps}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${menuOpen ? 'bg-slate-100 text-slate-900' : 'text-slate-500'}`}>
              <MoreIcon className="h-5 w-5" />
            </button>
          </div>
        )
      })()}
      {menuOpen && (
        <div role="menu" className={`glass-edge animate-rise absolute right-0 z-50 rounded-2xl bg-white p-1.5 shadow-menu ${compact ? 'top-full mt-2 w-60' : 'bottom-full left-0 mb-1'}`}>
          <div className="px-3 py-2">
            <div className="text-xs text-slate-500">Signed in as</div>
            <div className="truncate text-sm font-medium text-slate-900">{email}</div>
          </div>
          <div className="my-1 h-px bg-slate-200" />
          <button type="button" role="menuitem" onClick={() => onSignOut()} className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-500"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

function GoogleIcon(): React.ReactElement {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

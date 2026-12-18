"use client"
import React, { useEffect, useState } from 'react'
import AuthButton from '../../components/AuthButton'
import Spinner from '../../components/Spinner'
import type { SignInError } from '../../lib/firebaseClient'
import { useToast } from '../../components/ui/Toast'

export default function LoginPage(): React.ReactElement {
  const [processing, setProcessing] = useState(true)
  const [error, setError] = useState<SignInError | null>(null)

  const toast = useToast()
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('reason')
    if (reason === 'signed-out') toast({ tone: 'info', title: "You've been signed out" })
    if (reason === 'expired') toast({ tone: 'warning', title: 'Your session has ended', message: 'Sign in again to see your videos.' })
    if (reason) window.history.replaceState(null, '', '/login') // no repeat toast on refresh
  }, [toast])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        console.log('[LoginPage] Checking existing session...')
        try {
          const s = await fetch('/api/auth/session', { method: 'GET', credentials: 'same-origin' })
          const sj = await s.json()
          console.log('[LoginPage] session check ->', sj)
          if (sj?.authenticated) {
            console.log('[LoginPage] Already authenticated, redirecting to home')
            window.location.href = '/'
            return
          }
        } catch (e) {
          console.warn('[LoginPage] session check failed', e)
        }

        console.log('[LoginPage] Starting redirect result handling...')
        console.log('[LoginPage] Current URL:', window.location.href)
        
        // Wait until Firebase has restored any saved user; a fixed delay missed it and left the user stuck
        await (await import('../../lib/firebaseClient')).getFirebaseAuth()?.authStateReady()

        // If there's a firebase user (already signed in) but no session cookie, exchange token for session cookie
        try {
          const m2 = await import('../../lib/firebaseClient')
          const idToken = await m2.getIdToken()
          console.log('[LoginPage] Firebase current user idToken check ->', idToken ? 'present' : 'none')
          if (idToken) {
            const failure = await m2.startSession(idToken, m2.getCurrentUserEmail())
            if (mounted && failure) {
              setError(failure)
              setProcessing(false)
            }
            return
          }
        } catch (e) {
          console.warn('[LoginPage] Could not check current Firebase user idToken', e)
        }

        console.log('[LoginPage] LocalStorage keys:', Object.keys(localStorage))
        
        // Check for Firebase auth redirect keys
        const firebaseKeys = Object.keys(localStorage).filter(k => k.includes('firebase'))
        console.log('[LoginPage] Firebase localStorage keys:', firebaseKeys)
        firebaseKeys.forEach(k => console.log(`  ${k}:`, localStorage.getItem(k)?.substring(0, 100)))
        
        const m = await import('../../lib/firebaseClient')
        const { handleRedirectResult } = m
        const res = await handleRedirectResult()
        console.log('[LoginPage] handleRedirectResult ->', res)
        if (res?.token) {
          console.log('[LoginPage] Token received, exchanging for session cookie...')
          const failure = await m.startSession(res.token, res.email)
          if (mounted && failure) {
            setError(failure)
            setProcessing(false)
          }
        } else {
          console.log('[LoginPage] No token received from redirect result')
          if (mounted) setProcessing(false)
        }
      } catch (e: any) {
        console.error('[LoginPage] Redirect handling failed:', e)
        if (mounted) setError((await import('../../lib/firebaseClient')).describeSignInError(e))
        if (mounted) setProcessing(false)
      }
    })()
    return () => { mounted = false }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#E6F1FB] px-4 dark:bg-[#031a33]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-36 -top-44 h-[620px] w-[620px] rounded-full bg-[#85B7EB] opacity-60 dark:bg-[#185FA5] dark:opacity-75 blur-[110px]" />
        <div className="absolute -right-40 top-[20%] h-[560px] w-[560px] rounded-full bg-[#9FE1CB] opacity-60 dark:bg-[#1D9E75] dark:opacity-55 blur-[110px]" />
        <div className="absolute -bottom-56 left-[18%] h-[520px] w-[520px] rounded-full bg-[#B5D4F4] opacity-70 dark:bg-[#5DCAA5] dark:opacity-40 blur-[110px]" />
        <div className="absolute bottom-[10%] right-[30%] h-[360px] w-[360px] rounded-full bg-[#B5D4F4] opacity-40 dark:bg-[#378ADD] dark:opacity-35 blur-[110px]" />
      </div>
      <div className="relative w-full max-w-[380px] rounded-[20px] border border-[#ffffff]/90 bg-[#ffffff]/65 px-9 pb-10 pt-11 text-center text-[#0f172a] shadow-[0_30px_80px_rgba(16,40,80,0.15)] dark:border-[#ffffff]/20 dark:bg-[#ffffff]/10 dark:text-[#ffffff] dark:shadow-[0_30px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <div aria-hidden="true" className="mx-auto mb-4 flex h-[52px] w-[52px] items-center justify-center rounded-[14px] bg-gradient-to-br from-[#378ADD] to-[#1D9E75] text-2xl font-semibold text-[#fff]">C</div>
        <h1 className="text-[22px] font-semibold tracking-tight">Closer Ad Library</h1>
        <p className="mb-8 mt-1.5 text-[15px] text-[#0f172a]/70 dark:text-[#ffffff]/70">Sign in to continue</p>
        {processing
          ? <div role="status" className="flex h-12 items-center justify-center gap-2 text-sm opacity-80"><Spinner className="h-4 w-4" /> Checking your sign-in…</div>
          : <AuthButton variant="google" initialError={error} />}
      </div>
    </div>
  )
}

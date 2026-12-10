"use client"
// Ported from reelax-brand-v2 components/organisms/toast.tsx (same look and behaviour).
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'
export type ToastInput = { tone: ToastTone; title: string; message?: string }
type ToastItem = ToastInput & { id: number; leaving: boolean }
type ShowToast = (toast: ToastInput) => () => void

const svg = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
)
const looks: Record<ToastTone, { icon: React.ReactNode; circle: string }> = {
  success: { icon: svg(<><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>), circle: 'bg-green-100 text-green-600' },
  error: { icon: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v4" /><path d="M12 16h.01" /></>), circle: 'bg-red-50 text-red-600' },
  warning: { icon: svg(<><path d="M12 4l9 16H3z" /><path d="M12 10v4" /><path d="M12 17h.01" /></>), circle: 'bg-amber-50 text-amber-600' },
  info: { icon: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></>), circle: 'bg-blue-50 text-blue-600' },
}

/** Auto-dismiss: success/info 4s, warning/error 6s. */
const DISMISS_MS: Record<ToastTone, number> = { success: 4000, info: 4000, warning: 6000, error: 6000 }
const EXIT_MS = 200
const MAX_VISIBLE = 3
const RING_R = 14
const RING_C = 2 * Math.PI * RING_R

const ToastContext = createContext<ShowToast | null>(null)

/** `const toast = useToast(); toast({ tone, title, message })` */
export function useToast(): ShowToast {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast must be used inside <ToastProvider>')
  return show
}

export function ToastProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [mounted, setMounted] = useState(false)
  const nextId = useRef(0)
  useEffect(() => setMounted(true), [])

  const beginDismiss = useCallback((id: number) => {
    setToasts(all => all.map(t => (t.id === id ? { ...t, leaving: true } : t)))
    window.setTimeout(() => setToasts(all => all.filter(t => t.id !== id)), EXIT_MS)
  }, [])

  const show = useCallback<ShowToast>(toast => {
    nextId.current += 1
    const item = { ...toast, id: nextId.current, leaving: false }
    setToasts(all => [...all, item].slice(-MAX_VISIBLE))
    return () => beginDismiss(item.id)
  }, [beginDismiss])

  const stack = (
    <ol aria-label="Notifications" className="pointer-events-none fixed top-3 right-6 z-[100] flex w-[360px] max-w-[calc(100vw-48px)] flex-col gap-3">
      {toasts.map(t => <ToastCard key={t.id} toast={t} onDismiss={beginDismiss} />)}
    </ol>
  )

  return (
    <ToastContext.Provider value={show}>
      {children}
      {mounted ? createPortal(stack, document.body) : null}
    </ToastContext.Provider>
  )
}

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }): React.ReactElement {
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0) // 0 → 1 as the timer runs out
  const remaining = useRef(DISMISS_MS[toast.tone])

  useEffect(() => {
    if (paused || toast.leaving) return
    let last: number | null = null
    let frame = 0
    const tick = (now: number) => {
      if (last !== null) remaining.current = Math.max(0, remaining.current - (now - last))
      last = now
      setProgress(1 - remaining.current / DISMISS_MS[toast.tone])
      if (remaining.current <= 0) return onDismiss(toast.id)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, toast.leaving, toast.tone, toast.id, onDismiss])

  const look = looks[toast.tone]
  const urgent = toast.tone === 'error' || toast.tone === 'warning'

  return (
    <li
      role={urgent ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm ${toast.leaving ? 'animate-toast-out' : 'animate-toast-in'}`}
    >
      <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${look.circle}`}>{look.icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm font-semibold leading-5 text-gray-900">{toast.title}</p>
        {toast.message ? <p className="text-xs text-gray-500">{toast.message}</p> : null}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        title={paused ? 'Paused' : undefined}
        onClick={() => onDismiss(toast.id)}
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r={RING_R} fill="none" className="stroke-gray-200" strokeWidth={2} />
          <circle cx="16" cy="16" r={RING_R} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - Math.min(1, progress))} />
        </svg>
        {svg(<path d="M7 7l10 10M17 7L7 17" />)}
      </button>
    </li>
  )
}

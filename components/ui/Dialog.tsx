"use client"
import React from 'react'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Dialog({ open, onClose, title, children, footer }: { open: boolean, onClose: () => void, title: string, children: React.ReactNode, footer?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const closeRef = React.useRef(onClose)
  closeRef.current = onClose

  // Focus into the dialog on open, give focus back to the opener on close
  React.useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const first = ref.current?.querySelector<HTMLElement>('input, textarea, select') ?? ref.current?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? ref.current)?.focus()
    return () => opener?.focus?.()
  }, [open])

  if (!open) return null

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return }
    if (e.key !== 'Tab' || !ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) { e.preventDefault(); return }
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(9_10_20_/_0.4)] backdrop-blur-sm p-4" onClick={onClose}>
      <div ref={ref} tabIndex={-1} onKeyDown={onKeyDown} role="dialog" aria-modal="true" aria-label={title} className="glass-edge glass-sheen w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white/80 backdrop-blur-xl p-6 shadow-glass outline-none" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-slate-900 mb-4">{title}</h3>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

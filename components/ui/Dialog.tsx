"use client"
import React from 'react'

export default function Dialog({ open, onClose, title, children, footer }: { open: boolean, onClose: () => void, title: string, children: React.ReactNode, footer?: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgb(9_10_20_/_0.4)] backdrop-blur-sm p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="glass-edge glass-sheen w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white/80 backdrop-blur-xl p-6 shadow-glass" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-slate-900 mb-4">{title}</h3>
        {children}
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

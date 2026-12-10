import React from 'react'
import { AlertIcon, InfoIcon } from './Icons'

const tones = {
  info: 'bg-slate-50 border-slate-200 text-slate-600',
  error: 'bg-red-50 border-red-200 text-red-700',
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
}

export default function Alert({ tone = 'info', className = '', children }: { tone?: keyof typeof tones, className?: string, children: React.ReactNode }) {
  const Icon = tone === 'info' ? InfoIcon : AlertIcon
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`flex gap-2 rounded-lg border px-3 py-2.5 text-sm ${tones[tone]} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

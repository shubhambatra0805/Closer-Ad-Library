import React from 'react'

type Tone = 'neutral' | 'glass' | 'concave' | 'concaveMuted' | 'success' | 'danger' | 'brand'

const tones: Record<Tone, string> = {
  neutral: 'glass-edge glass-sheen bg-white/80 backdrop-blur-md shadow-glass-xs text-slate-600',
  glass: 'glass-edge glass-sheen bg-white/80 backdrop-blur-md shadow-glass-xs text-emerald-700',
  // Recessed glass (same token as outline buttons) for badges sitting on a flat surface
  concave: 'bg-slate-50 shadow-concave text-emerald-700',
  concaveMuted: 'bg-slate-50 shadow-concave text-slate-600',
  // Tinted glass: tone-coloured hairline ring + the white glass rim on top
  success: 'glass-edge bg-emerald-50/80 ring-1 ring-inset ring-emerald-500/25 shadow-sm text-emerald-700',
  danger: 'glass-edge bg-red-50/80 ring-1 ring-inset ring-red-500/25 shadow-sm text-red-700',
  brand: 'glass-edge bg-primary-50/80 ring-1 ring-inset ring-primary-500/25 shadow-sm text-primary-700',
}

export default function Badge({ tone = 'neutral', dot = false, className = '', children }: { tone?: Tone, dot?: boolean, className?: string, children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tones[tone]} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

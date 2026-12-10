import React from 'react'
import Card from './Card'

type Tone = 'default' | 'success' | 'danger'
const valueTone: Record<Tone, string> = { default: 'text-slate-900', success: 'text-emerald-600', danger: 'text-red-600' }
const barTone: Record<Tone, string> = { default: 'bg-primary-500', success: 'bg-emerald-500', danger: 'bg-red-500' }
const trackTone: Record<Tone, string> = { default: 'bg-primary-50', success: 'bg-emerald-50', danger: 'bg-red-50' }

export function StatCell({ label, value, hint, tone = 'default', progress }: { label: string, value: React.ReactNode, hint?: React.ReactNode, tone?: Tone, progress?: number | null }) {
  return (
    <div className="p-5">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-semibold tracking-tight ${valueTone[tone]}`}>{value}</div>
      {progress != null && (
        <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${trackTone[tone]}`}>
          <div className={`h-full rounded-full ${barTone[tone]}`} style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      )}
      {hint && <div className={`mt-1.5 text-xs ${tone === 'danger' ? 'text-red-600' : 'text-slate-500'}`}>{hint}</div>}
    </div>
  )
}

export default function StatStrip({ children }: { children: React.ReactNode }) {
  return (
    <Card className="mb-6 grid grid-cols-1 divide-y divide-slate-200/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">{children}</Card>
  )
}

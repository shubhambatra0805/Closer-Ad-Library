import React from 'react'
import { ArrowRightIcon } from './Icons'

export function BackLink({ onClick, children }: { onClick: () => void, children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="group mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-primary-600">
      <ArrowRightIcon className="h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-0.5" />
      {children}
    </button>
  )
}

export default function PageHeader({ avatar, title, meta, actions }: { avatar?: React.ReactNode, title: React.ReactNode, meta?: React.ReactNode, actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {avatar}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {meta && <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">{meta}</div>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  )
}

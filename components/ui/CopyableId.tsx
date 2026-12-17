"use client"
import React, { useState } from 'react'
import Tooltip from './Tooltip'
import { CopyIcon, CheckIcon } from './Icons'

export default function CopyableId({ label, value, display }: { label: string, value: string, display?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked: nothing to do */ }
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-slate-400">{label}</span>
      <Tooltip content={value}><span className="font-mono text-slate-700">{display ?? value}</span></Tooltip>
      <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="rounded-md p-0.5 text-slate-400 transition-colors hover:bg-white/70 hover:text-primary-600">
        {copied ? <CheckIcon className="h-3.5 w-3.5 text-emerald-600" /> : <CopyIcon className="h-3.5 w-3.5" />}
      </button>
    </span>
  )
}

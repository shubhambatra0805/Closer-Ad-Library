"use client"
import React, { useEffect, useState } from 'react'
import { MoonIcon, SunIcon } from './ui/Icons'

// Small sun/moon pill in the page's top-right corner; same track + sliding pill look as SegmentedControl.
export default function ThemeToggle(): React.ReactElement {
  const [dark, setDark] = useState(false)
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), [])

  const set = (d: boolean) => {
    setDark(d)
    document.documentElement.classList.toggle('dark', d)
    try { localStorage.theme = d ? 'dark' : 'light' } catch {}
  }
  const btn = (active: boolean) => `relative flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${active ? 'text-primary-600' : 'text-slate-500 hover:text-slate-900'}`

  return (
    <div role="radiogroup" aria-label="Theme" className="theme-toggle glass-edge fixed right-4 top-3 z-[60] inline-flex gap-0.5 rounded-full bg-[#f3f4f6] p-[3px] shadow-sm">
      <span aria-hidden className={`glass-edge pointer-events-none absolute left-[3px] top-[3px] h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-300 ease-out ${dark ? 'translate-x-[30px]' : ''}`} />
      <button type="button" role="radio" aria-checked={!dark} aria-label="Light theme" onClick={() => set(false)} className={btn(!dark)}><SunIcon className="h-4 w-4" /></button>
      <button type="button" role="radio" aria-checked={dark} aria-label="Dark theme" onClick={() => set(true)} className={btn(dark)}><MoonIcon className="h-4 w-4" /></button>
    </div>
  )
}

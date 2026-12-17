"use client"
import React, { useLayoutEffect, useRef, useState } from 'react'

type Option<T extends string> = { value: T, label: string, icon?: React.ReactNode }

// Ported from reelax-brand-v2 TabPills + PillHighlight: glass track, one white pill slides under the active option.
export default function SegmentedControl<T extends string>({ value, onChange, options, label }: { value: T, onChange: (v: T) => void, options: Option<T>[], label: string }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ x: number, y: number, w: number, h: number, animate: boolean } | null>(null)

  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return
    const measure = (animate: boolean) => {
      const a = track.querySelector<HTMLElement>('[aria-checked="true"]')
      if (!a) return setBox(null)
      setBox(prev => ({ x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight, animate: animate && prev !== null }))
    }
    measure(true)
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(track)
    return () => ro.disconnect()
  }, [value])

  return (
    <div ref={trackRef} role="radiogroup" aria-label={label} className="glass-edge relative inline-flex w-full flex-wrap gap-1 rounded-full bg-[#f3f4f6] p-1 sm:w-auto">
      <span aria-hidden
        className={`glass-edge pointer-events-none absolute left-0 top-0 rounded-full bg-white shadow-sm ${box?.animate ? 'transition-all duration-300 ease-out' : ''} ${box ? '' : 'opacity-0'}`}
        style={box ? { transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h } : undefined} />
      {options.map(o => {
        const active = o.value === value
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={`relative inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:flex-none sm:px-3 ${active ? 'text-primary-600' : 'text-slate-600 hover:text-slate-900'}`}>
            {o.icon}{o.label}
          </button>
        )
      })}
    </div>
  )
}

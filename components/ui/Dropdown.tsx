"use client"
import React, { useEffect, useRef, useState } from 'react'
import Spinner from '../Spinner'
import { ChevronDownIcon, MoreIcon } from './Icons'

type Option<T extends string> = { value: T, label: string }

// Open state, outside click and keyboard handling shared by both menus below
function useMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    rootRef.current?.querySelector<HTMLElement>('[aria-checked="true"], [role="menuitem"]')?.focus()
    const onPointerDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const close = () => { setOpen(false); triggerRef.current?.focus() }

  const onMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]'))
    const i = items.indexOf(document.activeElement as HTMLElement)
    const next = { ArrowDown: Math.min(i + 1, items.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: items.length - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    items[next].focus()
  }

  const onTriggerKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }

  return { open, setOpen, close, rootRef, triggerRef, onMenuKeyDown, onTriggerKeyDown }
}

// Ported from reelax-brand-v2 GlassDropdown as its "Sort By" uses it: menu of radio cards. The trigger is solid white with a border, like Input, so it shows on the page background.
// The first option is the default; picking any other turns the trigger blue.
export default function Dropdown<T extends string>({ value, onChange, options, label }: { value: T, onChange: (v: T) => void, options: Option<T>[], label: string }) {
  const { open, setOpen, close, rootRef, triggerRef, onMenuKeyDown, onTriggerKeyDown } = useMenu()
  const selected = options.find(o => o.value === value)

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button ref={triggerRef} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${selected?.label}`}
        onClick={() => setOpen(o => !o)}
        onKeyDown={onTriggerKeyDown}
        className={`inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 text-sm font-medium shadow-sm transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${value === options[0].value ? 'text-slate-700' : 'text-primary-600'}`}>
        {selected?.label}
        <ChevronDownIcon className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" aria-label={label} onKeyDown={onMenuKeyDown}
          className="glass-edge animate-rise absolute right-0 top-full z-30 mt-2 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-2xl bg-[#f3f4f6] p-3 shadow-menu">
          {options.map(o => {
            const active = o.value === value
            return (
              <button key={o.value} type="button" role="menuitemradio" aria-checked={active} tabIndex={-1}
                onClick={() => { onChange(o.value); close() }}
                className="glass-edge glass-sheen flex items-center gap-2.5 rounded-[10px] bg-white/50 px-3 py-2 text-left text-sm font-medium text-slate-900 transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40">
                <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-primary-500 ${active ? 'bg-primary-500' : 'bg-white'}`}>
                  {active && <span className="h-2 w-2 rounded-full bg-[#fff]" />}
                </span>
                {o.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

type Action = { label: string, icon: React.ReactNode, onSelect: () => void, danger?: boolean }

// Three-dot button with a menu of actions. Shows a spinner while one is running.
export function ActionMenu({ label, actions, busy = false }: { label: string, actions: Action[], busy?: boolean }) {
  const { open, setOpen, close, rootRef, triggerRef, onMenuKeyDown, onTriggerKeyDown } = useMenu()

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button ref={triggerRef} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} aria-busy={busy} disabled={busy}
        onClick={() => setOpen(o => !o)}
        onKeyDown={onTriggerKeyDown}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full shadow-concave transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${open ? 'bg-slate-100 text-slate-900' : 'bg-slate-50 text-slate-500'}`}>
        {busy ? <Spinner className="h-4 w-4" /> : <MoreIcon className="h-5 w-5" />}
      </button>
      {open && (
        <div role="menu" aria-label={label} onKeyDown={onMenuKeyDown}
          className="glass-edge animate-rise absolute right-0 top-full z-30 mt-1 flex w-52 flex-col rounded-2xl bg-white p-1.5 shadow-menu">
          {actions.map(a => (
            <button key={a.label} type="button" role="menuitem" tabIndex={-1}
              onClick={() => { close(); a.onSelect() }}
              className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none ${a.danger ? 'text-red-600' : 'text-slate-700'}`}>
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

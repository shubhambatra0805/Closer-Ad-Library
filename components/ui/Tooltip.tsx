"use client"
import React from 'react'
import * as Radix from '@radix-ui/react-tooltip'

// Wraps the app once (app/layout.tsx) so moving between tooltips skips the delay
export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <Radix.Provider delayDuration={250}>{children}</Radix.Provider>
}

// The child must be a single element that accepts a ref (a DOM element or next/link). No content, no tooltip.
export default function Tooltip({ content, children }: { content?: string | null, children: React.ReactElement }) {
  if (!content) return children
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{children}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content sideOffset={4} collisionPadding={8}
          className="animate-tooltip z-50 max-w-xs rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-50 shadow-menu dark:bg-[#2a3650]">
          {/* Ad captions can run to thousands of characters */}
          <span className="line-clamp-[8] break-words">{content}</span>
          <Radix.Arrow className="fill-slate-900 dark:fill-[#2a3650]" />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

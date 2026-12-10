"use client"
import React, { useState } from 'react'

// Image that swaps to `fallback` when src is missing or fails to load (no broken-image icon).
export default function SafeImage({ src, alt, className = '', fallback }: { src?: string | null, alt: string, className?: string, fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <>{fallback}</>
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />
}

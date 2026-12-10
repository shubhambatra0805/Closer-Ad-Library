import React from 'react'

export default function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-white/60 ${className}`} />
}

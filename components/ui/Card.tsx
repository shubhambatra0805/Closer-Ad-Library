import React from 'react'

export default function Card({ className = '', ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`glass-edge glass-sheen rounded-2xl bg-white/55 shadow-glass overflow-hidden ${className}`} />
}

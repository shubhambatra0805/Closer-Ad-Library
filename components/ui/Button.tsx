import React from 'react'
import Spinner from '../Spinner'

type Variant = 'primary' | 'outline' | 'ghost' | 'icon'

const variants: Record<Variant, string> = {
  primary: 'glass-edge h-9 px-4 gap-2 rounded-full bg-primary-500 shadow-button-inset text-white text-sm font-medium hover:bg-primary-600 active:bg-primary-700',
  outline: 'h-9 px-4 gap-2 rounded-full bg-slate-50 shadow-concave text-slate-900 text-sm font-medium hover:bg-primary-50/70 hover:text-primary-600',
  ghost: 'glass-edge glass-sheen h-9 px-4 gap-2 rounded-full bg-white/50 text-slate-700 text-sm font-medium hover:bg-white/80',
  icon: 'glass-edge glass-sheen h-8 w-8 rounded-full bg-white/80 backdrop-blur-md shadow-glass-xs text-slate-600 hover:text-slate-900 hover:bg-white',
}

// For links that should look like buttons (no "use client" here, so server components can call it too)
export const buttonClass = (variant: Variant = 'primary', className = '') =>
  `inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant, loading?: boolean }

export default function Button({ variant = 'primary', loading = false, className = '', children, disabled, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={buttonClass(variant, className)}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {variant === 'icon' && loading ? null : children}
    </button>
  )
}

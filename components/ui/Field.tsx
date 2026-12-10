import React from 'react'

export function Field({ label, required, hint, className = '', children }: { label: React.ReactNode, required?: boolean, hint?: React.ReactNode, className?: string, children: React.ReactNode }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-slate-800">{label}{required && <span className="ml-0.5 text-red-500">*</span>}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ReactNode }

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ icon, className = '', ...rest }, ref) {
  return (
    <div className="relative">
      {icon && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">{icon}</span>}
      <input ref={ref} {...rest} className={`h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 ${icon ? 'pl-9' : ''} ${className}`} />
    </div>
  )
})

import React from 'react'
import './globals.css'
import SideNav from '../components/SideNav'
import SessionGuard from '../components/SessionGuard'
import { ToastProvider } from '../components/ui/Toast'
import { TooltipProvider } from '../components/ui/Tooltip'
// import ThemeToggle from '../components/ThemeToggle'

export const metadata = {
  title: 'Closer Ad Library',
  description: 'Check if an Instagram reel is an ad',
}

export default function RootLayout({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Set theme before first paint so there's no light flash in dark mode */}
        {/* <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.theme;if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}` }} /> */}
      </head>
      <body className="antialiased font-sans bg-slate-50 text-slate-900 h-screen overflow-hidden">
        <TooltipProvider>
        <ToastProvider>
        <SessionGuard />
        {/* <ThemeToggle /> */}
        <div className="flex h-screen flex-col md:flex-row">
          <SideNav />
          <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
        </ToastProvider>
        </TooltipProvider>
      </body>
    </html>
  )
}

import React from 'react'
import './globals.css'
import SideNav from '../components/SideNav'
import { ToastProvider } from '../components/ui/Toast'

export const metadata = {
  title: 'Closer Ad Library',
  description: 'Check if an Instagram reel is an ad',
}

export default function RootLayout({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <html lang="en">
      <body className="antialiased font-sans bg-slate-50 text-slate-900 h-screen overflow-hidden">
        <ToastProvider>
        <div className="flex h-screen flex-col md:flex-row">
          <SideNav />
          <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
        </ToastProvider>
      </body>
    </html>
  )
}

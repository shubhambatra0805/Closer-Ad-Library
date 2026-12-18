import React from 'react'
import Tooltip from './Tooltip'

// Fixed order so every list of platforms reads the same way
const NAMES: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', messenger: 'Messenger', threads: 'Threads', audience_network: 'Audience Network', whatsapp: 'WhatsApp' }
const ORDER = Object.keys(NAMES)

const ICONS: Record<string, React.ReactNode> = {
  facebook: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H7v4h2v9h4v-9h3l1-4h-4V9c0-.6.4-1 1-1z" /></svg>,
  instagram: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" fill="currentColor" /></svg>,
  messenger: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.4 2 2 6.1 2 11.4c0 2.9 1.4 5.5 3.7 7.2V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.6 0 10-4.1 10-9.1S17.6 2 12 2zm1 12.2-2.6-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7L13 14.2z" /></svg>,
  audience_network: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="18" r="2.5" /><circle cx="19" cy="18" r="2.5" /><path d="M10.8 7.2 6.3 15.8M13.2 7.2l4.5 8.6M7.5 18h9" /></svg>,
  threads: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M17 8.5C16 5.5 13.5 4 12 4 7.5 4 5 7.5 5 12s2.5 8 7 8c3.5 0 6-2 6-5s-2.5-4-5-4c-2 0-3.5 1-3.5 2.6 0 1.4 1.2 2.3 2.8 2.3 3 0 3.7-3 3.7-5.4" /></svg>,
}

export const platformName = (p: string) => NAMES[p] ?? p.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())

// Platforms of one ad, from RapidAPI ad data (camelCase) or Meta's own field name
function adPlatforms(info: any): string[] {
  const v = info?.publisherPlatform ?? info?.publisher_platform ?? info?.publisherPlatforms ?? info?.publisher_platforms
  return Array.isArray(v) ? [...new Set(v.map(p => String(p).toLowerCase()))] : []
}

// How many of the ads run on each platform, in a fixed order. Ads with no platform data are left out of the total.
export function platformCounts(ads: { liveAdInfo?: any, adInfo?: any }[]) {
  const lists = ads.map(a => { const live = adPlatforms(a.liveAdInfo); return live.length ? live : adPlatforms(a.adInfo) }).filter(l => l.length)
  const counts = new Map<string, number>()
  lists.flat().forEach(p => counts.set(p, (counts.get(p) ?? 0) + 1))
  const rank = (p: string) => (ORDER.indexOf(p) + 1 || 99)
  return { total: lists.length, platforms: [...counts].sort(([a], [b]) => rank(a) - rank(b)) }
}

export default function PlatformIcons({ total, platforms }: ReturnType<typeof platformCounts>) {
  const label = (p: string, n: number) => `${platformName(p)}: ${n} of ${total} ${total === 1 ? 'ad' : 'ads'}`
  return (
    <span role="list" aria-label="Runs on" className="flex flex-wrap items-center gap-2.5">
      {platforms.map(([p, n]) => (
        <Tooltip key={p} content={label(p, n)}>
          <span role="listitem" aria-label={label(p, n)} className="inline-flex text-slate-500 [&>svg]:h-[15px] [&>svg]:w-[15px]">
            {ICONS[p] ?? <span className="text-xs font-semibold">{platformName(p)}</span>}
          </span>
        </Tooltip>
      ))}
    </span>
  )
}

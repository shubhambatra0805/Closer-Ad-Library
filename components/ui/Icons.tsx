import React from 'react'

const icon = (paths: React.ReactNode) => function Icon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
  )
}

export const EditIcon = icon(<><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3" /><path d="M13.5 6.5l3 3" /></>)
export const RefreshIcon = icon(<><path d="M20 11A8 8 0 0 0 5.6 6.6L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.4 4.4L20 16" /><path d="M20 20v-4h-4" /></>)
export const TrashIcon = icon(<><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12" /><path d="M9 7V4h6v3" /></>)
export const VideoIcon = icon(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></>)
export const ClockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const InfoIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 8h.01" /></>)
export const ArrowRightIcon = icon(<><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>)
export const ChevronDownIcon = icon(<path d="M6 9l6 6 6-6" />)
export const CopyIcon = icon(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>)
export const CheckIcon = icon(<path d="M5 12l5 5 9-10" />)
export const ExternalLinkIcon = icon(<><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>)
export const UploadIcon = icon(<><path d="M12 15V4" /><path d="M7 9l5-5 5 5" /><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" /></>)
export const InstagramIcon = icon(<><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="12" cy="12" r="3.5" /><path d="M16.5 7.5h.01" /></>)
export const DriveIcon = icon(<><path d="M9 4h6l6 10-3 6H6l-3-6z" /><path d="M9 4l6 10H3" /><path d="M15 4L9 14l-3 6" /></>)
export const MoreIcon = icon(<path strokeWidth={2.6} d="M5 12h.01M12 12h.01M19 12h.01" />)
export const SearchIcon = icon(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>)
export const ListIcon = icon(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>)
export const AlertIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 8v5" /><path d="M12 16h.01" /></>)
export const XIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const SunIcon = icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>)
export const MoonIcon = icon(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />)

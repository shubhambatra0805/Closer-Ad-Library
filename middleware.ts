import { NextRequest, NextResponse } from 'next/server'

const PUBLIC_PATHS = [
  '/login',
  '/api/auth/session',
  '/_next/',
  '/favicon.ico',
  '/robots.txt',
]

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Debug endpoints leak logs/config: never reachable in production
  if (pathname.startsWith('/api/debug') && process.env.NODE_ENV === 'production') {
    return new NextResponse(null, { status: 404 })
  }

  // No /login -> / redirect here: the cookie may be expired, which would lock the user out.
  // The login page checks the session itself and redirects home when it's valid.
  const cookie = req.cookies.get('fb_session')

  // Allow public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) return NextResponse.next()

  // Check for session cookie
  if (!cookie) {
    // redirect to login
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // allow request to proceed; server APIs will verify the cookie.
  // no-store keeps private pages out of the back/forward cache, so Back after sign-out re-hits this check
  const res = NextResponse.next()
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}

export const config = {
  matcher: ['/((?!api/auth/session|_next/static|_next/image|favicon.ico).*)'],
}

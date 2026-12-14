import { NextResponse } from 'next/server'
import { createSessionCookie, verifyIdToken, verifySessionCookie, revokeSession } from '../../../../lib/firebaseAdmin'

const COOKIE_NAME = 'fb_session'
const MAX_AGE = 5 * 24 * 60 * 60 // 5 days in seconds

export async function POST(req: Request) {
  const now = new Date().toISOString()
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
  // Login CSRF: a cross-site form can only send text/plain or form bodies, and always sends its own Origin
  const origin = req.headers.get('origin')
  if (!(req.headers.get('content-type') || '').includes('application/json') || (origin && ![req.headers.get('host'), req.headers.get('x-forwarded-host')].includes(new URL(origin).host))) {
    return NextResponse.json({ message: 'Bad request' }, { status: 403 })
  }
  try {
    const body = await req.json()
    const idToken = body?.idToken
    if (!idToken) return NextResponse.json({ message: 'Missing idToken' }, { status: 400 })

    try {
      // Also enforces the email allowlist
      const decoded = await verifyIdToken(idToken)
      console.info(`${now} [POST /api/auth/session] verifyIdToken success. uid:${decoded.uid} ip:${ip}`)
    } catch (verErr: any) {
      console.error(`${now} [POST /api/auth/session] verifyIdToken failed: ${String(verErr?.message || verErr)} ip:${ip}`)
      if (verErr?.message === 'Account not allowed') return NextResponse.json({ message: 'Account not allowed' }, { status: 403 })
      return NextResponse.json({ message: 'Invalid idToken' }, { status: 401 })
    }

    const cookie = await createSessionCookie(idToken, MAX_AGE * 1000)
    const res = NextResponse.json({ ok: true })
    // secure in production
    const isProd = process.env.NODE_ENV === 'production'
    res.headers.append('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(cookie)}; Path=/; HttpOnly; Max-Age=${MAX_AGE}; SameSite=Strict${isProd ? '; Secure' : ''}`)
    return res
  } catch (e: any) {
    console.error(`${now} [POST /api/auth/session] failed: ${String(e?.message || e)} ip:${ip}`)
    return NextResponse.json({ message: 'Failed to create session cookie' }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  // Revoke server-side too, so a copied cookie stops working after logout
  const m = (req.headers.get('cookie') || '').match(/(?:^|; )fb_session=([^;]+)/)
  if (m) {
    try { await revokeSession(decodeURIComponent(m[1])) } catch (e) { console.warn('[DELETE /api/auth/session] revoke failed', e) }
  }
  const res = NextResponse.json({ ok: true })
  res.headers.append('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; SameSite=Strict`)
  return res
}

export async function GET(req: Request) {
  try {
    const cookieHeader = req.headers.get('cookie') || ''
    const m = cookieHeader.match(/(?:^|; )fb_session=([^;]+)/)
    if (!m) return NextResponse.json({ authenticated: false })
    const sessionCookie = decodeURIComponent(m[1])
    const decoded = await verifySessionCookie(sessionCookie)
    return NextResponse.json({ authenticated: true, email: decoded.email })
  } catch (e) {
    return NextResponse.json({ authenticated: false }, { status: 401 })
  }
}
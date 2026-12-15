import { initializeApp, getApps } from 'firebase/app'
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut, signInWithRedirect, getRedirectResult } from 'firebase/auth'

let authInitialized = false

function readConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  }
}

export function isFirebaseConfigured() {
  const cfg = readConfig()
  return !!(cfg.apiKey && cfg.projectId && cfg.authDomain && cfg.appId)
}

function initFirebaseClient() {
  if (authInitialized || getApps().length > 0) return
  const config = readConfig()
  console.log('[initFirebaseClient] Config read:', { ...config, apiKey: config.apiKey ? '***' : undefined })
  if (!config.projectId || !config.apiKey) {
    console.warn('[initFirebaseClient] Not configured — missing projectId or apiKey')
    return
  }
  console.log('[initFirebaseClient] Initializing Firebase app...')
  initializeApp(config as any)
  authInitialized = true
  console.log('[initFirebaseClient] Firebase initialized successfully')
}

initFirebaseClient()

export function getFirebaseAuth() {
  initFirebaseClient()
  try {
    return getAuth()
  } catch (e) {
    return null
  }
}

export async function signInWithGooglePopup() {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase not configured: set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID in your environment')
  const provider = new GoogleAuthProvider()
  const res = await signInWithPopup(auth, provider)
  return res
}

export async function signInWithGoogle() {
  console.log('[signInWithGoogle] Starting...')
  const auth = getFirebaseAuth()
  if (!auth) {
    console.error('[signInWithGoogle] Firebase not configured')
    throw new Error('Firebase not configured')
  }
  console.log('[signInWithGoogle] Auth object obtained', auth)
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  
  console.log('[signInWithGoogle] Using popup')
  const result = await signInWithPopup(auth, provider)
  console.log('[signInWithGoogle] Popup completed, user:', result.user.uid)
  return result
}

export async function handleRedirectResult(): Promise<{ token?: string | null, email?: string | null }> {
  console.log('[handleRedirectResult] Starting...')
  const auth = getFirebaseAuth()
  if (!auth) {
    console.warn('[handleRedirectResult] No auth object')
    return {}
  }
  console.log('[handleRedirectResult] Auth object obtained, calling getRedirectResult...')
  try {
    const result = await getRedirectResult(auth)
    console.log('[handleRedirectResult] getRedirectResult returned:', result)
    if (result && result.user) {
      console.log('[handleRedirectResult] User found:', result.user.uid, result.user.email)
      const token = await result.user.getIdToken()
      console.log('[handleRedirectResult] ID token obtained:', token ? token.substring(0, 20) + '...' : 'null')
      return { token, email: result.user.email ?? null }
    }
    console.log('[handleRedirectResult] No user in result (result was null or no user property)')
    return {}
  } catch (e: any) {
    console.error('[handleRedirectResult] Error:', e)
    return {}
  }
}

export async function signOutFirebase() {
  const auth = getFirebaseAuth()
  if (!auth) return
  await fbSignOut(auth)
}

export async function getIdToken(): Promise<string | null> {
  const auth = getFirebaseAuth()
  if (!auth || !auth.currentUser) return null
  return await auth.currentUser.getIdToken(true)
}

export function getCurrentUserEmail(): string | null {
  const auth = getFirebaseAuth()
  if (!auth || !auth.currentUser) return null
  return auth.currentUser.email ?? null
}

export type SignInError = { title: string, detail: string, blocked?: boolean }

// Swaps a Firebase ID token for our session cookie and goes home. On failure, signs out of Firebase and returns what to tell the user.
export async function startSession(idToken: string, email?: string | null): Promise<SignInError | null> {
  let status = 0
  try {
    const r = await fetch('/api/auth/session', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }) })
    if (r.ok) {
      window.location.href = '/'
      return null
    }
    status = r.status
    const body = await r.json().catch(() => null)
    if (body?.message === 'Account not allowed') {
      return { title: `${email || 'This account'} doesn’t have access`, detail: 'Use your work account, or ask your admin to add this email.', blocked: true }
    }
  } catch (e) {
    console.warn('[startSession] request failed', e)
  } finally {
    if (status) await signOutFirebase().catch(e => console.warn('[startSession] sign out failed', e))
  }
  return status
    ? { title: 'Sign-in didn’t go through', detail: 'Something went wrong on our side. Try again in a moment.' }
    : { title: 'Can’t reach the server', detail: 'Check your internet connection, then try again.' }
}

export function describeSignInError(e: any): SignInError {
  switch (e?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return { title: 'Sign-in wasn’t finished', detail: 'The Google window closed early. Try again when you’re ready.' }
    case 'auth/popup-blocked':
      return { title: 'Your browser blocked the Google window', detail: 'Allow pop-ups for this site, then try again.' }
    case 'auth/network-request-failed':
      return { title: 'Can’t reach Google', detail: 'Check your internet connection, then try again.' }
    default:
      return { title: 'Sign-in didn’t go through', detail: 'Try again in a moment.' }
  }
}

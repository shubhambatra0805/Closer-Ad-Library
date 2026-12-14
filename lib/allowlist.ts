// Who may use the app: a verified email in ALLOWED_EMAILS or under ALLOWED_EMAIL_DOMAINS (comma-separated).
// Fails closed: with neither set, nobody is allowed.
export function isEmailAllowed(email: string | undefined, emailVerified: boolean | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (!email || emailVerified !== true) return false
  const list = (v?: string) => (v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
  const e = email.toLowerCase()
  return list(env.ALLOWED_EMAILS).includes(e) || list(env.ALLOWED_EMAIL_DOMAINS).includes(e.slice(e.lastIndexOf('@') + 1))
}

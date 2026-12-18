// Accepts only Instagram reel links (instagram.com/reel/<id> or /reels/<id>); used by the form and by
// /api/instagram-to-gcs, which spends a paid RocketAPI call per link, so both reject the same inputs.
export function parseReelUrl(input: string): { shortcode: string } | { error: string } {
  const raw = input.trim()
  if (!raw) return { error: 'Paste an Instagram reel link' }
  let u: URL
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { error: 'Paste a full Instagram reel link' }
  }
  if (!/^(www\.|m\.)?instagram\.com$/i.test(u.hostname) || !/^https?:$/.test(u.protocol)) {
    return { error: 'Only instagram.com reel links are supported' }
  }
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts[0] === 'share') return { error: "Share links can't be read. Open it and copy the /reel/ link" }
  if ((parts[0] !== 'reel' && parts[0] !== 'reels') || parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[1])) {
    return { error: "This isn't a reel link. Use a link with /reel/" }
  }
  return { shortcode: parts[1] }
}

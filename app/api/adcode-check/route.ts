import { extractShortcodeFromUrl } from '../../../utils/extractShortcode'
import { getUidFromAuthHeader } from '../../../lib/firebaseAdmin'

const GRAPH = 'https://graph.facebook.com/v23.0'
const FIELDS = 'content_id,permalink,partnership_info{ad_code,ad_eligibility,permission_status,tagged_partner{display_name}}'

type Content = {
  content_id: string
  permalink?: string
  partnership_info?: { ad_code?: string; ad_eligibility?: string; permission_status?: string; tagged_partner?: { display_name?: string } }[]
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

// Returns Meta's matches for one direct lookup (ad_codes or permalinks), or throws with Meta's error message.
async function lookup(key: 'ad_codes' | 'permalinks', value: string): Promise<Content[]> {
  const { META_BUSINESS_ID, META_IG_USER_ID, META_ACCESS_TOKEN } = process.env
  const params = new URLSearchParams({
    ig_user_id: META_IG_USER_ID!,
    [key]: JSON.stringify([value]),
    fields: FIELDS,
    access_token: META_ACCESS_TOKEN!,
  })
  const res = await fetch(`${GRAPH}/${META_BUSINESS_ID}/partnership-ads-advertisable-content?${params}`, { cache: 'no-store' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data?.error?.message || `Meta API error ${res.status}`), { status: res.status })
  return data?.data ?? []
}

export async function POST(request: Request): Promise<Response> {
  // Middleware only checks the cookie exists; verify it before using the business Meta token
  try { await getUidFromAuthHeader(request.headers) } catch { return json({ message: 'Unauthorized' }, 401) }
  if (!process.env.META_BUSINESS_ID || !process.env.META_IG_USER_ID || !process.env.META_ACCESS_TOKEN) {
    return json({ message: 'Server missing META_BUSINESS_ID / META_IG_USER_ID / META_ACCESS_TOKEN' }, 500)
  }

  const { url, adCode } = ((await request.json().catch(() => null)) || {}) as { url?: string; adCode?: string }
  const code = adCode?.trim() || ''
  if (url?.includes('/share/')) return json({ message: 'Share links have no reel ID. Open it and paste the full /reel/ URL.' }, 400)
  const shortcode = extractShortcodeFromUrl(url?.trim())
  if (!shortcode) return json({ message: 'Could not read a reel ID from that link' }, 400)

  try {
    // A: what reel does the given code belong to?
    let codeReel: Content | undefined
    if (code) {
      codeReel = (await lookup('ad_codes', code))[0]
      if (codeReel && extractShortcodeFromUrl(codeReel.permalink) === shortcode) {
        return json({ status: 'correct', shortcode, content: codeReel })
      }
    }

    // B: what is the real code for this reel?
    const reel = (await lookup('permalinks', `https://www.instagram.com/reel/${shortcode}/`))[0]
    const correctCode = reel?.partnership_info?.find(p => p.ad_code)?.ad_code
    if (correctCode) {
      // Code matched by string even if A missed it (e.g. permalink format differs).
      if (correctCode === code) return json({ status: 'correct', shortcode, content: reel })
      return json({ status: 'wrong', shortcode, correctCode, content: reel, givenCodeBelongsTo: codeReel?.permalink ?? null })
    }
    return json({ status: 'not_found', shortcode, content: reel ?? null, givenCodeBelongsTo: codeReel?.permalink ?? null })
  } catch (e: any) {
    console.error('⚠️ adcode-check Meta error', e?.message)
    return json({ message: e?.message || 'Meta API error' }, e?.status || 502)
  }
}

import { getUidFromAuthHeader } from '../../../lib/firebaseAdmin'

export async function GET(request: Request) {
  // Middleware only checks the cookie exists; verify it before spending RapidAPI credits
  try { await getUidFromAuthHeader(request.headers) } catch { return Response.json({ message: 'Unauthorized' }, { status: 401 }) }
  const id = new URL(request.url).searchParams.get('id')
  if (!id || !/^\d+$/.test(id)) return Response.json({ message: 'Missing or invalid ad id' }, { status: 400 })
  const key = process.env.RAPIDAPI_KEY
  if (!key) return Response.json({ message: 'RAPIDAPI_KEY not configured' }, { status: 500 })

  const host = 'facebook-ads-library-scraper-api.p.rapidapi.com'
  // cache_max_age=7d: cached results are free, live scrape costs 1 credit
  const resp = await fetch(`https://${host}/ad/transcript?cache_max_age=7d&id=${id}`, {
    headers: { 'x-rapidapi-host': host, 'x-rapidapi-key': key },
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) return Response.json({ message: data?.message ?? 'Transcript request failed' }, { status: resp.status })
  return Response.json({ transcript: data.transcript ?? null, available: !!data.transcript_available })
}

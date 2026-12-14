import { getUidFromAuthHeader } from '../../../lib/firebaseAdmin'
import { NextResponse } from 'next/server'
import { extractShortcodeFromUrl } from '../../../utils/extractShortcode'

const ROCKETAPI_KEY = process.env.ROCKET_API_TOKEN
const ROCKETAPI_BASE = 'https://v1.rocketapi.io/instagram/media'

export async function POST(req: Request) {
  // Middleware only checks the cookie exists; verify it before doing any paid or storage work
  try { await getUidFromAuthHeader(req.headers) } catch { return Response.json({ message: "Unauthorized" }, { status: 401 }) }
  try {
    const body = await req.json()
    const { url } = body

    if (!url) {
      return NextResponse.json({ error: 'Instagram URL is required' }, { status: 400 })
    }

    // Step 1: Extract shortcode from URL
    const shortcode = extractShortcodeFromUrl(url)
    if (!shortcode) {
      return NextResponse.json({ error: 'Could not extract shortcode from URL' }, { status: 400 })
    }

    console.log('[instagram-media] Extracted shortcode:', shortcode)
    if (!ROCKETAPI_KEY) {
      return NextResponse.json({ error: 'Server missing ROCKET_API_TOKEN' }, { status: 500 })
    }

    // Step 2: Get media ID by shortcode
    console.log('[instagram-media] Fetching media ID...')
    const idResponse = await fetch(`${ROCKETAPI_BASE}/get_id_by_shortcode`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${ROCKETAPI_KEY}`
      },
      body: JSON.stringify({ shortcode })
    })

    if (!idResponse.ok) {
      const errorText = await idResponse.text()
      console.error('[instagram-media] Failed to get ID:', errorText)
      return NextResponse.json(
        { error: 'Failed to get media ID', details: errorText },
        { status: idResponse.status }
      )
    }

    const idData = await idResponse.json()
    console.log('[instagram-media] Got media ID:', idData.id)

    if (!idData.id) {
      return NextResponse.json({ error: 'No ID returned from RocketAPI' }, { status: 500 })
    }

    // Step 3: Get media info by shortcode
    console.log('[instagram-media] Fetching media info...')
    const infoResponse = await fetch(`${ROCKETAPI_BASE}/get_info_by_shortcode`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${ROCKETAPI_KEY}`
      },
      body: JSON.stringify({ shortcode })
    })

    if (!infoResponse.ok) {
      const errorText = await infoResponse.text()
      console.error('[instagram-media] Failed to get info:', errorText)
      return NextResponse.json(
        { error: 'Failed to get media info', details: errorText },
        { status: infoResponse.status }
      )
    }

    const mediaInfo = await infoResponse.json()
    console.log('[instagram-media] Got media info successfully')

    return NextResponse.json({
      success: true,
      shortcode,
      mediaId: idData.id,
      mediaInfo
    })

  } catch (error: any) {
    console.error('[instagram-media] Error:', error)
    return NextResponse.json(
      { error: 'Server error', details: error?.message || String(error) },
      { status: 500 }
    )
  }
}

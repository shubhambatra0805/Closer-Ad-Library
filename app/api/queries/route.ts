import { NextResponse } from 'next/server'
import { getUidFromAuthHeader } from '../../../lib/firebaseAdmin'
import { autoTrackConfirmed } from '../../../lib/autoTrack'
import { runPool } from '../../../lib/pool'

const COLLECTION = process.env.FIRESTORE_COLLECTION || 'queries'

async function getFirestore() {
  const { Firestore } = await import('@google-cloud/firestore')
  const projectId = process.env.FIRESTORE_PROJECT_ID
  if (process.env.NEXT_SA_KEY) {
    try {
      let raw = process.env.NEXT_SA_KEY
      let creds: any
      try {
        creds = JSON.parse(raw)
      } catch {
        const decoded = Buffer.from(raw, 'base64').toString('utf8')
        creds = JSON.parse(decoded)
      }
      if (creds.private_key && typeof creds.private_key === 'string') {
        creds.private_key = creds.private_key.replace(/\\n/g, '\n')
      }
      return new Firestore({ projectId: projectId || creds.project_id, credentials: { client_email: creds.client_email, private_key: creds.private_key }, preferRest: true })
    } catch (err) {
      console.warn('[queries] NEXT_SA_KEY present but failed to parse JSON; falling back to ADC')
    }
  }
  if (!projectId) {
    throw new Error('Firestore project ID missing. Set FIRESTORE_PROJECT_ID or provide NEXT_SA_KEY.')
  }
  return new Firestore({ projectId, preferRest: true })
}

export async function GET(request: Request) {
  try {
    // require auth via Bearer ID token and get UID
    let uid: string
    try {
      uid = await getUidFromAuthHeader(request.headers)
    } catch (e: any) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
    }

    const firestore = await getFirestore()

    // simple list: latest 200 queries for this user
    const limit = Number(process.env.QUERIES_LIST_LIMIT || 200)
    const snapshot = await firestore.collection(COLLECTION).where('uid', '==', uid).orderBy('last_queried', 'desc').limit(limit).get()
    const items: any[] = []
    
    // Fetch each query with its tracked ads from subcollection, 10 at a time; the index keeps newest-first order
    await runPool([...snapshot.docs.entries()], 10, async ([i, doc]) => {
      const data = doc.data()
      // Get tracked ads from subcollection
      const trackedAdsSnapshot = await doc.ref.collection('tracked_ads').get()
      const ads = new Map<string, any>(trackedAdsSnapshot.docs.map(adDoc => [adDoc.id, adDoc.data()]))
      try { await autoTrackConfirmed(doc.ref, data, ads, request.headers.get('cookie')) } catch (e) { console.warn('autoTrack failed for', doc.id, e) }
      const trackedAds = [...ads].map(([id, ad]) => ({ ...ad, id }))
      
      // Cloud Run writes some dates as Firestore Timestamps, the app writes ISO strings; send ISO so the UI never shows "Invalid Date"
      const iso = (v: any) => (typeof v?.toDate === 'function' ? v.toDate().toISOString() : v)
      items[i] = {
        id: doc.id,
        ...data,
        created_at: doc.createTime?.toDate().toISOString() ?? null,
        last_queried: iso(data.last_queried),
        last_refreshed: iso(data.last_refreshed),
        tracked_ads: trackedAds
      }
    })
    
    return NextResponse.json({ items })
  } catch (err: any) {
    console.error('Error listing queries', err)
    return NextResponse.json({ message: 'Error listing queries', details: err?.message || String(err) }, { status: 500 })
  }
}

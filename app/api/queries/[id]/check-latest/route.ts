import { NextRequest, NextResponse } from 'next/server'
import { getUidFromAuthHeader } from '../../../../../lib/firebaseAdmin'
import { getIdTokenClient } from '../../../../../lib/getIdToken'
import { checkPhase, type LatestCheck } from '../../../../../lib/latestCheck'

const COLLECTION = process.env.FIRESTORE_COLLECTION || 'queries'

async function getFirestore() {
  const { Firestore } = await import('@google-cloud/firestore')
  const projectId = process.env.FIRESTORE_PROJECT_ID
  if (process.env.NEXT_SA_KEY) {
    const raw = process.env.NEXT_SA_KEY
    const creds = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'))
    return new Firestore({ projectId: projectId || creds.project_id, credentials: { client_email: creds.client_email, private_key: String(creds.private_key).replace(/\\n/g, '\n') }, preferRest: true })
  }
  return new Firestore({ projectId, preferRest: true })
}

// Loads the query and confirms it belongs to the caller. Page id and phashes come from here, never from the browser.
async function loadQuery(req: NextRequest, params: Promise<{ id: string }>) {
  let uid: string
  try {
    uid = await getUidFromAuthHeader(req.headers)
  } catch {
    return { error: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }) }
  }
  const { id } = await params
  const firestore = await getFirestore()
  const ref = firestore.collection(COLLECTION).doc(id)
  const data = (await ref.get()).data() as any
  if (!data) return { error: NextResponse.json({ message: 'Query not found' }, { status: 404 }) }
  if (data.uid !== uid) return { error: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) }
  const pageId = String(data.page_id ?? data.response?.page_id ?? '')
  const phashes = data.query_phashes ?? data.response?.query_phashes
  if (!/^\d+$/.test(pageId) || !Array.isArray(phashes) || !phashes.length) {
    return { error: NextResponse.json({ message: 'This video has no brand or fingerprints to check' }, { status: 400 }) }
  }
  return { firestore, ref, data, pageId, phashes }
}

async function post(base: string, path: string, data: any) {
  const url = base.replace(/\/$/, '')
  const client = await getIdTokenClient(url)
  return (await client.request({ url: `${url}${path}`, method: 'POST', data } as any)).data as any
}

// Compares the video with every stored ad of the brand; returns the search response only when there is a confirmed match
async function findMatch(q: { pageId?: string; phashes?: string[] }) {
  const found = await post(process.env.CLOUD_RUN_URL!, '/search', { phashes: q.phashes, page_id: q.pageId })
  return Array.isArray(found?.results) && found.results.some((r: any) => r?.confirmed_match) ? found : null
}

// auto_tracked: false makes lib/autoTrack.ts add the match when the page next loads the query
const matchUpdate = (q: { data?: any }, found: any) => ({ response: { ...q.data.response, ...found }, auto_tracked: false })

// POST - Start checking the brand's live ads (joins a check that is already running or recent)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const q = await loadQuery(req, params)
    if (q.error) return q.error

    const check: LatestCheck = {
      phase: 'checking',
      startedAt: new Date().toISOString(),
      newBrand: !q.data.latest_check && q.data.response?.total_matches === 0,
    }
    // Ads may have been saved since this video was last compared; a match here costs no RapidAPI request
    const found = await findMatch(q)
    if (found) {
      check.phase = 'matched'
      check.checkedAt = check.startedAt
      await q.ref.update({ latest_check: check, ...matchUpdate(q, found) })
      return NextResponse.json(check)
    }
    if (!process.env.ADS_FETCHER_URL) {
      check.phase = 'unavailable'
    } else {
      try {
        await post(process.env.ADS_FETCHER_URL, '/fetch', { page_id: q.pageId })
      } catch (e: any) {
        console.error('[check-latest] could not start fetch for', q.pageId, e?.message)
        check.phase = 'failed'
      }
    }
    await q.ref.update({ latest_check: check })
    return NextResponse.json(check)
  } catch (err: any) {
    console.error('Error starting latest-ads check:', err)
    return NextResponse.json({ message: 'Error starting check' }, { status: 500 })
  }
}

// GET - Compare the video with everything stored so far and report progress
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const q = await loadQuery(req, params)
    if (q.error) return q.error
    const check = q.data.latest_check as LatestCheck | undefined
    if (!check) return NextResponse.json({ message: 'No check started' }, { status: 409 })
    if (check.phase !== 'checking') return NextResponse.json(check)

    // Read progress before searching: an ad stored in between is then found by the search, not missed
    const runDoc = await q.firestore.collection('brand_fetches').doc(q.pageId).get()
    const run = runDoc.data() as any
    const pending = (await q.firestore.collection('ads').where('page_id', '==', q.pageId).where('status', 'in', ['queued', 'started']).count().get()).data().count

    const found = await findMatch(q)
    const phase = checkPhase(run, pending, !!found, Date.now())
    if (phase === 'restart') {
      await post(process.env.ADS_FETCHER_URL!, '/fetch', { page_id: q.pageId })
      return NextResponse.json(check)
    }
    if (phase === 'checking') return NextResponse.json({ ...check, newAds: run.newAds ?? 0 })

    const finishedAt = run?.finishedAt?.toDate?.()
    const result: LatestCheck = { ...check, phase, checkedAt: (phase !== 'matched' && finishedAt ? finishedAt : new Date()).toISOString() }
    await q.ref.update({ latest_check: result, ...(found ? matchUpdate(q, found) : {}) })
    if (found && run?.status === 'running') {
      await post(process.env.ADS_FETCHER_URL!, '/stop', { page_id: q.pageId, run_id: run.runId })
        .catch((e: any) => console.warn('[check-latest] could not stop fetch for', q.pageId, e?.message))
    }
    return NextResponse.json(result)
  } catch (err: any) {
    console.error('Error reading latest-ads check:', err)
    return NextResponse.json({ message: 'Error checking latest ads' }, { status: 500 })
  }
}

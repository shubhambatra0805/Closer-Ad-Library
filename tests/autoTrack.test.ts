// Run: npx tsx tests/autoTrack.test.ts
import assert from 'node:assert/strict'
import { autoTrackConfirmed } from '../lib/autoTrack'

async function main() {
  const writes: string[] = []
  // No get(): any re-read of an ad fails the test
  const ref = {
    collection: () => ({ doc: (id: string) => ({ set: async () => { writes.push(id) } }) }),
    update: async () => { writes.push('query') }
  }
  let lookups = 0
  globalThis.fetch = (async () => { lookups++; return Response.json({ adInfo: { isActive: true } }) }) as typeof fetch
  const response = { results: ['1', '2'].map(ad_id => ({ ad_id, confirmed_match: true })) }

  // First run: saves only the missing ad and adds it to the caller's map
  const ads = new Map<string, any>([['1', { adId: '1', adInfo: {} }]])
  await autoTrackConfirmed(ref, { response }, ads, null)
  assert.deepEqual(writes, ['2', 'query'])
  assert.equal(ads.get('2').adInfo.isActive, true)

  // Already processed: no lookups, no writes, and a removed ad stays removed
  ads.delete('1')
  await autoTrackConfirmed(ref, { response, auto_tracked: true }, ads, null)
  assert.equal(writes.length, 2)
  assert.equal(lookups, 1)

  // Saved without details: looked up again
  ads.set('2', { adId: '2', autoTracked: true, adInfo: null })
  await autoTrackConfirmed(ref, { response, auto_tracked: true }, ads, null)
  assert.equal(ads.get('2').adInfo.isActive, true)
  assert.equal(lookups, 2)
  console.log('autoTrack tests passed')
}
main().catch(e => { console.error(e); process.exit(1) })

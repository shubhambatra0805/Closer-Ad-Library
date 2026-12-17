// Run: node --experimental-strip-types tests/pool.test.ts
import assert from 'node:assert/strict'
// @ts-ignore -- node runs .ts imports directly; tsc wants allowImportingTsExtensions
import { runPool } from '../lib/pool.ts'

async function main() {
  const done: number[] = []
  let active = 0, peak = 0
  await runPool([...Array(12).keys()], 5, async n => {
    peak = Math.max(peak, ++active)
    await new Promise(r => setTimeout(r, 5))
    active--
    done.push(n)
  })
  assert.deepEqual(done.sort((a, b) => a - b), [...Array(12).keys()])
  assert.equal(peak, 5)
  await runPool([], 5, async () => assert.fail('no items, no work'))
  console.log('pool tests passed')
}
main().catch(e => { console.error(e); process.exit(1) })

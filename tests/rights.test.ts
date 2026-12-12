// Run: node --test tests/rights.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly; tsc wants allowImportingTsExtensions
import { firstUseDate, rightsStatus } from '../lib/rights.ts'

const DAY = 86_400_000
const t0 = Date.UTC(2026, 11, 1) / 1000

test('relaunch as a new ad keeps the original first-use date', () => {
  const stored = new Date(t0 * 1000).toISOString()
  const relaunched = [{ startDate: t0 + 20 * 86400 }]
  assert.equal(firstUseDate(relaunched, stored)?.getTime(), t0 * 1000)
})

test('earliest ad start wins when nothing stored', () => {
  assert.equal(firstUseDate([{ startDate: t0 + 86400 }, { startDateString: new Date(t0 * 1000).toISOString() }])?.getTime(), t0 * 1000)
  assert.equal(firstUseDate([{}], null), null)
})

test('remaining, exceeded and expiry', () => {
  const first = new Date(t0 * 1000)
  assert.deepEqual(rightsStatus(30, first, t0 * 1000 + 6 * DAY), { remaining: 24, exceeded: false, expiresAt: new Date(t0 * 1000 + 30 * DAY) })
  assert.equal(rightsStatus(30, first, t0 * 1000 + 35 * DAY)?.exceeded, true)
  assert.equal(rightsStatus(null, first), null)
  assert.equal(rightsStatus(30, null), null)
})

// Run: node --experimental-strip-types --test tests/rights.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly; tsc wants allowImportingTsExtensions
import { updateRuns, activeDays, rightsStatus, runsFor } from '../lib/rights.ts'

// Noon IST on 1 Dec 2026, so day boundaries are unambiguous
const D1 = Date.UTC(2026, 11, 1, 6, 30)
const DAY = 86_400_000
const iso = (t: number) => new Date(t).toISOString()
const sec = (t: number) => t / 1000

test('first sight seeds a run from Meta dates', () => {
  assert.deepEqual(updateRuns(null, { isActive: true, startDate: sec(D1) }), [{ start: iso(D1), end: null }])
  assert.deepEqual(updateRuns(null, { isActive: false, startDate: sec(D1), endDate: sec(D1 + 4 * DAY) }), [{ start: iso(D1), end: iso(D1 + 4 * DAY) }])
  assert.deepEqual(updateRuns(null, { startDate: sec(D1) }), [], 'no live status -> nothing recorded')
})

test('pause closes the run with Meta end date, resume opens a new one from last check', () => {
  let runs = updateRuns(null, { isActive: true, startDate: sec(D1) })
  runs = updateRuns(runs, { isActive: false, startDate: sec(D1), endDate: sec(D1 + 9 * DAY) }, iso(D1 + 9 * DAY), new Date(D1 + 10 * DAY))
  assert.deepEqual(runs, [{ start: iso(D1), end: iso(D1 + 9 * DAY) }])
  runs = updateRuns(runs, { isActive: true, startDate: sec(D1) }, iso(D1 + 29 * DAY), new Date(D1 + 30 * DAY))
  assert.deepEqual(runs[1], { start: iso(D1 + 29 * DAY), end: null })
  assert.equal(updateRuns(runs, { isActive: true }, null).length, 2, 'still live -> unchanged')
})

test('the reported bug: 10 days live, 20 paused, live again counts only live days', () => {
  const runs = [{ start: iso(D1), end: iso(D1 + 9 * DAY) }, { start: iso(D1 + 30 * DAY), end: null }]
  // Day 1-10 plus day 31-36 = 16 days, not 36
  assert.equal(activeDays(runs, D1 + 35 * DAY), 16)
  assert.deepEqual(rightsStatus(30, runs, D1 + 35 * DAY), { used: 16, remaining: 14, exceeded: false })
})

test('overlapping ads count each day once; exceeded flips past the limit', () => {
  const a = { start: iso(D1), end: iso(D1 + 4 * DAY) }
  const b = { start: iso(D1 + 2 * DAY), end: iso(D1 + 6 * DAY) }
  assert.equal(activeDays([a, b]), 7)
  assert.equal(rightsStatus(5, [a, b])?.exceeded, true)
  assert.equal(rightsStatus(null, [a]), null)
  assert.equal(rightsStatus(30, []), null)
})

test('ads saved before runs existed fall back to Meta dates', () => {
  assert.deepEqual(runsFor({}, { isActive: false, startDate: sec(D1), endDate: sec(D1 + DAY) }), [{ start: iso(D1), end: iso(D1 + DAY) }])
  assert.deepEqual(runsFor({ runs: [{ start: iso(D1), end: null }] }, null), [{ start: iso(D1), end: null }])
})

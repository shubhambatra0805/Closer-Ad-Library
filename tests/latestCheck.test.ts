// Run: node --experimental-strip-types --test tests/latestCheck.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly
import { checkPhase } from '../lib/latestCheck.ts'

const now = 1_000_000_000
const min = (n: number) => now - n * 60_000
const at = (n: number) => ({ toMillis: () => min(n) })

test('a match wins over any run state', () => {
  for (const run of [null, { status: 'failed' }, { status: 'running', heartbeatAt: min(1) }]) assert.equal(checkPhase(run, 5, true, now), 'matched')
})
test('never says no_match before the check has finished', () => {
  assert.equal(checkPhase({ status: 'running', heartbeatAt: at(1) }, 0, false, now), 'checking')
  assert.equal(checkPhase({ status: 'done', finishedAt: at(1) }, 3, false, now), 'checking')
  assert.equal(checkPhase({ status: 'done', finishedAt: at(1) }, 0, false, now), 'no_match')
})
test('failures and partial checks are not reported as no_match', () => {
  assert.equal(checkPhase({ status: 'running', heartbeatAt: at(11) }, 0, false, now), 'failed')
  assert.equal(checkPhase({ status: 'failed' }, 0, false, now), 'failed')
  assert.equal(checkPhase(undefined, 0, false, now), 'failed')
  assert.equal(checkPhase({ status: 'partial', finishedAt: at(1) }, 0, false, now), 'partial')
})
test('stuck ads do not keep it checking forever; a stopped run restarts', () => {
  assert.equal(checkPhase({ status: 'done', finishedAt: at(11) }, 3, false, now), 'no_match')
  assert.equal(checkPhase({ status: 'stopped', finishedAt: at(1) }, 0, false, now), 'restart')
})

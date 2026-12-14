// Run: node --experimental-strip-types --test tests/allowlist.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly
import { isEmailAllowed } from '../lib/allowlist.ts'

const env = { ALLOWED_EMAIL_DOMAINS: 'closer.com', ALLOWED_EMAILS: 'Ext@Gmail.com' }

test('allows listed domain and listed email, case-insensitive', () => {
  assert.equal(isEmailAllowed('a@CLOSER.com', true, env), true)
  assert.equal(isEmailAllowed('ext@gmail.com', true, env), true)
})
test('rejects others, unverified, missing, look-alike domains', () => {
  assert.equal(isEmailAllowed('x@gmail.com', true, env), false)
  assert.equal(isEmailAllowed('a@closer.com', false, env), false)
  assert.equal(isEmailAllowed(undefined, true, env), false)
  assert.equal(isEmailAllowed('a@evilcloser.com', true, env), false)
  assert.equal(isEmailAllowed('a@closer.com.evil.io', true, env), false)
})
test('fails closed with no config', () => {
  assert.equal(isEmailAllowed('a@closer.com', true, {}), false)
})

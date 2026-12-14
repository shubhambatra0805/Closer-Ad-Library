// Run: node --experimental-strip-types --test tests/brand.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly
import { pickBrand } from '../lib/brand.ts'

test('keeps only the three brand fields', () => {
  assert.deepEqual(pickBrand({ name: ' Nike ', page_id: 123, ig_username: 'nike', uid: 'x', owner: 'y' }), { name: 'Nike', page_id: '123', ig_username: 'nike' })
})
test('rejects empty, non-numeric page_id, and wrong types', () => {
  assert.equal(pickBrand({}), null)
  assert.equal(pickBrand(null), null)
  assert.equal(pickBrand({ page_id: '12a' }), null)
  assert.equal(pickBrand({ name: { $gt: '' } }), null)
  assert.equal(pickBrand({ name: 'x'.repeat(201) }), null)
})

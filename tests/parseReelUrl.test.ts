import { test } from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore -- node --test runs .ts imports directly
import { parseReelUrl } from '../utils/parseReelUrl.ts'

test('accepts reel links in their common forms', () => {
  for (const url of [
    'https://www.instagram.com/reel/DUS9Fr9j51U/',
    'https://instagram.com/reel/DUS9Fr9j51U',
    'http://m.instagram.com/reels/DUS9Fr9j51U/',
    'https://www.instagram.com/reel/DUS9Fr9j51U/?igsh=abc123',
    '  www.instagram.com/reel/DUS9Fr9j51U/  ',
    'https://www.instagram.com/reel/Ab_c-9/',
  ]) assert.ok('shortcode' in parseReelUrl(url), url)
  assert.deepEqual(parseReelUrl('https://www.instagram.com/reel/DUS9Fr9j51U/?igsh=x'), { shortcode: 'DUS9Fr9j51U' })
})

test('rejects everything else with a specific message', () => {
  const err = (url: string) => (parseReelUrl(url) as any).error
  assert.match(err(''), /Paste an Instagram reel link/)
  assert.match(err('hello world'), /full Instagram reel link/)
  assert.match(err('https://google.com/foo'), /Only instagram.com/)
  assert.match(err('https://instagram.com.evil.com/reel/abc'), /Only instagram.com/)
  assert.match(err('https://evilinstagram.com/reel/abc'), /Only instagram.com/)
  assert.match(err('ftp://instagram.com/reel/abc'), /Only instagram.com/)
  assert.match(err('https://www.instagram.com/share/reel/abc123'), /Share links/)
  assert.match(err('https://www.instagram.com/p/DUS9Fr9j51U/'), /isn't a reel link/)
  assert.match(err('https://www.instagram.com/lizolindia/'), /isn't a reel link/)
  assert.match(err('https://www.instagram.com/stories/x/123/'), /isn't a reel link/)
  assert.match(err('https://www.instagram.com/reel/'), /isn't a reel link/)
  assert.match(err('https://www.instagram.com/reel/abc/extra'), /isn't a reel link/)
  assert.match(err('https://www.instagram.com/reel/ab%20c/'), /isn't a reel link/)
})

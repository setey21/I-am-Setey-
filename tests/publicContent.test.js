import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { publishedContentOrFallback } from '../src/utils/publicContent.js'

describe('public published-content rendering', () => {
  it('uses an empty published response instead of falling back to stale bundled content', () => {
    assert.deepEqual(publishedContentOrFallback(true, [], ['old static item']), [])
  })

  it('keeps the existing bundled fallback when the public API is unavailable', () => {
    assert.deepEqual(publishedContentOrFallback(false, [], ['existing item']), ['existing item'])
  })
})

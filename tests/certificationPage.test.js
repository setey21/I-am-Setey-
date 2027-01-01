import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canonicalCertificationUrl,
  linkedInShareUrl,
} from '../src/utils/certificationPage.js'

test('builds a canonical certification URL using the public slug', () => {
  assert.equal(
    canonicalCertificationUrl('cloud-foundations', 'https://i-am-setey.vercel.app/'),
    'https://i-am-setey.vercel.app/certifications/cloud-foundations',
  )
  assert.equal(
    canonicalCertificationUrl('certificate & skills', 'https://example.com'),
    'https://example.com/certifications/certificate%20%26%20skills',
  )
})

test('encodes the canonical URL for LinkedIn sharing', () => {
  const url = 'https://i-am-setey.vercel.app/certifications/cloud-foundations'
  assert.equal(
    linkedInShareUrl(url),
    `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  )
})

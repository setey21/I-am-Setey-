import assert from 'node:assert/strict'
import test from 'node:test'
import { withPortfolioFallback } from '../src/utils/profileLinks.js'

test('does not append the same portfolio URL a second time', () => {
  const profileLinks = [
    { url: 'https://github.com/setey21', label: 'GitHub' },
    { url: 'https://i-am-setey.vercel.app/', label: 'Portfolio' },
  ]

  assert.equal(
    withPortfolioFallback(profileLinks, 'https://i-am-setey.vercel.app', 'Portfolio'),
    profileLinks,
  )
})

test('adds the portfolio fallback when no profile link points to it', () => {
  const profileLinks = [{ url: 'https://github.com/setey21', label: 'GitHub' }]

  assert.deepEqual(
    withPortfolioFallback(profileLinks, 'https://i-am-setey.vercel.app/', 'Portfolio'),
    [
      ...profileLinks,
      { url: 'https://i-am-setey.vercel.app/', label: 'Portfolio' },
    ],
  )
})

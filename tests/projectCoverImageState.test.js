import assert from 'node:assert/strict'
import test from 'node:test'
import { projectCoverImageState } from '../src/utils/projectCoverImageState.js'

test('shows loading until the current cover URL has loaded', () => {
  assert.equal(projectCoverImageState('https://cdn.example/cover.jpg', '', ''), 'loading')
  assert.equal(
    projectCoverImageState('https://cdn.example/cover.jpg', 'https://cdn.example/cover.jpg', ''),
    'loaded',
  )
})

test('uses the fallback for missing, blank, or failed cover URLs', () => {
  assert.equal(projectCoverImageState('', '', ''), 'fallback')
  assert.equal(projectCoverImageState('   ', '', ''), 'fallback')
  assert.equal(
    projectCoverImageState('https://cdn.example/broken.jpg', '', 'https://cdn.example/broken.jpg'),
    'fallback',
  )
})

test('treats a new source as loading instead of reusing the prior image state', () => {
  assert.equal(
    projectCoverImageState('https://cdn.example/new.jpg', 'https://cdn.example/old.jpg', 'https://cdn.example/old.jpg'),
    'loading',
  )
})

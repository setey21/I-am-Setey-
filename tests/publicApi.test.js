import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { publicApi } from '../src/api/publicApi.js'

const originalFetch = globalThis.fetch

after(() => {
  globalThis.fetch = originalFetch
})

describe('localized public API requests', () => {
  it('requests skills, projects, and videos using the selected language', async () => {
    const requests = []
    globalThis.fetch = async (url) => {
      requests.push(url)
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ items: [] }),
      }
    }

    await publicApi.skills({ language: 'ti' })
    await publicApi.projects({ language: 'ti' })
    await publicApi.videos('ti')

    assert.deepEqual(requests, [
      '/api/v1/public/skills?language=ti',
      '/api/v1/public/projects?language=ti',
      '/api/v1/public/videos?language=ti',
    ])
  })
})

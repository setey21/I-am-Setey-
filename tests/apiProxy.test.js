import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { describe, it } from 'node:test'
import viteConfig from '../vite.config.js'

describe('same-origin API proxy configuration', () => {
  it('proxies local API requests to the local backend', () => {
    assert.equal(viteConfig.server.proxy['/api'].target, 'http://localhost:4000')
  })

  it('routes deployed API requests to the existing Render backend before SPA rewrites', async () => {
    const vercelConfig = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
    const apiIndex = vercelConfig.rewrites.findIndex(({ source }) => source === '/api/:path*')
    const adminIndex = vercelConfig.rewrites.findIndex(({ source }) => source === '/admin/:path*')

    assert.ok(apiIndex >= 0)
    assert.equal(
      vercelConfig.rewrites[apiIndex].destination,
      'https://i-am-setey-backend.onrender.com/api/:path*',
    )
    assert.ok(apiIndex < adminIndex)
  })
})

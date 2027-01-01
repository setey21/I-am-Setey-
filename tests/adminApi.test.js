import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import { adminApi } from '../src/api/adminApi.js'

const originalFetch = globalThis.fetch
const originalWindow = globalThis.window

after(() => {
  globalThis.fetch = originalFetch
  if (originalWindow === undefined) delete globalThis.window
  else globalThis.window = originalWindow
})

function mockResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => payload,
  }
}

describe('same-origin administrator API session', () => {
  it('sends session and project requests through the same-origin API with cookies', async () => {
    const requests = []
    globalThis.fetch = async (url, options) => {
      requests.push({ url, options })
      return mockResponse(200, { authenticated: true, items: [] })
    }

    await adminApi.session()
    await adminApi.projects()

    assert.deepEqual(requests.map(({ url }) => url), [
      '/api/v1/auth/session',
      '/api/v1/admin/projects',
    ])
    assert.ok(requests.every(({ options }) => options.credentials === 'include'))
  })

  it('redirects expired admin sessions to login without weakening endpoint authorization', async () => {
    let redirect
    globalThis.window = {
      location: {
        pathname: '/admin',
        replace(path) { redirect = path },
      },
    }
    globalThis.fetch = async () => mockResponse(401, { error: 'Session is invalid or expired.' })

    await assert.rejects(adminApi.projects(), /Session is invalid or expired/)
    assert.equal(redirect, '/admin/login')
  })

  it('does not redirect for invalid login credentials or permission failures', async () => {
    let redirect
    globalThis.window = {
      location: {
        pathname: '/admin/login',
        replace(path) { redirect = path },
      },
    }
    globalThis.fetch = async () => mockResponse(401, { error: 'Email or password is incorrect.' })
    await assert.rejects(adminApi.login('admin@example.test', 'wrong-password'))
    assert.equal(redirect, undefined)

    globalThis.window.location.pathname = '/admin'
    globalThis.fetch = async () => mockResponse(403, { error: 'You do not have permission to perform this action.' })
    await assert.rejects(adminApi.projects())
    assert.equal(redirect, undefined)
  })
})

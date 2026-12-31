import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import loginHandler from '../api/admin/login.js'
import logoutHandler from '../api/admin/logout.js'
import sessionHandler from '../api/admin/session.js'
import uploadHandler from '../api/admin/upload.js'

function createResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value },
    status(code) { this.statusCode = code; return this },
    json(payload) { this.body = payload; return this },
  }
}

describe('retired standalone administrator endpoints', () => {
  it('does not create or validate an independent admin-password session', () => {
    const login = createResponse()
    loginHandler({ method: 'POST', body: { password: 'anything' } }, login)

    const session = createResponse()
    sessionHandler({ method: 'GET', headers: { cookie: 'admin_session=forged' } }, session)

    assert.equal(login.statusCode, 410)
    assert.equal(session.statusCode, 410)
    assert.equal(login.headers['set-cookie'], undefined)
    assert.equal(session.headers['set-cookie'], undefined)
  })

  it('does not clear the database-backed admin cookie through a legacy endpoint', () => {
    const logout = createResponse()
    logoutHandler({ method: 'POST' }, logout)

    assert.equal(logout.statusCode, 410)
    assert.equal(logout.headers['set-cookie'], undefined)
  })

  it('rejects the standalone Vercel Blob upload route', () => {
    const response = createResponse()
    uploadHandler({
      method: 'POST',
      headers: { cookie: 'admin_session=forged' },
      body: {
        type: 'blob.generate-client-token',
        payload: { pathname: 'portfolio-cv/Setey-Brhaney-Haftie-CV.pdf' },
      },
    }, response)

    assert.equal(response.statusCode, 410)
    assert.equal(response.headers['cache-control'], 'no-store')
    assert.equal(response.body.error, 'The legacy Blob upload endpoint is retired. Use authenticated media management.')
  })
})

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  canViewAdminTab,
  firstAllowedAdminTab,
  hasAdminPermission,
} from '../src/utils/adminPermissions.js'
import { hasVerifiedAdminSession } from '../src/utils/adminSession.js'

describe('administrator permissions', () => {
  it('exposes only tabs granted by the backend session permissions', () => {
    const admin = { permissions: ['skills.manage', 'profile.view'] }

    assert.equal(canViewAdminTab(admin, 'skills'), true)
    assert.equal(canViewAdminTab(admin, 'profile'), true)
    assert.equal(canViewAdminTab(admin, 'projects'), false)
    assert.equal(canViewAdminTab(admin, 'education'), false)
    assert.equal(canViewAdminTab({ permissions: ['education.manage'] }, 'education'), true)
    assert.equal(canViewAdminTab({ permissions: ['experience.manage'] }, 'experience'), true)
    assert.equal(canViewAdminTab({ permissions: ['services.manage'] }, 'services'), true)
    assert.equal(canViewAdminTab({ permissions: ['blog.manage'] }, 'blog'), true)
    assert.equal(canViewAdminTab({ permissions: ['testimonials.manage'] }, 'testimonials'), true)
    assert.equal(canViewAdminTab({ permissions: ['contact.manage'] }, 'contacts'), true)
    assert.equal(canViewAdminTab({ permissions: ['settings.manage'] }, 'settings'), true)
    assert.equal(firstAllowedAdminTab(admin), 'profile')
    assert.equal(hasAdminPermission({ permissions: ['*'] }, 'projects.manage'), true)
  })

  it('treats only the backend verified session response as authenticated', () => {
    assert.equal(hasVerifiedAdminSession({ authenticated: true }), true)
    assert.equal(hasVerifiedAdminSession({ authenticated: false }), false)
    assert.equal(hasVerifiedAdminSession({ admin: { permissions: ['*'] } }), false)
    assert.equal(hasVerifiedAdminSession(null), false)
  })
})

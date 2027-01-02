import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blogMatchesLifecycle,
  classifyAuditActivity,
  projectMatchesLifecycle,
} from '../src/utils/contentLifecycle.js'

test('project lifecycle filters keep saved, publication, and featured independent', () => {
  const draftFeatured = {
    id: 'project-1',
    title: 'Draft flagship',
    slug: 'draft-flagship',
    is_published: false,
    is_featured: true,
  }

  assert.equal(projectMatchesLifecycle(draftFeatured, '', 'saved'), true)
  assert.equal(projectMatchesLifecycle(draftFeatured, '', 'draft'), true)
  assert.equal(projectMatchesLifecycle(draftFeatured, '', 'published'), false)
  assert.equal(projectMatchesLifecycle(draftFeatured, '', 'featured'), true)
})

test('blog lifecycle filtering requires publication date for published status', () => {
  const published = { id: 'blog-1', slug: 'published', status: 'published', published_at: '2027-01-01' }
  const stalePublished = { id: 'blog-2', slug: 'stale', status: 'published', published_at: null }
  const draft = { id: 'blog-3', slug: 'draft', status: 'draft', published_at: null }

  assert.equal(blogMatchesLifecycle(published, '', 'published'), true)
  assert.equal(blogMatchesLifecycle(stalePublished, '', 'published'), false)
  assert.equal(blogMatchesLifecycle(draft, '', 'draft'), true)
  assert.equal(blogMatchesLifecycle(draft, '', 'saved'), true)
})

test('audit classification uses verified action names', () => {
  assert.equal(classifyAuditActivity('project.create', 'project'), 'created')
  assert.equal(classifyAuditActivity('project.update', 'project'), 'updated')
  assert.equal(classifyAuditActivity('project.publish', 'project'), 'published')
  assert.equal(classifyAuditActivity('blog.unpublish', 'blog_post'), 'unpublished')
  assert.equal(classifyAuditActivity('project.delete', 'project'), null)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createResumeDraft,
  resumeMatchesFilter,
  resumePayloadFromDraft,
} from '../src/utils/resumeManagement.js'

test('creates separate dynamic CV drafts for each selected file', () => {
  const first = createResumeDraft({ name: 'Frontend Developer.pdf' }, 'one', 1)
  const second = createResumeDraft({ name: 'Network Admin.pdf' }, 'two', 2)

  assert.notEqual(first.id, second.id)
  assert.equal(first.title, 'Frontend Developer')
  assert.equal(second.title, 'Network Admin')
  assert.equal(second.display_order, 2)
})

test('CV search includes position, department, and description with publication filters', () => {
  const resume = {
    title: 'Technical CV',
    position: 'Network Administrator',
    department: 'Infrastructure',
    description: 'Switching and routing',
    is_published: true,
  }

  assert.equal(resumeMatchesFilter(resume, 'routing', 'published'), true)
  assert.equal(resumeMatchesFilter(resume, 'network', 'all'), true)
  assert.equal(resumeMatchesFilter(resume, 'infrastructure', 'draft'), false)
})

test('serializes editable publication, featured, and order fields', () => {
  const payload = resumePayloadFromDraft({
    title: '  Backend CV ',
    position: 'Backend Engineer',
    department: 'Engineering',
    description: '  Node and PostgreSQL ',
    display_order: '4',
    is_published: false,
    is_featured: true,
  })

  assert.deepEqual(payload, {
    title: 'Backend CV',
    position: 'Backend Engineer',
    department: 'Engineering',
    description: 'Node and PostgreSQL',
    display_order: 4,
    is_published: false,
    is_primary: true,
    language_code: 'en',
  })
})

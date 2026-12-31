import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildProjectEditPayload,
  projectDraftFromRecord,
} from '../src/utils/projectEditPayload.js'

describe('project edit payload', () => {
  it('loads project metadata and existing category/technology relationships', () => {
    const project = {
      title: { en: 'Inventory app', am: 'Existing Amharic title' },
      slug: 'inventory-app',
      problem_statement: { en: 'Manual stock tracking' },
      main_features: ['Stock tracking', { en: 'Sales reports', ti: 'Existing Tigrinya feature' }],
      categories: [{ id: 'category-a' }],
      technologies: [{ technology_name: 'React' }, { technology_name: 'PostgreSQL' }],
    }

    const draft = projectDraftFromRecord(project)

    assert.equal(draft.title, 'Inventory app')
    assert.equal(draft.problem_statement, 'Manual stock tracking')
    assert.equal(draft.main_features, 'Stock tracking\nSales reports')
    assert.deepEqual(draft.category_ids, ['category-a'])
    assert.equal(draft.technologies, 'React, PostgreSQL')
  })

  it('omits unchanged localized fields so existing translations are preserved', () => {
    const original = {
      title: { en: 'Portfolio', am: 'Translated title', ti: 'Translated title' },
      problem_statement: { en: 'Current problem', om: 'Existing Oromo value' },
      main_features: ['Feature A'],
      categories: [{ id: 'category-a' }],
      technologies: [{ technology_name: 'React' }],
    }
    const payload = buildProjectEditPayload(projectDraftFromRecord(original), original)

    assert.equal('title' in payload, false)
    assert.equal('problem_statement' in payload, false)
    assert.equal('main_features' in payload, false)
    assert.equal('category_ids' in payload, false)
    assert.equal('technologies' in payload, false)
  })

  it('serializes changed details as English JSONB and updated relationships', () => {
    const original = {
      title: { en: 'Portfolio', am: 'Old Amharic title' },
      main_features: ['Feature A'],
      categories: [],
      technologies: [],
    }
    const draft = projectDraftFromRecord(original)
    draft.title = 'Updated portfolio'
    draft.problem_statement = 'New problem'
    draft.main_features = 'Feature B\nFeature C'
    draft.category_ids = ['category-b']
    draft.technologies = 'React, PostgreSQL'

    const payload = buildProjectEditPayload(draft, original)

    assert.deepEqual(payload.title, { en: 'Updated portfolio' })
    assert.deepEqual(payload.problem_statement, { en: 'New problem' })
    assert.deepEqual(payload.main_features, ['Feature B', 'Feature C'])
    assert.deepEqual(payload.category_ids, ['category-b'])
    assert.deepEqual(payload.technologies, [
      { technology_name: 'React' },
      { technology_name: 'PostgreSQL' },
    ])
  })

  it('clears an optional project cover only when the editor explicitly requests it', () => {
    const original = { cover_image_id: 'cover-id', categories: [], technologies: [] }
    const unchanged = buildProjectEditPayload(projectDraftFromRecord(original), original)
    assert.equal('cover_image_id' in unchanged, false)

    const draft = projectDraftFromRecord(original)
    draft.remove_cover_image = true
    const cleared = buildProjectEditPayload(draft, original)
    assert.equal(cleared.cover_image_id, null)
  })

  it('saves an explicitly selected existing cover image without changing unchanged covers', () => {
    const original = { cover_image_id: 'old-cover', categories: [], technologies: [] }
    const draft = projectDraftFromRecord(original)
    draft.cover_image_id = 'library-image'

    assert.equal(buildProjectEditPayload(draft, original).cover_image_id, 'library-image')
    assert.equal('cover_image_id' in buildProjectEditPayload(projectDraftFromRecord(original), original), false)
  })
})

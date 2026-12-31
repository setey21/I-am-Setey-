import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { skillFormPayload } from '../src/utils/skillFormPayload.js'

function form(values) {
  return { get: (key) => values[key] ?? null }
}

describe('one-record skill form payloads', () => {
  it('submits one skill with its selected category and publish controls', () => {
    const payload = skillFormPayload(form({
      category_id: 'tools',
      name: 'Postman',
      description: 'API testing',
      display_order: '7',
      is_featured: 'on',
      is_published: 'on',
    }), { orderWasChanged: true })

    assert.deepEqual(payload, {
      category_id: 'tools',
      name: 'Postman',
      description: 'API testing',
      is_featured: true,
      is_published: true,
      display_order: 7,
    })
  })

  it('preserves existing display order unless it changed and supports unpublishing', () => {
    const existingSkill = { display_order: 3 }
    const unchangedOrder = skillFormPayload(form({
      category_id: 'frontend',
      name: 'React.js',
      description: '',
      display_order: '3',
      is_featured: 'on',
      is_published: null,
    }), { existingSkill })
    assert.equal('display_order' in unchangedOrder, false)
    assert.equal(unchangedOrder.is_published, false)

    const changedOrder = skillFormPayload(form({
      category_id: 'frontend',
      name: 'React.js',
      description: '',
      display_order: '8',
      is_featured: null,
      is_published: null,
    }), { existingSkill })
    assert.equal(changedOrder.display_order, 8)
  })
})

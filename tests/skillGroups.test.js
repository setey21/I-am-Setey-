import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { filterSkillGroups, groupPublishedSkills } from '../src/utils/skillGroups.js'

describe('published skill grouping and search', () => {
  const rows = [
    { id: '1', category_id: 'tools', category_name: 'Tools', category_description: 'Developer platforms', name: 'Postman', description: 'API testing' },
    { id: '2', category_id: 'tools', category_name: 'Tools', category_description: 'Developer platforms', name: 'Git', description: 'Source control' },
    { id: '3', category_id: 'frontend', category_name: 'Frontend', category_description: 'User interfaces', name: 'React.js', description: 'Component-based UI' },
  ]

  it('keeps every Neon skill row as its own item inside its category', () => {
    const groups = groupPublishedSkills(rows)
    assert.equal(groups.length, 2)
    assert.deepEqual(groups[0].items.map((item) => item.id), ['1', '2'])
    assert.equal(groups[0].items.length, 2)
  })

  it('searches skill names, skill descriptions, category names, and category descriptions', () => {
    const groups = groupPublishedSkills(rows)
    assert.deepEqual(filterSkillGroups(groups, 'react').map((group) => group.category), ['Frontend'])
    assert.deepEqual(filterSkillGroups(groups, 'source control')[0].items.map((item) => item.name), ['Git'])
    assert.deepEqual(filterSkillGroups(groups, 'developer platforms')[0].items.map((item) => item.name), ['Postman', 'Git'])
    assert.deepEqual(filterSkillGroups(groups, 'missing'), [])
  })
})

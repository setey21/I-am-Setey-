import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  nextSkillDisplayOrder,
  skillDisplayOrderForSubmission,
} from '../src/utils/skillDisplayOrder.js'

describe('skill display order form', () => {
  it('defaults to 1 when no skills exist', () => {
    assert.equal(nextSkillDisplayOrder([]), 1)
  })

  it('uses the highest order across categories', () => {
    assert.equal(nextSkillDisplayOrder([
      { category_id: 'frontend', display_order: 2 },
      { category_id: 'backend', display_order: 9 },
      { category_id: 'design', display_order: 5 },
    ]), 10)
  })

  it('submits the calculated value only when the administrator manually changes it', () => {
    assert.equal(skillDisplayOrderForSubmission('10', false), undefined)
    assert.equal(skillDisplayOrderForSubmission('17', true), 17)
    assert.throws(() => skillDisplayOrderForSubmission('1.5', true), {
      message: 'Display order must be a positive integer.',
    })
  })

  it('does not override an existing order when an edit leaves it unchanged', () => {
    assert.equal(skillDisplayOrderForSubmission('6', false), undefined)
    assert.equal(skillDisplayOrderForSubmission('8', true), 8)
  })
})

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { formatYearRange } from '../src/utils/dateRange.js'

describe('education and experience year ranges', () => {
  it('formats database date values as a year-only range', () => {
    assert.equal(formatYearRange('2022-01-01', '2026-06-30'), '2022-2026')
  })

  it('does not shift years when PostgreSQL dates arrive as ISO timestamps', () => {
    assert.equal(formatYearRange(null, '2026-06-29T21:00:00.000Z'), '2026')
  })

  it('formats one-sided and same-year ranges without duplicate years', () => {
    assert.equal(formatYearRange(null, '2026-06-30'), '2026')
    assert.equal(formatYearRange('2026-01-01', '2026-06-30'), '2026')
  })
})

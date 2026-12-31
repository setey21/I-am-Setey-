function yearOf(value) {
  if (!value) return ''

  const match = String(value).match(/^(\d{4})(?:-\d{2}-\d{2})?(?:T.*)?$/)
  return match ? match[1] : ''
}

export function formatYearRange(startDate, endDate) {
  const startYear = yearOf(startDate)
  const endYear = yearOf(endDate)

  if (startYear && endYear && startYear !== endYear) {
    return `${startYear}-${endYear}`
  }

  return startYear || endYear
}

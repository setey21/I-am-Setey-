const MAX_POSTGRES_INTEGER = 2147483647

export function nextSkillDisplayOrder(skills) {
  const maximum = skills.reduce((currentMaximum, skill) => {
    const value = Number(skill.display_order)
    return Number.isSafeInteger(value) ? Math.max(currentMaximum, value) : currentMaximum
  }, 0)

  return maximum + 1
}

export function skillDisplayOrderForSubmission(value, wasChanged) {
  if (!wasChanged) return undefined

  const displayOrder = Number(value)
  if (!Number.isSafeInteger(displayOrder)
    || displayOrder < 1
    || displayOrder > MAX_POSTGRES_INTEGER) {
    throw new TypeError('Display order must be a positive integer.')
  }

  return displayOrder
}

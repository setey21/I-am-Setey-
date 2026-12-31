function normalizedText(value) {
  return String(value || '').normalize('NFKC').trim().toLocaleLowerCase()
}

export function groupPublishedSkills(skills) {
  const groups = new Map()
  for (const skill of skills) {
    const category = skill.category_name || 'Skills'
    const categoryId = skill.category_id || category
    if (!groups.has(categoryId)) {
      groups.set(categoryId, {
        category: typeof category === 'string' ? category : category.en || category.am || 'Skills',
        description: skill.category_description || '',
        items: [],
      })
    }
    groups.get(categoryId).items.push({
      id: skill.id,
      name: skill.name,
      description: skill.description || '',
    })
  }
  return [...groups.values()]
}

export function filterSkillGroups(groups, search) {
  const query = normalizedText(search)
  if (!query) return groups

  return groups.reduce((matches, group) => {
    if (normalizedText(group.category).includes(query)
      || normalizedText(group.description).includes(query)) {
      matches.push(group)
      return matches
    }

    const items = group.items.filter((item) => {
      const name = typeof item === 'string' ? item : item.name
      const description = typeof item === 'string' ? '' : item.description
      return normalizedText(name).includes(query) || normalizedText(description).includes(query)
    })
    if (items.length) matches.push({ ...group, items })
    return matches
  }, [])
}

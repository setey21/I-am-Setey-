const localizedFields = [
  'title',
  'short_description',
  'full_description',
  'problem_statement',
  'challenge',
  'solution',
  'role_contributions',
  'seo_title',
  'seo_description',
]

function localizedText(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value.en || Object.values(value).find((entry) => typeof entry === 'string') || ''
}

function featureLines(value) {
  return Array.isArray(value) ? value.map(localizedText).join('\n') : ''
}

function technologyNames(value) {
  const names = String(value || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  return [...new Map(names.map((name) => [name.toLowerCase(), name])).values()]
}

function sameValues(left, right) {
  return left.length === right.length && left.every((value) => right.includes(value))
}

export function projectDraftFromRecord(project) {
  return {
    title: localizedText(project.title),
    slug: project.slug || '',
    short_description: localizedText(project.short_description),
    full_description: localizedText(project.full_description),
    problem_statement: localizedText(project.problem_statement),
    challenge: localizedText(project.challenge),
    solution: localizedText(project.solution),
    role_contributions: localizedText(project.role_contributions),
    main_features: featureLines(project.main_features),
    live_url: project.live_url || '',
    source_code_url: project.source_code_url || '',
    seo_title: localizedText(project.seo_title),
    seo_description: localizedText(project.seo_description),
    status: project.status || 'completed',
    is_featured: project.is_featured === true,
    is_published: project.is_published === true,
    display_order: project.display_order ?? 0,
    cover_image_id: project.cover_image_id || null,
    remove_cover_image: false,
    category_ids: (project.categories || []).map((category) => category.id),
    technologies: (project.technologies || [])
      .map((item) => item.technology_name)
      .filter(Boolean)
      .join(', '),
  }
}

export function buildProjectEditPayload(draft, original) {
  const payload = {
    slug: draft.slug,
    live_url: draft.live_url,
    source_code_url: draft.source_code_url,
    status: draft.status,
    is_featured: draft.is_featured,
    is_published: draft.is_published,
    display_order: Number(draft.display_order || 0),
  }
  if (draft.remove_cover_image === true) payload.cover_image_id = null
  else if (draft.cover_image_id !== (original.cover_image_id || null)) {
    payload.cover_image_id = draft.cover_image_id || null
  }

  const draftCategories = [...draft.category_ids]
  const originalCategories = (original.categories || []).map((category) => category.id)
  if (!sameValues(draftCategories, originalCategories)) {
    payload.category_ids = draftCategories
  }

  const draftTechnologies = technologyNames(draft.technologies)
  const originalTechnologies = technologyNames(
    (original.technologies || []).map((item) => item.technology_name).join(', '),
  )
  if (!sameValues(
    draftTechnologies.map((name) => name.toLowerCase()),
    originalTechnologies.map((name) => name.toLowerCase()),
  )) {
    payload.technologies = draftTechnologies.map((technology_name) => ({ technology_name }))
  }

  for (const field of localizedFields) {
    if (draft[field] !== localizedText(original[field])) {
      payload[field] = { en: draft[field] }
    }
  }

  if (draft.main_features !== featureLines(original.main_features)) {
    payload.main_features = draft.main_features
      .split('\n')
      .map((feature) => feature.trim())
      .filter(Boolean)
  }

  return payload
}

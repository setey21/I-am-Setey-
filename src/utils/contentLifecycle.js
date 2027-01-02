export function localizedLifecycleText(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value.en || value.am || value.ti || value.om || Object.values(value)[0] || ''
}

export function projectMatchesLifecycle(project, query, filter) {
  const normalizedQuery = String(query || '').trim().toLowerCase()
  if (normalizedQuery) {
    const searchable = [
      localizedLifecycleText(project.title),
      localizedLifecycleText(project.short_description),
      project.slug,
      project.status,
    ].join(' ').toLowerCase()
    if (!searchable.includes(normalizedQuery)) return false
  }

  if (filter === 'saved') return Boolean(project.id)
  if (filter === 'draft') return project.is_published !== true
  if (filter === 'published') return project.is_published === true
  if (filter === 'featured') return project.is_featured === true
  return true
}

export function blogMatchesLifecycle(post, query, filter) {
  const normalizedQuery = String(query || '').trim().toLowerCase()
  if (normalizedQuery) {
    const searchable = [
      localizedLifecycleText(post.title),
      localizedLifecycleText(post.excerpt),
      localizedLifecycleText(post.body),
      post.slug,
    ].join(' ').toLowerCase()
    if (!searchable.includes(normalizedQuery)) return false
  }

  const isPublished = post.status === 'published' && Boolean(post.published_at)
  if (filter === 'saved') return Boolean(post.id)
  if (filter === 'draft') return post.status === 'draft'
  if (filter === 'published') return isPublished
  if (filter === 'archived') return post.status === 'archived'
  return true
}

export function classifyAuditActivity(action, entityType) {
  const normalizedAction = String(action || '').toLowerCase()
  if (normalizedAction.includes('unpublish')) return 'unpublished'
  if (normalizedAction.includes('publish')) return 'published'
  if (normalizedAction.endsWith('.create') || normalizedAction.endsWith('.save')) return 'created'
  if (normalizedAction.endsWith('.update') || normalizedAction.includes('.status_update')) return 'updated'

  if (normalizedAction.includes('create') || normalizedAction.includes('added')) return 'created'
  if (normalizedAction.includes('update') || normalizedAction.includes('edit')) return 'updated'
  if (normalizedAction.includes('delete') || !entityType) return null
  return null
}

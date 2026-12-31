export function createResumeDraft(file, id, displayOrder = 0) {
  return {
    id,
    file,
    title: file.name.replace(/\.pdf$/i, ''),
    position: '',
    department: '',
    description: '',
    display_order: displayOrder,
    is_published: true,
    is_featured: false,
    status: 'selected',
    progress: 0,
  }
}

export function resumeMatchesFilter(resume, query, status) {
  const isDeliverable = resume.resource_type === 'document'
    && resume.mime_type === 'application/pdf'
    && resume.storage_provider === 'cloudinary'
    && resume.cleanup_pending !== true
    && /^https:\/\/res[.]cloudinary[.]com\/[^/]+\/raw\/upload\/.+[.]pdf$/i.test(resume.public_url || '')
  if (status === 'published' && (!resume.is_published || !isDeliverable)) return false
  if (status === 'draft' && resume.is_published && isDeliverable) return false
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) return true
  return [
    resume.title,
    resume.position,
    resume.department,
    resume.description,
  ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery))
}

export function resumePayloadFromDraft(draft) {
  return {
    title: draft.title.trim(),
    position: draft.position.trim(),
    department: draft.department.trim(),
    description: draft.description.trim(),
    display_order: Number(draft.display_order),
    is_published: Boolean(draft.is_published),
    is_primary: Boolean(draft.is_featured),
    language_code: draft.language_code || 'en',
  }
}

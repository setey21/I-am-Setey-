export function certificationTitle(certification) {
  const { name } = certification || {}
  if (typeof name === 'string') return name
  if (!name || typeof name !== 'object') return ''
  return name.en || name.am || name.ti || name.om || ''
}

export function hasCertificateDelivery(certification) {
  if (typeof certification?.document_available === 'boolean') return certification.document_available
  return Boolean(certification?.image_url || certification?.pdf_url)
}

export function certificationDeliveryPath(slug, action) {
  if (!['preview', 'download'].includes(action)) {
    throw new Error('Certification delivery action must be preview or download.')
  }
  return `/public/certifications/${encodeURIComponent(slug)}/${action}`
}

export function certificationUploadTypeError(file, expectedType) {
  if (!file) return null

  const name = String(file.name || '').toLowerCase()
  const mimeType = String(file.type || '').toLowerCase()
  if (expectedType === 'image') {
    const expectedMimeType = name.endsWith('.png')
      ? 'image/png'
      : /\.(?:jpe?g)$/.test(name)
        ? 'image/jpeg'
        : null
    if (!expectedMimeType || mimeType !== expectedMimeType) {
      return 'Certificate image must be a matching JPG or PNG file. Select PDFs in the Certificate PDF field.'
    }
    return null
  }
  if (expectedType === 'pdf') {
    return name.endsWith('.pdf') && mimeType === 'application/pdf'
      ? null
      : 'Certificate PDF must be a valid .pdf file.'
  }
  return 'Unsupported certificate file type.'
}

function dateOnlyTimestamp(value) {
  const dateOnly = value instanceof Date
    ? Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
    : String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return null
  const timestamp = Date.parse(`${dateOnly}T00:00:00.000Z`)
  return Number.isNaN(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== dateOnly
    ? null
    : timestamp
}

function expirationStatus(certification, todayTimestamp) {
  if (!certification.expiry_date) return 'no-expiration'
  const expiresAt = dateOnlyTimestamp(certification.expiry_date)
  if (expiresAt === null) return 'unknown'
  if (expiresAt < todayTimestamp) return 'expired'
  if (expiresAt <= todayTimestamp + 30 * 24 * 60 * 60 * 1000) return 'expiring-soon'
  return 'valid'
}

export function certificationStats(certifications, today = new Date()) {
  const todayTimestamp = dateOnlyTimestamp(today) ?? dateOnlyTimestamp(new Date())
  return certifications.reduce((stats, certification) => {
    stats.total += 1
    if (certification.is_published && hasCertificateDelivery(certification)) stats.published += 1
    if (!certification.is_published) stats.drafts += 1
    if (!hasCertificateDelivery(certification)) stats.missingDocuments += 1
    const status = expirationStatus(certification, todayTimestamp)
    if (status === 'expired') stats.expired += 1
    if (status === 'expiring-soon') stats.expiringSoon += 1
    return stats
  }, { total: 0, published: 0, drafts: 0, missingDocuments: 0, expired: 0, expiringSoon: 0 })
}

export function filterCertifications(certifications, {
  query = '',
  status = 'all',
  category = 'all',
  issueYear = 'all',
  expiration = 'all',
  sort = 'newest',
  today = new Date(),
} = {}) {
  const normalizedQuery = query.trim().toLowerCase()
  const todayTimestamp = dateOnlyTimestamp(today) ?? dateOnlyTimestamp(new Date())
  const filtered = certifications.filter((certification) => {
    if (status === 'published' && !certification.is_published) return false
    if (status === 'draft' && certification.is_published) return false
    if (category !== 'all' && (certification.category || 'General') !== category) return false
    if (issueYear !== 'all' && String(certification.issue_date || '').slice(0, 4) !== String(issueYear)) return false
    if (expiration !== 'all' && expirationStatus(certification, todayTimestamp) !== expiration) return false
    if (!normalizedQuery) return true
    return `${certificationTitle(certification)} ${certification.issuing_organization || ''}`
      .toLowerCase()
      .includes(normalizedQuery)
  })

  return filtered.sort((left, right) => {
    if (sort === 'title') return certificationTitle(left).localeCompare(certificationTitle(right))
    const leftDate = Date.parse(left.created_at || left.updated_at || left.issue_date || '') || 0
    const rightDate = Date.parse(right.created_at || right.updated_at || right.issue_date || '') || 0
    return sort === 'oldest' ? leftDate - rightDate : rightDate - leftDate
  })
}

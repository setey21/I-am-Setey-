export function canonicalCertificationUrl(slug, origin) {
  return `${origin.replace(/\/+$/, '')}/certifications/${encodeURIComponent(slug)}`
}

export function linkedInShareUrl(url) {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
}

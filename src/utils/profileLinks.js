function normalizeProfileUrl(value) {
  return typeof value === 'string' ? value.trim().replace(/\/+$/, '') : ''
}

export function withPortfolioFallback(profileLinks, portfolioUrl, label) {
  const normalizedPortfolioUrl = normalizeProfileUrl(portfolioUrl)
  const hasPortfolioLink = profileLinks.some(
    (link) => normalizeProfileUrl(link.url) === normalizedPortfolioUrl,
  )

  if (!normalizedPortfolioUrl || hasPortfolioLink) return profileLinks
  return [...profileLinks, { url: portfolioUrl, label }]
}

export function publishedProjectScreenshots(media) {
  return (Array.isArray(media) ? media : [])
    .filter((item) => item?.public_url && item?.is_published !== false)
    .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
}

export function featuredProjectScreenshot(media) {
  const published = publishedProjectScreenshots(media)
  return published.find((item) => item.is_featured === true) || published[0] || null
}

export function reorderProjectScreenshots(media, fromId, toId) {
  const items = publishedProjectScreenshots(media)
  const fromIndex = items.findIndex((item) => item.id === fromId)
  const toIndex = items.findIndex((item) => item.id === toId)
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return items
  const reordered = [...items]
  const [moved] = reordered.splice(fromIndex, 1)
  reordered.splice(toIndex, 0, moved)
  return reordered.map((item, display_order) => ({ ...item, display_order }))
}

export function cloudinaryResponsiveUrl(url, width = 1600) {
  if (typeof url !== 'string') return url
  try {
    const parsed = new URL(url)
    if (parsed.hostname !== 'res.cloudinary.com') return url
    parsed.pathname = parsed.pathname.replace(
      '/upload/',
      `/upload/c_limit,w_${width},q_auto,f_auto/`,
    )
    return parsed.toString()
  } catch {
    return url
  }
}

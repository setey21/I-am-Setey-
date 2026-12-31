export function publishedContentOrFallback(isLoaded, publishedContent, fallbackContent) {
  return isLoaded ? publishedContent : fallbackContent
}

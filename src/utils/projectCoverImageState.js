export function projectCoverImageState(source, loadedSource, failedSource) {
  if (typeof source !== 'string' || !source.trim() || failedSource === source) return 'fallback'
  return loadedSource === source ? 'loaded' : 'loading'
}

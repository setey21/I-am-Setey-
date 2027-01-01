import { useState } from 'react'

export default function ProjectMediaImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'Project image unavailable',
  loading = 'lazy',
  onClick,
}) {
  const [failedSource, setFailedSource] = useState('')

  if (!src || failedSource === src) {
    return (
      <div className={`project-image-fallback ${className}`.trim()} role="img" aria-label={alt || fallbackLabel} onClick={onClick}>
        {fallbackLabel}
      </div>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => setFailedSource(src)}
      onClick={onClick}
    />
  )
}

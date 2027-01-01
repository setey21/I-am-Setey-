import { useState } from 'react'
import ProjectCoverFallback from './ProjectCoverFallback'
import { projectCoverImageState } from '../utils/projectCoverImageState'

export default function ProjectCoverImage({
  src,
  alt,
  title,
  category,
  technologies = [],
  className = '',
  fit = 'contain',
  loading = 'eager',
  style,
}) {
  const [loadedSource, setLoadedSource] = useState('')
  const [failedSource, setFailedSource] = useState('')
  const imageState = projectCoverImageState(src, loadedSource, failedSource)

  if (imageState === 'fallback') {
    return (
      <ProjectCoverFallback
        title={title}
        category={category}
        technologies={technologies}
        className={className}
      />
    )
  }

  return (
    <div className={`project-cover-media ${className} ${imageState === 'loaded' ? 'is-loaded' : ''}`.trim()}>
      {imageState === 'loading' && (
        <div className="project-cover-loading-skeleton" role="status" aria-label="Loading project cover image">
          <span />
        </div>
      )}
      <img
        className={`project-cover-media-image is-${fit}`}
        src={src}
        alt={alt || `${title || 'Project'} cover`}
        loading={loading}
        decoding="async"
        fetchPriority="high"
        style={style}
        onLoad={() => setLoadedSource(src)}
        onError={() => setFailedSource(src)}
      />
    </div>
  )
}

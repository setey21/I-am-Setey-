import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, ExternalLink, X } from 'lucide-react'
import { publicApi } from '../api/publicApi'
import ProjectMediaImage from './ProjectMediaImage'
import { useToast } from './useToast'
import {
  cloudinaryResponsiveUrl,
  featuredProjectScreenshot,
  publishedProjectScreenshots,
} from '../utils/screenshotGallery'

function textValue(value, language = 'en') {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value[language] || value.en || Object.values(value)[0] || ''
}

function listText(values, language) {
  return (Array.isArray(values) ? values : [])
    .map((item) => textValue(
      typeof item === 'string' ? item : item?.name || item?.technology_name || item,
      language,
    ))
    .filter(Boolean)
}

function ProjectSection({ label, title, children }) {
  if (!children) return null
  return (
    <section className="project-preview-section">
      <p className="eyebrow">{label}</p>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

export default function ProjectPreviewDialog({ project, language = 'en', onClose }) {
  const dialogRef = useRef(null)
  const touchStartX = useRef(null)
  const [details, setDetails] = useState(project.record || null)
  const [detailStatus, setDetailStatus] = useState(
    project.slug ? 'loading' : project.record ? 'ready' : 'unavailable',
  )
  const [galleryIndex, setGalleryIndex] = useState(0)
  const { showToast } = useToast()

  const gallery = useMemo(() => publishedProjectScreenshots(details?.media), [details?.media])
  const title = textValue(details?.title, language) || textValue(project.title, language)
  const category = textValue(details?.categories?.[0]?.name, language) || project.category
  const description = textValue(details?.overview, language)
    || textValue(details?.full_description, language)
    || textValue(project.description, language)
  const technologies = listText(details?.technologies, language)
  const stack = technologies.length ? technologies : project.stack || []
  const features = listText(details?.main_features, language)
  const cover = details?.cover_url || project.coverImage || featuredProjectScreenshot(details?.media)?.public_url
  const problem = textValue(details?.problem_statement, language) || textValue(details?.challenge, language)
  const architecture = [
    ['Frontend', textValue(details?.frontend_architecture, language)],
    ['Backend', textValue(details?.backend_architecture, language)],
    ['Database', textValue(details?.database_information, language)],
  ].filter(([, value]) => value)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined

    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('[data-dialog-initial-focus]')?.focus()

    return () => {
      if (dialog.open) dialog.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  useEffect(() => {
    if (!project.slug) return undefined

    let cancelled = false
    publicApi.project(project.slug)
      .then((payload) => {
        if (cancelled) return
        const item = payload.project || payload.item
        if (item) {
          setDetails(item)
          setDetailStatus('ready')
        } else {
          setDetailStatus('unavailable')
        }
      })
      .catch(() => {
        if (!cancelled) setDetailStatus('unavailable')
      })
    return () => { cancelled = true }
  }, [project.slug])

  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close()
    onClose()
  }

  const changeGallery = (step) => {
    if (!gallery.length) return
    setGalleryIndex((index) => (
      Math.max(0, Math.min(gallery.length - 1, index)) + step + gallery.length
    ) % gallery.length)
  }

  const handleTouchStart = (event) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null
  }

  const handleTouchEnd = (event) => {
    if (touchStartX.current === null || gallery.length < 2) return
    const endX = event.changedTouches[0]?.clientX
    if (endX === undefined) return
    const distance = endX - touchStartX.current
    if (Math.abs(distance) > 48) changeGallery(distance < 0 ? 1 : -1)
    touchStartX.current = null
  }

  const currentGalleryIndex = Math.min(galleryIndex, Math.max(0, gallery.length - 1))
  const currentImage = gallery[currentGalleryIndex]

  return (
    <dialog
      ref={dialogRef}
      className="project-preview-dialog"
      aria-labelledby="project-preview-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="project-preview-panel">
        <header className="project-preview-header">
          <div>
            <p className="eyebrow">{category}</p>
            <h2 id="project-preview-title">{title}</h2>
          </div>
          <button type="button" className="project-preview-close" data-dialog-initial-focus onClick={close} aria-label="Close project preview">
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="project-preview-content">
          {(gallery.length > 0 || cover) && (
            <div className="project-preview-media">
              <div
                className="project-preview-stage"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                <ProjectMediaImage
                  src={cloudinaryResponsiveUrl(currentImage?.public_url || cover, 1200)}
                  alt={textValue(currentImage?.caption, language) || `${title} project preview`}
                  fallbackLabel="Project image unavailable"
                />
                {gallery.length > 1 && (
                  <>
                    <button type="button" className="project-preview-gallery-button previous" aria-label="Previous project image" onClick={() => changeGallery(-1)}>
                      <ArrowLeft aria-hidden="true" />
                    </button>
                    <button type="button" className="project-preview-gallery-button next" aria-label="Next project image" onClick={() => changeGallery(1)}>
                      <ArrowRight aria-hidden="true" />
                    </button>
                    <p className="project-preview-gallery-count" aria-live="polite">{currentGalleryIndex + 1} of {gallery.length}</p>
                  </>
                )}
              </div>
              {gallery.length > 1 && (
                <div className="project-preview-thumbnails" aria-label="Project screenshots">
                  {gallery.map((image, index) => (
                    <button
                      type="button"
                      key={image.id || image.media_id || image.public_url}
                      className={index === currentGalleryIndex ? 'active' : ''}
                      aria-label={`Show project image ${index + 1}`}
                      aria-pressed={index === currentGalleryIndex}
                      onClick={() => setGalleryIndex(index)}
                    >
                      <ProjectMediaImage
                        src={cloudinaryResponsiveUrl(image.public_url, 220)}
                        alt=""
                        aria-hidden="true"
                        fallbackLabel=""
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="project-preview-details">
            {detailStatus === 'loading' && <p className="project-preview-status" role="status">Loading the full project details…</p>}
            {detailStatus === 'unavailable' && project.slug && (
              <p className="project-preview-status" role="status">The full case study could not be loaded. The available project summary is shown below.</p>
            )}
            <ProjectSection label="Overview" title="Project overview">
              <p>{description}</p>
            </ProjectSection>
            {problem && <ProjectSection label="Challenge" title="Problem statement"><p>{problem}</p></ProjectSection>}
            {textValue(details?.solution, language) && (
              <ProjectSection label="Approach" title="Solution"><p>{textValue(details.solution, language)}</p></ProjectSection>
            )}
            {features.length > 0 && (
              <ProjectSection label="Capabilities" title="Key features">
                <ul>{features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
              </ProjectSection>
            )}
            {architecture.length > 0 && (
              <ProjectSection label="Implementation" title="Architecture">
                <div className="project-preview-architecture">
                  {architecture.map(([label, value]) => <article key={label}><h4>{label}</h4><p>{value}</p></article>)}
                </div>
              </ProjectSection>
            )}
            {textValue(details?.role_contributions, language) && (
              <ProjectSection label="Contribution" title="My role">
                <p>{textValue(details.role_contributions, language)}</p>
              </ProjectSection>
            )}
            {stack.length > 0 && (
              <ProjectSection label="Technology" title="Technology stack">
                <div className="tag-list">{stack.map((item) => <span key={item}>{item}</span>)}</div>
              </ProjectSection>
            )}
            <div className="project-preview-actions">
              {project.details && <a className="project-action primary" href={project.details}>Full project page <ArrowUpRight aria-hidden="true" /></a>}
              {project.live && <a className="project-action" href={project.live} target="_blank" rel="noopener noreferrer">Live Demo <ExternalLink aria-hidden="true" /></a>}
              {project.github && <a className="project-action" href={project.github} target="_blank" rel="noopener noreferrer">Source code <ExternalLink aria-hidden="true" /></a>}
              <button type="button" className="project-action" onClick={async () => {
                if (!navigator.share) {
                  showToast('Sharing is not available in this browser.', 'info')
                  return
                }
                try {
                  await navigator.share({ title, text: description, url: window.location.origin + (project.details || '/#projects') })
                } catch (error) {
                  if (error?.name !== 'AbortError') showToast('The project could not be shared. Please try again.', 'error')
                }
              }}>Share project <ExternalLink aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}

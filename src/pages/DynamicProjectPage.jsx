import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, ExternalLink, X } from 'lucide-react'
import { publicApi } from '../api/publicApi'
import { ErrorState, LoadingState } from '../components/ContentState'
import ProjectCoverImage from '../components/ProjectCoverImage'
import ProjectMediaImage from '../components/ProjectMediaImage'
import { useLanguage } from '../i18n/language'
import {
  cloudinaryResponsiveUrl,
  featuredProjectScreenshot,
  publishedProjectScreenshots,
} from '../utils/screenshotGallery'

const COPYRIGHT_YEAR = 2026

function textValue(value, language = 'en') {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value[language] || value.en || Object.values(value)[0] || ''
}

function formatDateOnly(value) {
  if (!value) return ''
  const dateOnly = String(value).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return ''
  const [year, month, day] = dateOnly.split('-').map(Number)
  return new Intl.DateTimeFormat(document.documentElement.lang || 'en', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export default function DynamicProjectPage({ slug }) {
  const { language, t } = useLanguage()
  const copy = t.pages.project
  const [status, setStatus] = useState('loading')
  const [project, setProject] = useState(null)
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const lightboxRef = useRef(null)
  const lightboxTriggerRef = useRef(null)
  const touchStartX = useRef(null)
  const gallery = useMemo(() => publishedProjectScreenshots(project?.media), [project?.media])
  const isLightboxOpen = lightboxIndex !== null

  useEffect(() => {
    let cancelled = false
    publicApi.project(slug, language)
      .then((payload) => {
        if (cancelled) return
        const item = payload.project || payload.item
        setProject(item || null)
        setStatus(item ? 'ready' : 'not-found')
        if (item) {
          const title = textValue(item.seo_title, language) || textValue(item.title, language)
          document.title = `${title} | SBH Portfolio`
          const description = textValue(item.seo_description, language)
            || textValue(item.short_description, language)
            || textValue(item.full_description, language)
          if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description)
          document.querySelector('meta[property="og:title"]')?.setAttribute('content', `${title} | SBH Portfolio`)
          if (description) document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
          document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${window.location.origin}/projects/${slug}`)
        }
      })
      .catch((error) => {
        if (!cancelled) setStatus(error.message === 'Project not found.' ? 'not-found' : 'error')
      })
    return () => { cancelled = true }
  }, [slug, language])

  useEffect(() => {
    if (!isLightboxOpen) return undefined
    const previousFocus = lightboxTriggerRef.current || document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setLightboxIndex(null)
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        const direction = event.key === 'ArrowLeft' ? -1 : 1
        setLightboxIndex((index) => Math.max(0, Math.min(gallery.length - 1, index + direction)))
      } else if (event.key === 'Tab') {
        const focusable = [...(lightboxRef.current?.querySelectorAll('button:not(:disabled)') || [])]
        if (!focusable.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && (document.activeElement === first || !lightboxRef.current?.contains(document.activeElement))) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (document.activeElement === last || !lightboxRef.current?.contains(document.activeElement))) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    lightboxRef.current?.querySelector('.project-lightbox-close')?.focus()
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [gallery.length, isLightboxOpen])

  if (status === 'loading') return <main className="public-page"><LoadingState label={copy.loading} /></main>
  if (status === 'not-found') return <main className="public-page"><ErrorState title={copy.notFound} description={copy.notPublished} /></main>
  if (status === 'error' || !project) return <main className="public-page"><ErrorState title={copy.loadError} description={copy.unavailable} /></main>

  const title = textValue(project.title, language)
  const category = project.categories?.[0]?.name
    ? textValue(project.categories[0].name, language)
    : copy.project
  const description = textValue(project.short_description, language) || textValue(project.full_description, language)
  const fullDescription = textValue(project.full_description, language)
  const overview = textValue(project.overview, language)
  const problem = textValue(project.problem_statement, language) || textValue(project.challenge, language)
  const solution = textValue(project.solution, language)
  const role = textValue(project.role_contributions, language)
  const frontendArchitecture = textValue(project.frontend_architecture, language)
  const backendArchitecture = textValue(project.backend_architecture, language)
  const databaseInformation = textValue(project.database_information, language)
  const challenges = textValue(project.challenges, language)
  const technologies = (project.technologies || []).map((item) => typeof item === 'string' ? item : item.name || item.technology_name).filter(Boolean)
  const featuredScreenshot = featuredProjectScreenshot(project.media)

  const handleLightboxTouchStart = (event) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null
  }
  const handleLightboxTouchEnd = (event) => {
    if (touchStartX.current === null || gallery.length < 2) return
    const endX = event.changedTouches[0]?.clientX
    if (endX === undefined) return
    const distance = endX - touchStartX.current
    if (Math.abs(distance) > 48) {
      setLightboxIndex((index) => Math.max(0, Math.min(gallery.length - 1, index + (distance < 0 ? 1 : -1))))
    }
    touchStartX.current = null
  }

  return (
    <main className="project-detail-page" id="main">
      <nav className="detail-nav" aria-label={copy.navigation}>
        <a className="detail-back" href="/#projects"><ArrowLeft /> {copy.back}</a>
        <span>{category} / {copy.details}</span>
      </nav>
      <section className="project-detail-hero">
        <div className="detail-hero-copy">
          <p className="eyebrow">{project.is_featured ? copy.featured : category}</p>
          <h1>{title}</h1>
          <p className="prose-copy">{description}</p>
          {(project.start_date || project.end_date) && (
            <p className="detail-timeline">{formatDateOnly(project.start_date)}{project.start_date && project.end_date ? ' – ' : ''}{formatDateOnly(project.end_date)}</p>
          )}
          <div className="detail-actions">
            {project.live_url && <a className="button" href={project.live_url} target="_blank" rel="noreferrer">{copy.openLive} <ArrowUpRight /></a>}
            {project.source_code_url && <a className="button button-secondary" href={project.source_code_url} target="_blank" rel="noreferrer"><ExternalLink /> {copy.repository}</a>}
          </div>
        </div>
        <div className="project-cover-frame">
          <ProjectCoverImage
            src={cloudinaryResponsiveUrl(project.cover_url || featuredScreenshot?.public_url, 1600)}
            alt={`${title} cover`}
            title={title}
            category={category}
            technologies={technologies}
          />
        </div>
      </section>

      {(overview || fullDescription) && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.overview}</p><h2>{copy.overviewTitle}</h2></div><p className="detail-copy prose-copy">{overview || fullDescription}</p></section>}
      {problem && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.problem}</p><h2>{copy.problemTitle}</h2></div><p className="detail-copy prose-copy">{problem}</p></section>}
      {solution && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.solution}</p><h2>{copy.solutionTitle}</h2></div><p className="detail-copy prose-copy">{solution}</p></section>}
      {project.main_features?.length > 0 && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.features}</p><h2>{copy.featuresTitle}</h2></div><ul className="detail-feature-list">{project.main_features.map((item) => <li key={item}>{typeof item === 'string' ? item : textValue(item, language)}</li>)}</ul></section>}
      {technologies.length > 0 && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.technology}</p><h2>{copy.technologyTitle}</h2></div><div className="tag-list">{technologies.map((item) => <span key={item}>{item}</span>)}</div></section>}
      {(frontendArchitecture || backendArchitecture || databaseInformation) && (
        <section className="detail-section">
          <div className="detail-section-heading"><p className="eyebrow">{copy.architecture}</p><h2>{copy.implementation}</h2></div>
          <div className="detail-architecture-grid">
            {frontendArchitecture && <article className="card"><h3>{copy.frontend}</h3><p className="prose-copy-sm">{frontendArchitecture}</p></article>}
            {backendArchitecture && <article className="card"><h3>{copy.backend}</h3><p className="prose-copy-sm">{backendArchitecture}</p></article>}
            {databaseInformation && <article className="card"><h3>{copy.database}</h3><p className="prose-copy-sm">{databaseInformation}</p></article>}
          </div>
        </section>
      )}
      {role && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.contribution}</p><h2>{copy.role}</h2></div><p className="detail-copy prose-copy">{role}</p></section>}
      {challenges && <section className="detail-section"><div className="detail-section-heading"><p className="eyebrow">{copy.challenges}</p><h2>{copy.challengesTitle}</h2></div><p className="detail-copy prose-copy">{challenges}</p></section>}
      {gallery.length > 0 && (
        <section className="detail-section">
          <div className="detail-section-heading"><p className="eyebrow">{copy.gallery}</p><h2>{copy.screenshots}</h2></div>
          <div className="project-gallery">
            {gallery.map((item, index) => (
              <button type="button" className="project-gallery-button" key={item.id || item.media_id} onClick={(event) => { lightboxTriggerRef.current = event.currentTarget; setLightboxIndex(index) }} aria-label={copy.openScreenshot.replace('{title}', textValue(item.caption, language) || title)}>
                <ProjectMediaImage
                  className="project-gallery-image"
                  src={cloudinaryResponsiveUrl(item.public_url, 900)}
                  alt={textValue(item.caption, language) || `${title} project image`}
                  fallbackLabel={copy.screenshotUnavailable}
                />
                {(textValue(item.title, language) || textValue(item.caption, language)) && (
                  <div className="project-gallery-caption">
                    <strong>{textValue(item.title, language) || textValue(item.caption, language)}</strong>
                    {textValue(item.description, language) && <span>{textValue(item.description, language)}</span>}
                    {item.screenshot_type && <small>{item.screenshot_type}</small>}
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {lightboxIndex !== null && (
        <div ref={lightboxRef} className="project-lightbox" role="dialog" aria-modal="true" aria-label={copy.viewer} onClick={(event) => { if (event.target === event.currentTarget) setLightboxIndex(null) }}>
          <button type="button" className="project-lightbox-close" aria-label={copy.close} onClick={() => setLightboxIndex(null)}><X /></button>
          <button type="button" className="project-lightbox-prev" aria-label={copy.previous} disabled={lightboxIndex === 0} onClick={(event) => { event.stopPropagation(); setLightboxIndex((index) => Math.max(0, index - 1)) }}>←</button>
          <div className="project-lightbox-stage" onTouchStart={handleLightboxTouchStart} onTouchEnd={handleLightboxTouchEnd} onClick={(event) => event.stopPropagation()}>
            <ProjectMediaImage
              className="project-lightbox-image"
              src={cloudinaryResponsiveUrl(gallery[lightboxIndex]?.public_url, 1800)}
              alt={textValue(gallery[lightboxIndex]?.caption, language) || `${title} project screenshot`}
              fallbackLabel={copy.screenshotUnavailable}
              loading="eager"
            />
          </div>
          <button type="button" className="project-lightbox-next" aria-label={copy.next} disabled={lightboxIndex === gallery.length - 1} onClick={(event) => { event.stopPropagation(); setLightboxIndex((index) => Math.min(gallery.length - 1, index + 1)) }}>→</button>
          <p className="project-lightbox-count" aria-live="polite">{lightboxIndex + 1} of {gallery.length}</p>
        </div>
      )}
      <footer className="detail-footer"><a href="/#projects"><ArrowLeft /> {copy.backPortfolio}</a><span>© {COPYRIGHT_YEAR} Setey Brhaney Haftie</span></footer>
    </main>
  )
}

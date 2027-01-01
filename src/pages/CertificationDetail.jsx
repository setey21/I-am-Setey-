import { lazy, Suspense, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Share2,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import PublicPageShell from '../components/PublicPageShell'
import { ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'
import { canonicalCertificationUrl, linkedInShareUrl } from '../utils/certificationPage.js'
import { useLanguage } from '../i18n/language'

const CertificationPdfViewer = lazy(() => import('../components/CertificationPdfViewer'))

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

function MetadataList({ certification, copy }) {
  const entries = [
    [copy.recipient, certification.recipient_name],
    [copy.issuer, certification.issuing_organization],
    [copy.issueDate, certification.issue_date && formatDateOnly(certification.issue_date)],
    [copy.expiryDate, certification.expiry_date && formatDateOnly(certification.expiry_date)],
    [copy.category, certification.category],
    [copy.credentialId, certification.credential_id],
  ].filter(([, value]) => value)

  return (
    <dl className="certification-metadata-list">
      {entries.map(([label, value]) => (
        <div className="certification-metadata-item" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function CertificationDetail({ slug }) {
  const { language, t } = useLanguage()
  const copy = t.pages.certification
  const [status, setStatus] = useState('loading')
  const [certification, setCertification] = useState(null)
  const [imageUnavailable, setImageUnavailable] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let cancelled = false
    publicApi.certification(slug, language)
      .then((payload) => {
        if (cancelled) return
        const item = payload.item
        setCertification(item)
        setStatus(item ? 'ready' : 'error')
        if (item) {
          setImageUnavailable(false)
          setFeedback('')
          const title = `${item.name} | SBH Portfolio`
          const description = item.description || `${item.name} certification by ${item.issuing_organization || 'SBH Portfolio'}`
          document.title = title
          document.querySelector('meta[name="description"]')?.setAttribute('content', description)
          document.querySelector('meta[property="og:title"]')?.setAttribute('content', title)
          document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
          document.querySelector('link[rel="canonical"]')?.setAttribute(
            'href',
            canonicalCertificationUrl(item.slug, window.location.origin),
          )
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setCertification(null)
          setStatus(error.message === 'Certification not found.' ? 'not-found' : 'error')
        }
      })
    return () => { cancelled = true }
  }, [slug, language])

  if (status === 'loading') {
    return <main className="public-page"><LoadingState label={copy.loading} /></main>
  }
  if (status === 'not-found') {
    return <main className="public-page"><ErrorState title={copy.notFound} description={copy.notFoundDescription} /></main>
  }
  if (status === 'error' || !certification) {
    return <main className="public-page"><ErrorState title={copy.loadError} description={copy.unavailableDescription} /></main>
  }

  const canonicalUrl = canonicalCertificationUrl(certification.slug, window.location.origin)
  const pdfPreviewUrl = publicApi.certificationDeliveryUrl(certification.slug, 'preview')
  const downloadUrl = publicApi.certificationDeliveryUrl(certification.slug, 'download')
  const hasPdf = Boolean(certification.pdf_url)
  const hasImage = Boolean(certification.image_url) && !imageUnavailable

  async function copyVerificationLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(canonicalUrl)
      } else {
        const field = document.createElement('textarea')
        field.value = canonicalUrl
        field.setAttribute('readonly', '')
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.append(field)
        field.select()
        const copied = document.execCommand('copy')
        field.remove()
        if (!copied) throw new Error('Clipboard copy was rejected.')
      }
      setFeedback(copy.copied)
    } catch {
      setFeedback(copy.copyFailed)
    }
  }

  return (
    <PublicPageShell
      className="certification-public-page"
      eyebrow={copy.eyebrow}
      title={certification.name}
      description={certification.issuing_organization || copy.genericCertification}
    >
      <nav className="certification-detail-nav" aria-label={copy.navigation}>
        <a className="detail-back" href="/#certifications"><ArrowLeft /> {copy.back}</a>
        <div className="certification-header-badges">
          {certification.category && <span>{certification.category}</span>}
          <span className={certification.is_published ? 'is-published' : 'is-unpublished'}>
            {certification.is_published ? copy.published : copy.unpublished}
          </span>
        </div>
      </nav>

      <div className="certification-detail-grid">
        <section className="card certification-document-card" aria-label={copy.document}>
          <header className="certification-card-heading">
            <div>
              <p className="eyebrow">{copy.document}</p>
              <h2>{hasPdf ? copy.preview : hasImage ? copy.image : copy.unavailable}</h2>
            </div>
            {certification.credential_id && <span className="certification-credential-chip">{copy.credentialId} · {certification.credential_id}</span>}
          </header>
          {hasPdf
            ? <Suspense fallback={<div className="certificate-document-placeholder" role="status">{copy.loading}</div>}>
              <CertificationPdfViewer title={certification.name} url={pdfPreviewUrl} downloadUrl={downloadUrl} copy={copy.pdfViewer} />
            </Suspense>
            : hasImage
              ? <div className="certification-image-preview">
                <img
                  src={certification.image_url}
                  alt={certification.image_alt_text || `${certification.name} · ${copy.document}`}
                  onError={() => setImageUnavailable(true)}
                />
              </div>
              : <div className="certificate-document-placeholder" role="status">
                <FileText />
                <span>{copy.deliveryUnavailable}</span>
              </div>}
          <div className="certification-share-actions">
            {(hasPdf || certification.image_url) && (
              <a className="button" href={downloadUrl}>
                <Download /> {copy.download}
              </a>
            )}
            <a
              className="button button-secondary"
              href={linkedInShareUrl(canonicalUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Share2 /> {copy.share} <ArrowUpRight />
            </a>
            <button type="button" className="button button-secondary" onClick={copyVerificationLink}>
              <Copy /> {copy.copy}
            </button>
          </div>
          {feedback && <p className="certification-feedback" role="status" aria-live="polite">{feedback}</p>}
        </section>

        <aside className="certification-detail-sidebar">
          <section className="card certification-info-card">
            <div className="certification-card-heading">
              <div>
                <p className="eyebrow">{copy.credential}</p>
                <h2>{copy.details}</h2>
              </div>
            </div>
            <MetadataList certification={certification} copy={copy} />
            {certification.credential_url && (
              <a className="certification-credential-link" href={certification.credential_url} target="_blank" rel="noopener noreferrer">
                {copy.verify} <ExternalLink />
              </a>
            )}
          </section>

          <section className="card certification-qr-card">
            <div>
              <p className="eyebrow">{copy.shareable}</p>
              <h2>{copy.scan}</h2>
              <p className="prose-copy-sm">{copy.qrDescription}</p>
            </div>
            <QRCodeSVG
              value={canonicalUrl}
              size={132}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#111111"
              title={`${copy.qrCodeFor} ${certification.name}`}
              role="img"
            />
          </section>
        </aside>
      </div>

      {certification.description && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">{copy.about}</p>
            <h2>{copy.description}</h2>
          </div>
          <p className="certification-description-copy prose-copy">{certification.description}</p>
        </section>
      )}
      {certification.learning_outcomes?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">{copy.learning}</p>
            <h2>{copy.outcomes}</h2>
          </div>
          <ul className="certification-outcome-list">{certification.learning_outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      )}
      {certification.skills_gained?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">{copy.skills}</p>
            <h2>{copy.skillsGained}</h2>
          </div>
          <div className="certification-skill-list">{certification.skills_gained.map((item) => <span key={item}>{item}</span>)}</div>
        </section>
      )}
      {certification.related?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">{copy.more}</p>
            <h2>{copy.related}</h2>
          </div>
          <div className="card-grid certification-grid">
            {certification.related.map((item) => (
              <a className="card certificate-card" href={`/certifications/${encodeURIComponent(item.slug)}`} key={item.slug}>
                {item.image_url
                  ? <img className="certificate-preview-image" src={item.image_url} alt="" />
                  : <div className="certificate-icon"><FileText /></div>}
                <h3>{typeof item.name === 'string' ? item.name : item.name?.en}</h3>
                <p className="prose-copy-sm">{item.issuing_organization}</p>
              </a>
            ))}
          </div>
        </section>
      )}
    </PublicPageShell>
  )
}

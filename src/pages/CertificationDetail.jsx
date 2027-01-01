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

function MetadataList({ certification }) {
  const entries = [
    ['Recipient', certification.recipient_name],
    ['Issuing organization', certification.issuing_organization],
    ['Issue date', certification.issue_date && formatDateOnly(certification.issue_date)],
    ['Expiration date', certification.expiry_date && formatDateOnly(certification.expiry_date)],
    ['Category', certification.category],
    ['Credential ID', certification.credential_id],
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
  const [status, setStatus] = useState('loading')
  const [certification, setCertification] = useState(null)
  const [imageUnavailable, setImageUnavailable] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let cancelled = false
    publicApi.certification(slug, document.documentElement.lang || 'en')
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
  }, [slug])

  if (status === 'loading') {
    return <main className="public-page"><LoadingState label="Loading certification…" /></main>
  }
  if (status === 'not-found') {
    return <main className="public-page"><ErrorState title="Certification not found" description="This certification is unpublished or its certificate document is unavailable." /></main>
  }
  if (status === 'error' || !certification) {
    return <main className="public-page"><ErrorState title="Could not load certification" description="The published certification is unavailable." /></main>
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
      setFeedback('Verification link copied.')
    } catch {
      setFeedback('Could not copy the link. Copy the page address from your browser.')
    }
  }

  return (
    <PublicPageShell
      className="certification-public-page"
      eyebrow="Certification"
      title={certification.name}
      description={certification.issuing_organization || 'Professional certification'}
    >
      <nav className="certification-detail-nav" aria-label="Certification navigation">
        <a className="detail-back" href="/#certifications"><ArrowLeft /> Back to certifications</a>
        <div className="certification-header-badges">
          {certification.category && <span>{certification.category}</span>}
          <span className={certification.is_published ? 'is-published' : 'is-unpublished'}>
            {certification.is_published ? 'Published' : 'Unpublished'}
          </span>
        </div>
      </nav>

      <div className="certification-detail-grid">
        <section className="card certification-document-card" aria-label="Certificate document">
          <header className="certification-card-heading">
            <div>
              <p className="eyebrow">Certificate document</p>
              <h2>{hasPdf ? 'PDF preview' : hasImage ? 'Certificate image' : 'Document unavailable'}</h2>
            </div>
            {certification.credential_id && <span className="certification-credential-chip">ID · {certification.credential_id}</span>}
          </header>
          {hasPdf
            ? <Suspense fallback={<div className="certificate-document-placeholder" role="status">Loading PDF viewer…</div>}>
              <CertificationPdfViewer title={certification.name} url={pdfPreviewUrl} downloadUrl={downloadUrl} />
            </Suspense>
            : hasImage
              ? <div className="certification-image-preview">
                <img
                  src={certification.image_url}
                  alt={certification.image_alt_text || `${certification.name} certificate`}
                  onError={() => setImageUnavailable(true)}
                />
              </div>
              : <div className="certificate-document-placeholder" role="status">
                <FileText />
                <span>Certificate delivery is unavailable. An administrator may need to repair or re-upload the document.</span>
              </div>}
          <div className="certification-share-actions">
            {(hasPdf || certification.image_url) && (
              <a className="button" href={downloadUrl}>
                <Download /> Download Certificate
              </a>
            )}
            <a
              className="button button-secondary"
              href={linkedInShareUrl(canonicalUrl)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Share2 /> Share on LinkedIn <ArrowUpRight />
            </a>
            <button type="button" className="button button-secondary" onClick={copyVerificationLink}>
              <Copy /> Copy Verification Link
            </button>
          </div>
          {feedback && <p className="certification-feedback" role="status" aria-live="polite">{feedback}</p>}
        </section>

        <aside className="certification-detail-sidebar">
          <section className="card certification-info-card">
            <div className="certification-card-heading">
              <div>
                <p className="eyebrow">Credential</p>
                <h2>Certification details</h2>
              </div>
            </div>
            <MetadataList certification={certification} />
            {certification.credential_url && (
              <a className="certification-credential-link" href={certification.credential_url} target="_blank" rel="noopener noreferrer">
                Verify with issuer <ExternalLink />
              </a>
            )}
          </section>

          <section className="card certification-qr-card">
            <div>
              <p className="eyebrow">Shareable page</p>
              <h2>Scan to view</h2>
              <p>QR code opens this published certification page.</p>
            </div>
            <QRCodeSVG
              value={canonicalUrl}
              size={132}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#081226"
              title={`QR code for ${certification.name}`}
              role="img"
            />
          </section>
        </aside>
      </div>

      {certification.description && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">About this credential</p>
            <h2>Certification description</h2>
          </div>
          <p className="certification-description-copy">{certification.description}</p>
        </section>
      )}
      {certification.learning_outcomes?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">Learning</p>
            <h2>Learning outcomes</h2>
          </div>
          <ul className="certification-outcome-list">{certification.learning_outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      )}
      {certification.skills_gained?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">Skills</p>
            <h2>Skills gained</h2>
          </div>
          <div className="certification-skill-list">{certification.skills_gained.map((item) => <span key={item}>{item}</span>)}</div>
        </section>
      )}
      {certification.related?.length > 0 && (
        <section className="certification-support-section">
          <div className="certification-section-heading">
            <p className="eyebrow">More certificates</p>
            <h2>Related certifications</h2>
          </div>
          <div className="card-grid certification-grid">
            {certification.related.map((item) => (
              <a className="card certificate-card" href={`/certifications/${encodeURIComponent(item.slug)}`} key={item.slug}>
                {item.image_url
                  ? <img className="certificate-preview-image" src={item.image_url} alt="" />
                  : <div className="certificate-icon"><FileText /></div>}
                <h3>{typeof item.name === 'string' ? item.name : item.name?.en}</h3>
                <p>{item.issuing_organization}</p>
              </a>
            ))}
          </div>
        </section>
      )}
    </PublicPageShell>
  )
}

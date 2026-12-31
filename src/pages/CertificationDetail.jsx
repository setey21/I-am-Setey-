import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Download, ExternalLink, FileText } from 'lucide-react'
import PublicPageShell from '../components/PublicPageShell'
import { ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'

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

export default function CertificationDetail({ slug }) {
  const [status, setStatus] = useState('loading')
  const [certification, setCertification] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicApi.certification(slug, document.documentElement.lang || 'en')
      .then((payload) => {
        if (cancelled) return
        const item = payload.item
        setCertification(item)
        setStatus(item ? 'ready' : 'error')
        if (item) {
          const title = `${item.name} | SBH Portfolio`
          document.title = title
          const description = item.description || `${item.name} certification by ${item.issuing_organization || 'SBH Portfolio'}`
          document.querySelector('meta[name="description"]')?.setAttribute('content', description)
          document.querySelector('meta[property="og:title"]')?.setAttribute('content', title)
          document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
          document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${window.location.origin}/certifications/${slug}`)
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
    return <main className="public-page"><LoadingState label="Loading certification..." /></main>
  }
  if (status === 'not-found') {
    return <main className="public-page"><ErrorState title="Certification not found" description="This certification is not published." /></main>
  }
  if (status === 'error' || !certification) {
    return <main className="public-page"><ErrorState title="Could not load certification" description="The published certification is unavailable." /></main>
  }

  const previewUrl = certification.image_url || certification.media_url
  const pdfUrl = publicApi.certificationDownloadUrl(certification.slug, false)
  const downloadUrl = publicApi.certificationDownloadUrl(certification.slug, true)

  return (
    <PublicPageShell eyebrow="Certification" title={certification.name} description={certification.issuing_organization || 'Professional certification'}>
      <nav className="detail-nav" aria-label="Certification navigation">
        <a className="detail-back" href="/#certifications"><ArrowLeft /> Back to certifications</a>
        <span>Certification details</span>
      </nav>
      <div className="certification-detail-grid">
        <section className="card certification-preview">
          {previewUrl
            ? <img src={previewUrl} alt={`${certification.name} certificate preview`} />
            : <div className="certificate-document-placeholder"><FileText /><span>Certificate preview unavailable</span></div>}
        </section>
        <section className="card certification-detail-copy">
          {certification.issuing_organization && <p><strong>Issued by</strong><span>{certification.issuing_organization}</span></p>}
          {certification.recipient_name && <p><strong>Recipient</strong><span>{certification.recipient_name}</span></p>}
          {certification.issue_date && <p><strong>Issue date</strong><time dateTime={String(certification.issue_date).slice(0, 10)}>{formatDateOnly(certification.issue_date)}</time></p>}
          {certification.expiry_date && <p><strong>Expiration date</strong><time dateTime={String(certification.expiry_date).slice(0, 10)}>{formatDateOnly(certification.expiry_date)}</time></p>}
          {certification.credential_id && <p><strong>Credential ID</strong><span>{certification.credential_id}</span></p>}
          {certification.description && <p className="certification-description">{certification.description}</p>}
          <div className="detail-actions">
            {certification.credential_url && <a className="button button-secondary" href={certification.credential_url} target="_blank" rel="noreferrer">Verify credential <ExternalLink /></a>}
            {(certification.pdf_url || certification.media_url) && <>
              <a className="button" href={pdfUrl} target="_blank" rel="noreferrer">Preview PDF <ArrowUpRight /></a>
              <a className="button button-secondary" href={downloadUrl} download><Download /> Download PDF</a>
            </>}
          </div>
        </section>
      </div>

      {certification.learning_outcomes?.length > 0 && (
        <section className="detail-section">
          <div className="detail-section-heading"><p className="eyebrow">Learning</p><h2>Learning outcomes</h2></div>
          <ul className="detail-feature-list">{certification.learning_outcomes.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      )}
      {certification.skills_gained?.length > 0 && (
        <section className="detail-section">
          <div className="detail-section-heading"><p className="eyebrow">Skills</p><h2>Skills gained</h2></div>
          <div className="tag-list">{certification.skills_gained.map((item) => <span key={item}>{item}</span>)}</div>
        </section>
      )}
      {certification.related?.length > 0 && (
        <section className="detail-section">
          <div className="detail-section-heading"><p className="eyebrow">More certificates</p><h2>Related certifications</h2></div>
          <div className="card-grid certification-grid">
            {certification.related.map((item) => (
              <a className="card certificate-card" href={`/certifications/${encodeURIComponent(item.slug)}`} key={item.id}>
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

import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import PublicPageShell from '../components/PublicPageShell'
import { ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'
import { useLanguage } from '../i18n/language'

export default function ResumePage() {
  const { t } = useLanguage()
  const copy = t.pages.resume
  const [status, setStatus] = useState('loading')
  const [resumes, setResumes] = useState([])

  useEffect(() => {
    let cancelled = false
    publicApi.resumes()
      .then((payload) => {
        if (!cancelled) {
          const items = payload.items || []
          setResumes(items)
          setStatus(items.length ? 'ready' : 'empty')
        }
      })
      .catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [])

  return (
    <PublicPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      {status === 'loading' && <LoadingState label={copy.loading} />}
      {status === 'error' && <ErrorState description={copy.error} />}
      {status === 'empty' && <p className="public-empty-state">{copy.empty}</p>}
      {status === 'ready' && (
        <div className="resume-grid">
          {resumes.map((resume) => (
            <article className="resume-card card" key={resume.id}>
              <FileText />
              <div>
                <strong>{resume.title}</strong>
                <p className="prose-copy-sm">{[resume.position, resume.department].filter(Boolean).join(' · ') || copy.professional}</p>
                {resume.description && <p className="resume-description prose-copy-sm">{resume.description}</p>}
                {resume.version && <p>{copy.version} {resume.version}</p>}
              </div>
              <div className="resume-actions">
                <a
                  className="button"
                  href={publicApi.resumeDownloadUrl(resume.id, false)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText /> {copy.preview}
                </a>
                <a
                  className="button button-secondary"
                  href={publicApi.resumeDownloadUrl(resume.id, true)}
                  download
                >
                  <Download /> {copy.download}
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

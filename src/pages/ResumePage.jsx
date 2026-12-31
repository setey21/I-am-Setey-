import { useEffect, useState } from 'react'
import { Download, FileText } from 'lucide-react'
import PublicPageShell from '../components/PublicPageShell'
import { ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'

export default function ResumePage() {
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
    <PublicPageShell eyebrow="Resume" title="Curriculum Vitae" description="Choose a published CV tailored to your role or department.">
      {status === 'loading' && <LoadingState label="Checking published CV documents..." />}
      {status === 'error' && <ErrorState description="The published CV API is unavailable." />}
      {status === 'empty' && <p className="public-empty-state">No CV documents are currently published.</p>}
      {status === 'ready' && (
        <div className="resume-grid">
          {resumes.map((resume) => (
            <article className="resume-card card" key={resume.id}>
              <FileText />
              <div>
                <strong>{resume.title}</strong>
                <p>{[resume.position, resume.department].filter(Boolean).join(' · ') || 'Professional CV'}</p>
                {resume.description && <p className="resume-description">{resume.description}</p>}
                {resume.version && <p>Version {resume.version}</p>}
              </div>
              <div className="resume-actions">
                <a
                  className="button"
                  href={publicApi.resumeDownloadUrl(resume.id, false)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <FileText /> Preview
                </a>
                <a
                  className="button button-secondary"
                  href={publicApi.resumeDownloadUrl(resume.id, true)}
                  download
                >
                  <Download /> Download CV
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'
import { useLanguage } from '../i18n/language'

export default function ServicesPage() {
  const { language, t } = useLanguage()
  const copy = t.pages.services
  const [status, setStatus] = useState('loading')
  const [items, setItems] = useState([])

  const load = async () => {
    setStatus('loading')
    try {
      const payload = await publicApi.services({ published: true, language })
      setItems(payload.items || payload.services || [])
      setStatus('ready')
    } catch (error) {
      setStatus(error.message.includes('unsupported') ? 'empty' : 'error')
    }
  }

  useEffect(() => {
    let cancelled = false
    publicApi.services({ published: true, language })
      .then((payload) => {
        if (!cancelled) {
          setItems(payload.items || payload.services || [])
          setStatus('ready')
        }
      })
      .catch((error) => {
        if (!cancelled) setStatus(error.message.includes('unsupported') ? 'empty' : 'error')
      })
    return () => { cancelled = true }
  }, [language])

  return (
    <PublicPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      {status === 'loading' && <LoadingState label={copy.loading} />}
      {status === 'error' && <ErrorState description={copy.error} retry={load} />}
      {status === 'empty' && <EmptyState title={copy.empty} description={copy.emptyDescription} />}
      {status === 'ready' && items.length === 0 && <EmptyState title={copy.empty} />}
      {status === 'ready' && items.length > 0 && (
        <div className="services-grid">
          {items.map((service) => (
            <article className="card service-card" key={service.id || service.slug || service.title}>
              {service.imageUrl && <img src={service.imageUrl} alt={service.title || ''} loading="lazy" />}
              <p className="project-category">{service.category || copy.category}</p>
              <h2>{service.title}</h2>
              <p className="prose-copy-sm">{service.description}</p>
              <a className="project-action primary" href="/#contact">{copy.request} <ArrowRight /></a>
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'

export default function ServicesPage() {
  const [status, setStatus] = useState('loading')
  const [items, setItems] = useState([])

  const load = async () => {
    setStatus('loading')
    try {
      const payload = await publicApi.services({ published: true })
      setItems(payload.items || payload.services || [])
      setStatus('ready')
    } catch (error) {
      setStatus(error.message.includes('unsupported') ? 'empty' : 'error')
    }
  }

  useEffect(() => {
    let cancelled = false
    publicApi.services({ published: true })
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
  }, [])

  return (
    <PublicPageShell eyebrow="Services" title="Professional services" description="Published services and inquiry options from the portfolio backend.">
      {status === 'loading' && <LoadingState label="Loading services..." />}
      {status === 'error' && <ErrorState description="The services API is not available yet." retry={load} />}
      {status === 'empty' && <EmptyState title="No services published" description="Services will appear automatically when published by the administrator." />}
      {status === 'ready' && items.length === 0 && <EmptyState title="No services published" />}
      {status === 'ready' && items.length > 0 && (
        <div className="services-grid">
          {items.map((service) => (
            <article className="card service-card" key={service.id || service.slug || service.title}>
              {service.imageUrl && <img src={service.imageUrl} alt={service.title || ''} loading="lazy" />}
              <p className="project-category">{service.category || 'Service'}</p>
              <h2>{service.title}</h2>
              <p>{service.description}</p>
              <a className="project-action primary" href="/#contact">Request service <ArrowRight /></a>
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

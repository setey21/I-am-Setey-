import { useEffect, useState } from 'react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'

export default function BlogPage() {
  const [status, setStatus] = useState('loading')
  const [articles, setArticles] = useState([])

  const load = async () => {
    setStatus('loading')
    try {
      const payload = await publicApi.blog({ published: true })
      setArticles(payload.items || payload.posts || [])
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }

  useEffect(() => {
    let cancelled = false
    publicApi.blog({ published: true })
      .then((payload) => {
        if (!cancelled) {
          setArticles(payload.items || payload.posts || [])
          setStatus('ready')
        }
      })
      .catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [])

  return (
    <PublicPageShell eyebrow="Blog" title="Insights and articles" description="Published articles, categories, and project notes.">
      {status === 'loading' && <LoadingState label="Loading articles..." />}
      {status === 'error' && <ErrorState description="The blog API is not available yet." retry={load} />}
      {status === 'ready' && articles.length === 0 && <EmptyState title="No articles published" />}
      {status === 'ready' && articles.length > 0 && (
        <div className="blog-grid">
          {articles.map((article) => (
            <article className="card blog-card" key={article.id || article.slug}>
              {(article.cover_url || article.coverImageUrl) && <img src={article.cover_url || article.coverImageUrl} alt={article.title || ''} loading="lazy" />}
              <p className="project-category">{article.category_name || article.category || 'Article'}{(article.published_at || article.publishedAt) ? ` · ${new Date(article.published_at || article.publishedAt).toLocaleDateString()}` : ''}</p>
              <h2>{article.title}</h2>
              <p>{article.excerpt}</p>
              {article.slug && <a className="project-action primary" href={`/blog/${encodeURIComponent(article.slug)}`}>Read article</a>}
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

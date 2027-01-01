import { useEffect, useState } from 'react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'
import { useLanguage } from '../i18n/language'

export default function BlogPage() {
  const { language, t } = useLanguage()
  const copy = t.pages.blog
  const [status, setStatus] = useState('loading')
  const [articles, setArticles] = useState([])

  const load = async () => {
    setStatus('loading')
    try {
      const payload = await publicApi.blog({ published: true, language })
      setArticles(payload.items || payload.posts || [])
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }

  useEffect(() => {
    let cancelled = false
    publicApi.blog({ published: true, language })
      .then((payload) => {
        if (!cancelled) {
          setArticles(payload.items || payload.posts || [])
          setStatus('ready')
        }
      })
      .catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [language])

  return (
    <PublicPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      {status === 'loading' && <LoadingState label={copy.loading} />}
      {status === 'error' && <ErrorState description={copy.error} retry={load} />}
      {status === 'ready' && articles.length === 0 && <EmptyState title={copy.empty} />}
      {status === 'ready' && articles.length > 0 && (
        <div className="blog-grid">
          {articles.map((article) => (
            <article className="card blog-card" key={article.id || article.slug}>
              {(article.cover_url || article.coverImageUrl) && <img src={article.cover_url || article.coverImageUrl} alt={article.title || ''} loading="lazy" />}
              <p className="project-category">{article.category_name || article.category || copy.article}{(article.published_at || article.publishedAt) ? ` · ${new Date(article.published_at || article.publishedAt).toLocaleDateString(language)}` : ''}</p>
              <h2>{article.title}</h2>
              <p className="prose-copy-sm">{article.excerpt}</p>
              {article.slug && <a className="project-action primary" href={`/blog/${encodeURIComponent(article.slug)}`}>{copy.read}</a>}
            </article>
          ))}
        </div>
      )}
    </PublicPageShell>
  )
}

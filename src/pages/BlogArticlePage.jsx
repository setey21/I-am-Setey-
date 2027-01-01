import { useEffect, useState } from 'react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'

export default function BlogArticlePage({ slug }) {
  const [status, setStatus] = useState('loading')
  const [article, setArticle] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicApi.article(slug)
      .then((payload) => {
        if (!cancelled) {
          setArticle(payload.item || payload.article || payload.post || payload)
          setStatus('ready')
        }
      })
      .catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [slug])

  return (
    <PublicPageShell eyebrow="Blog" title={article?.title || 'Article'} description={article?.excerpt}>
      {status === 'loading' && <LoadingState label="Loading article..." />}
      {status === 'error' && <ErrorState title="Article unavailable" description="The article API is not available or the article is not published." />}
      {status === 'ready' && !article?.body && <EmptyState title="Article content unavailable" />}
      {status === 'ready' && article?.body && (
        <article className="policy-card card">
          {(article.cover_url || article.coverImageUrl) && <img className="article-cover" src={article.cover_url || article.coverImageUrl} alt={article.title || ''} />}
          <div className="article-body">{typeof article.body === 'string' ? <p>{article.body}</p> : null}</div>
        </article>
      )}
    </PublicPageShell>
  )
}

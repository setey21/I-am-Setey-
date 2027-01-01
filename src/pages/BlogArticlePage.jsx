import { useEffect, useState } from 'react'
import PublicPageShell from '../components/PublicPageShell'
import { EmptyState, ErrorState, LoadingState } from '../components/ContentState'
import { publicApi } from '../api/publicApi'
import { useLanguage } from '../i18n/language'

export default function BlogArticlePage({ slug }) {
  const { language, t } = useLanguage()
  const copy = t.pages.article
  const [status, setStatus] = useState('loading')
  const [article, setArticle] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicApi.article(slug, language)
      .then((payload) => {
        if (!cancelled) {
          setArticle(payload.item || payload.article || payload.post || payload)
          setStatus('ready')
        }
      })
      .catch(() => { if (!cancelled) setStatus('error') })
    return () => { cancelled = true }
  }, [slug, language])

  return (
    <PublicPageShell eyebrow={t.pages.blog.eyebrow} title={article?.title || copy.title} description={article?.excerpt}>
      {status === 'loading' && <LoadingState label={copy.loading} />}
      {status === 'error' && <ErrorState title={copy.unavailable} description={copy.unavailableDescription} />}
      {status === 'ready' && !article?.body && <EmptyState title={copy.contentUnavailable} />}
      {status === 'ready' && article?.body && (
        <article className="policy-card card">
          {(article.cover_url || article.coverImageUrl) && <img className="article-cover" src={article.cover_url || article.coverImageUrl} alt={article.title || ''} />}
          <div className="article-body">{typeof article.body === 'string' ? <p className="prose-document">{article.body}</p> : null}</div>
        </article>
      )}
    </PublicPageShell>
  )
}

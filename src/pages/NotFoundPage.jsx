import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '../i18n/language'

export default function NotFoundPage() {
  const { t } = useLanguage()
  const copy = t.pages.notFound
  return (
    <main className="not-found-page" id="main">
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1>{copy.title}</h1>
      <p className="prose-copy">{copy.description}</p>
      <a className="button" href="/"><ArrowLeft /> {copy.back}</a>
    </main>
  )
}

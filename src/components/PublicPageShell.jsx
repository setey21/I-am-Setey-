import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { useLanguage } from '../i18n/language'

const copyrightYear = new Date().getFullYear()

export default function PublicPageShell({ eyebrow, title, description, className = '', children }) {
  const { t } = useLanguage()
  return (
    <main className={`public-page ${className}`.trim()} id="main">
      <nav className="detail-nav" aria-label={t.accessibility.primaryNavigation}>
        <a className="detail-back" href="/"><ArrowLeft /> {t.pages.notFound.back}</a>
        <a className="detail-back" href="/contact" onClick={(event) => {
          event.preventDefault()
          window.location.href = '/#contact'
        }}>{t.navigation.contact} <ArrowUpRight /></a>
      </nav>
      <header className="public-page-header">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="prose-copy">{description}</p>}
      </header>
      <div className="public-page-content">{children}</div>
      <footer className="detail-footer">
        <a href="/"><ArrowLeft /> {t.pages.notFound.back}</a>
        <span>{t.footer.copyright.replace('{year}', copyrightYear)}</span>
      </footer>
    </main>
  )
}

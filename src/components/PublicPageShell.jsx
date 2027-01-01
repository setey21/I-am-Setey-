import { ArrowLeft, ArrowUpRight } from 'lucide-react'

const copyrightYear = new Date().getFullYear()

export default function PublicPageShell({ eyebrow, title, description, className = '', children }) {
  return (
    <main className={`public-page ${className}`.trim()} id="main">
      <nav className="detail-nav" aria-label="Public page navigation">
        <a className="detail-back" href="/"><ArrowLeft /> Back to portfolio</a>
        <a className="detail-back" href="/contact" onClick={(event) => {
          event.preventDefault()
          window.location.href = '/#contact'
        }}>Contact <ArrowUpRight /></a>
      </nav>
      <header className="public-page-header">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>
      <div className="public-page-content">{children}</div>
      <footer className="detail-footer">
        <a href="/"><ArrowLeft /> Back to portfolio</a>
        <span>© {copyrightYear} Setey Brhaney Haftie. All rights reserved.</span>
      </footer>
    </main>
  )
}

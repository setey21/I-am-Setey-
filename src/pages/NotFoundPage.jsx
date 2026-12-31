import { ArrowLeft } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <main className="not-found-page" id="main">
      <p className="eyebrow">404 / Page not found</p>
      <h1>The page you requested does not exist.</h1>
      <p>Return to the portfolio to continue exploring Setey Brhaney Haftie’s work.</p>
      <a className="button" href="/"><ArrowLeft /> Back to portfolio</a>
    </main>
  )
}

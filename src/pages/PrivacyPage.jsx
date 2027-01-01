import PublicPageShell from '../components/PublicPageShell'
import { personalInfo } from '../data/content'
import { useLanguage } from '../i18n/language'

export default function PrivacyPage() {
  const { t } = useLanguage()
  const copy = t.pages.privacy
  return (
    <PublicPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      <div className="policy-card card">
        <h2>{copy.collected}</h2>
        <p className="prose-document">{copy.collectedBody}</p>
        <h2>{copy.use}</h2>
        <p className="prose-document">{copy.useBody}</p>
        <h2>{copy.thirdParties}</h2>
        <p className="prose-document">{copy.thirdPartiesBody}</p>
        <h2>{copy.contact}</h2>
        <p className="prose-document">{copy.contactBody} <a href={`mailto:${personalInfo.email}`}>{personalInfo.email}</a>.</p>
      </div>
    </PublicPageShell>
  )
}

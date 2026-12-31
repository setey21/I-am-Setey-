import PublicPageShell from '../components/PublicPageShell'
import { personalInfo } from '../data/content'

export default function PrivacyPage() {
  return (
    <PublicPageShell eyebrow="Privacy" title="Privacy policy" description="How this portfolio handles visitor information and contact submissions.">
      <div className="policy-card card">
        <h2>Information collected</h2>
        <p>The contact form collects the name, email address, subject, and message submitted by a visitor. Theme and language preferences may be stored locally in the visitor’s browser.</p>
        <h2>How information is used</h2>
        <p>Contact information is used to respond to inquiries and is delivered through the configured email service. It is not sold or used for unrelated advertising.</p>
        <h2>Analytics and third-party services</h2>
        <p>The portfolio may use hosting, database, media, and email providers that process technical request data to operate the service.</p>
        <h2>Contact</h2>
        <p>Questions about privacy can be sent to <a href={`mailto:${personalInfo.email}`}>{personalInfo.email}</a>.</p>
      </div>
    </PublicPageShell>
  )
}

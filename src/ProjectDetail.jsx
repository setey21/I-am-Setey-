import { useEffect } from 'react'
import {
  ArrowLeft, ArrowUpRight, Boxes, Building2, Database, Layers3,
  LockKeyhole, Network, ShieldCheck, Workflow,
} from 'lucide-react'
import { projects } from './data/projects'

const nexora = projects.find((project) => project.id === 'nexora')

export default function ProjectDetail() {
  useEffect(() => {
    document.title = 'NEXORA | Setey Brhaney Haftie'
    document.querySelector('meta[name="description"]')?.setAttribute(
      'content',
      'NEXORA enterprise business, inventory, and administration platform developed with React, Node.js, Express, PostgreSQL, and REST APIs.',
    )
  }, [])

  const modules = [
    ['Platform administration', 'Super admin overview, company and subscription management, verification codes, administrators, roles, permissions, and platform settings.'],
    ['Business management', 'Company, branch, department, user, role, permission, and business configuration workflows.'],
    ['Business operations', 'Business libraries, entities, products and services, sales, inventory, stores, stock movements, and reports.'],
    ['Database engineering', 'Relational PostgreSQL tables, foreign keys, constraints, indexes, and integration with backend REST services.'],
  ]

  return (
    <main className="project-detail-page" id="main">
      <nav className="detail-nav" aria-label="Project navigation">
        <a className="detail-back" href="/"><ArrowLeft /> Back to portfolio</a>
        <span>NEXORA / Project case study</span>
      </nav>

      <section className="project-detail-hero">
        <div className="detail-hero-copy">
          <p className="eyebrow">Flagship enterprise project</p>
          <h1>NEXORA Smart Business &amp; Inventory Management System</h1>
          <p className="prose-copy">
            An enterprise-oriented platform designed to organize company administration,
            inventory, sales, financial workflows, users, and reporting.
          </p>
          <div className="detail-actions">
            <a className="button" href={nexora.live} target="_blank" rel="noreferrer">
              Open live platform <ArrowUpRight />
            </a>
            <a className="button button-secondary" href={nexora.github} target="_blank" rel="noreferrer">
              <ArrowUpRight /> GitHub repository
            </a>
          </div>
        </div>
        <div className="nexora-preview" role="img" aria-label="NEXORA platform interface preview">
          <div className="preview-browser-bar"><i /><i /><i /><span>nexora-setey.vercel.app</span></div>
          <div className="preview-shell">
            <aside>
              <strong>NEXORA</strong>
              <span className="preview-nav active">Overview</span>
              <span className="preview-nav">Companies</span>
              <span className="preview-nav">Subscriptions</span>
              <span className="preview-nav">Administrators</span>
              <span className="preview-nav">Settings</span>
            </aside>
            <div className="preview-main">
              <div className="preview-title"><span>Platform Overview</span><b>Admin</b></div>
              <div className="preview-stats"><span /><span /><span /></div>
              <div className="preview-chart"><i /><i /><i /><i /><i /><i /></div>
            </div>
          </div>
        </div>
      </section>

      <section className="detail-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Interface gallery</p>
          <h2>Platform experience</h2>
        </div>
        <div className="detail-gallery">
          <article className="gallery-card gallery-admin">
            <div className="gallery-login">
              <div className="gallery-login-copy"><strong>NEXORA</strong><b>Secure platform operations</b><span>Sign in to manage and monitor the platform.</span></div>
              <div className="gallery-login-form"><span>Super Administrator Login</span><i /><i /><button type="button">Sign in</button></div>
            </div>
            <h3>Super Admin access</h3>
            <p className="prose-copy-sm">Designed for secure platform-level administration.</p>
          </article>
          <article className="gallery-card gallery-dashboard">
            <div className="mini-dashboard"><aside /><div><b /><span /><span /><span /><span /></div></div>
            <h3>Administrative workspace</h3>
            <p className="prose-copy-sm">Platform overview and operational management views.</p>
          </article>
        </div>
      </section>

      <section className="detail-section detail-overview">
        <div className="detail-section-heading">
          <p className="eyebrow">Overview</p>
          <h2>Built to organize complex business operations</h2>
        </div>
        <div className="detail-two-column">
          <p className="prose-copy">
            NEXORA provides an enterprise-style structure for managing multiple companies,
            business users, operational records, inventory, sales, and reports. The platform
            separates platform administration from company-level business workflows.
          </p>
          <p className="prose-copy">
            The implementation is based on a React frontend, JavaScript backend services,
            REST APIs, and PostgreSQL with Neon Database. Public portfolio documentation is
            limited to the verified features; private records and administrative credentials
            are not disclosed.
          </p>
        </div>
      </section>

      <section className="detail-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Problem &amp; solution</p>
          <h2>Business complexity, organized</h2>
        </div>
        <div className="problem-grid">
          <article><span>01</span><h3>Business operations</h3><p className="prose-copy-sm">Organizes company, branch, department, inventory, sales, and reporting workflows in one system.</p></article>
          <article><span>02</span><h3>Platform governance</h3><p className="prose-copy-sm">Separates super-administrator platform control from normal company management responsibilities.</p></article>
          <article><span>03</span><h3>Controlled access</h3><p className="prose-copy-sm">Uses role and permission structures to determine which platform and business actions users can perform.</p></article>
        </div>
      </section>

      <section className="detail-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Main modules</p>
          <h2>Verified platform areas</h2>
        </div>
        <div className="module-grid">
          {modules.map(([title, description]) => (
            <article key={title}><Boxes /><h3>{title}</h3><p className="prose-copy-sm">{description}</p></article>
          ))}
        </div>
      </section>

      <section className="detail-section architecture-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Architecture</p>
          <h2>Platform and company relationships</h2>
        </div>
        <div className="architecture-diagram" aria-label="NEXORA system architecture diagram">
          <div className="architecture-node"><ShieldCheck /><strong>Super Admin</strong><span>Platform administration</span></div>
          <div className="architecture-flow"><span /><Network /><span /></div>
          <div className="architecture-node"><Building2 /><strong>Companies</strong><span>Branches, departments, users</span></div>
          <div className="architecture-flow"><span /><Workflow /><span /></div>
          <div className="architecture-node"><Database /><strong>Business data</strong><span>Inventory, sales, reports</span></div>
        </div>
      </section>

      <section className="detail-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Security</p>
          <h2>Authentication and authorization</h2>
        </div>
        <div className="security-grid">
          <article><LockKeyhole /><h3>Authentication</h3><p className="prose-copy-sm">Backend authentication governs access to protected platform and company services.</p></article>
          <article><ShieldCheck /><h3>Roles &amp; permissions</h3><p className="prose-copy-sm">Role and permission structures support Super Admin and company-level responsibilities.</p></article>
          <article><Layers3 /><h3>Data organization</h3><p className="prose-copy-sm">Company-oriented resources are structured so business records belong to their respective organizations.</p></article>
        </div>
      </section>

      <section className="detail-section database-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Database</p>
          <h2>PostgreSQL-backed engineering</h2>
        </div>
        <div className="database-grid">
          <div>
            <h3>Relational structure</h3>
            <p className="prose-copy-sm">PostgreSQL tables organize platform and business entities with foreign keys and constraints for record integrity.</p>
          </div>
          <div>
            <h3>Backend integration</h3>
            <p className="prose-copy-sm">Node.js and Express services expose REST endpoints and integrate relational data with the React interface.</p>
          </div>
          <div>
            <h3>Neon Database</h3>
            <p className="prose-copy-sm">The project uses a managed PostgreSQL deployment for database hosting and application integration.</p>
          </div>
        </div>
      </section>

      <section className="detail-section responsibilities-section">
        <div className="detail-section-heading">
          <p className="eyebrow">My responsibilities</p>
          <h2>Development and engineering work</h2>
        </div>
        <ul className="responsibility-list">
          <li>Developed React-based platform interfaces and responsive management workflows.</li>
          <li>Built and integrated JavaScript, Node.js, Express.js, REST API, and PostgreSQL components.</li>
          <li>Worked on company and role-oriented application structure.</li>
          <li>Integrated database constraints and backend services for business operations.</li>
          <li>Prepared and deployed application versions through Git, GitHub, and Vercel.</li>
        </ul>
      </section>

      <section className="detail-section process-section">
        <div className="detail-section-heading">
          <p className="eyebrow">Process</p>
          <h2>How the implementation progressed</h2>
        </div>
        <div className="process-list">
          <article><span>01</span><div><h3>Repository and requirements</h3><p className="prose-copy-sm">Separated platform administration, company operations, and business data.</p></div></article>
          <article><span>02</span><div><h3>Interface and API integration</h3><p className="prose-copy-sm">Connected React workflows to REST service and PostgreSQL-backed data.</p></div></article>
          <article><span>03</span><div><h3>Security and organization</h3><p className="prose-copy-sm">Implemented role-aware navigation and protected application functionality.</p></div></article>
          <article><span>04</span><div><h3>Deployment and iteration</h3><p className="prose-copy-sm">Used Vercel and GitHub workflows to deploy and improve the application.</p></div></article>
        </div>
      </section>

      <section className="detail-section detail-links">
        <div>
          <p className="eyebrow">Repository</p>
          <h2>Explore the implementation</h2>
          <p className="prose-copy-sm">The public source repositories provide code and implementation history.</p>
        </div>
        <div className="detail-link-actions">
          <a className="button" href={nexora.github} target="_blank" rel="noreferrer"><ArrowUpRight /> View primary repository</a>
          <a className="button button-secondary" href={nexora.secondaryGithub} target="_blank" rel="noreferrer"><ArrowUpRight /> View related repository</a>
          <a className="button button-secondary" href={nexora.live} target="_blank" rel="noreferrer">Open live demo <ArrowUpRight /></a>
        </div>
      </section>

      <section className="detail-section related-projects">
        <div className="detail-section-heading">
          <p className="eyebrow">Related projects</p>
          <h2>Continue exploring</h2>
        </div>
        <div className="related-grid">
          {projects.filter((project) => project.id !== 'nexora').slice(0, 3).map((project) => (
            <article key={project.id}>
              <p>{project.category}</p>
              <h3>{project.title}</h3>
              <a href={project.live || project.github} target="_blank" rel="noreferrer">
                {project.live ? 'Open live project' : 'View repository'} <ArrowUpRight />
              </a>
            </article>
          ))}
        </div>
      </section>

      <footer className="detail-footer">
        <a href="/"><ArrowLeft /> Back to portfolio</a>
        <span>© 2026 Setey Brhaney Haftie. All rights reserved.</span>
      </footer>
    </main>
  )
}

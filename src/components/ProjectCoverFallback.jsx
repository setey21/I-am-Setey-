import { BarChart3, Building2, Layers3 } from 'lucide-react'

export default function ProjectCoverFallback({
  title,
  category,
  technologies = [],
  className = '',
}) {
  const projectTitle = title || 'Project cover preview'
  const projectCategory = category || 'Project'
  const stack = technologies.filter(Boolean).slice(0, 4)
  const label = [projectTitle, projectCategory, ...stack].join('. ')

  return (
    <div
      className={`project-cover-fallback project-cover-fallback-branded ${className}`.trim()}
      role="img"
      aria-label={label}
    >
      <div className="project-cover-abstract" aria-hidden="true">
        <div className="project-cover-abstract-panel">
          <div className="project-cover-abstract-topbar">
            <Building2 />
            <span /><span /><span />
          </div>
          <div className="project-cover-abstract-content">
            <div className="project-cover-abstract-sidebar">
              <i /><i /><i /><i />
            </div>
            <div className="project-cover-abstract-workspace">
              <div className="project-cover-abstract-cards"><i /><i /><i /></div>
              <div className="project-cover-abstract-chart">
                <BarChart3 />
                <span /><span /><span /><span /><span />
              </div>
              <div className="project-cover-abstract-layers"><Layers3 /><i /><i /><i /></div>
            </div>
          </div>
        </div>
      </div>
      <div className="project-cover-fallback-copy">
        <span className="project-cover-fallback-category">{projectCategory}</span>
        <h2>{projectTitle}</h2>
        {stack.length > 0 && (
          <ul className="project-cover-fallback-stack">
            {stack.map((technology) => <li key={technology}>{technology}</li>)}
          </ul>
        )}
      </div>
    </div>
  )
}

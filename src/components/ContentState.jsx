export function LoadingState({ label = 'Loading...' }) {
  return <div className="content-state loading-state" role="status" aria-live="polite"><span className="state-spinner" />{label}</div>
}

export function EmptyState({ title = 'Nothing published yet.', description = 'This area will appear here when content is published.' }) {
  return (
    <div className="content-state empty-state">
      <strong>{title}</strong>
      <p className="prose-copy-sm">{description}</p>
    </div>
  )
}

export function ErrorState({ title = 'Content unavailable', description, retry }) {
  return (
    <div className="content-state error-state" role="alert">
      <strong>{title}</strong>
      {description && <p className="prose-copy-sm">{description}</p>}
      {retry && <button className="button button-secondary" type="button" onClick={retry}>Try again</button>}
    </div>
  )
}

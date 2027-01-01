import { useState } from 'react'
import { FileText } from 'lucide-react'

export default function CertificateImage({ src, alt = '', className = '', onUnavailable }) {
  const [unavailableSource, setUnavailableSource] = useState('')
  const unavailable = unavailableSource === src

  if (unavailable) {
    return (
      <div className={`certificate-image-unavailable ${className}`.trim()} role="img" aria-label="Certificate preview unavailable">
        <FileText aria-hidden="true" />
        <span>Preview unavailable</span>
      </div>
    )
  }

  return <img
    className={className}
    src={src}
    alt={alt}
    loading="lazy"
    onError={() => {
      setUnavailableSource(src)
      onUnavailable?.()
    }}
  />
}

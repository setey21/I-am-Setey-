import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Maximize,
  Printer,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

function PdfPage({ document, pageNumber, scale, title, onError }) {
  const canvasRef = useRef(null)
  const renderKey = `${pageNumber}:${scale}`
  const [renderedKey, setRenderedKey] = useState('')
  const rendering = renderedKey !== renderKey

  useEffect(() => {
    let cancelled = false
    let renderTask
    if (canvasRef.current) {
      canvasRef.current.width = 0
      canvasRef.current.height = 0
    }

    document.getPage(pageNumber)
      .then((page) => {
        if (cancelled || !canvasRef.current) return
        const viewport = page.getViewport({ scale: 1.2 * scale })
        const canvas = canvasRef.current
        const context = canvas.getContext('2d', { alpha: false })
        if (!context) throw new Error('Canvas rendering is unavailable.')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        renderTask = page.render({ canvasContext: context, viewport })
        return renderTask.promise
      })
      .then(() => {
        if (!cancelled) setRenderedKey(renderKey)
      })
      .catch((error) => {
        if (!cancelled && error?.name !== 'RenderingCancelledException') onError()
      })

    return () => {
      cancelled = true
      renderTask?.cancel()
    }
  }, [document, pageNumber, scale, onError, renderKey])

  return (
    <div className="certification-pdf-page">
      {rendering && <span className="certification-pdf-page-loading" role="status">Rendering certificate page…</span>}
      <canvas
        ref={canvasRef}
        style={{ width: `${scale * 100}%` }}
        aria-label={`${title}, page ${pageNumber}`}
        role="img"
      />
    </div>
  )
}

export default function CertificationPdfViewer({ title, url, downloadUrl }) {
  const viewerRef = useRef(null)
  const [loadState, setLoadState] = useState({ key: '', pdfDocument: null, error: false })
  const [pageErrorKey, setPageErrorKey] = useState('')
  const [pageNumber, setPageNumber] = useState(1)
  const [scale, setScale] = useState(1)
  const [retry, setRetry] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const loadKey = `${url}:${retry}`
  const pdfDocument = loadState.key === loadKey ? loadState.pdfDocument : null
  const loadError = loadState.key === loadKey && loadState.error
  const pageError = pageErrorKey === loadKey

  useEffect(() => {
    let cancelled = false
    const loadingTask = getDocument({ url, withCredentials: true })
    loadingTask.promise
      .then((loadedDocument) => {
        if (cancelled) {
          loadedDocument.destroy()
          return
        }
        setLoadState({ key: loadKey, pdfDocument: loadedDocument, error: false })
      })
      .catch(() => {
        if (!cancelled) setLoadState({ key: loadKey, pdfDocument: null, error: true })
      })
    return () => {
      cancelled = true
      loadingTask.destroy()
    }
  }, [url, retry, loadKey])

  useEffect(() => {
    const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === viewerRef.current)
    document.addEventListener('fullscreenchange', updateFullscreen)
    return () => document.removeEventListener('fullscreenchange', updateFullscreen)
  }, [])

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === viewerRef.current) {
        await document.exitFullscreen()
      } else {
        await viewerRef.current?.requestFullscreen()
      }
    } catch {
      setActionMessage('Fullscreen is unavailable in this browser.')
    }
  }

  async function printDocument() {
    if (!pdfDocument) return
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      setActionMessage('Allow pop-ups to print this certificate.')
      return
    }
    printWindow.opener = null
    try {
      const printDoc = printWindow.document
      printDoc.title = `${title} certificate`
      const style = printDoc.createElement('style')
      style.textContent = '@page { size: landscape; margin: 0.35in; } body { margin: 0; } img { display: block; width: 100%; height: auto; break-after: page; page-break-after: always; } img:last-child { break-after: auto; page-break-after: auto; }'
      printDoc.head.append(style)
      for (let index = 1; index <= pdfDocument.numPages; index += 1) {
        const page = await pdfDocument.getPage(index)
        const viewport = page.getViewport({ scale: 1.8 })
        const canvas = printDoc.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const context = canvas.getContext('2d', { alpha: false })
        if (!context) throw new Error('Print rendering is unavailable.')
        await page.render({ canvasContext: context, viewport }).promise
        const image = printDoc.createElement('img')
        image.alt = `${title}, page ${index}`
        image.src = canvas.toDataURL('image/png')
        printDoc.body.append(image)
      }
      await Promise.all(Array.from(printDoc.images, (image) => image.decode()))
      printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
      printWindow.focus()
      printWindow.print()
      setActionMessage('Print dialog opened.')
    } catch {
      printWindow.close()
      setActionMessage('The certificate could not be prepared for printing. Please retry.')
    }
  }

  function retryDocument() {
    setActionMessage('')
    setPageNumber(1)
    setRetry((current) => current + 1)
  }

  const failed = loadError || pageError
  const handlePageError = useCallback(() => setPageErrorKey(loadKey), [loadKey])

  return (
    <section className="certification-pdf-viewer" ref={viewerRef} aria-label={`${title} PDF viewer`}>
      <div className="certification-pdf-toolbar" role="toolbar" aria-label="PDF viewer controls">
        <div className="certification-pdf-page-controls">
          <button type="button" onClick={() => setPageNumber((current) => Math.max(1, current - 1))} disabled={!pdfDocument || pageNumber <= 1} aria-label="Previous PDF page"><ArrowLeft /></button>
          <span aria-live="polite">{pdfDocument ? `${pageNumber} / ${pdfDocument.numPages}` : '— / —'}</span>
          <button type="button" onClick={() => setPageNumber((current) => Math.min(pdfDocument?.numPages || 1, current + 1))} disabled={!pdfDocument || pageNumber >= pdfDocument.numPages} aria-label="Next PDF page"><ArrowRight /></button>
        </div>
        <div className="certification-pdf-actions">
          <button type="button" onClick={() => setScale((current) => Math.max(0.65, Number((current - 0.15).toFixed(2))))} disabled={!pdfDocument || scale <= 0.65} aria-label="Zoom out"><ZoomOut /></button>
          <span aria-live="polite">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => setScale((current) => Math.min(1.9, Number((current + 0.15).toFixed(2))))} disabled={!pdfDocument || scale >= 1.9} aria-label="Zoom in"><ZoomIn /></button>
          <button type="button" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}><Maximize /></button>
          <button type="button" onClick={printDocument} disabled={!pdfDocument} aria-label="Print certificate"><Printer /></button>
          <a href={downloadUrl} aria-label="Download certificate PDF"><Download /></a>
        </div>
      </div>
      <div className="certification-pdf-canvas-wrap">
        {!pdfDocument && !failed && <div className="certificate-document-placeholder" role="status"><span className="state-spinner" />Loading certificate PDF…</div>}
        {failed && (
          <div className="certificate-document-placeholder" role="alert">
            <span>Certificate PDF delivery is unavailable. It may be blocked by the storage provider.</span>
            <button type="button" className="button button-secondary" onClick={retryDocument}><RefreshCw /> Retry preview</button>
          </div>
        )}
        {pdfDocument && !failed && (
          <PdfPage
            document={pdfDocument}
            pageNumber={pageNumber}
            scale={scale}
            title={title}
            onError={handlePageError}
          />
        )}
      </div>
      {actionMessage && <p className="certification-viewer-status" role="status" aria-live="polite">{actionMessage}</p>}
    </section>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePresentationPdf } from '../hooks/usePresentationPdf.js'
import { copy } from '../i18n/copy.jsx'
import { presentationDownloadUrl } from '../presentation.js'
import PdfPages from './PdfPages.jsx'

function PresentationPdfViewer({ language }) {
  // Without IntersectionObserver, load straight away.
  const [isNearViewport, setIsNearViewport] = useState(() => !('IntersectionObserver' in window))
  const viewerRef = useRef(null)
  const { status, file, viewer, isSlow, onRendered, onFailed } = usePresentationPdf(isNearViewport)
  const t = copy[language]

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsNearViewport(true)
        observer.disconnect()
      }
    }, { rootMargin: '400px' })

    observer.observe(viewerRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="presentation-viewer" ref={viewerRef}>
      <div className="presentation-viewer-heading">
        <div>
          <p className="eyebrow">{t.presentationEyebrow}</p>
        </div>
        <div className="presentation-viewer-links">
          <a href={presentationDownloadUrl} target="_blank" rel="noopener noreferrer">
            {t.presentationDownload} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>

      {status === 'idle' && <p className="presentation-status">{t.presentationPreparing}</p>}
      {status === 'loading' && (
        <div className="presentation-status presentation-loading" role="status" aria-live="polite">
          <span className="presentation-loading-spinner" aria-hidden="true" />
          <span>{t.presentationLoading}</span>
        </div>
      )}
      {status === 'error' && (
        <p className="presentation-status" role="alert">
          {t.presentationError}
          <Link className="button button-coral" to="/presentation">{t.presentationFallback}</Link>
        </p>
      )}

      {isSlow && (
        <p className="presentation-slow-message" role="status">
          {t.presentationSlow}
          <Link className="button button-coral" to="/presentation">{t.presentationFallback}</Link>
        </p>
      )}

      {file && viewer && (
        <PdfPages language={language} file={file} viewer={viewer} onRendered={onRendered} onFailed={onFailed} />
      )}
    </div>
  )
}

export default PresentationPdfViewer

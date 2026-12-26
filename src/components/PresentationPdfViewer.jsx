import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { copy } from '../i18n/copy.jsx'
import { presentationDownloadUrl } from '../presentation.js'

const scriptUrl = import.meta.env.VITE_NEWSLETTER_SCRIPT_URL?.trim()

function PresentationPdfViewer({ language }) {
  // Without IntersectionObserver, load straight away.
  const [isNearViewport, setIsNearViewport] = useState(() => !('IntersectionObserver' in window))
  const [status, setStatus] = useState(scriptUrl ? 'idle' : 'error')
  const [pdfComponents, setPdfComponents] = useState(null)
  const [pdfData, setPdfData] = useState(null)
  const [pageCount, setPageCount] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [slowLoad, setSlowLoad] = useState(false)
  const [pageWidth, setPageWidth] = useState(0)
  const viewerRef = useRef(null)
  const pageContainerRef = useRef(null)
  const requestStartedRef = useRef(false)
  const slowLoadTimerRef = useRef(null)
  const t = copy[language]
  // The request starts once the viewer is near the viewport.
  const shownStatus = status === 'idle' && isNearViewport ? 'loading' : status

  function clearSlowLoadTimer() {
    window.clearTimeout(slowLoadTimerRef.current)
    slowLoadTimerRef.current = null
  }

  useEffect(() => {
    const container = viewerRef.current
    if (!container || !('IntersectionObserver' in window)) return undefined

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsNearViewport(true)
        observer.disconnect()
      }
    }, { rootMargin: '400px' })

    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isNearViewport) return undefined

    let active = true
    import('react-pdf').then(({ Document, Page, pdfjs }) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString()

      if (active) setPdfComponents({ Document, Page })
    }).catch((error) => {
      console.error('Failed to initialize the PDF viewer:', error)
      if (active) setStatus('error')
    })

    return () => {
      active = false
    }
  }, [isNearViewport])

  useEffect(() => {
    const container = pageContainerRef.current
    if (!pdfData || !container) return undefined

    function updateWidth() {
      const pagePadding = window.matchMedia('(max-width: 560px)').matches ? 6 : 32
      setPageWidth(Math.max(0, Math.floor(container.clientWidth - pagePadding)))
    }

    updateWidth()
    if (!('ResizeObserver' in window)) {
      window.addEventListener('resize', updateWidth)
      return () => window.removeEventListener('resize', updateWidth)
    }

    const observer = new ResizeObserver(updateWidth)
    observer.observe(container)
    return () => observer.disconnect()
  }, [pdfData, pdfComponents])

  useEffect(() => {
    if (!isNearViewport || !scriptUrl || requestStartedRef.current) return undefined
    requestStartedRef.current = true

    // An object, so the callbacks and the cleanup share one flag.
    const request = { settled: false }
    const callbackName = `muxarroPdfCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`
    const script = document.createElement('script')
    slowLoadTimerRef.current = window.setTimeout(() => setSlowLoad(true), 10000)

    function finishWithError() {
      if (request.settled) return
      request.settled = true
      clearSlowLoadTimer()
      setStatus('error')
    }

    window[callbackName] = (result) => {
      if (request.settled) return
      request.settled = true

      if (!result || typeof result.data !== 'string' || result.error) {
        clearSlowLoadTimer()
        setStatus('error')
        return
      }

      try {
        const binary = window.atob(result.data)
        const bytes = new Uint8Array(binary.length)
        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index)
        }
        setPdfData(bytes)
      } catch {
        clearSlowLoadTimer()
        setStatus('error')
      }
    }

    script.async = true
    script.onerror = finishWithError
    script.onload = finishWithError
    script.src = `${scriptUrl}${scriptUrl.includes('?') ? '&' : '?'}action=presentationPdf&callback=${encodeURIComponent(callbackName)}`
    document.head.appendChild(script)

    return () => {
      clearSlowLoadTimer()
      const requestPending = !request.settled
      request.settled = true
      script.remove()

      if (requestPending) {
        window[callbackName] = () => {
          delete window[callbackName]
        }
      } else {
        delete window[callbackName]
      }
    }
  }, [isNearViewport])

  function showDocument({ numPages }) {
    clearSlowLoadTimer()
    setPageCount(numPages)
    setStatus('loaded')
  }

  function showDocumentError(error) {
    clearSlowLoadTimer()
    console.error('Failed to render the presentation PDF:', error)
    setStatus('error')
  }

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

      {shownStatus === 'idle' && <p className="presentation-status">{t.presentationPreparing}</p>}
      {shownStatus === 'loading' && (
        <div className="presentation-status presentation-loading" role="status" aria-live="polite">
          <span className="presentation-loading-spinner" aria-hidden="true" />
          <span>{t.presentationLoading}</span>
        </div>
      )}
      {shownStatus === 'error' && (
        <p className="presentation-status" role="alert">
          {t.presentationError}
          <Link className="button button-coral" to="/presentation">{t.presentationFallback}</Link>
        </p>
      )}

      {slowLoad && shownStatus === 'loading' && (
        <p className="presentation-slow-message" role="status">
          {t.presentationSlow}
          <Link className="button button-coral" to="/presentation">{t.presentationFallback}</Link>
        </p>
      )}

      {pdfData && pdfComponents && (
        <div className="pdf-viewer" ref={pageContainerRef}>
          <div className="pdf-viewer-controls">
            <button
              type="button"
              aria-label={t.presentationPrevious}
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((page) => page - 1)}
            >
              {t.presentationPrevious}
            </button>
            <span>{t.presentationPage} {pageNumber} / {pageCount || '…'}</span>
            <button
              type="button"
              aria-label={t.presentationNext}
              disabled={pageNumber >= pageCount}
              onClick={() => setPageNumber((page) => page + 1)}
            >
              {t.presentationNext}
            </button>
          </div>
          <pdfComponents.Document
            file={{ data: pdfData }}
            onLoadSuccess={showDocument}
            onLoadError={showDocumentError}
            loading={<p className="presentation-status">{t.presentationRendering}</p>}
            error={null}
          >
            <pdfComponents.Page
              pageNumber={pageNumber}
              width={pageWidth || undefined}
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          </pdfComponents.Document>
        </div>
      )}
    </div>
  )
}

export default PresentationPdfViewer

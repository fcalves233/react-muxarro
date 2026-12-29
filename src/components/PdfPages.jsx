import { useEffect, useRef, useState } from 'react'
import { copy } from '../i18n/copy.jsx'

/** One page of a PDF at a time, with previous and next buttons, as wide as its container. */
function PdfPages({ language, file, viewer: { Document, Page }, onRendered, onFailed }) {
  const [pageCount, setPageCount] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [pageWidth, setPageWidth] = useState(0)
  const containerRef = useRef(null)
  const t = copy[language]

  useEffect(() => {
    const container = containerRef.current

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
  }, [])

  function showDocument({ numPages }) {
    setPageCount(numPages)
    // A new document may have fewer pages than the one before.
    setPageNumber(1)
    onRendered()
  }

  return (
    <div className="pdf-viewer" ref={containerRef}>
      <div className="pdf-viewer-controls">
        <button type="button" disabled={pageNumber <= 1} onClick={() => setPageNumber((page) => page - 1)}>
          {t.presentationPrevious}
        </button>
        <span>{t.presentationPage} {pageNumber} / {pageCount || '…'}</span>
        <button type="button" disabled={pageNumber >= pageCount} onClick={() => setPageNumber((page) => page + 1)}>
          {t.presentationNext}
        </button>
      </div>
      <Document
        file={file}
        onLoadSuccess={showDocument}
        onLoadError={onFailed}
        loading={<p className="presentation-status">{t.presentationRendering}</p>}
        error={null}
      >
        <Page
          pageNumber={pageNumber}
          width={pageWidth || undefined}
          renderTextLayer={false}
          renderAnnotationLayer={false}
        />
      </Document>
    </div>
  )
}

export default PdfPages

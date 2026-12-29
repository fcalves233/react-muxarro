import { useCallback, useEffect, useState } from 'react'
import { requestPresentationPdf } from '../presentation.js'

const scriptUrl = import.meta.env.VITE_NEWSLETTER_SCRIPT_URL?.trim()
const SLOW_AFTER_MS = 10_000

async function loadViewer() {
  const { Document, Page, pdfjs } = await import('react-pdf')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()
  return { Document, Page }
}

/**
 * Loads the presentation and the PDF viewer code once `enabled` is true.
 *
 * `status` is 'idle', 'loading', 'loaded' or 'error'. `file` and `viewer` are set
 * as soon as there is something to render; the caller then reports the result with
 * `onRendered` or `onFailed`. `isSlow` turns true after 10 seconds of loading.
 */
export function usePresentationPdf(enabled) {
  const [outcome, setOutcome] = useState(scriptUrl ? null : 'error')
  const [file, setFile] = useState(null)
  const [viewer, setViewer] = useState(null)
  const [isSlow, setIsSlow] = useState(false)
  const status = outcome ?? (enabled ? 'loading' : 'idle')

  const onRendered = useCallback(() => setOutcome('loaded'), [])
  const onFailed = useCallback((error) => {
    console.error('Failed to show the presentation PDF:', error)
    setOutcome('error')
  }, [])

  useEffect(() => {
    if (!enabled || !scriptUrl) return undefined

    let active = true
    loadViewer().then(
      (loaded) => { if (active) setViewer(loaded) },
      (error) => { if (active) onFailed(error) },
    )
    const cancelRequest = requestPresentationPdf(scriptUrl, {
      onDone: (data) => setFile({ data }),
      onError: () => setOutcome('error'),
    })
    return () => {
      active = false
      cancelRequest()
    }
  }, [enabled, onFailed])

  useEffect(() => {
    if (status !== 'loading') return undefined
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  return { status, file, viewer, isSlow: isSlow && status === 'loading', onRendered, onFailed }
}

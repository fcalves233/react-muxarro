const presentationId = '1EyKRhtiXqEo7fUOnp6y8q_AVOWehfY2U'

export const presentationPreviewUrl = `https://drive.google.com/file/d/${presentationId}/preview`
export const presentationDownloadUrl = `https://drive.google.com/uc?export=download&id=${presentationId}`

/**
 * Loads the PDF through the Apps Script backend. The reply is Base64 inside a
 * JSONP callback, because Apps Script sends no CORS headers for it.
 * `onDone(bytes)` or `onError()` runs once; the returned function cancels.
 */
export function requestPresentationPdf(scriptUrl, { onDone, onError }) {
  const callbackName = `muxarroPdfCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`
  const script = document.createElement('script')
  let settled = false

  function settle(report) {
    if (settled) return
    settled = true
    report()
  }

  window[callbackName] = (result) => settle(() => {
    let bytes
    try {
      if (typeof result?.data !== 'string' || result.error) throw new Error('No PDF in the reply.')
      bytes = Uint8Array.from(window.atob(result.data), (character) => character.charCodeAt(0))
    } catch (error) {
      console.error('Failed to read the presentation PDF:', error)
      onError()
      return
    }
    onDone(bytes)
  })

  script.async = true
  script.onerror = () => settle(onError)
  // The callback runs before `load`, so reaching this unsettled means it never ran.
  script.onload = () => settle(onError)
  script.src = `${scriptUrl}${scriptUrl.includes('?') ? '&' : '?'}action=presentationPdf&callback=${encodeURIComponent(callbackName)}`
  document.head.appendChild(script)

  return () => {
    script.remove()
    if (settled) {
      delete window[callbackName]
      return
    }
    settled = true
    // The script may still arrive: give it something harmless to call.
    window[callbackName] = () => { delete window[callbackName] }
  }
}

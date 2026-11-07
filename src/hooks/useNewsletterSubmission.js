import { useState } from 'react'

const newsletterApiUrl = import.meta.env.VITE_NEWSLETTER_SCRIPT_URL?.trim()

export function useNewsletterSubmission() {
  const [isSending, setIsSending] = useState(false)
  const [status, setStatus] = useState('')

  async function submit(payload) {
    setIsSending(true)
    setStatus('')

    try {
      if (!newsletterApiUrl) throw new Error('missing-endpoint')

      await fetch(newsletterApiUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload),
      })
      setStatus('sent')
      return true
    } catch (error) {
      setStatus(error.message === 'missing-endpoint' ? 'not-configured' : 'failed')
      return false
    } finally {
      setIsSending(false)
    }
  }

  return { isConfigured: Boolean(newsletterApiUrl), isSending, status, submit }
}
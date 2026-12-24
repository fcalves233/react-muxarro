import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { callApi } from '../api.js'
import { useRequest } from '../hooks/useRequest.js'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

/**
 * Opened from the link in each newsletter. Opening it changes nothing: email
 * link scanners fetch links on arrival, so only the button unsubscribes.
 */
function UnsubscribePage() {
  const [language, setLanguage] = useState('pt')
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const request = useRequest()
  const t = copy[language]
  const page = t.unsubscribePage

  function handleSubmit(event) {
    event.preventDefault()
    request.run(() => callApi('unsubscribe', { unsubscribeToken: token }))
  }

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={page.title}
      description={page.description}
      eyebrow={page.eyebrow}
      heading={page.heading}
      intro={page.intro}
      backHome={t.newsletterPages.backHome}
    >
      {!token && <p className="newsletter-notice newsletter-notice-failed" role="alert">{page.missingToken}</p>}
      {token && request.isDone && <p className="newsletter-notice" role="status">{page.done}</p>}
      {token && !request.isDone && (
        <form className="newsletter-form" onSubmit={handleSubmit}>
          {request.error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, request.error)}</p>}
          <button className="button button-coral newsletter-submit" type="submit" disabled={request.isSending}>
            {request.isSending ? t.newsletterPages.sending : page.button}
          </button>
        </form>
      )}
    </NewsletterPageLayout>
  )
}

export default UnsubscribePage

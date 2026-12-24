import { useState } from 'react'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { callApi, isApiConfigured } from '../api.js'
import { useRequest } from '../hooks/useRequest.js'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

function NewsletterSubscribePage() {
  const [language, setLanguage] = useState('pt')
  const [email, setEmail] = useState('')
  const request = useRequest()
  const page = copy[language].newsletterPages

  function handleSubmit(event) {
    event.preventDefault()
    request.run(() => callApi('subscribe', { email }))
  }

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={page.subscribeTitle}
      description={page.description}
      eyebrow={page.subscribeEyebrow}
      heading={page.subscribeHeading}
      intro={page.subscribeIntro}
      backHome={page.backHome}
    >
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label htmlFor="newsletter-email">{page.emailLabel}</label>
        <input id="newsletter-email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
        {!isApiConfigured && <p className="newsletter-notice" role="status">{page.configurationNote}</p>}
        {request.isDone && <p className="newsletter-notice" role="status">{page.subscribeSent}</p>}
        {request.error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, request.error)}</p>}
        <button className="button button-coral newsletter-submit" type="submit" disabled={request.isSending || !isApiConfigured}>
          {request.isSending ? page.sending : page.subscribeButton}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </NewsletterPageLayout>
  )
}

export default NewsletterSubscribePage

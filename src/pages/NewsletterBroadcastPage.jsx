import { useState } from 'react'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { useRequest } from '../hooks/useRequest.js'
import { copy } from '../i18n/copy.jsx'
import { errorMessage } from '../i18n/errors.js'

function NewsletterBroadcastPage() {
  const [language, setLanguage] = useState('pt')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  // Test mode is an explicit choice: it used to be guessed from the subject.
  const [isTest, setIsTest] = useState(false)
  const { broadcast, isConfigured } = useAuth()
  const request = useRequest()
  const page = copy[language].newsletterPages

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isTest && !window.confirm(page.confirmBroadcast)) return

    const result = await request.run(() => broadcast(subject, body, isTest))
    if (result) {
      setSubject('')
      setBody('')
      setIsTest(false)
    }
  }

  return (
    <NewsletterPageLayout
      language={language}
      setLanguage={setLanguage}
      title={page.broadcastTitle}
      description={page.description}
      eyebrow={page.broadcastEyebrow}
      heading={page.broadcastHeading}
      intro={page.broadcastIntro}
      backHome={page.backHome}
    >
      <form className="newsletter-form" onSubmit={handleSubmit}>
        <label htmlFor="newsletter-subject">{page.subjectLabel}</label>
        <input id="newsletter-subject" name="subject" value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={200} />
        <label htmlFor="newsletter-body">{page.bodyLabel}</label>
        <textarea id="newsletter-body" name="body" value={body} onChange={(event) => setBody(event.target.value)} required rows={10} />
        <p className="newsletter-field-note">{page.bodyNote}</p>
        <label className="newsletter-checkbox">
          <input type="checkbox" name="isTest" checked={isTest} onChange={(event) => setIsTest(event.target.checked)} />
          {page.testLabel}
        </label>
        <p className="newsletter-field-note">{page.testNote}</p>
        {!isConfigured && <p className="newsletter-notice" role="status">{page.configurationNote}</p>}
        {request.isDone && (
          <p className="newsletter-notice" role="status">{page.broadcastSent(request.result.sent, request.result.recipients)}</p>
        )}
        {request.error && <p className="newsletter-notice newsletter-notice-failed" role="alert">{errorMessage(language, request.error)}</p>}
        <button className="button button-coral newsletter-submit" type="submit" disabled={request.isSending || !isConfigured}>
          {request.isSending ? page.sending : page.broadcastButton}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </NewsletterPageLayout>
  )
}

export default NewsletterBroadcastPage

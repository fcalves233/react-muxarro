import { useState } from 'react'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { useNewsletterSubmission } from '../hooks/useNewsletterSubmission.js'
import { copy } from '../i18n/copy.jsx'

function NewsletterBroadcastPage() {
  const [language, setLanguage] = useState('pt')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const { token } = useAuth()
  const { isConfigured, isSending, status, submit } = useNewsletterSubmission()
  const page = copy[language].newsletterPages

  async function handleSubmit(event) {
    event.preventDefault()
    const isTest = /test/i.test(subject)
    const wasSent = await submit({ action: 'broadcast', subject, body, token, isTest })
    if (wasSent) {
      setSubject('')
      setBody('')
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
        {!isConfigured && <p className="newsletter-notice" role="status">{page.configurationNote}</p>}
        {status && <p className={`newsletter-notice newsletter-notice-${status}`} role="status">{page[status === 'sent' ? 'broadcastSent' : status]}</p>}
        <button className="button button-coral newsletter-submit" type="submit" disabled={isSending || !isConfigured}>
          {isSending ? page.sending : page.broadcastButton}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </NewsletterPageLayout>
  )
}

export default NewsletterBroadcastPage
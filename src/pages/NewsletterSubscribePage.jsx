import { useState } from 'react'
import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
import { useNewsletterSubmission } from '../hooks/useNewsletterSubmission.js'
import { copy } from '../i18n/copy.jsx'

function NewsletterSubscribePage() {
  const [language, setLanguage] = useState('pt')
  const [email, setEmail] = useState('')
  const { isConfigured, isSending, status, submit } = useNewsletterSubmission()
  const page = copy[language].newsletterPages

  async function handleSubmit(event) {
    event.preventDefault()
    await submit({ action: 'subscribe', email })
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
        {!isConfigured && <p className="newsletter-notice" role="status">{page.configurationNote}</p>}
        {status && <p className={`newsletter-notice newsletter-notice-${status}`} role="status">{page[status === 'sent' ? 'subscribeSent' : status]}</p>}
        <button className="button button-coral newsletter-submit" type="submit" disabled={isSending || !isConfigured}>
          {isSending ? page.sending : page.subscribeButton}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </NewsletterPageLayout>
  )
}

export default NewsletterSubscribePage
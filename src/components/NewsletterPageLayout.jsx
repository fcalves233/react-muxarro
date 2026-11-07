import { useEffect } from 'react'
import { copy } from '../i18n/copy.jsx'
import './newsletter.css'

function NewsletterPageLayout({ language, setLanguage, title, description, eyebrow, heading, intro, backHome, children }) {
  const t = copy[language]
  const homeUrl = import.meta.env.BASE_URL

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [description, language, title])

  return (
    <main className="newsletter-page">
      <header className="newsletter-header">
        <a className="wordmark" href={homeUrl} aria-label={t.homeLabel}>
          <span>{t.projectName}<span className="wordmark-period">.</span></span>
        </a>
        <div className="header-tools">
          <div className="language-switch" role="group" aria-label={t.languageLabel}>
            <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
            <button type="button" aria-pressed={language === 'pt'} onClick={() => setLanguage('pt')}>PT</button>
          </div>
          <a className="newsletter-home-link" href={homeUrl}>{backHome} <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <section className="newsletter-content" aria-labelledby="newsletter-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="newsletter-title">{heading}</h1>
        <p className="newsletter-intro">{intro}</p>
        {children}
      </section>
      <footer className="newsletter-footer">{t.footerTagline}</footer>
    </main>
  )
}

export default NewsletterPageLayout
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { copy } from '../i18n/copy.jsx'
import AdminBroadcastLink from './AdminBroadcastLink.jsx'
import './newsletter.css'

function NewsletterPageLayout({ language, setLanguage, title, description, eyebrow, heading, intro, backHome, showLoginLink = true, children }) {
  const t = copy[language]

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
    document.title = title
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [description, language, title])

  return (
    <main className="newsletter-page">
      <header className="newsletter-header">
        <Link className="wordmark" to="/" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={`${import.meta.env.BASE_URL}logo02_muxarro.png`} alt="" />
          <span style={{ paddingLeft: '10px' }}>{t.projectName}<span className="wordmark-period">.</span></span>
        </Link>
        <div className="header-tools">
          <AdminBroadcastLink language={language} />
          <div className="language-switch" role="group" aria-label={t.languageLabel}>
            <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
            <button type="button" aria-pressed={language === 'pt'} onClick={() => setLanguage('pt')}>PT</button>
          </div>
          <Link className="newsletter-home-link" to="/">{backHome} <span aria-hidden="true">↗</span></Link>
        </div>
      </header>
      <section className="newsletter-content" aria-labelledby="newsletter-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="newsletter-title">{heading}</h1>
        <p className="newsletter-intro">{intro}</p>
        {children}
      </section>
      <footer className="newsletter-footer">
        <span>{t.footerTagline}</span>
        {showLoginLink && <Link to="/login">{t.accountLogin}</Link>}
      </footer>
    </main>
  )
}

export default NewsletterPageLayout
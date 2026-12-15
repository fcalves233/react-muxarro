import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { copy } from '../i18n/copy.jsx'
import { HeaderTools, SiteFooter, SiteHeader } from './SiteChrome.jsx'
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
      <SiteHeader language={language} className="newsletter-header">
        <HeaderTools language={language} setLanguage={setLanguage}>
          <Link className="newsletter-home-link" to="/">{backHome} <span aria-hidden="true">↗</span></Link>
        </HeaderTools>
      </SiteHeader>
      <section className="newsletter-content" aria-labelledby="newsletter-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="newsletter-title">{heading}</h1>
        <p className="newsletter-intro">{intro}</p>
        {children}
      </section>
      <SiteFooter language={language}>
        <Link to="/">{backHome}</Link>
        {showLoginLink && <Link to="/login">{t.accountLogin}</Link>}
      </SiteFooter>
    </main>
  )
}

export default NewsletterPageLayout

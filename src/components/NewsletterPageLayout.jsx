import { Link } from 'react-router-dom'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'
import { copy } from '../i18n/copy.jsx'
import { useLanguage } from '../i18n/useLanguage.js'
import RichText from './RichText.jsx'
import { HeaderTools, SiteFooter, SiteHeader } from './SiteChrome.jsx'
import './newsletter.css'

function NewsletterPageLayout({ title, description, eyebrow, heading, intro, backHome, showLoginLink = true, children }) {
  const { language, setLanguage } = useLanguage()
  const t = copy[language]
  useDocumentMeta({ title, description })

  return (
    <main className="newsletter-page">
      <SiteHeader language={language} >
        <HeaderTools language={language} setLanguage={setLanguage}>
          <Link className="newsletter-home-link" to="/">{backHome} <span aria-hidden="true">↗</span></Link>
        </HeaderTools>
      </SiteHeader>
      <section className="newsletter-content" aria-labelledby="newsletter-title">
        <p className="eyebrow">{eyebrow}</p>
        <h1 id="newsletter-title"><RichText>{heading}</RichText></h1>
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

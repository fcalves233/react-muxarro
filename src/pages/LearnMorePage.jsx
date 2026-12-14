import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PresentationPdfViewer from '../components/PresentationPdfViewer.jsx'
import { HeaderTools, SiteHeader, logoSrc } from '../components/SiteChrome.jsx'
import { copy } from '../i18n/copy.jsx'

function LearnMorePage() {
  const [language, setLanguage] = useState(() => (document.documentElement.lang === 'en' ? 'en' : 'pt'))
  const t = copy[language]

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
    document.title = `${t.learnMore} | ${t.shareTitle}`
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.presentationIntro)
  }, [language, t.learnMore, t.presentationIntro, t.shareTitle])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <main className="presentation-page">
      <SiteHeader language={language}>
        <HeaderTools language={language} setLanguage={setLanguage}>
          <Link className="presentation-back-link" to="/">← {t.presentationBack}</Link>
        </HeaderTools>
      </SiteHeader>

      <section className="presentation-page-content" aria-labelledby="learn-more-title">
        <h1 id="learn-more-title">{t.presentationHeading}</h1>
        <p className="presentation-page-intro">{t.presentationIntro}</p>
        <PresentationPdfViewer language={language} />
      </section>

      <footer className="site-footer">
        <Link className="footer-mark" to="/" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={logoSrc} alt="" />
        </Link>
        <p>{t.footerTagline}</p>
        <Link to="/">{t.presentationBack}</Link>
        <Link to="/login">{t.accountLogin}</Link>
      </footer>
    </main>
  )
}

export default LearnMorePage

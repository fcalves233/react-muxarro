import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import PresentationPdfViewer from '../components/PresentationPdfViewer.jsx'
import { HeaderTools, SiteFooter, SiteHeader } from '../components/SiteChrome.jsx'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'
import { copy } from '../i18n/copy.jsx'
import { useLanguage } from '../i18n/useLanguage.js'
import './PresentationPage.css'

function LearnMorePage() {
  const { language, setLanguage } = useLanguage()
  const t = copy[language]
  useDocumentMeta({ title: `${t.learnMore} | ${t.shareTitle}`, description: t.presentationIntro })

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

      <SiteFooter language={language}>
        <Link to="/">{t.presentationBack}</Link>
        <Link to="/login">{t.accountLogin}</Link>
      </SiteFooter>
    </main>
  )
}

export default LearnMorePage

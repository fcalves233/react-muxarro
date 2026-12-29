import { Link } from 'react-router-dom'
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'
import { copy } from '../i18n/copy.jsx'
import { useLanguage } from '../i18n/useLanguage.js'
import { presentationDownloadUrl, presentationPreviewUrl } from '../presentation.js'
import './PresentationPage.css'

function PresentationPage() {
  const { language } = useLanguage()
  const t = copy[language]
  useDocumentMeta({ title: t.projectName, description: t.presentationPageIntro })

  return (
    <main className="presentation-page">
      <SiteHeader language={language}>
        <Link className="presentation-back-link" to="/">← {t.presentationBack}</Link>
      </SiteHeader>
      <section className="presentation-page-content">
        <p className="eyebrow">{t.presentationEyebrow}</p>
        <p className="presentation-page-intro">{t.presentationPageIntro}</p>
        <a className="presentation-page-download" href={presentationDownloadUrl} target="_blank" rel="noopener noreferrer">
          {t.presentationDownload} <span aria-hidden="true">↓</span>
        </a>
        <iframe
          className="presentation-frame"
          src={presentationPreviewUrl}
          title={t.presentationTitle}
          loading="eager"
        />
        <p className="presentation-viewer-note">{t.presentationNote}</p>
      </section>
      <SiteFooter language={language}>
        <Link to="/">{t.presentationBack}</Link>
      </SiteFooter>
    </main>
  )
}

export default PresentationPage

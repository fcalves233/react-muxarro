import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { copy } from '../i18n/copy.jsx'
import { presentationDownloadUrl, presentationPreviewUrl } from '../presentation.js'
import '../App.css'

function PresentationPage() {
  const language = document.documentElement.lang === 'pt-PT' ? 'pt' : 'en'
  const t = copy[language]

  useEffect(() => {
    document.title = t.projectName
  }, [t.projectName])

  return (
    <main className="presentation-page">
      <header className="presentation-page-header">
        <Link className="wordmark" to="/" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={`${import.meta.env.BASE_URL}logo02_muxarro.png`} alt="" />
          <span style={{ paddingLeft: '10px' }}>{t.projectName}<span className="wordmark-period">.</span></span>
        </Link>
        <Link className="presentation-back-link" to="/">← {t.presentationBack}</Link>
      </header>
      <section className="presentation-page-content">
        <p className="eyebrow">{t.presentationEyebrow}</p>
        <p>{t.presentationPageIntro}</p>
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
    </main>
  )
}

export default PresentationPage

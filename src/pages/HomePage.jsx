import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminBroadcastLink from '../components/AdminBroadcastLink.jsx'
import PresentationPdfViewer from '../components/PresentationPdfViewer.jsx'
import { copy } from '../i18n/copy.jsx'
import '../App.css'

function HomePage() {
  const [language, setLanguage] = useState('pt')
  const [copied, setCopied] = useState(false)
  const t = copy[language]

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-PT' : 'en'
    document.title = t.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description)
  }, [language, t.description, t.title])

  async function shareCampaign() {
    const shareData = {
      title: t.shareTitle,
      text: t.shareText,
      url: window.location.href,
    }

    if (navigator.share) {
      await navigator.share(shareData)
      return
    }

    await navigator.clipboard.writeText(shareData.url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2400)
  }

  return (
    <main>
      <header className="site-header">
        <a className="wordmark" href="#home" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={`${import.meta.env.BASE_URL}logo02_muxarro.png`} alt="" />
          <span style={{ paddingLeft: '10px' }}>{t.projectName}<span className="wordmark-period">.</span></span>
        </a>
        <nav aria-label={t.navigationLabel}>
          <a href="#why">{t.whyNav}</a>
          <a href="#action">{t.actionNav}</a>
        </nav>
        <div className="header-tools">
          <AdminBroadcastLink language={language} />
          <div className="language-switch" role="group" aria-label={t.languageLabel}>
            <button type="button" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
            <button type="button" aria-pressed={language === 'pt'} onClick={() => setLanguage('pt')}>PT</button>
          </div>
          <a className="header-cta" href="#action">{t.headerAction} <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-content">
          <p className="eyebrow hero-eyebrow"><span /> {t.heroEyebrow}</p>
          <h1 id="hero-title">{t.heroTitle}</h1>
          <p className="hero-copy">{t.heroCopy}</p>
          <a className="button button-light" href="#why">{t.discover} <span aria-hidden="true">↓</span></a>
        </div>
        <div className="hero-caption"><span>01 / 03</span><span>{t.landCaption}</span></div>
        <div className="hero-side-note">{t.sideNote}</div>
        <svg className="hero-wave" viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 24 C15 8 30 8 45 24 S75 40 90 24 S120 8 135 24 S165 40 180 24 S210 8 225 24 S255 40 270 24 S285 8 300 24" />
        </svg>
      </section>

      <section className="intro-band" aria-label={t.introLabel}>
        <p>{t.intro}</p>
        <span className="intro-mark" aria-hidden="true">✳</span>
      </section>

      <section className="why-section summary-section" id="why" aria-label={t.summaryLabel}>
        <div className="summary-grid">
          {t.summaryCards.map((card) => (
            <article className="summary-card" key={card.id}>
              <h3 className={`card-headline${card.large ? ' card-headline--xl' : ''}`}>{card.headline}</h3>
              {card.items && (
                <ul className="card-list">
                  {card.items.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              )}
            </article>
          ))}
        </div>
        <PresentationPdfViewer language={language} />
      </section>

      <section className="action-section" id="action">
        <div className="action-topline"><span>{t.actionTopline}</span><span>{t.actionLocation}</span></div>
        <div className="action-content">
          <p className="eyebrow">{t.actionEyebrow}</p>
          <h2>{t.actionTitle}</h2>
          <p>{t.actionCopy}</p>
          <div className="action-buttons">
            <button className="button button-coral" type="button" onClick={shareCampaign}>
              <span aria-hidden="true">↗</span> {copied ? t.copied : t.share}
            </button>
            <Link className="button button-newsletter" to="/newsletter-subscribe">
              <span aria-hidden="true">↗</span> {t.newsletter}
            </Link>
            <a
              className="button button-newsletter"
              href="https://www.instagram.com/juntospelomuxarro?xtok=MTNpM3VzMTZtdjliYg%3D%3D&utm_source=qr"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span aria-hidden="true">↗</span> {t.instagram}
            </a>
          </div>
        </div>
        <div className="action-aside"><span className="aside-star" aria-hidden="true">✳</span><span>{t.aside}</span></div>
      </section>

      <footer className="site-footer">
        <a className="wordmark footer-mark" href="#home" aria-label={t.homeLabel}>
          <img className="wordmark-logo" src={`${import.meta.env.BASE_URL}logo02_muxarro.png`} alt="" />
        </a>
        <p>{t.footerTagline}</p>
        <Link className="account-login-link" to="/login">{t.accountLogin}</Link>
        <a href="#home">{t.backToTop} ↑</a>
      </footer>
    </main>
  )
}

export default HomePage
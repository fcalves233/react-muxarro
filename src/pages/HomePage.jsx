import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import muxarroPlan from '../assets/muxarro-plano.jpg'
import muxarroView from '../assets/muxarro-view.jpeg'
import AdminBroadcastLink from '../components/AdminBroadcastLink.jsx'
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
          <span>{t.projectName}<span className="wordmark-period">.</span></span>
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
        <img className="hero-image" src={muxarroView} alt={t.heroAlt} />
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="eyebrow hero-eyebrow"><span /> {t.heroEyebrow}</p>
          <h1 id="hero-title">{t.heroTitle}</h1>
          <p className="hero-copy">{t.heroCopy}</p>
          <a className="button button-light" href="#why">{t.discover} <span aria-hidden="true">↓</span></a>
        </div>
        <div className="hero-caption"><span>01 / 03</span><span>{t.landCaption}</span></div>
        <div className="hero-side-note">{t.sideNote}</div>
      </section>

      <section className="intro-band" aria-label={t.introLabel}>
        <p>{t.intro}</p>
        <span className="intro-mark" aria-hidden="true">✳</span>
      </section>

      <section className="why-section" id="why">
        <div className="section-index"><span>01</span><span className="index-line" /></div>
        <div className="why-heading">
          <p className="eyebrow">{t.landscapeEyebrow}</p>
          <h2>{t.whyTitle}</h2>
        </div>
        <div className="why-copy">
          <p className="why-lede">{t.whyLead}</p>
          <p>{t.whyCopy}</p>
          <a className="text-link" href="#action">{t.protectLink} <span aria-hidden="true">↗</span></a>
        </div>
        <div className="landscape-detail">
          <img src={muxarroPlan} alt={t.detailAlt} loading="lazy" />
          <span className="image-label">{t.imageCaption}</span>
        </div>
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
          </div>
        </div>
        <div className="action-aside"><span className="aside-star" aria-hidden="true">✳</span><span>{t.aside}</span></div>
      </section>

      <footer className="site-footer">
        <a className="wordmark footer-mark" href="#home"><span>{t.projectName}<span className="wordmark-period">.</span></span></a>
        <p>{t.footerTagline}</p>
        <Link className="account-login-link" to="/login">{t.accountLogin}</Link>
        <a href="#home">{t.backToTop} ↑</a>
      </footer>
    </main>
  )
}

export default HomePage